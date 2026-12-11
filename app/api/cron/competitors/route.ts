import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { captureCompetitor, recordOwnRatings, type CompetitorRow } from '@/lib/server/competitor-watch';
import { ratingsByCountry } from '@/lib/server/public-ratings';
import { fetchStorePage } from '@/lib/server/app-store-page';

// Relevé quotidien, côté serveur, comme AppTweak, AppFollow ou Appbot (aucun ne dépend
// de l'ouverture d'une page). Lancé par pg_cron avec le secret partagé du coffre, comme
// /api/cron/blog. Deux passes :
// 1. chaque concurrent suivi : instantané enrichi + changements détectés + historique
//    officiel des versions ;
// 2. chaque app du dev : notes publiques et histogramme des étoiles par pays (base des
//    « nouvelles notes par jour » de la page Avis).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE_KEY;

async function run(req: NextRequest) {
  if (!SERVICE_ROLE) return NextResponse.json({ error: 'Service role non configuré.' }, { status: 503 });
  const sb = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } });

  const { data: expected } = await sb.rpc('appolyn_cron_secret');
  const auth = req.headers.get('authorization');
  if (!expected || auth !== `Bearer ${expected}`) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const started = Date.now();
  const budgetMs = (maxDuration - 20) * 1000;

  // 1. Concurrents
  const { data: comps } = await sb.from('competitors').select('id,user_id,itunes_id,country');
  const list = (comps ?? []) as CompetitorRow[];
  let captured = 0, events = 0, failed = 0;
  for (let i = 0; i < list.length; i += 4) {
    if (Date.now() - started > budgetMs) break;
    const batch = await Promise.all(list.slice(i, i + 4).map((c) => captureCompetitor(sb, c)));
    for (const r of batch) { if (r.ok) { captured++; events += r.events; } else failed++; }
  }

  // 2. Notes de chaque app (histogramme par pays)
  const { data: apps } = await sb.from('apps').select('id,user_id,asc_app_id');
  let ratedApps = 0;
  for (const a of (apps ?? []) as { id: string; user_id: string; asc_app_id: string | null }[]) {
    if (Date.now() - started > budgetMs) break;
    const appleId = (a.asc_app_id ?? '').match(/\d{5,12}/)?.[0];
    if (!appleId) continue;
    const { countries } = await ratingsByCountry(appleId, 0);
    const top = countries.slice(0, 12);
    const pages = await Promise.all(top.map((c) => fetchStorePage(appleId, c.code, 0)));
    const rows = top.map((c, i) => ({ ...c, counts: pages[i]?.ratings ? [...pages[i]!.ratings!.counts] : null }));
    if (await recordOwnRatings(sb, a.user_id, a.id, rows)) ratedApps++;
    const total = countries.reduce((s, c) => s + c.count, 0);
    if (total > 0) {
      const avg = countries.reduce((s, c) => s + c.average * c.count, 0) / total;
      await sb.from('rating_history').upsert(
        { user_id: a.user_id, app_id: a.id, avg: Math.round(avg * 100) / 100, count: total, captured_on: new Date().toISOString().slice(0, 10) },
        { onConflict: 'app_id,captured_on' },
      );
    }
  }

  return NextResponse.json({ competitors: list.length, captured, failed, events, ratedApps, ms: Date.now() - started });
}

export async function POST(req: NextRequest) { return run(req); }
export async function GET(req: NextRequest) { return run(req); }
