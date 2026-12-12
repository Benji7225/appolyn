import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/server/require-user';
import { serviceClient } from '@/app/api/social/_lib/auth';
import { deliver, defaultInApp, APP_ORIGIN } from '@/lib/server/alerts/deliver';
import { testEvent } from '@/lib/alerts/messages';
import type { DestinationRow } from '@/lib/alerts/catalog';

// « Envoyer une alerte de test » sur une destination : Shopify (« Send test notification », données
// fictives) et RevenueCat (« Send test event »). L'alerte porte 🧪 et ne touche aucune vraie donnée.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth) return NextResponse.json({ error: 'Connecte-toi.' }, { status: 401 });
  const { destinationId, appId } = await req.json().catch(() => ({})) as { destinationId?: string; appId?: string };
  if (!destinationId) return NextResponse.json({ error: 'Destination manquante.' }, { status: 400 });
  // « in_app » = la cloche par défaut, tant que le dev ne l'a pas réglée (aucune ligne en base).
  // Sinon lecture avec la session du dev : RLS, il ne peut tester que SES destinations.
  let dest: DestinationRow | null = null;
  if (destinationId === 'in_app') dest = defaultInApp(auth.user.id);
  else {
    const { data, error } = await auth.sb.from('alert_destinations').select('*').eq('id', destinationId).maybeSingle();
    if (!error && data) dest = data as DestinationRow;
  }
  if (!dest) return NextResponse.json({ error: 'Destination introuvable.' }, { status: 404 });
  const sb = serviceClient();
  if (!sb) return NextResponse.json({ error: 'Serveur pas encore configuré (clé service absente).' }, { status: 503 });
  let appName = 'ton app';
  const wantedApp = dest.app_id ?? appId ?? null;
  if (wantedApp) {
    const { data: app } = await auth.sb.from('apps').select('name').eq('id', wantedApp).maybeSingle();
    if (app) appName = (app as { name: string }).name;
  }
  const ev = testEvent(wantedApp ?? '', appName, `${APP_ORIGIN}/app/notifications`);
  const res = await deliver(sb, dest, ev, null);
  return NextResponse.json(res, { status: res.status === 'sent' ? 200 : 502 });
}
