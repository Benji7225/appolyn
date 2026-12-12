import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { appleIdFrom, redeemLink } from '@/lib/creators';

// Lien de suivi d'un créateur, copié de Dub Partners (un lien court par partenaire, chaque clic
// compté avec pays, appareil et source, robots écartés) et du lien de campagne Apple
// (`pt` + `ct`, comme visionbreak.app/<code>) : on compte le clic puis on renvoie vers
// l'App Store, ou vers « Utiliser un code » avec le code offert de la campagne.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|discord|embedly|quora|pinterest|skypeuripreview|curl|wget|python|httpclient|headless|lighthouse/i;

function device(ua: string): string {
  if (/iPhone|iPod/i.test(ua)) return 'iphone';
  if (/iPad/i.test(ua)) return 'ipad';
  if (/Android/i.test(ua)) return 'android';
  if (/Macintosh|Windows|Linux|CrOS/i.test(ua)) return 'ordinateur';
  return 'autre';
}

function source(req: NextRequest, ua: string): string {
  const s = (req.nextUrl.searchParams.get('s') ?? '').toLowerCase().replace(/[^a-z0-9_-]/g, '');
  if (s) return s.slice(0, 30);
  if (/musical_ly|BytedanceWebview|TikTok/i.test(ua)) return 'tiktok';
  if (/Instagram/i.test(ua)) return 'instagram';
  if (/FBAN|FBAV/i.test(ua)) return 'facebook';
  try {
    const host = new URL(req.headers.get('referer') ?? '').hostname.replace(/^www\./, '');
    return host.split('.').slice(-2, -1)[0] ?? '';
  } catch { return ''; }
}

export async function GET(req: NextRequest, { params }: { params: { slug: string; code: string } }) {
  const slug = (params.slug ?? '').toLowerCase();
  const code = params.code ?? '';
  const back = NextResponse.redirect(new URL(`/createurs/${encodeURIComponent(slug)}`, req.url), 302);
  if (!/^[a-z0-9-]{4,60}$/.test(slug) || !/^[0-9]{4,6}$/.test(code)) return back;

  const ua = req.headers.get('user-agent') ?? '';
  const country = (req.headers.get('x-vercel-ip-country') ?? '').toUpperCase().slice(0, 2);
  const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const { data, error } = await sb.rpc('creator_link_hit', {
    p_slug: slug, p_code: code, p_source: source(req, ua), p_country: country, p_device: device(ua), p_is_bot: BOT.test(ua),
  });
  const row = (data as { r_store_url: string; r_asc_app_id: string; r_offer_code: string; r_destination: string; r_link_code: string; r_apple_pt: string }[] | null)?.[0];
  if (error || !row) return back;

  const appleId = appleIdFrom(row.r_store_url, row.r_asc_app_id);
  let target = row.r_store_url || '';
  if (row.r_destination === 'redeem' && row.r_offer_code) {
    target = redeemLink(appleId, row.r_offer_code) ?? target;
  } else if (appleId) {
    const q = new URLSearchParams();
    if (row.r_apple_pt) q.set('pt', row.r_apple_pt);
    q.set('ct', `c${row.r_link_code}`);
    q.set('mt', '8');
    target = `https://apps.apple.com/app/apple-store/id${appleId}?${q.toString()}`;
  }
  if (!/^https:\/\//.test(target)) return back;
  const res = NextResponse.redirect(target, 302);
  res.headers.set('Cache-Control', 'no-store');
  return res;
}
