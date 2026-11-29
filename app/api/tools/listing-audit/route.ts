import { NextRequest, NextResponse } from 'next/server';
import { parseAppId, parseCountry, auditListing, type ItunesApp } from '@/lib/listing-audit';

// Outil public : lit la fiche publique d'une app via l'API iTunes Lookup d'Apple (aucune clé, aucune donnée stockée).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Limite simple par IP (mémoire d'instance : freine l'abus, pas une vraie protection).
const hits = new Map<string, number[]>();
function limited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > 20;
}

export async function GET(req: NextRequest) {
  const ip = (req.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim();
  if (limited(ip)) return NextResponse.json({ error: 'Too many requests. Try again in a minute.' }, { status: 429 });

  const input = (req.nextUrl.searchParams.get('url') ?? '').slice(0, 300);
  const id = parseAppId(input);
  if (!id) return NextResponse.json({ error: 'Paste an App Store link (apps.apple.com/…/id123456789) or the numeric app ID.' }, { status: 400 });
  const country = parseCountry(input);

  try {
    const r = await fetch(`https://itunes.apple.com/lookup?id=${id}&country=${country}`, { headers: { 'User-Agent': 'Appolyn/1.0' }, cache: 'no-store' });
    if (!r.ok) return NextResponse.json({ error: 'The App Store did not answer. Try again in a moment.' }, { status: 502 });
    const j = await r.json() as { results?: ItunesApp[] };
    const app = (j.results ?? [])[0];
    if (!app) return NextResponse.json({ error: `No public app found for ID ${id} in the “${country.toUpperCase()}” store. Apps not yet released, or not sold in this country, cannot be read.` }, { status: 404 });
    return NextResponse.json({
      app: { id, country, name: app.trackName ?? '', subtitle: app.subtitle ?? null, seller: app.sellerName ?? '', genre: app.primaryGenreName ?? '', icon: app.artworkUrl512 ?? null, url: app.trackViewUrl ?? null },
      audit: auditListing(app),
    });
  } catch {
    return NextResponse.json({ error: 'Could not reach the App Store. Try again in a moment.' }, { status: 502 });
  }
}
