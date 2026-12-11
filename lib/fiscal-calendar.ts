// Calendrier fiscal d'Apple : mois fiscaux et jours de virement, RECOPIÉS des tables publiées.
// On ne recalcule rien tant qu'une table existe (le motif 5-4-4 seul se trompe : l'exercice
// 2026-2027 a une semaine de plus au 1er trimestre, le mois fiscal de décembre 2026 va donc
// du 29/11/2026 au 02/01/2027 et il est versé le 04/02/2027).
//
// Sources (relevées le 11/12/2026) :
//  - Exercice 2024-2025 (juillet à septembre 2025 seulement, pour les jours de virement
//    visibles en octobre 2025) : Appfigures, « Apple's Fiscal & Payout Calendar (2024-2025) »,
//    https://help.appfigures.com/en/article/apple-fiscal-payout-calendar-2024-2025-1rwqei7/
//  - Exercice 2025-2026 : Appfigures, « Apple Fiscal & Payout Calendar (2025-2026) »,
//    https://help.appfigures.com/en/article/apple-fiscal-payout-calendar-2025-2026-1vtrppn/
//    Septembre 2026 (30/08 → 26/09) confirmé par le rapport financier d'Apple (reportDate 2026-12).
//  - Exercice 2026-2027 : calendrier visuel d'Appfigures (les 12 mini-calendriers de
//    https://help.appfigures.com/en/article/apples-fiscal-payout-calendar-2026-2027-14y0j5z/),
//    identique aux tables de RevenueCat (https://www.revenuecat.com/blog/growth/apple-fiscal-calendar-year-payment-dates/)
//    et d'Adapty (https://adapty.io/apple-fiscal-calendar/), dates de virement comprises.
//    ⚠ Le TABLEAU texte de la même page Appfigures donne d'autres bornes de janvier à juillet 2027
//    (janvier = 03/01 → 30/01, février = 31/01 → 27/02…) : il contredit son propre calendrier
//    visuel, sa règle « 5 semaines puis 4 puis 4 », sa règle des 33 jours (30/01 + 33 j = 04/03,
//    pas le 11/03) et les deux autres sources. Les dates de virement, elles, sont les mêmes partout.
//  - Au-delà de septembre 2027 : aucune table publiée. On prolonge le motif d'Apple (trimestres de
//    5 + 4 + 4 semaines, virement 33 jours après la fin) et chaque mois est marqué « estimé ».
//
// Le format de l'API d'Apple (financeReports, filter[reportDate]) n'est PAS le nom du mois :
// c'est l'exercice + le rang du mois dans l'exercice (octobre = 01). Vérifié le 11/12/2026 :
// reportDate « 2026-12 » renvoie les ventes du 30/08/2026 au 26/09/2026 (mois fiscal de
// septembre 2026, exercice 2026, 12e mois). D'où le champ `apiMonth`.

export type FiscalMonth = {
  key: string; // « 2026-12 » = mois fiscal de décembre 2026 (nom du mois, pas sa date de fin)
  apiMonth: string; // « 2027-03 » = valeur de filter[reportDate] pour le rapport financier
  fiscalYear: number; // 2027 pour octobre 2026 → septembre 2027
  quarter: 1 | 2 | 3 | 4;
  label: string; // « décembre 2026 »
  shortLabel: string; // « déc. 26 »
  start: string; // YYYY-MM-DD, dimanche, inclus
  end: string; // YYYY-MM-DD, samedi, inclus
  payDate: string; // YYYY-MM-DD
  estimated: boolean; // true = hors des tables publiées
};

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MONTHS_SHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const DAY = 86400000;

// [mois fiscal (YYYY-MM, nom du mois), début, fin, virement] tels que publiés.
const PUBLISHED: [string, string, string, string][] = [
  // Exercice 2024-2025 (fin) : Appfigures
  ['2025-07', '2025-06-29', '2025-08-02', '2025-09-04'],
  ['2025-08', '2025-08-03', '2025-08-30', '2025-10-02'],
  ['2025-09', '2025-08-31', '2025-09-27', '2025-10-30'],
  // Exercice 2025-2026 : Appfigures
  ['2025-10', '2025-09-28', '2025-11-01', '2025-12-04'],
  ['2025-11', '2025-11-02', '2025-11-29', '2026-01-02'],
  ['2025-12', '2025-11-30', '2025-12-27', '2026-01-29'],
  ['2026-01', '2025-12-28', '2026-01-31', '2026-03-05'],
  ['2026-02', '2026-02-01', '2026-02-28', '2026-04-02'],
  ['2026-03', '2026-03-01', '2026-03-28', '2026-04-30'],
  ['2026-04', '2026-03-29', '2026-05-02', '2026-06-04'],
  ['2026-05', '2026-05-03', '2026-05-30', '2026-07-02'],
  ['2026-06', '2026-05-31', '2026-06-27', '2026-07-30'],
  ['2026-07', '2026-06-28', '2026-08-01', '2026-09-03'],
  ['2026-08', '2026-08-02', '2026-08-29', '2026-10-01'],
  ['2026-09', '2026-08-30', '2026-09-26', '2026-10-29'],
  // Exercice 2026-2027 : Appfigures (calendrier visuel) = RevenueCat = Adapty. Semaine en plus au T1.
  ['2026-10', '2026-09-27', '2026-10-31', '2026-12-03'],
  ['2026-11', '2026-11-01', '2026-11-28', '2026-12-31'],
  ['2026-12', '2026-11-29', '2027-01-02', '2027-02-04'],
  ['2027-01', '2027-01-03', '2027-02-06', '2027-03-11'],
  ['2027-02', '2027-02-07', '2027-03-06', '2027-04-08'],
  ['2027-03', '2027-03-07', '2027-04-03', '2027-05-06'],
  ['2027-04', '2027-04-04', '2027-05-08', '2027-06-10'],
  ['2027-05', '2027-05-09', '2027-06-05', '2027-07-08'],
  ['2027-06', '2027-06-06', '2027-07-03', '2027-08-05'],
  ['2027-07', '2027-07-04', '2027-08-07', '2027-09-09'],
  ['2027-08', '2027-08-08', '2027-09-04', '2027-10-07'],
  ['2027-09', '2027-09-05', '2027-10-02', '2027-11-04'],
];

const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);

function build(key: string, start: string, end: string, payDate: string, estimated: boolean): FiscalMonth {
  const [y, m] = key.split('-').map(Number);
  // Octobre (10) ouvre l'exercice suivant : octobre 2026 = exercice 2027, rang 1.
  const fiscalYear = m >= 10 ? y + 1 : y;
  const rank = m >= 10 ? m - 9 : m + 3;
  return {
    key,
    apiMonth: `${fiscalYear}-${String(rank).padStart(2, '0')}`,
    fiscalYear,
    quarter: Math.ceil(rank / 3) as 1 | 2 | 3 | 4,
    label: `${MONTHS[m - 1]} ${y}`,
    shortLabel: `${MONTHS_SHORT[m - 1]} ${String(y).slice(2)}`,
    start, end, payDate, estimated,
  };
}

// Prolonge après la dernière table publiée : trimestres de 5 + 4 + 4 semaines, virement à fin + 33 jours.
function extend(last: FiscalMonth, count: number): FiscalMonth[] {
  const out: FiscalMonth[] = [];
  let [y, m] = last.key.split('-').map(Number);
  let startMs = ms(last.end) + DAY;
  for (let i = 0; i < count; i++) {
    m += 1; if (m > 12) { m = 1; y += 1; }
    const rank = m >= 10 ? m - 9 : m + 3;
    const weeks = (rank - 1) % 3 === 0 ? 5 : 4;
    const endMs = startMs + weeks * 7 * DAY - DAY;
    out.push(build(`${y}-${String(m).padStart(2, '0')}`, iso(startMs), iso(endMs), iso(endMs + 33 * DAY), true));
    startMs = endMs + DAY;
  }
  return out;
}

const PUBLISHED_MONTHS = PUBLISHED.map(([k, s, e, p]) => build(k, s, e, p, false));
// Un exercice estimé de plus (octobre 2027 → septembre 2028), le temps qu'Apple publie le suivant.
export const FISCAL_MONTHS: FiscalMonth[] = [...PUBLISHED_MONTHS, ...extend(PUBLISHED_MONTHS[PUBLISHED_MONTHS.length - 1], 12)];

// Exercices affichables en entier dans le calendrier (12 mois connus, publiés ou estimés).
export function fiscalYears(): number[] {
  const years = new Set<number>();
  for (const m of FISCAL_MONTHS) years.add(m.fiscalYear);
  return Array.from(years).filter((fy) => FISCAL_MONTHS.filter((m) => m.fiscalYear === fy).length === 12).sort();
}

export function monthsOfFiscalYear(fy: number): FiscalMonth[] {
  return FISCAL_MONTHS.filter((m) => m.fiscalYear === fy);
}

// Mois fiscal qui contient ce jour (YYYY-MM-DD), ou undefined hors des tables.
export function fiscalMonthOf(day: string): FiscalMonth | undefined {
  return FISCAL_MONTHS.find((m) => m.start <= day && day <= m.end);
}

// Jours de virement → mois fiscal payé ce jour-là (pour marquer les calendriers).
export function payDays(): Map<string, FiscalMonth> {
  return new Map(FISCAL_MONTHS.map((m) => [m.payDate, m]));
}

export function daysUntil(date: string, today: string): number {
  return Math.round((ms(date) - ms(today)) / DAY);
}

// Les semaines (dimanche → samedi) d'un mois fiscal, pour le dessiner en mini-calendrier.
export function weeksOf(m: FiscalMonth): string[][] {
  const weeks: string[][] = [];
  for (let t = ms(m.start); t <= ms(m.end); t += 7 * DAY) {
    weeks.push(Array.from({ length: 7 }, (_, i) => iso(t + i * DAY)));
  }
  return weeks;
}
