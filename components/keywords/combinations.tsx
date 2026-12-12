'use client';

// « Possible Combinations » d'Appfigures / vue Combinations d'AppTweak : les phrases de
// 2 mots que l'App Store peut former avec les mots du titre, du sous-titre et du champ
// mots-clés (Apple combine les mots de ces 3 champs). On en garde 40, les plus
// prometteuses (mots du titre d'abord), et on ne les mesure qu'à la demande : chaque
// mesure est une recherche App Store, limitée par Apple.
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { RefreshCw, Layers } from 'lucide-react';
import { countryName } from '@/lib/indexed-locales';
import { RANK_DEPTH } from '@/lib/aso';
import { MetricBar, EstimateBadge, RankCell } from './metric-bar';
import { cachedMetricsFor, measureMany, metricKey } from './client';
import { words, isFiller, stem, isNoSpaceScript, type Metric } from './engine';

type F = { title: string; subtitle: string; keywords: string };

export function wordCombinations(f: F, max = 40): string[] {
  const all = `${f.title} ${f.subtitle} ${f.keywords}`;
  if (isNoSpaceScript(all)) return []; // chinois, japonais, thaï : pas de mots séparés
  const weight = new Map<string, number>();
  const order: string[] = [];
  const push = (ws: string[], w: number) => {
    for (const x of ws) {
      if (x.length < 2 || isFiller(x) || /^\d+$/.test(x)) continue;
      if (!weight.has(x)) order.push(x);
      weight.set(x, Math.max(weight.get(x) ?? 0, w));
    }
  };
  push(words(f.title), 3);
  push(words(f.subtitle), 2);
  push(f.keywords.split(',').flatMap((t) => words(t)), 1);
  const seen = new Set<string>();
  const uniq = order.filter((w) => { const s = stem(w); if (seen.has(s)) return false; seen.add(s); return true; });
  const pairs: { p: string; s: number; i: number; j: number }[] = [];
  for (let i = 0; i < uniq.length; i++) {
    for (let j = i + 1; j < uniq.length; j++) {
      pairs.push({ p: `${uniq[i]} ${uniq[j]}`, s: (weight.get(uniq[i]) ?? 0) + (weight.get(uniq[j]) ?? 0), i, j });
    }
  }
  pairs.sort((a, b) => b.s - a.s || a.i - b.i || a.j - b.j);
  return pairs.slice(0, max).map((x) => x.p);
}

export function CombinationsTable({ fields, country, ascAppId }: { fields: F; country: string; ascAppId?: string | null }) {
  // Dépendances sur les textes (pas sur l'objet) : sinon recalcul à chaque rendu.
  const { title, subtitle, keywords } = fields;
  const combos = useMemo(() => wordCombinations({ title, subtitle, keywords }), [title, subtitle, keywords]);
  const total = useMemo(() => {
    const n = new Set(words(`${title} ${subtitle} ${keywords.replace(/,/g, ' ')}`).filter((w) => w.length >= 2 && !isFiller(w) && !/^\d+$/.test(w)).map(stem)).size;
    return (n * (n - 1)) / 2;
  }, [title, subtitle, keywords]);
  const [metrics, setMetrics] = useState<Record<string, Metric>>({});
  const [pending, setPending] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const c = cachedMetricsFor(combos.map((t) => ({ country, term: t })), ascAppId);
    const m: Record<string, Metric> = {};
    for (const t of combos) { const h = c[metricKey(country, t)]; if (h) m[t] = h.m; }
    setMetrics(m);
  }, [combos, country, ascAppId]);

  const todo = combos.filter((t) => !metrics[t]);
  const measure = async () => {
    if (!todo.length) return;
    setPending(new Set(todo));
    try {
      await measureMany(todo.map((t) => ({ keyword: t, country })), ascAppId, (msg) => {
        if (msg.status === 'ok') setMetrics((p) => ({ ...p, [msg.keyword]: msg }));
        setPending((p) => { const n = new Set(p); n.delete(msg.keyword); return n; });
      });
    } catch { /* on garde ce qui est arrivé */ }
    setPending(new Set());
  };

  if (!combos.length) return null;
  const rows = [...combos].sort((a, b) => (metrics[b]?.popularity ?? -1) - (metrics[a]?.popularity ?? -1));
  const measured = combos.length - todo.length;

  return (
    <div className="rounded-xl border border-border/40 bg-card">
      <button type="button" onClick={() => setOpen((o) => !o)} className="w-full flex items-center gap-2 px-3.5 py-2.5 text-left">
        <Layers className="h-3.5 w-3.5 text-primary shrink-0" />
        <span className="text-[12px] font-medium">Combinaisons possibles</span>
        <span className="text-[11px] text-muted-foreground truncate">· {total} phrases de 2 mots formées par tes 3 champs, les {combos.length} plus prometteuses ici</span>
        <span className="ml-auto text-[11px] text-primary shrink-0">{open ? 'Masquer' : 'Voir'}</span>
      </button>
      {open && (
        <div className="px-3.5 pb-3.5">
          <div className="flex items-center gap-2 flex-wrap mb-2">
            <p className="text-[11px] text-muted-foreground flex-1 min-w-0">Apple combine les mots du titre, du sous-titre et du champ mots-clés : ces phrases te font sortir sans les écrire. Mesurées dans la vitrine {countryName(country)} ({measured}/{combos.length}).</p>
            {todo.length > 0 && (
              <Button type="button" size="sm" variant="outline" className="h-7 text-[11px]" onClick={measure} disabled={pending.size > 0}>
                {pending.size > 0 ? <><RefreshCw className="h-3 w-3 mr-1.5 animate-spin" />Mesure {measured}/{combos.length}</> : <>Mesurer les {todo.length} restantes</>}
              </Button>
            )}
          </div>
          <div className="overflow-x-auto">
            <div className="min-w-[440px]">
              <div className="grid items-center gap-2 text-[9px] uppercase tracking-wide text-muted-foreground pb-1.5 mb-1 border-b border-border/40" style={{ gridTemplateColumns: 'minmax(120px,1fr) 84px 84px 84px' }}>
                <span>Phrase</span><span className="inline-flex items-center gap-1">Estim. <EstimateBadge /></span><span>Difficulté</span><span className="text-right">Rang</span>
              </div>
              <div className="space-y-1.5 max-h-[300px] overflow-y-auto scrollbar-macos pr-0.5">
                {rows.map((t) => {
                  const m = metrics[t];
                  const loading = pending.has(t);
                  return (
                    <div key={t} className="grid items-center gap-2 text-[12px]" style={{ gridTemplateColumns: 'minmax(120px,1fr) 84px 84px 84px' }}>
                      <span className="truncate" title={t}>{t}</span>
                      <MetricBar kind="estimate" value={m?.popularity} loading={loading} />
                      <MetricBar kind="difficulty" value={m?.difficulty} loading={loading} />
                      <span className="flex justify-end"><RankCell rank={m?.rank} measured={!!m} loading={loading} depth={RANK_DEPTH} /></span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
