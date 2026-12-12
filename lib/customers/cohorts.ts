// Cohortes de revenu, copiées d'Adapty « Cohorts » en mode « by days » (étude : autopilote/specs/paywalls-utilisateurs.md §1.4,
// doc sources/adapty-analytics-cohorts.md) :
// - une ligne par période d'installation, avec le nombre d'installations ; une ligne « Total » en tête ;
// - colonnes en jours depuis l'installation, CUMULÉES : « 183d counts the users who made at least one paid transaction
//   within their first 183 days after install, or the revenue they generated in that window » ;
// - une cohorte plus jeune que la colonne montre ce qui s'est passé jusque-là (cellule hachurée : pas finie) ;
//   'future' reste dans le type pour l'export, mais n'est plus produit en mode jours ;
// - un remboursement retire le montant à partir du jour du remboursement, et retire le payant ;
// - « Total revenue », « ARPU » = revenu / installations, « ARPPU » = revenu / payants.
// Les transactions sans profil n'entrent pas (Adapty : « Cohorts don't include transactions without a profile ») :
// les clients connus seulement d'Apple restent hors cohortes.
import type { Customer } from './model';

export const DAY_COLUMNS = [0, 3, 7, 28, 92, 183, 366] as const; // horizons cités par Adapty (0d, 3d, 7d, 28d, 92d, 183d, 366d)
export type Grain = 'month' | 'week';
export type CohortMetric = 'revenue' | 'payers';

export type CohortCell = { value: number; state: 'done' | 'partial' | 'future' };
export type CohortRow = { key: string; label: string; start: number; end: number; installs: number; cells: CohortCell[]; revenue: number; payers: number; arpu: number; arppu: number };

const DAY = 86400_000;

function periodStart(t: number, grain: Grain): number {
  const d = new Date(t);
  if (grain === 'month') return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  const day = (d.getDay() + 6) % 7; // lundi = 0
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - day).getTime();
}
function periodEnd(start: number, grain: Grain): number {
  const d = new Date(start);
  return grain === 'month' ? new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime() : start + 7 * DAY;
}
function periodLabel(start: number, grain: Grain): string {
  const d = new Date(start);
  if (grain === 'month') { const s = d.toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' }); return s.charAt(0).toUpperCase() + s.slice(1); }
  return `Sem. du ${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`;
}

// Devises présentes dans les encaissements des clients SDK (la plus fréquente d'abord).
export function cohortCurrencies(customers: Customer[]): { currency: string; count: number }[] {
  const n: Record<string, number> = {};
  for (const c of customers) if (c.kind === 'sdk') for (const p of c.payments) if (p.amount > 0) n[p.currency] = (n[p.currency] ?? 0) + 1;
  return Object.entries(n).map(([currency, count]) => ({ currency, count })).sort((a, b) => b.count - a.count);
}

export function buildCohorts(customers: Customer[], opts: { grain: Grain; metric: CohortMetric; currency: string; since: number; now?: number }): { rows: CohortRow[]; total: CohortRow | null } {
  const now = opts.now ?? Date.now();
  const groups = new Map<number, Customer[]>();
  for (const c of customers) {
    if (c.kind !== 'sdk') continue;
    const t = Date.parse(c.firstSeen);
    if (!Number.isFinite(t) || t < opts.since) continue;
    const k = periodStart(t, opts.grain);
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(c);
  }
  const keys = Array.from(groups.keys()).sort((a, b) => b - a);
  const rows: CohortRow[] = keys.map((start) => {
    const members = groups.get(start)!;
    const end = periodEnd(start, opts.grain);
    const cells: CohortCell[] = DAY_COLUMNS.map((d) => {
      // Fenêtre de chaque client : de son installation à installation + d jours (fin du jour d inclus).
      let revenue = 0; let payers = 0;
      for (const c of members) {
        const inst = Date.parse(c.firstSeen);
        const limit = Math.min(inst + (d + 1) * DAY, now);
        const net = c.payments.filter((p) => p.currency === opts.currency && Date.parse(p.at) < limit).reduce((s, p) => s + p.amount, 0);
        revenue += net;
        if (net > 0.0001) payers += 1;
      }
      // Adapty : « A cohort doesn't need to reach that age for the column to show data: for a younger cohort, the
      // value covers what has happened so far and keeps growing » → jamais de case vide, hachurée tant que pas finie.
      const state: CohortCell['state'] = end + (d + 1) * DAY > now ? 'partial' : 'done';
      return { value: opts.metric === 'revenue' ? Math.round(revenue * 100) / 100 : payers, state };
    });
    let revenue = 0; let payers = 0;
    for (const c of members) {
      const net = c.payments.filter((p) => p.currency === opts.currency && Date.parse(p.at) <= now).reduce((s, p) => s + p.amount, 0);
      revenue += net; if (net > 0.0001) payers += 1;
    }
    return {
      key: String(start), label: periodLabel(start, opts.grain), start, end, installs: members.length, cells,
      revenue: Math.round(revenue * 100) / 100, payers, arpu: members.length ? revenue / members.length : 0, arppu: payers ? revenue / payers : 0,
    };
  });
  if (!rows.length) return { rows, total: null };
  // Ligne « Total » : somme des cohortes (Adapty), hachurée si une cohorte n'a pas fini la période.
  const installs = rows.reduce((s, r) => s + r.installs, 0);
  const revenue = rows.reduce((s, r) => s + r.revenue, 0);
  const payers = rows.reduce((s, r) => s + r.payers, 0);
  const total: CohortRow = {
    key: 'total', label: 'Total', start: 0, end: 0, installs,
    cells: DAY_COLUMNS.map((_, i) => {
      const reached = rows.filter((r) => r.cells[i].state !== 'future');
      return { value: Math.round(reached.reduce((s, r) => s + r.cells[i].value, 0) * 100) / 100, state: reached.length === 0 ? 'future' : reached.some((r) => r.cells[i].state === 'partial') ? 'partial' : 'done' };
    }),
    revenue: Math.round(revenue * 100) / 100, payers, arpu: installs ? revenue / installs : 0, arppu: payers ? revenue / payers : 0,
  };
  return { rows, total };
}

export function cohortsCsv(rows: CohortRow[], metric: CohortMetric, currency: string): string {
  const head = ['cohorte', 'installations', ...DAY_COLUMNS.map((d) => `${metric === 'revenue' ? 'revenu' : 'payants'}_j${d}`), `revenu_total_${currency}`, 'arpu', 'arppu'];
  const lines = rows.map((r) => [r.label, r.installs, ...r.cells.map((c) => (c.state === 'future' ? '' : String(c.value).replace('.', ','))), String(r.revenue).replace('.', ','), r.arpu.toFixed(2).replace('.', ','), r.arppu.toFixed(2).replace('.', ',')].join(';'));
  return [head.join(';'), ...lines].join('\n');
}
