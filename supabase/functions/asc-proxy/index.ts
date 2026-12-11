import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { SignJWT, importPKCS8 } from "npm:jose@5";
import md5 from "npm:js-md5@0.8.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const ASC_BASE = "https://api.appstoreconnect.apple.com/v1";

// ── Taux de change (11/12/2026) ─────────────────────────────────────────────
// Apple exprime « Developer Proceeds » dans la devise du pays de l'acheteur
// (« Currency of Proceeds » : USD, THB, JPY…). Avant, on additionnait ces montants
// tels quels et on les affichait en euros. Comme Appfigures (estimation au taux du
// jour) et Apple (« The actual amount you receive may be different »), on convertit
// chaque ligne avant de sommer, et on dit que c'est une estimation. Taux du jour,
// gardés 6 h par instance ; repli sur la BCE (Frankfurter) si la source tombe.
type Fx = { base: string; rates: Record<string, number>; date: string; source: string; at: number };
let fxCache: Fx | null = null;
async function getFx(base = "EUR"): Promise<Fx | null> {
  if (fxCache && fxCache.base === base && Date.now() - fxCache.at < 6 * 3600_000) return fxCache;
  try {
    const r = await fetch(`https://open.er-api.com/v6/latest/${base}`);
    const j = await r.json();
    if (j?.result === "success" && j.rates) {
      const date = new Date((j.time_last_update_unix ?? Date.now() / 1000) * 1000).toISOString().slice(0, 10);
      fxCache = { base, rates: j.rates, date, source: "ExchangeRate-API", at: Date.now() };
      return fxCache;
    }
  } catch { /* repli BCE */ }
  try {
    const r = await fetch(`https://api.frankfurter.dev/v1/latest?base=${base}`);
    const j = await r.json();
    if (j?.rates) {
      fxCache = { base, rates: { ...j.rates, [base]: 1 }, date: j.date ?? "", source: "BCE (Frankfurter)", at: Date.now() };
      return fxCache;
    }
  } catch { /* aucun taux */ }
  return null;
}
// Montant converti dans la devise de base, ou null si la devise n'a pas de taux.
function toBase(amount: number, currency: string, fx: Fx | null): number | null {
  const cur = (currency || "").trim().toUpperCase();
  if (!cur || !fx || cur === fx.base) return amount;
  const rate = fx.rates[cur];
  return rate && rate > 0 ? amount / rate : null;
}

// ── Encryption at rest ──────────────────────────────────────────────────────
// The App Store Connect .p8 private key is encrypted with AES-256-GCM before it
// ever reaches the database. The encryption key is derived (HKDF-SHA256) from a
// secret that lives only in the edge runtime env (a dedicated ASC_ENCRYPTION_KEY
// if set, otherwise the service-role key). It is never stored in the DB nor sent
// to the browser, so a database dump alone cannot reveal the .p8.
const textEncoder = new TextEncoder();

async function getAesKey(): Promise<CryptoKey> {
  const secret =
    Deno.env.get("ASC_ENCRYPTION_KEY") ??
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const baseKey = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    "HKDF",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: textEncoder.encode("appolyn-asc-credentials-v1"),
      info: textEncoder.encode("asc-private-key-encryption"),
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

function bytesToB64(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function b64ToBytes(s: string): Uint8Array {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}

async function encryptSecret(plaintext: string): Promise<string> {
  const key = await getAesKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      textEncoder.encode(plaintext),
    ),
  );
  const combined = new Uint8Array(iv.length + ct.length);
  combined.set(iv, 0);
  combined.set(ct, iv.length);
  return "v1:" + bytesToB64(combined);
}

async function decryptSecret(stored: string): Promise<string> {
  if (!stored) return "";
  // Backward compatibility: rows written before encryption are plaintext.
  if (!stored.startsWith("v1:")) return stored;
  const key = await getAesKey();
  const raw = b64ToBytes(stored.slice(3));
  const iv = raw.slice(0, 12);
  const data = raw.slice(12);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, data);
  return new TextDecoder().decode(pt);
}

async function generateToken(keyId: string, issuerId: string, privateKeyPem: string): Promise<string> {
  const privateKey = await importPKCS8(privateKeyPem, "ES256");
  return new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid: keyId, typ: "JWT" })
    .setIssuer(issuerId)
    .setIssuedAt()
    .setExpirationTime("20m")
    .setAudience("appstoreconnect-v1")
    .sign(privateKey);
}

async function ascFetch(path: string, token: string, options?: RequestInit) {
  const r = await fetch(`${ASC_BASE}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(options?.headers ?? {}),
    },
  });
  return r;
}

// Bumps the last numeric component of a version string ("1.4" -> "1.5",
// "2.0.3" -> "2.0.4"). Apple requires a new version to be strictly higher than
// the one already on sale; bumping the last component always satisfies that.
function bumpVersion(v: string): string {
  const parts = (v || "").split(".").map((p) => parseInt(p, 10));
  if (parts.length === 0 || parts.some((n) => Number.isNaN(n))) return "1.0.1";
  parts[parts.length - 1] += 1;
  return parts.join(".");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  const respond = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const url = new URL(req.url);
    const action = url.searchParams.get("action");

    // Auth: normally a Supabase user JWT. Internal server-to-server calls (the
    // Stripe churn webhook restoring a user's metadata) authenticate with the
    // service-role key in x-appolyn-service and pass the target user id explicitly.
    let user: { id: string };
    const serviceAuth = req.headers.get("x-appolyn-service");
    if (serviceAuth && serviceAuth === Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")) {
      const serviceUserId = url.searchParams.get("userId");
      if (!serviceUserId) return respond({ error: "Missing userId for service call" }, 400);
      user = { id: serviceUserId };
    } else {
      const authHeader = req.headers.get("Authorization");
      if (!authHeader) return respond({ error: "Unauthorized" }, 401);
      const { data: { user: u }, error: authError } = await supabase.auth.getUser(
        authHeader.replace("Bearer ", ""),
      );
      if (authError || !u) return respond({ error: "Unauthorized" }, 401);
      user = u;
    }

    // ── save-credentials ─────────────────────────────────────────────────────
    // Encrypts the .p8 private key before storing. The only write path for ASC
    // credentials; the browser never writes the key directly. If no new key is
    // provided but one already exists, the stored key is preserved.
    if (action === "save-credentials") {
      const body = await req.json() as {
        key_id?: string;
        issuer_id?: string;
        private_key?: string;
        vendor_number?: string;
      };
      const keyId = (body.key_id ?? "").trim();
      const issuerId = (body.issuer_id ?? "").trim();
      const newKey = (body.private_key ?? "").trim();
      const vendorNumber = (body.vendor_number ?? "").trim();

      if (!keyId || !issuerId) {
        return respond({ error: "Key ID and Issuer ID are required." }, 400);
      }

      const { data: existing } = await supabase
        .from("asc_credentials")
        .select("private_key")
        .eq("user_id", user.id)
        .maybeSingle();

      let encryptedKey: string;
      if (newKey) {
        if (!newKey.includes("-----BEGIN")) {
          return respond({ error: "That does not look like a valid .p8 private key." }, 400);
        }
        encryptedKey = await encryptSecret(newKey);
      } else if (existing && (existing as { private_key?: string }).private_key) {
        encryptedKey = (existing as { private_key: string }).private_key;
      } else {
        return respond({ error: "A private key (.p8) is required." }, 400);
      }

      const { error: upsertError } = await supabase
        .from("asc_credentials")
        .upsert({
          user_id: user.id,
          key_id: keyId,
          issuer_id: issuerId,
          private_key: encryptedKey,
          vendor_number: vendorNumber,
          updated_at: new Date().toISOString(),
        }, { onConflict: "user_id" });

      if (upsertError) return respond({ error: upsertError.message }, 500);
      return respond({ success: true });
    }

    // Every other action needs decrypted credentials to call Apple.
    const { data: creds, error: credsError } = await supabase
      .from("asc_credentials")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    if (credsError || !creds) {
      return respond({ error: "No App Store Connect credentials configured." }, 400);
    }

    const credRow = creds as Record<string, string>;
    const privateKeyPem = await decryptSecret(credRow.private_key);
    const token = await generateToken(credRow.key_id, credRow.issuer_id, privateKeyPem);

    const json = <T>(r: Response): Promise<T> => r.json() as Promise<T>;

    // ── validate-credentials ────────────────────────────────────────────────
    if (action === "validate-credentials") {
      const r = await ascFetch("/apps?limit=1", token);
      let appCount: number | undefined;
      if (r.ok) {
        const body = await json<{ data?: unknown[] }>(r).catch(() => ({} as { data?: unknown[] }));
        appCount = Array.isArray(body.data) ? body.data.length : undefined;
      }
      return respond({ valid: r.ok, status: r.status, appCount });
    }

    // ── list-apps ───────────────────────────────────────────────────────────
    if (action === "list-apps") {
      const r = await ascFetch("/apps?limit=50", token);
      const data = await json<{ data?: Record<string, unknown>[] }>(r);
      if (!r.ok) {
        const err = (data as { errors?: { detail: string }[] }).errors;
        return respond({ error: err?.[0]?.detail ?? "ASC error" }, r.status);
      }
      const apps = (data.data ?? []).map((a) => {
        const attrs = a.attributes as Record<string, unknown>;
        return { id: a.id, name: attrs.name, bundleId: attrs.bundleId, primaryLocale: attrs.primaryLocale };
      });
      return respond({ apps });
    }

    // ── get-app-info ─────────────────────────────────────────────────────────
    if (action === "get-app-info") {
      const body = await req.json() as { appId: string };
      const r = await ascFetch(`/apps/${body.appId}?fields[apps]=name,bundleId,primaryLocale`, token);
      const data = await json<{ data?: { id: string; attributes: Record<string, unknown> } }>(r);
      if (!r.ok) return respond({ error: "Failed to fetch app info" }, r.status);
      return respond({ app: data.data });
    }

    // ── get-localizations ───────────────────────────────────────────────────
    // Apple splits an app's localized metadata across TWO resources:
    //   - appStoreVersionLocalizations: keywords, description, promotionalText
    //   - appInfoLocalizations:         name (title), subtitle
    // We fetch both and merge them by locale, so title/subtitle are correct.
    // Reading works in any state; only publishing needs an editable version.
    const EDITABLE_STATES = [
      "PREPARE_FOR_SUBMISSION", "DEVELOPER_REJECTED", "REJECTED", "METADATA_REJECTED",
    ];
    if (action === "get-localizations") {
      const body = await req.json() as { appId: string };

      const versionRes = await ascFetch(`/apps/${body.appId}/appStoreVersions?limit=10`, token);
      const versionData = await json<{ data?: { id: string; attributes: Record<string, unknown> }[] }>(versionRes);
      const versions = versionData.data ?? [];
      const chosenVersion = versions.find((v) => EDITABLE_STATES.includes(v.attributes.appStoreState as string)) ?? versions[0];
      if (!chosenVersion) {
        return respond({ error: "No App Store version found for this app." }, 404);
      }
      const versionId = chosenVersion.id;
      const versionState = chosenVersion.attributes.appStoreState as string;
      const editable = EDITABLE_STATES.includes(versionState);

      // keywords / description / promotionalText, per locale
      const locRes = await ascFetch(`/appStoreVersions/${versionId}/appStoreVersionLocalizations?limit=50`, token);
      const locData = await json<{ data?: { id: string; attributes: Record<string, unknown> }[] }>(locRes);
      const versionByLocale: Record<string, { id: string; keywords: string; description: string; promotionalText: string }> = {};
      for (const l of (locData.data ?? [])) {
        const a = l.attributes;
        versionByLocale[a.locale as string] = {
          id: l.id,
          keywords: (a.keywords as string) ?? "",
          description: (a.description as string) ?? "",
          promotionalText: (a.promotionalText as string) ?? "",
        };
      }

      // name (title) / subtitle, per locale, from the app's appInfo
      const infoByLocale: Record<string, { id: string; name: string; subtitle: string }> = {};
      const infoRes = await ascFetch(`/apps/${body.appId}/appInfos?limit=10`, token);
      const infoData = await json<{ data?: { id: string; attributes: Record<string, unknown> }[] }>(infoRes);
      const infos = infoData.data ?? [];
      const chosenInfo = infos.find((i) => EDITABLE_STATES.includes(i.attributes.appStoreState as string)) ?? infos[0];
      if (chosenInfo) {
        const ailRes = await ascFetch(`/appInfos/${chosenInfo.id}/appInfoLocalizations?limit=50`, token);
        const ailData = await json<{ data?: { id: string; attributes: Record<string, unknown> }[] }>(ailRes);
        for (const l of (ailData.data ?? [])) {
          const a = l.attributes;
          infoByLocale[a.locale as string] = {
            id: l.id,
            name: (a.name as string) ?? "",
            subtitle: (a.subtitle as string) ?? "",
          };
        }
      }

      const locales = Array.from(new Set([...Object.keys(versionByLocale), ...Object.keys(infoByLocale)]));
      const localizations = locales.map((locale) => {
        const v = versionByLocale[locale];
        const info = infoByLocale[locale];
        return {
          locale,
          id: v?.id ?? null,                   // appStoreVersionLocalization id
          infoLocalizationId: info?.id ?? null, // appInfoLocalization id
          title: info?.name ?? "",
          subtitle: info?.subtitle ?? "",
          keywords: v?.keywords ?? "",
          description: v?.description ?? "",
          promotionalText: v?.promotionalText ?? "",
        };
      });

      // Capture the original metadata the first time we read this app from ASC,
      // before Appolyn changes anything. This baseline is what a churned user is
      // restored to. Best-effort, and never overwrites an existing baseline.
      try {
        const { data: existing } = await supabase
          .from("metadata_snapshots")
          .select("id")
          .eq("user_id", user.id)
          .eq("asc_app_id", body.appId)
          .limit(1)
          .maybeSingle();
        if (!existing) {
          await supabase.from("metadata_snapshots").insert({
            user_id: user.id,
            asc_app_id: body.appId,
            snapshot: { versionId, capturedAt: new Date().toISOString(), localizations },
          });
        }
      } catch (_e) { /* baseline capture must never block reading */ }

      return respond({ versionId, versionState, editable, localizations });
    }

    // ── update-localization ─────────────────────────────────────────────────
    // Publishes to BOTH Apple resources: keywords/description/promotionalText go
    // to the appStoreVersionLocalization, name/subtitle go to the
    // appInfoLocalization. Each has its own id.
    if (action === "update-localization") {
      const body = await req.json() as {
        localizationId?: string;       // appStoreVersionLocalization id
        infoLocalizationId?: string;   // appInfoLocalization id
        title?: string;
        subtitle?: string;
        keywords?: string;
        description?: string;
        promotionalText?: string;
      };
      const errors: string[] = [];

      if (body.localizationId && (body.keywords !== undefined || body.description !== undefined || body.promotionalText !== undefined)) {
        const r = await ascFetch(`/appStoreVersionLocalizations/${body.localizationId}`, token, {
          method: "PATCH",
          body: JSON.stringify({
            data: {
              type: "appStoreVersionLocalizations",
              id: body.localizationId,
              attributes: {
                keywords: body.keywords,
                description: body.description,
                promotionalText: body.promotionalText,
              },
            },
          }),
        });
        if (!r.ok) {
          const d = await json<{ errors?: { detail: string }[] }>(r);
          errors.push(d.errors?.[0]?.detail ?? "Keywords/description update failed");
        }
      }

      if (body.infoLocalizationId && (body.title !== undefined || body.subtitle !== undefined)) {
        const r = await ascFetch(`/appInfoLocalizations/${body.infoLocalizationId}`, token, {
          method: "PATCH",
          body: JSON.stringify({
            data: {
              type: "appInfoLocalizations",
              id: body.infoLocalizationId,
              attributes: {
                name: body.title,
                subtitle: body.subtitle,
              },
            },
          }),
        });
        if (!r.ok) {
          const d = await json<{ errors?: { detail: string }[] }>(r);
          errors.push(d.errors?.[0]?.detail ?? "Title/subtitle update failed");
        }
      }

      if (!body.localizationId && !body.infoLocalizationId) {
        return respond({ error: "Nothing to publish: no localization IDs. Fetch from App Store Connect first." }, 400);
      }
      if (errors.length) return respond({ error: errors.join("; ") }, 400);
      return respond({ success: true });
    }

    // ── publish-localizations ─────────────────────────────────────────────────
    // One-click publish of many locales to App Store Connect. For each locale it
    // create-or-updates BOTH Apple resources:
    //   - appStoreVersionLocalizations (keywords/description/promotionalText)
    //   - appInfoLocalizations          (name/subtitle)
    // Locales that don't exist yet are POSTed (created) and linked to the editable
    // version/appInfo; existing ones are PATCHed. Each locale reports its own
    // result, so a partial failure never blocks the rest. Publishing requires an
    // editable version (e.g. "Prepare for Submission").
    if (action === "publish-localizations") {
      const body = await req.json() as {
        appId: string;
        localizations: {
          locale: string;
          title?: string;
          subtitle?: string;
          keywords?: string;
          description?: string;
          promotionalText?: string;
        }[];
      };
      if (!body.appId || !Array.isArray(body.localizations) || body.localizations.length === 0) {
        return respond({ error: "appId and at least one localization are required." }, 400);
      }

      // Resolve the editable App Store version (target for keywords/description).
      const versionRes = await ascFetch(`/apps/${body.appId}/appStoreVersions?limit=10`, token);
      const versionData = await json<{ data?: { id: string; attributes: Record<string, unknown> }[] }>(versionRes);
      const versions = versionData.data ?? [];
      const version = versions.find((v) => EDITABLE_STATES.includes(v.attributes.appStoreState as string));
      if (!version) {
        const state = (versions[0]?.attributes.appStoreState as string) ?? "unknown";
        return respond({
          error: `No editable App Store version (current state: ${state}). Metadata can only be published while a version is editable, e.g. "Prepare for Submission".`,
          editable: false,
        }, 409);
      }

      // Resolve the appInfo (target for name/subtitle).
      const infoRes = await ascFetch(`/apps/${body.appId}/appInfos?limit=10`, token);
      const infoData = await json<{ data?: { id: string; attributes: Record<string, unknown> }[] }>(infoRes);
      const infos = infoData.data ?? [];
      const appInfo = infos.find((i) => EDITABLE_STATES.includes(i.attributes.appStoreState as string)) ?? infos[0];

      // Map existing localizations to their ids so we know create vs update.
      const vLocRes = await ascFetch(`/appStoreVersions/${version.id}/appStoreVersionLocalizations?limit=100`, token);
      const vLocData = await json<{ data?: { id: string; attributes: Record<string, unknown> }[] }>(vLocRes);
      const vIdByLocale: Record<string, string> = {};
      for (const l of (vLocData.data ?? [])) vIdByLocale[l.attributes.locale as string] = l.id;

      const iIdByLocale: Record<string, string> = {};
      if (appInfo) {
        const iLocRes = await ascFetch(`/appInfos/${appInfo.id}/appInfoLocalizations?limit=100`, token);
        const iLocData = await json<{ data?: { id: string; attributes: Record<string, unknown> }[] }>(iLocRes);
        for (const l of (iLocData.data ?? [])) iIdByLocale[l.attributes.locale as string] = l.id;
      }

      type PubLoc = (typeof body.localizations)[number];
      const publishOne = async (loc: PubLoc): Promise<{ locale: string; ok: boolean; error?: string }> => {
        const errs: string[] = [];

        // appStoreVersionLocalization: keywords / description / promotionalText
        const vAttrs: Record<string, unknown> = {};
        if (loc.keywords !== undefined) vAttrs.keywords = loc.keywords;
        if (loc.description !== undefined) vAttrs.description = loc.description;
        if (loc.promotionalText !== undefined) vAttrs.promotionalText = loc.promotionalText;
        const existingVId = vIdByLocale[loc.locale];
        if (existingVId) {
          if (Object.keys(vAttrs).length) {
            const r = await ascFetch(`/appStoreVersionLocalizations/${existingVId}`, token, {
              method: "PATCH",
              body: JSON.stringify({ data: { type: "appStoreVersionLocalizations", id: existingVId, attributes: vAttrs } }),
            });
            if (!r.ok) {
              const d = await json<{ errors?: { detail: string }[] }>(r);
              errs.push(d.errors?.[0]?.detail ?? "keywords/description update failed");
            }
          }
        } else {
          const r = await ascFetch(`/appStoreVersionLocalizations`, token, {
            method: "POST",
            body: JSON.stringify({
              data: {
                type: "appStoreVersionLocalizations",
                attributes: { locale: loc.locale, ...vAttrs },
                relationships: { appStoreVersion: { data: { type: "appStoreVersions", id: version.id } } },
              },
            }),
          });
          if (!r.ok) {
            const d = await json<{ errors?: { detail: string }[] }>(r);
            errs.push(d.errors?.[0]?.detail ?? "could not add this locale to the version");
          }
        }

        // appInfoLocalization: name (title) / subtitle
        const iAttrs: Record<string, unknown> = {};
        if (loc.title !== undefined) iAttrs.name = loc.title;
        if (loc.subtitle !== undefined) iAttrs.subtitle = loc.subtitle;
        if (appInfo && Object.keys(iAttrs).length) {
          const existingIId = iIdByLocale[loc.locale];
          if (existingIId) {
            const r = await ascFetch(`/appInfoLocalizations/${existingIId}`, token, {
              method: "PATCH",
              body: JSON.stringify({ data: { type: "appInfoLocalizations", id: existingIId, attributes: iAttrs } }),
            });
            if (!r.ok) {
              const d = await json<{ errors?: { detail: string }[] }>(r);
              errs.push(d.errors?.[0]?.detail ?? "title/subtitle update failed");
            }
          } else {
            const r = await ascFetch(`/appInfoLocalizations`, token, {
              method: "POST",
              body: JSON.stringify({
                data: {
                  type: "appInfoLocalizations",
                  attributes: { locale: loc.locale, ...iAttrs },
                  relationships: { appInfo: { data: { type: "appInfos", id: appInfo.id } } },
                },
              }),
            });
            if (!r.ok) {
              const d = await json<{ errors?: { detail: string }[] }>(r);
              errs.push(d.errors?.[0]?.detail ?? "title/subtitle create failed");
            }
          }
        }

        return { locale: loc.locale, ok: errs.length === 0, error: errs.length ? errs.join("; ") : undefined };
      };

      // Bounded concurrency to stay within Apple's rate limits.
      const queue = [...body.localizations];
      const results: { locale: string; ok: boolean; error?: string }[] = [];
      const workers = Array.from({ length: Math.min(4, queue.length) }, async () => {
        for (let loc = queue.shift(); loc; loc = queue.shift()) {
          results.push(await publishOne(loc));
        }
      });
      await Promise.all(workers);

      const published = results.filter((r) => r.ok).length;
      return respond({ editable: true, published, total: results.length, results });
    }

    // ── create-version ────────────────────────────────────────────────────────
    // Makes publishing 100% automatic. When the app has no editable version (it's
    // live / in review), this POSTs a fresh appStoreVersion with a bumped version
    // string, which becomes editable immediately. The publish flow calls this when
    // it hits a locked app, then publishes the metadata into the new version. If an
    // editable version already exists, it does nothing and returns it.
    if (action === "create-version") {
      const body = await req.json() as { appId: string; versionString?: string; platform?: string };
      if (!body.appId) return respond({ error: "appId is required." }, 400);

      const vRes = await ascFetch(`/apps/${body.appId}/appStoreVersions?limit=10`, token);
      const vData = await json<{ data?: { id: string; attributes: Record<string, unknown> }[] }>(vRes);
      const versions = vData.data ?? [];

      const editableExisting = versions.find((v) => EDITABLE_STATES.includes(v.attributes.appStoreState as string));
      if (editableExisting) {
        return respond({
          created: false,
          alreadyEditable: true,
          versionId: editableExisting.id,
          versionString: editableExisting.attributes.versionString as string,
        });
      }

      const latest = versions[0];
      const platform = (body.platform || (latest?.attributes.platform as string) || "IOS");
      const liveVersion = (latest?.attributes.versionString as string) || "1.0";
      const nextVersion = (body.versionString?.trim()) || bumpVersion(liveVersion);

      const r = await ascFetch(`/appStoreVersions`, token, {
        method: "POST",
        body: JSON.stringify({
          data: {
            type: "appStoreVersions",
            attributes: { platform, versionString: nextVersion },
            relationships: { app: { data: { type: "apps", id: body.appId } } },
          },
        }),
      });
      if (!r.ok) {
        const d = await json<{ errors?: { detail: string }[] }>(r);
        return respond({ created: false, error: d.errors?.[0]?.detail ?? "Could not create a new App Store version." }, r.status);
      }
      const createdData = await json<{ data?: { id: string } }>(r);
      return respond({ created: true, versionId: createdData.data?.id ?? null, versionString: nextVersion });
    }

    // ── get-screenshots ───────────────────────────────────────────────────────
    // Reads the current App Store screenshots for one locale (the source we
    // translate FROM). Returns each screenshot set (by display type, i.e. device
    // size) with its screenshots and a ready-to-load image URL built from Apple's
    // imageAsset template. Used by the screenshot-translation screen.
    if (action === "get-screenshots") {
      const body = await req.json() as { appId: string; locale?: string };
      if (!body.appId) return respond({ error: "appId is required." }, 400);

      const vRes = await ascFetch(`/apps/${body.appId}/appStoreVersions?limit=10`, token);
      const versions = (await json<{ data?: { id: string; attributes: Record<string, unknown> }[] }>(vRes)).data ?? [];
      const version = versions.find((v) => EDITABLE_STATES.includes(v.attributes.appStoreState as string)) ?? versions[0];
      if (!version) return respond({ error: "No App Store version found." }, 404);

      const locRes = await ascFetch(`/appStoreVersions/${version.id}/appStoreVersionLocalizations?limit=50`, token);
      const locs = (await json<{ data?: { id: string; attributes: Record<string, unknown> }[] }>(locRes)).data ?? [];
      const chosen = (body.locale ? locs.find((l) => l.attributes.locale === body.locale) : null) ?? locs[0];
      if (!chosen) return respond({ versionId: version.id, localizationId: null, locale: null, sets: [] });

      const setRes = await ascFetch(`/appStoreVersionLocalizations/${chosen.id}/appScreenshotSets?include=appScreenshots&limit=50`, token);
      const setJson = await json<{
        data?: { id: string; attributes: Record<string, unknown>; relationships?: Record<string, { data?: { id: string }[] }> }[];
        included?: { id: string; type: string; attributes: Record<string, unknown> }[];
      }>(setRes);

      const shotById: Record<string, Record<string, unknown>> = {};
      for (const inc of (setJson.included ?? [])) if (inc.type === "appScreenshots") shotById[inc.id] = inc.attributes;

      const sets = (setJson.data ?? []).map((s) => {
        const refs = s.relationships?.appScreenshots?.data ?? [];
        const screenshots = refs.map((r) => {
          const a = shotById[r.id] ?? {};
          const asset = (a.imageAsset as { templateUrl?: string; width?: number; height?: number } | undefined);
          const w = asset?.width ?? 0;
          const h = asset?.height ?? 0;
          const url = asset?.templateUrl
            ? asset.templateUrl.replace("{w}", String(w)).replace("{h}", String(h)).replace("{f}", "png")
            : null;
          const delivery = a.assetDeliveryState as { state?: string } | undefined;
          return { id: r.id, url, width: w, height: h, fileName: a.fileName ?? null, state: delivery?.state ?? null };
        });
        return { id: s.id, displayType: s.attributes.screenshotDisplayType as string, screenshots };
      });

      return respond({
        versionId: version.id,
        localizationId: chosen.id,
        locale: chosen.attributes.locale as string,
        locales: locs.map((l) => l.attributes.locale as string),
        sets,
      });
    }

    // ── upload-screenshot ─────────────────────────────────────────────────────
    // Uploads one (translated) screenshot to App Store Connect for a given locale
    // and device size, following Apple's reserve → PUT chunks → commit flow. It
    // makes sure the locale's localization and the display-type screenshot set
    // exist (creating them if needed). Needs an editable version — if the app is
    // locked it returns 409 so the caller can create a version first (like publish).
    if (action === "upload-screenshot") {
      const body = await req.json() as { appId: string; locale: string; displayType: string; fileName?: string; imageBase64?: string };
      if (!body.appId || !body.locale || !body.displayType || !body.imageBase64) {
        return respond({ error: "appId, locale, displayType and imageBase64 are required." }, 400);
      }

      const vRes = await ascFetch(`/apps/${body.appId}/appStoreVersions?limit=10`, token);
      const versions = (await json<{ data?: { id: string; attributes: Record<string, unknown> }[] }>(vRes)).data ?? [];
      const version = versions.find((v) => EDITABLE_STATES.includes(v.attributes.appStoreState as string));
      if (!version) return respond({ error: "No editable App Store version. Create one first.", editable: false }, 409);

      // Localization for this locale (create if missing).
      const locRes = await ascFetch(`/appStoreVersions/${version.id}/appStoreVersionLocalizations?limit=50`, token);
      const locs = (await json<{ data?: { id: string; attributes: Record<string, unknown> }[] }>(locRes)).data ?? [];
      let locId = locs.find((l) => l.attributes.locale === body.locale)?.id;
      if (!locId) {
        const r = await ascFetch(`/appStoreVersionLocalizations`, token, {
          method: "POST",
          body: JSON.stringify({ data: { type: "appStoreVersionLocalizations", attributes: { locale: body.locale }, relationships: { appStoreVersion: { data: { type: "appStoreVersions", id: version.id } } } } }),
        });
        const created = await json<{ data?: { id: string }; errors?: { detail: string }[] }>(r);
        if (!r.ok || !created.data?.id) return respond({ error: created.errors?.[0]?.detail ?? "Could not create the locale." }, r.status);
        locId = created.data.id;
      }

      // Screenshot set for this display type (create if missing).
      const setRes = await ascFetch(`/appStoreVersionLocalizations/${locId}/appScreenshotSets?limit=50`, token);
      const sets = (await json<{ data?: { id: string; attributes: Record<string, unknown> }[] }>(setRes)).data ?? [];
      let setId = sets.find((s) => s.attributes.screenshotDisplayType === body.displayType)?.id;
      if (!setId) {
        const r = await ascFetch(`/appScreenshotSets`, token, {
          method: "POST",
          body: JSON.stringify({ data: { type: "appScreenshotSets", attributes: { screenshotDisplayType: body.displayType }, relationships: { appStoreVersionLocalization: { data: { type: "appStoreVersionLocalizations", id: locId } } } } }),
        });
        const created = await json<{ data?: { id: string }; errors?: { detail: string }[] }>(r);
        if (!r.ok || !created.data?.id) return respond({ error: created.errors?.[0]?.detail ?? "Could not create the screenshot set." }, r.status);
        setId = created.data.id;
      }

      const bytes = Uint8Array.from(atob(body.imageBase64), (c) => c.charCodeAt(0));
      const fileName = body.fileName || `appolyn-${body.locale}.png`;

      // Reserve the asset (Apple returns where/how to upload the bytes).
      const reserveRes = await ascFetch(`/appScreenshots`, token, {
        method: "POST",
        body: JSON.stringify({ data: { type: "appScreenshots", attributes: { fileName, fileSize: bytes.length }, relationships: { appScreenshotSet: { data: { type: "appScreenshotSets", id: setId } } } } }),
      });
      const reserved = await json<{
        data?: { id: string; attributes: { uploadOperations?: { method: string; url: string; length: number; offset: number; requestHeaders?: { name: string; value: string }[] }[] } };
        errors?: { detail: string }[];
      }>(reserveRes);
      if (!reserveRes.ok || !reserved.data?.id) return respond({ error: reserved.errors?.[0]?.detail ?? "Could not reserve the screenshot." }, reserveRes.status);
      const shotId = reserved.data.id;
      const ops = reserved.data.attributes.uploadOperations ?? [];

      // Upload each chunk straight to Apple's storage (not the ASC API host).
      for (const op of ops) {
        const chunk = bytes.subarray(op.offset, op.offset + op.length);
        const headers: Record<string, string> = {};
        for (const h of (op.requestHeaders ?? [])) headers[h.name] = h.value;
        const up = await fetch(op.url, { method: op.method || "PUT", headers, body: chunk });
        if (!up.ok) return respond({ error: `Chunk upload failed (HTTP ${up.status}).`, screenshotId: shotId }, 502);
      }

      // Commit: mark uploaded + provide the MD5 so Apple can verify the bytes.
      const commitRes = await ascFetch(`/appScreenshots/${shotId}`, token, {
        method: "PATCH",
        body: JSON.stringify({ data: { type: "appScreenshots", id: shotId, attributes: { uploaded: true, sourceFileChecksum: md5(bytes) } } }),
      });
      if (!commitRes.ok) {
        const d = await json<{ errors?: { detail: string }[] }>(commitRes);
        return respond({ error: d.errors?.[0]?.detail ?? "Could not finalize the screenshot.", screenshotId: shotId }, commitRes.status);
      }

      return respond({ ok: true, screenshotId: shotId, setId, localizationId: locId });
    }

    // ── restore-snapshot ──────────────────────────────────────────────────────
    // Churn handling: put the app's metadata back to the baseline captured the
    // first time Appolyn read it (before we changed anything). Restores the
    // original title/subtitle/keywords/description/promo for the locales that
    // existed at baseline, and removes the locales Appolyn added afterwards. Never
    // touches the primary locale. Requires an editable version; best-effort per
    // locale, idempotent (won't run twice), never throws.
    if (action === "restore-snapshot") {
      const body = await req.json().catch(() => ({})) as { appId?: string };
      const appId = body.appId;
      if (!appId) return respond({ error: "appId is required." }, 400);

      const { data: snapRow } = await supabase
        .from("metadata_snapshots")
        .select("id, snapshot, restored_at")
        .eq("user_id", user.id)
        .eq("asc_app_id", appId)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();
      if (!snapRow) return respond({ error: "No baseline snapshot to restore." }, 404);
      if ((snapRow as { restored_at: string | null }).restored_at) {
        return respond({ restored: true, alreadyDone: true });
      }

      type BaseLoc = { locale: string; title?: string; subtitle?: string; keywords?: string; description?: string; promotionalText?: string };
      const snap = (snapRow as { snapshot: { localizations?: BaseLoc[] } }).snapshot;
      const baseByLocale: Record<string, BaseLoc> = {};
      for (const l of (snap?.localizations ?? [])) baseByLocale[l.locale] = l;

      // Editable version + appInfo (same resolution as publish-localizations).
      const versionRes = await ascFetch(`/apps/${appId}/appStoreVersions?limit=10`, token);
      const versionData = await json<{ data?: { id: string; attributes: Record<string, unknown> }[] }>(versionRes);
      const versions = versionData.data ?? [];
      const version = versions.find((v) => EDITABLE_STATES.includes(v.attributes.appStoreState as string));
      if (!version) {
        const state = (versions[0]?.attributes.appStoreState as string) ?? "unknown";
        return respond({ error: `No editable App Store version (state: ${state}).`, editable: false }, 409);
      }
      const infoRes = await ascFetch(`/apps/${appId}/appInfos?limit=10`, token);
      const infoData = await json<{ data?: { id: string; attributes: Record<string, unknown> }[] }>(infoRes);
      const infos = infoData.data ?? [];
      const appInfo = infos.find((i) => EDITABLE_STATES.includes(i.attributes.appStoreState as string)) ?? infos[0];

      // Primary locale must never be deleted.
      const appRes = await ascFetch(`/apps/${appId}?fields[apps]=primaryLocale`, token);
      const appData = await json<{ data?: { attributes?: Record<string, unknown> } }>(appRes);
      const primaryLocale = (appData.data?.attributes?.primaryLocale as string) ?? "";

      // Current localizations (ids by locale) on both resources.
      const vLocRes = await ascFetch(`/appStoreVersions/${version.id}/appStoreVersionLocalizations?limit=100`, token);
      const vLocData = await json<{ data?: { id: string; attributes: Record<string, unknown> }[] }>(vLocRes);
      const vIdByLocale: Record<string, string> = {};
      for (const l of (vLocData.data ?? [])) vIdByLocale[l.attributes.locale as string] = l.id;

      const iIdByLocale: Record<string, string> = {};
      if (appInfo) {
        const iLocRes = await ascFetch(`/appInfos/${appInfo.id}/appInfoLocalizations?limit=100`, token);
        const iLocData = await json<{ data?: { id: string; attributes: Record<string, unknown> }[] }>(iLocRes);
        for (const l of (iLocData.data ?? [])) iIdByLocale[l.attributes.locale as string] = l.id;
      }

      const currentLocales = new Set([...Object.keys(vIdByLocale), ...Object.keys(iIdByLocale)]);
      let restoredLocales = 0, removedLocales = 0;
      const failures: string[] = [];

      // 1) Restore original values for the locales that existed at baseline.
      for (const locale of Object.keys(baseByLocale)) {
        const b = baseByLocale[locale];
        const vId = vIdByLocale[locale];
        const iId = iIdByLocale[locale];
        if (vId) {
          const r = await ascFetch(`/appStoreVersionLocalizations/${vId}`, token, {
            method: "PATCH",
            body: JSON.stringify({ data: { type: "appStoreVersionLocalizations", id: vId, attributes: {
              keywords: b.keywords ?? "", description: b.description ?? "", promotionalText: b.promotionalText ?? "",
            } } }),
          });
          if (!r.ok) failures.push(`${locale}: keywords/description`);
        }
        if (iId) {
          const r = await ascFetch(`/appInfoLocalizations/${iId}`, token, {
            method: "PATCH",
            body: JSON.stringify({ data: { type: "appInfoLocalizations", id: iId, attributes: {
              name: b.title ?? "", subtitle: b.subtitle ?? "",
            } } }),
          });
          if (!r.ok) failures.push(`${locale}: title/subtitle`);
        }
        if (vId || iId) restoredLocales++;
      }

      // 2) Remove the locales Appolyn added (present now, absent at baseline).
      for (const locale of currentLocales) {
        if (baseByLocale[locale] || locale === primaryLocale) continue;
        const iId = iIdByLocale[locale];
        const vId = vIdByLocale[locale];
        if (iId) {
          const r = await ascFetch(`/appInfoLocalizations/${iId}`, token, { method: "DELETE" });
          if (!r.ok) failures.push(`${locale}: remove title/subtitle`);
        }
        if (vId) {
          const r = await ascFetch(`/appStoreVersionLocalizations/${vId}`, token, { method: "DELETE" });
          if (!r.ok) failures.push(`${locale}: remove locale`);
        }
        removedLocales++;
      }

      await supabase.from("metadata_snapshots")
        .update({ restored_at: new Date().toISOString() })
        .eq("id", (snapRow as { id: string }).id);

      return respond({ restored: true, restoredLocales, removedLocales, failures });
    }

    // ── get-sales ────────────────────────────────────────────────────────────
    // Real downloads + developer proceeds from Apple's Sales Reports, for an
    // arbitrary window (today / 7j / 30j / 90j / 365j / all-time / custom). To
    // stay fast and within Apple's limits, the report frequency adapts to the
    // span: DAILY for <= ~3 months, WEEKLY up to a year, MONTHLY beyond. Reports
    // are parsed BY COLUMN NAME so the layout stays correct across Apple's
    // report-version reshuffles. Days/weeks/months with no sales return 404 and
    // count as zero. The vendor number comes from stored credentials, never the
    // client. When a comparison is requested, the matching window (previous
    // period, or same window a year earlier) is summed for deltas. Apple's
    // freshest report is yesterday (J-1); "today" never has data yet.
    if (action === "get-sales") {
      const vendorNumber = (credRow.vendor_number ?? "").trim();
      if (!vendorNumber) {
        return respond({ error: "Add your Sales and Trends vendor number in Settings to load real sales." }, 400);
      }

      const body = await req.json().catch(() => ({})) as {
        range?: string; from?: string; to?: string; compare?: "prev" | "year" | "none";
        ascAppId?: string;
      };
      // Filtre PAR APP : ne garder que les ventes de cette app (colonne « Apple
      // Identifier » du rapport). Défensif : si vide ou colonne absente, on ne
      // filtre pas (= comportement compte-entier d'avant).
      const wantAppId = (body.ascAppId ?? "").trim();
      // Les lignes d'achats intégrés et d'abonnements portent l'Apple Identifier
      // de l'achat lui-même, pas celui de l'app : elles se rattachent à l'app par
      // « Parent Identifier » = SKU de l'app. Sans ça, le revenu des abonnements
      // était filtré et le Revenu affichait 0 € (constaté le 11/12/2026 sur Vision :
      // 18,49 € du 30/11 absents). On lit le SKU une fois ; en cas d'échec, on
      // retombe sur l'ancien filtre par Apple Identifier seul.
      let appSku = "";
      if (wantAppId) {
        try {
          const r = await ascFetch(`/apps/${wantAppId}?fields[apps]=sku`, token);
          if (r.ok) appSku = String((await r.json())?.data?.attributes?.sku ?? "").trim();
        } catch { /* SKU illisible : filtre par Apple Identifier seul */ }
      }
      const keepRow = (appleId: string, parentId: string) =>
        !wantAppId || !appleId || appleId === wantAppId || (!!appSku && parentId === appSku);

      // Product type identifiers that represent an app's first-time download
      // (free + paid, across device families). Updates/IAP are excluded from the
      // download count, but their proceeds still count toward revenue.
      const DOWNLOAD_TYPES = new Set(["1", "1F", "1T", "F1", "1E", "1EP", "1EU"]);

      const iso = (d: Date) => d.toISOString().slice(0, 10);
      const midnightUtcMinus = (offsetDays: number) => {
        const d = new Date(); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() - offsetDays);
        return d;
      };
      const yesterday = midnightUtcMinus(1);
      const dayDiff = (a: Date, b: Date) => Math.round((a.getTime() - b.getTime()) / 86400000);
      const parseDay = (s?: string) => {
        if (!s) return null;
        const d = new Date(`${s}T00:00:00Z`);
        return Number.isNaN(d.getTime()) ? null : d;
      };

      // ── resolve the window [start, end] (end never past yesterday) ──────────
      const range = body.range ?? "30d";
      let end = yesterday;
      let start: Date;
      if (range === "custom") {
        const f = parseDay(body.from), t = parseDay(body.to);
        end = t && t < yesterday ? t : yesterday;
        start = f ?? midnightUtcMinus(30);
        if (start > end) start = end;
      } else {
        const span =
          range === "today" || range === "yesterday" ? 1 :
          range === "7d" ? 7 :
          range === "14d" ? 14 :
          range === "28d" ? 28 :
          range === "180d" ? 180 :
          range === "30d" ? 30 :
          range === "90d" ? 90 :
          range === "365d" ? 365 :
          range === "all" ? 1825 : 30;
        start = new Date(end); start.setUTCDate(start.getUTCDate() - (span - 1));
      }
      let spanDays = dayDiff(end, start) + 1;
      if (spanDays < 1) spanDays = 1;

      if (range === "all") start = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
      spanDays = dayDiff(end, start) + 1;

      // ── chart granularity (also drives the Apple report frequency) ──────────
      const granularity: "day" | "week" | "month" =
        spanDays <= 92 ? "day" : spanDays <= 372 ? "week" : "month";

      // Build the list of Apple report requests covering [winStart, winEnd].
      // 11/12/2026 : les bords partiels se lisent en rapports QUOTIDIENS. Avant, le
      // mois en cours (pas encore de rapport mensuel chez Apple) et la semaine en
      // cours manquaient toujours : « Depuis le début » affichait 0,00 € alors que les
      // 30 derniers jours montraient 18,49 €. Un rapport hebdo ou mensuel pas encore
      // publié retombe aussi sur ses jours.
      type Desc = { frequency: "DAILY" | "WEEKLY" | "MONTHLY"; reportDate: string; bucket: string; days?: string[] };
      const daysBetween = (a: Date, b: Date) => {
        const out: string[] = [];
        for (const d = new Date(a); d <= b; d.setUTCDate(d.getUTCDate() + 1)) out.push(iso(d));
        return out;
      };
      const descriptorsFor = (winStart: Date, winEnd: Date): Desc[] => {
        const out: Desc[] = [];
        if (granularity === "day") {
          for (const d = new Date(winEnd); d >= winStart; d.setUTCDate(d.getUTCDate() - 1)) {
            const s = iso(d);
            out.push({ frequency: "DAILY", reportDate: s, bucket: s });
          }
        } else if (granularity === "week") {
          // Semaines Apple : du lundi au dimanche, clé = le dimanche qui la termine.
          const sunAfter = (d: Date) => { const x = new Date(d); x.setUTCDate(x.getUTCDate() + ((7 - x.getUTCDay()) % 7)); return x; };
          for (let wkEnd = sunAfter(winStart); ; wkEnd.setUTCDate(wkEnd.getUTCDate() + 7)) {
            const wkStart = new Date(wkEnd); wkStart.setUTCDate(wkStart.getUTCDate() - 6);
            if (wkStart > winEnd) break;
            const bucket = iso(wkEnd);
            const from = wkStart < winStart ? winStart : wkStart;
            const to = wkEnd > winEnd ? winEnd : wkEnd;
            if (from.getTime() === wkStart.getTime() && to.getTime() === wkEnd.getTime()) {
              out.push({ frequency: "WEEKLY", reportDate: bucket, bucket, days: daysBetween(wkStart, wkEnd) });
            } else {
              for (const day of daysBetween(from, to)) out.push({ frequency: "DAILY", reportDate: day, bucket });
            }
          }
        } else {
          for (let m = new Date(Date.UTC(winStart.getUTCFullYear(), winStart.getUTCMonth(), 1)); m <= winEnd; m.setUTCMonth(m.getUTCMonth() + 1)) {
            const mEnd = new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 0));
            const bucket = iso(m).slice(0, 7); // Apple expects YYYY-MM for MONTHLY
            if (mEnd <= winEnd) {
              out.push({ frequency: "MONTHLY", reportDate: bucket, bucket, days: daysBetween(m, mEnd) });
            } else {
              for (const day of daysBetween(m, winEnd)) out.push({ frequency: "DAILY", reportDate: day, bucket });
            }
          }
        }
        return out;
      };

      // SALES SUMMARY reports share one schema across DAILY/WEEKLY/MONTHLY.
      type SaleRow = { type: string; units: number; proceeds: number; currency: string; country: string; appleId: string; parentId: string; sku: string; title: string };
      const parseSales = (text: string): SaleRow[] => {
        const lines = text.split("\n").filter((l) => l.trim().length > 0);
        if (lines.length < 2) return [];
        const headers = lines[0].split("\t").map((h) => h.trim());
        const col = (name: string) => headers.indexOf(name);
        const iType = col("Product Type Identifier"), iUnits = col("Units"), iProc = col("Developer Proceeds");
        const iCur = col("Currency of Proceeds"), iCountry = col("Country Code");
        const iAppleId = col("Apple Identifier"), iParent = col("Parent Identifier");
        const iSku = col("SKU"), iTitle = col("Title");
        const at = (c: string[], i: number) => (i >= 0 ? (c[i] ?? "").trim() : "");
        const out: SaleRow[] = [];
        for (const line of lines.slice(1)) {
          const c = line.split("\t");
          out.push({
            type: at(c, iType),
            units: parseInt(at(c, iUnits) || "0", 10) || 0,
            proceeds: parseFloat((at(c, iProc) || "0").replace(",", ".")) || 0,
            currency: at(c, iCur).toUpperCase(),
            country: at(c, iCountry).toUpperCase(),
            appleId: at(c, iAppleId),
            parentId: at(c, iParent),
            sku: at(c, iSku),
            title: at(c, iTitle),
          });
        }
        return out;
      };

      // Un rapport publié ne change plus : on le garde dans `asc_report_days` (clé =
      // vendeur + type + jour), comme les rapports d'abonnement. Un 404 (« aucune
      // vente ») n'est gardé que quand Apple a eu le temps de publier.
      const yIso = iso(yesterday);
      const cacheKey = (d: Desc) => ({
        type: `SALES_${d.frequency}`,
        day: d.frequency === "MONTHLY" ? `${d.reportDate}-01` : d.reportDate,
      });
      const periodEnd = (d: Desc) => d.days ? d.days[d.days.length - 1] : d.reportDate;
      const addIso = (day: string, n: number) => { const x = new Date(`${day}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return iso(x); };
      const cached = new Map<string, SaleRow[]>();
      const toStore: { vendor_number: string; report_type: string; day: string; rows: unknown }[] = [];
      const loadCache = async (descs: Desc[]) => {
        const byType = new Map<string, string[]>();
        for (const d of descs) {
          const k = cacheKey(d);
          if (!byType.has(k.type)) byType.set(k.type, []);
          byType.get(k.type)!.push(k.day);
          if (d.days && d.frequency !== "DAILY") {
            if (!byType.has("SALES_DAILY")) byType.set("SALES_DAILY", []);
            byType.get("SALES_DAILY")!.push(...d.days);
          }
        }
        try {
          for (const [type, days] of byType) {
            const uniq = [...new Set(days)];
            for (let i = 0; i < uniq.length; i += 200) {
              const { data } = await supabase.from("asc_report_days").select("day, rows")
                .eq("vendor_number", vendorNumber).eq("report_type", type).in("day", uniq.slice(i, i + 200));
              for (const c of (data ?? []) as { day: string; rows: SaleRow[] }[]) cached.set(`${type}|${c.day}`, c.rows ?? []);
            }
          }
        } catch { /* pas de table : sans cache */ }
      };
      const fetchOne = async (frequency: Desc["frequency"], reportDate: string, end: string): Promise<SaleRow[] | null> => {
        const k = cacheKey({ frequency, reportDate, bucket: "" });
        const hit = cached.get(`${k.type}|${k.day}`);
        if (hit) return hit;
        const r = await ascFetch(
          `/salesReports?filter[frequency]=${frequency}&filter[reportDate]=${reportDate}&filter[reportType]=SALES&filter[reportSubType]=SUMMARY&filter[vendorNumber]=${vendorNumber}`,
          token, { headers: { Accept: "application/a-gzip" } },
        );
        if (r.status === 404) {
          const settled = frequency === "MONTHLY" ? addIso(end, 15) <= yIso : addIso(end, 3) <= yIso;
          if (settled) toStore.push({ vendor_number: vendorNumber, report_type: k.type, day: k.day, rows: [] });
          return null; // pas (encore) de rapport
        }
        if (!r.ok) return [];
        try {
          const ds = new DecompressionStream("gzip");
          const text = await new Response((r.body as ReadableStream<Uint8Array>).pipeThrough(ds)).text();
          const rows = parseSales(text);
          if (end <= yIso) toStore.push({ vendor_number: vendorNumber, report_type: k.type, day: k.day, rows });
          return rows;
        } catch { return []; }
      };

      // Bounded concurrency so a year of reports doesn't hammer Apple at once.
      const mapPool = async <T, R>(items: T[], limit: number, fn: (x: T) => Promise<R>): Promise<R[]> => {
        const out: R[] = new Array(items.length);
        let i = 0;
        const worker = async () => { while (i < items.length) { const idx = i++; out[idx] = await fn(items[idx]); } };
        await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
        return out;
      };
      const fetchReport = async (d: Desc): Promise<{ bucket: string; rows: SaleRow[] }> => {
        const rows = await fetchOne(d.frequency, d.reportDate, periodEnd(d));
        if (rows !== null) return { bucket: d.bucket, rows };
        // Rapport hebdo ou mensuel pas encore publié : on lit ses jours.
        if (d.frequency !== "DAILY" && d.days && addIso(periodEnd(d), 40) > yIso) {
          const parts = await mapPool(d.days, 10, (day) => fetchOne("DAILY", day, day));
          return { bucket: d.bucket, rows: parts.flatMap((x) => x ?? []) };
        }
        return { bucket: d.bucket, rows: [] };
      };

      const fx = await getFx("EUR");
      const unconverted = new Set<string>();
      const lineValue = (row: SaleRow) => {
        const v = toBase(row.proceeds * row.units, row.currency, fx);
        if (v === null) { if (row.proceeds * row.units !== 0) unconverted.add(row.currency); return 0; }
        return v;
      };
      const r2 = (v: number) => Math.round(v * 100) / 100;
      // Mises à jour (types 7, 7F, 7T, F7) : ni téléchargement ni revenu, pas un produit.
      const UPDATE_TYPES = new Set(["7", "7F", "7T", "F7"]);

      type CountryAgg = { downloads: number; revenue: number };

      // ── current window: bucketed rows + totals + per-country breakdown ──────
      const curDescs = descriptorsFor(start, end);
      let cmpStart: Date | null = null, cmpEnd: Date | null = null;
      const compare = body.compare ?? "prev";
      if (compare !== "none") {
        if (compare === "year") {
          cmpStart = new Date(start); cmpStart.setUTCDate(cmpStart.getUTCDate() - 365);
          cmpEnd = new Date(end); cmpEnd.setUTCDate(cmpEnd.getUTCDate() - 365);
        } else {
          cmpEnd = new Date(start); cmpEnd.setUTCDate(cmpEnd.getUTCDate() - 1);
          cmpStart = new Date(cmpEnd); cmpStart.setUTCDate(cmpStart.getUTCDate() - (spanDays - 1));
        }
      }
      const cmpDescs = cmpStart && cmpEnd ? descriptorsFor(cmpStart, cmpEnd) : [];
      await loadCache([...curDescs, ...cmpDescs]);
      const [curReports, cmpReports] = await Promise.all([
        mapPool(curDescs, 20, fetchReport),
        mapPool(cmpDescs, 20, fetchReport),
      ]);
      if (toStore.length > 0) {
        const seen = new Set<string>();
        const uniq = toStore.filter((x) => { const k = `${x.report_type}|${x.day}`; if (seen.has(k)) return false; seen.add(k); return true; });
        for (let i = 0; i < uniq.length; i += 100) {
          await supabase.from("asc_report_days").upsert(uniq.slice(i, i + 100), { onConflict: "vendor_number,report_type,day" }).then(() => {}, () => {});
        }
      }

      const bucketMap = new Map<string, { downloads: number; revenue: number }>();
      const countryMap: Record<string, CountryAgg> = {};
      const currencyMap: Record<string, { units: number; proceeds: number; revenue: number | null }> = {};
      const productMap: Record<string, { sku: string; title: string; type: string; units: number; paidUnits: number; revenue: number; seen: string }> = {};
      let totalDownloads = 0, totalRevenue = 0;
      for (const rep of curReports) {
        let bd = bucketMap.get(rep.bucket);
        if (!bd) bucketMap.set(rep.bucket, bd = { downloads: 0, revenue: 0 });
        for (const row of rep.rows) {
          if (!keepRow(row.appleId, row.parentId)) continue;
          const isDownload = DOWNLOAD_TYPES.has(row.type);
          const lineRevenue = lineValue(row);
          if (isDownload) { bd.downloads += row.units; totalDownloads += row.units; }
          bd.revenue += lineRevenue; totalRevenue += lineRevenue;
          if (row.country) {
            const c = countryMap[row.country] ?? (countryMap[row.country] = { downloads: 0, revenue: 0 });
            if (isDownload) c.downloads += row.units;
            c.revenue += lineRevenue;
          }
          if (row.proceeds !== 0 && row.currency) {
            const cur = currencyMap[row.currency] ?? (currencyMap[row.currency] = { units: 0, proceeds: 0, revenue: 0 });
            cur.units += row.units;
            cur.proceeds += row.proceeds * row.units;
            const v = toBase(row.proceeds * row.units, row.currency, fx);
            cur.revenue = v === null || cur.revenue === null ? null : cur.revenue + v;
          }
          if (!UPDATE_TYPES.has(row.type) && (row.sku || row.title)) {
            const key = row.sku || row.title;
            const pr = productMap[key] ?? (productMap[key] = { sku: row.sku, title: row.title, type: row.type, units: 0, paidUnits: 0, revenue: 0, seen: rep.bucket });
            pr.units += row.units; pr.revenue += lineRevenue;
            if (row.proceeds > 0) pr.paidUnits += row.units;
            // Le nom le plus récent (une app renommée garde son SKU).
            if (rep.bucket > pr.seen && row.title) { pr.title = row.title; pr.seen = rep.bucket; }
          }
        }
      }
      totalRevenue = r2(totalRevenue);

      let rows = Array.from(bucketMap.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([date, v]) => ({ date, downloads: v.downloads, revenue: r2(v.revenue) }));
      // « Depuis le début » commence au premier mois avec une activité, pas il y a 5 ans.
      let fromIso = iso(start);
      if (range === "all") {
        const firstIdx = rows.findIndex((r) => r.downloads !== 0 || r.revenue !== 0);
        if (firstIdx > 0) rows = rows.slice(firstIdx);
        if (firstIdx >= 0 && rows.length > 0) fromIso = rows[0].date.length === 7 ? `${rows[0].date}-01` : rows[0].date;
      }

      const byCountry = Object.entries(countryMap)
        .map(([code, a]) => ({ code, downloads: a.downloads, revenue: r2(a.revenue) }))
        .filter((c) => c.revenue !== 0 || c.downloads !== 0)
        .sort((a, b) => b.revenue - a.revenue || b.downloads - a.downloads);
      const byCurrency = Object.entries(currencyMap)
        .map(([currency, a]) => ({
          currency, units: a.units, proceeds: r2(a.proceeds),
          revenue: a.revenue === null ? null : r2(a.revenue),
          rate: currency === (fx?.base ?? "EUR") ? 1 : (fx?.rates[currency] ?? null),
        }))
        .sort((a, b) => (b.revenue ?? 0) - (a.revenue ?? 0));
      const byProduct = Object.values(productMap)
        .map(({ seen: _seen, ...p }) => ({ ...p, revenue: r2(p.revenue) }))
        .filter((p) => p.units !== 0 || p.revenue !== 0)
        .sort((a, b) => b.revenue - a.revenue || b.units - a.units);

      // ── comparison window (previous period, or same window one year back) ───
      let previous: { downloads: number; revenue: number } | null = null;
      if (compare !== "none") {
        let d = 0, rev = 0;
        for (const rep of cmpReports) {
          for (const row of rep.rows) {
            if (!keepRow(row.appleId, row.parentId)) continue;
            if (DOWNLOAD_TYPES.has(row.type)) d += row.units;
            rev += lineValue(row);
          }
        }
        previous = { downloads: d, revenue: r2(rev) };
      }

      return respond({
        granularity, rangeDays: spanDays, range, compare,
        from: fromIso, to: iso(end),
        rows, totalDownloads, totalRevenue, previous,
        windowDays: spanDays, byCountry, byCurrency, byProduct,
        currency: fx?.base ?? "EUR",
        fx: fx ? { source: fx.source, date: fx.date } : null,
        unconverted: [...unconverted],
        dataThrough: iso(end),
      });
    }

    // ── get-finance-report ───────────────────────────────────────────────────
    // Rapport financier d'Apple (reportType FINANCIAL) d'UN mois fiscal : ce
    // qu'Apple doit vraiment pour ce mois, en devise locale, ligne par ligne.
    // C'est la colonne « Réel » de la Trésorerie, comme Appfigures (« Actual:
    // derived from financial reports »). `month` = mois fiscal au format YYYY-MM
    // du calendrier fiscal d'Apple (« 2026-12 » = mois fiscal de décembre 2026,
    // 29/11/2026 → 02/01/2027). regionCode ZZ = rapport consolidé, toutes régions.
    // Apple le publie après la clôture du mois fiscal : 404 = pas encore publié
    // (ou aucune vente ce mois-là). Le montant viré et le taux de change d'Apple
    // n'y sont pas (seulement dans App Store Connect, Paiements) : on renvoie
    // une conversion en euros ESTIMÉE au taux du jour, à côté des montants exacts.
    if (action === "get-finance-report") {
      const vendorNumber = (credRow.vendor_number ?? "").trim();
      if (!vendorNumber) {
        return respond({ error: "Add your Sales and Trends vendor number in Settings to load financial reports." }, 400);
      }
      const body = await req.json().catch(() => ({})) as { month?: string; regionCode?: string };
      const month = (body.month ?? "").trim();
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
        return respond({ error: "month must be a fiscal month in YYYY-MM format." }, 400);
      }
      const regionCode = /^[A-Z0-9]{2}$/.test((body.regionCode ?? "").trim()) ? body.regionCode!.trim() : "ZZ";

      const r = await ascFetch(
        `/financeReports?filter[reportType]=FINANCIAL&filter[regionCode]=${regionCode}&filter[reportDate]=${month}&filter[vendorNumber]=${vendorNumber}`,
        token, { headers: { Accept: "application/a-gzip" } },
      );
      if (r.status === 404) {
        let detail = "";
        try { detail = String((await r.json())?.errors?.[0]?.detail ?? ""); } catch { /* corps vide */ }
        return respond({ month, regionCode, available: false, detail });
      }
      if (!r.ok) {
        let detail = "";
        try { detail = String((await r.json())?.errors?.[0]?.detail ?? ""); } catch { /* corps vide */ }
        return respond({ error: detail || `Apple returned ${r.status} for the financial report.`, month }, r.status);
      }

      let text = "";
      try {
        const ds = new DecompressionStream("gzip") as unknown as TransformStream<Uint8Array, Uint8Array>;
        text = await new Response((r.body as ReadableStream<Uint8Array>).pipeThrough(ds)).text();
      } catch {
        return respond({ error: "Unreadable financial report.", month }, 502);
      }

      // Le TSV : une ligne d'en-têtes, les lignes de ventes (datées MM/DD/YYYY),
      // puis des lignes de totaux « Clé<TAB>valeur » et, selon le rapport, un
      // petit tableau récapitulatif (son propre en-tête, ses lignes). Tout est lu
      // PAR NOM DE COLONNE, rien par position.
      const lines = text.split("\n").map((l) => l.replace(/\r$/, ""));
      const headerIdx = lines.findIndex((l) => l.includes("\t") && /Start Date/i.test(l) && /Partner Share/i.test(l));
      const headers = headerIdx >= 0 ? lines[headerIdx].split("\t").map((h) => h.trim()) : [];
      const col = (name: string) => headers.findIndex((h) => h.toLowerCase() === name.toLowerCase());
      const iStart = col("Start Date"), iEnd = col("End Date"), iVendorId = col("Vendor Identifier");
      const iQty = col("Quantity"), iShare = col("Partner Share"), iExt = col("Extended Partner Share");
      const iCur = col("Partner Share Currency"), iSale = col("Sales or Return"), iAppleId = col("Apple Identifier");
      const iTitle = col("Title"), iType = col("Product Type Identifier"), iCountry = col("Country Of Sale");
      const iPrice = col("Customer Price"), iCustCur = col("Customer Currency");
      const at = (c: string[], i: number) => (i >= 0 ? (c[i] ?? "").trim() : "");
      const num = (s: string) => parseFloat((s || "0").replace(/,/g, "")) || 0;
      const DATE = /^\d{2}\/\d{2}\/\d{4}$/;
      // Dates du rapport au format MM/DD/YYYY → YYYY-MM-DD.
      const isoDay = (s: string) => {
        const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
        return m ? `${m[3]}-${m[1]}-${m[2]}` : s;
      };

      type FinRow = {
        start: string; end: string; sku: string; appleId: string; title: string; productType: string;
        country: string; quantity: number; partnerShare: number; amount: number; currency: string;
        salesOrReturn: string; customerPrice: number; customerCurrency: string;
      };
      const rows: FinRow[] = [];
      const trailer: Record<string, string> = {};
      const summary: Record<string, string>[] = [];
      let summaryHeaders: string[] | null = null;
      if (headerIdx >= 0) {
        for (const line of lines.slice(headerIdx + 1)) {
          if (!line.trim()) { summaryHeaders = null; continue; }
          const c = line.split("\t").map((x) => x.trim());
          if (DATE.test(c[0] ?? "")) {
            rows.push({
              start: isoDay(at(c, iStart)), end: isoDay(at(c, iEnd)),
              sku: at(c, iVendorId), appleId: at(c, iAppleId), title: at(c, iTitle), productType: at(c, iType),
              country: at(c, iCountry).toUpperCase(),
              quantity: parseInt(at(c, iQty) || "0", 10) || 0,
              partnerShare: num(at(c, iShare)), amount: num(at(c, iExt)),
              currency: at(c, iCur).toUpperCase(), salesOrReturn: at(c, iSale),
              customerPrice: num(at(c, iPrice)), customerCurrency: at(c, iCustCur).toUpperCase(),
            });
            continue;
          }
          // « Total_Rows<TAB>1 » : une clé, une valeur.
          if (c.length === 2 && /^[A-Za-z_ ]+$/.test(c[0]) && !summaryHeaders) { trailer[c[0]] = c[1]; continue; }
          // Ligne d'en-tête d'un récapitulatif : que du texte, aucun chiffre.
          if (!summaryHeaders && c.every((x) => x !== "" && !/\d/.test(x))) { summaryHeaders = c; continue; }
          if (summaryHeaders) {
            summary.push(Object.fromEntries(summaryHeaders.map((h, i) => [h, c[i] ?? ""])));
          }
        }
      }

      const fx = await getFx("EUR");
      const r2 = (v: number) => Math.round(v * 100) / 100;
      const curMap: Record<string, { units: number; amount: number }> = {};
      for (const row of rows) {
        const k = row.currency || "?";
        const cur = curMap[k] ?? (curMap[k] = { units: 0, amount: 0 });
        cur.units += row.quantity;
        cur.amount += row.amount;
      }
      const unconverted: string[] = [];
      let totalEur = 0;
      const byCurrency = Object.entries(curMap).map(([currency, a]) => {
        const eur = toBase(a.amount, currency, fx);
        if (eur === null) unconverted.push(currency); else totalEur += eur;
        return {
          currency, units: a.units, amount: r2(a.amount),
          revenue: eur === null ? null : r2(eur),
          rate: currency === (fx?.base ?? "EUR") ? 1 : (fx?.rates[currency] ?? null),
        };
      }).sort((a, b) => (b.revenue ?? 0) - (a.revenue ?? 0));

      const starts = rows.map((x) => x.start).filter(Boolean).sort();
      const ends = rows.map((x) => x.end).filter(Boolean).sort();
      return respond({
        month, regionCode, available: true,
        start: starts[0] ?? null, end: ends[ends.length - 1] ?? null,
        rows, byCurrency, trailer, summary,
        totalRevenue: r2(totalEur),
        // Vrai seulement si tout est déjà en euros : sinon c'est une estimation au taux du jour.
        exactInBase: byCurrency.every((c) => c.currency === (fx?.base ?? "EUR")),
        currency: fx?.base ?? "EUR",
        fx: fx ? { source: fx.source, date: fx.date } : null,
        unconverted,
      });
    }

    // ── get-ratings ──────────────────────────────────────────────────────────
    if (action === "get-ratings") {
      const body = await req.json() as { appId: string; limit?: number };
      const limit = Math.min(body.limit ?? 10, 200);
      const r = await ascFetch(`/apps/${body.appId}/customerReviews?sort=-createdDate&limit=${limit}&include=response`, token);
      const data = await json<{ data?: { id: string; attributes: Record<string, unknown>; relationships?: Record<string, { data?: { id: string } | null }> }[]; included?: { id: string; attributes: Record<string, unknown> }[] }>(r);
      if (!r.ok) return respond({ error: "Cannot fetch reviews" }, r.status);

      // Map included developer responses by their id.
      const responseById: Record<string, { body: string; state: string }> = {};
      for (const inc of (data.included ?? [])) {
        responseById[inc.id] = {
          body: (inc.attributes.responseBody as string) ?? "",
          state: (inc.attributes.state as string) ?? "",
        };
      }

      const ratingRes = await ascFetch(`/apps/${body.appId}?fields[apps]=averageUserRating,userRatingCount`, token);
      const ratingData = await json<{ data?: { attributes: Record<string, unknown> } }>(ratingRes);
      const attrs = ratingData.data?.attributes ?? {};

      return respond({
        averageRating: attrs.averageUserRating ?? null,
        ratingCount: attrs.userRatingCount ?? null,
        reviews: (data.data ?? []).map((rev) => {
          const respId = rev.relationships?.response?.data?.id;
          const existing = respId ? responseById[respId] : undefined;
          return {
            id: rev.id,
            rating: rev.attributes.rating,
            title: rev.attributes.title,
            body: rev.attributes.body,
            territory: rev.attributes.territory,
            createdDate: rev.attributes.createdDate,
            reviewerNickname: rev.attributes.reviewerNickname,
            responseBody: existing?.body ?? null,
            // État réel chez Apple : PENDING_PUBLISH (en attente) ou PUBLISHED (en ligne).
            responseState: existing?.state ?? null,
          };
        }),
      });
    }

    // ── respond-review ────────────────────────────────────────────────────────
    // Publishes (or updates) the developer response to a customer review.
    if (action === "respond-review") {
      const body = await req.json() as { reviewId: string; responseBody: string };
      if (!body.reviewId || !body.responseBody?.trim()) {
        return respond({ error: "Review and response text are required." }, 400);
      }
      // Is there already a response to update?
      const exRes = await ascFetch(`/customerReviews/${body.reviewId}/response`, token);
      let existingId: string | null = null;
      if (exRes.ok) {
        const d = await json<{ data?: { id: string } | null }>(exRes);
        existingId = d.data?.id ?? null;
      }
      let r: Response;
      if (existingId) {
        r = await ascFetch(`/customerReviewResponses/${existingId}`, token, {
          method: "PATCH",
          body: JSON.stringify({
            data: { type: "customerReviewResponses", id: existingId, attributes: { responseBody: body.responseBody } },
          }),
        });
      } else {
        r = await ascFetch(`/customerReviewResponses`, token, {
          method: "POST",
          body: JSON.stringify({
            data: {
              type: "customerReviewResponses",
              attributes: { responseBody: body.responseBody },
              relationships: { review: { data: { type: "customerReviews", id: body.reviewId } } },
            },
          }),
        });
      }
      if (!r.ok) {
        const d = await json<{ errors?: { detail: string }[] }>(r);
        return respond({ error: d.errors?.[0]?.detail ?? "Failed to publish response" }, r.status);
      }
      return respond({ success: true });
    }

    // ── get-subscription-summary ─────────────────────────────────────────────
    if (action === "get-subscription-summary") {
      const body = await req.json() as { appId: string };
      const r = await ascFetch(`/apps/${body.appId}/subscriptions?limit=50`, token);
      const data = await json<{ data?: { id: string; attributes: Record<string, unknown> }[] }>(r);
      if (!r.ok) return respond({ subscriptions: [] });
      return respond({ subscriptions: data.data ?? [] });
    }

    // ── get-subscriptions ────────────────────────────────────────────────────
    // Real subscription metrics from Apple's daily SUBSCRIPTION (snapshot of
    // active subs + proceeds) and SUBSCRIPTION_EVENT (subscribe / renew / cancel)
    // reports. Parsed by COLUMN NAME from the TSV header, so it stays correct
    // across Apple's report-version column shuffles. Returns the current window
    // and the previous one (for deltas). Empty until the app has subscribers; no
    // value is ever fabricated.
    if (action === "get-subscriptions") {
      // 11/12/2026 : refait. Avant : 30 jours max glissants, 3 événements seulement
      // (essais et conversions d'essai jamais comptés, abonnés « nouveaux » à 0 alors que
      // Vision avait converti un essai le 30/11), lignes de toutes les apps du compte
      // (colonne « App Apple ID » jamais lue). Maintenant : la même période que les
      // ventes (from/to), tous les événements utiles, une série par jour, et chaque
      // rapport quotidien déjà lu gardé dans `asc_report_days` (il ne change plus).
      const vendorNumber = (credRow.vendor_number ?? "").trim();
      if (!vendorNumber) {
        return respond({ error: "Ajoute ton numéro de vendeur dans les réglages pour charger les abonnements." }, 400);
      }
      const body = await req.json().catch(() => ({})) as { rangeDays?: number; ascAppId?: string; from?: string; to?: string };
      const SUB_VERSION = "1_4", EVT_VERSION = "1_4";
      const isDay = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);
      const addDays = (day: string, n: number) => { const d = new Date(day + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
      const yesterday = addDays(new Date().toISOString().slice(0, 10), -1);
      let to = isDay(body.to) ? body.to! : yesterday;
      if (to > yesterday) to = yesterday;
      let from = isDay(body.from) ? body.from! : addDays(to, -(Math.min(Math.max(body.rangeDays ?? 30, 1), 400) - 1));
      if (from > to) from = to;
      // Plafond : 400 jours (un rapport par jour chez Apple, pas de rapport mensuel).
      if (addDays(from, 400) < to) from = addDays(to, -399);
      const curDates: string[] = []; for (let d = from; d <= to; d = addDays(d, 1)) curDates.push(d);
      const n = curDates.length;
      const prevDates: string[] = []; for (let i = n; i >= 1; i--) prevDates.push(addDays(from, -i));

      const wantAppId = (body.ascAppId ?? "").trim();
      const keepSubRow = (row: Record<string, string>): boolean => {
        if (!wantAppId) return true;
        const id = (row["App Apple ID"] ?? row["App Apple Identifier"] ?? row["Apple Identifier"] ?? "").trim();
        return !id || id === wantAppId;
      };

      const parseTsv = (text: string): Record<string, string>[] => {
        const lines = text.split("\n").filter((l) => l.trim().length > 0);
        if (lines.length < 2) return [];
        const headers = lines[0].split("\t").map((h) => h.trim());
        return lines.slice(1).map((line) => {
          const cols = line.split("\t");
          const row: Record<string, string> = {};
          headers.forEach((h, i) => (row[h] = (cols[i] ?? "").trim()));
          return row;
        });
      };
      const KEEP_COLS: Record<string, string[]> = {
        SUBSCRIPTION_EVENT: ["Event", "Event Date", "Quantity", "App Apple ID", "App Apple Identifier", "Apple Identifier", "Country", "Subscription Offer Type", "Standard Subscription Duration", "Subscription Name"],
        SUBSCRIPTION: ["App Apple ID", "App Apple Identifier", "Apple Identifier", "Developer Proceeds", "Customer Price", "Proceeds Currency", "Standard Subscription Duration", "Active Standard Price Subscriptions", "Active Free Trial Introductory Offer Subscriptions", "Active Pay Up Front Introductory Offer Subscriptions", "Active Pay As You Go Introductory Offer Subscriptions"],
      };
      const slim = (rows: Record<string, string>[], type: string) =>
        rows.map((r) => Object.fromEntries(KEEP_COLS[type].filter((k) => r[k] != null && r[k] !== "").map((k) => [k, r[k]])));
      const fetchReport = async (date: string, reportType: string, version: string): Promise<{ ok: boolean; rows: Record<string, string>[] }> => {
        const r = await ascFetch(
          `/salesReports?filter[frequency]=DAILY&filter[reportDate]=${date}&filter[reportType]=${reportType}&filter[reportSubType]=SUMMARY&filter[vendorNumber]=${vendorNumber}&filter[version]=${version}`,
          token, { headers: { Accept: "application/a-gzip" } },
        );
        // 404 = pas de rapport ce jour-là (aucune activité) : c'est une réponse définitive.
        if (r.status === 404) return { ok: true, rows: [] };
        if (!r.ok) return { ok: false, rows: [] };
        try {
          const ds = new DecompressionStream("gzip");
          const text = await new Response((r.body as ReadableStream<Uint8Array>).pipeThrough(ds)).text();
          return { ok: true, rows: slim(parseTsv(text), reportType) };
        } catch { return { ok: false, rows: [] }; }
      };
      // Rapports quotidiens par jour, depuis le cache puis Apple (10 en parallèle).
      const stable = addDays(yesterday, -3); // au-delà, Apple ne republie plus le jour
      const daily = async (dates: string[], reportType: string, version: string) => {
        const out = new Map<string, Record<string, string>[]>();
        if (dates.length === 0) return out;
        try {
          for (let i = 0; i < dates.length; i += 200) {
            const { data } = await supabase.from("asc_report_days").select("day, rows")
              .eq("vendor_number", vendorNumber).eq("report_type", reportType).in("day", dates.slice(i, i + 200));
            for (const c of (data ?? []) as { day: string; rows: Record<string, string>[] }[]) out.set(c.day, c.rows ?? []);
          }
        } catch { /* pas de table : sans cache */ }
        const missing = dates.filter((d) => !out.has(d));
        const fresh: { vendor_number: string; report_type: string; day: string; rows: unknown }[] = [];
        for (let i = 0; i < missing.length; i += 10) {
          const batch = missing.slice(i, i + 10);
          const res = await Promise.all(batch.map((d) => fetchReport(d, reportType, version).catch(() => ({ ok: false, rows: [] as Record<string, string>[] }))));
          res.forEach((r, k) => {
            out.set(batch[k], r.rows);
            if (r.ok && batch[k] <= stable) fresh.push({ vendor_number: vendorNumber, report_type: reportType, day: batch[k], rows: r.rows });
          });
        }
        if (fresh.length > 0) {
          await supabase.from("asc_report_days").upsert(fresh, { onConflict: "vendor_number,report_type,day" }).then(() => {}, () => {});
        }
        return out;
      };

      const num = (s: string | undefined) => { const v = parseFloat((s ?? "").replace(",", ".")); return Number.isFinite(v) ? v : 0; };
      const monthlyFactor = (duration: string): number => {
        const d = (duration || "").toLowerCase();
        if (d.includes("year")) return 1 / 12;
        if (d.includes("6 month")) return 1 / 6;
        if (d.includes("3 month")) return 1 / 3;
        if (d.includes("2 month")) return 1 / 2;
        if (d.includes("month")) return 1;
        if (d.includes("week")) return 4.345;
        if (d.includes("day")) return 30;
        return 1;
      };
      const PAID_COLS = ["Active Standard Price Subscriptions", "Active Pay Up Front Introductory Offer Subscriptions", "Active Pay As You Go Introductory Offer Subscriptions"];
      const TRIAL_COL = "Active Free Trial Introductory Offer Subscriptions";
      // Photo au dernier jour de la période qui a un rapport : abonnés payants, essais
      // en cours, MRR (seuls les payants comptent dans le MRR, comme RevenueCat).
      const fx = await getFx("EUR");
      const snapshotFor = async (dates: string[]) => {
        const tail = dates.slice(-7).reverse();
        const reps = await daily(tail, "SUBSCRIPTION", SUB_VERSION);
        for (const date of tail) {
          const rows = reps.get(date) ?? [];
          if (rows.length === 0) continue;
          let paid = 0, trials = 0, mrr = 0;
          for (const row of rows) {
            if (!keepSubRow(row)) continue;
            const p = PAID_COLS.reduce((s, c) => s + num(row[c]), 0);
            trials += num(row[TRIAL_COL]);
            if (p <= 0) continue;
            paid += p;
            // Montant dans la devise du pays de l'abonné : converti avant de sommer.
            const proceeds = toBase(num(row["Developer Proceeds"]), row["Proceeds Currency"] ?? "", fx) ?? 0;
            mrr += proceeds * monthlyFactor(row["Standard Subscription Duration"] ?? "") * p;
          }
          return { date, paid, trials, mrr: Math.round(mrr * 100) / 100 };
        }
        return { date: null as string | null, paid: 0, trials: 0, mrr: 0 };
      };
      type Ev = { trials: number; conversions: number; newPaid: number; renewals: number; cancellations: number; trialCancellations: number; billingIssues: number; offerCodes: number; refunds: number };
      const zero = (): Ev => ({ trials: 0, conversions: 0, newPaid: 0, renewals: 0, cancellations: 0, trialCancellations: 0, billingIssues: 0, offerCodes: 0, refunds: 0 });
      const classify = (event: string): keyof Ev | null => {
        const e = event.toLowerCase();
        if (e === "start introductory offer" || e === "start free trial") return "trials";
        if (e === "paid subscription from introductory offer") return "conversions";
        if (e === "subscribe") return "newPaid";
        if (e === "renew" || e === "renewal from billing retry") return "renewals";
        if (e === "cancel" || e === "canceled from billing retry") return "cancellations";
        if (e.startsWith("billing retry")) return "billingIssues";
        if (e === "start offer code" || e === "start promotional offer") return "offerCodes";
        if (e.startsWith("refund")) return "refunds";
        return null;
      };
      const eventsFor = async (dates: string[]) => {
        const totals = zero();
        const byDay: Record<string, Ev> = {};
        // Un événement est compté au jour où il s'est produit (« Event Date »). Le
        // rapport d'Apple est daté à l'heure du Pacifique : un essai pris le 4 au matin
        // à Paris peut tomber dans le rapport du 3. On lit donc un jour de plus de
        // chaque côté, puis on garde les événements dont la date est dans la période.
        const first = dates[0], last = dates[dates.length - 1];
        const span = [addDays(first, -1), ...dates, ...(addDays(last, 1) <= yesterday ? [addDays(last, 1)] : [])];
        const reps = await daily(span, "SUBSCRIPTION_EVENT", EVT_VERSION);
        for (const date of span) {
          for (const row of reps.get(date) ?? []) {
            if (!keepSubRow(row)) continue;
            let k = classify(row["Event"] ?? "");
            if (!k) continue;
            // Une annulation pendant l'essai (ou un paiement refusé à sa fin) n'est pas
            // un abonné payant perdu : RevenueCat les sépare, nous aussi.
            if (k === "cancellations" && /free trial/i.test(row["Subscription Offer Type"] ?? "")) k = "trialCancellations";
            const qty = num(row["Quantity"]) || 1;
            const day = isDay(row["Event Date"]) ? row["Event Date"] : date;
            if (day < first || day > last) continue;
            totals[k] += qty;
            (byDay[day] ?? (byDay[day] = zero()))[k] += qty;
          }
        }
        // Un essai converti est aussi un nouvel abonné payant.
        totals.newPaid += totals.conversions;
        for (const v of Object.values(byDay)) v.newPaid += v.conversions;
        return { totals, byDay };
      };

      const [snap, prevSnap, ev, prevEv] = await Promise.all([
        snapshotFor(curDates), snapshotFor(prevDates), eventsFor(curDates), eventsFor(prevDates),
      ]);
      const rate = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);
      const pack = (s: { paid: number; trials: number; mrr: number }, e: Ev) => ({
        activeSubscribers: s.paid,
        activeTrials: s.trials,
        mrr: s.mrr,
        arr: Math.round(s.mrr * 12 * 100) / 100,
        newSubscribers: e.newPaid,
        trialsStarted: e.trials,
        trialConversions: e.conversions,
        // Conversion d'essai = essais convertis / essais commencés sur la période.
        trialConversionRate: rate(e.conversions, e.trials),
        cancellations: e.cancellations,
        trialCancellations: e.trialCancellations,
        renewals: e.renewals,
        billingIssues: e.billingIssues,
        offerCodes: e.offerCodes,
        refunds: e.refunds,
        renewalRate: (e.renewals + e.cancellations) > 0 ? Math.round((e.renewals / (e.renewals + e.cancellations)) * 100) : null,
        churnRate: null as number | null,
      });
      const current = pack(snap, ev.totals);
      const previous = pack(prevSnap, prevEv.totals);
      // Résiliation (churn) façon RevenueCat : abonnés PAYANTS perdus / payants en début de période.
      current.churnRate = prevSnap.paid > 0 ? Math.round((ev.totals.cancellations / prevSnap.paid) * 100) : null;

      return respond({
        from, to, rangeDays: n,
        currency: fx?.base ?? "EUR",
        snapshotDate: snap.date,
        current, previous,
        byDay: ev.byDay,
      });
    }

    // ── get-app-analytics ──────────────────────────────────────────────────────
    // Impressions + vues de page produit (= CVR App Store) via l'API App Store
    // Connect Analytics Reports. Pipeline asynchrone d'Apple ; on crée une requête
    // ONGOING si besoin (Apple commence alors à générer les rapports → prêt au
    // lancement). TRÈS DÉFENSIF : ne jette jamais, renvoie un statut structuré
    // (`pending` tant qu'il n'y a pas de données, `ready` avec les chiffres sinon).
    if (action === "get-app-analytics") {
      // 11/12/2026 : refait. Avant, on prenait les 14 PREMIERS rapports de la liste
      // d'Apple (les plus anciens : 3 au 18 novembre pour Vision), quelle que soit la
      // période choisie, et on retéléchargeait tout à chaque ouverture (9 s).
      // Maintenant : la période demandée (from/to), tous les rapports quotidiens
      // paginés et triés, téléchargés en parallèle, et chaque rapport déjà lu est gardé
      // dans `asc_analytics_instances` (un rapport publié ne change plus).
      const body = await req.json().catch(() => ({})) as { ascAppId?: string; from?: string; to?: string };
      const appId = (body.ascAppId ?? "").trim();
      if (!appId) return respond({ status: "pending", reason: "no-app" });
      const isDay = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);
      const dayOff = (n: number) => { const d = new Date(); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
      const to = isDay(body.to) ? body.to! : dayOff(1);
      const from = isDay(body.from) ? body.from! : dayOff(30);

      // Parse le TSV « App Store Discovery and Engagement » : impressions et vues de
      // page produit, par jour (colonne Date). Noms de colonnes lus dans l'en-tête.
      const parseEngagement = (text: string, fallbackDate?: string) => {
        const lines = text.split("\n").filter((l) => l.trim().length > 0);
        const days: Record<string, { impressions: number; pageViews: number }> = {};
        if (lines.length < 2) return days;
        const headers = lines[0].split("\t").map((h) => h.trim());
        const iEvent = headers.findIndex((h) => /^event$/i.test(h));
        const iCounts = headers.findIndex((h) => /^counts?$/i.test(h));
        const iDate = headers.findIndex((h) => /^date$/i.test(h));
        if (iEvent < 0 || iCounts < 0) return days;
        for (const line of lines.slice(1)) {
          const c = line.split("\t");
          const ev = (c[iEvent] ?? "").toLowerCase();
          const cnt = parseInt((c[iCounts] ?? "0").replace(/[^0-9-]/g, ""), 10) || 0;
          const isImp = ev.includes("impression");
          const isPv = ev.includes("page view") || ev.includes("page_view") || ev.includes("product page");
          if (!isImp && !isPv) continue;
          const day = iDate >= 0 ? (c[iDate] ?? "").trim() : (fallbackDate ?? "");
          if (!day) continue;
          const b = days[day] ?? (days[day] = { impressions: 0, pageViews: 0 });
          if (isImp) b.impressions += cnt; else b.pageViews += cnt;
        }
        return days;
      };

      try {
        // 1) La requête de rapport ONGOING de l'app (créée si absente).
        let requestId: string | null = null;
        const reqList = await ascFetch(`/apps/${appId}/analyticsReportRequests?limit=50`, token);
        if (reqList.ok) {
          const j = await json<{ data?: { id: string; attributes?: { accessType?: string; stoppedDueToInactivity?: boolean } }[] }>(reqList);
          const ongoing = (j.data ?? []).find((r) => r.attributes?.accessType === "ONGOING" && !r.attributes?.stoppedDueToInactivity);
          requestId = ongoing?.id ?? (j.data ?? [])[0]?.id ?? null;
        }
        if (!requestId) {
          const createRes = await ascFetch(`/analyticsReportRequests`, token, {
            method: "POST",
            body: JSON.stringify({ data: { type: "analyticsReportRequests", attributes: { accessType: "ONGOING" }, relationships: { app: { data: { type: "apps", id: appId } } } } }),
          });
          return respond({ status: "pending", reason: createRes.ok ? "report-requested" : "request-unavailable" });
        }

        // 2) Le rapport « App Store Discovery and Engagement » (standard de préférence).
        const repRes = await ascFetch(`/analyticsReportRequests/${requestId}/reports?filter[category]=APP_STORE_ENGAGEMENT&limit=200`, token);
        if (!repRes.ok) return respond({ status: "pending", reason: "reports-not-ready" });
        const repJson = await json<{ data?: { id: string; attributes?: { name?: string } }[] }>(repRes);
        const reps = repJson.data ?? [];
        const named = (s: string) => reps.find((r) => (r.attributes?.name ?? "").toLowerCase().includes(s));
        const report = named("discovery and engagement standard") ?? named("discovery and engagement") ?? reps[0];
        if (!report) return respond({ status: "pending", reason: "no-engagement-report" });

        // 3) TOUS les rapports quotidiens (paginés), triés par date.
        type Inst = { id: string; attributes?: { processingDate?: string } };
        const all: Inst[] = [];
        let next: string | null = `/analyticsReports/${report.id}/instances?filter[granularity]=DAILY&limit=200`;
        for (let page = 0; page < 10 && next; page++) {
          const r = await ascFetch(next, token);
          if (!r.ok) break;
          const j = await json<{ data?: Inst[]; links?: { next?: string } }>(r);
          all.push(...(j.data ?? []));
          next = j.links?.next ? j.links.next.replace(ASC_BASE, "") : null;
        }
        if (all.length === 0) return respond({ status: "pending", reason: "instances-empty" });
        const dated = all
          .map((i) => ({ id: i.id, date: i.attributes?.processingDate ?? "" }))
          .filter((i) => isDay(i.date))
          .sort((a, b) => a.date.localeCompare(b.date));
        const firstAvailable = dated[0]?.date ?? null;
        const lastAvailable = dated[dated.length - 1]?.date ?? null;
        // Un rapport traité le jour P contient les données du jour P (parfois P-1) :
        // on prend une marge de 2 jours après `to`, puis on ne garde que les jours demandés.
        const toPlus = (() => { const d = new Date(to + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + 2); return d.toISOString().slice(0, 10); })();
        const wanted = dated.filter((i) => i.date >= from && i.date <= toPlus);

        // 4) Rapports déjà lus = cache ; les autres sont téléchargés en parallèle.
        const cache = new Map<string, Record<string, { impressions: number; pageViews: number }>>();
        if (wanted.length > 0) {
          const { data: cached } = await supabase
            .from("asc_analytics_instances")
            .select("instance_id, days")
            .in("instance_id", wanted.map((w) => w.id));
          for (const c of (cached ?? []) as { instance_id: string; days: Record<string, { impressions: number; pageViews: number }> }[]) cache.set(c.instance_id, c.days ?? {});
        }
        const missing = wanted.filter((w) => !cache.has(w.id));
        const readInstance = async (inst: { id: string; date: string }) => {
          const days: Record<string, { impressions: number; pageViews: number }> = {};
          const segRes = await ascFetch(`/analyticsReportInstances/${inst.id}/segments`, token);
          if (!segRes.ok) return null;
          const segJson = await json<{ data?: { attributes?: { url?: string } }[] }>(segRes);
          for (const seg of segJson.data ?? []) {
            const u = seg.attributes?.url;
            if (!u) continue;
            try {
              const dl = await fetch(u);
              if (!dl.ok || !dl.body) continue;
              const ds = new DecompressionStream("gzip");
              const text = await new Response((dl.body as ReadableStream<Uint8Array>).pipeThrough(ds)).text();
              for (const [d, v] of Object.entries(parseEngagement(text, inst.date))) {
                const b = days[d] ?? (days[d] = { impressions: 0, pageViews: 0 });
                b.impressions += v.impressions; b.pageViews += v.pageViews;
              }
            } catch { /* segment illisible : on saute */ }
          }
          return days;
        };
        const fresh: { instance_id: string; asc_app_id: string; processing_date: string; days: unknown }[] = [];
        for (let i = 0; i < missing.length; i += 8) {
          const batch = missing.slice(i, i + 8);
          const res = await Promise.all(batch.map((m) => readInstance(m).catch(() => null)));
          res.forEach((days, k) => {
            if (!days) return;
            cache.set(batch[k].id, days);
            fresh.push({ instance_id: batch[k].id, asc_app_id: appId, processing_date: batch[k].date, days });
          });
        }
        if (fresh.length > 0) {
          // Sans la table (migration pas encore appliquée), on continue sans cache.
          await supabase.from("asc_analytics_instances").upsert(fresh, { onConflict: "instance_id" }).then(() => {}, () => {});
        }

        // 5) Agrégation sur les jours demandés.
        const byDay: Record<string, { impressions: number; pageViews: number }> = {};
        for (const w of wanted) {
          for (const [d, v] of Object.entries(cache.get(w.id) ?? {})) {
            if (d < from || d > to) continue;
            const b = byDay[d] ?? (byDay[d] = { impressions: 0, pageViews: 0 });
            b.impressions += v.impressions; b.pageViews += v.pageViews;
          }
        }
        let impressions = 0, pageViews = 0;
        for (const v of Object.values(byDay)) { impressions += v.impressions; pageViews += v.pageViews; }
        const covered = Object.keys(byDay).length;
        if (covered === 0) {
          return respond({ status: "ready", impressions: 0, pageViews: 0, byDay, from, to, covered: 0, firstAvailable, lastAvailable });
        }
        return respond({ status: "ready", impressions, pageViews, byDay, from, to, covered, firstAvailable, lastAvailable });
      } catch (_e) {
        return respond({ status: "pending", reason: "error" });
      }
    }

    return respond({ error: "Unknown action" }, 400);

  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return respond({ error: message }, 500);
  }
});
