'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ComposedChart, Line, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import {
  Wallet, Download, Target, MousePointerClick, Percent, ArrowRightLeft, Check, Copy, Loader2, RefreshCw,
  KeyRound, ShieldCheck, Unplug, Clock, ExternalLink,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { getCache, setCache } from '@/lib/cache';
import { KpiCard, PeriodPills, Section, Segmented, Unavailable } from './kpi';
import { resolvePeriod, fmtDay, fmtRange, pctChange, nf, compact, money, timeAgo, addDays, todayIso, type PeriodKey } from './period';
import { authHeaders } from './use-accounts';

// Publicité Apple Ads, en lecture seule. Copié de :
// - AppTweak « Connect your Apple Search Ads account » (apptweak-help-campaign-mgmt-img1.png) :
//   connexion par clé API en 3 étapes numérotées, Appolyn génère la clé, bouton Copier ;
// - Apple Ads, tableau de bord des campagnes (asa-campaigns-dashboard.jpg) : période par défaut
//   « 7 derniers jours » sans aujourd'hui, courbe quotidienne à deux métriques, tableau des
//   campagnes avec colonnes Apple et ligne de totaux ;
// - AppTweak ASA (apptweak-asa-produit-img1.png) : 6 cartes avec variation colorée selon la
//   métrique (un CPA qui baisse est vert).
// Rien ici ne crée, ne modifie ni ne relance une campagne ou une enchère.

type Metrics = { spend: number; impressions: number; taps: number; installs: number };
type Derived = Metrics & { cpa: number | null; cpt: number | null; ttr: number | null; cr: number | null };
type CampaignRow = Derived & {
  id: number; name: string; status: string; displayStatus: string | null; countries: string[]; placement: string[];
  dailyBudget: number | null; appName: string | null;
};
type Report = {
  status: 'ok'; fetchedAt: string; orgName?: string; timeZone?: string;
  from: string; to: string; prevFrom: string; prevTo: string; currency: string;
  totals: Derived; previous: Derived; daily: ({ day: string } & Metrics)[]; campaigns: CampaignRow[];
};
type Creds = { publicKey: string; clientId: string; teamId: string; keyId: string; orgName: string; currency: string; timeZone: string; lastError: string | null; connectedAt: string | null };
type Status =
  | { status: 'not-installed'; message: string }
  | { status: 'none' }
  | ({ status: 'pending' | 'connected' | 'error' } & Creds);

const STATUS_FR: Record<string, { label: string; cls: string }> = {
  RUNNING: { label: 'En cours', cls: 'text-emerald-700 bg-emerald-500/10 dark:text-emerald-300' },
  ENABLED: { label: 'Active', cls: 'text-emerald-700 bg-emerald-500/10 dark:text-emerald-300' },
  PAUSED: { label: 'En pause', cls: 'text-amber-700 bg-amber-500/10 dark:text-amber-300' },
  ON_HOLD: { label: 'En attente', cls: 'text-amber-700 bg-amber-500/10 dark:text-amber-300' },
  NOT_RUNNING: { label: 'Arrêtée', cls: 'text-muted-foreground bg-muted' },
  DELETED: { label: 'Supprimée', cls: 'text-muted-foreground bg-muted' },
};
const PLACEMENT_FR: Record<string, string> = {
  APPSTORE_SEARCH_RESULTS: 'Résultats de recherche',
  APPSTORE_SEARCH_TAB: 'Onglet Recherche',
  APPSTORE_TODAY_TAB: 'Onglet Aujourd\'hui',
  APPSTORE_PRODUCT_PAGES_BROWSE: 'Pages produit',
};

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(path, { ...init, headers: { ...(await authHeaders()), 'Content-Type': 'application/json', ...(init?.headers ?? {}) }, cache: 'no-store' });
  const j = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
  if (!r.ok && (j as { error?: string }).error) throw new Error((j as { error: string }).error);
  return j as T;
}

export function AppleAds({ view }: { view: 'overview' | 'campaigns' | 'trend' }) {
  const [status, setStatus] = useState<Status | null>(getCache<Status>('ads:status') ?? null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const loadStatus = useCallback(async () => {
    try {
      const s = await api<Status>('/api/apple-ads/status');
      setStatus(s); setCache('ads:status', s); setStatusError(null);
    } catch (e) { setStatusError(e instanceof Error ? e.message : 'Lecture impossible.'); }
  }, []);
  useEffect(() => { loadStatus(); }, [loadStatus]);

  if (!status) {
    return statusError
      ? <Unavailable text={`Connexion Apple Ads illisible : ${statusError}.`} action={{ label: 'Réessayer', onClick: loadStatus }} />
      : <div className="grid grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-3">{Array.from({ length: 6 }).map((_, i) => <KpiCard key={i} label="" loading />)}</div>;
  }
  if (status.status !== 'connected') return <ConnectWizard status={status} onDone={loadStatus} />;
  return <AdsDashboard view={view} status={status} onDisconnected={loadStatus} />;
}

// ─── Connexion en 3 étapes (AppTweak) ───────────────────────────────────────
function ConnectWizard({ status, onDone }: { status: Status; onDone: () => void }) {
  const notInstalled = status.status === 'not-installed';
  const existing = status.status === 'pending' || status.status === 'error' ? status : null;
  const [publicKey, setPublicKey] = useState(existing?.publicKey ?? '');
  const [ids, setIds] = useState({ clientId: existing?.clientId ?? '', teamId: existing?.teamId ?? '', keyId: existing?.keyId ?? '' });
  const [busy, setBusy] = useState<'key' | 'connect' | null>(null);
  const [err, setErr] = useState<string | null>(existing?.lastError ?? null);
  const [copied, setCopied] = useState(false);
  const [choose, setChoose] = useState<{ orgId: number; orgName: string; currency: string }[] | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  const genKey = async () => {
    setBusy('key'); setErr(null);
    try { const j = await api<{ publicKey: string }>('/api/apple-ads/keys', { method: 'POST', body: '{}' }); setPublicKey(j.publicKey); }
    catch (e) { setErr(e instanceof Error ? e.message : 'Génération impossible.'); }
    setBusy(null);
  };
  const connect = async (orgId?: number) => {
    setBusy('connect'); setErr(null);
    try {
      const j = await api<{ ok?: boolean; orgName?: string; campaigns?: number; running?: number; choose?: typeof choose }>('/api/apple-ads/connect', { method: 'POST', body: JSON.stringify({ ...ids, orgId }) });
      if (j.choose) setChoose(j.choose);
      else if (j.ok) { setOk(`Connecté à ${j.orgName} : ${j.campaigns} campagne${(j.campaigns ?? 0) > 1 ? 's' : ''}, dont ${j.running} en cours.`); setTimeout(onDone, 1200); }
    } catch (e) { setErr(e instanceof Error ? e.message : 'Connexion impossible.'); }
    setBusy(null);
  };

  const step = (n: number, title: string, done: boolean, children: React.ReactNode) => (
    <li className="flex gap-3">
      <span className={cn('h-7 w-7 rounded-full shrink-0 inline-flex items-center justify-center text-[12px] font-semibold',
        done ? 'bg-emerald-500 text-white' : 'bg-primary/10 text-primary')}>{done ? <Check className="h-3.5 w-3.5" /> : n}</span>
      <div className="flex-1 min-w-0 pb-5">
        <h3 className="text-sm font-medium leading-7">{title}</h3>
        <div className="text-[13px] text-muted-foreground space-y-2 mt-1">{children}</div>
      </div>
    </li>
  );

  return (
    <Section title="Connecter Apple Ads" subtitle="Lecture seule : Appolyn lit tes campagnes et leurs chiffres, il ne peut rien créer, modifier ni dépenser.">
      {notInstalled && <Unavailable className="mb-4" text={(status as { message: string }).message} />}
      <ol className={cn(notInstalled && 'opacity-50 pointer-events-none')}>
        {step(1, 'Crée un utilisateur API et génère ta clé', !!publicKey, (
          <>
            <p>
              Dans Apple Ads, ouvre <b className="text-foreground font-medium">Paramètres du compte &gt; Gestion des utilisateurs</b> et invite une adresse
              à toi avec le rôle <b className="text-foreground font-medium">API Account Read Only</b> (lecture seule). Accepte l&apos;invitation depuis cette adresse.
            </p>
            {!publicKey ? (
              <button onClick={genKey} disabled={busy != null}
                className="h-9 px-3 rounded-lg bg-primary text-primary-foreground text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-primary/90 disabled:opacity-50">
                {busy === 'key' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />} Générer ma clé
              </button>
            ) : (
              <div className="rounded-lg border border-border bg-muted/40 p-2.5">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-[12px] font-medium text-foreground">Ta clé publique</span>
                  <button onClick={() => { navigator.clipboard.writeText(publicKey); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
                    className="h-7 px-2 rounded-md border border-border bg-card text-[12px] inline-flex items-center gap-1 hover:bg-accent">
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />} {copied ? 'Copiée' : 'Copier'}
                  </button>
                </div>
                <pre className="text-[10.5px] leading-snug whitespace-pre-wrap break-all font-mono text-foreground/80">{publicKey}</pre>
                <p className="text-[11px] mt-1.5">La clé privée reste chez Appolyn, chiffrée. Elle n&apos;est jamais affichée.</p>
              </div>
            )}
          </>
        ))}
        {step(2, 'Colle la clé publique dans Apple Ads', !!(ids.clientId && ids.teamId && ids.keyId), (
          <p>
            Connecté avec l&apos;utilisateur API, ouvre <b className="text-foreground font-medium">Paramètres du compte &gt; API</b>, colle la clé publique dans
            « Clé publique » et enregistre. Apple affiche alors trois valeurs : <b className="text-foreground font-medium">clientId</b>, <b className="text-foreground font-medium">teamId</b> et <b className="text-foreground font-medium">keyId</b>.
            {' '}<a href="https://app-ads.apple.com" target="_blank" rel="noreferrer" className="text-primary hover:underline inline-flex items-center gap-0.5">Ouvrir Apple Ads <ExternalLink className="h-3 w-3" /></a>
          </p>
        ))}
        {step(3, 'Colle les trois identifiants', !!ok, (
          <>
            <div className="grid sm:grid-cols-3 gap-2">
              {(['clientId', 'teamId', 'keyId'] as const).map((k) => (
                <label key={k} className="block">
                  <span className="text-[11px] font-medium text-foreground">{k}</span>
                  <input value={ids[k]} onChange={(e) => setIds((s) => ({ ...s, [k]: e.target.value }))} spellCheck={false}
                    placeholder={k === 'keyId' ? 'ex. 0a1b2c3d-…' : 'SEARCHADS.…'}
                    className="mt-0.5 w-full h-9 rounded-md border border-border bg-background px-2.5 text-[12px] font-mono" />
                </label>
              ))}
            </div>
            {choose ? (
              <div className="space-y-1.5">
                <p className="text-foreground text-[12px] font-medium">Cet utilisateur a accès à plusieurs comptes : lequel suivre ?</p>
                {choose.map((o) => (
                  <button key={o.orgId} onClick={() => connect(o.orgId)} className="w-full text-left h-9 px-3 rounded-lg border border-border hover:bg-accent text-[13px]">
                    {o.orgName} <span className="text-muted-foreground">· {o.currency}</span>
                  </button>
                ))}
              </div>
            ) : (
              <button onClick={() => connect()} disabled={busy != null || !publicKey || !ids.clientId || !ids.teamId || !ids.keyId}
                className="h-9 px-3 rounded-lg bg-primary text-primary-foreground text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-primary/90 disabled:opacity-50">
                {busy === 'connect' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />} Tester et connecter
              </button>
            )}
          </>
        ))}
      </ol>
      {err && <p className="text-[12px] text-destructive mt-1">{err}</p>}
      {ok && <p className="text-[12px] text-emerald-600 mt-1">{ok}</p>}
    </Section>
  );
}

// ─── Tableau de bord ────────────────────────────────────────────────────────
type SecondMetric = 'spend' | 'taps' | 'impressions' | 'cpa';
function AdsDashboard({ view, status, onDisconnected }: { view: 'overview' | 'campaigns' | 'trend'; status: Creds; onDisconnected: () => void }) {
  const [periodKey, setPeriodKey] = useState<PeriodKey>('7d');
  const [custom, setCustom] = useState({ from: addDays(todayIso(), -7), to: addDays(todayIso(), -1) });
  const period = resolvePeriod(periodKey, { endsYesterday: true, customFrom: custom.from, customTo: custom.to });
  const cacheKey = `ads:report:${period.from}:${period.to}`;
  const [report, setReport] = useState<Report | null>(getCache<Report>(cacheKey) ?? null);
  const [loading, setLoading] = useState(!report);
  const [err, setErr] = useState<string | null>(null);
  const [second, setSecond] = useState<SecondMetric>('spend');
  const cur = status.currency || 'EUR';

  const load = useCallback(async (fresh = false) => {
    setLoading(true); setErr(null);
    try {
      const j = await api<Report | { status: 'none' | 'not-installed'; message?: string }>('/api/apple-ads/report', {
        method: 'POST', body: JSON.stringify({ from: period.from, to: period.to, prevFrom: period.prevFrom, prevTo: period.prevTo, fresh }),
      });
      if (j.status === 'ok') { setReport(j); setCache(cacheKey, j); }
      else { setErr(('message' in j && j.message) || 'Connexion Apple Ads à refaire.'); }
    } catch (e) { setErr(e instanceof Error ? e.message : 'Rapport indisponible.'); }
    setLoading(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cacheKey]);
  useEffect(() => { const c = getCache<Report>(cacheKey); setReport(c ?? null); load(); }, [cacheKey, load]);

  const disconnect = async () => {
    if (!window.confirm('Déconnecter Apple Ads ? La clé est effacée chez Appolyn ; pense aussi à la révoquer dans Apple Ads (Paramètres du compte > API).')) return;
    await api('/api/apple-ads/status', { method: 'DELETE' });
    onDisconnected();
  };

  const t = report?.totals;
  const p = report?.previous;
  const series = (f: (d: Metrics) => number | null) => (report?.daily ?? []).map((d) => f(d) ?? 0);
  const silent = report && report.totals.impressions === 0;
  const busy = loading && !report;

  const header = (
    <div className="flex items-start justify-between gap-3 flex-wrap mb-4">
      <div className="space-y-1">
        <PeriodPills value={periodKey} onChange={setPeriodKey} options={['7d', '30d', '90d', 'lastmonth', 'custom']} period={period} custom={custom} onCustom={setCustom} />
        <p className="text-[11px] text-muted-foreground flex items-start gap-1">
          <Clock className="h-3 w-3 mt-px shrink-0" />
          <span>
            {report ? `Mis à jour ${timeAgo(report.fetchedAt)} · ` : loading ? 'Lecture chez Apple · ' : ''}
            Les données Apple ont jusqu&apos;à 3 h de retard · fuseau du compte ({status.timeZone || 'Apple'})
          </span>
        </p>
      </div>
      <div className="flex items-center gap-2">
        <span className="h-8 px-2.5 rounded-lg border border-border bg-card text-[12px] inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> {status.orgName}
        </span>
        <button onClick={() => load(true)} disabled={loading} className="h-8 px-2.5 rounded-lg border border-border bg-card text-[12px] font-medium inline-flex items-center gap-1.5 hover:bg-accent disabled:opacity-50">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} Actualiser
        </button>
        <button onClick={disconnect} title="Déconnecter Apple Ads" className="h-8 w-8 rounded-lg border border-border bg-card inline-flex items-center justify-center hover:bg-accent">
          <Unplug className="h-3.5 w-3.5 text-muted-foreground" />
        </button>
      </div>
    </div>
  );

  const silentNote = silent && report && (
    <Unavailable className="mb-4"
      text={`Aucune diffusion du ${fmtRange(report.from, report.to)} : ${report.campaigns.length} campagne${report.campaigns.length > 1 ? 's' : ''}, ${report.campaigns.every((c) => (c.displayStatus ?? c.status) !== 'RUNNING') ? 'aucune en cours' : 'en cours mais sans impression'}.`}
      action={periodKey !== '90d' ? { label: 'Voir les 90 derniers jours', onClick: () => setPeriodKey('90d') } : undefined} />
  );

  const kpis = (
    <div className="grid grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-3">
      <KpiCard label="Dépenses" icon={Wallet} loading={busy} value={t ? money(t.spend, cur) : null} better="neutral"
        delta={pctChange(t?.spend, p?.spend)} previous={p ? money(p.spend, cur) : null} series={series((d) => d.spend)} />
      <KpiCard label="Installations" icon={Download} loading={busy} value={t ? nf(t.installs) : null}
        delta={pctChange(t?.installs, p?.installs)} previous={p ? nf(p.installs) : null} series={series((d) => d.installs)} />
      <KpiCard label="CPA moyen" icon={Target} loading={busy} better="down"
        value={t?.cpa != null ? money(t.cpa, cur) : null} delta={pctChange(t?.cpa, p?.cpa)} previous={p?.cpa != null ? money(p.cpa, cur) : null}
        unavailable={t && t.cpa == null ? { text: 'Aucune installation sur la période : pas de coût par installation.' } : null} />
      <KpiCard label="CPT moyen" icon={MousePointerClick} loading={busy} better="down"
        value={t?.cpt != null ? money(t.cpt, cur) : null} delta={pctChange(t?.cpt, p?.cpt)} previous={p?.cpt != null ? money(p.cpt, cur) : null}
        unavailable={t && t.cpt == null ? { text: 'Aucun toucher sur la période.' } : null} />
      <KpiCard label="TTR (taux de toucher)" icon={Percent} loading={busy}
        value={t?.ttr != null ? pct(t.ttr) : null} delta={pctChange(t?.ttr, p?.ttr)} previous={p?.ttr != null ? pct(p.ttr) : null}
        unavailable={t && t.ttr == null ? { text: 'Aucune impression sur la période.' } : null} />
      <KpiCard label="Taux de conversion" icon={ArrowRightLeft} loading={busy}
        value={t?.cr != null ? pct(t.cr) : null} delta={pctChange(t?.cr, p?.cr)} previous={p?.cr != null ? pct(p.cr) : null}
        unavailable={t && t.cr == null ? { text: 'Aucun toucher sur la période.' } : null} />
    </div>
  );

  const chart = (
    <Section title="Évolution quotidienne" subtitle={report ? fmtRange(report.from, report.to) : undefined}
      actions={<Segmented value={second} onChange={setSecond} items={[
        { value: 'spend', label: 'Dépenses' }, { value: 'taps', label: 'Touchers' }, { value: 'impressions', label: 'Impressions' }, { value: 'cpa', label: 'CPA' },
      ]} />}>
      {busy ? <div className="h-60 rounded-lg bg-muted/40 animate-pulse" /> : !report ? null : (
        <DailyChart report={report} second={second} currency={cur} />
      )}
    </Section>
  );

  return (
    <div className="space-y-4">
      {header}
      {err && <Unavailable text={`Lecture Apple Ads impossible : ${err}.`} action={{ label: 'Réessayer', onClick: () => load(true) }} />}
      {silentNote}
      {view === 'overview' && (<>{kpis}{chart}<CampaignsTable report={report} loading={busy} currency={cur} /></>)}
      {view === 'campaigns' && <CampaignsTable report={report} loading={busy} currency={cur} />}
      {view === 'trend' && (<>{chart}<DailyTable report={report} loading={busy} currency={cur} /></>)}
      <Unavailable text="ROAS et revenus par campagne : indisponibles, Apple Ads ne relie pas une installation à un achat. Il faudra l'attribution du SDK Appolyn." />
    </div>
  );
}

const pct = (x: number) => `${(x * 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} %`;

function DailyChart({ report, second, currency }: { report: Report; second: SecondMetric; currency: string }) {
  const rows = report.daily.map((d) => ({ ...d, cpa: d.installs > 0 ? d.spend / d.installs : null }));
  const label: Record<SecondMetric, string> = { spend: 'Dépenses', taps: 'Touchers', impressions: 'Impressions', cpa: 'CPA' };
  const fmt2 = (v: number) => (second === 'spend' || second === 'cpa' ? money(v, currency) : nf(v));
  return (
    <div className="h-60">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={rows} margin={{ top: 4, right: 4, left: -12, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 3" />
          <XAxis dataKey="day" tickFormatter={(d: string) => fmtDay(d)} minTickGap={28} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
          <YAxis yAxisId="l" allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
          <YAxis yAxisId="r" orientation="right" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} tickFormatter={(v: number) => (second === 'spend' || second === 'cpa' ? `${compact(v)} €` : compact(v))} />
          <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }}
            labelFormatter={(d: string) => fmtDay(d, true)}
            formatter={(v: number, name: string) => [name === 'installs' ? nf(v) : fmt2(v), name === 'installs' ? 'Installations' : label[second]]} />
          <Bar yAxisId="l" dataKey="installs" fill="hsl(var(--chart-1))" radius={[3, 3, 0, 0]} maxBarSize={22} />
          <Line yAxisId="r" type="monotone" dataKey={second} stroke="hsl(var(--chart-3))" strokeWidth={2} dot={false} connectNulls />
        </ComposedChart>
      </ResponsiveContainer>
      <div className="flex items-center gap-4 text-[11px] text-muted-foreground mt-1 justify-center">
        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm" style={{ background: 'hsl(var(--chart-1))' }} /> Installations</span>
        <span className="inline-flex items-center gap-1"><span className="h-0.5 w-3 rounded" style={{ background: 'hsl(var(--chart-3))' }} /> {label[second]}</span>
      </div>
    </div>
  );
}

function CampaignsTable({ report, loading, currency }: { report: Report | null; loading: boolean; currency: string }) {
  const [sort, setSort] = useState<keyof Derived>('spend');
  const rows = useMemo(() => (report?.campaigns ?? []).slice().sort((a, b) => ((b[sort] as number | null) ?? -1) - ((a[sort] as number | null) ?? -1)), [report, sort]);
  const m = (v: number | null) => (v == null ? <span className="text-muted-foreground/70">sans objet</span> : money(v, currency));
  const r = (v: number | null) => (v == null ? <span className="text-muted-foreground/70">sans objet</span> : pct(v));
  const th = (k: keyof Derived | null, l: string) => (
    <th className="text-right font-medium py-2 px-2 whitespace-nowrap">
      {k ? <button onClick={() => setSort(k)} className={cn('hover:text-foreground', sort === k && 'text-foreground')}>{l}</button> : l}
    </th>
  );
  const t = report?.totals;
  return (
    <Section title="Campagnes" subtitle={report ? `${report.campaigns.length} campagne${report.campaigns.length > 1 ? 's' : ''} · ${fmtRange(report.from, report.to)}` : undefined}>
      {loading ? <div className="h-28 rounded-lg bg-muted/40 animate-pulse" /> : !report ? null : rows.length === 0 ? (
        <Unavailable text="Aucune campagne dans ce compte Apple Ads." />
      ) : (
        <div className="overflow-x-auto -mx-1">
          <table className="w-full text-[12px] tabular-nums min-w-[1100px]">
            <thead>
              <tr className="text-muted-foreground border-b border-border/60">
                <th className="text-left font-medium py-2 px-2">Campagne</th>
                <th className="text-left font-medium py-2 px-2">Statut</th>
                <th className="text-left font-medium py-2 px-2">Pays</th>
                <th className="text-left font-medium py-2 px-2">Emplacement</th>
                {th(null, 'Budget quotidien')}
                {th('spend', 'Dépenses')}{th('impressions', 'Impressions')}{th('taps', 'Touchers')}{th('installs', 'Installations')}
                {th('cpa', 'CPA')}{th('ttr', 'TTR')}{th('cr', 'Conv.')}
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => {
                const st = STATUS_FR[c.displayStatus ?? ''] ?? STATUS_FR[c.status] ?? { label: (c.displayStatus ?? c.status).toLowerCase(), cls: 'text-muted-foreground bg-muted' };
                return (
                  <tr key={c.id} className="border-b border-border/30">
                    <td className="py-2 px-2 max-w-[260px]"><p className="truncate font-medium">{c.name}</p>{c.appName && <p className="text-[11px] text-muted-foreground truncate">{c.appName}</p>}</td>
                    <td className="py-2 px-2"><span className={cn('rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap', st.cls)}>{st.label}</span></td>
                    <td className="py-2 px-2 whitespace-nowrap">{c.countries.length <= 3 ? c.countries.join(', ') : `${c.countries.length} pays`}</td>
                    <td className="py-2 px-2 whitespace-nowrap">{c.placement.map((s) => PLACEMENT_FR[s] ?? s).join(', ')}</td>
                    <td className="text-right py-2 px-2">{c.dailyBudget != null ? money(c.dailyBudget, currency) : <span className="text-muted-foreground/70">sans budget</span>}</td>
                    <td className="text-right py-2 px-2">{money(c.spend, currency)}</td>
                    <td className="text-right py-2 px-2">{nf(c.impressions)}</td>
                    <td className="text-right py-2 px-2">{nf(c.taps)}</td>
                    <td className="text-right py-2 px-2">{nf(c.installs)}</td>
                    <td className="text-right py-2 px-2">{m(c.cpa)}</td>
                    <td className="text-right py-2 px-2">{r(c.ttr)}</td>
                    <td className="text-right py-2 px-2">{r(c.cr)}</td>
                  </tr>
                );
              })}
            </tbody>
            {t && (
              <tfoot>
                <tr className="border-t-2 border-border font-semibold">
                  <td className="py-2 px-2" colSpan={5}>Totaux</td>
                  <td className="text-right py-2 px-2">{money(t.spend, currency)}</td>
                  <td className="text-right py-2 px-2">{nf(t.impressions)}</td>
                  <td className="text-right py-2 px-2">{nf(t.taps)}</td>
                  <td className="text-right py-2 px-2">{nf(t.installs)}</td>
                  <td className="text-right py-2 px-2">{m(t.cpa)}</td>
                  <td className="text-right py-2 px-2">{r(t.ttr)}</td>
                  <td className="text-right py-2 px-2">{r(t.cr)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
    </Section>
  );
}

function DailyTable({ report, loading, currency }: { report: Report | null; loading: boolean; currency: string }) {
  return (
    <Section title="Jour par jour">
      {loading ? <div className="h-28 rounded-lg bg-muted/40 animate-pulse" /> : !report ? null : (
        <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
          <table className="w-full text-[12px] tabular-nums min-w-[560px]">
            <thead className="sticky top-0 bg-card">
              <tr className="text-muted-foreground border-b border-border/60">
                <th className="text-left font-medium py-2 px-2">Jour</th>
                <th className="text-right font-medium py-2 px-2">Dépenses</th>
                <th className="text-right font-medium py-2 px-2">Impressions</th>
                <th className="text-right font-medium py-2 px-2">Touchers</th>
                <th className="text-right font-medium py-2 px-2">Installations</th>
                <th className="text-right font-medium py-2 px-2">CPA</th>
              </tr>
            </thead>
            <tbody>
              {report.daily.slice().reverse().map((d) => (
                <tr key={d.day} className="border-b border-border/30">
                  <td className="py-1.5 px-2">{fmtDay(d.day, true)}</td>
                  <td className="text-right py-1.5 px-2">{money(d.spend, currency)}</td>
                  <td className="text-right py-1.5 px-2">{nf(d.impressions)}</td>
                  <td className="text-right py-1.5 px-2">{nf(d.taps)}</td>
                  <td className="text-right py-1.5 px-2">{nf(d.installs)}</td>
                  <td className="text-right py-1.5 px-2">{d.installs > 0 ? money(d.spend / d.installs, currency) : <span className="text-muted-foreground/70">sans objet</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}
