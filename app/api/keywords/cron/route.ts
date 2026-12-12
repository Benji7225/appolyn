import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { measure } from '../_lib/itunes';

// Relevé quotidien des mots-clés suivis (table keyword_snapshots).
// Déclenché par pg_cron (voir la migration 20261212100000_keyword_snapshots.sql) avec
// le secret partagé du coffre, comme /api/cron/blog et /api/cron/publish.
// Chaque passage relève ce qui ne l'a pas encore été aujourd'hui, en respectant le
// rythme d'Apple (un appel toutes les 3 s environ), et s'arrête avant 4 min 30.
// Un même (mot, pays) suivi par plusieurs comptes n'est demandé qu'une fois.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE_KEY;
const BUDGET_MS = 270_000;
const GAP_MS = 3_000;

export async function POST(req: NextRequest) {
  if (!SERVICE_ROLE) return NextResponse.json({ error: 'Service role manquant' }, { status: 500 });
  const sb = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } });
  const { data: expected } = await sb.rpc('appolyn_cron_secret');
  if (!expected || req.headers.get('authorization') !== `Bearer ${expected}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const started = Date.now();
  const today = new Date().toISOString().slice(0, 10);
  const { data: searches, error } = await sb
    .from('keyword_searches')
    .select('id,user_id,app_id,keyword,country_code,apps(asc_app_id)')
    .not('app_id', 'is', null)
    .order('created_at', { ascending: true })
    .limit(5000);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const { data: doneRows } = await sb.from('keyword_snapshots').select('keyword_search_id').eq('captured_on', today).eq('status', 'ok');
  const done = new Set(((doneRows ?? []) as { keyword_search_id: string }[]).map((r) => r.keyword_search_id));

  type Row = { id: string; user_id: string; app_id: string; keyword: string; country_code: string; apps: { asc_app_id: string | null } | null };
  const todo = ((searches ?? []) as unknown as Row[]).filter((s) => !done.has(s.id));

  // Regroupe par (mot, pays) : un appel App Store sert toutes les apps qui le suivent.
  const groups = new Map<string, Row[]>();
  for (const s of todo) {
    const k = `${s.country_code.toLowerCase()}|${s.keyword.trim().toLowerCase()}`;
    const g = groups.get(k) ?? [];
    g.push(s);
    groups.set(k, g);
  }

  let calls = 0; let written = 0; let failed = 0;
  for (const [k, rows] of Array.from(groups.entries())) {
    if (Date.now() - started > BUDGET_MS) break;
    const [country, keyword] = [k.slice(0, k.indexOf('|')), k.slice(k.indexOf('|') + 1)];
    // Le rang dépend de l'app : la recherche est en cache, seul le classement change.
    const inserts = [];
    for (const r of rows) {
      const m = await measure(keyword, country, r.apps?.asc_app_id ?? null);
      inserts.push({
        user_id: r.user_id, app_id: r.app_id, keyword_search_id: r.id, keyword: r.keyword, country,
        captured_on: today, checked_at: m.checkedAt, status: m.status,
        popularity_estimate: m.status === 'ok' ? m.popularity : null,
        difficulty: m.status === 'ok' ? m.difficulty : null,
        rank: m.status === 'ok' ? m.rank : null,
        depth: m.depth, results_count: m.resultsCount,
        top_apps: m.topApps.map((a) => ({ trackId: a.trackId, trackName: a.trackName, artworkUrl100: a.artworkUrl100, userRatingCount: a.userRatingCount })),
      });
      if (m.status !== 'ok') failed++;
    }
    calls++;
    const { error: upErr } = await sb.from('keyword_snapshots').upsert(inserts, { onConflict: 'keyword_search_id,captured_on' });
    if (!upErr) written += inserts.length;
    await new Promise((r) => setTimeout(r, GAP_MS));
  }

  return NextResponse.json({ ok: true, today, pending: todo.length, calls, written, failed, ms: Date.now() - started });
}
