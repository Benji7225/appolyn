// Comparaison côte à côte de deux fiches App Store publiques (outil gratuit, anglais).
// Logique pure sur les champs de l'API iTunes Lookup. Un champ absent = « — », jamais deviné.
import type { ItunesApp } from './listing-audit';

export type CompareRow = {
  metric: string;
  a: string;
  b: string;
  /** Qui fait mieux sur cette ligne ; null = égalité ou non comparable. */
  winner: 'a' | 'b' | null;
  hint?: string;
};

const DASH = '—';
const daysSince = (iso: string | undefined, now: number) => {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? Math.max(0, Math.floor((now - t) / 86400000)) : null;
};

// Plus grand = mieux (ou plus petit = mieux si lowerBetter). Null si une valeur manque ou égalité.
function pick(x: number | null | undefined, y: number | null | undefined, lowerBetter = false): 'a' | 'b' | null {
  if (x == null || y == null || x === y) return null;
  return (x > y) !== lowerBetter ? 'a' : 'b';
}

export function compareListings(a: ItunesApp, b: ItunesApp, now = Date.now()): CompareRow[] {
  const nameLen = (x: ItunesApp) => (x.trackName ?? '').length;
  const subLen = (x: ItunesApp) => (x.subtitle === undefined ? null : x.subtitle.trim().length);
  const shots = (x: ItunesApp) => x.screenshotUrls?.length ?? 0;
  const langs = (x: ItunesApp) => x.languageCodesISO2A?.length ?? 0;
  const descLen = (x: ItunesApp) => (x.description ?? '').trim().length;
  const rating = (x: ItunesApp) => (x.userRatingCount ? x.averageUserRating ?? null : null);
  const count = (x: ItunesApp) => x.userRatingCount ?? 0;
  const upd = (x: ItunesApp) => daysSince(x.currentVersionReleaseDate, now);
  const age = (x: ItunesApp) => daysSince(x.releaseDate, now);
  const stars = (x: ItunesApp) => (rating(x) === null ? DASH : `${rating(x)!.toFixed(2)}★`);
  const num = (n: number | null) => (n === null ? DASH : n.toLocaleString('en-US'));
  const days = (n: number | null) => (n === null ? DASH : `${n.toLocaleString('en-US')} days ago`);
  // Un titre est mieux utilisé s'il remplit davantage des 30 caractères, sans dépasser.
  const titleFill = (x: ItunesApp) => (nameLen(x) > 30 ? -1 : nameLen(x));
  const subFill = (x: ItunesApp) => { const l = subLen(x); return l === null ? null : l > 30 ? -1 : l; };

  return [
    { metric: 'Title length', a: `${nameLen(a)}/30`, b: `${nameLen(b)}/30`, winner: pick(titleFill(a), titleFill(b)), hint: 'More of the 30 characters used = more search words in the title.' },
    { metric: 'Subtitle length', a: subLen(a) === null ? 'not exposed' : `${subLen(a)}/30`, b: subLen(b) === null ? 'not exposed' : `${subLen(b)}/30`, winner: pick(subFill(a), subFill(b)), hint: 'The public API does not always return the subtitle.' },
    { metric: 'Rating', a: stars(a), b: stars(b), winner: pick(rating(a), rating(b)) },
    { metric: 'Number of ratings', a: num(a.userRatingCount ?? null), b: num(b.userRatingCount ?? null), winner: pick(count(a), count(b)), hint: 'A rough proxy for reach, not for revenue.' },
    { metric: 'iPhone screenshots', a: String(shots(a)), b: String(shots(b)), winner: pick(Math.min(shots(a), 10), Math.min(shots(b), 10)) },
    { metric: 'Languages listed', a: String(langs(a)), b: String(langs(b)), winner: pick(langs(a), langs(b)) },
    { metric: 'Description length', a: `${descLen(a)} chars`, b: `${descLen(b)} chars`, winner: null, hint: 'Not indexed on iOS: shown for context, no winner.' },
    { metric: 'Last update', a: days(upd(a)), b: days(upd(b)), winner: pick(upd(a), upd(b), true) },
    { metric: 'Released', a: days(age(a)), b: days(age(b)), winner: null, hint: 'Older apps have had longer to collect ratings.' },
    { metric: 'Price', a: a.formattedPrice ?? DASH, b: b.formattedPrice ?? DASH, winner: null },
  ];
}

// Phrases en clair : ce que l'écart permet de conclure, rien de plus.
export function compareSummary(rows: CompareRow[], nameA: string, nameB: string): string[] {
  const out: string[] = [];
  const get = (m: string) => rows.find((r) => r.metric === m);
  const lang = get('Languages listed');
  if (lang?.winner) {
    const [w, l] = lang.winner === 'a' ? [nameA, nameB] : [nameB, nameA];
    const wn = Number(lang.winner === 'a' ? lang.a : lang.b), ln = Number(lang.winner === 'a' ? lang.b : lang.a);
    out.push(`${w} lists ${wn} languages against ${ln} for ${l}: every extra localization is extra keyword space in that store.`);
  }
  const sh = get('iPhone screenshots');
  if (sh?.winner) {
    const w = sh.winner === 'a' ? nameA : nameB;
    out.push(`${w} fills more screenshot slots (${sh.winner === 'a' ? sh.a : sh.b} vs ${sh.winner === 'a' ? sh.b : sh.a}). Only the first ones are visible in search results.`);
  }
  const up = get('Last update');
  if (up?.winner) out.push(`${up.winner === 'a' ? nameA : nameB} was updated more recently, a freshness signal visitors can see.`);
  if (out.length === 0) out.push('The two public listings look alike on these measures. The difference will be in the hidden keyword field and in rankings.');
  return out;
}
