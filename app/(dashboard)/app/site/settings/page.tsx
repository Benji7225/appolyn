'use client';

// PUBLICATION ET DOMAINE du site d'une app : en ligne / hors ligne, adresse (identifiant
// modifiable, l'ancienne adresse redirige en 301 comme sur Shopify), sous-domaine gratuit
// (quand il est activé sur la plateforme), domaine perso, et les adresses à coller dans
// App Store Connect. Les textes, couleurs et sections se règlent dans l'Éditeur.
// Chaque enregistrement FUSIONNE avec les réglages existants : rien n'est effacé.

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useDashboard } from '@/lib/app-context';
import { EmptyState, SkeletonBlock } from '@/components/dashboard/shell';
import { ReadinessCard } from '@/components/site/readiness-card';
import type { ReadinessRow } from '@/lib/site-readiness';
import type { SiteOverrides } from '@/lib/site-model';
import { Globe, RefreshCw, Check, ExternalLink, Power, Copy, Link2 } from 'lucide-react';

// La table published_sites n'est pas dans les types générés : accès non typé.
const db = supabase as unknown as { from: (t: string) => any };
type Row = ReadinessRow & { slug: string; active: boolean; overrides: SiteOverrides | null };

// Sous-domaine gratuit <identifiant>.<domaine des sites> : actif seulement quand la
// plateforme a configuré le domaine joker (voir middleware.ts).
const SITES_DOMAIN = (process.env.NEXT_PUBLIC_SITES_DOMAIN ?? '').trim().toLowerCase();
const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;
const RESERVED = new Set(['www', 'app', 'api', 'admin', 'mail', 'site', 'sites', 'blog', 'help', 'support', 'status', 'appolyn']);

export default function SitePublishSettingsPage() {
  const { selectedApp } = useDashboard();
  const [row, setRow] = useState<Row | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [accountEmail, setAccountEmail] = useState('');
  const [toggling, setToggling] = useState(false);
  const [slugDraft, setSlugDraft] = useState('');
  const [slugBusy, setSlugBusy] = useState(false);
  const [slugMsg, setSlugMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [domain, setDomain] = useState('');
  const [domBusy, setDomBusy] = useState(false);
  const [domStatus, setDomStatus] = useState<{ verified: boolean; records: { type: string; name: string; value: string }[]; domain: string } | null>(null);
  const [domError, setDomError] = useState('');
  const [copied, setCopied] = useState('');
  const copy = (text: string, id: string) => {
    navigator.clipboard?.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied((c) => (c === id ? '' : c)), 1500);
  };

  const load = useCallback(async () => {
    setLoaded(false); setRow(null);
    if (!selectedApp?.id) { setLoaded(true); return; }
    const { data } = await db.from('published_sites').select('slug, active, overrides, pages, content').eq('app_id', selectedApp.id).maybeSingle();
    if (data) {
      setRow(data as Row);
      setSlugDraft((data as Row).slug);
      setDomain(((data as Row).overrides?.domain as string | undefined) ?? '');
    }
    setLoaded(true);
  }, [selectedApp?.id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { supabase.auth.getUser().then(({ data: { user } }) => setAccountEmail(user?.email ?? '')); }, []);

  const revalidate = async (slug: string) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      await fetch('/api/revalidate-site', { method: 'POST', headers: { Authorization: `Bearer ${session?.access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ slug }) });
    } catch { /* le cache court prendra le relais */ }
  };

  const toggleActive = async () => {
    if (!selectedApp?.id || !row) return;
    setToggling(true);
    const next = !row.active;
    const { error } = await db.from('published_sites').update({ active: next, updated_at: new Date().toISOString() }).eq('app_id', selectedApp.id);
    if (!error) { setRow({ ...row, active: next }); await revalidate(row.slug); }
    setToggling(false);
  };

  // Nouvel identifiant : l'ancien est gardé dans overrides.previousSlugs, la page
  // publique redirige alors l'ancienne adresse en 301 vers la nouvelle.
  const saveSlug = async () => {
    if (!selectedApp?.id || !row) return;
    const next = slugDraft.trim().toLowerCase();
    if (next === row.slug) return;
    if (!SLUG_RE.test(next) || RESERVED.has(next)) { setSlugMsg({ ok: false, text: '3 à 40 caractères : lettres minuscules, chiffres et tirets (pas au début ni à la fin).' }); return; }
    setSlugBusy(true); setSlugMsg(null);
    try {
      const { data: clash } = await db.from('published_sites').select('id').eq('slug', next).maybeSingle();
      if (clash) { setSlugMsg({ ok: false, text: 'Cette adresse est déjà prise.' }); setSlugBusy(false); return; }
      const { data: cur } = await db.from('published_sites').select('overrides').eq('app_id', selectedApp.id).maybeSingle();
      const ov = ((cur as { overrides?: SiteOverrides | null } | null)?.overrides ?? {}) as SiteOverrides;
      const previous = Array.from(new Set([...(ov.previousSlugs ?? []), row.slug])).filter((s) => s !== next).slice(-10);
      const { error } = await db.from('published_sites').update({ slug: next, overrides: { ...ov, previousSlugs: previous }, updated_at: new Date().toISOString() }).eq('app_id', selectedApp.id);
      if (error) throw error;
      await revalidate(next); await revalidate(row.slug);
      setSlugMsg({ ok: true, text: `Adresse changée. appolyn.io/site/${row.slug} redirige maintenant vers la nouvelle.` });
      await load();
    } catch (e) { setSlugMsg({ ok: false, text: e instanceof Error ? e.message : 'Échec.' }); }
    setSlugBusy(false);
  };

  // Domaine perso : ajout au projet Vercel + DNS à poser + vérification (la route
  // serveur enregistre le domaine sur le site, en fusionnant).
  const callDomain = useCallback(async (action: 'add' | 'status' | 'remove', value?: string) => {
    if (!selectedApp?.id) return;
    setDomBusy(true); setDomError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const r = await fetch('/api/site/domain', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session?.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ appId: selectedApp.id, domain: value ?? '', action }),
      });
      const j = await r.json();
      if (!r.ok) { setDomError(j.error ?? 'Erreur.'); setDomBusy(false); return; }
      if (action === 'remove') { setDomStatus(null); setDomain(''); }
      else { setDomStatus({ verified: !!j.verified, records: j.records ?? [], domain: j.domain }); setDomain(j.domain ?? value ?? ''); }
    } catch { setDomError('Connexion impossible.'); }
    setDomBusy(false);
  }, [selectedApp?.id]);

  const savedDomain = (row?.overrides?.domain as string | undefined) ?? '';
  useEffect(() => {
    if (loaded && savedDomain && !domStatus) callDomain('status', savedDomain);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, savedDomain]);

  if (!selectedApp?.id) return <EmptyState icon={Globe} title="Sélectionne une app" description="Choisis une app pour régler la publication de son site." />;
  if (!loaded) return <SkeletonBlock rows={5} />;
  if (!row) {
    return (
      <div className="rounded-xl border border-border/40 bg-card p-8 text-center">
        <p className="mb-3 text-sm text-muted-foreground">Ton site n&apos;est pas encore publié.</p>
        <Link href="/app/site" className="text-sm text-primary hover:underline">Ouvrir l&apos;éditeur pour le publier →</Link>
      </div>
    );
  }

  const live = row.active !== false;
  const url = `https://appolyn.io/site/${row.slug}`;
  const sub = SITES_DOMAIN ? `${row.slug}.${SITES_DOMAIN}` : '';
  const prev = row.overrides?.previousSlugs ?? [];

  return (
    <div className="max-w-3xl space-y-4">
      {/* En ligne / hors ligne */}
      <div className="flex items-center justify-between gap-4 rounded-xl border border-border/50 bg-card p-5">
        <div className="min-w-0">
          <h3 className="inline-flex items-center gap-2 text-sm font-medium"><Power className="h-4 w-4 text-muted-foreground" /> {live ? 'Site en ligne' : 'Site hors ligne'}</h3>
          <p className="mt-1 text-xs text-muted-foreground">{live ? 'Visible par tout le monde. Tu peux le masquer à tout moment.' : 'Masqué au public (page introuvable). Réactive-le quand tu veux.'}</p>
        </div>
        <button onClick={toggleActive} disabled={toggling} role="switch" aria-checked={live} aria-label="Site en ligne"
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50 ${live ? 'bg-emerald-500' : 'bg-muted-foreground/30'}`}>
          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${live ? 'left-[22px]' : 'left-0.5'}`} />
        </button>
      </div>

      {/* Adresse : identifiant modifiable + 301 */}
      <div className="rounded-xl border border-border/50 bg-card p-5">
        <h3 className="mb-1 inline-flex items-center gap-2 text-sm font-medium"><Link2 className="h-4 w-4 text-muted-foreground" /> Adresse du site</h3>
        <p className="mb-3 text-xs leading-relaxed text-muted-foreground">Gratuite, en HTTPS. Si tu la changes, l&apos;ancienne adresse redirige vers la nouvelle (redirection permanente 301) : tes liens déjà partagés et ton référencement ne sont pas perdus.</p>
        <div className="flex max-w-xl items-center gap-2">
          <div className="flex h-9 min-w-0 flex-1 items-center rounded-lg border border-input bg-background text-sm focus-within:ring-1 focus-within:ring-ring">
            <span className="shrink-0 pl-3 text-muted-foreground">appolyn.io/site/</span>
            <input value={slugDraft} onChange={(e) => { setSlugDraft(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '')); setSlugMsg(null); }} maxLength={40}
              className="h-full min-w-0 flex-1 bg-transparent pr-3 focus:outline-none" aria-label="Identifiant du site" />
          </div>
          <button onClick={saveSlug} disabled={slugBusy || slugDraft === row.slug}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-foreground px-3.5 text-sm font-medium text-background hover:opacity-90 disabled:opacity-40">
            {slugBusy ? <RefreshCw className="h-4 w-4 animate-spin" /> : 'Changer'}
          </button>
        </div>
        {slugMsg && <p className={`mt-2 text-[11px] ${slugMsg.ok ? 'text-emerald-700' : 'text-destructive'}`}>{slugMsg.text}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">{url.replace('https://', '')}<ExternalLink className="h-3 w-3" /></a>
          <button onClick={() => copy(url, 'url')} className="inline-flex items-center gap-1 rounded-md border border-border/60 px-2 py-0.5 hover:bg-accent">
            {copied === 'url' ? <><Check className="h-3 w-3 text-emerald-500" />Copié</> : <><Copy className="h-3 w-3" />Copier</>}
          </button>
        </div>
        {sub && (
          <p className="mt-2 text-xs text-muted-foreground">Aussi en ligne sur <a href={`https://${sub}`} target="_blank" rel="noreferrer" className="text-primary hover:underline">{sub}</a> (sous-domaine gratuit).</p>
        )}
        {prev.length > 0 && <p className="mt-2 text-[11px] text-muted-foreground">Anciennes adresses redirigées : {prev.map((p) => `appolyn.io/site/${p}`).join(', ')}.</p>}
      </div>

      {/* Adresses à coller dans App Store Connect + risques de rejet */}
      <ReadinessCard row={row} accountEmail={accountEmail} />

      {/* Domaine perso */}
      <div className="rounded-xl border border-border/50 bg-card p-5">
        <h3 className="mb-1 text-sm font-medium">Domaine personnalisé</h3>
        <p className="mb-3 text-xs leading-relaxed text-muted-foreground">Branche ton propre domaine (ex. monapp.com) : entre-le, pose l&apos;enregistrement DNS indiqué chez ton hébergeur, c&apos;est tout. Le HTTPS est automatique.</p>
        <div className="flex max-w-md items-center gap-2">
          <input value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="monapp.com"
            className="h-9 flex-1 rounded-lg border border-input bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
          <button onClick={() => callDomain('add', domain)} disabled={domBusy || !domain.trim()}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-foreground px-3.5 text-sm font-medium text-background hover:opacity-90 disabled:opacity-50">
            {domBusy ? <RefreshCw className="h-4 w-4 animate-spin" /> : 'Connecter'}
          </button>
        </div>
        {domError && <p className="mt-2 text-[11px] text-destructive">{domError}</p>}
        {domStatus && (
          <div className="mt-4 max-w-md space-y-3 rounded-lg border border-border/50 bg-background p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-sm font-medium">{domStatus.domain}</span>
              {domStatus.verified
                ? <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-600"><Check className="h-3 w-3" /> Vérifié, en ligne</span>
                : <span className="shrink-0 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-600">En attente du DNS</span>}
            </div>
            {domStatus.verified ? (
              <p className="text-[12px] text-muted-foreground">Ton site est en ligne sur <a href={`https://${domStatus.domain}`} target="_blank" rel="noreferrer" className="text-primary hover:underline">{domStatus.domain}</a>.</p>
            ) : domStatus.records.length > 0 && (
              <div>
                <p className="mb-1.5 text-[11px] text-muted-foreground">Ajoute ce(s) enregistrement(s) chez ton hébergeur de domaine, puis clique « Vérifier » :</p>
                <div className="space-y-1">
                  {domStatus.records.map((rec, i) => (
                    <div key={i} className="flex items-center gap-2 rounded bg-muted/40 px-2 py-1.5 font-mono text-[11px]">
                      <span className="w-10 shrink-0 text-muted-foreground">{rec.type}</span>
                      <span className="flex-1 truncate" title={`${rec.name} → ${rec.value}`}>{rec.name} → {rec.value}</span>
                      <button type="button" onClick={() => copy(rec.value, `rec-${i}`)} title="Copier la valeur" className="shrink-0 text-muted-foreground hover:text-foreground">
                        {copied === `rec-${i}` ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  ))}
                </div>
                <p className="mt-1.5 text-[11px] text-muted-foreground/70">La propagation DNS prend de quelques minutes à quelques heures. Ces enregistrements couvrent ton domaine avec et sans <span className="font-mono">www</span>.</p>
              </div>
            )}
            <div className="flex items-center gap-2 pt-1">
              <button onClick={() => callDomain('status', domStatus.domain)} disabled={domBusy} className="rounded-md border border-border px-2.5 py-1 text-[12px] font-medium text-muted-foreground hover:bg-accent disabled:opacity-50">Vérifier</button>
              <button onClick={() => callDomain('remove', domStatus.domain)} disabled={domBusy} className="rounded-md border border-border px-2.5 py-1 text-[12px] font-medium text-destructive/80 hover:bg-accent hover:text-destructive disabled:opacity-50">Retirer</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
