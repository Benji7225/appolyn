// Shared ASO helpers: App Store locales, character limits, and a real
// (non-AI) metadata audit. The audit only uses computable facts about the
// metadata, no mock data.

export const LIMITS = {
  title: 30,
  subtitle: 30,
  keywords: 100,
  description: 4000,
  promotional_text: 170,
} as const;

// Les 50 langues de l'App Store (codes « locale shortcodes » de l'API App Store
// Connect, page Apple relevée le 11/12/2026). Le pays ne sert qu'au drapeau ; pour
// une langue parlée dans plusieurs pays, on prend la vitrine la plus représentative.
// Norvégien = « no » (et non « nb ») : c'est le code que renvoie App Store Connect.
export const ASC_LOCALES: { code: string; label: string; country: string }[] = [
  { code: 'ar-SA', label: 'Arabe', country: 'sa' },
  { code: 'bn-BD', label: 'Bengali', country: 'bd' },
  { code: 'ca', label: 'Catalan', country: 'es' },
  { code: 'zh-Hans', label: 'Chinois (simplifié)', country: 'cn' },
  { code: 'zh-Hant', label: 'Chinois (traditionnel)', country: 'tw' },
  { code: 'hr', label: 'Croate', country: 'hr' },
  { code: 'cs', label: 'Tchèque', country: 'cz' },
  { code: 'da', label: 'Danois', country: 'dk' },
  { code: 'nl-NL', label: 'Néerlandais', country: 'nl' },
  { code: 'en-AU', label: 'Anglais (Australie)', country: 'au' },
  { code: 'en-CA', label: 'Anglais (Canada)', country: 'ca' },
  { code: 'en-GB', label: 'Anglais (R-U)', country: 'gb' },
  { code: 'en-US', label: 'Anglais (US)', country: 'us' },
  { code: 'fi', label: 'Finnois', country: 'fi' },
  { code: 'fr-FR', label: 'Français', country: 'fr' },
  { code: 'fr-CA', label: 'Français (Canada)', country: 'ca' },
  { code: 'de-DE', label: 'Allemand', country: 'de' },
  { code: 'el', label: 'Grec', country: 'gr' },
  { code: 'gu-IN', label: 'Gujarati', country: 'in' },
  { code: 'he', label: 'Hébreu', country: 'il' },
  { code: 'hi', label: 'Hindi', country: 'in' },
  { code: 'hu', label: 'Hongrois', country: 'hu' },
  { code: 'id', label: 'Indonésien', country: 'id' },
  { code: 'it', label: 'Italien', country: 'it' },
  { code: 'ja', label: 'Japonais', country: 'jp' },
  { code: 'kn-IN', label: 'Kannada', country: 'in' },
  { code: 'ko', label: 'Coréen', country: 'kr' },
  { code: 'ms', label: 'Malais', country: 'my' },
  { code: 'ml-IN', label: 'Malayalam', country: 'in' },
  { code: 'mr-IN', label: 'Marathi', country: 'in' },
  { code: 'no', label: 'Norvégien', country: 'no' },
  { code: 'or-IN', label: 'Odia', country: 'in' },
  { code: 'pl', label: 'Polonais', country: 'pl' },
  { code: 'pt-BR', label: 'Portugais (Brésil)', country: 'br' },
  { code: 'pt-PT', label: 'Portugais (Portugal)', country: 'pt' },
  { code: 'pa-IN', label: 'Pendjabi', country: 'in' },
  { code: 'ro', label: 'Roumain', country: 'ro' },
  { code: 'ru', label: 'Russe', country: 'ru' },
  { code: 'sk', label: 'Slovaque', country: 'sk' },
  { code: 'sl-SI', label: 'Slovène', country: 'si' },
  { code: 'es-MX', label: 'Espagnol (Mexique)', country: 'mx' },
  { code: 'es-ES', label: 'Espagnol (Espagne)', country: 'es' },
  { code: 'sv', label: 'Suédois', country: 'se' },
  { code: 'ta-IN', label: 'Tamoul', country: 'in' },
  { code: 'te-IN', label: 'Télougou', country: 'in' },
  { code: 'th', label: 'Thaï', country: 'th' },
  { code: 'tr', label: 'Turc', country: 'tr' },
  { code: 'uk', label: 'Ukrainien', country: 'ua' },
  { code: 'ur-PK', label: 'Ourdou', country: 'pk' },
  { code: 'vi', label: 'Vietnamien', country: 'vn' },
];

/** Libellé français d'une locale App Store (repli : le code). */
export const localeLabel = (code: string): string => ASC_LOCALES.find((l) => l.code === code)?.label ?? code;

export function localeLabelForCountry(country: string): string {
  return ASC_LOCALES.find((l) => l.country === country)?.label ?? country.toUpperCase();
}

export type AuditSeverity = 'warning' | 'tip';
// Taille RELATIVE du marché App Store par pays (indice de dépense consommateur).
// Sert à prioriser les langues à localiser EN PREMIER : on attaque les gros marchés
// (là où est le revenu) avant les petits. Valeurs approximatives mais réalistes.
export const MARKET_SIZE: Record<string, number> = {
  us: 100, cn: 96, jp: 86, gb: 70, kr: 66, de: 60, fr: 55, ca: 50, au: 48, tw: 44,
  ru: 42, it: 40, es: 38, nl: 36, br: 34, in: 33, mx: 31, hk: 30, sa: 30, ch: 29,
  se: 28, ae: 28, tr: 27, th: 26, sg: 26, no: 25, dk: 25, pl: 24, id: 24, be: 23,
  at: 22, fi: 22, vn: 21, my: 21, za: 20, il: 20, pt: 19, cz: 18, gr: 17, hu: 16, hr: 12,
};
export const marketWeight = (country: string): number => MARKET_SIZE[(country || '').toLowerCase()] ?? 18;

export type AuditFinding = { severity: AuditSeverity; message: string };
export type AuditResult = { score: number; findings: AuditFinding[] };

export type AuditableFields = {
  title: string;
  subtitle: string;
  keywords: string;
  description: string;
  promotional_text: string;
};

// Generic, low-signal words that usually waste keyword space.
const WASTEFUL = new Set([
  'app', 'apps', 'the', 'and', 'for', 'with', 'your', 'free', 'best', 'top',
  'a', 'an', 'of', 'to', 'in', 'on', 'is', 'it',
]);

function tokenize(s: string): string[] {
  return (s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);
}

const stemOf = (w: string) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w);

// Returns a 0-100 score and a list of concrete, actionable findings. The score
// is split into weighted buckets that reflect real App Store ranking leverage
// (title 30, subtitle 18, keywords 27, description 18, promo 7). Each deduction
// maps to an explainable finding — never a vague "quality" opinion. It judges
// how well the metadata is BUILT for search and conversion, not the prose taste.
export function auditMetadata(f: AuditableFields): AuditResult {
  const findings: AuditFinding[] = [];

  const title = (f.title ?? '').trim();
  const subtitle = (f.subtitle ?? '').trim();
  const keywordsRaw = f.keywords ?? '';
  const description = (f.description ?? '').trim();
  const promo = (f.promotional_text ?? '').trim();

  const titleWords = tokenize(title);
  const subWords = tokenize(subtitle);
  const kWords = tokenize(keywordsRaw);
  const clampBucket = (n: number, max: number) => Math.max(0, Math.min(max, n));

  // ── Title — 30 pts (strongest ranking field) ──────────────────────────────
  let titleS = 30;
  if (title.length === 0) {
    titleS = 0;
    findings.push({ severity: 'warning', message: 'Le titre est vide. C’est le champ qui pèse le plus dans le classement App Store.' });
  } else {
    if (title.length < 15) { titleS -= 10; findings.push({ severity: 'tip', message: `Le titre n’utilise que ${title.length}/${LIMITS.title} caractères. Ajoute un mot-clé fort.` }); }
    else if (title.length < 23) { titleS -= 4; findings.push({ severity: 'tip', message: `Le titre utilise ${title.length}/${LIMITS.title} caractères, tu peux encore caser un mot-clé.` }); }
    if (titleWords.filter((w) => !WASTEFUL.has(w)).length <= 1) {
      titleS -= 12;
      findings.push({ severity: 'warning', message: 'Le titre se limite quasiment au nom de l’app. Ajoute un mot-clé descriptif (ex. « Marque – Versets & Prière »).' });
    }
  }
  titleS = clampBucket(titleS, 30);

  // ── Subtitle — 18 pts (indexed, high value) ───────────────────────────────
  let subS = 18;
  if (subtitle.length === 0) {
    subS = 0;
    findings.push({ severity: 'warning', message: 'Le sous-titre est vide. Il est indexé : remplis-le avec des mots-clés différents du titre.' });
  } else {
    if (subtitle.length < 15) { subS -= 6; findings.push({ severity: 'tip', message: `Le sous-titre n’utilise que ${subtitle.length}/${LIMITS.subtitle} caractères.` }); }
    else if (subtitle.length < 23) { subS -= 3; }
    const titleSet = new Set(titleWords);
    const newWords = subWords.filter((w) => !titleSet.has(w) && !WASTEFUL.has(w));
    if (subWords.length > 0 && newWords.length === 0) {
      subS -= 8;
      findings.push({ severity: 'warning', message: 'Le sous-titre répète les mots du titre. Sers-t’en pour couvrir de NOUVEAUX mots-clés.' });
    }
  }
  subS = clampBucket(subS, 18);

  // ── Keywords field — 27 pts ───────────────────────────────────────────────
  let kwS = 27;
  if (keywordsRaw.trim().length === 0) {
    kwS = 0;
    findings.push({ severity: 'warning', message: 'Le champ mots-clés est vide : 100 caractères indexables inutilisés.' });
  } else {
    if (keywordsRaw.length < 70) { kwS -= 8; findings.push({ severity: 'tip', message: `Le champ mots-clés utilise ${keywordsRaw.length}/${LIMITS.keywords} caractères. Chaque caractère est une chance de ranking.` }); }
    else if (keywordsRaw.length < 90) { kwS -= 3; }

    const spaceMatches = keywordsRaw.match(/,\s/g);
    if (spaceMatches && spaceMatches.length > 0) { kwS -= 3; findings.push({ severity: 'tip', message: `Enlève les espaces après les virgules des mots-clés (~${spaceMatches.length} caractères gaspillés).` }); }

    const kTerms = keywordsRaw.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);
    const dupTerms = Array.from(new Set(kTerms.filter((t, i) => kTerms.indexOf(t) !== i)));
    if (dupTerms.length > 0) { kwS -= 3; findings.push({ severity: 'tip', message: `Mots-clés en double : ${dupTerms.join(', ')}.` }); }

    // Words already indexed via title/subtitle (Apple indexes each word once)
    const titleSubWords = new Set([...titleWords, ...subWords]);
    const overlap = Array.from(new Set(kWords)).filter((w) => titleSubWords.has(w));
    if (overlap.length > 0) {
      const recoverable = overlap.reduce((a, w) => a + w.length + 1, 0);
      kwS -= Math.min(10, overlap.length * 3);
      findings.push({ severity: 'warning', message: `Ces mots sont déjà dans ton titre/sous-titre, les répéter ici gaspille de la place : ${overlap.join(', ')} (~${recoverable} caractères récupérables).` });
    }

    // Singular/plural redundancy (Apple stems, so "verse" + "verses" is wasteful)
    const stems: Record<string, string[]> = {};
    for (const w of Array.from(new Set(kWords))) { const s = stemOf(w); (stems[s] ??= []).push(w); }
    const redundant = Object.values(stems).filter((g) => g.length > 1).map((g) => g.join('/'));
    if (redundant.length > 0) { kwS -= Math.min(4, redundant.length * 2); findings.push({ severity: 'tip', message: `Singulier + pluriel redondants (Apple gère les deux) : ${redundant.join(', ')}.` }); }

    const waste = Array.from(new Set(kWords)).filter((w) => WASTEFUL.has(w));
    if (waste.length > 0) { kwS -= 2; findings.push({ severity: 'tip', message: `Mots-clés génériques à retirer : ${waste.join(', ')}.` }); }
  }
  kwS = clampBucket(kwS, 27);

  // Breadth: distinct, meaningful terms across all three indexed fields. Few
  // unique terms = you can only rank for a handful of searches.
  const indexable = new Set([...titleWords, ...subWords, ...kWords].filter((w) => !WASTEFUL.has(w)));
  if (title.length > 0 || subtitle.length > 0 || keywordsRaw.trim().length > 0) {
    if (indexable.size < 8) { kwS = clampBucket(kwS - 4, 27); findings.push({ severity: 'tip', message: `Peu de mots-clés distincts (${indexable.size}). Couvre plus de termes de recherche pour être trouvé plus souvent.` }); }
  }

  // ── Description — 18 pts (conversion; not indexed for keywords on iOS) ─────
  let descS = 18;
  if (description.length === 0) {
    descS = 0;
    findings.push({ severity: 'warning', message: 'La description est vide. Elle ne sert pas au ranking iOS mais c’est elle qui convertit le visiteur en installation.' });
  } else {
    if (description.length < 200) { descS -= 8; findings.push({ severity: 'tip', message: 'Description très courte. Développe les bénéfices, c’est ce qui transforme la visite en installation.' }); }
    else if (description.length < 600) { descS -= 3; }
    const firstLine = description.split('\n')[0].trim();
    if (firstLine.length < 30) { descS -= 4; findings.push({ severity: 'tip', message: 'La 1re ligne est ce qu’on voit avant « plus ». Mets-y une vraie accroche.' }); }
    if (description.length > 700 && !description.includes('\n')) { descS -= 3; findings.push({ severity: 'tip', message: 'Bloc de texte compact. Aère avec des sauts de ligne et des paragraphes pour la lisibilité.' }); }
  }
  descS = clampBucket(descS, 18);

  // ── Promotional text — 7 pts ──────────────────────────────────────────────
  let promoS = 7;
  if (promo.length === 0) {
    promoS = 0;
    findings.push({ severity: 'tip', message: 'Pas de texte promotionnel. Modifiable sans nouvelle version, parfait pour annoncer une promo ou une nouveauté.' });
  }

  const score = Math.max(0, Math.min(100, Math.round(titleS + subS + kwS + descS + promoS)));
  // Surface the most important issues first.
  findings.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'warning' ? -1 : 1));
  return { score, findings };
}

// ── Nettoyage automatique du champ mots-clés (sans IA, déterministe) ──────────
// Applique exactement les règles que l'audit signale : espaces après virgules,
// doublons, mots déjà indexés via titre/sous-titre (Apple n'indexe chaque mot
// qu'une fois), singulier/pluriel redondants, mots génériques. Renvoie le champ
// nettoyé et la raison de chaque retrait, pour que le dev garde la main.
export type KeywordCleanup = {
  cleaned: string;
  removed: { term: string; reason: string }[];
  charsSaved: number;
};

export function cleanKeywords(f: { title: string; subtitle: string; keywords: string }): KeywordCleanup {
  const raw = f.keywords ?? '';
  const indexed = new Set([...tokenize(f.title ?? ''), ...tokenize(f.subtitle ?? '')]);
  const seenTerms = new Set<string>();
  const seenStems = new Map<string, string>();
  const kept: string[] = [];
  const removed: { term: string; reason: string }[] = [];

  for (const piece of raw.split(',')) {
    const term = piece.trim().replace(/\s+/g, ' ');
    if (!term) continue;
    const key = term.toLowerCase();
    const words = tokenize(term);
    if (seenTerms.has(key)) { removed.push({ term, reason: 'doublon' }); continue; }
    if (words.length > 0 && words.every((w) => WASTEFUL.has(w))) { removed.push({ term, reason: 'mot générique' }); continue; }
    if (words.length > 0 && words.every((w) => indexed.has(w))) { removed.push({ term, reason: 'déjà dans le titre ou le sous-titre' }); continue; }
    if (words.length === 1) {
      const stem = stemOf(words[0]);
      const prev = seenStems.get(stem);
      if (prev) { removed.push({ term, reason: `singulier/pluriel de « ${prev} »` }); continue; }
      seenStems.set(stem, term);
    }
    seenTerms.add(key);
    kept.push(term);
  }

  const cleaned = kept.join(',');
  return { cleaned, removed, charsSaved: Math.max(0, raw.length - cleaned.length) };
}

// ── Real keyword metrics, derived from live App Store data ───────────────────
// Apple does not expose true search volume without an Apple Search Ads account,
// so instead of inventing numbers we compute honest, transparent proxies from the
// apps that actually rank for a term (via the iTunes Search API):
//   - difficulty  = how entrenched the top competitors are (rating volume + how
//                   many of them target the keyword in their title)
//   - popularity  = a demand estimate from the aggregate traction of the apps
//                   ranking for the term
//   - appRanking  = the user's real position, matched by App Store id
//                   (apps.asc_app_id == iTunes trackId)
// No mock data, no random numbers. Every value is a function of real results.
export type RankedApp = {
  trackId?: number;
  trackName?: string;
  userRatingCount?: number;
};

export type KeywordMetrics = {
  popularity: number;          // 0-100, estimated search demand
  difficulty: number;          // 0-100, how hard the term is to rank for
  appRanking: number | null;   // user's real position, or null if not in the sample
  sampleSize: number;          // number of ranking apps analysed (transparency)
};

export function computeKeywordMetrics(
  apps: RankedApp[],
  keyword: string,
  userAscAppId?: string | null,
): KeywordMetrics {
  const sample = (apps ?? []).filter((a) => a && typeof a.trackId === 'number');
  const top = sample.slice(0, 10);
  const kw = keyword.trim().toLowerCase();
  const score = (n: number) => Math.max(1, Math.min(99, Math.round(n)));

  let difficulty = 0;
  let popularity = 0;
  if (top.length > 0) {
    // Difficulty: average competitor strength (log-scaled rating volume), with a
    // bonus when the top apps explicitly target the keyword in their title.
    const avgLog = top.reduce((s, a) => s + Math.log10((a.userRatingCount ?? 0) + 1), 0) / top.length;
    const strength = Math.min(85, (avgLog / 6.5) * 85); // ~3M avg ratings -> 85
    const titleMatch = kw
      ? top.filter((a) => (a.trackName ?? '').toLowerCase().includes(kw)).length / top.length
      : 0;
    difficulty = score(strength + titleMatch * 15);

    // Popularity: demand proxy from total traction of the ranking apps.
    const totalRatings = top.reduce((s, a) => s + (a.userRatingCount ?? 0), 0);
    popularity = score((Math.log10(totalRatings + 1) / 7.3) * 100); // ~20M total -> 100
  }

  let appRanking: number | null = null;
  if (userAscAppId) {
    const target = Number(userAscAppId);
    if (!Number.isNaN(target)) {
      const idx = sample.findIndex((a) => Number(a.trackId) === target);
      if (idx >= 0) appRanking = idx + 1;
    }
  }

  return { popularity, difficulty, appRanking, sampleSize: sample.length };
}

/**
 * Opportunité d'un mot-clé (0-100) : demande élevée ET concurrence faible.
 * Dérivée uniquement des deux métriques réelles (popularité, difficulté) :
 * popularité × (100 − difficulté) / 100. Aucune donnée supplémentaire.
 */
export function keywordOpportunity(popularity: number, difficulty: number): number {
  const p = Math.max(0, Math.min(100, popularity));
  const d = Math.max(0, Math.min(100, difficulty));
  return Math.round((p * (100 - d)) / 100);
}

export type OpportunityLabel = { text: string; tone: 'good' | 'mid' | 'low' };

export function opportunityLabel(score: number): OpportunityLabel {
  if (score >= 40) return { text: 'À viser', tone: 'good' };
  if (score >= 20) return { text: 'Correct', tone: 'mid' };
  return { text: 'Difficile', tone: 'low' };
}

// ── Estimation, bandes de couleur et note d'un terme (refonte Mots-clés, 11/12/2026) ──

/**
 * La « popularité » calculée ci-dessus N'EST PAS un volume de recherche : c'est
 * la taille (en avis) des 10 premières apps qui sortent sur le mot. Tant que la
 * popularité Apple Ads n'est pas branchée, on l'affiche sous le nom « Estimation »
 * avec ce texte, jamais comme une popularité.
 */
export const ESTIMATE_NOTE =
  "Estimation calculée à partir des avis des 10 premières apps qui sortent sur ce mot. Ce n'est pas un volume de recherche : la popularité Apple (Apple Ads, de 5 à 100) n'est pas encore branchée.";

export type Band = { label: string; tone: 'muted' | 'low' | 'mid' | 'high' | 'top' };

/** Bandes de popularité d'ASO.dev : 0-5, 6-19, 20-59, 60-84, 85-100. */
export function popularityBand(v: number): Band {
  if (v <= 5) return { label: 'très faible', tone: 'muted' };
  if (v <= 19) return { label: 'faible', tone: 'low' };
  if (v <= 59) return { label: 'moyenne', tone: 'mid' };
  if (v <= 84) return { label: 'haute', tone: 'high' };
  return { label: 'très haute', tone: 'top' };
}

/** Bandes de difficulté d'Appfigures (0-9, 10-19, 20-59, 60-84, 85-100), rouge dès 75 (seuil d'Astro). */
export function difficultyBand(v: number): Band & { red: boolean } {
  const red = v >= 75;
  if (v <= 9) return { label: 'très faible', tone: 'top', red };
  if (v <= 19) return { label: 'faible', tone: 'high', red };
  if (v <= 59) return { label: 'moyenne', tone: 'mid', red };
  if (v <= 84) return { label: 'haute', tone: 'low', red };
  return { label: 'très haute', tone: 'low', red };
}

/** Nombre de résultats demandés à la recherche App Store (iTunes Search) pour situer l'app. */
export const RANK_DEPTH = 200;

/** Libellé du rang : recherche web de l'App Store, pas la recherche personnalisée de l'iPhone. */
export const RANK_SOURCE_NOTE =
  "Position de ton app parmi les 200 premiers résultats de la recherche App Store (web, API iTunes Search). La recherche de l'iPhone, personnalisée et avec publicité, peut différer.";

/** Valeur (0..1) d'un terme pour l'app, d'après la concurrence réelle (même règle que /api/aso-score). */
export function termValue(difficulty: number, popularity: number, ranks: boolean): { v: number; verdict: string } {
  let v: number;
  let verdict: string;
  if (difficulty <= 35) { v = 1.0; verdict = 'jouable'; }
  else if (difficulty <= 55) { v = 0.7; verdict = 'accessible'; }
  else if (difficulty <= 70) { v = 0.45; verdict = 'difficile'; }
  else if (difficulty <= 85) { v = 0.25; verdict = 'très difficile'; }
  else { v = 0.1; verdict = 'saturé'; }
  if (ranks) { v = Math.min(1, v + 0.2); verdict = 'tu rankes'; }
  if (popularity < 8) { v = Math.min(v, 0.5); verdict = 'peu recherché'; }
  return { v, verdict };
}

/** Termes du champ mots-clés (séparés par des virgules), sans doublon, dans l'ordre. */
export function keywordTerms(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const piece of (raw ?? '').split(',')) {
    const t = piece.trim().replace(/\s+/g, ' ');
    const k = t.toLowerCase();
    if (!t || seen.has(k)) continue;
    seen.add(k);
    out.push(t);
  }
  return out;
}

/**
 * Indicateur « X économisés, Y libres » à la Appfigures : caractères récupérables
 * par le nettoyage (doublons, espaces, mots déjà dans le titre ou le sous-titre,
 * pluriels, mots génériques) et caractères encore libres sur les 100.
 */
export function keywordFieldBudget(f: { title: string; subtitle: string; keywords: string }): { used: number; free: number; saved: number; after: number } {
  const used = (f.keywords ?? '').length;
  const c = cleanKeywords(f);
  const after = c.cleaned.length;
  return { used, free: Math.max(0, LIMITS.keywords - used), saved: Math.max(0, used - after), after };
}
