'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

// Native-feeling page header: large title, optional description and right-aligned actions.
export function PageHeader({
  title, description, actions,
}: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-4 flex-wrap mb-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="text-sm text-muted-foreground mt-1">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap shrink-0">{actions}</div>}
    </div>
  );
}

// Honest empty state: never shown alongside fake data. Explains what will appear
// and, optionally, the real next action to get there.
export function EmptyState({
  icon: Icon, title, description, action,
}: { icon: LucideIcon; title: string; description: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6 rounded-xl border border-dashed border-border/60 bg-card/40">
      <div className="h-11 w-11 rounded-xl bg-accent flex items-center justify-center mb-3">
        <Icon className="h-5 w-5 text-muted-foreground" />
      </div>
      <h3 className="text-sm font-medium">{title}</h3>
      <p className="text-sm text-muted-foreground mt-1 max-w-md leading-relaxed">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// Sub-navigation tabs (used inside a section, e.g. Store Optimization).
export function SubNav({ items }: { items: { href: string; label: string }[] }) {
  const pathname = usePathname();
  return (
    <div className="flex items-center gap-1 mb-6 border-b border-border/40 -mt-1">
      {items.map((it) => {
        const active = pathname === it.href;
        return (
          <Link
            key={it.href}
            href={it.href}
            className={cn(
              'px-3 h-9 inline-flex items-center text-[13px] border-b-2 -mb-px transition-colors',
              active
                ? 'border-primary text-foreground font-medium'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {it.label}
          </Link>
        );
      })}
    </div>
  );
}

// KPI stat card with optional delta and an honest empty look.
export function StatCard({
  label, value, sub, hint,
}: { label: string; value: React.ReactNode; sub?: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-xl border border-border/50 bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-2xl font-semibold tracking-tight mt-1 tabular-nums">{value}</p>
      {sub && <div className="mt-1 text-xs">{sub}</div>}
      {hint && <p className="text-[11px] text-muted-foreground/70 mt-1">{hint}</p>}
    </div>
  );
}

// Chargement : on montre la FORME de ce qui arrive (comme Stripe, RevenueCat, Linear),
// jamais un texte « Chargement… » seul ni un faux zéro.
export function SkeletonBlock({ rows = 3, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn('rounded-xl border border-border/50 bg-card p-5', className)} aria-busy="true" aria-label="Chargement">
      <div className="h-3.5 w-40 rounded-md bg-muted animate-pulse" />
      <div className="mt-4 space-y-2.5">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="h-3 rounded-md bg-muted/70 animate-pulse" style={{ width: `${92 - i * 11}%` }} />
        ))}
      </div>
    </div>
  );
}

export function SkeletonStats({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3" aria-busy="true" aria-label="Chargement">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-xl border border-border/50 bg-card p-4">
          <div className="h-3 w-20 rounded-md bg-muted animate-pulse" />
          <div className="h-6 w-24 rounded-md bg-muted animate-pulse mt-2.5" />
        </div>
      ))}
    </div>
  );
}
