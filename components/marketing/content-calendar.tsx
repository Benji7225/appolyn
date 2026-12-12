'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Plus, Flame, Loader2, ExternalLink, CalendarClock, Inbox, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import { useDashboard } from '@/lib/app-context';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Segmented, Unavailable } from './kpi';
import { NETWORKS, NetworkIcon, networkOf } from './networks';
import { useInsights } from './use-insights';
import { addDays, todayIso } from './period';
import type { Surface } from './accounts';

// Calendrier de publication. Copié de :
// - Buffer (buffer-help-calendar-1.png) : vues Semaine / Mois, flèches + « Aujourd'hui »,
//   clic sur un créneau = composer avec la date déjà posée, glisser-déposer pour
//   reprogrammer, colonne « No Date » pour les brouillons sans date ;
// - Metricool (metricool-help-best-time-2.png, metricool-help-calendar-img3.png) : les
//   meilleurs créneaux colorent le FOND du calendrier, plus c'est foncé, mieux c'est.
//   Metricool part de l'activité des abonnés ; ces données ne sont pas fournies par les
//   API branchées ici, donc la carte part des vues de TES posts (dit en clair).

type PostStatus = 'draft' | 'scheduled' | 'publishing' | 'published' | 'partial';
type CalTarget = { platform: Surface; caption: string; hashtags: string; status: string; platform_url: string | null };
type CalPost = {
  id: string; title: string; script: string; media_url: string; media_type: string;
  scheduled_at: string | null; status: PostStatus; created_at: string; content_post_targets: CalTarget[];
};

const STATUS: Record<PostStatus, { label: string; chip: string; dot: string }> = {
  draft: { label: 'Brouillon', chip: 'bg-muted text-foreground/80 border-border', dot: 'bg-muted-foreground/60' },
  scheduled: { label: 'Programmé', chip: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30', dot: 'bg-sky-500' },
  publishing: { label: 'En cours', chip: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30', dot: 'bg-amber-500' },
  published: { label: 'Publié', chip: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30', dot: 'bg-emerald-500' },
  partial: { label: 'Échec partiel', chip: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30', dot: 'bg-rose-500' },
};

const WEEKDAYS = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'];
const HOURS = Array.from({ length: 24 }, (_, h) => h);

// Jours LOCAUX (le calendrier suit l'heure du navigateur, comme Buffer).
const localDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromLocalDay = (s: string, hour = 0, minute = 0) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, hour, minute); };
const mondayOf = (s: string) => { const d = fromLocalDay(s); const wd = (d.getDay() + 6) % 7; return localDay(new Date(d.getFullYear(), d.getMonth(), d.getDate() - wd)); };
const shiftDays = (s: string, n: number) => { const d = fromLocalDay(s); return localDay(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); };
const toLocalInput = (d: Date) => `${localDay(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

export function ContentCalendar() {
  const [view, setView] = useState<'week' | 'month'>('week');
  const [anchor, setAnchor] = useState(() => localDay(new Date()));
  const [posts, setPosts] = useState<CalPost[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [network, setNetwork] = useState<Surface | 'all'>('all');
  const [showBest, setShowBest] = useState(true);
  const [composer, setComposer] = useState<{ post: CalPost | null; at: Date | null } | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('content_posts')
      .select('id,title,script,media_url,media_type,scheduled_at,status,created_at,content_post_targets(platform,caption,hashtags,status,platform_url)')
      .order('scheduled_at', { ascending: true })
      .limit(1000);
    if (error) { setLoadError(error.message); setPosts([]); return; }
    setLoadError(null);
    setPosts((data as unknown as CalPost[]) ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  useEffect(() => { if (!flash) return; const t = setTimeout(() => setFlash(null), 4000); return () => clearTimeout(t); }, [flash]);

  const visible = (posts ?? []).filter((p) => network === 'all' || p.content_post_targets.some((t) => t.platform === network));
  const dated = visible.filter((p) => p.scheduled_at);
  const noDate = visible.filter((p) => !p.scheduled_at && p.status === 'draft');

  // Fenêtre affichée
  const weekStart = mondayOf(anchor);
  const days = view === 'week'
    ? Array.from({ length: 7 }, (_, i) => shiftDays(weekStart, i))
    : (() => {
      const first = fromLocalDay(anchor.slice(0, 8) + '01');
      const start = mondayOf(localDay(first));
      return Array.from({ length: 42 }, (_, i) => shiftDays(start, i));
    })();
  const monthOfAnchor = anchor.slice(0, 7);
  // Buffer : « 7 – 13 déc. 2026 » ; le mois n'est répété que si la semaine change de mois.
  const title = (() => {
    if (view !== 'week') {
      const m = fromLocalDay(anchor).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
      return m.charAt(0).toUpperCase() + m.slice(1);
    }
    const a = fromLocalDay(days[0]);
    const b = fromLocalDay(days[6]);
    const end = b.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
    if (a.getMonth() === b.getMonth()) return `${a.getDate()} – ${end}`;
    const start = a.toLocaleDateString('fr-FR', a.getFullYear() === b.getFullYear() ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
    return `${start} – ${end}`;
  })();

  const byDay = useMemo(() => {
    const m = new Map<string, CalPost[]>();
    for (const p of dated) {
      const k = localDay(new Date(p.scheduled_at!));
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(p);
    }
    return m;
  }, [dated]);

  // Meilleurs créneaux : médiane des vues de tes posts publiés, par jour de semaine × heure.
  const best = useBestSlots();

  const move = async (id: string, to: Date) => {
    const p = (posts ?? []).find((x) => x.id === id);
    if (!p) return;
    if (p.status === 'published' || p.status === 'publishing' || p.status === 'partial') { setFlash('Un post déjà publié ne se déplace pas.'); return; }
    if (to.getTime() < Date.now()) { setFlash('Impossible de programmer dans le passé.'); return; }
    if (p.content_post_targets.length === 0) { setFlash('Ce post n\'a aucun réseau : ouvre-le pour en choisir avant de le programmer.'); return; }
    const iso = to.toISOString();
    setPosts((list) => (list ?? []).map((x) => (x.id === id ? { ...x, scheduled_at: iso, status: 'scheduled' } : x)));
    const { error } = await supabase.from('content_posts').update({ scheduled_at: iso, status: 'scheduled', updated_at: new Date().toISOString() }).eq('id', id);
    if (error) { setFlash(`Déplacement refusé : ${error.message}`); load(); return; }
    setFlash(`Programmé le ${to.toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.`);
  };

  const onDropAt = (day: string, hour: number | null) => (e: React.DragEvent) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/appolyn-post');
    if (!id) return;
    const p = (posts ?? []).find((x) => x.id === id);
    const prev = p?.scheduled_at ? new Date(p.scheduled_at) : null;
    const h = hour ?? (prev ? prev.getHours() : 9);
    const min = hour != null ? (prev ? prev.getMinutes() : 0) : (prev ? prev.getMinutes() : 0);
    move(id, fromLocalDay(day, h, min));
  };

  const today = localDay(new Date());
  const ready = posts != null;
  const xRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Un seul conteneur défile dans les deux sens : 7 h en haut (Buffer), et sur mobile
    // la journée du jour amenée à l'écran.
    const el = xRef.current;
    if (view === 'week' && el) el.scrollTop = 7 * 48;
    if (view === 'week' && el && el.scrollWidth > el.clientWidth) {
      const idx = days.indexOf(today);
      el.scrollLeft = idx > 0 ? idx * ((el.scrollWidth - 52) / 7) : 0;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, ready, days[0], today]);

  const openNew = (day: string, hour: number) => {
    const at = fromLocalDay(day, hour, 0);
    if (at.getTime() < Date.now() - 3600_000) { setFlash('Ce créneau est passé : choisis une heure à venir.'); return; }
    setComposer({ post: null, at: at.getTime() < Date.now() ? new Date(Date.now() + 15 * 60_000) : at });
  };

  return (
    <div className="space-y-3">
      {/* Barre d'outils façon Buffer */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex items-center rounded-lg border border-border bg-card">
            <button className="h-8 w-8 inline-flex items-center justify-center hover:bg-accent rounded-l-lg" aria-label="Précédent"
              onClick={() => setAnchor((a) => (view === 'week' ? shiftDays(a, -7) : localDay(new Date(fromLocalDay(a).getFullYear(), fromLocalDay(a).getMonth() - 1, 1))))}>
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button className="h-8 px-2.5 text-[12px] font-medium border-x border-border hover:bg-accent" onClick={() => setAnchor(localDay(new Date()))}>Aujourd&apos;hui</button>
            <button className="h-8 w-8 inline-flex items-center justify-center hover:bg-accent rounded-r-lg" aria-label="Suivant"
              onClick={() => setAnchor((a) => (view === 'week' ? shiftDays(a, 7) : localDay(new Date(fromLocalDay(a).getFullYear(), fromLocalDay(a).getMonth() + 1, 1))))}>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <h2 className="text-sm font-medium">{title}</h2>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex items-center gap-0.5 rounded-lg border border-border bg-card p-0.5">
            <button onClick={() => setNetwork('all')} className={cn('h-7 px-2 rounded-md text-[12px] font-medium', network === 'all' ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-accent')}>Tous</button>
            {NETWORKS.map((n) => (
              <button key={n.id} title={n.name} onClick={() => setNetwork(network === n.id ? 'all' : n.id)}
                className={cn('h-7 w-7 rounded-md inline-flex items-center justify-center', network === n.id ? 'bg-primary/10' : 'hover:bg-accent opacity-70')}>
                <n.icon className="h-3.5 w-3.5" style={{ color: n.color }} />
              </button>
            ))}
          </div>
          <button onClick={() => setShowBest((v) => !v)}
            className={cn('h-8 px-2.5 rounded-lg border text-[12px] font-medium inline-flex items-center gap-1.5',
              showBest ? 'border-orange-500/40 bg-orange-500/10 text-orange-700 dark:text-orange-300' : 'border-border bg-card text-muted-foreground hover:bg-accent')}>
            <Flame className="h-3.5 w-3.5" /> Meilleurs créneaux
          </button>
          <Segmented value={view} onChange={setView} items={[{ value: 'week', label: 'Semaine' }, { value: 'month', label: 'Mois' }]} />
          <button onClick={() => setComposer({ post: null, at: null })}
            className="h-8 px-3 rounded-lg bg-primary text-primary-foreground text-[12px] font-medium inline-flex items-center gap-1.5 hover:bg-primary/90">
            <Plus className="h-3.5 w-3.5" /> Nouveau post
          </button>
        </div>
      </div>

      {showBest && <BestSlotsNote best={best} />}
      {flash && <p className="text-[12px] rounded-lg border border-border bg-card px-3 py-2" role="status">{flash}</p>}
      {loadError && <Unavailable text={`Lecture des posts impossible : ${loadError}.`} action={{ label: 'Réessayer', onClick: load }} />}

      <div className="flex flex-col xl:flex-row gap-3 items-start">
        {/* Grille */}
        <div className="flex-1 min-w-0 w-full rounded-xl border border-border/50 bg-card card-pop overflow-hidden">
          {posts == null ? (
            <div className="h-[420px] bg-muted/30 animate-pulse" aria-busy="true" aria-label="Chargement du calendrier" />
          ) : view === 'week' ? (
            <div ref={xRef} className="overflow-auto max-h-[70vh]">
              <div className="min-w-[760px]">
                <div className="sticky top-0 z-20 grid grid-cols-[52px_repeat(7,1fr)] border-b border-border/60 bg-card">
                  <div className="sticky left-0 z-30 bg-card" />
                  {days.map((d, i) => {
                    const dt = fromLocalDay(d);
                    return (
                      <div key={d} className={cn('px-2 py-2 text-center border-l border-border/40', d === today && 'text-primary')}>
                        <div className="text-[11px] text-muted-foreground">{WEEKDAYS[i]}</div>
                        <div className={cn('text-sm font-semibold tabular-nums inline-flex h-7 w-7 items-center justify-center rounded-full', d === today && 'bg-primary text-primary-foreground')}>{dt.getDate()}</div>
                      </div>
                    );
                  })}
                </div>
                <div>
                  {HOURS.map((h) => (
                    <div key={h} className="grid grid-cols-[52px_repeat(7,1fr)] border-b border-border/30 last:border-0">
                      <div className="sticky left-0 z-10 bg-card text-[10px] text-muted-foreground text-right pr-2 pt-1 tabular-nums">{String(h).padStart(2, '0')}:00</div>
                      {days.map((d, i) => {
                        const slotPosts = (byDay.get(d) ?? []).filter((p) => new Date(p.scheduled_at!).getHours() === h);
                        const past = fromLocalDay(d, h + 1).getTime() <= Date.now();
                        const heat = showBest ? best.score?.[i]?.[h] ?? 0 : 0;
                        const top = showBest && best.top.some((t) => t.wd === i && t.h === h);
                        return (
                          <div
                            key={d}
                            onDragOver={(e) => { if (!past) e.preventDefault(); }}
                            onDrop={onDropAt(d, h)}
                            onClick={() => { if (!past && slotPosts.length === 0) openNew(d, h); }}
                            className={cn('group relative min-h-[48px] border-l border-border/40 p-0.5 space-y-0.5',
                              past ? 'bg-muted/25' : 'cursor-pointer hover:bg-primary/5')}
                            style={!past && heat > 0 ? { backgroundColor: `hsl(25 95% 53% / ${(0.05 + heat * 0.22).toFixed(3)})` } : undefined}
                          >
                            {top && <Flame className="absolute top-1 right-1 h-3 w-3 text-orange-500" aria-label="Meilleur créneau" />}
                            {slotPosts.map((p) => <PostChip key={p.id} post={p} onOpen={() => setComposer({ post: p, at: null })} />)}
                            {!past && slotPosts.length === 0 && (
                              <span className="hidden group-hover:flex items-center justify-center h-full min-h-[44px] text-[11px] text-primary gap-1">
                                <Plus className="h-3 w-3" /> {String(h).padStart(2, '0')}:00
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <div className="min-w-[700px]">
                <div className="grid grid-cols-7 border-b border-border/60">
                  {WEEKDAYS.map((w) => <div key={w} className="px-2 py-2 text-[11px] text-muted-foreground border-l first:border-l-0 border-border/40">{w}</div>)}
                </div>
                <div className="grid grid-cols-7">
                  {days.map((d) => {
                    const list = byDay.get(d) ?? [];
                    const out = d.slice(0, 7) !== monthOfAnchor;
                    const past = fromLocalDay(d, 23, 59).getTime() < Date.now();
                    return (
                      <div key={d}
                        onDragOver={(e) => { if (!past) e.preventDefault(); }}
                        onDrop={onDropAt(d, null)}
                        onClick={() => { if (!past) openNew(d, d === today ? Math.min(23, new Date().getHours() + 1) : 9); }}
                        className={cn('min-h-[104px] border-l border-b border-border/40 [&:nth-child(7n+1)]:border-l-0 p-1 space-y-0.5',
                          out && 'bg-muted/20', past ? 'cursor-default' : 'cursor-pointer hover:bg-primary/5')}>
                        <div className={cn('text-[11px] tabular-nums px-1', out ? 'text-muted-foreground/60' : 'text-muted-foreground', d === today && 'text-primary font-semibold')}>
                          {fromLocalDay(d).getDate()}
                        </div>
                        {list.slice(0, 3).map((p) => <PostChip key={p.id} post={p} compact onOpen={() => setComposer({ post: p, at: null })} />)}
                        {list.length > 3 && (
                          <button className="text-[11px] text-primary px-1 hover:underline" onClick={(e) => { e.stopPropagation(); setAnchor(d); setView('week'); }}>
                            {list.length - 3} de plus
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Colonne « Sans date » (Buffer « No Date ») */}
        <aside className="w-full xl:w-64 shrink-0 rounded-xl border border-border/50 bg-card card-pop p-3"
          onDragOver={(e) => e.preventDefault()}>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-[13px] font-medium inline-flex items-center gap-1.5"><Inbox className="h-3.5 w-3.5 text-muted-foreground" /> Sans date</h3>
            <span className="text-[11px] rounded-full bg-muted px-2 py-0.5 tabular-nums">{posts == null ? '' : noDate.length}</span>
          </div>
          <p className="text-[11px] text-muted-foreground mb-2 leading-snug">Brouillons sans date. Glisse-les sur un créneau pour les programmer.</p>
          {posts == null ? (
            <div className="h-16 rounded-lg bg-muted/40 animate-pulse" />
          ) : noDate.length === 0 ? (
            <p className="text-[12px] text-muted-foreground">Aucun brouillon en attente.</p>
          ) : (
            <div className="space-y-1.5 max-h-[50vh] overflow-y-auto">
              {noDate.map((p) => <PostChip key={p.id} post={p} block onOpen={() => setComposer({ post: p, at: null })} />)}
            </div>
          )}
        </aside>
      </div>

      {composer && (
        <QuickComposer
          post={composer.post}
          at={composer.at}
          onClose={() => setComposer(null)}
          onSaved={(msg) => { setComposer(null); setFlash(msg); load(); }}
        />
      )}
    </div>
  );
}

// ─── Puce de post (glissable) ────────────────────────────────────────────────
function PostChip({ post, onOpen, compact, block }: { post: CalPost; onOpen: () => void; compact?: boolean; block?: boolean }) {
  const s = STATUS[post.status] ?? STATUS.draft;
  const failed = post.content_post_targets.some((t) => t.status === 'failed');
  const st = failed ? STATUS.partial : s;
  const draggable = post.status === 'draft' || post.status === 'scheduled';
  const label = post.title || post.script.split('\n')[0] || post.content_post_targets[0]?.caption?.split('\n')[0] || 'Post sans titre';
  return (
    <button
      type="button"
      draggable={draggable}
      onDragStart={(e) => { e.dataTransfer.setData('text/appolyn-post', post.id); e.dataTransfer.effectAllowed = 'move'; }}
      onClick={(e) => { e.stopPropagation(); onOpen(); }}
      title={`${st.label}${post.scheduled_at ? ` · ${hhmm(post.scheduled_at)}` : ''} · ${label}`}
      className={cn('w-full text-left rounded-md border px-1.5 py-1 text-[11px] leading-tight flex items-center gap-1 min-w-0',
        st.chip, draggable && 'cursor-grab active:cursor-grabbing', block && 'py-1.5')}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', st.dot)} />
      {post.scheduled_at && !block && <span className="tabular-nums shrink-0 opacity-80">{hhmm(post.scheduled_at)}</span>}
      <span className="truncate flex-1 min-w-0">{label}</span>
      {!compact && (
        <span className="flex items-center gap-0.5 shrink-0">
          {post.content_post_targets.slice(0, 4).map((t) => <NetworkIcon key={t.platform} surface={t.platform} className="h-3 w-3" />)}
        </span>
      )}
    </button>
  );
}

// ─── Meilleurs créneaux (tes posts, 90 jours) ────────────────────────────────
const MIN_POSTS = 10;
function useBestSlots() {
  const to = todayIso();
  const from = addDays(to, -89);
  const { data, loading } = useInsights(from, to, null);
  return useMemo(() => {
    const ok = data && data.status !== 'not-installed' ? data : null;
    const posts = (ok?.posts ?? []).filter((p) => p.publishedAt && p.views != null);
    if (posts.length < MIN_POSTS) {
      return { loading: loading && !data, installed: !!ok, count: posts.length, score: null as number[][] | null, top: [] as { wd: number; h: number; median: number }[] };
    }
    const cells: number[][][] = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => [] as number[]));
    for (const p of posts) {
      const d = new Date(p.publishedAt!);
      cells[(d.getDay() + 6) % 7][d.getHours()].push(p.views!);
    }
    const med = (a: number[]) => { const s = a.slice().sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
    const medians = cells.map((row) => row.map((v) => (v.length ? med(v) : 0)));
    const max = Math.max(1, ...medians.map((r) => Math.max(...r)));
    const score = medians.map((r) => r.map((v) => v / max));
    const flat: { wd: number; h: number; median: number }[] = [];
    medians.forEach((r, wd) => r.forEach((m, h) => { if (cells[wd][h].length) flat.push({ wd, h, median: m }); }));
    flat.sort((a, b) => b.median - a.median);
    return { loading: false, installed: true, count: posts.length, score, top: flat.slice(0, 3) };
  }, [data, loading]);
}

function BestSlotsNote({ best }: { best: ReturnType<typeof useBestSlots> }) {
  if (best.loading) return <p className="text-[12px] text-muted-foreground inline-flex items-center gap-1.5"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Calcul des meilleurs créneaux</p>;
  if (!best.score) {
    return (
      <Unavailable text={best.installed
        ? `Meilleurs créneaux : il faut au moins ${MIN_POSTS} posts publiés avec leurs vues sur 90 jours (${best.count} pour l'instant). Instagram et TikTok demandent une autorisation en plus pour les vues.`
        : 'Meilleurs créneaux : ils se calculent à partir des vues de tes posts, relevées chaque jour ; le relevé n\'a pas encore tourné.'} />
    );
  }
  const day = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
  return (
    <p className="text-[12px] text-muted-foreground">
      <Flame className="inline h-3.5 w-3.5 text-orange-500 -mt-0.5 mr-1" />
      Fond plus orange = tes posts publiés à cette heure ont fait plus de vues (médiane de {best.count} posts sur 90 jours).
      {' '}Top : {best.top.map((t) => `${day[t.wd]} ${String(t.h).padStart(2, '0')}h`).join(', ')}.
    </p>
  );
}

// ─── Composer rapide (le créneau cliqué est déjà posé) ───────────────────────
function QuickComposer({ post, at, onClose, onSaved }: {
  post: CalPost | null; at: Date | null; onClose: () => void; onSaved: (msg: string) => void;
}) {
  const { selectedApp } = useDashboard();
  const locked = post != null && (post.status === 'published' || post.status === 'publishing' || post.status === 'partial');
  const firstTarget = post?.content_post_targets[0];
  const [title, setTitle] = useState(post?.title ?? '');
  const [caption, setCaption] = useState(firstTarget?.caption ?? '');
  const [hashtags, setHashtags] = useState(firstTarget?.hashtags ?? '');
  const [nets, setNets] = useState<Surface[]>(post ? post.content_post_targets.map((t) => t.platform) : ['tiktok', 'instagram', 'youtube']);
  const [when, setWhen] = useState(post?.scheduled_at ? toLocalInput(new Date(post.scheduled_at)) : at ? toLocalInput(at) : '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const differentCaptions = post != null && post.content_post_targets.some((t) => t.caption !== firstTarget?.caption || t.hashtags !== firstTarget?.hashtags);

  const save = async (asDraft: boolean) => {
    setError(null);
    const date = !asDraft && when ? new Date(when) : null;
    if (date && date.getTime() < Date.now()) { setError('Cette heure est passée.'); return; }
    if (date && nets.length === 0) { setError('Choisis au moins un réseau.'); return; }
    if (!title.trim() && !caption.trim()) { setError('Écris au moins un titre ou une légende.'); return; }
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Session expirée.');
      const payload = {
        user_id: user.id,
        title: title.trim(),
        scheduled_at: date ? date.toISOString() : null,
        status: date ? 'scheduled' : 'draft',
        updated_at: new Date().toISOString(),
        ...(post ? {} : { app_id: selectedApp?.id ?? null, script: '', media_url: '', media_type: 'none' }),
      };
      let id = post?.id ?? null;
      if (id) {
        const { error: e } = await supabase.from('content_posts').update(payload).eq('id', id);
        if (e) throw e;
      } else {
        const { data, error: e } = await supabase.from('content_posts').insert(payload).select('id').single();
        if (e) throw e;
        id = (data as { id: string }).id;
      }
      // Même synchro des cibles que le cockpit Contenu (upsert des réseaux choisis, retrait des autres).
      const rows = nets.map((p) => ({
        post_id: id!, platform: p,
        ...(differentCaptions ? {} : { caption, hashtags }),
        updated_at: new Date().toISOString(),
      }));
      if (rows.length) {
        const { error: e } = await supabase.from('content_post_targets').upsert(rows, { onConflict: 'post_id,platform' });
        if (e) throw e;
      }
      const off = NETWORKS.map((n) => n.id).filter((n) => !nets.includes(n));
      if (off.length) await supabase.from('content_post_targets').delete().eq('post_id', id!).in('platform', off);
      onSaved(date ? `Programmé le ${date.toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.` : 'Brouillon enregistré dans « Sans date ».');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enregistrement impossible.');
    }
    setSaving(false);
  };

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{locked ? 'Post publié' : post ? 'Modifier le post' : 'Nouveau post'}</DialogTitle>
        </DialogHeader>
        {locked ? (
          <div className="space-y-3 text-sm">
            <p className="font-medium">{post!.title || 'Post sans titre'}</p>
            {post!.scheduled_at && <p className="text-[12px] text-muted-foreground">{new Date(post!.scheduled_at).toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short' })}</p>}
            <ul className="space-y-1.5">
              {post!.content_post_targets.map((t) => (
                <li key={t.platform} className="flex items-center gap-2 text-[12px]">
                  <NetworkIcon surface={t.platform} /> {networkOf(t.platform).name}
                  <span className={cn('rounded-full border px-1.5 py-0.5 text-[10px]', t.status === 'failed' ? STATUS.partial.chip : t.status === 'published' ? STATUS.published.chip : STATUS.draft.chip)}>
                    {t.status === 'failed' ? 'Échec' : t.status === 'published' ? 'Publié' : t.status}
                  </span>
                  {t.platform_url && <a href={t.platform_url} target="_blank" rel="noreferrer" className="text-primary inline-flex items-center gap-0.5 hover:underline">Ouvrir <ExternalLink className="h-3 w-3" /></a>}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <label className="text-[12px] font-medium" htmlFor="qc-title">Titre (interne)</label>
              <input id="qc-title" value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 w-full h-9 rounded-md border border-border bg-background px-2.5 text-sm" placeholder="Ex. Vidéo pause yeux du mardi" />
            </div>
            <div>
              <span className="text-[12px] font-medium">Réseaux</span>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {NETWORKS.map((n) => {
                  const on = nets.includes(n.id);
                  return (
                    <button key={n.id} type="button" onClick={() => setNets((s) => (on ? s.filter((x) => x !== n.id) : s.concat(n.id)))}
                      className={cn('h-8 px-2.5 rounded-lg border text-[12px] inline-flex items-center gap-1.5', on ? 'border-primary/50 bg-primary/5' : 'border-border text-muted-foreground')}>
                      <n.icon className="h-3.5 w-3.5" style={{ color: n.color }} /> {n.name}
                    </button>
                  );
                })}
              </div>
            </div>
            {differentCaptions ? (
              <Unavailable text="Ce post a une légende différente par réseau : modifie-les dans l'onglet Contenu." action={{ label: 'Ouvrir Contenu', href: '/app/marketing/organic/content' }} />
            ) : (
              <>
                <div>
                  <label className="text-[12px] font-medium" htmlFor="qc-caption">Légende (la même partout)</label>
                  <textarea id="qc-caption" value={caption} onChange={(e) => setCaption(e.target.value)} rows={4} className="mt-1 w-full rounded-md border border-border bg-background px-2.5 py-2 text-sm" />
                </div>
                <div>
                  <label className="text-[12px] font-medium" htmlFor="qc-tags">Hashtags</label>
                  <input id="qc-tags" value={hashtags} onChange={(e) => setHashtags(e.target.value)} className="mt-1 w-full h-9 rounded-md border border-border bg-background px-2.5 text-sm" />
                </div>
              </>
            )}
            <div>
              <label className="text-[12px] font-medium inline-flex items-center gap-1" htmlFor="qc-when"><CalendarClock className="h-3.5 w-3.5" /> Date et heure</label>
              <div className="mt-1 flex items-center gap-2">
                <input id="qc-when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className="h-9 rounded-md border border-border bg-background px-2.5 text-sm" />
                {when && <button type="button" onClick={() => setWhen('')} className="text-[12px] text-muted-foreground inline-flex items-center gap-0.5 hover:text-foreground"><X className="h-3 w-3" /> Sans date</button>}
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Vidéo, légende adaptée par l&apos;IA et publication immédiate : <Link href="/app/marketing/organic/content" className="text-primary hover:underline">onglet Contenu</Link>.
            </p>
            {error && <p className="text-[12px] text-destructive">{error}</p>}
          </div>
        )}
        <DialogFooter className="gap-2 sm:gap-2">
          <button type="button" onClick={onClose} className="h-9 px-3 rounded-lg border border-border text-sm hover:bg-accent">{locked ? 'Fermer' : 'Annuler'}</button>
          {!locked && (
            <>
              <button type="button" disabled={saving} onClick={() => save(true)} className="h-9 px-3 rounded-lg border border-border text-sm hover:bg-accent disabled:opacity-50">Enregistrer en brouillon</button>
              <button type="button" disabled={saving || !when} onClick={() => save(false)} className="h-9 px-3 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50 inline-flex items-center gap-1.5">
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Programmer
              </button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
