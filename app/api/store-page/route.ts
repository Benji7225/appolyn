import { NextResponse } from 'next/server';
import { fetchStorePage } from '@/lib/server/app-store-page';
import { requireUser } from '@/lib/server/require-user';

// Page publique App Store d'une app, analysée côté serveur (historique des versions,
// sous-titre, histogramme, achats intégrés, apps similaires…). Réponse d'Apple gardée
// 6 h en cache : une page lourde (0,5 à 0,9 Mo) n'est pas relue à chaque ouverture.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireUser(req);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const sp = new URL(req.url).searchParams;
  const id = (sp.get('id') ?? '').match(/\d{5,12}/)?.[0] ?? '';
  const country = (sp.get('country') ?? 'us').toLowerCase();
  if (!id || !/^[a-z]{2}$/.test(country)) return NextResponse.json({ error: 'Paramètres invalides.' }, { status: 400 });
  const page = await fetchStorePage(id, country, 21600);
  if (!page) return NextResponse.json({ error: 'Fiche introuvable sur cet App Store.', page: null }, { status: 404 });
  return NextResponse.json({ page });
}
