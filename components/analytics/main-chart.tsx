'use client';

// Graphique principal, pleine largeur.
// - RevenueCat Charts v3 : résumé au-dessus de la courbe (« 2.0% average churn rate »,
//   « +12.00% from previous 12 months »), pas de points sur la courbe, axe X aéré,
//   dernier point incomplet en pointillé, légende en bas avec les deux plages de dates,
//   choix Courbe / Barres, tableau « Données » dessous avec colonne « Row Average » et
//   dernière colonne hachurée, bouton Export (captures rc-v3-1, rc-export-data).
// - Stripe et Appfigures : la comparaison en pointillé gris (« 28 days ago »,
//   captures stripe-home, af-analytics-hero).
// - Appfigures : les cartes du haut pilotent la métrique affichée.

import { useMemo, useState } from 'react';
import {
  Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { Check, ChevronDown, Download, Info } from 'lucide-react';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { tickInterval, type Gran, bucketRange } from './period';
import { type Bucket, type MetricId, METRIC_COLOR, splitIncomplete } from './series';
import { fmtDay, fmtMonth, fmtMonthFull, fmtRange, fmtWeekTick } from './format';
import { Bone, DeltaLine, HATCH, HoverTip, Panel, useNarrow, type DeltaInfo } from './ui';
import type { View } from './use-analytics-data';

export type ChartMetric = {
  id: MetricId; label: string; hint: string;
  fmt: (n: number) => string; axisFmt: (n: number) => string;
  /** Total ou taux de la période, déjà formaté (résumé en tête). */
  total: string | null; totalCaption: string;
  delta: DeltaInfo; note?: string; view: View;
};

const bucketLabel = (b: { key: string; start: string; end: string }, gran: Gran) =>
  gran === 'month' ? fmtMonthFull(b.key) : gran === 'week' ? `Semaine du ${fmtRange(b.start, b.end)}` : fmtRange(b.start, b.end);
const tickLabel = (key: string, gran: Gran) =>
  gran === 'month' ? fmtMonth(key) : gran === 'week' ? fmtWeekTick(bucketRange(key, gran).start) : fmtDay(key);

export function MainChart({
  metric, metrics, onMetric, buckets, prevBuckets, gran, period, prevPeriod, onExport, footnote,
}: {
  metric: ChartMetric;
  metrics: { id: MetricId; label: string }[];
  onMetric: (id: MetricId) => void;
  buckets: Bucket[];
  prevBuckets: Bucket[] | null;
  gran: Gran;
  period: { from: string; to: string } | null;
  prevPeriod: { from: string; to: string } | null;
  onExport: () => void;
  footnote?: string;
}) {
  const [kind, setKind] = useState<'line' | 'bar'>('line');
  const [showTable, setShowTable] = useState(false);
  const narrow = useNarrow();
  const color = METRIC_COLOR[metric.id];
  const effKind = buckets.length < 2 ? 'bar' : kind;

  const rows = useMemo(() => {
    const vals = buckets.map((b) => b[metric.id]);
    const { solid, dashed } = splitIncomplete(vals, buckets.map((b) => b.partial));
    return buckets.map((b, i) => {
      const pb = prevBuckets?.[i];
      return {
        key: b.key, start: b.start, end: b.end, partial: b.partial,
        v: vals[i], s: solid[i], d: dashed[i],
        p: pb ? pb[metric.id] : null, pStart: pb?.start ?? null, pEnd: pb?.end ?? null, pKey: pb?.key ?? null,
      };
    });
  }, [buckets, prevBuckets, metric.id]);
  const hasPrev = !!prevBuckets && rows.some((r) => r.p != null);
  // Un seul point et que des zéros (ex. « Hier » sans vente) : un axe vide n'apprend
  // rien, on le dit en une ligne.
  const hasAny = rows.some((r) => r.v != null) && !(rows.length < 2 && rows.every((r) => !r.v && !r.p));

  if (metric.view === 'skeleton') return <ChartSkeleton />;

  return (
    <Panel view={metric.view} className="p-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className="inline-flex items-center gap-1.5 text-[15px] font-semibold tracking-tight hover:text-primary">
                {metric.label} <ChevronDown className="h-4 w-4 text-muted-foreground" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              {metrics.map((m) => (
                <DropdownMenuItem key={m.id} onSelect={() => onMetric(m.id)} className="flex items-center justify-between">
                  {m.label}
                  {m.id === metric.id && <Check className="h-4 w-4 text-primary" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <div className="mt-2 flex items-baseline gap-2 flex-wrap">
            <span className="text-[26px] leading-8 font-semibold tracking-tight tabular-nums">{metric.total ?? '—'}</span>
            <span className="text-[13px] text-muted-foreground">{metric.totalCaption}</span>
            <HoverTip text={metric.hint} align="start"><Info className="h-3.5 w-3.5 text-muted-foreground/50 cursor-help" aria-hidden /></HoverTip>
          </div>
          <div className="mt-0.5">
            {metric.delta ? <DeltaLine d={metric.delta} /> : metric.note ? <p className="text-[12px] text-muted-foreground">{metric.note}</p> : null}
          </div>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" disabled={buckets.length < 2} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-border text-[13px] hover:bg-accent disabled:opacity-50">
              {effKind === 'line' ? 'Courbe' : 'Barres'} <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-36">
            {(['line', 'bar'] as const).map((k) => (
              <DropdownMenuItem key={k} onSelect={() => setKind(k)} className="flex items-center justify-between">
                {k === 'line' ? 'Courbe' : 'Barres'} {effKind === k && <Check className="h-4 w-4 text-primary" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className={hasAny ? 'h-[300px] mt-4 -ml-2' : 'mt-4 py-8 rounded-lg border border-dashed border-border'}>
        {hasAny ? (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={rows} margin={{ top: 8, right: 24, left: 4, bottom: 0 }} barGap={2} barCategoryGap={rows.length > 40 ? 1 : '22%'}>
              <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="0" />
              <XAxis
                dataKey="key" tickFormatter={(k: string) => tickLabel(k, gran)}
                interval={tickInterval(rows.length, narrow ? 4 : 8)} tickMargin={8} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
              />
              <YAxis
                width={56} allowDecimals={metric.id === 'revenue' || metric.id === 'conversion'}
                tickFormatter={metric.axisFmt} axisLine={false} tickLine={false}
                tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
              />
              <Tooltip
                cursor={{ fill: 'hsl(var(--accent))', stroke: 'hsl(var(--border))' }}
                content={<ChartTip metric={metric} gran={gran} />}
              />
              {effKind === 'bar' ? (
                <>
                  {hasPrev && <Bar dataKey="p" fill="hsl(var(--muted-foreground) / 0.25)" radius={[3, 3, 0, 0]} isAnimationActive={false} />}
                  <Bar dataKey="v" fill={color} radius={[3, 3, 0, 0]} isAnimationActive={false} />
                </>
              ) : (
                <>
                  {hasPrev && <Line type="linear" dataKey="p" stroke="hsl(var(--muted-foreground) / 0.55)" strokeWidth={1.5} strokeDasharray="4 4" dot={false} activeDot={false} isAnimationActive={false} connectNulls={false} />}
                  <Line type="linear" dataKey="s" stroke={color} strokeWidth={2} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} connectNulls={false} />
                  <Line type="linear" dataKey="d" stroke={color} strokeWidth={2} strokeDasharray="4 4" dot={false} activeDot={{ r: 4 }} isAnimationActive={false} connectNulls={false} legendType="none" />
                </>
              )}
            </ComposedChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-full flex items-center justify-center text-center">
            <p className="text-[13px] text-muted-foreground max-w-sm">
              {rows.some((r) => r.v != null)
                ? `${metric.label} : ${metric.fmt(0)} sur la période${hasPrev ? ', comme sur la période comparée' : ''}.`
                : metric.note ?? 'Pas de données Apple sur cette période.'}
            </p>
          </div>
        )}
      </div>

      {period && (
        <div className="mt-3 flex items-center justify-center gap-5 flex-wrap text-[12px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />{fmtRange(period.from, period.to)}</span>
          {hasPrev && prevPeriod && (
            <span className="inline-flex items-center gap-1.5"><span className="h-0 w-4 border-t-2 border-dashed border-muted-foreground/50" />{fmtRange(prevPeriod.from, prevPeriod.to)}</span>
          )}
          {rows.some((r) => r.partial) && (
            <span className="inline-flex items-center gap-1.5"><span className="h-0 w-4 border-t-2 border-dashed" style={{ borderColor: color }} />période incomplète</span>
          )}
        </div>
      )}
      {footnote && <p className="mt-2 text-[11px] text-muted-foreground/80 text-center">{footnote}</p>}

      <div className="mt-4 pt-3 border-t border-border/60">
        <div className="flex items-center justify-between gap-2">
          <button type="button" onClick={() => setShowTable((v) => !v)} className="inline-flex items-center gap-1.5 text-[13px] font-medium hover:text-primary" aria-expanded={showTable}>
            <ChevronDown className={cn('h-4 w-4 transition-transform', !showTable && '-rotate-90')} /> Données
          </button>
          <button type="button" onClick={onExport} className="inline-flex items-center gap-1.5 text-[13px] text-primary hover:underline">
            <Download className="h-3.5 w-3.5" /> Exporter en CSV
          </button>
        </div>
        {showTable && <DataTable rows={rows} gran={gran} metric={metric} hasPrev={hasPrev} />}
      </div>
    </Panel>
  );
}

type Row = { key: string; start: string; end: string; partial: boolean; v: number | null; p: number | null; pStart: string | null; pEnd: string | null; pKey: string | null };

function ChartTip({ active, payload, metric, gran }: { active?: boolean; payload?: { payload: Row }[]; metric: ChartMetric; gran: Gran }) {
  if (!active || !payload?.length) return null;
  const r = payload[0].payload;
  const gap = r.v != null && r.p != null && r.p !== 0 ? ((r.v - r.p) / Math.abs(r.p)) * 100 : null;
  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 text-[12px] shadow-lg min-w-[190px]">
      <p className="font-medium">{bucketLabel(r, gran)}{r.partial && <span className="text-muted-foreground font-normal"> · incomplet</span>}</p>
      <p className="mt-1 flex justify-between gap-4"><span className="text-muted-foreground">{metric.label}</span><span className="tabular-nums font-medium">{r.v == null ? '—' : metric.fmt(r.v)}</span></p>
      {r.pStart && r.pEnd && (
        <p className="flex justify-between gap-4">
          <span className="text-muted-foreground">{gran === 'month' && r.pKey ? fmtMonthFull(r.pKey) : fmtRange(r.pStart, r.pEnd)}</span>
          <span className="tabular-nums">{r.p == null ? '—' : metric.fmt(r.p)}</span>
        </p>
      )}
      {gap != null && (
        <p className={cn('mt-0.5 text-right tabular-nums font-medium', gap > 0 ? 'text-emerald-600' : gap < 0 ? 'text-rose-600' : 'text-muted-foreground')}>
          {gap > 0 ? '+' : ''}{gap.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %
        </p>
      )}
    </div>
  );
}

function DataTable({ rows, gran, metric, hasPrev }: { rows: Row[]; gran: Gran; metric: ChartMetric; hasPrev: boolean }) {
  const avg = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const head = (r: Row) => (gran === 'month' ? fmtMonth(r.key) : fmtDay(gran === 'week' ? r.start : r.key));
  const lines: { label: string; values: (number | null)[]; color: string }[] = [
    { label: metric.label, values: rows.map((r) => r.v), color: METRIC_COLOR[metric.id] },
    ...(hasPrev ? [{ label: 'Comparaison', values: rows.map((r) => r.p), color: 'hsl(var(--muted-foreground) / 0.5)' }] : []),
  ];
  return (
    <div className="mt-3 overflow-x-auto scrollbar-macos rounded-lg border border-border">
      <table className="text-[12px] tabular-nums border-collapse min-w-full">
        <thead>
          <tr className="bg-muted/50">
            <th className="sticky left-0 z-10 bg-muted px-3 py-2 text-left font-medium text-muted-foreground min-w-[140px]" />
            {rows.map((r) => (
              <th key={r.key} className="px-3 py-2 text-right font-medium text-muted-foreground whitespace-nowrap" style={r.partial ? { backgroundImage: HATCH } : undefined} title={r.partial ? 'Période incomplète' : undefined}>
                {head(r)}
              </th>
            ))}
            <th className="px-3 py-2 text-right font-medium text-muted-foreground whitespace-nowrap border-l border-border">Moyenne</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => (
            <tr key={l.label} className="border-t border-border">
              <td className="sticky left-0 z-10 bg-card px-3 py-2 whitespace-nowrap">
                <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: l.color }} />{l.label}</span>
              </td>
              {l.values.map((v, i) => (
                <td key={rows[i].key} className="px-3 py-2 text-right whitespace-nowrap" style={rows[i].partial ? { backgroundImage: HATCH } : undefined}>
                  {v == null ? '—' : metric.fmt(v)}
                </td>
              ))}
              <td className="px-3 py-2 text-right whitespace-nowrap border-l border-border font-medium">{(() => { const a = avg(l.values); return a == null ? '—' : metric.fmt(a); })()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ChartSkeleton() {
  return (
    <div className="rounded-xl border border-border bg-card card-pop p-5" aria-busy="true" aria-label="Chargement du graphique">
      <Bone className="h-4 w-28" />
      <Bone className="mt-3 h-7 w-36" />
      <Bone className="mt-2 h-3 w-48" />
      <div className="mt-4 h-[300px] flex items-end gap-1.5">
        {Array.from({ length: 28 }).map((_, i) => (
          <div key={i} className="flex-1 rounded-t bg-muted animate-pulse" style={{ height: `${18 + ((i * 37) % 60)}%` }} />
        ))}
      </div>
      <Bone className="mt-3 h-3 w-56 mx-auto" />
      <div className="mt-4 pt-3 border-t border-border/60 flex justify-between"><Bone className="h-4 w-20" /><Bone className="h-4 w-28" /></div>
    </div>
  );
}
