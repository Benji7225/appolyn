import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { signPayload, APP_URL } from '@/lib/server/social';
import { tiktokClient } from '@/app/api/social/_lib/tokens';

// Builds the TikTok consent URL. Scopes cover reading basic profile info and
// uploading/posting videos. Statistics need scopes TikTok must approve first
// (user.info.profile pour le vrai @, user.info.stats pour les abonnés, video.list pour
// les vues par vidéo) : une fois accordés par TikTok, les ajouter dans
// TIKTOK_EXTRA_SCOPES (séparés par des virgules). Demander un scope non accordé fait
// échouer TOUTE la connexion chez TikTok, d'où la variable plutôt qu'un ajout en dur.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const BASE_SCOPES = ['user.info.basic', 'video.publish', 'video.upload'];

export async function POST(req: NextRequest) {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const client = tiktokClient();
  if (!client) return NextResponse.json({ error: 'TikTok n\'est pas configuré côté serveur.' }, { status: 503 });

  const extra = (process.env.TIKTOK_EXTRA_SCOPES ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const scope = Array.from(new Set(BASE_SCOPES.concat(extra))).join(',');

  const state = await signPayload({ u: user.id, p: 'tiktok', exp: Date.now() + 10 * 60 * 1000 });
  const params = new URLSearchParams({
    client_key: client.key,
    redirect_uri: `${APP_URL}/api/oauth/tiktok/callback`,
    response_type: 'code',
    scope,
    state,
  });
  return NextResponse.json({ url: `https://www.tiktok.com/v2/auth/authorize/?${params.toString()}` });
}
