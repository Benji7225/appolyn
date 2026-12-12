import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/server/require-user';
import { signPayload, APP_URL } from '@/lib/server/social';
import { tiktokClient } from '@/app/api/social/_lib/tokens';
import { creatorTikTokReadiness, extraScopes, TIKTOK_CALLBACK_PATH } from '@/app/api/creators/_lib/tiktok';

// Le créateur connecte SON compte TikTok depuis son espace (Content Rewards : « Connect your
// TikTok account », la vérification se fait par la connexion, pas par une capture).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (!(await requireUser(req))) return NextResponse.json({ error: 'Connecte-toi d\'abord.' }, { status: 401 });
  return NextResponse.json(creatorTikTokReadiness());
}

export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth) return NextResponse.json({ error: 'Connecte-toi d\'abord.' }, { status: 401 });
  const { memberId } = await req.json().catch(() => ({})) as { memberId?: string };
  if (!memberId) return NextResponse.json({ error: 'Fiche manquante.' }, { status: 400 });

  const { data: m } = await auth.sb.from('creator_members').select('id, campaign_id').eq('id', memberId).eq('user_id', auth.user.id).maybeSingle();
  if (!m) return NextResponse.json({ error: 'Fiche introuvable.' }, { status: 404 });
  const { data: c } = await auth.sb.from('creator_campaigns').select('slug').eq('id', m.campaign_id).maybeSingle();

  const ready = creatorTikTokReadiness();
  const client = tiktokClient();
  if (!ready.ready || !client) return NextResponse.json({ error: 'La connexion TikTok n\'est pas encore ouverte sur Appolyn.', missing: ready.missing }, { status: 503 });

  const extra = extraScopes();
  const scope = ['user.info.basic', 'video.list'].concat(extra.includes('user.info.profile') ? ['user.info.profile'] : []).join(',');
  const state = await signPayload({ u: auth.user.id, m: m.id, s: c?.slug ?? '', p: 'tiktok-creator', exp: Date.now() + 10 * 60 * 1000 });
  const params = new URLSearchParams({
    client_key: client.key,
    redirect_uri: `${APP_URL}${TIKTOK_CALLBACK_PATH}`,
    response_type: 'code',
    scope,
    state,
  });
  return NextResponse.json({ url: `https://www.tiktok.com/v2/auth/authorize/?${params.toString()}` });
}
