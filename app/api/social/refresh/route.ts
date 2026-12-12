import { NextResponse } from 'next/server';
import { userFromRequest } from '../_lib/auth';
import { renewAccount } from '../_lib/tokens';
import { toViews, type SocialAccountRow } from '@/components/marketing/accounts';

// Bouton « Renouveler » : renouvelle le jeton d'UN compte de l'utilisateur, sans repasser
// par la connexion quand le réseau le permet (Metricool : reconnexion en un clic).
// Écrit uniquement la ligne de l'utilisateur, sous ses propres RLS.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const auth = await userFromRequest(req);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await req.json().catch(() => ({})) as { id?: string };
  if (!id) return NextResponse.json({ error: 'id manquant' }, { status: 400 });
  const { data } = await auth.sb.from('social_accounts').select('*').eq('id', id).eq('user_id', auth.user.id).maybeSingle();
  if (!data) return NextResponse.json({ error: 'Compte introuvable.' }, { status: 404 });
  const res = await renewAccount(auth.sb, data as SocialAccountRow);
  const { data: after } = await auth.sb.from('social_accounts').select('*').eq('id', id).maybeSingle();
  return NextResponse.json({
    ok: res.ok,
    error: res.error ?? null,
    revoked: !!res.revoked,
    accounts: after ? toViews(after as SocialAccountRow) : [],
  }, { status: res.ok ? 200 : 502 });
}
