'use client';

// ── Alertes › Branchement Apple ───────────────────────────────────────────────
// Les App Store Server Notifications V2 : chaque achat arrive dans Appolyn en quelques secondes.
// Copié de (autopilote/specs/alertes.md §2.1) :
// - titre, phrase d'intro, pastille d'état, « Dernière notification il y a N jours » dès 7 jours,
//   onglets « Directement depuis Apple / Via RevenueCat / Via ton serveur », « Copier l'URL »,
//   « Garde cette URL secrète », « Prompt pour ton agent de code », repli « Afficher l'URL de cette
//   app » quand tout va bien, conseil de test TestFlight : Superwall (Settings › Revenue Tracking) ;
// - bloc URL + « Aucune notification reçue », champ de transfert « Forwarding URL »,
//   extrait Node/Express/Axios « tel quel, avant toute autre logique » : RevenueCat ;
// - étapes manuelles, rôles, note sandbox : aide App Store Connect d'Apple.
// « Configurer l'URL pour moi » (Superwall) demande d'écrire chez Apple : pas encore là, dit tel quel.
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Check, ChevronDown, Copy, ExternalLink, Lock, Plug, RefreshCw, Smartphone } from 'lucide-react';
import { useDashboard } from '@/lib/app-context';
import { supabase } from '@/lib/supabase';
import { PageHeader, EmptyState, SkeletonBlock } from '@/components/dashboard/shell';
import { AlertsNav } from '@/components/alerts/alerts-nav';
import { checkTarget } from '@/lib/alerts/catalog';
import { ago, db, endpointUrl, isMissingTable, newToken, type EndpointRow } from '@/lib/alerts/client';
import { cn } from '@/lib/utils';

type Path = 'apple' | 'revenuecat' | 'server';
const PATHS: { id: Path; label: string }[] = [
  { id: 'apple', label: 'Directement depuis Apple' },
  { id: 'revenuecat', label: 'Via RevenueCat' },
  { id: 'server', label: 'Via ton serveur' },
];

const btn = 'inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-border bg-background text-[13px] hover:bg-accent transition-colors disabled:opacity-50';
const btnPrimary = 'inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50';

function useCopy(): [string, (key: string, text: string) => void] {
  const [copied, setCopied] = useState('');
  const copy = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).then(() => { setCopied(key); setTimeout(() => setCopied(''), 1500); }, () => {});
  };
  return [copied, copy];
}

// Extrait de RevenueCat (« Forwarding Apple notifications to RevenueCat », Node + Express + Axios),
// adresse d'Appolyn déjà remplie comme chez Superwall.
function serverSnippet(url: string): string {
  return `app.post('/subscription-update', (req, res) => {
  // - Dire à Apple que la notification est reçue
  res.status(200).json();

  // - Transférer le corps tel quel à Appolyn, avant toute autre logique
  axios.post('${url}', req.body, { timeout: 5000 })
    .then(() => console.log('Transféré à Appolyn'))
    .catch((error) => console.error('Échec du transfert à Appolyn', error));
});`;
}

// « Prompt for your coding agent » (Superwall).
function agentPrompt(url: string): string {
  return `Mon serveur reçoit les App Store Server Notifications d'Apple. Ajoute un transfert vers Appolyn : `
    + `dans la route qui reçoit ces notifications, dès la réception et avant toute autre logique, envoie la requête `
    + `telle quelle (même corps JSON, sans la modifier) en POST à ${url} avec l'en-tête Content-Type: application/json `
    + `et un délai maximal de 5 secondes. Un échec de ce transfert ne doit jamais changer la réponse faite à Apple. `
    + `Cette adresse est secrète : mets-la dans une variable d'environnement, pas dans le code.`;
}

export default function AlertsApplePage() {
  const { selectedApp, loadingApps } = useDashboard();
  const appId = selectedApp?.id ?? '';
  const [state, setState] = useState<'loading' | 'ok' | 'not-installed' | 'error'>('loading');
  const [endpoint, setEndpoint] = useState<EndpointRow | null>(null);
  const [path, setPath] = useState<Path>('apple');
  const [showUrl, setShowUrl] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [forward, setForward] = useState('');
  const [forwardMsg, setForwardMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [checking, setChecking] = useState(false);
  const [copied, copy] = useCopy();

  const load = useCallback(async () => {
    if (!appId) return;
    const r = await db.from('alert_endpoints').select('*').eq('app_id', appId).maybeSingle();
    if (isMissingTable(r.error)) { setState('not-installed'); return; }
    if (r.error) { setState('error'); return; }
    const ep = (r.data as EndpointRow | null) ?? null;
    setEndpoint(ep);
    setForward(ep?.forward_url ?? '');
    setState('ok');
  }, [appId]);

  useEffect(() => { setState('loading'); setEndpoint(null); setForwardMsg(null); load(); }, [load]);

  const create = async () => {
    setCreating(true); setCreateError('');
    const { data: { user } } = await supabase.auth.getUser();
    const r = await db.from('alert_endpoints').insert({ user_id: user?.id, app_id: appId, token: newToken() }).select('*').single();
    setCreating(false);
    if (r.error) { setCreateError('Création impossible pour le moment. Réessaie dans un instant.'); return; }
    setEndpoint(r.data as EndpointRow);
  };

  const checkAgain = async () => { setChecking(true); await load(); setChecking(false); };

  const saveForward = async () => {
    if (!endpoint) return;
    const v = forward.trim();
    const local = typeof window !== 'undefined' && /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname);
    const bad = v ? checkTarget('webhook', v, local) : null;
    if (bad) { setForwardMsg({ ok: false, text: bad }); return; }
    const r = await db.from('alert_endpoints').update({ forward_url: v }).eq('id', endpoint.id);
    if (r.error) { setForwardMsg({ ok: false, text: 'Enregistrement impossible. Réessaie dans un instant.' }); return; }
    setEndpoint({ ...endpoint, forward_url: v });
    setForwardMsg({ ok: true, text: v ? 'Enregistré. Chaque notification sera aussi transférée à cette adresse, telle qu\'Apple l\'a envoyée.' : 'Transfert retiré.' });
  };

  const header = (
    <PageHeader title="Alertes" description="Branche les notifications serveur d'Apple : chaque achat arrive dans Appolyn en quelques secondes, sans attendre le rapport du lendemain." />
  );

  if (!loadingApps && !selectedApp) {
    return (
      <div className="p-4 md:p-8">
        {header}
        <AlertsNav />
        <EmptyState icon={Smartphone} title="Aucune app sélectionnée" description="Ajoute ou choisis une app en haut à droite pour brancher ses notifications."
          action={<Link href="/app/apps" className="text-sm font-medium text-primary hover:underline">Mes apps</Link>} />
      </div>
    );
  }

  if (state === 'not-installed') {
    return (
      <div className="p-4 md:p-8">
        {header}
        <AlertsNav />
        <EmptyState icon={Lock} title="Le branchement temps réel n'est pas encore activé sur Appolyn"
          description="Le fil marche déjà avec tes rapports Apple, avec un jour de décalage. L'adresse à coller chez Apple sera disponible dès la mise à jour de la base d'Appolyn."
          action={<Link href="/app/notifications" className="text-sm font-medium text-primary hover:underline">Voir le fil</Link>} />
      </div>
    );
  }

  const url = endpoint ? endpointUrl(endpoint.token) : '';
  const last = endpoint?.last_received_at ?? null;
  const stale = !!last && Date.now() - Date.parse(last) >= 7 * 86400_000;
  const allGood = !!endpoint && !!last && !stale && !endpoint.last_error;
  const ascUrl = selectedApp?.asc_app_id ? `https://appstoreconnect.apple.com/apps/${selectedApp.asc_app_id}` : 'https://appstoreconnect.apple.com/apps';

  // Pastille (Superwall : Set / Reaching Superwall / Not set…), limitée à ce qu'Appolyn sait vraiment.
  const pill = !endpoint
    ? { label: 'Non configurée', cls: 'bg-muted text-muted-foreground' }
    : !last
      ? { label: 'Aucune notification reçue', cls: 'bg-amber-500/10 text-amber-700' }
      : endpoint.last_error
        ? { label: 'À vérifier', cls: 'bg-amber-500/10 text-amber-700' }
        : stale
        ? { label: `Dernière notification ${ago(last)}`, cls: 'bg-amber-500/10 text-amber-700' }
        : { label: 'Reçues par Appolyn', cls: 'bg-emerald-500/10 text-emerald-700' };

  const urlBlock = endpoint && (
    <div className="space-y-2">
      <label className="text-[13px] font-medium" htmlFor="alerts-apple-url">URL de notification Appolyn</label>
      <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
        <input id="alerts-apple-url" readOnly value={url} onFocus={(e) => e.currentTarget.select()}
          className="h-9 w-full min-w-0 rounded-lg border border-border bg-muted/40 px-3 font-mono text-[12px]" />
        <button type="button" className={cn(btnPrimary, 'shrink-0')} onClick={() => copy('url', url)}>
          {copied === 'url' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied === 'url' ? 'Copiée' : 'Copier l\'URL'}
        </button>
      </div>
      <p className="text-[12px] text-muted-foreground flex items-start gap-1.5">
        <Lock className="h-3.5 w-3.5 mt-px shrink-0" />Garde cette URL secrète : elle contient le jeton de ton app, qui fait entrer des événements dans Appolyn.
      </p>
    </div>
  );

  return (
    <div className="p-4 md:p-8">
      {header}
      <AlertsNav />

      {state === 'loading' || !selectedApp ? <SkeletonBlock rows={6} /> : state === 'error' ? (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 text-sm text-rose-600">
          Impossible de lire le branchement pour le moment. <button type="button" onClick={checkAgain} className="underline">Réessayer</button>
        </div>
      ) : (
        <div className="space-y-5">
          <section className="rounded-xl border border-border/50 bg-card p-5 space-y-5">
            {/* 1. Titre, intro (Superwall) et état. */}
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="min-w-0 max-w-2xl">
                <h2 className="text-base font-semibold">Notifications serveur App Store</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Apple envoie une notification à chaque événement d&apos;abonnement : achat, renouvellement, annulation, remboursement ou problème de paiement.
                  Appolyn la reçoit, la vérifie (signature d&apos;Apple) et te prévient selon tes réglages.
                </p>
              </div>
              <span className={cn('inline-flex items-center h-7 px-2.5 rounded-full text-[12px] font-medium whitespace-nowrap', pill.cls)}>{pill.label}</span>
            </div>

            {endpoint && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[13px]">
                <div className="rounded-lg bg-muted/40 px-3 py-2"><p className="text-muted-foreground text-[12px]">App</p><p className="font-medium truncate">{selectedApp.name}</p></div>
                <div className="rounded-lg bg-muted/40 px-3 py-2"><p className="text-muted-foreground text-[12px]">Reçues</p><p className="font-medium tabular-nums">{(endpoint.received_count ?? 0).toLocaleString('fr-FR')}</p></div>
                <div className="rounded-lg bg-muted/40 px-3 py-2"><p className="text-muted-foreground text-[12px]">Dernière</p><p className="font-medium">{last ? ago(last) : 'Jamais'}</p></div>
                <div className="rounded-lg bg-muted/40 px-3 py-2"><p className="text-muted-foreground text-[12px]">Environnement</p><p className="font-medium">{endpoint.last_environment ? (endpoint.last_environment === 'Sandbox' ? 'Sandbox' : 'Production') : 'Aucune'}</p></div>
              </div>
            )}

            {endpoint?.last_error && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/5 p-3 flex gap-2 text-[13px] text-rose-700">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" /><p>{endpoint.last_error}</p>
              </div>
            )}

            {/* 2. Pas encore d'adresse : on la crée (une par app, avec un jeton). */}
            {!endpoint ? (
              <div className="rounded-lg border border-primary/25 bg-primary/[0.04] p-4 space-y-3">
                <p className="text-sm">
                  Appolyn crée une adresse propre à <span className="font-medium">{selectedApp.name}</span>. Tu la colles ensuite dans App Store Connect : deux minutes, une seule fois.
                </p>
                <button type="button" className={btnPrimary} onClick={create} disabled={creating}>
                  <Plug className="h-4 w-4" />{creating ? 'Création…' : 'Créer l\'adresse de cette app'}
                </button>
                {createError && <p className="text-[13px] text-rose-600">{createError}</p>}
              </div>
            ) : allGood && !showUrl ? (
              // 8. Tout va bien : l'URL se replie (Superwall « Show this app's URL »).
              <button type="button" onClick={() => setShowUrl(true)} className="text-sm text-primary hover:underline inline-flex items-center gap-1">
                Afficher l&apos;URL de cette app<ChevronDown className="h-4 w-4" />
              </button>
            ) : urlBlock}

            {endpoint && (
              <div className="flex items-center gap-2 flex-wrap">
                <a href={ascUrl} target="_blank" rel="noreferrer" className={btn}><ExternalLink className="h-3.5 w-3.5" />Ouvrir App Store Connect</a>
                <button type="button" className={btn} onClick={checkAgain} disabled={checking}>
                  <RefreshCw className={cn('h-3.5 w-3.5', checking && 'animate-spin')} />Vérifier à nouveau
                </button>
                {last && <Link href="/app/notifications" className="text-[13px] text-primary hover:underline ml-1">Voir le fil</Link>}
              </div>
            )}
          </section>

          {/* 5. Les chemins possibles (onglets Superwall). */}
          {endpoint && !allGood && (
            <section className="rounded-xl border border-border/50 bg-card p-5 space-y-4">
              <div>
                <h2 className="text-sm font-medium">Envoyer les notifications à Appolyn</h2>
                <p className="text-sm text-muted-foreground mt-0.5">Apple n&apos;accepte qu&apos;une seule adresse par app. Choisis le chemin qui correspond à ton installation.</p>
              </div>
              <div className="overflow-x-auto -mx-1 px-1">
                <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-background p-1">
                  {PATHS.map((p) => (
                    <button key={p.id} type="button" onClick={() => setPath(p.id)} aria-pressed={path === p.id}
                      className={cn('h-8 px-3 rounded-lg text-[13px] whitespace-nowrap transition-colors',
                        path === p.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground hover:bg-accent')}>{p.label}</button>
                  ))}
                </div>
              </div>

              {path === 'apple' && (
                <div className="space-y-3 text-sm">
                  <p className="text-muted-foreground">Pour une app qui n&apos;envoie ses notifications à aucun autre serveur. Rôle nécessaire dans App Store Connect : Account Holder, Admin, App Manager ou Marketing.</p>
                  <ol className="list-decimal pl-5 space-y-1.5">
                    <li>Copie l&apos;URL ci-dessus.</li>
                    <li>Dans App Store Connect, ouvre <span className="font-medium">Apps</span> et sélectionne {selectedApp.name}.</li>
                    <li>Dans la barre latérale, sous <span className="font-medium">General</span>, clique sur <span className="font-medium">App Information</span>.</li>
                    <li>Descends jusqu&apos;à <span className="font-medium">App Store Server Notifications</span>.</li>
                    <li>Sous <span className="font-medium">Production Server URL</span>, clique sur <span className="font-medium">Set Up URL</span> et colle l&apos;URL.</li>
                    <li>Choisis <span className="font-medium">Version 2</span>, pas « Version 1 (deprecated) », puis clique sur <span className="font-medium">Save</span>.</li>
                    <li>Refais la même chose sous <span className="font-medium">Sandbox Server URL</span>.</li>
                  </ol>
                  <p className="text-[13px] text-muted-foreground">
                    Si une autre adresse est déjà en place (RevenueCat, Superwall, ton serveur), la remplacer coupe ce serveur : il ne recevra plus rien. Dans ce cas, prends un des deux autres onglets, ou remplis le transfert plus bas.
                    Sans adresse sandbox, Apple envoie les notifications des deux environnements à l&apos;adresse de production.
                  </p>
                  <a href={ascUrl} target="_blank" rel="noreferrer" className={btn}><ExternalLink className="h-3.5 w-3.5" />Ouvrir App Store Connect</a>
                  <p className="text-[12px] text-muted-foreground">Appolyn ne pose pas encore l&apos;adresse chez Apple à ta place : ces étapes restent à faire à la main.</p>
                </div>
              )}

              {path === 'revenuecat' && (
                <div className="space-y-3 text-sm">
                  <p className="text-muted-foreground">L&apos;adresse de RevenueCat reste dans App Store Connect, et RevenueCat transfère chaque notification à Appolyn.</p>
                  <ol className="list-decimal pl-5 space-y-1.5">
                    <li>Copie l&apos;URL ci-dessus.</li>
                    <li>Dans RevenueCat, ouvre ton app iOS sous <span className="font-medium">Apps</span>.</li>
                    <li>Descends jusqu&apos;à <span className="font-medium">Apple Server to Server notification settings</span> et colle l&apos;URL dans <span className="font-medium">Apple Server Notification Forwarding URL</span>.</li>
                    <li>Clique sur <span className="font-medium">Save Changes</span> en haut à droite.</li>
                    <li>Après le prochain achat, renouvellement ou annulation, clique sur <span className="font-medium">Vérifier à nouveau</span>.</li>
                  </ol>
                </div>
              )}

              {path === 'server' && (
                <div className="space-y-3 text-sm">
                  <p className="text-muted-foreground">
                    Si ton serveur reçoit les notifications d&apos;Apple (directement ou transférées par RevenueCat), transfère chaque requête à Appolyn <span className="font-medium text-foreground">sans la modifier</span>, avant toute autre logique. Rien ne change dans App Store Connect.
                  </p>
                  <div className="relative rounded-lg border border-border/60 bg-muted/40">
                    <pre className="overflow-x-auto p-3 text-[12px] leading-relaxed font-mono">{serverSnippet(url)}</pre>
                    <button type="button" className={cn(btn, 'absolute top-2 right-2 h-7 bg-card')} onClick={() => copy('code', serverSnippet(url))}>
                      {copied === 'code' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}{copied === 'code' ? 'Copié' : 'Copier'}
                    </button>
                  </div>
                  <button type="button" className={btn} onClick={() => copy('prompt', agentPrompt(url))}>
                    {copied === 'prompt' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}{copied === 'prompt' ? 'Prompt copié' : 'Copier le prompt pour ton agent de code'}
                  </button>
                </div>
              )}

              <div className="rounded-lg border border-border/60 bg-muted/30 p-3 text-[13px]">
                <span className="font-medium">Pour tester :</span> fais un achat avec un compte sandbox dans TestFlight. Les fichiers StoreKit Configuration ne déclenchent pas de notification serveur.
              </div>
            </section>
          )}

          {/* Transfert (RevenueCat « Apple Server Notification Forwarding URL »). */}
          {endpoint && (
            <section className="rounded-xl border border-border/50 bg-card p-5 space-y-3">
              <div>
                <h2 className="text-sm font-medium">Transférer aussi à un autre serveur</h2>
                <p className="text-sm text-muted-foreground mt-0.5">
                  Si l&apos;adresse d&apos;Appolyn remplace celle d&apos;un autre serveur chez Apple, Appolyn peut continuer à lui transférer chaque notification, telle qu&apos;Apple l&apos;a envoyée. Facultatif.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                <input value={forward} onChange={(e) => { setForward(e.target.value); setForwardMsg(null); }} placeholder="https://ton-serveur.com/apple/notifications"
                  className="h-9 w-full min-w-0 rounded-lg border border-border bg-background px-3 text-[13px]" aria-label="Adresse de transfert" />
                <button type="button" className={cn(btn, 'h-9 shrink-0')} onClick={saveForward} disabled={forward.trim() === (endpoint.forward_url ?? '')}>Enregistrer</button>
              </div>
              {forwardMsg && <p className={cn('text-[13px]', forwardMsg.ok ? 'text-emerald-600' : 'text-rose-600')}>{forwardMsg.text}</p>}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
