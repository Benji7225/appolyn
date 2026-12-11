'use client';

import { useMemo } from 'react';
import { Star, X } from 'lucide-react';
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, ReferenceLine, CartesianGrid,
} from 'recharts';
import { StatCard } from '@/components/dashboard/shell';
import { countryName, flagEmoji } from '@/lib/countries-fr';
import { cn } from '@/lib/utils';

// Notes publiques de l'app (avec et sans commentaire), comme sur la fiche App Store.
// Mise en scène copiée d'Appbot (3 tuiles, fraîcheur horodatée), de Sensor Tower
// (5 lignes chiffrées) et d'AppFollow (nouvelles notes par jour, marqueurs de version).

export type CountryRow = { code: string; count: number; average: number; counts: number[] | null };
export type RatingsOverviewData = {
  fetchedAt: string; total: number; average: number | null; storefronts: number;
  countries: CountryRow[]; histogramCoverage: number;
  versions: { version: string; date: string | null }[]; storeUrl: string;
};
export type DailySnap = { country: string; captured_on: string; total: number; counts: number[] };
export type HistoryPoint = { captured_on: string; avg: number | null; count: number | null };

export const STAR_COLORS = ['#10b981', '#84cc16', '#fbbf24', '#fb923c', '#f43f5e']; // 5★ → 1★
const fr = (n: number, d = 0) => n.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const DAY = 86400000;

export function Stars({ value, size = 'h-3.5 w-3.5' }: { value: number; size?: string }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${fr(value, 1)} sur 5`}>
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.max(0, Math.min(1, value - i));
        return (
          <span key={i} className="relative inline-block">
            <Star className={cn(size, 'text-muted-foreground/30')} />
            {fill > 0 && (
              <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                <Star className={cn(size, 'fill-amber-400 text-amber-400')} />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}

// Barre empilée 5★ → 1★ (proportions réelles).
export function StackedStars({ counts, className }: { counts: number[]; className?: string }) {
  const total = counts.reduce((s, n) => s + n, 0);
  return (
    <div className={cn('flex h-2.5 w-full overflow-hidden rounded-full bg-muted', className)}
      title={counts.map((n, i) => `${5 - i}★ : ${fr(n)}`).join(' · ')}>
      {total > 0 && counts.map((n, i) => n > 0 && (
        <div key={i} style={{ width: `${(n / total) * 100}%`, backgroundColor: STAR_COLORS[i] }} />
      ))}
    </div>
  );
}

export function relTime(iso: string, now = Date.now()) {
  const min = Math.round((now - new Date(iso).getTime()) / 60000);
  if (min < 1) return "à l'instant";
  if (min < 60) return `il y a ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `il y a ${h} h`;
  return `il y a ${Math.round(h / 24)} j`;
}

export function sumCounts(rows: (number[] | null)[]): number[] {
  const out = [0, 0, 0, 0, 0];
  for (const c of rows) if (c) for (let i = 0; i < 5; i++) out[i] += c[i] ?? 0;
  return out;
}

// ─── Tuiles A1 ────────────────────────────────────────────────────────────────
export function RatingTiles({ total, average, counts, delta7, countryLabel, coverage }: {
  total: number; average: number | null; counts: number[] | null; delta7: number | null; countryLabel: string; coverage: number;
}) {
  const histTotal = counts ? counts.reduce((s, n) => s + n, 0) : 0;
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <StatCard
        label="Notes"
        value={fr(total)}
        sub={delta7 != null
          ? <span className={delta7 > 0 ? 'text-emerald-600' : 'text-muted-foreground'}>{delta7 > 0 ? '+' : ''}{fr(delta7)} sur 7 j</span>
          : <span className="text-muted-foreground">{countryLabel} · évolution dès 2 relevés</span>}
      />
      <StatCard
        label="Note moyenne"
        value={average != null ? fr(average, 2) : '—'}
        sub={<span className="inline-flex items-center gap-2 text-muted-foreground"><Stars value={average ?? 0} /> {countryLabel}</span>}
      />
      <div className="rounded-xl border border-border/50 bg-card p-4 min-w-0">
        <p className="text-xs text-muted-foreground">Répartition</p>
        {counts && histTotal > 0 ? (
          <>
            <StackedStars counts={counts} className="mt-3 h-3" />
            <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground tabular-nums">
              {counts.map((n, i) => (
                <span key={i} className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: STAR_COLORS[i] }} />
                  {5 - i}★ {fr((n / histTotal) * 100)} % ({fr(n)})
                </span>
              ))}
            </div>
            {coverage < 0.995 && <p className="mt-1.5 text-[11px] text-muted-foreground/80">Sur {fr(coverage * 100)} % des notes (12 premiers pays).</p>}
          </>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground leading-relaxed">Apple n&apos;affiche pas encore d&apos;histogramme pour ce pays.</p>
        )}
      </div>
    </div>
  );
}

// ─── Répartition A3 : 5 lignes chiffrées ──────────────────────────────────────
export function StarBreakdown({ counts }: { counts: number[] | null }) {
  const total = counts ? counts.reduce((s, n) => s + n, 0) : 0;
  return (
    <div className="rounded-xl border border-border/50 bg-card p-4 min-w-0">
      <h2 className="text-sm font-semibold">Répartition des étoiles</h2>
      <p className="text-xs text-muted-foreground mt-0.5">État du jour, tel qu&apos;affiché sur l&apos;App Store.</p>
      {counts && total > 0 ? (
        <div className="mt-4 space-y-2.5">
          {counts.map((n, i) => (
            <div key={i} className="flex items-center gap-2.5 text-xs">
              <span className="w-7 shrink-0 tabular-nums text-muted-foreground">{5 - i}★</span>
              <div className="h-2 flex-1 rounded-full bg-muted overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${(n / total) * 100}%`, backgroundColor: STAR_COLORS[i] }} />
              </div>
              <span className="w-24 shrink-0 text-right tabular-nums">{fr(n)} <span className="text-muted-foreground">({fr((n / total) * 100)} %)</span></span>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-4 text-xs text-muted-foreground">Pas d&apos;histogramme publié par Apple pour ce pays.</p>
      )}
    </div>
  );
}

// ─── Nouvelles notes par jour (A3) ────────────────────────────────────────────
type DayRow = { date: string; s5: number | null; s4: number | null; s3: number | null; s2: number | null; s1: number | null; total: number | null; avg: number | null };

export function buildDailyNew(snaps: DailySnap[] | null, history: HistoryPoint[], country: string | null, days: number, now = Date.now()) {
  const start = new Date(now - (days - 1) * DAY).toISOString().slice(0, 10);
  const byDay = new Map<string, number[]>();
  let relevés = 0;
  let splitByStar = false;
  if (snaps && snaps.length) {
    const per = new Map<string, DailySnap[]>();
    for (const s of snaps) if (!country || s.country === country) (per.get(s.country) ?? per.set(s.country, []).get(s.country)!).push(s);
    const daysSeen = new Set<string>();
    per.forEach((list) => {
      list.sort((a, b) => a.captured_on.localeCompare(b.captured_on));
      list.forEach((s) => daysSeen.add(s.captured_on));
      for (let i = 1; i < list.length; i++) {
        const d = list[i].captured_on;
        const add = list[i].counts.map((n, k) => Math.max(0, n - (list[i - 1].counts[k] ?? 0)));
        const cur = byDay.get(d) ?? [0, 0, 0, 0, 0];
        byDay.set(d, cur.map((x, k) => x + (add[k] ?? 0)));
      }
    });
    relevés = daysSeen.size;
    splitByStar = true;
  }
  if (!splitByStar && !country) {
    const pts = history.filter((p) => p.count != null).sort((a, b) => a.captured_on.localeCompare(b.captured_on));
    relevés = pts.length;
    for (let i = 1; i < pts.length; i++) byDay.set(pts[i].captured_on, [Math.max(0, (pts[i].count ?? 0) - (pts[i - 1].count ?? 0)), 0, 0, 0, 0]);
  }
  const rows: DayRow[] = [];
  const firstKnown = Array.from(byDay.keys()).sort()[0];
  for (let t = new Date(`${start}T00:00:00Z`).getTime(); t <= now; t += DAY) {
    const d = new Date(t).toISOString().slice(0, 10);
    const v = byDay.get(d);
    if (!v) { rows.push({ date: d, s5: null, s4: null, s3: null, s2: null, s1: null, total: null, avg: null }); continue; }
    const total = v.reduce((s, n) => s + n, 0);
    const avg = splitByStar && total > 0 ? v.reduce((s, n, k) => s + n * (5 - k), 0) / total : null;
    rows.push({ date: d, s5: v[0], s4: v[1], s3: v[2], s2: v[3], s1: v[4], total, avg });
  }
  return { rows, relevés, splitByStar, firstKnown: firstKnown ?? null };
}

const tooltipStyle = {
  background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))',
  borderRadius: '10px', fontSize: '12px', boxShadow: '0 4px 16px rgb(0 0 0 / 0.08)',
};
const dShort = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });

export function NewRatingsChart({ snaps, history, country, days, onDays, versions }: {
  snaps: DailySnap[] | null; history: HistoryPoint[]; country: string | null;
  days: 7 | 30 | 90; onDays: (d: 7 | 30 | 90) => void; versions: { version: string; date: string | null }[];
}) {
  const { rows, relevés, splitByStar } = useMemo(() => buildDailyNew(snaps, history, country, days), [snaps, history, country, days]);
  const start = rows[0]?.date ?? '';
  const inWindow = versions.filter((v) => v.date && v.date.slice(0, 10) >= start);
  const hasData = rows.some((r) => r.total != null);
  return (
    <div className="rounded-xl border border-border/50 bg-card p-4 min-w-0">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold">Nouvelles notes par jour</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Écart entre deux relevés quotidiens de l&apos;App Store. ▲ = tes versions.</p>
        </div>
        <PeriodToggle value={days} onChange={onDays} />
      </div>
      {hasData && relevés >= 2 ? (
        <div className="h-56 mt-3 -ml-2">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={rows} margin={{ top: 18, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeOpacity={0.6} />
              <XAxis dataKey="date" tickFormatter={dShort} minTickGap={24} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
              <YAxis yAxisId="n" allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
              {splitByStar && <YAxis yAxisId="avg" orientation="right" domain={[1, 5]} hide />}
              <Tooltip contentStyle={tooltipStyle} labelFormatter={(d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}
                formatter={(v: number, name: string) => [name === 'Moyenne' ? fr(v, 2) : fr(v), name]} />
              {splitByStar ? (
                <>
                  {(['s5', 's4', 's3', 's2', 's1'] as const).map((k, i) => (
                    <Bar key={k} yAxisId="n" dataKey={k} name={`${5 - i}★`} stackId="s" fill={STAR_COLORS[i]} maxBarSize={18} />
                  ))}
                  <Line yAxisId="avg" dataKey="avg" name="Moyenne" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} connectNulls />
                </>
              ) : (
                <Bar yAxisId="n" dataKey="s5" name="Nouvelles notes" fill="hsl(var(--chart-1))" radius={[3, 3, 0, 0]} maxBarSize={18} />
              )}
              {inWindow.map((v) => (
                <ReferenceLine key={v.version} yAxisId="n" x={v.date!.slice(0, 10)} stroke="hsl(var(--muted-foreground))" strokeDasharray="3 3"
                  label={{ value: `▲ ${v.version}`, position: 'top', fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} />
              ))}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <>
          <VersionAxis versions={versions} days={days} />
          <p className="mt-3 text-xs text-muted-foreground leading-relaxed">
            La courbe démarre aujourd&apos;hui (1 relevé par jour). Dès demain, chaque nouvelle note apparaîtra ici, par étoile et par jour, à côté de tes versions.
          </p>
        </>
      )}
      {!splitByStar && hasData && relevés >= 2 && (
        <p className="mt-2 text-[11px] text-muted-foreground">Total tous pays. La répartition par étoile démarre avec le relevé quotidien côté serveur.</p>
      )}
    </div>
  );
}

// Frise des versions sur la période, quand la courbe n'a pas encore 2 relevés.
function VersionAxis({ versions, days }: { versions: { version: string; date: string | null }[]; days: number }) {
  const now = Date.now();
  const start = now - days * DAY;
  const list = versions.filter((v) => v.date && new Date(v.date).getTime() >= start);
  return (
    <div className="mt-6 px-1">
      <div className="relative h-14">
        <div className="absolute left-0 right-0 top-8 h-px bg-border" />
        {list.map((v) => {
          const x = ((new Date(v.date!).getTime() - start) / (now - start)) * 100;
          return (
            <div key={v.version} className="absolute top-0 -translate-x-1/2 flex flex-col items-center" style={{ left: `${Math.min(97, Math.max(3, x))}%` }}
              title={`Version ${v.version} · ${new Date(v.date!).toLocaleDateString('fr-FR')}`}>
              <span className="text-[10px] text-muted-foreground tabular-nums whitespace-nowrap">{v.version}</span>
              <span className="mt-1 text-[11px] leading-none text-primary">▲</span>
            </div>
          );
        })}
      </div>
      <div className="flex justify-between text-[10px] text-muted-foreground tabular-nums">
        <span>{new Date(start).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}</span>
        <span>{list.length ? `${list.length} version${list.length > 1 ? 's' : ''} sur ${days} j` : `Aucune version sur ${days} j`}</span>
        <span>aujourd&apos;hui</span>
      </div>
    </div>
  );
}

export function PeriodToggle<T extends number>({ value, onChange, options = [7, 30, 90] as unknown as T[], allLabel }: {
  value: T; onChange: (v: T) => void; options?: T[]; allLabel?: string;
}) {
  return (
    <div className="inline-flex rounded-lg border border-border/60 overflow-hidden text-xs shrink-0" role="group" aria-label="Période">
      {options.map((d) => (
        <button key={d} onClick={() => onChange(d)} aria-pressed={value === d}
          className={cn('px-2.5 py-1 transition-colors', value === d ? 'bg-primary text-primary-foreground' : 'hover:bg-accent/50')}>
          {d === 0 && allLabel ? allLabel : `${d} j`}
        </button>
      ))}
    </div>
  );
}

// ─── Tableau par pays (A2) ────────────────────────────────────────────────────
export function CountryTable({ rows, selected, onSelect, writtenByCountry, writtenCapped, delta7ByCountry }: {
  rows: CountryRow[]; selected: string | null; onSelect: (code: string | null) => void;
  writtenByCountry: Record<string, number> | null; writtenCapped: boolean; delta7ByCountry: Record<string, number> | null;
}) {
  return (
    <div className="rounded-xl border border-border/50 bg-card min-w-0">
      <div className="flex items-center justify-between gap-3 flex-wrap px-4 pt-4">
        <div>
          <h2 className="text-sm font-semibold">Par pays</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Seulement les pays où ton app a des notes. Clique un pays pour filtrer toute la page.</p>
        </div>
        {selected && (
          <button onClick={() => onSelect(null)} className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
            <X className="h-3.5 w-3.5" /> Tous les pays
          </button>
        )}
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-sm min-w-[620px]">
          <thead>
            <tr className="text-[11px] uppercase tracking-wide text-muted-foreground border-y border-border/40">
              <th className="text-left font-medium px-4 py-2">Pays</th>
              <th className="text-right font-medium px-3 py-2">Notes</th>
              <th className="text-right font-medium px-3 py-2">Moyenne</th>
              <th className="text-left font-medium px-3 py-2 w-[28%]">Répartition</th>
              <th className="text-right font-medium px-3 py-2">Avis écrits</th>
              <th className="text-right font-medium px-4 py-2">+7 j</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const active = selected === r.code;
              const written = writtenByCountry ? writtenByCountry[r.code] ?? 0 : null;
              const d7 = delta7ByCountry ? delta7ByCountry[r.code] : undefined;
              return (
                <tr key={r.code} onClick={() => onSelect(active ? null : r.code)}
                  className={cn('cursor-pointer border-b border-border/30 last:border-0 transition-colors', active ? 'bg-primary/[0.06]' : 'hover:bg-accent/40')}>
                  <td className="px-4 py-2.5">
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <span className="text-base leading-none" aria-hidden>{flagEmoji(r.code)}</span>
                      <span className={cn('truncate', active && 'font-medium text-primary')}>{countryName(r.code)}</span>
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{fr(r.count)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{fr(r.average, 1)}</td>
                  <td className="px-3 py-2.5">{r.counts ? <StackedStars counts={r.counts} /> : <span className="text-xs text-muted-foreground">non publiée</span>}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{written == null ? <span className="text-muted-foreground">—</span> : `${fr(written)}${writtenCapped ? '+' : ''}`}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {d7 == null ? <span className="text-muted-foreground">—</span> : <span className={d7 > 0 ? 'text-emerald-600' : 'text-muted-foreground'}>{d7 > 0 ? '+' : ''}{fr(d7)}</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="px-4 py-3 text-[11px] text-muted-foreground border-t border-border/30">
        {writtenByCountry == null ? 'Avis écrits : connecte App Store Connect pour les compter. ' : ''}
        +7 j : nouvelles notes depuis le relevé d&apos;il y a 7 jours{delta7ByCountry == null ? ', disponible après une semaine de relevés quotidiens' : ''}.
      </p>
    </div>
  );
}
