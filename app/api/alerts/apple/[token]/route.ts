import { NextRequest, NextResponse } from 'next/server';
import { readFileSync } from 'node:fs';
import { serviceClient } from '@/app/api/social/_lib/auth';
import { receiveAppleNotification } from '@/lib/server/alerts/receive';
import { APPLE_ROOT_CA_G3_PEM } from '@/lib/server/alerts/apple-root-ca';

// Adresse que le dev colle dans App Store Connect (Production Server URL et Sandbox Server URL,
// Version 2), une par app, comme l'« Apple Server Notification URL » de RevenueCat.
// Apple attend une réponse 200 à 206 ; toute autre réponse déclenche ses nouvelles tentatives.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// En développement seulement : une racine de test en plus de celle d'Apple, pour rejouer le
// parcours complet sans écrire dans App Store Connect. Ignorée en production.
function roots(): string[] {
  const extra = process.env.NODE_ENV !== 'production' ? process.env.ALERTS_DEV_EXTRA_ROOT : '';
  if (!extra) return [APPLE_ROOT_CA_G3_PEM];
  try { return [APPLE_ROOT_CA_G3_PEM, readFileSync(extra, 'utf8')]; } catch { return [APPLE_ROOT_CA_G3_PEM]; }
}

export async function POST(req: NextRequest, { params }: { params: { token: string } }) {
  const sb = serviceClient();
  if (!sb) return NextResponse.json({ error: 'Serveur pas encore configuré.' }, { status: 503 });
  const raw = await req.text();
  const res = await receiveAppleNotification(sb, params.token, raw, { roots: roots() });
  return NextResponse.json(res.body, { status: res.status });
}

// Ouverte dans un navigateur, l'adresse explique ce qu'elle est (rien n'est révélé).
export async function GET() {
  return NextResponse.json({
    appolyn: 'Adresse de réception des App Store Server Notifications (Version 2).',
    aide: 'Colle-la dans App Store Connect, App Information, App Store Server Notifications. Apple y envoie un POST à chaque événement d\'abonnement.',
  });
}
