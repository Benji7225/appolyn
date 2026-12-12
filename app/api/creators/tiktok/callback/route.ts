import { NextRequest, NextResponse } from 'next/server';
import { verifyPayload, encryptToken, APP_URL } from '@/lib/server/social';
import { tiktokClient } from '@/app/api/social/_lib/tokens';
import { serviceClient, TIKTOK_CALLBACK_PATH } from '@/app/api/creators/_lib/tiktok';

// Retour de TikTok : échange du code, identité du compte, jetons CHIFFRÉS écrits par le serveur
// (le créateur ne peut pas les écrire lui-même : RLS). L'espace du créateur appelle ensuite
// creator_link_tiktok(), qui pose la pastille « vérifié » sur sa fiche.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state') ?? '';
  const st = await verifyPayload<{ u: string; m: string; s: string; p: string }>(state).catch(() => null);
  const space = st?.s ? `${APP_URL}/createurs/${encodeURIComponent(st.s)}/espace` : `${APP_URL}/createurs`;
  const fail = (msg: string) => NextResponse.redirect(`${space}?tiktok_error=${encodeURIComponent(msg)}`);

  const oauthError = url.searchParams.get('error_description') || url.searchParams.get('error');
  if (oauthError) return fail(oauthError);
  if (!st || st.p !== 'tiktok-creator') return fail('Connexion expirée, recommence.');
  if (!code) return fail('Réponse de TikTok incomplète.');
  const client = tiktokClient();
  const sb = serviceClient();
  if (!client || !sb) return fail('La connexion TikTok n\'est pas encore ouverte sur Appolyn.');

  try {
    const tokRes = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_key: client.key, client_secret: client.secret, code,
        grant_type: 'authorization_code', redirect_uri: `${APP_URL}${TIKTOK_CALLBACK_PATH}`,
      }),
    });
    const tok = await tokRes.json() as {
      access_token?: string; refresh_token?: string; open_id?: string; expires_in?: number; refresh_expires_in?: number;
      scope?: string; error?: string; error_description?: string;
    };
    if (!tok.access_token || !tok.open_id) throw new Error(tok.error_description ?? tok.error ?? 'TikTok a refusé la connexion.');
    const scopes = (tok.scope ?? '').split(',').map((s) => s.trim());
    if (!scopes.includes('video.list')) throw new Error('Il faut accepter la lecture de tes vidéos pour que tes vues soient relevées.');

    const fields = ['open_id', 'avatar_url', 'display_name'].concat(scopes.includes('user.info.profile') ? ['username'] : []);
    let user: { display_name?: string; avatar_url?: string; username?: string } = {};
    try {
      const u = await fetch(`https://open.tiktokapis.com/v2/user/info/?fields=${fields.join(',')}`, { headers: { Authorization: `Bearer ${tok.access_token}` } });
      user = ((await u.json()) as { data?: { user?: typeof user } }).data?.user ?? {};
    } catch { /* l'identité est un plus */ }

    const now = Date.now();
    const { error } = await sb.from('creator_social_tokens').upsert({
      user_id: st.u,
      platform: 'tiktok',
      open_id: tok.open_id,
      username: (user.username ?? '').toLowerCase(),
      display_name: user.display_name ?? '',
      avatar_url: user.avatar_url ?? '',
      access_token: await encryptToken(tok.access_token),
      refresh_token: await encryptToken(tok.refresh_token ?? ''),
      expires_at: new Date(now + (tok.expires_in ?? 86400) * 1000).toISOString(),
      refresh_expires_at: tok.refresh_expires_in ? new Date(now + tok.refresh_expires_in * 1000).toISOString() : null,
      scopes: tok.scope ?? '',
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id,platform,open_id' });
    if (error) throw new Error(error.message);
    return NextResponse.redirect(`${space}?tiktok=${encodeURIComponent(tok.open_id)}&m=${encodeURIComponent(st.m)}`);
  } catch (e) {
    return fail(e instanceof Error ? e.message : 'Connexion TikTok échouée.');
  }
}
