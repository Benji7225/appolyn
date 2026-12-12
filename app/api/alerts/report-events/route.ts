import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/server/require-user';
import { serviceClient } from '@/app/api/social/_lib/auth';
import { ASC_PROXY_URL } from '@/lib/asc-proxy-url';
import { classifyReportEvent, type AlertKind, type ReportEvent } from '@/lib/alerts/catalog';

// Fil des événements tiré des rapports quotidiens d'Apple (SUBSCRIPTION_EVENT), en attendant
// les notifications temps réel : c'est ce que montre déjà Appfigures (rapports de ventes) et ce
// qu'Analytics lit via asc-proxy `get-subscriptions`.
// - Les rapports déjà définitifs (plus de 3 jours) sont gardés ligne par ligne par asc-proxy dans
//   `asc_report_days` (lisible par la clé service seulement) : pays, offre, produit, quantité.
// - Les derniers jours ne sont connus qu'en totaux par type (réponse `byDay` de get-subscriptions) :
//   ils sortent comme des lignes « provisoires », sans pays.
// Rien n'est inventé : un type que les rapports ne donnent pas n'apparaît pas.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

type Ev = Record<'trials' | 'conversions' | 'newPaid' | 'renewals' | 'cancellations' | 'trialCancellations' | 'billingIssues' | 'offerCodes' | 'refunds', number>;
type Cat = keyof Ev;
const CATS: Cat[] = ['trials', 'conversions', 'newPaid', 'renewals', 'cancellations', 'trialCancellations', 'billingIssues', 'offerCodes', 'refunds'];
const CAT_KIND: Record<Cat, AlertKind> = {
  trials: 'trial_started', conversions: 'trial_converted', newPaid: 'new_subscription', renewals: 'renewal',
  cancellations: 'subscription_cancelled', trialCancellations: 'trial_cancelled', billingIssues: 'billing_issue',
  offerCodes: 'offer_redeemed', refunds: 'refund',
};

// Même tri qu'asc-proxy (get-subscriptions › classify), pour soustraire exactement.
function ascCategory(event: string, offerType: string): Cat | null {
  const e = event.toLowerCase();
  let k: Cat | null = null;
  if (e === 'start introductory offer' || e === 'start free trial') k = 'trials';
  else if (e === 'paid subscription from introductory offer') k = 'conversions';
  else if (e === 'subscribe') k = 'newPaid';
  else if (e === 'renew' || e === 'renewal from billing retry') k = 'renewals';
  else if (e === 'cancel' || e === 'canceled from billing retry') k = 'cancellations';
  else if (e.startsWith('billing retry')) k = 'billingIssues';
  else if (e === 'start offer code' || e === 'start promotional offer') k = 'offerCodes';
  else if (e.startsWith('refund')) k = 'refunds';
  if (k === 'cancellations' && /free trial/i.test(offerType)) k = 'trialCancellations';
  return k;
}

const addDays = (day: string, n: number) => { const d = new Date(day + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);


export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth) return NextResponse.json({ error: 'Connecte-toi.' }, { status: 401 });
  const appId = req.nextUrl.searchParams.get('appId') ?? '';
  const days = Math.min(Math.max(parseInt(req.nextUrl.searchParams.get('days') ?? '60', 10) || 60, 7), 120);

  const { data: app } = await auth.sb.from('apps').select('id, name, asc_app_id').eq('id', appId).maybeSingle();
  if (!app) return NextResponse.json({ state: 'no-app' });
  const ascAppId = String((app as { asc_app_id: string | null }).asc_app_id ?? '').trim();
  const { data: creds } = await auth.sb.from('asc_credentials').select('vendor_number').maybeSingle();
  if (!creds) return NextResponse.json({ state: 'no-creds' });
  const vendor = String((creds as { vendor_number: string | null }).vendor_number ?? '').trim();
  if (!vendor) return NextResponse.json({ state: 'no-vendor' });

  const yesterday = addDays(new Date().toISOString().slice(0, 10), -1);
  const from = addDays(yesterday, -(days - 1));

  // 1. Totaux par jour (et remplissage du cache des rapports définitifs) par asc-proxy.
  let byDay: Record<string, Ev> = {};
  let proxyError = '';
  let snapshot: { mrr: number; activeSubscribers: number; activeTrials: number; date: string | null; currency: string } | null = null;
  try {
    const r = await fetch(`${ASC_PROXY_URL}?action=get-subscriptions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${auth.token}`, apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: yesterday, ascAppId: ascAppId || undefined }),
      cache: 'no-store',
    });
    const j = await r.json() as {
      byDay?: Record<string, Ev>; error?: string; snapshotDate?: string | null; currency?: string;
      current?: { mrr: number; activeSubscribers: number; activeTrials: number };
    };
    if (j.error) proxyError = j.error;
    else {
      byDay = j.byDay ?? {};
      if (j.current) snapshot = { mrr: j.current.mrr, activeSubscribers: j.current.activeSubscribers, activeTrials: j.current.activeTrials, date: j.snapshotDate ?? null, currency: j.currency ?? 'EUR' };
    }
  } catch (e) {
    proxyError = (e as Error).message;
  }

  // 2. Lignes des rapports définitifs, gardées par asc-proxy.
  const events: ReportEvent[] = [];
  const counted: Record<string, Ev> = {};
  const cachedDays: string[] = [];
  const sb = serviceClient();
  if (sb) {
    const { data } = await sb.from('asc_report_days').select('day, rows')
      .eq('vendor_number', vendor).eq('report_type', 'SUBSCRIPTION_EVENT')
      .gte('day', addDays(from, -1)).lte('day', yesterday).order('day', { ascending: false });
    for (const rep of (data ?? []) as { day: string; rows: Record<string, string>[] }[]) {
      cachedDays.push(rep.day);
      (rep.rows ?? []).forEach((row, i) => {
        const id = (row['App Apple ID'] ?? row['App Apple Identifier'] ?? row['Apple Identifier'] ?? '').trim();
        if (ascAppId && id && id !== ascAppId) return;
        const date = isDay(row['Event Date'] ?? '') ? row['Event Date'] : rep.day;
        if (date < from || date > yesterday) return;
        const appleEvent = row['Event'] ?? '';
        const offerType = row['Subscription Offer Type'] ?? '';
        const qty = parseFloat((row['Quantity'] ?? '1').replace(',', '.')) || 1;
        const cat = ascCategory(appleEvent, offerType);
        if (cat) { const c = counted[date] ?? (counted[date] = Object.fromEntries(CATS.map((k) => [k, 0])) as Ev); c[cat] += qty; }
        const kind = classifyReportEvent(appleEvent, offerType);
        if (!kind) return;
        events.push({
          id: `${rep.day}-${i}`, kind, appleEvent, date, country: row['Country'] ?? '', product: row['Subscription Name'] ?? '',
          offerType, quantity: qty, provisional: false,
        });
      });
    }
  }

  // 3. Ce que les totaux d'Apple comptent en plus des lignes gardées : derniers jours, sans détail.
  Object.keys(byDay).forEach((date) => {
    const tot = { ...byDay[date] };
    tot.newPaid = Math.max(0, (tot.newPaid ?? 0) - (tot.conversions ?? 0)); // asc-proxy ajoute les conversions aux nouveaux payants
    const seen = counted[date];
    CATS.forEach((cat) => {
      const extra = (tot[cat] ?? 0) - (seen?.[cat] ?? 0);
      if (extra > 0) {
        events.push({ id: `${date}-p-${cat}`, kind: CAT_KIND[cat], appleEvent: '', date, country: '', product: '', offerType: '', quantity: extra, provisional: true });
      }
    });
  });

  events.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return NextResponse.json({
    state: 'ok', from, to: yesterday, events,
    detailThrough: cachedDays.length ? cachedDays.sort()[cachedDays.length - 1] : null,
    service: !!sb, proxyError: proxyError || null, snapshot,
  });
}
