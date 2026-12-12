import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { decryptToken, encryptToken } from '@/lib/server/social';
import { tiktokClient } from '@/app/api/social/_lib/tokens';

// Relevé automatique des vues, copié de Content Rewards et de Whop : le créateur connecte SON
// compte TikTok (Login Kit), puis le serveur lit les vues de SES vidéos par l'API officielle
// (Display API, scope video.list). Aucune lecture de page, aucun robot.
//
// Ce qu'il faut pour que ça marche (vérifié par creatorTikTokReadiness) :
//  - une app TikTok configurée (clé sandbox ou production, comme le reste d'Appolyn) ;
//  - le scope video.list ACCORDÉ par TikTok, puis ajouté à TIKTOK_EXTRA_SCOPES (demander un
//    scope non accordé fait échouer toute la connexion chez TikTok) ;
//  - l'adresse de retour <APP_URL>/api/creators/tiktok/callback déclarée chez TikTok ;
//  - SOCIAL_CRYPTO_KEY (chiffrement des jetons) et SUPABASE_SERVICE_ROLE_KEY (le serveur écrit
//    les jetons et les relevés : un créateur ne peut pas inventer ses vues ni sa pastille).

export const TIKTOK_CALLBACK_PATH = '/api/creators/tiktok/callback';

export function extraScopes(): string[] {
  return (process.env.TIKTOK_EXTRA_SCOPES ?? '').split(',').map((s) => s.trim()).filter(Boolean);
}

export function creatorTikTokReadiness(): { ready: boolean; missing: string[] } {
  const missing: string[] = [];
  if (!tiktokClient()) missing.push('Aucune app TikTok configurée sur le serveur (clés TikTok).');
  if (!extraScopes().includes('video.list')) missing.push('TikTok n\'a pas encore accordé la permission « video.list » (lecture des vues) à l\'app Appolyn, ou elle n\'est pas ajoutée à TIKTOK_EXTRA_SCOPES.');
  if (!process.env.SOCIAL_CRYPTO_KEY) missing.push('La clé de chiffrement des jetons (SOCIAL_CRYPTO_KEY) n\'est pas définie.');
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) missing.push('La clé serveur Supabase (SUPABASE_SERVICE_ROLE_KEY) n\'est pas définie.');
  return { ready: missing.length === 0, missing };
}

export function serviceClient(): SupabaseClient | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return null;
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, { auth: { persistSession: false } });
}

export type TokenRow = {
  id: string; user_id: string; open_id: string; username: string;
  access_token: string; refresh_token: string; expires_at: string | null; refresh_expires_at: string | null; scopes: string;
};

// Jeton d'accès valable (24 h chez TikTok) ; sinon renouvellement par le refresh_token, qui
// TOURNE : le nouveau est enregistré tout de suite (même règle que app/api/social/_lib/tokens.ts).
export async function accessTokenFor(sb: SupabaseClient, row: TokenRow): Promise<string> {
  const valid = row.expires_at && new Date(row.expires_at).getTime() - Date.now() > 5 * 60_000;
  if (valid) return decryptToken(row.access_token);
  const client = tiktokClient();
  const refresh = await decryptToken(row.refresh_token);
  if (!client || !refresh) throw new Error('Connexion TikTok expirée : le créateur doit se reconnecter.');
  const res = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_key: client.key, client_secret: client.secret, grant_type: 'refresh_token', refresh_token: refresh }),
  });
  const tok = await res.json() as { access_token?: string; refresh_token?: string; expires_in?: number; refresh_expires_in?: number; error_description?: string };
  if (!tok.access_token) throw new Error('Connexion TikTok expirée : le créateur doit se reconnecter.');
  const now = Date.now();
  await sb.from('creator_social_tokens').update({
    access_token: await encryptToken(tok.access_token),
    refresh_token: await encryptToken(tok.refresh_token ?? refresh),
    expires_at: new Date(now + (tok.expires_in ?? 86400) * 1000).toISOString(),
    refresh_expires_at: tok.refresh_expires_in ? new Date(now + tok.refresh_expires_in * 1000).toISOString() : row.refresh_expires_at,
    updated_at: new Date().toISOString(),
  }).eq('id', row.id);
  return tok.access_token;
}

// Vues des vidéos demandées, 20 par appel (limite de /v2/video/query/). Seules les vidéos du
// compte connecté reviennent : c'est aussi la preuve que la vidéo est bien à ce créateur.
export async function queryViews(accessToken: string, ids: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  for (let i = 0; i < ids.length; i += 20) {
    const res = await fetch('https://open.tiktokapis.com/v2/video/query/?fields=id,view_count', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ filters: { video_ids: ids.slice(i, i + 20) } }),
    });
    const j = await res.json() as { data?: { videos?: { id: string; view_count?: number }[] }; error?: { code?: string; message?: string } };
    if (j.error && j.error.code && j.error.code !== 'ok') throw new Error(j.error.message || j.error.code);
    for (const v of j.data?.videos ?? []) if (typeof v.view_count === 'number') out.set(String(v.id), v.view_count);
  }
  return out;
}
