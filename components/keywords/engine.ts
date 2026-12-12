// Moteur DÉTERMINISTE de l'optimiseur par pays (spécification §2.5).
// Aucune IA ici : on choisit les mots, on les range dans les champs, on mesure la
// couverture et on valide. L'IA (route /api/keywords/formuler) ne fait que
// reformuler un titre ou un sous-titre en gardant exactement les mots choisis.
//
// Règles appliquées (reprises d'ASO.dev, AppTweak, Asodesk, Appfigures) :
//  1. Pour chaque pays, les locales indexées viennent de la table d'Apple.
//  2. La marque reste en tête du titre.
//  3. Mots classés par valeur (opportunité × pertinence) : titre, puis sous-titre,
//     puis champ mots-clés (mots seuls, virgules sans espace).
//  4. Un mot n'est indexé qu'une fois par vitrine : pas de répétition dans une
//     locale, ni entre les locales d'une même vitrine (sauf si l'enlever ferait
//     perdre un autre pays choisi : alors on le garde et on le signale).
//  5. Une phrase n'est complète que si tous ses mots sont dans la même locale.
//  6. Pas de pluriel si le singulier est là ; les mots gratuits ne prennent pas de place.
//  7. Les locales partagées ne sont jamais sacrifiées en silence (option explicite).
//  8. Aucune localisation vide n'est créée.
//  9. Pas de « AI » dans une locale indexée en Chine continentale.

import { indexedLocalesFor, countryName, marketWeight, STOREFRONTS } from '@/lib/indexed-locales';
import { LIMITS, keywordOpportunity } from '@/lib/aso';

export type Fields = { title: string; subtitle: string; keywords: string };
export type LocaleMeta = Fields & { locale: string; description?: string; promotionalText?: string };

export type Metric = {
  popularity: number;            // ESTIMATION (avis du top 10), pas la popularité Apple
  difficulty: number;
  rank: number | null;           // null = non classé dans les 200 premiers
  status: 'ok' | 'error';
  checkedAt: string;
  resultsCount?: number;
};

export type Source = 'suivi' | 'titre' | 'sous-titre' | 'mots-clés' | 'autocomplétion' | 'concurrents' | 'manuel';

export type Candidate = {
  id: string;            // `${country}|${term}`
  term: string;          // en minuscules
  country: string;
  locale: string;        // locale où le mot doit vivre
  sources: Source[];
  metric?: Metric;
  brand?: boolean;
  competitor?: string;   // nom de la marque concurrente détectée
  selected: boolean;
  excluded?: boolean;    // décoché à la main : ne revient jamais, même pour combler
};

export type AlertLevel = 'error' | 'warning' | 'info';
export type Alert = { level: AlertLevel; text: string };

// ── Découpage en mots ──────────────────────────────────────────────────────────

// Écritures sans espaces entre les mots (chinois, japonais, thaï) : on raisonne
// par sous-chaîne au lieu de mots.
const NO_SPACE = /[぀-ヿ㐀-鿿豈-﫿฀-๿]/;
export const isNoSpaceScript = (s: string) => NO_SPACE.test(s);

/** Mots d'un texte, en minuscules ; « VisionBreak » est découpé comme le fait Apple. */
export function words(text: string): string[] {
  const t = (text ?? '').replace(/([a-z])([A-Z])/g, '$1 $2');
  return t.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
}

/** Singulier et pluriel regroupés (Apple les regroupe depuis le 22/10/2026). */
export const stem = (w: string) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);

// Mots indexés pour tout le monde : ils ne doivent jamais prendre de place (ASO.dev).
export const FREE_WORDS = new Set(['app', 'apps', 'game', 'games', 'for']);
// Petits mots sans valeur de recherche, dans les langues les plus courantes.
const STOP = new Set([
  'the', 'and', 'a', 'an', 'of', 'to', 'in', 'on', 'is', 'it', 'your', 'you', 'with', 'my', 'by', 'or', 'at',
  'le', 'la', 'les', 'de', 'des', 'du', 'et', 'un', 'une', 'pour', 'avec', 'ton', 'ta', 'tes', 'ma', 'mon', 'mes', 'ou', 'au', 'aux', 'en', 'd', 'l',
  'el', 'los', 'las', 'y', 'del', 'para', 'con', 'tu', 'tus', 'e', 'o', 'da', 'do', 'dos', 'das', 'os', 'as', 'um', 'uma', 'com',
  'der', 'die', 'das', 'und', 'zum', 'zur', 'mit', 'für', 'dein', 'deine', 'il', 'lo', 'gli', 'di', 'per', 'het', 'een', 'van', 'voor', 'om',
]);
export const isFiller = (w: string) => FREE_WORDS.has(w) || STOP.has(w);

const EMOJI = /\p{Extended_Pictographic}/u;
export const hasEmoji = (s: string) => EMOJI.test(s);

/** Mots de contenu (ni gratuits, ni vides) d'un terme. */
export function contentWords(term: string): string[] {
  if (isNoSpaceScript(term)) return [term.replace(/\s+/g, '').toLowerCase()];
  return words(term).filter((w) => !isFiller(w));
}

/** Tous les mots indexés d'une locale (titre + sous-titre + champ mots-clés). */
export function indexedWords(f: Fields): Set<string> {
  const out = new Set<string>();
  for (const w of words(`${f.title} ${f.subtitle}`)) out.add(stem(w));
  for (const term of f.keywords.split(',')) for (const w of words(term)) out.add(stem(w));
  return out;
}

/** Le terme est-il couvert ENTIER par cette locale (tous ses mots dans la même locale) ? */
function localeCovers(f: Fields, term: string): { all: boolean; some: number; total: number } {
  if (isNoSpaceScript(term)) {
    const blob = `${f.title}${f.subtitle}${f.keywords}`.replace(/[\s,]+/g, '').toLowerCase();
    const t = term.replace(/\s+/g, '').toLowerCase();
    const ok = blob.includes(t);
    return { all: ok, some: ok ? 1 : 0, total: 1 };
  }
  const cw = contentWords(term);
  if (cw.length === 0) return { all: true, some: 0, total: 0 };
  const idx = indexedWords(f);
  const some = cw.filter((w) => idx.has(stem(w))).length;
  return { all: some === cw.length, some, total: cw.length };
}

// ── Marque ─────────────────────────────────────────────────────────────────────

const SEPS = [' : ', ': ', ' – ', ' — ', ' - ', ' | ', '：', ':'];

/** Sépare « Vision Break : bloque tes apps » en marque + séparateur + reste. */
export function splitTitle(title: string): { brand: string; sep: string; rest: string } {
  for (const sep of SEPS) {
    const i = title.indexOf(sep);
    if (i > 0) return { brand: title.slice(0, i).trim(), sep, rest: title.slice(i + sep.length).trim() };
  }
  return { brand: title.trim(), sep: ': ', rest: '' };
}

// ── Note « Rec » (1 à 4 barres, règle d'AppTweak) ──────────────────────────────

export type Rec = { bars: 0 | 1 | 2 | 3 | 4; reason: string };
const inMetadata = (c: Candidate) => c.sources.some((s) => s === 'titre' || s === 'sous-titre' || s === 'mots-clés');

export function recOf(c: Candidate): Rec {
  if (c.brand) return { bars: 4, reason: 'ta marque' };
  if (c.competitor) return { bars: 0, reason: `marque concurrente (${c.competitor})` };
  const m = c.metric;
  if (!m || m.status !== 'ok') {
    return inMetadata(c) || c.sources.includes('suivi')
      ? { bars: 2, reason: 'pas encore mesuré, déjà dans ta fiche ou suivi' }
      : { bars: 1, reason: 'pas encore mesuré' };
  }
  if (m.popularity < 8) return { bars: 0, reason: `estimation ${m.popularity} < 8 : presque personne ne tape ce mot` };
  const opp = keywordOpportunity(m.popularity, m.difficulty);
  const rankBonus = m.rank != null ? (m.rank <= 10 ? 20 : m.rank <= 50 ? 10 : 0) : 0;
  const rel = inMetadata(c) || c.sources.includes('suivi') ? 10 : 0;
  const s = opp + rankBonus + rel;
  const bars = (s >= 60 ? 4 : s >= 40 ? 3 : s >= 20 ? 2 : 1) as Rec['bars'];
  return { bars, reason: `opportunité ${opp}${rankBonus ? `, tu es #${m.rank}` : ''}${rel ? ', déjà dans ta fiche' : ''}` };
}

/** Valeur d'un mot pour le classement (plus haut = placé en premier). */
export function valueOf(c: Candidate): number {
  if (c.brand) return 10000;
  const m = c.metric;
  if (!m || m.status !== 'ok') return inMetadata(c) ? 25 : c.sources.includes('suivi') ? 30 : 10;
  const opp = keywordOpportunity(m.popularity, m.difficulty);
  const rankBonus = m.rank != null ? (m.rank <= 10 ? 30 : m.rank <= 50 ? 12 : 0) : 0;
  return opp + rankBonus + (inMetadata(c) || c.sources.includes('suivi') ? 8 : 0);
}

/** Présélection (écran 2) : estimation ≥ 20, difficulté < 75, Rec ≥ 2, pas de marque concurrente. */
export function preselect(c: Candidate): boolean {
  if (c.brand) return true;
  if (c.competitor) return false;
  const m = c.metric;
  if (!m || m.status !== 'ok') return inMetadata(c) || c.sources.includes('suivi');
  if (m.rank != null && m.rank <= 10) return true;
  return m.popularity >= 20 && m.difficulty < 75 && recOf(c).bars >= 2;
}

// ── Construction de la proposition ─────────────────────────────────────────────

export type Removed = { word: string; reason: string };
export type LocalePlan = {
  locale: string;
  role: 'primary' | 'overflow' | 'fixed';  // optimisée, débordement choisi, ou laissée telle quelle
  primaryFor: string[];                     // pays choisis où elle est la langue principale
  secondaryFor: string[];                   // pays choisis où elle est secondaire
  exists: boolean;                          // la localisation existe dans l'app
  before: Fields;
  after: Fields;
  added: string[];
  removed: Removed[];
  kept: string[];
  why: string[];
  alerts: Alert[];
};

export type CoverageRow = { term: string; status: 'full' | 'partial' | 'none'; locales: string[]; popularity?: number; rank?: number | null };
export type Coverage = { pct: number; full: number; partial: number; none: number; total: number; estimateCovered: number; rows: CoverageRow[] };

export type Proposal = {
  countries: string[];
  plans: Record<string, LocalePlan>;
  byCountry: Record<string, { locales: string[]; before: Coverage; after: Coverage }>;
  global: { before: Coverage; after: Coverage };
};

export type BuildInput = {
  countries: string[];
  current: Record<string, LocaleMeta>;     // localisations actuelles de l'app
  candidates: Candidate[];                  // toutes, la sélection fait foi
  competitorBrands?: string[];              // mots des marques concurrentes (minuscules)
  overflow?: Record<string, string>;        // locale secondaire → pays pour lequel on la remplit (opt-in)
  locked?: Record<string, Partial<Fields>>; // champs modifiés à la main : on ne les recalcule pas
};

const titleCase = (s: string) => s.replace(/(^|\s)(\p{L})/gu, (_m, a: string, b: string) => a + b.toUpperCase());
const capFirst = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

function phrase(locale: string, term: string): string {
  return locale.startsWith('en') ? titleCase(term) : term;
}

/** Remplit le champ mots-clés (100 caractères, virgules sans espace) avec les mots dans l'ordre donné. */
function fillKeywords(pool: string[], max = LIMITS.keywords): { value: string; placed: string[]; left: string[] } {
  const placed: string[] = [];
  const left: string[] = [];
  let out = '';
  for (const w of pool) {
    const next = out ? `${out},${w}` : w;
    if (next.length <= max) { out = next; placed.push(w); } else left.push(w);
  }
  return { value: out, placed, left };
}

function priorityOf(locale: string, countries: string[]): number {
  let p = 0;
  for (const c of countries) {
    const il = indexedLocalesFor(c);
    if (il.primary === locale) p += 1000 + marketWeight(c);
    else if (il.secondary.includes(locale)) p += 1;
  }
  return p;
}

export function buildProposal(input: BuildInput): Proposal {
  const { countries, current } = input;
  const overflow = input.overflow ?? {};
  const locked = input.locked ?? {};
  const compWords = new Set((input.competitorBrands ?? []).map((w) => w.toLowerCase()));

  // 1. Locales concernées et leur rôle.
  const plans: Record<string, LocalePlan> = {};
  const touch = (locale: string) => {
    if (!plans[locale]) {
      const cur = current[locale];
      const before: Fields = { title: cur?.title ?? '', subtitle: cur?.subtitle ?? '', keywords: cur?.keywords ?? '' };
      plans[locale] = { locale, role: 'fixed', primaryFor: [], secondaryFor: [], exists: !!cur, before, after: { ...before }, added: [], removed: [], kept: [], why: [], alerts: [] };
    }
    return plans[locale];
  };
  for (const c of countries) {
    const il = indexedLocalesFor(c);
    touch(il.primary).primaryFor.push(c);
    for (const s of il.secondary) touch(s).secondaryFor.push(c);
  }
  for (const p of Object.values(plans)) {
    if (!p.exists) continue; // règle 8 : aucune localisation vide n'est créée
    if (p.primaryFor.length > 0) p.role = 'primary';
    else if (overflow[p.locale] && p.secondaryFor.includes(overflow[p.locale])) p.role = 'overflow';
  }

  const selected = input.candidates.filter((c) => c.selected);
  const order = Object.values(plans)
    .filter((p) => p.role !== 'fixed')
    .sort((a, b) => priorityOf(b.locale, countries) - priorityOf(a.locale, countries));

  // Mots retenus d'une locale, du plus fort au plus faible.
  const candsFor = (p: LocalePlan): Candidate[] => {
    const targetCountries = p.role === 'overflow' ? [overflow[p.locale]] : p.primaryFor;
    const pool = selected.filter((c) => targetCountries.includes(c.country) && (p.role === 'overflow'
      ? c.locale === indexedLocalesFor(overflow[p.locale]).primary
      : c.locale === p.locale));
    const byTerm = new Map<string, Candidate>();
    for (const c of pool) {
      const prev = byTerm.get(c.term);
      if (!prev || valueOf(c) > valueOf(prev)) byTerm.set(c.term, c);
    }
    return Array.from(byTerm.values()).sort((a, b) => valueOf(b) - valueOf(a));
  };

  // 2. Titre et sous-titre de chaque locale optimisée (pas de débordement : on n'y touche pas).
  for (const p of order) {
    if (p.role !== 'primary') continue;
    const cands = candsFor(p);
    const { brand, sep, rest } = splitTitle(p.before.title);
    const brandWords = new Set(words(brand).map(stem));
    const retained = new Set<string>();
    for (const c of cands) for (const w of contentWords(c.term)) retained.add(stem(w));
    const deselected = new Set<string>();
    for (const c of input.candidates) {
      if (c.selected || c.brand) continue;
      if (c.locale !== p.locale || !p.primaryFor.includes(c.country)) continue;
      for (const w of contentWords(c.term)) deselected.add(stem(w));
    }
    const bad = (w: string) => compWords.has(w) || (deselected.has(stem(w)) && !retained.has(stem(w)));

    // Titre : on garde l'actuel s'il est valide et que ses mots sont toujours retenus.
    let title = p.before.title;
    const restWords = words(rest).filter((w) => !isFiller(w));
    const titleOk = title.length <= LIMITS.title && !hasEmoji(title) && restWords.every((w) => !bad(w));
    if (locked[p.locale]?.title !== undefined) title = locked[p.locale]!.title!;
    else if (!titleOk || !rest) {
      const room = LIMITS.title - brand.length - sep.length;
      const best = cands.find((c) => !c.brand && !c.competitor && c.term.length <= room && contentWords(c.term).every((w) => !brandWords.has(stem(w))));
      title = best ? `${brand}${sep}${phrase(p.locale, best.term)}` : brand.slice(0, LIMITS.title);
      if (best) p.why.push(`Titre : « ${best.term} » placé après la marque${best.metric?.status === 'ok' ? ` (estimation ${best.metric.popularity}, difficulté ${best.metric.difficulty})` : ''}.`);
      else if (!titleOk) p.why.push('Titre : mots non retenus retirés, la marque reste seule faute de mot qui tienne.');
    }

    // Sous-titre : gardé s'il est valide, sans répéter le titre et sans mot écarté.
    let subtitle = p.before.subtitle;
    const titleSet = new Set(words(title).filter((w) => !isFiller(w)).map(stem));
    const subWords = words(subtitle).filter((w) => !isFiller(w));
    const repeats = subWords.filter((w) => titleSet.has(stem(w)));
    const subOk = subtitle.length > 0 && subtitle.length <= LIMITS.subtitle && !hasEmoji(subtitle)
      && repeats.length === 0 && subWords.every((w) => !bad(w));
    if (locked[p.locale]?.subtitle !== undefined) subtitle = locked[p.locale]!.subtitle!;
    else if (!subOk) {
      const parts: string[] = [];
      let len = 0;
      for (const c of cands) {
        if (c.brand || c.competitor) continue;
        const cw = contentWords(c.term);
        if (cw.some((w) => titleSet.has(stem(w)))) continue;
        const piece = parts.length === 0 ? capFirst(phrase(p.locale, c.term)) : phrase(p.locale, c.term);
        const add = (parts.length ? 3 : 0) + piece.length;
        if (len + add > LIMITS.subtitle) continue;
        parts.push(piece); len += add;
        for (const w of cw) titleSet.add(stem(w));
        if (parts.length === 2) break;
      }
      subtitle = parts.length ? parts.join(' & ') : p.before.subtitle.slice(0, LIMITS.subtitle);
      p.why.push(repeats.length
        ? `Sous-titre refait : il répétait ${repeats.map((r) => `« ${r} »`).join(', ')} du titre.`
        : 'Sous-titre refait avec les mots retenus suivants.');
    }
    p.after.title = title;
    p.after.subtitle = subtitle;
  }

  // 3. Champ mots-clés, locale par locale, dans l'ordre de priorité.
  const finalFields = (locale: string): Fields => plans[locale]?.after ?? { title: '', subtitle: '', keywords: '' };
  const done = new Set<string>(Object.values(plans).filter((p) => p.role === 'fixed').map((p) => p.locale));
  const storefrontsOf = (locale: string) => countries.filter((c) => indexedLocalesFor(c).all.includes(locale));

  for (const p of order) {
    if (locked[p.locale]?.keywords !== undefined) {
      p.after.keywords = locked[p.locale]!.keywords!;
      done.add(p.locale);
      continue;
    }
    const cands = candsFor(p);
    const inTS = new Set(words(`${p.after.title} ${p.after.subtitle}`).map(stem));
    // Mots qui doivent rester ensemble (phrases visées entièrement dans cette locale).
    const phraseWords = new Set<string>();
    if (p.role === 'primary') for (const c of cands) {
      const cw = contentWords(c.term);
      if (cw.length > 1) for (const w of cw) phraseWords.add(stem(w));
    }
    // Un mot est déjà couvert dans TOUTES les vitrines choisies où cette locale compte ?
    const myStorefronts = storefrontsOf(p.locale);
    const coveredElsewhere = (w: string): string | null => {
      if (myStorefronts.length === 0) return null;
      const hits: string[] = [];
      for (const s of myStorefronts) {
        const others = indexedLocalesFor(s).all.filter((l) => l !== p.locale && done.has(l) && plans[l]?.exists);
        const hit = others.find((l) => indexedWords(finalFields(l)).has(stem(w)));
        if (!hit) return null;
        hits.push(`${hit} (${countryName(s)})`);
      }
      return hits.join(', ');
    };

    const seenStem = new Map<string, string>();
    const pool: string[] = [];
    const fillers: string[] = [];
    const kept: string[] = [];
    const excluded = new Set<string>();
    for (const c of input.candidates) if (c.excluded && c.locale === p.locale) for (const w of contentWords(c.term)) excluded.add(stem(w));
    const reasonOf = new Map<string, string>();
    for (const c of cands) {
      if (c.brand || c.competitor) continue;
      const ws = isNoSpaceScript(c.term) ? [c.term.replace(/\s+/g, '')] : words(c.term);
      for (const w of ws) {
        const s = stem(w);
        if (isFiller(w)) { reasonOf.set(w, FREE_WORDS.has(w) ? 'mot gratuit, indexé pour tout le monde' : 'petit mot sans valeur de recherche'); continue; }
        if (inTS.has(s)) { reasonOf.set(w, 'déjà dans le titre ou le sous-titre'); continue; }
        if (compWords.has(w)) { reasonOf.set(w, 'marque concurrente'); continue; }
        if (seenStem.has(s)) { if (seenStem.get(s) !== w) reasonOf.set(w, `singulier/pluriel de « ${seenStem.get(s)} »`); continue; }
        const by = phraseWords.has(s) ? null : coveredElsewhere(w);
        if (by) { reasonOf.set(w, `déjà indexé par ${by}`); seenStem.set(s, w); continue; }
        seenStem.set(s, w);
        pool.push(w);
      }
    }
    if (p.role === 'primary') {
      // S'il reste de la place, les mots actuels non retenus par la règle (mais pas
      // écartés à la main ni invalides) restent plutôt que de laisser le champ vide.
      for (const t of p.before.keywords.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean)) {
        const ws = isNoSpaceScript(t) ? [t.replace(/\s+/g, '')] : words(t);
        if (ws.length !== 1) continue;
        const w = ws[0]; const s = stem(w);
        if (isFiller(w) || inTS.has(s) || compWords.has(w) || seenStem.has(s) || excluded.has(s)) continue;
        if (coveredElsewhere(w)) continue;
        seenStem.set(s, w);
        fillers.push(w);
      }
    }
    if (p.role === 'overflow') {
      // Débordement choisi : les mots du pays visé d'abord, puis ce qui tient des mots actuels.
      for (const t of p.before.keywords.split(',').map((x) => x.trim()).filter(Boolean)) {
        if (!pool.some((w) => stem(w) === stem(t.toLowerCase()))) pool.push(t);
      }
    }
    const fill = fillKeywords([...pool, ...fillers]);
    for (const w of fillers) if (fill.placed.includes(w)) kept.push(w);
    for (const w of fill.left) reasonOf.set(w, p.role === 'overflow'
      ? `remplacé par des mots pour ${countryName(overflow[p.locale])} (débordement choisi)`
      : 'plus de place : moins fort que les mots placés');
    p.after.keywords = fill.value;
    // Mots du champ actuel qui disparaissent : on garde la raison pour la justification.
    if (kept.length) p.why.push(`Gardés faute de mieux (il restait de la place) : ${kept.map((w) => `« ${w} »`).join(', ')}.`);
    (p as LocalePlan & { _reasons?: Map<string, string> })._reasons = reasonOf;
    done.add(p.locale);
  }

  // 4. Comparatif, justification et alertes par locale.
  const candByWord = new Map<string, Candidate>();
  for (const c of selected) for (const w of contentWords(c.term)) {
    const prev = candByWord.get(`${c.locale}|${stem(w)}`);
    if (!prev || valueOf(c) > valueOf(prev)) candByWord.set(`${c.locale}|${stem(w)}`, c);
  }
  const unselectedByWord = new Map<string, Candidate>();
  for (const c of input.candidates) if (!c.selected) for (const w of contentWords(c.term)) unselectedByWord.set(`${c.locale}|${stem(w)}`, c);

  for (const p of Object.values(plans)) {
    const d = diffFields(p.before, p.after);
    p.added = d.added; p.kept = d.kept;
    const reasons = (p as LocalePlan & { _reasons?: Map<string, string> })._reasons;
    delete (p as LocalePlan & { _reasons?: Map<string, string> })._reasons;
    p.removed = d.removed.map((w) => {
      const s = stem(w);
      const r = reasons?.get(w);
      if (r) return { word: w, reason: r };
      const un = unselectedByWord.get(`${p.locale}|${s}`);
      if (un) return { word: w, reason: un.metric?.status === 'ok' ? `non retenu (estimation ${un.metric.popularity}, difficulté ${un.metric.difficulty})` : 'non retenu à l’écran 2' };
      if (FREE_WORDS.has(w)) return { word: w, reason: 'mot gratuit, indexé pour tout le monde' };
      return { word: w, reason: 'plus de place : moins fort que les mots placés' };
    });
    {
      // Retirés du champ mots-clés mais toujours indexés par le titre ou le sous-titre :
      // on le dit, sinon le mot barré au comparatif surprend.
      const ts = new Set(words(`${p.after.title} ${p.after.subtitle}`).map(stem));
      const kwAfter = new Set(p.after.keywords.split(',').map((x) => stem(x.trim().toLowerCase())).filter(Boolean));
      const moved = p.before.keywords.split(',').map((x) => x.trim().toLowerCase())
        .filter((t) => t && !isNoSpaceScript(t) && !kwAfter.has(stem(t)) && words(t).length === 1 && ts.has(stem(words(t)[0])));
      if (moved.length) p.why.push(`Retirés du champ mots-clés, déjà indexés par le titre ou le sous-titre : ${moved.map((w) => `« ${w} »`).join(', ')}.`);
    }
    for (const w of p.added) {
      const c = candByWord.get(`${p.role === 'overflow' ? indexedLocalesFor(overflow[p.locale]).primary : p.locale}|${stem(w)}`);
      if (!c) continue;
      const m = c.metric;
      p.why.push(`« ${w} » ajouté${c.term !== w ? ` (${c.term})` : ''} : ${m?.status === 'ok' ? `estimation ${m.popularity}, difficulté ${m.difficulty}${m.rank ? `, tu es #${m.rank}` : ''}` : 'pas encore mesuré'}, absent aujourd’hui.`);
    }
    if (p.role === 'overflow') {
      const other = storefrontsSacrificed(p.locale, overflow[p.locale]);
      p.alerts.push({ level: 'warning', text: `${p.locale} sert aussi ${other.label} : y mettre des mots pour ${countryName(overflow[p.locale])} remplace ses mots-clés dans sa langue.` });
    }
    if (!p.exists) { p.alerts.push({ level: 'info', text: `${p.locale} n’existe pas encore dans ton app : rien n’est créé ici (crée-la dans Localisation).` }); continue; }
    p.alerts.push(...validateFields(p.locale, p.after, { countries, competitorWords: compWords, otherLocales: storefrontNeighbours(p.locale, countries, plans) }));
  }

  // 5. Couverture avant / après, par pays et au global.
  const byCountry: Proposal['byCountry'] = {};
  const gB: Coverage[] = []; const gA: Coverage[] = [];
  for (const c of countries) {
    const locales = indexedLocalesFor(c).all;
    const phrases = selected.filter((x) => x.country === c && !x.brand);
    const before = coverage(phrases, locales, (l) => (plans[l]?.exists ? plans[l].before : null));
    const after = coverage(phrases, locales, (l) => (plans[l]?.exists ? plans[l].after : null));
    byCountry[c] = { locales, before, after };
    gB.push(before); gA.push(after);
  }
  return { countries, plans, byCountry, global: { before: mergeCoverage(gB), after: mergeCoverage(gA) } };
}

function storefrontsSacrificed(locale: string, forCountry: string): { label: string; count: number } {
  const list: string[] = [];
  for (const c of STOREFRONTS) {
    if (c === forCountry) continue;
    if (indexedLocalesFor(c).all.includes(locale)) list.push(c);
  }
  const primaryIn = list.filter((c) => indexedLocalesFor(c).primary === locale);
  const head = (primaryIn.length ? primaryIn : list).sort((a, b) => marketWeight(b) - marketWeight(a))[0];
  const label = head ? `${countryName(head)}${list.length > 1 ? ` et ${list.length - 1} autre${list.length > 2 ? 's' : ''} vitrine${list.length > 2 ? 's' : ''}` : ''}` : 'd’autres vitrines';
  return { label, count: list.length };
}

/** Les autres locales indexées dans les mêmes vitrines choisies (pour l'alerte de répétition). */
function storefrontNeighbours(locale: string, countries: string[], plans: Record<string, LocalePlan>): { locale: string; country: string; fields: Fields }[] {
  const out: { locale: string; country: string; fields: Fields }[] = [];
  for (const c of countries) {
    const all = indexedLocalesFor(c).all;
    if (!all.includes(locale)) continue;
    for (const l of all) if (l !== locale && plans[l]?.exists) out.push({ locale: l, country: c, fields: plans[l].after });
  }
  return out;
}

// ── Comparatif ─────────────────────────────────────────────────────────────────

function fieldWords(f: Fields): string[] {
  const ws: string[] = [];
  for (const w of words(`${f.title} ${f.subtitle}`)) ws.push(w);
  for (const t of f.keywords.split(',')) {
    if (isNoSpaceScript(t)) { const x = t.trim(); if (x) ws.push(x.toLowerCase()); }
    else for (const w of words(t)) ws.push(w);
  }
  return ws;
}

export function diffFields(before: Fields, after: Fields): { added: string[]; removed: string[]; kept: string[] } {
  const b = Array.from(new Set(fieldWords(before)));
  const a = Array.from(new Set(fieldWords(after)));
  const bs = new Set(b.map(stem));
  const as = new Set(a.map(stem));
  return {
    added: a.filter((w) => !bs.has(stem(w))),
    removed: b.filter((w) => !as.has(stem(w))),
    kept: a.filter((w) => bs.has(stem(w))),
  };
}

// ── Couverture (ASO.dev « Metadata coverage », pondérée par l'estimation) ──────

export function coverage(phrases: Candidate[], locales: string[], fieldsOf: (l: string) => Fields | null): Coverage {
  const rows: CoverageRow[] = [];
  let wSum = 0; let wCov = 0; let est = 0;
  const seen = new Set<string>();
  for (const c of phrases) {
    if (seen.has(c.term)) continue;
    seen.add(c.term);
    const weight = c.metric?.status === 'ok' ? Math.max(1, c.metric.popularity) : 10;
    const fullIn: string[] = [];
    const partIn: string[] = [];
    // couverture partielle : mots présents dans n'importe quelle locale indexée
    const union = new Set<string>();
    for (const l of locales) {
      const f = fieldsOf(l);
      if (!f) continue;
      const r = localeCovers(f, c.term);
      if (r.all && r.total > 0) fullIn.push(l);
      else if (r.some > 0) partIn.push(l);
      if (!isNoSpaceScript(c.term)) for (const w of contentWords(c.term)) if (indexedWords(f).has(stem(w))) union.add(stem(w));
    }
    const total = isNoSpaceScript(c.term) ? 1 : Math.max(1, contentWords(c.term).length);
    const status: CoverageRow['status'] = fullIn.length ? 'full' : (union.size > 0 || partIn.length) ? 'partial' : 'none';
    const frac = status === 'full' ? 1 : status === 'partial' ? 0.5 * (union.size / total) : 0;
    wSum += weight; wCov += weight * frac;
    if (status === 'full' && c.metric?.status === 'ok') est += c.metric.popularity;
    rows.push({ term: c.term, status, locales: fullIn.length ? fullIn : partIn, popularity: c.metric?.status === 'ok' ? c.metric.popularity : undefined, rank: c.metric?.rank });
  }
  rows.sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0));
  return {
    pct: wSum ? Math.round((wCov / wSum) * 100) : 0,
    full: rows.filter((r) => r.status === 'full').length,
    partial: rows.filter((r) => r.status === 'partial').length,
    none: rows.filter((r) => r.status === 'none').length,
    total: rows.length,
    estimateCovered: est,
    rows,
  };
}

function mergeCoverage(list: Coverage[]): Coverage {
  const total = list.reduce((s, c) => s + c.total, 0);
  const pct = total ? Math.round(list.reduce((s, c) => s + c.pct * c.total, 0) / total) : 0;
  return {
    pct, total,
    full: list.reduce((s, c) => s + c.full, 0),
    partial: list.reduce((s, c) => s + c.partial, 0),
    none: list.reduce((s, c) => s + c.none, 0),
    estimateCovered: list.reduce((s, c) => s + c.estimateCovered, 0),
    rows: [],
  };
}

// ── Validation en 3 niveaux (ASO.dev) ──────────────────────────────────────────

export function validateFields(
  locale: string,
  f: Fields,
  ctx: { countries: string[]; competitorWords?: Set<string>; otherLocales?: { locale: string; country: string; fields: Fields }[] },
): Alert[] {
  const out: Alert[] = [];
  const err = (text: string) => out.push({ level: 'error', text });
  const warn = (text: string) => out.push({ level: 'warning', text });
  const info = (text: string) => out.push({ level: 'info', text });

  if (!f.title.trim()) err('Le titre est vide.');
  if (f.title.length > LIMITS.title) err(`Titre trop long : ${f.title.length}/${LIMITS.title}.`);
  if (f.subtitle.length > LIMITS.subtitle) err(`Sous-titre trop long : ${f.subtitle.length}/${LIMITS.subtitle}.`);
  if (f.keywords.length > LIMITS.keywords) err(`Mots-clés trop longs : ${f.keywords.length}/${LIMITS.keywords}.`);
  if (hasEmoji(f.title) || hasEmoji(f.subtitle) || hasEmoji(f.keywords)) err('Emoji interdit dans le titre, le sous-titre ou les mots-clés.');
  const cnIndexed = ctx.countries.includes('cn') && indexedLocalesFor('cn').all.includes(locale);
  if (cnIndexed && words(`${f.title} ${f.subtitle} ${f.keywords.replace(/,/g, ' ')}`).includes('ai')) {
    err('« AI » dans une locale indexée en Chine continentale : Apple refuse la fiche là-bas.');
  }

  const tw = words(f.title).filter((w) => !isFiller(w));
  const sw = words(f.subtitle).filter((w) => !isFiller(w));
  const tset = new Set(tw.map(stem));
  const rep = Array.from(new Set(sw.filter((w) => tset.has(stem(w)))));
  if (rep.length) warn(`Répété entre titre et sous-titre : ${rep.map((w) => `« ${w} »`).join(', ')} (Apple ne l'indexe qu'une fois).`);
  const rest = splitTitle(f.title).rest.trim().toLowerCase();
  if (rest && f.subtitle.trim().toLowerCase() === rest) warn('Le sous-titre recopie le titre.');
  if (ctx.competitorWords && ctx.competitorWords.size) {
    const all = words(`${f.title} ${f.subtitle} ${f.keywords.replace(/,/g, ' ')}`);
    const hit = Array.from(new Set(all.filter((w) => ctx.competitorWords!.has(w))));
    if (hit.length) warn(`Marque concurrente dans la fiche : ${hit.map((w) => `« ${w} »`).join(', ')} (Apple peut refuser).`);
  }

  const terms = f.keywords.split(',').map((t) => t.trim()).filter(Boolean);
  const ts = new Set(words(`${f.title} ${f.subtitle}`).map(stem));
  const inTS = Array.from(new Set(terms.filter((t) => !isNoSpaceScript(t) && words(t).length > 0 && words(t).every((w) => ts.has(stem(w)) || isFiller(w)))));
  if (inTS.length) warn(`Déjà dans le titre ou le sous-titre : ${inTS.map((w) => `« ${w} »`).join(', ')}.`);
  const lower = terms.map((t) => t.toLowerCase());
  const dups = Array.from(new Set(lower.filter((t, i) => lower.indexOf(t) !== i)));
  if (dups.length) warn(`Mots-clés en double : ${dups.join(', ')}.`);

  // Répétitions entre locales d'une même vitrine (la marque, forcément répétée, est ignorée).
  const brandWords = new Set(words(splitTitle(f.title).brand).map(stem));
  const byCountry = new Map<string, { words: Set<string>; locales: Set<string> }>();
  const mine = indexedWords(f);
  for (const o of ctx.otherLocales ?? []) {
    const theirs = indexedWords(o.fields);
    const shared = Array.from(mine).filter((w) => theirs.has(w) && !isFiller(w) && !brandWords.has(w) && w.length > 2);
    if (!shared.length) continue;
    const e = byCountry.get(o.country) ?? { words: new Set<string>(), locales: new Set<string>() };
    shared.forEach((w) => e.words.add(w));
    e.locales.add(o.locale);
    byCountry.set(o.country, e);
  }
  byCountry.forEach((e, country) => {
    const ws = Array.from(e.words);
    info(`${countryName(country)} : ${ws.slice(0, 5).map((w) => `« ${w} »`).join(', ')}${ws.length > 5 ? ` et ${ws.length - 5} autres` : ''} aussi dans ${Array.from(e.locales).join(', ')} : ${ws.length > 1 ? 'ils ne comptent' : 'il ne compte'} qu'une fois dans cette vitrine.`);
  });

  const free = Array.from(new Set(terms.filter((t) => FREE_WORDS.has(t.toLowerCase()))));
  if (free.length) info(`Mots gratuits inutiles dans le champ : ${free.join(', ')} (indexés pour tout le monde).`);
  const st = new Map<string, string>();
  const plur: string[] = [];
  for (const t of terms) {
    if (words(t).length !== 1) continue;
    const s = stem(t.toLowerCase());
    if (st.has(s) && st.get(s) !== t.toLowerCase()) plur.push(`${st.get(s)}/${t}`); else st.set(s, t.toLowerCase());
  }
  if (plur.length) info(`Singulier et pluriel : ${plur.join(', ')} (Apple les regroupe).`);
  if (/,\s/.test(f.keywords)) info('Espaces après les virgules : chacun coûte un caractère.');
  const free100 = LIMITS.keywords - f.keywords.length;
  if (f.keywords.length > 0 && free100 >= 10) info(`${free100} caractères libres dans le champ mots-clés.`);
  return out;
}

/** Couleur d'un compteur de caractères (App Radar / Asodesk) : vert ≥ 90 %, ambre, rouge < 50 % ou dépassé. */
export function counterTone(len: number, max: number): 'green' | 'amber' | 'red' {
  if (len > max) return 'red';
  const r = len / max;
  if (r >= 0.9) return 'green';
  if (r < 0.5) return 'red';
  return 'amber';
}
