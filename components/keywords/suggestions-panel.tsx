'use client';

// Panneau de suggestions, parcours d'Astro (compteur permanent, feuille filtrable,
// « Sélectionner les 100 meilleurs », ajout en masse) avec les sources d'AppTweak en
// onglets. Les chiffres arrivent au fil de l'eau (un seul appel groupé).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X, Check, Plus, Sparkles, RefreshCw, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { keywordOpportunity } from '@/lib/aso';
import { countryName, flagEmoji } from '@/lib/indexed-locales';
import { authHeaders, cachedMetricsFor, metricKey, measureMany } from './client';
import { MetricBar, EstimateBadge } from './metric-bar';
import type { Metric } from './engine';

export type SourceKey = 'autocomplétion' | 'concurrents' | 'fiche' | 'ia' | 'apple-ads';
export type SuggestionData = {
  country: string;
  competitorBrands: string[];
  sources: Record<SourceKey, { terms: string[]; note?: string; official?: boolean }>;
};

const SOURCE_LABEL: Record<SourceKey, string> = {
  'autocomplétion': 'Autocomplétion App Store',
  concurrents: 'Mots de mes concurrents',
  'apple-ads': 'Apple Ads',
  fiche: 'Ma fiche',
  ia: 'Idées IA',
};
const ORDER: SourceKey[] = ['autocomplétion', 'concurrents', 'fiche', 'ia', 'apple-ads'];

export function useSuggestions(appId: string | undefined, ascAppId: string | undefined, country: string, seeds: string[]) {
  const [data, setData] = useState<SuggestionData | null>(null);
  const [loading, setLoading] = useState(false);
  const seedKey = seeds.join(',');
  const load = useCallback(async (withAI = false) => {
    if (!ascAppId) return;
    setLoading(true);
    try {
      const r = await fetch('/api/keywords/suggestions', {
        method: 'POST', headers: await authHeaders(),
        body: JSON.stringify({ appId, ascAppId, country, seeds: seedKey ? seedKey.split(',') : [], withAI }),
      });
      const j = await r.json() as SuggestionData & { error?: string };
      if (!j.error) setData((prev) => (withAI && prev ? { ...j, sources: { ...prev.sources, ia: j.sources.ia } } : j));
    } catch { /* le compteur reste vide */ }
    setLoading(false);
  }, [appId, ascAppId, country, seedKey]);
  useEffect(() => { setData(null); void load(false); }, [load]);
  const total = useMemo(() => {
    if (!data) return 0;
    const all = new Set<string>();
    for (const k of ORDER) for (const t of data.sources[k]?.terms ?? []) all.add(t);
    return all.size;
  }, [data]);
  return { data, loading, total, reload: load };
}

type Row = { term: string; m?: Metric; loading: boolean };
const PRESETS: { label: string; min: number; max: number }[] = [
  { label: 'Très haute 85+', min: 85, max: 100 }, { label: 'Haute 60-84', min: 60, max: 84 },
  { label: 'Moyenne 20-59', min: 20, max: 59 }, { label: 'Faible 6-19', min: 6, max: 19 },
];

export function SuggestionsPanel({ open, onClose, data, loading, onReload, country, ascAppId, tracked, onAdd }: {
  open: boolean;
  onClose: () => void;
  data: SuggestionData | null;
  loading: boolean;
  onReload: (withAI: boolean) => void;
  country: string;
  ascAppId?: string | null;
  tracked: Set<string>;
  onAdd: (terms: string[]) => Promise<void>;
}) {
  const [tab, setTab] = useState<SourceKey>('autocomplétion');
  const [metrics, setMetrics] = useState<Record<string, Metric>>({});
  const [pending, setPending] = useState<Set<string>>(new Set());
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [popMin, setPopMin] = useState(false);
  const [diffMax, setDiffMax] = useState(false);
  const [preset, setPreset] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const asked = useRef<Set<string>>(new Set());

  // Premier onglet qui a des termes.
  useEffect(() => {
    if (!data) return;
    const first = ORDER.find((k) => (data.sources[k]?.terms ?? []).length > 0);
    if (first && (data.sources[tab]?.terms ?? []).length === 0) setTab(first);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const terms = useMemo(() => data?.sources[tab]?.terms ?? [], [data, tab]);

  // Mesure des termes de l'onglet visible (cache local d'abord, puis un appel groupé).
  useEffect(() => {
    if (!open || !terms.length) return;
    const fromCache: Record<string, Metric> = {};
    const need: string[] = [];
    const cache = cachedMetricsFor(terms.slice(0, 40).map((t) => ({ country, term: t })), ascAppId);
    for (const t of terms.slice(0, 40)) {
      const c = cache[metricKey(country, t)];
      if (c) fromCache[t] = c.m;
      else if (!asked.current.has(`${country}|${t}`)) need.push(t);
    }
    if (Object.keys(fromCache).length) setMetrics((p) => ({ ...fromCache, ...p }));
    if (!need.length) return;
    need.forEach((t) => asked.current.add(`${country}|${t}`));
    setPending((p) => new Set([...Array.from(p), ...need]));
    const ctrl = new AbortController();
    void measureMany(need.map((t) => ({ keyword: t, country })), ascAppId, (msg) => {
      setMetrics((p) => ({ ...p, [msg.keyword]: msg }));
      setPending((p) => { const n = new Set(p); n.delete(msg.keyword); return n; });
    }, ctrl.signal).catch(() => setPending(new Set()));
  }, [open, terms, country, ascAppId]);

  const rows: Row[] = useMemo(() => terms.map((t) => ({ term: t, m: metrics[t], loading: pending.has(t) }))
    .filter((r) => {
      if (!r.m || r.m.status !== 'ok') return !(popMin || diffMax || preset != null);
      if (popMin && r.m.popularity < 20) return false;
      if (diffMax && r.m.difficulty >= 75) return false;
      if (preset != null && (r.m.popularity < PRESETS[preset].min || r.m.popularity > PRESETS[preset].max)) return false;
      return true;
    }), [terms, metrics, pending, popMin, diffMax, preset]);

  const selectBest = () => {
    const ranked = rows.filter((r) => !tracked.has(r.term))
      .sort((a, b) => (b.m?.status === 'ok' ? keywordOpportunity(b.m.popularity, b.m.difficulty) : -1) - (a.m?.status === 'ok' ? keywordOpportunity(a.m.popularity, a.m.difficulty) : -1))
      .slice(0, 100).map((r) => r.term);
    setSel(new Set(ranked));
  };

  const addSelected = async () => {
    setAdding(true);
    await onAdd(Array.from(sel));
    setSel(new Set());
    setAdding(false);
  };

  if (!open) return null;
  const src = data?.sources[tab];
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[1px]" onClick={onClose} />
      <div className="absolute inset-y-0 right-0 w-full sm:w-[620px] bg-background border-l border-border shadow-2xl flex flex-col">
        <div className="flex items-center gap-3 px-5 py-4 border-b border-border">
          <div className="min-w-0">
            <p className="text-sm font-semibold">Suggestions · {flagEmoji(country)} {countryName(country)}</p>
            <p className="text-[11px] text-muted-foreground">Coche, filtre, puis ajoute tout en une fois. Les mots déjà suivis sont grisés.</p>
          </div>
          <button onClick={onClose} className="ml-auto text-muted-foreground hover:text-foreground" aria-label="Fermer"><X className="h-5 w-5" /></button>
        </div>

        <div className="flex gap-1 px-4 pt-3 overflow-x-auto scrollbar-macos border-b border-border/60">
          {ORDER.map((k) => {
            const n = data?.sources[k]?.terms.length ?? 0;
            return (
              <button key={k} onClick={() => setTab(k)}
                className={`shrink-0 px-2.5 h-8 text-[12px] border-b-2 -mb-px transition-colors ${tab === k ? 'border-primary text-foreground font-medium' : 'border-transparent text-muted-foreground hover:text-foreground'}`}>
                {SOURCE_LABEL[k]} <span className="tabular-nums text-muted-foreground">{loading && !data ? '…' : n}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 px-4 py-2.5 border-b border-border/40">
          <button onClick={() => setPopMin(!popMin)} className={`text-[11px] rounded-full border px-2.5 py-1 ${popMin ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground'}`}>Estimation ≥ 20</button>
          <button onClick={() => setDiffMax(!diffMax)} className={`text-[11px] rounded-full border px-2.5 py-1 ${diffMax ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground'}`}>Difficulté &lt; 75</button>
          {PRESETS.map((p, i) => (
            <button key={p.label} onClick={() => setPreset(preset === i ? null : i)} className={`text-[11px] rounded-full border px-2.5 py-1 ${preset === i ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground'}`}>{p.label}</button>
          ))}
        </div>

        {tab === 'autocomplétion' && src && src.terms.length > 0 && (
          <p className="mx-4 mt-2.5 flex items-start gap-1.5 text-[11px] text-muted-foreground"><Info className="h-3.5 w-3.5 shrink-0 mt-px" />Ce que l&apos;App Store propose quand on tape tes mots. Source non officielle d&apos;Apple.</p>
        )}

        <div className="flex-1 min-h-0 overflow-y-auto scrollbar-macos px-2 py-2">
          {loading && !data ? (
            <div className="space-y-2 p-2" aria-busy="true">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-7 rounded-md bg-muted/70 animate-pulse" />)}</div>
          ) : !src || src.terms.length === 0 ? (
            <div className="p-6 text-center">
              <p className="text-xs text-muted-foreground">{src?.note ?? 'Aucune suggestion.'}</p>
              {tab === 'ia' && (
                <Button size="sm" className="mt-3 h-8" onClick={() => onReload(true)} disabled={loading}>
                  {loading ? <RefreshCw className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 mr-1.5" />}Générer des idées
                </Button>
              )}
            </div>
          ) : (
            <table className="w-full text-[13px]">
              <thead>
                <tr className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  <th className="w-8" />
                  <th className="text-left font-medium py-1.5">Suggestion</th>
                  <th className="text-left font-medium"><span className="inline-flex items-center gap-1">Estimation <EstimateBadge /></span></th>
                  <th className="text-left font-medium">Difficulté</th>
                  <th className="text-right font-medium pr-2" title="Nombre d'apps qui sortent sur ce mot (200 au plus)">Apps</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const isTracked = tracked.has(r.term);
                  const on = sel.has(r.term);
                  return (
                    <tr key={r.term} className={`border-t border-border/30 ${isTracked ? 'opacity-50' : 'hover:bg-accent/30 cursor-pointer'}`}
                      onClick={() => { if (isTracked) return; const n = new Set(sel); if (on) n.delete(r.term); else n.add(r.term); setSel(n); }}>
                      <td className="py-1.5 pl-2">
                        {isTracked ? <Check className="h-3.5 w-3.5 text-emerald-600" />
                          : <span className={`flex h-4 w-4 items-center justify-center rounded border ${on ? 'bg-primary border-primary text-primary-foreground' : 'border-border'}`}>{on && <Check className="h-3 w-3" />}</span>}
                      </td>
                      <td className="py-1.5 pr-2"><span className="truncate">{r.term}</span>{isTracked && <span className="ml-1.5 text-[10px] text-muted-foreground">déjà suivi</span>}</td>
                      <td><MetricBar kind="estimate" value={r.m?.status === 'ok' ? r.m.popularity : null} loading={r.loading} /></td>
                      <td><MetricBar kind="difficulty" value={r.m?.status === 'ok' ? r.m.difficulty : null} loading={r.loading} /></td>
                      <td className="text-right pr-2 tabular-nums text-muted-foreground text-[12px]">{r.m?.status === 'ok' ? r.m.resultsCount : r.loading ? '' : ''}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {src && src.terms.length > 40 && <p className="px-3 py-2 text-[11px] text-muted-foreground">Les 40 premières sont mesurées ; les autres le seront quand tu les ajoutes.</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2 px-5 py-3 border-t border-border bg-card">
          <Button variant="outline" size="sm" className="h-9" onClick={selectBest} disabled={!rows.length}>Sélectionner les 100 meilleurs</Button>
          {sel.size > 0 && <button className="text-[11px] text-muted-foreground hover:underline" onClick={() => setSel(new Set())}>Tout décocher</button>}
          <Button size="sm" className="h-9 ml-auto" onClick={addSelected} disabled={!sel.size || adding}>
            {adding ? <RefreshCw className="h-4 w-4 mr-1.5 animate-spin" /> : <Plus className="h-4 w-4 mr-1.5" />}Ajouter la sélection ({sel.size})
          </Button>
        </div>
      </div>
    </div>
  );
}
