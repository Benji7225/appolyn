import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/server/require-user';
import { accessTokenFor, creatorTikTokReadiness, queryViews, serviceClient, type TokenRow } from '@/app/api/creators/_lib/tiktok';

// « Relever les vues » d'une campagne (Whop Content Rewards : les vues sont suivies
// automatiquement pendant la fenêtre de la campagne). Seul le développeur propriétaire lance
// le relevé ; chaque relevé devient un point daté de la courbe (creator_view_snapshots).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function ownedCampaign(req: NextRequest, id: string | null) {
  const auth = await requireUser(req);
  if (!auth) return { error: NextResponse.json({ error: 'Connecte-toi d\'abord.' }, { status: 401 }) };
  if (!id) return { error: NextResponse.json({ error: 'Campagne manquante.' }, { status: 400 }) };
  const { data: c } = await auth.sb.from('creator_campaigns').select('id, view_window_days').eq('id', id).eq('user_id', auth.user.id).maybeSingle();
  if (!c) return { error: NextResponse.json({ error: 'Campagne introuvable.' }, { status: 404 }) };
  return { auth, campaign: c as { id: string; view_window_days: number } };
}

// État du relevé automatique : ce qui manque (dit tel quel dans l'interface) et combien de
// créateurs acceptés ont connecté leur TikTok.
export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth) return NextResponse.json({ error: 'Connecte-toi d\'abord.' }, { status: 401 });
  const id = req.nextUrl.searchParams.get('campaign') ?? '';
  const { data: members } = await auth.sb.from('creator_members').select('tiktok_verified, creator_campaigns!inner(user_id)')
    .eq('campaign_id', id).eq('status', 'approved').eq('creator_campaigns.user_id', auth.user.id);
  const list = (members ?? []) as { tiktok_verified: boolean }[];
  return NextResponse.json({ ...creatorTikTokReadiness(), approved: list.length, connected: list.filter((m) => m.tiktok_verified).length });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({})) as { campaignId?: string };
  const r = await ownedCampaign(req, body.campaignId ?? null);
  if (r.error) return r.error;
  const ready = creatorTikTokReadiness();
  const sb = serviceClient();
  if (!ready.ready || !sb) return NextResponse.json({ error: 'Le relevé automatique n\'est pas encore ouvert.', missing: ready.missing }, { status: 503 });

  const [{ data: members }, { data: videos }] = await Promise.all([
    sb.from('creator_members').select('id, user_id, tiktok_open_id, display_name').eq('campaign_id', r.campaign.id).eq('status', 'approved').neq('tiktok_open_id', ''),
    sb.from('creator_videos').select('id, member_id, external_id, submitted_at, views_at, views_source').eq('campaign_id', r.campaign.id).neq('status', 'rejected').eq('platform', 'tiktok').neq('external_id', ''),
  ]);
  const ms = (members ?? []) as { id: string; user_id: string; tiktok_open_id: string; display_name: string }[];
  const vs = (videos ?? []) as { id: string; member_id: string; external_id: string; submitted_at: string; views_at: string | null; views_source: string }[];
  const windowMs = r.campaign.view_window_days * 86_400_000;
  const now = Date.now();

  let updated = 0; let notFound = 0; let skipped = 0;
  const errors: string[] = [];
  const snaps: { video_id: string; views: number; source: string }[] = [];
  for (const m of ms) {
    // Fenêtre close (Content Rewards : 30 jours) ou relevé de moins de 30 min : rien à faire.
    const mine = vs.filter((v) => v.member_id === m.id
      && now <= new Date(v.submitted_at).getTime() + windowMs
      && !(v.views_source === 'tiktok' && v.views_at && now - new Date(v.views_at).getTime() < 30 * 60_000));
    skipped += vs.filter((v) => v.member_id === m.id).length - mine.length;
    if (mine.length === 0) continue;
    const { data: tok } = await sb.from('creator_social_tokens').select('*').eq('user_id', m.user_id).eq('platform', 'tiktok').eq('open_id', m.tiktok_open_id).maybeSingle();
    if (!tok) { errors.push(`${m.display_name} : compte TikTok déconnecté.`); continue; }
    try {
      const at = await accessTokenFor(sb, tok as TokenRow);
      const views = await queryViews(at, mine.map((v) => v.external_id));
      for (const v of mine) {
        const n = views.get(v.external_id);
        if (n == null) { notFound++; continue; }
        snaps.push({ video_id: v.id, views: n, source: 'tiktok' });
      }
    } catch (e) {
      errors.push(`${m.display_name} : ${e instanceof Error ? e.message : 'relevé impossible'}.`);
    }
  }
  if (snaps.length) {
    const { error } = await sb.from('creator_view_snapshots').insert(snaps);
    if (error) errors.push(error.message); else updated = snaps.length;
  }
  return NextResponse.json({ updated, notFound, skipped, errors, members: ms.length });
}
