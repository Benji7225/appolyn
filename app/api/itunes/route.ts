import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { computeKeywordMetrics, type RankedApp } from '@/lib/aso';

// Server-side proxy to Apple's PUBLIC iTunes Search/Lookup API (no key, no CORS
// in the browser). Used by Competitors to read real App Store listing data.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const KW_STOP = new Set([
  'app', 'apps', 'the', 'and', 'for', 'with', 'your', 'you', 'free', 'pro', 'plus', 'lite', 'get', 'are', 'our', 'all',
  'this', 'that', 'can', 'will', 'from', 'have', 'has', 'more', 'new', 'now', 'use', 'using', 'every', 'day', 'daily',
  'best', 'just', 'one', 'out', 'into', 'over', 'when', 'what', 'who', 'how', 'why', 'each', 'any', 'their', 'them',
  'le', 'la', 'les', 'de', 'des', 'du', 'et', 'un', 'une', 'mon', 'ma', 'mes', 'ton', 'votre', 'vos', 'avec', 'pour',
  'sur', 'dans', 'par', 'plus', 'tout', 'tous', 'vous', 'nous', 'est', 'sont', 'que', 'qui', 'pas', 'son', 'ses', 'ces',
]);

// Keywords a competitor visibly targets — extracted from its TITLE + DESCRIPTION
// vocabulary (not the generic genre), then checked against the live store for
// real rank/difficulty/popularity. Ranked terms come first. All public data.
async function rankedKeywordsFor(app: Record<string, unknown>, id: string, country: string) {
  const name = ((app.trackName as string) ?? '').toLowerCase();
  const desc = ((app.description as string) ?? '').slice(0, 1800).toLowerCase();
  const titleWords = (name.match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length >= 3 && !KW_STOP.has(w));
  const freq: Record<string, number> = {};
  for (const w of (desc.match(/[\p{L}\p{N}]+/gu) ?? [])) {
    if (w.length >= 4 && !KW_STOP.has(w) && !/^\d+$/.test(w)) freq[w] = (freq[w] ?? 0) + 1;
  }
  const descTop = Object.entries(freq).sort((a, b) => b[1] - a[1]).map(([w]) => w);
  const terms = Array.from(new Set([...titleWords, ...descTop])).slice(0, 16);

  const out: { term: string; rank: number | null; difficulty: number; popularity: number }[] = new Array(terms.length);
  let i = 0;
  const worker = async () => {
    while (i < terms.length) {
      const idx = i++;
      const term = terms[idx];
      try {
        const r = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&country=${country}&entity=software&limit=50`, { headers: { 'User-Agent': 'Appolyn/1.0' } });
        const d = await r.json() as { results?: Record<string, unknown>[] };
        const apps: RankedApp[] = (d.results ?? []).map((a) => ({ trackId: a.trackId as number, trackName: a.trackName as string, userRatingCount: a.userRatingCount as number }));
        const m = computeKeywordMetrics(apps, term, id);
        out[idx] = { term, rank: m.appRanking, difficulty: m.difficulty, popularity: m.popularity };
      } catch { out[idx] = { term, rank: null, difficulty: 0, popularity: 0 }; }
    }
  };
  await Promise.all(Array.from({ length: Math.min(5, terms.length) }, worker));
  // Ranked terms first (by position), then the rest by popularity.
  return out.filter(Boolean).sort((a, b) => {
    if (a.rank && b.rank) return a.rank - b.rank;
    if (a.rank) return -1;
    if (b.rank) return 1;
    return b.popularity - a.popularity;
  });
}

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

type Normalized = {
  itunesId: string;
  title: string;
  bundleId: string;
  sellerName: string;
  genre: string;
  genreLocal: string;
  price: number;
  currency: string;
  averageRating: number | null;
  ratingCount: number | null;
  version: string;
  iconUrl: string;
  screenshotCount: number;
  url: string;
  currentVersionReleaseDate: string | null;
};

// primaryGenreName est toujours en anglais ; genres[] suit la langue du storefront.
function localGenre(r: Record<string, unknown>): string {
  const ids = (r.genreIds as string[] | undefined) ?? [];
  const names = (r.genres as string[] | undefined) ?? [];
  const i = ids.indexOf(String(r.primaryGenreId ?? ''));
  return names[i >= 0 ? i : 0] ?? '';
}

function normalize(r: Record<string, unknown>): Normalized {
  const screenshots = (r.screenshotUrls as string[] | undefined)?.length ?? 0;
  const ipad = (r.ipadScreenshotUrls as string[] | undefined)?.length ?? 0;
  return {
    itunesId: String(r.trackId ?? ''),
    title: (r.trackName as string) ?? '',
    bundleId: (r.bundleId as string) ?? '',
    sellerName: (r.sellerName as string) ?? '',
    genre: (r.primaryGenreName as string) ?? '',
    genreLocal: localGenre(r),
    price: (r.price as number) ?? 0,
    currency: (r.currency as string) ?? '',
    averageRating: (r.averageUserRating as number) ?? null,
    ratingCount: (r.userRatingCount as number) ?? null,
    version: (r.version as string) ?? '',
    iconUrl: (r.artworkUrl100 as string) ?? (r.artworkUrl60 as string) ?? '',
    screenshotCount: screenshots + ipad,
    url: (r.trackViewUrl as string) ?? '',
    currentVersionReleaseDate: (r.currentVersionReleaseDate as string) ?? null,
  };
}

// Richer view for the competitor detail sheet. Everything here is real, public
// App Store listing data. (In-app subscription prices and ad/social accounts are
// NOT exposed by Apple's public API, so we don't fabricate them.)
type DetailResult = Normalized & {
  description: string;
  releaseNotes: string;
  releaseDate: string | null;
  fileSizeBytes: number | null;
  minimumOsVersion: string;
  contentRating: string;
  formattedPrice: string;
  genres: string[];
  languages: string[];
  screenshots: string[];
  ipadScreenshots: string[];
  artworkUrl: string;
};

function normalizeDetail(r: Record<string, unknown>): DetailResult {
  return {
    ...normalize(r),
    description: (r.description as string) ?? '',
    releaseNotes: (r.releaseNotes as string) ?? '',
    releaseDate: (r.releaseDate as string) ?? null,
    currentVersionReleaseDate: (r.currentVersionReleaseDate as string) ?? null,
    fileSizeBytes: r.fileSizeBytes ? Number(r.fileSizeBytes) : null,
    minimumOsVersion: (r.minimumOsVersion as string) ?? '',
    contentRating: (r.contentAdvisoryRating as string) ?? (r.trackContentRating as string) ?? '',
    formattedPrice: (r.formattedPrice as string) ?? '',
    genres: (r.genres as string[] | undefined) ?? [],
    languages: (r.languageCodesISO2A as string[] | undefined) ?? [],
    screenshots: (r.screenshotUrls as string[] | undefined) ?? [],
    ipadScreenshots: (r.ipadScreenshotUrls as string[] | undefined) ?? [],
    artworkUrl: (r.artworkUrl512 as string) ?? (r.artworkUrl100 as string) ?? '',
  };
}

type CompetitorReview = { id: string; author: string; rating: number; title: string; body: string; updated: string };

// Recent public reviews via Apple's RSS feed (free, no key). The first feed
// entry is app metadata, the rest are reviews; we keep entries that carry a rating.
async function fetchReviews(id: string, country: string): Promise<CompetitorReview[]> {
  try {
    const r = await fetch(
      `https://itunes.apple.com/${country}/rss/customerreviews/page=1/id=${id}/sortby=mostrecent/json`,
      { headers: { 'User-Agent': 'Appolyn/1.0' } },
    );
    if (!r.ok) return [];
    const data = await r.json() as { feed?: { entry?: Record<string, unknown>[] } };
    const entries = data.feed?.entry ?? [];
    const out: CompetitorReview[] = [];
    for (const e of entries) {
      const rating = (e['im:rating'] as { label?: string } | undefined)?.label;
      if (!rating) continue; // skip the app-info entry
      out.push({
        id: ((e.id as { label?: string } | undefined)?.label) ?? String(out.length),
        author: ((e.author as { name?: { label?: string } } | undefined)?.name?.label) ?? 'Anonyme',
        rating: parseInt(rating, 10) || 0,
        title: ((e.title as { label?: string } | undefined)?.label) ?? '',
        body: ((e.content as { label?: string } | undefined)?.label) ?? '',
        updated: ((e.updated as { label?: string } | undefined)?.label) ?? '',
      });
      if (out.length >= 8) break;
    }
    return out;
  } catch {
    return [];
  }
}

function extractId(input: string): string {
  const m = input.match(/id(\d+)/) ?? input.match(/(\d{6,})/);
  return m ? m[1] : input.trim();
}

export async function GET(req: NextRequest) {
  // Require a valid session to avoid an open proxy.
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const sp = req.nextUrl.searchParams;
  const action = sp.get('action') ?? 'lookup';
  const country = (sp.get('country') ?? 'us').toLowerCase();

  try {
    if (action === 'search') {
      const term = (sp.get('term') ?? '').trim();
      if (!term) return NextResponse.json({ results: [] });
      const r = await fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&country=${country}&entity=software&limit=8`,
        { headers: { 'User-Agent': 'Appolyn/1.0' } },
      );
      const data = await r.json() as { results?: Record<string, unknown>[] };
      return NextResponse.json({ results: (data.results ?? []).map(normalize) });
    }

    // geo: where is the app most popular? Apple's lookup returns a per-storefront
    // userRatingCount (ratings left in THAT country's store), which is the best
    // FREE proxy for relative install/usage volume by country. No paid data, no
    // invented numbers — every value is a real per-country rating count.
    if (action === 'geo') {
      const aid = extractId(sp.get('id') ?? sp.get('url') ?? '');
      if (!aid) return NextResponse.json({ countries: [] });
      const STORES = [
        'us', 'gb', 'ca', 'au', 'ie', 'fr', 'de', 'es', 'it', 'nl', 'be', 'ch', 'at', 'pt',
        'se', 'no', 'dk', 'fi', 'pl', 'cz', 'gr', 'ro', 'hu', 'br', 'mx', 'ar', 'jp', 'kr',
        'cn', 'hk', 'tw', 'sg', 'in', 'id', 'th', 'vn', 'tr', 'ae', 'sa', 'za', 'ru', 'ua',
      ];
      const checks = await Promise.all(STORES.map(async (cc) => {
        try {
          const r = await fetch(`https://itunes.apple.com/lookup?id=${encodeURIComponent(aid)}&country=${cc}`, { headers: { 'User-Agent': 'Appolyn/1.0' } });
          const d = await r.json() as { resultCount?: number; results?: Record<string, unknown>[] };
          if (!(d.resultCount ?? 0)) return null;
          const a = (d.results ?? [])[0] ?? {};
          return { code: cc, ratingCount: (a.userRatingCount as number | undefined) ?? 0, rating: (a.averageUserRating as number | undefined) ?? null };
        } catch { return null; }
      }));
      const countries = checks
        .filter((c): c is { code: string; ratingCount: number; rating: number | null } => !!c)
        .sort((a, b) => b.ratingCount - a.ratingCount);
      return NextResponse.json({ countries });
    }

    // lookup by bundle ID (ajout d'une app en développement : « If an ID matches an app
    // that's already in a store, Superwall shows that listing »).
    const bundle = (sp.get('bundleId') ?? '').trim();
    if (bundle) {
      if (!/^[A-Za-z0-9.-]{3,155}$/.test(bundle)) return NextResponse.json({ error: 'Bundle ID invalide.' }, { status: 400 });
      const r = await fetch(`https://itunes.apple.com/lookup?bundleId=${encodeURIComponent(bundle)}&country=${country}`, { headers: { 'User-Agent': 'Appolyn/1.0' } });
      const data = await r.json() as { results?: Record<string, unknown>[] };
      const first = (data.results ?? [])[0];
      return NextResponse.json({ result: first ? normalize(first) : null });
    }

    // lookup / detail by id or App Store URL
    const id = extractId(sp.get('id') ?? sp.get('url') ?? '');
    if (!id) return NextResponse.json({ error: 'Identifiant manquant.' }, { status: 400 });
    const r = await fetch(
      `https://itunes.apple.com/lookup?id=${encodeURIComponent(id)}&country=${country}`,
      { headers: { 'User-Agent': 'Appolyn/1.0' } },
    );
    const data = await r.json() as { results?: Record<string, unknown>[] };
    const first = (data.results ?? [])[0];
    if (!first) return NextResponse.json({ error: 'App introuvable sur cet App Store.' }, { status: 404 });

    if (action === 'detail') {
      const [reviews, rankedKeywords] = await Promise.all([
        fetchReviews(id, country),
        rankedKeywordsFor(first, id, country),
      ]);
      return NextResponse.json({ result: normalizeDetail(first), reviews, rankedKeywords });
    }
    return NextResponse.json({ result: normalize(first) });
  } catch {
    return NextResponse.json({ error: 'Lookup iTunes impossible.' }, { status: 502 });
  }
}
