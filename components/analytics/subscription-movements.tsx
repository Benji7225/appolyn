'use client';

// Mouvements d'abonnés : RevenueCat « Active Subscriptions Movement » (barres vers le
// haut pour les nouveaux, vers le bas pour les perdus, une ligne grise pour le solde
// net, dernière période en plus pâle, légende en bas) avec le résumé en tête des
// graphes RevenueCat. Données : rapports d'événements d'abonnement d'Apple.

import { Bar, CartesianGrid, Cell, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Info, Repeat } from 'lucide-react';
import { FUNNEL_COLOR } from '@/lib/funnel';
import { type Gran, bucketRange, tickInterval } from './period';
import type { Bucket } from './series';
import { fmtDay, fmtInt, fmtMonth, fmtMonthFull, fmtPct, fmtRange, fmtWeekTick } from './format';
import { Bone, HoverTip, Panel, useNarrow } from './ui';
import type { SubMetric, View } from './use-analytics-data';

const LOST = '#e11d48';

export function SubscriptionMovements({ buckets, gran, current, view, caption }: {
  buckets: Bucket[]; gran: Gran; current: SubMetric | null; view: View; caption: string;
}) {
  const narrow = useNarrow();
  if (view === 'skeleton') {
    return (
      <div className="rounded-xl border border-border bg-card card-pop p-5" aria-busy="true" aria-label="Chargement des abonnements">
        <Bone className="h-4 w-48" /><Bone className="mt-3 h-7 w-24" />
        <div className="mt-4 h-[220px] flex items-center gap-2">{Array.from({ length: 20 }).map((_, i) => <div key={i} className="flex-1 bg-muted animate-pulse rounded" style={{ height: `${20 + ((i * 29) % 50)}%` }} />)}</div>
      </div>
    );
  }
  const data = buckets.map((b) => ({
    key: b.key, start: b.start, end: b.end, partial: b.partial,
    up: b.newSubs ?? 0, down: -(b.cancellations ?? 0), net: (b.newSubs ?? 0) - (b.cancellations ?? 0),
  }));
  const newT = current?.newSubscribers ?? data.reduce((s, d) => s + d.up, 0);
  const lostT = current?.cancellations ?? data.reduce((s, d) => s - d.down, 0);
  const net = newT - lostT;
  const any = data.some((d) => d.up !== 0 || d.down !== 0);
  // Petits nombres : graduations entières serrées (1 abonné ne doit pas monter à 4).
  const lo = Math.min(0, ...data.map((d) => d.down));
  const hi = Math.max(1, ...data.map((d) => d.up));
  const ticks = hi - lo <= 6 ? Array.from({ length: hi - lo + 1 }, (_, i) => lo + i) : undefined;
  const tick = (k: string) => (gran === 'month' ? fmtMonth(k) : gran === 'week' ? fmtWeekTick(bucketRange(k, gran).start) : fmtDay(k));

  return (
    <Panel view={view} className="p-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight inline-flex items-center gap-1.5">
            <Repeat className="h-4 w-4 text-muted-foreground" /> Mouvements d&apos;abonnés
            <HoverTip text="Nouveaux abonnés payants (après un essai ou directement) et abonnés perdus (résiliations), jour par jour. Source : rapports d'événements d'abonnement d'Apple." align="start">
              <Info className="h-3.5 w-3.5 text-muted-foreground/50 cursor-help" aria-hidden />
            </HoverTip>
          </h2>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-[26px] leading-8 font-semibold tracking-tight tabular-nums">{net > 0 ? '+' : ''}{fmtInt(net)}</span>
            <span className="text-[13px] text-muted-foreground">abonné{Math.abs(net) > 1 ? 's' : ''} payant{Math.abs(net) > 1 ? 's' : ''} net{Math.abs(net) > 1 ? 's' : ''}, {caption}</span>
          </div>
        </div>
      </div>

      <div className={any ? 'h-[220px] mt-3 -ml-2' : 'mt-3 py-6 rounded-lg border border-dashed border-border'}>
        {any ? (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} stackOffset="sign" margin={{ top: 8, right: 24, left: 4, bottom: 0 }} barCategoryGap={data.length > 40 ? 1 : '25%'}>
              <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
              <XAxis dataKey="key" tickFormatter={tick} interval={tickInterval(data.length, narrow ? 4 : 8)} tickMargin={8} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
              <YAxis width={40} allowDecimals={false} ticks={ticks} domain={ticks ? [lo, hi] : undefined} tickFormatter={(v: number) => fmtInt(Math.abs(v))} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
              <ReferenceLine y={0} stroke="hsl(var(--muted-foreground) / 0.4)" />
              <Tooltip cursor={{ fill: 'hsl(var(--accent))' }} content={<MoveTip gran={gran} />} />
              <Bar dataKey="up" stackId="m" fill={FUNNEL_COLOR.payers} radius={[3, 3, 0, 0]} isAnimationActive={false}>
                {data.map((d) => <Cell key={d.key} fillOpacity={d.partial ? 0.45 : 1} />)}
              </Bar>
              <Bar dataKey="down" stackId="m" fill={LOST} radius={[0, 0, 3, 3]} isAnimationActive={false}>
                {data.map((d) => <Cell key={d.key} fillOpacity={d.partial ? 0.45 : 1} />)}
              </Bar>
              <Line type="linear" dataKey="net" stroke="hsl(var(--muted-foreground))" strokeWidth={1.5} dot={false} isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer>
        ) : (
          <p className="px-4 text-center text-[13px] text-muted-foreground">Aucun nouvel abonné ni abonné perdu sur la période.</p>
        )}
      </div>

      {any && <div className="mt-3 flex items-center justify-center gap-5 flex-wrap text-[12px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: FUNNEL_COLOR.payers }} />Nouveaux payants <b className="font-medium text-foreground tabular-nums">{fmtInt(newT)}</b></span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: LOST }} />Perdus <b className="font-medium text-foreground tabular-nums">{fmtInt(lostT)}</b></span>
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 bg-muted-foreground" />Solde net <b className="font-medium text-foreground tabular-nums">{net > 0 ? '+' : ''}{fmtInt(net)}</b></span>
      </div>}
      {current && (
        <p className="mt-3 pt-3 border-t border-border/60 text-[11px] text-muted-foreground leading-relaxed">
          Sur la période : {fmtInt(current.trialsStarted)} essai{current.trialsStarted > 1 ? 's' : ''} commencé{current.trialsStarted > 1 ? 's' : ''}, {fmtInt(current.trialConversions)} converti{current.trialConversions > 1 ? 's' : ''}
          {current.trialConversionRate != null ? ` (${fmtPct(current.trialConversionRate)})` : ''}, {fmtInt(current.renewals)} renouvellement{current.renewals > 1 ? 's' : ''}
          , {fmtInt(current.billingIssues)} problème{current.billingIssues > 1 ? 's' : ''} de paiement, {fmtInt(current.refunds)} remboursement{current.refunds > 1 ? 's' : ''}
          {current.offerCodes > 0 ? `, ${fmtInt(current.offerCodes)} code${current.offerCodes > 1 ? 's' : ''} d'offre utilisé${current.offerCodes > 1 ? 's' : ''}` : ''}.
        </p>
      )}
    </Panel>
  );
}

function MoveTip({ active, payload, gran }: { active?: boolean; payload?: { payload: { key: string; start: string; end: string; up: number; down: number; net: number; partial: boolean } }[]; gran: Gran }) {
  if (!active || !payload?.length) return null;
  const r = payload[0].payload;
  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 text-[12px] shadow-lg min-w-[170px]">
      <p className="font-medium">{gran === 'month' ? fmtMonthFull(r.key) : gran === 'week' ? `Semaine du ${fmtRange(r.start, r.end)}` : fmtRange(r.start, r.end)}{r.partial ? ' · incomplet' : ''}</p>
      <p className="mt-1 flex justify-between gap-4"><span className="text-muted-foreground">Nouveaux payants</span><span className="tabular-nums">{fmtInt(r.up)}</span></p>
      <p className="flex justify-between gap-4"><span className="text-muted-foreground">Perdus</span><span className="tabular-nums">{fmtInt(-r.down)}</span></p>
      <p className="flex justify-between gap-4"><span className="text-muted-foreground">Solde net</span><span className="tabular-nums font-medium">{r.net > 0 ? '+' : ''}{fmtInt(r.net)}</span></p>
    </div>
  );
}
