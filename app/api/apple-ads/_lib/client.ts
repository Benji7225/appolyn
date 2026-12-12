// Client Apple Ads (Campaign Management API v5), LECTURE SEULE.
//
// Seuls appels faits ici : jeton OAuth, GET /acls, GET /campaigns, POST /reports/campaigns
// (un rapport est une requête de lecture, même si Apple la passe en POST). Aucune création,
// modification, relance de campagne ni d'enchère : ce fichier n'a pas de fonction pour ça.
//
// Mise en place copiée d'AppTweak / SplitMetrics / MobileAction (connexion par clé API
// avec un utilisateur API en lecture seule) et de la doc Apple « Implementing OAuth for the
// Apple Search Ads API » : client secret = JWT ES256 signé avec la clé privée, valable
// 180 jours au plus ; jeton d'accès d'une heure.
import { createPrivateKey, createPublicKey, generateKeyPairSync, sign, type KeyObject } from 'node:crypto';

export const ADS_API = 'https://api.searchads.apple.com/api/v5';
const TOKEN_URL = 'https://appleid.apple.com/auth/oauth2/token';

export type AdsIds = { clientId: string; teamId: string; keyId: string };

const b64u = (b: Buffer | string) => Buffer.from(b).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');

// Paire de clés EC P-256 : la publique se colle chez Apple, la privée reste chez nous.
export function generateKeyPair(): { privatePem: string; publicPem: string } {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  return {
    privatePem: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
    publicPem: publicKey.export({ type: 'spki', format: 'pem' }).toString(),
  };
}

// Clé privée importée (si le dev a déjà la sienne) : on vérifie que c'est bien une P-256.
export function readPrivateKey(pem: string): { key: KeyObject; publicPem: string } {
  const key = createPrivateKey(pem);
  const details = key.asymmetricKeyDetails;
  if (key.asymmetricKeyType !== 'ec' || (details?.namedCurve && details.namedCurve !== 'prime256v1')) {
    throw new Error('Clé refusée : Apple Ads demande une clé EC P-256 (prime256v1).');
  }
  return { key, publicPem: createPublicKey(key).export({ type: 'spki', format: 'pem' }).toString() };
}

export function clientSecret(ids: AdsIds, privatePem: string, now = Math.floor(Date.now() / 1000)): string {
  const header = b64u(JSON.stringify({ alg: 'ES256', kid: ids.keyId }));
  const payload = b64u(JSON.stringify({
    sub: ids.clientId, aud: 'https://appleid.apple.com', iat: now, exp: now + 86400 * 180, iss: ids.teamId,
  }));
  const data = `${header}.${payload}`;
  const sig = sign('sha256', Buffer.from(data), { key: createPrivateKey(privatePem), dsaEncoding: 'ieee-p1363' });
  return `${data}.${b64u(sig)}`;
}

export class AdsError extends Error {
  status: number;
  step: 'token' | 'acls' | 'campaigns' | 'report';
  constructor(message: string, status: number, step: 'token' | 'acls' | 'campaigns' | 'report') {
    super(message);
    this.status = status;
    this.step = step;
  }
}

export async function accessToken(ids: AdsIds, privatePem: string): Promise<string> {
  const body = new URLSearchParams({
    grant_type: 'client_credentials', client_id: ids.clientId, client_secret: clientSecret(ids, privatePem), scope: 'searchadsorg',
  });
  const r = await fetch(TOKEN_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body, cache: 'no-store' });
  const j = await r.json().catch(() => ({})) as { access_token?: string; error?: string; error_description?: string };
  if (!r.ok || !j.access_token) {
    const why = j.error === 'invalid_client'
      ? 'Apple refuse ces identifiants : vérifie le clientId, le teamId et le keyId, et que la clé publique collée chez Apple est bien celle affichée ici.'
      : `Apple a refusé la connexion (${j.error ?? r.status}).`;
    throw new AdsError(why, r.status, 'token');
  }
  return j.access_token;
}

async function get<T>(token: string, path: string, orgId?: number | string): Promise<T> {
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  if (orgId != null) headers['X-AP-Context'] = `orgId=${orgId}`;
  const r = await fetch(`${ADS_API}${path}`, { headers, cache: 'no-store' });
  if (!r.ok) throw new AdsError(`Apple Ads a répondu ${r.status} sur ${path.split('?')[0]}.`, r.status, path.startsWith('/acls') ? 'acls' : 'campaigns');
  return r.json() as Promise<T>;
}

// Rapport : requête de LECTURE (POST imposé par Apple pour passer le sélecteur).
async function report<T>(token: string, orgId: number | string, body: unknown): Promise<T> {
  const r = await fetch(`${ADS_API}/reports/campaigns`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'X-AP-Context': `orgId=${orgId}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  if (!r.ok) {
    const t = await r.text().catch(() => '');
    throw new AdsError(`Rapport Apple Ads refusé (${r.status}) ${t.slice(0, 160)}`, r.status, 'report');
  }
  return r.json() as Promise<T>;
}

export type Acl = { orgId: number; orgName: string; currency: string; timeZone: string; displayTimezone?: string; roleNames: string[]; paymentModel?: string };

export async function listAcls(token: string): Promise<Acl[]> {
  const j = await get<{ data?: Acl[] }>(token, '/acls');
  return j.data ?? [];
}

type Money = { amount: string; currency: string };
export type CampaignMeta = {
  id: number; name: string; status: string; servingStatus?: string; displayStatus?: string; deleted?: boolean;
  countriesOrRegions?: string[]; supplySources?: string[]; adChannelType?: string;
  dailyBudgetAmount?: Money | null; budgetAmount?: Money | null; adamId?: number; startTime?: string; endTime?: string | null;
};

export async function listCampaigns(token: string, orgId: number | string): Promise<CampaignMeta[]> {
  const out: CampaignMeta[] = [];
  for (let offset = 0; offset < 5000; offset += 1000) {
    const j = await get<{ data?: CampaignMeta[]; pagination?: { totalResults?: number } }>(token, `/campaigns?limit=1000&offset=${offset}`, orgId);
    out.push(...(j.data ?? []));
    if (offset + 1000 >= (j.pagination?.totalResults ?? 0)) break;
  }
  return out;
}

// ─── Chiffres ────────────────────────────────────────────────────────────────
type RawMetrics = {
  impressions?: number; taps?: number; totalInstalls?: number; tapInstalls?: number; installs?: number;
  localSpend?: Money; date?: string;
};
export type Metrics = { spend: number; impressions: number; taps: number; installs: number };
export type Derived = Metrics & { cpa: number | null; cpt: number | null; ttr: number | null; cr: number | null };

const toMetrics = (m: RawMetrics | undefined): Metrics => ({
  spend: Number(m?.localSpend?.amount ?? 0) || 0,
  impressions: Number(m?.impressions ?? 0) || 0,
  taps: Number(m?.taps ?? 0) || 0,
  installs: Number(m?.totalInstalls ?? m?.tapInstalls ?? m?.installs ?? 0) || 0,
});

// Moyennes calculées depuis les sommes, comme la ligne « Totals » d'Apple.
export function derive(m: Metrics): Derived {
  return {
    ...m,
    cpa: m.installs > 0 ? m.spend / m.installs : null,
    cpt: m.taps > 0 ? m.spend / m.taps : null,
    ttr: m.impressions > 0 ? m.taps / m.impressions : null,
    cr: m.taps > 0 ? m.installs / m.taps : null,
  };
}

const sum = (list: Metrics[]): Metrics => list.reduce((a, b) => ({
  spend: a.spend + b.spend, impressions: a.impressions + b.impressions, taps: a.taps + b.taps, installs: a.installs + b.installs,
}), { spend: 0, impressions: 0, taps: 0, installs: 0 });

type ReportRow = {
  metadata?: {
    campaignId?: number; campaignName?: string; campaignStatus?: string; displayStatus?: string; servingStatus?: string;
    countriesOrRegions?: string[]; supplySources?: string[]; adChannelType?: string; dailyBudget?: Money | null; totalBudget?: Money | null;
    deleted?: boolean; app?: { appName?: string; adamId?: number };
  };
  total?: RawMetrics;
  granularity?: RawMetrics[];
};
type ReportResponse = { data?: { reportingDataResponse?: { row?: ReportRow[] } } };

const baseBody = (from: string, to: string) => ({
  startTime: from, endTime: to, timeZone: 'ORTZ',
  selector: { orderBy: [{ field: 'localSpend', sortOrder: 'DESCENDING' }], conditions: [], pagination: { offset: 0, limit: 1000 } },
});

export type CampaignRow = {
  id: number; name: string; status: string; displayStatus: string | null; countries: string[]; placement: string[];
  dailyBudget: number | null; appName: string | null; adamId: number | null; deleted: boolean;
} & Derived;

export type AdsReport = {
  from: string; to: string; prevFrom: string; prevTo: string; currency: string;
  totals: Derived; previous: Derived;
  daily: ({ day: string } & Metrics)[];
  campaigns: CampaignRow[];
};

// Rapport complet d'une période : totaux, période précédente, série jour par jour, campagnes.
export async function fetchReport(token: string, orgId: number | string, p: { from: string; to: string; prevFrom: string; prevTo: string; currency: string }): Promise<AdsReport> {
  const [cur, prev, daily] = await Promise.all([
    report<ReportResponse>(token, orgId, { ...baseBody(p.from, p.to), returnRowTotals: true, returnRecordsWithNoMetrics: true }),
    report<ReportResponse>(token, orgId, { ...baseBody(p.prevFrom, p.prevTo), returnRowTotals: true, returnRecordsWithNoMetrics: false }),
    report<ReportResponse>(token, orgId, { ...baseBody(p.from, p.to), granularity: 'DAILY', returnRowTotals: false, returnRecordsWithNoMetrics: false }),
  ]);
  const rows = cur.data?.reportingDataResponse?.row ?? [];
  const campaigns: CampaignRow[] = rows.map((r) => {
    const m = r.metadata ?? {};
    return {
      id: m.campaignId ?? 0,
      name: m.campaignName ?? `Campagne ${m.campaignId ?? ''}`.trim(),
      status: m.campaignStatus ?? '',
      displayStatus: m.displayStatus ?? m.servingStatus ?? null,
      countries: m.countriesOrRegions ?? [],
      placement: m.supplySources ?? [],
      dailyBudget: m.dailyBudget?.amount != null ? Number(m.dailyBudget.amount) : null,
      appName: m.app?.appName ?? null,
      adamId: m.app?.adamId ?? null,
      deleted: !!m.deleted,
      ...derive(toMetrics(r.total)),
    };
  }).filter((c) => !c.deleted || c.spend > 0);

  const byDay = new Map<string, Metrics[]>();
  for (const r of daily.data?.reportingDataResponse?.row ?? []) {
    for (const g of r.granularity ?? []) {
      if (!g.date) continue;
      if (!byDay.has(g.date)) byDay.set(g.date, []);
      byDay.get(g.date)!.push(toMetrics(g));
    }
  }
  const days: ({ day: string } & Metrics)[] = [];
  for (let d = p.from; d <= p.to; d = nextDay(d)) days.push({ day: d, ...sum(byDay.get(d) ?? []) });

  return {
    from: p.from, to: p.to, prevFrom: p.prevFrom, prevTo: p.prevTo, currency: p.currency,
    totals: derive(sum(campaigns.map((c) => c))),
    previous: derive(sum((prev.data?.reportingDataResponse?.row ?? []).map((r) => toMetrics(r.total)))),
    daily: days,
    campaigns,
  };
}

function nextDay(s: string) {
  const d = new Date(`${s}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
