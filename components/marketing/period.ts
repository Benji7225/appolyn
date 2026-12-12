// Périodes et comparaisons, partagées par l'Accueil, le Marketing organique et Apple Ads.
//
// Copié de :
// - Buffer Insights : pastilles 7 days / 30 days (défaut) / Month to date / Last month / Custom,
//   et la ligne « Compared to Aug 16 – 22 » (buffer-insights-produit-1.png, -2.png).
// - Metricool : la comparaison se fait TOUJOURS avec la période précédente de même durée,
//   et sans historique le pourcentage n'est pas affiché (aide « périodes de comparaison »).
// - Apple Ads : par défaut, 7 derniers jours SANS aujourd'hui (asa-help-campaigns-metrics).
//
// Toutes les dates sont des jours calendaires 'YYYY-MM-DD' (UTC), comme les rapports Apple.

export type PeriodKey = '7d' | '14d' | '30d' | '90d' | 'mtd' | 'lastmonth' | 'custom';

export type Period = {
  key: PeriodKey;
  from: string; // inclus
  to: string; // inclus
  days: number;
  prevFrom: string;
  prevTo: string;
};

export const PERIOD_LABELS: Record<PeriodKey, string> = {
  '7d': '7 j',
  '14d': '14 j',
  '30d': '30 j',
  '90d': '90 j',
  mtd: 'Mois en cours',
  lastmonth: 'Mois dernier',
  custom: 'Personnalisé',
};

const DAY = 86_400_000;

export function isoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function parseDay(s: string): Date {
  return new Date(`${s}T00:00:00Z`);
}

export function addDays(s: string, n: number): string {
  return isoDay(new Date(parseDay(s).getTime() + n * DAY));
}

export function dayDiff(a: string, b: string): number {
  return Math.round((parseDay(a).getTime() - parseDay(b).getTime()) / DAY);
}

export function todayIso(): string {
  return isoDay(new Date());
}

// `endsYesterday` : Apple (ventes, Apple Ads) publie la veille au plus tard. Les réseaux
// sociaux, eux, ont un relevé du jour : on peut inclure aujourd'hui.
export function resolvePeriod(
  key: PeriodKey,
  opts: { endsYesterday?: boolean; customFrom?: string; customTo?: string } = {},
): Period {
  const today = todayIso();
  const last = opts.endsYesterday ? addDays(today, -1) : today;
  let from: string;
  let to: string = last;
  if (key === '7d' || key === '14d' || key === '30d' || key === '90d') {
    const n = key === '7d' ? 7 : key === '14d' ? 14 : key === '30d' ? 30 : 90;
    from = addDays(last, -(n - 1));
  } else if (key === 'mtd') {
    from = `${last.slice(0, 7)}-01`;
  } else if (key === 'lastmonth') {
    const firstThisMonth = `${today.slice(0, 7)}-01`;
    to = addDays(firstThisMonth, -1);
    from = `${to.slice(0, 7)}-01`;
  } else {
    const f = opts.customFrom && /^\d{4}-\d{2}-\d{2}$/.test(opts.customFrom) ? opts.customFrom : addDays(last, -29);
    const t = opts.customTo && /^\d{4}-\d{2}-\d{2}$/.test(opts.customTo) ? opts.customTo : last;
    to = t > last ? last : t;
    from = f > to ? to : f;
  }
  const days = dayDiff(to, from) + 1;
  const prevTo = addDays(from, -1);
  const prevFrom = addDays(prevTo, -(days - 1));
  return { key, from, to, days, prevFrom, prevTo };
}

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

export function fmtDay(s: string, withYear = false): string {
  const d = parseDay(s);
  const base = `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
  return withYear ? `${base} ${d.getUTCFullYear()}` : base;
}

export function fmtRange(from: string, to: string): string {
  if (from === to) return fmtDay(from);
  return `${fmtDay(from)} – ${fmtDay(to)}`;
}

// « il y a 14 min », façon Stripe « Updated 3:28 PM » / RevenueCat (horloge de fraîcheur).
export function timeAgo(iso: string | number | null | undefined, now = Date.now()): string {
  if (iso == null) return '';
  const t = typeof iso === 'number' ? iso : new Date(iso).getTime();
  if (!Number.isFinite(t)) return '';
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 45) return "à l'instant";
  const m = Math.round(s / 60);
  if (m < 60) return `il y a ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.round(h / 24);
  if (d < 30) return `il y a ${d} j`;
  const mo = Math.round(d / 30);
  return `il y a ${mo} mois`;
}

// Variation en % ; null quand la période précédente est vide (Metricool : on n'affiche pas
// de pourcentage sans historique plutôt qu'un chiffre faux, jamais « +510 % » sur du vide).
export function pctChange(current: number | null | undefined, previous: number | null | undefined): number | null {
  if (current == null || previous == null) return null;
  if (!Number.isFinite(current) || !Number.isFinite(previous)) return null;
  if (previous === 0) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

export function median(values: number[]): number | null {
  const v = values.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (v.length === 0) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

export const nf = (n: number, max = 0) => n.toLocaleString('fr-FR', { maximumFractionDigits: max });

// 521 400 -> « 521,4 k » (Buffer affiche 521.4k).
export function compact(n: number): string {
  const a = Math.abs(n);
  if (a >= 1_000_000) return `${(n / 1_000_000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} M`;
  if (a >= 10_000) return `${(n / 1_000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} k`;
  return n.toLocaleString('fr-FR', { maximumFractionDigits: 0 });
}

export const eur = (n: number, max = 2) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: max, minimumFractionDigits: max === 0 ? 0 : undefined }).format(n);

export function money(n: number, currency = 'EUR', max = 2): string {
  try {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency, maximumFractionDigits: max }).format(n);
  } catch {
    return `${n.toLocaleString('fr-FR', { maximumFractionDigits: max })} ${currency}`;
  }
}
