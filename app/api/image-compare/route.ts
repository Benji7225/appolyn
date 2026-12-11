import { NextResponse } from 'next/server';
import { imagesDiffer } from '@/lib/server/image-compare';
import { requireUser } from '@/lib/server/require-user';

// Confirme un changement d'icône ou de captures en comparant les pixels (Apple change
// l'adresse des images à chaque build, même quand l'image ne bouge pas).
// Images du CDN d'Apple uniquement (mzstatic.com), 60 paires au plus par appel.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Pair = { a?: unknown; b?: unknown; kind?: unknown };

export async function POST(req: Request) {
  const auth = await requireUser(req);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  let pairs: Pair[] = [];
  try { pairs = ((await req.json()) as { pairs?: Pair[] }).pairs ?? []; } catch { /* corps invalide */ }
  if (!Array.isArray(pairs) || pairs.length === 0 || pairs.length > 60) return NextResponse.json({ error: 'Paramètres invalides.' }, { status: 400 });
  const results = await Promise.all(pairs.map((p) =>
    typeof p.a === 'string' && typeof p.b === 'string'
      ? imagesDiffer(p.a, p.b, p.kind === 'shot' ? 'shot' : 'icon')
      : Promise.resolve(null)));
  return NextResponse.json({ results });
}
