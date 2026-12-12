import { NextRequest, NextResponse } from 'next/server';
import { verifyPayload, encryptToken, signPayload, APP_URL } from '@/lib/server/social';

// Facebook redirects here. We exchange the code, upgrade to a long-lived user token,
// then list EVERY Page the user manages (+ its linked Instagram professional account).
// 12/12 : plus de `pages.data[0]` (la première Page venue, d'où l'ancien Instagram
// therichest.app connecté à la place des comptes Vision). L'utilisateur choisit ensuite,
// sur /app/social/connected, les Pages et les comptes Instagram à connecter (Metricool :
// article « Le compte connecté n'est pas le bon » ; Buffer liste aussi les Pages après la
// connexion Facebook). Page tokens are stored encrypted.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const GRAPH = 'https://graph.facebook.com/v21.0';
const back = (q: string) => NextResponse.redirect(`${APP_URL}/app/marketing/organic/accounts?${q}`);

type PageRow = {
  id: string; name: string; access_token: string;
  picture?: { data?: { url?: string } };
  followers_count?: number; fan_count?: number;
  instagram_business_account?: { id: string; username?: string; profile_picture_url?: string; followers_count?: number };
};

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const oauthError = url.searchParams.get('error_description') || url.searchParams.get('error');

  if (oauthError) return back('error=' + encodeURIComponent(oauthError));
  if (!code || !state) return back('error=' + encodeURIComponent('Réponse OAuth incomplète.'));
  const st = await verifyPayload<{ u: string; p: string }>(state);
  if (!st || st.p !== 'meta') return back('error=' + encodeURIComponent('État OAuth invalide ou expiré.'));

  const clientId = process.env.META_APP_ID!;
  const clientSecret = process.env.META_APP_SECRET!;
  const redirectUri = `${APP_URL}/api/oauth/meta/callback`;

  try {
    // Code -> short-lived user token.
    const shortRes = await fetch(`${GRAPH}/oauth/access_token?` + new URLSearchParams({
      client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, code,
    }));
    const short = await shortRes.json() as { access_token?: string; error?: { message?: string } };
    if (!short.access_token) throw new Error(short.error?.message ?? 'Échec du token Facebook.');

    // Short -> long-lived user token (~60 days).
    const longRes = await fetch(`${GRAPH}/oauth/access_token?` + new URLSearchParams({
      grant_type: 'fb_exchange_token', client_id: clientId, client_secret: clientSecret, fb_exchange_token: short.access_token,
    }));
    const long = await longRes.json() as { access_token?: string; expires_in?: number };
    const userToken = long.access_token ?? short.access_token;

    // Permissions réellement accordées (l'utilisateur peut en décocher) : elles disent
    // quelles statistiques seront lisibles.
    let granted: string[] = [];
    try {
      const pr = await fetch(`${GRAPH}/me/permissions?access_token=${encodeURIComponent(userToken)}`);
      const pj = await pr.json() as { data?: { permission: string; status: string }[] };
      granted = (pj.data ?? []).filter((x) => x.status === 'granted').map((x) => x.permission);
    } catch { /* inconnu : traité comme « non accordé » */ }

    // TOUTES les Pages (+ Instagram lié), pas seulement la première.
    const pages: PageRow[] = [];
    let next: string | null = `${GRAPH}/me/accounts?` + new URLSearchParams({
      fields: 'id,name,access_token,picture{url},followers_count,fan_count,instagram_business_account{id,username,profile_picture_url,followers_count}',
      limit: '100',
      access_token: userToken,
    });
    for (let guard = 0; next && guard < 5; guard++) {
      const r: Response = await fetch(next);
      const j = await r.json() as { data?: PageRow[]; paging?: { next?: string }; error?: { message?: string } };
      if (j.error) throw new Error(j.error.message ?? 'Lecture des Pages Facebook impossible.');
      pages.push(...(j.data ?? []));
      next = j.paging?.next ?? null;
    }
    if (pages.length === 0) throw new Error('Aucune Page Facebook trouvée sur ce compte. Instagram se connecte via la Page Facebook à laquelle il est lié.');

    const at = await encryptToken(userToken);
    const expToken = new Date(Date.now() + (long.expires_in ?? 60 * 24 * 3600) * 1000).toISOString();
    const items = [];
    for (const page of pages) {
      const ig = page.instagram_business_account;
      items.push({
        p: 'meta',
        name: `Page ${page.name}`,
        ext: page.id,
        at,
        rt: await encryptToken(page.access_token ?? ''),
        exp_token: expToken,
        scopes: granted.join(','),
        meta: {
          page_id: page.id,
          page_name: page.name,
          page_avatar_url: page.picture?.data?.url ?? '',
          page_followers: page.followers_count ?? page.fan_count ?? null,
          ig_user_id: ig?.id ?? '',
          ig_username: ig?.username ?? '',
          ig_avatar_url: ig?.profile_picture_url ?? '',
          ig_followers: ig?.followers_count ?? null,
          granted_scopes: granted,
        },
      });
    }

    const deposit = await signPayload({
      v: 2,
      u: st.u,
      p: 'meta',
      choose: true,
      items,
      exp: Date.now() + 15 * 60 * 1000,
    });
    return NextResponse.redirect(`${APP_URL}/app/social/connected#d=${deposit}`);
  } catch (e) {
    return back('error=' + encodeURIComponent(e instanceof Error ? e.message : 'Connexion Meta échouée.'));
  }
}
