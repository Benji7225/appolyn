'use client';

// Chargement des données de la page Analytics.
//
// - Une seule période pour tout : ventes, abonnements, impressions et comparaisons
//   se calculent sur les dates renvoyées par les ventes (logique du 11/12 conservée).
// - Les requêtes partent en parallèle avec la période attendue (calculée comme le
//   serveur) ; si le serveur renvoie d'autres dates, les dépendants sont relancés.
// - Dernière réponse réelle gardée dans le navigateur (localStorage) et affichée tout
//   de suite, puis remplacée par la réponse fraîche (RevenueCat précalcule et met en
//   cache ses chiffres : la page n'attend pas Apple à chaque visite). Jamais de faux 0.

import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { ASC_PROXY_URL } from '@/lib/asc-proxy-url';
import {
  type PeriodState, salesRequest, expectedPeriod, compareWindow, effectiveCompare, spanOf,
} from './period';

const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export type SalesRow = { date: string; downloads: number; revenue: number };
export type SalesData = {
  granularity: 'day' | 'week' | 'month'; rangeDays: number; from: string; to: string; dataThrough?: string;
  rows: SalesRow[]; totalDownloads: number; totalRevenue: number;
  previous: { downloads: number; revenue: number } | null;
  byCountry: { code: string; downloads: number; revenue: number }[];
  byCurrency?: { currency: string; units: number; proceeds: number; revenue: number; rate: number }[];
  byProduct?: { sku: string; title: string; type: string; units: number; paidUnits: number; revenue: number }[];
  currency?: string; fx?: { source: string; date: string } | null; unconverted?: string[];
};
export type SubMetric = {
  activeSubscribers: number; activeTrials: number; mrr: number; arr: number;
  newSubscribers: number; trialsStarted: number; trialConversions: number; trialConversionRate: number | null;
  cancellations: number; trialCancellations: number; renewals: number; billingIssues: number;
  offerCodes: number; refunds: number; renewalRate: number | null; churnRate: number | null;
};
export type SubDay = {
  trials: number; conversions: number; newPaid: number; renewals: number; cancellations: number;
  trialCancellations: number; billingIssues: number; offerCodes: number; refunds: number;
};
export type SubsData = {
  from: string; to: string; rangeDays: number; snapshotDate: string | null;
  current: SubMetric; previous: SubMetric; byDay: Record<string, SubDay>;
};
export type AAData = {
  status: string; impressions: number; pageViews: number;
  byDay: Record<string, { impressions: number; pageViews: number }>;
  from: string; to: string; covered: number; firstAvailable?: string; lastAvailable?: string;
};

export type Slot<T> = {
  data: T | null;
  /** Clé de la requête dont viennent les données (≠ clé courante = données d'avant). */
  key: string | null;
  /** Clé de la requête en cours ou terminée pour la période affichée. */
  want: string | null;
  loading: boolean;
  error: string | null;
  at: number | null;
};
const empty = <T,>(): Slot<T> => ({ data: null, key: null, want: null, loading: false, error: null, at: null });

// ── cache navigateur ─────────────────────────────────────────────────────────
const PREFIX = 'appolyn.analytics.v1:';
const MAX_AGE = 24 * 3600 * 1000;
const mem = new Map<string, { t: number; d: unknown }>();
function cacheGet<T>(k: string): { t: number; d: T } | null {
  const m = mem.get(k);
  if (m) return m as { t: number; d: T };
  try {
    const raw = localStorage.getItem(PREFIX + k);
    if (!raw) return null;
    const v = JSON.parse(raw) as { t: number; d: T };
    if (Date.now() - v.t > MAX_AGE) return null;
    mem.set(k, v);
    return v;
  } catch { return null; }
}
function cacheSet(k: string, d: unknown) {
  const v = { t: Date.now(), d };
  mem.set(k, v);
  try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); } catch { /* quota : on garde la mémoire */ }
}

async function call<T>(action: string, body: Record<string, unknown>): Promise<T> {
  const { data: { session } } = await supabase.auth.getSession();
  const r = await fetch(`${ASC_PROXY_URL}?action=${action}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${session?.access_token}`, apikey: ANON, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({ error: `Réponse illisible (${r.status})` }));
  if ((j as { error?: string }).error) throw new Error((j as { error: string }).error);
  if (!r.ok) throw new Error(`Erreur ${r.status}`);
  return j as T;
}

export type AnalyticsData = {
  sales: Slot<SalesData>;
  subs: Slot<SubsData>;
  aa: Slot<AAData>;
  prevSales: Slot<SalesData>;
  prevAA: Slot<AAData>;
  /** Ventes limitées aux jours où Apple fournit les impressions (si couverture partielle). */
  coverage: Slot<SalesData>;
  /** Période réellement chargée (dates du serveur, sinon période attendue). */
  period: { from: string; to: string } | null;
  prevPeriod: { from: string; to: string } | null;
  fetchedAt: number | null;
};

export function useAnalyticsData(state: PeriodState, ascAppId: string, enabled: boolean): AnalyticsData {
  const [sales, setSales] = useState<Slot<SalesData>>(empty);
  const [subs, setSubs] = useState<Slot<SubsData>>(empty);
  const [aa, setAA] = useState<Slot<AAData>>(empty);
  const [prevSales, setPrevSales] = useState<Slot<SalesData>>(empty);
  const [prevAA, setPrevAA] = useState<Slot<AAData>>(empty);
  const [coverage, setCoverage] = useState<Slot<SalesData>>(empty);
  const [period, setPeriod] = useState<{ from: string; to: string } | null>(null);
  const [prevPeriod, setPrevPeriod] = useState<{ from: string; to: string } | null>(null);
  const [fetchedAt, setFetchedAt] = useState<number | null>(null);
  const gen = useRef(0);
  const lastAsc = useRef('');

  const cmp = effectiveCompare(state);

  // enabled = faux mais ascAppId connu (app retenue de la dernière visite, pendant que
  // la liste des apps charge) : on affiche le cache local tout de suite, sans réseau.
  // Stripe et RevenueCat rouvrent ainsi le tableau de bord sur les derniers chiffres.
  useEffect(() => {
    if (!enabled && !ascAppId) return;
    const net = enabled;
    if (lastAsc.current && lastAsc.current !== ascAppId) {
      // Autre app : jamais ses chiffres grisés sous le nom d'une autre.
      for (const set of [setSales, setSubs, setAA, setPrevSales, setPrevAA, setCoverage] as React.Dispatch<React.SetStateAction<Slot<never>>>[]) set(empty<never>());
      setPeriod(null); setPrevPeriod(null);
    }
    lastAsc.current = ascAppId;
    const g = ++gen.current;
    const alive = () => g === gen.current;
    const started = new Set<string>();
    // Dernière requête lancée par emplacement : une réponse plus ancienne qui arrive
    // après (fenêtre d'impressions qui a bougé dans la journée, cache puis frais) ne
    // doit jamais écraser la plus récente.
    const latest = new Map<unknown, string>();

    // Lance une requête pour un emplacement : affiche le cache tout de suite, garde
    // les anciennes données (grisées) sinon, puis remplace par la réponse fraîche.
    function run<T>(
      set: React.Dispatch<React.SetStateAction<Slot<T>>>,
      action: string,
      body: Record<string, unknown>,
      after?: (d: T) => void,
    ) {
      const k = `${action}:${JSON.stringify(body)}`;
      if (started.has(k) && latest.get(set) === k) return;
      started.add(k);
      latest.set(set, k);
      const c = cacheGet<T>(k);
      set((s) => ({
        data: c ? c.d : s.data, key: c ? k : s.key, want: k, loading: true, error: null, at: c ? c.t : s.at,
      }));
      if (c) after?.(c.d);
      if (!net) return;
      call<T>(action, body).then((d) => {
        if (!alive()) return;
        cacheSet(k, d);
        if (latest.get(set) !== k) return;
        set({ data: d, key: k, want: k, loading: false, error: null, at: Date.now() });
        setFetchedAt(Date.now());
        after?.(d);
      }).catch((e: Error) => {
        if (!alive() || latest.get(set) !== k) return;
        set((s) => ({ ...s, loading: false, error: e.message || 'Erreur', want: k }));
      });
    }
    const clear = <T,>(set: React.Dispatch<React.SetStateAction<Slot<T>>>) => set(empty<T>());

    const dependents = (p: { from: string; to: string }) => {
      run<SubsData>(setSubs, 'get-subscriptions', { from: p.from, to: p.to, ascAppId });
      run<AAData>(setAA, 'get-app-analytics', { ascAppId, from: p.from, to: p.to }, (d) => {
        // Couverture partielle (Apple ne fournit les impressions que depuis peu) :
        // la conversion se calcule sur les seuls jours couverts, téléchargements compris.
        const n = spanOf(p.from, p.to);
        // Jours réellement publiés par Apple (le trou peut être au début ou à la fin) :
        // même fenêtre que celle calculée par la page.
        const days = d.status === 'ready' && d.covered > 0 && d.covered < n
          ? Object.keys(d.byDay ?? {}).filter((x) => x >= p.from && x <= p.to).sort()
          : [];
        if (days.length) run<SalesData>(setCoverage, 'get-sales', { range: 'custom', from: days[0], to: days[days.length - 1], compare: 'none', ascAppId });
        else if (alive()) clear(setCoverage);
      });
      const w = compareWindow(p.from, p.to, cmp);
      setPrevPeriod(w);
      if (w) {
        run<SalesData>(setPrevSales, 'get-sales', { range: 'custom', from: w.from, to: w.to, compare: 'none', ascAppId });
        run<AAData>(setPrevAA, 'get-app-analytics', { ascAppId, from: w.from, to: w.to });
      } else { clear(setPrevSales); clear(setPrevAA); }
    };

    const req = salesRequest(state);
    let exp = expectedPeriod(state);
    if (!exp) {
      // « Depuis le début » : on reprend les dates de la dernière réponse connue.
      const k = `get-sales:${JSON.stringify({ ...req, ascAppId })}`;
      const c = cacheGet<SalesData>(k);
      if (c) exp = { from: c.d.from, to: c.d.to };
    }
    if (exp) { setPeriod(exp); dependents(exp); }
    run<SalesData>(setSales, 'get-sales', { ...req, ascAppId }, (d) => {
      if (!alive() || !d.from || !d.to) return;
      const p = { from: d.from, to: d.to };
      setPeriod((old) => (old && old.from === p.from && old.to === p.to ? old : p));
      if (!exp || exp.from !== p.from || exp.to !== p.to) { exp = p; dependents(p); }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ascAppId, state.preset, state.du, state.au, cmp]);

  return { sales, subs, aa, prevSales, prevAA, coverage, period, prevPeriod, fetchedAt };
}

// État d'affichage d'un emplacement : rien encore (squelette), données d'une autre
// période (grisées + barre de progression, Stripe/RevenueCat), données de cette
// période en cours de rafraîchissement (barre seule), à jour, ou en erreur.
export type View = 'skeleton' | 'stale' | 'refreshing' | 'ready' | 'error';
export function viewOf(s: Slot<unknown>): View {
  if (s.data == null) return s.error ? 'error' : 'skeleton';
  if (s.key !== s.want) return s.error ? 'error' : 'stale';
  return s.loading ? 'refreshing' : 'ready';
}
export const isBusy = (v: View) => v === 'skeleton' || v === 'stale' || v === 'refreshing';
