// Langues indexées par vitrine de l'App Store : pour chaque pays, la langue
// principale et les langues secondaires dont Apple indexe le titre, le sous-titre
// et le champ mots-clés dans la recherche de ce pays.
//
// Source : Apple, « App Store localizations »
//   https://developer.apple.com/help/app-store-connect/reference/app-information/app-store-localizations
// relevée le 11/12/2026 (175 vitrines). Codes des langues : « locale shortcodes » de
// l'API App Store Connect (Norvégien = « no », Bengali = « bn-BD », etc.).
// Les vitrines absentes de la table ci-dessous n'indexent que l'anglais (R-U).
//
// Faits vérifiés : aux États-Unis, en-GB et fr-CA ne sont PAS indexés ; les locales
// secondaires des États-Unis sont es-MX, fr-FR, zh-Hans, zh-Hant, ar-SA, ko, pt-BR, ru, vi.

import { APP_STORE_COUNTRIES } from '@/lib/app-store-countries';
import { marketWeight as marketWeightOf } from '@/lib/aso';

type Entry = [primary: string, secondary: string[]];

const DEFAULT: Entry = ['en-GB', []];

// Vitrines dont l'indexation diffère de « anglais (R-U) seul ».
const OVERRIDES: Record<string, Entry> = {
  ae: ['en-GB', ['ar-SA']],
  ar: ['es-MX', ['en-GB']],
  at: ['de-DE', ['en-GB']],
  au: ['en-AU', ['en-GB']],
  ba: ['en-GB', ['hr']],
  be: ['en-GB', ['nl-NL', 'fr-FR']],
  bf: ['en-GB', ['fr-FR']],
  bh: ['en-GB', ['ar-SA']],
  bj: ['en-GB', ['fr-FR']],
  bo: ['es-MX', ['en-GB']],
  br: ['pt-BR', ['en-GB']],
  bz: ['en-GB', ['es-MX']],
  ca: ['en-CA', ['fr-CA']],
  cd: ['en-GB', ['fr-FR']],
  cg: ['en-GB', ['fr-FR']],
  ch: ['de-DE', ['en-GB', 'fr-FR', 'it']],
  ci: ['fr-FR', ['en-GB']],
  cl: ['es-MX', ['en-GB']],
  cm: ['fr-FR', ['en-GB']],
  cn: ['zh-Hans', ['en-GB']],
  co: ['es-MX', ['en-GB']],
  cr: ['es-MX', ['en-GB']],
  cy: ['en-GB', ['el', 'tr']],
  cz: ['en-GB', ['cs']],
  de: ['de-DE', ['en-GB']],
  dk: ['en-GB', ['da']],
  do: ['es-MX', ['en-GB']],
  dz: ['en-GB', ['ar-SA', 'fr-FR']],
  ec: ['es-MX', ['en-GB']],
  eg: ['en-GB', ['ar-SA', 'fr-FR']],
  es: ['es-ES', ['ca', 'en-GB']],
  fi: ['en-GB', ['fi']],
  fr: ['fr-FR', ['en-GB']],
  ga: ['fr-FR', ['en-GB']],
  gr: ['en-GB', ['el']],
  gt: ['es-MX', ['en-GB']],
  gw: ['en-GB', ['fr-FR']],
  gy: ['en-GB', ['fr-FR']],
  hk: ['zh-Hant', ['en-GB']],
  hn: ['es-MX', ['en-GB']],
  hr: ['en-GB', ['hr']],
  hu: ['en-GB', ['hu']],
  id: ['en-GB', ['id']],
  il: ['en-GB', ['he']],
  in: ['en-GB', ['bn-BD', 'gu-IN', 'hi', 'kn-IN', 'ml-IN', 'mr-IN', 'or-IN', 'pa-IN', 'ta-IN', 'te-IN', 'ur-PK']],
  iq: ['en-GB', ['ar-SA']],
  it: ['it', ['en-GB']],
  jo: ['en-GB', ['ar-SA']],
  jp: ['ja', ['en-US']],
  kh: ['en-GB', ['fr-FR']],
  kr: ['ko', ['en-GB']],
  kw: ['en-GB', ['ar-SA']],
  la: ['en-GB', ['fr-FR']],
  lb: ['en-GB', ['ar-SA', 'fr-FR']],
  lu: ['en-GB', ['fr-FR', 'de-DE']],
  ly: ['en-GB', ['ar-SA']],
  ma: ['en-GB', ['ar-SA', 'fr-FR']],
  me: ['en-GB', ['hr']],
  mg: ['en-GB', ['fr-FR']],
  ml: ['en-GB', ['fr-FR']],
  mo: ['zh-Hant', ['en-GB']],
  mr: ['en-GB', ['ar-SA', 'fr-FR']],
  mu: ['en-GB', ['fr-FR']],
  mx: ['es-MX', ['en-GB']],
  my: ['en-GB', ['ms']],
  ne: ['en-GB', ['fr-FR']],
  ni: ['es-MX', ['en-GB']],
  nl: ['nl-NL', ['en-GB']],
  no: ['en-GB', ['no']],
  nz: ['en-AU', ['en-GB']],
  om: ['en-GB', ['ar-SA']],
  pa: ['es-MX', ['en-GB']],
  pe: ['es-MX', ['en-GB']],
  pk: ['en-GB', ['ur-PK']],
  pl: ['en-GB', ['pl']],
  pt: ['pt-PT', ['en-GB']],
  py: ['es-MX', ['en-GB']],
  qa: ['en-GB', ['ar-SA']],
  ro: ['en-GB', ['ro']],
  rs: ['en-GB', ['hr']],
  ru: ['ru', ['en-GB', 'uk']],
  rw: ['en-GB', ['fr-FR']],
  sa: ['en-GB', ['ar-SA']],
  sc: ['en-GB', ['fr-FR']],
  se: ['sv', ['en-GB']],
  sg: ['en-GB', ['zh-Hans']],
  si: ['en-GB', ['sl-SI']],
  sk: ['en-GB', ['sk']],
  sn: ['en-GB', ['fr-FR']],
  sr: ['en-GB', ['nl-NL']],
  sv: ['es-MX', ['en-GB']],
  td: ['en-GB', ['fr-FR']],
  th: ['en-GB', ['th']],
  tn: ['en-GB', ['ar-SA', 'fr-FR']],
  tr: ['en-GB', ['tr']],
  tt: ['en-GB', ['fr-FR']],
  tw: ['zh-Hant', ['en-GB']],
  ua: ['en-GB', ['ru', 'uk']],
  us: ['en-US', ['ar-SA', 'zh-Hans', 'zh-Hant', 'fr-FR', 'ko', 'pt-BR', 'ru', 'es-MX', 'vi']],
  uy: ['en-GB', ['es-MX']],
  ve: ['es-MX', ['en-GB']],
  vn: ['en-GB', ['vi']],
  vu: ['en-GB', ['fr-FR']],
  ye: ['en-GB', ['ar-SA']],

};

export type IndexedLocales = { primary: string; secondary: string[]; all: string[] };

/** Les locales indexées dans la vitrine `country` (code ISO à 2 lettres). */
export function indexedLocalesFor(country: string): IndexedLocales {
  const [primary, secondary] = OVERRIDES[(country || '').toLowerCase()] ?? DEFAULT;
  return { primary, secondary, all: [primary, ...secondary] };
}

// « bd » figure dans la liste historique d'Appolyn mais pas dans la table d'Apple.
const NOT_IN_APPLE_TABLE = new Set(['bd']);

/** Les 175 vitrines de la table d'Apple. */
export const STOREFRONTS: string[] = Array.from(new Set([...APP_STORE_COUNTRIES, ...Object.keys(OVERRIDES)]))
  .filter((c) => !NOT_IN_APPLE_TABLE.has(c))
  .sort();

/** Où une locale est indexée : vitrines où elle est principale, et où elle est secondaire. */
export function storefrontsForLocale(locale: string): { primaryIn: string[]; secondaryIn: string[] } {
  const primaryIn: string[] = [];
  const secondaryIn: string[] = [];
  for (const c of STOREFRONTS) {
    const { primary, secondary } = indexedLocalesFor(c);
    if (primary === locale) primaryIn.push(c);
    else if (secondary.includes(locale)) secondaryIn.push(c);
  }
  return { primaryIn, secondaryIn };
}

// Noms des pays en français. Intl.DisplayNames couvre toutes les régions ; la table
// sert de repli (vieux navigateurs) et corrige quelques noms Apple.
const NAME_FIX: Record<string, string> = {
  us: 'États-Unis', gb: 'Royaume-Uni', fr: 'France', de: 'Allemagne', cn: 'Chine continentale',
  kr: 'Corée du Sud', hk: 'Hong Kong', mo: 'Macao', tw: 'Taïwan', xk: 'Kosovo',
};
let displayNames: { of: (code: string) => string | undefined } | null = null;
export function countryName(code: string): string {
  const c = (code || '').toLowerCase();
  if (NAME_FIX[c]) return NAME_FIX[c];
  try {
    if (!displayNames) {
      const DN = (Intl as unknown as { DisplayNames?: new (l: string[], o: { type: string }) => { of: (code: string) => string | undefined } }).DisplayNames;
      if (DN) displayNames = new DN(['fr'], { type: 'region' });
    }
    const n = displayNames?.of(c.toUpperCase());
    if (n && n.toUpperCase() !== c.toUpperCase()) return n;
  } catch { /* repli ci-dessous */ }
  return c.toUpperCase();
}

export const flagEmoji = (code: string) =>
  /^[A-Za-z]{2}$/.test(code) ? code.toUpperCase().replace(/./g, (ch) => String.fromCodePoint(127397 + ch.charCodeAt(0))) : '🏳️';

// Taille relative des marchés (indice de dépense App Store), pour classer les pays.
// Repris de lib/aso.ts (MARKET_SIZE) : même source, mêmes valeurs.
export { MARKET_SIZE, marketWeight } from '@/lib/aso';

// Identifiants de vitrine (« X-Apple-Store-Front ») pour l'autocomplétion de la
// recherche App Store. Seuls ceux vérifiés le 11/12/2026 (réponses réelles) sont
// listés : les autres pays n'ont pas de source « autocomplétion ».
export const AUTOCOMPLETE_STOREFRONT: Record<string, string> = {
  us: '143441-1,29',
  fr: '143442-3,29',
  gb: '143444-2,29',
};

/**
 * Le pays dont la recherche sert à noter une locale : le plus gros marché où elle
 * est la langue principale, sinon le plus gros où elle est indexée en secondaire.
 * (en-GB → Royaume-Uni, ar-SA → Arabie saoudite, bn-BD → Inde, ca → Espagne.)
 */
export function scoringCountryForLocale(locale: string): string {
  const { primaryIn, secondaryIn } = storefrontsForLocale(locale);
  const pick = (list: string[]) => list.slice().sort((a, b) => marketWeightOf(b) - marketWeightOf(a))[0];
  return pick(primaryIn) ?? pick(secondaryIn) ?? (locale.split('-')[1] ?? 'us').toLowerCase();
}
