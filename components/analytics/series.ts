// Séries alignées sur les mêmes buckets (jour, semaine ou mois) pour toutes les
// sources : rapports de ventes, App Analytics (impressions, vues) et événements
// d'abonnement d'Apple. Fonctions pures.

import { FUNNEL_COLOR } from '@/lib/funnel';
import type { SalesData, AAData, SubsData } from './use-analytics-data';
import { type Gran, buildBuckets, bucketKey, bucketRange, isPartialBucket } from './period';

export type MetricId = 'revenue' | 'downloads' | 'conversion' | 'impressions' | 'pageViews' | 'trials' | 'newSubs' | 'cancellations';

export type Bucket = {
  key: string; start: string; end: string; partial: boolean;
} & Record<MetricId, number | null>;

export const METRIC_COLOR: Record<MetricId, string> = {
  revenue: FUNNEL_COLOR.payers,
  downloads: FUNNEL_COLOR.downloads,
  conversion: 'hsl(var(--primary))',
  impressions: FUNNEL_COLOR.impressions,
  pageViews: FUNNEL_COLOR.pageViews,
  trials: FUNNEL_COLOR.trials,
  newSubs: FUNNEL_COLOR.payers,
  cancellations: '#e11d48',
};

function salesByBucket(sales: SalesData | null, gran: Gran): Map<string, { downloads: number; revenue: number }> | null {
  if (!sales) return null;
  const m = new Map<string, { downloads: number; revenue: number }>();
  if (sales.granularity === gran) {
    for (const r of sales.rows ?? []) m.set(r.date, { downloads: r.downloads, revenue: r.revenue });
    return m;
  }
  if (sales.granularity !== 'day') return null; // une semaine ne se redécoupe pas
  for (const r of sales.rows ?? []) {
    const k = bucketKey(r.date, gran);
    const b = m.get(k) ?? { downloads: 0, revenue: 0 };
    b.downloads += r.downloads; b.revenue += r.revenue;
    m.set(k, b);
  }
  return m;
}

const covers = (aa: AAData, start: string, end: string) =>
  !!aa.firstAvailable && !!aa.lastAvailable && aa.firstAvailable <= start && aa.lastAvailable >= end;
const touches = (aa: AAData, start: string, end: string) =>
  !!aa.firstAvailable && !!aa.lastAvailable && aa.firstAvailable <= end && aa.lastAvailable >= start;

export function buildSeries(args: {
  from: string; to: string; gran: Gran;
  sales: SalesData | null; aa: AAData | null; subs: SubsData | null;
}): Bucket[] {
  const { from, to, gran, sales, aa, subs } = args;
  const keys = buildBuckets(from, to, gran);
  const sb = salesByBucket(sales, gran);
  const aaB = new Map<string, { impressions: number; pageViews: number }>();
  if (aa?.status === 'ready') {
    for (const [d, v] of Object.entries(aa.byDay ?? {})) {
      if (d < from || d > to) continue;
      const k = bucketKey(d, gran);
      const b = aaB.get(k) ?? { impressions: 0, pageViews: 0 };
      b.impressions += v.impressions; b.pageViews += v.pageViews;
      aaB.set(k, b);
    }
  }
  const subB = new Map<string, { trials: number; newSubs: number; cancellations: number }>();
  if (subs) {
    for (const [d, v] of Object.entries(subs.byDay ?? {})) {
      if (d < from || d > to) continue;
      const k = bucketKey(d, gran);
      const b = subB.get(k) ?? { trials: 0, newSubs: 0, cancellations: 0 };
      b.trials += v.trials; b.newSubs += v.newPaid; b.cancellations += v.cancellations;
      subB.set(k, b);
    }
  }
  return keys.map((key) => {
    const r = bucketRange(key, gran);
    const start = r.start < from ? from : r.start;
    const end = r.end > to ? to : r.end;
    const s = sb ? sb.get(key) ?? { downloads: 0, revenue: 0 } : null;
    const aaOk = !!aa && aa.status === 'ready' && touches(aa, start, end);
    const a = aaOk ? aaB.get(key) ?? { impressions: 0, pageViews: 0 } : null;
    // Conversion d'un bucket : seulement si Apple couvre tous ses jours (sinon on
    // diviserait des téléchargements complets par des impressions partielles).
    const fullAA = !!aa && aa.status === 'ready' && covers(aa, start, end);
    const conv = s && a && fullAA && a.impressions > 0 ? (s.downloads / a.impressions) * 100 : null;
    const sub = subs ? subB.get(key) ?? { trials: 0, newSubs: 0, cancellations: 0 } : null;
    return {
      key, start, end, partial: isPartialBucket(key, gran, from, to),
      revenue: s ? Math.round(s.revenue * 100) / 100 : null,
      downloads: s ? s.downloads : null,
      impressions: a ? a.impressions : null,
      pageViews: a ? a.pageViews : null,
      conversion: conv,
      trials: sub ? sub.trials : null,
      newSubs: sub ? sub.newSubs : null,
      cancellations: sub ? sub.cancellations : null,
    };
  });
}

// Découpe une série en segment plein + segments pointillés aux bords incomplets
// (dernier point en pointillé, RevenueCat). Renvoie trois colonnes pour recharts.
export function splitIncomplete(values: (number | null)[], partial: boolean[]): { solid: (number | null)[]; dashed: (number | null)[] } {
  const n = values.length;
  const solid = values.slice();
  const dashed: (number | null)[] = new Array(n).fill(null);
  if (n >= 2 && partial[n - 1]) {
    solid[n - 1] = null;
    dashed[n - 2] = values[n - 2]; dashed[n - 1] = values[n - 1];
  }
  if (n >= 2 && partial[0]) {
    solid[0] = null;
    dashed[0] = values[0]; dashed[1] = values[1];
  }
  return { solid, dashed };
}
