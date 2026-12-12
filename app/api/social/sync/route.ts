import { NextResponse } from 'next/server';
import { userFromRequest, serviceClient, isMissingSchema } from '../_lib/auth';
import { collectMany } from '../_lib/collect';
import type { SocialAccountRow } from '@/components/marketing/accounts';

// Bouton « Actualiser » : relevé immédiat des comptes de l'utilisateur (le même code que la
// tâche quotidienne), pour voir ses premiers chiffres sans attendre le lendemain.
// Les tables de statistiques ne s'écrivent que côté serveur (client service), filtrées
// sur les comptes de CET utilisateur.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export async function POST(req: Request) {
  const auth = await userFromRequest(req);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const sb = serviceClient();
  if (!sb) return NextResponse.json({ error: 'Relevé indisponible : clé service non configurée.' }, { status: 503 });
  const probe = await sb.from('social_stats_daily').select('day').limit(1);
  if (isMissingSchema(probe.error)) {
    return NextResponse.json({ error: 'Les tables de statistiques ne sont pas encore créées sur ce serveur.' }, { status: 409 });
  }
  const { data } = await sb.from('social_accounts').select('*').eq('user_id', auth.user.id);
  const results = await collectMany(sb, (data ?? []) as SocialAccountRow[], 100_000);
  return NextResponse.json({ results, at: new Date().toISOString() });
}
