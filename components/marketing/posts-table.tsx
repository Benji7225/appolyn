'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { ArrowDown, ArrowUp, Download, ExternalLink, Image as ImageIcon, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PeriodPills, Section, Unavailable } from './kpi';
import { resolvePeriod, fmtDay, nf, compact, addDays, todayIso, type PeriodKey } from './period';
import { useSocialAccounts, authHeaders } from './use-accounts';
import { useInsights, type InsightPost } from './use-insights';
import { NETWORKS, NetworkIcon, networkOf } from './networks';
import { downloadCsv } from './csv';
import type { Surface } from './accounts';

// Onglet « Posts ». Copié de Metricool (liste des publications d'un réseau : une ligne par
// post, colonnes triables, export CSV ; clic = « analyse avancée » avec l'évolution du post
// jour par jour) et de Later (vues médianes en repère). Les colonnes non fournies par un
// réseau disent pourquoi au lieu d'un tiret.

type SortKey = 'date' | 'views' | 'likes' | 'comments' | 'shares' | 'saves' | 'interactions' | 'engagement';
const COLS: { key: SortKey; label: string }[] = [
  { key: 'views', label: 'Vues' }, { key: 'likes', label: 'Likes' }, { key: 'comments', label: 'Comm.' },
  { key: 'shares', label: 'Partages' }, { key: 'saves', label: 'Enreg.' }, { key: 'interactions', label: 'Interactions' },
  { key: 'engagement', label: 'Engagement' },
];

export function PostsTable() {
  const { data: acc } = useSocialAccounts();
  const accounts = useMemo(() => acc?.accounts ?? [], [acc]);
  const byKey = useMemo(() => new Map(accounts.map((a) => [a.key, a])), [accounts]);
  const [periodKey, setPeriodKey] = useState<PeriodKey>('30d');
  const [custom, setCustom] = useState({ from: addDays(todayIso(), -29), to: todayIso() });
  const period = resolvePeriod(periodKey, { customFrom: custom.from, customTo: custom.to });
  const { data, loading, error } = useInsights(period.from, period.to, null);
  const [network, setNetwork] = useState<Surface | 'all'>('all');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'date', dir: 'desc' });
  const [open, setOpen] = useState<string | null>(null);

  const ok = data && data.status !== 'not-installed' ? data : null;
  const rows = useMemo(() => {
    const list = (ok?.posts ?? []).filter((p) => (network === 'all' || p.surface === network)
      && (!q.trim() || p.caption.toLowerCase().includes(q.trim().toLowerCase())));
    const val = (p: InsightPost): number => {
      if (sort.key === 'date') return p.publishedAt ? Date.parse(p.publishedAt) : 0;
      const v = p[sort.key];
      return v == null ? -1 : v;
    };
    return list.slice().sort((a, b) => (sort.dir === 'desc' ? val(b) - val(a) : val(a) - val(b)));
  }, [ok, network, q, sort]);

  const viewsKnown = rows.filter((p) => p.views != null).map((p) => p.views!);
  const medianViews = viewsKnown.length ? viewsKnown.slice().sort((a, b) => a - b)[Math.floor(viewsKnown.length / 2)] : null;

  const head = (k: SortKey, label: string, align: 'left' | 'right' = 'right') => (
    <th className={cn('font-medium py-2 px-2 whitespace-nowrap', align === 'right' ? 'text-right' : 'text-left')}>
      <button className="inline-flex items-center gap-0.5 hover:text-foreground" onClick={() => setSort((s) => ({ key: k, dir: s.key === k && s.dir === 'desc' ? 'asc' : 'desc' }))}>
        {label}
        {sort.key === k && (sort.dir === 'desc' ? <ArrowDown className="h-3 w-3" /> : <ArrowUp className="h-3 w-3" />)}
      </button>
    </th>
  );

  const missingFor = (p: InsightPost, metric: string) => byKey.get(p.accountKey)?.missing.find((m) => m.metric === metric);
  const cell = (p: InsightPost, v: number | null, metric: string, fmt: (n: number) => string = nf) => {
    if (v != null) return fmt(v);
    const m = missingFor(p, metric);
    return <span className="text-muted-foreground/70" title={m ? `Nécessite l'autorisation ${m.scope}` : `${networkOf(p.surface).name} ne fournit pas ce chiffre`}>{m ? 'autorisation' : 'non fourni'}</span>;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <PeriodPills value={periodKey} onChange={setPeriodKey} options={['7d', '30d', 'mtd', 'lastmonth', 'custom']} period={period} custom={custom} onCustom={setCustom} />
        <div className="flex items-center gap-2 flex-wrap">
          <label className="relative">
            <Search className="h-3.5 w-3.5 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher une légende" className="h-8 w-48 rounded-lg border border-border bg-card pl-7 pr-2 text-[12px]" />
          </label>
          <div className="inline-flex items-center gap-0.5 rounded-lg border border-border bg-card p-0.5">
            <button onClick={() => setNetwork('all')} className={cn('h-7 px-2 rounded-md text-[12px] font-medium', network === 'all' ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-accent')}>Tous</button>
            {NETWORKS.map((n) => (
              <button key={n.id} title={n.name} onClick={() => setNetwork(network === n.id ? 'all' : n.id)}
                className={cn('h-7 w-7 rounded-md inline-flex items-center justify-center', network === n.id ? 'bg-primary/10' : 'hover:bg-accent opacity-70')}>
                <n.icon className="h-3.5 w-3.5" style={{ color: n.color }} />
              </button>
            ))}
          </div>
          <button disabled={rows.length === 0}
            onClick={() => downloadCsv(`appolyn-posts-${period.from}-${period.to}.csv`,
              ['Date', 'Compte', 'Réseau', 'Légende', 'Vues', 'Likes', 'Commentaires', 'Partages', 'Enregistrements', 'Interactions', 'Engagement (%)', 'Lien'],
              rows.map((p) => [p.publishedAt?.slice(0, 10) ?? '', byKey.get(p.accountKey)?.name ?? '', networkOf(p.surface).name, p.caption.replace(/\s+/g, ' ').slice(0, 200),
                p.views, p.likes, p.comments, p.shares, p.saves, p.interactions, p.engagement != null ? Math.round(p.engagement * 1000) / 10 : null, p.permalink]))}
            className="h-8 px-2.5 rounded-lg border border-border bg-card text-[12px] font-medium inline-flex items-center gap-1.5 hover:bg-accent disabled:opacity-50">
            <Download className="h-3.5 w-3.5" /> Exporter
          </button>
        </div>
      </div>

      <Section
        title={ok ? `${nf(rows.length)} post${rows.length > 1 ? 's' : ''} publiés` : 'Posts publiés'}
        subtitle={medianViews != null ? `Vues médianes par post : ${nf(medianViews)}` : 'Compteurs du dernier relevé quotidien'}
      >
        {loading && !data ? (
          <div className="space-y-2">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-11 rounded-md bg-muted/40 animate-pulse" />)}</div>
        ) : error ? (
          <Unavailable text={`Lecture impossible : ${error}.`} />
        ) : !ok ? (
          <Unavailable text="Le relevé quotidien des comptes n'a encore jamais tourné : la liste se remplit après le premier relevé." />
        ) : accounts.length === 0 ? (
          <Unavailable text="Aucun compte connecté." action={{ label: 'Connecter un compte', href: '/app/marketing/organic/accounts' }} />
        ) : rows.length === 0 ? (
          <Unavailable text="Aucun post publié sur la période pour ces filtres." />
        ) : (
          <div className="overflow-x-auto -mx-1">
            <table className="w-full text-[12px] tabular-nums min-w-[900px]">
              <thead>
                <tr className="text-muted-foreground border-b border-border/60">
                  {head('date', 'Date', 'left')}
                  <th className="text-left font-medium py-2 px-2">Post</th>
                  {COLS.map((c) => <th key={c.key} className="p-0">{head(c.key, c.label)}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => {
                  const a = byKey.get(p.accountKey);
                  return (
                    <Fragment key={p.key}>
                      <tr className={cn('border-b border-border/30 cursor-pointer hover:bg-accent/40', open === p.key && 'bg-accent/40')} onClick={() => setOpen(open === p.key ? null : p.key)}>
                        <td className="py-2 px-2 whitespace-nowrap text-muted-foreground">{p.publishedAt ? fmtDay(p.publishedAt.slice(0, 10)) : ''}</td>
                        <td className="py-2 px-2">
                          <div className="flex items-center gap-2 min-w-0 max-w-[360px]">
                            {p.thumbnail ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={p.thumbnail} alt="" className="h-9 w-9 rounded object-cover bg-muted shrink-0" referrerPolicy="no-referrer" />
                            ) : <span className="h-9 w-9 rounded bg-muted shrink-0 inline-flex items-center justify-center"><ImageIcon className="h-3.5 w-3.5 text-muted-foreground" /></span>}
                            <div className="min-w-0">
                              <p className="truncate">{p.caption || 'Sans légende'}</p>
                              <p className="text-[11px] text-muted-foreground inline-flex items-center gap-1"><NetworkIcon surface={p.surface} className="h-3 w-3" /> {a?.name ?? networkOf(p.surface).name}</p>
                            </div>
                          </div>
                        </td>
                        <td className="text-right py-2 px-2">{cell(p, p.views, 'Vues', compact)}</td>
                        <td className="text-right py-2 px-2">{cell(p, p.likes, 'Interactions')}</td>
                        <td className="text-right py-2 px-2">{cell(p, p.comments, 'Interactions')}</td>
                        <td className="text-right py-2 px-2">{cell(p, p.shares, 'Partages et enregistrements')}</td>
                        <td className="text-right py-2 px-2">{cell(p, p.saves, 'Partages et enregistrements')}</td>
                        <td className="text-right py-2 px-2 font-medium">{nf(p.interactions)}</td>
                        <td className="text-right py-2 px-2">{cell(p, p.engagement, 'Vues', (n) => `${(n * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`)}</td>
                      </tr>
                      {open === p.key && (
                        <tr className="border-b border-border/30 bg-accent/20">
                          <td colSpan={9} className="p-3"><PostCurve post={p} /></td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </div>
  );
}

// Évolution d'un post jour par jour (Metricool « Analyses avancées »).
function PostCurve({ post }: { post: InsightPost }) {
  const [series, setSeries] = useState<{ day: string; views: number | null; likes: number | null; comments: number | null }[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let off = false;
    (async () => {
      try {
        const r = await fetch(`/api/social/insights?post=${encodeURIComponent(post.key)}`, { headers: await authHeaders() });
        const j = await r.json() as { series?: typeof series; error?: string };
        if (off) return;
        if (j.error) setErr(j.error); else setSeries(j.series ?? []);
      } catch { if (!off) setErr('réseau'); }
    })();
    return () => { off = true; };
  }, [post.key]);
  const metric = post.views != null ? 'views' : 'likes';
  return (
    <div className="flex flex-col md:flex-row gap-4">
      <div className="flex-1 min-w-0">
        <p className="text-[12px] font-medium mb-1">{metric === 'views' ? 'Vues' : 'Likes'} cumulés, relevé par relevé</p>
        {err ? <Unavailable text={`Courbe indisponible : ${err}.`} />
          : series == null ? <div className="h-36 rounded-md bg-muted/40 animate-pulse" />
            : series.length < 2 ? <Unavailable text="Un seul relevé pour ce post : la courbe apparaît dès le relevé suivant." />
              : (
                <div className="h-36">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={series} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 3" />
                      <XAxis dataKey="day" tickFormatter={(d: string) => fmtDay(d)} axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} minTickGap={24} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} tickFormatter={(v: number) => compact(v)} />
                      <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }} labelFormatter={(d: string) => fmtDay(d, true)} formatter={(v: number) => [nf(v), metric === 'views' ? 'Vues' : 'Likes']} />
                      <Line type="monotone" dataKey={metric} stroke="hsl(var(--chart-1))" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
      </div>
      <div className="md:w-64 shrink-0 space-y-1.5 text-[12px]">
        <p className="whitespace-pre-wrap line-clamp-6 text-muted-foreground">{post.caption || 'Sans légende'}</p>
        {post.permalink && (
          <a href={post.permalink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
            Ouvrir sur {networkOf(post.surface).name} <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>
    </div>
  );
}
