// Textes des alertes, par canal. Copiés de (autopilote/specs/alertes.md §2.5) :
// - alerte courte : Stripe, app mobile (« New payment / You received a payment of $12 from Jenny Rosen. »).
//   Apple ne donne pas le nom du client : le pays et son drapeau prennent sa place (RevenueCat Mobile 1.12.8) ;
// - message Slack / Discord : structure de Superwall (emoji + libellé, filet, 💵 📦 🌍 🏪 🔗, 🧪 en sandbox,
//   montant négatif pour un remboursement), champs « Produit » et « Revenu » et texte de repli de RevenueCat ;
// - webhook : corps de RevenueCat (`api_version`, `event` avec `type`, `product_id`, `price`, `country_code`…) ;
// - e-mail d'essai : Dodo Payments (prix et période, fin de l'essai, « Payé aujourd'hui : Gratuit ») ;
//   pied « Pour gérer tes alertes » : RevenueCat (« To manage your delivery settings, click here »).
// Fichier partagé navigateur / serveur.

import { kindInfo, sentence } from './catalog';
import { countryName, flagEmoji } from '../countries-fr';

export type AlertEvent = {
  id?: string;
  kind: string;
  appId: string;
  appName: string;
  productId: string;
  price: number | null;      // en unités de la devise (Apple envoie prix × 1000)
  currency: string;
  country: string;           // code à 2 ou 3 lettres
  environment: string;       // 'Production' | 'Sandbox'
  transactionId: string;
  originalTransactionId: string;
  occurredAt: string;        // ISO
  expiresAt?: string | null;
  offerDiscountType?: string;
  offerType?: number | null;
  fromProduct?: string;
  toProduct?: string;
  reason?: string;
  test?: boolean;            // alerte de test envoyée depuis Appolyn (Shopify « Send test notification »)
  href?: string;             // fiche de l'événement dans Appolyn
};

export function money(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: currency || 'EUR' }).format(amount);
  } catch {
    return `${amount.toFixed(2).replace('.', ',')} ${currency}`;
  }
}

// « 29,99 € », « Gratuit » pour un essai, « -29,99 € » pour un remboursement, null si inconnu.
export function amountLabel(ev: Pick<AlertEvent, 'kind' | 'price' | 'currency' | 'offerDiscountType'>): string | null {
  if (ev.kind === 'trial_started' || ev.offerDiscountType === 'FREE_TRIAL') return 'Gratuit';
  if (ev.price == null) return null;
  const v = ev.kind === 'refund' ? -Math.abs(ev.price) : ev.price;
  return money(v, ev.currency);
}

export function place(country: string): string {
  if (!country) return '';
  return `${flagEmoji(country)} ${countryName(country)}`;
}

const isSandbox = (ev: Pick<AlertEvent, 'environment'>) => /sandbox/i.test(ev.environment);

// A. Alerte courte (cloche, push, aperçu). Titre + une phrase, comme Stripe.
export function shortAlert(ev: AlertEvent): { title: string; body: string } {
  const info = kindInfo(ev.kind);
  const amount = amountLabel(ev);
  const where = place(ev.country);
  const prefix = ev.test || isSandbox(ev) ? '🧪 ' : '';
  if (info.payment && amount && amount !== 'Gratuit') {
    return {
      title: `${prefix}Nouveau paiement`,
      body: `Tu as reçu un paiement de ${amount}${where ? ` · ${where}` : ''}. ${info.label}, ${ev.appName}.`,
    };
  }
  const s = sentence(ev.kind, ev.productId, { from: ev.fromProduct, to: ev.toProduct, reason: ev.reason });
  return {
    title: `${prefix}${info.label}`,
    body: `${s}${amount && amount !== 'Gratuit' ? ` (${amount})` : ''}${where ? ` · ${where}` : ''}.`,
  };
}

// Lignes du message Slack / Discord (Superwall), sans la ligne 👤 : Apple ne donne aucun identifiant lisible.
function detailLines(ev: AlertEvent): string[] {
  const amount = amountLabel(ev);
  const lines: string[] = [];
  if (amount) lines.push(`💵 ${amount}`);
  if (ev.productId) lines.push(`📦 ${ev.productId}`);
  if (ev.country) lines.push(`🌍 ${countryName(ev.country)}`);
  lines.push('🏪 App Store');
  if (ev.transactionId) lines.push(`🔗 Transaction : ${ev.transactionId}`);
  return lines;
}

function header(ev: AlertEvent): string {
  const info = kindInfo(ev.kind);
  return `${ev.test || isSandbox(ev) ? '🧪 ' : ''}${info.emoji} ${info.label} · ${ev.appName}`;
}

// Couleur de la barre : vert positif, rouge négatif, gris neutre (Superwall, RevenueCat).
const COLORS = { positive: '#059669', negative: '#e11d48', neutral: '#6b7280' } as const;

export function slackMessage(ev: AlertEvent): Record<string, unknown> {
  const info = kindInfo(ev.kind);
  const fallback = sentence(ev.kind, ev.productId, { from: ev.fromProduct, to: ev.toProduct, reason: ev.reason });
  const body = ['━━━━━━━━━━━━━━━━━━━━━', ...detailLines(ev)].join('\n');
  return {
    text: `${header(ev)} : ${fallback}`,
    attachments: [{
      color: COLORS[info.tone],
      blocks: [
        { type: 'section', text: { type: 'mrkdwn', text: `*${header(ev)}*\n${fallback}` } },
        { type: 'section', text: { type: 'mrkdwn', text: body } },
        ...(ev.href ? [{ type: 'context', elements: [{ type: 'mrkdwn', text: `<${ev.href}|Voir dans Appolyn>` }] }] : []),
      ],
    }],
  };
}

export function discordMessage(ev: AlertEvent): Record<string, unknown> {
  const info = kindInfo(ev.kind);
  const fallback = sentence(ev.kind, ev.productId, { from: ev.fromProduct, to: ev.toProduct, reason: ev.reason });
  return {
    username: 'Appolyn',
    content: '',
    embeds: [{
      title: header(ev),
      description: `${fallback}\n━━━━━━━━━━━━━━━━━━━━━\n${detailLines(ev).join('\n')}`,
      color: parseInt(COLORS[info.tone].slice(1), 16),
      timestamp: ev.occurredAt,
      ...(ev.href ? { url: ev.href } : {}),
    }],
  };
}

// Corps du webhook générique : forme RevenueCat (event-types-and-fields), avec notre type en plus.
const RC_TYPE: Record<string, string> = {
  new_subscription: 'INITIAL_PURCHASE', trial_started: 'INITIAL_PURCHASE', intro_started: 'INITIAL_PURCHASE',
  renewal: 'RENEWAL', trial_converted: 'RENEWAL', intro_converted: 'RENEWAL', resubscribe: 'RENEWAL', billing_recovered: 'RENEWAL',
  subscription_cancelled: 'CANCELLATION', trial_cancelled: 'CANCELLATION', refund: 'CANCELLATION',
  subscription_reactivated: 'UNCANCELLATION', trial_reactivated: 'UNCANCELLATION',
  subscription_expired: 'EXPIRATION', trial_expired: 'EXPIRATION',
  billing_issue: 'BILLING_ISSUE', grace_period: 'BILLING_ISSUE', product_change: 'PRODUCT_CHANGE',
  one_time_purchase: 'NON_RENEWING_PURCHASE', refund_reversed: 'REFUND_REVERSED', offer_redeemed: 'OFFER_REDEEMED', test: 'TEST',
};

export function webhookBody(ev: AlertEvent): Record<string, unknown> {
  const trialKinds = ['trial_started', 'trial_cancelled', 'trial_reactivated', 'trial_expired'];
  return {
    api_version: '1.0',
    event: {
      type: RC_TYPE[ev.kind] ?? 'OTHER',
      appolyn_type: ev.kind,
      appolyn_label: kindInfo(ev.kind).label,
      id: ev.id ?? null,
      app_id: ev.appId,
      app_name: ev.appName,
      event_timestamp_ms: Date.parse(ev.occurredAt) || Date.now(),
      product_id: ev.productId,
      period_type: trialKinds.includes(ev.kind) ? 'TRIAL' : ev.kind.startsWith('intro_') ? 'INTRO' : 'NORMAL',
      is_trial_conversion: ev.kind === 'trial_converted',
      expiration_at_ms: ev.expiresAt ? Date.parse(ev.expiresAt) : null,
      environment: isSandbox(ev) ? 'SANDBOX' : 'PRODUCTION',
      store: 'APP_STORE',
      price: ev.price == null ? null : ev.kind === 'refund' ? -Math.abs(ev.price) : ev.price,
      currency: ev.currency || null,
      country_code: ev.country ? ev.country.toUpperCase() : null,
      transaction_id: ev.transactionId || null,
      original_transaction_id: ev.originalTransactionId || null,
      cancel_reason: ev.reason || null,
      test: !!ev.test,
    },
  };
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

export function emailMessage(ev: AlertEvent, manageUrl: string): { subject: string; text: string; html: string } {
  const a = shortAlert(ev);
  const info = kindInfo(ev.kind);
  const amount = amountLabel(ev);
  const rows: [string, string][] = [
    ['Événement', info.label],
    ['App', ev.appName],
    ['Produit', ev.productId || '-'],
    ['Montant', amount ?? '-'],
    ['Pays', ev.country ? place(ev.country) : '-'],
    ['Store', 'App Store'],
    ['Date', new Date(ev.occurredAt).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'medium', timeStyle: 'short' }) + ' (Paris)'],
  ];
  // Essai : date de fin et « Payé aujourd'hui : Gratuit » (Dodo Payments, e-mail « Subscription Started »).
  if (ev.kind === 'trial_started') {
    if (ev.expiresAt) rows.push(['Fin de l\'essai', new Date(ev.expiresAt).toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' })]);
    rows.push(['Payé aujourd\'hui', 'Gratuit']);
  }
  if (ev.transactionId) rows.push(['Transaction', ev.transactionId]);
  const text = [`${a.title}`, a.body, '', ...rows.map(([k, v]) => `${k} : ${v}`), '', `Pour gérer tes alertes : ${manageUrl}`].join('\n');
  const html = `<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:520px;margin:0 auto;color:#111">
<p style="font-size:12px;color:#6b7280;margin:0 0 12px">Alertes Appolyn</p>
<h1 style="font-size:20px;margin:0 0 6px">${esc(a.title)}</h1>
<p style="font-size:14px;margin:0 0 16px;color:#374151">${esc(a.body)}</p>
<table style="width:100%;border-collapse:collapse;font-size:13px">${rows.map(([k, v]) => `<tr><td style="padding:6px 0;color:#6b7280;border-top:1px solid #eee">${esc(k)}</td><td style="padding:6px 0;text-align:right;border-top:1px solid #eee">${esc(v)}</td></tr>`).join('')}</table>
<p style="font-size:12px;color:#6b7280;margin-top:20px">Pour gérer tes alertes, <a href="${esc(manageUrl)}">clique ici</a>.</p>
</div>`;
  return { subject: `${a.title} · ${ev.appName}`, text, html };
}

// Alerte de test (Shopify « Send test notification » : données fictives, marquées 🧪).
export function testEvent(appId: string, appName: string, href?: string): AlertEvent {
  return {
    kind: 'trial_converted', appId, appName, productId: 'exemple.annuel', price: 29.99, currency: 'EUR', country: 'FR',
    environment: 'Sandbox', transactionId: '2000000000000000', originalTransactionId: '2000000000000000',
    occurredAt: new Date().toISOString(), test: true, href,
  };
}
