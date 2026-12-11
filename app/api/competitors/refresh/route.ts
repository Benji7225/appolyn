import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/server/require-user';
import { captureCompetitor, type CompetitorRow } from '@/lib/server/competitor-watch';

// Mise à jour des concurrents d'une app, déclenchée à l'ouverture de la page (au plus
// toutes les 6 h) ou juste après un ajout. Même relevé que la tâche quotidienne, au nom
// de l'utilisateur (RLS appliquées : il ne touche qu'à ses propres concurrents).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(req: Request) {
  const auth = await requireUser(req);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { appId?: string; competitorIds?: string[] };
  if (!body.appId) return NextResponse.json({ error: 'appId manquant.' }, { status: 400 });

  let q = auth.sb.from('competitors').select('id,user_id,itunes_id,country').eq('app_id', body.appId);
  if (Array.isArray(body.competitorIds) && body.competitorIds.length) q = q.in('id', body.competitorIds.slice(0, 50));
  const { data, error } = await q;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const list = (data ?? []) as CompetitorRow[];
  const results = [];
  // 3 à la fois : rapide sans surcharger Apple.
  for (let i = 0; i < list.length; i += 3) {
    results.push(...(await Promise.all(list.slice(i, i + 3).map((c) => captureCompetitor(auth.sb, c)))));
  }
  return NextResponse.json({ results });
}
