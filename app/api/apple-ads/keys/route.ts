import { NextResponse } from 'next/server';
import { encryptToken } from '@/lib/server/social';
import { userFromRequest } from '@/app/api/social/_lib/auth';
import { generateKeyPair, readPrivateKey } from '../_lib/client';
import { loadCreds, NOT_INSTALLED_MSG, NO_SERVICE_MSG } from '../_lib/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Étape 1 du parcours (AppTweak) : Appolyn crée la paire de clés et ne montre que la
// PUBLIQUE, à coller dans Apple Ads. Option : importer sa propre clé privée P-256.
export async function POST(req: Request) {
  const auth = await userFromRequest(req);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => ({})) as { privateKey?: string };
  const l = await loadCreds(auth.user.id);
  if ('error' in l) {
    const msg = l.error === 'not-installed' ? NOT_INSTALLED_MSG : l.error === 'no-service' ? NO_SERVICE_MSG : l.error;
    return NextResponse.json({ error: msg }, { status: 409 });
  }
  let privatePem: string;
  let publicPem: string;
  try {
    if (body.privateKey?.trim()) {
      const k = readPrivateKey(body.privateKey.trim());
      privatePem = body.privateKey.trim();
      publicPem = k.publicPem;
    } else {
      ({ privatePem, publicPem } = generateKeyPair());
    }
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Clé illisible.' }, { status: 400 });
  }
  let encrypted: string;
  try {
    encrypted = await encryptToken(privatePem);
  } catch {
    return NextResponse.json({ error: 'Chiffrement indisponible sur ce serveur (SOCIAL_CRYPTO_KEY absente).' }, { status: 503 });
  }
  const { error } = await l.sb.from('apple_ads_credentials').upsert({
    user_id: auth.user.id, public_key: publicPem, private_key: encrypted, status: 'pending', last_error: '',
    org_id: null, org_name: '', connected_at: null, updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id' });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ publicKey: publicPem });
}
