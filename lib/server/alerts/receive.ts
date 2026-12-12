// Réception d'une App Store Server Notification V2 pour une app (adresse /api/alerts/apple/<jeton>).
// Parcours de RevenueCat et Superwall (autopilote/specs/alertes.md §1, §2.1) :
// 1. retrouver l'app par le jeton de l'URL ; 2. transférer la requête telle quelle à l'ancien
// serveur s'il y en a un (« Forwarding URL » de RevenueCat, `forward_replaced` de Superwall) ;
// 3. vérifier la signature d'Apple (chaîne x5c jusqu'à l'Apple Root CA - G3) ; 4. vérifier que la
// notification concerne bien CETTE app ; 5. décoder transaction et renouvellement, classer ;
// 6. enregistrer (dédoublonné par notificationUUID : Apple renvoie jusqu'à 5 fois) ; 7. envoyer
// selon les préférences ; 8. répondre 200 (Apple réessaie sur toute autre réponse).
import type { SupabaseClient } from '@supabase/supabase-js';
import { checkTarget, classifyNotification, expirationReason, wants, type AppleRenewal, type AppleTx, type DestinationRow } from '@/lib/alerts/catalog';
import type { AlertEvent } from '@/lib/alerts/messages';
import { verifyNotification, AppleJwsError, type VerifyOptions } from './apple-jws';
import { APP_ORIGIN, defaultInApp, deliver } from './deliver';

export type ReceiveResult = { status: number; body: Record<string, unknown> };

const missing = (e: { code?: string; message?: string } | null) =>
  !!e && (['42P01', '42703', 'PGRST204', 'PGRST205'].includes(e.code ?? '') || /does not exist|could not find the (table|column)/i.test(e.message ?? ''));

async function forward(url: string, raw: string): Promise<string> {
  // Même garde que les webhooks : https, aucune adresse interne (la colonne s'écrit aussi par l'API).
  const bad = checkTarget('webhook', url, process.env.NODE_ENV !== 'production');
  if (bad) return `transfert impossible : ${bad}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: raw, signal: ctrl.signal, cache: 'no-store' });
    return `transfert : ${r.status}`;
  } catch (e) {
    return `transfert impossible : ${(e as Error).name === 'AbortError' ? 'pas de réponse en 8 s' : (e as Error).message}`;
  } finally {
    clearTimeout(timer);
  }
}

export async function receiveAppleNotification(sb: SupabaseClient, token: string, raw: string, verifyOpts: VerifyOptions = {}): Promise<ReceiveResult> {
  if (!/^[A-Za-z0-9_-]{32,}$/.test(token)) return { status: 404, body: { error: 'Adresse inconnue.' } };
  const { data: ep, error: epErr } = await sb.from('alert_endpoints')
    .select('id, user_id, app_id, forward_url, received_count').eq('token', token).maybeSingle();
  if (missing(epErr)) return { status: 503, body: { error: 'Alertes pas encore activées sur ce serveur.' } };
  if (epErr) return { status: 500, body: { error: 'Lecture impossible.' } };
  if (!ep) return { status: 404, body: { error: 'Adresse inconnue.' } };
  const endpoint = ep as { id: string; user_id: string; app_id: string; forward_url: string; received_count: number };

  // Transfert d'abord, sans dépendre de notre traitement (Superwall : « exactly as Apple sent it »).
  const forwarding = endpoint.forward_url ? forward(endpoint.forward_url, raw) : Promise.resolve('');

  const setError = async (msg: string) => {
    await sb.from('alert_endpoints').update({ last_error: msg }).eq('id', endpoint.id).then(() => {}, () => {});
  };

  let signedPayload = '';
  try { signedPayload = String((JSON.parse(raw) as { signedPayload?: string }).signedPayload ?? ''); } catch { /* corps illisible */ }
  if (!signedPayload) {
    await forwarding;
    return { status: 400, body: { error: 'signedPayload manquant : Appolyn attend les notifications Version 2.' } };
  }

  let verified: ReturnType<typeof verifyNotification>;
  try {
    verified = verifyNotification(signedPayload, verifyOpts);
  } catch (e) {
    const why = e instanceof AppleJwsError ? e.message : 'Vérification impossible.';
    await Promise.all([forwarding, setError(`Notification refusée : ${why}`)]);
    return { status: 400, body: { error: why } };
  }
  const { notification } = verified;
  const tx = (verified.tx ?? null) as AppleTx | null;
  const renewal = (verified.renewal ?? null) as AppleRenewal | null;

  const { data: appRow } = await sb.from('apps').select('id, name, bundle_id, asc_app_id').eq('id', endpoint.app_id).maybeSingle();
  const app = (appRow ?? { id: endpoint.app_id, name: 'ton app', bundle_id: '', asc_app_id: '' }) as { id: string; name: string; bundle_id: string; asc_app_id: string };

  // La notification est-elle bien pour cette app ? (une URL collée sur la mauvaise app)
  const bundle = notification.data?.bundleId ?? '';
  const appleId = notification.data?.appAppleId != null ? String(notification.data.appAppleId) : '';
  const sameBundle = !bundle || !app.bundle_id || bundle === app.bundle_id;
  const sameId = !appleId || !app.asc_app_id || appleId === String(app.asc_app_id);
  if (notification.notificationType !== 'TEST' && !(sameBundle && sameId)) {
    await Promise.all([forwarding, setError(`Cette adresse a reçu une notification de ${bundle || appleId}, qui n'est pas ${app.name}. Vérifie l'app où tu l'as collée.`)]);
    return { status: 200, body: { ignored: 'autre app' } };
  }

  const environment = notification.data?.environment ?? tx?.environment ?? 'Production';
  const subtype = notification.subtype ?? '';
  let previousOffer: string | null | undefined;
  if (notification.notificationType === 'DID_RENEW' && tx?.originalTransactionId) {
    const { data: prev } = await sb.from('app_store_events').select('offer_discount_type, kind')
      .eq('app_id', app.id).eq('original_transaction_id', tx.originalTransactionId)
      .order('occurred_at', { ascending: false }).limit(1);
    const p = (prev ?? [])[0] as { offer_discount_type: string; kind: string } | undefined;
    previousOffer = p ? (p.offer_discount_type || '') : undefined;
  }
  const kind = classifyNotification(notification.notificationType, subtype, tx, previousOffer === undefined ? null : previousOffer) ?? 'other';
  const occurredAt = new Date(notification.signedDate ?? Date.now()).toISOString();
  const price = typeof tx?.price === 'number' ? tx.price / 1000 : null;

  const row = {
    user_id: endpoint.user_id, app_id: app.id, notification_uuid: notification.notificationUUID,
    notification_type: notification.notificationType, subtype, kind, environment,
    product_id: tx?.productId ?? renewal?.productId ?? '', price, currency: tx?.currency ?? '',
    country: tx?.storefront ?? '', offer_type: tx?.offerType ?? null, offer_discount_type: tx?.offerDiscountType ?? '',
    transaction_id: tx?.transactionId ?? '', original_transaction_id: tx?.originalTransactionId ?? '',
    occurred_at: occurredAt, expires_at: tx?.expiresDate ? new Date(tx.expiresDate).toISOString() : null,
    payload: { notification: { ...notification, data: { ...notification.data, signedTransactionInfo: undefined, signedRenewalInfo: undefined } }, transaction: tx, renewal },
  };
  const { data: inserted, error: insErr } = await sb.from('app_store_events').insert(row).select('id').maybeSingle();
  const forwarded = await forwarding;
  if (insErr) {
    if (insErr.code === '23505') return { status: 200, body: { duplicate: true } }; // Apple a renvoyé la même notification
    return { status: 500, body: { error: 'Enregistrement impossible.' } }; // Apple réessaiera
  }
  const eventId = (inserted as { id: string } | null)?.id ?? null;
  await sb.from('alert_endpoints').update({
    last_received_at: new Date().toISOString(), last_environment: environment,
    received_count: (endpoint.received_count ?? 0) + 1, last_error: forwarded.startsWith('transfert impossible') ? forwarded : '',
  }).eq('id', endpoint.id).then(() => {}, () => {});

  if (kind === 'other') return { status: 200, body: { stored: true, alert: false } };

  const ev: AlertEvent = {
    id: eventId ?? undefined, kind, appId: app.id, appName: app.name, productId: row.product_id, price, currency: row.currency,
    country: row.country, environment, transactionId: row.transaction_id, originalTransactionId: row.original_transaction_id,
    occurredAt, expiresAt: row.expires_at, offerDiscountType: row.offer_discount_type, offerType: row.offer_type,
    fromProduct: kind === 'product_change' ? tx?.productId : undefined,
    toProduct: kind === 'product_change' ? renewal?.autoRenewProductId : undefined,
    reason: kind === 'subscription_expired' ? expirationReason(subtype) : undefined,
    href: `${APP_ORIGIN}/app/notifications?evenement=${eventId ?? ''}`,
  };

  const { data: dests } = await sb.from('alert_destinations').select('*').eq('user_id', endpoint.user_id);
  const list = (dests ?? []) as DestinationRow[];
  if (!list.some((d) => d.channel === 'in_app')) list.push(defaultInApp(endpoint.user_id));
  const targets = list.filter((d) => d.cadence === 'realtime' && wants(d, { appId: app.id, environment, kind }));
  const results = await Promise.all(targets.map(async (d) => ({ destination: d.name || d.channel, channel: d.channel, ...(await deliver(sb, d, ev, eventId)) })));
  if (eventId && results.length) {
    await sb.from('app_store_events').update({ deliveries: results.map((r) => ({ ...r, at: new Date().toISOString() })) }).eq('id', eventId).then(() => {}, () => {});
  }
  return { status: 200, body: { stored: true, sent: results.filter((r) => r.status === 'sent').length } };
}
