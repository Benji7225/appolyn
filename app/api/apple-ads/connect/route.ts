import { NextResponse } from 'next/server';
import { userFromRequest } from '@/app/api/social/_lib/auth';
import { AdsError, listAcls, listCampaigns } from '../_lib/client';
import { loadCreds, tokenFor, forgetToken, NOT_INSTALLED_MSG } from '../_lib/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Étape 3 : identifiants collés, on TESTE tout de suite (jeton + liste des comptes +
// campagnes, en lecture seule) et on dit ce qu'on a trouvé, comme AppTweak.
export async function POST(req: Request) {
  const auth = await userFromRequest(req);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const b = await req.json().catch(() => ({})) as { clientId?: string; teamId?: string; keyId?: string; orgId?: number };
  const clientId = (b.clientId ?? '').trim();
  const teamId = (b.teamId ?? '').trim();
  const keyId = (b.keyId ?? '').trim();
  if (!/^SEARCHADS\./i.test(clientId) || !/^SEARCHADS\./i.test(teamId) || !keyId) {
    return NextResponse.json({ error: 'Colle les trois valeurs telles qu\'Apple les affiche : clientId et teamId commencent par SEARCHADS., keyId est un identifiant.' }, { status: 400 });
  }
  const l = await loadCreds(auth.user.id);
  if ('error' in l) return NextResponse.json({ error: l.error === 'not-installed' ? NOT_INSTALLED_MSG : l.error }, { status: 409 });
  if (!l.row?.private_key) return NextResponse.json({ error: 'Génère d\'abord ta clé (étape 1).' }, { status: 409 });

  const row = { ...l.row, client_id: clientId, team_id: teamId, key_id: keyId };
  forgetToken(row);
  try {
    const token = await tokenFor(row);
    const acls = await listAcls(token);
    if (acls.length === 0) throw new AdsError('Cet utilisateur API n\'a accès à aucun compte Apple Ads.', 403, 'acls');
    if (acls.length > 1 && !b.orgId) {
      await l.sb.from('apple_ads_credentials').update({ client_id: clientId, team_id: teamId, key_id: keyId, updated_at: new Date().toISOString() }).eq('user_id', auth.user.id);
      return NextResponse.json({ choose: acls.map((a) => ({ orgId: a.orgId, orgName: a.orgName, currency: a.currency })) });
    }
    const org = acls.find((a) => a.orgId === b.orgId) ?? acls[0];
    const campaigns = await listCampaigns(token, org.orgId);
    const now = new Date().toISOString();
    const { error } = await l.sb.from('apple_ads_credentials').update({
      client_id: clientId, team_id: teamId, key_id: keyId, org_id: org.orgId, org_name: org.orgName,
      currency: org.currency, time_zone: org.timeZone, status: 'connected', last_error: '', connected_at: now, updated_at: now,
    }).eq('user_id', auth.user.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    const live = campaigns.filter((c) => !c.deleted);
    return NextResponse.json({
      ok: true, orgName: org.orgName, currency: org.currency, roles: org.roleNames,
      campaigns: live.length, running: live.filter((c) => c.displayStatus === 'RUNNING').length,
      oldest: live.map((c) => c.startTime).filter(Boolean).sort()[0] ?? null,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Connexion impossible.';
    await l.sb.from('apple_ads_credentials').update({ client_id: clientId, team_id: teamId, key_id: keyId, status: 'error', last_error: msg, updated_at: new Date().toISOString() }).eq('user_id', auth.user.id);
    return NextResponse.json({ error: msg }, { status: e instanceof AdsError && e.status === 401 ? 401 : 400 });
  }
}
