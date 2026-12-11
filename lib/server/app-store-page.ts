// Lecture de la page publique App Store d'une app (apps.apple.com/<pays>/app/id<ID>).
// La page embarque un JSON (`serialized-server-data`) avec ce que l'API iTunes ne donne
// pas : l'histogramme des étoiles, l'historique des 25 dernières versions datées par
// Apple, le sous-titre, les achats intégrés, les événements et « Vous aimerez peut-être
// aussi ». Apple peut changer cette structure à tout moment : chaque champ est lu de
// façon défensive, un chemin absent donne une valeur vide, jamais une exception.

export type StoreVersion = { version: string; date: string | null; notes: string };
export type StoreShot = { url: string; template: string; width: number; height: number };
export type StoreIap = { name: string; price: string };
export type StoreSimilar = {
  id: string; title: string; subtitle: string; iconUrl: string; rating: number | null; ratingCount: number | null;
};
export type StoreEvent = { id: string; title: string; subtitle: string; startDate: string | null; endDate: string | null };
export type StoreFeaturedReview = {
  id: string; title: string; contents: string; rating: number; reviewerName: string; date: string | null;
};
export type StoreRatings = {
  average: number; total: number;
  /** Nombre de notes par étoile, de 5★ à 1★ (ordre d'Apple). */
  counts: [number, number, number, number, number];
  /** Message d'Apple quand il n'y a pas assez de notes (« This app hasn't received enough ratings… »). */
  status: string | null;
};
export type StorePage = {
  id: string; country: string; url: string;
  /** Heure de la réponse d'Apple (en-tête Date), même quand elle vient du cache. */
  fetchedAt: string;
  title: string; subtitle: string; developer: string; iconUrl: string;
  isFree: boolean | null; priceFormatted: string | null;
  ratings: StoreRatings | null;
  versions: StoreVersion[];
  description: string;
  iaps: StoreIap[];
  size: string; category: string; age: string;
  languages: string[];
  screenshots: StoreShot[];
  ipadScreenshots: StoreShot[];
  events: StoreEvent[];
  similar: StoreSimilar[];
  featuredReviews: StoreFeaturedReview[];
};

type J = Record<string, unknown>;
const isObj = (v: unknown): v is J => !!v && typeof v === 'object' && !Array.isArray(v);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : null);
function at(o: unknown, ...path: (string | number)[]): unknown {
  let cur: unknown = o;
  for (const k of path) {
    if (typeof k === 'number') { if (!Array.isArray(cur)) return undefined; cur = cur[k]; }
    else { if (!isObj(cur)) return undefined; cur = cur[k]; }
  }
  return cur;
}

// « Tue Dec 01 2026 10:04:32 GMT+0000 (Coordinated Universal Time) » → ISO. Sinon null.
export function parseAppleDate(s: unknown): string | null {
  const raw = str(s).replace(/\s*\([^)]*\)\s*$/, '').trim();
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

// Gabarit d'image Apple « …/{w}x{h}{c}.{f} » → URL réelle à la taille voulue.
export function artworkUrl(template: unknown, w: number, h: number, fmt: 'jpg' | 'png' | 'webp' = 'jpg'): string {
  const t = str(template);
  if (!t) return '';
  return t.replace('{w}', String(w)).replace('{h}', String(h)).replace('{c}', 'bb').replace('{f}', fmt);
}

function findKey(o: unknown, key: string, depth = 0): unknown {
  if (depth > 12 || !o || typeof o !== 'object') return undefined;
  if (isObj(o) && key in o) return o[key];
  for (const v of Object.values(o as J)) {
    const f = findKey(v, key, depth + 1);
    if (f !== undefined) return f;
  }
  return undefined;
}

function parseShots(shelf: unknown): StoreShot[] {
  return arr(at(shelf, 'items')).map((it) => {
    const s = at(it, 'screenshot');
    const template = str(at(s, 'template'));
    const width = num(at(s, 'width')) ?? 0;
    const height = num(at(s, 'height')) ?? 0;
    if (!template) return null;
    // Vignette à 300 px de large, proportions d'origine.
    const w = 300; const h = width > 0 && height > 0 ? Math.round((w * height) / width) : 650;
    return { template, width, height, url: artworkUrl(template, w, h, 'jpg') };
  }).filter((x): x is StoreShot => !!x);
}

const TITLE = {
  size: ['taille', 'size', 'größe', 'tamaño', 'dimensioni'],
  category: ['catégorie', 'category', 'kategorie', 'categoría', 'categoria'],
  languages: ['langues', 'languages', 'sprachen', 'idiomas', 'lingue'],
  age: ['âge', 'age rating', 'age', 'alter', 'edad', 'età'],
  iap: ['achats intégrés', 'in-app purchases', 'in‑app purchases', 'in-app-käufe', 'compras dentro de la app', 'acquisti in-app'],
};
const titleIs = (t: string, list: string[]) => list.includes(t.trim().toLowerCase());

export function parseStorePage(html: string, id: string, country: string, fetchedAt: string, url: string): StorePage | null {
  const m = html.match(/<script[^>]*id="serialized-server-data"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) return null;
  let root: unknown;
  try { root = JSON.parse(m[1]); } catch { return null; }
  const data = at(root, 'data', 0, 'data');
  if (!isObj(data)) return null;
  const sm = at(data, 'shelfMapping');
  const lockup = at(data, 'lockup');

  // Note et histogramme
  let ratings: StoreRatings | null = null;
  const r0 = at(sm, 'productRatings', 'items', 0);
  if (isObj(r0)) {
    const c = arr(r0.ratingCounts).map((x) => Math.round(num(x) ?? 0));
    ratings = {
      average: num(r0.ratingAverage) ?? 0,
      total: Math.round(num(r0.totalNumberOfRatings) ?? 0),
      counts: [c[0] ?? 0, c[1] ?? 0, c[2] ?? 0, c[3] ?? 0, c[4] ?? 0],
      status: str(r0.status) || null,
    };
  }

  // Historique des versions : la liste complète est dans l'action « Tout voir ».
  const mrv = at(sm, 'mostRecentVersion');
  const pageData = findKey(at(mrv, 'seeAllAction'), 'pageData');
  let versions: StoreVersion[] = arr(at(pageData, 'shelves', 0, 'items')).map((it) => ({
    version: str(at(it, 'primarySubtitle')).replace(/^version\s+/i, '').trim(),
    date: parseAppleDate(at(it, 'secondarySubtitle')),
    notes: str(at(it, 'text')),
  })).filter((v) => v.version);
  if (versions.length === 0) {
    const last = at(mrv, 'items', 0);
    const v = str(at(last, 'primarySubtitle')).replace(/^version\s+/i, '').trim();
    if (v) versions = [{ version: v, date: parseAppleDate(at(last, 'secondarySubtitle')), notes: str(at(last, 'text')) }];
  }

  // Informations : taille, catégorie, langues, âge, achats intégrés
  let size = '', category = '', age = '';
  let languages: string[] = [];
  let iaps: StoreIap[] = [];
  for (const it of arr(at(sm, 'information', 'items'))) {
    const title = str(at(it, 'title'));
    const summary = str(at(it, 'summary'));
    const items = arr(at(it, 'items'));
    const pairs = items.filter((x) => str(at(x, '$kind')) === 'textPair')
      .map((x) => ({ name: str(at(x, 'leadingText')), price: str(at(x, 'trailingText')) }))
      .filter((p) => p.name || p.price);
    if (titleIs(title, TITLE.size)) size = summary;
    else if (titleIs(title, TITLE.category)) category = summary;
    else if (titleIs(title, TITLE.age)) age = summary;
    else if (titleIs(title, TITLE.languages)) {
      const raw = items.map((x) => str(at(x, 'linkableText', 'styledText', 'rawText'))).find(Boolean) ?? '';
      languages = raw.split(/,\s*/).map((s) => s.trim()).filter(Boolean);
      if (languages.length === 0 && summary) languages = [summary];
    } else if (titleIs(title, TITLE.iap) || pairs.length > 0) iaps = pairs;
  }

  const offer = at(data, 'titleOfferDisplayProperties');
  const isFreeRaw = at(offer, 'isFree');

  const similar: StoreSimilar[] = arr(at(sm, 'similarItems', 'items')).map((it) => ({
    id: str(at(it, 'adamId')),
    title: str(at(it, 'title')),
    subtitle: str(at(it, 'subtitle')),
    iconUrl: artworkUrl(at(it, 'icon', 'template'), 128, 128, 'jpg'),
    rating: num(at(it, 'rating')),
    ratingCount: num(at(it, 'ratingCount')),
  })).filter((s) => /^\d+$/.test(s.id));

  const events: StoreEvent[] = arr(at(sm, 'appEvents', 'items')).map((it) => ({
    id: str(at(it, 'appEventId')),
    title: str(at(it, 'title')),
    subtitle: str(at(it, 'subtitle')),
    startDate: str(at(it, 'startDate')) || null,
    endDate: str(at(it, 'endDate')) || null,
  })).filter((e) => e.id || e.title);

  const featuredReviews: StoreFeaturedReview[] = arr(at(sm, 'allProductReviews', 'items'))
    .map((it) => at(it, 'review'))
    .filter((rv) => str(at(rv, '$kind')) === 'Review')
    .map((rv) => ({
      id: str(at(rv, 'id')), title: str(at(rv, 'title')), contents: str(at(rv, 'contents')),
      rating: num(at(rv, 'rating')) ?? 0, reviewerName: str(at(rv, 'reviewerName')), date: parseAppleDate(at(rv, 'date')),
    }));

  return {
    id, country, url, fetchedAt,
    title: str(at(lockup, 'title')) || str(at(data, 'title')),
    subtitle: str(at(lockup, 'subtitle')),
    developer: str(at(data, 'developerAction', 'title')),
    iconUrl: artworkUrl(at(lockup, 'icon', 'template'), 256, 256, 'jpg'),
    isFree: typeof isFreeRaw === 'boolean' ? isFreeRaw : null,
    priceFormatted: str(at(offer, 'priceFormatted')) || null,
    ratings,
    versions,
    description: str(at(sm, 'description', 'items', 0, 'paragraph', 'text')),
    iaps, size, category, age, languages,
    screenshots: parseShots(at(sm, 'product_media_phone_')),
    ipadScreenshots: parseShots(at(sm, 'product_media_pad_')),
    events, similar, featuredReviews,
  };
}

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';

// Petit cache mémoire de la page déjà analysée (le cache de données de Next garde, lui,
// la réponse brute d'Apple selon `revalidateSec`).
const memo = new Map<string, { until: number; page: StorePage | null }>();

export async function fetchStorePage(id: string, country: string, revalidateSec = 21600): Promise<StorePage | null> {
  if (!/^\d{5,12}$/.test(id) || !/^[a-z]{2}$/.test(country)) return null;
  const key = `${id}:${country}:${revalidateSec}`;
  const hit = memo.get(key);
  if (hit && hit.until > Date.now()) return hit.page;
  let page: StorePage | null = null;
  try {
    const r = await fetch(`https://apps.apple.com/${country}/app/id${id}`, {
      headers: { 'User-Agent': UA, 'Accept-Language': country === 'fr' ? 'fr-FR,fr;q=0.9' : 'en-US,en;q=0.9' },
      redirect: 'follow',
      ...(revalidateSec > 0 ? { next: { revalidate: revalidateSec } } : { cache: 'no-store' as const }),
    });
    if (r.ok) {
      const html = await r.text();
      const dh = r.headers.get('date');
      const fetchedAt = dh && !Number.isNaN(new Date(dh).getTime()) ? new Date(dh).toISOString() : new Date().toISOString();
      page = parseStorePage(html, id, country, fetchedAt, `https://apps.apple.com/${country}/app/id${id}`);
    }
  } catch { page = null; }
  memo.set(key, { until: Date.now() + Math.min(revalidateSec, 1800) * 1000, page });
  if (memo.size > 400) { const first = memo.keys().next().value; if (first) memo.delete(first); }
  return page;
}
