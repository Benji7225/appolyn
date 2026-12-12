import { NextResponse } from 'next/server';
import { emailProvider } from '@/lib/server/alerts/deliver';
import { vapidFromEnv } from '@/lib/server/alerts/web-push';

// Ce qui est branché côté serveur, pour que la page dise honnêtement ce qui marche.
// Ne révèle aucun secret : seulement oui/non et la clé PUBLIQUE VAPID (faite pour le navigateur).
export const dynamic = 'force-dynamic';

export async function GET() {
  const vapid = vapidFromEnv();
  return NextResponse.json({
    service: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
    email: !!emailProvider(),
    pushPublicKey: vapid?.publicKey ?? null,
  });
}
