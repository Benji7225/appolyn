import type { SupabaseClient } from '@supabase/supabase-js';
import { decryptToken, encryptToken } from '@/lib/server/social';
import type { SocialAccountRow } from '@/components/marketing/accounts';

// Renouvellement automatique des jetons, réseau par réseau, sans repasser par la
// connexion quand le réseau le permet (Metricool : « l'alerte ne part que si le
// renouvellement échoue »).
// - Google (YouTube) : refresh_token -> access_token (1 h). Le refresh_token ne tourne pas.
// - TikTok : refresh_token (365 j) -> nouveau couple access (24 h) + refresh (il TOURNE :
//   le nouveau doit être enregistré, sinon l'ancien meurt).
// - Meta : échange du jeton long encore valide contre un nouveau jeton long (60 j).
//   Les jetons de Page obtenus avec un jeton long n'expirent pas : ils ne changent pas.
//
// ⚠ Ces fonctions écrivent dans social_accounts. Elles ne sont appelées que par la tâche
// quotidienne (/api/cron/social-stats) et par le bouton « Renouveler » de l'utilisateur.

const GRAPH = 'https://graph.facebook.com/v21.0';
const DAY = 86_400_000;

export function tiktokClient(): { key: string; secret: string; production: boolean } | null {
  // La clé de production (TIKTOK_CLIENT_KEY) n'est utilisée qu'une fois l'app TikTok
  // validée par TikTok (revue d'app) : TIKTOK_USE_PRODUCTION=1. Sinon, la clé sandbox.
  if (process.env.TIKTOK_USE_PRODUCTION === '1' && process.env.TIKTOK_CLIENT_KEY && process.env.TIKTOK_CLIENT_SECRET) {
    return { key: process.env.TIKTOK_CLIENT_KEY, secret: process.env.TIKTOK_CLIENT_SECRET, production: true };
  }
  if (process.env.TIKTOK_SANDBOX_CLIENT_KEY && process.env.TIKTOK_SANDBOX_CLIENT_SECRET) {
    return { key: process.env.TIKTOK_SANDBOX_CLIENT_KEY, secret: process.env.TIKTOK_SANDBOX_CLIENT_SECRET, production: false };
  }
  return null;
}

export type RenewResult = { ok: boolean; renewed: boolean; accessToken?: string; error?: string; revoked?: boolean };

type Patch = Record<string, unknown>;

async function save(sb: SupabaseClient, row: SocialAccountRow, patch: Patch, metaPatch: Record<string, unknown>) {
  const meta = { ...((row.meta ?? {}) as Record<string, unknown>), ...metaPatch };
  const { error } = await sb.from('social_accounts').update({ ...patch, meta, updated_at: new Date().toISOString() }).eq('id', row.id);
  return error;
}

async function fail(sb: SupabaseClient, row: SocialAccountRow, message: string, revoked: boolean): Promise<RenewResult> {
  await save(sb, row, { status: revoked ? 'expired' : 'error' }, { last_error: message, last_error_at: new Date().toISOString() });
  return { ok: false, renewed: false, error: message, revoked };
}

// Le jeton d'accès actuel est-il encore bon pour au moins `marginMs` ?
export function accessValid(row: SocialAccountRow, marginMs = 5 * 60_000): boolean {
  if (!row.token_expires_at) return true;
  return new Date(row.token_expires_at).getTime() - Date.now() > marginMs;
}

// À renouveler par la tâche quotidienne ?
export function needsRenewal(row: SocialAccountRow): boolean {
  if (row.status === 'expired') return false; // révoqué : seule une reconnexion répare
  if (row.platform === 'meta') {
    if (!row.token_expires_at) return false;
    return new Date(row.token_expires_at).getTime() - Date.now() < 15 * DAY;
  }
  // YouTube (1 h) et TikTok (24 h) : le relevé quotidien en a besoin à chaque passage.
  return !accessValid(row, 30 * 60_000);
}

// Renouvelle si nécessaire et renvoie un jeton d'accès utilisable (en clair, en mémoire).
export async function ensureAccess(sb: SupabaseClient, row: SocialAccountRow, force = false): Promise<RenewResult> {
  if (!force && accessValid(row)) {
    const at = await decryptToken(row.access_token ?? '');
    if (at) return { ok: true, renewed: false, accessToken: at };
  }
  return renewAccount(sb, row);
}

export async function renewAccount(sb: SupabaseClient, row: SocialAccountRow): Promise<RenewResult> {
  const now = new Date();
  try {
    if (row.platform === 'youtube') {
      const refresh = await decryptToken(row.refresh_token ?? '');
      if (!refresh) return fail(sb, row, 'Aucun jeton de renouvellement : reconnecte YouTube.', true);
      const r = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: process.env.YOUTUBE_CLIENT_ID ?? '', client_secret: process.env.YOUTUBE_CLIENT_SECRET ?? '',
          refresh_token: refresh, grant_type: 'refresh_token',
        }),
      });
      const j = await r.json() as { access_token?: string; expires_in?: number; error?: string; error_description?: string };
      if (!r.ok || !j.access_token) {
        const revoked = j.error === 'invalid_grant';
        return fail(sb, row, `Google : ${j.error_description ?? j.error ?? `HTTP ${r.status}`}`, revoked);
      }
      const err = await save(sb, row, {
        access_token: await encryptToken(j.access_token),
        token_expires_at: new Date(now.getTime() + (j.expires_in ?? 3600) * 1000).toISOString(),
        status: 'connected',
      }, { last_error: '', last_renewed_at: now.toISOString() });
      if (err) return { ok: false, renewed: false, error: `Jeton renouvelé mais non enregistré : ${err.message}` };
      return { ok: true, renewed: true, accessToken: j.access_token };
    }

    if (row.platform === 'tiktok') {
      const client = tiktokClient();
      if (!client) return { ok: false, renewed: false, error: 'TikTok n\'est pas configuré côté serveur.' };
      const refresh = await decryptToken(row.refresh_token ?? '');
      if (!refresh) return fail(sb, row, 'Aucun jeton de renouvellement : reconnecte TikTok.', true);
      const r = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_key: client.key, client_secret: client.secret, grant_type: 'refresh_token', refresh_token: refresh }),
      });
      const j = await r.json() as {
        access_token?: string; expires_in?: number; refresh_token?: string; refresh_expires_in?: number;
        scope?: string; error?: string; error_description?: string;
      };
      if (!r.ok || !j.access_token) {
        const revoked = j.error === 'invalid_grant';
        return fail(sb, row, `TikTok : ${j.error_description ?? j.error ?? `HTTP ${r.status}`}`, revoked);
      }
      const patch: Patch = {
        access_token: await encryptToken(j.access_token),
        token_expires_at: new Date(now.getTime() + (j.expires_in ?? 86400) * 1000).toISOString(),
        status: 'connected',
      };
      // Le refresh_token TikTok tourne : on enregistre le nouveau, sinon l'ancien est perdu.
      if (j.refresh_token) patch.refresh_token = await encryptToken(j.refresh_token);
      if (j.scope) patch.scopes = j.scope;
      const metaPatch: Record<string, unknown> = { last_error: '', last_renewed_at: now.toISOString() };
      if (j.refresh_expires_in) metaPatch.refresh_expires_at = new Date(now.getTime() + j.refresh_expires_in * 1000).toISOString();
      const err = await save(sb, row, patch, metaPatch);
      if (err) return { ok: false, renewed: false, error: `Jeton renouvelé mais non enregistré : ${err.message}` };
      return { ok: true, renewed: true, accessToken: j.access_token };
    }

    if (row.platform === 'meta') {
      const current = await decryptToken(row.access_token ?? '');
      if (!current) return fail(sb, row, 'Aucun jeton Meta : reconnecte Facebook et Instagram.', true);
      if (row.token_expires_at && new Date(row.token_expires_at).getTime() <= now.getTime()) {
        return fail(sb, row, 'Le jeton Meta a expiré : Meta impose de repasser par la connexion.', true);
      }
      const r = await fetch(`${GRAPH}/oauth/access_token?` + new URLSearchParams({
        grant_type: 'fb_exchange_token',
        client_id: process.env.META_APP_ID ?? '', client_secret: process.env.META_APP_SECRET ?? '',
        fb_exchange_token: current,
      }));
      const j = await r.json() as { access_token?: string; expires_in?: number; error?: { message?: string; code?: number } };
      if (!r.ok || !j.access_token) {
        const revoked = j.error?.code === 190;
        return fail(sb, row, `Meta : ${j.error?.message ?? `HTTP ${r.status}`}`, revoked);
      }
      const err = await save(sb, row, {
        access_token: await encryptToken(j.access_token),
        token_expires_at: new Date(now.getTime() + (j.expires_in ?? 60 * 86400) * 1000).toISOString(),
        status: 'connected',
      }, { last_error: '', last_renewed_at: now.toISOString() });
      if (err) return { ok: false, renewed: false, error: `Jeton renouvelé mais non enregistré : ${err.message}` };
      return { ok: true, renewed: true, accessToken: j.access_token };
    }

    return { ok: false, renewed: false, error: `Réseau inconnu : ${row.platform}` };
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Renouvellement impossible.';
    return { ok: false, renewed: false, error: msg };
  }
}
