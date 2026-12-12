import { NextRequest, NextResponse } from 'next/server';
import { serviceClient } from '@/app/api/social/_lib/auth';
import { needsRenewal, renewAccount } from '@/app/api/social/_lib/tokens';
import { collectMany } from '@/app/api/social/_lib/collect';
import type { SocialAccountRow } from '@/components/marketing/accounts';

// Tâche quotidienne des réseaux sociaux, lancée par pg_cron avec le secret du coffre
// (même modèle que /api/cron/publish et /api/cron/competitors) :
// 1. renouvelle les jetons qui expirent (YouTube, TikTok, Meta) ; un échec passe le
//    compte en « erreur » ou « à reconnecter » avec le message du réseau ;
// 2. enregistre l'instantané du jour (abonnés, compteurs des derniers posts) dans
//    social_stats_daily et social_post_stats.
// Copié de Metricool (renouvellement silencieux, alerte seulement en cas d'échec) et de
// Buffer Insights (statistiques lues sur TOUS les posts du compte).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

async function run(req: NextRequest) {
  const sb = serviceClient();
  if (!sb) return NextResponse.json({ error: 'Service role non configuré.' }, { status: 503 });

  const { data: expected } = await sb.rpc('appolyn_cron_secret');
  const auth = req.headers.get('authorization');
  if (!expected || auth !== `Bearer ${expected}`) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data } = await sb.from('social_accounts').select('*');
  const rows = (data ?? []) as SocialAccountRow[];

  // 1. Jetons
  const renewals: { id: string; ok: boolean; error?: string }[] = [];
  for (const row of rows) {
    if (!needsRenewal(row)) continue;
    const r = await renewAccount(sb, row);
    renewals.push({ id: row.id, ok: r.ok, error: r.error });
  }

  // 2. Relevé du jour (lignes relues : les jetons viennent peut-être de changer)
  const { data: fresh } = await sb.from('social_accounts').select('*');
  const results = await collectMany(sb, (fresh ?? []) as SocialAccountRow[], 240_000);

  return NextResponse.json({
    renewed: renewals.filter((r) => r.ok).length,
    renewFailed: renewals.filter((r) => !r.ok).length,
    collected: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).map((r) => ({ id: r.accountId, error: r.error })),
  });
}

export async function POST(req: NextRequest) { return run(req); }
export async function GET(req: NextRequest) { return run(req); }
