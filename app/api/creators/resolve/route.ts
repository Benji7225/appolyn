import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/server/require-user';

// Lien court TikTok (vm.tiktok.com/…, vt.tiktok.com/…, tiktok.com/t/…) → lien complet, pour lire
// le @ et l'identifiant de la vidéo à la soumission (Whop et Content Rewards refusent une vidéo
// qui n'est pas sur le compte déclaré). Une seule redirection suivie, hôtes TikTok seulement,
// session obligatoire : ce n'est pas un proxy ouvert.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SHORT = /^https:\/\/(vm\.tiktok\.com|vt\.tiktok\.com|www\.tiktok\.com\/t)\/[A-Za-z0-9]+\/?$/;

export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth) return NextResponse.json({ error: 'Connecte-toi d\'abord.' }, { status: 401 });
  const { url } = await req.json().catch(() => ({})) as { url?: string };
  const u = (url ?? '').trim().split('?')[0];
  if (!SHORT.test(u)) return NextResponse.json({ error: 'Ce n\'est pas un lien court TikTok.' }, { status: 400 });
  try {
    const res = await fetch(u, { redirect: 'manual', headers: { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)' } });
    const loc = res.headers.get('location') ?? '';
    if (!/^https:\/\/(www\.|m\.)?tiktok\.com\//.test(loc)) return NextResponse.json({ error: 'TikTok n\'a pas donné le lien complet. Colle le lien complet de la vidéo.' }, { status: 422 });
    return NextResponse.json({ url: loc.split('?')[0] });
  } catch {
    return NextResponse.json({ error: 'TikTok ne répond pas. Colle le lien complet de la vidéo.' }, { status: 502 });
  }
}
