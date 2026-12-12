'use client';
// Briques communes de la section Utilisateurs.
// - Pastilles de statut et de renouvellement : RevenueCat (capture ref/revenuecat-audiences-table.png) :
//   mêmes icônes (coche, sablier, triangle, i), couleurs de sens d'Appolyn.
// - Dates « 4 déc. 2026 à 09:12 (il y a 8 j) » : format de la fiche RevenueCat (« 2021-04-23 at 01:53 AM UTC (4 years ago) »).
import { CheckCircle2, Hourglass, AlertTriangle, Info, XCircle, CircleSlash } from 'lucide-react';
import { SubNav } from '@/components/dashboard/shell';
import { countryName, flagEmoji } from '@/lib/countries-fr';
import { AUTO_RENEW_LABEL, STATUS_LABEL, type AutoRenew, type SubStatus } from '@/lib/customers/model';
import { cn } from '@/lib/utils';

export function ClientsNav() {
  return (
    <div className="overflow-x-auto [&_a]:whitespace-nowrap">
      <SubNav items={[
        { href: '/app/clients', label: 'Clients' },
        { href: '/app/clients/cohortes', label: 'Cohortes' },
        { href: '/app/clients/repartition', label: 'Répartition' },
      ]} />
    </div>
  );
}

const pill = 'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap';

export function StatusBadge({ status }: { status: SubStatus | null }) {
  if (!status) return <span className="text-muted-foreground">-</span>;
  const map: Record<SubStatus, { cls: string; Icon: typeof CheckCircle2; title?: string }> = {
    active: { cls: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400', Icon: CheckCircle2 },
    trialing: { cls: 'bg-amber-500/10 text-amber-700 dark:text-amber-400', Icon: Hourglass },
    grace: { cls: 'bg-amber-500/10 text-amber-700 dark:text-amber-400', Icon: AlertTriangle },
    billing_retry: { cls: 'bg-rose-500/10 text-rose-700 dark:text-rose-400', Icon: AlertTriangle },
    expired: { cls: 'bg-muted text-muted-foreground', Icon: CircleSlash },
    unknown: { cls: 'bg-muted text-muted-foreground', Icon: Info, title: "Achat vu par le SDK, sans notification d'Apple : branche les notifications d'Apple pour connaître son statut exact." },
  };
  const { cls, Icon, title } = map[status];
  return <span className={cn(pill, cls)} title={title}><Icon className="h-3 w-3" />{STATUS_LABEL[status]}</span>;
}

export function RenewBadge({ value }: { value: AutoRenew }) {
  if (!value) return <span className="text-muted-foreground">-</span>;
  return value === 'renew'
    ? <span className={cn(pill, 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400')}><CheckCircle2 className="h-3 w-3" />{AUTO_RENEW_LABEL.renew}</span>
    : <span className={cn(pill, 'bg-rose-500/10 text-rose-700 dark:text-rose-400')}><XCircle className="h-3 w-3" />{AUTO_RENEW_LABEL.cancel}</span>;
}

export function Flag({ code }: { code: string | null | undefined }) {
  if (!code) return <span aria-hidden className="inline-block w-4" />;
  return <span aria-label={countryName(code)} title={countryName(code)}>{flagEmoji(code)}</span>;
}

export function money(n: number, cur: string | null | undefined, digits = 2): string {
  try { return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: cur || 'EUR', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n); }
  catch { return `${n.toFixed(digits).replace('.', ',')} ${cur ?? ''}`.trim(); }
}

export function moneyTotals(rev: Record<string, number>): string {
  const parts = Object.entries(rev).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([c, v]) => money(v, c));
  return parts.length ? parts.join(' + ') : money(0, 'EUR');
}

// Revenu multi-devises : la devise principale en gros, les autres à côté (RevenueCat convertit en une seule
// devise ; on n'a pas de taux de change fiable, donc on ne convertit pas).
export function moneySplit(rev: Record<string, number>): { main: string; rest: string } {
  const parts = Object.entries(rev).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([c, v]) => money(v, c));
  return { main: parts[0] ?? money(0, 'EUR'), rest: parts.slice(1).join(' + ') };
}

export function relative(iso: string, now = Date.now()): string {
  const s = Math.round((now - Date.parse(iso)) / 1000);
  const future = s < 0;
  const a = Math.abs(s);
  const txt = a < 60 ? 'quelques secondes' : a < 3600 ? `${Math.floor(a / 60)} min` : a < 86400 ? `${Math.floor(a / 3600)} h` : a < 86400 * 60 ? `${Math.floor(a / 86400)} j` : a < 86400 * 365 ? `${Math.floor(a / 86400 / 30)} mois` : `${Math.floor(a / 86400 / 365)} an${a >= 86400 * 730 ? 's' : ''}`;
  return future ? `dans ${txt}` : `il y a ${txt}`;
}

export function dateTime(iso: string | null | undefined, withRelative = true): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const base = `${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })} à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
  return withRelative ? `${base} (${relative(iso)})` : base;
}

export function shortDate(iso: string | null | undefined): string {
  if (!iso) return '-';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
}

// Identifiant affiché d'un client : l'IDFV en entier (RevenueCat affiche l'App User ID tel quel).
export function customerHref(key: string): string {
  return `/app/clients/${encodeURIComponent(key.replace(':', '-'))}`;
}
export function keyFromParam(param: string): string {
  const p = decodeURIComponent(param);
  return p.replace(/^(sdk|apple)-/, '$1:');
}
