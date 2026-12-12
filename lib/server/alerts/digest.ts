// Résumés : chiffres lus dans les rapports d'Apple par asc-proxy (get-subscriptions, get-sales,
// mêmes appels que le Fil et la Trésorerie), puis envoi aux destinations qui les ont choisis.
// Appfigures envoie son quotidien « quand tous les stores ont publié » : la tâche passe chaque heure
// l'après-midi, n'envoie qu'une fois le rapport d'Apple de la veille publié, et au dernier passage
// envoie quand même, avec « - » pour ce qui manque (RevenueCat). Une période n'est jamais envoyée
// deux fois à la même destination (journal alert_deliveries).
import type { SupabaseClient } from '@supabase/supabase-js';
import { ASC_PROXY_URL } from '@/lib/asc-proxy-url';
import { wants, type DestinationRow } from '@/lib/alerts/catalog';
import type { AlertEvent } from '@/lib/alerts/messages';
import {
  batchDiscord, batchEmail, batchShort, batchSlack, batchWebhook,
  digestDiscord, digestEmail, digestShort, digestSlack, digestWebhook, duePeriods, parisDay,
  type DigestFigures, type Period,
} from '@/lib/alerts/digest';
import { APP_ORIGIN, deliverOutgoing, type DeliveryResult, type Outgoing } from './deliver';

export type ProxyAuth = { userToken: string } | { serviceUserId: string };

type AppRow = { id: string; name: string; asc_app_id: string };

async function proxy(action: string, body: unknown, auth: ProxyAuth): Promise<Record<string, unknown>> {
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
  const isService = 'serviceUserId' in auth;
  const url = `${ASC_PROXY_URL}?action=${action}${isService ? `&userId=${encodeURIComponent(auth.serviceUserId)}` : ''}`;
  const headers: Record<string, string> = {
    apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '',
    'Content-Type': 'application/json',
    Authorization: `Bearer ${isService ? service : auth.userToken}`,
  };
  if (isService) headers['x-appolyn-service'] = service;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 60_000);
  try {
    const r = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal: ctrl.signal, cache: 'no-store' });
    return await r.json().catch(() => ({ error: `asc-proxy a répondu ${r.status}` })) as Record<string, unknown>;
  } catch (e) {
    return { error: (e as Error).name === 'AbortError' ? 'asc-proxy ne répond pas' : (e as Error).message };
  } finally {
    clearTimeout(timer);
  }
}

type SubPack = { activeSubscribers: number; mrr: number; trialsStarted: number; trialConversions: number; newSubscribers: number };

export async function fetchFigures(app: AppRow, p: Period, auth: ProxyAuth): Promise<DigestFigures> {
  const empty: DigestFigures = {
    appId: app.id, appName: app.name, currency: 'EUR', revenue: null, revenuePrev: null, mrr: null, mrrPrev: null,
    activeSubs: null, activeSubsPrev: null, trials: null, trialsPrev: null, conversions: null, conversionsPrev: null,
    newCustomers: null, snapshotDate: null, error: '',
  };
  if (!app.asc_app_id) return { ...empty, error: 'App ID App Store Connect manquant' };
  const [subs, sales] = await Promise.all([
    proxy('get-subscriptions', { from: p.from, to: p.to, ascAppId: app.asc_app_id }, auth),
    proxy('get-sales', { range: 'custom', compare: 'prev', from: p.from, to: p.to, ascAppId: app.asc_app_id }, auth),
  ]);
  const f = { ...empty };
  const errors: string[] = [];
  if (subs.error) errors.push(String(subs.error));
  else {
    const cur = subs.current as SubPack | undefined;
    const prev = subs.previous as SubPack | undefined;
    f.currency = String(subs.currency ?? 'EUR');
    f.snapshotDate = (subs.snapshotDate as string | null) ?? null;
    if (cur) {
      f.trials = cur.trialsStarted; f.conversions = cur.trialConversions;
      // Nouveaux clients = essais commencés + abonnements sans essai (asc-proxy compte les conversions dans newSubscribers).
      f.newCustomers = cur.trialsStarted + Math.max(0, cur.newSubscribers - cur.trialConversions);
      if (f.snapshotDate) { f.mrr = cur.mrr; f.activeSubs = cur.activeSubscribers; }
    }
    if (prev) {
      f.trialsPrev = prev.trialsStarted; f.conversionsPrev = prev.trialConversions;
      if (f.snapshotDate) { f.mrrPrev = prev.mrr; f.activeSubsPrev = prev.activeSubscribers; }
    }
  }
  if (sales.error) errors.push(String(sales.error));
  else if (typeof sales.totalRevenue === 'number') {
    f.revenue = sales.totalRevenue;
    f.revenuePrev = (sales.previous as { revenue: number } | null)?.revenue ?? null;
    f.currency = String(sales.currency ?? f.currency);
  }
  f.error = errors.join(' · ');
  return f;
}

export function digestOutgoing(f: DigestFigures, p: Period, test = false): Outgoing {
  const href = `${APP_ORIGIN}/app/notifications`;
  const short = digestShort(f, p);
  return {
    kind: `digest_${p.kind}`, appId: f.appId, environment: 'Production', test,
    short: test ? { title: `🧪 ${short.title}`, body: short.body } : short,
    href, tag: `digest-${p.key}-${f.appId}`,
    slack: digestSlack(f, p, href), discord: digestDiscord(f, p, href), webhook: digestWebhook(f, p),
    email: digestEmail(f, p, href, `${APP_ORIGIN}/app/notifications/reglages?canal=email`),
  };
}

// Début d'un jour de Paris, en instant UTC (gère l'heure d'été).
function parisMidnightUtc(day: string): string {
  const noon = new Date(`${day}T12:00:00Z`);
  const parisHour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }).format(noon));
  const offset = parisHour - 12; // +1 l'hiver, +2 l'été
  return new Date(Date.parse(`${day}T00:00:00Z`) - offset * 3600_000).toISOString();
}

type EventRow = {
  id: string; app_id: string; kind: string; environment: string; product_id: string; price: number | null; currency: string;
  country: string; transaction_id: string; original_transaction_id: string; occurred_at: string; expires_at: string | null;
  offer_discount_type: string; offer_type: number | null;
};

function rowToEvent(r: EventRow, appName: string): AlertEvent {
  return {
    id: r.id, kind: r.kind, appId: r.app_id, appName, productId: r.product_id, price: r.price == null ? null : Number(r.price),
    currency: r.currency, country: r.country, environment: r.environment, transactionId: r.transaction_id,
    originalTransactionId: r.original_transaction_id, occurredAt: r.occurred_at, expiresAt: r.expires_at,
    offerDiscountType: r.offer_discount_type, offerType: r.offer_type, href: `${APP_ORIGIN}/app/notifications?evenement=${r.id}`,
  };
}

export function batchOutgoing(events: AlertEvent[], day: string): Outgoing {
  const href = `${APP_ORIGIN}/app/notifications`;
  return {
    kind: 'digest_events', appId: events.length && events.every((e) => e.appId === events[0].appId) ? events[0].appId : '',
    environment: events.some((e) => /sandbox/i.test(e.environment)) && events.every((e) => /sandbox/i.test(e.environment)) ? 'Sandbox' : 'Production',
    test: false, short: batchShort(events, day), href, tag: `batch-${day}`,
    slack: batchSlack(events, day, href), discord: batchDiscord(events, day, href), webhook: batchWebhook(events, day),
    email: batchEmail(events, day, href, `${APP_ORIGIN}/app/notifications/reglages?canal=email`),
  };
}

export type DigestRunResult = {
  today: string; final: boolean; dryRun: boolean;
  sent: number; failed: number; waiting: number; skipped: number;
  details: { user: string; destination: string; channel: string; period: string; app: string; status: string; detail: string }[];
};

// Passe quotidienne : `final` = dernier passage de la journée (envoie même sans rapport publié).
export async function runDigests(sb: SupabaseClient, opts: { now?: Date; final?: boolean; dryRun?: boolean; userId?: string } = {}): Promise<DigestRunResult> {
  const now = opts.now ?? new Date();
  const today = parisDay(now);
  const final = opts.final ?? now.getUTCHours() >= 21;
  const res: DigestRunResult = { today, final, dryRun: !!opts.dryRun, sent: 0, failed: 0, waiting: 0, skipped: 0, details: [] };

  let q = sb.from('alert_destinations').select('*').eq('enabled', true);
  if (opts.userId) q = q.eq('user_id', opts.userId);
  const { data: dests, error } = await q;
  if (error) throw new Error(error.message);
  const all = (dests ?? []) as DestinationRow[];
  const wanted = all.filter((d) => (d.digests ?? []).length > 0);
  const batched = all.filter((d) => d.cadence === 'daily' && d.events.length > 0);
  if (wanted.length === 0 && batched.length === 0) return res;

  const userIds = Array.from(new Set([...wanted, ...batched].map((d) => d.user_id)));
  const { data: appRows } = await sb.from('apps').select('id, name, asc_app_id, user_id').in('user_id', userIds);
  const appsByUser = new Map<string, AppRow[]>();
  ((appRows ?? []) as (AppRow & { user_id: string })[]).forEach((a) => {
    appsByUser.set(a.user_id, [...(appsByUser.get(a.user_id) ?? []), a]);
  });

  const figures = new Map<string, Promise<DigestFigures>>();
  const figuresFor = (userId: string, app: AppRow, p: Period) => {
    const k = `${app.id}|${p.key}`;
    if (!figures.has(k)) figures.set(k, fetchFigures(app, p, { serviceUserId: userId }));
    return figures.get(k)!;
  };

  for (let i = 0; i < wanted.length; i++) {
    const d = wanted[i];
    const periods = duePeriods(today, d.digests);
    const apps = (appsByUser.get(d.user_id) ?? []).filter((a) => !d.app_id || a.id === d.app_id);
    for (let j = 0; j < periods.length; j++) {
      const p = periods[j];
      for (let k = 0; k < apps.length; k++) {
        const app = apps[k];
        const note = `${p.key}|${app.id}`;
        const row = { user: d.user_id, destination: d.id, channel: d.channel, period: p.key, app: app.name };
        // Déjà envoyé (ou tenté) pour cette période et cette app : on ne recommence pas.
        const done = await sb.from('alert_deliveries').select('id', { count: 'exact', head: true })
          .eq('destination_id', d.id).eq('kind', `digest_${p.kind}`).like('detail', `${note}%`);
        if ((done.count ?? 0) > 0) { res.skipped++; continue; }
        const f = await figuresFor(d.user_id, app, p);
        const published = !!f.snapshotDate && f.snapshotDate >= p.to;
        if (!published && !final) { res.waiting++; res.details.push({ ...row, status: 'waiting', detail: f.error || 'Rapport d\'Apple pas encore publié' }); continue; }
        if (opts.dryRun) { res.details.push({ ...row, status: 'dry-run', detail: JSON.stringify(digestShort(f, p)) }); continue; }
        const r: DeliveryResult = await deliverOutgoing(sb, d, digestOutgoing(f, p), null, note);
        if (r.status === 'sent') res.sent++; else res.failed++;
        res.details.push({ ...row, status: r.status, detail: r.detail });
      }
    }
  }
  // Alertes groupées : les événements temps réel de la veille (heure de Paris), une alerte par destination.
  if (batched.length) {
    const day = new Date(Date.parse(`${today}T12:00:00Z`) - 86400_000).toISOString().slice(0, 10);
    const since = parisMidnightUtc(day), until = parisMidnightUtc(today);
    const appName = new Map<string, string>();
    appsByUser.forEach((list) => list.forEach((a) => appName.set(a.id, a.name)));
    const evByUser = new Map<string, AlertEvent[]>();
    const batchUsers = Array.from(new Set(batched.map((d) => d.user_id)));
    for (let u = 0; u < batchUsers.length; u++) {
      const { data: rows } = await sb.from('app_store_events')
        .select('id, app_id, kind, environment, product_id, price, currency, country, transaction_id, original_transaction_id, occurred_at, expires_at, offer_discount_type, offer_type')
        .eq('user_id', batchUsers[u]).gte('occurred_at', since).lt('occurred_at', until).order('occurred_at', { ascending: true }).limit(500);
      evByUser.set(batchUsers[u], ((rows ?? []) as EventRow[]).map((r) => rowToEvent(r, appName.get(r.app_id) ?? 'ton app')));
    }
    for (let i = 0; i < batched.length; i++) {
      const d = batched[i];
      const note = `events:${day}`;
      const row = { user: d.user_id, destination: d.id, channel: d.channel, period: note, app: d.app_id ?? 'toutes' };
      const events = (evByUser.get(d.user_id) ?? []).filter((ev) => wants(d, { appId: ev.appId, environment: ev.environment, kind: ev.kind }));
      if (events.length === 0) { res.skipped++; continue; }
      const done = await sb.from('alert_deliveries').select('id', { count: 'exact', head: true })
        .eq('destination_id', d.id).eq('kind', 'digest_events').like('detail', `${note}%`);
      if ((done.count ?? 0) > 0) { res.skipped++; continue; }
      if (opts.dryRun) { res.details.push({ ...row, status: 'dry-run', detail: JSON.stringify(batchShort(events, day)) }); continue; }
      const r = await deliverOutgoing(sb, d, batchOutgoing(events, day), null, note);
      if (r.status === 'sent') res.sent++; else res.failed++;
      res.details.push({ ...row, status: r.status, detail: r.detail });
    }
  }
  return res;
}
