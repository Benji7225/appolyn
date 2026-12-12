'use client';

// ── Alertes › Fil ─────────────────────────────────────────────────────────────
// Chaque paiement, essai et annulation de l'app sélectionnée. Copié de (autopilote/specs/alertes.md) :
// - fil en temps réel, le plus récent en haut, interrupteur « Données sandbox » éteint par défaut :
//   RevenueCat Overview (« Recent transactions ») ; lignes et détail : RevenueCat Mobile et Customer
//   History (components/alerts/event-feed.tsx) ;
// - résumé du jour : Stripe (« Daily summary / Yesterday's revenue / Customers created ») et cartes de
//   RevenueCat (Weekly Performance Summary : Revenue, MRR, New Trials, Active Subscriptions ; « - » si vide) ;
// - état vide : RevenueCat (« No notifications received », lien vers le branchement).
// Sources : notifications temps réel d'Apple (table app_store_events) quand elles sont branchées, sinon
// les rapports quotidiens d'Apple (route /api/alerts/report-events), qui donnent déjà les vrais événements.
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { BellRing, Lock, Plug, RefreshCw, Smartphone, Zap } from 'lucide-react';
import { useDashboard } from '@/lib/app-context';
import { getCache, setCache } from '@/lib/cache';
import { supabase } from '@/lib/supabase';
import { ASC_PROXY_URL } from '@/lib/asc-proxy-url';
import { PageHeader, EmptyState, SkeletonBlock, SkeletonStats, StatCard } from '@/components/dashboard/shell';
import { Switch } from '@/components/ui/switch';
import { AlertsNav } from '@/components/alerts/alerts-nav';
import { EventFeed, liveToRow, type FeedRow } from '@/components/alerts/event-feed';
import { GROUPS, kindInfo, type AlertGroup, type ReportEvent } from '@/lib/alerts/catalog';
import { money } from '@/lib/alerts/messages';
import { ago, authedFetch, dayLabel, db, isMissingTable, type AppStoreEventRow, type EndpointRow } from '@/lib/alerts/client';
import { cn } from '@/lib/utils';

const PERIODS = [7, 30, 60, 90] as const;
type ReportResp = {
  state: 'ok' | 'no-app' | 'no-creds' | 'no-vendor'; from?: string; to?: string; events?: ReportEvent[];
  detailThrough?: string | null; proxyError?: string | null;
  snapshot?: { mrr: number; activeSubscribers: number; activeTrials: number; date: string | null; currency: string } | null;
};
type Live = { state: 'loading' | 'not-installed' | 'ok'; endpoint: EndpointRow | null; events: AppStoreEventRow[] };
type Sales = { revenue: number; previous: number | null; currency: string; to: string } | null;

const pillGroup = 'inline-flex items-center rounded-full border border-border bg-card p-0.5';
const pillItem = 'h-7 px-3 rounded-full text-[13px] transition-colors';

export default function AlertsFeedPage() {
  const { selectedApp } = useDashboard();
  const appId = selectedApp?.id ?? '';
  const [days, setDays] = useState<number>(30);
  const [group, setGroup] = useState<AlertGroup | 'all'>('all');
  const [sandbox, setSandbox] = useState(false);
  const [report, setReport] = useState<ReportResp | null>(null);
  const [reportError, setReportError] = useState(false);
  const [live, setLive] = useState<Live>({ state: 'loading', endpoint: null, events: [] });
  const [sales, setSales] = useState<Sales | undefined>(undefined);
  const [digestTargets, setDigestTargets] = useState<string[] | null>(null);
  const [reload, setReload] = useState(0);

  // Rapports d'Apple (vrais événements, dès aujourd'hui).
  useEffect(() => {
    if (!appId) return;
    let cancelled = false;
    const key = `alertes:rapport:${appId}:${days}`;
    const cached = getCache<ReportResp>(key);
    setReport(cached ?? null);
    setReportError(false);
    (async () => {
      try {
        const r = await authedFetch(`/api/alerts/report-events?appId=${appId}&days=${days}`);
        const j = await r.json() as ReportResp;
        if (!r.ok) throw new Error('lecture');
        if (!cancelled) { setReport(j); setCache(key, j); }
      } catch {
        if (!cancelled && !cached) setReportError(true);
      }
    })();
    return () => { cancelled = true; };
  }, [appId, days, reload]);

  // Notifications temps réel (si la table existe et que l'app est branchée).
  useEffect(() => {
    if (!appId) return;
    let cancelled = false;
    (async () => {
      const ep = await db.from('alert_endpoints').select('*').eq('app_id', appId).maybeSingle();
      if (isMissingTable(ep.error)) { if (!cancelled) setLive({ state: 'not-installed', endpoint: null, events: [] }); return; }
      const since = new Date(Date.now() - days * 86400_000).toISOString();
      const evs = await db.from('app_store_events').select('*').eq('app_id', appId).gte('occurred_at', since)
        .order('occurred_at', { ascending: false }).limit(500);
      if (!cancelled) setLive({ state: 'ok', endpoint: (ep.data as EndpointRow | null) ?? null, events: (evs.data ?? []) as AppStoreEventRow[] });
      const dests = await db.from('alert_destinations').select('name, channel, digests, enabled, app_id');
      if (!cancelled && !dests.error) {
        setDigestTargets(((dests.data ?? []) as { name: string; channel: string; digests: string[]; enabled: boolean; app_id: string | null }[])
          .filter((d) => d.enabled && d.digests.includes('daily') && (!d.app_id || d.app_id === appId)).map((d) => d.name || d.channel));
      }
    })();
    return () => { cancelled = true; };
  }, [appId, days, reload]);

  // Résumé du jour : revenus d'hier (rapport de ventes d'Apple, même appel que la Trésorerie).
  useEffect(() => {
    if (!appId || !selectedApp?.asc_app_id) { setSales(null); return; }
    let cancelled = false;
    const y = new Date(Date.now() - 86400_000).toISOString().slice(0, 10);
    const key = `alertes:ventes:${appId}:${y}`;
    const cached = getCache<Sales>(key);
    setSales(cached);
    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const r = await fetch(`${ASC_PROXY_URL}?action=get-sales`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${session?.access_token}`, apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, 'Content-Type': 'application/json' },
          body: JSON.stringify({ range: 'custom', compare: 'prev', from: y, to: y, ascAppId: selectedApp.asc_app_id }),
        });
        const j = await r.json() as { totalRevenue?: number; previous?: { revenue: number } | null; currency?: string; to?: string; error?: string };
        const v: Sales = j.error || typeof j.totalRevenue !== 'number' ? null : { revenue: j.totalRevenue, previous: j.previous?.revenue ?? null, currency: j.currency ?? 'EUR', to: j.to ?? y };
        if (!cancelled) { setSales(v); setCache(key, v); }
      } catch { if (!cancelled && cached === undefined) setSales(null); }
    })();
    return () => { cancelled = true; };
  }, [appId, selectedApp?.asc_app_id, reload]);

  // Un seul fil : le temps réel quand il existe, les rapports d'Apple pour les jours d'avant.
  const rows = useMemo<FeedRow[]>(() => {
    const liveRows = live.events.map(liveToRow);
    const firstLiveDay = live.events.length ? live.events[live.events.length - 1].occurred_at.slice(0, 10) : null;
    const reportRows: FeedRow[] = (report?.events ?? [])
      .filter((e) => !firstLiveDay || e.date < firstLiveDay)
      .map((e) => ({
        id: `r-${e.id}`, source: 'report', kind: e.kind, when: e.date, product: e.product, country: e.country,
        amount: e.kind === 'trial_started' ? 'Gratuit' : null, quantity: e.quantity, provisional: e.provisional, sandbox: false,
        appleEvent: e.appleEvent, offerType: e.offerType,
      }));
    return [...liveRows, ...reportRows];
  }, [live.events, report?.events]);

  const visible = rows.filter((r) => (sandbox || !r.sandbox) && (group === 'all' || kindInfo(r.kind).group === group));
  const count = (kinds: string[]) => rows.filter((r) => !r.sandbox && kinds.includes(r.kind)).reduce((s, r) => s + r.quantity, 0);
  const yesterday = new Date(Date.now() - 86400_000).toISOString().slice(0, 10);
  const yCount = (kinds: string[]) => rows.filter((r) => !r.sandbox && kinds.includes(r.kind) && (r.source === 'report' ? r.when : r.when.slice(0, 10)) === yesterday).reduce((s, r) => s + r.quantity, 0);

  const header = (
    <PageHeader
      title="Alertes"
      description="Chaque paiement, essai et annulation de ton app, au moment où Apple les signale. Tu choisis quoi recevoir, et où."
      actions={<Link href="/app/notifications/reglages" className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90"><BellRing className="h-4 w-4" />Choisir mes alertes</Link>}
    />
  );

  if (!selectedApp) {
    return (
      <div className="p-4 md:p-8">
        {header}
        <AlertsNav />
        <EmptyState icon={Smartphone} title="Ajoute d'abord une app" description="Les alertes suivent les achats d'une app : ajoute-la pour voir son fil."
          action={<Link href="/app/settings/apps" className="text-sm text-primary hover:underline">Ouvrir Mes apps →</Link>} />
      </div>
    );
  }

  const blocked = report && report.state !== 'ok';
  const loading = !report && !reportError;
  const sub = report?.snapshot;
  const cur = sub?.currency ?? sales?.currency ?? 'EUR';
  const delta = sales && sales.previous != null && sales.previous !== 0 ? ((sales.revenue - sales.previous) / Math.abs(sales.previous)) * 100 : null;
  const lastLive = live.endpoint?.last_received_at;

  return (
    <div className="p-4 md:p-8">
      {header}
      <AlertsNav />

      {/* État du temps réel (RevenueCat « No notifications received », Superwall « N days ago »). */}
      <div className="rounded-lg border border-primary/25 bg-primary/[0.04] p-4 mb-5 flex items-start gap-3 flex-wrap">
        <Zap className="h-4 w-4 text-primary mt-0.5 shrink-0" />
        <div className="min-w-0 flex-1 text-sm">
          {live.state === 'loading' ? (
            <p className="text-muted-foreground">Vérification du temps réel…</p>
          ) : live.state === 'not-installed' ? (
            <p><span className="font-medium">Temps réel pas encore activé sur Appolyn.</span> <span className="text-muted-foreground">Le fil vient des rapports quotidiens d&apos;Apple : les vrais événements de ton app, avec un jour de décalage.</span></p>
          ) : !live.endpoint ? (
            <p><span className="font-medium">Notifications temps réel d&apos;Apple non branchées.</span> <span className="text-muted-foreground">En attendant, le fil vient des rapports quotidiens d&apos;Apple (un jour de décalage).</span></p>
          ) : !lastLive ? (
            <p><span className="font-medium">Aucune notification reçue</span> <span className="text-muted-foreground">pour l&apos;instant. Dès qu&apos;Apple en envoie une, elle arrive ici et dans tes alertes.</span></p>
          ) : (
            <p><span className="font-medium text-emerald-600">Temps réel actif.</span> <span className="text-muted-foreground">Dernière notification {ago(lastLive)}{Date.now() - Date.parse(lastLive) >= 7 * 86400_000 ? ' : vérifie le branchement si tu as eu des ventes depuis' : ''}.</span></p>
          )}
        </div>
        {live.state === 'ok' && !lastLive && (
          <Link href="/app/notifications/apple" className="text-sm font-medium text-primary hover:underline inline-flex items-center gap-1"><Plug className="h-3.5 w-3.5" />Brancher Apple</Link>
        )}
      </div>

      {/* Réglages de la page : période (change tous les chiffres), type, sandbox. */}
      <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
        <div className="flex items-center gap-2 flex-wrap min-w-0 max-w-full">
          <div className={pillGroup} role="radiogroup" aria-label="Période">
            {PERIODS.map((p) => (
              <button key={p} type="button" role="radio" aria-checked={days === p} onClick={() => setDays(p)}
                className={cn(pillItem, days === p ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>{p} j</button>
            ))}
          </div>
          <div className={cn(pillGroup, 'overflow-x-auto max-w-full min-w-0')} role="radiogroup" aria-label="Type">
            {[{ id: 'all', label: 'Tout' }, ...GROUPS.filter((g) => g.id !== 'purchases')].map((g) => (
              <button key={g.id} type="button" role="radio" aria-checked={group === g.id} onClick={() => setGroup(g.id as AlertGroup | 'all')}
                className={cn(pillItem, 'whitespace-nowrap', group === g.id ? 'bg-accent text-foreground font-medium' : 'text-muted-foreground hover:text-foreground')}>{g.label}</button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-2 text-[13px] text-muted-foreground">
            <Switch checked={sandbox} onCheckedChange={setSandbox} aria-label="Données sandbox" />Données sandbox
          </label>
          <button type="button" onClick={() => setReload((n) => n + 1)} className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground"><RefreshCw className="h-3.5 w-3.5" />Rafraîchir</button>
        </div>
      </div>

      {blocked ? (
        <EmptyState icon={Lock}
          title={report?.state === 'no-vendor' ? 'Ajoute ton numéro de fournisseur' : report?.state === 'no-creds' ? 'Connecte App Store Connect' : 'App introuvable'}
          description="Appolyn lit les événements d'abonnement de tes rapports Apple (Sales and Trends). Il faut ta clé API et ton numéro de fournisseur dans les réglages."
          action={<Link href="/app/settings/app-store-connect" className="text-sm font-medium underline underline-offset-4">Ouvrir les réglages</Link>} />
      ) : (
        <>
          {loading ? <SkeletonStats count={4} /> : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <StatCard label="Nouveaux essais" value={count(['trial_started', 'intro_started']).toLocaleString('fr-FR')} hint={`${days} derniers jours`} />
              <StatCard label="Essais convertis" value={count(['trial_converted', 'intro_converted']).toLocaleString('fr-FR')} hint="premier paiement après l'essai" />
              <StatCard label="Renouvellements" value={count(['renewal', 'billing_recovered', 'new_subscription', 'resubscribe']).toLocaleString('fr-FR')} hint="y compris les abonnements sans essai" />
              <StatCard label="Annulations et échecs" value={count(['subscription_cancelled', 'trial_cancelled', 'subscription_expired', 'billing_issue', 'grace_period', 'refund']).toLocaleString('fr-FR')} hint="essais annulés, paiements échoués, remboursements" />
            </div>
          )}

          <div className="grid lg:grid-cols-3 gap-3 mt-3">
            {/* Fil */}
            <section className="lg:col-span-2 rounded-xl border border-border/50 bg-card min-w-0">
              <div className="px-4 pt-4 pb-2 flex items-baseline justify-between gap-2 flex-wrap">
                <h2 className="text-sm font-medium">Événements récents</h2>
                <p className="text-[11px] text-muted-foreground/80">
                  {report?.detailThrough ? `Rapports Apple, détail jusqu'au ${dayLabel(report.detailThrough)}` : 'Rapports Apple'}{live.events.length ? ' · temps réel' : ''}
                </p>
              </div>
              {loading ? <div className="p-4"><SkeletonBlock rows={6} className="border-0 p-0" /></div>
                : reportError && rows.length === 0 ? (
                  <div className="p-6 text-sm text-center">
                    <p className="text-muted-foreground">Impossible de lire tes rapports Apple pour le moment.</p>
                    <button type="button" onClick={() => setReload((n) => n + 1)} className="mt-3 text-sm font-medium text-primary hover:underline">Réessayer</button>
                  </div>
                ) : visible.length === 0 ? (
                  <div className="px-6 py-10 text-center">
                    <p className="text-sm font-medium">Aucun événement sur cette période</p>
                    <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">Les essais, paiements et annulations apparaîtront ici. Si le fil reste vide alors que tu as des ventes, c&apos;est qu&apos;Apple ne nous a encore rien envoyé.</p>
                    <Link href="/app/notifications/apple" className="inline-block mt-3 text-sm font-medium text-primary hover:underline">Configurer les notifications serveur</Link>
                  </div>
                ) : <EventFeed rows={visible} />}
              {report?.proxyError && rows.length > 0 && (
                <p className="px-4 pb-3 text-[12px] text-amber-600">Apple n&apos;a pas répondu pour les derniers jours : le fil s&apos;arrête au dernier rapport gardé.</p>
              )}
            </section>

            {/* Résumé du jour (Stripe) + cartes RevenueCat */}
            <section className="rounded-xl border border-border/50 bg-card p-5 h-fit">
              <p className="text-xs text-muted-foreground">Résumé du jour</p>
              <h2 className="text-base font-semibold tracking-tight mt-0.5">{selectedApp.name} ({dayLabel(yesterday).replace(/ \d{4}$/, '')})</h2>
              <dl className="mt-3 space-y-2.5 text-sm">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted-foreground">Revenus d&apos;hier</dt>
                  <dd className="font-semibold tabular-nums text-right">
                    {sales === undefined ? <span className="inline-block h-4 w-16 rounded bg-muted animate-pulse align-middle" /> : sales ? money(sales.revenue, sales.currency) : '-'}
                    {delta != null && <span className={cn('ml-1.5 text-[11px] font-medium', delta >= 0 ? 'text-emerald-600' : 'text-rose-600')}>{delta >= 0 ? '+' : ''}{delta.toFixed(1).replace('.', ',')} %</span>}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted-foreground">Nouveaux clients</dt>
                  <dd className="font-semibold tabular-nums">{loading ? '-' : yCount(['trial_started', 'intro_started', 'new_subscription', 'resubscribe'])}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted-foreground">Essais convertis</dt>
                  <dd className="font-semibold tabular-nums">{loading ? '-' : yCount(['trial_converted', 'intro_converted'])}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 border-t border-border/50 pt-2.5">
                  <dt className="text-muted-foreground">MRR</dt>
                  <dd className="font-semibold tabular-nums">{sub ? money(sub.mrr, cur) : '-'}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted-foreground">Abonnements actifs</dt>
                  <dd className="font-semibold tabular-nums">{sub ? sub.activeSubscribers.toLocaleString('fr-FR') : '-'}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted-foreground">Essais en cours</dt>
                  <dd className="font-semibold tabular-nums">{sub ? sub.activeTrials.toLocaleString('fr-FR') : '-'}</dd>
                </div>
              </dl>
              <p className="text-[11px] text-muted-foreground/70 mt-3">
                Revenus : rapport de ventes Apple{sales?.to ? ` du ${dayLabel(sales.to)}` : ''}. MRR et abonnements : rapport d&apos;abonnements{sub?.date ? ` du ${dayLabel(sub.date)}` : ''}. « - » : pas encore publié par Apple.
              </p>
              <div className="mt-4 rounded-lg bg-muted/40 p-3 text-[12px] text-muted-foreground">
                {live.state === 'not-installed' ? 'L\'envoi de ce résumé chaque jour, dès qu\'Apple publie ses rapports, sera disponible dès l\'activation des alertes sur Appolyn.'
                  : digestTargets === null ? 'Chargement des destinations…'
                  : digestTargets.length ? `Envoyé chaque jour, dès qu'Apple publie ses rapports de la veille, à : ${digestTargets.join(', ')}.`
                  : <>Personne ne reçoit encore ce résumé. <Link href="/app/notifications/reglages" className="text-primary font-medium hover:underline">Choisir où l&apos;envoyer</Link></>}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
