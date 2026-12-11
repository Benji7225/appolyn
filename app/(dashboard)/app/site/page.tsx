'use client';

// ÉDITEUR du site d'une app : écran partagé, panneau par sections à gauche, aperçu en
// direct à droite (le vrai site, rendu par le même modèle que la page publique).
// Copié de :
// - Storestand (éditeur à 2 colonnes, sections empilées, aperçu à droite) ;
// - Storepage (tout préremplit depuis la fiche App Store, on retouche) ;
// - Framer / SwiftKit (clic dans l'aperçu = ouvre le champ ; bascule ordinateur / mobile) ;
// - Shopify (brouillon : rien n'est en ligne avant « Publier », « N modifications non
//   publiées », « Annuler les modifications »).
// Le brouillon vit dans le navigateur (localStorage) jusqu'à la publication : aucune
// écriture en base tant que le dev n'a pas cliqué « Publier ».

import { ASC_PROXY_URL } from '@/lib/asc-proxy-url';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useDashboard } from '@/lib/app-context';
import { EmptyState, SkeletonBlock } from '@/components/dashboard/shell';
import {
  buildSiteModel, siteCanonical, shotSrc, storeDataFromSnapshot,
  type SiteOverrides, type SiteStoreData, type SiteModel,
} from '@/lib/site-model';
import type { SitePages } from '@/lib/site-pages';
import { Panel } from '@/components/site/builder/panel';
import { EditorBar } from '@/components/site/builder/editor-bar';
import { Smartphone } from 'lucide-react';

const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
// La table published_sites n'est pas dans les types générés : accès non typé.
const db = supabase as unknown as { from: (t: string) => any };

type Row = { slug: string; active: boolean; country?: string; overrides: SiteOverrides | null; pages: SitePages | null; content: Record<string, unknown> | null };

const slugify = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'app';

/* ─────────── Brouillon : nettoyage, comparaison ─────────── */

function cleanValue(v: unknown): unknown {
  if (v === undefined || v === null) return undefined;
  if (typeof v === 'string') return v;
  if (Array.isArray(v)) return v.length ? v.map(cleanValue) : undefined;
  if (typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(v as Record<string, unknown>).sort()) {
      const c = cleanValue((v as Record<string, unknown>)[k]);
      if (c !== undefined) out[k] = c;
    }
    return Object.keys(out).length ? out : undefined;
  }
  return v;
}
const cleanOv = (o: SiteOverrides | null | undefined): SiteOverrides => (cleanValue(o ?? {}) as SiteOverrides) ?? {};
const same = (a: unknown, b: unknown) => JSON.stringify(cleanValue(a) ?? null) === JSON.stringify(cleanValue(b) ?? null);
// Réglés ailleurs (onglet « Publication et domaine ») : hors brouillon.
const ELSEWHERE = new Set(['domain', 'previousSlugs']);
function diffCount(a: SiteOverrides, b: SiteOverrides): number {
  const ca = cleanOv(a) as Record<string, unknown>; const cb = cleanOv(b) as Record<string, unknown>;
  const keys = new Set([...Object.keys(ca), ...Object.keys(cb)].filter((k) => !ELSEWHERE.has(k)));
  let n = 0;
  keys.forEach((k) => { if (!same(ca[k], cb[k])) n++; });
  return n;
}

// Copie de secours enregistrée à la publication (format historique + champs utiles).
function snapshotOf(d: SiteStoreData): Record<string, unknown> {
  return {
    title: d.name, subtitle: d.subtitle, sellerName: d.seller, genre: d.genre,
    averageRating: d.rating, ratingCount: d.ratingCount, description: d.description,
    screenshots: d.screenshots.map((s) => shotSrc(s.tpl, s.w)), ipadScreenshots: d.ipadScreenshots.map((s) => shotSrc(s.tpl, s.w)),
    artworkUrl: d.icon, iconUrl: d.icon, url: d.url, version: d.version, releaseNotes: d.releaseNotes,
    languages: d.languages, minimumOsVersion: d.minOs, formattedPrice: d.price,
  };
}

// App pas encore sortie : on construit le contenu depuis App Store Connect (fiche en
// préparation), localisation française de préférence. Repris de l'ancien builder.
async function loadFromAsc(ascAppId: string, token?: string): Promise<Record<string, unknown> | null> {
  try {
    const headers = { Authorization: `Bearer ${token}`, apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' };
    const body = JSON.stringify({ appId: ascAppId });
    const [locRes, shotRes] = await Promise.all([
      fetch(`${ASC_PROXY_URL}?action=get-localizations`, { method: 'POST', headers, body }),
      fetch(`${ASC_PROXY_URL}?action=get-screenshots`, { method: 'POST', headers, body }),
    ]);
    const locJson = await locRes.json() as { localizations?: { locale: string; title?: string; subtitle?: string; description?: string; promotionalText?: string }[] };
    const shotJson = await shotRes.json() as { sets?: { screenshots: { url: string | null }[] }[] };
    const locs = locJson.localizations ?? [];
    const pick = locs.find((l) => l.locale?.startsWith('fr') && (l.description || l.title)) ?? locs.find((l) => l.description || l.title) ?? locs[0];
    if (!pick) return null;
    const shots = (shotJson.sets ?? []).flatMap((s) => s.screenshots.filter((x) => x.url).map((x) => x.url as string));
    return { title: pick.title ?? '', subtitle: pick.subtitle ?? '', promotionalText: pick.promotionalText ?? '', description: pick.description ?? '', screenshots: shots, url: `https://apps.apple.com/app/id${ascAppId}` };
  } catch { return null; }
}

/* ─────────── Clés de l'aperçu → section du panneau ─────────── */

const sectionOfKey = (key: string) => {
  if (key.startsWith('custom:')) return key;
  if (key === 'footer.email' || key === 'footer') return 'footer';
  return key.split('.')[0];
};

/* ─────────── Page ─────────── */

export default function SiteEditorPage() {
  const { selectedApp } = useDashboard();
  const appId = selectedApp?.id ?? '';
  const ascAppId = selectedApp?.asc_app_id ?? '';
  const draftKey = `appolyn:site-draft:${appId}`;

  const [row, setRow] = useState<Row | null>(null);
  const [rowLoaded, setRowLoaded] = useState(false);
  const [data, setData] = useState<SiteStoreData | null>(null);
  const [dataState, setDataState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [draft, setDraft] = useState<SiteOverrides>({});
  const [accountEmail, setAccountEmail] = useState('');
  const [open, setOpen] = useState<string>('hero');
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [publishing, setPublishing] = useState(false);
  const [published, setPublished] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const published0 = useMemo(() => cleanOv(row?.overrides), [row?.overrides]);
  const changes = diffCount(draft, published0);

  // Ligne publiée + brouillon local.
  const loadRow = useCallback(async () => {
    setRowLoaded(false);
    if (!appId) { setRow(null); setRowLoaded(true); return; }
    const { data: r } = await db.from('published_sites').select('slug, active, country, overrides, pages, content').eq('app_id', appId).maybeSingle();
    const rr = (r as Row | null) ?? null;
    setRow(rr);
    let d: SiteOverrides = cleanOv(rr?.overrides);
    try { const raw = localStorage.getItem(`appolyn:site-draft:${appId}`); if (raw) d = cleanOv(JSON.parse(raw) as SiteOverrides); } catch { /* ignore */ }
    setDraft(d);
    setRowLoaded(true);
  }, [appId]);
  useEffect(() => { loadRow(); }, [loadRow]);
  useEffect(() => { supabase.auth.getUser().then(({ data: { user } }) => setAccountEmail(user?.email ?? '')); }, []);

  // Données App Store publiques (même lecture que le site public).
  const loadData = useCallback(async () => {
    if (!ascAppId) { setData(null); return; }
    setDataState('loading'); setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const r = await fetch(`/api/site/data?id=${encodeURIComponent(ascAppId)}&country=${encodeURIComponent(row?.country ?? 'fr')}`, { headers: { Authorization: `Bearer ${session?.access_token}` }, cache: 'no-store' });
      const j = await r.json() as { result?: SiteStoreData | null };
      if (j.result) { setData(j.result); setDataState('idle'); return; }
      // Pas encore sur l'App Store : fiche App Store Connect, puis copie de secours.
      const asc = await loadFromAsc(ascAppId, session?.access_token);
      const snap = storeDataFromSnapshot(asc ?? row?.content ?? null, ascAppId, row?.country ?? 'fr');
      if (snap) { setData(snap); setDataState('idle'); return; }
      setDataState('error');
    } catch { setDataState('error'); }
  }, [ascAppId, row?.country, row?.content]);
  useEffect(() => { if (rowLoaded) loadData(); }, [rowLoaded, loadData]);

  // Sauvegarde du brouillon à chaque modification (dans ce navigateur seulement).
  const setOv = useCallback((fn: (o: SiteOverrides) => SiteOverrides) => {
    setDraft((o) => {
      const next = cleanOv(fn(o));
      try {
        if (same(next, cleanOv(row?.overrides))) localStorage.removeItem(draftKey);
        else localStorage.setItem(draftKey, JSON.stringify(next));
      } catch { /* ignore */ }
      return next;
    });
  }, [draftKey, row?.overrides]);
  const set = <K extends keyof SiteOverrides>(k: K, v: SiteOverrides[K]) => setOv((o) => ({ ...o, [k]: v }));

  const slug = row?.slug ?? slugify(selectedApp?.name ?? data?.name ?? 'app');
  const model: SiteModel | null = useMemo(() => {
    if (!data) return null;
    return buildSiteModel(data, draft, {
      slug, base: `/site/${slug}`, canonical: siteCanonical(slug, draft), pages: row?.pages ?? null, preview: true, accountEmail,
    });
  }, [data, draft, slug, row?.pages, accountEmail]);

  /* ── Aperçu : iframe + messages ── */
  const frameRef = useRef<HTMLIFrameElement>(null);
  const paneRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [frameReady, setFrameReady] = useState(false);
  const [pane, setPane] = useState({ w: 900, h: 700 });

  const openKey = useCallback((key: string) => {
    const sec = sectionOfKey(key);
    setOpen(sec);
    setTimeout(() => {
      const el = document.getElementById(`f-${key}`) ?? document.getElementById(`sec-${sec}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (el && 'focus' in el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) (el as HTMLInputElement).focus({ preventScroll: true });
    }, 60);
  }, []);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const d = e.data as { type?: string; key?: string } | null;
      if (d?.type === 'appolyn-site-ready') setFrameReady(true);
      if (d?.type === 'appolyn-site-edit' && d.key) openKey(d.key);
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [openKey]);

  useEffect(() => {
    if (frameReady && model) frameRef.current?.contentWindow?.postMessage({ type: 'appolyn-site-model', model }, window.location.origin);
  }, [frameReady, model]);

  const scrollPreview = (key: string) => frameRef.current?.contentWindow?.postMessage({ type: 'appolyn-site-scroll', scrollTo: key }, window.location.origin);
  const toggleOpen = (key: string) => {
    setOpen((cur) => (cur === key ? '' : key));
    if (open !== key) scrollPreview(key === 'footer' ? 'footer' : key === 'style' ? 'hero' : key);
  };

  useEffect(() => {
    const el = paneRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setPane({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [rowLoaded, data]);

  const DESKTOP_W = 1280;
  const frame = device === 'desktop'
    ? { w: DESKTOP_W, scale: Math.min(1, (pane.w - 32) / DESKTOP_W) }
    : { w: 410, scale: Math.min(1, (pane.h - 32) / 864) };
  const frameH = device === 'desktop' ? (pane.h - 32) / frame.scale : 864;

  /* ── Publication ── */
  const revalidate = async (s: string) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      await fetch('/api/revalidate-site', { method: 'POST', headers: { Authorization: `Bearer ${session?.access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ slug: s }) });
    } catch { /* le cache court (60 s) prendra le relais */ }
  };

  const publish = async () => {
    if (!appId || !ascAppId) return;
    setPublishing(true); setError('');
    try {
      // Domaine et anciens identifiants se règlent dans « Publication et domaine » (et
      // côté serveur pour le domaine) : on reprend leur valeur ACTUELLE en base.
      const { data: cur } = row ? await db.from('published_sites').select('overrides').eq('app_id', appId).maybeSingle() : { data: null };
      const curOv = ((cur as { overrides?: SiteOverrides | null } | null)?.overrides ?? {}) as SiteOverrides;
      const clean = cleanOv({ ...draft, domain: curOv.domain, previousSlugs: curOv.previousSlugs });
      const ov = Object.keys(clean).length ? clean : null;
      const content = data?.live ? snapshotOf(data) : (row?.content ?? (data ? snapshotOf(data) : null));
      if (!row) {
        const { data: { user } } = await supabase.auth.getUser();
        const base = slugify(selectedApp?.name ?? data?.name ?? 'app');
        const { data: clash } = await db.from('published_sites').select('id').eq('slug', base).maybeSingle();
        const s = clash ? `${base}-${appId.slice(0, 4)}` : base;
        const { error: e } = await db.from('published_sites').upsert(
          { app_id: appId, user_id: user?.id, asc_app_id: ascAppId, country: 'fr', slug: s, status: 'published', content, overrides: ov, updated_at: new Date().toISOString() },
          { onConflict: 'app_id' },
        );
        if (e) throw e;
        await revalidate(s);
      } else {
        const { error: e } = await db.from('published_sites').update({ overrides: ov, content, updated_at: new Date().toISOString() }).eq('app_id', appId);
        if (e) throw e;
        await revalidate(row.slug);
      }
      try { localStorage.removeItem(draftKey); } catch { /* ignore */ }
      await loadRow();
      setPublished(true); setTimeout(() => setPublished(false), 2200);
    } catch (e) {
      setError(e instanceof Error ? `Publication impossible : ${e.message}` : 'Publication impossible.');
    }
    setPublishing(false);
  };

  const discard = () => {
    try { localStorage.removeItem(draftKey); } catch { /* ignore */ }
    setDraft(cleanOv(row?.overrides));
  };

  const refresh = async () => { setRefreshing(true); await loadData(); setRefreshing(false); };

  if (!ascAppId) {
    return (
      <EmptyState icon={Smartphone} title="Connecte ton app"
        description="Renseigne l'App ID App Store Connect de ton app pour construire son site (page produit, pages annexes, adresses de confidentialité et de support exigées par Apple)."
        action={<a href="/app/settings/apps" className="text-sm text-primary hover:underline">Ouvrir Mes apps →</a>} />
    );
  }
  if (!rowLoaded || (dataState === 'loading' && !data)) {
    return (
      <div className="grid gap-4 lg:grid-cols-[380px_minmax(0,1fr)]">
        <SkeletonBlock rows={8} />
        <SkeletonBlock rows={12} className="min-h-[560px]" />
      </div>
    );
  }
  if (!data || !model) {
    return (
      <div className="rounded-xl border border-destructive/20 bg-destructive/10 p-5 text-sm text-destructive">
        Impossible de lire ta fiche (ni App Store public, ni App Store Connect). Vérifie l&apos;App ID dans Mes apps et ta clé App Store Connect, puis <button onClick={refresh} className="underline">réessaie</button>.
      </div>
    );
  }

  const live = !!row && row.active !== false;
  const publicUrl = row ? (row.overrides?.domain ? `https://${row.overrides.domain}` : `https://appolyn.io/site/${row.slug}`) : '';
  const pubVersion = typeof row?.content?.version === 'string' ? (row.content.version as string) : '';
  const newVersion = !!(row && data.version && pubVersion && data.version !== pubVersion);

  return (
    <div className="space-y-3">
      <EditorBar
        status={live ? 'live' : row ? 'offline' : 'draft'} publicUrl={publicUrl} slug={slug} changes={changes}
        device={device} setDevice={setDevice} refreshing={refreshing} onRefresh={refresh} onDiscard={discard}
        publishing={publishing} published={published} onPublish={publish} canPublish={!row || changes > 0 || newVersion}
        error={error} live={data.live} version={data.version} versionDate={data.versionDate} newVersion={newVersion}
      />

      {/* Écran partagé */}
      <div className="grid h-[calc(100vh-235px)] min-h-[620px] gap-3 lg:grid-cols-[380px_minmax(0,1fr)]">
        <div ref={panelRef} className="scrollbar-macos min-h-0 overflow-y-auto rounded-xl border border-border/50 bg-card">
          <Panel
            model={model} data={data} draft={draft} set={set} setOv={setOv} open={open} toggleOpen={toggleOpen}
            accountEmail={accountEmail}
          />
        </div>
        <div ref={paneRef} className="relative hidden min-h-0 overflow-hidden rounded-xl border border-border/50 bg-[repeating-linear-gradient(45deg,transparent,transparent_10px,rgba(0,0,0,0.015)_10px,rgba(0,0,0,0.015)_20px)] bg-muted/40 lg:block">
          <div className="absolute left-1/2 top-4 origin-top" style={{ width: frame.w, height: frameH, transform: `translateX(-50%) scale(${frame.scale})` }}>
            <iframe ref={frameRef} src="/site-preview" title="Aperçu du site"
              className={`h-full w-full bg-white ${device === 'mobile' ? 'rounded-[44px] border-[10px] border-neutral-900 shadow-2xl' : 'rounded-lg shadow-xl ring-1 ring-black/5'}`} />
          </div>
        </div>
      </div>
      <p className="text-[11px] text-muted-foreground">Clique sur un texte de l&apos;aperçu pour le modifier. Rien n&apos;est en ligne avant « Publier » : ton brouillon reste dans ce navigateur.</p>
    </div>
  );
}
