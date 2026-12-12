import { NextResponse } from 'next/server';
import { userFromRequest } from '@/app/api/social/_lib/auth';
import { loadCreds, forgetToken, NOT_INSTALLED_MSG, NO_SERVICE_MSG } from '../_lib/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// État de la connexion Apple Ads (rien de secret dans la réponse).
export async function GET(req: Request) {
  const auth = await userFromRequest(req);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const l = await loadCreds(auth.user.id);
  if ('error' in l) {
    if (l.error === 'not-installed') return NextResponse.json({ status: 'not-installed', message: NOT_INSTALLED_MSG });
    if (l.error === 'no-service') return NextResponse.json({ status: 'not-installed', message: NO_SERVICE_MSG });
    return NextResponse.json({ error: l.error }, { status: 500 });
  }
  const r = l.row;
  if (!r) return NextResponse.json({ status: 'none' });
  return NextResponse.json({
    status: r.status, publicKey: r.public_key, clientId: r.client_id, teamId: r.team_id, keyId: r.key_id,
    orgName: r.org_name, currency: r.currency, timeZone: r.time_zone, lastError: r.last_error || null,
    connectedAt: r.connected_at, updatedAt: r.updated_at,
  });
}

// Déconnexion : efface la clé chez Appolyn. Côté Apple, l'utilisateur révoque la clé
// lui-même (Paramètres du compte > API) ; on le lui dit dans l'interface.
export async function DELETE(req: Request) {
  const auth = await userFromRequest(req);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const l = await loadCreds(auth.user.id);
  if ('error' in l) return NextResponse.json({ error: l.error }, { status: 409 });
  if (l.row) forgetToken(l.row);
  const { error } = await l.sb.from('apple_ads_credentials').delete().eq('user_id', auth.user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
