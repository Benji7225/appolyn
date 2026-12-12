import { NextRequest, NextResponse } from 'next/server';
import { serviceClient } from '@/app/api/social/_lib/auth';
import { runDigests } from '@/lib/server/alerts/digest';

// Résumés des alertes (quotidien, hebdo le lundi, mensuel le 1er : Adapty), lancés par pg_cron avec
// le secret du coffre (même modèle que /api/cron/social-stats). Passage chaque heure de 15 h à 21 h UTC :
// envoi dès que le rapport d'Apple de la veille est publié (Appfigures), au plus tard au dernier passage.
// ?dry=1 calcule sans rien envoyer ; ?userId= limite à un compte (vérifications).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

async function run(req: NextRequest) {
  const sb = serviceClient();
  if (!sb) return NextResponse.json({ error: 'Service role non configuré.' }, { status: 503 });

  const { data: expected } = await sb.rpc('appolyn_cron_secret');
  const auth = req.headers.get('authorization');
  if (!expected || auth !== `Bearer ${expected}`) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const url = new URL(req.url);
  try {
    const res = await runDigests(sb, {
      dryRun: url.searchParams.get('dry') === '1',
      userId: url.searchParams.get('userId') || undefined,
      final: url.searchParams.get('final') === '1' ? true : undefined,
    });
    return NextResponse.json(res);
  } catch (e) {
    const msg = (e as Error).message;
    if (/does not exist|could not find the table/i.test(msg)) return NextResponse.json({ error: 'Tables des alertes absentes : migration à appliquer.' }, { status: 503 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) { return run(req); }
export async function GET(req: NextRequest) { return run(req); }
