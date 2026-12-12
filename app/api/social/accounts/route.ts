import { NextResponse } from 'next/server';
import { userFromRequest, isMissingSchema } from '../_lib/auth';
import { toViews, type SocialAccountRow, type Surface } from '@/components/marketing/accounts';

// Comptes sociaux de l'utilisateur, avec leur ÉTAT calculé à chaque appel (connecté,
// expire bientôt, à reconnecter, erreur) à partir des dates d'expiration : jamais le
// badge « Connecté » figé de la ligne en base. Aucun jeton ne sort d'ici.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await userFromRequest(req);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { sb } = auth;

  const { data, error } = await sb.from('social_accounts').select('*').order('created_at', { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const rows = (data ?? []) as SocialAccountRow[];

  // La migration « plusieurs comptes par réseau » est-elle appliquée ?
  let multi = rows.length > 0 ? 'app_id' in rows[0] : false;
  if (rows.length === 0) {
    const probe = await sb.from('social_accounts').select('app_id').limit(1);
    multi = !isMissingSchema(probe.error);
  }

  // Dernier nombre d'abonnés relevé, par compte et par surface.
  const followers: Record<string, Partial<Record<Surface, number>>> = {};
  let statsReady = false;
  let lastStatsAt: string | null = null;
  if (rows.length) {
    const st = await sb.from('social_stats_daily')
      .select('account_id,surface,day,followers,created_at')
      .in('account_id', rows.map((r) => r.id))
      .order('day', { ascending: false })
      .limit(500);
    statsReady = !isMissingSchema(st.error);
    for (const s of (st.data ?? []) as { account_id: string; surface: Surface; followers: number | null; created_at: string }[]) {
      const bucket = (followers[s.account_id] ??= {});
      if (bucket[s.surface] == null && s.followers != null) bucket[s.surface] = s.followers;
      if (!lastStatsAt || s.created_at > lastStatsAt) lastStatsAt = s.created_at;
    }
  }

  const now = Date.now();
  const accounts = rows.flatMap((r) => toViews(r, followers[r.id] ?? {}, now));
  return NextResponse.json({ accounts, schema: { multi, stats: statsReady }, lastStatsAt });
}

// Rattachement d'un compte à une app et à une marque (Vision Break, Thomas, Romain, Lucas…),
// comme les « marques » de Metricool. Colonnes ajoutées par la migration du 12/12.
export async function PATCH(req: Request) {
  const auth = await userFromRequest(req);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => ({})) as { id?: string; appId?: string | null; label?: string | null };
  if (!body.id) return NextResponse.json({ error: 'id manquant' }, { status: 400 });
  const patch: Record<string, unknown> = {};
  if (body.appId !== undefined) patch.app_id = body.appId || null;
  if (body.label !== undefined) patch.label = (body.label ?? '').slice(0, 60);
  const { error } = await auth.sb.from('social_accounts').update(patch).eq('id', body.id).eq('user_id', auth.user.id);
  if (error) {
    if (isMissingSchema(error)) return NextResponse.json({ error: 'Le rattachement à une app demande la mise à jour de la base (migration du 12/12).' }, { status: 409 });
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

// Déconnexion d'UN compte (et plus de tout le réseau d'un coup).
export async function DELETE(req: Request) {
  const auth = await userFromRequest(req);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'id manquant' }, { status: 400 });
  const { error } = await auth.sb.from('social_accounts').delete().eq('id', id).eq('user_id', auth.user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
