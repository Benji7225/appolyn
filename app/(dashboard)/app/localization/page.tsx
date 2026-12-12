'use client';

import { ASC_PROXY_URL } from '@/lib/asc-proxy-url';
import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import Link from 'next/link';
import { X, Plus, Upload, RefreshCw, Sparkles, CircleAlert, CircleCheck as CheckCircle2, Info, Lock, Wand2 } from 'lucide-react';
import { useDashboard } from '@/lib/app-context';
import { Lightbox } from '@/components/dashboard/lightbox';
import { EmptyState, SkeletonBlock } from '@/components/dashboard/shell';
import { ASC_LOCALES, LIMITS, marketWeight, cleanKeywords, keywordFieldBudget, RANK_DEPTH } from '@/lib/aso';
import { STOREFRONTS, indexedLocalesFor, storefrontsForLocale, countryName, scoringCountryForLocale } from '@/lib/indexed-locales';
import { CombinationsTable } from '@/components/keywords/combinations';
import { streamNdjson, cachedLocalizations, fetchLocalizations } from '@/components/keywords/client';
import { MetricBar, EstimateBadge, RankCell } from '@/components/keywords/metric-bar';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

type Loc = {
  locale: string;
  title: string;
  subtitle: string;
  keywords: string;
  description: string;
  promotionalText: string;
  localizationId: string | null;
  infoLocalizationId: string | null;
  isNew?: boolean;
};

type AscPayload = { versionId: string; versionState: string; editable: boolean; locales: Loc[] };

type KwBreak = { term: string; difficulty: number; popularity: number; ranks: boolean; rank: number | null; verdict: string; measured?: boolean };
// allTerms : tous les termes du champ mots-clés ont été notés (sinon : les 10 premiers, ancien calcul).
type AsoData = { score: number; verdict: string; issues: string[]; keywords: KwBreak[]; weak: string[]; allTerms?: boolean };

const cache: Record<string, AscPayload> = {};
// Score results kept across navigations (keyed by locale + content) so the ASO
// analysis shows instantly when you come back, instead of re-analysing.
const scoreMemo: Record<string, AsoData> = {};
// Content fingerprint of a locale: same content -> same memo key -> instant score.
const clientHash = (l: Loc) => `${l.title}|${l.subtitle}|${l.keywords}|${l.description.length}|${l.promotionalText}`;

// Scores gardés sur l'appareil (même contenu = même score) : les cartes s'affichent
// tout de suite à la réouverture, avant même la réponse du serveur.
const SCORE_LS = 'appolyn.asoScores.v2';
type ScoreStore = Record<string, { d: AsoData; at: number }>;
const readScores = (): ScoreStore => {
  if (typeof window === 'undefined') return {};
  try { return JSON.parse(localStorage.getItem(SCORE_LS) ?? '{}') as ScoreStore; } catch { return {}; }
};
const scoreKey = (asc: string, l: Loc) => `${asc}|${l.locale}|${clientHash(l)}`;
const storedScore = (asc: string, l: Loc): AsoData | undefined => readScores()[scoreKey(asc, l)]?.d;
function storeScore(asc: string, l: Loc, d: AsoData) {
  try {
    const s = readScores();
    s[scoreKey(asc, l)] = { d, at: Date.now() };
    const keys = Object.keys(s);
    if (keys.length > 300) keys.sort((a, b) => s[a].at - s[b].at).slice(0, keys.length - 300).forEach((k) => delete s[k]);
    localStorage.setItem(SCORE_LS, JSON.stringify(s));
  } catch { /* stockage plein : on recalculera */ }
}

// Couverture pondérée par la taille des marchés : part des 175 vitrines (pondérées) dont la
// langue principale existe dans la fiche. Un brouillon compte moitié. Remplace l'ancien
// « langues créées / langues App Store », qui pénalisait autant l'odia que l'allemand.
function marketCoverage(present: Map<string, boolean>): number {
  let tot = 0; let cov = 0;
  for (const s of STOREFRONTS) {
    const w = marketWeight(s);
    tot += w;
    const p = indexedLocalesFor(s).primary;
    if (present.has(p)) cov += w * (present.get(p) ? 0.5 : 1);
  }
  return tot ? cov / tot : 0;
}

// Empreinte complète d'une langue : sert à repérer ce qui diffère de la version en ligne.
const fullFp = (l: Loc) => [l.title, l.subtitle, l.keywords, l.description, l.promotionalText].join('\u0001');
const hasContent = (l: Loc) => !!(l.title.trim() || l.subtitle.trim() || l.keywords.trim() || l.description.trim() || l.promotionalText.trim());
// Contrôles avant publication : Apple ne remonte les dépassements qu'à la soumission.
function blockers(l: Loc): string[] {
  const out: string[] = [];
  if (!l.title.trim()) out.push('titre vide');
  if (l.title.length > LIMITS.title) out.push(`titre trop long (${l.title.length}/${LIMITS.title})`);
  if (l.subtitle.length > LIMITS.subtitle) out.push(`sous-titre trop long (${l.subtitle.length}/${LIMITS.subtitle})`);
  if (l.keywords.length > LIMITS.keywords) out.push(`mots-clés trop longs (${l.keywords.length}/${LIMITS.keywords})`);
  if (l.description.length > LIMITS.description) out.push(`description trop longue (${l.description.length}/${LIMITS.description})`);
  if (l.promotionalText.length > LIMITS.promotional_text) out.push(`texte promo trop long (${l.promotionalText.length}/${LIMITS.promotional_text})`);
  return out;
}

const LABELS: Record<string, { label: string; country: string }> =
  Object.fromEntries(ASC_LOCALES.map((l) => [l.code, { label: l.label, country: l.country }]));

const SPECIAL_FLAG: Record<string, string> = {
  ja: 'jp', ko: 'kr', el: 'gr', he: 'il', uk: 'ua', vi: 'vn', cs: 'cz', da: 'dk',
  nb: 'no', no: 'no', sv: 'se', ms: 'my', hi: 'in', ca: 'es', sk: 'sk', hr: 'hr', th: 'th',
  hu: 'hu', id: 'id', ro: 'ro', tr: 'tr', pl: 'pl', ru: 'ru', fi: 'fi', it: 'it',
};
const localeMeta = (code: string): { label: string; country: string } => {
  if (LABELS[code]) return LABELS[code];
  const region = code.split('-')[1];
  return { label: code, country: (region || SPECIAL_FLAG[code] || '').toLowerCase() };
};
const flagEmoji = (country: string) =>
  /^[A-Za-z]{2}$/.test(country) ? country.toUpperCase().replace(/./g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0))) : '🏳️';

const scoreColor = (s: number) => (s >= 80 ? 'text-emerald-500' : s >= 50 ? 'text-amber-500' : 'text-rose-500');
const dotColor = (s: number) => (s >= 80 ? 'bg-emerald-500' : s >= 50 ? 'bg-amber-500' : 'bg-rose-500');

// Score ASO global "justifié". Au lieu d'une moyenne brute (où 100 + 0 = 50), on
// calcule la QUALITÉ moyenne des langues (publiées = poids plein, brouillons =
// demi-poids), puis on l'ajuste par la COUVERTURE (langues couvertes / total). Les
// langues non créées et les brouillons font donc baisser le score, mais légèrement
// (via la couverture), pas à parts égales avec une langue publiée.
function computeGlobalAso(
  entries: { score: number; draft: boolean }[],
  marketCov: number,
): { score: number; ready: boolean; quality: number; coverage: number } {
  if (entries.length === 0) return { score: 0, ready: false, quality: 0, coverage: 0 };
  let wSum = 0, wScore = 0;
  for (const e of entries) {
    const w = e.draft ? 0.5 : 1; // un brouillon compte moitié moins qu'une langue publiée
    wSum += w;
    wScore += w * e.score;
  }
  const quality = wSum ? wScore / wSum : 0;
  const coverage = Math.min(1, Math.max(0, marketCov));
  // 65% du score vient de la qualité, 35% se débloque avec la couverture.
  const score = Math.round(quality * (0.65 + 0.35 * coverage));
  return { score, ready: true, quality: Math.round(quality), coverage };
}

function CharCount({ value, max }: { value: string; max: number }) {
  const over = value.length > max;
  return <span className={`text-xs tabular-nums ${over ? 'text-destructive' : 'text-muted-foreground'}`}>{value.length}/{max}</span>;
}

function Field({ label, value, max, onChange, hint, textarea, rows, extra }: {
  label: string; value: string; max: number; onChange: (v: string) => void; hint?: string; textarea?: boolean; rows?: number; extra?: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label className="text-xs">{label}</Label>
        <CharCount value={value} max={max} />
      </div>
      {textarea ? (
        <Textarea value={value} onChange={(e) => onChange(e.target.value)} rows={rows ?? 4} className="resize-none text-sm" />
      ) : (
        <Input value={value} onChange={(e) => onChange(e.target.value)} className="text-sm" />
      )}
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
      {extra}
    </div>
  );
}

// Réponse de get-localizations → fiches affichées.
const toPayload = (j: { versionId: string; versionState: string; editable: boolean; localizations: { locale: string; id: string | null; infoLocalizationId: string | null; title: string; subtitle: string; keywords: string; description: string; promotionalText: string }[] }): AscPayload => ({
  versionId: j.versionId, versionState: j.versionState, editable: j.editable,
  locales: j.localizations.map((l) => ({
    locale: l.locale,
    title: l.title ?? '', subtitle: l.subtitle ?? '', keywords: l.keywords ?? '',
    description: l.description ?? '', promotionalText: l.promotionalText ?? '',
    localizationId: l.id, infoLocalizationId: l.infoLocalizationId,
  })).sort((a, b) => localeMeta(a.locale).label.localeCompare(localeMeta(b.locale).label)),
});

export default function AppStorePage() {
  const { apps, selectedApp } = useDashboard();
  const ascAppId = selectedApp?.asc_app_id ?? '';

  const [hasCreds, setHasCreds] = useState<boolean | null>(null);
  const [locs, setLocs] = useState<Loc[]>([]);
  const [editable, setEditable] = useState(false);
  const [versionState, setVersionState] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [editing, setEditing] = useState<string | null>(null);
  const [publishing, setPublishing] = useState<string | null>(null);
  const [publishMsg, setPublishMsg] = useState<{ locale: string; ok: boolean; text: string } | null>(null);
  const [genBusy, setGenBusy] = useState(false);
  const [genMsg, setGenMsg] = useState('');
  // Notice « app déjà en ligne » : fermable, mémorisée par app (localStorage).
  const [lockNoticeHidden, setLockNoticeHidden] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    setLockNoticeHidden(localStorage.getItem(`metaLockNotice:hidden:${ascAppId}`) === '1');
  }, [ascAppId]);

  // Automatic, free ASO score per locale (real iTunes competition + structure),
  // cached server-side by content hash so iTunes is only queried when a locale
  // changes. This is THE score shown on the cards. No AI, no per-view cost.
  const [scores, setScores] = useState<Record<string, { loading: boolean; data?: AsoData }>>({});
  const scoredRef = useRef<Record<string, string>>({});

  // UN seul appel groupé pour toutes les langues (/api/keywords/aso-scores) : les scores
  // déjà calculés partent tout de suite, les autres arrivent au fil de l'eau.
  const fetchScores = useCallback(async (list: Loc[], mode: 'fast' | 'full', onScore: (l: Loc, d: AsoData) => void) => {
    const byLocale = new Map(list.map((l) => [l.locale, l]));
    await streamNdjson<{ type: string; locale: string } & AsoData>('/api/keywords/aso-scores', {
      ascAppId, mode,
      locales: list.map((l) => ({
        locale: l.locale, legacyCountry: localeMeta(l.locale).country,
        title: l.title, subtitle: l.subtitle, keywords: l.keywords, description: l.description, promotional_text: l.promotionalText,
      })),
    }, (msg) => {
      if (msg.type !== 'score') return;
      const l = byLocale.get(msg.locale);
      if (!l) return;
      const d: AsoData = { score: msg.score, verdict: msg.verdict, issues: msg.issues ?? [], keywords: msg.keywords ?? [], weak: msg.weak ?? [], allTerms: msg.allTerms };
      onScore(l, d);
    });
  }, [ascAppId]);

  const scoreAll = useCallback(async (list: Loc[], mode: 'fast' | 'full' = 'fast', force = false) => {
    const instant: Record<string, { loading: boolean; data?: AsoData }> = {};
    const todo: Loc[] = [];
    // Déjà connues : affichées tout de suite, puis revérifiées en fond dans le même appel
    // (le serveur répond depuis son cache), pour qu'une note périmée ne reste pas affichée.
    const revalidate: Loc[] = [];
    for (const l of list) {
      if (!l.title.trim() && !l.subtitle.trim() && !l.keywords.trim() && !l.description.trim()) {
        instant[l.locale] = { loading: false, data: { score: 0, verdict: 'Langue vide', issues: [], keywords: [], weak: [], allTerms: true } };
        continue;
      }
      const h = clientHash(l);
      const memoKey = `${l.locale}|${h}`;
      const known = scoreMemo[memoKey] ?? (ascAppId ? storedScore(ascAppId, l) : undefined);
      if (known && !scoreMemo[memoKey]) scoreMemo[memoKey] = known;
      if (!force && known && (mode === 'fast' || known.allTerms)) {
        if (scoredRef.current[l.locale] !== h) revalidate.push(l);
        scoredRef.current[l.locale] = h;
        instant[l.locale] = { loading: false, data: known };
        continue;
      }
      if (!force && mode === 'fast' && scoredRef.current[l.locale] === h) continue;
      scoredRef.current[l.locale] = h;
      instant[l.locale] = { loading: true, data: known };
      todo.push(l);
    }
    if (Object.keys(instant).length) setScores((p) => {
      const n = { ...p };
      for (const [k, v] of Object.entries(instant)) n[k] = { loading: v.loading, data: v.data ?? p[k]?.data };
      return n;
    });
    if (!todo.length && !revalidate.length) return;
    try {
      await fetchScores([...todo, ...revalidate], mode, (l, d) => {
        scoreMemo[`${l.locale}|${clientHash(l)}`] = d;
        if (ascAppId) storeScore(ascAppId, l, d);
        setScores((p) => ({ ...p, [l.locale]: { loading: false, data: d } }));
      });
    } catch { /* réseau : on garde la dernière valeur connue */ }
    setScores((p) => {
      const n = { ...p };
      for (const l of todo) if (n[l.locale]?.loading) n[l.locale] = { loading: false, data: n[l.locale].data };
      return n;
    });
  }, [ascAppId, fetchScores]);

  const scoreLocale = useCallback((l: Loc, force = false) => scoreAll([l], 'fast', force), [scoreAll]);

  // Score a locale WITHOUT touching state (used to compare an AI candidate to the
  // current version before keeping it). Toujours en mode complet : tous les termes.
  const requestScore = useCallback(async (l: Loc): Promise<AsoData | null> => {
    let out: AsoData | null = null;
    try { await fetchScores([l], 'full', (_l, d) => { out = d; }); } catch { return null; }
    return out;
  }, [fetchScores]);

  useEffect(() => {
    supabase.from('asc_credentials').select('id').maybeSingle().then(({ data }) => setHasCreds(!!data));
  }, []);

  // Version en ligne de chaque langue (référence pour savoir ce qui a été modifié) et copie
  // à jour des langues affichées (pour ne pas perdre les brouillons quand on recharge).
  const baselineRef = useRef<Record<string, string>>({});
  const locsRef = useRef<Loc[]>([]);
  const locsAppRef = useRef('');
  const isDirty = useCallback((l: Loc) => (l.isNew ? hasContent(l) : baselineRef.current[l.locale] !== fullFp(l)), []);

  const applyPayload = useCallback((p: AscPayload, appId?: string, skip: string[] = []) => {
    // Les modifications et brouillons non publiés de cette app survivent au rechargement.
    const kept = appId && locsAppRef.current === appId
      ? locsRef.current.filter((l) => !skip.includes(l.locale) && isDirty(l))
      : [];
    baselineRef.current = Object.fromEntries(p.locales.map((l) => [l.locale, fullFp(l)]));
    if (appId) locsAppRef.current = appId;
    const keptCodes = new Set(kept.map((l) => l.locale));
    const merged = [...p.locales.filter((l) => !keptCodes.has(l.locale)), ...kept]
      .sort((a, b) => localeMeta(a.locale).label.localeCompare(localeMeta(b.locale).label));
    setLocs(merged);
    setEditable(p.editable);
    setVersionState(p.versionState);
  }, [isDirty]);

  const load = useCallback(async (appId: string, silent: boolean, skip: string[] = []) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      // Lecture seule (get-localizations) ; la copie locale sert aussi à Mots-clés et à l'optimiseur.
      const payload = toPayload(await fetchLocalizations(appId));
      cache[appId] = payload;
      applyPayload(payload, appId, skip);
      void scoreAll(payload.locales);
    } catch (e) {
      setError(e instanceof Error && e.message && !/fetch/i.test(e.message) ? e.message : 'Connexion à App Store Connect impossible.');
    }
    setLoading(false);
  }, [applyPayload, scoreAll]);

  useEffect(() => {
    if (!ascAppId) return;
    // Affichage immédiat : mémoire de la session, sinon dernière copie gardée sur l'appareil.
    const shared = cachedLocalizations(ascAppId);
    const seed = cache[ascAppId] ?? (shared ? toPayload(shared) : null);
    if (seed) {
      applyPayload(seed, ascAppId);
      // Scores connus (même contenu) : affichés tout de suite, sans « Analyse ASO… ».
      const seeded: Record<string, { loading: boolean; data?: AsoData }> = {};
      for (const l of seed.locales) {
        const d = scoreMemo[`${l.locale}|${clientHash(l)}`] ?? storedScore(ascAppId, l);
        if (d) { seeded[l.locale] = { loading: false, data: d }; scoreMemo[`${l.locale}|${clientHash(l)}`] = d; }
      }
      if (Object.keys(seeded).length) setScores((p) => ({ ...seeded, ...p }));
      load(ascAppId, true);
    } else load(ascAppId, false);
  }, [ascAppId, load, applyPayload]);

  useEffect(() => { locsRef.current = locs; }, [locs]);

  // Fenêtre d'édition : on note TOUS les termes du champ mots-clés (pas seulement les 10 premiers).
  useEffect(() => {
    if (!editing) return;
    const l = locsRef.current.find((x) => x.locale === editing);
    if (l && hasContent(l) && !scores[editing]?.data?.allTerms) void scoreAll([l], 'full');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);

  const updateLoc = (locale: string, patch: Partial<Loc>) =>
    setLocs((prev) => prev.map((l) => (l.locale === locale ? { ...l, ...patch } : l)));

  const present = useMemo(() => new Set(locs.map((l) => l.locale)), [locs]);
  const missing = useMemo(() => ASC_LOCALES.filter((l) => !present.has(l.code)), [present]);
  const presentKnown = ASC_LOCALES.length - missing.length;
  const marketCov = useMemo(() => marketCoverage(new Map(locs.map((l) => [l.locale, !!l.isNew]))), [locs]);

  const asoEntries = useMemo(
    () => locs
      .filter((l) => typeof scores[l.locale]?.data?.score === 'number')
      .map((l) => ({ score: scores[l.locale]!.data!.score as number, draft: !!l.isNew })),
    [locs, scores],
  );
  const aso = computeGlobalAso(asoEntries, marketCov);
  const globalScore = aso.score;
  const globalReady = aso.ready;

  // Partage le score global authoritatif avec la page d'accueil (même chiffre des
  // deux côtés) via localStorage, par app.
  useEffect(() => {
    if (aso.ready && ascAppId) {
      try { localStorage.setItem(`aso:global:${ascAppId}`, String(aso.score)); } catch { /* ignore */ }
    }
  }, [aso.ready, aso.score, ascAppId]);

  const addLocale = (code: string) => {
    if (present.has(code)) { setEditing(code); return; }
    const fresh: Loc = { locale: code, title: '', subtitle: '', keywords: '', description: '', promotionalText: '', localizationId: null, infoLocalizationId: null, isNew: true };
    setLocs((prev) => [...prev, fresh].sort((a, b) => localeMeta(a.locale).label.localeCompare(localeMeta(b.locale).label)));
    setEditing(code);
  };

  const publishOne = async (locale: string) => {
    const l = locs.find((x) => x.locale === locale);
    if (!l || !ascAppId) return;
    setPublishing(locale); setPublishMsg(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const headers = { Authorization: `Bearer ${session?.access_token}`, apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' };
      const payload = {
        appId: ascAppId,
        localizations: [{ locale: l.locale, title: l.title, subtitle: l.subtitle, keywords: l.keywords, description: l.description, promotionalText: l.promotionalText }],
      };
      const doPublish = () => fetch(`${ASC_PROXY_URL}?action=publish-localizations`, {
        method: 'POST', headers, body: JSON.stringify(payload),
      });

      let r = await doPublish();
      let j = await r.json() as { editable?: boolean; published?: number; results?: { locale: string; ok: boolean; error?: string }[]; error?: string };

      // 100% auto: if the app is locked (live / in review), create a new editable
      // version on App Store Connect, then publish into it. The dev does nothing.
      if (r.status === 409 || j.editable === false) {
        setPublishMsg({ locale, ok: true, text: 'Création d’une nouvelle version sur App Store Connect…' });
        const cv = await fetch(`${ASC_PROXY_URL}?action=create-version`, {
          method: 'POST', headers, body: JSON.stringify({ appId: ascAppId }),
        });
        const cj = await cv.json() as { created?: boolean; versionString?: string; error?: string };
        if (cj.error) { setPublishMsg({ locale, ok: false, text: `Impossible de créer la nouvelle version : ${cj.error}` }); setPublishing(null); return; }
        r = await doPublish();
        j = await r.json();
      }

      if (j.error) { setPublishMsg({ locale, ok: false, text: j.error }); }
      else {
        const res = j.results?.[0];
        if (res && !res.ok) setPublishMsg({ locale, ok: false, text: res.error ?? 'Échec de la publication.' });
        else { setPublishMsg({ locale, ok: true, text: 'Publié sur l’App Store.' }); load(ascAppId, true, [locale]); }
      }
    } catch {
      setPublishMsg({ locale, ok: false, text: 'Erreur réseau. Réessaie.' });
    }
    setPublishing(null);
  };

  // Langues modifiées ou en brouillon, pas encore publiées.
  const dirtyLocs = useMemo(() => locs.filter((l) => isDirty(l)), [locs, isDirty]);
  const blockedLocs = useMemo(() => dirtyLocs.filter((l) => blockers(l).length > 0), [dirtyLocs]);
  const readyLocs = useMemo(() => dirtyLocs.filter((l) => blockers(l).length === 0), [dirtyLocs]);
  const [bulk, setBulk] = useState<{ running: boolean; done: number; total: number; ok: string[]; failed: { locale: string; error: string }[]; note?: string } | null>(null);

  // Avertit si on quitte la page avec des changements non publiés.
  useEffect(() => {
    if (dirtyLocs.length === 0) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirtyLocs.length]);

  // Publie toutes les langues prêtes en quelques appels (par paquets), crée la nouvelle
  // version si l'app est verrouillée, et rapporte le résultat langue par langue.
  const publishAll = async () => {
    if (!ascAppId || readyLocs.length === 0 || bulk?.running) return;
    const todo = readyLocs;
    setBulk({ running: true, done: 0, total: todo.length, ok: [], failed: [] });
    const ok: string[] = [];
    const failed: { locale: string; error: string }[] = [];
    let note: string | undefined;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const headers = { Authorization: `Bearer ${session?.access_token}`, apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' };
      const send = (chunk: Loc[]) => fetch(`${ASC_PROXY_URL}?action=publish-localizations`, {
        method: 'POST', headers,
        body: JSON.stringify({ appId: ascAppId, localizations: chunk.map((l) => ({ locale: l.locale, title: l.title, subtitle: l.subtitle, keywords: l.keywords, description: l.description, promotionalText: l.promotionalText })) }),
      });
      let versionChecked = false;
      for (let i = 0; i < todo.length; i += 6) {
        const chunk = todo.slice(i, i + 6);
        let r = await send(chunk);
        let j = await r.json() as { editable?: boolean; results?: { locale: string; ok: boolean; error?: string }[]; error?: string };
        if (!versionChecked && (r.status === 409 || j.editable === false)) {
          versionChecked = true;
          note = 'Nouvelle version créée automatiquement sur App Store Connect.';
          const cv = await fetch(`${ASC_PROXY_URL}?action=create-version`, { method: 'POST', headers, body: JSON.stringify({ appId: ascAppId }) });
          const cj = await cv.json() as { error?: string };
          if (cj.error) { for (const l of todo.slice(i)) failed.push({ locale: l.locale, error: `Nouvelle version impossible : ${cj.error}` }); break; }
          r = await send(chunk);
          j = await r.json();
        }
        if (j.error) { for (const l of chunk) failed.push({ locale: l.locale, error: j.error! }); }
        else {
          for (const l of chunk) {
            const res = j.results?.find((x) => x.locale === l.locale);
            if (res?.ok) ok.push(l.locale); else failed.push({ locale: l.locale, error: res?.error ?? 'Échec de la publication.' });
          }
        }
        setBulk({ running: true, done: Math.min(i + chunk.length, todo.length), total: todo.length, ok: [...ok], failed: [...failed] });
      }
    } catch {
      const left = todo.filter((l) => !ok.includes(l.locale) && !failed.some((f) => f.locale === l.locale));
      for (const l of left) failed.push({ locale: l.locale, error: 'Erreur réseau. Réessaie.' });
    }
    setBulk({ running: false, done: todo.length, total: todo.length, ok, failed, note });
    if (ok.length) load(ascAppId, true, ok);
  };

  // "Améliorer avec l'IA": rewrites this locale to maximise ASO, steering away
  // from the saturated keywords the free iTunes score flagged. KEEP-BEST: we score
  // the AI candidate on real iTunes data and only apply it if it's at least as good
  // as the current version, so "Améliorer" can never lower the score.
  const improveLoc = useCallback(async (locale: string): Promise<{ changes: string[]; improved: boolean; from: number; to: number }> => {
    const l = locs.find((x) => x.locale === locale);
    if (!l) return { changes: [], improved: false, from: 0, to: 0 };
    // Même calcul des deux côtés (tous les termes notés), sinon la comparaison ment.
    const aso = scores[locale]?.data?.allTerms ? scores[locale]?.data : (await requestScore(l)) ?? scores[locale]?.data;
    const oldScore = aso?.score ?? 0;
    const { data: { session } } = await supabase.auth.getSession();
    const r = await fetch('/api/improve-metadata', {
      method: 'POST',
      headers: { Authorization: `Bearer ${session?.access_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        locale: l.locale, label: localeMeta(l.locale).label, country: localeMeta(l.locale).country,
        fields: { title: l.title, subtitle: l.subtitle, keywords: l.keywords, description: l.description, promotional_text: l.promotionalText },
        weak: aso?.weak ?? [],
        keywords_analysis: (aso?.keywords ?? []).map((k) => ({ term: k.term, difficulty: k.difficulty, popularity: k.popularity, verdict: k.verdict })),
      }),
    });
    const j = await r.json() as { fields?: { title: string; subtitle: string; keywords: string; description: string; promotional_text: string }; changes?: string[]; error?: string };
    if (j.error || !j.fields) throw new Error(j.error ?? 'La génération a échoué.');
    const nf = j.fields;
    const candidate: Loc = { ...l, title: nf.title, subtitle: nf.subtitle, keywords: nf.keywords, description: nf.description, promotionalText: nf.promotional_text };
    const newData = await requestScore(candidate);
    const newScore = newData?.score ?? -1;
    if (newScore >= oldScore) {
      const patch: Partial<Loc> = { title: nf.title, subtitle: nf.subtitle, keywords: nf.keywords, description: nf.description, promotionalText: nf.promotional_text };
      updateLoc(locale, patch);
      if (newData) {
        scoreMemo[`${locale}|${clientHash(candidate)}`] = newData;
        scoredRef.current[locale] = clientHash(candidate);
        setScores((p) => ({ ...p, [locale]: { loading: false, data: newData } }));
      }
      return { changes: j.changes ?? [], improved: true, from: oldScore, to: newScore };
    }
    // The AI version scored lower: keep the user's current version untouched.
    return { changes: [], improved: false, from: oldScore, to: Math.max(0, newScore) };
  }, [locs, scores, requestScore]);

  const generateMissing = async () => {
    const base = locs.find((l) => l.title.trim()) ?? locs[0];
    if (!base) { setGenMsg('Renseigne d’abord une langue de base (titre).'); return; }
    if (missing.length === 0) { setGenMsg('Toutes les langues existent déjà.'); return; }
    setGenBusy(true); setGenMsg('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const r = await fetch('/api/generate-metadata', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session?.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          base: { locale: base.locale, title: base.title, subtitle: base.subtitle, keywords: base.keywords, description: base.description, promotional_text: base.promotionalText },
          targetLocales: missing.map((l) => ({ code: l.code, label: l.label })),
        }),
      });
      const j = await r.json() as { localizations?: Record<string, { title: string; subtitle: string; keywords: string; description: string; promotional_text: string }>; error?: string };
      if (j.error) { setGenMsg(j.error); setGenBusy(false); return; }
      const gen = j.localizations ?? {};
      const added: Loc[] = Object.entries(gen).map(([code, g]) => ({
        locale: code, title: g.title ?? '', subtitle: g.subtitle ?? '', keywords: g.keywords ?? '',
        description: g.description ?? '', promotionalText: g.promotional_text ?? '',
        localizationId: null, infoLocalizationId: null, isNew: true,
      }));
      const merged = [...locs, ...added].sort((a, b) => localeMeta(a.locale).label.localeCompare(localeMeta(b.locale).label));
      setLocs(merged);
      setGenMsg(`${added.length} langue(s) générée(s). Relis chaque carte puis publie.`);
      scoreAll(added);
    } catch {
      setGenMsg('La génération a échoué. Réessaie.');
    }
    setGenBusy(false);
  };

  if (apps.length === 0) {
    return (
      <div className="p-4 md:p-8">
        <h1 className="text-2xl font-semibold tracking-tight">Localisation</h1>
        <div className="mt-6">
          <EmptyState
            icon={Plus}
            title="Ajoute d'abord une app"
            description="Crée ton app depuis l'accueil pour gérer et publier ta fiche App Store dans toutes tes langues."
            action={<a href="/app" className="text-sm text-primary hover:underline">Aller à l&apos;accueil →</a>}
          />
        </div>
      </div>
    );
  }
  if (hasCreds === false || !ascAppId) {
    return (
      <div className="p-4 md:p-8">
        <h1 className="text-2xl font-semibold tracking-tight">Localisation</h1>
        <div className="mt-6">
          <EmptyState
            icon={Lock}
            title="Connecte App Store Connect"
            description={hasCreds === false
              ? 'Ajoute ta clé API App Store Connect dans les réglages pour charger tes fiches par langue.'
              : "Renseigne l'App ID App Store Connect de cette app dans la page Apps pour synchroniser tes fiches."}
            action={hasCreds === false
              ? <a href="/app/settings" className="text-sm text-primary hover:underline">Aller aux réglages →</a>
              : <a href="/app/settings/apps" className="text-sm text-primary hover:underline">Ouvrir Mes apps →</a>}
          />
        </div>
      </div>
    );
  }

  const editingLoc = editing ? locs.find((l) => l.locale === editing) : null;

  return (
    <div className="p-4 md:p-8 scrollbar-macos">
      <div className="flex items-end justify-between gap-4 mb-6 flex-wrap">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">Localisation</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Chaque langue est un marché. Clique une carte pour éditer titre, sous-titre, mots-clés, description, texte promo et screenshots, avec sa note ASO réelle, puis publie sur l&apos;App Store en 1 clic.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <Button variant="outline" size="sm" className="h-12 px-4" asChild>
            <Link href="/app/keywords/optimiser"><Wand2 className="h-4 w-4 mr-1.5 text-primary" />Optimiser par pays</Link>
          </Button>
          {locs.length > 0 && (
            <div
              className="flex items-center gap-3 rounded-xl border border-border/40 bg-card px-4 h-12 cursor-help"
              title={globalReady
                ? `Qualité moyenne de tes langues : ${aso.quality}/100 (les brouillons comptent à moitié). Couverture : ${Math.round(aso.coverage * 100)} % du marché App Store (les 175 vitrines, pondérées par leur taille, dont la langue principale existe dans ta fiche). Les langues non créées et les brouillons font baisser le score, mais légèrement (par la couverture), pas à parts égales avec une langue publiée.`
                : 'Analyse ASO en cours…'}
            >
              <div className="flex flex-col items-end">
                <span className="text-[11px] text-muted-foreground leading-none flex items-center gap-1">Score ASO global <Info className="h-3 w-3 opacity-60" /></span>
                <span className={`text-lg font-bold leading-tight ${globalReady ? scoreColor(globalScore) : 'text-muted-foreground'}`}>{globalReady ? globalScore : '…'}<span className="text-xs text-muted-foreground font-normal">/100</span></span>
              </div>
            </div>
          )}
        </div>
      </div>

      {locs.length > 0 && (
        <div className="bg-card border border-border/50 card-pop rounded-xl p-5 mb-6">
          <div className="flex items-center justify-between gap-4 mb-2.5 flex-wrap">
            <div>
              <p className="text-sm font-medium">Couverture du marché</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {presentKnown} / {ASC_LOCALES.length} langues App Store · {missing.length} pas encore créée{missing.length > 1 ? 's' : ''}. Tes langues sont la langue principale de vitrines qui pèsent {Math.floor(marketCov * 1000) / 10} % du marché (175 vitrines, pondérées par leur taille).
              </p>
            </div>
            <span className="text-2xl font-semibold tabular-nums shrink-0" title="Part du marché App Store dont la langue principale existe dans ta fiche">{Math.floor(marketCov * 1000) / 10}%</span>
          </div>
          <div className="h-2 rounded-full bg-accent overflow-hidden">
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.max(Math.floor(marketCov * 1000) / 10, 2)}%` }} />
          </div>
        </div>
      )}

      {(dirtyLocs.length > 0 || bulk) && (
        <div className="sticky top-2 z-30 mb-5 rounded-xl border border-primary/30 bg-card/95 backdrop-blur p-4 shadow-[0_6px_20px_rgba(0,0,0,0.10)]">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="min-w-0">
              <p className="text-sm font-medium">
                {dirtyLocs.length > 0
                  ? `${dirtyLocs.length} langue${dirtyLocs.length > 1 ? 's' : ''} pas encore publiée${dirtyLocs.length > 1 ? 's' : ''}`
                  : 'Publication terminée'}
              </p>
              {dirtyLocs.length > 0 && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  {readyLocs.length} prête{readyLocs.length > 1 ? 's' : ''} à partir en 1 clic
                  {blockedLocs.length > 0 && ` · ${blockedLocs.length} à corriger avant (limite dépassée ou titre vide)`}. Tant que tu ne publies pas, rien ne change sur l’App Store.
                </p>
              )}
            </div>
            {readyLocs.length > 0 && (
              <Button size="sm" onClick={publishAll} disabled={!!bulk?.running} className="h-9 shrink-0">
                {bulk?.running
                  ? <><RefreshCw className="h-4 w-4 mr-1.5 animate-spin" />Publication {bulk.done}/{bulk.total}…</>
                  : <><Upload className="h-4 w-4 mr-1.5" />Publier {readyLocs.length} langue{readyLocs.length > 1 ? 's' : ''}</>}
              </Button>
            )}
          </div>
          {blockedLocs.length > 0 && (
            <ul className="mt-2 space-y-1">
              {blockedLocs.slice(0, 6).map((l) => (
                <li key={l.locale} className="text-[11px] text-amber-600 flex gap-1.5">
                  <CircleAlert className="h-3.5 w-3.5 shrink-0 mt-px" />
                  <button type="button" className="text-left hover:underline" onClick={() => setEditing(l.locale)}>{localeMeta(l.locale).label} : {blockers(l).join(', ')}</button>
                </li>
              ))}
            </ul>
          )}
          {bulk && !bulk.running && (
            <div className="mt-2 space-y-1">
              {bulk.ok.length > 0 && <p className="text-[11px] text-emerald-600 flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5" />{bulk.ok.length} langue{bulk.ok.length > 1 ? 's' : ''} publiée{bulk.ok.length > 1 ? 's' : ''} sur l’App Store.{bulk.note ? ` ${bulk.note}` : ''}</p>}
              {bulk.failed.map((f) => (
                <p key={f.locale} className="text-[11px] text-destructive flex items-start gap-1.5"><CircleAlert className="h-3.5 w-3.5 shrink-0 mt-px" />{localeMeta(f.locale).label} : {f.error} (ta version reste ici, rien n’est perdu)</p>
              ))}
              <button type="button" className="text-[11px] text-muted-foreground hover:underline" onClick={() => setBulk(null)}>Fermer</button>
            </div>
          )}
        </div>
      )}

      {!editable && versionState && !lockNoticeHidden && (
        <div className="flex items-start gap-2 p-3 bg-muted/40 border border-border/40 rounded-lg mb-5">
          <Info className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
          <p className="text-xs text-muted-foreground leading-relaxed flex-1">
            Ton app est déjà en ligne, donc Apple verrouille le titre, le sous-titre et les mots-clés sur la version en cours. Tu n&apos;as rien à faire : quand tu publies, Appolyn <strong>crée automatiquement une nouvelle version</strong> sur App Store Connect et y applique tes changements. Le <strong>texte promotionnel</strong>, lui, part tout de suite.
          </p>
          <button
            onClick={() => { setLockNoticeHidden(true); if (typeof window !== 'undefined') localStorage.setItem(`metaLockNotice:hidden:${ascAppId}`, '1'); }}
            className="text-muted-foreground/60 hover:text-foreground shrink-0 -mt-0.5"
            title="Fermer" aria-label="Fermer cette notice"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 p-3 bg-destructive/10 border border-destructive/20 rounded-lg mb-5">
          <CircleAlert className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
          <p className="text-xs text-destructive leading-relaxed">{error}</p>
        </div>
      )}

      {locs.length === 0 ? (
        loading || hasCreds === null ? (
          <>
            <SkeletonBlock rows={1} className="mb-6" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {Array.from({ length: 8 }).map((_, i) => <SkeletonBlock key={i} rows={2} />)}
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-border/40 bg-card p-10 text-center">
            <p className="text-sm text-muted-foreground">Aucune localisation trouvée. Ajoute une langue pour commencer.</p>
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {locs.map((l) => {
            const m = localeMeta(l.locale);
            const s = scores[l.locale];
            const ready = !!s?.data;
            const sc = s?.data?.score ?? 0;
            const nIssues = s?.data?.issues.length ?? 0;
            const hover = (s?.data?.issues ?? []).slice(0, 6).map((it) => `• ${it}`).join('\n');
            return (
              <button
                key={l.locale}
                onClick={() => setEditing(l.locale)}
                className="group text-left rounded-xl border border-border/50 bg-card p-4 relative shadow-[0_2px_10px_rgba(0,0,0,0.05)] hover:shadow-[0_6px_20px_rgba(0,0,0,0.10)] hover:-translate-y-0.5 hover:border-primary/40 transition-all duration-200"
              >
                <div className="absolute top-3 right-3" title={ready ? (nIssues ? hover : 'Bien optimisé') : 'Analyse ASO en cours'}>
                  {!ready ? (
                    <RefreshCw className="h-3.5 w-3.5 text-muted-foreground/50 animate-spin" />
                  ) : nIssues > 0 ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                      <span className={`h-2 w-2 rounded-full ${dotColor(sc)}`} />{nIssues}
                    </span>
                  ) : (
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  )}
                </div>
                <div className="flex items-center gap-2 mb-2.5 pr-8">
                  <span className="text-base leading-none" aria-hidden>{flagEmoji(m.country)}</span>
                  <span className="text-xs text-muted-foreground truncate">{m.label}</span>
                  {l.isNew ? <span className="text-[10px] rounded bg-primary/10 text-primary px-1.5 py-0.5">brouillon</span>
                    : isDirty(l) && <span className="text-[10px] rounded bg-amber-500/10 text-amber-600 px-1.5 py-0.5">modifiée</span>}
                </div>
                <p className="text-sm font-medium truncate">{l.title || <span className="text-muted-foreground/60">Sans titre</span>}</p>
                <p className="text-xs text-muted-foreground truncate mt-0.5">{l.subtitle || 'Pas de sous-titre'}</p>
                <div className="mt-3 flex items-center gap-1.5">
                  {ready ? (
                    <><span className={`text-xs font-semibold ${scoreColor(sc)}`}>{sc}</span><span className="text-[11px] text-muted-foreground">/100 ASO</span></>
                  ) : (
                    <span className="h-3 w-20 rounded bg-muted animate-pulse" aria-label="Note ASO en cours de calcul" />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {missing.length > 0 && (
        <div className="mt-8">
          <div className="flex items-end justify-between gap-3 mb-3 flex-wrap">
            <div>
              <h2 className="text-sm font-medium">Marchés à conquérir <span className="text-muted-foreground font-normal">({missing.length})</span></h2>
              <p className="text-xs text-muted-foreground mt-0.5">Ces langues ne sont pas encore sur ta fiche, <span className="text-foreground font-medium">classées par taille de marché</span> (attaque les plus gros d&apos;abord, là où est le revenu). Clique une carte pour la créer, ou génère-les toutes d&apos;un coup avec l&apos;IA.</p>
            </div>
            <Button size="sm" onClick={generateMissing} disabled={genBusy} className="h-9 shrink-0">
              {genBusy ? <><RefreshCw className="h-4 w-4 mr-1.5 animate-spin" />Génération...</> : <><Sparkles className="h-4 w-4 mr-1.5" />Générer les {missing.length} manquantes (IA)</>}
            </Button>
          </div>
          {genMsg && <p className="text-xs text-muted-foreground mb-3">{genMsg}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {[...missing].sort((a, b) => marketWeight(b.country) - marketWeight(a.country)).map((l) => (
              <button
                key={l.code}
                onClick={() => addLocale(l.code)}
                title={`Créer la fiche ${l.label}`}
                className="group text-left rounded-xl border border-dashed border-border/60 bg-card/40 p-4 relative opacity-70 hover:opacity-100 hover:border-primary/40 hover:bg-card transition-all duration-200"
              >
                <div className="absolute top-3 right-3 text-muted-foreground/50 group-hover:text-primary">
                  <Plus className="h-4 w-4" />
                </div>
                <div className="flex items-center gap-2 mb-2.5 pr-8">
                  <span className="text-base leading-none grayscale group-hover:grayscale-0 transition-all" aria-hidden>{flagEmoji(l.country)}</span>
                  <span className="text-xs text-muted-foreground truncate">{l.label}</span>
                  {marketWeight(l.country) >= 50 && <span className="text-[9px] font-semibold uppercase tracking-wide rounded px-1.5 py-0.5 bg-primary/10 text-primary shrink-0">Gros marché</span>}
                </div>
                <p className="text-sm font-medium text-muted-foreground/60">Non créée</p>
                <p className="text-xs text-muted-foreground/50 truncate mt-0.5">Clique pour créer cette fiche</p>
                <div className="mt-3 flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-muted-foreground/40">—</span>
                  <span className="text-[11px] text-muted-foreground/40">/100 ASO</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {editingLoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={() => { const lc = editingLoc.locale; setEditing(null); const cur = locs.find((x) => x.locale === lc); if (cur) scoreLocale(cur); }} />
          <div className="relative w-full max-w-5xl max-h-[88vh] overflow-hidden rounded-2xl bg-background border border-border shadow-2xl scrollbar-macos">
            <LocaleEditor
              loc={editingLoc}
              ascAppId={ascAppId}
              aso={scores[editingLoc.locale]?.data}
              scoring={!!scores[editingLoc.locale]?.loading}
              editable={editable}
              publishing={publishing === editingLoc.locale}
              publishMsg={publishMsg && publishMsg.locale === editingLoc.locale ? publishMsg : null}
              onChange={(patch) => updateLoc(editingLoc.locale, patch)}
              onClose={() => { const lc = editingLoc.locale; setEditing(null); const cur = locs.find((x) => x.locale === lc); if (cur) scoreLocale(cur); }}
              onPublish={() => publishOne(editingLoc.locale)}
              onImprove={() => improveLoc(editingLoc.locale)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function LocaleEditor({ loc, ascAppId, aso, scoring, editable, publishing, publishMsg, onChange, onClose, onPublish, onImprove }: {
  loc: Loc;
  ascAppId: string;
  aso?: AsoData;
  scoring: boolean;
  editable: boolean;
  publishing: boolean;
  publishMsg: { ok: boolean; text: string } | null;
  onChange: (patch: Partial<Loc>) => void;
  onClose: () => void;
  onPublish: () => void;
  onImprove: () => Promise<{ changes: string[]; improved: boolean; from: number; to: number }>;
}) {
  const m = localeMeta(loc.locale);
  const [improving, setImproving] = useState(false);
  const [improveMsg, setImproveMsg] = useState<{ tone: 'success' | 'info' | 'error'; text: string; changes: string[] } | null>(null);

  const runImprove = async () => {
    setImproving(true); setImproveMsg(null);
    try {
      const res = await onImprove();
      if (res.improved) {
        setImproveMsg({ tone: 'success', text: `Score amélioré : ${res.from} → ${res.to}/100. Relis avant de publier.`, changes: res.changes });
      } else {
        setImproveMsg({ tone: 'info', text: `L’IA n’a pas dépassé ton score actuel (${res.from}/100). J’ai gardé ta version telle quelle.`, changes: [] });
      }
    } catch (e) {
      setImproveMsg({ tone: 'error', text: e instanceof Error ? e.message : 'La génération a échoué.', changes: [] });
    }
    setImproving(false);
  };

  const kws = aso?.keywords ?? [];
  const kwClean = loc.keywords.trim() ? cleanKeywords({ title: loc.title, subtitle: loc.subtitle, keywords: loc.keywords }) : null;
  const budget = keywordFieldBudget({ title: loc.title, subtitle: loc.subtitle, keywords: loc.keywords });
  const sf = storefrontsForLocale(loc.locale);
  const sfTitle = [
    sf.primaryIn.length ? `Langue principale : ${sf.primaryIn.map(countryName).join(', ')}.` : '',
    sf.secondaryIn.length ? `Lue en plus : ${sf.secondaryIn.map(countryName).join(', ')}.` : '',
  ].filter(Boolean).join(' ') || 'Aucune vitrine ne lit cette langue (table d’Apple).';
  // Ancien calcul (10 premiers termes, rang sur 50) tant que la note complète n'est pas arrivée.
  const depth = aso?.allTerms === false ? 50 : RANK_DEPTH;
  // Jetons notés pendant la frappe (MobileAction) : chaque terme du champ, coloré par sa
  // dernière note connue ; un terme tapé depuis est « à noter » jusqu'à la fermeture.
  const noteOf = new Map(kws.map((k) => [k.term.toLowerCase(), k]));
  const tokens = loc.keywords.split(',').map((t) => t.trim()).filter(Boolean);
  const tokenTone = (t: string) => {
    const k = noteOf.get(t.toLowerCase());
    if (!k || k.measured === false) return 'border-dashed border-muted-foreground/40 text-muted-foreground';
    if (k.rank != null && k.rank <= 10) return 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
    if (k.popularity >= 20 && k.difficulty < 75) return 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300';
    if (k.popularity < 6) return 'border-border bg-muted text-muted-foreground';
    return 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300';
  };
  const tokenTitle = (t: string) => {
    const k = noteOf.get(t.toLowerCase());
    return k && k.measured !== false ? `Estimation ${k.popularity} · difficulté ${k.difficulty} · ${k.rank ? `#${k.rank}` : 'non classé'}` : 'Pas encore noté : la note arrive à la fermeture de la fiche.';
  };

  // Screenshots DÉDIÉS à cette langue (l'edge get-screenshots accepte un locale).
  // Chaque langue a ses propres captures sur l'App Store : on les montre ici.
  const [shots, setShots] = useState<string[] | null>(null);
  const [zoom, setZoom] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!ascAppId) { setShots([]); return; }
      setShots(null);
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const r = await fetch(`${ASC_PROXY_URL}?action=get-screenshots`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${session?.access_token}`, apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify({ appId: ascAppId, locale: loc.locale }),
        });
        const j = await r.json() as { sets?: { screenshots: { url: string | null }[] }[] };
        if (cancelled) return;
        setShots((j.sets ?? []).flatMap((s) => s.screenshots.filter((x) => x.url).map((x) => x.url as string)));
      } catch { if (!cancelled) setShots([]); }
    })();
    return () => { cancelled = true; };
  }, [ascAppId, loc.locale]);

  return (
    <div className="flex flex-col max-h-[88vh]">
      {/* Top bar: language · score · "Améliorer avec l'IA" · close */}
      <div className="flex items-center gap-3 p-4 pl-6 border-b border-border">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-xl leading-none shrink-0" aria-hidden>{flagEmoji(m.country)}</span>
          <div className="min-w-0">
            <p className="text-sm font-medium truncate">{m.label}</p>
            <p className="text-[11px] text-muted-foreground truncate cursor-help" title={sfTitle}>
              {loc.locale}{loc.isNew ? ' · nouveau brouillon' : ''} · <Info className="inline h-3 w-3 -mt-px opacity-70" /> principale dans {sf.primaryIn.length} vitrine{sf.primaryIn.length > 1 ? 's' : ''}{sf.secondaryIn.length ? `, lue aussi dans ${sf.secondaryIn.length}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 ml-auto shrink-0">
          {scoring && !aso ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"><RefreshCw className="h-3.5 w-3.5 animate-spin" />Analyse...</span>
          ) : aso ? (
            <span className="inline-flex items-baseline gap-1" title={aso.verdict}>
              <span className={`text-xl font-bold leading-none ${scoreColor(aso.score)}`}>{aso.score}</span>
              <span className="text-[11px] text-muted-foreground">/100</span>
            </span>
          ) : null}
          <Button onClick={runImprove} disabled={improving} size="sm" className="h-8">
            {improving ? <><RefreshCw className="h-3.5 w-3.5 mr-1.5 animate-spin" />Optimisation...</> : <><Sparkles className="h-3.5 w-3.5 mr-1.5" />Améliorer avec l&apos;IA</>}
          </Button>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="h-5 w-5" /></button>
        </div>
      </div>

      <div className="grid lg:grid-cols-[1fr_340px] gap-6 p-6 flex-1 min-h-0 overflow-y-auto scrollbar-macos">
        {/* Left: the fields */}
        <div className="space-y-5 min-w-0 order-2 lg:order-1">
          {improveMsg && (
            <div className={`rounded-xl border p-3 text-[11px] ${improveMsg.tone === 'success' ? 'border-emerald-500/30 bg-emerald-500/5' : improveMsg.tone === 'info' ? 'border-amber-500/30 bg-amber-500/5' : 'border-destructive/30 bg-destructive/5'}`}>
              <p className={`flex items-center gap-1.5 font-medium ${improveMsg.tone === 'success' ? 'text-emerald-600' : improveMsg.tone === 'info' ? 'text-amber-600' : 'text-destructive'}`}>
                {improveMsg.tone === 'success' ? <CheckCircle2 className="h-3.5 w-3.5" /> : <CircleAlert className="h-3.5 w-3.5" />}{improveMsg.text}
              </p>
              {improveMsg.changes.length > 0 && (
                <ul className="mt-2 space-y-1 text-muted-foreground">
                  {improveMsg.changes.map((c, i) => <li key={i} className="flex gap-1.5"><span className="text-primary shrink-0">•</span><span>{c}</span></li>)}
                </ul>
              )}
            </div>
          )}
          <Field label="Titre" value={loc.title} max={LIMITS.title} onChange={(v) => onChange({ title: v })} />
          <Field label="Sous-titre" value={loc.subtitle} max={LIMITS.subtitle} onChange={(v) => onChange({ subtitle: v })} />
          <Field label="Mots-clés" value={loc.keywords} max={LIMITS.keywords} onChange={(v) => onChange({ keywords: v })} hint="Séparés par des virgules, sans espace. iOS uniquement."
            extra={<>
            {tokens.length > 0 && (
              <div className="flex flex-wrap gap-1" aria-label="Termes du champ et leur note">
                {tokens.map((t, i) => <span key={`${t}-${i}`} title={tokenTitle(t)} className={`rounded-md border px-1.5 py-0.5 text-[11px] cursor-help ${tokenTone(t)}`}>{t}</span>)}
              </div>
            )}
            {kwClean && (kwClean.removed.length > 0 || kwClean.charsSaved > 0) ? (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-2.5 text-[11px] space-y-1.5">
                <p className="text-muted-foreground">
                  {kwClean.removed.length > 0
                    ? <>À retirer : {kwClean.removed.map((r) => `${r.term} (${r.reason})`).join(' · ')}. </>
                    : <>Des espaces inutiles se glissent dans le champ. </>}
                  Tu récupères <strong className="text-foreground">{kwClean.charsSaved} caractère{kwClean.charsSaved > 1 ? 's' : ''}</strong> pour d&apos;autres mots-clés.
                </p>
                <Button type="button" size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => onChange({ keywords: kwClean.cleaned })}>
                  <Sparkles className="h-3 w-3 mr-1.5" />Nettoyer le champ
                </Button>
              </div>
            ) : null}
            </>} />
          <Field label="Description" value={loc.description} max={LIMITS.description} onChange={(v) => onChange({ description: v })} textarea rows={8} />
          <Field label="Texte promotionnel" value={loc.promotionalText} max={LIMITS.promotional_text} onChange={(v) => onChange({ promotionalText: v })} textarea rows={3} hint="Modifiable sans nouvelle version de l'app." />

          <CombinationsTable fields={{ title: loc.title, subtitle: loc.subtitle, keywords: loc.keywords }} country={scoringCountryForLocale(loc.locale)} ascAppId={ascAppId} />

          {/* Screenshots dédiés à CETTE langue (l'App Store stocke les captures par langue) */}
          <div className="space-y-1.5">
            <Label className="text-xs">Screenshots de cette langue</Label>
            {shots === null ? (
              <div className="flex gap-2" aria-busy="true" aria-label="Captures en cours de lecture">
                {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-40 w-[74px] rounded-lg bg-muted animate-pulse shrink-0" />)}
              </div>
            ) : shots.length === 0 ? (
              <p className="text-[11px] text-muted-foreground">Aucune capture pour cette langue. Génère-les depuis la page « Screenshots » (traduction automatique des accroches dans cette langue), puis publie-les.</p>
            ) : (
              <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-macos">
                {shots.slice(0, 12).map((u, i) => (
                  <button key={i} type="button" onClick={() => setZoom(u)} className="shrink-0 rounded-lg overflow-hidden border border-border/40 cursor-zoom-in" title="Agrandir">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={u} alt="" className="h-40 w-auto object-contain bg-muted/30" loading="lazy" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: your keywords with real Pop. / Diff. / Rank, then structural fixes */}
        <div className="order-1 lg:order-2 lg:sticky lg:top-0 self-start space-y-3">
          <div className="rounded-xl border border-border/40 bg-card p-3.5">
            <div className="flex items-baseline justify-between gap-2 mb-1">
              <p className="text-[11px] font-medium">Tes mots-clés{kws.length > 0 && <span className="text-muted-foreground font-normal"> · {kws.length} terme{kws.length > 1 ? 's' : ''} noté{kws.length > 1 ? 's' : ''}</span>}</p>
              {loc.keywords.trim() && (
                <span className="text-[10px] text-muted-foreground tabular-nums shrink-0 cursor-help"
                  title={`${budget.used}/${LIMITS.keywords} caractères utilisés. ${budget.saved} caractère(s) économisé(s) en nettoyant le champ (doublons, mots déjà dans le titre ou le sous-titre, espaces), ${budget.free} libre(s) aujourd’hui.`}>
                  <span className={budget.saved > 0 ? 'text-amber-600 font-medium' : ''}>{budget.saved} économisé{budget.saved > 1 ? 's' : ''}</span>, {budget.free} libre{budget.free > 1 ? 's' : ''}
                </span>
              )}
            </div>
            {aso?.allTerms === false && (
              <p className="text-[10px] text-muted-foreground mb-1.5 inline-flex items-center gap-1"><RefreshCw className="h-2.5 w-2.5 animate-spin" />Notation de tous les termes (pas seulement les 10 premiers), rang sur 200…</p>
            )}
            {scoring && kws.length === 0 ? (
              <div className="space-y-2 pt-1" aria-busy="true">
                {Array.from({ length: 5 }).map((_, i) => <div key={i} className="flex items-center gap-2"><span className="h-3 flex-1 rounded bg-muted animate-pulse" /><span className="h-3 w-12 rounded bg-muted animate-pulse" /><span className="h-3 w-12 rounded bg-muted animate-pulse" /></div>)}
              </div>
            ) : kws.length === 0 ? (
              <p className="text-[11px] text-muted-foreground">Renseigne tes mots-clés pour voir leur estimation, leur difficulté et ton rang.</p>
            ) : (
              <>
                <div className="flex items-center gap-2 text-[9px] uppercase tracking-wide text-muted-foreground pb-1.5 mb-1 border-b border-border/40">
                  <span className="flex-1 min-w-0">Mot-clé</span>
                  <span className="w-[76px] shrink-0 inline-flex items-center gap-1">Estim. <EstimateBadge /></span>
                  <span className="w-[76px] shrink-0">Difficulté</span>
                  <span className="w-[76px] text-right shrink-0">Rang</span>
                </div>
                <div className="space-y-1.5 max-h-[340px] overflow-y-auto scrollbar-macos pr-0.5">
                  {kws.map((k) => (
                    <div key={k.term} className="flex items-center gap-2 text-[12px]">
                      <span className="flex-1 truncate min-w-0" title={k.term}>{k.term}</span>
                      <span className="w-[76px] shrink-0">{k.measured === false ? <span className="text-[10px] text-muted-foreground">pas relevé</span> : <MetricBar kind="estimate" value={k.popularity} />}</span>
                      <span className="w-[76px] shrink-0">{k.measured === false ? <span className="text-[10px] text-muted-foreground">pas relevé</span> : <MetricBar kind="difficulty" value={k.difficulty} />}</span>
                      <span className="w-[76px] flex justify-end shrink-0"><RankCell rank={k.rank} measured={k.measured !== false} depth={depth} /></span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Structural fixes */}
          {aso && aso.issues.length > 0 && (
            <div className="rounded-xl border border-border/40 bg-card p-3.5">
              <p className="text-[11px] font-medium mb-2">À corriger</p>
              <ul className="space-y-1.5">
                {aso.issues.slice(0, 6).map((it, i) => (
                  <li key={i} className="flex items-start gap-2 text-[11px]"><span className="text-amber-500 font-bold shrink-0">!</span><span className="text-muted-foreground">{it}</span></li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <div className="px-6 py-4 bg-background border-t border-border flex items-center gap-3">
        <Button onClick={onPublish} disabled={publishing} className="h-9">
          {publishing ? <><RefreshCw className="h-3.5 w-3.5 mr-1.5 animate-spin" />Publication...</> : <><Upload className="h-3.5 w-3.5 mr-1.5" />Publier sur l&apos;App Store</>}
        </Button>
        {publishMsg && (
          <span className={`flex items-center gap-1.5 text-xs ${publishMsg.ok ? 'text-emerald-500' : 'text-destructive'}`}>
            {publishMsg.ok ? <CheckCircle2 className="h-4 w-4" /> : <CircleAlert className="h-4 w-4" />}
            {publishMsg.text}
          </span>
        )}
        {!editable && <span className="text-[11px] text-muted-foreground">Version en lecture seule</span>}
      </div>

      {zoom && <Lightbox src={zoom} onClose={() => setZoom(null)} />}
    </div>
  );
}

