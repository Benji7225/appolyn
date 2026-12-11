'use client';

// Barre d'état de l'éditeur de site : brouillon → « Publier » (Shopify : « N modifications
// non publiées », « Annuler les modifications »), bascule ordinateur / mobile (Framer),
// et synchronisation par version avec l'App Store.

import { Segmented } from '@/components/site/builder/fields';
import { Smartphone, Monitor, RefreshCw, ExternalLink, Check, Undo2, Rocket, Globe, Sparkles } from 'lucide-react';

export function EditorBar({
  status, publicUrl, slug, changes, device, setDevice, refreshing, onRefresh, onDiscard, publishing, published, onPublish, canPublish,
  error, live, version, versionDate, newVersion,
}: {
  status: 'live' | 'offline' | 'draft'; publicUrl: string; slug: string; changes: number;
  device: 'desktop' | 'mobile'; setDevice: (d: 'desktop' | 'mobile') => void;
  refreshing: boolean; onRefresh: () => void; onDiscard: () => void;
  publishing: boolean; published: boolean; onPublish: () => void; canPublish: boolean;
  error: string; live: boolean; version: string; versionDate: string | null; newVersion: boolean;
}) {
  const row = status !== 'draft';
  const isLive = status === 'live';
  const date = versionDate ? new Date(versionDate).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  return (
    <>
      {/* Barre d'état : publication (Shopify : brouillon → Publier) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/50 bg-card px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${isLive ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400' : row ? 'bg-muted text-muted-foreground' : 'bg-amber-500/15 text-amber-700'}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${isLive ? 'bg-emerald-500' : row ? 'bg-muted-foreground' : 'bg-amber-500'}`} />
            {isLive ? 'En ligne' : row ? 'Hors ligne' : 'Pas encore publié'}
          </span>
          {row ? (
            <a href={publicUrl} target="_blank" rel="noreferrer" className="inline-flex min-w-0 items-center gap-1 truncate text-xs text-primary hover:underline">
              <Globe className="h-3.5 w-3.5 shrink-0" />{publicUrl.replace(/^https:\/\//, '')}<ExternalLink className="h-3 w-3 shrink-0" />
            </a>
          ) : <span className="text-xs text-muted-foreground">Ton site sera en ligne sur appolyn.io/site/{slug} dès que tu publies.</span>}
          {changes > 0 && <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-400">{changes} modification{changes > 1 ? 's' : ''} non publiée{changes > 1 ? 's' : ''}</span>}
        </div>
        <div className="flex items-center gap-2">
          <Segmented value={device} onChange={setDevice} options={[
            { id: 'desktop', label: <><Monitor className="h-3.5 w-3.5" />Ordinateur</> },
            { id: 'mobile', label: <><Smartphone className="h-3.5 w-3.5" />Mobile</> },
          ]} />
          <button onClick={onRefresh} disabled={refreshing} title="Relire ta fiche App Store (captures, textes, version, avis)"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border/60 px-2.5 text-xs hover:bg-accent disabled:opacity-50">
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />Rafraîchir
          </button>
          {changes > 0 && (
            <button onClick={onDiscard} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border/60 px-2.5 text-xs hover:bg-accent">
              <Undo2 className="h-3.5 w-3.5" />Annuler les modifications
            </button>
          )}
          <button onClick={onPublish} disabled={publishing || !canPublish}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-foreground px-3.5 text-xs font-semibold text-background hover:opacity-90 disabled:opacity-40">
            {publishing ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : published ? <Check className="h-3.5 w-3.5" /> : <Rocket className="h-3.5 w-3.5" />}
            {publishing ? 'Publication…' : published ? 'Publié' : row ? 'Publier' : 'Publier mon site'}
          </button>
        </div>
      </div>
      {error && <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}
      {live && version && (
        <div className={`flex items-start gap-2 rounded-lg px-3 py-2 text-xs ${newVersion ? 'border border-sky-500/30 bg-sky-500/10 text-sky-800 dark:text-sky-300' : 'text-muted-foreground'}`}>
          {newVersion ? <Sparkles className="mt-px h-3.5 w-3.5 shrink-0" /> : <Check className="mt-px h-3.5 w-3.5 shrink-0 text-emerald-600" />}
          <span>
            {newVersion
              ? <>Nouvelle version {version} sur l&apos;App Store{date ? ` (${date})` : ''}. Ton site public l&apos;affiche déjà : captures, textes et section « Nouveautés » se mettent à jour seuls. « Publier » met aussi à jour la copie de secours.</>
              : <>Synchronisé avec l&apos;App Store : version {version}{date ? ` du ${date}` : ''}. Chaque nouvelle version met le site à jour toute seule (captures, textes, « Nouveautés »).</>}
          </span>
        </div>
      )}

    </>
  );
}
