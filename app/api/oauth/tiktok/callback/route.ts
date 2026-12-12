import { NextRequest, NextResponse } from 'next/server';
import { verifyPayload, encryptToken, signPayload, APP_URL } from '@/lib/server/social';
import { tiktokClient } from '@/app/api/social/_lib/tokens';

// TikTok redirects here. Exchange the code for tokens and store them encrypted.
// 12/12 : on lit aussi l'identité réelle du compte (nom affiché et avatar, dans
// user.info.basic ; le @ et le lien du profil si user.info.profile est accordé) :
// avant, le nom enregistré était le mot « TikTok », d'où le lien vers tiktok.com/@TikTok.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const back = (q: string) => NextResponse.redirect(`${APP_URL}/app/marketing/organic/accounts?${q}`);

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const oauthError = url.searchParams.get('error_description') || url.searchParams.get('error');

  if (oauthError) return back('error=' + encodeURIComponent(oauthError));
  if (!code || !state) return back('error=' + encodeURIComponent('Réponse OAuth incomplète.'));
  const st = await verifyPayload<{ u: string; p: string }>(state);
  if (!st || st.p !== 'tiktok') return back('error=' + encodeURIComponent('État OAuth invalide ou expiré.'));

  const client = tiktokClient();
  if (!client) return back('error=' + encodeURIComponent('TikTok n\'est pas configuré côté serveur.'));

  try {
    const tokRes = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_key: client.key,
        client_secret: client.secret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: `${APP_URL}/api/oauth/tiktok/callback`,
      }),
    });
    const tok = await tokRes.json() as {
      access_token?: string; refresh_token?: string; open_id?: string; expires_in?: number; refresh_expires_in?: number;
      scope?: string; error?: string; error_description?: string;
    };
    if (!tok.access_token) throw new Error(tok.error_description ?? tok.error ?? 'Échec du token TikTok.');

    // Identité : on ne demande que les champs couverts par les scopes accordés (un champ
    // hors scope fait échouer toute la requête chez TikTok).
    const scopes = (tok.scope ?? '').split(',').map((s) => s.trim());
    const fields = ['open_id', 'avatar_url', 'display_name'];
    if (scopes.includes('user.info.profile')) fields.push('username', 'profile_deep_link');
    if (scopes.includes('user.info.stats')) fields.push('follower_count');
    let user: { display_name?: string; avatar_url?: string; username?: string; profile_deep_link?: string; follower_count?: number } = {};
    try {
      const uRes = await fetch(`https://open.tiktokapis.com/v2/user/info/?fields=${fields.join(',')}`, {
        headers: { Authorization: `Bearer ${tok.access_token}` },
      });
      const uj = await uRes.json() as { data?: { user?: typeof user } };
      user = uj.data?.user ?? {};
    } catch { /* l'identité est un plus : la connexion marche sans */ }

    const now = Date.now();
    const deposit = await signPayload({
      v: 2,
      u: st.u,
      p: 'tiktok',
      items: [{
        p: 'tiktok',
        name: user.display_name || (user.username ? `@${user.username}` : ''),
        ext: tok.open_id ?? '',
        at: await encryptToken(tok.access_token),
        rt: await encryptToken(tok.refresh_token ?? ''),
        exp_token: new Date(now + (tok.expires_in ?? 86400) * 1000).toISOString(),
        scopes: tok.scope ?? '',
        meta: {
          display_name: user.display_name ?? '',
          avatar_url: user.avatar_url ?? '',
          username: user.username ?? '',
          profile_deep_link: user.profile_deep_link ?? '',
          followers: user.follower_count ?? null,
          refresh_expires_at: tok.refresh_expires_in ? new Date(now + tok.refresh_expires_in * 1000).toISOString() : null,
          client: client.production ? 'production' : 'sandbox',
        },
      }],
      exp: now + 5 * 60 * 1000,
    });
    return NextResponse.redirect(`${APP_URL}/app/social/connected#d=${deposit}`);
  } catch (e) {
    return back('error=' + encodeURIComponent(e instanceof Error ? e.message : 'Connexion TikTok échouée.'));
  }
}
