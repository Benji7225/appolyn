'use client';

// Cartes de chiffres clés.
// - Contenu et forme : RevenueCat Overview (libellé en haut à gauche, icône en haut à
//   droite, très gros chiffre, sous-titre qui dit la fenêtre, sparkline pleine largeur
//   collée au bas de la carte, dernier segment en pointillé).
// - Variation : Stripe (« ↑ 12 % » puis « vs … période précédente », pas de % quand
//   l'avant vaut 0) ; couleur inversée pour les pertes (Databox « favorable trend »).
// - Clic = la métrique passe dans le graphe principal, carte active soulignée
//   (onglets-KPI d'Appfigures).
// - Cartes « photo » (MRR, abonnés, essais en cours) sans sparkline : Apple Analytics
//   met ses petites cartes sans courbe ; RevenueCat range ses photos « In total » sur
//   une rangée et ses cartes « Last 28 days » sur l'autre.

import { Info, type LucideIcon } from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer, YAxis } from 'recharts';
import { cn } from '@/lib/utils';
import { Bone, DeltaLine, HoverTip, Panel, type DeltaInfo } from './ui';
import type { View } from './use-analytics-data';
import { splitIncomplete } from './series';

export type KpiCardProps = {
  id: string;
  label: string;
  hint: string;
  icon: LucideIcon;
  value: string | null;
  sub: string;
  delta: DeltaInfo;
  /** Ligne grise à la place de la variation (ex. « Pas de comparaison : … »). */
  note?: string;
  spark?: { values: (number | null)[]; partial: boolean[]; color: string } | null;
  view: View;
  active?: boolean;
  onSelect?: () => void;
};

export function KpiCard(p: KpiCardProps) {
  if (p.view === 'skeleton' || p.value == null) return <KpiSkeleton spark={p.spark !== null} error={p.view === 'error'} label={p.label} />;
  const clickable = !!p.onSelect;
  const Icon = p.icon;
  const body = (
    <>
      {p.active && <span className="absolute inset-x-0 top-0 h-0.5 rounded-t-xl bg-primary" aria-hidden />}
      <div className="px-5 pt-4">
        <div className="flex items-start justify-between gap-3">
          <span className="text-[13px] font-medium text-foreground/70 inline-flex items-center gap-1 min-w-0">
            <span className="truncate">{p.label}</span>
            <HoverTip text={p.hint} align="start"><Info className="h-3.5 w-3.5 text-muted-foreground/50 hover:text-muted-foreground cursor-help" aria-hidden /></HoverTip>
          </span>
          <Icon className="h-4 w-4 text-muted-foreground/70 shrink-0 mt-0.5" aria-hidden />
        </div>
        <div className="mt-2 text-[28px] leading-8 font-semibold tracking-tight tabular-nums">{p.value}</div>
        <p className="mt-1 text-[12px] text-muted-foreground">{p.sub}</p>
        <div className="mt-1.5 min-h-[18px]">
          {p.delta ? <DeltaLine d={p.delta} /> : p.note ? <p className="text-[12px] leading-snug text-muted-foreground/80">{p.note}</p> : null}
        </div>
      </div>
      {p.spark ? <Sparkline {...p.spark} /> : <div className="h-4" />}
    </>
  );
  return (
    <Panel
      view={p.view}
      as="div"
      className={cn(
        'h-full text-left',
        clickable && 'cursor-pointer hover:border-primary/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
        p.active && 'border-primary/40',
      )}
      {...(clickable ? {
        role: 'button', tabIndex: 0, 'aria-pressed': !!p.active,
        onClick: p.onSelect,
        onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); p.onSelect?.(); } },
      } : {})}
    >
      {body}
    </Panel>
  );
}

function Sparkline({ values, partial, color }: { values: (number | null)[]; partial: boolean[]; color: string }) {
  if (values.length < 2) return <div className="h-4" />;
  const { solid, dashed } = splitIncomplete(values, partial);
  const data = values.map((_, i) => ({ s: solid[i], d: dashed[i] }));
  const gid = `spark-${color.replace(/[^a-z0-9]/gi, '')}`;
  return (
    <div className="h-14 mt-2 overflow-hidden rounded-b-xl" aria-hidden>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.18} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <YAxis hide domain={[0, 'dataMax']} />
          <Area type="linear" dataKey="s" stroke={color} strokeWidth={1.75} fill={`url(#${gid})`} isAnimationActive={false} connectNulls={false} dot={false} />
          <Area type="linear" dataKey="d" stroke={color} strokeWidth={1.75} strokeDasharray="3 3" fill="transparent" isAnimationActive={false} connectNulls={false} dot={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// Squelette à la forme exacte de la carte (Stripe) : rien ne saute à l'arrivée des
// données, aucun faux « 0,00 € ».
function KpiSkeleton({ spark, error, label }: { spark: boolean; error: boolean; label: string }) {
  return (
    <div className="h-full rounded-xl border border-border bg-card card-pop" aria-busy={!error || undefined} aria-label={error ? undefined : `Chargement : ${label}`}>
      <div className="px-5 pt-4">
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-medium text-foreground/70">{label}</span>
          <Bone className="h-4 w-4" />
        </div>
        {error ? (
          <p className="mt-3 text-[12px] text-muted-foreground">Indisponible pour le moment. Réessaie dans un instant.</p>
        ) : (
          <>
            <Bone className="mt-2.5 h-7 w-28" />
            <Bone className="mt-2.5 h-3 w-16" />
            <Bone className="mt-2 h-3 w-40" />
          </>
        )}
      </div>
      {spark ? <div className="h-14 mt-2 rounded-b-xl bg-muted/40 animate-pulse" /> : <div className="h-4" />}
    </div>
  );
}
