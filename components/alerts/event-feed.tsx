'use client';

// Fil des événements. Mise en scène copiée de :
// - RevenueCat Mobile, Customer History : une ligne = icône colorée par type sur une ligne de
//   temps, phrase au passé avec le produit en gras, « date · App Store », chevron ;
// - RevenueCat Mobile, Transactions : pastille du type (ESSAI, NOUVEL ABO, RENOUVELLEMENT,
//   CONVERSION), prix (« Gratuit »), drapeau du pays (version 1.12.8) ;
// - RevenueCat, Event Details : détail Produit, Revenu, Date, Pays, Store, Type + tableau
//   « Intégrations » (Destination | Statut | Envoyé).
import { useState } from 'react';
import {
  ArrowLeftRight, Bell, CheckCircle2, ChevronDown, CreditCard, Gift, RefreshCw, Repeat, ShoppingBag, Sparkles,
  Timer, Undo2, XCircle, type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { historyParts, kindInfo } from '@/lib/alerts/catalog';
import { amountLabel } from '@/lib/alerts/messages';
import { countryName, flagEmoji } from '@/lib/countries-fr';
import { ago, dayLabel, type AppStoreEventRow } from '@/lib/alerts/client';

export type FeedRow = {
  id: string;
  source: 'live' | 'report';
  kind: string;
  when: string;          // ISO (temps réel) ou AAAA-MM-JJ (rapport)
  product: string;
  country: string;
  amount: string | null;
  quantity: number;
  provisional: boolean;
  sandbox: boolean;
  appleEvent?: string;
  offerType?: string;
  live?: AppStoreEventRow;
};

const ICON: Record<string, LucideIcon> = {
  trial_started: Timer, trial_reactivated: Timer, intro_started: Timer,
  trial_converted: Sparkles, intro_converted: Sparkles, new_subscription: Sparkles, resubscribe: Repeat,
  renewal: RefreshCw, billing_recovered: CheckCircle2, subscription_reactivated: RefreshCw,
  subscription_cancelled: XCircle, trial_cancelled: XCircle, subscription_expired: XCircle, trial_expired: XCircle,
  billing_issue: CreditCard, grace_period: CreditCard, product_change: ArrowLeftRight,
  refund: Undo2, refund_reversed: Undo2, one_time_purchase: ShoppingBag, offer_redeemed: Gift, test: Bell,
};

function iconTone(kind: string): string {
  const info = kindInfo(kind);
  if (info.group === 'trials' && info.tone !== 'negative' && kind !== 'trial_converted' && kind !== 'intro_converted') return 'text-amber-600 bg-amber-500/10';
  if (info.tone === 'positive') return 'text-emerald-600 bg-emerald-500/10';
  if (info.tone === 'negative') return 'text-rose-600 bg-rose-500/10';
  return 'text-primary bg-primary/10';
}

function badgeTone(kind: string): string {
  const info = kindInfo(kind);
  if (info.tone === 'positive') return 'border-emerald-500/30 text-emerald-700 dark:text-emerald-400';
  if (info.tone === 'negative') return 'border-rose-500/30 text-rose-700 dark:text-rose-400';
  return 'border-border text-muted-foreground';
}

function Detail({ row }: { row: FeedRow }) {
  const info = kindInfo(row.kind);
  const items: [string, string][] = row.live ? [
    ['Produit', row.live.product_id || '-'],
    ['Revenu', row.amount ?? '-'],
    ['Date', new Date(row.live.occurred_at).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })],
    ['Pays', row.country ? `${flagEmoji(row.country)} ${countryName(row.country)}` : '-'],
    ['Store', 'App Store'],
    ['Type', info.label],
    ['Environnement', row.live.environment],
    ['Notification Apple', `${row.live.notification_type}${row.live.subtype ? ` / ${row.live.subtype}` : ''}`],
    ['Transaction', row.live.transaction_id || '-'],
  ] : [
    ['Produit', row.product || '-'],
    ['Date', dayLabel(row.when)],
    ['Pays', row.country ? `${flagEmoji(row.country)} ${countryName(row.country)}` : 'Pas encore dans le rapport'],
    ['Store', 'App Store'],
    ['Type', info.label],
    ['Événement Apple', row.appleEvent || (row.provisional ? 'Total du jour, détail à venir' : '-')],
    ['Offre', row.offerType || '-'],
    ['Quantité', String(row.quantity)],
  ];
  return (
    <div className="px-4 pb-4 pl-[3.75rem]">
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 rounded-lg border border-border/50 bg-muted/30 p-3 text-[13px]">
        {items.map(([k, v]) => (
          <div key={k} className="flex items-baseline justify-between gap-3 min-w-0">
            <dt className="text-muted-foreground shrink-0">{k}</dt>
            <dd className="font-medium text-right truncate">{v}</dd>
          </div>
        ))}
      </dl>
      {row.live ? (
        <div className="mt-3 rounded-lg border border-border/50 overflow-hidden">
          <table className="w-full text-[13px]">
            <thead className="bg-muted/40 text-muted-foreground">
              <tr><th className="text-left font-medium px-3 py-1.5">Destination</th><th className="text-left font-medium px-3 py-1.5">Statut</th><th className="text-left font-medium px-3 py-1.5 hidden sm:table-cell">Envoyé</th></tr>
            </thead>
            <tbody>
              {(row.live.deliveries ?? []).length === 0 ? (
                <tr><td colSpan={3} className="px-3 py-2 text-muted-foreground">Aucune destination ne reçoit ce type d&apos;événement.</td></tr>
              ) : row.live.deliveries.map((d, i) => (
                <tr key={i} className="border-t border-border/40">
                  <td className="px-3 py-1.5">{d.destination}</td>
                  <td className={cn('px-3 py-1.5', d.status === 'sent' ? 'text-emerald-600' : 'text-rose-600')} title={d.detail}>{d.status === 'sent' ? '✓ Envoyé' : '✕ Échec'}</td>
                  <td className="px-3 py-1.5 text-muted-foreground hidden sm:table-cell">{new Date(d.at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-2 text-[11px] text-muted-foreground/80">
          Source : rapport quotidien d&apos;Apple (Sales and Trends, événements d&apos;abonnement).
          {row.provisional ? ' Apple republie le rapport des 3 derniers jours : le pays et le produit arrivent quand il est définitif.' : ''}
        </p>
      )}
    </div>
  );
}

export function EventFeed({ rows }: { rows: FeedRow[] }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <ol className="divide-y divide-border/50">
      {rows.map((r) => {
        const Icon = ICON[r.kind] ?? Bell;
        const info = kindInfo(r.kind);
        const [before] = historyParts(r.kind);
        const isOpen = open === r.id;
        const product = r.product || (r.provisional ? '' : 'ton app');
        return (
          <li key={r.id}>
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : r.id)}
              className="w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-accent/40 transition-colors"
              aria-expanded={isOpen}
            >
              <span className={cn('h-8 w-8 rounded-full flex items-center justify-center shrink-0 mt-0.5', iconTone(r.kind))}>
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm leading-snug">
                  {r.provisional ? (
                    <><span className="font-medium">{r.quantity > 1 ? `${r.quantity} × ` : ''}{info.label}</span></>
                  ) : r.kind === 'test' ? before : (
                    <>{before}<span className="font-semibold">{product}</span></>
                  )}
                  {!r.provisional && r.quantity > 1 && <span className="text-muted-foreground"> · {r.quantity} fois</span>}
                </span>
                <span className="block text-[12px] text-muted-foreground mt-0.5">
                  {r.source === 'live' ? `${ago(r.when)} · ` : `${dayLabel(r.when)} · `}App Store
                  {r.country ? <> · <span className="whitespace-nowrap">{flagEmoji(r.country)}&nbsp;{countryName(r.country)}</span></> : ''}
                  {r.sandbox ? ' · 🧪 Sandbox' : ''}
                  {r.provisional ? ' · détail à venir' : ''}
                </span>
              </span>
              <span className="flex flex-col items-end gap-1 shrink-0">
                <span className={cn('text-[10px] font-semibold tracking-wide border rounded-full px-2 py-0.5', badgeTone(r.kind))}>{info.badge}</span>
                {r.amount && <span className="text-[13px] font-medium tabular-nums">{r.amount}</span>}
              </span>
              <ChevronDown className={cn('h-4 w-4 text-muted-foreground mt-2 shrink-0 transition-transform', isOpen && 'rotate-180')} />
            </button>
            {isOpen && <Detail row={r} />}
          </li>
        );
      })}
    </ol>
  );
}

export function liveToRow(e: AppStoreEventRow): FeedRow {
  return {
    id: e.id, source: 'live', kind: e.kind, when: e.occurred_at, product: e.product_id, country: e.country,
    amount: amountLabel({ kind: e.kind, price: e.price, currency: e.currency, offerDiscountType: e.offer_discount_type }),
    quantity: 1, provisional: false, sandbox: /sandbox/i.test(e.environment), live: e,
  };
}
