// Période, comparaison et résolution de la page Analytics.
//
// Préréglages et défaut à 28 jours : RevenueCat (sélecteur « Last 7 / 28 / 90 days,
// Last 12 months, Year to date, All time, Custom Range ») et Stripe (« Month to date »).
// « Hier » et pas « 24 h » : Apple publie les ventes à J+1, on ne promet pas du temps réel.
// La période vit dans l'URL (?periode=28j&comparer=prec), comme les filtres de Stripe.

export type PresetId = 'hier' | '7j' | '28j' | '90j' | '12m' | 'mois' | 'annee' | 'debut' | 'perso';
export type CompareId = 'prec' | 'an' | 'aucun';
export type Gran = 'day' | 'week' | 'month';

export type PeriodState = { preset: PresetId; du: string; au: string; compare: CompareId; par: Gran | null };

export const PRESETS: { id: Exclude<PresetId, 'perso'>; label: string; short: string }[] = [
  { id: 'hier', label: 'Hier', short: 'hier' },
  { id: '7j', label: '7 derniers jours', short: '7 j' },
  { id: '28j', label: '28 derniers jours', short: '28 j' },
  { id: '90j', label: '90 derniers jours', short: '90 j' },
  { id: '12m', label: '12 derniers mois', short: '12 mois' },
  { id: 'mois', label: 'Mois en cours', short: 'le mois en cours' },
  { id: 'annee', label: 'Année en cours', short: "l'année en cours" },
  { id: 'debut', label: 'Depuis le début', short: 'depuis le début' },
];

export const COMPARES: { id: CompareId; label: string }[] = [
  { id: 'prec', label: 'Période précédente' },
  { id: 'an', label: "Même période l'an dernier" },
  { id: 'aucun', label: 'Aucune comparaison' },
];

export const GRAN_LABEL: Record<Gran, string> = { day: 'Par jour', week: 'Par semaine', month: 'Par mois' };
const GRAN_URL: Record<Gran, string> = { day: 'jour', week: 'semaine', month: 'mois' };

export const DEFAULT_STATE: PeriodState = { preset: '28j', du: '', au: '', compare: 'prec', par: null };

const ISO = /^\d{4}-\d{2}-\d{2}$/;

// ── dates (UTC, comme le serveur) ────────────────────────────────────────────
export const todayUtc = () => new Date().toISOString().slice(0, 10);
export const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
};
export const dayDiff = (a: string, b: string) =>
  Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86400000);
export const yesterdayUtc = () => addDays(todayUtc(), -1);
export const spanOf = (from: string, to: string) => dayDiff(to, from) + 1;

// ── URL ──────────────────────────────────────────────────────────────────────
export function parseSearch(search: string): PeriodState {
  const q = new URLSearchParams(search);
  const p = q.get('periode') as PresetId | null;
  const preset: PresetId = p && ([...PRESETS.map((x) => x.id), 'perso'] as string[]).includes(p) ? p : DEFAULT_STATE.preset;
  const du = q.get('du') ?? '';
  const au = q.get('au') ?? '';
  const c = q.get('comparer') as CompareId | null;
  const compare: CompareId = c && ['prec', 'an', 'aucun'].includes(c) ? c : DEFAULT_STATE.compare;
  const parRaw = q.get('par');
  const par = (Object.keys(GRAN_URL) as Gran[]).find((g) => GRAN_URL[g] === parRaw) ?? null;
  if (preset === 'perso' && (!ISO.test(du) || !ISO.test(au))) return { ...DEFAULT_STATE, compare, par: null };
  return { preset, du: preset === 'perso' ? du : '', au: preset === 'perso' ? au : '', compare, par };
}

export function toSearch(s: PeriodState): string {
  const q = new URLSearchParams();
  q.set('periode', s.preset);
  if (s.preset === 'perso') { q.set('du', s.du); q.set('au', s.au); }
  q.set('comparer', s.compare);
  if (s.par) q.set('par', GRAN_URL[s.par]);
  return q.toString();
}

// ── requête serveur (asc-proxy get-sales) ────────────────────────────────────
export type SalesRequest = { range: string; from?: string; to?: string; compare: 'prev' | 'year' | 'none' };

export function effectiveCompare(s: PeriodState): CompareId {
  // « Depuis le début » : rien avant le début, donc rien à comparer (Stripe « All time »).
  return s.preset === 'debut' ? 'aucun' : s.compare;
}

export function salesRequest(s: PeriodState): SalesRequest {
  const cmp = effectiveCompare(s);
  const compare = cmp === 'prec' ? 'prev' : cmp === 'an' ? 'year' : 'none';
  const y = yesterdayUtc();
  switch (s.preset) {
    case 'hier': return { range: 'yesterday', compare };
    case '7j': return { range: '7d', compare };
    case '28j': return { range: '28d', compare };
    case '90j': return { range: '90d', compare };
    case '12m': return { range: '365d', compare };
    case 'debut': return { range: 'all', compare };
    case 'mois': return { range: 'custom', from: clampFrom(`${y.slice(0, 7)}-01`, y), to: y, compare };
    case 'annee': return { range: 'custom', from: clampFrom(`${y.slice(0, 4)}-01-01`, y), to: y, compare };
    default: return { range: 'custom', from: s.du, to: s.au, compare };
  }
}
const clampFrom = (from: string, to: string) => (from > to ? to : from);

// Période attendue, calculée comme le serveur (fin = hier, UTC). null pour « depuis
// le début » : son départ (premier mois actif) n'est connu que du serveur.
export function expectedPeriod(s: PeriodState): { from: string; to: string } | null {
  const y = yesterdayUtc();
  const r = salesRequest(s);
  const span: Record<string, number> = { yesterday: 1, '7d': 7, '28d': 28, '90d': 90, '365d': 365 };
  if (r.range === 'all') return null;
  if (r.range === 'custom') {
    if (!r.from || !r.to) return null;
    const to = r.to < y ? r.to : y;
    const from = r.from > to ? to : r.from;
    return { from, to };
  }
  return { from: addDays(y, -(span[r.range] - 1)), to: y };
}

// Fenêtre de comparaison, identique à celle du serveur (get-sales) : période
// précédente de même longueur, ou la même fenêtre 365 jours plus tôt.
export function compareWindow(from: string, to: string, cmp: CompareId): { from: string; to: string } | null {
  if (cmp === 'aucun') return null;
  if (cmp === 'an') return { from: addDays(from, -365), to: addDays(to, -365) };
  const n = spanOf(from, to);
  const end = addDays(from, -1);
  return { from: addDays(end, -(n - 1)), to: end };
}

export function presetLabel(s: PeriodState): string {
  if (s.preset === 'perso') return 'Personnalisée';
  return PRESETS.find((p) => p.id === s.preset)?.label ?? '';
}
export function presetShort(s: PeriodState): string {
  if (s.preset === 'perso') return 'la période';
  return PRESETS.find((p) => p.id === s.preset)?.short ?? '';
}

// ── résolution ───────────────────────────────────────────────────────────────
// Le serveur choisit la granularité (≤ 92 j : jour, ≤ 372 j : semaine, au-delà : mois).
// On peut regrouper des jours en semaines ou en mois, jamais redécouper une semaine en
// jours (Stripe désactive aussi les combinaisons impossibles).
export function allowedGrans(serverGran: Gran): Gran[] {
  if (serverGran === 'day') return ['day', 'week', 'month'];
  return [serverGran];
}
export function effectiveGran(serverGran: Gran, par: Gran | null): Gran {
  return par && allowedGrans(serverGran).includes(par) ? par : serverGran;
}

// ── buckets ──────────────────────────────────────────────────────────────────
// Semaines d'Apple : du lundi au dimanche, clé = le dimanche qui la termine
// (même convention que asc-proxy). Mois : « YYYY-MM ».
export function bucketKey(day: string, gran: Gran): string {
  if (gran === 'day') return day;
  if (gran === 'month') return day.slice(0, 7);
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + ((7 - d.getUTCDay()) % 7));
  return d.toISOString().slice(0, 10);
}

export function bucketRange(key: string, gran: Gran): { start: string; end: string } {
  if (gran === 'day') return { start: key, end: key };
  if (gran === 'week') return { start: addDays(key, -6), end: key };
  const [y, m] = key.split('-').map(Number);
  const end = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  return { start: `${key}-01`, end };
}

export function buildBuckets(from: string, to: string, gran: Gran): string[] {
  const out: string[] = [];
  let k = bucketKey(from, gran);
  for (let guard = 0; guard < 2000; guard++) {
    const r = bucketRange(k, gran);
    if (r.start > to) break;
    out.push(k);
    k = bucketKey(addDays(r.end, 1), gran);
  }
  return out;
}

// Un bucket est incomplet s'il déborde de la période (semaine ou mois en cours,
// semaine coupée au début) : dernier segment en pointillé, colonne hachurée (RevenueCat).
export function isPartialBucket(key: string, gran: Gran, from: string, to: string): boolean {
  const r = bucketRange(key, gran);
  return r.start < from || r.end > to;
}

// Une étiquette sur n, régulière (RevenueCat : 6 à 8 dates sur l'axe, espacées pareil).
export function tickInterval(n: number, max = 8) {
  return Math.max(0, Math.ceil(n / max) - 1);
}
