'use client';

import Link from 'next/link';
import { Info, TrendingDown, TrendingUp, Clock, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PERIOD_LABELS, fmtRange, timeAgo, type PeriodKey, type Period } from './period';

// ─── Mini-courbe ────────────────────────────────────────────────────────────
// Copiée de RevenueCat Overview (img/rc-overview-cards.png) : une courbe pleine
// largeur en bas de la carte, sans axe, qui dit « ça monte / ça retombe ».
export function Sparkline({ points, tone = 'primary', className }: {
  points: number[]; tone?: 'primary' | 'good' | 'bad'; className?: string;
}) {
  if (points.length < 2) return null;
  const max = Math.max(...points);
  const min = Math.min(...points);
  const span = max - min || 1;
  const w = 100;
  const h = 28;
  const step = w / (points.length - 1);
  const coords = points.map((v, i) => [i * step, h - ((v - min) / span) * (h - 3) - 1.5]);
  const line = coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = `${line} L${w},${h} L0,${h} Z`;
  const stroke = tone === 'good' ? 'hsl(152 60% 42%)' : tone === 'bad' ? 'hsl(350 70% 55%)' : 'hsl(var(--chart-1))';
  const id = `spark-${tone}`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={cn('w-full h-7 overflow-visible', className)} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.16" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

// ─── Pastille de variation ──────────────────────────────────────────────────
// Même pastille que la page Analytics (charte). La couleur suit la MÉTRIQUE et pas le
// signe : un CPA en baisse est vert (AppTweak « Average CPI −6 % » en vert ; MobileAction
// « green = improvement, depending on the metric »).
export function DeltaPill({ value, better = 'up' }: { value: number | null; better?: 'up' | 'down' | 'neutral' }) {
  if (value == null || !Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  if (rounded === 0) {
    return <span className="inline-flex items-center text-[11px] font-medium rounded-full px-1.5 py-0.5 text-muted-foreground bg-muted">0 %</span>;
  }
  const up = rounded > 0;
  const good = better === 'neutral' ? null : better === 'up' ? up : !up;
  const cls = good == null
    ? 'text-muted-foreground bg-muted'
    : good ? 'text-emerald-600 bg-emerald-500/10' : 'text-rose-600 bg-rose-500/10';
  return (
    <span className={cn('inline-flex items-center gap-0.5 text-[11px] font-medium rounded-full px-1.5 py-0.5 tabular-nums', cls)}>
      {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      {up ? '+' : ''}{rounded.toLocaleString('fr-FR')} %
    </span>
  );
}

// ─── « Données indisponibles » ──────────────────────────────────────────────
// Copié de SplitMetrics Acquire (img/splitmetrics-help-overview-dashboard-img1.png) :
// icône (i) orange, une phrase qui dit pourquoi, un lien qui dit quoi faire.
// Remplace TOUS les tirets écrits en dur.
export function Unavailable({ text, action, className }: {
  text: string; action?: { label: string; href?: string; onClick?: () => void }; className?: string;
}) {
  return (
    <div className={cn('flex items-start gap-1.5 text-[12px] leading-snug text-muted-foreground', className)}>
      <Info className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-px" />
      <span>
        {text}
        {action && (
          <>
            {' '}
            {action.href ? (
              <Link href={action.href} className="text-primary hover:underline font-medium whitespace-nowrap">{action.label}</Link>
            ) : (
              <button type="button" onClick={action.onClick} className="text-primary hover:underline font-medium whitespace-nowrap">{action.label}</button>
            )}
          </>
        )}
      </span>
    </div>
  );
}

// ─── Carte de chiffre ───────────────────────────────────────────────────────
// Mise en scène copiée de :
// - Buffer Insights (Summary) : valeur, flèche + %, « 6,892 in previous period » ;
// - Stripe Home : « $0.00 previous period », « Updated 3:28 PM », « View more » ;
// - RevenueCat : mini-courbe en bas, horloge de fraîcheur, clic = le graphique.
export type KpiProps = {
  label: string;
  icon?: React.ElementType;
  value?: string | null;
  sub?: React.ReactNode;
  delta?: number | null;
  better?: 'up' | 'down' | 'neutral';
  previous?: string | null;
  series?: number[];
  updatedAt?: string | number | null;
  href?: string;
  loading?: boolean;
  slowText?: string | null; // affiché à la place du squelette quand la source est lente
  unavailable?: { text: string; action?: { label: string; href?: string; onClick?: () => void } } | null;
  refreshing?: boolean;
};

export function KpiCard(p: KpiProps) {
  const Icon = p.icon;
  const tone = p.delta == null ? 'primary' : (p.better === 'down' ? (p.delta <= 0 ? 'good' : 'bad') : (p.delta >= 0 ? 'good' : 'bad'));
  const body = (
    <div className={cn(
      'h-full rounded-xl border border-border/50 bg-card card-pop px-4 pt-3.5 pb-3 flex flex-col min-w-0',
      p.href && 'transition-colors group-hover:border-primary/40',
    )}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-foreground/70 leading-snug line-clamp-2">{p.label}</span>
        {Icon && <Icon className="h-3.5 w-3.5 text-muted-foreground/70 shrink-0" />}
      </div>
      {p.loading ? (
        p.slowText ? (
          <div className="mt-2 flex-1">
            <div className="h-6 w-16 rounded-md bg-muted animate-pulse" />
            <p className="text-[11px] text-muted-foreground mt-2 leading-snug">{p.slowText}</p>
          </div>
        ) : (
          <div className="mt-2 flex-1" aria-busy="true" aria-label="Chargement">
            <div className="h-6 w-20 rounded-md bg-muted animate-pulse" />
            <div className="h-3 w-28 rounded-md bg-muted/70 animate-pulse mt-2" />
            <div className="h-7 w-full rounded-md bg-muted/40 animate-pulse mt-3" />
          </div>
        )
      ) : p.unavailable ? (
        <div className="mt-2 flex-1">
          <Unavailable text={p.unavailable.text} action={p.unavailable.action} />
        </div>
      ) : (
        <>
          <div className="flex items-baseline gap-2 mt-1 flex-wrap">
            <span className="text-[22px] leading-7 font-semibold tracking-tight tabular-nums">{p.value}</span>
            <DeltaPill value={p.delta ?? null} better={p.better} />
          </div>
          {p.previous != null && (
            <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2 leading-snug tabular-nums">{p.previous} la période précédente</p>
          )}
          {p.sub && <div className="text-[11px] text-muted-foreground mt-0.5 line-clamp-3 leading-snug" title={typeof p.sub === 'string' ? p.sub : undefined}>{p.sub}</div>}
          <div className="mt-auto pt-2">
            {p.series && p.series.length > 1 && <Sparkline points={p.series} tone={tone} />}
          </div>
        </>
      )}
      {!p.loading && (p.updatedAt != null || p.href) && (
        <div className="flex items-center justify-between gap-2 mt-2 text-[11px] text-muted-foreground/80">
          {p.updatedAt != null ? (
            <span className="inline-flex items-center gap-1 min-w-0" title={`Mis à jour le ${new Date(p.updatedAt).toLocaleString('fr-FR')}`}>
              <Clock className={cn('h-3 w-3 shrink-0', p.refreshing && 'animate-pulse text-primary')} />
              <span className="truncate">
                {p.refreshing ? 'Mise à jour en cours' : <><span className="hidden sm:inline">Mis à jour </span>{timeAgo(p.updatedAt)}</>}
              </span>
            </span>
          ) : <span />}
          {p.href && (
            <span className="inline-flex items-center gap-0.5 text-primary opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
              Voir <ArrowRight className="h-3 w-3" />
            </span>
          )}
        </div>
      )}
    </div>
  );
  if (p.href) return <Link href={p.href} className="group block h-full rounded-xl">{body}</Link>;
  return body;
}

// ─── Pastilles de période ───────────────────────────────────────────────────
// Copié de Buffer Insights : un groupe de pastilles (7 days / 30 days / Month to date /
// Last month / Custom) avec la pastille active remplie ; dessous « Compared to … ».
export function PeriodPills({ value, onChange, options, period, custom, onCustom, compareLabel = true }: {
  value: PeriodKey;
  onChange: (k: PeriodKey) => void;
  options: PeriodKey[];
  period?: Period;
  custom?: { from: string; to: string };
  onCustom?: (c: { from: string; to: string }) => void;
  compareLabel?: boolean;
}) {
  return (
    <div className="min-w-0">
      <div className="inline-flex flex-wrap items-center gap-0.5 rounded-lg border border-border bg-card p-0.5">
        {options.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => onChange(k)}
            className={cn(
              'h-7 px-2.5 rounded-md text-[12px] font-medium transition-colors whitespace-nowrap',
              value === k ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:text-foreground hover:bg-accent',
            )}
          >
            {PERIOD_LABELS[k]}
          </button>
        ))}
      </div>
      {value === 'custom' && custom && onCustom && (
        <div className="flex items-center gap-1.5 mt-2 text-[12px]">
          <input type="date" value={custom.from} max={custom.to} onChange={(e) => onCustom({ ...custom, from: e.target.value })}
            className="h-7 rounded-md border border-border bg-background px-2 text-[12px]" aria-label="Du" />
          <span className="text-muted-foreground">au</span>
          <input type="date" value={custom.to} min={custom.from} onChange={(e) => onCustom({ ...custom, to: e.target.value })}
            className="h-7 rounded-md border border-border bg-background px-2 text-[12px]" aria-label="Au" />
        </div>
      )}
      {compareLabel && period && (
        <p className="text-[11px] text-muted-foreground mt-1.5">
          {fmtRange(period.from, period.to)} · comparé au {fmtRange(period.prevFrom, period.prevTo)}
        </p>
      )}
    </div>
  );
}

// ─── Bascule segmentée (Reactions / Comments chez Buffer) ───────────────────
export function Segmented<T extends string>({ value, onChange, items, size = 'sm' }: {
  value: T; onChange: (v: T) => void; items: { value: T; label: string; icon?: React.ElementType }[]; size?: 'sm' | 'xs';
}) {
  return (
    <div className="inline-flex items-center gap-0.5 rounded-lg border border-border bg-card p-0.5">
      {items.map((it) => (
        <button
          key={it.value}
          type="button"
          onClick={() => onChange(it.value)}
          className={cn(
            'rounded-md font-medium transition-colors inline-flex items-center gap-1 whitespace-nowrap',
            size === 'sm' ? 'h-7 px-2.5 text-[12px]' : 'h-6 px-2 text-[11px]',
            value === it.value ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:text-foreground hover:bg-accent',
          )}
        >
          {it.icon && <it.icon className="h-3.5 w-3.5" />}
          {it.label}
        </button>
      ))}
    </div>
  );
}

// ─── Carte de section (« Summary » de Buffer : titre + période en gris) ──────
export function Section({ title, subtitle, actions, children, className }: {
  title: string; subtitle?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string;
}) {
  return (
    <section className={cn('rounded-xl border border-border/50 bg-card card-pop p-4 md:p-5 min-w-0', className)}>
      <div className="flex items-start justify-between gap-3 flex-wrap mb-3">
        <div className="min-w-0">
          <h2 className="text-sm font-medium">{title}</h2>
          {subtitle && <div className="text-[12px] text-muted-foreground mt-0.5">{subtitle}</div>}
        </div>
        {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

export { PERIOD_LABELS };
