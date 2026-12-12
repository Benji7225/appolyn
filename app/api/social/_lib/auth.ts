import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// Client Supabase qui agit AU NOM de l'utilisateur (RLS appliquées).
export async function userFromRequest(req: Request): Promise<{ user: User; sb: SupabaseClient } | null> {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: { user }, error } = await sb.auth.getUser(token);
  if (error || !user) return null;
  return { user, sb };
}

// Client « service » : uniquement côté serveur, pour les tâches planifiées et les tables
// que le navigateur ne peut pas écrire (statistiques, clés Apple Ads).
export function serviceClient(): SupabaseClient | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return null;
  return createClient(SUPABASE_URL, key, { auth: { persistSession: false } });
}

// Table ou colonne absente (migration pas encore appliquée) : PostgREST renvoie
// 42P01 / 42703 (Postgres) ou PGRST204 / PGRST205 (cache de schéma).
export function isMissingSchema(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const c = err.code ?? '';
  if (c === '42P01' || c === '42703' || c === 'PGRST204' || c === 'PGRST205') return true;
  return /does not exist|could not find the (table|column)/i.test(err.message ?? '');
}
