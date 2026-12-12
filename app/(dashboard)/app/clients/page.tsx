'use client';

// ── Utilisateurs › Clients ───────────────────────────────────────────────────────────────────────────
// Copié de RevenueCat « Customers » (étude : autopilote/specs/paywalls-utilisateurs.md §1.1) :
// - panneau « Audiences » : 5 audiences par défaut + audiences enregistrées (capture revenuecat-audiences-*.png) ;
// - 4 compteurs « Customers / Active Trials / Active Subscriptions / Total Revenue », « avant → après » avec un filtre ;
// - constructeur de filtres « si / ou », recherche exacte par identifiant, « Export all » ;
// - tableau « Customer | Subscription Status | Auto-Renewal Status | Spent | Latest Purchase », vide = « - ».
// Données : SDK Appolyn + notifications d'Apple (app_store_events). Les rapports d'Apple, anonymes, ne donnent
// que les compteurs : on les montre quand la liste est vide, avec leur date.
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Bookmark, Download, Filter, Info, MoreHorizontal, Plus, RefreshCw, Search, Smartphone, Users, X } from 'lucide-react';
import { useDashboard } from '@/lib/app-context';
import { getCache, setCache } from '@/lib/cache';
import { PageHeader, EmptyState, SkeletonBlock, SkeletonStats } from '@/components/dashboard/shell';
import { SdkModal } from '@/components/dashboard/sdk-modal';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { ClientsNav, Flag, RenewBadge, StatusBadge, customerHref, money, moneySplit, relative, shortDate } from '@/components/customers/ui';
import { FilterBuilder } from '@/components/customers/filter-builder';
import { udb } from '@/lib/customers/db';
import { loadCustomers, type CustomersData } from '@/lib/customers/load';
import { isMissingTable, authedFetch, dayLabel } from '@/lib/alerts/client';
import {
  DEFAULT_AUDIENCES, EMPTY_FILTERS, countConditions, matchFilters, searchCustomers, toCsv, totals,
  type Customer, type FilterSet,
} from '@/lib/customers/model';
import { cn } from '@/lib/utils';

type SavedAudience = { id: string; name: string; description: string; filters: FilterSet; created_at: string };
type Snapshot = { activeSubscribers: number; activeTrials: number; date: string | null } | null;
const PAGE = 100;
const btn = 'inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-border bg-card text-[12px] font-medium hover:bg-accent transition-colors disabled:opacity-50';
const primaryBtn = 'inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-primary text-primary-foreground text-[12px] font-medium hover:opacity-90 transition-opacity disabled:opacity-50';

export default function ClientsPage() {
  const { selectedApp } = useDashboard();
  const appId = selectedApp?.id ?? '';
  const [data, setData] = useState<CustomersData | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);
  const [saved, setSaved] = useState<SavedAudience[] | null>(null);
  const [savedState, setSavedState] = useState<'ok' | 'missing'>('ok');
  const [audience, setAudience] = useState<string>('all');
  const [filters, setFilters] = useState<FilterSet>(EMPTY_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [snapshot, setSnapshot] = useState<Snapshot | undefined>(undefined);
  const [showSdk, setShowSdk] = useState(false);
  const [saveOpen, setSaveOpen] = useState<null | { mode: 'create' | 'rename' | 'duplicate'; id?: string; name: string; description: string }>(null);
  const [saveError, setSaveError] = useState('');
  const [audienceQuery, setAudienceQuery] = useState('');

  // Audience choisie gardée dans l'adresse (retour depuis une fiche).
  // Depuis Répartition : ?attr=<clé>&val=<valeur> ou ?source=<canal> ouvrent la liste déjà filtrée.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const a = p.get('audience');
    if (a) setAudience(a);
    const attr = p.get('attr'); const val = p.get('val'); const source = p.get('source');
    if (attr && val) { setFilters({ groups: [{ conditions: [{ field: 'attribute', key: attr, op: 'isAnyOf', values: [val] }] }] }); setShowFilters(true); }
    else if (source) { setFilters({ groups: [{ conditions: [{ field: 'source', op: 'isAnyOf', values: [source] }] }] }); setShowFilters(true); }
  }, []);
  useEffect(() => {
    const u = new URL(window.location.href);
    if (audience === 'all') u.searchParams.delete('audience'); else u.searchParams.set('audience', audience);
    u.searchParams.delete('attr'); u.searchParams.delete('val'); u.searchParams.delete('source');
    window.history.replaceState(null, '', u.toString());
  }, [audience]);

  // Clients : cache d'abord, puis rechargement.
  useEffect(() => {
    if (!appId) return;
    let cancelled = false;
    const key = `clients:${appId}`;
    const cached = getCache<CustomersData>(key);
    setData(cached ?? null);
    setLoadError(false);
    loadCustomers(appId).then((d) => { if (!cancelled) { setData(d); setCache(key, d); } })
      .catch(() => { if (!cancelled && !cached) setLoadError(true); });
    return () => { cancelled = true; };
  }, [appId, reload]);

  // Audiences enregistrées (migration du 12/12).
  const loadSaved = useCallback(async () => {
    if (!appId) return;
    const { data: rows, error } = await udb.from('customer_audiences').select('id, name, description, filters, created_at').eq('app_id', appId).order('created_at', { ascending: true });
    if (error) { setSavedState(isMissingTable(error) ? 'missing' : 'ok'); setSaved([]); return; }
    setSavedState('ok');
    setSaved((rows ?? []) as SavedAudience[]);
  }, [appId]);
  useEffect(() => { setSaved(null); loadSaved(); }, [loadSaved]);

  // Compteurs d'Apple (rapport SUBSCRIPTION), pour une liste encore vide.
  useEffect(() => {
    if (!appId || !selectedApp?.asc_app_id) { setSnapshot(null); return; }
    let cancelled = false;
    const key = `clients:apple:${appId}`;
    const cached = getCache<Snapshot>(key);
    setSnapshot(cached);
    authedFetch(`/api/alerts/report-events?appId=${appId}&days=7`).then((r) => r.json()).then((j: { snapshot?: Snapshot }) => {
      const s = j.snapshot ?? null;
      if (!cancelled) { setSnapshot(s); setCache(key, s); }
    }).catch(() => { if (!cancelled && cached === undefined) setSnapshot(null); });
    return () => { cancelled = true; };
  }, [appId, selectedApp?.asc_app_id]);

  // Choisir une audience enregistrée charge ses filtres (RevenueCat : ouvrir une liste montre ses filtres).
  const selectAudience = (id: string) => {
    setAudience(id);
    setLimit(PAGE);
    const s = saved?.find((x) => x.id === id);
    setFilters(s ? s.filters ?? EMPTY_FILTERS : EMPTY_FILTERS);
    setShowFilters(false);
  };

  const all = useMemo(() => data?.customers ?? [], [data]);
  const def = DEFAULT_AUDIENCES.find((a) => a.id === audience);
  const savedSel = saved?.find((a) => a.id === audience);
  const base = useMemo(() => (def ? all.filter(def.test) : all), [all, def]);
  const filtered = useMemo(() => searchCustomers(base.filter((c) => matchFilters(c, filters)), search), [base, filters, search]);
  const before = useMemo(() => totals(base), [base]);
  const after = useMemo(() => totals(filtered), [filtered]);
  const nCond = countConditions(filters);
  const narrowed = nCond > 0 || search.trim() !== '';
  const dirty = savedSel ? JSON.stringify(savedSel.filters ?? EMPTY_FILTERS) !== JSON.stringify(filters) : nCond > 0;
  const title = def?.name ?? savedSel?.name ?? 'Tous les clients';
  const description = def?.description ?? savedSel?.description ?? '';

  const exportCsv = () => {
    const blob = new Blob(['﻿' + toCsv(filtered)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `clients-${(selectedApp?.name ?? 'app').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/-+/g, '-').toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  const submitSave = async () => {
    if (!saveOpen || !appId) return;
    const name = saveOpen.name.trim();
    if (!name) { setSaveError('Donne un nom à l\'audience.'); return; }
    setSaveError('');
    const { data: { user } } = await (await import('@/lib/supabase')).supabase.auth.getUser();
    let res: { error: { code?: string; message?: string } | null; data?: { id: string } | null };
    if (saveOpen.mode === 'rename' && saveOpen.id) {
      res = await udb.from('customer_audiences').update({ name, description: saveOpen.description.trim() }).eq('id', saveOpen.id).select('id').maybeSingle();
    } else {
      const src = saveOpen.mode === 'duplicate' ? saved?.find((s) => s.id === saveOpen.id)?.filters ?? filters : filters;
      res = await udb.from('customer_audiences').insert({ user_id: user?.id, app_id: appId, name, description: saveOpen.description.trim(), filters: src }).select('id').maybeSingle();
    }
    if (res.error) { setSaveError(isMissingTable(res.error) ? 'Les audiences enregistrées arrivent avec la migration du 12/12 (pas encore appliquée).' : 'Enregistrement impossible. Réessaie.'); return; }
    setSaveOpen(null);
    await loadSaved();
    if (saveOpen.mode !== 'rename' && res.data?.id) { setAudience(res.data.id); }
  };
  const updateSavedFilters = async () => {
    if (!savedSel) return;
    const { error } = await udb.from('customer_audiences').update({ filters }).eq('id', savedSel.id);
    if (!error) loadSaved();
  };
  const deleteSaved = async (id: string) => {
    if (!window.confirm('Supprimer cette audience ? Les clients ne sont pas touchés.')) return;
    await udb.from('customer_audiences').delete().eq('id', id);
    if (audience === id) selectAudience('all');
    loadSaved();
  };

  if (!selectedApp) {
    return (
      <div className="p-4 md:p-8">
        <PageHeader title="Utilisateurs" description="Tes clients, leur abonnement et ce qu'ils ont dépensé." />
        <EmptyState icon={Smartphone} title="Ajoute d'abord une app" description="Sélectionne une app pour voir ses clients."
          action={<Link href="/app/settings/apps" className="text-sm text-primary hover:underline">Ouvrir Mes apps →</Link>} />
      </div>
    );
  }

  const savedList = (saved ?? []).filter((s) => !audienceQuery.trim() || s.name.toLowerCase().includes(audienceQuery.trim().toLowerCase()));
  const defList = DEFAULT_AUDIENCES.filter((s) => !audienceQuery.trim() || s.name.toLowerCase().includes(audienceQuery.trim().toLowerCase()));
  const emptyApp = data && all.length === 0;
  // Sans notification d'Apple, le statut des abonnements est inconnu : sur la vue complète on montre alors
  // les compteurs du rapport quotidien d'Apple (anonymes, mais vrais) plutôt qu'un faux zéro.
  const noAppleStatus = !!data && (data.apple !== 'ok' || data.appleEvents === 0);
  const appleSnap = snapshot && noAppleStatus && (emptyApp || (audience === 'all' && !narrowed)) ? snapshot : null;
  const subHint = appleSnap ? `rapport Apple${appleSnap.date ? ` du ${dayLabel(appleSnap.date)}` : ''}` : noAppleStatus ? 'statut inconnu sans les notifications d\'Apple' : 'production seulement';

  const stat = (label: string, b: React.ReactNode, a: React.ReactNode, hint?: string) => (
    <div className="rounded-xl border border-border/50 bg-card p-4 min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-2xl font-semibold tracking-tight mt-1 tabular-nums leading-tight break-words">
        {narrowed ? <><span className="text-muted-foreground/70 font-normal text-lg">{b}</span> <span className="text-muted-foreground/70 font-normal text-lg">→</span> {a}</> : a}
      </p>
      {hint && <p className="text-[11px] text-muted-foreground/70 mt-1">{hint}</p>}
    </div>
  );

  return (
    <div className="p-4 md:p-8">
      <PageHeader
        title="Utilisateurs"
        description="Tes clients, leur abonnement et ce qu'ils ont dépensé. Ouvre une fiche pour voir tout son parcours."
        actions={<button onClick={() => setShowSdk(true)} className={btn}><Download className="h-3.5 w-3.5" /> Connecter mes utilisateurs</button>}
      />
      <ClientsNav />

      <div className="flex flex-col lg:flex-row gap-4">
        {/* Panneau « Audiences » (RevenueCat « Lists ») */}
        <aside className="lg:w-60 shrink-0">
          <div className="lg:hidden">
            <label className="text-xs text-muted-foreground" htmlFor="audience-mobile">Audience</label>
            <select id="audience-mobile" className="mt-1 h-9 w-full rounded-lg border border-border bg-card px-2.5 text-sm" value={audience} onChange={(e) => selectAudience(e.target.value)}>
              {DEFAULT_AUDIENCES.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              {(saved ?? []).length > 0 && <optgroup label="Audiences enregistrées">{(saved ?? []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</optgroup>}
            </select>
          </div>
          <div className="hidden lg:block rounded-xl border border-border/50 bg-card p-2.5 sticky top-4">
            <p className="text-xs font-medium text-muted-foreground px-1.5 pt-0.5 pb-2">Audiences</p>
            <button type="button" onClick={() => { setShowFilters(true); setSaveOpen({ mode: 'create', name: '', description: '' }); }}
              className="w-full flex items-center gap-1.5 h-8 px-2 rounded-md text-[13px] text-primary hover:bg-primary/5">
              <Plus className="h-3.5 w-3.5" /> Nouvelle audience
            </button>
            <div className="relative my-2">
              <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input value={audienceQuery} onChange={(e) => setAudienceQuery(e.target.value)} placeholder="Rechercher une audience…"
                className="w-full h-8 rounded-md border border-border bg-background pl-8 pr-2 text-[12px] focus:outline-none focus:ring-2 focus:ring-primary/30" />
            </div>
            <div className="space-y-0.5">
              {defList.map((a) => (
                <button key={a.id} type="button" onClick={() => selectAudience(a.id)} title={a.description}
                  className={cn('w-full flex items-center gap-2 h-8 px-2 rounded-md text-[13px] text-left transition-colors', audience === a.id ? 'bg-accent font-medium' : 'hover:bg-accent/60')}>
                  <span className="h-5 w-5 rounded-md bg-emerald-500/15 text-emerald-600 inline-flex items-center justify-center shrink-0"><Users className="h-3 w-3" /></span>
                  <span className="truncate">{a.name}</span>
                </button>
              ))}
            </div>
            <p className="text-[11px] font-medium text-muted-foreground px-1.5 pt-3 pb-1">Audiences enregistrées</p>
            {saved === null ? (
              <div className="h-8 mx-1.5 rounded-md bg-muted animate-pulse" />
            ) : savedState === 'missing' ? (
              <p className="text-[11px] text-muted-foreground/80 px-1.5 leading-relaxed">Arrivent avec la migration du 12/12, pas encore appliquée.</p>
            ) : savedList.length === 0 ? (
              <p className="text-[11px] text-muted-foreground/80 px-1.5 leading-relaxed">Filtre ta liste, puis « Enregistrer l&apos;audience » pour la retrouver ici.</p>
            ) : (
              <div className="space-y-0.5">
                {savedList.map((a) => (
                  <div key={a.id} className={cn('group flex items-center gap-1 rounded-md pr-1', audience === a.id ? 'bg-accent' : 'hover:bg-accent/60')}>
                    <button type="button" onClick={() => selectAudience(a.id)} title={a.description || a.name}
                      className={cn('flex-1 min-w-0 flex items-center gap-2 h-8 px-2 text-[13px] text-left', audience === a.id && 'font-medium')}>
                      <Bookmark className="h-3.5 w-3.5 text-primary shrink-0" /><span className="truncate">{a.name}</span>
                    </button>
                    <DropdownMenu>
                      <DropdownMenuTrigger className="h-6 w-6 inline-flex items-center justify-center rounded text-muted-foreground hover:text-foreground opacity-60 group-hover:opacity-100" aria-label={`Actions pour ${a.name}`}>
                        <MoreHorizontal className="h-3.5 w-3.5" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setSaveOpen({ mode: 'rename', id: a.id, name: a.name, description: a.description })}>Renommer</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setSaveOpen({ mode: 'duplicate', id: a.id, name: `${a.name} (copie)`, description: a.description })}>Dupliquer</DropdownMenuItem>
                        <DropdownMenuItem className="text-rose-600" onClick={() => deleteSaved(a.id)}>Supprimer</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>

        <div className="flex-1 min-w-0 space-y-4">
          {/* En-tête de l'audience */}
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold tracking-tight inline-flex items-center gap-1.5">
                {title}
                {description && <span title={description} className="text-muted-foreground"><Info className="h-4 w-4" /></span>}
              </h2>
              {description && <p className="text-[12px] text-muted-foreground mt-0.5 max-w-2xl">{description}</p>}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button className={btn} onClick={() => setReload((x) => x + 1)} title="Recharger"><RefreshCw className="h-3.5 w-3.5" /> Actualiser</button>
              <button className={btn} onClick={exportCsv} disabled={!filtered.length}><Download className="h-3.5 w-3.5" /> Tout exporter</button>
            </div>
          </div>

          {/* Recherche exacte + filtres */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input value={search} onChange={(e) => { setSearch(e.target.value); setLimit(PAGE); }}
                placeholder="Identifiant d'utilisateur ou de transaction (exact)"
                className="w-full h-8 rounded-lg border border-border bg-card pl-8 pr-8 text-[12px] focus:outline-none focus:ring-2 focus:ring-primary/30" />
              {search && <button onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label="Effacer la recherche"><X className="h-3.5 w-3.5" /></button>}
            </div>
            <button className={cn(btn, nCond > 0 && 'border-primary/40 text-primary')} onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters}>
              <Filter className="h-3.5 w-3.5" /> {showFilters ? 'Masquer les filtres' : 'Filtrer'}
              {nCond > 0 && <span className="ml-0.5 rounded-full bg-primary text-primary-foreground text-[10px] h-4 min-w-4 px-1 inline-flex items-center justify-center">{nCond}</span>}
            </button>
            {dirty && (savedSel
              ? <button className={primaryBtn} onClick={updateSavedFilters}><Bookmark className="h-3.5 w-3.5" /> Mettre à jour l&apos;audience</button>
              : <button className={primaryBtn} onClick={() => setSaveOpen({ mode: 'create', name: '', description: '' })}><Bookmark className="h-3.5 w-3.5" /> Enregistrer l&apos;audience</button>)}
          </div>
          {showFilters && (
            <div className="rounded-xl border border-border/50 bg-card p-4">
              <FilterBuilder value={filters} onChange={(f) => { setFilters(f); setLimit(PAGE); }} customers={base} />
            </div>
          )}

          {/* Compteurs (RevenueCat) */}
          {loadError ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 text-sm flex items-center justify-between gap-3 flex-wrap">
              <span className="text-rose-600">Impossible de charger les clients pour le moment.</span>
              <button className={btn} onClick={() => setReload((x) => x + 1)}><RefreshCw className="h-3.5 w-3.5" /> Réessayer</button>
            </div>
          ) : !data ? (
            <SkeletonStats count={4} />
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {stat('Clients', before.customers.toLocaleString('fr-FR'), after.customers.toLocaleString('fr-FR'), emptyApp ? 'SDK pas encore branché' : undefined)}
              {stat('Essais actifs', before.activeTrials.toLocaleString('fr-FR'), appleSnap ? appleSnap.activeTrials.toLocaleString('fr-FR') : after.activeTrials.toLocaleString('fr-FR'), subHint)}
              {stat('Abonnements actifs', before.activeSubscriptions.toLocaleString('fr-FR'), appleSnap ? appleSnap.activeSubscribers.toLocaleString('fr-FR') : after.activeSubscriptions.toLocaleString('fr-FR'), subHint)}
              {stat('Revenu total', moneySplit(before.revenue).main, emptyApp ? '-' : moneySplit(after.revenue).main,
                emptyApp ? 'par client, avec le SDK ou les notifications d\'Apple' : `${moneySplit(after.revenue).rest ? `+ ${moneySplit(after.revenue).rest}, ` : ''}production, remboursements déduits`)}
            </div>
          )}

          {/* Tableau */}
          {!data && !loadError ? (
            <SkeletonBlock rows={6} />
          ) : data && all.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Tes clients apparaîtront ici"
              description={`Chaque client avec son statut d'abonnement, ce qu'il a dépensé et son parcours. Deux façons de les faire arriver : brancher le SDK Appolyn (un client par appareil, avec son parcours), ou poser l'adresse des notifications d'Apple (un client par abonnement, sans SDK).${data.apple === 'missing' ? ' Les notifications d\'Apple arrivent avec la migration du 12/12, pas encore appliquée.' : ''} Les rapports quotidiens d'Apple sont anonymes : ils donnent les compteurs ci-dessus, pas la liste.`}
              action={
                <div className="flex items-center gap-2 flex-wrap justify-center">
                  <button onClick={() => setShowSdk(true)} className={primaryBtn}>Brancher le SDK</button>
                  <Link href="/app/notifications/apple" className={btn}>Brancher les notifications d&apos;Apple</Link>
                </div>
              }
            />
          ) : data && filtered.length === 0 ? (
            <div className="rounded-xl border border-border/50 bg-card py-12 px-6 text-center">
              <p className="text-sm font-medium">Aucun client ne correspond à ces filtres.</p>
              <p className="text-[12px] text-muted-foreground mt-1">{search ? 'La recherche est exacte : colle l\'identifiant entier.' : 'Élargis tes conditions ou change d\'audience.'}</p>
              <button onClick={() => { setFilters(savedSel?.filters ?? EMPTY_FILTERS); setSearch(''); }} className="mt-3 text-sm text-primary hover:underline">Effacer les filtres</button>
            </div>
          ) : data ? (
            <CustomersTable rows={filtered} limit={limit} onMore={() => setLimit((l) => l + PAGE)} />
          ) : null}

          {data && all.length > 0 && (
            <p className="text-[11px] text-muted-foreground">
              Sources : SDK Appolyn ({data.sdkClients.toLocaleString('fr-FR')} appareil{data.sdkClients > 1 ? 's' : ''}) · notifications d&apos;Apple
              {data.apple === 'ok' ? ` (${data.appleEvents.toLocaleString('fr-FR')} événement${data.appleEvents > 1 ? 's' : ''})` : data.apple === 'missing' ? ' (migration du 12/12 pas appliquée)' : ' (lecture impossible)'}.
              {' '}« Inconnu » = achat vu par le SDK sans notification d&apos;Apple pour donner l&apos;état réel.
            </p>
          )}
        </div>
      </div>

      <SdkModal open={showSdk} onClose={() => setShowSdk(false)} />

      <Dialog open={!!saveOpen} onOpenChange={(o) => { if (!o) { setSaveOpen(null); setSaveError(''); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{saveOpen?.mode === 'rename' ? 'Renommer l\'audience' : saveOpen?.mode === 'duplicate' ? 'Dupliquer l\'audience' : 'Enregistrer l\'audience'}</DialogTitle>
            <DialogDescription>{saveOpen?.mode === 'create' ? `Les filtres actuels (${nCond} condition${nCond > 1 ? 's' : ''}) sont gardés. Tu retrouves l'audience dans le panneau de gauche, et tu peux la viser depuis une campagne de paywalls.` : 'Le nom apparaît dans le panneau de gauche.'}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium" htmlFor="aud-name">Nom de l&apos;audience</label>
              <input id="aud-name" autoFocus maxLength={80} value={saveOpen?.name ?? ''} onChange={(e) => setSaveOpen((s) => (s ? { ...s, name: e.target.value } : s))}
                placeholder="Ex. Abonnés France" className="mt-1 h-9 w-full rounded-lg border border-border bg-background px-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
            </div>
            <div>
              <label className="text-xs font-medium" htmlFor="aud-desc">Description <span className="text-muted-foreground font-normal">(facultatif)</span></label>
              <textarea id="aud-desc" maxLength={240} rows={2} value={saveOpen?.description ?? ''} onChange={(e) => setSaveOpen((s) => (s ? { ...s, description: e.target.value } : s))}
                placeholder="Ex. 25-35 ans, iOS, Europe" className="mt-1 w-full rounded-lg border border-border bg-background px-2.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
              <p className="text-[11px] text-muted-foreground/70 mt-0.5 text-right">{(saveOpen?.description ?? '').length} / 240</p>
            </div>
            {saveError && <p className="text-[12px] text-rose-600">{saveError}</p>}
          </div>
          <DialogFooter>
            <button className={btn} onClick={() => setSaveOpen(null)}>Annuler</button>
            <button className={primaryBtn} onClick={submitSave}>Enregistrer</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Tableau à 5 colonnes de RevenueCat ; cartes sur mobile (charte).
function CustomersTable({ rows, limit, onMore }: { rows: Customer[]; limit: number; onMore: () => void }) {
  const shown = rows.slice(0, limit);
  const idCell = (c: Customer) => (
    <span className="flex items-center gap-2 min-w-0">
      <Flag code={c.country ?? c.storeCountry} />
      {c.kind === 'apple' && <span className="text-[10px] rounded bg-muted px-1 py-0.5 text-muted-foreground shrink-0" title="Abonné connu par les notifications d'Apple, sans SDK">Anonyme</span>}
      <span className="font-mono text-[12px] text-primary truncate">{c.appUserId}</span>
    </span>
  );
  return (
    <div className="rounded-xl border border-border/50 bg-card overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-border/50">
        <h3 className="text-sm font-medium">Clients</h3>
        <span className="text-xs text-muted-foreground tabular-nums">{rows.length.toLocaleString('fr-FR')}</span>
      </div>
      {/* Bureau */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm table-fixed min-w-[760px]">
          <thead>
            <tr className="text-left text-xs text-muted-foreground bg-muted/40">
              <th className="font-medium px-4 py-2.5 w-[32%]">Client</th>
              <th className="font-medium px-4 py-2.5 w-[21%]">Statut d&apos;abonnement</th>
              <th className="font-medium px-4 py-2.5 w-[18%]">Renouvellement auto</th>
              <th className="font-medium px-4 py-2.5 w-[11%] text-right">Dépensé</th>
              <th className="font-medium px-4 py-2.5">Dernier achat</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((c) => (
              <tr key={c.key} className="border-t border-border/40 hover:bg-accent/40 transition-colors">
                <td className="px-4 py-2.5"><Link href={customerHref(c.key)} className="block min-w-0 hover:underline">{idCell(c)}</Link></td>
                <td className="px-4 py-2.5"><StatusBadge status={c.status} /></td>
                <td className="px-4 py-2.5"><RenewBadge value={c.autoRenew} /></td>
                <td className="px-4 py-2.5 text-right tabular-nums">{c.spent > 0 ? money(c.spent, c.currency, 0) : '-'}</td>
                <td className="px-4 py-2.5 truncate" title={c.latestPurchaseAt ? `${c.latestProduct}, le ${shortDate(c.latestPurchaseAt)}` : undefined}>{c.latestProduct ?? '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* Mobile */}
      <div className="md:hidden divide-y divide-border/40">
        {shown.map((c) => (
          <Link key={c.key} href={customerHref(c.key)} className="block px-4 py-3 hover:bg-accent/40">
            <div className="min-w-0">{idCell(c)}</div>
            {!c.status && !c.latestProduct ? (
              <p className="mt-1.5 text-[12px] text-muted-foreground">Aucun achat{c.lastSeen ? `, vu ${relative(c.lastSeen)}` : ''}</p>
            ) : (
              <>
                <div className="mt-2 flex items-center gap-1.5 flex-wrap"><StatusBadge status={c.status} />{c.autoRenew && <RenewBadge value={c.autoRenew} />}</div>
                <div className="mt-1.5 flex items-center justify-between gap-2 text-[12px] text-muted-foreground">
                  <span className="truncate">{c.latestProduct ?? '-'}</span>
                  <span className="tabular-nums text-foreground shrink-0">{c.spent > 0 ? money(c.spent, c.currency, 0) : '-'}</span>
                </div>
              </>
            )}
          </Link>
        ))}
      </div>
      {rows.length > shown.length && (
        <div className="border-t border-border/50 px-4 py-3 flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[12px] text-muted-foreground">{shown.length.toLocaleString('fr-FR')} sur {rows.length.toLocaleString('fr-FR')} clients, les plus récemment vus d&apos;abord</span>
          <button onClick={onMore} className={btn}>Afficher 100 de plus</button>
        </div>
      )}
    </div>
  );
}
