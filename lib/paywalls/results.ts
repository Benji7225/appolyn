// Résultats des paywalls, copiés du tableau « Results » de Superwall (étude : autopilote/specs/paywalls-utilisateurs.md §2.1).
// Colonnes de Superwall, dans son ordre : Paywall, Users, Views, Conv's, Conv. Rate (barre d'intervalle à 95 %),
// Revenue, Proceeds Per User (ici revenu par utilisateur : on ne connaît pas la part d'Apple), Trial Starts,
// New Paid Sub's, Refunds, Refund Rate, Paid Users, Views Per User, Date Added, Paywall ID.
// - Conv. Rate = conversions ÷ utilisateurs (capture Superwall : 8 conv. sur 44 utilisateurs = 18,2 %).
// - Intervalle à 95 % : Wilson (Superwall : « a 95% Confidence Interval grounded in the frequentist approach »).
// - Une transaction appartient au paywall qui l'a présentée (Superwall) : `paywall_id` si le SDK l'envoie, sinon le
//   dernier paywall vu par le même utilisateur dans les 30 minutes avant l'achat (règle du contrat SDK, §3).
// Pur : la même logique sert la page Résultats, une campagne et une expérience.
import type { SdkEventRow } from '@/lib/customers/model';

export const ATTRIBUTION_WINDOW_MS = 30 * 60_000;
export const PW_EVENTS = ['paywall_view', 'paywall_purchase', 'trial_start', 'subscribe', 'renewal', 'purchase', 'refund'] as const;

export type ResultRow = {
  id: string;
  users: number;
  views: number;
  conversions: number;
  convRate: number;
  ci: [number, number];
  revenue: number;
  revenuePerUser: number | null;
  trialStarts: number;
  newPaid: number;
  refunds: number;
  refundRate: number | null;
  paidUsers: number;
  viewsPerUser: number;
  firstSeen: string | null;
  storeKitSeen: boolean;  // au moins une transaction StoreKit rattachée : colonnes d'essais et d'abonnés fiables
};

export type Results = {
  paywalls: ResultRow[];
  placements: ResultRow[];
  hasPlacements: boolean;
  currency: string | null;
  otherCurrencyPayments: number;
  totals: { views: number; conversions: number; convertedUsers: number; viewers: number };
  storeKitEvents: number;
};

const str = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
const isSandboxEnv = (v: unknown) => /sandbox|xcode/i.test(str(v));

// Wilson à 95 %.
export function wilson(k: number, n: number, z = 1.96): [number, number] {
  if (n <= 0) return [0, 0];
  const p = k / n;
  const den = 1 + (z * z) / n;
  const center = (p + (z * z) / (2 * n)) / den;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / den;
  return [Math.max(0, center - half), Math.min(1, center + half)];
}

// Utilisateurs de test : achat sandbox, TestFlight, Xcode, ou événement venu du simulateur.
export function sandboxClients(events: SdkEventRow[]): Set<string> {
  const out = new Set<string>();
  for (const e of events) {
    if (!e.client_id) continue;
    const ctx = (e.properties?._ctx ?? null) as Record<string, unknown> | null;
    if (isSandboxEnv(e.properties?.environment) || ctx?.is_simulator === true || ctx?.is_simulator === 'true') out.add(e.client_id);
  }
  return out;
}

type Acc = {
  users: Set<string>; views: number; converted: Set<string>; revenue: number; trialStarts: number; newPaid: number;
  refunds: number; paidUsers: Set<string>; firstSeen: string | null; storeKit: boolean; purchaseRevenue: number;
};
const acc = (): Acc => ({ users: new Set(), views: 0, converted: new Set(), revenue: 0, trialStarts: 0, newPaid: 0, refunds: 0, paidUsers: new Set(), firstSeen: null, storeKit: false, purchaseRevenue: 0 });

export function buildResults(events: SdkEventRow[], opts: { env: 'production' | 'sandbox'; sandbox: Set<string>; paywallFilter?: (id: string) => boolean }): Results {
  const evs = events.filter((e) => e.client_id && (opts.env === 'sandbox' ? opts.sandbox.has(e.client_id) : !opts.sandbox.has(e.client_id)))
    .sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0));
  // Devise principale : la plus fréquente des montants.
  const curCount: Record<string, number> = {};
  for (const e of evs) if (typeof e.value === 'number' && e.value > 0 && e.currency) curCount[e.currency.toUpperCase()] = (curCount[e.currency.toUpperCase()] ?? 0) + 1;
  const currency = Object.entries(curCount).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  let otherCurrencyPayments = 0;
  const money = (e: SdkEventRow): number => {
    if (!(typeof e.value === 'number' && e.value > 0) || !e.currency) return 0;
    if (e.currency.toUpperCase() !== currency) { otherCurrencyPayments++; return 0; }
    return e.value;
  };

  const byPw = new Map<string, Acc>();
  const byPl = new Map<string, Acc>();
  const get = (m: Map<string, Acc>, k: string) => m.get(k) ?? m.set(k, acc()).get(k)!;
  const lastView = new Map<string, { id: string; placement: string; at: number }>();
  const txOwner = new Map<string, { pw: string; pl: string }>();
  const trialOwner = new Map<string, { pw: string; pl: string; converted: boolean }>();
  let storeKitEvents = 0;
  let views = 0;
  let hasPlacements = false;

  for (const e of evs) {
    const cid = e.client_id!;
    const at = Date.parse(e.created_at);
    const p = e.properties ?? {};
    if (e.event === 'paywall_view') {
      const id = str(p.id).trim() || 'Paywall';
      if (opts.paywallFilter && !opts.paywallFilter(id)) continue;
      const pl = str(p.placement).trim();
      if (pl) hasPlacements = true;
      lastView.set(cid, { id, placement: pl, at });
      views++;
      for (const [m, k] of [[byPw, id], [byPl, pl]] as const) {
        if (!k) continue;
        const a = get(m, k); a.users.add(cid); a.views++; if (!a.firstSeen) a.firstSeen = e.created_at;
      }
      continue;
    }
    // Paywall qui a présenté la transaction.
    const lv = lastView.get(cid);
    const recent = lv && at - lv.at <= ATTRIBUTION_WINDOW_MS ? lv : null;
    const ownPw = str(p.paywall_id).trim() || (e.event === 'paywall_purchase' ? str(p.id).trim() : '') || recent?.id || '';
    const ownPl = str(p.placement).trim() || (recent && recent.id === ownPw ? recent.placement : '');
    if (ownPw && opts.paywallFilter && !opts.paywallFilter(ownPw)) continue;
    const both = (f: (a: Acc) => void) => { if (ownPw) f(get(byPw, ownPw)); if (ownPl) f(get(byPl, ownPl)); };

    if (e.event === 'paywall_purchase') {
      both((a) => { a.converted.add(cid); a.purchaseRevenue += money(e); });
      continue;
    }
    storeKitEvents++;
    const tx = str(p.transaction_id);
    const product = str(p.product_id);
    if (e.event === 'trial_start') {
      if (!ownPw) continue;
      if (tx) txOwner.set(tx, { pw: ownPw, pl: ownPl });
      trialOwner.set(`${cid}|${product}`, { pw: ownPw, pl: ownPl, converted: false });
      both((a) => { a.storeKit = true; a.converted.add(cid); a.trialStarts++; });
    } else if (e.event === 'subscribe' || e.event === 'purchase') {
      if (!ownPw) continue;
      if (tx) txOwner.set(tx, { pw: ownPw, pl: ownPl });
      const v = money(e);
      both((a) => { a.storeKit = true; a.converted.add(cid); a.newPaid++; a.paidUsers.add(cid); a.revenue += v; });
    } else if (e.event === 'renewal') {
      // Premier paiement après un essai rattaché = nouvel abonné payant de ce paywall (passage de l'essai au payant).
      const t = trialOwner.get(`${cid}|${product}`);
      if (!t || t.converted) continue;
      t.converted = true;
      if (tx) txOwner.set(tx, { pw: t.pw, pl: t.pl });
      const v = money(e);
      for (const [m, k] of [[byPw, t.pw], [byPl, t.pl]] as const) {
        if (!k) continue;
        const a = get(m, k); a.storeKit = true; a.newPaid++; a.paidUsers.add(cid); a.revenue += v;
      }
    } else if (e.event === 'refund') {
      const o = (tx && txOwner.get(tx)) || null;
      if (!o) continue;
      const v = money(e);
      for (const [m, k] of [[byPw, o.pw], [byPl, o.pl]] as const) {
        if (!k) continue;
        const a = get(m, k); a.refunds++; a.revenue -= v;
      }
    }
  }

  const rows = (m: Map<string, Acc>): ResultRow[] => Array.from(m.entries()).map(([id, a]) => {
    const users = a.users.size;
    const conversions = Array.from(a.converted).filter((c) => a.users.has(c)).length;
    // Sans transaction StoreKit rattachée, le revenu vient des montants envoyés avec paywall_purchase.
    const revenue = Math.round((a.storeKit ? a.revenue : a.purchaseRevenue) * 100) / 100;
    return {
      id, users, views: a.views, conversions, convRate: users ? conversions / users : 0, ci: wilson(conversions, users),
      revenue, revenuePerUser: users ? revenue / users : null,
      trialStarts: a.trialStarts, newPaid: a.newPaid, refunds: a.refunds, refundRate: a.newPaid ? a.refunds / a.newPaid : null,
      paidUsers: a.paidUsers.size, viewsPerUser: users ? a.views / users : 0, firstSeen: a.firstSeen, storeKitSeen: a.storeKit,
    };
  }).filter((r) => r.views > 0).sort((a, b) => b.users - a.users);

  const paywalls = rows(byPw);
  const allViewers = new Set<string>(); const allConverted = new Set<string>();
  byPw.forEach((a) => { a.users.forEach((u) => allViewers.add(u)); a.converted.forEach((u) => { if (a.users.has(u)) allConverted.add(u); }); });
  return {
    paywalls, placements: rows(byPl), hasPlacements, currency, otherCurrencyPayments,
    totals: { views, conversions: paywalls.reduce((s, r) => s + r.conversions, 0), convertedUsers: allConverted.size, viewers: allViewers.size },
    storeKitEvents,
  };
}

export function resultsCsv(rows: ResultRow[], currency: string | null, label = 'paywall'): string {
  const f = (n: number | null, d = 2) => (n === null ? '' : n.toFixed(d).replace('.', ','));
  const head = [label, 'utilisateurs', 'vues', 'conversions', 'taux_conv_pct', 'ic95_bas_pct', 'ic95_haut_pct', `revenu_${currency ?? ''}`, 'revenu_par_utilisateur', 'essais_commences', 'nouveaux_abonnes_payants', 'remboursements', 'taux_remboursement_pct', 'payants', 'vues_par_utilisateur', 'premiere_vue'];
  const lines = rows.map((r) => [r.id.replace(/;/g, ','), r.users, r.views, r.conversions, f(r.convRate * 100, 1), f(r.ci[0] * 100, 1), f(r.ci[1] * 100, 1), f(r.revenue), f(r.revenuePerUser), r.trialStarts, r.newPaid, r.refunds, r.refundRate === null ? '' : f(r.refundRate * 100, 1), r.paidUsers, f(r.viewsPerUser), r.firstSeen?.slice(0, 10) ?? ''].join(';'));
  return [head.join(';'), ...lines].join('\n');
}
