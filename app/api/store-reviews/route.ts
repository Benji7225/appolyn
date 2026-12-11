import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/server/require-user';

// Avis écrits publics d'un pays, par le flux RSS d'Apple (gratuit, 500 au plus).
// Sert à retrouver la VERSION de l'app sur laquelle un avis a été laissé : App Store
// Connect ne la donne pas. Aucune version devinée : un avis absent du flux n'en a pas.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Entry = Record<string, unknown>;
const label = (v: unknown) => ((v as { label?: string } | undefined)?.label ?? '');

export async function GET(req: Request) {
  const auth = await requireUser(req);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const sp = new URL(req.url).searchParams;
  const id = (sp.get('id') ?? '').match(/\d{5,12}/)?.[0] ?? '';
  const country = (sp.get('country') ?? 'us').toLowerCase();
  if (!id || !/^[a-z]{2}$/.test(country)) return NextResponse.json({ error: 'Paramètres invalides.' }, { status: 400 });

  const reviews: { id: string; author: string; title: string; rating: number; version: string; updated: string }[] = [];
  for (let page = 1; page <= 10; page++) {
    try {
      const r = await fetch(`https://itunes.apple.com/${country}/rss/customerreviews/page=${page}/id=${id}/sortby=mostrecent/json`, {
        headers: { 'User-Agent': 'Appolyn/1.0' }, next: { revalidate: 1800 },
      });
      if (!r.ok) break;
      const j = (await r.json()) as { feed?: { entry?: Entry[] | Entry } };
      const raw = j.feed?.entry;
      const entries = Array.isArray(raw) ? raw : raw ? [raw] : [];
      const withRating = entries.filter((e) => label(e['im:rating']));
      if (withRating.length === 0) break;
      for (const e of withRating) {
        reviews.push({
          id: label(e.id),
          author: (e.author as { name?: { label?: string } } | undefined)?.name?.label ?? '',
          title: label(e.title),
          rating: parseInt(label(e['im:rating']), 10) || 0,
          version: label(e['im:version']),
          updated: label(e.updated),
        });
      }
      if (withRating.length < 50) break;
    } catch { break; }
  }
  return NextResponse.json({ reviews });
}
