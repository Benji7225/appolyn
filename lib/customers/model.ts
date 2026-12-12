// Modèle « client » d'Appolyn : un client SDK (IDFV) et ses abonnements Apple, ou un abonné Apple anonyme.
// Copié de RevenueCat (étude : autopilote/specs/paywalls-utilisateurs.md §0 et §1) :
// - un client = un identifiant d'utilisateur ; ses abonnements = ses identifiants de transaction d'origine ;
// - un abonnement que rien ne relie au SDK reste un client anonyme (« $RCAnonymousID » chez RevenueCat) ;
// - statuts « Active », « Trialing », « In grace period », « In billing retry », « Expired », « Unknown » ;
// - renouvellement « Set to renew » / « Set to cancel » ; vide = « - » ;
// - « Active Trials, Active Subscriptions, and Total Revenue count production activity only ».
// Pur, sans dépendance au navigateur : la même logique sert la liste, la fiche, les audiences et le serveur.
import { toIso2 } from '@/lib/countries-fr';

export type SdkClientRow = {
  id: string; idfv: string; platform: string | null;
  device_model: string | null; device_class: string | null;
  os_name: string | null; os_version: string | null; app_version: string | null;
  region: string | null; language: string | null; locale?: string | null; timezone: string | null;
  ip_country: string | null; ip_city: string | null;
  screen_w: number | null; screen_h: number | null;
  attributed_source: string | null; confidence: number | null;
  purchases: number; total_revenue: number; currency: string | null; has_purchased: boolean;
  install_date: string | null; first_seen: string; last_seen: string;
};

export type SdkEventRow = {
  id?: string; client_id: string | null; event: string; value: number | null; currency: string | null;
  created_at: string; properties: Record<string, unknown> | null;
};

export type AppleEventRow = {
  id: string; kind: string; notification_type: string; subtype: string; environment: string; product_id: string;
  price: number | null; currency: string; country: string; offer_type: number | null; offer_discount_type: string;
  transaction_id: string; original_transaction_id: string; occurred_at: string; expires_at: string | null;
};

export type SubStatus = 'active' | 'trialing' | 'grace' | 'billing_retry' | 'expired' | 'unknown';
export type AutoRenew = 'renew' | 'cancel' | null;

export type Subscription = {
  originalTransactionId: string;
  productId: string;
  status: SubStatus;
  autoRenew: AutoRenew;
  expiresAt: string | null;
  startedAt: string;
  lastEventAt: string;
  sandbox: boolean;
  country: string | null;
  spent: number;
  currency: string;
  trialStartAt: string | null;
  nonSubscription: boolean;
  events: AppleEventRow[];
  payments: Payment[];       // encaissements datés (remboursement en négatif), pour les cohortes
};

export type Payment = { at: string; amount: number; currency: string };

export type Customer = {
  key: string;               // « sdk:<id> » ou « apple:<original_transaction_id> »
  kind: 'sdk' | 'apple';
  appUserId: string;         // IDFV en majuscules, ou identifiant de transaction d'origine
  sdk: SdkClientRow | null;
  subscriptions: Subscription[];
  status: SubStatus | null;  // null = jamais acheté (« - » chez RevenueCat)
  autoRenew: AutoRenew;
  spent: number;             // production seulement, dans `currency`
  currency: string | null;
  latestProduct: string | null;
  latestPurchaseAt: string | null;
  firstPurchaseAt: string | null;
  trialStartAt: string | null;
  latestExpirationAt: string | null;
  productsPurchased: string[];
  firstSeen: string;
  lastSeen: string;
  country: string | null;    // code à 2 lettres, dernière IP (SDK) ou pays du store
  storeCountry: string | null;
  platform: string | null;
  appVersion: string | null;
  osVersion: string | null;
  device: string | null;
  language: string | null;
  source: string | null;
  confidence: number | null;
  sandbox: boolean;          // a fait un achat sandbox
  nonSubscription: boolean;  // a fait un achat non renouvelable de production
  trialing: boolean;
  attributes: Record<string, string>;
  transactionIds: string[];
  payments: Payment[];       // production seulement, datés : Apple d'abord, sinon le SDK
};

// ── Libellés (traduits de RevenueCat, captures ref/revenuecat-audiences-table.png) ────────────────────
export const STATUS_LABEL: Record<SubStatus, string> = {
  active: 'Actif',
  trialing: 'Essai en cours',
  grace: 'En période de grâce',
  billing_retry: 'En relance de paiement',
  expired: 'Expiré',
  unknown: 'Inconnu',
};
export const AUTO_RENEW_LABEL: Record<'renew' | 'cancel', string> = { renew: 'Va se renouveler', cancel: "Va s'arrêter" };

// Événements StoreKit envoyés par le SDK (public/sdk/Appolyn.swift › reportTransaction).
export const SDK_TX_EVENTS = ['trial_start', 'subscribe', 'renewal', 'purchase', 'refund'] as const;
const PAYING_KINDS = new Set(['new_subscription', 'renewal', 'resubscribe', 'trial_converted', 'intro_started', 'intro_converted', 'billing_recovered', 'one_time_purchase']);
const isSandboxEnv = (env: unknown) => typeof env === 'string' && /sandbox|xcode/i.test(env);
const str = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');

// ── Un abonnement à partir des notifications d'Apple (machine à états de RevenueCat) ──────────────────
export function buildSubscription(events: AppleEventRow[], now = Date.now()): Subscription {
  const evs = [...events].sort((a, b) => (a.occurred_at < b.occurred_at ? -1 : a.occurred_at > b.occurred_at ? 1 : 0));
  let status: SubStatus = 'unknown';
  let autoRenew: AutoRenew = null;
  let productId = '';
  let expiresAt: string | null = null;
  let spent = 0;
  let currency = '';
  let country: string | null = null;
  let trialStartAt: string | null = null;
  let nonSubscription = false;
  const payments: Payment[] = [];
  for (const e of evs) {
    if (e.product_id) productId = e.product_id;
    if (e.expires_at) expiresAt = e.expires_at;
    if (e.country) country = toIso2(e.country).toUpperCase() || null;
    if (e.currency) currency = e.currency;
    if (typeof e.price === 'number' && e.price > 0) {
      if (PAYING_KINDS.has(e.kind)) { spent += e.price; payments.push({ at: e.occurred_at, amount: e.price, currency: e.currency }); }
      if (e.kind === 'refund') { spent -= e.price; payments.push({ at: e.occurred_at, amount: -e.price, currency: e.currency }); }
    }
    switch (e.kind) {
      case 'trial_started': status = 'trialing'; autoRenew = 'renew'; trialStartAt = trialStartAt ?? e.occurred_at; break;
      case 'new_subscription': case 'renewal': case 'resubscribe': case 'trial_converted':
      case 'intro_started': case 'intro_converted': case 'billing_recovered':
        status = 'active'; autoRenew = 'renew'; break;
      case 'subscription_cancelled': case 'trial_cancelled': autoRenew = 'cancel'; break;
      case 'subscription_reactivated': case 'trial_reactivated': autoRenew = 'renew'; break;
      case 'billing_issue': status = 'billing_retry'; break;
      case 'grace_period': status = 'grace'; break;
      case 'subscription_expired': case 'trial_expired': case 'refund': status = 'expired'; autoRenew = null; break;
      case 'one_time_purchase': nonSubscription = true; status = status === 'unknown' ? 'active' : status; break;
      default: break;
    }
  }
  // Notification d'expiration manquée : l'échéance passée fait foi (hors période de grâce).
  if ((status === 'active' || status === 'trialing') && expiresAt && !nonSubscription && Date.parse(expiresAt) < now) {
    status = 'expired'; autoRenew = null;
  }
  const first = evs[0];
  const last = evs[evs.length - 1];
  return {
    originalTransactionId: first?.original_transaction_id || first?.transaction_id || '',
    productId, status, autoRenew, expiresAt,
    startedAt: first?.occurred_at ?? '', lastEventAt: last?.occurred_at ?? '',
    sandbox: evs.some((e) => isSandboxEnv(e.environment)),
    country, spent: Math.round(spent * 100) / 100, currency, trialStartAt, nonSubscription, events: evs, payments,
  };
}

// Ordre de priorité pour le statut d'un client qui a plusieurs abonnements : l'accès le plus fort gagne.
const STATUS_RANK: Record<SubStatus, number> = { active: 6, grace: 5, trialing: 4, billing_retry: 3, unknown: 2, expired: 1 };

function pickBest(subs: Subscription[]): Subscription | null {
  const prod = subs.filter((s) => !s.sandbox);
  const pool = prod.length ? prod : subs;
  return [...pool].sort((a, b) => STATUS_RANK[b.status] - STATUS_RANK[a.status] || (a.lastEventAt < b.lastEventAt ? 1 : -1))[0] ?? null;
}

// ── Construction de tous les clients d'une app ────────────────────────────────────────────────────────
export function buildCustomers(input: {
  clients: SdkClientRow[];
  txEvents: SdkEventRow[];          // événements StoreKit du SDK (SDK_TX_EVENTS)
  attrEvents?: SdkEventRow[];       // `user_property` et `source`, du plus récent au plus ancien
  appleEvents: AppleEventRow[];
  now?: number;
}): Customer[] {
  const now = input.now ?? Date.now();
  // 1. Abonnements Apple, groupés par identifiant de transaction d'origine.
  const byOriginal = new Map<string, AppleEventRow[]>();
  for (const e of input.appleEvents) {
    if (e.kind === 'test') continue;
    const k = e.original_transaction_id || e.transaction_id;
    if (!k) continue;
    (byOriginal.get(k) ?? byOriginal.set(k, []).get(k)!).push(e);
  }
  const subs = new Map<string, Subscription>();
  byOriginal.forEach((evs, k) => subs.set(k, buildSubscription(evs, now)));

  // 2. Identifiants de transaction vus par le SDK → client.
  const txByClient = new Map<string, SdkEventRow[]>();
  const clientOfTx = new Map<string, string>();
  for (const e of input.txEvents) {
    if (!e.client_id) continue;
    (txByClient.get(e.client_id) ?? txByClient.set(e.client_id, []).get(e.client_id)!).push(e);
    const tx = str(e.properties?.transaction_id);
    if (tx) clientOfTx.set(tx, e.client_id);
  }
  // Un abonnement Apple appartient au client SDK dont un événement porte l'un de ses identifiants.
  const subsOfClient = new Map<string, Subscription[]>();
  const linked = new Set<string>();
  subs.forEach((s, k) => {
    let owner = clientOfTx.get(k);
    if (!owner) for (const e of s.events) { owner = clientOfTx.get(e.transaction_id); if (owner) break; }
    if (owner) { (subsOfClient.get(owner) ?? subsOfClient.set(owner, []).get(owner)!).push(s); linked.add(k); }
  });

  // 3. Attributs (valeur la plus récente par clé).
  const attrsOf = new Map<string, Record<string, string>>();
  for (const e of input.attrEvents ?? []) {
    if (!e.client_id) continue;
    const cur = attrsOf.get(e.client_id) ?? attrsOf.set(e.client_id, {}).get(e.client_id)!;
    for (const [k, v] of Object.entries(e.properties ?? {})) {
      if (k === '_ctx' || k in cur || v == null || v === '') continue;
      cur[k] = Array.isArray(v) ? v.map(String).join(', ') : typeof v === 'boolean' ? (v ? 'Oui' : 'Non') : typeof v === 'object' ? JSON.stringify(v) : String(v);
    }
  }

  const out: Customer[] = [];
  for (const c of input.clients) {
    const mySubs = subsOfClient.get(c.id) ?? [];
    const tx = (txByClient.get(c.id) ?? []).sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
    out.push(fromSdk(c, mySubs, tx, attrsOf.get(c.id) ?? {}));
  }
  subs.forEach((s, k) => { if (!linked.has(k)) out.push(fromApple(s)); });
  return out.sort((a, b) => (a.lastSeen < b.lastSeen ? 1 : a.lastSeen > b.lastSeen ? -1 : 0));
}

function fromSdk(c: SdkClientRow, subs: Subscription[], tx: SdkEventRow[], attributes: Record<string, string>): Customer {
  const best = pickBest(subs);
  const prodTx = tx.filter((e) => !isSandboxEnv(e.properties?.environment));
  const sdkBought = prodTx.some((e) => e.event !== 'refund');
  let status: SubStatus | null = best ? best.status : sdkBought ? 'unknown' : null;
  // Achats SDK sans notification d'Apple : on ne devine pas l'échéance (statut « Inconnu »).
  if (!best && !sdkBought && tx.length > 0) status = 'unknown';
  const appleSpent = subs.filter((s) => !s.sandbox).reduce((s, x) => s + x.spent, 0);
  const appleCur = subs.find((s) => !s.sandbox && s.currency)?.currency ?? null;
  const sdkSpent = Number(c.total_revenue) || 0;
  const spent = subs.length ? appleSpent : sdkSpent;
  const lastTx = tx[tx.length - 1];
  const products = new Set<string>();
  subs.forEach((s) => s.productId && products.add(s.productId));
  tx.forEach((e) => { const p = str(e.properties?.product_id); if (p) products.add(p); });
  const purchases = [...subs.map((s) => s.lastEventAt), ...prodTx.filter((e) => e.event !== 'refund').map((e) => e.created_at)].filter(Boolean).sort();
  const firsts = [...subs.map((s) => s.startedAt), ...prodTx.map((e) => e.created_at)].filter(Boolean).sort();
  const trialStarts = [...subs.map((s) => s.trialStartAt ?? ''), ...tx.filter((e) => e.event === 'trial_start').map((e) => e.created_at)].filter(Boolean).sort();
  const latestBySub = [...subs].sort((a, b) => (a.lastEventAt < b.lastEventAt ? 1 : -1))[0];
  const country = (c.ip_country || c.region || '').toUpperCase() || null;
  const storeCountry = best?.country ?? subs.find((s) => s.country)?.country ?? null;
  const txIds = new Set<string>();
  tx.forEach((e) => { const t = str(e.properties?.transaction_id); if (t) txIds.add(t); });
  subs.forEach((s) => s.events.forEach((e) => { if (e.transaction_id) txIds.add(e.transaction_id); }));
  // Encaissements : ceux d'Apple, puis les achats vus par le SDK qu'Apple n'a pas notifiés.
  const appleTx = new Set<string>();
  subs.forEach((s) => s.events.forEach((e) => { if (e.transaction_id) appleTx.add(e.transaction_id); }));
  const payments: Payment[] = subs.filter((s) => !s.sandbox).flatMap((s) => s.payments);
  for (const e of prodTx) {
    const t = str(e.properties?.transaction_id);
    if ((t && appleTx.has(t)) || !(typeof e.value === 'number' && e.value > 0) || !e.currency) continue;
    if (e.event === 'refund') payments.push({ at: e.created_at, amount: -e.value, currency: e.currency });
    else if (e.event !== 'trial_start') payments.push({ at: e.created_at, amount: e.value, currency: e.currency });
  }
  return {
    key: `sdk:${c.id}`, kind: 'sdk', appUserId: (c.idfv || c.id).toUpperCase(), sdk: c, subscriptions: subs,
    status, autoRenew: best ? best.autoRenew : null,
    spent: Math.round(spent * 100) / 100, currency: subs.length ? appleCur : (c.currency ?? null),
    latestProduct: latestBySub && (!lastTx || latestBySub.lastEventAt >= lastTx.created_at) ? latestBySub.productId || null : str(lastTx?.properties?.product_id) || latestBySub?.productId || null,
    latestPurchaseAt: purchases[purchases.length - 1] ?? null,
    firstPurchaseAt: firsts[0] ?? null,
    trialStartAt: trialStarts[trialStarts.length - 1] ?? null,
    latestExpirationAt: subs.map((s) => s.expiresAt ?? '').filter(Boolean).sort().pop() ?? null,
    productsPurchased: Array.from(products),
    firstSeen: c.install_date && c.install_date < c.first_seen ? c.install_date : c.first_seen,
    lastSeen: c.last_seen,
    country, storeCountry,
    platform: c.os_name ?? c.platform ?? null,
    appVersion: c.app_version, osVersion: c.os_version, device: c.device_model,
    language: c.language ?? c.locale ?? null,
    source: c.attributed_source, confidence: c.confidence,
    sandbox: subs.some((s) => s.sandbox) || tx.some((e) => isSandboxEnv(e.properties?.environment)),
    nonSubscription: subs.some((s) => s.nonSubscription && !s.sandbox) || prodTx.some((e) => e.event === 'purchase'),
    trialing: status === 'trialing',
    attributes, transactionIds: Array.from(txIds), payments,
  };
}

function fromApple(s: Subscription): Customer {
  return {
    key: `apple:${s.originalTransactionId}`, kind: 'apple', appUserId: s.originalTransactionId, sdk: null, subscriptions: [s],
    status: s.status, autoRenew: s.autoRenew,
    spent: s.sandbox ? 0 : s.spent, currency: s.currency || null,
    latestProduct: s.productId || null, latestPurchaseAt: s.lastEventAt || null, firstPurchaseAt: s.startedAt || null,
    trialStartAt: s.trialStartAt, latestExpirationAt: s.expiresAt,
    productsPurchased: s.productId ? [s.productId] : [],
    firstSeen: s.startedAt, lastSeen: s.lastEventAt,
    country: s.country, storeCountry: s.country,
    platform: 'iOS', appVersion: null, osVersion: null, device: null, language: null, source: null, confidence: null,
    sandbox: s.sandbox, nonSubscription: s.nonSubscription && !s.sandbox, trialing: s.status === 'trialing',
    attributes: {}, transactionIds: Array.from(new Set(s.events.map((e) => e.transaction_id).filter(Boolean))),
    payments: s.sandbox ? [] : s.payments,
  };
}

// ── Audiences par défaut (doc RevenueCat, traduites) ──────────────────────────────────────────────────
export type DefaultAudienceId = 'all' | 'active' | 'sandbox' | 'non_subscription' | 'expired';
export const DEFAULT_AUDIENCES: { id: DefaultAudienceId; name: string; description: string; test: (c: Customer) => boolean }[] = [
  { id: 'all', name: 'Tous les clients', description: 'Un aperçu de chaque client de l\'app.', test: () => true },
  {
    id: 'active', name: 'Abonnement actif',
    description: 'Abonnement ou essai de production pas expiré, y compris annulé, offre de lancement, période de grâce et problème de paiement.',
    test: (c) => c.subscriptions.some((s) => !s.sandbox && !s.nonSubscription && ['active', 'trialing', 'grace', 'billing_retry'].includes(s.status)),
  },
  { id: 'sandbox', name: 'Sandbox', description: 'Un achat sandbox, abonnement ou non.', test: (c) => c.sandbox },
  { id: 'non_subscription', name: 'Achat unique', description: 'Un achat non renouvelable de production.', test: (c) => c.nonSubscription },
  {
    id: 'expired', name: 'Expirés',
    description: 'Abonnement ou essai de production expiré, sans autre abonnement ou essai actif.',
    test: (c) => {
      const prod = c.subscriptions.filter((s) => !s.sandbox && !s.nonSubscription);
      return prod.some((s) => s.status === 'expired') && !prod.some((s) => s.status !== 'expired' && s.status !== 'unknown');
    },
  },
];

// ── Constructeur de filtres (RevenueCat Audiences : conditions en ET, groupes en OU) ─────────────────
export type Op = 'is' | 'isNot' | 'isAnyOf' | 'isNotAnyOf' | 'contains' | 'isEmpty' | 'isNotEmpty'
  | 'before' | 'after' | 'within' | 'gte' | 'lte';
export type Cond = { field: FieldId; op: Op; values: string[]; key?: string };
export type FilterSet = { groups: { conditions: Cond[] }[] };
export const EMPTY_FILTERS: FilterSet = { groups: [] };

export const OP_LABEL: Record<Op, string> = {
  is: 'est', isNot: "n'est pas", isAnyOf: "est l'un de", isNotAnyOf: "n'est aucun de", contains: 'contient',
  isEmpty: 'est vide', isNotEmpty: "n'est pas vide", before: 'avant le', after: 'après le', within: 'dans les derniers',
  gte: '≥', lte: '≤',
};

type FieldKind = 'enum' | 'text' | 'date' | 'number' | 'bool' | 'attribute';
export type FieldId = 'status' | 'autoRenew' | 'trialing' | 'latestProduct' | 'products' | 'country' | 'storeCountry'
  | 'platform' | 'appVersion' | 'language' | 'source' | 'firstSeen' | 'lastSeen' | 'spent' | 'sandbox' | 'attribute' | 'appUserId';

export const FIELDS: { id: FieldId; label: string; kind: FieldKind; rc: string }[] = [
  { id: 'status', label: "Statut d'abonnement", kind: 'enum', rc: 'Subscription status' },
  { id: 'autoRenew', label: 'Renouvellement automatique', kind: 'enum', rc: 'Auto-renewal status' },
  { id: 'trialing', label: 'Essai en cours', kind: 'bool', rc: 'Currently trialing' },
  { id: 'latestProduct', label: 'Dernier produit', kind: 'enum', rc: 'Latest product' },
  { id: 'products', label: 'Produits achetés', kind: 'enum', rc: 'All purchased product identifiers' },
  { id: 'country', label: 'Pays (dernière IP)', kind: 'enum', rc: 'Last seen country' },
  { id: 'storeCountry', label: 'Pays du store', kind: 'enum', rc: 'Store country' },
  { id: 'platform', label: 'Plateforme', kind: 'enum', rc: 'Platform' },
  { id: 'appVersion', label: "Version de l'app", kind: 'enum', rc: 'App version' },
  { id: 'language', label: 'Langue', kind: 'enum', rc: 'Locale' },
  { id: 'source', label: 'Source', kind: 'enum', rc: 'Media source' },
  { id: 'firstSeen', label: 'Première vue', kind: 'date', rc: 'First seen or purchased' },
  { id: 'lastSeen', label: 'Dernière vue', kind: 'date', rc: 'Last seen' },
  { id: 'spent', label: 'Total dépensé', kind: 'number', rc: 'Total spent' },
  { id: 'sandbox', label: 'A fait un achat sandbox', kind: 'bool', rc: 'Has made sandbox purchase' },
  { id: 'attribute', label: 'Attribut personnalisé', kind: 'attribute', rc: 'Custom attribute' },
  { id: 'appUserId', label: "Identifiant d'utilisateur", kind: 'text', rc: 'App user ID' },
];
export const fieldInfo = (id: FieldId) => FIELDS.find((f) => f.id === id)!;

export function opsFor(kind: FieldKind): Op[] {
  switch (kind) {
    case 'enum': return ['isAnyOf', 'isNotAnyOf', 'isEmpty', 'isNotEmpty'];
    case 'text': return ['is', 'contains'];
    case 'date': return ['within', 'before', 'after'];
    case 'number': return ['gte', 'lte'];
    case 'bool': return ['is'];
    case 'attribute': return ['isAnyOf', 'isNotAnyOf', 'contains', 'isEmpty', 'isNotEmpty'];
  }
}

function valueOf(c: Customer, cond: Cond): string | string[] | number | boolean | null {
  switch (cond.field) {
    case 'status': return c.status ?? '';
    case 'autoRenew': return c.autoRenew ?? '';
    case 'trialing': return c.trialing;
    case 'latestProduct': return c.latestProduct ?? '';
    case 'products': return c.productsPurchased;
    case 'country': return c.country ?? '';
    case 'storeCountry': return c.storeCountry ?? '';
    case 'platform': return c.platform ?? '';
    case 'appVersion': return c.appVersion ?? '';
    case 'language': return c.language ?? '';
    case 'source': return c.source ?? '';
    case 'firstSeen': return c.firstSeen;
    case 'lastSeen': return c.lastSeen;
    case 'spent': return c.spent;
    case 'sandbox': return c.sandbox;
    case 'attribute': return cond.key ? (c.attributes[cond.key] ?? '') : '';
    case 'appUserId': return c.appUserId;
  }
}

export function matchCond(c: Customer, cond: Cond, now = Date.now()): boolean {
  const v = valueOf(c, cond);
  const vals = cond.values.map((x) => x.trim()).filter(Boolean);
  const list = Array.isArray(v) ? v.map((x) => x.toLowerCase()) : [String(v ?? '').toLowerCase()];
  const empty = Array.isArray(v) ? v.length === 0 : v === '' || v == null;
  switch (cond.op) {
    case 'isEmpty': return empty;
    case 'isNotEmpty': return !empty;
    case 'isAnyOf': return vals.length === 0 || vals.some((x) => list.includes(x.toLowerCase()));
    case 'isNotAnyOf': return !vals.some((x) => list.includes(x.toLowerCase()));
    case 'is':
      if (typeof v === 'boolean') return (vals[0] ?? 'true') === String(v);
      return vals.length === 0 || list.includes((vals[0] ?? '').toLowerCase());
    case 'isNot': return !list.includes((vals[0] ?? '').toLowerCase());
    case 'contains': return vals.length === 0 || list.some((x) => x.includes((vals[0] ?? '').toLowerCase()));
    case 'within': {
      const days = Number(vals[0]); if (!Number.isFinite(days) || days <= 0 || typeof v !== 'string' || !v) return vals.length === 0;
      return Date.parse(v) >= now - days * 86400_000;
    }
    case 'before': return typeof v === 'string' && !!v && !!vals[0] && v.slice(0, 10) < vals[0];
    case 'after': return typeof v === 'string' && !!v && !!vals[0] && v.slice(0, 10) > vals[0];
    case 'gte': return typeof v === 'number' && vals[0] != null && v >= Number(vals[0].replace(',', '.'));
    case 'lte': return typeof v === 'number' && vals[0] != null && v <= Number(vals[0].replace(',', '.'));
  }
}

export function matchFilters(c: Customer, f: FilterSet | null | undefined, now = Date.now()): boolean {
  const groups = (f?.groups ?? []).filter((g) => g.conditions.length > 0);
  if (groups.length === 0) return true;
  return groups.some((g) => g.conditions.every((cond) => matchCond(c, cond, now)));
}

export const countConditions = (f: FilterSet) => f.groups.reduce((s, g) => s + g.conditions.length, 0);

// Valeurs proposées pour un champ « liste » : celles qui existent vraiment chez les clients.
export function fieldOptions(customers: Customer[], field: FieldId, key?: string): { value: string; count: number }[] {
  if (field === 'status') return (Object.keys(STATUS_LABEL) as SubStatus[]).map((s) => ({ value: s, count: customers.filter((c) => c.status === s).length }));
  if (field === 'autoRenew') return (['renew', 'cancel'] as const).map((s) => ({ value: s, count: customers.filter((c) => c.autoRenew === s).length }));
  const m = new Map<string, number>();
  for (const c of customers) {
    const v = valueOf(c, { field, op: 'isAnyOf', values: [], key });
    const arr = Array.isArray(v) ? v : [v];
    for (const x of arr) { const s = String(x ?? ''); if (s) m.set(s, (m.get(s) ?? 0) + 1); }
  }
  return Array.from(m.entries()).map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count);
}

export function optionLabel(field: FieldId, value: string): string {
  if (field === 'status') return STATUS_LABEL[value as SubStatus] ?? value;
  if (field === 'autoRenew') return AUTO_RENEW_LABEL[value as 'renew' | 'cancel'] ?? value;
  if (field === 'trialing' || field === 'sandbox') return value === 'true' ? 'Oui' : 'Non';
  return value;
}

// ── Recherche exacte (RevenueCat : App User ID, Transaction ID…) ──────────────────────────────────────
export function searchCustomers(customers: Customer[], term: string): Customer[] {
  const t = term.trim().toLowerCase();
  if (!t) return customers;
  return customers.filter((c) =>
    c.appUserId.toLowerCase() === t
    || (c.sdk && (c.sdk.id.toLowerCase() === t || c.sdk.idfv.toLowerCase() === t))
    || c.transactionIds.some((x) => x.toLowerCase() === t)
    || c.subscriptions.some((s) => s.originalTransactionId.toLowerCase() === t));
}

// ── Compteurs (RevenueCat : Customers, Active Trials, Active Subscriptions, Total Revenue) ────────────
export type Totals = { customers: number; activeTrials: number; activeSubscriptions: number; revenue: Record<string, number> };
export function totals(customers: Customer[]): Totals {
  const revenue: Record<string, number> = {};
  let activeTrials = 0;
  let activeSubscriptions = 0;
  for (const c of customers) {
    for (const s of c.subscriptions) {
      if (s.sandbox || s.nonSubscription) continue;
      if (s.status === 'trialing') activeTrials++;
      if (s.status === 'active' || s.status === 'grace') activeSubscriptions++;
    }
    if (c.spent > 0 && c.currency) revenue[c.currency] = Math.round(((revenue[c.currency] ?? 0) + c.spent) * 100) / 100;
  }
  return { customers: customers.length, activeTrials, activeSubscriptions, revenue };
}

// ── Export CSV (colonnes du CSV de RevenueCat qu'on remplit, séparateur point-virgule) ─────────────────
export function toCsv(customers: Customer[]): string {
  const cols = ['app_user_id', 'first_seen_at', 'last_seen_at', 'last_seen_app_version', 'last_seen_ip_country', 'last_seen_platform_version',
    'last_seen_locale', 'media_source', 'idfv', 'custom_attributes', 'has_made_sandbox_purchase', 'latest_product', 'first_purchase_at',
    'trial_start_at', 'latest_expiration_at', 'total_spent', 'latest_store_country', 'latest_auto_renew_intent', 'all_purchased_product_ids', 'status', 'currency'];
  const esc = (v: unknown) => { const s = v == null ? '' : String(v); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const lines = customers.map((c) => [
    c.appUserId, c.firstSeen, c.lastSeen, c.appVersion ?? '', c.country ?? '', c.osVersion ?? '', c.language ?? '', c.source ?? '',
    c.sdk?.idfv ?? '', Object.keys(c.attributes).length ? JSON.stringify(c.attributes) : '', c.sandbox ? 'true' : 'false', c.latestProduct ?? '',
    c.firstPurchaseAt ?? '', c.trialStartAt ?? '', c.latestExpirationAt ?? '', c.spent ? c.spent.toFixed(2).replace('.', ',') : '0', c.storeCountry ?? '',
    c.autoRenew === 'renew' ? 'will_renew' : c.autoRenew === 'cancel' ? 'will_not_renew' : '', c.productsPurchased.join(','), c.status ?? '', c.currency ?? '',
  ].map(esc).join(';'));
  return [cols.join(';'), ...lines].join('\n');
}
