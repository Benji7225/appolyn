'use client';
// Chargement des clients d'une app : SDK (sdk_clients, sdk_events) + notifications d'Apple (app_store_events).
// Chaque source échoue seule : sans la table d'Apple (migration du 12/12 pas appliquée), la liste vit sur le SDK.
import { udb } from './db';
import { isMissingTable } from '@/lib/alerts/client';
import { buildCustomers, SDK_TX_EVENTS, type AppleEventRow, type Customer, type SdkClientRow, type SdkEventRow } from './model';

export type AppleState = 'ok' | 'missing' | 'error';
export type CustomersData = { customers: Customer[]; apple: AppleState; sdkError: boolean; sdkClients: number; appleEvents: number; loadedAt: string };

export const APPLE_COLS = 'id, kind, notification_type, subtype, environment, product_id, price, currency, country, offer_type, offer_discount_type, transaction_id, original_transaction_id, occurred_at, expires_at';

export async function loadCustomers(appId: string): Promise<CustomersData> {
  const [cl, tx, attrs, ap] = await Promise.all([
    udb.from('sdk_clients').select('*').eq('app_id', appId).order('last_seen', { ascending: false }).limit(2000),
    udb.from('sdk_events').select('client_id, event, value, currency, created_at, properties').eq('app_id', appId)
      .in('event', [...SDK_TX_EVENTS]).order('created_at', { ascending: false }).limit(10000),
    udb.from('sdk_events').select('client_id, event, value, currency, created_at, properties').eq('app_id', appId)
      .in('event', ['user_property', 'source']).order('created_at', { ascending: false }).limit(10000),
    udb.from('app_store_events').select(APPLE_COLS).eq('app_id', appId).order('occurred_at', { ascending: true }).limit(10000),
  ]);
  const apple: AppleState = ap.error ? (isMissingTable(ap.error) ? 'missing' : 'error') : 'ok';
  const clients = (cl.data ?? []) as SdkClientRow[];
  const appleEvents = apple === 'ok' ? ((ap.data ?? []) as AppleEventRow[]) : [];
  const customers = buildCustomers({
    clients,
    txEvents: (tx.data ?? []) as SdkEventRow[],
    attrEvents: (attrs.data ?? []) as SdkEventRow[],
    appleEvents,
  });
  return { customers, apple, sdkError: !!cl.error, sdkClients: clients.length, appleEvents: appleEvents.length, loadedAt: new Date().toISOString() };
}

// Tout le parcours d'un client SDK (fiche) : les 2 000 derniers événements.
export async function loadJourney(clientId: string): Promise<SdkEventRow[]> {
  const { data } = await udb.from('sdk_events').select('id, client_id, event, value, currency, created_at, properties')
    .eq('client_id', clientId).order('created_at', { ascending: false }).limit(2000);
  return (data ?? []) as SdkEventRow[];
}
