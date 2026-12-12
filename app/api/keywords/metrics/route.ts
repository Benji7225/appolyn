import { NextRequest, NextResponse } from 'next/server';
import { measure, ndjson, userClient } from '../_lib/itunes';

// Mesures groupées : la page envoie TOUS ses couples (mot-clé, pays) en un seul
// appel et reçoit chaque résultat dès qu'il est prêt (une ligne JSON par mot).
// Estimation, difficulté, rang sur 200 résultats et 10 premières apps.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export async function POST(req: NextRequest) {
  const u = await userClient(req.headers.get('authorization'));
  if (!u) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: { items?: { keyword: string; country: string; id?: string }[]; ascAppId?: string | null };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid body' }, { status: 400 }); }
  const seen = new Set<string>();
  const items = (body.items ?? [])
    .map((i) => ({ ...i, keyword: String(i.keyword ?? '').trim(), country: String(i.country ?? '').trim().toLowerCase() }))
    .filter((i) => i.keyword && /^[a-z]{2}$/.test(i.country))
    .filter((i) => { const k = `${i.country}|${i.keyword.toLowerCase()}`; if (seen.has(k)) return false; seen.add(k); return true; })
    .slice(0, 120);

  return ndjson(async (send) => {
    await Promise.all(items.map(async (i) => {
      const m = await measure(i.keyword, i.country, body.ascAppId ?? null);
      send({ type: 'metric', id: i.id ?? null, ...m });
    }));
    send({ type: 'done', count: items.length });
  });
}
