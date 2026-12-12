'use client';
// Cohortes. Copié d'Adapty « Cohorts » (captures ref/adapty-cohorts-table-marks.webp, ref/adapty-cohorts-filters.webp ;
// doc sources/adapty-analytics-cohorts.md) : période « 6 derniers mois | Mois », bascule « Revenu | Payants », colonnes
// en jours depuis l'installation (mode « by days », cumulé), ligne « Total » en tête, nombre d'installations sous chaque
// cohorte avec l'icône personne, dégradé plus foncé pour les plus grosses valeurs, cellule hachurée = période pas
// finie, « Revenu total », « ARPU », « ARPPU » à droite avec un « ? » d'explication, export CSV.
import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Download, HelpCircle, RefreshCw, User, Users } from 'lucide-react';
import { useDashboard } from '@/lib/app-context';
import { EmptyState, PageHeader, SkeletonBlock } from '@/components/dashboard/shell';
import { Segmented } from '@/components/marketing/kpi';
import { SdkModal } from '@/components/dashboard/sdk-modal';
import { ClientsNav, money } from '@/components/customers/ui';
import { loadCustomers, type CustomersData } from '@/lib/customers/load';
import { buildCohorts, cohortCurrencies, cohortsCsv, DAY_COLUMNS, type CohortMetric, type CohortRow, type Grain } from '@/lib/customers/cohorts';
import { cn } from '@/lib/utils';

const btn = 'inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-border bg-card text-[12px] font-medium hover:bg-accent transition-colors disabled:opacity-50';
const RANGES = [
  { months: 3, label: '3 derniers mois' },
  { months: 6, label: '6 derniers mois' },
  { months: 12, label: '12 derniers mois' },
  { months: 0, label: 'Tout' },
];

const HELP: Record<string, string> = {
  day: 'Cumulé : ce que la cohorte a rapporté (ou combien ont payé) dans ses N premiers jours après l\'installation. Un remboursement retire le montant à partir de son jour.',
  revenue: 'Revenu net de la cohorte depuis l\'installation, remboursements déduits, dans la devise choisie.',
  arpu: 'Revenu moyen par utilisateur : revenu total ÷ installations.',
  arppu: 'Revenu moyen par payant : revenu total ÷ utilisateurs qui ont payé.',
};

function Help({ text }: { text: string }) {
  return <span title={text} className="cursor-help text-muted-foreground/70 inline-flex"><HelpCircle className="h-3 w-3" /></span>;
}

export default function CohortsPage() {
  const { selectedApp } = useDashboard();
  const appId = selectedApp?.id;
  const [data, setData] = useState<CustomersData | null>(null);
  const [error, setError] = useState(false);
  const [reload, setReload] = useState(0);
  const [sdkOpen, setSdkOpen] = useState(false);
  const [range, setRange] = useState(6);
  const [grain, setGrain] = useState<Grain>('month');
  const [metric, setMetric] = useState<CohortMetric>('revenue');
  const [currency, setCurrency] = useState<string>('');

  useEffect(() => {
    if (!appId) return;
    let cancelled = false;
    setData(null); setError(false);
    loadCustomers(appId).then((d) => { if (!cancelled) setData(d); }).catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; };
  }, [appId, reload]);

  const currencies = useMemo(() => cohortCurrencies(data?.customers ?? []), [data]);
  const cur = currency && currencies.some((c) => c.currency === currency) ? currency : currencies[0]?.currency ?? 'EUR';
  const since = useMemo(() => {
    if (!range) return 0;
    const d = new Date(); return new Date(d.getFullYear(), d.getMonth() - range + 1, 1).getTime();
  }, [range]);
  const { rows, total } = useMemo(() => buildCohorts(data?.customers ?? [], { grain, metric, currency: cur, since }), [data, grain, metric, cur, since]);
  const sdkCount = data?.customers.filter((c) => c.kind === 'sdk').length ?? 0;
  const appleOnly = data?.customers.filter((c) => c.kind === 'apple').length ?? 0;
  const max = useMemo(() => Math.max(0, ...rows.flatMap((r) => r.cells.filter((c) => c.state !== 'future').map((c) => c.value))), [rows]);

  const fmt = (v: number) => (metric === 'revenue' ? money(v, cur, v >= 1000 ? 0 : 2) : v.toLocaleString('fr-FR'));
  const exportCsv = () => {
    const blob = new Blob(['﻿' + cohortsCsv(total ? [total, ...rows] : rows, metric, cur)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `cohortes-${(selectedApp?.name ?? 'app').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/-+/g, '-').toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const cell = (r: CohortRow, i: number, isTotal = false) => {
    const c = r.cells[i];
    if (c.state === 'future') return <td key={i} className="px-3 py-2.5" />;
    const intensity = max > 0 && !isTotal ? c.value / max : 0;
    return (
      <td key={i} className={cn('px-3 py-2.5 text-right tabular-nums whitespace-nowrap relative', intensity > 0.55 && 'text-white')}
        style={intensity > 0 ? { backgroundColor: `hsl(var(--primary) / ${(0.08 + intensity * 0.72).toFixed(2)})` } : undefined}
        title={c.state === 'partial' ? 'Période pas finie : la valeur continue de grandir.' : undefined}>
        {c.state === 'partial' && <span aria-hidden className="absolute inset-0 pointer-events-none" style={{ backgroundImage: 'repeating-linear-gradient(135deg, hsl(var(--foreground) / 0.10) 0 1px, transparent 1px 7px)' }} />}
        <span className="relative">{c.value === 0 && metric === 'revenue' ? '-' : fmt(c.value)}</span>
      </td>
    );
  };

  return (
    <div className="p-4 md:p-8">
      <PageHeader title="Utilisateurs" description="Ce que chaque groupe d'installations rapporte, jour après jour." />
      <ClientsNav />
      <SdkModal open={sdkOpen} onClose={() => setSdkOpen(false)} />

      <div className="mt-6 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <label className="inline-flex items-center gap-1.5 h-8 pl-2.5 pr-1 rounded-lg border border-border bg-card text-[12px] font-medium">
              <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />
              <select value={range} onChange={(e) => setRange(Number(e.target.value))} className="bg-transparent focus:outline-none pr-1" aria-label="Période">
                {RANGES.map((r) => <option key={r.months} value={r.months}>{r.label}</option>)}
              </select>
            </label>
            <Segmented value={grain} onChange={setGrain} items={[{ value: 'month', label: 'Mois' }, { value: 'week', label: 'Semaine' }]} />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Segmented value={metric} onChange={setMetric} items={[{ value: 'revenue', label: 'Revenu' }, { value: 'payers', label: 'Payants' }]} />
            {currencies.length > 1 && metric === 'revenue' && (
              <select value={cur} onChange={(e) => setCurrency(e.target.value)} className="h-8 rounded-lg border border-border bg-card px-2 text-[12px] font-medium" aria-label="Devise">
                {currencies.map((c) => <option key={c.currency} value={c.currency}>{c.currency} ({c.count} paiement{c.count > 1 ? 's' : ''})</option>)}
              </select>
            )}
            <button className={btn} onClick={exportCsv} disabled={!rows.length}><Download className="h-3.5 w-3.5" /> Exporter</button>
          </div>
        </div>

        {error ? (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 text-sm flex items-center justify-between gap-3 flex-wrap">
            <span className="text-rose-600">Impossible de charger les cohortes pour le moment.</span>
            <button className={btn} onClick={() => setReload((x) => x + 1)}><RefreshCw className="h-3.5 w-3.5" /> Réessayer</button>
          </div>
        ) : !data ? (
          <SkeletonBlock rows={7} />
        ) : sdkCount === 0 ? (
          <EmptyState icon={Users} title="Tes cohortes apparaîtront ici"
            description={`Une cohorte = les utilisateurs installés le même mois. Il faut leur date d'installation et leurs paiements datés : le SDK Appolyn les envoie.${appleOnly ? ` Les ${appleOnly} abonnés connus seulement par Apple n'ont pas de date d'installation, ils n'y entrent pas.` : ''}`}
            action={<button className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-primary text-primary-foreground text-[12px] font-medium" onClick={() => setSdkOpen(true)}>Brancher le SDK</button>} />
        ) : rows.length === 0 ? (
          <EmptyState icon={CalendarDays} title="Aucune installation sur cette période" description="Élargis la période pour voir les cohortes plus anciennes."
            action={<button className={btn} onClick={() => setRange(0)}>Tout afficher</button>} />
        ) : (
          <div className="rounded-xl border border-border/50 bg-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-[13px] min-w-[900px]">
                <thead>
                  <tr className="text-xs text-muted-foreground bg-muted/40">
                    <th className="text-left font-medium px-3 py-2.5 sticky left-0 bg-muted z-10 min-w-[130px]">Cohorte</th>
                    {DAY_COLUMNS.map((d, i) => (
                      <th key={d} className="text-right font-medium px-3 py-2.5 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1">{i === 0 && <Help text={HELP.day} />}{metric === 'revenue' ? (d === 0 ? 'Revenu à J0' : `J${d}`) : (d === 0 ? 'Payants à J0' : `J${d}`)}</span>
                      </th>
                    ))}
                    <th className="text-right font-medium px-3 py-2.5 whitespace-nowrap border-l border-border/50"><span className="inline-flex items-center gap-1"><Help text={HELP.revenue} />Revenu total</span></th>
                    <th className="text-right font-medium px-3 py-2.5"><span className="inline-flex items-center gap-1"><Help text={HELP.arpu} />ARPU</span></th>
                    <th className="text-right font-medium px-3 py-2.5"><span className="inline-flex items-center gap-1"><Help text={HELP.arppu} />ARPPU</span></th>
                  </tr>
                </thead>
                <tbody>
                  {[...(total ? [total] : []), ...rows].map((r) => {
                    const isTotal = r.key === 'total';
                    return (
                      <tr key={r.key} className={cn('border-t border-border/40', isTotal && 'bg-muted/30 font-medium')}>
                        <td className={cn('px-3 py-2 sticky left-0 z-10', isTotal ? 'bg-muted' : 'bg-card')}>
                          <div>{r.label}</div>
                          <div className="text-[11px] text-muted-foreground inline-flex items-center gap-1 font-normal"><User className="h-3 w-3" />{r.installs.toLocaleString('fr-FR')}</div>
                        </td>
                        {DAY_COLUMNS.map((_, i) => cell(r, i, isTotal))}
                        <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap border-l border-border/50">{money(r.revenue, cur, r.revenue >= 1000 ? 0 : 2)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">{money(r.arpu, cur)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">{r.payers ? money(r.arppu, cur) : '-'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="px-4 py-3 border-t border-border/50 text-[11px] text-muted-foreground">
              Sources : SDK Appolyn (date d&apos;installation, {sdkCount.toLocaleString('fr-FR')} utilisateurs) et paiements de production, d&apos;Apple quand ses notifications arrivent, sinon vus par le SDK.
              {appleOnly > 0 && ` ${appleOnly} abonné${appleOnly > 1 ? 's' : ''} connu${appleOnly > 1 ? 's' : ''} seulement par Apple, sans date d'installation, n'y entre${appleOnly > 1 ? 'nt' : ''} pas.`}
              {' '}Cellule hachurée : période pas encore finie.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
