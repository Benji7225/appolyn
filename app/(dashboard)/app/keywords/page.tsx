'use client';

// Mots-clés, refonte du 12/12/2026 (spécification « mots-cles.md », §2.1 à §2.4).
//  - Affichage immédiat : la dernière valeur connue (relevé serveur, ou cache local
//    daté), puis mise à jour au fil de l'eau par UN appel groupé.
//  - « Estimation » au lieu de « Popularité » (ce n'est pas un volume de recherche).
//  - Rang sur 200 résultats, « Non classé » distinct de « Pas relevé ».
//  - Tableau à la Astro (nombre + barre), badges T/S/K, cartes d'Appfigures, pied
//    de tableau d'AppTweak, sélection multiple, export CSV, envoi dans l'optimiseur.
//  - La page ne réécrit plus les mots-clés suivis à l'ouverture.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { Search, Trash2, ChevronDown, ChevronUp, Star, ExternalLink, Heart, RefreshCw, Sparkles, Plus, Download, Wand2, X } from 'lucide-react';
import type { KeywordSearch } from '@/lib/database.types';
import { useDashboard } from '@/lib/app-context';
import { getCache, setCache } from '@/lib/cache';
import { keywordOpportunity, opportunityLabel, ESTIMATE_NOTE, RANK_SOURCE_NOTE, RANK_DEPTH } from '@/lib/aso';
import { STOREFRONTS, countryName, flagEmoji, indexedLocalesFor, marketWeight } from '@/lib/indexed-locales';
import { EmptyState, SkeletonStats } from '@/components/dashboard/shell';
import { MetricBar, EstimateBadge, RankCell, FieldBadges } from '@/components/keywords/metric-bar';
import { SummaryCards, RankChart, type HistPoint } from '@/components/keywords/summary';
import { SuggestionsPanel, useSuggestions } from '@/components/keywords/suggestions-panel';
import { cachedMetricsFor, metricKey, cachedLocalizations, fetchLocalizations, liveVersion, measureMany, relTime, type TopApp, type AscLoc } from '@/components/keywords/client';
import { words, stem, type Metric } from '@/components/keywords/engine';

// competitors / keyword_snapshots ne sont pas dans les types générés.
const db = supabase as unknown as { from: (t: string) => any };

type SortCol = 'recent' | 'keyword' | 'estimate' | 'difficulty' | 'opportunity' | 'rank' | 'checked';
const SORT_DEFAULT_DIR: Record<Exclude<SortCol, 'recent'>, 'asc' | 'desc'> = {
  keyword: 'asc', estimate: 'desc', difficulty: 'asc', opportunity: 'desc', rank: 'asc', checked: 'desc',
};
const GRID = '28px minmax(170px,1.5fr) 104px 104px 112px 112px minmax(206px,1fr) 84px 40px';
const FRESH_MS = 6 * 60 * 60 * 1000;

type Snap = { keyword_search_id: string; captured_on: string; checked_at: string; status: string; popularity_estimate: number | null; difficulty: number | null; rank: number | null; depth: number; results_count: number | null; top_apps: TopApp[] };
type Live = { m: Metric; top: TopApp[]; source: 'releve' | 'direct' | 'cache'; error?: string };

function AppIconSmall({ url, name }: { url?: string; name: string }) {
  const [error, setError] = useState(false);
  if (error || !url) {
    return <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center text-[10px] text-muted-foreground font-medium shrink-0">{name.charAt(0)}</div>;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={name} width={28} height={28} className="w-7 h-7 rounded-lg object-cover shrink-0" onError={() => setError(true)} />;
}

export default function KeywordsPage() {
  const router = useRouter();
  const { selectedApp, apps, loadingApps } = useDashboard();
  const appId = selectedApp?.id;
  const ascAppId = selectedApp?.asc_app_id ?? null;

  const [searches, setSearches] = useState<KeywordSearch[] | null>(null);
  const [live, setLive] = useState<Record<string, Live>>({});
  const [pending, setPending] = useState<Set<string>>(new Set());
  const [history, setHistory] = useState<Record<string, HistPoint[]>>({});
  const [snapshotsOn, setSnapshotsOn] = useState<boolean | null>(null);
  const [locs, setLocs] = useState<AscLoc[]>([]);
  const [version, setVersion] = useState<{ version?: string; releaseDate?: string } | null>(null);

  const [query, setQuery] = useState('');
  const [country, setCountry] = useState('');
  const [allCountries, setAllCountries] = useState(false);
  const [adding, setAdding] = useState(false);
  const [addMsg, setAddMsg] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [sortCol, setSortCol] = useState<SortCol>('recent');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [filterCountry, setFilterCountry] = useState('all');
  const [panelOpen, setPanelOpen] = useState(false);
  const [liked, setLiked] = useState<Record<number, boolean>>({});
  const [likeMsg, setLikeMsg] = useState('');
  const userIdRef = useRef<string | null>(null);
  const ctrlRef = useRef<AbortController | null>(null);

  // ── Chargement ────────────────────────────────────────────────────────────
  // 1) instantané : mémoire de session, puis cache local daté de chaque mesure.
  useEffect(() => {
    setSelected(new Set()); setExpanded(null); setFilterCountry('all');
    if (!appId) { setSearches([]); return; }
    const c = getCache<KeywordSearch[]>(`keywords:v2:${appId}`);
    setSearches(c ?? null);
    setLive({}); setHistory({}); setLocs([]); setVersion(null);
    if (ascAppId) {
      const cl = cachedLocalizations(ascAppId);
      if (cl) setLocs(cl.localizations);
    }
  }, [appId, ascAppId]);

  const measureLive = useCallback((rows: KeywordSearch[], force = false) => {
    const fromCache: Record<string, Live> = {};
    const need: KeywordSearch[] = [];
    const cache = cachedMetricsFor(rows.map((s) => ({ country: s.country_code, term: s.keyword })), ascAppId);
    for (const s of rows) {
      const c = cache[metricKey(s.country_code, s.keyword)];
      if (c) fromCache[s.id] = { m: c.m, top: c.top, source: 'cache' };
      if (force || !c || Date.now() - Date.parse(c.m.checkedAt) > FRESH_MS) need.push(s);
    }
    if (Object.keys(fromCache).length) {
      setLive((p) => ({ ...fromCache, ...p }));
      // Une mesure gardée sur l'appareil compte comme le point de son jour sur la courbe.
      setHistory((h) => {
        const n = { ...h };
        for (const [id, L] of Object.entries(fromCache)) {
          const day = L.m.checkedAt.slice(0, 10);
          if (!(n[id] ?? []).some((x) => x.day === day)) n[id] = [...(n[id] ?? []), { day, rank: L.m.rank, measured: true }].sort((a, b) => a.day.localeCompare(b.day));
        }
        return n;
      });
    }
    if (!need.length) return;
    // Un seul contrôleur par app : un ajout de mot n'annule pas la mesure déjà en cours.
    const signal = ctrlRef.current?.signal;
    setPending((p) => new Set([...Array.from(p), ...need.map((s) => s.id)]));
    const byKey = new Map<string, KeywordSearch[]>();
    for (const s of need) { const k = `${s.country_code}|${s.keyword.toLowerCase()}`; byKey.set(k, [...(byKey.get(k) ?? []), s]); }
    void measureMany(need.map((s) => ({ keyword: s.keyword, country: s.country_code, id: s.id })), ascAppId, (msg) => {
      const targets = byKey.get(`${msg.country}|${msg.keyword.toLowerCase()}`) ?? [];
      setLive((p) => {
        const n = { ...p };
        for (const s of targets) {
          // Un échec n'efface pas une valeur connue : on garde la dernière, datée.
          if (msg.status !== 'ok' && p[s.id]?.m.status === 'ok') n[s.id] = { ...p[s.id], error: msg.error };
          else n[s.id] = { m: msg, top: msg.topApps ?? [], source: 'direct', error: msg.error };
        }
        return n;
      });
      setPending((p) => { const n = new Set(p); for (const s of targets) n.delete(s.id); return n; });
      if (msg.status === 'ok') {
        const today = new Date().toISOString().slice(0, 10);
        setHistory((h) => {
          const n = { ...h };
          for (const s of targets) {
            const pts = (n[s.id] ?? []).filter((x) => x.day !== today);
            n[s.id] = [...pts, { day: today, rank: msg.rank, measured: true }];
          }
          return n;
        });
        // Sans table de relevés, l'historique se construit encore ici : 1 point par jour,
        // jamais réécrit (ignoreDuplicates), et jamais sur les mots-clés eux-mêmes.
        if (snapshotsRef.current === false && userIdRef.current) {
          for (const s of targets) {
            void supabase.from('keyword_rank_history').upsert(
              { user_id: userIdRef.current, keyword_search_id: s.id, app_id: s.app_id, app_ranking: msg.rank, popularity: msg.popularity, difficulty: msg.difficulty, captured_on: today },
              { onConflict: 'keyword_search_id,captured_on', ignoreDuplicates: true },
            ).then(() => undefined, () => undefined);
          }
        }
      }
    }, signal).catch(() => setPending((p) => { const n = new Set(p); for (const s of need) n.delete(s.id); return n; }));
  }, [ascAppId]);
  const snapshotsRef = useRef<boolean | null>(null);

  // 2) la base : mots suivis + relevés (ou repli sur l'historique d'avant), en parallèle.
  const load = useCallback(async () => {
    if (!appId) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    userIdRef.current = user.id;
    const since = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10);
    const [kw, snaps] = await Promise.all([
      supabase.from('keyword_searches').select('*').eq('user_id', user.id).eq('app_id', appId).order('created_at', { ascending: false }).limit(500),
      db.from('keyword_snapshots').select('keyword_search_id,captured_on,checked_at,status,popularity_estimate,difficulty,rank,depth,results_count,top_apps').eq('app_id', appId).gte('captured_on', since).order('captured_on', { ascending: true }),
    ]);
    const rows = (kw.data ?? []) as KeywordSearch[];
    setSearches(rows);
    setCache(`keywords:v2:${appId}`, rows);

    const snapOk = !snaps.error;
    snapshotsRef.current = snapOk;
    setSnapshotsOn(snapOk);
    const hist: Record<string, HistPoint[]> = {};
    const latest: Record<string, Live> = {};
    if (snapOk) {
      for (const s of (snaps.data ?? []) as Snap[]) {
        (hist[s.keyword_search_id] ??= []).push({ day: s.captured_on, rank: s.rank, measured: s.status === 'ok' });
        if (s.status === 'ok') {
          latest[s.keyword_search_id] = {
            m: { popularity: s.popularity_estimate ?? 0, difficulty: s.difficulty ?? 0, rank: s.rank, status: 'ok', checkedAt: s.checked_at, resultsCount: s.results_count ?? undefined },
            top: s.top_apps ?? [], source: 'releve',
          };
        }
      }
    } else {
      // Repli : table pas encore créée. Historique d'avant (rang sur 50 avant le 12/12/2026).
      const { data: h } = await supabase.from('keyword_rank_history')
        .select('keyword_search_id,app_ranking,captured_on').eq('user_id', user.id).gte('captured_on', since).order('captured_on', { ascending: true });
      for (const r of (h ?? []) as { keyword_search_id: string; app_ranking: number | null; captured_on: string }[]) {
        (hist[r.keyword_search_id] ??= []).push({ day: r.captured_on, rank: r.app_ranking, measured: true, legacy: r.captured_on < '2026-12-12' });
      }
    }
    setHistory((p) => {
      const n = { ...hist };
      for (const [k, v] of Object.entries(p)) {
        const today = v.filter((x) => !(hist[k] ?? []).some((y) => y.day === x.day));
        if (today.length) n[k] = [...(hist[k] ?? []), ...today];
      }
      return n;
    });
    if (Object.keys(latest).length) setLive((p) => ({ ...p, ...latest }));
    // Ce que le relevé n'a pas (encore) couvert aujourd'hui est mesuré en direct.
    const today = new Date().toISOString().slice(0, 10);
    measureLive(rows.filter((s) => !(latest[s.id] && hist[s.id]?.some((x) => x.day === today))));
  }, [appId, measureLive]);

  useEffect(() => {
    const ctrl = new AbortController();
    ctrlRef.current = ctrl;
    void load();
    return () => ctrl.abort();
  }, [load]);

  // Fiche en ligne (badges T/S/K) et version publiée (trait sur la courbe), en fond.
  useEffect(() => {
    if (!ascAppId) return;
    let cancelled = false;
    fetchLocalizations(ascAppId).then((p) => { if (!cancelled) setLocs(p.localizations); }).catch(() => { /* badges absents */ });
    liveVersion(ascAppId, 'us').then((v) => { if (!cancelled) setVersion(v); });
    return () => { cancelled = true; };
  }, [ascAppId]);

  // ── Dérivés ───────────────────────────────────────────────────────────────
  const list = useMemo(() => searches ?? [], [searches]);
  const trackedCounts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const s of list) c[s.country_code] = (c[s.country_code] ?? 0) + 1;
    return c;
  }, [list]);
  const myCountries = useMemo(() => Object.keys(trackedCounts).sort((a, b) => trackedCounts[b] - trackedCounts[a]), [trackedCounts]);
  useEffect(() => { if (!country && myCountries.length) setCountry(myCountries[0]); }, [country, myCountries]);
  const curCountry = country || myCountries[0] || 'us';

  const locByCode = useMemo(() => Object.fromEntries(locs.map((l) => [l.locale, l])), [locs]);
  const fieldsFor = useCallback((keyword: string, cc: string): { badges: ('T' | 'S' | 'K')[]; where: string } => {
    const kw = words(keyword).map(stem);
    if (!kw.length) return { badges: [], where: '' };
    const out = new Set<'T' | 'S' | 'K'>();
    const where: string[] = [];
    for (const l of indexedLocalesFor(cc).all) {
      const f = locByCode[l];
      if (!f) continue;
      const has = (txt: string) => { const s = new Set(words(txt).map(stem)); return kw.every((w) => s.has(w)); };
      const kwSet = new Set(f.keywords.split(',').flatMap((t) => words(t)).map(stem));
      let hit = false;
      if (has(f.title)) { out.add('T'); hit = true; }
      if (has(f.subtitle)) { out.add('S'); hit = true; }
      if (kw.every((w) => kwSet.has(w))) { out.add('K'); hit = true; }
      if (hit) where.push(l);
    }
    return { badges: (['T', 'S', 'K'] as const).filter((x) => out.has(x)), where: where.join(', ') };
  }, [locByCode]);

  const visible = filterCountry === 'all' ? list : list.filter((s) => s.country_code === filterCountry);
  const sorted = useMemo(() => {
    if (sortCol === 'recent') return visible;
    const dir = sortDir === 'asc' ? 1 : -1;
    const val = (s: KeywordSearch): number => {
      const m = live[s.id]?.m;
      const ok = m && m.status === 'ok';
      switch (sortCol) {
        case 'estimate': return ok ? m!.popularity : -1;
        case 'difficulty': return ok ? m!.difficulty : 999;
        case 'opportunity': return ok ? keywordOpportunity(m!.popularity, m!.difficulty) : -1;
        case 'rank': return ok ? (m!.rank ?? RANK_DEPTH + 1) : RANK_DEPTH + 2;
        case 'checked': return ok ? Date.parse(m!.checkedAt) : 0;
        default: return 0;
      }
    };
    return [...visible].sort((a, b) => (sortCol === 'keyword' ? a.keyword.localeCompare(b.keyword) : val(a) - val(b)) * dir);
  }, [visible, sortCol, sortDir, live]);

  const onSort = (col: Exclude<SortCol, 'recent'>) => {
    if (sortCol !== col) { setSortCol(col); setSortDir(SORT_DEFAULT_DIR[col]); }
    else if (sortDir === SORT_DEFAULT_DIR[col]) setSortDir(SORT_DEFAULT_DIR[col] === 'asc' ? 'desc' : 'asc');
    else setSortCol('recent');
  };

  const deltaOf = (id: string): number | null => {
    const h = (history[id] ?? []).filter((p) => p.measured);
    if (h.length < 2) return null;
    const a = h[h.length - 2].rank; const b = h[h.length - 1].rank;
    if (a == null || b == null) return null;
    return a - b;
  };

  const measuredRows = visible.filter((s) => live[s.id]?.m.status === 'ok');
  const footer = useMemo(() => {
    const ms = measuredRows.map((s) => live[s.id].m);
    const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
    const ranks = ms.filter((m) => m.rank != null).map((m) => m.rank as number);
    return { n: visible.length, pop: avg(ms.map((m) => m.popularity)), diff: avg(ms.map((m) => m.difficulty)), rank: avg(ranks), unranked: ms.length - ranks.length, notMeasured: visible.length - ms.length };
  }, [measuredRows, visible.length, live]);

  const sugSeeds = useMemo(() => list.filter((s) => s.country_code === curCountry).map((s) => s.keyword).slice(0, 3), [list, curCountry]);
  const sugg = useSuggestions(appId, ascAppId ?? undefined, curCountry, sugSeeds);
  const trackedInCountry = useMemo(() => new Set(list.filter((s) => s.country_code === curCountry).map((s) => s.keyword.toLowerCase())), [list, curCountry]);

  // ── Actions ───────────────────────────────────────────────────────────────
  /** Ajout en masse : virgules OU retours à la ligne, UNE seule requête d'insertion. */
  const addTerms = useCallback(async (raw: string[], countries: string[]) => {
    if (!appId) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const existing = new Set(list.map((s) => `${s.country_code}|${s.keyword.toLowerCase()}`));
    const terms = Array.from(new Set(raw.map((t) => t.trim().replace(/\s+/g, ' ')).filter((t) => t.length >= 2 && t.length <= 100)));
    const rows = countries.flatMap((cc) => terms.filter((t) => !existing.has(`${cc}|${t.toLowerCase()}`)).map((t) => ({ user_id: user.id, app_id: appId, keyword: t, country_code: cc })));
    if (!rows.length) { setAddMsg('Ces mots sont déjà suivis.'); return; }
    const { data, error } = await supabase.from('keyword_searches').insert(rows).select();
    if (error) { setAddMsg(error.message); return; }
    const inserted = (data ?? []) as KeywordSearch[];
    setSearches((p) => [...inserted, ...(p ?? [])]);
    setAddMsg(`${inserted.length} mot${inserted.length > 1 ? 's' : ''} ajouté${inserted.length > 1 ? 's' : ''}${terms.length * countries.length - rows.length > 0 ? ` (${terms.length * countries.length - rows.length} déjà suivi${terms.length * countries.length - rows.length > 1 ? 's' : ''})` : ''}.`);
    measureLive(inserted);
  }, [appId, list, measureLive]);

  const onAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const terms = query.split(/[,\n]/);
    if (!terms.some((t) => t.trim())) return;
    setAdding(true); setAddMsg('');
    await addTerms(terms, allCountries && myCountries.length ? Array.from(new Set([curCountry, ...myCountries])) : [curCountry]);
    setQuery('');
    setAdding(false);
  };

  const deleteSelected = async () => {
    const ids = Array.from(selected);
    if (!ids.length) return;
    const { error } = await supabase.from('keyword_searches').delete().in('id', ids);
    if (!error) { setSearches((p) => (p ?? []).filter((s) => !selected.has(s.id))); setSelected(new Set()); }
    setConfirmDelete(false);
  };

  const exportCsv = () => {
    const rows = sorted.filter((s) => selected.size === 0 || selected.has(s.id));
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const head = ['mot-clé', 'pays', 'estimation (pas la popularité Apple)', 'difficulté', 'opportunité', 'rang (sur 200)', 'relevé le', 'dans la fiche'];
    const lines = rows.map((s) => {
      const m = live[s.id]?.m;
      const ok = m && m.status === 'ok';
      return [s.keyword, s.country_code.toUpperCase(), ok ? m!.popularity : '', ok ? m!.difficulty : '', ok ? keywordOpportunity(m!.popularity, m!.difficulty) : '',
        ok ? (m!.rank ?? 'non classé') : 'pas relevé', ok ? m!.checkedAt : '', fieldsFor(s.keyword, s.country_code).badges.join('')].map(esc).join(';');
    });
    const blob = new Blob([`﻿${head.map(esc).join(';')}\n${lines.join('\n')}`], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `mots-cles-${(selectedApp?.name ?? 'app').replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const sendToOptimizer = () => {
    const rows = list.filter((s) => selected.has(s.id));
    const countries = Array.from(new Set(rows.map((s) => s.country_code)));
    const terms = rows.map((s) => `${s.country_code}:${s.keyword}`);
    router.push(`/app/keywords/optimiser?pays=${encodeURIComponent(countries.join(','))}&mots=${encodeURIComponent(terms.join('|'))}`);
  };

  const addCompetitor = async (app: TopApp, cc: string) => {
    setLikeMsg('');
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await db.from('competitors').insert({ user_id: user.id, itunes_id: String(app.trackId), country: cc, name: app.trackName, app_id: appId ?? null });
    if (!error || (error.message ?? '').toLowerCase().includes('duplicate')) setLiked((p) => ({ ...p, [app.trackId]: true }));
    else setLikeMsg(error.message);
  };

  const sortHeader = (col: Exclude<SortCol, 'recent'>, label: React.ReactNode, title?: string) => {
    const active = sortCol === col;
    return (
      <button type="button" onClick={() => onSort(col)} title={title}
        className={`flex items-center gap-1 uppercase tracking-wide hover:text-foreground transition-colors text-left ${active ? 'text-foreground' : ''}`}>
        {label}
        {active && (sortDir === 'asc' ? <ChevronUp className="h-3 w-3 shrink-0" /> : <ChevronDown className="h-3 w-3 shrink-0" />)}
      </button>
    );
  };

  const allVisibleSelected = sorted.length > 0 && sorted.every((s) => selected.has(s.id));
  const loadingList = searches === null;
  const countryOptions = useMemo(() => [...STOREFRONTS].sort((a, b) => marketWeight(b) - marketWeight(a) || countryName(a).localeCompare(countryName(b))), []);

  // ── Rendu ─────────────────────────────────────────────────────────────────
  if (!loadingApps && apps.length === 0) {
    return (
      <div className="p-4 md:p-8">
        <h1 className="text-2xl font-semibold tracking-tight">Mots-clés</h1>
        <div className="mt-6"><EmptyState icon={Search} title="Ajoute d'abord une app" description="Crée ton app depuis l'accueil pour suivre ses mots-clés." action={<Link href="/app" className="text-sm text-primary hover:underline">Aller à l&apos;accueil →</Link>} /></div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8">
      <div className="flex items-end justify-between gap-4 flex-wrap mb-6">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">Mots-clés</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Ton rang réel dans la recherche App Store (web, 200 premiers résultats), la difficulté calculée sur le top 10, et une estimation de demande. {snapshotsOn ? 'Relevé chaque nuit.' : 'Mesuré à l’ouverture, gardé 6 h.'}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" className="h-9" onClick={() => setPanelOpen(true)} disabled={!ascAppId}>
            <Sparkles className="h-4 w-4 mr-1.5 text-primary" />
            {sugg.loading && !sugg.data ? 'Suggestions…' : `${sugg.total} suggestion${sugg.total > 1 ? 's' : ''}`}
          </Button>
          <Button size="sm" className="h-9" asChild>
            <Link href={`/app/keywords/optimiser${myCountries.length ? `?pays=${myCountries.slice(0, 3).join(',')}` : ''}`}><Wand2 className="h-4 w-4 mr-1.5" />Optimiser par pays</Link>
          </Button>
        </div>
      </div>

      {/* Ajout en masse */}
      <form onSubmit={onAddSubmit} className="rounded-xl border border-border/50 bg-card p-3 mb-5">
        <div className="flex gap-2 flex-wrap items-start">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <textarea
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !query.includes('\n')) { e.preventDefault(); (e.currentTarget.form as HTMLFormElement | null)?.requestSubmit(); } }}
              rows={query.includes('\n') ? Math.min(6, query.split('\n').length + 1) : 1}
              placeholder="Mots-clés (virgules ou un par ligne)"
              className="w-full resize-none rounded-lg border border-border/60 bg-background pl-9 pr-3 py-2.5 text-sm leading-5 focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <select value={curCountry} onChange={(e) => setCountry(e.target.value)} aria-label="Pays"
            className="text-sm bg-background border border-border/60 rounded-lg px-3 h-10 text-foreground focus:outline-none max-sm:flex-1">
            {myCountries.length > 0 && (
              <optgroup label="Déjà suivis">
                {myCountries.map((c) => <option key={`m-${c}`} value={c}>{flagEmoji(c)} {countryName(c)} ({trackedCounts[c]})</option>)}
              </optgroup>
            )}
            <optgroup label="Toutes les vitrines (175)">
              {countryOptions.filter((c) => !trackedCounts[c]).map((c) => <option key={c} value={c}>{flagEmoji(c)} {countryName(c)}</option>)}
            </optgroup>
          </select>
          <Button type="submit" disabled={adding || !query.trim()} className="h-10">
            {adding ? <RefreshCw className="h-4 w-4 mr-1.5 animate-spin" /> : <Plus className="h-4 w-4 mr-1.5" />}Ajouter
          </Button>
        </div>
        <div className="flex items-center gap-3 mt-2 flex-wrap">
          {myCountries.length > 1 && (
            <label className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground cursor-pointer">
              <input type="checkbox" checked={allCountries} onChange={(e) => setAllCountries(e.target.checked)} className="accent-[hsl(var(--primary))]" />
              Ajouter dans tous mes pays ({myCountries.length})
            </label>
          )}
          <span className="text-[11px] text-muted-foreground">Langues indexées en {countryName(curCountry)} : {indexedLocalesFor(curCountry).all.join(', ')}</span>
          {addMsg && <span className="text-[11px] text-emerald-600 ml-auto">{addMsg}</span>}
        </div>
      </form>

      {likeMsg && <p className="text-xs text-amber-600 mb-3">{likeMsg}</p>}

      {loadingList ? (
        <>
          <div className="mb-5"><SkeletonStats count={3} /></div>
          <div className="rounded-xl border border-border/50 bg-card p-4 space-y-3" aria-busy="true">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4">
                <div className="h-3.5 w-40 rounded bg-muted animate-pulse" /><div className="h-3 w-16 rounded bg-muted/70 animate-pulse" />
                <div className="h-3 w-16 rounded bg-muted/70 animate-pulse" /><div className="h-3 w-12 rounded bg-muted/70 animate-pulse" />
                <div className="flex gap-1 ml-auto">{Array.from({ length: 5 }).map((__, j) => <div key={j} className="h-7 w-7 rounded-lg bg-muted animate-pulse" />)}</div>
              </div>
            ))}
          </div>
        </>
      ) : list.length === 0 ? (
        <EmptyState icon={Search} title="Aucun mot-clé suivi pour cette app"
          description="Ajoute des mots ci-dessus, ou ouvre les suggestions : on mesure leur difficulté et ton rang réel dans la recherche App Store."
          action={ascAppId ? <Button size="sm" onClick={() => setPanelOpen(true)}><Sparkles className="h-4 w-4 mr-1.5" />Voir les suggestions</Button> : undefined} />
      ) : (
        <>
          <SummaryCards depth={RANK_DEPTH} rows={visible.map((s) => ({ rank: live[s.id]?.m.status === 'ok' ? live[s.id].m.rank : undefined, measured: live[s.id]?.m.status === 'ok', history: history[s.id] ?? [] }))} />

          <div className="flex items-center gap-2 mb-2 flex-wrap min-h-9">
            {selected.size > 0 ? (
              <div className="flex items-center gap-2 flex-wrap rounded-lg border border-primary/30 bg-primary/5 px-3 py-1.5 w-full">
                <span className="text-[13px] font-medium">{selected.size} sélectionné{selected.size > 1 ? 's' : ''}</span>
                <Button size="sm" variant="outline" className="h-8" onClick={sendToOptimizer}><Wand2 className="h-3.5 w-3.5 mr-1.5" />Envoyer dans l&apos;optimiseur</Button>
                <Button size="sm" variant="outline" className="h-8" onClick={exportCsv}><Download className="h-3.5 w-3.5 mr-1.5" />Exporter en CSV</Button>
                {confirmDelete ? (
                  <span className="inline-flex items-center gap-1.5 text-[12px]">Supprimer {selected.size} mot{selected.size > 1 ? 's' : ''} ?
                    <Button size="sm" variant="destructive" className="h-8" onClick={deleteSelected}>Oui, supprimer</Button>
                    <Button size="sm" variant="ghost" className="h-8" onClick={() => setConfirmDelete(false)}>Non</Button>
                  </span>
                ) : (
                  <Button size="sm" variant="ghost" className="h-8 text-rose-600 hover:text-rose-700" onClick={() => setConfirmDelete(true)}><Trash2 className="h-3.5 w-3.5 mr-1.5" />Supprimer</Button>
                )}
                <button className="ml-auto text-muted-foreground hover:text-foreground" onClick={() => setSelected(new Set())} aria-label="Tout désélectionner"><X className="h-4 w-4" /></button>
              </div>
            ) : (
              <>
                {myCountries.length > 1 && (
                  <select value={filterCountry} onChange={(e) => setFilterCountry(e.target.value)} aria-label="Filtrer par pays"
                    className="text-sm bg-card border border-border/50 rounded-lg px-3 h-9 text-foreground focus:outline-none">
                    <option value="all">Tous les pays ({list.length})</option>
                    {myCountries.map((c) => <option key={c} value={c}>{flagEmoji(c)} {countryName(c)} ({trackedCounts[c]})</option>)}
                  </select>
                )}
                <span className="text-[11px] text-muted-foreground">
                  {pending.size > 0 ? `Mesure en cours : ${pending.size} mot${pending.size > 1 ? 's' : ''}…` : snapshotsOn === false ? 'Relevé serveur pas encore activé : mesures en direct, gardées 6 h.' : ''}
                </span>
                <Button size="sm" variant="ghost" className="h-9 ml-auto" onClick={() => measureLive(visible, true)} disabled={pending.size > 0} title="Mesurer maintenant (respecte la limite d'Apple)">
                  <RefreshCw className={`h-4 w-4 mr-1.5 ${pending.size ? 'animate-spin' : ''}`} />Actualiser
                </Button>
                <Button size="sm" variant="ghost" className="h-9" onClick={exportCsv}><Download className="h-4 w-4 mr-1.5" />CSV</Button>
              </>
            )}
          </div>

          <div className="bg-card border border-border/50 rounded-xl overflow-x-auto scrollbar-macos">
            <div className="min-w-[1080px]">
              <div className="grid items-center gap-3 px-4 py-2.5 border-b border-border/40 text-[11px] font-medium text-muted-foreground uppercase tracking-wide" style={{ gridTemplateColumns: GRID }}>
                <input type="checkbox" aria-label="Tout sélectionner" checked={allVisibleSelected} onChange={() => setSelected(allVisibleSelected ? new Set() : new Set(sorted.map((s) => s.id)))} className="accent-[hsl(var(--primary))]" />
                {sortHeader('keyword', 'Mot-clé')}
                {sortHeader('estimate', <span className="inline-flex items-center gap-1">Estimation <EstimateBadge /></span>, ESTIMATE_NOTE)}
                {sortHeader('difficulty', 'Difficulté', 'Difficulté à entrer dans le top 10 : avis des 10 premières apps et part qui a le mot dans son titre. Rouge dès 75.')}
                {sortHeader('opportunity', 'Opportunité', 'Estimation × (100 − difficulté) / 100 : plus c’est haut, plus le mot est gagnable.')}
                {sortHeader('rank', 'Position', RANK_SOURCE_NOTE)}
                <span>Apps en tête</span>
                {sortHeader('checked', 'Relevé')}
                <span />
              </div>

              {sorted.map((s) => {
                const L = live[s.id];
                const m = L?.m.status === 'ok' ? L.m : undefined;
                const isPending = pending.has(s.id);
                const isExpanded = expanded === s.id;
                const fb = fieldsFor(s.keyword, s.country_code);
                const opp = m ? keywordOpportunity(m.popularity, m.difficulty) : null;
                const ol = opp != null ? opportunityLabel(opp) : null;
                return (
                  <div key={s.id}>
                    <div className={`grid items-center gap-3 px-4 py-2.5 border-b border-border/40 hover:bg-accent/20 transition-colors ${selected.has(s.id) ? 'bg-primary/5' : ''}`} style={{ gridTemplateColumns: GRID }}>
                      <input type="checkbox" aria-label={`Sélectionner ${s.keyword}`} checked={selected.has(s.id)} className="accent-[hsl(var(--primary))]"
                        onChange={() => setSelected((p) => { const n = new Set(p); if (n.has(s.id)) n.delete(s.id); else n.add(s.id); return n; })} />
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-base leading-none shrink-0" title={countryName(s.country_code)}>{flagEmoji(s.country_code)}</span>
                        <span className="text-sm font-medium truncate" title={s.keyword}>{s.keyword}</span>
                        <span title={fb.where ? `Dans ta fiche en ligne (${fb.where})` : undefined}><FieldBadges fields={fb.badges} /></span>
                      </div>
                      <MetricBar kind="estimate" value={m?.popularity} loading={isPending && !m} />
                      <MetricBar kind="difficulty" value={m?.difficulty} loading={isPending && !m} />
                      <div className="text-sm">
                        {ol && opp != null ? (
                          <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium ${ol.tone === 'good' ? 'text-emerald-600 bg-emerald-500/10' : ol.tone === 'mid' ? 'text-amber-600 bg-amber-500/10' : 'text-muted-foreground bg-muted'}`}>{opp} · {ol.text}</span>
                        ) : isPending ? <span className="h-4 w-16 rounded bg-muted animate-pulse inline-block" /> : <span className="text-[11px] text-muted-foreground">pas relevé</span>}
                      </div>
                      <span className="justify-self-start"><RankCell rank={m?.rank} measured={!!m} loading={isPending} delta={deltaOf(s.id)} depth={RANK_DEPTH} error={L?.error} /></span>
                      <div className="flex items-center gap-1 min-w-0">
                        {L && L.top.length > 0 ? (
                          <>
                            {L.top.slice(0, 5).map((a) => <AppIconSmall key={a.trackId} url={a.artworkUrl100} name={a.trackName} />)}
                            {m?.resultsCount && m.resultsCount > 5 ? <span className="text-[11px] text-muted-foreground tabular-nums ml-0.5 shrink-0" title={`${m.resultsCount} apps sortent sur ce mot (sur 200 lues)`}>+{m.resultsCount - 5}</span> : null}
                          </>
                        ) : isPending ? (
                          <div className="flex gap-1">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="w-7 h-7 rounded-lg bg-muted animate-pulse" />)}</div>
                        ) : <span className="text-[11px] text-muted-foreground">{L?.error ?? 'pas relevé'}</span>}
                      </div>
                      <span className="text-[11px] text-muted-foreground" title={m ? `${new Date(m.checkedAt).toLocaleString('fr-FR')} · ${L?.source === 'releve' ? 'relevé serveur' : L?.source === 'cache' ? 'mesure gardée sur cet appareil' : 'mesure en direct'}` : undefined}>
                        {m ? relTime(m.checkedAt) : isPending ? '…' : '—'}
                      </span>
                      <div className="flex items-center justify-end gap-0.5">
                        <button onClick={() => setExpanded(isExpanded ? null : s.id)} className="flex items-center justify-center w-7 h-7 rounded-md text-primary hover:bg-primary/10 transition-colors" title={isExpanded ? 'Réduire' : 'Voir le détail'} aria-label="Détail">
                          {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="px-4 py-4 bg-muted/20 border-b border-border/40">
                        <RankChart points={history[s.id] ?? []} depth={RANK_DEPTH} versionDate={version?.releaseDate} versionLabel={version?.version ? `v${version.version}` : undefined} />
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">Top 10 · « {s.keyword} » · {countryName(s.country_code)}</p>
                          {m && <span className="text-[11px] text-muted-foreground">{m.resultsCount} apps sortent sur ce mot</span>}
                        </div>
                        {!L || L.top.length === 0 ? (
                          <p className="text-xs text-muted-foreground">{isPending ? 'Mesure en cours…' : L?.error ?? 'Pas encore relevé.'}</p>
                        ) : (
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-6 gap-y-0.5">
                            {L.top.slice(0, 10).map((a, i) => (
                              <div key={a.trackId} className="flex items-center gap-3 hover:bg-accent/30 rounded-lg px-2 py-1.5 transition-colors min-w-0">
                                <span className="w-6 text-center text-xs text-muted-foreground tabular-nums shrink-0">#{i + 1}</span>
                                <AppIconSmall url={a.artworkUrl100} name={a.trackName} />
                                <div className="min-w-0 flex-1">
                                  <p className={`text-sm font-medium truncate ${String(a.trackId) === ascAppId ? 'text-primary' : ''}`}>{a.trackName}</p>
                                  <p className="text-xs text-muted-foreground truncate">{a.artistName ?? ''}</p>
                                </div>
                                {a.userRatingCount != null && <span className="text-[11px] text-muted-foreground tabular-nums shrink-0 hidden sm:inline">{a.userRatingCount.toLocaleString('fr-FR')} avis</span>}
                                {a.averageUserRating != null && <span className="flex items-center gap-1 text-xs text-muted-foreground shrink-0"><Star className="h-3 w-3 fill-amber-400 text-amber-400" />{a.averageUserRating.toFixed(1)}</span>}
                                <button onClick={() => addCompetitor(a, s.country_code)} title={liked[a.trackId] ? 'Ajouté aux concurrents' : 'Suivre comme concurrent'} className="shrink-0 p-1 rounded-md hover:bg-accent transition-colors">
                                  <Heart className={`h-4 w-4 ${liked[a.trackId] ? 'fill-rose-500 text-rose-500' : 'text-muted-foreground hover:text-rose-500'}`} />
                                </button>
                                <a href={a.trackViewUrl ?? `https://apps.apple.com/app/id${a.trackId}`} target="_blank" rel="noopener noreferrer" className="shrink-0 text-muted-foreground/50 hover:text-muted-foreground" title="Ouvrir sur l'App Store"><ExternalLink className="h-3.5 w-3.5" /></a>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Pied de tableau (AppTweak) */}
              <div className="grid items-center gap-3 px-4 py-2.5 bg-muted/30 text-[12px] text-muted-foreground" style={{ gridTemplateColumns: GRID }}>
                <span />
                <span className="font-medium text-foreground">{footer.n} mot{footer.n > 1 ? 's' : ''}-clé{footer.n > 1 ? 's' : ''}{footer.notMeasured ? ` · ${footer.notMeasured} pas relevé${footer.notMeasured > 1 ? 's' : ''}` : ''}</span>
                <span className="tabular-nums" title="Estimation moyenne">{footer.pop ?? '·'}<span className="text-[10px]"> moy.</span></span>
                <span className="tabular-nums" title="Difficulté moyenne">{footer.diff ?? '·'}<span className="text-[10px]"> moy.</span></span>
                <span />
                <span className="tabular-nums whitespace-nowrap" title="Rang moyen des mots classés">{footer.rank != null ? `#${footer.rank}${footer.unranked ? ` (${footer.unranked} non classé${footer.unranked > 1 ? 's' : ''})` : ''}` : footer.notMeasured === footer.n ? '·' : 'aucun classé'}</span>
                <span className="col-span-3" />
              </div>
            </div>
          </div>
        </>
      )}

      <SuggestionsPanel
        open={panelOpen}
        onClose={() => setPanelOpen(false)}
        data={sugg.data}
        loading={sugg.loading}
        onReload={(ai) => void sugg.reload(ai)}
        country={curCountry}
        ascAppId={ascAppId}
        tracked={trackedInCountry}
        onAdd={async (terms) => { await addTerms(terms, [curCountry]); }}
      />
    </div>
  );
}
