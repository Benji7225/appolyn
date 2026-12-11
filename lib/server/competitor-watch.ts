import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchStorePage } from '@/lib/server/app-store-page';
import { lookupApp } from '@/lib/server/public-ratings';
import { confirmImageChange, diffSnapshots, eventDedupeKey, imagePairKey, imagePairs, versionEvents, type SnapLike } from '@/lib/competitor-changes';
import { imagesDiffer } from '@/lib/server/image-compare';

// Relevé d'un concurrent (utilisé par le relevé quotidien ET par la mise à jour à
// l'ouverture de la page) : lookup iTunes + page App Store du pays suivi, instantané
// enrichi, comparaison avec le relevé précédent, événements datés.
// Tout ce qui touche aux tables ajoutées par la migration du 12/12/2026 est facultatif :
// sans elles, on enregistre l'instantané de base et on continue.

export type CompetitorRow = { id: string; user_id: string; itunes_id: string; country: string };
export type CaptureResult = { competitorId: string; ok: boolean; enriched: boolean; events: number; versions: number };

type Db = SupabaseClient;

export async function captureCompetitor(sb: Db, c: CompetitorRow): Promise<CaptureResult> {
  const country = /^[a-z]{2}$/.test(c.country) ? c.country : 'us';
  const [{ app }, page] = await Promise.all([lookupApp(c.itunes_id, country, 0), fetchStorePage(c.itunes_id, country, 3600)]);
  const res: CaptureResult = { competitorId: c.id, ok: false, enriched: false, events: 0, versions: 0 };
  if (!app) return res;

  const shots = app.screenshotUrls ?? [];
  const base = {
    competitor_id: c.id, user_id: c.user_id,
    title: app.trackName ?? null, price: app.price ?? null, currency: app.currency ?? null,
    average_rating: app.averageUserRating ?? null, rating_count: app.userRatingCount ?? null,
    version: app.version ?? null, icon_url: app.artworkUrl100 ?? app.artworkUrl512 ?? null,
    screenshot_count: shots.length + (app.ipadScreenshotUrls?.length ?? 0),
  };
  const enriched = {
    ...base,
    subtitle: page ? page.subtitle : null,
    description: app.description ?? null,
    release_notes: app.releaseNotes ?? null,
    version_date: app.currentVersionReleaseDate ?? null,
    screenshot_urls: shots,
    in_app_purchases: page ? page.iaps : null,
    languages: app.languageCodesISO2A ?? null,
    file_size_bytes: app.fileSizeBytes != null && Number.isFinite(Number(app.fileSizeBytes)) ? Number(app.fileSizeBytes) : null,
    genres: app.genres ?? null,
    app_events: page ? page.events.map((e) => ({ id: e.id, title: e.title, subtitle: e.subtitle })) : null,
    rating_counts: page?.ratings ? page.ratings.counts : null,
  };

  const { data: prevRows } = await sb.from('competitor_snapshots').select('*')
    .eq('competitor_id', c.id).order('captured_at', { ascending: false }).limit(1);
  const prev = (prevRows?.[0] ?? null) as SnapLike | null;

  const capturedAt = new Date().toISOString();
  let ins = await sb.from('competitor_snapshots').insert({ ...enriched, captured_at: capturedAt });
  if (ins.error) {
    // Colonnes enrichies absentes (migration pas encore appliquée) : instantané de base.
    ins = await sb.from('competitor_snapshots').insert({ ...base, captured_at: capturedAt });
    if (ins.error) return res;
  } else res.enriched = true;
  res.ok = true;

  const rows: Record<string, unknown>[] = [];
  if (prev) {
    const cur: SnapLike = { ...(enriched as unknown as SnapLike), captured_at: capturedAt };
    const raw = diffSnapshots(cur, prev);
    // Icône et captures : on ne garde que ce que les pixels confirment.
    const verdicts = new Map<string, boolean | null>();
    await Promise.all(raw.flatMap(imagePairs).map(async (p) => { verdicts.set(imagePairKey(p), await imagesDiffer(p.a, p.b, p.kind)); }));
    for (const r0 of raw) {
      const e = confirmImageChange(r0, (p) => verdicts.get(imagePairKey(p)) ?? null);
      if (!e || e === 'pending') continue;
      rows.push({
        user_id: c.user_id, competitor_id: c.id, kind: e.kind, label: e.label, detail: e.detail,
        before: e.before ?? null, after: e.after ?? null, occurred_at: e.at, source: 'snapshot',
        dedupe_key: eventDedupeKey(e),
      });
    }
    res.events = rows.length;
  }
  // Historique officiel des versions : gardé en base pour ne pas le perdre quand Apple
  // n'en montre plus que les 25 dernières.
  if (page) {
    for (const e of versionEvents(c.id, page.title, page.versions)) {
      rows.push({
        user_id: c.user_id, competitor_id: c.id, kind: 'version', label: e.label, detail: e.detail,
        before: e.before ?? null, after: { ...(e.after ?? {}), notes: e.notes ?? '' }, occurred_at: e.at,
        source: 'appstore_history', dedupe_key: eventDedupeKey(e),
      });
    }
    res.versions = page.versions.length;
  }
  if (rows.length) {
    await sb.from('competitor_events').upsert(rows, { onConflict: 'competitor_id,dedupe_key', ignoreDuplicates: true });
  }
  return res;
}

// Histogramme public de l'app du dev, pays par pays, 1 ligne par pays et par jour.
export async function recordOwnRatings(
  sb: Db, userId: string, appId: string,
  countries: { code: string; count: number; average: number; counts: number[] | null }[],
): Promise<boolean> {
  const day = new Date().toISOString().slice(0, 10);
  const rows = countries.filter((c) => c.counts).map((c) => ({
    user_id: userId, app_id: appId, country: c.code, captured_on: day,
    total: c.count, average: c.average, counts: c.counts,
  }));
  if (rows.length === 0) return false;
  const { error } = await sb.from('app_rating_snapshots').upsert(rows, { onConflict: 'app_id,country,captured_on' });
  return !error;
}
