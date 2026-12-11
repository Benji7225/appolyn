// Virements d'Apple : statut de chaque mois fiscal, prochain virement, montant en attente.
// Fonctions pures. Les dates viennent de `lib/fiscal-calendar.ts` (tables publiées, plus de
// calcul 5-4-4). Trois montants par mois, comme le rapport « Payments » d'Appfigures :
//  - estimé : rapports de ventes quotidiens (proceeds convertis devise par devise) ;
//  - réel   : rapport financier d'Apple du mois fiscal, publié après la clôture ;
//  - versé  : le montant viré n'existe que dans App Store Connect (Paiements), pas dans l'API.

import { FISCAL_MONTHS, type FiscalMonth } from '@/lib/fiscal-calendar';

export type { FiscalMonth } from '@/lib/fiscal-calendar';
export { daysUntil } from '@/lib/fiscal-calendar';

// Réponse de asc-proxy `get-sales` (champs utilisés ici).
export type SalesSummary = {
  totalRevenue: number;
  totalDownloads: number;
  byCurrency: { currency: string; units: number; proceeds: number; revenue: number | null; rate: number | null }[];
  byProduct: { sku: string; title: string; type: string; units: number; paidUnits: number; revenue: number }[];
  currency: string;
  fx: { source: string; date: string } | null;
  unconverted: string[];
  dataThrough?: string;
};

// Réponse de asc-proxy `get-finance-report`.
export type FinanceReport = {
  month: string;
  available: boolean;
  detail?: string;
  start?: string | null;
  end?: string | null;
  rows?: { sku: string; title: string; productType: string; country: string; quantity: number; amount: number; currency: string }[];
  byCurrency?: { currency: string; units: number; amount: number; revenue: number | null; rate: number | null }[];
  totalRevenue?: number;
  exactInBase?: boolean;
  fx?: { source: string; date: string } | null;
};

export type MonthAmounts = {
  sales?: SalesSummary | null; // undefined = en cours de lecture, null = illisible
  finance?: FinanceReport | null;
};

// running = mois en cours ; closed = clôturé, virement à venir ; paid = date de virement passée.
export type PayoutStatus = 'running' | 'closed' | 'paid';

export function payoutStatus(m: FiscalMonth, today: string): PayoutStatus {
  if (today <= m.end) return 'running';
  if (today < m.payDate) return 'closed';
  return 'paid';
}

// Montant qui compte pour un mois : le rapport financier d'Apple s'il est publié, sinon l'estimation.
export function bestAmount(a: MonthAmounts | undefined): { value: number; source: 'finance' | 'sales' } | null {
  if (a?.finance?.available && typeof a.finance.totalRevenue === 'number') return { value: a.finance.totalRevenue, source: 'finance' };
  if (a?.sales) return { value: a.sales.totalRevenue, source: 'sales' };
  return null;
}

// Mois fiscaux commencés, du plus récent au plus ancien (historique). Apple ne garde les rapports
// de ventes QUOTIDIENS qu'un an : on s'arrête aux mois qui commencent dans les 365 derniers jours.
export function startedMonths(today: string, sinceDays = 365): FiscalMonth[] {
  const t = Date.parse(`${today}T00:00:00Z`) - sinceDays * 86400000;
  const since = new Date(t).toISOString().slice(0, 10);
  return FISCAL_MONTHS.filter((m) => m.start <= today && m.start >= since).reverse();
}

// Mois dont le virement n'est pas encore tombé (en cours ou clôturés), du plus proche au plus lointain.
export function unpaidMonths(today: string): FiscalMonth[] {
  return FISCAL_MONTHS.filter((m) => m.start <= today && payoutStatus(m, today) !== 'paid');
}

export type NextPayout = {
  month: FiscalMonth | null; // premier mois non versé avec un montant ; null = aucun
  amount: { value: number; source: 'finance' | 'sales' } | null;
  skipped: FiscalMonth[]; // mois clôturés à 0 € dont la date tombe avant : « pas de virement le … »
  pending: number; // total pas encore versé (clôturés + mois en cours)
  nextPayDay: FiscalMonth | null; // prochain jour de virement d'Apple, même sans montant
  ready: boolean; // false tant qu'un mois utile n'est pas lu
};

// Le prochain virement est le prochain mois avec un montant à verser (Shopify, Stripe : un
// virement à 0 n'est pas un virement). Les mois à 0 € avant lui sont dits, pas affichés en gros.
export function nextPayout(today: string, amounts: Record<string, MonthAmounts>): NextPayout {
  const unpaid = unpaidMonths(today);
  const ready = unpaid.every((m) => amounts[m.key]?.sales !== undefined);
  let month: FiscalMonth | null = null;
  let amount: NextPayout['amount'] = null;
  const skipped: FiscalMonth[] = [];
  let pending = 0;
  for (const m of unpaid) {
    const a = bestAmount(amounts[m.key]);
    if (a) pending += a.value;
    if (month) continue;
    if (a && a.value > 0) { month = m; amount = a; }
    // Mois clôturé lu et vide : on le dit. Illisible (a = null) : on ne prétend rien.
    else if (a && payoutStatus(m, today) === 'closed') skipped.push(m);
  }
  const nextPayDay = FISCAL_MONTHS.find((m) => m.payDate >= today) ?? null;
  return { month, amount, skipped, pending: Math.round(pending * 100) / 100, nextPayDay, ready };
}

// Seuil de paiement d'Apple (App Store Connect Help, « Minimum payment threshold ») :
// 0,02 USD pour un compte bancaire en euros (France, zone euro, Suisse), 40 USD pour les pays et
// devises hors de sa liste. En dessous, le solde est reporté au virement suivant.
export const THRESHOLD_EUR_ACCOUNT_USD = 0.02;
export const THRESHOLD_DEFAULT_USD = 40;
