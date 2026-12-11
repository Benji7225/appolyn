// Thème du SITE PUBLIC d'une app (route /site/[slug]). AUTONOME : il ne dépend PAS
// des tokens du dashboard Appolyn (qui peuvent basculer en sombre) — il pose ses
// propres variables CSS sur le conteneur racine du site. Toute la marque découle
// d'UNE couleur d'accent : celle tirée de l'icône (comme Storestand, « brand colors
// read from your icon »), ou celle choisie par le dev. Deux thèmes : clair (défaut,
// comme visionbreak.app, Cal AI, Things) ou sombre (comme Pushscroll, Opal, Halide).
// Zéro dépendance, calcul pur (utilisable côté serveur ET client).

type Rgb = { r: number; g: number; b: number };

export const DEFAULT_ACCENT = '#4f46e5'; // repli quand aucune icône n'est lisible

export function hexToRgb(hex: string): Rgb | null {
  const raw = (hex ?? '').trim().replace('#', '');
  const s = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw;
  if (!/^[0-9a-fA-F]{6}$/.test(s)) return null;
  return { r: parseInt(s.slice(0, 2), 16), g: parseInt(s.slice(2, 4), 16), b: parseInt(s.slice(4, 6), 16) };
}

const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
export const rgbToHex = ({ r, g, b }: Rgb) => '#' + [r, g, b].map((v) => clamp(v).toString(16).padStart(2, '0')).join('');
const mix = (a: Rgb, b: Rgb, amt: number): Rgb => ({ r: a.r + (b.r - a.r) * amt, g: a.g + (b.g - a.g) * amt, b: a.b + (b.b - a.b) * amt });

// Luminance relative (WCAG).
function luminance({ r, g, b }: Rgb): number {
  const lin = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}
export function contrast(a: Rgb, b: Rgb): number {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

// Assombrit (ou éclaircit) une couleur pas à pas jusqu'à atteindre le contraste voulu
// sur un fond donné. Spec Appolyn (B1) : « assombrie si le contraste sur blanc est
// inférieur à 4,5:1 ».
function untilContrast(c: Rgb, bg: Rgb, target: number, toward: Rgb): Rgb {
  let cur = c;
  for (let i = 0; i < 40 && contrast(cur, bg) < target; i++) cur = mix(cur, toward, 0.06);
  return cur;
}

export type SiteTheme = {
  accent: string;        // accent lisible (boutons pleins avec texte blanc, textes d'accent)
  accentRaw: string;     // couleur brute de l'icône (dégradés, halos décoratifs)
  accentInk: string;     // accent pour du TEXTE sur le fond de la page (contraste ≥ 4,5:1)
  onAccent: string;      // texte posé SUR l'accent
  dark: boolean;
  vars: Record<string, string>; // variables CSS à poser sur le conteneur racine
};

// Construit le thème complet à partir de l'accent (icône ou choix du dev) et du mode.
export function siteTheme(accent?: string | null, opts: { dark?: boolean } = {}): SiteTheme {
  const dark = !!opts.dark;
  const hex = accent && hexToRgb(accent) ? accent : DEFAULT_ACCENT;
  const raw = hexToRgb(hex)!;
  const white: Rgb = { r: 255, g: 255, b: 255 };
  const black: Rgb = { r: 0, g: 0, b: 0 };
  const surface = dark ? { r: 10, g: 11, b: 15 } : { r: 250, g: 250, b: 248 };

  // Bouton plein : texte blanc lisible (≥ 4,5:1) → on assombrit l'accent s'il le faut.
  // Un accent très clair (jaune, cyan pâle) garde un texte sombre plutôt que d'être noirci.
  const veryLight = luminance(raw) > 0.6;
  const solid = veryLight ? raw : untilContrast(raw, white, 4.5, black);
  const onAccent = veryLight ? '#0b1220' : '#ffffff';
  // Texte d'accent sur le fond de la page (clair : assombri ; sombre : éclairci).
  const ink = dark ? untilContrast(raw, surface, 4.5, white) : untilContrast(raw, surface, 4.5, black);
  const rgba = (a: number) => `rgba(${raw.r}, ${raw.g}, ${raw.b}, ${a})`;

  return {
    accent: rgbToHex(solid),
    accentRaw: rgbToHex(raw),
    accentInk: rgbToHex(ink),
    onAccent,
    dark,
    vars: {
      '--ac': rgbToHex(solid),
      '--ac-raw': rgbToHex(raw),
      '--ac-deep': rgbToHex(mix(solid, black, 0.22)),
      '--ac-light': rgbToHex(mix(raw, white, 0.35)),
      '--ac-ink': rgbToHex(ink),
      '--ac-on': onAccent,
      '--ac-soft': rgba(dark ? 0.16 : 0.1),
      '--ac-softer': rgba(dark ? 0.08 : 0.05),
      '--ac-line': rgba(dark ? 0.32 : 0.2),
      '--ac-glow': rgba(dark ? 0.35 : 0.22),
      // Neutres FIXES du site (indépendants du dashboard).
      '--ink': dark ? '#f4f5f7' : '#0e1220',
      '--sub': dark ? '#a3a9b6' : '#5b6472',
      '--line': dark ? '#262a33' : '#e8e8e4',
      '--surface': dark ? '#0a0b0f' : '#fafaf8',
      '--panel': dark ? '#12141a' : '#f2f2ee',
      '--card': dark ? '#16181f' : '#ffffff',
    },
  };
}
