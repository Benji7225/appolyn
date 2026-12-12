// Couche de données de l'ENTRÉE d'Appolyn (ajout d'une app, remplissage automatique, guide
// de configuration, liste des apps). Tout passe ici pour deux raisons :
// 1. on sait exactement ce qui est LU (fiche publique, page App Store, App Store Connect en
//    lecture) et ce qui est ÉCRIT (dans Appolyn seulement, au clic de l'utilisateur). Rien
//    n'écrit jamais chez Apple ;
// 2. la vérification d'un nouveau compte se fait avec une base en mémoire dans l'onglet.
// Spécification et sources : autopilote/specs/creer-app.md.

import { supabase } from '@/lib/supabase';
import { ASC_PROXY_URL } from '@/lib/asc-proxy-url';
import type { App } from '@/lib/database.types';
import type { SetupSignals } from '@/lib/setup-steps';

// Tables hors des types générés : accès non typé, comme le reste du dashboard.
const db = supabase as unknown as { from: (t: string) => any };
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

async function token(): Promise<string> {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token ?? '';
}
async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url, { headers: { Authorization: `Bearer ${await token()}` }, cache: 'no-store' });
  const j = await r.json().catch(() => ({})) as T & { error?: string };
  if (!r.ok && r.status !== 404) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}

/* ─────────── App Store (public, lecture seule) ─────────── */

export type StoreApp = {
  id: string; name: string; seller: string; bundleId: string; icon: string; url: string;
  genre: string; rating: number | null; ratingCount: number | null; price: number; currency: string;
};
type Normalized = {
  itunesId: string; title: string; bundleId?: string; sellerName: string; genre: string; genreLocal?: string; price: number; currency: string;
  averageRating: number | null; ratingCount: number | null; iconUrl: string; url: string;
};
const toStore = (r: Normalized): StoreApp => ({
  id: r.itunesId, name: r.title, seller: r.sellerName, bundleId: r.bundleId ?? '', icon: r.iconUrl, url: r.url,
  genre: r.genreLocal || r.genre, rating: r.averageRating, ratingCount: r.ratingCount, price: r.price, currency: r.currency,
});

/** Un lien App Store collé, ou un identifiant numérique (Astro, Superwall). */
export const looksLikeStoreId = (v: string) => /apps\.apple\.com/.test(v) || /id\d{6,}/.test(v) || /^\d{6,}$/.test(v.trim());

export async function searchStore(term: string, country: string): Promise<StoreApp[]> {
  const t = term.trim();
  if (!t) return [];
  if (looksLikeStoreId(t)) {
    const one = await lookupStore(t, country);
    return one ? [one] : [];
  }
  const j = await getJson<{ results?: Normalized[] }>(`/api/itunes?action=search&term=${encodeURIComponent(t)}&country=${country}`);
  return (j.results ?? []).map(toStore);
}

export async function lookupStore(idOrUrl: string, country: string): Promise<StoreApp | null> {
  const j = await getJson<{ result?: Normalized }>(`/api/itunes?action=lookup&id=${encodeURIComponent(idOrUrl)}&country=${country}`);
  return j.result ? toStore(j.result) : null;
}

export async function lookupBundle(bundleId: string, country: string): Promise<StoreApp | null> {
  const j = await getJson<{ result?: Normalized | null }>(`/api/itunes?action=lookup&bundleId=${encodeURIComponent(bundleId.trim())}&country=${country}`);
  return j.result ? toStore(j.result) : null;
}

export type StoreSimilar = { id: string; title: string; subtitle: string; iconUrl: string; rating: number | null; ratingCount: number | null };
export type StoreListing = {
  title: string; subtitle: string; developer: string; category: string; languages: string[];
  screenshots: number; rating: number | null; ratingCount: number | null; similar: StoreSimilar[];
};

/** Page App Store publique (« Vous aimerez aussi », langues, captures). */
export async function readListing(id: string, country: string): Promise<StoreListing | null> {
  const j = await getJson<{ page?: {
    title: string; subtitle: string; developer: string; category: string; languages: string[];
    screenshots: unknown[]; ipadScreenshots: unknown[]; ratings: { average: number; total: number } | null; similar: StoreSimilar[];
  } | null }>(`/api/store-page?id=${encodeURIComponent(id)}&country=${country}`);
  const p = j.page;
  if (!p) return null;
  return {
    title: p.title, subtitle: p.subtitle, developer: p.developer, category: p.category, languages: p.languages ?? [],
    screenshots: (p.screenshots?.length ?? 0) + (p.ipadScreenshots?.length ?? 0),
    rating: p.ratings?.average ?? null, ratingCount: p.ratings?.total ?? null,
    similar: (p.similar ?? []).filter((s) => s.id !== id),
  };
}

/** Pays de la fiche, lu dans l'adresse App Store (apps.apple.com/fr/app/…). */
export function countryOfStoreUrl(url: string | null | undefined): string | null {
  const m = (url ?? '').match(/apps\.apple\.com\/([a-z]{2})\//i);
  return m ? m[1].toLowerCase() : null;
}

/** Icône 512 px à partir de l'icône 100 px d'Apple (même gabarit d'URL). */
export const bigIcon = (url: string) => url.replace(/\/\d+x\d+(bb)?\.(jpg|png|webp)$/i, '/512x512bb.$2');

/* ─────────── App Store Connect (lecture seule) ─────────── */

export type AscApp = { id: string; name: string; bundleId: string };

export async function hasAscKey(): Promise<boolean> {
  const { data } = await supabase.from('asc_credentials').select('id').maybeSingle();
  return !!data;
}

/** Apps du compte App Store Connect relié ; null si aucune clé ou si Apple ne répond pas. */
export async function listAscApps(): Promise<AscApp[] | null> {
  try {
    const r = await fetch(`${ASC_PROXY_URL}?action=list-apps`, { headers: { Authorization: `Bearer ${await token()}`, apikey: SUPABASE_ANON_KEY } });
    const j = await r.json() as { apps?: AscApp[]; error?: string };
    if (!r.ok || j.error || !j.apps) return null;
    return j.apps;
  } catch { return null; }
}

/* ─────────── Apps (Appolyn) ─────────── */

export async function listApps(): Promise<App[]> {
  const { data, error } = await supabase.from('apps').select('*').order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as App[];
}

export type NewApp = {
  name: string; bundleId: string; platform: 'ios' | 'android' | 'both';
  ascAppId?: string; iconUrl?: string; storeUrl?: string;
};

export async function createApp(a: NewApp): Promise<App> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Session expirée : reconnecte-toi.');
  const { data, error } = await supabase.from('apps').insert({
    user_id: user.id, name: a.name.trim(), bundle_id: a.bundleId.trim(), platform: a.platform,
    asc_app_id: (a.ascAppId ?? '').trim(), icon_url: a.iconUrl ?? '', store_url: a.storeUrl ?? '',
  }).select().single();
  if (error) {
    if (/duplicate|unique/i.test(error.message)) throw new Error('Cette app est déjà dans ton compte.');
    throw new Error(error.message);
  }
  return data as App;
}

/** Le pays retenu pour une app (celui de la recherche, sinon celui de son adresse App Store). */
export function appCountry(app: Pick<App, 'id' | 'store_url'> | null | undefined): string {
  if (!app) return 'fr';
  try { const v = localStorage.getItem(`appolyn:app-country:${app.id}`); if (v) return v; } catch { /* ignore */ }
  return countryOfStoreUrl(app.store_url) ?? 'fr';
}
export function rememberCountry(appId: string, country: string) {
  try { localStorage.setItem(`appolyn:app-country:${appId}`, country); } catch { /* ignore */ }
}

/* ─────────── Remplissage automatique ─────────── */

export async function addCompetitors(appId: string, items: { id: string; title: string }[], country: string): Promise<string[]> {
  if (!items.length) return [];
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];
  const rows = items.map((c) => ({ user_id: user.id, app_id: appId, itunes_id: c.id, country, name: c.title }));
  const { data, error } = await db.from('competitors').insert(rows).select('id');
  if (error) throw new Error(error.message);
  return ((data ?? []) as { id: string }[]).map((r) => r.id);
}

/** Relevé complet des concurrents ajoutés (même route que la page Concurrents). */
export async function refreshCompetitors(appId: string, competitorIds: string[]): Promise<number> {
  if (!competitorIds.length) return 0;
  try {
    const r = await fetch('/api/competitors/refresh', {
      method: 'POST', headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ appId, competitorIds }),
    });
    const j = await r.json() as { results?: { ok: boolean }[] };
    return (j.results ?? []).filter((x) => x.ok).length;
  } catch { return 0; }
}

export type SiteDraft = { name: string; screenshots: number; languages: number; live: boolean };

/** Le site se construit depuis la fiche (même lecture que l'éditeur) : on vérifie qu'il a de quoi. */
export async function siteDraft(ascAppId: string, country: string): Promise<SiteDraft | null> {
  if (!/^\d{5,12}$/.test(ascAppId)) return null;
  const j = await getJson<{ result?: { name: string; screenshots: unknown[]; languages: string[]; live: boolean } | null }>(
    `/api/site/data?id=${encodeURIComponent(ascAppId)}&country=${country}`);
  const d = j.result;
  return d ? { name: d.name, screenshots: d.screenshots?.length ?? 0, languages: d.languages?.length ?? 0, live: d.live } : null;
}

/**
 * Mots-clés proposés, jamais suivis d'office : les mots et paires de ta fiche App Store, dans l'ordre de
 * poids de la route des suggestions (titre avant description), sans les mots de 3 lettres ou moins.
 */
export async function proposeKeywords(appId: string, ascAppId: string, country: string, max = 8): Promise<string[]> {
  if (!ascAppId) return [];
  const r = await fetch('/api/keywords/suggestions', {
    method: 'POST', headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ appId, ascAppId, country }),
  });
  const j = await r.json().catch(() => ({})) as { sources?: Record<string, { terms?: string[] }> };
  return (j.sources?.fiche?.terms ?? []).filter((t) => t.includes(' ') || t.length > 3).slice(0, max);
}

export async function trackKeywords(appId: string, terms: string[], country: string): Promise<number> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || !terms.length) return 0;
  const { data: existing } = await supabase.from('keyword_searches').select('keyword').eq('app_id', appId).eq('country_code', country);
  const have = new Set(((existing ?? []) as { keyword: string }[]).map((k) => k.keyword.toLowerCase()));
  const rows = terms.filter((t) => !have.has(t.toLowerCase())).map((t) => ({ user_id: user.id, app_id: appId, keyword: t, country_code: country }));
  if (!rows.length) return 0;
  const { error } = await supabase.from('keyword_searches').insert(rows);
  if (error) throw new Error(error.message);
  return rows.length;
}

/** Mots-clés proposés à l'ajout de l'app, gardés pour l'étape « Suis tes premiers mots-clés » du guide. */
export type KwProposals = { country: string; terms: string[]; at: number };
export function readKwProposals(appId: string): KwProposals | null {
  try { const raw = localStorage.getItem(`appolyn:kw-proposals:${appId}`); return raw ? JSON.parse(raw) as KwProposals : null; } catch { return null; }
}
export function saveKwProposals(appId: string, country: string, terms: string[]) {
  try { localStorage.setItem(`appolyn:kw-proposals:${appId}`, JSON.stringify({ country, terms, at: Date.now() })); } catch { /* ignore */ }
}

/* ─────────── Guide de configuration : signaux réels ─────────── */

const missingTable = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === 'PGRST205' || e.code === '42P01' || /does not exist|schema cache/i.test(e.message ?? ''));

/** Les signaux de chaque app, en peu de requêtes (une par table, plus un comptage SDK par app). */
export async function loadSetupSignals(apps: Pick<App, 'id' | 'asc_app_id'>[]): Promise<Record<string, SetupSignals>> {
  const ids = apps.map((a) => a.id);
  if (!ids.length) return {};
  const [creds, kws, comps, sites, alerts, ...sdk] = await Promise.all([
    supabase.from('asc_credentials').select('id').maybeSingle(),
    supabase.from('keyword_searches').select('app_id').in('app_id', ids).limit(5000),
    db.from('competitors').select('app_id').in('app_id', ids).limit(2000),
    db.from('published_sites').select('app_id,status').in('app_id', ids),
    db.from('alert_endpoints').select('app_id,received_count').in('app_id', ids),
    ...ids.map((id) => db.from('sdk_clients').select('id', { count: 'exact', head: true }).eq('app_id', id)),
  ]);
  const count = (rows: { app_id: string }[] | null | undefined, id: string) => (rows ?? []).filter((r) => r.app_id === id).length;
  const alertsMissing = missingTable(alerts.error);
  const out: Record<string, SetupSignals> = {};
  apps.forEach((a, i) => {
    out[a.id] = {
      ascKey: !!creds.data,
      listing: !!a.asc_app_id,
      sdk: ((sdk[i] as { count?: number | null }).count ?? 0) > 0,
      keywords: count(kws.data as { app_id: string }[] | null, a.id),
      competitors: count(comps.data as { app_id: string }[] | null, a.id),
      sitePublished: ((sites.data ?? []) as { app_id: string; status: string }[]).some((s) => s.app_id === a.id && s.status === 'published'),
      paymentAlerts: alertsMissing ? 'unavailable'
        : ((alerts.data ?? []) as { app_id: string; received_count: number }[]).some((e) => e.app_id === a.id && e.received_count > 0) ? 'on' : 'off',
    };
  });
  return out;
}

/* ─────────── Questions d'accueil ─────────── */

const GOALS_KEY = 'appolyn:welcome-goals';

/** Réponses gardées dans le navigateur ET dans le profil du compte (pour un autre appareil). */
export async function saveGoals(goals: string[]): Promise<void> {
  try { localStorage.setItem(GOALS_KEY, JSON.stringify(goals)); } catch { /* ignore */ }
  try { await supabase.auth.updateUser({ data: { appolyn_goals: goals, appolyn_welcomed_at: new Date().toISOString() } }); } catch { /* le navigateur suffit */ }
}

export async function readGoals(): Promise<string[]> {
  try { const raw = localStorage.getItem(GOALS_KEY); if (raw) return JSON.parse(raw) as string[]; } catch { /* ignore */ }
  try {
    const { data: { user } } = await supabase.auth.getUser();
    const g = (user?.user_metadata as { appolyn_goals?: unknown } | undefined)?.appolyn_goals;
    return Array.isArray(g) ? g.filter((x): x is string => typeof x === 'string') : [];
  } catch { return []; }
}
