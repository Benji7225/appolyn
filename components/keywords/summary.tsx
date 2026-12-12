'use client';

// Les 3 cartes de résumé d'Appfigures (rang moyen, répartition, mouvements) et le
// graphique de rang de la ligne dépliée (axe inversé, « Hors classement », « Pas relevé »,
// trait vertical à la version publiée, comme AppTweak Monitor).
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, ReferenceLine, ReferenceArea, CartesianGrid } from 'recharts';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

export type HistPoint = { day: string; rank: number | null; measured: boolean; legacy?: boolean };
export type SummaryRow = { rank: number | null | undefined; measured: boolean; history: HistPoint[] };

const dayMinus = (n: number) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);

function pointOnOrBefore(h: HistPoint[], day: string): HistPoint | undefined {
  let best: HistPoint | undefined;
  for (const p of h) if (p.day <= day && p.measured) best = p;
  return best;
}

export function SummaryCards({ rows, depth = 200 }: { rows: SummaryRow[]; depth?: number }) {
  const measured = rows.filter((r) => r.measured);
  const ranked = measured.filter((r) => r.rank != null).map((r) => r.rank as number);
  const avg = ranked.length ? Math.round(ranked.reduce((s, v) => s + v, 0) / ranked.length) : null;

  // Rang moyen il y a 7 jours, sur les mêmes mots (s'ils étaient classés).
  const old = rows.map((r) => pointOnOrBefore(r.history, dayMinus(7))).filter((p): p is HistPoint => !!p && p.rank != null).map((p) => p.rank as number);
  const avgOld = old.length ? Math.round(old.reduce((s, v) => s + v, 0) / old.length) : null;
  const d7 = avg != null && avgOld != null ? avgOld - avg : null;

  const bucket = { t5: 0, t25: 0, t100: 0, rest: 0, out: 0, none: 0 };
  for (const r of rows) {
    if (!r.measured) bucket.none++;
    else if (r.rank == null) bucket.out++;
    else if (r.rank <= 5) bucket.t5++;
    else if (r.rank <= 25) bucket.t25++;
    else if (r.rank <= 100) bucket.t100++;
    else bucket.rest++;
  }
  const segs = [
    { k: 'Top 5', n: bucket.t5, c: 'bg-emerald-600' }, { k: 'Top 25', n: bucket.t25, c: 'bg-emerald-400' },
    { k: 'Top 100', n: bucket.t100, c: 'bg-amber-400' }, { k: `101-${depth}`, n: bucket.rest, c: 'bg-orange-400' },
    { k: 'Non classé', n: bucket.out, c: 'bg-muted-foreground/40' }, { k: 'Pas relevé', n: bucket.none, c: 'bg-muted' },
  ];
  const total = rows.length || 1;

  // Mouvements sur 24 h : dernier relevé comparé au relevé de la veille.
  let up = 0; let down = 0; let same = 0; let comparable = 0;
  for (const r of rows) {
    const h = r.history.filter((p) => p.measured);
    if (h.length < 2) continue;
    const last = h[h.length - 1]; const prev = h[h.length - 2];
    if (last.day < dayMinus(2)) continue;
    comparable++;
    const a = prev.rank ?? depth + 1; const b = last.rank ?? depth + 1;
    if (b < a) up++; else if (b > a) down++; else same++;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-5">
      <div className="rounded-xl border border-border/50 bg-card p-4">
        <p className="text-xs text-muted-foreground">Rang moyen</p>
        {avg != null ? (
          <>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-semibold tracking-tight tabular-nums">#{avg}</span>
              {d7 != null && d7 !== 0 && <span className={`text-xs font-medium ${d7 > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{d7 > 0 ? `▲${d7}` : `▼${-d7}`} sur 7 j</span>}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">Meilleur #{Math.min(...ranked)} · moins bon #{Math.max(...ranked)} · {ranked.length} mot{ranked.length > 1 ? 's' : ''} classé{ranked.length > 1 ? 's' : ''}</p>
          </>
        ) : (
          <>
            <p className="text-lg font-semibold tracking-tight mt-1">{measured.length ? 'Aucun mot classé' : 'Pas encore relevé'}</p>
            <p className="text-[11px] text-muted-foreground mt-1">{measured.length ? `Sur ${measured.length} mot${measured.length > 1 ? 's' : ''} relevé${measured.length > 1 ? 's' : ''}, ton app n'est dans les ${depth} premiers résultats d'aucun.` : 'Les chiffres arrivent dès le premier relevé.'}</p>
          </>
        )}
      </div>

      <div className="rounded-xl border border-border/50 bg-card p-4">
        <p className="text-xs text-muted-foreground">Répartition</p>
        <div className="mt-2.5 flex h-2 rounded-full overflow-hidden bg-muted">
          {segs.filter((s) => s.n > 0).map((s) => <span key={s.k} className={s.c} style={{ width: `${(s.n / total) * 100}%` }} title={`${s.k} : ${s.n}`} />)}
        </div>
        <div className="mt-2.5 grid grid-cols-3 gap-x-2 gap-y-1">
          {segs.map((s) => (
            <span key={s.k} className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground min-w-0">
              <span className={`h-2 w-2 rounded-full shrink-0 ${s.c}`} /><span className="truncate">{s.k}</span><span className="ml-auto tabular-nums text-foreground font-medium">{s.n}</span>
            </span>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-border/50 bg-card p-4">
        <p className="text-xs text-muted-foreground">Mouvements sur 24 h</p>
        {comparable > 0 ? (
          <>
            <div className="flex items-center gap-4 mt-1.5">
              <span className="inline-flex items-center gap-1 text-emerald-600 text-lg font-semibold tabular-nums"><TrendingUp className="h-4 w-4" />{up}</span>
              <span className="inline-flex items-center gap-1 text-rose-600 text-lg font-semibold tabular-nums"><TrendingDown className="h-4 w-4" />{down}</span>
              <span className="inline-flex items-center gap-1 text-muted-foreground text-lg font-semibold tabular-nums"><Minus className="h-4 w-4" />{same}</span>
            </div>
            <div className="mt-2 flex h-1.5 rounded-full overflow-hidden bg-muted">
              <span className="bg-emerald-500" style={{ width: `${(up / comparable) * 100}%` }} />
              <span className="bg-rose-500" style={{ width: `${(down / comparable) * 100}%` }} />
            </div>
            <p className="text-[11px] text-muted-foreground mt-1.5">Montés · descendus · inchangés, sur {comparable} mot{comparable > 1 ? 's' : ''} relevé{comparable > 1 ? 's' : ''} deux jours de suite.</p>
          </>
        ) : (
          <>
            <p className="text-lg font-semibold tracking-tight mt-1">Pas encore de comparaison</p>
            <p className="text-[11px] text-muted-foreground mt-1">Il faut deux relevés à un jour d&apos;écart pour voir ce qui monte et ce qui descend.</p>
          </>
        )}
      </div>
    </div>
  );
}

const fmtDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });

export function RankChart({ points, depth = 200, versionDate, versionLabel }: { points: HistPoint[]; depth?: number; versionDate?: string; versionLabel?: string }) {
  const OUT = depth + 15;
  const data = points.map((p) => ({ day: p.day, label: fmtDay(p.day), y: p.measured ? (p.rank ?? OUT) : null, raw: p }));
  const measuredCount = points.filter((p) => p.measured).length;
  if (measuredCount === 0) {
    return <p className="text-[11px] text-muted-foreground mb-3">Pas encore de relevé pour ce mot : le graphique apparaît au premier relevé.</p>;
  }
  const vDay = versionDate ? versionDate.slice(0, 10) : undefined;
  const showVersion = vDay && data.length && vDay >= data[0].day;
  return (
    <div className="rounded-lg border border-border/40 bg-card p-3 mb-4">
      <div className="flex items-center justify-between mb-1">
        <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">Évolution du rang</p>
        <p className="text-[10px] text-muted-foreground">1re place en haut · bande rouge = hors des {depth} premiers · trou = pas relevé</p>
      </div>
      <div className="h-36">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 6, right: 8, bottom: 0, left: -18 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={16} />
            <YAxis reversed domain={[1, OUT]} ticks={[1, 50, 100, 150, depth]} tick={{ fontSize: 10 }} tickLine={false} axisLine={false} allowDecimals={false} />
            <ReferenceArea y1={depth + 1} y2={OUT} fill="#f43f5e" fillOpacity={0.08} ifOverflow="extendDomain" />
            {showVersion && <ReferenceLine x={fmtDay(vDay!)} stroke="#6366f1" strokeDasharray="4 3" label={{ value: versionLabel ?? 'version', fontSize: 9, fill: '#6366f1', position: 'insideTopRight' }} />}
            <Tooltip
              formatter={(_v: number, _n: string, item: { payload?: { raw: HistPoint } }) => {
                const p = item.payload?.raw;
                if (!p) return ['', ''];
                return [p.rank != null ? `#${p.rank}` : p.legacy ? 'hors des 50 premiers (ancien relevé)' : `hors des ${depth} premiers`, 'Rang'];
              }}
              labelStyle={{ fontSize: 11 }} contentStyle={{ fontSize: 11, borderRadius: 8 }}
            />
            <Line type="monotone" dataKey="y" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 2.5 }} connectNulls={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
