import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { resolveStoreData } from '@/lib/server/site-data';

// Données App Store PUBLIQUES d'une app pour l'aperçu en direct du builder de site :
// exactement ce que lit le site public (même fonction), pour que l'aperçu soit le site.
// Réservé aux utilisateurs connectés (la lecture est gratuite mais coûte des appels).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function GET(req: NextRequest) {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const id = (req.nextUrl.searchParams.get('id') ?? '').trim();
  const country = (req.nextUrl.searchParams.get('country') ?? 'fr').trim().toLowerCase();
  if (!/^\d{5,12}$/.test(id) || !/^[a-z]{2}$/.test(country)) return NextResponse.json({ error: 'bad request' }, { status: 400 });

  const data = await resolveStoreData(id, country);
  if (!data) return NextResponse.json({ result: null });
  return NextResponse.json({ result: data });
}
