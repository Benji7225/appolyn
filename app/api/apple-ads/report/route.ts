import { NextResponse } from 'next/server';
import { userFromRequest } from '@/app/api/social/_lib/auth';
import { fetchReport, AdsError, type AdsReport } from '../_lib/client';
import { loadCreds, tokenFor, forgetToken, NOT_INSTALLED_MSG } from '../_lib/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const cache = new Map<string, { at: number; data: AdsReport }>();

// Rapport d'une période, LECTURE SEULE (POST /reports/campaigns chez Apple).
// Gardé 10 min en mémoire : Apple publie avec jusqu'à 3 h de retard de toute façon.
export async function POST(req: Request) {
  const auth = await userFromRequest(req);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const b = await req.json().catch(() => ({})) as { from?: string; to?: string; prevFrom?: string; prevTo?: string; fresh?: boolean };
  if (![b.from, b.to, b.prevFrom, b.prevTo].every((d) => typeof d === 'string' && DAY_RE.test(d))) {
    return NextResponse.json({ error: 'Période invalide.' }, { status: 400 });
  }
  const l = await loadCreds(auth.user.id);
  if ('error' in l) return NextResponse.json({ status: 'not-installed', message: l.error === 'not-installed' ? NOT_INSTALLED_MSG : l.error });
  const row = l.row;
  if (!row || row.status !== 'connected' || row.org_id == null) return NextResponse.json({ status: 'none' });

  const key = `${auth.user.id}:${b.from}:${b.to}`;
  const hit = cache.get(key);
  if (hit && !b.fresh && Date.now() - hit.at < 10 * 60_000) return NextResponse.json({ status: 'ok', fetchedAt: new Date(hit.at).toISOString(), ...hit.data });
  try {
    const token = await tokenFor(row);
    const data = await fetchReport(token, row.org_id, { from: b.from!, to: b.to!, prevFrom: b.prevFrom!, prevTo: b.prevTo!, currency: row.currency || 'EUR' });
    const at = Date.now();
    cache.set(key, { at, data });
    return NextResponse.json({ status: 'ok', fetchedAt: new Date(at).toISOString(), orgName: row.org_name, timeZone: row.time_zone, ...data });
  } catch (e) {
    if (e instanceof AdsError && e.step === 'token') {
      forgetToken(row);
      await l.sb.from('apple_ads_credentials').update({ status: 'error', last_error: e.message, updated_at: new Date().toISOString() }).eq('user_id', auth.user.id);
    }
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Rapport indisponible.' }, { status: 502 });
  }
}
