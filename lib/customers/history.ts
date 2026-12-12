// Fiche client : « Historique client » de RevenueCat et « Parcours » (Activity Feed de Mixpanel).
// Étude : autopilote/specs/paywalls-utilisateurs.md §1.2.
// - Phrases de l'historique : formes longues de RevenueCat vues en capture (« Renewed their subscription of
//   <produit> for <montant> », « Started a subscription of … for … », « Last opened the app », « First seen using
//   the app ») et noms du tableau de sa doc pour les autres types (« Started a trial », « Converted from a trial »,
//   « Opted out of renewal », « Resubscribed », « Had a billing issue », « Was issued a refund », « Made a
//   purchase », « Changed renewal preference »…), traduits.
// - Parcours : liste anti-chronologique groupée par jour, heure + nom d'événement + détail dépliable (Mixpanel).
import type { AppleEventRow, Customer, SdkEventRow } from './model';

export type HistoryTone = 'renew' | 'money' | 'person' | 'trial' | 'warn' | 'neutral';
export type HistoryEntry = {
  id: string;
  at: string;
  tone: HistoryTone;
  text: string;          // phrase, avec {p} pour le produit et {m} pour le montant (mis en gras à l'affichage)
  product: string | null;
  amount: string | null;
  source: 'apple' | 'sdk' | 'app';
  detail: { id: string; type: string; data: Record<string, unknown> } | null;
};

const s = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
const fmtMoney = (n: number | null | undefined, cur: string | null | undefined): string | null => {
  if (typeof n !== 'number' || !(n > 0) || !cur) return null;
  try { return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: cur }).format(n); } catch { return `${n} ${cur}`; }
};

// Notification d'Apple → phrase de RevenueCat.
const APPLE_PHRASE: Record<string, { tone: HistoryTone; text: string; withAmount?: boolean }> = {
  new_subscription: { tone: 'money', text: 'A commencé un abonnement à {p} pour {m}', withAmount: true },
  renewal: { tone: 'renew', text: 'A renouvelé son abonnement à {p} pour {m}', withAmount: true },
  billing_recovered: { tone: 'renew', text: 'A renouvelé son abonnement à {p} pour {m}', withAmount: true },
  intro_converted: { tone: 'renew', text: 'A renouvelé son abonnement à {p} pour {m}', withAmount: true },
  resubscribe: { tone: 'money', text: 'S\'est réabonné à {p} pour {m}', withAmount: true },
  intro_started: { tone: 'money', text: 'A commencé un abonnement à {p} avec l\'offre de lancement pour {m}', withAmount: true },
  trial_started: { tone: 'trial', text: 'A commencé un essai de {p}' },
  trial_converted: { tone: 'money', text: 'Est passé de l\'essai au payant sur {p} pour {m}', withAmount: true },
  subscription_cancelled: { tone: 'warn', text: 'A coupé le renouvellement de {p}' },
  trial_cancelled: { tone: 'warn', text: 'A coupé le renouvellement de son essai de {p}' },
  subscription_reactivated: { tone: 'renew', text: 'A réactivé le renouvellement de {p}' },
  trial_reactivated: { tone: 'renew', text: 'A réactivé le renouvellement de son essai de {p}' },
  billing_issue: { tone: 'warn', text: 'A eu un problème de paiement sur {p}' },
  grace_period: { tone: 'warn', text: 'A eu un problème de paiement sur {p}, en période de grâce' },
  subscription_expired: { tone: 'neutral', text: 'Son abonnement à {p} a expiré' },
  trial_expired: { tone: 'neutral', text: 'Son essai de {p} a expiré' },
  product_change: { tone: 'renew', text: 'A changé de formule pour {p}' },
  refund: { tone: 'warn', text: 'A été remboursé de {m} sur {p}', withAmount: true },
  refund_reversed: { tone: 'money', text: 'Son remboursement sur {p} a été annulé' },
  one_time_purchase: { tone: 'money', text: 'A fait un achat de {p} pour {m}', withAmount: true },
  offer_redeemed: { tone: 'money', text: 'A utilisé un code d\'offre sur {p}' },
};

// Événement StoreKit vu par le SDK (sans notification d'Apple) → même phrase.
const SDK_PHRASE: Record<string, { tone: HistoryTone; text: string; withAmount?: boolean }> = {
  trial_start: { tone: 'trial', text: 'A commencé un essai de {p}' },
  subscribe: { tone: 'money', text: 'A commencé un abonnement à {p} pour {m}', withAmount: true },
  renewal: { tone: 'renew', text: 'A renouvelé son abonnement à {p} pour {m}', withAmount: true },
  purchase: { tone: 'money', text: 'A fait un achat de {p} pour {m}', withAmount: true },
  refund: { tone: 'warn', text: 'A été remboursé de {m} sur {p}', withAmount: true },
};

function finish(text: string, amount: string | null): string {
  // Sans montant connu, on retire « pour {m} » plutôt que d'afficher un faux zéro.
  return amount ? text : text.replace(/ pour \{m\}/, '').replace(/ de \{m\}/, '');
}

export function buildHistory(c: Customer, sdkTx: SdkEventRow[]): HistoryEntry[] {
  const out: HistoryEntry[] = [];
  const appleTx = new Set<string>();
  for (const sub of c.subscriptions) {
    for (const e of sub.events as AppleEventRow[]) {
      if (e.transaction_id) appleTx.add(e.transaction_id);
      const ph = APPLE_PHRASE[e.kind];
      if (!ph) continue;
      const amount = ph.withAmount ? fmtMoney(e.price, e.currency) : null;
      out.push({
        id: `apple:${e.id}`, at: e.occurred_at, tone: ph.tone, text: finish(ph.text, amount), product: e.product_id || sub.productId || null, amount,
        source: 'apple',
        detail: { id: e.id, type: [e.notification_type, e.subtype].filter(Boolean).join(' · '), data: e as unknown as Record<string, unknown> },
      });
    }
  }
  for (const e of sdkTx) {
    const tx = s(e.properties?.transaction_id);
    if (tx && appleTx.has(tx)) continue; // Apple fait foi quand il a vu la même transaction.
    const ph = SDK_PHRASE[e.event];
    if (!ph) continue;
    const amount = ph.withAmount ? fmtMoney(e.value, e.currency) : null;
    out.push({
      id: `sdk:${e.id ?? `${e.event}:${e.created_at}`}`, at: e.created_at, tone: ph.tone, text: finish(ph.text, amount),
      product: s(e.properties?.product_id) || null, amount, source: 'sdk',
      detail: { id: e.id ?? '', type: e.event, data: e as unknown as Record<string, unknown> },
    });
  }
  if (c.kind === 'sdk') {
    out.push({ id: 'last', at: c.lastSeen, tone: 'person', text: 'A ouvert l\'app pour la dernière fois', product: null, amount: null, source: 'app', detail: null });
    out.push({ id: 'first', at: c.firstSeen, tone: 'person', text: 'A utilisé l\'app pour la première fois', product: null, amount: null, source: 'app', detail: null });
  }
  // Anti-chronologique ; à égalité, la première visite reste en bas.
  return out.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : a.id === 'first' ? 1 : b.id === 'first' ? -1 : 0));
}

// ── Parcours (Mixpanel) ─────────────────────────────────────────────────────────────────────────────
const JOURNEY_LABEL: Record<string, string> = {
  install: 'Installation, première ouverture',
  launch: 'Ouverture de l\'app',
  screen_view: 'Écran vu',
  paywall_view: 'Paywall vu',
  paywall_purchase: 'Achat depuis un paywall',
  trial_start: 'Essai commencé',
  subscribe: 'Abonnement commencé',
  renewal: 'Abonnement renouvelé',
  purchase: 'Achat',
  refund: 'Remboursement',
  user_property: 'Attribut enregistré',
  source: 'Source enregistrée',
  notification_optin: 'Réponse aux notifications',
};

export function journeyName(event: string): string {
  return JOURNEY_LABEL[event] ?? event;
}

// Ce qui suit le nom : l'écran, l'identifiant du paywall, l'attribut… (lisible sans déplier).
export function journeySuffix(e: SdkEventRow): string {
  const p = e.properties ?? {};
  switch (e.event) {
    case 'screen_view': return s(p.name);
    case 'paywall_view': case 'paywall_purchase': return [s(p.id), s(p.placement) && `placement ${s(p.placement)}`].filter(Boolean).join(', ');
    case 'trial_start': case 'subscribe': case 'renewal': case 'purchase': case 'refund': {
      const m = fmtMoney(e.value, e.currency);
      return [s(p.product_id), m].filter(Boolean).join(', ');
    }
    case 'user_property': return Object.entries(p).filter(([k]) => k !== '_ctx').map(([k, v]) => `${k} = ${s(v)}`).join(', ');
    case 'source': return s(p.channel);
    case 'notification_optin': return s(p.granted) === 'true' ? 'acceptées' : 'refusées';
    default: return '';
  }
}

export const JOURNEY_RANGES = [
  { days: 30, label: '30 derniers jours' },
  { days: 60, label: '60 derniers jours' },
  { days: 90, label: '90 derniers jours' },
  { days: 0, label: 'Tout' },
] as const;

export function groupByDay(events: SdkEventRow[]): { day: string; label: string; events: SdkEventRow[] }[] {
  const groups: { day: string; label: string; events: SdkEventRow[] }[] = [];
  for (const e of events) {
    const d = new Date(e.created_at);
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    let g = groups[groups.length - 1];
    if (!g || g.day !== day) {
      g = { day, label: d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }), events: [] };
      groups.push(g);
    }
    g.events.push(e);
  }
  return groups;
}

// Modèles d'iPhone (identifiants publics d'Apple) : la fiche d'Adapty affiche « iPhone 14 Pro Max ».
const DEVICES: Record<string, string> = {
  'iPhone12,1': 'iPhone 11', 'iPhone12,3': 'iPhone 11 Pro', 'iPhone12,5': 'iPhone 11 Pro Max', 'iPhone12,8': 'iPhone SE (2e génération)',
  'iPhone13,1': 'iPhone 12 mini', 'iPhone13,2': 'iPhone 12', 'iPhone13,3': 'iPhone 12 Pro', 'iPhone13,4': 'iPhone 12 Pro Max',
  'iPhone14,4': 'iPhone 13 mini', 'iPhone14,5': 'iPhone 13', 'iPhone14,2': 'iPhone 13 Pro', 'iPhone14,3': 'iPhone 13 Pro Max', 'iPhone14,6': 'iPhone SE (3e génération)',
  'iPhone14,7': 'iPhone 14', 'iPhone14,8': 'iPhone 14 Plus', 'iPhone15,2': 'iPhone 14 Pro', 'iPhone15,3': 'iPhone 14 Pro Max',
  'iPhone15,4': 'iPhone 15', 'iPhone15,5': 'iPhone 15 Plus', 'iPhone16,1': 'iPhone 15 Pro', 'iPhone16,2': 'iPhone 15 Pro Max',
  'iPhone17,3': 'iPhone 16', 'iPhone17,4': 'iPhone 16 Plus', 'iPhone17,1': 'iPhone 16 Pro', 'iPhone17,2': 'iPhone 16 Pro Max', 'iPhone17,5': 'iPhone 16e',
};
export function deviceName(model: string | null | undefined): string | null {
  if (!model) return null;
  return DEVICES[model] ? `${DEVICES[model]} (${model})` : model;
}
