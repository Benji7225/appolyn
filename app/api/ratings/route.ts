import { NextResponse } from 'next/server';
import { APP_STORE_COUNTRIES } from '@/lib/app-store-countries';

// Notes PUBLIQUES d'une app, pays par pays (API iTunes Lookup d'Apple, gratuite).
// App Store Connect ne donne que les avis ÉCRITS : une app qui n'a que des notes
// (étoiles sans texte) paraissait « sans avis ». Ici : la note et le nombre de notes
// de chaque vitrine, plus la moyenne globale pondérée. Mis en cache 6 h.
export const revalidate = 21600;

type Lookup = { resultCount?: number; results?: { averageUserRating?: number; userRatingCount?: number; averageUserRatingForCurrentVersion?: number; userRatingCountForCurrentVersion?: number; version?: string }[] };

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get('id') ?? '';
  if (!/^\d{5,12}$/.test(id)) return NextResponse.json({ error: 'id invalide' }, { status: 400 });

  const byCountry: { code: string; average: number; count: number; currentVersionAverage: number | null; currentVersionCount: number | null }[] = [];
  let available = 0;
  const queue = [...APP_STORE_COUNTRIES];
  const worker = async () => {
    while (queue.length) {
      const cc = queue.shift()!;
      try {
        const r = await fetch(`https://itunes.apple.com/lookup?id=${id}&country=${cc}`, { next: { revalidate } });
        if (!r.ok) continue;
        const j = (await r.json()) as Lookup;
        const a = j.results?.[0];
        if (!a) continue;
        available += 1;
        const count = a.userRatingCount ?? 0;
        if (count > 0) {
          byCountry.push({
            code: cc.toUpperCase(), average: a.averageUserRating ?? 0, count,
            currentVersionAverage: a.averageUserRatingForCurrentVersion ?? null,
            currentVersionCount: a.userRatingCountForCurrentVersion ?? null,
          });
        }
      } catch { /* vitrine injoignable : on passe */ }
    }
  };
  await Promise.all(Array.from({ length: 16 }, worker));
  byCountry.sort((a, b) => b.count - a.count);
  const count = byCountry.reduce((s, c) => s + c.count, 0);
  const average = count > 0 ? byCountry.reduce((s, c) => s + c.average * c.count, 0) / count : null;
  return NextResponse.json({ average: average != null ? Math.round(average * 100) / 100 : null, count, byCountry, storefronts: available });
}
