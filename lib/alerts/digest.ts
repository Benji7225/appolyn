// Résumé quotidien, hebdomadaire, mensuel : périodes et textes. Copié de (autopilote/specs/alertes.md §2.6) :
// - rythme : Adapty (quotidien, hebdo le lundi, mensuel le 1er ; chaque chiffre comparé à la période
//   précédente ; un rapport par app) ; envoi quand Apple a publié ses rapports : Appfigures ;
// - version courte : Stripe (« Daily summary / Roastery (July 15) / Yesterday's revenue: $3,672 /
//   Customers created: 120 ») → « Résumé du jour / Vision (11 déc.) / Revenus d'hier : … / Nouveaux clients : … » ;
// - e-mail : RevenueCat (Weekly Performance Summary : titre « for the week of Dec 03 to Dec 09 »,
//   cartes Revenue (+1.2%), MRR « As of », New Trials, Active Subscriptions, donnée vide « - ») ;
// - Slack / Discord : lignes à emoji de Superwall.
// Fichier partagé navigateur / serveur, sans accès réseau.
import { kindInfo } from './catalog';
import { amountLabel, money, place, shortAlert, webhookBody, type AlertEvent } from './messages';

export type DigestKind = 'daily' | 'weekly' | 'monthly';
export const DIGEST_KINDS: DigestKind[] = ['daily', 'weekly', 'monthly'];

export type Period = { kind: DigestKind; from: string; to: string; key: string };

export type DigestFigures = {
  appId: string;
  appName: string;
  currency: string;
  revenue: number | null;
  revenuePrev: number | null;
  mrr: number | null;
  mrrPrev: number | null;
  activeSubs: number | null;
  activeSubsPrev: number | null;
  trials: number | null;
  trialsPrev: number | null;
  conversions: number | null;
  conversionsPrev: number | null;
  newCustomers: number | null;  // essais commencés + abonnements directs (Stripe « Customers created »)
  snapshotDate: string | null;  // jour du dernier rapport d'abonnements d'Apple (MRR, abonnés)
  error: string;
};

const addDays = (day: string, n: number) => { const d = new Date(`${day}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

// Date du jour à Paris (AAAA-MM-JJ).
export function parisDay(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

// Résumés dus aujourd'hui (Adapty : hebdo le lundi, mensuel le 1er). Tous couvrent des jours finis.
export function duePeriods(today: string, wanted: string[]): Period[] {
  const out: Period[] = [];
  const yesterday = addDays(today, -1);
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay(); // 1 = lundi
  if (wanted.includes('daily')) out.push(periodFor('daily', today));
  if (wanted.includes('weekly') && weekday === 1) out.push(periodFor('weekly', today));
  if (wanted.includes('monthly') && today.endsWith('-01')) out.push(periodFor('monthly', today));
  return out.filter((p) => p.to === yesterday);
}

export function periodFor(kind: DigestKind, today: string): Period {
  const to = addDays(today, -1);
  let from = to;
  if (kind === 'weekly') from = addDays(today, -7);
  if (kind === 'monthly') from = `${to.slice(0, 7)}-01`;
  return { kind, from, to, key: `${kind}:${from}..${to}` };
}

const dm = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;
const dmy = (day: string) => `${dm(day)}/${day.slice(0, 4)}`;
const shortDay = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const monthName = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

// Titre RevenueCat : « Résumé du 11/12/2026 », « Résumé de la semaine du 07/12 au 13/12 ».
export function digestTitle(p: Period): string {
  if (p.kind === 'daily') return `Résumé du ${dmy(p.to)}`;
  if (p.kind === 'weekly') return `Résumé de la semaine du ${dm(p.from)} au ${dm(p.to)}`;
  return `Résumé de ${monthName(p.from)}`;
}

const spanLabel = (p: Period) => (p.kind === 'daily' ? 'hier' : p.kind === 'weekly' ? 'la semaine dernière' : 'le mois dernier');

// « (+1,2 %) » à la RevenueCat, rien si la période précédente est vide.
export function change(cur: number | null, prev: number | null): string {
  if (cur == null || prev == null || prev === 0) return '';
  const pct = Math.round(((cur - prev) / Math.abs(prev)) * 1000) / 10;
  return ` (${pct > 0 ? '+' : ''}${pct.toLocaleString('fr-FR')} %)`;
}

const n = (v: number | null) => (v == null ? '-' : v.toLocaleString('fr-FR'));
const m = (v: number | null, cur: string) => (v == null ? '-' : money(v, cur));

export type DigestCard = { label: string; value: string; change: string; hint: string };

// Cartes dans l'ordre de RevenueCat : Revenus, MRR, Nouveaux essais, Abonnements actifs, puis essais convertis.
export function digestCards(f: DigestFigures, p: Period): DigestCard[] {
  const asOf = f.snapshotDate ? `Au ${dm(f.snapshotDate)}` : 'Rapport d\'Apple pas encore publié';
  return [
    { label: 'Revenus', value: m(f.revenue, f.currency), change: change(f.revenue, f.revenuePrev), hint: `Générés ${spanLabel(p)}` },
    { label: 'MRR', value: m(f.mrr, f.currency), change: change(f.mrr, f.mrrPrev), hint: asOf },
    { label: 'Nouveaux essais', value: n(f.trials), change: change(f.trials, f.trialsPrev), hint: `Commencés ${spanLabel(p)}` },
    { label: 'Abonnements actifs', value: n(f.activeSubs), change: change(f.activeSubs, f.activeSubsPrev), hint: asOf },
    { label: 'Essais convertis', value: n(f.conversions), change: change(f.conversions, f.conversionsPrev), hint: `Premier paiement ${spanLabel(p)}` },
  ];
}

// Version courte (cloche, push) : Stripe.
export function digestShort(f: DigestFigures, p: Period): { title: string; body: string } {
  const title = p.kind === 'daily' ? 'Résumé du jour' : p.kind === 'weekly' ? 'Résumé de la semaine' : 'Résumé du mois';
  const when = p.kind === 'daily' ? shortDay(p.to) : p.kind === 'weekly' ? `${dm(p.from)} au ${dm(p.to)}` : monthName(p.from);
  const rev = p.kind === 'daily' ? 'Revenus d\'hier' : p.kind === 'weekly' ? 'Revenus de la semaine' : 'Revenus du mois';
  return { title, body: `${f.appName} (${when}) · ${rev} : ${m(f.revenue, f.currency)} · Nouveaux clients : ${n(f.newCustomers)}` };
}

const EMOJI: Record<string, string> = { Revenus: '💵', MRR: '📈', 'Nouveaux essais': '🤩', 'Abonnements actifs': '👥', 'Essais convertis': '💰' };

export function digestSlack(f: DigestFigures, p: Period, href: string): Record<string, unknown> {
  const cards = digestCards(f, p);
  const lines = cards.map((c) => `${EMOJI[c.label]} *${c.label}* : ${c.value}${c.change}  _${c.hint}_`);
  return {
    text: `📊 ${digestTitle(p)} · ${f.appName}`,
    blocks: [
      { type: 'section', text: { type: 'mrkdwn', text: `*📊 ${digestTitle(p)} · ${f.appName}*` } },
      { type: 'section', text: { type: 'mrkdwn', text: lines.join('\n') } },
      { type: 'context', elements: [{ type: 'mrkdwn', text: `Rapports d'Apple · <${href}|Voir dans Appolyn>` }] },
    ],
  };
}

export function digestDiscord(f: DigestFigures, p: Period, href: string): Record<string, unknown> {
  const cards = digestCards(f, p);
  return {
    username: 'Appolyn',
    content: '',
    embeds: [{
      title: `📊 ${digestTitle(p)} · ${f.appName}`,
      url: href,
      color: 0x6b7280,
      fields: cards.map((c) => ({ name: `${EMOJI[c.label]} ${c.label}`, value: `${c.value}${c.change}\n${c.hint}`, inline: true })),
      footer: { text: 'Rapports d\'Apple' },
    }],
  };
}

// Webhook : même enveloppe que les alertes (forme RevenueCat), type propre au résumé.
export function digestWebhook(f: DigestFigures, p: Period): Record<string, unknown> {
  return {
    api_version: '1.0',
    event: {
      type: 'APPOLYN_SUMMARY', period: p.kind, from: p.from, to: p.to, app_id: f.appId, app_name: f.appName,
      currency: f.currency, revenue: f.revenue, revenue_previous: f.revenuePrev, mrr: f.mrr, active_subscriptions: f.activeSubs,
      new_trials: f.trials, trial_conversions: f.conversions, new_customers: f.newCustomers, as_of: f.snapshotDate,
    },
  };
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

export function digestEmail(f: DigestFigures, p: Period, href: string, manageUrl: string): { subject: string; text: string; html: string } {
  const title = digestTitle(p);
  const cards = digestCards(f, p);
  const text = [
    `${title} · ${f.appName}`, '',
    ...cards.map((c) => `${c.label} : ${c.value}${c.change} (${c.hint})`),
    '', `Voir dans Appolyn : ${href}`, `Pour gérer tes alertes : ${manageUrl}`,
  ].join('\n');
  const cell = (c: DigestCard) => `<td style="width:50%;padding:6px;vertical-align:top"><div style="border:1px solid #e5e7eb;border-radius:10px;padding:12px">
<p style="margin:0;font-size:12px;color:#6b7280">${esc(c.label)}</p>
<p style="margin:4px 0 2px;font-size:20px;font-weight:600">${esc(c.value)}<span style="font-size:12px;font-weight:400;color:${c.change.includes('-') ? '#e11d48' : '#059669'}">${esc(c.change)}</span></p>
<p style="margin:0;font-size:11px;color:#9ca3af">${esc(c.hint)}</p></div></td>`;
  const rows: string[] = [];
  for (let i = 0; i < cards.length; i += 2) rows.push(`<tr>${cell(cards[i])}${cards[i + 1] ? cell(cards[i + 1]) : '<td></td>'}</tr>`);
  const html = `<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:560px;margin:0 auto;color:#111">
<p style="font-size:12px;color:#6b7280;margin:0 0 4px">Alertes Appolyn · ${esc(f.appName)}</p>
<h1 style="font-size:20px;margin:0 0 12px">${esc(title)}</h1>
<table style="width:100%;border-collapse:collapse">${rows.join('')}</table>
<p style="font-size:13px;margin:16px 0 0"><a href="${esc(href)}">Voir dans Appolyn</a></p>
<p style="font-size:12px;color:#6b7280;margin-top:20px">Chiffres tirés des rapports d'Apple. Pour gérer tes alertes, <a href="${esc(manageUrl)}">clique ici</a>.</p>
</div>`;
  return { subject: `${title} · ${f.appName}`, text, html };
}

// ── Alertes groupées une fois par jour (rythme « Une fois par jour » d'AppFollow, « Daily » d'Appfigures) ──
// Les événements de la veille, en une seule alerte : une ligne par événement, comme le fil.

function eventLine(ev: AlertEvent): string {
  const info = kindInfo(ev.kind);
  const amount = amountLabel(ev);
  return [`${info.emoji} ${info.label}`, amount, ev.country ? place(ev.country) : '', ev.appName].filter(Boolean).join(' · ');
}

export function batchTitle(day: string): string {
  return `Alertes du ${dmy(day)}`;
}

export function batchShort(events: AlertEvent[], day: string): { title: string; body: string } {
  if (events.length === 1) return shortAlert(events[0]);
  const paid = events.filter((e) => kindInfo(e.kind).payment && amountLabel(e) && amountLabel(e) !== 'Gratuit').length;
  return { title: batchTitle(day), body: `${events.length} événements${paid ? `, dont ${paid} paiement${paid > 1 ? 's' : ''}` : ''}. ${events.slice(0, 3).map((e) => kindInfo(e.kind).label).join(', ')}${events.length > 3 ? '…' : '.'}` };
}

export function batchSlack(events: AlertEvent[], day: string, href: string): Record<string, unknown> {
  const lines = events.slice(0, 40).map(eventLine);
  if (events.length > 40) lines.push(`… et ${events.length - 40} autres`);
  return {
    text: `🔔 ${batchTitle(day)} : ${events.length} événement${events.length > 1 ? 's' : ''}`,
    blocks: [
      { type: 'section', text: { type: 'mrkdwn', text: `*🔔 ${batchTitle(day)}*` } },
      { type: 'section', text: { type: 'mrkdwn', text: lines.join('\n') } },
      { type: 'context', elements: [{ type: 'mrkdwn', text: `<${href}|Voir dans Appolyn>` }] },
    ],
  };
}

export function batchDiscord(events: AlertEvent[], day: string, href: string): Record<string, unknown> {
  const lines = events.slice(0, 40).map(eventLine);
  if (events.length > 40) lines.push(`… et ${events.length - 40} autres`);
  return { username: 'Appolyn', content: '', embeds: [{ title: `🔔 ${batchTitle(day)}`, url: href, description: lines.join('\n'), color: 0x6b7280 }] };
}

export function batchWebhook(events: AlertEvent[], day: string): Record<string, unknown> {
  return { api_version: '1.0', type: 'APPOLYN_DAILY_BATCH', day, events: events.map((e) => webhookBody(e).event) };
}

export function batchEmail(events: AlertEvent[], day: string, href: string, manageUrl: string): { subject: string; text: string; html: string } {
  const title = batchTitle(day);
  const lines = events.map(eventLine);
  const text = [title, '', ...lines, '', `Voir dans Appolyn : ${href}`, `Pour gérer tes alertes : ${manageUrl}`].join('\n');
  const html = `<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:560px;margin:0 auto;color:#111">
<p style="font-size:12px;color:#6b7280;margin:0 0 4px">Alertes Appolyn</p>
<h1 style="font-size:20px;margin:0 0 12px">${esc(title)}</h1>
<table style="width:100%;border-collapse:collapse;font-size:13px">${lines.map((l) => `<tr><td style="padding:6px 0;border-top:1px solid #eee">${esc(l)}</td></tr>`).join('')}</table>
<p style="font-size:13px;margin:16px 0 0"><a href="${esc(href)}">Voir dans Appolyn</a></p>
<p style="font-size:12px;color:#6b7280;margin-top:20px">Pour gérer tes alertes, <a href="${esc(manageUrl)}">clique ici</a>.</p>
</div>`;
  return { subject: `${title} · ${events.length} événement${events.length > 1 ? 's' : ''}`, text, html };
}
