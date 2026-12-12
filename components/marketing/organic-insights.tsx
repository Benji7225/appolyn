'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import {
  Eye, Heart, UserPlus, LayoutGrid, Download, RefreshCw, ChevronDown, Calendar, ArrowRight,
  ExternalLink, Copy, Image as ImageIcon, LineChart, Table2, Loader2, Clock,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuCheckboxItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import { KpiCard, PeriodPills, Section, Segmented, Unavailable } from './kpi';
import { resolvePeriod, fmtDay, fmtRange, pctChange, nf, compact, timeAgo, todayIso, addDays, type PeriodKey } from './period';
import { useSocialAccounts, authHeaders } from './use-accounts';
import { useInsights, type InsightPost, type InsightsPayload } from './use-insights';
import { NETWORKS, NETWORK_CHART, NetworkIcon, AccountAvatar, networkOf } from './networks';
import { downloadCsv } from './csv';
import type { AccountView, Surface } from './accounts';

// Marketing organique, vue d'ensemble. Mise en scène copiée de Buffer Insights
// (buffer-insights-produit-1.png, -2.png) : pastilles de période, filtre Comptes,
// « Summary » en 4 cartes avec « X in previous period », Top 5 posts avec bascule,
// tableau par compte. Règles de calcul de Metricool (période égale, % masqué sans
// historique, vues pour les totaux) et de Later (vues médianes par post).

type Metric = 'views' | 'interactions' | 'followers';
const METRIC_LABEL: Record<Metric, string> = { views: 'Vues', interactions: 'Interactions', followers: 'Abonnés' };

export function OrganicOverview() {
  const { data: acc, loading: accLoading } = useSocialAccounts();
  const accounts = useMemo(() => acc?.accounts ?? [], [acc]);
  const [periodKey, setPeriodKey] = useState<PeriodKey>('30d');
  const [custom, setCustom] = useState({ from: addDays(todayIso(), -29), to: todayIso() });
  const period = resolvePeriod(periodKey, { customFrom: custom.from, customTo: custom.to });
  const [selected, setSelected] = useState<string[] | null>(null); // null = tous
  const [networks, setNetworks] = useState<Surface[]>([]); // vide = tous
  const shownAccounts = accounts.filter((a) => (selected == null || selected.includes(a.key)) && (networks.length === 0 || networks.includes(a.surface)));
  // Filtre sans aucun compte = rien à montrer (et pas « tout », ce que ferait une liste vide).
  const filterKeys = selected == null && networks.length === 0 ? null : shownAccounts.length ? shownAccounts.map((a) => a.key) : ['aucun'];
  const { data, loading, error, reload } = useInsights(period.from, period.to, filterKeys);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  const byKey = useMemo(() => new Map(accounts.map((a) => [a.key, a])), [accounts]);
  const ok = data && data.status !== 'not-installed' ? data : null;

  const sync = async () => {
    setSyncing(true); setSyncMsg(null);
    try {
      const r = await fetch('/api/social/sync', { method: 'POST', headers: await authHeaders() });
      const j = await r.json() as { results?: { ok: boolean; error?: string }[]; error?: string };
      if (j.error) setSyncMsg(j.error);
      else {
        const failed = (j.results ?? []).filter((x) => !x.ok);
        setSyncMsg(failed.length ? `${failed.length} compte${failed.length > 1 ? 's' : ''} non relevé${failed.length > 1 ? 's' : ''} : ${failed[0].error ?? ''}` : 'Relevé terminé.');
      }
    } catch { setSyncMsg('Relevé impossible (réseau).'); }
    setSyncing(false);
    reload();
  };

  return (
    <div className="space-y-5">
      {/* En-tête façon Buffer : période à gauche, filtres et export à droite */}
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <PeriodPills
          value={periodKey}
          onChange={setPeriodKey}
          options={['7d', '30d', 'mtd', 'lastmonth', 'custom']}
          period={period}
          custom={custom}
          onCustom={setCustom}
        />
        <div className="flex items-center gap-2 flex-wrap">
          <AccountFilter accounts={accounts} selected={selected} onChange={setSelected} />
          <NetworkFilter value={networks} onChange={setNetworks} />
          <ExportMenu data={ok} byKey={byKey} disabled={!ok || ok.status === 'empty'} />
          <button
            onClick={sync}
            disabled={syncing || accounts.length === 0}
            className="h-8 px-2.5 rounded-lg border border-border bg-card text-[12px] font-medium inline-flex items-center gap-1.5 hover:bg-accent disabled:opacity-50"
            title="Relever maintenant les chiffres de tes comptes"
          >
            {syncing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} Actualiser
          </button>
        </div>
      </div>
      {(ok?.lastUpdated || syncMsg) && (
        <p className="text-[11px] text-muted-foreground -mt-3 inline-flex items-center gap-1">
          <Clock className="h-3 w-3" />
          {ok?.lastUpdated ? `Mis à jour ${timeAgo(ok.lastUpdated)}` : ''}{ok?.lastUpdated && syncMsg ? ' · ' : ''}{syncMsg}
        </p>
      )}

      <SummaryCards data={data} loading={loading || accLoading} error={error} accounts={shownAccounts} period={period} />

      <DailyChart data={ok} loading={loading && !data} />

      <TopPosts data={ok} loading={loading && !data} byKey={byKey} />

      <AccountsTable data={ok} loading={loading && !data} accounts={shownAccounts} />

      <UpcomingPosts />
    </div>
  );
}

// ─── Résumé (4 cartes, toujours dans cet ordre) ──────────────────────────────
function SummaryCards({ data, loading, error, accounts, period }: {
  data: InsightsPayload | null; loading: boolean; error: string | null; accounts: AccountView[];
  period: { from: string; to: string };
}) {
  const ok = data && data.status !== 'not-installed' ? data : null;
  const cur = ok?.summary.current;
  const prev = ok?.summary.previous;

  // Pourquoi une métrique manque : permission, pas de compte, ou pas encore de relevé.
  const why = (metric: 'Vues' | 'Interactions' | 'Abonnés'): { text: string; action?: { label: string; href?: string } } => {
    if (accounts.length === 0) return { text: 'Aucun compte connecté.', action: { label: 'Connecter un compte', href: '/app/marketing/organic/accounts' } };
    if (error) return { text: `Lecture impossible : ${error}.` };
    if (!data || data.status === 'not-installed') {
      return { text: 'Statistiques pas encore activées : le relevé quotidien des comptes n\'a jamais tourné sur ce serveur.' };
    }
    const blocked = accounts.filter((a) => a.state === 'reconnect' || a.state === 'error');
    if (blocked.length === accounts.length) return { text: 'Tous les comptes sont à reconnecter.', action: { label: 'Reconnecter', href: '/app/marketing/organic/accounts' } };
    const lacking = accounts.flatMap((a) => a.missing.filter((m) => m.metric === metric).map((m) => ({ a, m })));
    if (lacking.length && lacking.length >= accounts.length) {
      const first = lacking[0];
      return { text: `${metric} ${networkOf(first.a.surface).name} : nécessite l'autorisation ${first.m.scope}.`, action: { label: 'Reconnecter', href: '/app/marketing/organic/accounts' } };
    }
    if (data.status === 'empty') return { text: 'Premier relevé dans les 24 h après la connexion (ou bouton Actualiser).' };
    if (metric === 'Abonnés' && data.firstDay && data.firstDay >= period.from) {
      return { text: `Historique depuis le ${fmtDay(data.firstDay)} seulement : il faut un relevé avant le début de la période.` };
    }
    return { text: 'Aucun post publié sur la période.' };
  };

  const partial = (metric: 'Vues' | 'Interactions' | 'Abonnés') => {
    const lacking = Array.from(new Set(accounts.filter((a) => a.missing.some((m) => m.metric === metric)).map((a) => networkOf(a.surface).name)));
    return lacking.length && lacking.length < new Set(accounts.map((a) => a.surface)).size ? `Sans ${lacking.join(', ')} (autorisation manquante)` : null;
  };

  const prevStr = (v: number | null | undefined) => (v == null ? null : nf(v));
  const busy = loading && !data;
  // Raison commune (aucun compte, relevé jamais lancé, erreur) : dite UNE fois en tête du
  // Résumé, les cartes disent juste « Pas encore relevé » au lieu de répéter 4 fois la phrase.
  const common = accounts.length === 0 || error || !data || data.status === 'not-installed' ? why('Vues') : null;
  const short = common ? { text: accounts.length === 0 ? 'Aucun compte connecté.' : 'Pas encore relevé.' } : null;
  return (
    <Section title="Résumé" subtitle={fmtRange(period.from, period.to)}>
      {common && !busy && <Unavailable className="mb-3" text={common.text} action={common.action} />}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <KpiCard
          label="Vues" icon={Eye} loading={busy}
          value={cur?.views != null ? compact(cur.views) : null}
          delta={pctChange(cur?.views, prev?.views)} previous={cur?.views != null ? prevStr(prev?.views) : null}
          sub={cur?.views != null ? partial('Vues') : null}
          unavailable={cur?.views == null ? (short ?? why('Vues')) : null}
        />
        <KpiCard
          label="Interactions" icon={Heart} loading={busy}
          value={cur?.interactions != null ? compact(cur.interactions) : null}
          delta={pctChange(cur?.interactions, prev?.interactions)} previous={cur?.interactions != null ? prevStr(prev?.interactions) : null}
          sub={cur?.interactions != null ? (partial('Interactions') ?? 'Likes, commentaires, partages, enregistrements') : null}
          unavailable={cur?.interactions == null ? (short ?? why('Interactions')) : null}
        />
        <KpiCard
          label="Nouveaux abonnés" icon={UserPlus} loading={busy}
          value={cur?.newFollowers != null ? `${cur.newFollowers > 0 ? '+' : ''}${nf(cur.newFollowers)}` : null}
          delta={pctChange(cur?.newFollowers, prev?.newFollowers)} previous={cur?.newFollowers != null ? prevStr(prev?.newFollowers) : null}
          sub={cur?.followers != null ? `${nf(cur.followers)} abonnés au total` : null}
          unavailable={cur?.newFollowers == null ? (cur?.followers != null
            ? { text: `${nf(cur.followers)} abonnés au total ; la variation demande un relevé avant le ${fmtDay(period.from)}.` }
            : (short ?? why('Abonnés'))) : null}
        />
        <KpiCard
          label="Posts publiés" icon={LayoutGrid} loading={busy}
          value={ok && ok.status === 'ok' ? nf(cur?.posts ?? 0) : null}
          delta={pctChange(cur?.posts, prev?.posts)} previous={ok && ok.status === 'ok' ? prevStr(prev?.posts) : null}
          sub={ok && ok.status === 'ok' ? 'Tous les posts des comptes, publiés ici ou ailleurs' : null}
          unavailable={!ok || ok.status !== 'ok' ? (short ?? why('Interactions')) : null}
        />
      </div>
    </Section>
  );
}

// ─── Graphique quotidien (une courbe par réseau, empilée) ────────────────────
function DailyChart({ data, loading }: { data: Exclude<InsightsPayload, { status: 'not-installed' }> | null; loading: boolean }) {
  const [metric, setMetric] = useState<Metric>('views');
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const surfaces = useMemo(() => {
    const s = new Set<Surface>();
    for (const d of data?.daily ?? []) if (d[metric] != null) s.add(d.surface);
    return NETWORKS.map((n) => n.id).filter((x) => s.has(x));
  }, [data, metric]);
  const rows = useMemo(() => {
    if (!data) return [];
    const map = new Map<string, Record<string, number | string>>();
    for (let d = data.from; d <= data.to; d = addDays(d, 1)) map.set(d, { day: d });
    for (const p of data.daily) {
      const v = p[metric];
      if (v == null) continue;
      const r = map.get(p.day);
      if (r) r[p.surface] = ((r[p.surface] as number) ?? 0) + v;
    }
    return Array.from(map.values());
  }, [data, metric]);

  return (
    <Section
      title="Évolution"
      subtitle={metric === 'followers' ? 'Abonnés par réseau, jour par jour' : `${METRIC_LABEL[metric]} gagnées chaque jour, par réseau`}
      actions={(
        <>
          <Segmented value={metric} onChange={setMetric} items={[
            { value: 'views', label: 'Vues' }, { value: 'interactions', label: 'Interactions' }, { value: 'followers', label: 'Abonnés' },
          ]} />
          <Segmented value={view} onChange={setView} items={[
            { value: 'chart', label: 'Graphique', icon: LineChart }, { value: 'table', label: 'Tableau', icon: Table2 },
          ]} />
        </>
      )}
    >
      {loading ? (
        <div className="h-56 rounded-lg bg-muted/40 animate-pulse" aria-busy="true" aria-label="Chargement" />
      ) : surfaces.length === 0 ? (
        <Unavailable
          text={data && data.status === 'ok'
            ? `Pas assez de relevés pour une courbe de ${METRIC_LABEL[metric].toLowerCase()} : il faut deux relevés consécutifs.`
            : 'La courbe apparaît après deux relevés quotidiens.'}
        />
      ) : view === 'chart' ? (
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={rows} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 3" />
              <XAxis dataKey="day" tickFormatter={(d: string) => fmtDay(d)} minTickGap={28} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} tickFormatter={(v: number) => compact(v)} />
              <Tooltip
                contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }}
                labelFormatter={(d: string) => fmtDay(d, true)}
                formatter={(v: number, name: string) => [nf(v), networkOf(name as Surface).name]}
              />
              {surfaces.map((s) => (
                <Area key={s} type="monotone" dataKey={s} stackId="1" stroke={NETWORK_CHART[s]} fill={NETWORK_CHART[s]} fillOpacity={0.18} strokeWidth={1.75} />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="overflow-x-auto max-h-72 overflow-y-auto">
          <table className="w-full text-[12px] tabular-nums">
            <thead className="sticky top-0 bg-card">
              <tr className="text-muted-foreground border-b border-border/60">
                <th className="text-left font-medium py-1.5 pr-3">Jour</th>
                {surfaces.map((s) => <th key={s} className="text-right font-medium py-1.5 px-3">{networkOf(s).name}</th>)}
                <th className="text-right font-medium py-1.5 pl-3">Total</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice().reverse().map((r) => {
                const total = surfaces.reduce((s, x) => s + ((r[x] as number) ?? 0), 0);
                return (
                  <tr key={r.day as string} className="border-b border-border/30">
                    <td className="py-1.5 pr-3">{fmtDay(r.day as string, true)}</td>
                    {surfaces.map((s) => <td key={s} className="text-right py-1.5 px-3">{r[s] != null ? nf(r[s] as number) : ''}</td>)}
                    <td className="text-right py-1.5 pl-3 font-medium">{nf(total)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}

// ─── Top 5 posts (Buffer) ───────────────────────────────────────────────────
function TopPosts({ data, loading, byKey }: {
  data: Exclude<InsightsPayload, { status: 'not-installed' }> | null; loading: boolean; byKey: Map<string, AccountView>;
}) {
  const [by, setBy] = useState<'views' | 'interactions'>('views');
  const router = useRouter();
  const [dup, setDup] = useState<string | null>(null);
  const posts = (data?.posts ?? []).filter((p) => (by === 'views' ? p.views != null : true))
    .slice().sort((a, b) => (by === 'views' ? (b.views ?? 0) - (a.views ?? 0) : b.interactions - a.interactions)).slice(0, 5);

  // « Dupliquer en brouillon » : reprend la légende dans un nouveau post du cockpit.
  const duplicate = async (p: InsightPost) => {
    setDup(p.key);
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data: row } = await supabase.from('content_posts').insert({
        user_id: user.id, title: p.caption.split('\n')[0].slice(0, 80), script: p.caption, status: 'draft', media_type: 'none',
      }).select('id').single();
      if (row) router.push('/app/marketing/organic/content');
    }
    setDup(null);
  };

  return (
    <Section
      title="Top 5 posts"
      subtitle={data ? fmtRange(data.from, data.to) : undefined}
      actions={(
        <div className="flex items-center gap-2">
          <Segmented value={by} onChange={setBy} items={[{ value: 'views', label: 'Vues' }, { value: 'interactions', label: 'Interactions' }]} />
          <Link href="/app/marketing/organic/analytics" className="text-[12px] text-primary hover:underline inline-flex items-center gap-1">
            Tous les posts <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      )}
    >
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
          {Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-40 rounded-lg bg-muted/40 animate-pulse" />)}
        </div>
      ) : posts.length === 0 ? (
        <Unavailable text={data && data.status === 'ok'
          ? (by === 'views' ? 'Aucun post avec des vues sur la période (Instagram et TikTok demandent une autorisation en plus).' : 'Aucun post publié sur la période.')
          : 'Le classement apparaît après le premier relevé de tes comptes.'} />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
          {posts.map((p, i) => {
            const a = byKey.get(p.accountKey);
            const value = by === 'views' ? p.views ?? 0 : p.interactions;
            return (
              <div key={p.key} className="rounded-lg border border-border/60 bg-background/40 flex flex-col overflow-hidden min-w-0">
                <div className="flex items-center justify-between px-3 py-1.5 bg-muted/50 text-[11px]">
                  <span className="font-medium text-muted-foreground">#{i + 1}</span>
                  <span className="font-semibold tabular-nums">{nf(value)} {by === 'views' ? 'vues' : 'interactions'}</span>
                </div>
                <div className="p-3 flex-1 flex flex-col gap-2 min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground min-w-0">
                    <NetworkIcon surface={p.surface} />
                    <span className="truncate">{a?.name ?? networkOf(p.surface).name}</span>
                    {p.publishedAt && <span className="shrink-0">· {fmtDay(p.publishedAt.slice(0, 10))}</span>}
                  </div>
                  <div className="flex gap-2 min-w-0">
                    <p className="text-[12px] leading-snug line-clamp-3 flex-1 min-w-0">{p.caption || 'Sans légende'}</p>
                    {p.thumbnail ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.thumbnail} alt="" className="h-12 w-12 rounded-md object-cover shrink-0 bg-muted" referrerPolicy="no-referrer" />
                    ) : (
                      <span className="h-12 w-12 rounded-md bg-muted flex items-center justify-center shrink-0"><ImageIcon className="h-4 w-4 text-muted-foreground" /></span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 mt-auto pt-1">
                    {p.permalink && (
                      <a href={p.permalink} target="_blank" rel="noreferrer" title="Ouvrir le post"
                        className="h-7 w-7 rounded-md border border-border inline-flex items-center justify-center hover:bg-accent">
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <button onClick={() => duplicate(p)} disabled={dup === p.key} title="Dupliquer en brouillon"
                      className="h-7 w-7 rounded-md border border-border inline-flex items-center justify-center hover:bg-accent disabled:opacity-50">
                      {dup === p.key ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Section>
  );
}

// ─── Tableau par compte ─────────────────────────────────────────────────────
function AccountsTable({ data, loading, accounts }: {
  data: Exclude<InsightsPayload, { status: 'not-installed' }> | null; loading: boolean; accounts: AccountView[];
}) {
  const stats = new Map((data?.byAccount ?? []).map((r) => [r.key, r]));
  const missingCell = (a: AccountView, metric: string) => a.missing.find((m) => m.metric === metric);
  return (
    <Section title="Par compte" subtitle="Vues médianes par post (Later) : un post viral ne cache pas les autres">
      {loading ? (
        <div className="h-32 rounded-lg bg-muted/40 animate-pulse" />
      ) : accounts.length === 0 ? (
        <Unavailable text="Aucun compte connecté." action={{ label: 'Connecter un compte', href: '/app/marketing/organic/accounts' }} />
      ) : (
        <div className="overflow-x-auto -mx-1">
          <table className="w-full text-[12px] tabular-nums min-w-[760px] whitespace-nowrap">
            <thead>
              <tr className="text-muted-foreground border-b border-border/60">
                <th className="text-left font-medium py-2 px-1">Compte</th>
                <th className="text-right font-medium py-2 px-2">Posts</th>
                <th className="text-right font-medium py-2 px-2">Vues</th>
                <th className="text-right font-medium py-2 px-2">Vues médianes / post</th>
                <th className="text-right font-medium py-2 px-2">Interactions</th>
                <th className="text-right font-medium py-2 px-2">Taux d&apos;engagement</th>
                <th className="text-right font-medium py-2 px-2">Abonnés</th>
                <th className="text-right font-medium py-2 px-1">Variation</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((a) => {
                const s = stats.get(a.key);
                const noViews = missingCell(a, 'Vues');
                const cell = (v: number | null | undefined, fmt: (n: number) => string = nf, reason?: string) =>
                  v != null ? fmt(v) : <span className="text-muted-foreground/70" title={reason}>{reason ? 'autorisation requise' : 'pas encore relevé'}</span>;
                return (
                  <tr key={a.key} className="border-b border-border/30 last:border-0">
                    <td className="py-2 px-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <AccountAvatar account={a} size={24} />
                        <span className="truncate max-w-[200px]">{a.name}</span>
                        {a.label && <span className="text-[10px] rounded bg-muted px-1.5 py-0.5 text-muted-foreground shrink-0">{a.label}</span>}
                      </div>
                    </td>
                    <td className="text-right py-2 px-2">{s ? nf(s.posts) : cell(null)}</td>
                    <td className="text-right py-2 px-2">{cell(s?.views, compact, noViews ? `Nécessite ${noViews.scope}` : undefined)}</td>
                    <td className="text-right py-2 px-2">{cell(s?.medianViews, (n) => nf(Math.round(n)), noViews ? `Nécessite ${noViews.scope}` : undefined)}</td>
                    <td className="text-right py-2 px-2">{cell(s?.interactions)}</td>
                    <td className="text-right py-2 px-2">{cell(s?.engagement, (n) => `${(n * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`, noViews ? `Nécessite ${noViews.scope}` : undefined)}</td>
                    <td className="text-right py-2 px-2">{cell(s?.followers ?? a.followers)}</td>
                    <td className={cn('text-right py-2 px-1', s?.followersDelta != null && (s.followersDelta > 0 ? 'text-emerald-600' : s.followersDelta < 0 ? 'text-rose-600' : ''))}>
                      {s?.followersDelta != null ? `${s.followersDelta > 0 ? '+' : ''}${nf(s.followersDelta)}` : <span className="text-muted-foreground/70">historique insuffisant</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}

// ─── Posts à venir (programmés ET futurs seulement) ──────────────────────────
// Avant : aucun filtre, d'où un brouillon « Sans titre » du 11 juin compté « Programmé ».
// Buffer sépare la file programmée des brouillons (vue « No Date »).
export function UpcomingPosts() {
  const [rows, setRows] = useState<{ id: string; title: string; scheduled_at: string; platforms: Surface[] }[] | null>(null);
  const [drafts, setDrafts] = useState<number | null>(null);
  useEffect(() => {
    const nowIso = new Date().toISOString();
    supabase.from('content_posts')
      .select('id,title,scheduled_at,content_post_targets(platform)')
      .eq('status', 'scheduled').gte('scheduled_at', nowIso)
      .order('scheduled_at', { ascending: true }).limit(5)
      .then(({ data }) => setRows(((data ?? []) as unknown as { id: string; title: string; scheduled_at: string; content_post_targets: { platform: Surface }[] }[])
        .map((p) => ({ id: p.id, title: p.title, scheduled_at: p.scheduled_at, platforms: (p.content_post_targets ?? []).map((t) => t.platform) }))));
    supabase.from('content_posts').select('id', { count: 'exact', head: true }).eq('status', 'draft')
      .then(({ count }) => setDrafts(count ?? 0));
  }, []);
  return (
    <Section
      title="Posts à venir"
      subtitle={drafts != null ? `${drafts} brouillon${drafts > 1 ? 's' : ''} à part, jamais comptés comme programmés` : undefined}
      actions={<Link href="/app/marketing/organic/calendar" className="text-[12px] text-primary hover:underline inline-flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> Calendrier</Link>}
    >
      {rows == null ? (
        <div className="h-12 rounded-lg bg-muted/40 animate-pulse" />
      ) : rows.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">
          Aucun post programmé.{' '}
          <Link href="/app/marketing/organic/calendar" className="text-primary hover:underline">Programmer un post</Link>
        </p>
      ) : (
        <ul className="divide-y divide-border/50">
          {rows.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-2.5">
              <span className="text-[12px] text-muted-foreground tabular-nums w-28 shrink-0">
                {new Date(p.scheduled_at).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </span>
              <span className="text-sm flex-1 truncate">{p.title || 'Post sans titre'}</span>
              <span className="flex items-center gap-1 shrink-0">{p.platforms.map((s) => <NetworkIcon key={s} surface={s} />)}</span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

// ─── Filtres ────────────────────────────────────────────────────────────────
// Filtre « Channels » de Buffer : multi-choix, groupé par marque (Metricool).
function AccountFilter({ accounts, selected, onChange }: {
  accounts: AccountView[]; selected: string[] | null; onChange: (v: string[] | null) => void;
}) {
  const groups = new Map<string, AccountView[]>();
  for (const a of accounts) {
    const k = a.label || 'Sans marque';
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(a);
  }
  const isOn = (k: string) => selected == null || selected.includes(k);
  const toggle = (k: string) => {
    const base = selected ?? accounts.map((a) => a.key);
    const next = base.includes(k) ? base.filter((x) => x !== k) : base.concat(k);
    onChange(next.length === accounts.length ? null : next);
  };
  const n = selected == null ? accounts.length : selected.length;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="h-8 px-2.5 rounded-lg border border-border bg-card text-[12px] font-medium inline-flex items-center gap-1.5 hover:bg-accent">
        Comptes <span className="text-muted-foreground">{selected == null ? 'tous' : `${n}/${accounts.length}`}</span> <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        {accounts.length === 0 && <div className="px-2 py-1.5 text-[12px] text-muted-foreground">Aucun compte connecté</div>}
        {Array.from(groups.entries()).map(([g, list], gi) => (
          <div key={g}>
            {gi > 0 && <DropdownMenuSeparator />}
            {groups.size > 1 && <DropdownMenuLabel className="text-[11px] text-muted-foreground">{g}</DropdownMenuLabel>}
            {list.map((a) => (
              <DropdownMenuCheckboxItem key={a.key} checked={isOn(a.key)} onSelect={(e) => e.preventDefault()} onCheckedChange={() => toggle(a.key)} className="text-[12px] gap-2">
                <NetworkIcon surface={a.surface} /> <span className="truncate">{a.name}</span>
              </DropdownMenuCheckboxItem>
            ))}
          </div>
        ))}
        {selected != null && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-[12px]" onSelect={() => onChange(null)}>Tout sélectionner</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function NetworkFilter({ value, onChange }: { value: Surface[]; onChange: (v: Surface[]) => void }) {
  return (
    <div className="inline-flex items-center gap-0.5 rounded-lg border border-border bg-card p-0.5">
      <button onClick={() => onChange([])} className={cn('h-7 px-2 rounded-md text-[12px] font-medium', value.length === 0 ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-accent')}>
        Tous
      </button>
      {NETWORKS.map((n) => {
        const on = value.includes(n.id);
        return (
          <button key={n.id} title={n.name}
            onClick={() => onChange(on ? value.filter((x) => x !== n.id) : value.concat(n.id))}
            className={cn('h-7 w-7 rounded-md inline-flex items-center justify-center', on ? 'bg-primary/10' : 'hover:bg-accent opacity-70')}>
            <n.icon className="h-3.5 w-3.5" style={{ color: n.color }} />
          </button>
        );
      })}
    </div>
  );
}

// Export : les 3 fichiers de Buffer (summary, posts, timeseries), un par clic.
function ExportMenu({ data, byKey, disabled }: {
  data: Exclude<InsightsPayload, { status: 'not-installed' }> | null; byKey: Map<string, AccountView>; disabled: boolean;
}) {
  const name = (k: string) => byKey.get(k)?.name ?? k;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger disabled={disabled} className="h-8 px-2.5 rounded-lg border border-border bg-card text-[12px] font-medium inline-flex items-center gap-1.5 hover:bg-accent disabled:opacity-50">
        <Download className="h-3.5 w-3.5" /> Exporter
      </DropdownMenuTrigger>
      {data && (
        <DropdownMenuContent align="end">
          <DropdownMenuItem className="text-[12px]" onSelect={() => {
            const c = data.summary.current; const p = data.summary.previous;
            downloadCsv(`appolyn-resume-${data.from}-${data.to}.csv`, ['Métrique', `${data.from} au ${data.to}`, `${data.prevFrom} au ${data.prevTo}`], [
              ['Vues', c.views, p.views], ['Interactions', c.interactions, p.interactions],
              ['Nouveaux abonnés', c.newFollowers, p.newFollowers], ['Abonnés (fin de période)', c.followers, p.followers], ['Posts publiés', c.posts, p.posts],
            ]);
          }}>Résumé (CSV)</DropdownMenuItem>
          <DropdownMenuItem className="text-[12px]" onSelect={() => downloadCsv(`appolyn-posts-${data.from}-${data.to}.csv`,
            ['Date', 'Compte', 'Réseau', 'Légende', 'Vues', 'Likes', 'Commentaires', 'Partages', 'Enregistrements', 'Interactions', 'Engagement', 'Lien'],
            data.posts.map((p) => [p.publishedAt?.slice(0, 10) ?? '', name(p.accountKey), networkOf(p.surface).name, p.caption.replace(/\s+/g, ' ').slice(0, 200),
              p.views, p.likes, p.comments, p.shares, p.saves, p.interactions, p.engagement != null ? Math.round(p.engagement * 1000) / 10 : null, p.permalink]))}>
            Posts (CSV)
          </DropdownMenuItem>
          <DropdownMenuItem className="text-[12px]" onSelect={() => downloadCsv(`appolyn-quotidien-${data.from}-${data.to}.csv`,
            ['Jour', 'Réseau', 'Vues', 'Interactions', 'Abonnés'],
            data.daily.map((d) => [d.day, networkOf(d.surface).name, d.views, d.interactions, d.followers]))}>
            Série quotidienne (CSV)
          </DropdownMenuItem>
        </DropdownMenuContent>
      )}
    </DropdownMenu>
  );
}
