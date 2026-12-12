'use client';

// Optimiseur par pays (spécification « mots-cles.md », §2.5).
// Écran 1 : pays → langues à remplir (table d'indexation d'Apple).
// Écran 2 : mots retenus par pays (mesurés, présélectionnés, Rec).
// Écran 3 : proposition DÉTERMINISTE (components/keywords/engine.ts), couverture avant/après,
//           ajouts / retraits / gardés, justification, alertes en 3 niveaux. L'IA ne fait
//           que reformuler titre et sous-titre, à la demande, et on vérifie sa réponse.
// Écran 4 : publication sur App Store Connect, langue par langue, avec diff et validation
//           bloquante. Rien ne part sans un clic explicite.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { ASC_PROXY_URL } from '@/lib/asc-proxy-url';
import { Button } from '@/components/ui/button';
import { ArrowLeft, ArrowRight, Check, Copy, RefreshCw, Sparkles, Save, Wand2, AlertTriangle, AlertCircle, Info, Upload, Plus, Lock, Unlock, Search } from 'lucide-react';
import { useDashboard } from '@/lib/app-context';
import { LIMITS, localeLabel } from '@/lib/aso';
import { indexedLocalesFor, countryName, flagEmoji, storefrontsForLocale } from '@/lib/indexed-locales';
import { EmptyState, SkeletonBlock } from '@/components/dashboard/shell';
import { CountryPicker, LocaleFlags } from '@/components/keywords/country-picker';
import { MetricBar, EstimateBadge, RankCell, RecBars, CharCounter } from '@/components/keywords/metric-bar';
import { authHeaders, cachedLocalizations, cachedMetricsFor, fetchLocalizations, liveVersion, measureMany, relTime, VERSION_STATE_FR, type AscPayload } from '@/components/keywords/client';
import {
  buildProposal, contentWords, isFiller, preselect, recOf, splitTitle, valueOf, words,
  type Alert, type Candidate, type Fields, type LocaleMeta, type LocalePlan, type Metric, type Source,
} from '@/components/keywords/engine';

const db = supabase as unknown as { from: (t: string) => any };
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const STEPS = ['Pays', 'Mots retenus', 'Proposition', 'Publication'] as const;
const DRAFT_KEY = (asc: string) => `appolyn.optimiseur.v1:${asc}`;
// Instantané pris à chaque publication (App Radar) : de quoi annuler, langue par langue.
const SNAP_KEY = (asc: string) => `appolyn.optimiseur.instantanes.v1:${asc}`;
type Snap = { id: string; at: number; locale: string; before: Partial<Fields>; after: Partial<Fields>; undone?: boolean };
const readSnaps = (asc: string): Snap[] => { try { return JSON.parse(localStorage.getItem(SNAP_KEY(asc)) ?? '[]') as Snap[]; } catch { return []; } };
const writeSnaps = (asc: string, list: Snap[]) => { try { localStorage.setItem(SNAP_KEY(asc), JSON.stringify(list.slice(0, 40))); } catch { /* plein */ } };
const SOURCE_LABEL: Record<Source, string> = {
  suivi: 'suivi', titre: 'titre', 'sous-titre': 'sous-titre', 'mots-clés': 'mots-clés', autocomplétion: 'autocomplétion', concurrents: 'concurrents', manuel: 'ajouté',
};
const SOURCE_TONE: Record<Source, string> = {
  suivi: 'bg-primary/10 text-primary', titre: 'bg-teal-500/10 text-teal-700 dark:text-teal-300', 'sous-titre': 'bg-violet-500/10 text-violet-700 dark:text-violet-300',
  'mots-clés': 'bg-pink-500/10 text-pink-700 dark:text-pink-300', autocomplétion: 'bg-sky-500/10 text-sky-700 dark:text-sky-300', concurrents: 'bg-amber-500/10 text-amber-700 dark:text-amber-300', manuel: 'bg-muted text-muted-foreground',
};
// Une nouvelle version ne se crée que quand la précédente est en ligne.
const CAN_CREATE_VERSION = ['READY_FOR_SALE', 'READY_FOR_DISTRIBUTION'];

type Idea = { term: string; source: Source };
type Draft = {
  countries: string[]; selection: Record<string, boolean>; manual: Record<string, string[]>; ideas: Record<string, Idea[]>;
  overflow: Record<string, string>; locked: Record<string, Partial<Fields>>; at: number;
};
type PubState = { state: 'idle' | 'sending' | 'ok' | 'error'; error?: string };

const norm = (t: string) => t.trim().toLowerCase().replace(/\s+/g, ' ');

/** Rassemble les mots candidats d'un pays : fiche actuelle, mots suivis, idées, ajouts. */
function gatherCandidates(
  countries: string[], current: Record<string, LocaleMeta>, tracked: { keyword: string; country_code: string }[],
  manual: Record<string, string[]>, ideas: Record<string, Idea[]>, compWords: Set<string>,
): Candidate[] {
  const out: Candidate[] = [];
  for (const c of countries) {
    const locale = indexedLocalesFor(c).primary;
    const f = current[locale];
    const map = new Map<string, Candidate>();
    const add = (raw: string, src: Source, brand = false) => {
      const term = norm(raw);
      if (term.length < 2 || term.length > 60) return;
      let cand = map.get(term);
      if (!cand) { cand = { id: `${c}|${term}`, term, country: c, locale, sources: [], selected: false }; map.set(term, cand); }
      if (!cand.sources.includes(src)) cand.sources.push(src);
      if (brand) cand.brand = true;
    };
    if (f) {
      const { brand, rest } = splitTitle(f.title);
      if (brand.trim()) add(brand, 'titre', true);
      if (rest.trim()) add(rest, 'titre');
      if (f.subtitle.trim()) add(f.subtitle, 'sous-titre');
      for (const t of f.keywords.split(',')) if (t.trim()) add(t, 'mots-clés');
    }
    for (const s of tracked) if (s.country_code === c) add(s.keyword, 'suivi');
    for (const i of ideas[c] ?? []) add(i.term, i.source);
    for (const t of manual[c] ?? []) add(t, 'manuel');
    const brandWords = new Set(Array.from(map.values()).filter((x) => x.brand).flatMap((x) => words(x.term)));
    for (const cand of Array.from(map.values())) {
      if (!cand.brand) {
        const hit = contentWords(cand.term).find((w) => compWords.has(w) && !brandWords.has(w));
        if (hit) cand.competitor = hit;
      }
      out.push(cand);
    }
  }
  return out;
}

const fieldsEqual = (a: Fields, b: Fields) => a.title === b.title && a.subtitle === b.subtitle && a.keywords === b.keywords;
const changedFields = (p: LocalePlan): (keyof Fields)[] => (['title', 'subtitle', 'keywords'] as const).filter((k) => p.before[k] !== p.after[k]);
const FIELD_FR: Record<keyof Fields, string> = { title: 'Titre', subtitle: 'Sous-titre', keywords: 'Mots-clés' };
const MAX: Record<keyof Fields, number> = { title: LIMITS.title, subtitle: LIMITS.subtitle, keywords: LIMITS.keywords };

function AlertList({ alerts, compact }: { alerts: Alert[]; compact?: boolean }) {
  if (!alerts.length) return null;
  const order = { error: 0, warning: 1, info: 2 } as const;
  const sorted = [...alerts].sort((a, b) => order[a.level] - order[b.level]);
  return (
    <ul className={`space-y-1 ${compact ? '' : 'mt-3'}`}>
      {sorted.map((a, i) => (
        <li key={i} className={`flex items-start gap-1.5 text-[12px] leading-snug ${a.level === 'error' ? 'text-rose-600' : a.level === 'warning' ? 'text-amber-700 dark:text-amber-400' : 'text-muted-foreground'}`}>
          {a.level === 'error' ? <AlertCircle className="h-3.5 w-3.5 mt-px shrink-0" /> : a.level === 'warning' ? <AlertTriangle className="h-3.5 w-3.5 mt-px shrink-0" /> : <Info className="h-3.5 w-3.5 mt-px shrink-0" />}
          <span>{a.text}</span>
        </li>
      ))}
    </ul>
  );
}

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" title="Copier" onClick={() => { void navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1200); }); }}
      className="shrink-0 rounded-md p-1 text-muted-foreground hover:text-foreground hover:bg-accent transition-colors">
      {done ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  );
}

export default function OptimiserPage() {
  const { selectedApp, apps, loadingApps } = useDashboard();
  const appId = selectedApp?.id;
  const ascAppId = selectedApp?.asc_app_id ?? null;

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [countries, setCountries] = useState<string[]>([]);
  const [asc, setAsc] = useState<AscPayload | null>(null);
  const [ascError, setAscError] = useState('');
  const [reloading, setReloading] = useState(false);
  const [tracked, setTracked] = useState<{ keyword: string; country_code: string }[] | null>(null);
  const [compNames, setCompNames] = useState<string[]>([]);
  const [selection, setSelection] = useState<Record<string, boolean>>({});
  const [preset, setPreset] = useState<Set<string>>(new Set());
  const [manual, setManual] = useState<Record<string, string[]>>({});
  const [ideas, setIdeas] = useState<Record<string, Idea[]>>({});
  const [ideasLoading, setIdeasLoading] = useState<string | null>(null);
  const [ideasNote, setIdeasNote] = useState<Record<string, string>>({});
  const [metrics, setMetrics] = useState<Record<string, Metric>>({});
  const [pending, setPending] = useState<Set<string>>(new Set());
  const [overflow, setOverflow] = useState<Record<string, string>>({});
  const [locked, setLocked] = useState<Record<string, Partial<Fields>>>({});
  const [tab, setTab] = useState('');
  const [addText, setAddText] = useState('');
  const [draftMsg, setDraftMsg] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiMsg, setAiMsg] = useState('');
  const [include, setInclude] = useState<Record<string, boolean>>({});
  const [warnOk, setWarnOk] = useState(false);
  const [pub, setPub] = useState<Record<string, PubState>>({});
  const [needVersion, setNeedVersion] = useState(false);
  const [confirmVersion, setConfirmVersion] = useState(false);
  const [live, setLive] = useState<{ version?: string; releaseDate?: string } | null>(null);
  const [snaps, setSnaps] = useState<Snap[]>([]);
  const [confirmUndo, setConfirmUndo] = useState<string | null>(null);
  const [undoState, setUndoState] = useState<Record<string, PubState>>({});
  const requested = useRef<Set<string>>(new Set());
  const initDone = useRef(false);

  // ── Chargement (lecture seule) ────────────────────────────────────────────
  useEffect(() => {
    if (!ascAppId) return;
    const c = cachedLocalizations(ascAppId);
    if (c) setAsc(c);
    let cancelled = false;
    fetchLocalizations(ascAppId).then((p) => { if (!cancelled) { setAsc(p); setAscError(''); } })
      .catch((e: Error) => { if (!cancelled && !c) setAscError(e.message); });
    liveVersion(ascAppId, 'us').then((v) => { if (!cancelled) setLive(v); });
    setSnaps(readSnaps(ascAppId));
    return () => { cancelled = true; };
  }, [ascAppId]);

  useEffect(() => {
    if (!appId) return;
    let cancelled = false;
    (async () => {
      const [kw, comp] = await Promise.all([
        supabase.from('keyword_searches').select('keyword,country_code').eq('app_id', appId).limit(500),
        db.from('competitors').select('name').eq('app_id', appId).limit(100),
      ]);
      if (cancelled) return;
      setTracked((kw.data ?? []) as { keyword: string; country_code: string }[]);
      setCompNames(((comp.data ?? []) as { name: string | null }[]).map((x) => x.name ?? '').filter(Boolean));
    })();
    return () => { cancelled = true; };
  }, [appId]);

  // Paramètres d'URL (depuis Mots-clés) ou brouillon enregistré.
  useEffect(() => {
    if (initDone.current || !ascAppId || tracked === null) return;
    initDone.current = true;
    const sp = new URLSearchParams(window.location.search);
    const pays = (sp.get('pays') ?? '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
    const mots = (sp.get('mots') ?? '').split('|').filter(Boolean);
    if (mots.length) {
      // Mots cochés dans Mots-clés : présélectionnés (ce sont des mots suivis).
      setPreset(new Set(mots.map((m) => { const i = m.indexOf(':'); return `${m.slice(0, i).toLowerCase()}|${norm(m.slice(i + 1))}`; })));
    }
    if (pays.length) { setCountries(pays); return; }
    try {
      const raw = localStorage.getItem(DRAFT_KEY(ascAppId));
      if (raw) {
        const d = JSON.parse(raw) as Draft;
        setCountries(d.countries ?? []); setSelection(d.selection ?? {}); setManual(d.manual ?? {}); setIdeas(d.ideas ?? {}); setOverflow(d.overflow ?? {}); setLocked(d.locked ?? {});
        setDraftMsg(`Brouillon du ${new Date(d.at).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} repris.`);
        return;
      }
    } catch { /* brouillon illisible : on repart de zéro */ }
    const counts: Record<string, number> = {};
    for (const s of tracked) counts[s.country_code] = (counts[s.country_code] ?? 0) + 1;
    const top = Object.keys(counts).sort((a, b) => counts[b] - counts[a]).slice(0, 3);
    setCountries(top.length ? top : ['us']);
  }, [ascAppId, tracked]);

  useEffect(() => { if (!countries.includes(tab)) setTab(countries[0] ?? ''); }, [countries, tab]);

  // ── Dérivés ───────────────────────────────────────────────────────────────
  const current = useMemo(() => {
    const out: Record<string, LocaleMeta> = {};
    for (const l of asc?.localizations ?? []) out[l.locale] = { locale: l.locale, title: l.title ?? '', subtitle: l.subtitle ?? '', keywords: l.keywords ?? '', description: l.description, promotionalText: l.promotionalText };
    return out;
  }, [asc]);
  const appLocales = useMemo(() => new Set(Object.keys(current)), [current]);
  const trackedCounts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const s of tracked ?? []) c[s.country_code] = (c[s.country_code] ?? 0) + 1;
    return c;
  }, [tracked]);

  const compWords = useMemo(() => {
    const s = new Set<string>();
    for (const n of compNames) {
      const head = n.split(/\s[-–—:|]\s|:\s|\s\|\s/)[0];
      for (const w of words(head)) if (w.length >= 3 && !isFiller(w)) s.add(w);
    }
    return s;
  }, [compNames]);

  const rawCandidates = useMemo(
    () => gatherCandidates(countries, current, tracked ?? [], manual, ideas, compWords),
    [countries, current, tracked, manual, ideas, compWords],
  );
  const candidates = useMemo(() => rawCandidates.map((c) => {
    const m = metrics[c.id];
    const withM: Candidate = { ...c, metric: m };
    const fromCurrentPhrase = c.sources.includes('titre') || c.sources.includes('sous-titre');
    const def = preset.has(c.id) ? true : fromCurrentPhrase && !c.competitor ? true : preselect(withM);
    const sel = selection[c.id];
    return { ...withM, selected: sel ?? def, excluded: sel === false };
  }), [rawCandidates, metrics, selection, preset]);

  // Mesure de ce qui ne l'est pas encore : UN appel groupé, résultats au fil de l'eau.
  // Le cache local d'abord (lu une fois), puis le serveur pour le reste.
  useEffect(() => {
    if (step < 2) return;
    const fresh = rawCandidates.filter((c) => !requested.current.has(c.id));
    if (!fresh.length) return;
    const cache = cachedMetricsFor(fresh.map((c) => ({ country: c.country, term: c.term })), ascAppId);
    const hits: Record<string, Metric> = {};
    for (const c of fresh) { const h = cache[`${c.country}|${c.term}`]; if (h) { hits[c.id] = h.m; requested.current.add(c.id); } }
    if (Object.keys(hits).length) setMetrics((p) => ({ ...hits, ...p }));
    const todo = fresh.filter((c) => !hits[c.id]);
    if (!todo.length) return;
    for (const c of todo) requested.current.add(c.id);
    setPending((p) => new Set([...Array.from(p), ...todo.map((c) => c.id)]));
    const chunks: Candidate[][] = [];
    for (let i = 0; i < todo.length; i += 100) chunks.push(todo.slice(i, i + 100));
    (async () => {
      for (const chunk of chunks) {
        try {
          await measureMany(chunk.map((c) => ({ keyword: c.term, country: c.country, id: c.id })), ascAppId, (msg) => {
            const id = `${msg.country}|${norm(msg.keyword)}`;
            if (msg.status === 'ok') setMetrics((p) => ({ ...p, [id]: msg }));
            setPending((p) => { const n = new Set(p); n.delete(id); return n; });
          });
        } catch {
          setPending((p) => { const n = new Set(p); for (const c of chunk) n.delete(c.id); return n; });
        }
      }
    })();
  }, [step, rawCandidates, ascAppId]);

  const proposal = useMemo(() => {
    if (step < 3 || !countries.length) return null;
    return buildProposal({ countries, current, candidates, competitorBrands: Array.from(compWords), overflow, locked });
  }, [step, countries, current, candidates, compWords, overflow, locked]);

  const plans = useMemo(() => (proposal ? Object.values(proposal.plans) : []), [proposal]);
  const activePlans = plans.filter((p) => p.role !== 'fixed' && p.exists);
  const changedPlans = activePlans.filter((p) => !fieldsEqual(p.before, p.after));
  const overflowOptions = plans.filter((p) => p.exists && p.primaryFor.length === 0 && p.secondaryFor.length > 0);

  useEffect(() => {
    // Par défaut on publie toutes les langues changées sans erreur bloquante.
    setInclude((prev) => {
      const n: Record<string, boolean> = {};
      for (const p of changedPlans) n[p.locale] = prev[p.locale] ?? !p.alerts.some((a) => a.level === 'error');
      return n;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [changedPlans.map((p) => `${p.locale}:${p.alerts.filter((a) => a.level === 'error').length}`).join(',')]);

  // ── Actions ───────────────────────────────────────────────────────────────
  const toggle = (c: Candidate) => setSelection((p) => ({ ...p, [c.id]: !c.selected }));

  const addManual = () => {
    const terms = addText.split(/[,\n]/).map(norm).filter((t) => t.length >= 2);
    if (!terms.length || !tab) return;
    setManual((p) => ({ ...p, [tab]: Array.from(new Set([...(p[tab] ?? []), ...terms])) }));
    setSelection((p) => { const n = { ...p }; for (const t of terms) n[`${tab}|${t}`] = true; return n; });
    setAddText('');
  };

  const findIdeas = async (country: string) => {
    if (!appId || !ascAppId) return;
    setIdeasLoading(country);
    try {
      const seeds = candidates.filter((c) => c.country === country && c.selected && !c.brand).sort((a, b) => valueOf(b) - valueOf(a)).slice(0, 3).map((c) => c.term);
      const r = await fetch('/api/keywords/suggestions', { method: 'POST', headers: await authHeaders(), body: JSON.stringify({ appId, ascAppId, country, seeds, withAI: false }) });
      const j = await r.json() as { sources?: Record<string, { terms: string[]; note?: string }>; competitorBrands?: string[]; error?: string };
      if (j.error || !j.sources) { setIdeasNote((p) => ({ ...p, [country]: j.error ?? 'Aucune idée trouvée.' })); return; }
      const list: Idea[] = [
        ...(j.sources['autocomplétion']?.terms ?? []).slice(0, 15).map((t) => ({ term: t, source: 'autocomplétion' as Source })),
        ...(j.sources.concurrents?.terms ?? []).slice(0, 15).map((t) => ({ term: t, source: 'concurrents' as Source })),
      ];
      setIdeas((p) => ({ ...p, [country]: list }));
      const notes = [j.sources['autocomplétion']?.note, list.length ? `${list.length} idées ajoutées, mesurées puis présélectionnées si elles valent le coup.` : 'Aucune idée nouvelle.'].filter(Boolean);
      setIdeasNote((p) => ({ ...p, [country]: notes.join(' ') }));
      if (j.competitorBrands?.length) setCompNames((p) => Array.from(new Set([...p, ...j.competitorBrands!])));
    } catch { setIdeasNote((p) => ({ ...p, [country]: 'Les suggestions n’ont pas répondu. Réessaie.' })); }
    finally { setIdeasLoading(null); }
  };

  const saveDraft = () => {
    if (!ascAppId) return;
    const d: Draft = { countries, selection, manual, ideas, overflow, locked, at: Date.now() };
    try { localStorage.setItem(DRAFT_KEY(ascAppId), JSON.stringify(d)); setDraftMsg('Brouillon enregistré sur cet appareil.'); } catch { setDraftMsg('Brouillon impossible à enregistrer (stockage plein).'); }
  };
  const resetAll = () => {
    if (ascAppId) localStorage.removeItem(DRAFT_KEY(ascAppId));
    setSelection({}); setManual({}); setIdeas({}); setOverflow({}); setLocked({}); setDraftMsg('');
  };

  const editField = (locale: string, k: keyof Fields, v: string) => setLocked((p) => ({ ...p, [locale]: { ...(p[locale] ?? {}), [k]: v } }));
  const unlock = (locale: string, k: keyof Fields) => setLocked((p) => { const n = { ...p, [locale]: { ...(p[locale] ?? {}) } }; delete n[locale][k]; return n; });

  const formulate = async () => {
    setAiBusy(true); setAiMsg('');
    const out: string[] = [];
    for (const p of activePlans.filter((x) => x.role === 'primary')) {
      try {
        const r = await fetch('/api/keywords/formuler', { method: 'POST', headers: await authHeaders(), body: JSON.stringify({ locale: p.locale, brand: splitTitle(p.after.title).brand, title: p.after.title, subtitle: p.after.subtitle }) });
        const j = await r.json() as { title?: string; subtitle?: string; kept?: boolean; reason?: string; error?: string };
        if (j.error) { out.push(`${p.locale} : ${j.error}`); continue; }
        if (j.kept) { out.push(`${p.locale} : gardé tel quel (${j.reason})`); continue; }
        if (j.title && j.subtitle != null) {
          setLocked((prev) => ({ ...prev, [p.locale]: { ...(prev[p.locale] ?? {}), title: j.title!, subtitle: j.subtitle! } }));
          out.push(`${p.locale} : reformulé`);
        }
      } catch { out.push(`${p.locale} : pas de réponse`); }
    }
    setAiMsg(out.join(' · '));
    setAiBusy(false);
  };

  const reloadAsc = async () => {
    if (!ascAppId) return;
    setReloading(true);
    try { setAsc(await fetchLocalizations(ascAppId)); setAscError(''); } catch (e) { setAscError((e as Error).message); }
    setReloading(false);
  };

  /** Envoie des champs d'UNE langue à App Store Connect. Jamais de création de version implicite. */
  const sendFields = useCallback(async (locale: string, fields: Partial<Fields>): Promise<{ r: 'ok' | 'error' | 'locked'; error?: string }> => {
    if (!ascAppId) return { r: 'error', error: 'App non reliée.' };
    try {
      const res0 = await fetch(`${ASC_PROXY_URL}?action=publish-localizations`, {
        method: 'POST', headers: { ...(await authHeaders()), apikey: SUPABASE_ANON_KEY },
        body: JSON.stringify({ appId: ascAppId, localizations: [{ locale, ...fields }] }),
      });
      const j = await res0.json() as { editable?: boolean; results?: { locale: string; ok: boolean; error?: string }[]; error?: string };
      if (res0.status === 409 || j.editable === false) return { r: 'locked', error: 'Aucune version modifiable sur App Store Connect.' };
      const res = j.results?.find((x) => x.locale === locale);
      if (j.error || !res?.ok) return { r: 'error', error: j.error ?? res?.error ?? 'Échec de la publication.' };
      return { r: 'ok' };
    } catch {
      return { r: 'error', error: 'Erreur réseau.' };
    }
  }, [ascAppId]);

  /** Publie UNE langue (seulement les champs qui changent) et garde un instantané de l'avant. */
  const publishLocale = useCallback(async (p: LocalePlan): Promise<'ok' | 'error' | 'locked'> => {
    if (!ascAppId) return 'error';
    setPub((s) => ({ ...s, [p.locale]: { state: 'sending' } }));
    const keys = changedFields(p);
    const before: Partial<Fields> = {}; const after: Partial<Fields> = {};
    for (const k of keys) { before[k] = p.before[k]; after[k] = p.after[k]; }
    const out = await sendFields(p.locale, after);
    if (out.r === 'ok') {
      const list = [{ id: `${Date.now()}-${p.locale}`, at: Date.now(), locale: p.locale, before, after }, ...readSnaps(ascAppId)];
      writeSnaps(ascAppId, list); setSnaps(list);
      setPub((s) => ({ ...s, [p.locale]: { state: 'ok' } }));
    } else {
      setPub((s) => ({ ...s, [p.locale]: { state: 'error', error: out.error } }));
    }
    return out.r;
  }, [ascAppId, sendFields]);

  /** Annulation : republie les valeurs de l'instantané (l'avant), après confirmation. */
  const undoSnap = async (snap: Snap) => {
    if (!ascAppId) return;
    setConfirmUndo(null);
    setUndoState((s) => ({ ...s, [snap.id]: { state: 'sending' } }));
    const out = await sendFields(snap.locale, snap.before);
    if (out.r === 'ok') {
      const list = readSnaps(ascAppId).map((x) => (x.id === snap.id ? { ...x, undone: true } : x));
      writeSnaps(ascAppId, list); setSnaps(list);
      setUndoState((s) => ({ ...s, [snap.id]: { state: 'ok' } }));
      void reloadAsc();
    } else setUndoState((s) => ({ ...s, [snap.id]: { state: 'error', error: out.error } }));
  };

  const toPublish = changedPlans.filter((p) => include[p.locale] && !p.alerts.some((a) => a.level === 'error'));
  const warningsCount = toPublish.reduce((s, p) => s + p.alerts.filter((a) => a.level === 'warning').length, 0);
  const publishing = Object.values(pub).some((x) => x.state === 'sending');

  const publishAll = async (list: LocalePlan[]) => {
    for (const p of list) {
      const r = await publishLocale(p);
      if (r === 'locked') { setNeedVersion(true); break; }
    }
    void reloadAsc();
  };

  const createVersionThenPublish = async () => {
    if (!ascAppId) return;
    setConfirmVersion(false);
    const r = await fetch(`${ASC_PROXY_URL}?action=create-version`, { method: 'POST', headers: { ...(await authHeaders()), apikey: SUPABASE_ANON_KEY }, body: JSON.stringify({ appId: ascAppId }) });
    const j = await r.json() as { error?: string };
    if (j.error) { setAscError(`Nouvelle version impossible : ${j.error}`); return; }
    setNeedVersion(false);
    await reloadAsc();
    await publishAll(toPublish);
  };

  // ── Rendu ─────────────────────────────────────────────────────────────────
  if (!loadingApps && apps.length === 0) {
    return <div className="p-4 md:p-8"><EmptyState icon={Wand2} title="Ajoute d'abord une app" description="L'optimiseur travaille sur les fiches App Store de ton app." action={<Link href="/app" className="text-sm text-primary hover:underline">Aller à l&apos;accueil →</Link>} /></div>;
  }
  if (selectedApp && !ascAppId) {
    return <div className="p-4 md:p-8"><EmptyState icon={Wand2} title="Relie ton app à App Store Connect" description="L'optimiseur lit tes fiches actuelles sur App Store Connect pour proposer mieux. Relie ton compte dans les réglages." action={<Link href="/app/settings" className="text-sm text-primary hover:underline">Réglages →</Link>} /></div>;
  }

  const stepper = (
    <ol className="flex items-center gap-1.5 flex-wrap mb-5">
      {STEPS.map((s, i) => {
        const n = (i + 1) as 1 | 2 | 3 | 4;
        const done = n < step; const on = n === step;
        return (
          <li key={s} className="flex items-center gap-1.5">
            <button type="button" disabled={n > step} onClick={() => setStep(n)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium transition-colors ${on ? 'bg-primary text-primary-foreground' : done ? 'bg-primary/10 text-primary hover:bg-primary/15' : 'bg-muted text-muted-foreground'}`}>
              <span className="tabular-nums">{done ? <Check className="h-3 w-3" /> : n}</span>{s}
            </button>
            {i < STEPS.length - 1 && <span className="h-px w-4 bg-border" />}
          </li>
        );
      })}
    </ol>
  );

  const loadingBase = !asc && !ascError;

  return (
    <div className="p-4 md:p-8">
      <div className="flex items-end justify-between gap-4 flex-wrap mb-4">
        <div className="min-w-0">
          <Link href="/app/keywords" className="inline-flex items-center gap-1 text-[12px] text-muted-foreground hover:text-foreground mb-1"><ArrowLeft className="h-3.5 w-3.5" />Mots-clés</Link>
          <h1 className="text-2xl font-semibold tracking-tight">Optimiser par pays</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Tu choisis tes pays, Appolyn remplit les bonnes langues : chaque vitrine de l’App Store lit plusieurs langues, un mot placé une fois y compte partout. Calcul déterministe, l’IA ne fait que reformuler si tu le demandes.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {draftMsg && <span className="text-[11px] text-muted-foreground">{draftMsg}</span>}
          <Button variant="ghost" size="sm" className="h-9" onClick={resetAll}>Repartir de zéro</Button>
          <Button variant="outline" size="sm" className="h-9" onClick={saveDraft}><Save className="h-4 w-4 mr-1.5" />Enregistrer le brouillon</Button>
        </div>
      </div>

      {stepper}

      {ascError && !asc && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 text-sm text-rose-700 mb-4">Impossible de lire tes fiches sur App Store Connect : {ascError}</div>
      )}

      {loadingBase ? (
        <div className="space-y-3"><SkeletonBlock className="h-24" /><SkeletonBlock className="h-64" /></div>
      ) : step === 1 ? (
        /* ── Écran 1 : pays ─────────────────────────────────────────────── */
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] gap-4">
          <div className="rounded-xl border border-border/50 bg-card p-4">
            <p className="text-sm font-medium mb-3">Tes pays cibles</p>
            <CountryPicker selected={countries} onChange={setCountries} trackedCounts={trackedCounts} appLocales={appLocales} />
          </div>
          <div className="rounded-xl border border-border/50 bg-card p-4 min-w-0">
            {(() => {
              const locs = Array.from(new Set(countries.flatMap((c) => indexedLocalesFor(c).all)));
              const primaries = Array.from(new Set(countries.map((c) => indexedLocalesFor(c).primary)));
              const missing = primaries.filter((l) => !appLocales.has(l));
              const shared = locs.map((l) => ({ l, cs: countries.filter((c) => indexedLocalesFor(c).all.includes(l)) })).filter((x) => x.cs.length > 1);
              return (
                <>
                  <p className="text-sm font-medium">{countries.length} pays → {primaries.filter((l) => appLocales.has(l)).length} langue{primaries.length > 1 ? 's' : ''} à optimiser, {locs.length} langues lues</p>
                  <p className="text-[12px] text-muted-foreground mt-1">La langue principale de chaque pays (en couleur) est réécrite. Les autres langues lues par la vitrine servent de réserve : tu peux en utiliser une à l’écran 3.</p>
                  <div className="mt-4 space-y-2.5">
                    {countries.length === 0 && <p className="text-sm text-muted-foreground">Choisis au moins un pays à gauche.</p>}
                    {countries.map((c) => (
                      <div key={c} className="flex items-start gap-3 rounded-lg border border-border/40 px-3 py-2">
                        <span className="text-lg leading-none mt-0.5">{flagEmoji(c)}</span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-medium">{countryName(c)} <span className="text-muted-foreground font-normal">· {trackedCounts[c] ?? 0} mot{(trackedCounts[c] ?? 0) > 1 ? 's' : ''} suivi{(trackedCounts[c] ?? 0) > 1 ? 's' : ''}</span></p>
                          <div className="mt-1"><LocaleFlags country={c} appLocales={appLocales} /></div>
                        </div>
                      </div>
                    ))}
                  </div>
                  {(shared.length > 0 || missing.length > 0) && (
                    <ul className="mt-4 space-y-1">
                      {shared.slice(0, 6).map((x) => (
                        <li key={x.l} className="flex items-start gap-1.5 text-[12px] text-muted-foreground"><Info className="h-3.5 w-3.5 mt-px shrink-0" />
                          <span>{x.l} ({localeLabel(x.l)}) est lue en {x.cs.map(countryName).join(', ')} : un mot placé là compte dans ces {x.cs.length} pays, on ne le répète pas ailleurs.</span></li>
                      ))}
                      {missing.map((l) => (
                        <li key={l} className="flex items-start gap-1.5 text-[12px] text-amber-700 dark:text-amber-400"><AlertTriangle className="h-3.5 w-3.5 mt-px shrink-0" />
                          <span>{l} ({localeLabel(l)}) n’existe pas dans ton app : rien n’est créé ici. Crée-la d’abord dans <Link href="/app/localization" className="underline">Localisation</Link>.</span></li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-5 flex justify-end">
                    <Button disabled={!countries.length} onClick={() => setStep(2)}>Choisir les mots<ArrowRight className="h-4 w-4 ml-1.5" /></Button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      ) : step === 2 ? (
        /* ── Écran 2 : mots retenus ─────────────────────────────────────── */
        <div className="space-y-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            {countries.map((c) => {
              const n = candidates.filter((x) => x.country === c && x.selected).length;
              return (
                <button key={c} type="button" onClick={() => setTab(c)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 h-9 text-[13px] transition-colors ${tab === c ? 'border-primary/40 bg-primary/5 text-foreground' : 'border-border/50 bg-card text-muted-foreground hover:text-foreground'}`}>
                  <span>{flagEmoji(c)}</span>{countryName(c)}<span className="text-[11px] tabular-nums text-muted-foreground">{n}</span>
                </button>
              );
            })}
          </div>
          {tab && (() => {
            const rows = candidates.filter((c) => c.country === tab).sort((a, b) => Number(b.selected) - Number(a.selected) || valueOf(b) - valueOf(a));
            const sel = rows.filter((c) => c.selected);
            const est = sel.reduce((s, c) => s + (c.metric?.status === 'ok' ? c.metric.popularity : 0), 0);
            const waiting = rows.filter((c) => pending.has(c.id)).length;
            const il = indexedLocalesFor(tab);
            return (
              <div className="rounded-xl border border-border/50 bg-card">
                <div className="flex items-center gap-3 flex-wrap px-4 py-3 border-b border-border/40">
                  <div className="min-w-[220px] flex-1">
                    <p className="text-sm font-medium">{sel.length} mot{sel.length > 1 ? 's' : ''} retenu{sel.length > 1 ? 's' : ''} · estimation cumulée {est}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">Ils vivront dans {il.primary} ({localeLabel(il.primary)}){appLocales.has(il.primary) ? '' : ', qui n’existe pas encore dans ton app'}. {waiting ? `Mesure en cours : ${waiting}…` : 'Présélection : estimation ≥ 20, difficulté < 75, Rec ≥ 2, ta marque, tes mots du top 10.'}</p>
                  </div>
                  <Button size="sm" variant="outline" className="h-9" disabled={ideasLoading === tab} onClick={() => findIdeas(tab)}>
                    {ideasLoading === tab ? <RefreshCw className="h-4 w-4 mr-1.5 animate-spin" /> : <Sparkles className="h-4 w-4 mr-1.5 text-primary" />}Chercher des idées
                  </Button>
                </div>
                {ideasNote[tab] && <p className="px-4 pt-2 text-[11px] text-muted-foreground">{ideasNote[tab]}</p>}
                <form onSubmit={(e) => { e.preventDefault(); addManual(); }} className="flex gap-2 px-4 py-3">
                  <div className="relative flex-1 min-w-0">
                    <Plus className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <input value={addText} onChange={(e) => setAddText(e.target.value)} placeholder="Ajouter des mots (séparés par des virgules)"
                      className="w-full rounded-lg border border-border/60 bg-background pl-9 pr-3 h-9 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20" />
                  </div>
                  <Button type="submit" size="sm" className="h-9" disabled={!addText.trim()}>Ajouter</Button>
                </form>
                <div className="overflow-x-auto scrollbar-macos">
                  <div className="min-w-[700px]">
                    <div className="grid items-center gap-3 px-4 py-2 border-y border-border/40 text-[11px] font-medium text-muted-foreground uppercase tracking-wide" style={{ gridTemplateColumns: '24px minmax(150px,1.6fr) 124px 104px 112px 90px' }}>
                      <span /><span>Mot</span><span className="inline-flex items-center gap-1">Estimation <EstimateBadge /></span><span>Difficulté</span><span>Position</span><span>Rec</span>
                    </div>
                    {rows.map((c) => {
                      const rec = recOf(c);
                      const loading = pending.has(c.id) && !c.metric;
                      return (
                        <div key={c.id} onClick={() => toggle(c)} className={`grid items-center gap-3 px-4 py-2 border-b border-border/30 cursor-pointer transition-colors ${c.selected ? 'bg-primary/[0.03]' : 'opacity-70 hover:opacity-100'} hover:bg-accent/30`} style={{ gridTemplateColumns: '24px minmax(150px,1.6fr) 124px 104px 112px 90px' }}>
                          <span className={`flex h-4 w-4 items-center justify-center rounded border ${c.selected ? 'bg-primary border-primary text-primary-foreground' : 'border-border'}`}>{c.selected && <Check className="h-3 w-3" />}</span>
                          <div className="min-w-0">
                            <p className="text-[13px] font-medium truncate" title={c.term}>{c.term}{c.brand && <span className="ml-1.5 text-[10px] font-normal text-primary">ta marque</span>}{c.competitor && <span className="ml-1.5 text-[10px] font-normal text-rose-600">marque concurrente</span>}</p>
                            <div className="flex flex-wrap gap-1 mt-0.5">{c.sources.map((s) => <span key={s} className={`rounded px-1 py-px text-[10px] ${SOURCE_TONE[s]}`}>{SOURCE_LABEL[s]}</span>)}</div>
                          </div>
                          <MetricBar kind="estimate" value={c.metric?.status === 'ok' ? c.metric.popularity : undefined} loading={loading} />
                          <MetricBar kind="difficulty" value={c.metric?.status === 'ok' ? c.metric.difficulty : undefined} loading={loading} />
                          <span className="justify-self-start"><RankCell rank={c.metric?.rank} measured={c.metric?.status === 'ok'} loading={loading} depth={200} /></span>
                          <RecBars bars={rec.bars} reason={rec.reason} />
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}
          <div className="flex justify-between gap-2">
            <Button variant="ghost" onClick={() => setStep(1)}><ArrowLeft className="h-4 w-4 mr-1.5" />Pays</Button>
            <Button onClick={() => setStep(3)} disabled={!candidates.some((c) => c.selected)}>Voir la proposition<ArrowRight className="h-4 w-4 ml-1.5" /></Button>
          </div>
        </div>
      ) : step === 3 && proposal ? (
        /* ── Écran 3 : proposition ──────────────────────────────────────── */
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-[minmax(0,280px)_minmax(0,1fr)] gap-3">
            <div className="rounded-xl border border-border/50 bg-card p-4">
              <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">Couverture des mots retenus</p>
              <p className="mt-2 text-3xl font-semibold tabular-nums">{proposal.global.before.pct}<span className="text-base text-muted-foreground"> %</span> <span className="text-muted-foreground text-xl">→</span> <span className={proposal.global.after.pct >= proposal.global.before.pct ? 'text-emerald-600' : 'text-rose-600'}>{proposal.global.after.pct}<span className="text-base"> %</span></span></p>
              <p className="text-[12px] text-muted-foreground mt-1">{proposal.global.after.full} mots complets sur {proposal.global.after.total} (avant : {proposal.global.before.full}). Pondéré par l’estimation : un mot recherché compte plus.</p>
            </div>
            <div className="rounded-xl border border-border/50 bg-card p-4 min-w-0">
              <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide mb-2">Par pays</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                {proposal.countries.map((c) => {
                  const bc = proposal.byCountry[c];
                  return (
                    <div key={c} className="flex items-center gap-2 rounded-lg bg-muted/40 px-3 py-2 min-w-0">
                      <span className="text-base leading-none">{flagEmoji(c)}</span>
                      <span className="text-[13px] truncate flex-1 min-w-0">{countryName(c)}</span>
                      <span className="text-[13px] tabular-nums shrink-0">{bc.before.pct} → <span className={bc.after.pct >= bc.before.pct ? 'text-emerald-600 font-medium' : 'text-rose-600 font-medium'}>{bc.after.pct} %</span></span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Button size="sm" variant="outline" className="h-9" onClick={() => setLocked({})} disabled={!Object.keys(locked).length}><RefreshCw className="h-4 w-4 mr-1.5" />Régénérer</Button>
            <Button size="sm" variant="outline" className="h-9" onClick={formulate} disabled={aiBusy || !activePlans.length}>
              {aiBusy ? <RefreshCw className="h-4 w-4 mr-1.5 animate-spin" /> : <Sparkles className="h-4 w-4 mr-1.5 text-primary" />}Formuler avec l’IA
            </Button>
            {aiMsg && <span className="text-[11px] text-muted-foreground">{aiMsg}</span>}
            <Button className="h-9 ml-auto" size="sm" onClick={() => setStep(4)} disabled={!changedPlans.length}>Vérifier et publier ({changedPlans.length})<ArrowRight className="h-4 w-4 ml-1.5" /></Button>
          </div>

          {activePlans.length === 0 && (
            <EmptyState icon={Search} title="Aucune langue à optimiser" description="Les langues principales de ces pays n’existent pas dans ton app. Crée-les dans Localisation, puis reviens." />
          )}

          {proposal.countries.map((c) => {
            const bc = proposal.byCountry[c];
            const own = activePlans.filter((p) => (p.role === 'primary' && p.primaryFor[0] === c) || (p.role === 'overflow' && overflow[p.locale] === c));
            const sharedHere = activePlans.filter((p) => p.role === 'primary' && p.primaryFor.indexOf(c) > 0);
            const spare = overflowOptions.filter((p) => p.secondaryFor.includes(c));
            return (
              <section key={c} className="rounded-xl border border-border/50 bg-card">
                <header className="flex items-center gap-2 flex-wrap px-4 py-3 border-b border-border/40">
                  <span className="text-lg leading-none">{flagEmoji(c)}</span>
                  <h2 className="text-sm font-semibold">{countryName(c)}</h2>
                  <span className="text-[12px] text-muted-foreground">langues lues : {bc.locales.join(', ')}</span>
                  <span className="ml-auto text-[12px] tabular-nums">couverture {bc.before.pct} → <span className="font-medium text-emerald-600">{bc.after.pct} %</span></span>
                </header>
                <div className="p-4 space-y-4">
                  {own.length === 0 && sharedHere.length === 0 && <p className="text-[13px] text-muted-foreground">La langue principale de ce pays n’existe pas dans ton app : rien n’est proposé ici.</p>}
                  {sharedHere.map((p) => (
                    <p key={`sh-${p.locale}`} className="text-[13px] text-muted-foreground">{p.locale} ({localeLabel(p.locale)}) est aussi la langue principale de {countryName(p.primaryFor[0])} : elle est proposée plus haut, une seule fois, avec les mots des deux pays.</p>
                  ))}
                  {own.map((p) => {
                    const d = { added: p.added, removed: p.removed, kept: p.kept };
                    return (
                      <div key={p.locale} className="rounded-lg border border-border/40">
                        <div className="flex items-center gap-2 flex-wrap px-3 py-2 border-b border-border/30 bg-muted/20">
                          <span className="text-[13px] font-medium">{localeLabel(p.locale)} <span className="text-muted-foreground font-normal">({p.locale})</span></span>
                          <span className={`rounded px-1.5 py-px text-[10px] font-medium ${p.role === 'primary' ? 'bg-primary/10 text-primary' : 'bg-amber-500/10 text-amber-700'}`}>{p.role === 'primary' ? `principale en ${p.primaryFor.map(countryName).join(', ')}` : `débordement pour ${countryName(overflow[p.locale])}`}</span>
                          {p.secondaryFor.length > 0 && <span className="text-[11px] text-muted-foreground">aussi lue en {p.secondaryFor.map(countryName).join(', ')}</span>}
                          {fieldsEqual(p.before, p.after) && <span className="ml-auto text-[11px] text-emerald-600">rien à changer</span>}
                        </div>
                        <div className="grid grid-cols-1 xl:grid-cols-2 gap-x-6 gap-y-3 p-3">
                          <div className="space-y-2.5 min-w-0">
                            {(['title', 'subtitle', 'keywords'] as const).map((k) => {
                              const isLocked = locked[p.locale]?.[k] !== undefined;
                              const changed = p.before[k] !== p.after[k];
                              return (
                                <div key={k}>
                                  <div className="flex items-center gap-2 mb-1">
                                    <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">{FIELD_FR[k]}</span>
                                    <CharCounter len={p.after[k].length} max={MAX[k]} />
                                    {isLocked ? (
                                      <button type="button" onClick={() => unlock(p.locale, k)} className="inline-flex items-center gap-1 text-[10px] text-amber-700 hover:underline" title="Revenir au calcul automatique"><Lock className="h-3 w-3" />modifié à la main</button>
                                    ) : changed ? <span className="text-[10px] text-emerald-600">changé</span> : <span className="text-[10px] text-muted-foreground">gardé</span>}
                                    <span className="ml-auto"><CopyButton text={p.after[k]} /></span>
                                  </div>
                                  {k === 'keywords' ? (
                                    <textarea value={p.after[k]} onChange={(e) => editField(p.locale, k, e.target.value)} rows={3}
                                      className={`w-full resize-y min-h-[4.25rem] sm:min-h-0 rounded-md border bg-background px-2.5 py-1.5 text-[13px] font-mono leading-5 focus:outline-none focus:ring-2 focus:ring-primary/20 ${p.after[k].length > MAX[k] ? 'border-rose-500' : 'border-border/60'}`} />
                                  ) : (
                                    <input value={p.after[k]} onChange={(e) => editField(p.locale, k, e.target.value)}
                                      className={`w-full rounded-md border bg-background px-2.5 h-8 text-[13px] focus:outline-none focus:ring-2 focus:ring-primary/20 ${p.after[k].length > MAX[k] ? 'border-rose-500' : 'border-border/60'}`} />
                                  )}
                                  {changed && <p className="text-[11px] text-muted-foreground mt-0.5 truncate" title={p.before[k]}>avant : <span className="line-through">{p.before[k] || 'vide'}</span></p>}
                                </div>
                              );
                            })}
                          </div>
                          <div className="min-w-0 space-y-3">
                            <div>
                              <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide mb-1">Changements</p>
                              <div className="flex flex-wrap gap-1">
                                {d.added.map((w) => <span key={`a-${w}`} className="rounded px-1.5 py-0.5 text-[11px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">+ {w}</span>)}
                                {d.removed.map((r) => <span key={`r-${r.word}`} title={r.reason} className="rounded px-1.5 py-0.5 text-[11px] bg-rose-500/10 text-rose-700 dark:text-rose-300 cursor-help">− {r.word}</span>)}
                                {!d.added.length && !d.removed.length && <span className="text-[12px] text-muted-foreground">Aucun mot ajouté ni retiré.</span>}
                              </div>
                              {(() => {
                                // Les mots gardés, sans les mots vides (« tes », « pour », « to »…) qui ne comptent pas.
                                const kept = d.kept.filter((w) => !isFiller(w));
                                return kept.length > 0 && (
                                  <p className="mt-1.5 text-[11px] text-muted-foreground leading-snug">
                                    <span className="font-medium">Gardés ({kept.length}) :</span> {kept.join(', ')}
                                  </p>
                                );
                              })()}
                              {d.removed.length > 0 && (
                                <ul className="mt-1.5 space-y-0.5">
                                  {d.removed.slice(0, 6).map((r) => <li key={`rr-${r.word}`} className="text-[11px] text-muted-foreground"><span className="text-rose-600">− {r.word}</span> : {r.reason}</li>)}
                                </ul>
                              )}
                            </div>
                            {p.why.length > 0 && (
                              <div>
                                <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide mb-1">Pourquoi</p>
                                <ul className="space-y-0.5">{p.why.slice(0, 6).map((w, i) => <li key={i} className="text-[12px] text-muted-foreground leading-snug">{w}</li>)}</ul>
                              </div>
                            )}
                            <AlertList alerts={p.alerts} compact />
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {spare.length > 0 && (
                    <div className="rounded-lg border border-dashed border-border/60 p-3">
                      <p className="text-[12px] font-medium">Langues de réserve lues en {countryName(c)}</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">Les remplir avec des mots pour {countryName(c)} double la place disponible ici, mais retire leurs mots aux pays dont c’est la langue principale. À toi de choisir.</p>
                      <div className="mt-2 space-y-1.5">
                        {spare.map((p) => {
                          const prim = storefrontsForLocale(p.locale).primaryIn;
                          const on = overflow[p.locale] === c;
                          return (
                            <label key={p.locale} className="flex items-start gap-2 text-[12px] cursor-pointer">
                              <input type="checkbox" checked={on} className="mt-0.5 accent-[hsl(var(--primary))]"
                                onChange={() => setOverflow((o) => { const n = { ...o }; if (on) delete n[p.locale]; else n[p.locale] = c; return n; })} />
                              <span><span className="font-medium">{p.locale}</span> ({localeLabel(p.locale)}){prim.length ? <span className="text-muted-foreground"> · langue principale de {prim.slice(0, 4).map(countryName).join(', ')}{prim.length > 4 ? ` et ${prim.length - 4} autres` : ''}</span> : <span className="text-muted-foreground"> · principale nulle part : rien à perdre</span>}{overflow[p.locale] && overflow[p.locale] !== c ? <span className="text-amber-700"> · déjà utilisée pour {countryName(overflow[p.locale])}</span> : null}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {bc.after.rows.length > 0 && (
                    <details className="group">
                      <summary className="cursor-pointer text-[12px] text-primary select-none">Voir la couverture mot par mot ({bc.after.full} complets, {bc.after.partial} partiels, {bc.after.none} absents)</summary>
                      <div className="mt-2 overflow-x-auto">
                        <table className="w-full min-w-[520px] text-[12px]">
                          <thead><tr className="text-left text-muted-foreground"><th className="py-1 pr-3 font-medium">Mot retenu</th><th className="py-1 pr-3 font-medium">Estimation</th><th className="py-1 pr-3 font-medium">Avant</th><th className="py-1 pr-3 font-medium">Après</th><th className="py-1 font-medium">Où</th></tr></thead>
                          <tbody>
                            {bc.after.rows.map((r) => {
                              const b = bc.before.rows.find((x) => x.term === r.term);
                              const lab = (s?: string) => (s === 'full' ? <span className="text-emerald-600">complet</span> : s === 'partial' ? <span className="text-amber-600">partiel</span> : <span className="text-rose-600">absent</span>);
                              return (
                                <tr key={r.term} className="border-t border-border/30">
                                  <td className="py-1 pr-3">{r.term}</td>
                                  <td className="py-1 pr-3 tabular-nums">{r.popularity ?? '·'}</td>
                                  <td className="py-1 pr-3">{lab(b?.status)}</td>
                                  <td className="py-1 pr-3">{lab(r.status)}</td>
                                  <td className="py-1 text-muted-foreground">{r.locales.join(', ')}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </details>
                  )}
                </div>
              </section>
            );
          })}

          <div className="flex justify-between gap-2">
            <Button variant="ghost" onClick={() => setStep(2)}><ArrowLeft className="h-4 w-4 mr-1.5" />Mots retenus</Button>
            <Button onClick={() => setStep(4)} disabled={!changedPlans.length}>Vérifier et publier ({changedPlans.length})<ArrowRight className="h-4 w-4 ml-1.5" /></Button>
          </div>
        </div>
      ) : step === 4 && proposal ? (
        /* ── Écran 4 : publication ──────────────────────────────────────── */
        <div className="space-y-4">
          <div className="rounded-xl border border-border/50 bg-card p-4 flex items-center gap-4 flex-wrap">
            <div className="min-w-[240px] flex-1">
              <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">App Store Connect</p>
              <p className="text-sm mt-1">
                Version en cours : <span className="font-medium">{VERSION_STATE_FR[asc?.versionState ?? ''] ?? asc?.versionState ?? 'inconnue'}</span>
                {asc?.editable ? <span className="text-emerald-600"> · modifiable</span> : <span className="text-amber-700"> · pas modifiable</span>}
                {live?.version && <span className="text-muted-foreground"> · en ligne : v{live.version}{live.releaseDate ? ` (${new Date(live.releaseDate).toLocaleDateString('fr-FR')})` : ''}</span>}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">Fiches lues {relTime(asc?.at)}. Seuls le titre, le sous-titre et les mots-clés changés sont envoyés, langue par langue.</p>
            </div>
            <Button variant="outline" size="sm" className="h-9" onClick={reloadAsc} disabled={reloading}><RefreshCw className={`h-4 w-4 mr-1.5 ${reloading ? 'animate-spin' : ''}`} />Recharger depuis App Store Connect</Button>
          </div>

          {asc && !asc.editable && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-[13px]">
              {CAN_CREATE_VERSION.includes(asc.versionState) ? (
                <>
                  <p className="font-medium text-amber-800 dark:text-amber-300">Ta version est en ligne : pour changer la fiche, il faut une nouvelle version sur App Store Connect.</p>
                  <p className="text-muted-foreground mt-1">Appolyn ne la crée jamais tout seul. Si tu confirmes, une nouvelle version est créée, puis les langues cochées y sont publiées. Il faudra ensuite la soumettre à Apple.</p>
                </>
              ) : (
                <>
                  <p className="font-medium text-amber-800 dark:text-amber-300">Ta version est « {VERSION_STATE_FR[asc.versionState] ?? asc.versionState} » : Apple ne laisse pas modifier sa fiche maintenant.</p>
                  <p className="text-muted-foreground mt-1">Attends qu’elle soit en ligne (ou retire-la de la review), puis reviens publier : ta proposition reste ici si tu enregistres le brouillon. Tu peux aussi copier chaque champ à l’écran 3.</p>
                </>
              )}
            </div>
          )}

          <div className="rounded-xl border border-border/50 bg-card">
            <div className="px-4 py-3 border-b border-border/40 flex items-center gap-2 flex-wrap">
              <p className="text-sm font-medium">{changedPlans.length} langue{changedPlans.length > 1 ? 's' : ''} changée{changedPlans.length > 1 ? 's' : ''}</p>
              <span className="text-[12px] text-muted-foreground">{toPublish.length} cochée{toPublish.length > 1 ? 's' : ''}{changedPlans.length - toPublish.length > 0 ? ` · ${changedPlans.filter((p) => p.alerts.some((a) => a.level === 'error')).length} bloquée(s) par une erreur` : ''}</span>
            </div>
            {changedPlans.map((p) => {
              const errors = p.alerts.filter((a) => a.level === 'error');
              const st = pub[p.locale];
              return (
                <div key={p.locale} className="px-4 py-3 border-b border-border/30 last:border-b-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <input type="checkbox" checked={!!include[p.locale] && !errors.length} disabled={!!errors.length || publishing} onChange={() => setInclude((s) => ({ ...s, [p.locale]: !s[p.locale] }))} className="accent-[hsl(var(--primary))]" aria-label={`Publier ${p.locale}`} />
                    <span className="text-[13px] font-medium">{localeLabel(p.locale)} <span className="text-muted-foreground font-normal">({p.locale})</span></span>
                    {st?.state === 'sending' && <span className="inline-flex items-center gap-1 text-[12px] text-muted-foreground"><RefreshCw className="h-3.5 w-3.5 animate-spin" />envoi…</span>}
                    {st?.state === 'ok' && <span className="inline-flex items-center gap-1 text-[12px] text-emerald-600"><Check className="h-3.5 w-3.5" />publié</span>}
                    {st?.state === 'error' && (
                      <span className="inline-flex items-center gap-2 text-[12px] text-rose-600">{st.error}
                        {!needVersion && <button type="button" className="underline" onClick={() => void publishLocale(p)}>Réessayer</button>}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 grid grid-cols-1 lg:grid-cols-3 gap-2">
                    {changedFields(p).map((k) => (
                      <div key={k} className="rounded-md bg-muted/30 px-2.5 py-1.5 min-w-0">
                        <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-2">{FIELD_FR[k]}<CharCounter len={p.after[k].length} max={MAX[k]} /></p>
                        <p className="text-[12px] text-rose-700/80 dark:text-rose-300/80 line-through break-words">{p.before[k] || 'vide'}</p>
                        <p className="text-[12px] text-emerald-700 dark:text-emerald-300 break-words">{p.after[k] || 'vide'}</p>
                      </div>
                    ))}
                  </div>
                  <AlertList alerts={p.alerts.filter((a) => a.level !== 'info')} />
                </div>
              );
            })}
          </div>

          <div className="rounded-xl border border-border/50 bg-card p-4 flex items-center gap-3 flex-wrap">
            {warningsCount > 0 && (
              <label className="flex items-center gap-2 text-[12px] cursor-pointer">
                <input type="checkbox" checked={warnOk} onChange={(e) => setWarnOk(e.target.checked)} className="accent-[hsl(var(--primary))]" />
                J’ai lu les {warningsCount} avertissement{warningsCount > 1 ? 's' : ''} et je publie quand même
              </label>
            )}
            <div className="ml-auto flex items-center gap-2 flex-wrap">
              <Button variant="ghost" onClick={() => setStep(3)}><ArrowLeft className="h-4 w-4 mr-1.5" />Proposition</Button>
              {asc && !asc.editable && CAN_CREATE_VERSION.includes(asc.versionState) ? (
                confirmVersion ? (
                  <>
                    <span className="text-[12px] text-amber-700">Créer une nouvelle version sur App Store Connect ?</span>
                    <Button variant="ghost" onClick={() => setConfirmVersion(false)}>Annuler</Button>
                    <Button onClick={() => void createVersionThenPublish()} disabled={publishing}>Oui, créer puis publier</Button>
                  </>
                ) : (
                  <Button onClick={() => setConfirmVersion(true)} disabled={!toPublish.length || publishing || (warningsCount > 0 && !warnOk)}>
                    <Upload className="h-4 w-4 mr-1.5" />Créer la nouvelle version puis publier {toPublish.length} langue{toPublish.length > 1 ? 's' : ''}
                  </Button>
                )
              ) : (
                <Button data-publier="1" onClick={() => void publishAll(toPublish)} disabled={!asc?.editable || !toPublish.length || publishing || (warningsCount > 0 && !warnOk) || needVersion}>
                  <Upload className="h-4 w-4 mr-1.5" />Publier {toPublish.length} langue{toPublish.length > 1 ? 's' : ''}
                </Button>
              )}
            </div>
            {needVersion && <p className="w-full text-[12px] text-amber-700">App Store Connect a refusé : aucune version modifiable. Publication arrêtée, rien d’autre n’a été envoyé. Recharge pour voir l’état réel.</p>}
          </div>

          <div className="rounded-xl border border-border/50 bg-card">
            <div className="px-4 py-3 border-b border-border/40">
              <p className="text-sm font-medium">Instantanés</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">Avant chaque publication, Appolyn garde sur cet appareil ce qu’il remplace. Un clic republie l’avant, langue par langue.</p>
            </div>
            {snaps.length === 0 ? (
              <p className="px-4 py-3 text-[12px] text-muted-foreground">Aucune publication depuis l’optimiseur pour l’instant.</p>
            ) : snaps.slice(0, 12).map((sn) => {
              const st = undoState[sn.id];
              return (
                <div key={sn.id} className="px-4 py-2.5 border-b border-border/30 last:border-b-0 flex items-center gap-3 flex-wrap text-[12px]">
                  <span className="tabular-nums text-muted-foreground w-28 shrink-0">{new Date(sn.at).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                  <span className="font-medium">{sn.locale}</span>
                  <span className="text-muted-foreground min-w-0 flex-1 truncate">{(Object.keys(sn.after) as (keyof Fields)[]).map((k) => `${FIELD_FR[k]} : « ${sn.before[k] || 'vide'} » → « ${sn.after[k]} »`).join(' · ')}</span>
                  {sn.undone || st?.state === 'ok' ? <span className="text-emerald-600 shrink-0">annulé</span>
                    : st?.state === 'sending' ? <span className="inline-flex items-center gap-1 text-muted-foreground shrink-0"><RefreshCw className="h-3.5 w-3.5 animate-spin" />annulation…</span>
                    : confirmUndo === sn.id ? (
                      <span className="inline-flex items-center gap-1.5 shrink-0">Republier l’avant ?
                        <Button size="sm" variant="ghost" className="h-7" onClick={() => setConfirmUndo(null)}>Non</Button>
                        <Button size="sm" className="h-7" onClick={() => void undoSnap(sn)}>Oui, annuler</Button>
                      </span>
                    ) : (
                      <Button size="sm" variant="outline" className="h-7 shrink-0" onClick={() => setConfirmUndo(sn.id)}>Annuler</Button>
                    )}
                  {st?.state === 'error' && <span className="w-full text-rose-600">{st.error}</span>}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
