// Modèle du SITE PUBLIC d'une app : une fonction PURE qui transforme les données
// App Store réelles (+ les réglages du dev) en tout ce que la page affiche. Le même
// calcul sert au site public (serveur) et à l'aperçu en direct du builder (client),
// donc l'aperçu montre exactement ce qui sera publié. Rien n'est inventé : chaque
// texte vient de la fiche App Store ou d'un champ saisi par le dev.
//
// Mises en scène copiées (voir references/site.md) :
// - héros « split » avec un vrai écran : visionbreak.app, Pushscroll, Cal AI ;
// - 5 mises en page de héros au choix : Storestand (Split, Reversed, Centered,
//   Showcase, Spotlight) ;
// - « Comment ça marche » en étapes numérotées : visionbreak.app, Brick ;
// - rangées alternées « fonction + vrai écran » : Pushscroll, Brezel (AppLander) ;
// - galerie bord à bord sans double cadre : visionbreak.app, Swift Kit, Brezel ;
// - FAQ 2 colonnes avec l'email : visionbreak.app ;
// - avis en cartes avec source et « voir plus » : Structured ;
// - pied de page 3 colonnes + marques Apple : visionbreak.app ;
// - balises (bannière Safari, graphe JSON-LD) : visionbreak.app, Opal, Structured.

import { siteTheme, hexToRgb, type SiteTheme } from '@/lib/site-theme';
import type { SiteLegal } from '@/lib/site-legal';
import { isBoilerplate, frCategory, langLabel, type SiteSection, type SitePages, effectivePage, PAGE_DEFS } from '@/lib/site-pages';

/* ─────────────────────────── Données App Store ─────────────────────────── */

/** Capture : gabarit d'URL (« {w} » = largeur voulue) + proportions réelles. */
export type Shot = { tpl: string; w: number; h: number };

export type SiteReview = {
  id: string; author: string; title: string; text: string; rating: number;
  country: string; date: string | null;
};

export type PrivacyItem = { id: string; title: string; detail: string; categories: string[] };

/** Tout ce qu'on sait de l'app, lu sur l'App Store public (et en repli sur la capture
 *  faite à la publication). Sérialisable : envoyé tel quel à l'aperçu du builder. */
export type SiteStoreData = {
  ascAppId: string;
  country: string;
  name: string;
  subtitle: string;
  promoText: string;
  description: string;
  seller: string;
  sellerUrl: string;
  genre: string;
  icon: string;
  iconColor: string | null;
  url: string;
  isFree: boolean;
  price: string;
  currency: string;
  priceValue: number;
  hasIap: boolean;
  iaps: { name: string; price: string }[];
  rating: number | null;
  ratingCount: number | null;
  minOs: string;
  devices: { iphone: boolean; ipad: boolean };
  languages: string[];
  screenshots: Shot[];
  ipadScreenshots: Shot[];
  version: string;
  versionDate: string | null;
  releaseNotes: string;
  privacy: PrivacyItem[];
  reviews: SiteReview[];
  ageRating: string;
  live: boolean;
};

/* ─────────────────────────── Réglages du dev ─────────────────────────── */

export type HeroLayout = 'split' | 'reversed' | 'centered' | 'showcase' | 'spotlight';
export type StepOverride = { title?: string; text?: string; shot?: number | null; image?: string };
export type RowOverride = { pill?: string; title?: string; text?: string; bullets?: string[]; shot?: number | null; hidden?: boolean };
export type FaqEntry = { id: string; q: string; a: string; ok: boolean; custom?: boolean };
export type Award = { title: string; detail?: string };
export type PressQuote = { name: string; quote: string; url?: string; logo?: string };
export type Creator = { name: string; role?: string; quote: string; photo?: string; video?: string };
export type SourcedStat = { value: string; label: string; source: string; url?: string };
export type Socials = { instagram?: string; tiktok?: string; youtube?: string; x?: string; facebook?: string; linkedin?: string };

export type SiteOverrides = {
  // Réglages historiques (gardés tels quels)
  title?: string;            // nom complet (rare)
  tagline?: string;          // ACCROCHE = H1
  description?: string;
  accent?: string;
  heroImage?: string;
  featuresImage?: string;
  playUrl?: string;
  contactEmail?: string;
  sections?: SiteSection[];
  domain?: string;
  template?: 'split' | 'centered';
  hidden?: string[];
  // Nouveaux réglages
  accentMode?: 'auto' | 'custom';
  shortName?: string;
  positioning?: string;
  highlight?: string;
  subhead?: string;
  offer?: string;
  layout?: HeroLayout;
  theme?: 'light' | 'dark';
  deviceFrame?: boolean;
  order?: string[];
  statement?: string;
  howTitle?: string;
  steps?: Record<string, StepOverride>;
  rows?: Record<string, RowOverride>;
  galleryTitle?: string;
  ctaTitle?: string;
  faq?: FaqEntry[];
  reviewsPinned?: string[];
  reviewsHidden?: string[];
  awards?: Award[];
  press?: PressQuote[];
  creators?: Creator[];
  stats?: SourcedStat[];
  socials?: Socials;
  previousSlugs?: string[];
  legal?: SiteLegal;        // questionnaire des pages légales (Storepage, Storestand)
  appAds?: string;          // contenu d'app-ads.txt collé par le dev
};

/* ─────────────────────────── Constantes ─────────────────────────── */

/** Seuil de preuve sociale (spec A2) : en dessous, la note n'est affichée nulle part,
 *  comme visionbreak.app qui n'en montre aucune. Les indépendants ne la mettent en
 *  avant que quand elle est massive (Opal 200K, Cal AI 5M, Pushscroll 300K). */
export const RATING_MIN = 4.5;
export const RATING_COUNT_MIN = 50;

export const SUBSCRIPTIONS_URL = 'https://apps.apple.com/account/subscriptions';

/** Sections réordonnables (le héros est toujours en tête, le pied de page en bas). */
export const SECTION_LABELS: Record<string, string> = {
  statement: 'Le problème',
  how: 'Comment ça marche',
  features: 'Fonctionnalités',
  gallery: 'Écrans',
  proof: 'Récompenses, presse, créateurs',
  reviews: 'Avis',
  whatsnew: 'Nouveautés',
  faq: 'FAQ',
  description: 'Description complète',
  cta: 'Bandeau final',
};
export const DEFAULT_ORDER = ['statement', 'how', 'features', 'gallery', 'proof', 'reviews', 'faq', 'whatsnew', 'description', 'cta'];

// Clés de masquage de l'ancien builder → nouvelles sections.
const LEGACY_HIDDEN: Record<string, string> = { apercu: 'gallery', fonctionnalites: 'features', apropos: 'description', avis: 'reviews', faq: 'faq', cta: 'cta' };

/* ─────────────────────────── Texte : utilitaires ─────────────────────────── */

const clean = (s: string) => (s ?? '').replace(/\s+/g, ' ').trim();

/** Phrases d'un texte (coupe après . ! ? … suivi d'un espace). */
export function sentences(text: string): string[] {
  const t = clean(text);
  if (!t) return [];
  return t.split(/(?<=[.!?…])\s+(?=[«"“(A-ZÀ-ÖØ-Ý0-9¿¡])/).map((p) => p.trim()).filter(Boolean);
}

/** Coupe un texte À LA FIN D'UNE PHRASE, sous `max` caractères. Jamais de « … ».
 *  Si la 1re phrase dépasse à elle seule, on la garde entière jusqu'à 1,6 × max, sinon
 *  on coupe à la dernière virgule et on ferme la phrase. */
export function cutAtSentence(text: string, max: number): string {
  const ss = sentences(text);
  if (!ss.length) return '';
  let out = '';
  for (const s of ss) {
    const next = out ? `${out} ${s}` : s;
    if (next.length > max) break;
    out = next;
  }
  if (out) return out;
  const first = ss[0];
  if (first.length <= max * 1.6) return first;
  const cut = first.slice(0, max);
  const at = Math.max(cut.lastIndexOf(', '), cut.lastIndexOf(' : '), cut.lastIndexOf(' ; '));
  return at > max * 0.5 ? `${cut.slice(0, at).trim()}.` : first;
}

const capFirst = (s: string) => (s ? s.charAt(0).toLocaleUpperCase('fr') + s.slice(1) : s);

/** Nom court : le nom App Store coupé au premier « : », « - » ou « | » (spec A1.1). */
export function shortNameOf(name: string): string {
  const m = (name ?? '').match(/^(.{2,}?)\s*[:|–—-]\s+.+/);
  return (m ? m[1] : name ?? '').trim();
}

// « COMMENT ÇA MARCHE » → « Comment ça marche », en gardant la casse du nom de l'app.
function sentenceCase(h: string, keep: string[]): string {
  let s = h.toLocaleLowerCase('fr');
  s = capFirst(s);
  for (const k of keep) {
    if (!k) continue;
    const re = new RegExp(k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig');
    s = s.replace(re, k);
  }
  return s;
}

const isHeading = (l: string) =>
  l.length >= 3 && l.length <= 60 && !/[.!?:]$/.test(l) && /\p{Lu}{3}/u.test(l) && l === l.toLocaleUpperCase('fr') && !/^https?:/i.test(l);
const BULLET_RE = /^[\-•·●◦▪–—➤➔✓✔★✦*]+\s+/;
const NUM_RE = /^(\d{1,2})[.)]\s+(.+)$/;

export type DescBlock = { heading: string; paras: string[]; numbered: string[]; bullets: string[] };
export type DescStructure = { intro: DescBlock; blocks: DescBlock[] };

/** Lit la STRUCTURE de la description App Store (spec A3.1) : une ligne en MAJUSCULES
 *  = titre de section, « 1. 2. 3. » = étapes, « • - ✓ » = puces. */
export function parseDescription(desc: string): DescStructure {
  const intro: DescBlock = { heading: '', paras: [], numbered: [], bullets: [] };
  const blocks: DescBlock[] = [];
  let cur = intro;
  let para = '';
  const flush = () => { if (para.trim()) cur.paras.push(clean(para)); para = ''; };
  for (const raw of (desc ?? '').split('\n')) {
    const l = raw.trim();
    if (!l) { flush(); continue; }
    if (isHeading(l)) { flush(); cur = { heading: l, paras: [], numbered: [], bullets: [] }; blocks.push(cur); continue; }
    const n = l.match(NUM_RE);
    if (n) { flush(); cur.numbered.push(clean(n[2])); continue; }
    if (BULLET_RE.test(l)) { flush(); cur.bullets.push(clean(l.replace(BULLET_RE, ''))); continue; }
    para = para ? `${para} ${l}` : l;
  }
  flush();
  return { intro, blocks };
}

const DISCLAIMER_RE = /dispositif m[ée]dical|medical device|ne remplace pas l['’]avis|not a substitute|does not replace|not intended to diagnose/i;
const blockText = (b: DescBlock) => [...b.paras, ...b.numbered, ...b.bullets].join(' ');
const blockIsBoilerplate = (b: DescBlock) => {
  const parts = [...b.paras, ...b.numbered, ...b.bullets];
  return parts.length > 0 && parts.every((p) => isBoilerplate(p) || /^https?:\/\//.test(p) || /https?:\/\/\S+$/.test(p) && p.length < 140);
};

/** « Rappel : une simple notification » → { lead: 'Rappel', text: 'une simple notification' }. */
export function splitLead(s: string): { lead: string; text: string } {
  const m = s.match(/^(.{2,60}?)\s*[:：]\s+(.+)$/);
  if (m && !/https?$/.test(m[1])) return { lead: m[1].trim(), text: m[2].trim() };
  return { lead: '', text: s };
}

/** Titre + texte d'une étape (« Limite atteinte : l'app se bloque… »). */
function splitStep(item: string): { title: string; text: string } {
  const { lead, text } = splitLead(item);
  if (lead) return { title: lead, text: capFirst(text) };
  const ss = sentences(item);
  if (ss.length > 1 && ss[0].length <= 90) return { title: ss[0], text: ss.slice(1).join(' ') };
  return { title: item, text: '' };
}

const noAccent = (t: string) => t.toLocaleLowerCase('fr').normalize('NFD').replace(/[̀-ͯ]/g, '');
const normWords = (t: string) => noAccent(t).split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
const SHOT_STOP = new Set(['iphone', 'ipad', 'screenshot', 'screenshots', 'screen', 'apple', 'store', 'appstore', 'frame', 'framed', 'final', 'export', 'image', 'copy', 'mockup', 'display', 'inch', 'plus', 'pro', 'max', 'mini', 'light', 'dark', 'version']);
/** Mots parlants du nom de fichier d'une capture (« fr-04-niveau.png » → « niveau »). */
function shotWords(tpl: string): string[] {
  const m = tpl.match(/\/([^/]+)\.(?:png|jpe?g|webp)\/(?:\{w\}|\d+x)/i) ?? tpl.match(/\/([^/]+)\.(?:png|jpe?g|webp)$/i);
  if (!m) return [];
  return noAccent(m[1]).split(/[^a-z]+/).filter((w) => w.length >= 4 && !SHOT_STOP.has(w));
}
const shotScore = (tpl: string, words: string[]) => shotWords(tpl).filter((t) => words.some((w) => w.startsWith(t))).length;

/** Essai gratuit écrit dans la description ou les notes de version (réel, pas inventé). */
export function detectTrial(...texts: string[]): string {
  for (const t of texts) {
    const s = t ?? '';
    let m = s.match(/(\d{1,2})\s*jours?\s+d['’]essai\s+gratuit/i) || s.match(/essai\s+gratuit\s+(?:de\s+)?(\d{1,2})\s*jours?/i);
    if (m) return `${m[1]} jours d'essai gratuit`;
    m = s.match(/(\d{1,2})[- ]day\s+free\s+trial/i) || s.match(/free\s+(\d{1,2})[- ]day\s+trial/i);
    if (m) return `${m[1]}-day free trial`;
    m = s.match(/(\d{1,2})\s*semaines?\s+d['’]essai\s+gratuit/i);
    if (m) return `${m[1]} semaine${+m[1] > 1 ? 's' : ''} d'essai gratuit`;
  }
  return '';
}

export const plural = (n: number, one: string, many: string) => `${n.toLocaleString('fr-FR')} ${n > 1 ? many : one}`;

export function shotSrc(tpl: string, w: number): string {
  return tpl.includes('{w}') ? tpl.replace('{w}', String(w)) : tpl;
}

/** Normalise une URL de capture mzstatic (iTunes : « …/392x696bb.jpg ») en gabarit
 *  redimensionnable servi en WebP (« …/{w}x0w.webp »). Autre URL : gardée telle quelle. */
export function toShotTpl(url: string): string {
  if (!url) return '';
  if (/mzstatic\.com/.test(url)) return url.replace(/\/\d+x\d+(bb|w)?(-\d+)?\.(jpg|jpeg|png|webp)$/i, '/{w}x0w.webp');
  return url;
}

const fmtDate = (iso: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
};

/* ─────────────────────────── Modèle rendu ─────────────────────────── */

export type Link = { href: string; label: string; external?: boolean };
export type Src = 'dev' | 'store' | 'auto';

export type StepModel = { n: string; title: string; text: string; shot: Shot | null; image: string; key: string };
export type RowModel = { key: string; pill: string; title: string; text: string; bullets: { lead: string; text: string }[]; shot: Shot | null; flip: boolean };
export type FaqModel = { id: string; q: string; a: string; ok: boolean; link?: Link };
export type ReviewModel = SiteReview & { countryName: string; dateLabel: string; pinned: boolean };

export type SectionModel =
  | { kind: 'statement'; key: 'statement'; lead: string; rest: string }
  | { kind: 'how'; key: 'how'; eyebrow: string; title: string; steps: StepModel[] }
  | { kind: 'features'; key: 'features'; eyebrow: string; title: string; rows: RowModel[] }
  | { kind: 'gallery'; key: 'gallery'; title: string; shots: Shot[] }
  | { kind: 'proof'; key: 'proof'; awards: Award[]; press: PressQuote[]; creators: Creator[]; stats: SourcedStat[] }
  | { kind: 'reviews'; key: 'reviews'; title: string; rating: { value: string; count: string } | null; items: ReviewModel[] }
  | { kind: 'whatsnew'; key: 'whatsnew'; version: string; date: string; notes: string[] }
  | { kind: 'faq'; key: 'faq'; title: string; email: string; contactHref: string; items: FaqModel[] }
  | { kind: 'description'; key: 'description'; structure: DescStructure }
  | { kind: 'custom'; key: string; section: SiteSection; flip: boolean }
  | { kind: 'cta'; key: 'cta'; title: string; offer: string };

export type SiteModel = {
  preview: boolean;
  lang: 'fr';
  slug: string;
  base: string;
  name: string;
  shortName: string;
  icon: string;
  appStoreUrl: string;
  playUrl: string;
  ascAppId: string;
  theme: SiteTheme;
  nav: Link[];
  hero: {
    layout: HeroLayout;
    pill: string;
    headline: string;
    highlight: string;
    subhead: string;
    trial: string;
    priceLine: string;
    shots: Shot[];
    image: string;
    deviceFrame: boolean;
    rating: { value: string; count: string } | null;
  };
  sections: SectionModel[];
  footer: {
    tagline: string;
    columns: { title: string; links: Link[] }[];
    socials: { kind: keyof Socials; href: string }[];
    copyright: string;
    disclaimer: string;
    trademark: string;
    credit: boolean;
  };
  sticky: { line: string };
  meta: { title: string; description: string; ogTitle: string; ogDescription: string; locale: string; canonical: string; themeColor: string };
  jsonLd: Record<string, unknown>;
  /** Pour le builder : d'où vient chaque texte du héros, et les valeurs App Store d'origine. */
  sources: Record<string, Src>;
  auto: Record<string, string>;
  /** Pour le builder : listes calculées (étapes, rangées, FAQ auto, avis valables). */
  builder: {
    stepKeys: string[];
    rowKeys: { key: string; title: string }[];
    faqAuto: FaqEntry[];
    validReviews: ReviewModel[];
    order: string[];
    hidden: string[];
    available: Record<string, boolean>;
  };
};

export type ModelCtx = {
  slug: string;
  /** Chemin de base des liens internes (« /site/<slug> »). */
  base: string;
  /** URL absolue canonique du site (domaine perso, sous-domaine ou appolyn.io/site/slug). */
  canonical: string;
  pages?: SitePages | null;
  preview?: boolean;
  /** Email de contact connu côté builder (compte du dev). */
  accountEmail?: string;
  /** Offre gratuite d'Appolyn : « Site créé avec Appolyn » visible (comme Storestand). */
  credit?: boolean;
};

const COUNTRY_FR: Record<string, string> = {
  fr: 'France', be: 'Belgique', ch: 'Suisse', ca: 'Canada', us: 'États-Unis', gb: 'Royaume-Uni', de: 'Allemagne', es: 'Espagne',
  it: 'Italie', pt: 'Portugal', nl: 'Pays-Bas', lu: 'Luxembourg', au: 'Australie', br: 'Brésil', mx: 'Mexique', jp: 'Japon',
  in: 'Inde', th: 'Thaïlande', ma: 'Maroc', sn: 'Sénégal', ci: 'Côte d\'Ivoire', tn: 'Tunisie', dz: 'Algérie', ie: 'Irlande',
  se: 'Suède', no: 'Norvège', dk: 'Danemark', fi: 'Finlande', pl: 'Pologne', at: 'Autriche', kr: 'Corée du Sud', cn: 'Chine',
  tw: 'Taïwan', hk: 'Hong Kong', sg: 'Singapour', nz: 'Nouvelle-Zélande', za: 'Afrique du Sud', tr: 'Turquie', ru: 'Russie',
};
export const countryName = (cc: string) => COUNTRY_FR[(cc ?? '').toLowerCase()] ?? (cc ?? '').toUpperCase();

// Placeholders du modèle de FAQ historique : présents = FAQ pas rédigée.
const PLACEHOLDER_RE = /\[[^\]]*\]|décris ici|explique ton|ajoute ici|remplace par|à compléter|ton email|ta société|tes vraies/i;

function parseLegacyFaq(body: string): { q: string; a: string }[] {
  const out: { q: string; a: string }[] = [];
  for (const block of (body ?? '').split(/\n\s*\n/)) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) continue;
    const q = lines[0]; const a = lines.slice(1).join(' ');
    if (q.length >= 3 && a.length >= 3) out.push({ q, a });
  }
  return out;
}

/** Couleur d'accent effective : celle du dev s'il l'a CHOISIE dans le nouveau builder
 *  (accentMode « custom »), sinon celle de l'icône. L'ancien sélecteur n'offrait que 7
 *  pastilles et aucune « couleur de l'icône » : un accent enregistré sans accentMode est
 *  donc traité comme « automatique » quand l'icône donne une couleur. */
export function effectiveAccent(ov: SiteOverrides, iconColor: string | null): string | undefined {
  if (ov.accentMode === 'custom' && ov.accent && hexToRgb(ov.accent)) return ov.accent;
  if (iconColor && hexToRgb(iconColor)) return iconColor;
  return ov.accent && hexToRgb(ov.accent) ? ov.accent : undefined;
}

/* ─────────────────────────── Construction ─────────────────────────── */

export function buildSiteModel(d: SiteStoreData, ovIn: SiteOverrides | null | undefined, ctx: ModelCtx): SiteModel {
  const ov: SiteOverrides = ovIn ?? {};
  const preview = !!ctx.preview;
  const sources: Record<string, Src> = {};
  const auto: Record<string, string> = {};

  const name = ov.title?.trim() || d.name || 'App';
  const autoShort = shortNameOf(d.name || name);
  auto.shortName = autoShort;
  const shortName = ov.shortName?.trim() || autoShort;
  sources.shortName = ov.shortName?.trim() ? 'dev' : 'store';

  const description = ov.description?.trim() || d.description || '';
  const st = parseDescription(description);
  const keepCase = [shortName, ...shortName.split(/\s+/).filter((w) => w.length > 2)];

  // ── Héros : H1 (spec A1.2) ──
  const introParas = st.intro.paras.filter((p) => !isBoilerplate(p));
  const descFirst = sentences(introParas[0] ?? '')[0] ?? '';
  let autoHeadline = ''; let headSrc: Src = 'store';
  if (d.subtitle?.trim()) autoHeadline = d.subtitle.trim();
  else if (d.promoText?.trim()) autoHeadline = sentences(d.promoText)[0] ?? '';
  else if (descFirst && descFirst.length <= 70) autoHeadline = descFirst;
  else { autoHeadline = shortName; headSrc = 'auto'; }
  auto.headline = autoHeadline;
  const headline = ov.tagline?.trim() || autoHeadline;
  sources.headline = ov.tagline?.trim() ? 'dev' : headSrc;
  const h1FromDesc = !ov.tagline?.trim() && autoHeadline === descFirst;

  // ── Sous-titre (spec A1.3) ──
  // Le texte promotionnel sert de sous-titre s'il n'a pas déjà servi de H1.
  let autoSub = '';
  const promoIsH1 = !ov.tagline?.trim() && !d.subtitle?.trim() && !!d.promoText?.trim();
  if (d.promoText?.trim() && !promoIsH1) autoSub = cutAtSentence(d.promoText, 160);
  if (!autoSub) {
    let p = introParas[0] ?? '';
    if (h1FromDesc && p.startsWith(descFirst)) p = p.slice(descFirst.length).trim();
    autoSub = cutAtSentence(p, 160);
  }
  auto.subhead = autoSub;
  const subhead = ov.subhead?.trim() || autoSub;
  sources.subhead = ov.subhead?.trim() ? 'dev' : 'store';

  // ── Pastille, offre ──
  const genreFr = frCategory(d.genre);
  const device = d.devices.iphone || !d.devices.ipad ? 'iPhone' : 'iPad';
  auto.positioning = genreFr ? `${genreFr} pour ${device}` : `App pour ${device}`;
  const pill = ov.positioning?.trim() || auto.positioning;
  sources.positioning = ov.positioning?.trim() ? 'dev' : 'store';
  auto.offer = detectTrial(description, d.releaseNotes, d.promoText);
  const trial = ov.offer !== undefined ? ov.offer.trim() : auto.offer;
  sources.offer = ov.offer !== undefined ? 'dev' : 'store';
  const priceLine = d.isFree ? (d.hasIap ? 'Gratuit · Achats intégrés' : 'Gratuit') : (d.price || '');

  // ── Note : seulement au-dessus du seuil (spec A2.1) ──
  const showRating = d.rating != null && d.ratingCount != null && d.rating >= RATING_MIN && d.ratingCount >= RATING_COUNT_MIN;
  const rating = showRating ? { value: d.rating!.toFixed(1).replace('.', ','), count: plural(d.ratingCount!, 'note', 'notes') } : null;

  // ── Captures : héros, étapes, rangées, galerie (sans réutiliser tant qu'il y en a) ──
  const shots = (d.screenshots.length ? d.screenshots : d.ipadScreenshots).slice(0, 10);
  const used = new Set<number>();
  let cycle = 0;
  const takeNext = (): Shot | null => {
    if (!shots.length) return null;
    for (let i = 0; i < shots.length; i++) if (!used.has(i)) { used.add(i); return shots[i]; }
    return shots[cycle++ % shots.length];
  };
  const pick = (i: number | null | undefined): Shot | null | undefined => (i === null ? null : typeof i === 'number' && shots[i] ? shots[i] : undefined);

  let layout: HeroLayout = ov.layout ?? (ov.template === 'centered' ? 'centered' : 'split');
  if (!['split', 'reversed', 'centered', 'showcase', 'spotlight'].includes(layout)) layout = 'split';
  const heroCount = layout === 'showcase' || layout === 'spotlight' ? Math.min(3, shots.length) : Math.min(1, shots.length);
  const heroShots: Shot[] = [];
  for (let i = 0; i < heroCount; i++) { const s = takeNext(); if (s) heroShots.push(s); }

  // ── Comment ça marche (spec A3.3) : étapes numérotées de la description ──
  const stepsBlock = (st.intro.numbered.length >= 2 ? st.intro : null) ?? st.blocks.find((b) => b.numbered.length >= 2) ?? null;
  const stepItems = stepsBlock ? stepsBlock.numbered.slice(0, 4) : [];

  // ── Rangées « fonction + vrai écran » (spec A3.2) : blocs à titre de la description ──
  let disclaimer = '';
  const rowSources: { key: string; title: string; text: string; bullets: string[] }[] = [];
  for (const b of st.blocks) {
    if (b === stepsBlock) continue;
    if (blockIsBoilerplate(b)) continue;
    if (DISCLAIMER_RE.test(blockText(b))) { disclaimer = disclaimer || cutAtSentence(b.paras.join(' ') || blockText(b), 240); continue; }
    const paras = b.paras.filter((p) => !isBoilerplate(p) && !/^https?:\/\//.test(p));
    const bullets = [...b.bullets, ...b.numbered].filter((x) => !isBoilerplate(x));
    if (!paras.length && !bullets.length) continue;
    rowSources.push({ key: `r${rowSources.length}`, title: sentenceCase(b.heading, keepCase), text: cutAtSentence(paras.join(' '), 220), bullets });
  }
  // Description sans titres : une rangée par puce (« Titre : texte »), comme Brezel.
  if (!rowSources.length) {
    const bl = [...st.intro.bullets, ...(stepsBlock === st.intro ? [] : st.intro.numbered)].filter((x) => !isBoilerplate(x));
    for (const b of bl.slice(0, 4)) {
      const { lead, text } = splitLead(b);
      rowSources.push({ key: `r${rowSources.length}`, title: lead || b, text: lead ? capFirst(text) : '', bullets: [] });
    }
  }
  if (!disclaimer) {
    const p = introParas.find((x) => DISCLAIMER_RE.test(x));
    if (p) disclaimer = cutAtSentence(p, 240);
  }

  // Chaque étape et chaque rangée reçoit la capture qui PARLE de la même chose : les
  // mots du nom de fichier de la capture (« fr-04-niveau.png ») retrouvés dans son
  // texte (« Trois niveaux »). Les choix du dev passent avant ; le reste suit l'ordre.
  const slots: { key: string; text: string; chosen: Shot | null | undefined }[] = [
    ...stepItems.map((it, i) => ({ key: `s${i}`, text: it, chosen: pick(ov.steps?.[`s${i}`]?.shot) })),
    ...rowSources.slice(0, 4).filter((r) => !ov.rows?.[r.key]?.hidden)
      .map((r) => ({ key: r.key, text: `${r.title} ${r.text} ${r.bullets.join(' ')}`, chosen: pick(ov.rows?.[r.key]?.shot) })),
  ];
  const assigned = new Map<string, Shot | null>();
  for (const sl of slots) {
    if (sl.chosen === undefined) continue;
    assigned.set(sl.key, sl.chosen);
    const i = sl.chosen ? shots.indexOf(sl.chosen) : -1;
    if (i >= 0) used.add(i);
  }
  const pairs: { key: string; i: number; score: number }[] = [];
  for (const sl of slots) {
    if (assigned.has(sl.key)) continue;
    const words = normWords(sl.text);
    shots.forEach((sh, i) => { const sc = shotScore(sh.tpl, words); if (sc > 0) pairs.push({ key: sl.key, i, score: sc }); });
  }
  pairs.sort((a, b) => b.score - a.score || a.i - b.i);
  for (const p of pairs) {
    if (assigned.has(p.key) || used.has(p.i)) continue;
    assigned.set(p.key, shots[p.i]); used.add(p.i);
  }
  for (const sl of slots) if (!assigned.has(sl.key)) assigned.set(sl.key, takeNext());

  const steps: StepModel[] = stepItems.map((it, i) => {
    const key = `s${i}`;
    const base = splitStep(it);
    const o = ov.steps?.[key] ?? {};
    return {
      key, n: String(i + 1).padStart(2, '0'),
      title: o.title?.trim() || base.title,
      text: o.text !== undefined ? o.text.trim() : base.text,
      shot: assigned.get(key) ?? null, image: o.image?.trim() || '',
    };
  });
  const howLabel = stepsBlock?.heading ? sentenceCase(stepsBlock.heading, keepCase) : 'Comment ça marche';

  const rows: RowModel[] = [];
  for (const rs of rowSources.slice(0, 4)) {
    const o = ov.rows?.[rs.key] ?? {};
    if (o.hidden) continue;
    const bullets = (o.bullets ?? rs.bullets).map((x) => x.trim()).filter(Boolean).slice(0, 3).map(splitLead);
    rows.push({
      key: rs.key,
      pill: o.pill?.trim() ?? '',
      title: o.title?.trim() || rs.title,
      text: o.text !== undefined ? o.text.trim() : rs.text,
      bullets, shot: assigned.get(rs.key) ?? null, flip: rows.length % 2 === 1,
    });
  }

  // ── Phrase « problème » (Pushscroll : grande phrase centrée) ──
  const statementAuto = introParas.slice(1).join(' ');
  auto.statement = cutAtSentence(statementAuto, 280);
  const statementText = ov.statement !== undefined ? ov.statement.trim() : auto.statement;
  const stSent = sentences(statementText);

  // ── Avis : tous les pays, 4-5★, 40 à 280 caractères (spec A2.2) ──
  const pinned = new Set(ov.reviewsPinned ?? []);
  const hiddenRev = new Set(ov.reviewsHidden ?? []);
  const validReviews: ReviewModel[] = d.reviews
    .filter((r) => r.rating >= 4 && r.text.length >= 40 && r.text.length <= 280)
    .map((r) => ({ ...r, countryName: countryName(r.country), dateLabel: fmtDate(r.date), pinned: pinned.has(r.id) }))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned)
      || Number(['fr', 'be', 'ch', 'ca', 'lu'].includes(b.country)) - Number(['fr', 'be', 'ch', 'ca', 'lu'].includes(a.country))
      || (b.date ?? '').localeCompare(a.date ?? ''));
  const shownReviews = validReviews.filter((r) => !hiddenRev.has(r.id)).slice(0, 9);

  // ── FAQ préremplie (spec A5) ──
  const email = ov.contactEmail?.trim() || '';
  const langs = Array.from(new Set(d.languages.map((c) => langLabel(c))));
  const faqAuto: FaqEntry[] = [];
  {
    const iapList = Array.from(new Map(d.iaps.map((x) => [`${x.name}|${x.price}`, x])).values());
    const parts: string[] = [];
    if (d.isFree) parts.push(`${shortName} est gratuit à télécharger${d.hasIap ? ', avec des achats intégrés' : ''}.`);
    else if (d.price) parts.push(`${shortName} coûte ${d.price} sur l'App Store.`);
    // Même nom, plusieurs prix (offres) : « Vision + (annuel) 29,99 € ou 19,99 € ».
    const byName = new Map<string, string[]>();
    for (const x of iapList) byName.set(x.name, [...(byName.get(x.name) ?? []), x.price.replace(/\u202f| /g, '\u00a0')]);
    if (byName.size) parts.push(`Tarifs affichés sur l'App Store : ${Array.from(byName.entries()).map(([n, ps]) => `${n} ${ps.join(' ou ')}`).join(', ')}.`);
    if (trial) parts.push(`${capFirst(trial)}.`);
    if (parts.length) faqAuto.push({ id: 'price', q: 'Combien ça coûte ?', a: parts.join(' '), ok: false });
  }
  {
    const os = d.minOs ? `iOS ${d.minOs.replace(/\.0$/, '')} ou plus récent` : '';
    const devs = [d.devices.iphone ? 'iPhone' : '', d.devices.ipad ? 'iPad' : ''].filter(Boolean);
    if (os || devs.length) faqAuto.push({ id: 'devices', q: 'Sur quel iPhone ça marche ?', a: `Il faut ${devs.length ? `un ${devs.join(' ou un ')}` : 'un appareil Apple'}${os ? ` sous ${os}` : ''}.`, ok: false });
  }
  if (langs.length > 1) {
    const fr = langs.includes('Français');
    const list = (fr ? ['Français', ...langs.filter((l) => l !== 'Français')] : langs).map((l, i) => (i === 0 ? l : l.toLocaleLowerCase('fr')));
    faqAuto.push({ id: 'languages', q: 'En quelles langues ?', a: `${shortName} est disponible en ${langs.length} langues : ${list.join(', ')}.`, ok: false });
  }
  if (d.hasIap) {
    faqAuto.push({ id: 'cancel', q: 'Comment résilier mon abonnement ?', a: `Sur ton iPhone, ouvre Réglages, touche ton nom puis Abonnements, choisis ${shortName} et touche « Annuler l'abonnement ». L'abonnement reste actif jusqu'à la fin de la période payée.`, ok: false });
  }
  if (d.privacy.length) {
    const notCollected = d.privacy.find((p) => p.id === 'DATA_NOT_COLLECTED');
    const a = notCollected
      ? `D'après la section « Confidentialité de l'app » de sa fiche App Store : ${notCollected.detail.replace(/\.$/, '')}.`
      : `D'après sa fiche App Store : ${d.privacy.map((p) => `${p.title}${p.categories.length ? ` (${p.categories.join(', ').toLocaleLowerCase('fr')})` : ''}`).join(' ; ')}.`;
    faqAuto.push({ id: 'data', q: 'Que faites-vous de mes données ?', a, ok: false });
  }
  faqAuto.push({ id: 'contact', q: 'Comment vous contacter ?', a: email ? `Écris-nous à ${email}, on te répond.` : `Passe par la page Contact du site.`, ok: false });

  const saved = new Map((ov.faq ?? []).map((f) => [f.id, f]));
  const faqItems: FaqModel[] = [];
  const order = (ov.faq ?? []).map((f) => f.id);
  const autoIds = faqAuto.map((f) => f.id);
  const ids = [...order.filter((id) => saved.get(id)?.custom || autoIds.includes(id)), ...autoIds.filter((id) => !order.includes(id))];
  for (const id of ids) {
    const s = saved.get(id); const a = faqAuto.find((f) => f.id === id);
    const q = s?.q?.trim() || a?.q || ''; const ans = s?.a?.trim() || a?.a || '';
    const ok = !!s?.ok;
    if (!q || !ans) continue;
    if (!ok && !preview) continue;
    faqItems.push({ id, q, a: ans, ok, link: id === 'cancel' ? { href: SUBSCRIPTIONS_URL, label: 'Gérer mes abonnements', external: true } : undefined });
  }
  // FAQ rédigée à la main dans l'ancienne page FAQ (si ce n'est plus le modèle).
  const legacyFaq = ctx.pages?.faq?.active !== false && ctx.pages?.faq?.body?.trim() ? parseLegacyFaq(ctx.pages.faq.body) : [];
  if (legacyFaq.length >= 2 && !legacyFaq.some((it) => PLACEHOLDER_RE.test(it.q) || PLACEHOLDER_RE.test(it.a))) {
    legacyFaq.forEach((it, i) => faqItems.push({ id: `legacy-${i}`, q: it.q, a: it.a, ok: true }));
  }

  // ── Masquage, ordre ──
  const hidden = new Set<string>([...(ov.hidden ?? []).map((k) => LEGACY_HIDDEN[k] ?? k)]);
  const customs = (ov.sections ?? []).filter((s) => s.title?.trim() || s.body?.trim());
  const allKeys = [...DEFAULT_ORDER.slice(0, -1), ...customs.map((s) => `custom:${s.id}`), 'cta'];
  const savedOrder = (ov.order ?? []).filter((k) => allKeys.includes(k));
  const fullOrder = [...savedOrder, ...allKeys.filter((k) => !savedOrder.includes(k))];

  const proof = { awards: (ov.awards ?? []).filter((a) => a.title?.trim()), press: (ov.press ?? []).filter((p) => p.name?.trim() && p.quote?.trim()), creators: (ov.creators ?? []).filter((c) => c.name?.trim() && c.quote?.trim()), stats: (ov.stats ?? []).filter((s) => s.value?.trim() && s.label?.trim() && s.source?.trim()) };
  const notes = (d.releaseNotes ?? '').split('\n').map((l) => l.replace(BULLET_RE, '').trim()).filter(Boolean);

  const available: Record<string, boolean> = {
    statement: stSent.length > 0,
    how: steps.length >= 2,
    features: rows.length > 0,
    gallery: shots.length > 0,
    proof: proof.awards.length + proof.press.length + proof.creators.length + proof.stats.length > 0,
    reviews: shownReviews.length >= 3,
    whatsnew: notes.length > 0 && !!d.version,
    faq: faqItems.length > 0,
    description: !!description.trim(),
    cta: true,
  };

  const sections: SectionModel[] = [];
  let customIdx = 0;
  for (const k of fullOrder) {
    if (hidden.has(k)) continue;
    if (k.startsWith('custom:')) {
      const s = customs.find((c) => `custom:${c.id}` === k);
      if (s) sections.push({ kind: 'custom', key: k, section: s, flip: customIdx++ % 2 === 1 });
      continue;
    }
    if (!available[k]) continue;
    switch (k) {
      case 'statement': sections.push({ kind: 'statement', key: 'statement', lead: stSent[0], rest: stSent.slice(1).join(' ') }); break;
      case 'how': sections.push({ kind: 'how', key: 'how', eyebrow: howLabel, title: ov.howTitle?.trim() || `${shortName} en ${steps.length} étapes.`, steps }); break;
      case 'features': sections.push({ kind: 'features', key: 'features', eyebrow: 'Fonctionnalités', title: `Ce que fait ${shortName}.`, rows }); break;
      case 'gallery': sections.push({ kind: 'gallery', key: 'gallery', title: ov.galleryTitle?.trim() || `Les vrais écrans de ${shortName}.`, shots }); break;
      case 'proof': sections.push({ kind: 'proof', key: 'proof', ...proof }); break;
      case 'reviews': sections.push({ kind: 'reviews', key: 'reviews', title: `Ce qu'en disent ses utilisateurs.`, rating, items: shownReviews }); break;
      case 'whatsnew': sections.push({ kind: 'whatsnew', key: 'whatsnew', version: d.version, date: fmtDate(d.versionDate), notes }); break;
      case 'faq': sections.push({ kind: 'faq', key: 'faq', title: 'Tes questions.', email, contactHref: `${ctx.base}/contact`, items: faqItems }); break;
      case 'description': sections.push({ kind: 'description', key: 'description', structure: st }); break;
      case 'cta': sections.push({ kind: 'cta', key: 'cta', title: ov.ctaTitle?.trim() || `${trial || d.isFree ? 'Essaie' : 'Télécharge'} ${shortName}.`, offer: trial || priceLine }); break;
    }
  }

  // ── En-tête, pied de page ──
  const has = (k: string) => sections.some((s) => s.key === k);
  const nav: Link[] = [
    has('how') ? { href: '#comment', label: 'Comment ça marche' } : null,
    has('features') ? { href: '#fonctionnalites', label: 'Fonctionnalités' } : null,
    has('gallery') ? { href: '#ecrans', label: 'Écrans' } : null,
    has('faq') ? { href: '#faq', label: 'FAQ' } : null,
  ].filter(Boolean) as Link[];

  const pageCtx = { name: shortName, seller: d.seller, description, legal: ov.legal ?? null };
  const pageOn = (k: string) => !!effectivePage(k, ctx.pages ?? null, pageCtx)?.active && PAGE_DEFS.some((p) => p.key === k);
  const colApp: Link[] = [
    has('features') ? { href: '#fonctionnalites', label: 'Fonctionnalités' } : null,
    has('gallery') ? { href: '#ecrans', label: 'Écrans' } : null,
    has('faq') ? { href: '#faq', label: 'FAQ' } : null,
    has('whatsnew') ? { href: '#nouveautes', label: 'Nouveautés' } : null,
    { href: `${ctx.base}/press`, label: 'Kit presse' },
  ].filter(Boolean) as Link[];
  const colHelp: Link[] = [
    pageOn('contact') ? { href: `${ctx.base}/contact`, label: 'Contact' } : null,
    d.hasIap ? { href: SUBSCRIPTIONS_URL, label: 'Gérer mon abonnement', external: true } : null,
    pageOn('delete-account') ? { href: `${ctx.base}/delete-account`, label: 'Supprimer mon compte' } : null,
  ].filter(Boolean) as Link[];
  const colLegal: Link[] = [
    pageOn('privacy') ? { href: `${ctx.base}/privacy`, label: 'Confidentialité' } : null,
    pageOn('terms') ? { href: `${ctx.base}/terms`, label: 'Conditions d\'utilisation' } : null,
  ].filter(Boolean) as Link[];
  const socials = (Object.entries(ov.socials ?? {}) as [keyof Socials, string | undefined][])
    .filter(([, v]) => !!v?.trim()).map(([kind, v]) => ({ kind, href: v!.trim().startsWith('http') ? v!.trim() : `https://${v!.trim()}` }));

  const year = new Date().getFullYear();
  const accent = effectiveAccent(ov, d.iconColor);
  const theme = siteTheme(accent, { dark: ov.theme === 'dark' });

  // ── Balises (spec A7) ──
  const subLower = d.subtitle && /^[A-ZÀ-Ý][a-zà-ÿ]/.test(d.subtitle) ? d.subtitle.charAt(0).toLocaleLowerCase('fr') + d.subtitle.slice(1) : d.subtitle;
  let title = d.subtitle ? `${shortName} : ${subLower} | iPhone` : `${shortName} | iPhone`;
  if (title.length > 60) title = d.subtitle && `${shortName} : ${subLower}`.length <= 60 ? `${shortName} : ${subLower}` : `${shortName} | ${device}`;
  let metaDesc = cutAtSentence(d.promoText || subhead || description, 155);
  if (trial && !new RegExp(trial.split(' ')[0], 'i').test(metaDesc) && `${metaDesc} ${capFirst(trial)}.`.length <= 155) metaDesc = `${metaDesc} ${capFirst(trial)}.`;
  const ogDescription = cutAtSentence(statementText || subhead, 200) || metaDesc;
  const ogTitle = headline && headline !== shortName ? `${headline.replace(/[.!]$/, '')} | ${shortName}` : `${shortName} sur l'App Store`;

  const faqPublic = faqItems.filter((f) => f.ok);
  const org = `${ctx.canonical}#org`;
  const graph: Record<string, unknown>[] = [
    {
      '@type': 'MobileApplication', '@id': `${ctx.canonical}#app`, name: shortName, alternateName: d.name !== shortName ? d.name : undefined,
      description: metaDesc, operatingSystem: d.minOs ? `iOS ${d.minOs}+` : 'iOS', applicationCategory: d.genre || undefined,
      image: d.icon || undefined, screenshot: shots.slice(0, 5).map((s) => shotSrc(s.tpl, 600)), downloadUrl: d.url, softwareVersion: d.version || undefined,
      inLanguage: d.languages.map((l) => l.toLowerCase()),
      offers: { '@type': 'Offer', price: String(d.priceValue ?? 0), priceCurrency: d.currency || 'EUR', url: d.url },
      ...(showRating ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: d.rating, ratingCount: d.ratingCount, bestRating: 5 } } : {}),
      publisher: { '@id': org }, author: { '@id': org },
    },
    { '@type': 'WebSite', '@id': `${ctx.canonical}#website`, url: ctx.canonical, name: shortName, inLanguage: 'fr', publisher: { '@id': org } },
    { '@type': 'Organization', '@id': org, name: d.seller || shortName, url: d.sellerUrl || ctx.canonical, ...(socials.length ? { sameAs: socials.map((s) => s.href) } : {}) },
  ];
  if (faqPublic.length && !hidden.has('faq')) graph.push({ '@type': 'FAQPage', mainEntity: faqPublic.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });

  return {
    preview, lang: 'fr', slug: ctx.slug, base: ctx.base,
    name, shortName, icon: d.icon, appStoreUrl: d.url, playUrl: ov.playUrl?.trim() || '', ascAppId: d.ascAppId,
    theme, nav,
    hero: {
      layout, pill, headline, highlight: ov.highlight?.trim() ?? '', subhead, trial, priceLine,
      shots: heroShots, image: ov.heroImage?.trim() || '', deviceFrame: !!ov.deviceFrame, rating,
    },
    sections,
    footer: {
      tagline: d.subtitle || cutAtSentence(subhead, 110),
      columns: [
        { title: 'L\'app', links: colApp },
        { title: 'Aide', links: colHelp },
        { title: 'Légal', links: colLegal },
      ].filter((c) => c.links.length),
      socials,
      copyright: `© ${year} ${d.seller || shortName}.`,
      disclaimer,
      trademark: 'Apple, le logo Apple et iPhone sont des marques d\'Apple Inc., déposées aux États-Unis et dans d\'autres pays. App Store est une marque de service d\'Apple Inc.',
      credit: ctx.credit !== false,
    },
    sticky: { line: trial || priceLine },
    meta: { title, description: metaDesc, ogTitle, ogDescription, locale: 'fr_FR', canonical: ctx.canonical, themeColor: theme.accent },
    jsonLd: { '@context': 'https://schema.org', '@graph': graph },
    sources, auto,
    builder: {
      stepKeys: steps.map((s) => s.key),
      rowKeys: rowSources.slice(0, 4).map((r) => ({ key: r.key, title: r.title })),
      faqAuto, validReviews, order: fullOrder, hidden: Array.from(hidden), available,
    },
  };
}

/** URL absolue canonique d'un site : domaine perso s'il y en a un, sinon appolyn.io. */
export function siteCanonical(slug: string, ov: SiteOverrides | null | undefined): string {
  const d = ov?.domain?.trim();
  if (d) return `https://${d}`;
  // Sous-domaine gratuit, une fois activé sur la plateforme (voir middleware.ts).
  const sites = (process.env.NEXT_PUBLIC_SITES_DOMAIN ?? '').trim().toLowerCase();
  return sites ? `https://${slug}.${sites}` : `https://appolyn.io/site/${slug}`;
}

/* ─────────────────────────── Capture à la publication ─────────────────────────── */

/** Repli : forme `content` enregistrée à la publication (dashboard) → données du site. */
export function storeDataFromSnapshot(c: Record<string, unknown> | null | undefined, ascAppId: string, country: string): SiteStoreData | null {
  if (!c || typeof c !== 'object') return null;
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  const arr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  const name = str(c.title); const description = str(c.description);
  if (!name && !description) return null;
  const shots = (arr(c.screenshots).length ? arr(c.screenshots) : arr(c.ipadScreenshots)).map((u) => ({ tpl: toShotTpl(u), w: 1290, h: 2796 }));
  return {
    ascAppId, country, name: name || 'App', subtitle: str(c.subtitle), promoText: str(c.promotionalText), description,
    seller: str(c.sellerName), sellerUrl: '', genre: str(c.genre), icon: str(c.artworkUrl) || str(c.iconUrl), iconColor: null,
    url: str(c.url) || `https://apps.apple.com/app/id${ascAppId}`, isFree: true, price: str(c.formattedPrice), currency: 'EUR', priceValue: 0,
    hasIap: false, iaps: [], rating: typeof c.averageRating === 'number' ? c.averageRating : null,
    ratingCount: typeof c.ratingCount === 'number' ? c.ratingCount : null, minOs: str(c.minimumOsVersion),
    devices: { iphone: true, ipad: false }, languages: arr(c.languages), screenshots: shots, ipadScreenshots: [],
    version: str(c.version), versionDate: null, releaseNotes: str(c.releaseNotes), privacy: [], reviews: [], ageRating: '', live: false,
  };
}

/** Fusionne le direct (frais) et la capture (repli), champ par champ. */
export function mergeStoreData(live: SiteStoreData | null, snap: SiteStoreData | null): SiteStoreData | null {
  if (!live) return snap;
  if (!snap) return live;
  return {
    ...live,
    name: live.name || snap.name,
    subtitle: live.subtitle || snap.subtitle,
    promoText: live.promoText || snap.promoText,
    description: live.description || snap.description,
    seller: live.seller || snap.seller,
    icon: live.icon || snap.icon,
    screenshots: live.screenshots.length ? live.screenshots : snap.screenshots,
    languages: live.languages.length ? live.languages : snap.languages,
  };
}
