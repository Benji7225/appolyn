// Formats de la page Analytics (français, euros). Fonctions pures.

export const MONTHS_SHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export const MONTHS_FULL = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

const money2 = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money0 = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const moneyCompact = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', notation: 'compact', maximumFractionDigits: 1 });
const intFmt = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const compactFmt = new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 });

export const fmtMoney = (n: number) => (Math.abs(n) >= 10000 ? money0 : money2).format(n);
export const fmtMoneyAxis = (n: number) => (Math.abs(n) >= 1000 ? moneyCompact.format(n) : money0.format(n));
export const fmtInt = (n: number) => intFmt.format(Math.round(n));
export const fmtCompact = (n: number) => (Math.abs(n) >= 10000 ? compactFmt.format(n) : intFmt.format(Math.round(n)));

// Pourcentage (valeur déjà en %, ex. 1,2 pour 1,2 %). Les petits taux gardent
// deux chiffres significatifs : 1 payant sur 5 931 impressions = « 0,017 % », pas « 0 % ».
export function fmtPct(v: number): string {
  if (!Number.isFinite(v)) return '—';
  const a = Math.abs(v);
  let s: string;
  if (a === 0) s = '0';
  else if (a >= 10) s = v.toLocaleString('fr-FR', { maximumFractionDigits: 0 });
  else if (a >= 1) s = v.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
  else s = v.toLocaleString('fr-FR', { maximumSignificantDigits: 2 });
  return `${s} %`;
}

const parts = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return { y, m: (m || 1) - 1, d: d || 1 }; };

export const fmtDay = (iso: string) => { if (!iso) return '—'; const p = parts(iso); return `${p.d} ${MONTHS_SHORT[p.m]}`; };
export const fmtDayYear = (iso: string) => { if (!iso) return '—'; const p = parts(iso); return `${p.d} ${MONTHS_SHORT[p.m]} ${p.y}`; };
export const fmtDayFull = (iso: string) => { if (!iso) return '—'; const p = parts(iso); return `${p.d} ${MONTHS_FULL[p.m]} ${p.y}`; };
export const fmtMonth = (key: string) => { const p = parts(`${key}-01`); return `${MONTHS_SHORT[p.m]} ’${String(p.y).slice(2)}`; };
export const fmtMonthFull = (key: string) => { const p = parts(`${key}-01`); return `${MONTHS_FULL[p.m]} ${p.y}`; };

// « 13 nov. – 10 déc. » ; l'année apparaît dès que la plage n'est pas dans l'année en cours.
export function fmtRange(from: string, to: string): string {
  if (from === to) return fmtDayCtx(from);
  const thisYear = new Date().getUTCFullYear();
  const yf = Number(from.slice(0, 4)), yt = Number(to.slice(0, 4));
  if (yf === yt && yt === thisYear) return `${fmtDay(from)} – ${fmtDay(to)}`;
  if (yf === yt) return `${fmtDay(from)} – ${fmtDayYear(to)}`;
  return `${fmtDayYear(from)} – ${fmtDayYear(to)}`;
}
const fmtDayCtx = (iso: string) => (!iso ? '—' : Number(iso.slice(0, 4)) === new Date().getUTCFullYear() ? fmtDay(iso) : fmtDayYear(iso));
/** « 10 déc. » cette année, « 10 déc. 2025 » sinon. */
export const fmtDayAuto = fmtDayCtx;
/** Axe en semaines (périodes longues, souvent à cheval sur deux ans) : « 8 déc. ’25 »,
 *  comme les « Dec 15 '24 » de RevenueCat. */
export const fmtWeekTick = (iso: string) => `${fmtDay(iso)} ’${iso.slice(2, 4)}`;

export const fmtTime = (ms: number) => {
  const d = new Date(ms);
  return `${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`;
};

// Pays : nom français complet via Intl (« Viêt Nam », pas « VN »), drapeau emoji.
let regionNames: Intl.DisplayNames | null = null;
export function countryName(code: string): string {
  const cc = (code ?? '').trim().toUpperCase();
  if (cc === 'UK') return 'Royaume-Uni';
  try {
    regionNames ??= new Intl.DisplayNames(['fr'], { type: 'region' });
    return regionNames.of(cc) ?? cc;
  } catch { return cc; }
}
export const flagEmoji = (code: string) => {
  const cc = (code ?? '').trim().toUpperCase() === 'UK' ? 'GB' : (code ?? '').trim().toUpperCase();
  return /^[A-Z]{2}$/.test(cc) ? cc.replace(/./g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0))) : '🏳️';
};

// Type de produit des rapports de ventes d'Apple (« Product Type Identifier »).
export function productTypeLabel(type: string, name = ''): string {
  const t = (type ?? '').toUpperCase().replace(/-M$/, '');
  if (t === 'IAY') {
    // Durée lue dans le SKU ou le nom quand elle y est (« vision.pro.yearly »).
    const n = name.toLowerCase();
    if (/year|annual|annuel|1y\b|12m/.test(n)) return 'Abonnement annuel';
    if (/month|mensuel|1m\b/.test(n)) return 'Abonnement mensuel';
    if (/week|hebdo|1w\b/.test(n)) return 'Abonnement hebdomadaire';
    return 'Abonnement';
  }
  if (t === 'IA9') return 'Abonnement non renouvelable';
  if (t === 'IAC') return 'Abonnement gratuit';
  if (t === 'IA1' || t === 'FI1') return 'Achat intégré';
  if (/^(1|1F|1T|F1)$/.test(t)) return 'App';
  return type;
}
