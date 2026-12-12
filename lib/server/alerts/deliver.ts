// Envoi d'une alerte vers une destination, et journal d'envoi.
// Canaux et formats copiés de (autopilote/specs/alertes.md §2.4, §2.5, §2.7) :
// - Slack : URL de webhook entrante collée par le dev (Superwall, RevenueCat), message de Superwall ;
// - Discord : URL de webhook (RevenueCat) ;
// - webhook générique : POST JSON avec l'en-tête Authorization choisi (RevenueCat) ;
// - e-mail : un envoi par adresse de la destination (Dodo Payments), fournisseur Resend ;
// - push navigateur : Web Push chiffré (RFC 8291) ;
// - cloche « Dans Appolyn » : une ligne dans alert_inbox (Dodo « In-App ») ;
// - journal « Événement | Statut | Environnement | Date » (Adapty « Last sent events »).
import type { SupabaseClient } from '@supabase/supabase-js';
import { ALL_KINDS, checkTarget, type DestinationRow } from '@/lib/alerts/catalog';
import { discordMessage, emailMessage, shortAlert, slackMessage, webhookBody, type AlertEvent } from '@/lib/alerts/messages';
import { sendWebPush, vapidFromEnv } from './web-push';

// Domaine canonique (next.config.js redirige appolyn.vercel.app vers appolyn.io).
export const APP_ORIGIN = (process.env.NEXT_PUBLIC_APP_URL || 'https://appolyn.io').replace(/\/$/, '');
const ALLOW_LOCAL = process.env.NODE_ENV !== 'production';

export type EmailProvider = { key: string; from: string; base: string };
export function emailProvider(): EmailProvider | null {
  const key = (process.env.RESEND_API_KEY ?? '').trim();
  if (!key) return null;
  return {
    key,
    from: process.env.ALERTS_EMAIL_FROM || 'Appolyn <alertes@appolyn.io>',
    base: (process.env.RESEND_API_URL || 'https://api.resend.com').replace(/\/$/, ''),
  };
}

// La cloche est activée pour tous les événements tant que le dev ne l'a pas réglée
// (défaut « tout activé » d'Adapty et de RevenueCat Mobile, « Production seulement » de Superwall).
export function defaultInApp(userId: string): DestinationRow {
  return {
    id: '', user_id: userId, channel: 'in_app', name: 'Cloche', target: '', auth_header: '', push_subscription: null,
    app_id: null, environment: 'production', events: [...ALL_KINDS], cadence: 'realtime', digests: [], enabled: true,
    created_at: '', updated_at: '',
  };
}

async function post(url: string, body: unknown, headers: Record<string, string> = {}): Promise<{ status: number; text: string }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: ctrl.signal,
      cache: 'no-store',
    });
    return { status: r.status, text: (await r.text().catch(() => '')).slice(0, 300) };
  } finally {
    clearTimeout(timer);
  }
}

export type DeliveryResult = { status: 'sent' | 'failed'; detail: string };

// Un message prêt à partir, quel que soit le canal : une alerte d'événement ou un résumé.
export type Outgoing = {
  kind: string;
  appId: string;
  environment: string;
  test: boolean;
  short: { title: string; body: string };   // cloche, push (Stripe)
  href: string;                              // adresse complète dans Appolyn
  tag: string;                               // regroupement des notifications push
  slack: Record<string, unknown>;
  discord: Record<string, unknown>;
  webhook: Record<string, unknown>;
  email: { subject: string; text: string; html: string };
};

export function outgoingFromEvent(ev: AlertEvent): Outgoing {
  return {
    kind: ev.kind, appId: ev.appId, environment: ev.environment, test: !!ev.test,
    short: shortAlert(ev), href: ev.href ?? `${APP_ORIGIN}/app/notifications`, tag: ev.id ?? ev.kind,
    slack: slackMessage(ev), discord: discordMessage(ev), webhook: webhookBody(ev),
    email: emailMessage(ev, `${APP_ORIGIN}/app/notifications/reglages?canal=email`),
  };
}

async function send(sb: SupabaseClient, d: DestinationRow, out: Outgoing, eventId: string | null): Promise<DeliveryResult> {
  const bad = checkTarget(d.channel, d.target, ALLOW_LOCAL);
  if (bad) return { status: 'failed', detail: bad };
  switch (d.channel) {
    case 'in_app': {
      const { error } = await sb.from('alert_inbox').insert({
        user_id: d.user_id, app_id: out.appId || null, event_id: eventId, kind: out.kind,
        title: out.short.title, body: out.short.body, href: out.href.replace(APP_ORIGIN, ''), test: out.test,
      });
      return error ? { status: 'failed', detail: error.message } : { status: 'sent', detail: 'Ajoutée à la cloche' };
    }
    case 'slack': {
      const r = await post(d.target, out.slack);
      return r.status === 200 ? { status: 'sent', detail: 'Slack a répondu 200' } : { status: 'failed', detail: `Slack a répondu ${r.status} ${r.text}`.trim() };
    }
    case 'discord': {
      const r = await post(d.target, out.discord);
      return r.status === 200 || r.status === 204 ? { status: 'sent', detail: `Discord a répondu ${r.status}` } : { status: 'failed', detail: `Discord a répondu ${r.status} ${r.text}`.trim() };
    }
    case 'webhook': {
      const r = await post(d.target, out.webhook, d.auth_header ? { Authorization: d.auth_header } : {});
      return r.status >= 200 && r.status < 300 ? { status: 'sent', detail: `Ton serveur a répondu ${r.status}` } : { status: 'failed', detail: `Ton serveur a répondu ${r.status}` };
    }
    case 'email': {
      const p = emailProvider();
      if (!p) return { status: 'failed', detail: 'Envoi d\'e-mails pas encore branché sur Appolyn (clé RESEND_API_KEY absente).' };
      const to = d.target.split(',').map((s) => s.trim()).filter(Boolean);
      const r = await post(`${p.base}/emails`, { from: p.from, to, subject: out.email.subject, html: out.email.html, text: out.email.text }, { Authorization: `Bearer ${p.key}` });
      return r.status >= 200 && r.status < 300 ? { status: 'sent', detail: `Envoyé à ${to.length} adresse(s)` } : { status: 'failed', detail: `Le service d'e-mail a répondu ${r.status}` };
    }
    case 'push': {
      const keys = vapidFromEnv();
      if (!keys) return { status: 'failed', detail: 'Push navigateur pas encore branché sur Appolyn (clés VAPID absentes).' };
      if (!d.push_subscription?.endpoint) return { status: 'failed', detail: 'Aucun navigateur abonné.' };
      const r = await sendWebPush(d.push_subscription, { title: out.short.title, body: out.short.body, url: out.href, tag: out.tag }, keys);
      if (r.gone) return { status: 'failed', detail: 'Ce navigateur n\'est plus abonné : réactive le push depuis ce navigateur.' };
      return r.ok ? { status: 'sent', detail: `Service push : ${r.status}` } : { status: 'failed', detail: `Le service push a répondu ${r.status}` };
    }
    default:
      return { status: 'failed', detail: 'Canal inconnu.' };
  }
}

// Envoie un message construit et écrit une ligne dans le journal (sauf pour la cloche implicite,
// sans id). `note` précède le détail du journal (période d'un résumé, pour ne pas l'envoyer deux fois).
export async function deliverOutgoing(sb: SupabaseClient, d: DestinationRow, out: Outgoing, eventId: string | null, note = ''): Promise<DeliveryResult> {
  let res: DeliveryResult;
  try {
    res = await send(sb, d, out, eventId);
  } catch (e) {
    const msg = (e as Error).name === 'AbortError' ? 'Pas de réponse en 8 secondes.' : (e as Error).message;
    res = { status: 'failed', detail: msg.slice(0, 300) };
  }
  if (d.id) {
    await sb.from('alert_deliveries').insert({
      user_id: d.user_id, destination_id: d.id, event_id: eventId, kind: out.kind, environment: out.environment,
      status: res.status, detail: note ? `${note} · ${res.detail}` : res.detail, test: out.test,
    }).then(() => {}, () => {});
  }
  return res;
}

// Alerte d'événement : construit le message de chaque canal, envoie, écrit le journal.
export async function deliver(sb: SupabaseClient, d: DestinationRow, ev: AlertEvent, eventId: string | null): Promise<DeliveryResult> {
  return deliverOutgoing(sb, d, outgoingFromEvent(ev), eventId);
}
