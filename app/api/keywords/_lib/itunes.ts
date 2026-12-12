// Accès serveur à la recherche publique de l'App Store (API iTunes Search), partagé
// par les routes Mots-clés. Trois protections, parce qu'Apple ralentit fortement
// au-delà d'une vingtaine d'appels par minute et par adresse :
//  - un cache en mémoire de 6 h par (terme, pays) : une même recherche n'est
//    jamais refaite pendant ce temps, quelle que soit la page qui la demande ;
//  - les appels identiques en cours sont partagés (un seul aller-retour) ;
//  - au plus 3 appels simultanés.
import { computeKeywordMetrics, RANK_DEPTH } from '@/lib/aso';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export type StoreApp = {
  trackId: number;
  trackName: string;
  artistName?: string;
  artworkUrl100?: string;
  averageUserRating?: number;
  userRatingCount?: number;
  trackViewUrl?: string;
};

export type Measure = {
  keyword: string;
  country: string;
  status: 'ok' | 'error';
  error?: string;
  popularity: number;         // ESTIMATION (avis du top 10), pas la popularité Apple
  difficulty: number;
  rank: number | null;        // null = non classé dans les RANK_DEPTH premiers
  depth: number;
  resultsCount: number;
  topApps: StoreApp[];        // les 10 premières, allégées
  checkedAt: string;
};

const TTL = 6 * 60 * 60 * 1000;
const cache = new Map<string, { at: number; apps: StoreApp[] }>();
const inflight = new Map<string, Promise<{ ok: boolean; apps: StoreApp[]; status: number }>>();

let running = 0;
const queue: (() => void)[] = [];
async function slot<T>(fn: () => Promise<T>): Promise<T> {
  if (running >= 3) await new Promise<void>((r) => queue.push(r));
  running++;
  try { return await fn(); } finally { running--; queue.shift()?.(); }
}

const key = (term: string, country: string) => `${country.toLowerCase()}|${term.trim().toLowerCase()}`;

export async function searchStore(term: string, country: string): Promise<{ ok: boolean; apps: StoreApp[]; status: number; cachedAt?: number }> {
  const k = key(term, country);
  const hit = cache.get(k);
  if (hit && Date.now() - hit.at < TTL) return { ok: true, apps: hit.apps, status: 200, cachedAt: hit.at };
  const running0 = inflight.get(k);
  if (running0) return running0;
  const p = slot(async () => {
    try {
      const r = await fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(term.trim())}&country=${encodeURIComponent(country.toLowerCase())}&entity=software&limit=${RANK_DEPTH}`,
        { headers: { 'User-Agent': 'Appolyn/1.0' }, cache: 'no-store' },
      );
      if (!r.ok) return { ok: false, apps: [] as StoreApp[], status: r.status };
      const j = await r.json() as { results?: Record<string, unknown>[] };
      const apps: StoreApp[] = (j.results ?? []).map((a) => ({
        trackId: a.trackId as number,
        trackName: a.trackName as string,
        artistName: a.artistName as string | undefined,
        artworkUrl100: a.artworkUrl100 as string | undefined,
        averageUserRating: a.averageUserRating as number | undefined,
        userRatingCount: a.userRatingCount as number | undefined,
        trackViewUrl: a.trackViewUrl as string | undefined,
      }));
      cache.set(k, { at: Date.now(), apps });
      return { ok: true, apps, status: 200 };
    } catch {
      return { ok: false, apps: [] as StoreApp[], status: 0 };
    } finally {
      inflight.delete(k);
    }
  });
  inflight.set(k, p);
  return p;
}

export async function measure(term: string, country: string, ascAppId?: string | null): Promise<Measure> {
  const r = await searchStore(term, country);
  const checkedAt = new Date(r.cachedAt ?? Date.now()).toISOString();
  if (!r.ok) {
    return {
      keyword: term, country, status: 'error', popularity: 0, difficulty: 0, rank: null, depth: RANK_DEPTH, resultsCount: 0, topApps: [], checkedAt,
      error: r.status === 403 || r.status === 429 ? 'Apple limite les requêtes : réessaie dans une minute.' : 'Recherche App Store indisponible.',
    };
  }
  const m = computeKeywordMetrics(r.apps, term, ascAppId ?? null);
  return {
    keyword: term, country, status: 'ok',
    popularity: m.popularity, difficulty: m.difficulty, rank: m.appRanking,
    depth: RANK_DEPTH, resultsCount: r.apps.length,
    topApps: r.apps.slice(0, 10),
    checkedAt,
  };
}

/** Client Supabase au nom de l'utilisateur (RLS), après vérification du jeton. */
export async function userClient(authorization: string | null): Promise<{ sb: SupabaseClient; userId: string } | null> {
  const token = (authorization ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false },
  });
  const { data: { user }, error } = await sb.auth.getUser(token);
  if (error || !user) return null;
  return { sb, userId: user.id };
}

/** Réponse NDJSON : une ligne JSON par résultat, envoyée dès qu'il est prêt. */
export function ndjson(run: (send: (obj: unknown) => void) => Promise<void>): Response {
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: unknown) => controller.enqueue(enc.encode(`${JSON.stringify(obj)}\n`));
      try { await run(send); } catch (e) { send({ type: 'error', error: e instanceof Error ? e.message : 'Erreur' }); }
      controller.close();
    },
  });
  return new Response(stream, { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' } });
}
