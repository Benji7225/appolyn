import { NextResponse } from 'next/server';
import { ratingsByCountry } from '@/lib/server/public-ratings';
import { fetchStorePage, type StoreVersion } from '@/lib/server/app-store-page';
import { requireUser } from '@/lib/server/require-user';

// Notes publiques de l'app du dev, comme sur sa fiche App Store : toutes les notes,
// avec ou sans commentaire. Nombre et moyenne de chaque vitrine (lookup iTunes),
// histogramme des étoiles par la page App Store des pays qui ont des notes (les 12
// premiers), et l'historique des versions pour placer les mises à jour sur la courbe.
// Données d'Apple gardées 30 min au plus ; `fetchedAt` = heure réelle de la réponse.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const HISTO_COUNTRIES = 12;

export async function GET(req: Request) {
  const auth = await requireUser(req);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const id = (new URL(req.url).searchParams.get('id') ?? '').match(/\d{5,12}/)?.[0] ?? '';
  if (!id) return NextResponse.json({ error: 'id invalide' }, { status: 400 });

  const { countries, fetchedAt, storefronts } = await ratingsByCountry(id, 1800);
  const top = countries.slice(0, HISTO_COUNTRIES);
  const pages = await Promise.all(top.map((c) => fetchStorePage(id, c.code, 1800)));
  // Historique des versions (identique sur toutes les vitrines) : page du 1er pays, sinon US.
  let versions: StoreVersion[] = pages.find((p) => p && p.versions.length)?.versions ?? [];
  if (versions.length === 0) versions = (await fetchStorePage(id, 'us', 21600))?.versions ?? [];

  let oldest = fetchedAt;
  for (const p of pages) if (p && (!oldest || p.fetchedAt < oldest)) oldest = p.fetchedAt;

  const rows = countries.map((c, i) => {
    const p = i < top.length ? pages[i] : null;
    // L'histogramme n'est gardé que s'il correspond au total (même relevé, pas de décalage).
    const counts = p?.ratings && p.ratings.counts.reduce((s, n) => s + n, 0) > 0 ? p.ratings.counts : null;
    return { code: c.code, count: c.count, average: c.average, counts };
  });
  const total = countries.reduce((s, c) => s + c.count, 0);
  const average = total > 0 ? countries.reduce((s, c) => s + c.average * c.count, 0) / total : null;
  const covered = rows.filter((r) => r.counts).reduce((s, r) => s + r.count, 0);

  return NextResponse.json({
    fetchedAt: oldest ?? new Date().toISOString(),
    total, average, storefronts,
    countries: rows,
    histogramCoverage: total > 0 ? covered / total : 0,
    versions: versions.map((v) => ({ version: v.version, date: v.date })),
    storeUrl: `https://apps.apple.com/${countries[0]?.code ?? 'us'}/app/id${id}`,
  });
}
