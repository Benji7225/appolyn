'use client';
// Aides navigateur de la section Alertes : appels aux routes /api/alerts avec la session,
// tables pas encore créées, adresse de réception d'une app.
import { supabase } from '@/lib/supabase';

// Tables récentes, absentes des types générés : accès non typé (même motif que les autres pages).
export const db = supabase as unknown as { from: (t: string) => any };

export async function authedFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const { data: { session } } = await supabase.auth.getSession();
  return fetch(path, {
    ...init,
    headers: { ...(init.headers ?? {}), Authorization: `Bearer ${session?.access_token ?? ''}`, 'Content-Type': 'application/json' },
  });
}

// Table ou colonne absente (migration pas encore appliquée) : 42P01 / 42703 / PGRST204 / PGRST205.
export function isMissingTable(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  if (['42P01', '42703', 'PGRST204', 'PGRST205'].includes(err.code ?? '')) return true;
  return /does not exist|could not find the (table|column)/i.test(err.message ?? '');
}

// Domaine public d'Appolyn : c'est là qu'Apple doit envoyer (jamais localhost ni le domaine Vercel,
// redirigé en 301 vers appolyn.io, ce qu'Apple ne suit pas pour un POST).
export function publicOrigin(): string {
  const env = process.env.NEXT_PUBLIC_APP_URL;
  if (env) return env.replace(/\/$/, '');
  if (typeof window !== 'undefined' && !/^(localhost|127\.0\.0\.1)$/.test(window.location.hostname) && !window.location.hostname.endsWith('.vercel.app')) {
    return window.location.origin;
  }
  return 'https://appolyn.io';
}

export function endpointUrl(token: string): string {
  return `${publicOrigin()}/api/alerts/apple/${token}`;
}

export function newToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let s = '';
  bytes.forEach((b) => { s += String.fromCharCode(b); });
  return btoa(s).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}

export type EndpointRow = {
  id: string; user_id: string; app_id: string; token: string; forward_url: string; last_received_at: string | null;
  last_environment: string | null; received_count: number; last_error: string; created_at: string;
};

export type AppStoreEventRow = {
  id: string; app_id: string; notification_uuid: string; notification_type: string; subtype: string; kind: string;
  environment: string; product_id: string; price: number | null; currency: string; country: string; offer_type: number | null;
  offer_discount_type: string; transaction_id: string; original_transaction_id: string; occurred_at: string;
  expires_at: string | null; deliveries: { destination: string; channel: string; status: string; detail: string; at: string }[];
};

// « il y a 3 min », « il y a 2 h », « il y a 4 j » (RevenueCat Mobile : « 3m ago »).
export function ago(iso: string, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (s < 60) return 'à l\'instant';
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  return `il y a ${Math.floor(s / 86400)} j`;
}

export function dayLabel(day: string): string {
  return new Date(day.length === 10 ? `${day}T12:00:00Z` : day).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
}
