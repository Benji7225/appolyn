import { NextResponse } from 'next/server';
import { userFromRequest, isMissingSchema } from '../_lib/auth';
import type { Surface } from '@/components/marketing/accounts';

// Statistiques organiques sur une période, calculées à partir des instantanés quotidiens.
//
// Règles de calcul copiées de :
// - Buffer Insights : Summary (vues, interactions, abonnés, posts) + « X in previous
//   period » sur la période précédente de même durée ; Top 5 posts ; tableau par compte ;
// - Metricool : pour un total on additionne les VUES (pas la portée, qui ne s'additionne
//   pas) ; sans historique, pas de pourcentage ;
// - Later : la médiane des vues par post plutôt que la moyenne.
// Les posts sont comptés à leur date de PUBLICATION, avec leurs compteurs du dernier relevé.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Daily = { account_id: string; surface: Surface; day: string; followers: number | null; total_views: number | null; created_at: string };
type PostSnap = {
  account_id: string; surface: Surface; post_id: string; day: string; published_at: string | null;
  caption: string | null; permalink: string | null; thumbnail_url: string | null; media_type: string | null;
  views: number | null; likes: number | null; comments: number | null; shares: number | null; saves: number | null; reach: number | null;
  created_at: string;
};

export type InsightPost = {
  key: string; accountKey: string; accountId: string; surface: Surface; postId: string;
  publishedAt: string | null; caption: string; permalink: string; thumbnail: string; mediaType: string;
  views: number | null; likes: number | null; comments: number | null; shares: number | null; saves: number | null;
  interactions: number; engagement: number | null; snapshotDay: string;
};

export type Totals = { views: number | null; interactions: number | null; newFollowers: number | null; followers: number | null; posts: number };

const isDay = (s: string | null): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);
const addDays = (s: string, n: number) => new Date(new Date(`${s}T00:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10);
const dayDiff = (a: string, b: string) => Math.round((new Date(`${a}T00:00:00Z`).getTime() - new Date(`${b}T00:00:00Z`).getTime()) / 86_400_000);
const inter = (p: { likes: number | null; comments: number | null; shares: number | null; saves: number | null }) =>
  (p.likes ?? 0) + (p.comments ?? 0) + (p.shares ?? 0) + (p.saves ?? 0);
const median = (v: number[]) => {
  if (!v.length) return null;
  const s = v.slice().sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

// Pagination PostgREST (1 000 lignes par réponse au plus).
async function all<T>(build: (from: number, to: number) => PromiseLike<{ data: unknown; error: { code?: string; message?: string } | null }>, max = 20_000) {
  const out: T[] = [];
  for (let off = 0; off < max; off += 1000) {
    const { data, error } = await build(off, off + 999);
    if (error) return { rows: out, error };
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < 1000) break;
  }
  return { rows: out, error: null };
}

export async function GET(req: Request) {
  const auth = await userFromRequest(req);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { sb } = auth;
  const url = new URL(req.url);
  const today = new Date().toISOString().slice(0, 10);
  const to = isDay(url.searchParams.get('to')) ? url.searchParams.get('to')! : today;
  const from = isDay(url.searchParams.get('from')) ? url.searchParams.get('from')! : addDays(to, -29);
  const days = dayDiff(to, from) + 1;
  const prevTo = addDays(from, -1);
  const prevFrom = addDays(prevTo, -(days - 1));
  const wanted = (url.searchParams.get('accounts') ?? '').split(',').filter(Boolean);
  const keep = (accountId: string, surface: string) => wanted.length === 0 || wanted.includes(`${accountId}:${surface}`);

  // Courbe d'un post (« Analyses avancées » de Metricool : son évolution jour par jour).
  const postKey = url.searchParams.get('post');
  if (postKey) {
    const [accountId, surface, ...rest] = postKey.split(':');
    const postId = rest.join(':');
    const { data, error } = await sb.from('social_post_stats')
      .select('day,views,likes,comments,shares,saves')
      .eq('account_id', accountId).eq('surface', surface).eq('post_id', postId)
      .order('day', { ascending: true }).limit(400);
    if (isMissingSchema(error)) return NextResponse.json({ status: 'not-installed' });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ status: 'ok', series: data ?? [] });
  }

  // 1. Relevés quotidiens des comptes (abonnés, vues totales YouTube).
  const dailyRes = await all<Daily>((a, b) => sb.from('social_stats_daily')
    .select('account_id,surface,day,followers,total_views,created_at')
    .gte('day', addDays(prevFrom, -1)).lte('day', to)
    .order('day', { ascending: true }).range(a, b));
  if (isMissingSchema(dailyRes.error)) return NextResponse.json({ status: 'not-installed' });
  if (dailyRes.error) return NextResponse.json({ error: dailyRes.error.message }, { status: 500 });

  // 2. Instantanés des posts : tous ceux relevés sur la fenêtre (pour les courbes) et
  //    ceux publiés depuis le début de la période précédente (pour les totaux).
  const postRes = await all<PostSnap>((a, b) => sb.from('social_post_stats')
    .select('account_id,surface,post_id,day,published_at,caption,permalink,thumbnail_url,media_type,views,likes,comments,shares,saves,reach,created_at')
    .gte('day', addDays(prevFrom, -1)).lte('day', to)
    .order('day', { ascending: true }).range(a, b));
  if (postRes.error) return NextResponse.json({ error: postRes.error.message }, { status: 500 });

  const { data: firstRow } = await sb.from('social_stats_daily').select('day').order('day', { ascending: true }).limit(1);
  const firstDay = ((firstRow ?? []) as { day: string }[])[0]?.day ?? null;

  const daily = dailyRes.rows.filter((r) => keep(r.account_id, r.surface));
  const snaps = postRes.rows.filter((r) => keep(r.account_id, r.surface));
  let lastUpdated: string | null = null;
  for (const r of daily) if (!lastUpdated || r.created_at > lastUpdated) lastUpdated = r.created_at;

  // Dernier instantané de chaque post (à la fin de la fenêtre).
  const latest = new Map<string, PostSnap>();
  for (const s of snaps) latest.set(`${s.account_id}:${s.surface}:${s.post_id}`, s); // tri croissant : le dernier gagne

  const toPost = (s: PostSnap): InsightPost => {
    const i = inter(s);
    return {
      key: `${s.account_id}:${s.surface}:${s.post_id}`, accountKey: `${s.account_id}:${s.surface}`,
      accountId: s.account_id, surface: s.surface, postId: s.post_id,
      publishedAt: s.published_at, caption: s.caption ?? '', permalink: s.permalink ?? '', thumbnail: s.thumbnail_url ?? '',
      mediaType: s.media_type ?? '', views: s.views, likes: s.likes, comments: s.comments, shares: s.shares, saves: s.saves,
      interactions: i, engagement: s.views && s.views > 0 ? i / s.views : null, snapshotDay: s.day,
    };
  };
  const pubDay = (p: InsightPost) => (p.publishedAt ? p.publishedAt.slice(0, 10) : null);
  const allPosts = Array.from(latest.values()).map(toPost);
  const postsIn = (a: string, b: string) => allPosts.filter((p) => { const d = pubDay(p); return !!d && d >= a && d <= b; });

  // Abonnés : niveau au dernier relevé ≤ jour donné, par compte-surface.
  const byAcc = new Map<string, Daily[]>();
  for (const r of daily) {
    const k = `${r.account_id}:${r.surface}`;
    if (!byAcc.has(k)) byAcc.set(k, []);
    byAcc.get(k)!.push(r);
  }
  const followersAt = (k: string, day: string, mustBeOnOrAfter?: string): number | null => {
    const list = byAcc.get(k) ?? [];
    let v: number | null = null;
    for (const r of list) {
      if (r.day > day) break;
      if (mustBeOnOrAfter && r.day < mustBeOnOrAfter) continue;
      if (r.followers != null) v = r.followers;
    }
    return v;
  };
  const gain = (k: string, start: string, end: string): number | null => {
    // Il faut un relevé AVANT le début (veille) et un à la fin : sinon pas d'historique.
    const before = followersAt(k, addDays(start, -1));
    const after = followersAt(k, end, start);
    if (before == null || after == null) return null;
    return after - before;
  };

  const totals = (a: string, b: string): Totals => {
    const ps = postsIn(a, b);
    const withViews = ps.filter((p) => p.views != null);
    let newF: number | null = null;
    let fol: number | null = null;
    for (const k of Array.from(byAcc.keys())) {
      const g = gain(k, a, b);
      if (g != null) newF = (newF ?? 0) + g;
      const f = followersAt(k, b);
      if (f != null) fol = (fol ?? 0) + f;
    }
    return {
      views: withViews.length ? withViews.reduce((s, p) => s + (p.views ?? 0), 0) : null,
      interactions: ps.length ? ps.reduce((s, p) => s + p.interactions, 0) : null,
      newFollowers: newF,
      followers: fol,
      posts: ps.length,
    };
  };

  // Série quotidienne par réseau : vues et interactions GAGNÉES ce jour-là (différence entre
  // deux instantanés), abonnés = niveau. YouTube : vues totales de la chaîne (plus juste).
  const series: Record<string, { day: string; surface: Surface; views: number | null; interactions: number | null; followers: number | null }> = {};
  const slot = (day: string, surface: Surface) => {
    const k = `${day}|${surface}`;
    return (series[k] ??= { day, surface, views: null, interactions: null, followers: null });
  };
  const prevSnap = new Map<string, PostSnap>();
  for (const s of snaps) {
    const k = `${s.account_id}:${s.surface}:${s.post_id}`;
    const p = prevSnap.get(k);
    if (p && dayDiff(s.day, p.day) === 1 && s.day >= from) {
      const sl = slot(s.day, s.surface);
      if (s.surface !== 'youtube' && s.views != null && p.views != null) sl.views = (sl.views ?? 0) + Math.max(0, s.views - p.views);
      sl.interactions = (sl.interactions ?? 0) + Math.max(0, inter(s) - inter(p));
    }
    prevSnap.set(k, s);
  }
  for (const list of Array.from(byAcc.values())) {
    for (let i = 0; i < list.length; i++) {
      const r = list[i];
      if (r.day < from) continue;
      const sl = slot(r.day, r.surface);
      if (r.followers != null) sl.followers = (sl.followers ?? 0) + r.followers;
      const p = list[i - 1];
      if (r.surface === 'youtube' && p && dayDiff(r.day, p.day) === 1 && r.total_views != null && p.total_views != null) {
        sl.views = (sl.views ?? 0) + Math.max(0, r.total_views - p.total_views);
      }
    }
  }

  // Tableau par compte (Buffer « performance per channel » + vues médianes de Later).
  const accountKeys = new Set<string>(Array.from(byAcc.keys()).concat(allPosts.map((p) => p.accountKey)));
  const cur = postsIn(from, to);
  const byAccount = Array.from(accountKeys).map((k) => {
    const ps = cur.filter((p) => p.accountKey === k);
    const vs = ps.filter((p) => p.views != null).map((p) => p.views as number);
    const views = vs.length ? vs.reduce((a, b) => a + b, 0) : null;
    const interactions = ps.reduce((s, p) => s + p.interactions, 0);
    return {
      key: k,
      posts: ps.length,
      views,
      medianViews: median(vs),
      interactions: ps.length ? interactions : null,
      engagement: views && views > 0 ? interactions / views : null,
      followers: followersAt(k, to),
      followersDelta: gain(k, from, to),
    };
  });

  return NextResponse.json({
    status: daily.length || snaps.length ? 'ok' : 'empty',
    from, to, prevFrom, prevTo, firstDay, lastUpdated,
    summary: { current: totals(from, to), previous: totals(prevFrom, prevTo) },
    daily: Object.values(series).sort((a, b) => a.day.localeCompare(b.day)),
    byAccount,
    posts: cur.sort((a, b) => (b.views ?? -1) - (a.views ?? -1)),
  });
}
