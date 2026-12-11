'use client';

import { ASC_PROXY_URL } from '@/lib/asc-proxy-url';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Download, Search, Sparkles, RefreshCw, CircleCheck as CheckCircle2, CircleAlert, MessageSquare, Send, ArrowUpRight, Info, Clock,
} from 'lucide-react';
import { ReviewAnalysis } from '@/components/dashboard/review-analysis';
import { useDashboard } from '@/lib/app-context';
import { getCache, setCache } from '@/lib/cache';
import { EmptyState, PageHeader, SkeletonBlock, SkeletonStats } from '@/components/dashboard/shell';
import { reviewStats, reviewsToCsv, triageSummary } from '@/lib/review-triage';
import { countryName, flagEmoji, toIso2 } from '@/lib/countries-fr';
import {
  RatingTiles, StarBreakdown, NewRatingsChart, CountryTable, Stars, StackedStars, PeriodToggle, relTime, sumCounts,
  type RatingsOverviewData, type DailySnap, type HistoryPoint,
} from '@/components/dashboard/ratings-overview';
import { cn } from '@/lib/utils';

const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
// Tables ajoutées par la migration du 12/12/2026 : pas encore dans les types générés.
const db = supabase as unknown as { from: (t: string) => any };

type Review = {
  id: string;
  rating: number;
  title: string;
  body: string;
  territory: string;
  createdDate: string;
  reviewerNickname: string;
  responseBody: string | null;
  /** État réel chez Apple : PENDING_PUBLISH (en attente) ou PUBLISHED (en ligne). */
  responseState?: string | null;
};
type ReviewsSnapshot = { reviews: Review[] };
type Tab = 'all' | 'unanswered' | 'negative' | 'drafts';
type Period = 7 | 30 | 90 | 0;
type Sort = 'recent' | 'oldest' | 'lowest' | 'highest';

const REVIEW_LIMIT = 200;
const fr = (n: number, d = 0) => n.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const plural = (n: number, one: string, many: string) => `${fr(n)} ${n > 1 ? many : one}`;
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

// +n sur 7 j : écart entre le dernier relevé et le plus ancien des 7 derniers jours.
function delta7(points: { day: string; total: number }[]): number | null {
  const pts = [...points].sort((a, b) => a.day.localeCompare(b.day));
  if (pts.length < 2) return null;
  const limit = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
  const latest = pts[pts.length - 1];
  const base = pts.find((p) => p.day >= limit) ?? pts[0];
  if (base === latest) return null;
  return latest.total - base.total;
}

export default function ReviewsPage() {
  const { selectedApp, loadingApps } = useDashboard();
  const appleId = (selectedApp?.asc_app_id ?? '').match(/\d{5,12}/)?.[0] ?? '';

  // Notes publiques
  const [overview, setOverview] = useState<RatingsOverviewData | null>(null);
  const [ovLoading, setOvLoading] = useState(false);
  const [ovError, setOvError] = useState('');
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [snaps, setSnaps] = useState<DailySnap[] | null>(null);
  const [country, setCountry] = useState<string | null>(null);
  const [chartDays, setChartDays] = useState<7 | 30 | 90>(30);

  // Avis écrits (App Store Connect)
  const [credsChecked, setCredsChecked] = useState(false);
  const [hasCreds, setHasCreds] = useState(false);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewsLoaded, setReviewsLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [versionOf, setVersionOf] = useState<Record<string, string>>({});

  // Filtres
  const [tab, setTab] = useState<Tab>('all');
  const [stars, setStars] = useState<number[]>([]);
  const [reviewCountry, setReviewCountry] = useState('');
  const [version, setVersion] = useState('');
  const [period, setPeriod] = useState<Period>(0);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('recent');
  const [batching, setBatching] = useState(false);
  const [batchInfo, setBatchInfo] = useState('');

  // Réponse par avis
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [drafting, setDrafting] = useState<string | null>(null);
  const [publishing, setPublishing] = useState<string | null>(null);
  const [replyError, setReplyError] = useState<Record<string, string>>({});

  useEffect(() => {
    supabase.from('asc_credentials').select('id').maybeSingle().then(({ data }) => { setHasCreds(!!data); setCredsChecked(true); });
  }, []);

  const authHeaders = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    return { Authorization: `Bearer ${session?.access_token}` };
  };

  // Historique : rating_history (existant) + histogrammes quotidiens (table facultative).
  const loadHistory = useCallback(async (appId: string) => {
    const { data } = await supabase.from('rating_history').select('captured_on,avg,count').eq('app_id', appId).order('captured_on', { ascending: true });
    setHistory((data ?? []) as HistoryPoint[]);
    const since = new Date(Date.now() - 120 * 86400000).toISOString().slice(0, 10);
    const r = await db.from('app_rating_snapshots').select('country,captured_on,total,counts').eq('app_id', appId).gte('captured_on', since);
    setSnaps(r.error ? null : ((r.data ?? []) as DailySnap[]));
  }, []);

  // Relevé du jour (1 par jour et par app) : note globale + histogramme par pays.
  const recordToday = useCallback(async (appId: string, ov: RatingsOverviewData) => {
    if (ov.total <= 0 || ov.average == null) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const day = new Date().toISOString().slice(0, 10);
    await supabase.from('rating_history').upsert(
      { user_id: user.id, app_id: appId, avg: Math.round(ov.average * 100) / 100, count: ov.total, captured_on: day },
      { onConflict: 'app_id,captured_on' },
    );
    const rows = ov.countries.filter((c) => c.counts).map((c) => ({
      user_id: user.id, app_id: appId, country: c.code, captured_on: day, total: c.count, average: c.average, counts: c.counts,
    }));
    if (rows.length) await db.from('app_rating_snapshots').upsert(rows, { onConflict: 'app_id,country,captured_on' });
  }, []);

  const loadOverview = useCallback(async (appId: string, id: string) => {
    const key = `ratings-overview:${id}`;
    const cached = getCache<RatingsOverviewData>(key);
    if (cached) setOverview(cached); else { setOverview(null); setOvLoading(true); }
    setOvError('');
    try {
      const r = await fetch(`/api/ratings-overview?id=${id}`, { headers: await authHeaders() });
      const j = await r.json() as RatingsOverviewData & { error?: string };
      if (!r.ok || j.error) setOvError(j.error ?? 'Lecture des notes App Store impossible.');
      else {
        setOverview(j); setCache(key, j);
        await recordToday(appId, j);
      }
    } catch { setOvError('Lecture des notes App Store impossible (réseau).'); }
    setOvLoading(false);
    void loadHistory(appId);
  }, [loadHistory, recordToday]);

  const loadReviews = useCallback(async (ascId: string, appKey: string) => {
    const cached = getCache<ReviewsSnapshot>(`reviews:${appKey}`);
    if (cached) { setReviews(cached.reviews); setReviewsLoaded(true); } else { setLoading(true); setReviewsLoaded(false); }
    setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const r = await fetch(`${ASC_PROXY_URL}?action=get-ratings`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session?.access_token}`, apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ appId: ascId, limit: REVIEW_LIMIT }),
      });
      const json = await r.json() as { reviews?: Review[]; error?: string };
      if (json.error) setError(json.error);
      else {
        const list = json.reviews ?? [];
        setReviews(list); setCache(`reviews:${appKey}`, { reviews: list });
      }
    } catch {
      setError('Connexion à App Store Connect impossible.');
    }
    setLoading(false); setReviewsLoaded(true);
  }, []);

  useEffect(() => {
    setCountry(null); setReviewCountry(''); setVersion(''); setVersionOf({});
    if (!selectedApp || !appleId) { setOverview(null); return; }
    void loadOverview(selectedApp.id, appleId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedApp?.id, appleId]);

  useEffect(() => {
    if (selectedApp && appleId && hasCreds) void loadReviews(selectedApp.asc_app_id, selectedApp.id);
    else { setReviews([]); setReviewsLoaded(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedApp?.id, appleId, hasCreds]);

  // Version de l'app de chaque avis : lue dans le flux RSS public (même auteur et titre).
  useEffect(() => {
    if (!appleId || reviews.length === 0) return;
    const countries = Array.from(new Set(reviews.map((r) => toIso2(r.territory)))).slice(0, 6);
    let cancelled = false;
    (async () => {
      const headers = await authHeaders();
      const map: Record<string, string> = {};
      await Promise.all(countries.map(async (cc) => {
        try {
          const r = await fetch(`/api/store-reviews?id=${appleId}&country=${cc}`, { headers });
          const j = await r.json() as { reviews?: { author: string; title: string; version: string }[] };
          const idx = new Map((j.reviews ?? []).map((x) => [`${norm(x.author)}|${norm(x.title)}`, x.version]));
          for (const rv of reviews) {
            if (toIso2(rv.territory) !== cc) continue;
            const v = idx.get(`${norm(rv.reviewerNickname)}|${norm(rv.title)}`);
            if (v) map[rv.id] = v;
          }
        } catch { /* pas de version pour ce pays */ }
      }));
      if (!cancelled) setVersionOf(map);
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appleId, reviews]);

  // ─── Notes : vue globale ou pays choisi ───────────────────────────────────
  const countryRow = overview && country ? overview.countries.find((c) => c.code === country) ?? null : null;
  const view = useMemo(() => {
    if (!overview) return null;
    if (countryRow) return { total: countryRow.count, average: countryRow.average, counts: countryRow.counts, label: `en ${countryName(countryRow.code)}`, coverage: 1 };
    const counts = sumCounts(overview.countries.map((c) => c.counts));
    const has = counts.some((n) => n > 0);
    const label = overview.countries.length === 1 ? `en ${countryName(overview.countries[0].code)}` : `${overview.countries.length} pays`;
    return { total: overview.total, average: overview.average, counts: has ? counts : null, label, coverage: overview.histogramCoverage };
  }, [overview, countryRow]);

  const snapsByCountry = useMemo(() => {
    if (!snaps) return null;
    const m: Record<string, { day: string; total: number }[]> = {};
    for (const s of snaps) (m[s.country] ??= []).push({ day: s.captured_on, total: s.total });
    return m;
  }, [snaps]);
  const delta7ByCountry = useMemo(() => {
    if (!snapsByCountry) return null;
    const out: Record<string, number> = {};
    for (const [cc, pts] of Object.entries(snapsByCountry)) { const d = delta7(pts); if (d != null) out[cc] = d; }
    return Object.keys(out).length ? out : null;
  }, [snapsByCountry]);
  const tileDelta = country
    ? (snapsByCountry?.[country] ? delta7(snapsByCountry[country]) : null)
    : delta7(history.filter((h) => h.count != null).map((h) => ({ day: h.captured_on, total: h.count! })));

  // ─── Avis écrits : filtres ──────────────────────────────────────────────────
  const writtenByCountry = useMemo(() => {
    if (!hasCreds || !reviewsLoaded) return null;
    const m: Record<string, number> = {};
    for (const r of reviews) { const cc = toIso2(r.territory); m[cc] = (m[cc] ?? 0) + 1; }
    return m;
  }, [reviews, hasCreds, reviewsLoaded]);

  const hasReply = (r: Review) => !!r.responseBody?.trim();
  const hasDraft = (r: Review) => !hasReply(r) && !!(drafts[r.id] ?? '').trim();
  const scoped = useMemo(() => {
    const now = Date.now();
    const cc = country ?? (reviewCountry || null);
    const q = norm(query);
    return reviews.filter((r) => {
      if (cc && toIso2(r.territory) !== cc) return false;
      if (stars.length && !stars.includes(r.rating)) return false;
      if (version && versionOf[r.id] !== version) return false;
      if (period && now - new Date(r.createdDate).getTime() > period * 86400000) return false;
      if (q && !norm(`${r.title} ${r.body} ${r.reviewerNickname}`).includes(q)) return false;
      return true;
    });
  }, [reviews, country, reviewCountry, stars, version, versionOf, period, query]);
  const tabCounts = {
    all: scoped.length,
    unanswered: scoped.filter((r) => !hasReply(r)).length,
    negative: scoped.filter((r) => r.rating <= 2 && !hasReply(r)).length,
    drafts: scoped.filter(hasDraft).length,
  };
  const filtered = useMemo(() => {
    const list = scoped.filter((r) => tab === 'all' ? true : tab === 'unanswered' ? !hasReply(r) : tab === 'negative' ? r.rating <= 2 && !hasReply(r) : hasDraft(r));
    const t = (r: Review) => new Date(r.createdDate).getTime();
    return list.sort((a, b) => sort === 'oldest' ? t(a) - t(b) : sort === 'lowest' ? a.rating - b.rating || t(b) - t(a) : sort === 'highest' ? b.rating - a.rating || t(b) - t(a) : t(b) - t(a));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scoped, tab, sort, drafts]);
  const stats = reviewStats(reviews);
  const reviewCountries = Array.from(new Set(reviews.map((r) => toIso2(r.territory)))).sort((a, b) => countryName(a).localeCompare(countryName(b), 'fr'));
  const knownVersions = Array.from(new Set(Object.values(versionOf))).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
  const writtenAvg = scoped.length ? scoped.reduce((s, r) => s + r.rating, 0) / scoped.length : null;
  const writtenCounts = [5, 4, 3, 2, 1].map((n) => scoped.filter((r) => r.rating === n).length);

  // ─── Réponses ───────────────────────────────────────────────────────────────
  const draftWithAI = async (rev: Review) => {
    setDrafting(rev.id); setReplyError((p) => ({ ...p, [rev.id]: '' }));
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const r = await fetch('/api/draft-review-reply', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session?.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ appName: selectedApp?.name, rating: rev.rating, title: rev.title, review: rev.body, territory: rev.territory }),
      });
      const json = await r.json() as { reply?: string; error?: string };
      if (json.error) setReplyError((p) => ({ ...p, [rev.id]: json.error! }));
      else setDrafts((p) => ({ ...p, [rev.id]: json.reply ?? '' }));
    } catch {
      setReplyError((p) => ({ ...p, [rev.id]: 'Échec de la génération. Réessaie.' }));
    }
    setDrafting(null);
  };

  const publishReply = async (rev: Review) => {
    const text = (drafts[rev.id] ?? '').trim();
    if (!text) return;
    setPublishing(rev.id); setReplyError((p) => ({ ...p, [rev.id]: '' }));
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const r = await fetch(`${ASC_PROXY_URL}?action=respond-review`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session?.access_token}`, apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ reviewId: rev.id, responseBody: text }),
      });
      const json = await r.json() as { success?: boolean; error?: string };
      if (json.error) setReplyError((p) => ({ ...p, [rev.id]: json.error! }));
      else {
        // Apple met la réponse en attente avant de la publier : on affiche cet état réel.
        setReviews((prev) => prev.map((x) => x.id === rev.id ? { ...x, responseBody: text, responseState: 'PENDING_PUBLISH' } : x));
        setDrafts((p) => ({ ...p, [rev.id]: '' }));
      }
    } catch {
      setReplyError((p) => ({ ...p, [rev.id]: 'Échec de la publication. Réessaie.' }));
    }
    setPublishing(null);
  };

  const draftCritical = async () => {
    const todo = reviews.filter((r) => r.rating <= 3 && !hasReply(r) && !(drafts[r.id] ?? '').trim()).slice(0, 10);
    if (todo.length === 0) { setBatchInfo('Tous les avis critiques ont déjà un brouillon ou une réponse.'); return; }
    setBatching(true); setBatchInfo('');
    setTab('unanswered'); setSort('lowest');
    let done = 0;
    for (const rev of todo) {
      await draftWithAI(rev);
      done++;
      setBatchInfo(`Brouillon ${done}/${todo.length}…`);
    }
    setBatchInfo(`${done} brouillon${done > 1 ? 's' : ''} prêt${done > 1 ? 's' : ''} : relis, ajuste, puis publie chacun.`);
    setBatching(false);
  };

  const exportCsv = () => {
    const blob = new Blob([reviewsToCsv(filtered)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `avis-${(selectedApp?.name ?? 'app').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const storeUrl = overview?.storeUrl ?? (appleId ? `https://apps.apple.com/app/id${appleId}` : '');
  const noRatingsAnywhere = !!overview && overview.total === 0;

  return (
    <div className="p-4 md:p-8">
      <PageHeader
        title="Avis"
        description="Toutes les notes, avec ou sans commentaire, comme sur ta fiche App Store."
        actions={storeUrl ? (
          <a href={storeUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
            Voir ma fiche App Store <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        ) : undefined}
      />

      {loadingApps ? (
        <SkeletonStats count={3} />
      ) : !selectedApp ? (
        <EmptyState icon={MessageSquare} title="Ajoute ton app" description="Ajoute ton app dans Mes apps pour voir ses notes et ses avis App Store."
          action={<a href="/app/settings/apps" className="text-sm text-primary hover:underline">Ouvrir Mes apps →</a>} />
      ) : !appleId ? (
        <EmptyState icon={MessageSquare} title="Renseigne l'identifiant Apple de ton app"
          description="Renseigne l'App ID (Apple ID numérique) de cette app dans Mes apps : ses notes publiques et ses avis s'afficheront ici."
          action={<a href="/app/settings/apps" className="text-sm text-primary hover:underline">Ouvrir Mes apps →</a>} />
      ) : (
        <>
          {/* Fraîcheur + filtre pays actif */}
          <div className="flex items-center justify-between gap-3 flex-wrap mb-3 text-xs text-muted-foreground min-h-[20px]">
            {overview ? (
              <span className="inline-flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                À jour {relTime(overview.fetchedAt)} · source : App Store · {fr(overview.storefronts)} vitrines vérifiées
              </span>
            ) : ovLoading ? <span className="h-3 w-64 rounded-md bg-muted animate-pulse" /> : <span />}
            {country && (
              <button onClick={() => setCountry(null)} className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/[0.06] px-2.5 py-1 text-primary">
                {flagEmoji(country)} {countryName(country)} <span aria-hidden>×</span><span className="sr-only">Retirer le filtre pays</span>
              </button>
            )}
          </div>

          {ovError && !overview && (
            <div className="flex items-start gap-2 p-3 bg-destructive/10 border border-destructive/20 rounded-lg mb-4">
              <CircleAlert className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
              <p className="text-xs text-destructive leading-relaxed flex-1">{ovError}</p>
              <button onClick={() => loadOverview(selectedApp.id, appleId)} className="text-xs text-destructive underline shrink-0">Réessayer</button>
            </div>
          )}

          {!overview && ovLoading ? (
            <>
              <SkeletonStats count={3} />
              <div className="grid gap-4 lg:grid-cols-3 mt-4">
                <SkeletonBlock rows={5} />
                <SkeletonBlock rows={5} className="lg:col-span-2" />
              </div>
              <SkeletonBlock rows={3} className="mt-4" />
            </>
          ) : noRatingsAnywhere && reviews.length === 0 ? (
            <EmptyState icon={MessageSquare} title="Pas encore assez de notes pour afficher une note globale sur l'App Store."
              description={`Aucune note sur les ${fr(overview!.storefronts)} vitrines de l'App Store pour l'instant. Dès la première, elle apparaîtra ici avec sa répartition et son pays, même sans commentaire.`}
              action={storeUrl ? <a href={storeUrl} target="_blank" rel="noreferrer" className="text-sm text-primary hover:underline">Voir ma fiche App Store →</a> : undefined} />
          ) : overview && view ? (
            <>
              <RatingTiles total={view.total} average={view.average} counts={view.counts} delta7={tileDelta} countryLabel={view.label} coverage={view.coverage} />
              <div className="grid gap-4 lg:grid-cols-3 mt-4">
                <StarBreakdown counts={view.counts} />
                <div className="lg:col-span-2 min-w-0">
                  <NewRatingsChart snaps={snaps} history={history} country={country} days={chartDays} onDays={setChartDays} versions={overview.versions} />
                </div>
              </div>
              {overview.countries.length > 0 && (
                <div className="mt-4">
                  <CountryTable rows={overview.countries} selected={country} onSelect={setCountry}
                    writtenByCountry={writtenByCountry} writtenCapped={reviews.length >= REVIEW_LIMIT} delta7ByCountry={delta7ByCountry} />
                </div>
              )}
            </>
          ) : null}

          {/* ─── Avis écrits ─────────────────────────────────────────────── */}
          {!(noRatingsAnywhere && reviews.length === 0) && (
            <section className="mt-8">
              <div className="flex items-end justify-between gap-3 flex-wrap mb-3">
                <div>
                  <h2 className="text-base font-semibold tracking-tight">Avis écrits</h2>
                  <p className="text-xs text-muted-foreground mt-0.5">Les notes accompagnées d&apos;un titre et d&apos;un texte. Tu peux y répondre depuis Appolyn.</p>
                </div>
              </div>

              {!credsChecked ? (
                <SkeletonBlock rows={3} />
              ) : !hasCreds ? (
                <EmptyState icon={MessageSquare} title="Connecte App Store Connect"
                  description="Tes notes publiques s'affichent déjà au-dessus. Pour lire tes avis écrits et y répondre, connecte ta clé API App Store Connect dans les Réglages."
                  action={<a href="/app/settings" className="text-sm text-primary hover:underline">Ouvrir les Réglages →</a>} />
              ) : (loading && !reviewsLoaded) || (reviews.length === 0 && !overview && ovLoading) ? (
                <div className="space-y-3"><SkeletonBlock rows={3} /><SkeletonBlock rows={3} /></div>
              ) : error && reviews.length === 0 ? (
                <div className="flex items-start gap-2 p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
                  <CircleAlert className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
                  <p className="text-xs text-destructive leading-relaxed">{error}</p>
                </div>
              ) : reviews.length === 0 ? (
                <NoWrittenReviews overview={overview} country={country} storeUrl={storeUrl} />
              ) : (
                <>
                  {error && <p className="text-xs text-destructive mb-3">{error}</p>}
                  {/* Barre d'indicateurs (AppTweak) */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 rounded-xl border border-border/50 bg-card divide-x divide-y lg:divide-y-0 divide-border/40 overflow-hidden">
                    <Metric label="Avis écrits" value={fr(scoped.length)} sub={reviews.length >= REVIEW_LIMIT ? `${REVIEW_LIMIT} derniers chargés` : undefined} />
                    <Metric label="Sans réponse" value={fr(tabCounts.unanswered)} sub={scoped.length ? `Taux de réponse ${fr(((scoped.length - tabCounts.unanswered) / scoped.length) * 100)} %` : undefined} />
                    <Metric label="Note moyenne des avis écrits" value={writtenAvg != null ? fr(writtenAvg, 2) : '—'} sub={writtenAvg != null ? <Stars value={writtenAvg} size="h-3 w-3" /> : undefined} />
                    <div className="p-4 min-w-0">
                      <p className="text-xs text-muted-foreground">Répartition</p>
                      <StackedStars counts={writtenCounts} className="mt-3" />
                      <p className="mt-2 text-[11px] text-muted-foreground tabular-nums truncate">{writtenCounts.map((n, i) => `${5 - i}★ ${n}`).join(' · ')}</p>
                    </div>
                  </div>

                  <div className="mt-4 rounded-xl border border-border/40 bg-card p-4">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">En bref</p>
                    <p className="text-sm leading-relaxed">{triageSummary(stats)}</p>
                    {stats.unansweredCritical > 0 && (
                      <div className="flex items-center gap-2 flex-wrap mt-3">
                        <Button size="sm" onClick={draftCritical} disabled={batching}>
                          {batching ? <><RefreshCw className="h-3.5 w-3.5 mr-1.5 animate-spin" />Rédaction…</> : <><Sparkles className="h-3.5 w-3.5 mr-1.5" />Rédiger les brouillons des avis critiques</>}
                        </Button>
                        <span className="text-xs text-muted-foreground">{batchInfo || 'Jusqu’à 10 à la fois. Rien n’est publié sans ton clic.'}</span>
                      </div>
                    )}
                  </div>

                  <div className="mt-4"><ReviewAnalysis /></div>

                  {/* Onglets avec compteurs (AppFollow) */}
                  <div className="mt-4 flex items-center gap-1 border-b border-border/40 overflow-x-auto">
                    {([['all', 'Tous'], ['unanswered', 'Sans réponse'], ['negative', 'Négatifs sans réponse'], ['drafts', 'Brouillons']] as [Tab, string][]).map(([k, l]) => (
                      <button key={k} onClick={() => setTab(k)}
                        className={cn('px-3 h-9 inline-flex items-center gap-1.5 text-[13px] border-b-2 -mb-px whitespace-nowrap transition-colors',
                          tab === k ? 'border-primary text-foreground font-medium' : 'border-transparent text-muted-foreground hover:text-foreground')}>
                        {l} <span className="rounded-md bg-muted px-1.5 text-[11px] tabular-nums">{tabCounts[k]}</span>
                      </button>
                    ))}
                  </div>

                  {/* Filtres */}
                  <div className="flex items-center gap-2 flex-wrap mt-3">
                    <div className="relative flex-1 min-w-[180px]">
                      <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Chercher un mot dans les avis…" aria-label="Chercher dans les avis"
                        className="w-full h-8 pl-8 pr-3 text-xs rounded-lg border border-border/40 bg-card outline-none focus:border-foreground/40" />
                    </div>
                    <div className="inline-flex items-center gap-1" role="group" aria-label="Étoiles">
                      {[5, 4, 3, 2, 1].map((n) => (
                        <FilterChip key={n} active={stars.includes(n)} onClick={() => setStars((s) => s.includes(n) ? s.filter((x) => x !== n) : [...s, n])}>{n}★</FilterChip>
                      ))}
                    </div>
                    {!country && reviewCountries.length > 1 && (
                      <select value={reviewCountry} onChange={(e) => setReviewCountry(e.target.value)} aria-label="Pays" className="h-8 text-xs rounded-lg border border-border/40 bg-card px-2">
                        <option value="">Tous les pays</option>
                        {reviewCountries.map((cc) => <option key={cc} value={cc}>{flagEmoji(cc)} {countryName(cc)}</option>)}
                      </select>
                    )}
                    {knownVersions.length > 0 && (
                      <select value={version} onChange={(e) => setVersion(e.target.value)} aria-label="Version" className="h-8 text-xs rounded-lg border border-border/40 bg-card px-2">
                        <option value="">Toutes les versions</option>
                        {knownVersions.map((v) => <option key={v} value={v}>v{v}</option>)}
                      </select>
                    )}
                    <PeriodToggle<Period> value={period} onChange={setPeriod} options={[7, 30, 90, 0]} allLabel="Tout" />
                    <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Trier les avis" className="h-8 text-xs rounded-lg border border-border/40 bg-card px-2">
                      <option value="recent">Plus récents</option>
                      <option value="oldest">Plus anciens</option>
                      <option value="lowest">Note croissante</option>
                      <option value="highest">Note décroissante</option>
                    </select>
                    <Button variant="outline" size="sm" onClick={exportCsv} disabled={filtered.length === 0}>
                      <Download className="h-3.5 w-3.5 mr-1.5" />CSV
                    </Button>
                  </div>

                  {filtered.length === 0 ? (
                    <div className="mt-4">
                      <EmptyState icon={Search} title="Aucun avis pour ces filtres" description="Essaie un autre onglet, une autre période ou efface la recherche." />
                    </div>
                  ) : (
                    <div className="space-y-3 mt-4">
                      {filtered.map((rev) => (
                        <ReviewCard key={rev.id} rev={rev} version={versionOf[rev.id]} draft={drafts[rev.id] ?? ''}
                          onDraft={(v) => setDrafts((p) => ({ ...p, [rev.id]: v }))} onAI={() => draftWithAI(rev)} onPublish={() => publishReply(rev)}
                          drafting={drafting === rev.id} publishing={publishing === rev.id} error={replyError[rev.id]} />
                      ))}
                    </div>
                  )}
                </>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}

// Cas de Vision : des notes, aucun avis écrit (Sensor Tower : les notes restent visibles).
function NoWrittenReviews({ overview, country, storeUrl }: { overview: RatingsOverviewData | null; country: string | null; storeUrl: string }) {
  const row = overview && country ? overview.countries.find((c) => c.code === country) : null;
  const total = row ? row.count : overview?.total ?? 0;
  if (!overview || total === 0) {
    return <EmptyState icon={MessageSquare} title="Aucun avis écrit pour l'instant" description="Les avis écrits arriveront ici dès le premier." />;
  }
  const where = row
    ? `${fr(row.average, 1)} en ${countryName(row.code)}`
    : overview.countries.length === 1
      ? `${fr(overview.countries[0].average, 1)} en ${countryName(overview.countries[0].code)}`
      : `${fr(overview.average ?? 0, 2)} en moyenne sur ${overview.countries.length} pays`;
  return (
    <div className="rounded-xl border border-border/50 bg-card p-5">
      <div className="flex items-start gap-3 rounded-lg border border-primary/25 bg-primary/[0.04] p-4">
        <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
        <div className="min-w-0">
          <p className="text-sm font-semibold">{plural(total, 'note', 'notes')}, 0 avis écrit.</p>
          <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
            Sur l&apos;App Store, la plupart des gens notent sans écrire. Ta note ({where}) est comptée et affichée sur ta fiche. Les avis écrits arriveront ici dès le premier.
          </p>
        </div>
      </div>
      <a href={storeUrl} target="_blank" rel="noreferrer"
        className="mt-4 inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-border/60 text-xs font-medium hover:bg-accent/50 transition-colors">
        Voir ma fiche App Store <ArrowUpRight className="h-3.5 w-3.5" />
      </a>
    </div>
  );
}

function Metric({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="p-4 min-w-0">
      <p className="text-xs text-muted-foreground truncate">{label}</p>
      <p className="text-xl font-semibold tracking-tight mt-1 tabular-nums">{value}</p>
      {sub && <div className="mt-1 text-[11px] text-muted-foreground truncate">{sub}</div>}
    </div>
  );
}

function ReviewCard({ rev, version, draft, onDraft, onAI, onPublish, drafting, publishing, error }: {
  rev: Review; version?: string; draft: string; onDraft: (v: string) => void; onAI: () => void; onPublish: () => void;
  drafting: boolean; publishing: boolean; error?: string;
}) {
  const cc = toIso2(rev.territory);
  const replied = !!rev.responseBody?.trim();
  const pending = replied && rev.responseState === 'PENDING_PUBLISH';
  const date = new Date(rev.createdDate);
  return (
    <div className="bg-card border border-border/40 rounded-xl p-5 min-w-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Stars value={rev.rating} />
          {rev.title && <p className="text-sm font-semibold mt-1.5 break-words">{rev.title}</p>}
        </div>
        <span className={cn('shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium',
          !replied ? 'bg-amber-500/10 text-amber-600' : pending ? 'bg-sky-500/10 text-sky-600' : 'bg-emerald-500/10 text-emerald-600')}>
          {!replied ? 'Sans réponse' : pending ? <><Clock className="h-3 w-3" />En attente de publication</> : <><CheckCircle2 className="h-3 w-3" />Répondu</>}
        </span>
      </div>
      <p className="text-sm text-muted-foreground leading-relaxed mt-1.5 break-words whitespace-pre-line">{rev.body}</p>
      <p className="text-xs text-muted-foreground mt-2.5 flex flex-wrap items-center gap-x-1.5">
        <span className="font-medium text-foreground/80">{rev.reviewerNickname || 'Anonyme'}</span>
        <span>·</span><span>{flagEmoji(cc)} {countryName(cc)}</span>
        {version && <><span>·</span><span>v{version}</span></>}
        {!Number.isNaN(date.getTime()) && <><span>·</span><span>{date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}</span></>}
      </p>

      {replied ? (
        <div className="bg-muted/40 rounded-lg p-3 border border-border/30 mt-4">
          <p className="text-xs font-medium text-muted-foreground mb-1">Ta réponse{pending ? ' · envoyée, Apple la publiera sous peu' : ''}</p>
          <p className="text-sm leading-relaxed break-words">{rev.responseBody}</p>
        </div>
      ) : (
        <div className="space-y-2 mt-4">
          <Textarea rows={3} placeholder="Écris une réponse, ou génère-la avec l'IA…" className="resize-none text-sm" value={draft} onChange={(e) => onDraft(e.target.value)} />
          {error && <p className="text-xs text-destructive">{error}</p>}
          <div className="flex items-center gap-2 flex-wrap">
            <Button variant="outline" size="sm" onClick={onAI} disabled={drafting}>
              {drafting ? <><RefreshCw className="h-3.5 w-3.5 mr-1.5 animate-spin" />Rédaction…</> : <><Sparkles className="h-3.5 w-3.5 mr-1.5" />Rédiger avec l&apos;IA</>}
            </Button>
            <Button size="sm" onClick={onPublish} disabled={publishing || !draft.trim()}>
              {publishing ? <><RefreshCw className="h-3.5 w-3.5 mr-1.5 animate-spin" />Publication…</> : <><Send className="h-3.5 w-3.5 mr-1.5" />Publier la réponse</>}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={active}
      className={`text-xs px-2.5 h-8 rounded-lg border transition-colors ${active ? 'bg-foreground text-background border-foreground' : 'bg-card border-border/40 text-muted-foreground hover:text-foreground'}`}>
      {children}
    </button>
  );
}
