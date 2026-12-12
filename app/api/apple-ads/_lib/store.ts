// Identifiants Apple Ads d'un utilisateur : table apple_ads_credentials (migration
// 20261212120200). Lue et écrite UNIQUEMENT ici, avec la clé service ; la clé privée est
// chiffrée au repos (même chiffrement que les jetons sociaux).
import type { SupabaseClient } from '@supabase/supabase-js';
import { decryptToken } from '@/lib/server/social';
import { serviceClient, isMissingSchema } from '@/app/api/social/_lib/auth';
import { accessToken, type AdsIds } from './client';

export type CredRow = {
  user_id: string; client_id: string; team_id: string; key_id: string; public_key: string; private_key: string;
  org_id: number | null; org_name: string; currency: string; time_zone: string;
  status: 'pending' | 'connected' | 'error'; last_error: string; connected_at: string | null; updated_at: string;
};

export type Loaded = { sb: SupabaseClient; row: CredRow | null } | { error: 'not-installed' | 'no-service' | string };

export async function loadCreds(userId: string): Promise<Loaded> {
  const sb = serviceClient();
  if (!sb) return { error: 'no-service' };
  const { data, error } = await sb.from('apple_ads_credentials').select('*').eq('user_id', userId).maybeSingle();
  if (isMissingSchema(error)) return { error: 'not-installed' };
  if (error) return { error: error.message };
  return { sb, row: (data as CredRow | null) ?? null };
}

// Jeton d'accès gardé en mémoire 50 min (Apple le donne pour 1 h).
const tokens = new Map<string, { token: string; exp: number }>();

export async function tokenFor(row: CredRow): Promise<string> {
  const key = `${row.user_id}:${row.client_id}:${row.key_id}`;
  const hit = tokens.get(key);
  if (hit && hit.exp > Date.now()) return hit.token;
  const ids: AdsIds = { clientId: row.client_id, teamId: row.team_id, keyId: row.key_id };
  const token = await accessToken(ids, await decryptToken(row.private_key));
  tokens.set(key, { token, exp: Date.now() + 50 * 60_000 });
  return token;
}

export function forgetToken(row: CredRow) {
  tokens.delete(`${row.user_id}:${row.client_id}:${row.key_id}`);
}

export const NOT_INSTALLED_MSG = 'La connexion Apple Ads n\'est pas encore activée sur ce serveur (table apple_ads_credentials à créer).';
export const NO_SERVICE_MSG = 'Clé service Supabase absente sur ce serveur : impossible de garder une clé Apple Ads.';
