import { NextRequest, NextResponse } from 'next/server';
import { parseAppId, parseCountry, type ItunesApp } from '@/lib/listing-audit';
import { compareListings, compareSummary } from '@/lib/listing-compare';

// Outil public : compare deux fiches via l'API iTunes Lookup (aucune clé, rien stocké).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const hits = new Map<string, number[]>();
function limited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > 10;
}

async function lookup(input: string): Promise<{ app?: ItunesApp; error?: string; id?: string; country?: string }> {
  const id = parseAppId(input);
  if (!id) return { error: 'Paste an App Store link (apps.apple.com/…/id123456789) or the numeric app ID.' };
  const country = parseCountry(input);
  const r = await fetch(`https://itunes.apple.com/lookup?id=${id}&country=${country}`, { headers: { 'User-Agent': 'Appolyn/1.0' }, cache: 'no-store' });
  if (!r.ok) return { error: 'The App Store did not answer. Try again in a moment.' };
  const j = await r.json() as { results?: ItunesApp[] };
  const app = (j.results ?? [])[0];
  if (!app) return { error: `No public app found for ID ${id} in the “${country.toUpperCase()}” store.` };
  return { app, id, country };
}

export async function GET(req: NextRequest) {
  const ip = (req.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim();
  if (limited(ip)) return NextResponse.json({ error: 'Too many requests. Try again in a minute.' }, { status: 429 });
  const a = (req.nextUrl.searchParams.get('a') ?? '').slice(0, 300);
  const b = (req.nextUrl.searchParams.get('b') ?? '').slice(0, 300);
  try {
    const [ra, rb] = await Promise.all([lookup(a), lookup(b)]);
    if (ra.error) return NextResponse.json({ error: `First app: ${ra.error}` }, { status: ra.app ? 502 : 400 });
    if (rb.error) return NextResponse.json({ error: `Second app: ${rb.error}` }, { status: rb.app ? 502 : 400 });
    if (ra.id === rb.id) return NextResponse.json({ error: 'Paste two different apps to compare.' }, { status: 400 });
    const A = ra.app!, B = rb.app!;
    const head = (x: ItunesApp, id: string, country: string) => ({ id, country, name: x.trackName ?? '', seller: x.sellerName ?? '', genre: x.primaryGenreName ?? '', icon: x.artworkUrl512 ?? null });
    const rows = compareListings(A, B);
    return NextResponse.json({
      a: head(A, ra.id!, ra.country!), b: head(B, rb.id!, rb.country!),
      rows, summary: compareSummary(rows, A.trackName ?? 'App 1', B.trackName ?? 'App 2'),
    });
  } catch {
    return NextResponse.json({ error: 'Could not reach the App Store. Try again in a moment.' }, { status: 502 });
  }
}
