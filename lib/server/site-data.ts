// Données App Store PUBLIQUES d'une app, pour son site (site public ET aperçu du
// builder). Sources gratuites, sans clé :
// - API iTunes Lookup (description, prix, version et notes de version, langues, iOS
//   minimum, appareils, note par vitrine) ;
// - page apps.apple.com (JSON `serialized-server-data`) : sous-titre, achats intégrés,
//   étiquettes « Confidentialité de l'app », captures en pleine définition, couleur
//   de fond de l'icône calculée par Apple ;
// - flux RSS des avis, balayé sur TOUTES les vitrines où l'app a des notes (spec A2.2).
// Chaque champ est lu de façon défensive : un chemin absent donne une valeur vide.

import { APP_STORE_COUNTRIES } from '@/lib/app-store-countries';
import { toShotTpl, type SiteStoreData, type Shot, type SiteReview, type PrivacyItem } from '@/lib/site-model';
import { rgbToHex } from '@/lib/site-theme';

type Lookup = {
  trackName?: string; description?: string; artworkUrl512?: string; artworkUrl100?: string;
  screenshotUrls?: string[]; ipadScreenshotUrls?: string[]; averageUserRating?: number; userRatingCount?: number;
  sellerName?: string; sellerUrl?: string; primaryGenreName?: string; trackViewUrl?: string; languageCodesISO2A?: string[];
  formattedPrice?: string; price?: number; currency?: string; minimumOsVersion?: string; supportedDevices?: string[];
  version?: string; currentVersionReleaseDate?: string; releaseNotes?: string; contentAdvisoryRating?: string;
};

async function lookup(id: string, cc: string, revalidate: number): Promise<Lookup | null> {
  try {
    const r = await fetch(`https://itunes.apple.com/lookup?id=${encodeURIComponent(id)}&country=${encodeURIComponent(cc)}`, { next: { revalidate }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const j = (await r.json()) as { results?: Lookup[] };
    return j.results?.[0] ?? null;
  } catch { return null; }
}

// L'endpoint lookup est capricieux par vitrine : on en interroge plusieurs en parallèle
// et on garde la fiche la plus riche (celle qui a des captures).
async function bestLookup(id: string, preferred: string): Promise<{ app: Lookup; cc: string } | null> {
  const ccs = Array.from(new Set([(preferred || 'fr').toLowerCase(), 'us', 'gb', 'de', 'fr']));
  const res = await Promise.all(ccs.map(async (cc) => ({ cc, app: await lookup(id, cc, 600) })));
  const found = res.filter((x): x is { cc: string; app: Lookup } => !!x.app);
  if (!found.length) return null;
  return found.find((x) => (x.app.screenshotUrls?.length ?? 0) > 0) ?? found[0];
}

/* ── Page App Store ── */

type J = Record<string, unknown>;
const isObj = (v: unknown): v is J => !!v && typeof v === 'object' && !Array.isArray(v);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
function at(o: unknown, ...path: (string | number)[]): unknown {
  let cur: unknown = o;
  for (const k of path) {
    if (typeof k === 'number') { if (!Array.isArray(cur)) return undefined; cur = cur[k]; }
    else { if (!isObj(cur)) return undefined; cur = cur[k]; }
  }
  return cur;
}

type StorePageData = {
  subtitle: string; iconBg: string | null; isFree: boolean | null; hasIap: boolean | null;
  iaps: { name: string; price: string }[]; privacy: PrivacyItem[]; shots: Shot[]; padShots: Shot[];
};

const shotsOf = (shelf: unknown): Shot[] => arr(at(shelf, 'items')).map((it) => {
  const s = at(it, 'screenshot');
  const tpl = str(at(s, 'template'));
  if (!tpl) return null;
  return { tpl: tpl.replace('{w}x{h}{c}.{f}', '{w}x0w.webp'), w: num(at(s, 'width')) || 1290, h: num(at(s, 'height')) || 2796 };
}).filter((x): x is Shot => !!x);

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';

async function storePage(id: string, cc: string): Promise<StorePageData | null> {
  try {
    const r = await fetch(`https://apps.apple.com/${cc}/app/id${id}`, {
      headers: { 'User-Agent': UA, 'Accept-Language': cc === 'fr' ? 'fr-FR,fr;q=0.9' : 'en-US,en;q=0.9' },
      next: { revalidate: 21600 },
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) return null;
    const html = await r.text();
    const m = html.match(/<script[^>]*id="serialized-server-data"[^>]*>([\s\S]*?)<\/script>/);
    if (!m) return null;
    const data = at(JSON.parse(m[1]), 'data', 0, 'data');
    if (!isObj(data)) return null;
    const sm = at(data, 'shelfMapping');
    const lockup = at(data, 'lockup');
    const bg = at(lockup, 'icon', 'backgroundColor');
    const iconBg = isObj(bg) ? rgbToHex({ r: num(bg.red) * 255, g: num(bg.green) * 255, b: num(bg.blue) * 255 }) : null;
    const offer = at(data, 'titleOfferDisplayProperties');
    let iaps: { name: string; price: string }[] = [];
    for (const it of arr(at(sm, 'information', 'items'))) {
      const pairs = arr(at(it, 'items')).filter((x) => str(at(x, '$kind')) === 'textPair')
        .map((x) => ({ name: str(at(x, 'leadingText')), price: str(at(x, 'trailingText')) })).filter((p) => p.name && p.price);
      if (pairs.length) iaps = pairs;
    }
    const privacy: PrivacyItem[] = arr(at(sm, 'privacyTypes', 'items')).map((it) => ({
      id: str(at(it, 'identifier')), title: str(at(it, 'title')), detail: str(at(it, 'detail')),
      categories: arr(at(it, 'categories')).map((c) => str(at(c, 'title'))).filter(Boolean),
    })).filter((p) => p.title);
    return {
      subtitle: str(at(lockup, 'subtitle')),
      iconBg,
      isFree: typeof at(offer, 'isFree') === 'boolean' ? (at(offer, 'isFree') as boolean) : null,
      hasIap: typeof at(offer, 'hasInAppPurchases') === 'boolean' ? (at(offer, 'hasInAppPurchases') as boolean) : null,
      iaps, privacy,
      shots: shotsOf(at(sm, 'product_media_phone_')),
      padShots: shotsOf(at(sm, 'product_media_pad_')),
    };
  } catch { return null; }
}

/* ── Couleur de l'icône (spec B1.3) ── */

// Couleur dominante SATURÉE de l'icône 512 px, sans le quasi-blanc ni le quasi-noir.
// Repli : la couleur de fond qu'Apple calcule lui-même pour l'icône.
const colorMemo = new Map<string, string | null>();
async function iconColor(url: string): Promise<string | null> {
  if (!url) return null;
  if (colorMemo.has(url)) return colorMemo.get(url)!;
  let out: string | null = null;
  try {
    const r = await fetch(url, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(8000) });
    if (r.ok) {
      const { createCanvas, loadImage } = await import('@napi-rs/canvas');
      const img = await loadImage(Buffer.from(await r.arrayBuffer()));
      const S = 48;
      const c = createCanvas(S, S);
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, S, S);
      const px = ctx.getImageData(0, 0, S, S).data;
      const buckets = new Map<number, { w: number; r: number; g: number; b: number; n: number }>();
      for (let i = 0; i < px.length; i += 4) {
        if (px[i + 3] < 128) continue;
        const R = px[i] / 255, G = px[i + 1] / 255, B = px[i + 2] / 255;
        const max = Math.max(R, G, B), min = Math.min(R, G, B);
        const l = (max + min) / 2;
        if (l > 0.9 || l < 0.1) continue;
        const s = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
        if (s < 0.3) continue;
        let h = 0;
        if (max === R) h = ((G - B) / (max - min)) % 6; else if (max === G) h = (B - R) / (max - min) + 2; else h = (R - G) / (max - min) + 4;
        const hue = (h * 60 + 360) % 360;
        const k = Math.floor(hue / 15);
        const e = buckets.get(k) ?? { w: 0, r: 0, g: 0, b: 0, n: 0 };
        e.w += s; e.r += px[i]; e.g += px[i + 1]; e.b += px[i + 2]; e.n++;
        buckets.set(k, e);
      }
      let best: { w: number; r: number; g: number; b: number; n: number } | null = null;
      buckets.forEach((v) => { if (!best || v.w > best.w) best = v; });
      const b = best as { w: number; r: number; g: number; b: number; n: number } | null;
      if (b && b.n >= 20) out = rgbToHex({ r: b.r / b.n, g: b.g / b.n, b: b.b / b.n });
    }
  } catch { out = null; }
  colorMemo.set(url, out);
  if (colorMemo.size > 500) { const first = colorMemo.keys().next().value; if (first) colorMemo.delete(first); }
  return out;
}

/* ── Notes et avis sur toutes les vitrines ── */

async function ratingsEverywhere(id: string): Promise<{ average: number | null; count: number; countries: { cc: string; count: number }[] }> {
  const out: { cc: string; average: number; count: number }[] = [];
  const queue = [...APP_STORE_COUNTRIES];
  const worker = async () => {
    while (queue.length) {
      const cc = queue.shift()!;
      // Même requête (même cache de 6 h) que la route /api/ratings.
      try {
        const r = await fetch(`https://itunes.apple.com/lookup?id=${id}&country=${cc}`, { next: { revalidate: 21600 }, signal: AbortSignal.timeout(6000) });
        if (!r.ok) continue;
        const a = ((await r.json()) as { results?: Lookup[] }).results?.[0];
        if (a?.userRatingCount) out.push({ cc, average: a.averageUserRating ?? 0, count: a.userRatingCount });
      } catch { /* vitrine injoignable */ }
    }
  };
  await Promise.all(Array.from({ length: 16 }, worker));
  const count = out.reduce((s, c) => s + c.count, 0);
  const average = count ? out.reduce((s, c) => s + c.average * c.count, 0) / count : null;
  return { average, count, countries: out.sort((a, b) => b.count - a.count) };
}

async function rssReviews(id: string, cc: string): Promise<SiteReview[]> {
  try {
    const r = await fetch(`https://itunes.apple.com/${cc}/rss/customerreviews/id=${encodeURIComponent(id)}/sortBy=mostRecent/json`, { next: { revalidate: 21600 }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) return [];
    const entries = ((await r.json()) as { feed?: { entry?: unknown } }).feed?.entry;
    const list = Array.isArray(entries) ? entries : entries ? [entries] : [];
    const out: SiteReview[] = [];
    for (const e of list as J[]) {
      const rating = parseInt(str(at(e, 'im:rating', 'label')), 10);
      const author = str(at(e, 'author', 'name', 'label'));
      const text = str(at(e, 'content', 'label')).trim();
      if (!author || !text || !(rating >= 1 && rating <= 5)) continue;
      out.push({ id: `${cc}-${str(at(e, 'id', 'label')) || author}`, author, title: str(at(e, 'title', 'label')), text, rating, country: cc, date: str(at(e, 'updated', 'label')) || null });
    }
    return out;
  } catch { return []; }
}

/* ── Point d'entrée ── */

export async function resolveStoreData(ascAppId: string, country: string, opts: { reviews?: boolean } = {}): Promise<SiteStoreData | null> {
  if (!/^\d{5,12}$/.test(ascAppId)) return null;
  const best = await bestLookup(ascAppId, country);
  if (!best) return null;
  const a = best.app;
  const cc = best.cc;
  const [page, ratings] = await Promise.all([
    storePage(ascAppId, cc),
    opts.reviews === false ? Promise.resolve(null) : ratingsEverywhere(ascAppId),
  ]);
  const icon = a.artworkUrl512 ?? a.artworkUrl100 ?? '';
  const color = (await iconColor(icon)) ?? page?.iconBg ?? null;

  let reviews: SiteReview[] = [];
  if (ratings && ratings.countries.length) {
    const lists = await Promise.all(ratings.countries.slice(0, 25).map((c) => rssReviews(ascAppId, c.cc)));
    reviews = lists.flat();
  }

  // Captures : celles de la page (pleine définition, proportions exactes), sinon iTunes.
  const itunesShots = (a.screenshotUrls ?? []).map((u) => ({ tpl: toShotTpl(u), w: 1290, h: 2796 }));
  const itunesPad = (a.ipadScreenshotUrls ?? []).map((u) => ({ tpl: toShotTpl(u), w: 2048, h: 2732 }));
  const devices = a.supportedDevices ?? [];
  const languages = Array.from(new Set((a.languageCodesISO2A ?? []).map((l) => l.toUpperCase())));

  return {
    ascAppId, country: cc,
    name: a.trackName ?? '',
    subtitle: page?.subtitle ?? '',
    promoText: '',
    description: a.description ?? '',
    seller: a.sellerName ?? '',
    sellerUrl: a.sellerUrl ?? '',
    genre: a.primaryGenreName ?? '',
    icon,
    iconColor: color,
    url: (a.trackViewUrl ?? `https://apps.apple.com/app/id${ascAppId}`).replace(/\?uo=\d+$/, ''),
    isFree: page?.isFree ?? (a.price ?? 0) === 0,
    price: a.formattedPrice ?? '',
    currency: a.currency ?? 'EUR',
    priceValue: a.price ?? 0,
    hasIap: page?.hasIap ?? (page?.iaps.length ?? 0) > 0,
    iaps: page?.iaps ?? [],
    rating: ratings?.count ? ratings.average : a.averageUserRating ?? null,
    ratingCount: ratings?.count ? ratings.count : a.userRatingCount ?? null,
    minOs: a.minimumOsVersion ?? '',
    devices: { iphone: devices.some((x) => /iphone/i.test(x)) || !devices.length, ipad: devices.some((x) => /ipad/i.test(x)) },
    languages,
    screenshots: page?.shots.length ? page.shots : itunesShots,
    ipadScreenshots: page?.padShots.length ? page.padShots : itunesPad,
    version: a.version ?? '',
    versionDate: a.currentVersionReleaseDate ?? null,
    releaseNotes: a.releaseNotes ?? '',
    privacy: page?.privacy ?? [],
    reviews,
    ageRating: a.contentAdvisoryRating ?? '',
    live: true,
  };
}
