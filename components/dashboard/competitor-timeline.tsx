'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, Check, Copy, ArrowRight } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { KIND_LABEL, KIND_ORDER, shotKey, timelineToText, type ChangeEvent, type ChangeKind, type ChangeSide } from '@/lib/competitor-changes';
import { wordDiff } from '@/lib/text-diff';
import { cn } from '@/lib/utils';

// Frise des mises à jour : ton app et tes concurrents sur les mêmes jours (MobileAction),
// flux de cartes en dessous (Appfigures, AppFollow), avant/après en panneau latéral avec
// diff mot à mot (AppTweak) et flèches ‹ › (MobileAction).

export type TimelineApp = { key: string; name: string; iconUrl: string | null; isSelf?: boolean };
export type EventGroup = { id: string; appKey: string; day: string; at: string; events: ChangeEvent[] };

const DAY = 86400000;
const dayKey = (iso: string) => iso.slice(0, 10);
const fmtDay = (d: string, opts: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' }) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString('fr-FR', opts);
function relDays(iso: string) {
  if (Number.isNaN(Date.parse(iso))) return '';
  const d = Math.round((Date.parse(new Date().toISOString().slice(0, 10)) - Date.parse(new Date(iso).toISOString().slice(0, 10))) / 86400000);
  if (d <= 0) return "aujourd'hui";
  if (d === 1) return 'hier';
  return `il y a ${d} j`;
}

export const KIND_CHIP: Record<ChangeKind, string> = {
  version: 'bg-emerald-500/10 text-emerald-600', title: 'bg-violet-500/10 text-violet-600', subtitle: 'bg-violet-500/10 text-violet-600',
  description: 'bg-sky-500/10 text-sky-600', screenshots: 'bg-amber-500/10 text-amber-600', icon: 'bg-pink-500/10 text-pink-600',
  price: 'bg-orange-500/10 text-orange-600', iap: 'bg-orange-500/10 text-orange-600', category: 'bg-slate-500/10 text-slate-600',
  size: 'bg-slate-500/10 text-slate-600', languages: 'bg-teal-500/10 text-teal-600', events: 'bg-fuchsia-500/10 text-fuchsia-600',
  rating: 'bg-rose-500/10 text-rose-600',
};

export function groupEvents(events: ChangeEvent[]): EventGroup[] {
  const m = new Map<string, EventGroup>();
  for (const e of events) {
    const id = `${e.competitorId}|${dayKey(e.at)}`;
    const g = m.get(id) ?? { id, appKey: e.competitorId, day: dayKey(e.at), at: e.at, events: [] };
    g.events.push(e);
    if (e.at > g.at) g.at = e.at;
    m.set(id, g);
  }
  const out = Array.from(m.values());
  for (const g of out) g.events.sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));
  return out.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
}

const versionOf = (g: EventGroup) => g.events.find((e) => e.kind === 'version')?.after?.text;
function groupSummary(g: EventGroup) {
  const kinds = Array.from(new Set(g.events.map((e) => KIND_LABEL[e.kind])));
  const v = g.events.find((e) => e.kind === 'version');
  if (v?.notes?.trim()) kinds.splice(1, 0, 'Notes de version');
  return kinds.join(', ');
}

function AppIcon({ app, size = 24 }: { app?: TimelineApp; size?: number }) {
  if (app?.iconUrl) return <Image src={app.iconUrl} alt="" width={size} height={size} className="rounded-md shrink-0" unoptimized />;
  return <span className="rounded-md bg-accent shrink-0" style={{ width: size, height: size }} />;
}

// ─── Grille + flux ────────────────────────────────────────────────────────────
export function CompetitorTimeline({ apps, events, loading, days, onDays, trackedSince, onOpen }: {
  apps: TimelineApp[]; events: ChangeEvent[]; loading: boolean;
  days: 7 | 30 | 90; onDays: (d: 7 | 30 | 90) => void; trackedSince: string | null;
  onOpen: (groupId: string) => void;
}) {
  const [kinds, setKinds] = useState<ChangeKind[]>([]);
  const [all, setAll] = useState(false);
  const [copied, setCopied] = useState(false);
  const since = Date.now() - (days - 1) * DAY;
  const sinceDay = new Date(since).toISOString().slice(0, 10);
  const inPeriod = useMemo(() => events.filter((e) => dayKey(e.at) >= sinceDay), [events, sinceDay]);
  const counts = useMemo(() => {
    const c: Partial<Record<ChangeKind, number>> = {};
    for (const e of inPeriod) c[e.kind] = (c[e.kind] ?? 0) + 1;
    return c;
  }, [inPeriod]);
  const shown = kinds.length ? inPeriod.filter((e) => kinds.includes(e.kind)) : inPeriod;
  const groups = useMemo(() => groupEvents(shown), [shown]);
  const byCell = useMemo(() => new Map(groups.map((g) => [g.id, g])), [groups]);
  const appByKey = useMemo(() => new Map(apps.map((a) => [a.key, a])), [apps]);
  const dayList = useMemo(() => Array.from({ length: days }, (_, i) => new Date(since + i * DAY).toISOString().slice(0, 10)), [since, days]);
  const FEED_MAX = 6;
  const visibleGroups = all ? groups : groups.slice(0, FEED_MAX);
  const labelW = 170;
  const minCell = days === 90 ? 9 : days === 30 ? 22 : 56;
  // Étiquettes de l'axe : débuts de mois d'abord, puis repères réguliers assez loin d'eux pour ne jamais se chevaucher.
  const axisLabels = useMemo(() => {
    const long = (d: string) => fmtDay(d, { day: 'numeric', month: days === 7 ? 'short' : 'numeric' });
    if (days === 7) return dayList.map(long);
    const out = dayList.map(() => '');
    const gap = days === 90 ? 4 : 2;
    const taken: number[] = [];
    const free = (i: number) => taken.every((j) => Math.abs(j - i) >= gap);
    dayList.forEach((d, i) => { if (i > 0 && new Date(`${d}T12:00:00Z`).getUTCDate() === 1) { out[i] = long(d); taken.push(i); } });
    if (free(0)) { out[0] = long(dayList[0]); taken.push(0); }
    dayList.forEach((d, i) => {
      if (out[i]) return;
      if (days === 90) {
        if (i % 7 !== 0 || !free(i)) return;
        out[i] = long(d);
        taken.push(i);
      } else if (taken.every((j) => Math.abs(j - i) > 1)) {
        out[i] = String(new Date(`${d}T12:00:00Z`).getUTCDate());
      }
    });
    return out;
  }, [dayList, days]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(timelineToText(shown)); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* presse-papiers indisponible */ }
  };

  return (
    <section className="rounded-xl border border-border/50 bg-card min-w-0">
      <div className="flex items-start justify-between gap-3 flex-wrap p-4 pb-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold">Ce qui a changé, jour par jour</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Ton app et tes concurrents sur les mêmes jours. ● version publiée · ○ fiche modifiée (titre, captures, prix…).</p>
        </div>
        <div className="flex items-center gap-2">
          {shown.length > 0 && (
            <button onClick={copy} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {copied ? 'Copié' : 'Copier'}
            </button>
          )}
          <div className="inline-flex rounded-lg border border-border/60 overflow-hidden text-xs" role="group" aria-label="Période">
            {([7, 30, 90] as const).map((d) => (
              <button key={d} onClick={() => onDays(d)} aria-pressed={days === d}
                className={cn('px-2.5 py-1 transition-colors', days === d ? 'bg-primary text-primary-foreground' : 'hover:bg-accent/50')}>{d} j</button>
            ))}
          </div>
        </div>
      </div>

      {/* Filtres par type, avec compteurs (AppTweak) */}
      <div className="flex items-center gap-1.5 flex-wrap px-4 pb-3">
        <button onClick={() => setKinds([])} aria-pressed={kinds.length === 0}
          className={cn('text-xs px-2.5 h-7 rounded-lg border transition-colors', kinds.length === 0 ? 'bg-foreground text-background border-foreground' : 'bg-card border-border/50 text-muted-foreground hover:text-foreground')}>
          Tout <span className="tabular-nums opacity-70">{inPeriod.length}</span>
        </button>
        {KIND_ORDER.filter((k) => counts[k]).map((k) => {
          const on = kinds.includes(k);
          return (
            <button key={k} onClick={() => setKinds((s) => on ? s.filter((x) => x !== k) : [...s, k])} aria-pressed={on}
              className={cn('text-xs px-2.5 h-7 rounded-lg border transition-colors', on ? 'bg-foreground text-background border-foreground' : 'bg-card border-border/50 text-muted-foreground hover:text-foreground')}>
              {KIND_LABEL[k]} <span className="tabular-nums opacity-70">{counts[k]}</span>
            </button>
          );
        })}
      </div>

      {/* Grille */}
      <TooltipProvider delayDuration={100}>
        <div className="overflow-x-auto border-y border-border/40">
          <div style={{ minWidth: labelW + days * minCell }}>
            <div className="flex text-[10px] text-muted-foreground bg-muted/40">
              <div className="shrink-0 px-4 py-1.5 font-medium uppercase tracking-wide" style={{ width: labelW }}>Apps</div>
              <div className="flex-1 grid" style={{ gridTemplateColumns: `repeat(${days}, minmax(0, 1fr))` }}>
                {dayList.map((d, i) => {
                  const monthStart = i > 0 && new Date(`${d}T12:00:00Z`).getUTCDate() === 1;
                  return (
                    <div key={d} className={cn('py-1.5 text-center tabular-nums whitespace-nowrap overflow-visible', monthStart && 'border-l border-border/60')}>
                      {axisLabels[i]}
                    </div>
                  );
                })}
              </div>
            </div>
            {loading && apps.length === 0 ? (
              <div className="p-4 space-y-3" aria-busy="true">
                {[0, 1, 2].map((i) => <div key={i} className="h-6 rounded-md bg-muted animate-pulse" />)}
              </div>
            ) : apps.map((app) => (
              <div key={app.key} className={cn('flex items-center border-t border-border/30', app.isSelf && 'bg-primary/[0.04]')}>
                <div className="shrink-0 px-4 py-2 flex items-center gap-2 min-w-0" style={{ width: labelW }}>
                  <AppIcon app={app} size={22} />
                  <span className={cn('text-xs truncate', app.isSelf && 'font-semibold')}>{app.isSelf ? `${app.name} (toi)` : app.name}</span>
                </div>
                <div className="flex-1 grid h-9" style={{ gridTemplateColumns: `repeat(${days}, minmax(0, 1fr))` }}>
                  {dayList.map((d, i) => {
                    const g = byCell.get(`${app.key}|${d}`);
                    const dt = new Date(`${d}T12:00:00Z`);
                    const sep = dt.getUTCDate() === 1 && i > 0;
                    return (
                      <div key={d} className={cn('flex items-center justify-center', sep ? 'border-l border-border/60' : days <= 30 ? 'border-l border-border/20' : '')}>
                        {g && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button onClick={() => onOpen(g.id)} aria-label={`${app.name} ${fmtDay(d)}`}
                                className={cn('rounded-full transition-transform hover:scale-125', days === 90 ? 'h-2 w-2' : 'h-3 w-3',
                                  versionOf(g) ? 'bg-emerald-500' : 'border-2 border-primary bg-card')} />
                            </TooltipTrigger>
                            <TooltipContent className="text-xs">
                              <p className="font-medium">{versionOf(g) ? `${versionOf(g)} · ` : ''}{fmtDay(d, { day: '2-digit', month: '2-digit' })} · {groupSummary(g)}</p>
                              <p className="text-muted-foreground">{app.name}</p>
                            </TooltipContent>
                          </Tooltip>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </TooltipProvider>

      <p className="px-4 pt-2.5 text-[11px] text-muted-foreground leading-relaxed">
        Versions : historique officiel de l&apos;App Store (25 dernières), datées par Apple. Titre, captures, prix, etc. : suivis
        {trackedSince ? ` depuis le ${fmtDay(trackedSince.slice(0, 10))}, jour de l'ajout` : ' depuis le jour de l\'ajout'}, un relevé par jour.
      </p>

      {/* Flux des mises à jour */}
      <div className="p-4 pt-3">
        <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
          {groups.length} mise{groups.length > 1 ? 's' : ''} à jour sur {days} j
        </h3>
        {loading && groups.length === 0 ? (
          <div className="space-y-2" aria-busy="true">{[0, 1].map((i) => <div key={i} className="h-16 rounded-lg bg-muted/70 animate-pulse" />)}</div>
        ) : groups.length === 0 ? (
          <p className="text-xs text-muted-foreground py-2">Aucune mise à jour ni changement de fiche sur {days} jours{kinds.length ? ' pour ces types' : ''}. Essaie 90 j.</p>
        ) : (
          <ul className="space-y-2">
            {visibleGroups.map((g) => {
              const app = appByKey.get(g.appKey);
              const v = g.events.find((e) => e.kind === 'version');
              const others = g.events.filter((e) => e.kind !== 'version');
              return (
                <li key={g.id} className="rounded-lg border border-border/40 p-3 flex items-start gap-3 min-w-0">
                  <AppIcon app={app} size={32} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium truncate max-w-full">{app?.name ?? 'App'}</span>
                      <span className="text-xs text-muted-foreground">{fmtDay(g.day)} · {relDays(g.at)}</span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
                      {Array.from(new Set(g.events.map((e) => e.kind))).map((k) => (
                        <span key={k} className={cn('rounded-md px-1.5 py-0.5 text-[10px] font-medium', KIND_CHIP[k])}>{KIND_LABEL[k]}</span>
                      ))}
                      {v && <span className="text-xs text-muted-foreground tabular-nums">{v.detail}</span>}
                    </div>
                    {v?.notes?.trim() ? (
                      <p className="text-xs text-muted-foreground mt-1.5 line-clamp-2 whitespace-pre-line break-words">{v.notes}</p>
                    ) : others.length > 0 ? (
                      <p className="text-xs text-muted-foreground mt-1.5 break-words">{others.map((e) => `${e.label} : ${e.detail}`).join(' · ')}</p>
                    ) : null}
                    <button onClick={() => onOpen(g.id)} className="sm:hidden mt-2 inline-flex items-center gap-1 text-xs text-primary hover:underline">
                      Voir avant / après <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <button onClick={() => onOpen(g.id)} className="hidden sm:inline-flex shrink-0 items-center gap-1 text-xs text-primary hover:underline whitespace-nowrap">
                    Voir avant / après <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {groups.length > FEED_MAX && (
          <button onClick={() => setAll((x) => !x)} className="mt-2 text-xs text-primary hover:underline">
            {all ? 'Réduire' : `Voir les ${groups.length - FEED_MAX} autres`}
          </button>
        )}
      </div>
    </section>
  );
}

// ─── Avant / après ────────────────────────────────────────────────────────────
export function BeforeAfterSheet({ group, siblings, app, onNavigate, onClose }: {
  group: EventGroup | null; siblings: EventGroup[]; app?: TimelineApp;
  onNavigate: (groupId: string) => void; onClose: () => void;
}) {
  // siblings : mises à jour de la même app, de la plus ancienne à la plus récente.
  const idx = group ? siblings.findIndex((g) => g.id === group.id) : -1;
  const older = idx > 0 ? siblings[idx - 1] : null;
  const newer = idx >= 0 && idx < siblings.length - 1 ? siblings[idx + 1] : null;
  return (
    <Sheet open={!!group} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent className="w-full sm:max-w-2xl overflow-y-auto scrollbar-macos p-0">
        {group && (
          <>
            <SheetHeader className="sticky top-0 z-10 bg-background/95 backdrop-blur border-b border-border p-5 pr-12 space-y-3">
              <div className="flex items-center gap-3 min-w-0">
                <AppIcon app={app} size={36} />
                <div className="min-w-0 text-left">
                  <SheetTitle className="text-base truncate">{app?.name ?? 'App'}</SheetTitle>
                  <SheetDescription className="text-xs">
                    {group.events.some((e) => e.source === 'appstore_history') ? 'Date de publication donnée par Apple.' : "Date du relevé Appolyn qui a vu le changement."}
                  </SheetDescription>
                </div>
              </div>
              <div className="flex items-center justify-center gap-3">
                <button onClick={() => older && onNavigate(older.id)} disabled={!older} aria-label="Mise à jour précédente"
                  className="h-9 w-9 rounded-lg border border-border/60 inline-flex items-center justify-center hover:bg-accent/50 disabled:opacity-30">
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="text-sm font-medium tabular-nums min-w-[110px] text-center">{fmtDay(group.day)}</span>
                <button onClick={() => newer && onNavigate(newer.id)} disabled={!newer} aria-label="Mise à jour suivante"
                  className="h-9 w-9 rounded-lg border border-border/60 inline-flex items-center justify-center hover:bg-accent/50 disabled:opacity-30">
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <p className="text-[11px] text-muted-foreground text-center">{idx + 1} / {siblings.length} mises à jour de cette app sur la période</p>
            </SheetHeader>
            <div className="p-5 space-y-6">
              {group.events.map((e, i) => <ChangeSection key={`${e.kind}-${i}`} e={e} />)}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Pill({ after }: { after?: boolean }) {
  return (
    <div className={cn('rounded-full py-1 text-center text-[10px] font-semibold uppercase tracking-wide', after ? 'bg-emerald-500/15 text-emerald-700' : 'bg-muted text-muted-foreground')}>
      ● {after ? 'Après' : 'Avant'}
    </div>
  );
}

function ChangeSection({ e }: { e: ChangeEvent }) {
  return (
    <section>
      <h3 className="text-sm font-semibold mb-2.5 flex items-center gap-2">
        <span className={cn('rounded-md px-1.5 py-0.5 text-[10px] font-medium', KIND_CHIP[e.kind])}>{KIND_LABEL[e.kind]}</span>
        {e.label}
      </h3>
      {e.kind === 'version' ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div><Pill /><p className="mt-2 text-center text-base font-semibold tabular-nums">{e.before?.text ?? '—'}</p></div>
            <div><Pill after /><p className="mt-2 text-center text-base font-semibold tabular-nums">{e.after?.text ?? '—'}</p></div>
          </div>
          <div className="mt-4 rounded-lg border border-border/40 bg-muted/30 p-3">
            <p className="text-xs font-medium text-muted-foreground mb-1">Notes de version</p>
            <p className="text-sm leading-relaxed whitespace-pre-line break-words">{e.notes?.trim() || 'Aucune note publiée pour cette version.'}</p>
          </div>
          {e.source === 'appstore_history' && (
            <p className="mt-2 text-[11px] text-muted-foreground">Version importée de l&apos;historique App Store : seules la version et ses notes sont connues pour ce jour-là.</p>
          )}
        </>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <div className="min-w-0"><Pill /><div className="mt-2"><SideView side={e.before} other={e.after} kind={e.kind} /></div></div>
          <div className="min-w-0"><Pill after /><div className="mt-2"><SideView side={e.after} other={e.before} kind={e.kind} isAfter /></div></div>
        </div>
      )}
    </section>
  );
}

function SideView({ side, other, kind, isAfter }: { side?: ChangeSide | null; other?: ChangeSide | null; kind: ChangeKind; isAfter?: boolean }) {
  if (!side) return <p className="text-xs text-muted-foreground">—</p>;
  if ((kind === 'title' || kind === 'subtitle' || kind === 'description') && side.text != null) {
    const parts = wordDiff(isAfter ? other?.text ?? '' : side.text, isAfter ? side.text : other?.text ?? '');
    return (
      <div className={cn('text-sm leading-relaxed whitespace-pre-line break-words', kind === 'description' && 'max-h-80 overflow-y-auto scrollbar-macos pr-1')}>
        {parts.map((p, i) => p.type === 'same' ? <span key={i}>{p.text}</span>
          : p.type === 'del' ? (isAfter ? null : <span key={i} className="bg-rose-500/10 text-rose-600 line-through">{p.text}</span>)
          : (isAfter ? <span key={i} className="bg-emerald-500/15 text-emerald-700">{p.text}</span> : null))}
      </div>
    );
  }
  if (side.urls) {
    const otherKeys = new Set((other?.urls ?? []).map(shotKey));
    const isIcon = kind === 'icon';
    return (
      <div className={cn('flex gap-2', !isIcon && 'overflow-x-auto pb-1 scrollbar-macos')}>
        {side.urls.map((u, i) => {
          const changed = side.changed ? side.changed.includes(i) : !otherKeys.has(shotKey(u));
          return (
            <div key={`${u}-${i}`} className="relative shrink-0">
              <Image src={u} alt="" width={isIcon ? 64 : 84} height={isIcon ? 64 : 180} unoptimized
                className={cn('border border-border/40 bg-muted/30 object-cover', isIcon ? 'rounded-2xl h-16 w-16' : 'rounded-lg h-[180px] w-auto')} />
              {!isIcon && changed && (
                <span className={cn('absolute left-1 top-1 rounded px-1 py-0.5 text-[9px] font-semibold', isAfter ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white')}>
                  {side.changed ? (isAfter ? 'nouvelle' : 'avant') : isAfter ? 'ajoutée' : 'retirée'}
                </span>
              )}
            </div>
          );
        })}
      </div>
    );
  }
  if (side.pairs) {
    const ok = new Set((other?.pairs ?? []).map((p) => `${p.name}=${p.price}`));
    return (
      <ul className="space-y-1 text-xs">
        {side.pairs.map((p, i) => {
          const changed = !ok.has(`${p.name}=${p.price}`);
          return (
            <li key={i} className={cn('flex justify-between gap-2 rounded px-1.5 py-0.5', changed && (isAfter ? 'bg-emerald-500/15 text-emerald-700' : 'bg-rose-500/10 text-rose-600 line-through'))}>
              <span className="truncate">{p.name}</span><span className="tabular-nums shrink-0">{p.price}</span>
            </li>
          );
        })}
        {side.pairs.length === 0 && <li className="text-muted-foreground">Aucun</li>}
      </ul>
    );
  }
  if (side.items) {
    const ok = new Set(other?.items ?? []);
    return (
      <div className="flex flex-wrap gap-1">
        {side.items.map((it, i) => (
          <span key={i} className={cn('rounded-md border px-1.5 py-0.5 text-[11px]', !ok.has(it) ? (isAfter ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700' : 'border-rose-500/30 bg-rose-500/10 text-rose-600 line-through') : 'border-border/50 text-muted-foreground')}>{it}</span>
        ))}
        {side.items.length === 0 && <span className="text-xs text-muted-foreground">Aucun</span>}
      </div>
    );
  }
  return <p className="text-center text-base font-semibold tabular-nums break-words">{side.text ?? '—'}</p>;
}
