'use client';

// Petites briques communes de la page Analytics, dans la charte Appolyn
// (cartes `card-pop`, bordures `border-border`, bleu primaire, vert/rose des variations).

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { View } from './use-analytics-data';

// Carte de bloc. Pendant un changement de période : chiffres d'avant en grisé et
// fine barre de progression en haut de la carte (Stripe, RevenueCat).
export function Panel({
  children, className, view = 'ready', as: As = 'section', ...rest
}: {
  children: ReactNode; className?: string; view?: View; as?: 'section' | 'div';
} & React.HTMLAttributes<HTMLElement>) {
  const busy = view === 'stale' || view === 'refreshing' || view === 'skeleton';
  return (
    <As
      {...rest}
      aria-busy={busy || undefined}
      className={cn('relative rounded-xl border border-border bg-card card-pop', className)}
    >
      {(view === 'stale' || view === 'refreshing') && <ProgressBar />}
      <div className={cn('transition-opacity duration-200', view === 'stale' && 'opacity-45 pointer-events-none select-none')}>
        {children}
      </div>
    </As>
  );
}

export function ProgressBar() {
  return (
    <div className="absolute inset-x-0 top-0 h-0.5 overflow-hidden rounded-t-xl" aria-hidden>
      <div className="h-full w-1/3 bg-primary/70 animate-[appolyn-progress_1.1s_ease-in-out_infinite]" />
      <style>{'@keyframes appolyn-progress{0%{transform:translateX(-100%)}100%{transform:translateX(300%)}}'}</style>
    </div>
  );
}

export function Bone({ className }: { className?: string }) {
  return <div className={cn('rounded-md bg-muted animate-pulse', className)} />;
}

// Variation : « ↑ 12 % » coloré puis « vs 14,20 € période précédente » en gris (Stripe,
// Apple). Avant à 0 : pas de pourcentage, seulement « 0,00 € période précédente »
// (Stripe). Couleur inversée quand baisser est bien (réglage « favorable trend » de Databox).
export type DeltaInfo = { pct: number | null; text: string; lowerIsBetter?: boolean } | null;

export function deltaInfo(cur: number | null, prev: number | null | undefined, fmt: (n: number) => string, label: string, lowerIsBetter = false): DeltaInfo {
  if (cur == null || prev == null) return null;
  if (prev === 0) return { pct: null, text: `${fmt(0)} ${label}`, lowerIsBetter };
  return { pct: ((cur - prev) / Math.abs(prev)) * 100, text: `vs ${fmt(prev)} ${label}`, lowerIsBetter };
}

export function DeltaLine({ d, className }: { d: DeltaInfo; className?: string }) {
  if (!d) return null;
  const p = d.pct;
  const rounded = p == null ? null : Math.round(Math.abs(p) * 10) / 10;
  const flat = rounded === 0;
  const up = p != null && p > 0;
  const good = p == null || flat ? null : d.lowerIsBetter ? !up : up;
  return (
    <p className={cn('text-[12px] leading-snug text-muted-foreground flex flex-wrap items-center gap-x-1.5', className)}>
      {p != null && (
        <span
          className={cn(
            'inline-flex items-center gap-0.5 font-medium tabular-nums',
            good === true && 'text-emerald-600',
            good === false && 'text-rose-600',
            good === null && 'text-muted-foreground',
          )}
        >
          {!flat && (up ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />)}
          {(rounded ?? 0).toLocaleString('fr-FR', { maximumFractionDigits: rounded != null && rounded < 10 ? 1 : 0 })} %
        </span>
      )}
      <span className="min-w-0">{d.text}</span>
    </p>
  );
}

// Infobulle au survol, même rendu que InfoHint mais avec l'icône de son choix
// (horloge de fraîcheur de RevenueCat et Stripe).
export function HoverTip({ text, children, side = 'bottom', align = 'center' }: {
  text: string; children: ReactNode; side?: 'top' | 'bottom'; align?: 'center' | 'end' | 'start';
}) {
  // Rendue seulement au survol ou au focus (une infobulle cachée ne doit ni élargir la
  // page ni déborder d'une carte), et recalée pour ne jamais sortir de l'écran.
  const ref = useRef<HTMLSpanElement>(null);
  const [left, setLeft] = useState<number | null>(null);
  const W = 256;
  const show = () => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    let x = align === 'end' ? r.width - W : align === 'start' ? 0 : (r.width - W) / 2;
    const vw = window.innerWidth;
    const w = Math.min(W, vw - 16);
    if (r.left + x + w > vw - 8) x = vw - 8 - w - r.left;
    if (r.left + x < 8) x = 8 - r.left;
    setLeft(x);
  };
  const hide = () => setLeft(null);
  return (
    <span
      ref={ref}
      className="relative inline-flex items-center"
      tabIndex={0}
      aria-label={text}
      onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide}
    >
      {children}
      {left != null && (
        <span
          role="tooltip"
          className={cn('pointer-events-none absolute z-50 rounded-lg border border-border bg-popover px-2.5 py-1.5 text-[11px] font-normal leading-snug text-popover-foreground shadow-lg normal-case tracking-normal text-left', side === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5')}
          style={{ left, width: `min(${W}px, calc(100vw - 16px))` }}
        >
          {text}
        </span>
      )}
    </span>
  );
}

// Hachures des colonnes et barres incomplètes (RevenueCat : dernière colonne hachurée).
export const HATCH = 'repeating-linear-gradient(135deg, hsl(var(--muted-foreground) / 0.16) 0 1px, transparent 1px 6px)';

// Petit écran (téléphone) : moins de dates sur les axes, pas d'étiquettes sur les barres.
export function useNarrow(query = '(max-width: 640px)') {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const f = () => setNarrow(mq.matches);
    f(); mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, [query]);
  return narrow;
}
