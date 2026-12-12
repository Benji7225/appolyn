'use client';

// Outils côté navigateur partagés par Mots-clés, l'optimiseur et Localisation.
import { supabase } from '@/lib/supabase';
import { ASC_PROXY_URL } from '@/lib/asc-proxy-url';
import type { Metric } from './engine';

const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function authHeaders(json = true): Promise<Record<string, string>> {
  const { data: { session } } = await supabase.auth.getSession();
  const h: Record<string, string> = { Authorization: `Bearer ${session?.access_token ?? ''}` };
  if (json) h['Content-Type'] = 'application/json';
  return h;
}

/** Appelle une route NDJSON et rend chaque ligne dès qu'elle arrive. */
export async function streamNdjson<T>(url: string, body: unknown, onItem: (item: T) => void, signal?: AbortSignal): Promise<void> {
  const r = await fetch(url, { method: 'POST', headers: await authHeaders(), body: JSON.stringify(body), signal });
  if (!r.ok || !r.body) throw new Error(`HTTP ${r.status}`);
  const reader = r.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (line) { try { onItem(JSON.parse(line) as T); } catch { /* ligne incomplète ignorée */ } }
    }
  }
}

// ── Mesures de mots-clés : cache local daté (affichage immédiat, comme Astro) ──

export type TopApp = { trackId: number; trackName: string; artistName?: string; artworkUrl100?: string; averageUserRating?: number; userRatingCount?: number; trackViewUrl?: string };
export type MetricMsg = Metric & { type: 'metric'; id: string | null; keyword: string; country: string; error?: string; depth: number; topApps: TopApp[] };

const LS_KEY = 'appolyn.kwMetrics.v1';
const MAX_AGE = 24 * 60 * 60 * 1000;
type Stored = Record<string, { m: Metric; top: TopApp[]; at: number }>;

function readStore(): Stored {
  if (typeof window === 'undefined') return {};
  try { return JSON.parse(localStorage.getItem(LS_KEY) ?? '{}') as Stored; } catch { return {}; }
}
export const metricKey = (country: string, term: string) => `${country.toLowerCase()}|${term.trim().toLowerCase()}`;

export function cachedMetric(country: string, term: string, ascAppId?: string | null): { m: Metric; top: TopApp[] } | null {
  const s = readStore()[`${ascAppId ?? ''}|${metricKey(country, term)}`];
  if (!s || Date.now() - s.at > MAX_AGE) return null;
  return { m: s.m, top: s.top };
}

/** Même chose pour une liste : le cache n'est lu qu'UNE fois (pas une fois par mot). */
export function cachedMetricsFor(items: { country: string; term: string }[], ascAppId?: string | null): Record<string, { m: Metric; top: TopApp[] }> {
  const store = readStore();
  const out: Record<string, { m: Metric; top: TopApp[] }> = {};
  const now = Date.now();
  for (const it of items) {
    const s = store[`${ascAppId ?? ''}|${metricKey(it.country, it.term)}`];
    if (s && now - s.at <= MAX_AGE) out[metricKey(it.country, it.term)] = { m: s.m, top: s.top };
  }
  return out;
}

export function storeMetric(country: string, term: string, ascAppId: string | null | undefined, m: Metric, top: TopApp[]) {
  if (typeof window === 'undefined' || m.status !== 'ok') return;
  try {
    const s = readStore();
    s[`${ascAppId ?? ''}|${metricKey(country, term)}`] = { m, top: top.slice(0, 10).map((a) => ({ trackId: a.trackId, trackName: a.trackName, artistName: a.artistName, artworkUrl100: a.artworkUrl100, averageUserRating: a.averageUserRating, userRatingCount: a.userRatingCount })), at: Date.now() };
    // Garde-fou de taille : on ne garde que les 600 plus récentes.
    const keys = Object.keys(s);
    if (keys.length > 600) keys.sort((a, b) => s[a].at - s[b].at).slice(0, keys.length - 600).forEach((k) => delete s[k]);
    localStorage.setItem(LS_KEY, JSON.stringify(s));
  } catch { /* stockage plein : tant pis, on recalculera */ }
}

/** Mesure en un seul appel groupé ; chaque résultat arrive dès qu'il est prêt. */
export async function measureMany(
  items: { keyword: string; country: string; id?: string }[],
  ascAppId: string | null | undefined,
  onResult: (msg: MetricMsg) => void,
  signal?: AbortSignal,
): Promise<void> {
  if (!items.length) return;
  await streamNdjson<MetricMsg | { type: 'done' }>('/api/keywords/metrics', { items, ascAppId }, (msg) => {
    if (msg.type !== 'metric') return;
    storeMetric(msg.country, msg.keyword, ascAppId, msg, msg.topApps ?? []);
    onResult(msg);
  }, signal);
}

// ── Localisations App Store Connect (lecture seule), avec cache local ──────────

export type AscLoc = { locale: string; id: string | null; infoLocalizationId: string | null; title: string; subtitle: string; keywords: string; description: string; promotionalText: string };
export type AscPayload = { versionId: string; versionState: string; editable: boolean; localizations: AscLoc[]; at: number };

const memo: Record<string, AscPayload> = {};
const locKey = (ascAppId: string) => `appolyn.ascLocs.v1:${ascAppId}`;

export function cachedLocalizations(ascAppId: string): AscPayload | null {
  if (memo[ascAppId]) return memo[ascAppId];
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(locKey(ascAppId));
    if (!raw) return null;
    const p = JSON.parse(raw) as AscPayload;
    memo[ascAppId] = p;
    return p;
  } catch { return null; }
}

/** Lit les fiches sur App Store Connect (action de LECTURE get-localizations). */
export async function fetchLocalizations(ascAppId: string): Promise<AscPayload> {
  const r = await fetch(`${ASC_PROXY_URL}?action=get-localizations`, {
    method: 'POST',
    headers: { ...(await authHeaders()), apikey: SUPABASE_ANON_KEY },
    body: JSON.stringify({ appId: ascAppId }),
  });
  const j = await r.json() as { versionId?: string; versionState?: string; editable?: boolean; localizations?: AscLoc[]; error?: string };
  if (j.error) throw new Error(j.error);
  const p: AscPayload = { versionId: j.versionId ?? '', versionState: j.versionState ?? '', editable: !!j.editable, localizations: j.localizations ?? [], at: Date.now() };
  memo[ascAppId] = p;
  try { localStorage.setItem(locKey(ascAppId), JSON.stringify(p)); } catch { /* ignore */ }
  return p;
}

/** Version en ligne sur l'App Store (API publique iTunes Lookup). */
export async function liveVersion(ascAppId: string, country = 'us'): Promise<{ version?: string; releaseDate?: string } | null> {
  try {
    const r = await fetch(`https://itunes.apple.com/lookup?id=${encodeURIComponent(ascAppId)}&country=${country}`);
    const j = await r.json() as { results?: { version?: string; currentVersionReleaseDate?: string }[] };
    const a = j.results?.[0];
    return a ? { version: a.version, releaseDate: a.currentVersionReleaseDate } : null;
  } catch { return null; }
}

export const VERSION_STATE_FR: Record<string, string> = {
  PREPARE_FOR_SUBMISSION: 'En préparation (modifiable)',
  DEVELOPER_REJECTED: 'Retirée par toi (modifiable)',
  REJECTED: 'Refusée par Apple (modifiable)',
  METADATA_REJECTED: 'Métadonnées refusées (modifiable)',
  WAITING_FOR_REVIEW: 'En attente de review',
  IN_REVIEW: 'En review chez Apple',
  PENDING_DEVELOPER_RELEASE: 'Acceptée, en attente de ta sortie',
  PENDING_APPLE_RELEASE: 'Acceptée, sortie programmée',
  READY_FOR_SALE: 'En ligne',
  READY_FOR_DISTRIBUTION: 'En ligne',
  PROCESSING_FOR_APP_STORE: 'En traitement chez Apple',
};

export const relTime = (iso?: string | number | null): string => {
  if (!iso) return '';
  const t = typeof iso === 'number' ? iso : Date.parse(iso);
  if (Number.isNaN(t)) return '';
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 60) return 'à l’instant';
  if (s < 3600) return `il y a ${Math.round(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.round(s / 3600)} h`;
  const d = Math.round(s / 86400);
  return `il y a ${d} j`;
};
