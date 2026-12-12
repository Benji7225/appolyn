'use client';
// Paywalls › Résultats. Copié de (étude : autopilote/specs/paywalls-utilisateurs.md §2.1) :
// - Superwall : 4 métriques de l'Overview (« Users », « Paywall Opens », « Conversions », « Converted »), bouton
//   « Production », tableaux « Paywalls » et « Placements » de l'onglet « Results » avec leurs colonnes, la barre
//   d'intervalle à 95 % et « Select paywalls to filter », « Show 4 more » ;
// - RevenueCat : rapport par produit (« Full report » segmenté par « Product »), sur les rapports quotidiens d'Apple ;
// - gardé de l'ancienne page : « En bref » (verdict à deux proportions), « Conseil IA », export CSV, comparaison avec
//   la période précédente.
import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Check, Copy, CreditCard, Download, Info, RefreshCw, Smartphone, Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useDashboard } from '@/lib/app-context';
import { EmptyState, PageHeader, SkeletonBlock, SkeletonStats } from '@/components/dashboard/shell';
import { Segmented } from '@/components/marketing/kpi';
import { SdkModal } from '@/components/dashboard/sdk-modal';
import { PaywallsNav, ProductReport, ResultsTable, pct } from '@/components/paywalls/ui';
import { udb } from '@/lib/customers/db';
import { buildResults, resultsCsv, sandboxClients, PW_EVENTS, type Results } from '@/lib/paywalls/results';
import { verdict, type PwStat } from '@/lib/paywall-stats';
import type { SdkEventRow } from '@/lib/customers/model';
import { cn } from '@/lib/utils';

const RANGES: { label: string; days: number | null }[] = [
  { label: '7 jours', days: 7 }, { label: '30 jours', days: 30 }, { label: '90 jours', days: 90 }, { label: 'Tout', days: null },
];
const btn = 'inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-border bg-card text-[12px] font-medium hover:bg-accent transition-colors disabled:opacity-50';
type Advice = { diagnosis: string; actions: string[]; prompt: string };
type Loaded = { events: SdkEventRow[]; prev: SdkEventRow[]; users: number | null; prevUsers: number | null };

async function fetchEvents(appId: string, from: string | null, to: string | null): Promise<SdkEventRow[]> {
  let q = udb.from('sdk_events').select('client_id, event, value, currency, created_at, properties').eq('app_id', appId).in('event', [...PW_EVENTS]);
  if (from) q = q.gte('created_at', from);
  if (to) q = q.lt('created_at', to);
  const { data, error } = await q.order('created_at', { ascending: false }).limit(20000);
  if (error) throw error;
  return (data ?? []) as SdkEventRow[];
}
async function countUsers(appId: string, from: string | null, to: string | null): Promise<number | null> {
  let q = udb.from('sdk_clients').select('id', { count: 'exact', head: true }).eq('app_id', appId);
  if (from) q = q.gte('last_seen', from);
  if (to) q = q.lt('first_seen', to);
  const { count, error } = await q;
  return error ? null : count ?? null;
}

export default function PaywallsResultsPage() {
  const { selectedApp } = useDashboard();
  const appId = selectedApp?.id;
  const [days, setDays] = useState<number | null>(30);
  const [env, setEnv] = useState<'production' | 'sandbox'>('production');
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState(false);
  const [reload, setReload] = useState(0);
  const [sdkOpen, setSdkOpen] = useState(false);
  const [filter, setFilter] = useState<string[]>([]);
  const [advice, setAdvice] = useState<Advice | null>(null);
  const [advLoading, setAdvLoading] = useState(false);
  const [advError, setAdvError] = useState('');
  const [copied, setCopied] = useState(false);
  useEffect(() => { setAdvice(null); setAdvError(''); setFilter([]); }, [appId]);

  useEffect(() => {
    if (!appId) return;
    let cancelled = false;
    setData(null); setError(false);
    const start = days === null ? null : new Date(Date.now() - days * 86400_000).toISOString();
    const prevStart = days === null ? null : new Date(Date.now() - 2 * days * 86400_000).toISOString();
    Promise.all([
      fetchEvents(appId, start, null),
      days === null ? Promise.resolve([]) : fetchEvents(appId, prevStart, start),
      countUsers(appId, start, null),
      days === null ? Promise.resolve(null) : countUsers(appId, prevStart, start),
    ]).then(([events, prev, users, prevUsers]) => { if (!cancelled) setData({ events, prev, users, prevUsers }); })
      .catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; };
  }, [appId, days, reload]);

  const sandbox = useMemo(() => sandboxClients([...(data?.events ?? []), ...(data?.prev ?? [])]), [data]);
  const res: Results | null = useMemo(() => (data ? buildResults(data.events, { env, sandbox }) : null), [data, env, sandbox]);
  const prevRes: Results | null = useMemo(() => (data && data.prev.length ? buildResults(data.prev, { env, sandbox }) : null), [data, env, sandbox]);
  // « Select paywalls to filter » (Superwall) : cocher des paywalls filtre les placements sur eux.
  const placementRes = useMemo(() => (data && filter.length ? buildResults(data.events, { env, sandbox, paywallFilter: (id) => filter.includes(id) }) : res), [data, env, sandbox, filter, res]);
  const hasAnyView = !!data && data.events.some((e) => e.event === 'paywall_view');

  const stats: PwStat[] = useMemo(() => (res?.paywalls ?? []).map((r) => ({
    id: r.id, viewers: r.users, buyers: r.conversions, conv: r.convRate,
    revenue: res?.currency ? r.revenue : null, currency: res?.currency ?? null, revPerViewer: res?.currency ? r.revenuePerUser : null,
  })), [res]);
  const v = verdict(stats);

  const askAdvice = async () => {
    if (!stats.length) return;
    setAdvLoading(true); setAdvError(''); setAdvice(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const r = await fetch('/api/advise-funnel', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session?.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'paywall', appName: selectedApp?.name, paywalls: stats }),
      });
      const j = await r.json();
      if (j.error) setAdvError(j.error); else setAdvice(j.advice as Advice);
    } catch { setAdvError('Conseil indisponible pour le moment.'); }
    setAdvLoading(false);
  };

  const exportCsv = () => {
    if (!res) return;
    const csv = resultsCsv(res.paywalls, res.currency) + (res.placements.length ? `\n\n${resultsCsv(res.placements, res.currency, 'placement')}` : '');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `paywalls-${(selectedApp?.name ?? 'app').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/-+/g, '-').toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (!selectedApp) {
    return (
      <div className="p-4 md:p-8">
        <PageHeader title="Paywalls" description="La conversion de tes écrans d'abonnement." />
        <EmptyState icon={Smartphone} title="Ajoute d'abord une app" description="Sélectionne une app pour voir la conversion de ses paywalls."
          action={<a href="/app/settings/apps" className="text-sm text-primary hover:underline">Ouvrir Mes apps</a>} />
      </div>
    );
  }

  const periodLabel = days === null ? 'depuis le début' : `sur ${days} jours`;
  const card = (label: string, value: string, info: string, cur?: number | null, prev?: number | null, isRate = false) => {
    const delta = cur !== null && cur !== undefined && prev !== null && prev !== undefined ? (isRate ? (cur - prev) * 100 : prev ? (cur - prev) / prev : null) : null;
    return (
      <div className="rounded-xl border border-border/50 bg-card p-4 min-w-0">
        <p className="text-xs text-muted-foreground flex items-center gap-1">{label}<span title={info} className="cursor-help"><Info className="h-3 w-3" /></span></p>
        <p className="text-2xl font-semibold tracking-tight mt-1 tabular-nums">{value}</p>
        {delta !== null && Number.isFinite(delta) && Math.abs(delta) >= (isRate ? 0.1 : 0.005) ? (
          <p className={cn('text-[11px] mt-1 inline-flex items-center gap-0.5', delta > 0 ? 'text-emerald-600' : 'text-rose-600')}>
            {delta > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {delta > 0 ? '+' : ''}{isRate ? `${delta.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} pt` : `${Math.round(delta * 100)} %`} vs {days} j précédents
          </p>
        ) : <p className="text-[11px] text-muted-foreground mt-1">{periodLabel}</p>}
      </div>
    );
  };

  return (
    <div className="p-4 md:p-8">
      <PageHeader title="Paywalls" description="Quel écran d'abonnement convertit le mieux, sur tes vrais utilisateurs, et ce que chaque produit rapporte chez Apple." />
      <PaywallsNav />
      <SdkModal open={sdkOpen} onClose={() => setSdkOpen(false)} />

      <div className="mt-6 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <Segmented value={String(days)} onChange={(x) => setDays(x === 'null' ? null : Number(x))} items={RANGES.map((r) => ({ value: String(r.days), label: r.label }))} />
            <Segmented value={env} onChange={setEnv} items={[{ value: 'production', label: 'Production' }, { value: 'sandbox', label: 'Sandbox' }]} />
          </div>
          <div className="flex items-center gap-2">
            <button className={btn} onClick={() => setReload((x) => x + 1)}><RefreshCw className="h-3.5 w-3.5" /> Actualiser</button>
            <button className={btn} onClick={exportCsv} disabled={!res?.paywalls.length}><Download className="h-3.5 w-3.5" /> Exporter</button>
          </div>
        </div>

        {error ? (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 text-sm flex items-center justify-between gap-3 flex-wrap">
            <span className="text-rose-600">Impossible de charger les paywalls pour le moment.</span>
            <button className={btn} onClick={() => setReload((x) => x + 1)}><RefreshCw className="h-3.5 w-3.5" /> Réessayer</button>
          </div>
        ) : !data || !res ? (
          <><SkeletonStats count={4} /><SkeletonBlock rows={4} /></>
        ) : !hasAnyView ? (
          <EmptyState icon={CreditCard} title="Le SDK n'a encore envoyé aucun affichage de paywall"
            description={`Ajoute Appolyn.paywall("identifiant") quand ton paywall s'ouvre : tu vois ici ses utilisateurs, ses conversions avec leur marge d'erreur, le revenu et les essais qu'il rapporte.${days !== null ? ' Si ton app en envoie depuis plus longtemps, élargis la période.' : ''}`}
            action={<div className="flex items-center gap-2 flex-wrap justify-center">
              <button className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-primary text-primary-foreground text-[12px] font-medium" onClick={() => setSdkOpen(true)}>Connecter</button>
              {days !== null && <button className={btn} onClick={() => setDays(null)}>Tout afficher</button>}
            </div>} />
        ) : res.paywalls.length === 0 ? (
          <EmptyState icon={CreditCard} title={env === 'sandbox' ? 'Aucun affichage de test sur cette période' : 'Aucun affichage de production sur cette période'}
            description={env === 'sandbox' ? 'Les affichages viennent tous d\'utilisateurs de production.' : 'Les affichages reçus viennent tous d\'utilisateurs de test (simulateur, TestFlight, achats sandbox).'}
            action={<button className={btn} onClick={() => setEnv(env === 'sandbox' ? 'production' : 'sandbox')}>Voir {env === 'sandbox' ? 'la production' : 'le sandbox'}</button>} />
        ) : (
          <>
            {/* En bref (ancienne page) */}
            {v && (() => {
              const Icon = v.tone === 'ok' ? CheckCircle2 : v.tone === 'warn' ? AlertTriangle : Info;
              const color = v.tone === 'ok' ? 'text-emerald-500' : v.tone === 'warn' ? 'text-amber-500' : 'text-primary';
              return (
                <div className="rounded-xl border border-border/50 bg-card p-4 flex gap-3">
                  <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${color}`} />
                  <div className="min-w-0 flex-1"><p className="text-sm font-medium">En bref</p><p className="text-sm text-muted-foreground mt-0.5">{v.text}</p></div>
                  {!advice && <button onClick={askAdvice} disabled={advLoading} className="hidden sm:inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-foreground text-background text-[12px] font-medium self-start disabled:opacity-60 shrink-0"><Sparkles className="h-3.5 w-3.5" />{advLoading ? 'Analyse…' : 'Conseil IA'}</button>}
                </div>
              );
            })()}
            {!advice && <button onClick={askAdvice} disabled={advLoading} className="sm:hidden inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-foreground text-background text-[12px] font-medium disabled:opacity-60"><Sparkles className="h-3.5 w-3.5" />{advLoading ? 'Analyse…' : 'Conseil IA pour mieux convertir'}</button>}
            {advError && <p className="text-xs text-rose-500">{advError}</p>}
            {advice && (
              <div className="rounded-xl border border-border/50 bg-card p-5 space-y-4">
                <div className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" /><h3 className="text-sm font-medium">Conseil IA</h3></div>
                <p className="text-sm">{advice.diagnosis}</p>
                {advice.actions.length > 0 && <ul className="space-y-1.5">{advice.actions.map((a, i) => <li key={i} className="text-sm text-muted-foreground flex gap-2"><span className="text-primary shrink-0">•</span><span>{a}</span></li>)}</ul>}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <p className="text-xs font-medium">Prompt à donner à ton IA</p>
                    <button onClick={() => { navigator.clipboard?.writeText(advice.prompt); setCopied(true); setTimeout(() => setCopied(false), 1500); }} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                      {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />} {copied ? 'Copié' : 'Copier'}
                    </button>
                  </div>
                  <pre className="text-xs bg-accent/40 rounded-lg p-3 whitespace-pre-wrap font-mono leading-relaxed">{advice.prompt}</pre>
                </div>
                <p className="text-[11px] text-muted-foreground/70">Appolyn te conseille, ton IA applique. On ne touche jamais à ton code tout seul.</p>
              </div>
            )}

            {/* 4 métriques de l'Overview de Superwall */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {card('Utilisateurs', data.users !== null ? data.users.toLocaleString('fr-FR') : '-', 'Utilisateurs uniques qui ont ouvert l\'app sur la période (SDK).', data.users, data.prevUsers)}
              {card('Ouvertures de paywall', res.totals.views.toLocaleString('fr-FR'), 'Combien de fois un paywall s\'est affiché.', res.totals.views, prevRes?.totals.views ?? null)}
              {card('Conversions', res.totals.conversions.toLocaleString('fr-FR'), 'Utilisateurs qui ont acheté ou commencé un essai depuis un paywall.', res.totals.conversions, prevRes?.totals.conversions ?? null)}
              {card('Converti', data.users ? pct(res.totals.convertedUsers / data.users) : '-', 'Part des utilisateurs de la période qui ont converti (essai ou achat) sur un paywall.',
                data.users ? res.totals.convertedUsers / data.users : null, prevRes && data.prevUsers ? prevRes.totals.convertedUsers / data.prevUsers : null, true)}
            </div>

            {/* Tableau Paywalls (Superwall) */}
            <section className="rounded-xl border border-border/50 bg-card overflow-hidden">
              <div className="px-4 py-3 border-b border-border/50 flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h3 className="text-sm font-semibold">Paywalls</h3>
                  <p className="text-[12px] text-muted-foreground mt-0.5">Coche des paywalls pour filtrer les placements.</p>
                </div>
                {filter.length > 0 && <button className="text-[12px] text-primary hover:underline" onClick={() => setFilter([])}>Retirer le filtre ({filter.length})</button>}
              </div>
              <ResultsTable rows={res.paywalls} currency={res.currency} storeKit={res.storeKitEvents > 0}
                onSelect={(id) => setFilter((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]))} selected={filter} />
            </section>

            {/* Tableau Placements (Superwall) */}
            <section className="rounded-xl border border-border/50 bg-card overflow-hidden">
              <div className="px-4 py-3 border-b border-border/50">
                <h3 className="text-sm font-semibold">Placements</h3>
                <p className="text-[12px] text-muted-foreground mt-0.5">{filter.length ? `Filtré sur ${filter.join(', ')}.` : 'Où les paywalls se sont ouverts dans l\'app.'}</p>
              </div>
              {placementRes && placementRes.placements.length > 0 ? (
                <ResultsTable rows={placementRes.placements} currency={placementRes.currency} storeKit={placementRes.storeKitEvents > 0} kind="placement" limit={5} />
              ) : (
                <p className="px-4 py-4 text-[13px] text-muted-foreground">
                  {res.hasPlacements ? 'Aucun placement pour ces paywalls.' : <>Se remplit quand l&apos;app envoie l&apos;endroit avec l&apos;affichage : <code className="font-mono text-[12px] bg-muted/60 rounded px-1">{'Appolyn.track("paywall_view", properties: ["id": "annuel", "placement": "onboarding"])'}</code>. Le SDK le fera tout seul avec les paywalls d&apos;Appolyn.</>}
                </p>
              )}
            </section>

            <p className="text-[11px] text-muted-foreground">
              Sources : SDK Appolyn (affichages, achats depuis le paywall, transactions StoreKit). Une transaction compte pour le paywall vu dans les 30 minutes avant, comme Superwall.
              {res.storeKitEvents === 0 && ' Essais, abonnés et remboursements apparaissent avec les transactions StoreKit du SDK (autoStoreKit).'}
              {res.otherCurrencyPayments > 0 && ` ${res.otherCurrencyPayments} paiement${res.otherCurrencyPayments > 1 ? 's' : ''} dans une autre devise que ${res.currency} pas compté${res.otherCurrencyPayments > 1 ? 's' : ''} dans le revenu.`}
              {' '}{env === 'production' ? 'Production : les utilisateurs de test (simulateur, TestFlight, achats sandbox) sont à part.' : 'Sandbox : seulement les utilisateurs de test.'}
            </p>
          </>
        )}

        {/* Par produit : rapports d'Apple, visibles même sans SDK (vraie donnée de Vision) */}
        <ProductReport appId={selectedApp.id} days={days ?? 120} hasAsc={!!selectedApp.asc_app_id} />
      </div>
    </div>
  );
}
