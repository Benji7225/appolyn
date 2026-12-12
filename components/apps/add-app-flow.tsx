'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CircleCheck, Code2, Sparkles, Search, X, Star, ArrowLeft, ExternalLink, Check, Loader2, Circle, CircleAlert,
  RefreshCw, Info, KeyRound, Apple,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Segmented } from '@/components/marketing/kpi';
import { AppIcon } from '@/components/apps/app-icon';
import { countryName, flagEmoji, MAIN_STOREFRONTS } from '@/lib/countries-fr';
import {
  searchStore, lookupStore, lookupBundle, listApps, hasAscKey, listAscApps, createApp, readListing, addCompetitors,
  refreshCompetitors, siteDraft, proposeKeywords, rememberCountry, bigIcon, looksLikeStoreId,
  type StoreApp, type AscApp, type StoreSimilar,
} from '@/lib/app-setup';
import type { App } from '@/lib/database.types';

// Ajout d'une app, de « où en est ton app » jusqu'à l'app prête. Chaque écran est copié
// (autopilote/specs/creer-app.md § 2.2) :
// - « Où en est ton app aujourd'hui ? » en 3 cartes : Superwall (where-is-your-app.jpg) ; la 3e
//   carte reprend la réponse « Non » de la question dropshipping de Shopify 2022 ;
// - recherche : pays d'AppTweak (« Search for an app in 🇺🇸 United States »), lien ou identifiant
//   collé d'Astro et Superwall, ligne de résultat d'Appfigures (icône + badge du store, partie
//   tapée surlignée, « Éditeur · iOS ») avec la note d'Astro, repli « Create "x" manually » de Superwall ;
// - confirmation avec « Not my app » et formulaire « Still in development » : Superwall ;
// - concurrents : AppTweak (« Choose up to 24 competitors from our suggestions », « 3 out of 24
//   selected », « You can always change or add competitors later ») ;
// - préparation : Superwall (« Each step shows here as it finishes. », une ligne par étape).
// Rien n'écrit chez Apple. Rien n'est créé avant « Ajouter » ; ensuite chaque étape faite reste.

export type FlowStart = 'where' | 'search' | 'dev';
type Stage = 'where' | 'search' | 'confirm' | 'dev' | 'competitors' | 'preparing';
type Choice = 'live' | 'dev' | 'none';
const MAX_COMPETITORS = 24;
const nf = (n: number) => n.toLocaleString('fr-FR');
const rating = (r: number | null, n: number | null) => (r != null && (n ?? 0) > 0
  ? `${r.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} (${nf(n ?? 0)})` : null);

function defaultCountry(): string {
  try {
    const region = (navigator.language.split('-')[1] ?? '').toLowerCase();
    if (MAIN_STOREFRONTS.includes(region)) return region;
  } catch { /* serveur */ }
  return 'fr';
}

/** Partie tapée surlignée en jaune, comme Appfigures. */
function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q || looksLikeStoreId(q)) return <>{text}</>;
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return <>{text}</>;
  return <>{text.slice(0, i)}<mark className="bg-yellow-200/70 text-inherit rounded-[3px] px-px dark:bg-yellow-500/30">{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>;
}

/** Icône avec le petit badge App Store en bas à gauche (Appfigures). */
function StoreIcon({ src, name, size = 40 }: { src: string; name: string; size?: number }) {
  return (
    <span className="relative shrink-0" style={{ width: size, height: size }}>
      <AppIcon src={src} name={name} size={size} />
      <span className="absolute -bottom-1 -left-1 h-4 w-4 rounded-full bg-sky-500 ring-2 ring-background inline-flex items-center justify-center" title="App Store">
        <Apple className="h-2.5 w-2.5 text-white" />
      </span>
    </span>
  );
}

function CountryPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const list = MAIN_STOREFRONTS.includes(value) ? MAIN_STOREFRONTS : [value, ...MAIN_STOREFRONTS];
  return (
    <label className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground">
      Chercher dans l&apos;App Store
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Pays de l'App Store"
        className="h-8 rounded-md border border-input bg-background px-2 text-[13px] text-foreground focus:outline-none focus:ring-1 focus:ring-ring">
        {list.map((c) => <option key={c} value={c}>{flagEmoji(c)} {countryName(c)}</option>)}
      </select>
    </label>
  );
}

type Line = { key: string; title: string; state: 'todo' | 'run' | 'ok' | 'warn' | 'info'; detail: string; action?: { label: string; href: string } };

export function AddAppFlow({ start = 'where', variant = 'dialog', onCancel, onCreated, onDone, onNoApp }: {
  start?: FlowStart; variant?: 'dialog' | 'page';
  onCancel?: () => void; onCreated?: (app: App) => void; onDone: (app: App) => void; onNoApp: () => void;
}) {
  const [stage, setStage] = useState<Stage>(start === 'search' ? 'search' : start === 'dev' ? 'dev' : 'where');
  const [choice, setChoice] = useState<Choice | null>(start === 'search' ? 'live' : start === 'dev' ? 'dev' : null);
  const [country, setCountry] = useState('fr');
  useEffect(() => { setCountry(defaultCountry()); }, []);

  // Ce qui existe déjà (apps ajoutées, clé et apps App Store Connect).
  const [existing, setExisting] = useState<{ asc: Set<string>; bundles: Set<string> }>({ asc: new Set(), bundles: new Set() });
  const [ascKey, setAscKey] = useState<boolean | null>(null);
  const [ascApps, setAscApps] = useState<AscApp[] | null>(null);
  useEffect(() => {
    let off = false;
    (async () => {
      try {
        const apps = await listApps();
        if (off) return;
        setExisting({ asc: new Set(apps.map((a) => a.asc_app_id).filter(Boolean)), bundles: new Set(apps.map((a) => a.bundle_id.toLowerCase()).filter(Boolean)) });
      } catch { /* la liste sert seulement à griser */ }
      const key = await hasAscKey().catch(() => false);
      if (off) return;
      setAscKey(key);
      if (key) { const l = await listAscApps(); if (!off) setAscApps(l ?? []); } else setAscApps([]);
    })();
    return () => { off = true; };
  }, []);
  const ascNotAdded = (ascApps ?? []).filter((a) => !existing.asc.has(a.id));
  const isAdded = useCallback((s: { id?: string; bundleId?: string }) =>
    (!!s.id && existing.asc.has(s.id)) || (!!s.bundleId && existing.bundles.has(s.bundleId.toLowerCase())), [existing]);

  /* ── Recherche ── */
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<StoreApp[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [retry, setRetry] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (stage === 'search') setTimeout(() => inputRef.current?.focus(), 50); }, [stage]);
  useEffect(() => {
    if (stage !== 'search') return;
    const q = query.trim();
    if (q.length < 2) { setResults(null); setSearching(false); setSearchError(''); return; }
    setSearching(true); setSearchError('');
    let off = false;
    const t = setTimeout(async () => {
      try { const r = await searchStore(q, country); if (!off) setResults(r); }
      catch { if (!off) { setSearchError('La recherche App Store ne répond pas.'); setResults(null); } }
      if (!off) setSearching(false);
    }, 300);
    return () => { off = true; clearTimeout(t); };
  }, [query, country, stage, retry]);

  /* ── Confirmation ── */
  const [picked, setPicked] = useState<StoreApp | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pick = (a: StoreApp) => { setPicked(a); setError(''); setStage('confirm'); };

  /* ── En développement ── */
  const [devPlatform, setDevPlatform] = useState<'ios' | 'android' | 'both'>('ios');
  const [devName, setDevName] = useState('');
  const [devBundle, setDevBundle] = useState('');
  const [bundleMatch, setBundleMatch] = useState<StoreApp | null | 'checking'>(null);
  const [rejected, setRejected] = useState<Set<string>>(new Set());
  const bundleOk = !devBundle.trim() || /^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(devBundle.trim());
  const ascMatch = useMemo(() => (ascApps ?? []).find((a) => devBundle.trim() && a.bundleId.toLowerCase() === devBundle.trim().toLowerCase()) ?? null, [ascApps, devBundle]);
  useEffect(() => {
    if (stage !== 'dev') return;
    const b = devBundle.trim();
    if (!b || !bundleOk || devPlatform === 'android') { setBundleMatch(null); return; }
    setBundleMatch('checking');
    let off = false;
    const t = setTimeout(async () => {
      const m = await lookupBundle(b, country).catch(() => null);
      if (!off) setBundleMatch(m && !rejected.has(m.id) ? m : null);
    }, 450);
    return () => { off = true; clearTimeout(t); };
  }, [devBundle, bundleOk, devPlatform, country, stage, rejected]);

  /* ── Création, concurrents, préparation ── */
  const [created, setCreated] = useState<App | null>(null);
  const [suggestions, setSuggestions] = useState<StoreSimilar[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [compQuery, setCompQuery] = useState('');
  const [compResults, setCompResults] = useState<StoreSimilar[]>([]);
  const [compSearching, setCompSearching] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [prepDone, setPrepDone] = useState(false);
  const listingRef = useRef<Awaited<ReturnType<typeof readListing>>>(null);

  const finishCreate = async (a: App, storeId: string | null) => {
    setCreated(a);
    rememberCountry(a.id, country);
    onCreated?.(a);
    if (storeId) {
      const l = await readListing(storeId, country).catch(() => null);
      listingRef.current = l;
      const sims = (l?.similar ?? []).filter((s) => !isAdded({ id: s.id }));
      if (sims.length) {
        setSuggestions(sims);
        setSelected(sims.slice(0, 3).map((s) => s.id));
        setStage('competitors');
        return;
      }
    }
    void prepare(a, []);
  };

  const addPicked = async () => {
    if (!picked) return;
    setBusy(true); setError('');
    try {
      const a = await createApp({ name: picked.name, bundleId: picked.bundleId, platform: 'ios', ascAppId: picked.id, iconUrl: picked.icon ? bigIcon(picked.icon) : '', storeUrl: picked.url });
      await finishCreate(a, picked.id);
    } catch (e) { setError(e instanceof Error ? e.message : 'Ajout impossible.'); }
    setBusy(false);
  };

  const addDev = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!devName.trim() || !bundleOk) return;
    setBusy(true); setError('');
    try {
      const a = await createApp({ name: devName, bundleId: devBundle, platform: devPlatform, ascAppId: ascMatch?.id ?? '' });
      await finishCreate(a, null);
    } catch (err) { setError(err instanceof Error ? err.message : 'Ajout impossible.'); }
    setBusy(false);
  };

  useEffect(() => {
    if (stage !== 'competitors') return;
    const q = compQuery.trim();
    if (q.length < 2) { setCompResults([]); setCompSearching(false); return; }
    setCompSearching(true);
    let off = false;
    const t = setTimeout(async () => {
      const r = await searchStore(q, country).catch(() => []);
      if (!off) {
        setCompResults(r.filter((x) => x.id !== created?.asc_app_id).map((x) => ({ id: x.id, title: x.name, subtitle: x.seller, iconUrl: x.icon, rating: x.rating, ratingCount: x.ratingCount })));
        setCompSearching(false);
      }
    }, 300);
    return () => { off = true; clearTimeout(t); };
  }, [compQuery, country, stage, created?.asc_app_id]);

  const toggleComp = (s: StoreSimilar) => {
    setSuggestions((cur) => (cur.some((x) => x.id === s.id) ? cur : [s, ...cur]));
    setSelected((cur) => (cur.includes(s.id) ? cur.filter((x) => x !== s.id) : cur.length >= MAX_COMPETITORS ? cur : [...cur, s.id]));
  };

  const prepare = async (a: App, comps: { id: string; title: string }[]) => {
    setStage('preparing'); setPrepDone(false);
    const storeId = a.asc_app_id && /^\d{6,}$/.test(a.asc_app_id) ? a.asc_app_id : '';
    const live = !!a.store_url;
    const where = `${flagEmoji(country)} ${countryName(country)}`;
    const platformLabel = a.platform === 'both' ? 'iOS et Android' : a.platform === 'android' ? 'Android' : 'iOS';
    const init: Line[] = [
      { key: 'app', title: 'Ton app', state: 'ok', detail: `${a.name} · ${a.bundle_id || 'bundle ID à venir'} · ${platformLabel}` },
      { key: 'fiche', title: 'Fiche App Store', state: live ? 'run' : 'info', detail: live ? `Lecture sur l'App Store ${where}` : 'Pas encore publiée : elle se lira toute seule dès sa sortie.' },
      { key: 'asc', title: 'App Store Connect', state: 'run', detail: 'Vérification de ta clé' },
      { key: 'competitors', title: 'Concurrents', state: comps.length ? 'run' : 'info', detail: comps.length ? `Ajout de ${comps.length} concurrent${comps.length > 1 ? 's' : ''}` : live ? 'Aucun pour l\'instant : tu les choisiras dans Concurrents.' : 'Ils se proposeront dès que ta fiche sera en ligne.' },
      { key: 'site', title: 'Site', state: storeId ? 'run' : 'info', detail: storeId ? 'Construction du brouillon depuis ta fiche' : 'Il se construira dès que ta fiche existera.' },
      { key: 'keywords', title: 'Mots-clés', state: storeId ? 'run' : 'info', detail: storeId ? 'Lecture des mots de ta fiche' : 'Ils se proposeront dès que ta fiche existera.' },
    ];
    setLines(init);
    const set = (key: string, patch: Partial<Line>) => setLines((cur) => cur.map((l) => (l.key === key ? { ...l, ...patch } : l)));

    const tasks: Promise<unknown>[] = [];
    if (live && storeId) {
      tasks.push((async () => {
        const l = listingRef.current ?? await readListing(storeId, country).catch(() => null);
        if (!l) { set('fiche', { state: 'warn', detail: `Introuvable sur l'App Store ${where} : essaie un autre pays dans Mes apps.` }); return; }
        const r = rating(l.rating, l.ratingCount);
        set('fiche', { state: 'ok', detail: `Lue sur l'App Store ${where} : ${l.languages.length || 1} langue${l.languages.length > 1 ? 's' : ''}, ${l.screenshots} capture${l.screenshots > 1 ? 's' : ''}${r ? `, note ${r}` : ', pas encore de note'}.` });
      })());
    }
    tasks.push((async () => {
      const key = ascKey ?? await hasAscKey().catch(() => false);
      if (!key) { set('asc', { state: 'warn', detail: 'Clé manquante : tes ventes, abonnements et avis arriveront dès que tu l\'ajoutes.', action: { label: 'Ajouter ma clé', href: '/app/settings/app-store-connect' } }); return; }
      const list = ascApps ?? await listAscApps();
      const seen = (list ?? []).some((x) => (storeId && x.id === storeId) || (a.bundle_id && x.bundleId.toLowerCase() === a.bundle_id.toLowerCase()));
      if (list == null) set('asc', { state: 'warn', detail: 'Clé enregistrée, mais Apple ne répond pas pour l\'instant. On réessaiera tout seul.' });
      else if (seen) set('asc', { state: 'ok', detail: 'Clé reconnue pour cette app : ventes, abonnements et avis arrivent tout seuls.' });
      else set('asc', { state: 'warn', detail: 'Ta clé ne voit pas cette app : vérifie qu\'elle est dans le même compte App Store Connect.', action: { label: 'Voir ma clé', href: '/app/settings/app-store-connect' } });
    })());
    if (comps.length) {
      tasks.push((async () => {
        try {
          const ids = await addCompetitors(a.id, comps, country);
          const ok = await refreshCompetitors(a.id, ids);
          set('competitors', { state: 'ok', detail: `${ids.length} concurrent${ids.length > 1 ? 's' : ''} ajouté${ids.length > 1 ? 's' : ''}${ok ? ', leurs mises à jour importées depuis l\'App Store' : ''}.` });
        } catch (e) { set('competitors', { state: 'warn', detail: `Ajout impossible : ${e instanceof Error ? e.message : 'erreur inconnue'}. Tu pourras les ajouter dans Concurrents.` }); }
      })());
    }
    if (storeId) {
      tasks.push((async () => {
        const d = await siteDraft(storeId, country).catch(() => null);
        if (!d) { set('site', { state: 'info', detail: 'Il se construira dès que ta fiche sera lisible.' }); return; }
        set('site', { state: 'ok', detail: `Brouillon prêt : ${d.screenshots} capture${d.screenshots > 1 ? 's' : ''} et ${d.languages || 1} langue${d.languages > 1 ? 's' : ''} repris de ta fiche. Rien n'est en ligne avant « Publier ».`, action: { label: 'Voir le brouillon', href: '/app/site' } });
      })());
      tasks.push((async () => {
        const terms = await proposeKeywords(a.id, storeId, country).catch(() => []);
        try { localStorage.setItem(`appolyn:kw-proposals:${a.id}`, JSON.stringify({ country, terms, at: Date.now() })); } catch { /* ignore */ }
        if (!terms.length) { set('keywords', { state: 'info', detail: 'Rien de net dans ta fiche : tu les choisiras dans Mots-clés.' }); return; }
        set('keywords', { state: 'ok', detail: `${terms.length} mots proposés, tirés de ta fiche (${terms.slice(0, 3).join(', ')}…). Ils t'attendent dans le guide de l'Accueil : rien n'est suivi sans ton clic.` });
      })());
    }
    await Promise.all(tasks);
    setPrepDone(true);
  };

  /* ─────────── Rendu ─────────── */

  const head = (title: string, sub?: string) => (
    <div className="pr-8">
      <h2 className={cn('font-semibold tracking-tight', variant === 'page' ? 'text-2xl' : 'text-lg')}>{title}</h2>
      {sub && <p className="text-sm text-muted-foreground mt-1">{sub}</p>}
    </div>
  );
  const footer = (left: React.ReactNode, right: React.ReactNode) => (
    <div className="flex items-center justify-between gap-3 flex-wrap pt-4 mt-1 border-t border-border/60">
      <div className="min-w-0">{left}</div>
      <div className="flex items-center gap-2 ml-auto">{right}</div>
    </div>
  );

  if (stage === 'where') {
    const OPTIONS: { key: Choice; icon: React.ElementType; title: string; text: string }[] = [
      { key: 'live', icon: CircleCheck, title: 'En ligne sur l\'App Store', text: 'Cherche-la : on remplit le nom, l\'icône et le bundle ID.' },
      { key: 'dev', icon: Code2, title: 'Encore en développement', text: 'Pas encore sur l\'App Store. Ajoute-la par son nom, et branche Appolyn avant de l\'envoyer en review.' },
      { key: 'none', icon: Sparkles, title: 'Je n\'ai pas encore d\'app', text: 'Crée-la avec un constructeur d\'apps par IA, puis reviens l\'ajouter ici.' },
    ];
    const go = () => {
      if (choice === 'live') setStage('search');
      else if (choice === 'dev') setStage('dev');
      else if (choice === 'none') onNoApp();
    };
    return (
      <div className="space-y-4">
        {head('Où en est ton app aujourd\'hui ?', 'Choisis ce qui s\'en rapproche le plus. Tu pourras ajouter d\'autres apps plus tard.')}
        {ascNotAdded.length > 0 && (
          <div className="rounded-lg border border-primary/25 bg-primary/[0.04] p-3">
            <p className="text-[12px] font-medium mb-2">Dans ton compte App Store Connect</p>
            <div className="space-y-1">
              {ascNotAdded.slice(0, 4).map((a) => (
                <button key={a.id} type="button" disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    const s = await lookupStore(a.id, country).catch(() => null);
                    setBusy(false);
                    if (s) pick({ ...s, bundleId: s.bundleId || a.bundleId });
                    else { setDevName(a.name); setDevBundle(a.bundleId); setChoice('dev'); setStage('dev'); }
                  }}
                  className="w-full flex items-center gap-3 rounded-md px-2 py-1.5 text-left hover:bg-background/80 disabled:opacity-60">
                  <AppIcon app={{ id: a.id, name: a.name, icon_url: '', asc_app_id: a.id, store_url: '' }} size={28} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium truncate">{a.name}</span>
                    <span className="block text-[11px] text-muted-foreground font-mono truncate">{a.bundleId}</span>
                  </span>
                  <span className="text-[12px] text-primary shrink-0">Ajouter</span>
                </button>
              ))}
            </div>
          </div>
        )}
        <div role="radiogroup" aria-label="Où en est ton app" className="space-y-2.5">
          {OPTIONS.map((o) => (
            <button key={o.key} type="button" role="radio" aria-checked={choice === o.key}
              onClick={() => setChoice(o.key)}
              className={cn('w-full flex items-start gap-3.5 rounded-xl border p-4 text-left transition-colors',
                choice === o.key ? 'border-primary bg-primary/[0.05] ring-1 ring-primary' : 'border-border/70 bg-card hover:border-primary/40 hover:bg-accent/40')}>
              <span className={cn('h-9 w-9 rounded-lg inline-flex items-center justify-center shrink-0', choice === o.key ? 'bg-primary/10 text-primary' : 'bg-accent text-muted-foreground')}>
                <o.icon className="h-[18px] w-[18px]" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium">{o.title}</span>
                <span className="block text-[13px] text-muted-foreground mt-0.5 leading-snug">{o.text}</span>
              </span>
            </button>
          ))}
        </div>
        {footer(null, (
          <>
            {onCancel && <Button type="button" variant="ghost" onClick={onCancel}>Annuler</Button>}
            <Button type="button" onClick={go} disabled={!choice}>Continuer</Button>
          </>
        ))}
      </div>
    );
  }

  if (stage === 'search') {
    const q = query.trim();
    return (
      <div className="space-y-3">
        {head('Quelle est ton app ?', 'On remplit le nom, l\'icône et le bundle ID depuis sa fiche App Store.')}
        <CountryPicker value={country} onChange={setCountry} />
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input ref={inputRef} value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Chercher une app"
            placeholder="Nom de l'app, éditeur, lien App Store ou identifiant" className="h-11 pl-9 pr-9" />
          {query && (
            <button type="button" onClick={() => { setQuery(''); inputRef.current?.focus(); }} aria-label="Effacer"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 h-6 w-6 rounded-md inline-flex items-center justify-center text-muted-foreground hover:bg-accent">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className={cn('rounded-xl border border-border/60 bg-card overflow-hidden', variant === 'dialog' ? 'max-h-[340px] overflow-y-auto scrollbar-macos' : '')} aria-live="polite">
          {q.length < 2 ? (
            <p className="px-4 py-6 text-[13px] text-muted-foreground text-center">Tape au moins 2 lettres. Tu peux aussi coller le lien de ta fiche App Store.</p>
          ) : searching && !results ? (
            <div aria-busy="true" aria-label="Recherche">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 px-3 py-2.5 border-b border-border/40 last:border-0">
                  <div className="h-10 w-10 rounded-[9px] bg-muted animate-pulse" />
                  <div className="flex-1 space-y-1.5"><div className="h-3 w-40 rounded bg-muted animate-pulse" /><div className="h-2.5 w-28 rounded bg-muted/70 animate-pulse" /></div>
                </div>
              ))}
            </div>
          ) : searchError ? (
            <div className="px-4 py-6 text-center space-y-2">
              <p className="text-[13px] text-rose-600">{searchError}</p>
              <Button size="sm" variant="outline" onClick={() => setRetry((n) => n + 1)}><RefreshCw className="h-3.5 w-3.5 mr-1.5" />Réessayer</Button>
            </div>
          ) : results && results.length === 0 ? (
            <div className="px-4 py-6 text-center space-y-2">
              <p className="text-[13px] text-muted-foreground">Aucune app trouvée pour « {q} » dans l&apos;App Store {countryName(country)}.</p>
              <Button size="sm" variant="outline" onClick={() => { setDevName(looksLikeStoreId(q) ? '' : q); setChoice('dev'); setStage('dev'); }}>
                Ajouter « {q.length > 32 ? `${q.slice(0, 32)}…` : q} » à la main
              </Button>
            </div>
          ) : (
            <ul className={cn(searching && 'opacity-60 transition-opacity')}>
              {(results ?? []).map((r) => {
                const added = isAdded({ id: r.id, bundleId: r.bundleId });
                const rt = rating(r.rating, r.ratingCount);
                return (
                  <li key={r.id} className="border-b border-border/40 last:border-0">
                    <button type="button" disabled={added} onClick={() => pick(r)}
                      className="w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-accent/60 disabled:opacity-55 disabled:cursor-default">
                      <StoreIcon src={r.icon} name={r.name} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium truncate"><Highlight text={r.name} query={q} /></span>
                        <span className="block text-[12px] text-muted-foreground truncate"><Highlight text={r.seller} query={q} /> · iOS</span>
                      </span>
                      {added ? (
                        <span className="text-[11px] text-muted-foreground shrink-0 inline-flex items-center gap-1"><Check className="h-3.5 w-3.5" />Déjà ajoutée</span>
                      ) : rt ? (
                        <span className="text-[12px] text-muted-foreground shrink-0 tabular-nums inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />{rt}</span>
                      ) : <span className="text-[11px] text-muted-foreground/70 shrink-0">Pas encore de note</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        {footer(
          <button type="button" onClick={() => { setChoice('dev'); setStage('dev'); }} className="text-[12px] text-muted-foreground hover:text-foreground text-left">
            Ton app n&apos;est pas dans la liste ? <span className="text-primary">Ajoute-la comme app en développement</span>
          </button>,
          start === 'search' && onCancel
            ? <Button type="button" variant="ghost" onClick={onCancel}>Annuler</Button>
            : <Button type="button" variant="ghost" onClick={() => setStage('where')}><ArrowLeft className="h-4 w-4 mr-1" />Retour</Button>,
        )}
      </div>
    );
  }

  if (stage === 'confirm' && picked) {
    const added = isAdded({ id: picked.id, bundleId: picked.bundleId });
    const rt = rating(picked.rating, picked.ratingCount);
    return (
      <div className="space-y-4">
        {head('C\'est bien ton app ?', 'On l\'ajoute avec sa fiche, puis on prépare le reste.')}
        <div className="rounded-xl border border-border/60 bg-card p-4 flex items-start gap-4">
          <AppIcon src={picked.icon ? bigIcon(picked.icon) : ''} name={picked.name} size={64} />
          <div className="min-w-0 flex-1">
            <p className="text-base font-semibold leading-snug">{picked.name}</p>
            <p className="text-[13px] text-muted-foreground">{picked.seller}</p>
            <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[12px]">
              <dt className="text-muted-foreground">Bundle ID</dt><dd className="font-mono truncate">{picked.bundleId || 'non publié par Apple'}</dd>
              {picked.genre && <><dt className="text-muted-foreground">Catégorie</dt><dd>{picked.genre}</dd></>}
              <dt className="text-muted-foreground">Note</dt><dd>{rt ? <span className="inline-flex items-center gap-1"><Star className="h-3 w-3 fill-amber-400 text-amber-400" />{rt} en {countryName(country)}</span> : `aucune en ${countryName(country)}`}</dd>
              <dt className="text-muted-foreground">Identifiant</dt><dd className="font-mono">{picked.id}</dd>
            </dl>
            {picked.url && (
              <a href={picked.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-[12px] text-primary hover:underline">
                Voir sur l&apos;App Store <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>
        {added && <p className="text-[13px] text-amber-600">Cette app est déjà dans ton compte : ouvre-la depuis Mes apps.</p>}
        {error && <p className="text-[13px] text-rose-600" role="alert">{error}</p>}
        {footer(
          <button type="button" onClick={() => { setPicked(null); setStage('search'); }} className="text-[13px] text-muted-foreground hover:text-foreground">Ce n&apos;est pas mon app</button>,
          <Button type="button" onClick={addPicked} disabled={busy || added}>{busy ? <><Loader2 className="h-4 w-4 mr-1.5 animate-spin" />Ajout…</> : 'Ajouter cette app'}</Button>,
        )}
      </div>
    );
  }

  if (stage === 'dev') {
    const m = bundleMatch && bundleMatch !== 'checking' ? bundleMatch : null;
    return (
      <form onSubmit={addDev} className="space-y-4">
        {head('Ton app en développement', 'Donne-lui son nom. Le bundle ID, si tu l\'as déjà, la relie à App Store Connect.')}
        <div className="space-y-1.5">
          <Label>Plateforme</Label>
          <div><Segmented value={devPlatform} onChange={setDevPlatform} items={[{ value: 'ios', label: 'iOS' }, { value: 'android', label: 'Android' }, { value: 'both', label: 'iOS et Android' }]} /></div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="dev-name">Nom de l&apos;app</Label>
          <Input id="dev-name" value={devName} onChange={(e) => setDevName(e.target.value)} placeholder="Mon app" required autoFocus maxLength={60} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="dev-bundle">Bundle ID <span className="text-muted-foreground font-normal">(si tu l&apos;as)</span></Label>
          <Input id="dev-bundle" value={devBundle} onChange={(e) => { setDevBundle(e.target.value.trim()); }} placeholder="com.exemple.monapp" className="font-mono text-sm" aria-invalid={!bundleOk} />
          {!bundleOk ? <p className="text-[12px] text-amber-600">Un bundle ID ressemble à com.exemple.monapp : des mots séparés par des points, sans espace.</p>
            : <p className="text-[12px] text-muted-foreground">Dans Xcode : la cible de ton app, onglet Signing &amp; Capabilities.</p>}
        </div>
        {bundleMatch === 'checking' && <p className="text-[12px] text-muted-foreground inline-flex items-center gap-1.5"><Loader2 className="h-3.5 w-3.5 animate-spin" />Recherche de ce bundle ID sur l&apos;App Store…</p>}
        {m && (
          <div className="rounded-lg border border-primary/25 bg-primary/[0.04] p-3">
            <p className="text-[12px] font-medium mb-2">Ce bundle ID est déjà sur l&apos;App Store</p>
            <div className="flex items-center gap-3">
              <StoreIcon src={m.icon} name={m.name} size={36} />
              <span className="min-w-0 flex-1"><span className="block text-[13px] font-medium truncate">{m.name}</span><span className="block text-[11px] text-muted-foreground truncate">{m.seller} · iOS</span></span>
            </div>
            <div className="flex gap-2 mt-3">
              <Button type="button" size="sm" onClick={() => pick(m)}>C&apos;est mon app</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => { setRejected((r) => new Set(r).add(m.id)); setBundleMatch(null); }}>Ce n&apos;est pas mon app</Button>
            </div>
          </div>
        )}
        {ascMatch && (
          <p className="text-[12px] text-emerald-600 inline-flex items-center gap-1.5"><KeyRound className="h-3.5 w-3.5" />Trouvée dans ton App Store Connect : on la relie toute seule (identifiant {ascMatch.id}).</p>
        )}
        {error && <p className="text-[13px] text-rose-600" role="alert">{error}</p>}
        {footer(
          start === 'dev' && onCancel
            ? <Button type="button" variant="ghost" onClick={onCancel}>Annuler</Button>
            : <Button type="button" variant="ghost" onClick={() => setStage(choice === 'live' ? 'search' : 'where')}><ArrowLeft className="h-4 w-4 mr-1" />Retour</Button>,
          <Button type="submit" disabled={busy || !devName.trim() || !bundleOk}>{busy ? <><Loader2 className="h-4 w-4 mr-1.5 animate-spin" />Ajout…</> : 'Ajouter l\'app'}</Button>,
        )}
      </form>
    );
  }

  if (stage === 'competitors' && created) {
    const list = compQuery.trim().length >= 2 ? compResults : suggestions;
    return (
      <div className="space-y-3">
        {head('Qui sont tes concurrents ?', `Choisis jusqu'à ${MAX_COMPETITORS} concurrents parmi nos suggestions ou cherche-les à la main.`)}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={compQuery} onChange={(e) => setCompQuery(e.target.value)} placeholder="Chercher une app par nom ou éditeur" className="h-10 pl-9" aria-label="Chercher un concurrent" />
        </div>
        <div className="flex items-center justify-between text-[12px] text-muted-foreground">
          <span>{compQuery.trim().length >= 2 ? (compSearching ? 'Recherche…' : `${compResults.length} résultat${compResults.length > 1 ? 's' : ''}`) : `Suggestions : les apps qu'Apple propose à côté de ${created.name}`}</span>
          <span className="tabular-nums whitespace-nowrap shrink-0">{selected.length} sur {MAX_COMPETITORS} sélectionnés</span>
        </div>
        <ul className={cn('space-y-1.5', variant === 'dialog' && 'max-h-[300px] overflow-y-auto scrollbar-macos pr-1')}>
          {list.map((s) => {
            const on = selected.includes(s.id);
            const rt = rating(s.rating, s.ratingCount);
            return (
              <li key={s.id}>
                <button type="button" onClick={() => toggleComp(s)} aria-pressed={on}
                  className={cn('w-full flex items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors',
                    on ? 'border-primary/40 bg-primary/[0.05]' : 'border-border/60 bg-card hover:bg-accent/50')}>
                  <StoreIcon src={s.iconUrl} name={s.title} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium truncate">{s.title}</span>
                    <span className="block text-[11px] text-muted-foreground truncate">{[s.subtitle, rt ? `★ ${rt}` : null].filter(Boolean).join(' · ')}</span>
                  </span>
                  {on ? <span className="text-[12px] text-primary inline-flex items-center gap-1 shrink-0"><Check className="h-3.5 w-3.5" />Sélectionné</span>
                    : <span className="text-[12px] text-muted-foreground shrink-0">Ajouter</span>}
                </button>
              </li>
            );
          })}
          {list.length === 0 && !compSearching && <li className="text-[13px] text-muted-foreground px-1 py-3">Aucune app trouvée pour « {compQuery.trim()} ».</li>}
        </ul>
        {footer(
          <span className="text-[12px] text-sky-700 dark:text-sky-400 inline-flex items-center gap-1.5"><Info className="h-3.5 w-3.5 shrink-0" />Tu pourras toujours changer ou ajouter des concurrents plus tard</span>,
          <>
            <Button type="button" variant="ghost" onClick={() => { void prepare(created, []); }}>Passer</Button>
            <Button type="button" onClick={() => {
              const all = [...suggestions, ...compResults];
              void prepare(created, selected.map((id) => ({ id, title: all.find((x) => x.id === id)?.title ?? id })));
            }}>Terminer</Button>
          </>,
        )}
      </div>
    );
  }

  if (stage === 'preparing' && created) {
    return (
      <div className="space-y-4">
        {head(`Préparation de ${created.name}`, 'Chaque étape s\'affiche ici dès qu\'elle est finie.')}
        <ul className="rounded-xl border border-border/60 bg-card divide-y divide-border/50">
          {lines.map((l) => (
            <li key={l.key} className="flex items-start gap-3 px-4 py-3">
              <span className="mt-0.5 shrink-0">
                {l.state === 'ok' ? <CircleCheck className="h-5 w-5 text-emerald-600" />
                  : l.state === 'run' ? <Loader2 className="h-5 w-5 text-muted-foreground animate-spin" />
                  : l.state === 'warn' ? <CircleAlert className="h-5 w-5 text-amber-600" />
                  : <Circle className="h-5 w-5 text-muted-foreground/40" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn('block text-sm', l.state === 'info' ? 'text-muted-foreground' : 'font-medium')}>{l.title}</span>
                <span className="block text-[12px] text-muted-foreground leading-snug mt-0.5">{l.detail}</span>
              </span>
              {l.action && l.state !== 'run' && (
                <a href={l.action.href} className="text-[12px] text-primary hover:underline shrink-0 mt-0.5">{l.action.label}</a>
              )}
            </li>
          ))}
        </ul>
        {footer(
          <span className="text-[12px] text-muted-foreground">{prepDone ? 'Tout ce qu\'on pouvait remplir est rempli.' : 'Tu peux fermer : ce qui est fini reste enregistré.'}</span>,
          <Button type="button" onClick={() => onDone(created)} disabled={!prepDone}>{prepDone ? `Ouvrir ${created.name}` : <><Loader2 className="h-4 w-4 mr-1.5 animate-spin" />Préparation…</>}</Button>,
        )}
      </div>
    );
  }

  return null;
}
