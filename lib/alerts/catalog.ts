// Catalogue des alertes d'Appolyn : types d'événements, groupes, libellés, phrases.
// Rien d'inventé, chaque élément vient d'un concurrent (étude : autopilote/specs/alertes.md §2.3) :
// - groupes et libellés qui séparent essai et abonnement : Adapty (Slack « Events ») ;
// - phrases au passé / « Un client vient de… » : RevenueCat (Customer History, textes de repli Slack) ;
// - règle « Essai converti » : RevenueCat (`is_trial_conversion` sur RENEWAL) ;
// - emoji par événement, préréglages « Revenus seulement » / « Tous les événements » : Superwall (Slack) ;
// - pastilles ESSAI / NOUVEL ABO / RENOUVELLEMENT / CONVERSION : RevenueCat Mobile (Transactions) ;
// - correspondance avec les notifications d'Apple : doc Apple `notificationType`.
// Fichier partagé navigateur / serveur : aucune dépendance.

export type AlertKind =
  | 'new_subscription' | 'renewal' | 'resubscribe' | 'subscription_cancelled' | 'subscription_reactivated'
  | 'subscription_expired' | 'product_change'
  | 'trial_started' | 'trial_converted' | 'trial_cancelled' | 'trial_reactivated' | 'trial_expired'
  | 'intro_started' | 'intro_converted'
  | 'billing_issue' | 'grace_period' | 'billing_recovered' | 'refund' | 'refund_reversed'
  | 'one_time_purchase' | 'offer_redeemed' | 'test';

export type AlertGroup = 'subscriptions' | 'trials' | 'issues' | 'purchases' | 'other';
export type Tone = 'positive' | 'negative' | 'neutral';

export type KindInfo = {
  kind: AlertKind;
  group: AlertGroup;
  label: string;   // libellé (Adapty, traduit)
  badge: string;   // pastille du fil (RevenueCat Mobile)
  emoji: string;   // en-tête Slack / Discord (Superwall)
  tone: Tone;      // barre de couleur (Superwall, RevenueCat)
  revenue: boolean; // dans le préréglage « Revenus seulement » (Superwall)
  payment: boolean; // titre court « Nouveau paiement » (Stripe)
  apple: string;   // notification Apple d'origine (doc notificationType)
};

// Ordre des groupes : Adapty (Subscriptions, Trials, Issues), puis achats uniques et autres.
export const GROUPS: { id: AlertGroup; label: string }[] = [
  { id: 'subscriptions', label: 'Abonnements' },
  { id: 'trials', label: 'Essais' },
  { id: 'issues', label: 'Problèmes' },
  { id: 'purchases', label: 'Achats uniques' },
  { id: 'other', label: 'Autres' },
];

export const KINDS: KindInfo[] = [
  { kind: 'new_subscription', group: 'subscriptions', label: 'Nouvel abonnement', badge: 'NOUVEL ABO', emoji: '💰', tone: 'positive', revenue: true, payment: true, apple: 'SUBSCRIBED / INITIAL_BUY, sans essai gratuit' },
  { kind: 'renewal', group: 'subscriptions', label: 'Renouvellement', badge: 'RENOUVELLEMENT', emoji: '💰', tone: 'positive', revenue: true, payment: true, apple: 'DID_RENEW' },
  { kind: 'resubscribe', group: 'subscriptions', label: 'Réabonnement après expiration', badge: 'RÉABONNEMENT', emoji: '💰', tone: 'positive', revenue: true, payment: true, apple: 'SUBSCRIBED / RESUBSCRIBE' },
  { kind: 'subscription_cancelled', group: 'subscriptions', label: 'Renouvellement annulé', badge: 'ANNULATION', emoji: '😞', tone: 'negative', revenue: false, payment: false, apple: 'DID_CHANGE_RENEWAL_STATUS / AUTO_RENEW_DISABLED' },
  { kind: 'subscription_reactivated', group: 'subscriptions', label: 'Renouvellement réactivé', badge: 'RÉACTIVATION', emoji: '🤩', tone: 'positive', revenue: false, payment: false, apple: 'DID_CHANGE_RENEWAL_STATUS / AUTO_RENEW_ENABLED' },
  { kind: 'subscription_expired', group: 'subscriptions', label: 'Abonnement expiré', badge: 'EXPIRATION', emoji: '😞', tone: 'negative', revenue: false, payment: false, apple: 'EXPIRED' },
  { kind: 'product_change', group: 'subscriptions', label: 'Changement de formule', badge: 'CHANGEMENT', emoji: '😵‍💫', tone: 'neutral', revenue: false, payment: false, apple: 'DID_CHANGE_RENEWAL_PREF' },
  { kind: 'trial_started', group: 'trials', label: 'Essai commencé', badge: 'ESSAI', emoji: '🤩', tone: 'neutral', revenue: false, payment: false, apple: 'SUBSCRIBED / INITIAL_BUY avec FREE_TRIAL' },
  { kind: 'trial_converted', group: 'trials', label: 'Essai converti', badge: 'CONVERSION', emoji: '💰', tone: 'positive', revenue: true, payment: true, apple: 'DID_RENEW après un essai gratuit' },
  { kind: 'trial_cancelled', group: 'trials', label: 'Essai annulé', badge: 'ESSAI ANNULÉ', emoji: '😞', tone: 'negative', revenue: false, payment: false, apple: 'DID_CHANGE_RENEWAL_STATUS / AUTO_RENEW_DISABLED pendant l\'essai' },
  { kind: 'trial_reactivated', group: 'trials', label: 'Essai réactivé', badge: 'ESSAI RÉACTIVÉ', emoji: '🤩', tone: 'positive', revenue: false, payment: false, apple: 'DID_CHANGE_RENEWAL_STATUS / AUTO_RENEW_ENABLED pendant l\'essai' },
  { kind: 'trial_expired', group: 'trials', label: 'Essai expiré', badge: 'ESSAI EXPIRÉ', emoji: '😞', tone: 'negative', revenue: false, payment: false, apple: 'EXPIRED pendant l\'essai' },
  { kind: 'intro_started', group: 'trials', label: 'Offre de lancement commencée', badge: 'OFFRE INTRO', emoji: '💰', tone: 'positive', revenue: true, payment: true, apple: 'SUBSCRIBED / INITIAL_BUY avec offre de lancement payante' },
  { kind: 'intro_converted', group: 'trials', label: 'Offre de lancement convertie', badge: 'CONVERSION', emoji: '💰', tone: 'positive', revenue: true, payment: true, apple: 'DID_RENEW après une offre de lancement payante' },
  { kind: 'billing_issue', group: 'issues', label: 'Problème de paiement', badge: 'PAIEMENT ÉCHOUÉ', emoji: '🫠', tone: 'negative', revenue: false, payment: false, apple: 'DID_FAIL_TO_RENEW' },
  { kind: 'grace_period', group: 'issues', label: 'Période de grâce commencée', badge: 'PÉRIODE DE GRÂCE', emoji: '🫠', tone: 'negative', revenue: false, payment: false, apple: 'DID_FAIL_TO_RENEW / GRACE_PERIOD' },
  { kind: 'billing_recovered', group: 'issues', label: 'Paiement récupéré', badge: 'RÉCUPÉRÉ', emoji: '💰', tone: 'positive', revenue: false, payment: true, apple: 'DID_RENEW / BILLING_RECOVERY' },
  { kind: 'refund', group: 'issues', label: 'Remboursement', badge: 'REMBOURSEMENT', emoji: '🤬', tone: 'negative', revenue: true, payment: false, apple: 'REFUND' },
  { kind: 'refund_reversed', group: 'issues', label: 'Remboursement annulé', badge: 'REMB. ANNULÉ', emoji: '💰', tone: 'positive', revenue: false, payment: false, apple: 'REFUND_REVERSED' },
  { kind: 'one_time_purchase', group: 'purchases', label: 'Achat unique', badge: 'ACHAT', emoji: '💸', tone: 'positive', revenue: false, payment: true, apple: 'ONE_TIME_CHARGE' },
  { kind: 'offer_redeemed', group: 'other', label: 'Offre utilisée', badge: 'OFFRE', emoji: '🎟️', tone: 'neutral', revenue: false, payment: false, apple: 'OFFER_REDEEMED' },
  { kind: 'test', group: 'other', label: 'Notification de test', badge: 'TEST', emoji: '🧪', tone: 'neutral', revenue: false, payment: false, apple: 'TEST' },
];

const BY_KIND: Record<string, KindInfo> = Object.fromEntries(KINDS.map((k) => [k.kind, k]));

// Résumés (journal des envois) : quotidien, hebdomadaire, mensuel, comme les rapports d'Adapty.
const DIGEST_LABEL: Record<string, string> = { digest_daily: 'Résumé quotidien', digest_weekly: 'Résumé hebdomadaire', digest_monthly: 'Résumé mensuel', digest_events: 'Alertes de la veille' };

export function kindInfo(kind: string): KindInfo {
  if (DIGEST_LABEL[kind]) return { kind: kind as AlertKind, group: 'other', label: DIGEST_LABEL[kind], badge: 'RÉSUMÉ', emoji: '📊', tone: 'neutral', revenue: false, payment: false, apple: '' };
  return BY_KIND[kind] ?? { kind: kind as AlertKind, group: 'other', label: 'Autre événement', badge: 'AUTRE', emoji: '🔔', tone: 'neutral', revenue: false, payment: false, apple: kind };
}

export const ALL_KINDS: AlertKind[] = KINDS.map((k) => k.kind);
// Préréglage « Revenue Events Only » de Superwall : achats payants, renouvellements,
// conversions d'essai ou d'offre, remboursements (montant négatif).
export const REVENUE_KINDS: AlertKind[] = KINDS.filter((k) => k.revenue).map((k) => k.kind);

// ── Phrases ────────────────────────────────────────────────────────────────────
// Textes de repli Slack de RevenueCat (« Customer just started a free trial of… »), et pour les
// événements qu'il n'envoie pas, ses phrases de Customer History (« Was issued a refund »…).
export function sentence(kind: string, product: string, extra?: { from?: string; to?: string; reason?: string }): string {
  const p = product || 'ton app';
  switch (kind) {
    case 'new_subscription': return `Un client vient de commencer un abonnement à ${p}`;
    case 'trial_started': return `Un client vient de commencer un essai gratuit de ${p}`;
    case 'trial_converted': return `Un client vient de passer de l'essai gratuit à l'abonnement payant pour ${p}`;
    case 'trial_cancelled': return `Un client vient d'annuler son essai gratuit de ${p}`;
    case 'renewal': return `Un client vient de renouveler son abonnement à ${p}`;
    case 'subscription_cancelled': return `Un client vient d'annuler son abonnement à ${p}`;
    case 'one_time_purchase': return `Un client vient d'acheter ${p}`;
    case 'billing_issue': return `Un client a un problème de paiement sur ${p}`;
    case 'product_change':
      return extra?.from && extra?.to ? `Un client est passé de ${extra.from} à ${extra.to}` : `Un client a changé de formule sur ${p}`;
    case 'resubscribe': return `Un client vient de se réabonner à ${p}`;
    case 'subscription_reactivated': return `Un client vient de réactiver le renouvellement de ${p}`;
    case 'trial_reactivated': return `Un client vient de réactiver son essai gratuit de ${p}`;
    case 'subscription_expired': return `L'abonnement d'un client à ${p} a expiré${extra?.reason ? ` (${extra.reason})` : ''}`;
    case 'trial_expired': return `L'essai gratuit d'un client à ${p} a expiré sans paiement`;
    case 'intro_started': return `Un client vient de commencer l'offre de lancement de ${p}`;
    case 'intro_converted': return `Un client vient de passer de l'offre de lancement au plein tarif pour ${p}`;
    case 'grace_period': return `Un client est entré en période de grâce sur ${p}`;
    case 'billing_recovered': return `Le paiement d'un client a été récupéré sur ${p}`;
    case 'refund': return `Un client a été remboursé de ${p}`;
    case 'refund_reversed': return `Le remboursement d'un client sur ${p} a été annulé`;
    case 'offer_redeemed': return `Un client vient d'utiliser une offre sur ${p}`;
    case 'test': return 'Ceci est une alerte de test : tout fonctionne.';
    default: return `Nouvel événement sur ${p}`;
  }
}

// Phrase au passé d'une ligne du fil, comme RevenueCat Customer History (« Started trial for X »,
// « Renewed X », « Canceled X due to billing error », « Entered billing error grace period for X »,
// « Changed to X », « Was issued a refund »). Le produit est rendu en gras par l'appelant.
export function historyParts(kind: string): [string, string] {
  switch (kind) {
    case 'trial_started': return ['A commencé un essai de ', ''];
    case 'trial_converted': return ['Est passé de l\'essai à l\'abonnement payant pour ', ''];
    case 'trial_cancelled': return ['A annulé son essai de ', ''];
    case 'trial_reactivated': return ['A réactivé son essai de ', ''];
    case 'trial_expired': return ['Essai expiré sans paiement pour ', ''];
    case 'intro_started': return ['A commencé l\'offre de lancement de ', ''];
    case 'intro_converted': return ['Est passé au plein tarif pour ', ''];
    case 'new_subscription': return ['A commencé un abonnement à ', ''];
    case 'renewal': return ['A renouvelé ', ''];
    case 'resubscribe': return ['S\'est réabonné à ', ''];
    case 'subscription_cancelled': return ['A annulé ', ''];
    case 'subscription_reactivated': return ['A réactivé le renouvellement de ', ''];
    case 'subscription_expired': return ['Abonnement expiré : ', ''];
    case 'product_change': return ['Est passé à ', ''];
    case 'billing_issue': return ['Problème de paiement sur ', ''];
    case 'grace_period': return ['Est entré en période de grâce pour ', ''];
    case 'billing_recovered': return ['Paiement récupéré pour ', ''];
    case 'refund': return ['A été remboursé de ', ''];
    case 'refund_reversed': return ['Remboursement annulé pour ', ''];
    case 'one_time_purchase': return ['A acheté ', ''];
    case 'offer_redeemed': return ['A utilisé une offre sur ', ''];
    case 'test': return ['Notification de test d\'Apple', ''];
    default: return ['Événement sur ', ''];
  }
}

// Sous-titre de chaque interrupteur, comme Dodo Payments (« Notifies when a payment attempt fails. »).
export function kindHelp(kind: string): string {
  switch (kind) {
    case 'new_subscription': return 'Quand un client s\'abonne directement, sans essai gratuit.';
    case 'renewal': return 'Quand un abonnement payant se renouvelle.';
    case 'resubscribe': return 'Quand un ancien abonné revient après l\'expiration de son abonnement.';
    case 'subscription_cancelled': return 'Quand un abonné coupe le renouvellement automatique.';
    case 'subscription_reactivated': return 'Quand un abonné rallume le renouvellement automatique.';
    case 'subscription_expired': return 'Quand un abonnement prend fin, avec la raison donnée par Apple.';
    case 'product_change': return 'Quand un abonné change de formule (mensuel, annuel…).';
    case 'trial_started': return 'Quand un client commence un essai gratuit.';
    case 'trial_converted': return 'Quand un essai gratuit devient un premier paiement.';
    case 'trial_cancelled': return 'Quand un client coupe le renouvellement pendant son essai.';
    case 'trial_reactivated': return 'Quand un client rallume le renouvellement pendant son essai.';
    case 'trial_expired': return 'Quand un essai se termine sans paiement.';
    case 'intro_started': return 'Quand un client commence une offre de lancement payante.';
    case 'intro_converted': return 'Quand une offre de lancement passe au plein tarif.';
    case 'billing_issue': return 'Quand Apple n\'arrive pas à prélever un renouvellement.';
    case 'grace_period': return 'Quand un abonné garde l\'accès pendant qu\'Apple retente le paiement.';
    case 'billing_recovered': return 'Quand Apple réussit à prélever après un échec.';
    case 'refund': return 'Quand Apple rembourse un achat (montant négatif).';
    case 'refund_reversed': return 'Quand Apple annule un remboursement.';
    case 'one_time_purchase': return 'Quand un client fait un achat intégré non renouvelable.';
    case 'offer_redeemed': return 'Quand un client utilise un code d\'offre ou une offre promotionnelle.';
    case 'test': return 'Quand tu demandes à Apple une notification de test.';
    default: return '';
  }
}

// Raisons d'expiration d'Apple, dites comme RevenueCat (« Cancelled due to a billing error »…).
export function expirationReason(subtype: string): string {
  switch (subtype) {
    case 'VOLUNTARY': return 'résilié par le client';
    case 'BILLING_RETRY': return 'échec de paiement';
    case 'PRICE_INCREASE': return 'hausse de prix refusée';
    case 'PRODUCT_NOT_FOR_SALE': return 'produit retiré de la vente';
    default: return '';
  }
}

// ── Notifications V2 d'Apple → type d'alerte ───────────────────────────────────
// Table de la doc Apple « Handle use cases for In-App Purchase life-cycle events ».
// L'essai se reconnaît à `offerDiscountType = FREE_TRIAL` sur la transaction.
// L'essai converti (règle RevenueCat) : DID_RENEW dont la période précédente était un essai.
// `previousOffer` = offre de la transaction précédente connue pour le même abonnement ;
// à défaut, la période payée en cours est plus longue que le temps écoulé depuis l'achat
// d'origine : il n'y a donc pas eu de période payée avant, c'était un essai ou une offre.
export type AppleTx = {
  productId?: string; price?: number; currency?: string; storefront?: string; offerType?: number;
  offerDiscountType?: string; offerIdentifier?: string; transactionId?: string; originalTransactionId?: string;
  purchaseDate?: number; originalPurchaseDate?: number; expiresDate?: number; signedDate?: number; environment?: string;
  revocationDate?: number; revocationReason?: number; type?: string;
};
export type AppleRenewal = { autoRenewProductId?: string; productId?: string; autoRenewStatus?: number; offerDiscountType?: string };

export function classifyNotification(
  type: string, subtype: string, tx: AppleTx | null, previousOffer?: string | null,
): AlertKind | null {
  const trial = tx?.offerDiscountType === 'FREE_TRIAL';
  const paidIntro = tx?.offerType === 1 && (tx?.offerDiscountType === 'PAY_AS_YOU_GO' || tx?.offerDiscountType === 'PAY_UP_FRONT');
  switch (type) {
    case 'TEST': return 'test';
    case 'SUBSCRIBED':
      if (subtype === 'RESUBSCRIBE') return 'resubscribe';
      return trial ? 'trial_started' : paidIntro ? 'intro_started' : 'new_subscription';
    case 'DID_RENEW': {
      if (subtype === 'BILLING_RECOVERY') return 'billing_recovered';
      if (previousOffer === 'FREE_TRIAL') return 'trial_converted';
      if (previousOffer === 'PAY_AS_YOU_GO' || previousOffer === 'PAY_UP_FRONT') return 'intro_converted';
      if (previousOffer == null && tx?.purchaseDate && tx?.originalPurchaseDate && tx?.expiresDate) {
        const elapsed = tx.purchaseDate - tx.originalPurchaseDate;
        const period = tx.expiresDate - tx.purchaseDate;
        if (elapsed > 0 && elapsed < period * 0.9) return 'trial_converted';
      }
      return 'renewal';
    }
    case 'DID_CHANGE_RENEWAL_STATUS':
      if (subtype === 'AUTO_RENEW_DISABLED') return trial ? 'trial_cancelled' : 'subscription_cancelled';
      if (subtype === 'AUTO_RENEW_ENABLED') return trial ? 'trial_reactivated' : 'subscription_reactivated';
      return null;
    case 'EXPIRED': return trial ? 'trial_expired' : 'subscription_expired';
    case 'DID_CHANGE_RENEWAL_PREF': return 'product_change';
    case 'DID_FAIL_TO_RENEW': return subtype === 'GRACE_PERIOD' ? 'grace_period' : 'billing_issue';
    case 'REFUND': return 'refund';
    case 'REFUND_REVERSED': return 'refund_reversed';
    case 'ONE_TIME_CHARGE': return 'one_time_purchase';
    case 'OFFER_REDEEMED': return 'offer_redeemed';
    // Pas d'alerte (aucun des 9 types Slack de RevenueCat ne les envoie) : CONSUMPTION_REQUEST,
    // RENEWAL_EXTENDED, RENEWAL_EXTENSION, PRICE_INCREASE, REFUND_DECLINED, REVOKE, GRACE_PERIOD_EXPIRED…
    default: return null;
  }
}

// ── Rapports quotidiens d'Apple (SUBSCRIPTION_EVENT) → type d'alerte ────────────
// Ce sont les événements que lit déjà Analytics (asc-proxy get-subscriptions), même tri.
export function classifyReportEvent(event: string, offerType: string): AlertKind | null {
  const e = (event || '').trim().toLowerCase();
  const freeTrial = /free trial/i.test(offerType || '');
  if (e === 'start introductory offer' || e === 'start free trial') return freeTrial || e === 'start free trial' ? 'trial_started' : 'intro_started';
  if (e === 'paid subscription from introductory offer') return freeTrial || !offerType ? 'trial_converted' : 'intro_converted';
  if (e === 'subscribe') return 'new_subscription';
  if (e === 'renew') return 'renewal';
  if (e === 'renewal from billing retry') return 'billing_recovered';
  if (e === 'cancel') return freeTrial ? 'trial_cancelled' : 'subscription_cancelled';
  if (e === 'canceled from billing retry' || e === 'cancelled from billing retry') return 'subscription_expired';
  if (e.startsWith('billing retry')) return 'billing_issue';
  if (e.startsWith('grace period')) return 'grace_period';
  if (e === 'start offer code' || e === 'start promotional offer') return 'offer_redeemed';
  if (e.startsWith('refund')) return 'refund';
  if (e === 'upgrade' || e === 'downgrade' || e === 'crossgrade') return 'product_change';
  if (e === 'reactivate') return 'subscription_reactivated';
  return null;
}

// Ligne du fil tirée des rapports quotidiens d'Apple (route /api/alerts/report-events).
export type ReportEvent = {
  id: string; kind: AlertKind; appleEvent: string; date: string; country: string; product: string;
  offerType: string; quantity: number; provisional: boolean;
};

// ── Destinations ───────────────────────────────────────────────────────────────
export type Channel = 'in_app' | 'email' | 'slack' | 'discord' | 'webhook' | 'push';

// Onglets de canal (Dodo Payments : Email / In-App / Push Notifications), plus Slack, Discord
// et webhook (RevenueCat, Superwall, Appfigures, AppFollow).
export const CHANNELS: { id: Channel; label: string; short: string }[] = [
  { id: 'in_app', label: 'Dans Appolyn', short: 'Cloche' },
  { id: 'slack', label: 'Slack', short: 'Slack' },
  { id: 'discord', label: 'Discord', short: 'Discord' },
  { id: 'email', label: 'E-mail', short: 'E-mail' },
  { id: 'push', label: 'Push navigateur', short: 'Push' },
  { id: 'webhook', label: 'Webhook', short: 'Webhook' },
];

export const MAX_DESTINATIONS = 10; // Dodo Payments

export type DestinationRow = {
  id: string; user_id: string; channel: Channel; name: string; target: string; auth_header: string;
  push_subscription: { endpoint: string; keys: { p256dh: string; auth: string } } | null;
  app_id: string | null; environment: 'production' | 'both'; events: string[]; cadence: 'realtime' | 'daily';
  digests: string[]; enabled: boolean; created_at: string; updated_at: string;
};

// Contrôle de l'adresse d'une destination (aussi refait côté serveur avant chaque envoi).
// Slack et Discord : uniquement leurs domaines de webhooks. Webhook : https. En local (dev),
// http://127.0.0.1 ou localhost est accepté pour tester avec un récepteur local.
export function checkTarget(channel: Channel, value: string, allowLocal = false): string | null {
  const v = (value || '').trim();
  if (channel === 'in_app' || channel === 'push') return null;
  if (channel === 'email') {
    const list = v.split(',').map((s) => s.trim()).filter(Boolean);
    if (list.length === 0) return 'Ajoute au moins une adresse e-mail.';
    if (list.some((a) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a))) return 'Une adresse e-mail n\'est pas valide.';
    return null;
  }
  let u: URL;
  try { u = new URL(v); } catch { return 'Colle une adresse complète, qui commence par https://'; }
  const local = allowLocal && u.protocol === 'http:' && (u.hostname === '127.0.0.1' || u.hostname === 'localhost');
  if (local) return null;
  if (u.protocol !== 'https:') return 'L\'adresse doit commencer par https://';
  if (channel === 'slack' && u.hostname !== 'hooks.slack.com') return 'Une URL de webhook Slack commence par https://hooks.slack.com/services/';
  if (channel === 'discord' && !(/^(discord|discordapp)\.com$/.test(u.hostname) && u.pathname.startsWith('/api/webhooks/'))) {
    return 'Une URL de webhook Discord commence par https://discord.com/api/webhooks/';
  }
  if (channel === 'webhook' && /^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(u.hostname)) return 'Adresse interne refusée.';
  return null;
}

// Une destination reçoit-elle cet événement ? (app, environnement, type, activée)
export function wants(d: Pick<DestinationRow, 'enabled' | 'app_id' | 'environment' | 'events'>, ev: { appId: string; environment: string; kind: string; test?: boolean }): boolean {
  if (!d.enabled) return false;
  if (ev.test) return true;
  if (d.app_id && d.app_id !== ev.appId) return false;
  if (d.environment === 'production' && /sandbox/i.test(ev.environment)) return false;
  return d.events.includes(ev.kind);
}
