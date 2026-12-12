'use client';

// Analytics : ventes, abonnements et acquisition d'une app, sur UNE période commune.
//
// D'où vient chaque morceau (règle : on copie les meilleurs, avec la charte d'Appolyn) :
// - en-tête + pastilles de filtres + Personnaliser : Stripe « Your overview » ;
//   préréglages, défaut à 28 jours et horloge de fraîcheur : RevenueCat ;
// - cartes : RevenueCat Overview (+ variation Stripe, clic = onglet Appfigures) ;
// - graphique principal + tableau « Données » : RevenueCat Charts v3 ;
// - entonnoir en barres : Mixpanel Funnels, hachures de cohorte incomplète RevenueCat ;
// - pays : Appfigures ; produits : rapports de ventes d'Apple, colonnes Appfigures ;
// - mouvements d'abonnés : RevenueCat « Active Subscriptions Movement » ;
// - chargement : squelettes à la forme du contenu (Stripe), chiffres d'avant grisés.
//
// Une seule période pour tout : les abonnements, les essais et les impressions se
// calculent sur les dates renvoyées par les ventes (voir use-analytics-data).

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  CalendarDays, Download, Euro, Eye, Hourglass, Lock, MousePointerClick, Percent, Repeat, UserMinus, UserPlus,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useDashboard } from '@/lib/app-context';
import { EmptyState } from '@/components/dashboard/shell';
import { buildCsv } from '@/lib/analytics-summary';
import { AnalyticsHeader, FilterBar } from '@/components/analytics/filter-bar';
import { KpiCard, type KpiCardProps } from '@/components/analytics/kpi-cards';
import { MainChart, type ChartMetric } from '@/components/analytics/main-chart';
import { FunnelBars, type FunnelStep } from '@/components/analytics/funnel-bars';
import { CountriesCard, ProductsCard } from '@/components/analytics/breakdowns';
import { SubscriptionMovements } from '@/components/analytics/subscription-movements';
import { SdkBlocks } from '@/components/analytics/sdk-blocks';
import { CustomizeButton, useLayout, type Layout } from '@/components/analytics/customize';
import { deltaInfo, type DeltaInfo } from '@/components/analytics/ui';
import { buildSeries, METRIC_COLOR, type MetricId } from '@/components/analytics/series';
import {
  type PeriodState, parseSearch, toSearch, effectiveCompare, effectiveGran, spanOf, addDays, todayUtc,
} from '@/components/analytics/period';
import { useAnalyticsData, viewOf, type View, type SubsData } from '@/components/analytics/use-analytics-data';
import {
  fmtCompact, fmtDay, fmtDayAuto, fmtInt, fmtMoney, fmtMoneyAxis, fmtPct, fmtRange, productTypeLabel, countryName,
} from '@/components/analytics/format';

type CardId = MetricId | 'mrr' | 'arr' | 'activeSubscribers' | 'activeTrials';
const CHART_METRICS: MetricId[] = ['revenue', 'downloads', 'conversion', 'impressions', 'pageViews', 'trials', 'newSubs', 'cancellations'];

const CARD_DEFS: { id: CardId; label: string; group: string }[] = [
  { id: 'revenue', label: 'Revenu', group: 'Sur la période' },
  { id: 'downloads', label: 'Téléchargements', group: 'Sur la période' },
  { id: 'conversion', label: 'Conversion de la fiche', group: 'Sur la période' },
  { id: 'impressions', label: 'Impressions', group: 'Sur la période' },
  { id: 'pageViews', label: 'Vues de la fiche', group: 'Sur la période' },
  { id: 'trials', label: 'Essais commencés', group: 'Sur la période' },
  { id: 'newSubs', label: 'Nouveaux abonnés payants', group: 'Sur la période' },
  { id: 'cancellations', label: 'Résiliations', group: 'Sur la période' },
  { id: 'mrr', label: 'MRR', group: 'Photo à la fin de la période' },
  { id: 'activeSubscribers', label: 'Abonnés payants', group: 'Photo à la fin de la période' },
  { id: 'activeTrials', label: 'Essais en cours', group: 'Photo à la fin de la période' },
  { id: 'arr', label: 'ARR', group: 'Photo à la fin de la période' },
];
const BLOCK_DEFS = [
  { id: 'chart', label: 'Graphique principal' },
  { id: 'funnel', label: 'Entonnoir de conversion' },
  { id: 'countries', label: 'Pays' },
  { id: 'products', label: 'Produits' },
  { id: 'movements', label: "Mouvements d'abonnés" },
];
const DEFAULT_LAYOUT: Layout = {
  cards: ['revenue', 'downloads', 'conversion', 'mrr', 'activeSubscribers', 'activeTrials'],
  blocks: BLOCK_DEFS.map((b) => b.id),
};
const KNOWN = { cards: CARD_DEFS.map((c) => c.id as string), blocks: BLOCK_DEFS.map((b) => b.id) };
const SNAPSHOTS: CardId[] = ['mrr', 'arr', 'activeSubscribers', 'activeTrials'];

// Pire état d'affichage de plusieurs sources (une erreur ou un squelette l'emporte).
const worst = (...vs: View[]): View => {
  for (const k of ['error', 'skeleton', 'stale', 'refreshing'] as View[]) if (vs.includes(k)) return k;
  return 'ready';
};

function periodPhrase(state: PeriodState, p: { from: string; to: string } | null): string {
  if (!p) return '';
  switch (state.preset) {
    case 'hier': return `le ${fmtDayAuto(p.to)}`;
    case '7j': return 'sur 7 jours';
    case '28j': return 'sur 28 jours';
    case '90j': return 'sur 90 jours';
    case '12m': return 'sur 12 mois';
    case 'mois': return 'ce mois-ci';
    case 'annee': return 'cette année';
    case 'debut': return 'depuis le début';
    default: return `du ${fmtDayAuto(p.from)} au ${fmtDayAuto(p.to)}`;
  }
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function AnalyticsPage() {
  const { selectedApp, loadingApps } = useDashboard();
  // Pendant que la liste des apps charge, on reprend l'app retenue (même clé que le
  // sélecteur) pour montrer tout de suite les derniers chiffres en cache.
  const [savedAsc, setSavedAsc] = useState('');
  useEffect(() => {
    try {
      const id = localStorage.getItem('appolyn.selectedAppId');
      const a = id ? localStorage.getItem(`appolyn.analytics.asc:${id}`) : null;
      if (a) setSavedAsc(a);
    } catch { /* stockage indisponible */ }
  }, []);
  useEffect(() => {
    if (!selectedApp?.id || !selectedApp.asc_app_id) return;
    try { localStorage.setItem(`appolyn.analytics.asc:${selectedApp.id}`, selectedApp.asc_app_id); } catch { /* idem */ }
  }, [selectedApp?.id, selectedApp?.asc_app_id]);
  const ascAppId = selectedApp ? selectedApp.asc_app_id ?? '' : loadingApps ? savedAsc : '';
  const search = useSearchParams();
  const [state, setState] = useState<PeriodState>(() => parseSearch(search?.toString() ?? ''));
  const [hasCreds, setHasCreds] = useState<boolean | null>(null);
  const [metric, setMetric] = useState<MetricId>('revenue');
  const [layout, saveLayout] = useLayout(DEFAULT_LAYOUT, KNOWN);

  // La période vit dans l'URL : un rechargement ou un lien partagé la garde.
  useEffect(() => {
    const qs = toSearch(state);
    if (window.location.search.slice(1) !== qs) window.history.replaceState(window.history.state, '', `${window.location.pathname}?${qs}`);
  }, [state]);

  useEffect(() => {
    supabase.from('asc_credentials').select('id').maybeSingle().then(({ data }) => setHasCreds(!!data));
  }, []);

  const data = useAnalyticsData(state, ascAppId, hasCreds !== false && !!selectedApp);
  const S = data.sales.data;
  const sub = data.subs.data;
  const A = data.aa.data?.status === 'ready' ? data.aa.data : null;
  const aaPending = data.aa.data && data.aa.data.status !== 'ready';
  const prevS = data.prevSales.data;
  const prevA = data.prevAA.data?.status === 'ready' ? data.prevAA.data : null;
  const cmp = effectiveCompare(state);
  const cmpLabel = cmp === 'an' ? "l'an dernier" : 'période précédente';

  const salesView = viewOf(data.sales);
  const subsView = viewOf(data.subs);
  const aaView = viewOf(data.aa);

  // Période affichée : celle des données de ventes (pendant un changement, on garde
  // l'ancien graphique en grisé plutôt qu'un graphique vide).
  const period = S ? { from: S.from, to: S.to } : data.period;
  const phrase = periodPhrase(state, data.period ?? period);
  // Un seul jour : « Le 10 déc. » suffit (pas « Le 10 déc. · 10 déc. »).
  // Période personnalisée : la phrase porte déjà les dates (« Du 11 nov. au 10 déc. »).
  const withRange = (p: { from: string; to: string }) => (p.from === p.to || state.preset === 'perso' ? cap(phrase) : `${cap(phrase)} · ${fmtRange(p.from, p.to)}`);
  const caption = period ? withRange(period) : '';
  const gran = S ? effectiveGran(S.granularity, state.par) : 'day';

  const buckets = useMemo(
    () => (period ? buildSeries({ from: period.from, to: period.to, gran, sales: S, aa: A, subs: sub }) : []),
    [period?.from, period?.to, gran, S, A, sub], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const prevBuckets = useMemo(
    () => (cmp !== 'aucun' && prevS ? buildSeries({ from: prevS.from, to: prevS.to, gran, sales: prevS, aa: prevA, subs: null }) : null),
    [cmp, prevS, prevA, gran],
  );

  // ── App Analytics : couverture des impressions sur la période ──────────────
  const span = period ? spanOf(period.from, period.to) : 0;
  const aaCovered = A ? A.covered : 0;
  const aaFull = !!A && aaCovered >= span;
  const aaPartial = !!A && aaCovered > 0 && aaCovered < span;
  // Fenêtre = jours réellement publiés par Apple : le trou peut être au début
  // (impressions fournies depuis peu) ou à la fin (dernier jour pas encore publié).
  const aaDays = aaPartial && period ? Object.keys(A!.byDay ?? {}).filter((d) => d >= period.from && d <= period.to).sort() : [];
  const coverageWin = aaPartial && aaDays.length ? { from: aaDays[0], to: aaDays[aaDays.length - 1] } : null;
  const covStartCut = !!coverageWin && !!period && coverageWin.from > period.from;
  const covEndCut = !!coverageWin && !!period && coverageWin.to < period.to;
  const covEndDay = covEndCut ? (addDays(coverageWin!.to, 1) === period!.to ? `du ${fmtDayAuto(period!.to)}` : `après le ${fmtDayAuto(coverageWin!.to)}`) : '';
  const covWhy = !coverageWin || !period
    ? ''
    : covStartCut && covEndCut
      ? `Apple ne fournit les impressions que depuis le ${fmtDayAuto(coverageWin.from)} et n’a pas encore publié celles ${covEndDay}`
      : covStartCut
        ? `Apple ne fournit les impressions que depuis le ${fmtDayAuto(coverageWin.from)}`
        : covEndCut
          ? `Apple n’a pas encore publié les impressions ${covEndDay}`
          : `${spanOf(period.from, period.to) - aaCovered} jour(s) sans impressions publiées par Apple`;
  const covNoteAA = !aaPartial || !coverageWin
    ? undefined
    : covStartCut && !covEndCut
      ? `Depuis le ${fmtDayAuto(coverageWin.from)} (début des données Apple)`
      : `Du ${fmtDayAuto(coverageWin.from)} au ${fmtDayAuto(coverageWin.to)} (jours publiés par Apple)`;
  const covS = data.coverage.data && coverageWin && data.coverage.data.from === coverageWin.from && data.coverage.data.to === coverageWin.to ? data.coverage.data : null;
  const aaMissingText = !A
    ? (aaPending ? 'Apple prépare tes rapports d’impressions (24 à 48 h)' : 'Indisponible')
    : A.firstAvailable && period && period.to < A.firstAvailable
      ? `Apple ne fournit les impressions que depuis le ${fmtDayAuto(A.firstAvailable)}`
      : 'Pas encore publié par Apple';
  const convDownloads = aaFull ? S?.totalDownloads ?? null : aaPartial ? covS?.totalDownloads ?? null : null;
  const conversion = A && aaCovered > 0 && convDownloads != null && A.impressions > 0 ? (convDownloads / A.impressions) * 100 : null;
  const prevSpan = data.prevPeriod ? spanOf(data.prevPeriod.from, data.prevPeriod.to) : 0;
  const prevAAFull = !!prevA && prevA.covered >= prevSpan && prevSpan > 0;
  const prevConversion = prevAAFull && prevS && prevA!.impressions > 0 ? (prevS.totalDownloads / prevA!.impressions) * 100 : null;
  const aaNoCompare = cmp !== 'aucun' && A && !prevAAFull && data.prevAA.data && !data.prevAA.loading
    ? `Pas de comparaison : impressions fournies depuis le ${A.firstAvailable ? fmtDayAuto(A.firstAvailable) : '—'}`
    : undefined;
  // Couverture partielle : tant que les téléchargements des jours couverts ne sont pas
  // là, la conversion et l'entonnoir restent en chargement (jamais un faux « — »).
  const covView: View = !aaPartial ? 'ready' : covS ? viewOf(data.coverage) : data.coverage.error && !data.coverage.loading ? 'error' : 'skeleton';
  const convView = worst(salesView, aaView, covView);

  // ── Abonnements : photo à la fin de la période, deltas vs la photo d'avant ─
  const subsCmp = cmp === 'prec' && !!sub;
  const subsNote = cmp === 'an' && sub ? 'Comparaison annuelle indisponible pour les abonnements' : undefined;
  const snapLabel = sub ? `au ${fmtDayAuto(addDays(sub.from, -1))}` : '';

  // ── définitions des métriques (cartes + graphique) ──────────────────────────
  const fxHint = S?.fx ? ` Montants convertis en euros au taux du jour (${S.fx.source}, ${fmtDay(S.fx.date)}) : c'est une estimation, Apple applique son propre taux au moment du paiement.` : '';
  type Def = { label: string; hint: string; icon: KpiCardProps['icon']; value: number | null; fmt: (n: number) => string; axisFmt: (n: number) => string; delta: DeltaInfo; note?: string; view: View; unit: string };
  const sDelta = (cur: number | null | undefined, prev: number | null | undefined, fmt: (n: number) => string, lower = false) =>
    subsCmp ? deltaInfo(cur ?? null, prev, fmt, cmpLabel, lower) : null;

  const defs: Record<MetricId, Def> = {
    revenue: {
      label: 'Revenu', icon: Euro, value: S ? S.totalRevenue : null, fmt: fmtMoney, axisFmt: fmtMoneyAxis, view: salesView, unit: 'de revenu',
      hint: `Ce que tu touches (proceeds), après la commission d'Apple, sur la période.${fxHint}`,
      delta: S?.previous && cmp !== 'aucun' ? deltaInfo(S.totalRevenue, S.previous.revenue, fmtMoney, cmpLabel) : null,
    },
    downloads: {
      label: 'Téléchargements', icon: Download, value: S ? S.totalDownloads : null, fmt: fmtInt, axisFmt: fmtCompact, view: salesView, unit: 'téléchargements',
      hint: 'Premières installations de la période (rapports de ventes d’Apple). Les mises à jour et retéléchargements ne comptent pas.',
      delta: S?.previous && cmp !== 'aucun' ? deltaInfo(S.totalDownloads, S.previous.downloads, fmtInt, cmpLabel) : null,
    },
    conversion: {
      label: 'Conversion de la fiche', icon: Percent, value: conversion, fmt: (n) => fmtPct(n), axisFmt: (n) => fmtPct(n), view: conversion == null && A && aaCovered === 0 ? salesView : convView, unit: 'de conversion de la fiche',
      hint: 'Téléchargements ÷ impressions de ta fiche sur l’App Store (définition d’Apple). Appolyn lit les impressions totales, pas uniques : le taux est donc un peu plus bas que celui d’App Store Connect.',
      delta: cmp !== 'aucun' && prevConversion != null ? deltaInfo(conversion, prevConversion, (n) => fmtPct(n), cmpLabel) : null,
      note: conversion == null ? aaMissingText : aaPartial && coverageWin ? `Calculée du ${fmtDayAuto(coverageWin.from)} au ${fmtDayAuto(coverageWin.to)} (impressions disponibles)` : aaNoCompare,
    },
    impressions: {
      label: 'Impressions', icon: Eye, value: A && aaCovered > 0 ? A.impressions : null, fmt: fmtInt, axisFmt: fmtCompact, view: aaView, unit: 'impressions',
      hint: 'Nombre de fois où ta fiche est apparue sur l’App Store (recherche, pages, navigation). Rapports App Analytics d’Apple, impressions totales.',
      delta: cmp !== 'aucun' && prevAAFull && A ? deltaInfo(A.impressions, prevA!.impressions, fmtInt, cmpLabel) : null,
      note: A && aaCovered === 0 ? aaMissingText : covNoteAA ?? aaNoCompare,
    },
    pageViews: {
      label: 'Vues de la fiche', icon: MousePointerClick, value: A && aaCovered > 0 ? A.pageViews : null, fmt: fmtInt, axisFmt: fmtCompact, view: aaView, unit: 'vues de la fiche',
      hint: 'Visites de ta page produit sur l’App Store. Rapports App Analytics d’Apple.',
      delta: cmp !== 'aucun' && prevAAFull && A ? deltaInfo(A.pageViews, prevA!.pageViews, fmtInt, cmpLabel) : null,
      note: A && aaCovered === 0 ? aaMissingText : covNoteAA ?? aaNoCompare,
    },
    trials: {
      label: 'Essais commencés', icon: Hourglass, value: sub ? sub.current.trialsStarted : null, fmt: fmtInt, axisFmt: fmtCompact, view: subsView, unit: 'essais commencés',
      hint: 'Essais gratuits démarrés sur la période (rapports d’événements d’abonnement d’Apple).',
      delta: sDelta(sub?.current.trialsStarted, sub?.previous.trialsStarted, fmtInt), note: subsNote,
    },
    newSubs: {
      label: 'Nouveaux abonnés payants', icon: UserPlus, value: sub ? sub.current.newSubscribers : null, fmt: fmtInt, axisFmt: fmtCompact, view: subsView, unit: 'nouveaux abonnés payants',
      hint: 'Personnes qui ont commencé à payer sur la période, après un essai ou directement.',
      delta: sDelta(sub?.current.newSubscribers, sub?.previous.newSubscribers, fmtInt), note: subsNote,
    },
    cancellations: {
      label: 'Résiliations', icon: UserMinus, value: sub ? sub.current.cancellations : null, fmt: fmtInt, axisFmt: fmtCompact, view: subsView, unit: 'résiliations',
      hint: 'Abonnés payants qui ont résilié sur la période. Une hausse est une mauvaise nouvelle : elle s’affiche en rouge.',
      delta: sDelta(sub?.current.cancellations, sub?.previous.cancellations, fmtInt, true), note: subsNote,
    },
  };

  // Photo de fin de période pas encore publiée par Apple (ex. « Hier » au petit matin) :
  // on montre la dernière photo publiée, celle de la veille du début, et on le dit.
  // Jamais les 0 que renvoie le serveur dans ce cas.
  const snapMissing = !!sub && !sub.snapshotDate;
  const snap = sub ? (snapMissing ? sub.previous : sub.current) : null;
  const snapSub = !sub ? '' : snapMissing ? `Au ${fmtDayAuto(addDays(sub.from, -1))}, dernière photo publiée` : `Au ${fmtDayAuto(sub.snapshotDate!)}`;
  const snapNote = snapMissing && sub ? `La photo du ${fmtDayAuto(sub.to)} n'est pas encore publiée par Apple.` : subsNote;
  const snapDelta = (cur: number | null | undefined, prev: number | null | undefined, fmt: (n: number) => string) =>
    snapMissing ? null : sDelta(cur, prev, fmt);
  const snapDefs: Record<'mrr' | 'arr' | 'activeSubscribers' | 'activeTrials', Omit<Def, 'axisFmt' | 'unit'>> = {
    mrr: {
      label: 'MRR', icon: Repeat, value: snap ? snap.mrr : null, fmt: fmtMoney, view: subsView, note: snapNote,
      hint: `Revenu mensuel récurrent : tes abonnements en cours ramenés à un mois (un annuel compte pour 1/12).${fxHint}`,
      delta: snapDelta(sub?.current.mrr, sub?.previous.mrr, fmtMoney),
    },
    arr: {
      label: 'ARR', icon: Repeat, value: snap ? snap.arr : null, fmt: fmtMoney, view: subsView, note: snapNote,
      hint: 'Revenu annuel récurrent : le MRR multiplié par 12.',
      delta: snapDelta(sub?.current.arr, sub?.previous.arr, fmtMoney),
    },
    activeSubscribers: {
      label: 'Abonnés payants', icon: CalendarDays, value: snap ? snap.activeSubscribers : null, fmt: fmtInt, view: subsView, note: snapNote,
      hint: 'Abonnements payants en cours à la fin de la période, essais exclus (rapport d’abonnements d’Apple).',
      delta: snapDelta(sub?.current.activeSubscribers, sub?.previous.activeSubscribers, fmtInt),
    },
    activeTrials: {
      label: 'Essais en cours', icon: Hourglass, value: snap ? snap.activeTrials : null, fmt: fmtInt, view: subsView, note: snapNote,
      hint: 'Essais gratuits en cours à la fin de la période (rapport d’abonnements d’Apple).',
      delta: snapDelta(sub?.current.activeTrials, sub?.previous.activeTrials, fmtInt),
    },
  };
  // Pour les photos, la comparaison se fait avec la photo de la veille du début.
  for (const k of Object.keys(snapDefs) as (keyof typeof snapDefs)[]) {
    const d = snapDefs[k].delta;
    if (d) snapDefs[k].delta = { ...d, text: d.text.replace(cmpLabel, snapLabel) };
  }

  const cardProps = (id: CardId): KpiCardProps => {
    if ((SNAPSHOTS as string[]).includes(id)) {
      const d = snapDefs[id as keyof typeof snapDefs];
      return {
        id, label: d.label, hint: d.hint, icon: d.icon, value: d.value == null ? null : d.fmt(d.value),
        sub: snapSub, delta: d.delta, note: d.note, spark: null,
        view: d.view === 'skeleton' && d.value != null ? 'refreshing' : d.view,
      };
    }
    const m = id as MetricId;
    const d = defs[m];
    const values = buckets.map((b) => b[m]);
    return {
      id, label: d.label, hint: d.hint, icon: d.icon, value: d.value == null ? (d.note && d.view !== 'skeleton' ? '—' : null) : d.fmt(d.value),
      sub: cap(phrase), delta: d.delta, note: d.note,
      spark: { values, partial: buckets.map((b) => b.partial), color: METRIC_COLOR[m] },
      view: d.view, active: metric === m, onSelect: () => setMetric(m),
    };
  };

  const visibleCards = CARD_DEFS.filter((c) => layout.cards.includes(c.id));
  const periodCards = visibleCards.filter((c) => !(SNAPSHOTS as string[]).includes(c.id));
  const snapCards = visibleCards.filter((c) => (SNAPSHOTS as string[]).includes(c.id));
  const show = (b: string) => layout.blocks.includes(b);

  const md = defs[metric];
  const chartMetric: ChartMetric = {
    id: metric, label: md.label, hint: md.hint, fmt: md.fmt, axisFmt: md.axisFmt,
    total: md.value == null ? null : md.fmt(md.value), totalCaption: `${md.unit} ${phrase}`,
    delta: md.delta, note: md.note, view: md.view,
  };
  const chartPrev = ['trials', 'newSubs', 'cancellations'].includes(metric) ? null : prevBuckets;
  const chartFootnote = ['impressions', 'pageViews', 'conversion'].includes(metric) && aaPartial && covWhy
    ? `${covWhy} : les jours concernés n’ont pas de point.`
    : metric === 'revenue' && S?.unconverted?.length
      ? `Ventes en ${S.unconverted.join(', ')} non comptées : taux de change indisponible.`
      : undefined;

  // ── entonnoir : même fenêtre pour toutes les étapes ─────────────────────────
  const funnelWin = aaPartial && coverageWin ? coverageWin : period;
  const sumSub = (s: SubsData | null, f: 'trials' | 'newPaid', w: { from: string; to: string } | null) =>
    s && w ? Object.entries(s.byDay ?? {}).reduce((acc, [d, v]) => (d >= w.from && d <= w.to ? acc + v[f] : acc), 0) : null;
  const fTrials = sub ? (aaPartial ? sumSub(sub, 'trials', funnelWin) : sub.current.trialsStarted) : null;
  const fPaid = sub ? (aaPartial ? sumSub(sub, 'newPaid', funnelWin) : sub.current.newSubscribers) : null;
  const sevenAgo = addDays(todayUtc(), -7);
  const trialsRunning = !!sub && !!funnelWin && Object.entries(sub.byDay ?? {}).some(([d, v]) => v.trials > 0 && d >= sevenAgo && d >= funnelWin.from && d <= funnelWin.to);
  const funnelSteps: FunnelStep[] = [
    { key: 'impressions', label: 'Impressions', value: A && aaCovered > 0 ? A.impressions : null, missing: aaMissingText, hint: 'Fois où ta fiche est apparue sur l’App Store (App Analytics, impressions totales).' },
    { key: 'pageViews', label: 'Vues de la fiche', value: A && aaCovered > 0 ? A.pageViews : null, missing: aaMissingText, hint: 'Visites de ta page produit (App Analytics).' },
    { key: 'downloads', label: 'Téléchargements', value: aaPartial ? covS?.totalDownloads ?? null : S?.totalDownloads ?? null, missing: 'Indisponible', hint: 'Premières installations (rapports de ventes d’Apple), sur les mêmes jours.' },
    { key: 'trials', label: 'Essais', value: fTrials, missing: 'Indisponible', hint: 'Essais gratuits commencés (événements d’abonnement d’Apple), sur les mêmes jours.' },
    {
      key: 'payers', label: 'Payants', value: fPaid, missing: 'Indisponible', hint: 'Nouveaux abonnés payants, après un essai ou directement, sur les mêmes jours.',
      hatched: trialsRunning ? 'Des essais de cette période sont encore en cours : certains peuvent encore devenir payants.' : null,
    },
  ];
  const funnelView = worst(salesView, subsView, aaView, covView);
  const funnelCaption = funnelWin
    ? aaPartial
      ? `Du ${fmtDayAuto(funnelWin.from)} au ${fmtDayAuto(funnelWin.to)} : ${covWhy}`
      : withRange(funnelWin)
    : '';

  // ── export CSV ──────────────────────────────────────────────────────────────
  const exportCsv = () => {
    if (!S || !period) return;
    const pct3 = (v: number | null) => (v == null ? null : v.toFixed(3).replace('.', ','));
    const csv = buildCsv([
      {
        title: `Analytics ${selectedApp?.name ?? ''}, ${fmtRange(period.from, period.to)} (montants en euros, convertis au taux du jour)`,
        header: ['Période', 'Début', 'Fin', 'Revenu (€)', 'Téléchargements', 'Impressions', 'Vues de la fiche', 'Conversion de la fiche (%)', 'Essais commencés', 'Nouveaux abonnés payants', 'Résiliations', 'Incomplet'],
        rows: buckets.map((b) => [b.key, b.start, b.end, b.revenue, b.downloads, b.impressions, b.pageViews, pct3(b.conversion), b.trials, b.newSubs, b.cancellations, b.partial ? 'oui' : '']),
      },
      { title: 'Pays', header: ['Pays', 'Code', 'Téléchargements', 'Revenu (€)'], rows: (S.byCountry ?? []).map((c) => [countryName(c.code), c.code, c.downloads, c.revenue]) },
      { title: 'Produits', header: ['Produit', 'SKU', 'Type', 'Transactions payantes', 'Unités', 'Revenu (€)'], rows: (S.byProduct ?? []).map((p) => [p.title, p.sku, productTypeLabel(p.type, `${p.sku} ${p.title}`), p.paidUnits, p.units, p.revenue]) },
      { title: 'Devises', header: ['Devise', 'Unités', 'Montant (devise)', 'Taux', 'Revenu (€)'], rows: (S.byCurrency ?? []).map((c) => [c.currency, c.units, c.proceeds, c.rate, c.revenue]) },
    ]);
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = `appolyn-analytics-${period.from}-${period.to}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (hasCreds === false) {
    return (
      <div className="p-4 md:p-8">
        <h1 className="text-2xl font-semibold tracking-tight mb-6">Analytics</h1>
        <EmptyState
          icon={Lock}
          title="Connecte App Store Connect"
          description="Ajoute ta clé API et ton numéro de vendeur dans les réglages pour charger tes vraies ventes, revenus et abonnements. Aucune donnée n'est inventée."
          action={<a href="/app/settings" className="text-sm text-primary hover:underline">Aller aux réglages</a>}
        />
      </div>
    );
  }

  const salesError = data.sales.error && !S ? data.sales.error : null;

  return (
    <div className="p-4 md:p-8">
      <AnalyticsHeader dataThrough={S?.dataThrough ?? S?.to ?? null} fetchedAt={data.fetchedAt ?? data.sales.at} />
      <FilterBar
        state={state}
        onChange={setState}
        serverGran={S?.granularity ?? null}
        period={data.period}
        onExport={exportCsv}
        canExport={!!S}
        customize={
          <CustomizeButton
            layout={layout} onApply={saveLayout} defaults={DEFAULT_LAYOUT}
            cards={CARD_DEFS.map((c) => ({ id: c.id, label: c.label, group: c.group }))} blocks={BLOCK_DEFS}
          />
        }
      />

      {salesError && (
        <div className="mb-4 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-[13px] text-destructive">{salesError}</div>
      )}

      <div className="space-y-3">
        {periodCards.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {periodCards.map((c) => <KpiCard key={c.id} {...cardProps(c.id)} />)}
          </div>
        )}
        {snapCards.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {snapCards.map((c) => <KpiCard key={c.id} {...cardProps(c.id)} />)}
          </div>
        )}

        {show('chart') && (
          <MainChart
            metric={chartMetric}
            metrics={CHART_METRICS.map((id) => ({ id, label: defs[id].label }))}
            onMetric={setMetric}
            buckets={buckets}
            prevBuckets={chartPrev}
            gran={gran}
            period={period}
            prevPeriod={chartPrev && prevS ? { from: prevS.from, to: prevS.to } : null}
            onExport={exportCsv}
            footnote={chartFootnote}
          />
        )}

        {show('funnel') && (
          <FunnelBars
            steps={funnelSteps}
            caption={funnelCaption}
            view={funnelView}
            sources="Impressions et vues de la fiche : rapports App Analytics d’Apple (impressions totales). Téléchargements : rapports de ventes d’Apple. Essais et payants : rapports d’événements d’abonnement d’Apple. Toutes les étapes comptent les événements des mêmes jours, pas le parcours d’une même personne."
          />
        )}

        {(show('countries') || show('products')) && (
          <div className={`grid grid-cols-1 gap-3 items-stretch ${show('countries') && show('products') ? 'lg:grid-cols-2' : ''}`}>
            {show('countries') && (
              <CountriesCard
                rows={S?.byCountry ?? []}
                prevRows={cmp !== 'aucun' ? prevS?.byCountry ?? null : null}
                view={salesView}
                caption={caption}
              />
            )}
            {show('products') && <ProductsCard products={S?.byProduct ?? []} view={salesView} caption={caption} />}
          </div>
        )}

        {show('movements') && (
          <SubscriptionMovements buckets={buckets} gran={gran} current={sub?.current ?? null} view={subsView} caption={phrase} />
        )}

        <SdkBlocks appId={selectedApp?.id ?? null} />
      </div>
    </div>
  );
}
