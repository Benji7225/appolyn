import { APP_STORE_COUNTRIES } from '@/lib/app-store-countries';

// Notes PUBLIQUES d'une app, vitrine par vitrine (API iTunes Lookup d'Apple, gratuite).
// Ce sont les notes avec ET sans commentaire, celles qu'affiche la fiche App Store.

export type LookupApp = {
  trackName?: string; averageUserRating?: number; userRatingCount?: number;
  averageUserRatingForCurrentVersion?: number; userRatingCountForCurrentVersion?: number;
  version?: string; currentVersionReleaseDate?: string; releaseNotes?: string; description?: string;
  price?: number; currency?: string; formattedPrice?: string; artworkUrl512?: string; artworkUrl100?: string;
  screenshotUrls?: string[]; ipadScreenshotUrls?: string[]; fileSizeBytes?: string | number;
  genres?: string[]; languageCodesISO2A?: string[]; sellerName?: string; trackViewUrl?: string;
};

export type CountryRating = { code: string; average: number; count: number };

const UA = { 'User-Agent': 'Appolyn/1.0' };

export async function lookupApp(id: string, country: string, revalidateSec = 0): Promise<{ app: LookupApp | null; date: string | null }> {
  try {
    const r = await fetch(`https://itunes.apple.com/lookup?id=${encodeURIComponent(id)}&country=${country}`, {
      headers: UA,
      ...(revalidateSec > 0 ? { next: { revalidate: revalidateSec } } : { cache: 'no-store' as const }),
    });
    if (!r.ok) return { app: null, date: null };
    const j = (await r.json()) as { results?: LookupApp[] };
    const dh = r.headers.get('date');
    return { app: j.results?.[0] ?? null, date: dh && !Number.isNaN(new Date(dh).getTime()) ? new Date(dh).toISOString() : null };
  } catch { return { app: null, date: null }; }
}

// Toutes les vitrines qui ont au moins une note, triées par nombre de notes.
// `fetchedAt` = la plus ancienne réponse d'Apple utilisée (fraîcheur honnête, cache compris).
export async function ratingsByCountry(id: string, revalidateSec = 1800): Promise<{ countries: CountryRating[]; fetchedAt: string | null; storefronts: number }> {
  const out: CountryRating[] = [];
  let oldest: string | null = null;
  let storefronts = 0;
  const queue = [...APP_STORE_COUNTRIES];
  const worker = async () => {
    while (queue.length) {
      const cc = queue.shift()!;
      const { app, date } = await lookupApp(id, cc, revalidateSec);
      if (!app) continue;
      storefronts += 1;
      if (date && (!oldest || date < oldest)) oldest = date;
      const count = app.userRatingCount ?? 0;
      if (count > 0) out.push({ code: cc, average: app.averageUserRating ?? 0, count });
    }
  };
  await Promise.all(Array.from({ length: 16 }, worker));
  out.sort((a, b) => b.count - a.count);
  return { countries: out, fetchedAt: oldest, storefronts };
}
