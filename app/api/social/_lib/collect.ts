import type { SupabaseClient } from '@supabase/supabase-js';
import { decryptToken } from '@/lib/server/social';
import { grantedScopes, surfacesOf, type SocialAccountRow, type Surface } from '@/components/marketing/accounts';
import { ensureAccess } from './tokens';

// Relevé quotidien des statistiques (instantanés), parce qu'aucun réseau ne donne
// l'historique avec les permissions actuelles : on enregistre chaque jour les abonnés
// du compte et les compteurs de chacun de ses derniers posts.
//
// Copié de Metricool / Buffer : les chiffres viennent des API officielles et couvrent
// TOUS les posts du compte (y compris ceux publiés ailleurs, par Metricool par exemple),
// pas seulement ceux créés dans Appolyn.
//
// Ce que chaque réseau donne avec les permissions actuelles (lu dans app/api/oauth/*/start) :
// - YouTube (youtube.readonly) : abonnés, vues totales, vues/likes/commentaires par vidéo ;
// - Instagram (instagram_basic) : abonnés, likes et commentaires par post ; vues, portée,
//   partages et enregistrements seulement avec instagram_manage_insights ;
// - Facebook (pages_read_engagement) : abonnés, réactions, commentaires, partages ;
// - TikTok : rien sans user.info.stats (abonnés) et video.list (vues par vidéo).

const GRAPH = 'https://graph.facebook.com/v21.0';
// Les métriques « views » des médias Instagram n'existent qu'à partir de v22.
const GRAPH_INSIGHTS = 'https://graph.facebook.com/v22.0';

export type DailyRow = {
  account_id: string; surface: Surface; user_id: string; day: string;
  followers: number | null; total_views: number | null; total_likes: number | null; media_count: number | null;
};
export type PostRow = {
  account_id: string; surface: Surface; user_id: string; post_id: string; day: string;
  published_at: string | null; caption: string; permalink: string; thumbnail_url: string; media_type: string;
  views: number | null; likes: number | null; comments: number | null; shares: number | null; saves: number | null; reach: number | null;
};

export type CollectResult = { accountId: string; ok: boolean; surfaces: Surface[]; posts: number; error?: string };

const n = (v: unknown): number | null => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return null;
};

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { ...init, cache: 'no-store' });
  const j = await r.json().catch(() => ({})) as T & { error?: { message?: string } | string };
  if (!r.ok) {
    const e = (j as { error?: { message?: string } | string }).error;
    throw new Error(typeof e === 'string' ? e : e?.message ?? `HTTP ${r.status}`);
  }
  return j;
}

// ── YouTube ─────────────────────────────────────────────────────────────────
async function collectYoutube(token: string, base: { account_id: string; user_id: string; day: string }) {
  const auth = { headers: { Authorization: `Bearer ${token}` } };
  const ch = await getJson<{ items?: { id: string; statistics?: Record<string, string>; contentDetails?: { relatedPlaylists?: { uploads?: string } } }[] }>(
    'https://www.googleapis.com/youtube/v3/channels?part=statistics,contentDetails&mine=true', auth);
  const c = ch.items?.[0];
  if (!c) throw new Error('Aucune chaîne YouTube sur ce compte Google.');
  const daily: DailyRow = {
    ...base, surface: 'youtube',
    followers: c.statistics?.hiddenSubscriberCount === 'true' ? null : n(c.statistics?.subscriberCount),
    total_views: n(c.statistics?.viewCount), total_likes: null, media_count: n(c.statistics?.videoCount),
  };
  const posts: PostRow[] = [];
  const uploads = c.contentDetails?.relatedPlaylists?.uploads;
  if (uploads) {
    const pl = await getJson<{ items?: { contentDetails?: { videoId?: string } }[] }>(
      `https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=50&playlistId=${encodeURIComponent(uploads)}`, auth);
    const ids = (pl.items ?? []).map((i) => i.contentDetails?.videoId).filter((x): x is string => !!x);
    if (ids.length) {
      const vids = await getJson<{ items?: { id: string; snippet?: { title?: string; publishedAt?: string; thumbnails?: Record<string, { url?: string }> }; statistics?: Record<string, string> }[] }>(
        `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&id=${ids.join(',')}`, auth);
      for (const v of vids.items ?? []) {
        const th = v.snippet?.thumbnails ?? {};
        posts.push({
          ...base, surface: 'youtube', post_id: v.id,
          published_at: v.snippet?.publishedAt ?? null,
          caption: v.snippet?.title ?? '',
          permalink: `https://www.youtube.com/shorts/${v.id}`,
          thumbnail_url: th.medium?.url ?? th.default?.url ?? '',
          media_type: 'VIDEO',
          views: n(v.statistics?.viewCount), likes: n(v.statistics?.likeCount), comments: n(v.statistics?.commentCount),
          shares: null, saves: null, reach: null,
        });
      }
    }
  }
  return { daily, posts };
}

// ── Instagram ───────────────────────────────────────────────────────────────
async function collectInstagram(pageToken: string, igId: string, insights: boolean, base: { account_id: string; user_id: string; day: string }) {
  const me = await getJson<{ followers_count?: number; media_count?: number; username?: string; profile_picture_url?: string }>(
    `${GRAPH}/${igId}?fields=followers_count,media_count,username,profile_picture_url&access_token=${encodeURIComponent(pageToken)}`);
  const daily: DailyRow = { ...base, surface: 'instagram', followers: n(me.followers_count), total_views: null, total_likes: null, media_count: n(me.media_count) };
  const media = await getJson<{ data?: { id: string; caption?: string; media_type?: string; media_product_type?: string; timestamp?: string; permalink?: string; thumbnail_url?: string; media_url?: string; like_count?: number; comments_count?: number }[] }>(
    `${GRAPH}/${igId}/media?fields=id,caption,media_type,media_product_type,timestamp,permalink,thumbnail_url,media_url,like_count,comments_count&limit=50&access_token=${encodeURIComponent(pageToken)}`);
  const posts: PostRow[] = [];
  for (const m of media.data ?? []) {
    let views: number | null = null, reach: number | null = null, saves: number | null = null, shares: number | null = null;
    if (insights) {
      try {
        const ins = await getJson<{ data?: { name: string; values?: { value?: number }[]; total_value?: { value?: number } }[] }>(
          `${GRAPH_INSIGHTS}/${m.id}/insights?metric=views,reach,saved,shares&access_token=${encodeURIComponent(pageToken)}`);
        for (const d of ins.data ?? []) {
          const v = n(d.total_value?.value ?? d.values?.[0]?.value);
          if (d.name === 'views') views = v;
          if (d.name === 'reach') reach = v;
          if (d.name === 'saved') saves = v;
          if (d.name === 'shares') shares = v;
        }
      } catch { /* média trop ancien ou type sans statistiques : compteurs publics seulement */ }
    }
    posts.push({
      ...base, surface: 'instagram', post_id: m.id,
      published_at: m.timestamp ?? null, caption: m.caption ?? '', permalink: m.permalink ?? '',
      thumbnail_url: m.thumbnail_url ?? (m.media_type === 'IMAGE' ? m.media_url ?? '' : ''),
      media_type: m.media_product_type ?? m.media_type ?? '',
      views, likes: n(m.like_count), comments: n(m.comments_count), shares, saves, reach,
    });
  }
  return { daily, posts };
}

// ── Facebook (Page) ─────────────────────────────────────────────────────────
async function collectFacebook(pageToken: string, pageId: string, base: { account_id: string; user_id: string; day: string }) {
  const page = await getJson<{ followers_count?: number; fan_count?: number }>(
    `${GRAPH}/${pageId}?fields=followers_count,fan_count&access_token=${encodeURIComponent(pageToken)}`);
  const daily: DailyRow = { ...base, surface: 'facebook', followers: n(page.followers_count ?? page.fan_count), total_views: null, total_likes: null, media_count: null };
  const feed = await getJson<{ data?: { id: string; message?: string; created_time?: string; permalink_url?: string; full_picture?: string; shares?: { count?: number }; reactions?: { summary?: { total_count?: number } }; comments?: { summary?: { total_count?: number } } }[] }>(
    `${GRAPH}/${pageId}/published_posts?fields=id,message,created_time,permalink_url,full_picture,shares,reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0)&limit=50&access_token=${encodeURIComponent(pageToken)}`);
  const posts: PostRow[] = (feed.data ?? []).map((p) => ({
    ...base, surface: 'facebook' as const, post_id: p.id,
    published_at: p.created_time ?? null, caption: p.message ?? '', permalink: p.permalink_url ?? '',
    thumbnail_url: p.full_picture ?? '', media_type: 'POST',
    views: null, likes: n(p.reactions?.summary?.total_count), comments: n(p.comments?.summary?.total_count),
    shares: n(p.shares?.count) ?? 0, saves: null, reach: null,
  }));
  return { daily, posts };
}

// ── TikTok ──────────────────────────────────────────────────────────────────
async function collectTiktok(token: string, scopes: string[], base: { account_id: string; user_id: string; day: string }) {
  const daily: DailyRow = { ...base, surface: 'tiktok', followers: null, total_views: null, total_likes: null, media_count: null };
  const posts: PostRow[] = [];
  if (scopes.includes('user.info.stats')) {
    const u = await getJson<{ data?: { user?: { follower_count?: number; likes_count?: number; video_count?: number } } }>(
      'https://open.tiktokapis.com/v2/user/info/?fields=follower_count,likes_count,video_count', { headers: { Authorization: `Bearer ${token}` } });
    daily.followers = n(u.data?.user?.follower_count);
    daily.total_likes = n(u.data?.user?.likes_count);
    daily.media_count = n(u.data?.user?.video_count);
  }
  if (scopes.includes('video.list')) {
    const v = await getJson<{ data?: { videos?: { id: string; title?: string; video_description?: string; create_time?: number; cover_image_url?: string; share_url?: string; view_count?: number; like_count?: number; comment_count?: number; share_count?: number }[] } }>(
      'https://open.tiktokapis.com/v2/video/list/?fields=id,title,video_description,create_time,cover_image_url,share_url,view_count,like_count,comment_count,share_count',
      { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ max_count: 20 }) });
    for (const x of v.data?.videos ?? []) {
      posts.push({
        ...base, surface: 'tiktok', post_id: x.id,
        published_at: x.create_time ? new Date(x.create_time * 1000).toISOString() : null,
        caption: x.video_description ?? x.title ?? '', permalink: x.share_url ?? '', thumbnail_url: x.cover_image_url ?? '',
        media_type: 'VIDEO', views: n(x.view_count), likes: n(x.like_count), comments: n(x.comment_count), shares: n(x.share_count), saves: null, reach: null,
      });
    }
  }
  return { daily, posts };
}

// Trace du relevé sur le compte : dans `meta` (existe toujours) puis dans les colonnes
// dédiées (ajoutées par la migration du 12/12 ; ignorées si elles n'existent pas encore).
async function markAccount(sb: SupabaseClient, row: SocialAccountRow, metaPatch: Record<string, unknown>, cols: Record<string, unknown>) {
  // Relu : le renouvellement du jeton a pu écrire dans meta entre-temps.
  const { data: fresh } = await sb.from('social_accounts').select('meta').eq('id', row.id).maybeSingle();
  const current = ((fresh as { meta?: Record<string, unknown> } | null)?.meta ?? row.meta ?? {}) as Record<string, unknown>;
  const meta = { ...current, ...metaPatch };
  await sb.from('social_accounts').update({ meta }).eq('id', row.id);
  await sb.from('social_accounts').update(cols).eq('id', row.id);
}

// Un compte : jeton vivant (renouvelé au besoin), lecture des chiffres, écriture des
// instantanés du jour. `sb` = client service (tables écrites côté serveur seulement).
export async function collectAccount(sb: SupabaseClient, row: SocialAccountRow, day: string): Promise<CollectResult> {
  const base = { account_id: row.id, user_id: row.user_id ?? '', day };
  const scopes = grantedScopes(row);
  const dailies: DailyRow[] = [];
  const posts: PostRow[] = [];
  const surfaces = surfacesOf(row);
  try {
    if (row.platform === 'meta') {
      const m = (row.meta ?? {}) as Record<string, unknown>;
      const pageToken = await decryptToken(row.refresh_token ?? '');
      if (!pageToken) throw new Error('Aucun jeton de Page Meta : reconnecte Facebook et Instagram.');
      if (surfaces.includes('facebook')) {
        const r = await collectFacebook(pageToken, String(m.page_id || row.external_id), base);
        dailies.push(r.daily); posts.push(...r.posts);
      }
      if (surfaces.includes('instagram')) {
        const r = await collectInstagram(pageToken, String(m.ig_user_id), scopes.includes('instagram_manage_insights'), base);
        dailies.push(r.daily); posts.push(...r.posts);
      }
    } else {
      const acc = await ensureAccess(sb, row);
      if (!acc.ok || !acc.accessToken) throw new Error(acc.error ?? 'Jeton indisponible.');
      const r = row.platform === 'youtube'
        ? await collectYoutube(acc.accessToken, base)
        : await collectTiktok(acc.accessToken, scopes, base);
      dailies.push(r.daily); posts.push(...r.posts);
    }

    if (dailies.length) {
      const { error } = await sb.from('social_stats_daily').upsert(dailies, { onConflict: 'account_id,surface,day' });
      if (error) throw new Error(`Enregistrement du relevé : ${error.message}`);
    }
    if (posts.length) {
      const { error } = await sb.from('social_post_stats').upsert(posts, { onConflict: 'account_id,surface,post_id,day' });
      if (error) throw new Error(`Enregistrement des posts : ${error.message}`);
    }
    const at = new Date().toISOString();
    await markAccount(sb, row, { last_error: '', last_synced_at: at }, { last_synced_at: at, last_error: '' });
    return { accountId: row.id, ok: true, surfaces, posts: posts.length };
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Relevé impossible.';
    await markAccount(sb, row, { last_error: message, last_error_at: new Date().toISOString() }, { last_error: message });
    return { accountId: row.id, ok: false, surfaces, posts: 0, error: message };
  }
}

// Tous les comptes d'un utilisateur (bouton « Actualiser ») ou de tout le monde (tâche).
export async function collectMany(sb: SupabaseClient, rows: SocialAccountRow[], budgetMs = 240_000): Promise<CollectResult[]> {
  const started = Date.now();
  const day = new Date().toISOString().slice(0, 10);
  const out: CollectResult[] = [];
  for (const row of rows) {
    if (Date.now() - started > budgetMs) break;
    if (row.status === 'expired') { out.push({ accountId: row.id, ok: false, surfaces: surfacesOf(row), posts: 0, error: 'À reconnecter.' }); continue; }
    out.push(await collectAccount(sb, row, day));
  }
  return out;
}
