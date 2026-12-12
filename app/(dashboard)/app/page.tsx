'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Download, Wallet, Users, Hourglass, Star, Eye, Repeat, HeartPulse, SlidersHorizontal, ArrowRight, Sparkles,
  CreditCard, MessageSquare, Gauge, Unplug, AlertTriangle, Receipt, Globe, TrendingUp, TrendingDown, PlayCircle,
  XCircle, Ticket, BadgeCheck, Undo2, RefreshCw,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { ASC_PROXY_URL } from '@/lib/asc-proxy-url';
import { useDashboard } from '@/lib/app-context';
import { auditMetadata } from '@/lib/aso';
import { useAppHealth, healthVerdict } from '@/lib/use-app-health';
import { SdkModal } from '@/components/dashboard/sdk-modal';
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuCheckboxItem, DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';
import { KpiCard, PeriodPills, Section } from '@/components/marketing/kpi';
import { resolvePeriod, fmtDay, pctChange, nf, money, timeAgo, type PeriodKey } from '@/components/marketing/period';
import { useSocialAccounts } from '@/components/marketing/use-accounts';
import { networkOf } from '@/components/marketing/networks';
import { useSource, usePref } from '@/components/home/use-source';
import { SetupGuide, type SetupStep } from '@/components/home/setup-guide';
import { WelcomeStart } from '@/components/home/welcome-start';
import { buildSetupSteps, orderedSections, SECTION_LABELS, type SetupSignals } from '@/lib/setup-steps';
import {
  loadSetupSignals, readGoals, proposeKeywords, trackKeywords, readKwProposals, saveKwProposals, appCountry, type KwProposals,
} from '@/lib/app-setup';
import { TodoList, type Todo } from '@/components/home/todo-list';

// Accueil. Mise en scène copiée de :
// - Stripe Home (stripe-home.png) : période en haut, chaque carte avec « X la période
//   précédente » et « Mis à jour à … », clic = le rapport ;
// - RevenueCat Overview (rc-overview-cards.png) : cartes Abonnés actifs, Essais actifs, MRR,
//   mini-courbe, dernière valeur gardée à l'écran pendant le recalcul ;
// - Shopify (shopify-help-home-1.png) : « Personnaliser » les cartes, guide de configuration
//   repliable sous les chiffres ;
// - Linear (linear-docs-inbox-img1.png) : la liste « À faire ».
// Chaque carte charge SEULE (plus de Promise.all qui bloquait tout sur la note des 175
// pays) ; la variation compare à la période précédente de même durée, calculée par Apple
// (plus de « +510 % » moitié contre moitié).

const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const db = supabase as unknown as { from: (t: string) => any };

async function ascPost<T>(action: string, body: Record<string, unknown>): Promise<T> {
  const { data: { session } } = await supabase.auth.getSession();
  const r = await fetch(`${ASC_PROXY_URL}?action=${action}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${session?.access_token ?? ''}`, apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({ error: `HTTP ${r.status}` })) as T & { error?: string };
  if (j.error) throw new Error(j.error);
  return j;
}

type Sales = {
  from: string; to: string; totalDownloads: number; totalRevenue: number; currency?: string;
  previous?: { downloads: number; revenue: number } | null;
  rows: { date: string; downloads: number; revenue: number }[];
  byCountry?: { code: string; downloads: number; revenue: number }[];
};
type SubsCounts = {
  activeSubscribers: number; activeTrials: number; mrr: number; newSubscribers: number; trialsStarted: number;
  trialConversions: number; billingIssues: number; trialCancellations: number; cancellations: number; refunds: number; offerCodes: number; renewals: number;
};
type Subs = { currency?: string; current: SubsCounts; previous: SubsCounts | null; byDay: Record<string, Partial<Record<'trials' | 'conversions' | 'newPaid' | 'renewals' | 'cancellations' | 'trialCancellations' | 'billingIssues' | 'offerCodes' | 'refunds', number>>> };
type AA = { status: string; pageViews?: number; impressions?: number; covered?: number; byDay?: Record<string, { impressions: number; pageViews: number }> };
type AAPair = { cur: AA; prev: AA; days: number };
type Rating = { average: number | null; count: number };
type Review = { rating: number; title: string; body: string; territory: string; createdDate: string; reviewerNickname: string; responseBody?: string | null };

type CardKey = 'downloads' | 'revenue' | 'subscribers' | 'trials' | 'mrr' | 'rating' | 'pageViews' | 'health';
const CARD_LABELS: Record<CardKey, string> = {
  downloads: 'Téléchargements', revenue: 'Revenu', subscribers: 'Abonnés actifs', trials: 'Essais actifs',
  mrr: 'MRR', rating: 'Note', pageViews: 'Vues de la fiche', health: 'Santé de l\'app',
};
const DEFAULT_CARDS: CardKey[] = ['downloads', 'revenue', 'subscribers', 'trials', 'rating', 'pageViews'];

const VENDOR_RE = /vendor number/i;
const frError = (e: string | null) => (e && VENDOR_RE.test(e) ? 'Il manque ton numéro de vendeur (Ventes et tendances).' : e);

export default function DashboardPage() {
  const { apps, selectedApp, loadingApps } = useDashboard();
  // Pendant que la liste des apps charge, on lit déjà le cache de la dernière app vue :
  // l'Accueil montre ses derniers chiffres tout de suite au lieu d'un écran vide.
  const [lastAsc, setLastAsc] = usePref<string>('last-asc', '');
  const ascId = selectedApp?.asc_app_id || (loadingApps ? lastAsc : '');
  const appId = selectedApp?.id ?? '';
  const [periodKey, setPeriodKey] = usePref<PeriodKey>('period', '30d');
  const period = resolvePeriod(periodKey, { endsYesterday: true });
  const [cards, setCards] = usePref<CardKey[]>('cards', DEFAULT_CARDS);
  const [hasCreds, setHasCreds] = useState<boolean | null>(null);
  const [sdkOpen, setSdkOpen] = useState(false);

  useEffect(() => {
    supabase.from('asc_credentials').select('id').maybeSingle().then(({ data }) => setHasCreds(!!data));
  }, []);
  useEffect(() => { if (selectedApp?.asc_app_id) setLastAsc(selectedApp.asc_app_id); }, [selectedApp?.asc_app_id, setLastAsc]);
  const live = hasCreds !== false && !!ascId;
  const showData = apps.length > 0 || (loadingApps && !!ascId);

  // ── Sources, chacune pour soi ──────────────────────────────────────────────
  const sales = useSource<Sales>(live ? `sales:${ascId}:${period.from}:${period.to}` : null,
    () => ascPost<Sales>('get-sales', { range: 'custom', from: period.from, to: period.to, compare: 'prev', ascAppId: ascId }));
  const subs = useSource<Subs>(live ? `subs:${ascId}:${period.from}:${period.to}` : null,
    () => ascPost<Subs>('get-subscriptions', { from: period.from, to: period.to, ascAppId: ascId }));
  const aa = useSource<AAPair>(live ? `aa:${ascId}:${period.from}:${period.to}` : null, async () => {
    const [cur, prev] = await Promise.all([
      ascPost<AA>('get-app-analytics', { ascAppId: ascId, from: period.from, to: period.to }),
      ascPost<AA>('get-app-analytics', { ascAppId: ascId, from: period.prevFrom, to: period.prevTo }),
    ]);
    return { cur, prev, days: period.days };
  });
  const rating = useSource<Rating>(ascId ? `rating:${ascId}` : null, async () => {
    const r = await fetch(`/api/ratings?id=${encodeURIComponent(ascId)}`);
    const j = await r.json() as Rating & { error?: string };
    if (!r.ok || j.error) throw new Error(j.error ?? `HTTP ${r.status}`);
    return { average: j.average, count: j.count };
  });
  const reviews = useSource<Review[]>(live ? `reviews:${ascId}` : null,
    async () => (await ascPost<{ reviews?: Review[] }>('get-ratings', { appId: ascId })).reviews ?? []);
  const { overall: healthScore, settling: healthSettling } = useAppHealth(appId, ascId);
  const { data: social, loading: socialLoading } = useSocialAccounts();

  // ── Signaux de mise en place et d'ASO (lectures légères) ───────────────────
  const [signals, setSignals] = useState<{ langs: number; worstWarnings: number; competitors: number; launch: boolean; site: boolean; sdk: boolean; failedPosts: number } | null>(null);
  const [asoScore, setAsoScore] = useState<number | null>(null);
  const appIds = apps.map((a) => a.id).join(',');
  const loadSignals = useCallback(async () => {
    if (loadingApps) return;
    const since = new Date(Date.now() - 14 * 86400_000).toISOString();
    const [locs, comps, launch, site, sdk, failed] = await Promise.all([
      supabase.from('app_localizations').select('country_code,title,subtitle,keywords,description,promotional_text').eq('is_current', true),
      appId ? db.from('competitors').select('id', { count: 'exact', head: true }).eq('app_id', appId) : Promise.resolve({ count: 0 }),
      appId ? db.from('launch_checklist').select('id', { count: 'exact', head: true }).eq('app_id', appId).eq('done', true) : Promise.resolve({ count: 0 }),
      appId ? db.from('published_sites').select('id', { count: 'exact', head: true }).eq('app_id', appId).eq('status', 'published') : Promise.resolve({ count: 0 }),
      appIds ? db.from('sdk_clients').select('id', { count: 'exact', head: true }).in('app_id', appIds.split(',')) : Promise.resolve({ count: 0 }),
      db.from('content_post_targets').select('id', { count: 'exact', head: true }).eq('status', 'failed').gte('updated_at', since),
    ]);
    const rows = ((locs as { data: Record<string, string>[] | null }).data ?? []);
    let worst = 0;
    for (const r of rows) {
      const a = auditMetadata({ title: r.title ?? '', subtitle: r.subtitle ?? '', keywords: r.keywords ?? '', description: r.description ?? '', promotional_text: r.promotional_text ?? '' });
      worst = Math.max(worst, a.findings.filter((f) => f.severity === 'warning').length);
    }
    setSignals({
      langs: new Set(rows.map((r) => r.country_code)).size, worstWarnings: worst,
      competitors: comps.count ?? 0, launch: (launch.count ?? 0) > 0, site: (site.count ?? 0) > 0, sdk: (sdk.count ?? 0) > 0,
      failedPosts: failed.count ?? 0,
    });
  }, [appId, appIds, loadingApps]);
  useEffect(() => { loadSignals(); }, [loadSignals]);

  // ── Guide « Bien démarrer » de l'app ouverte (lib/setup-steps.ts, cochage sur vrai événement) ──
  const [setupSig, setSetupSig] = useState<{ appId: string; sig: SetupSignals } | null>(null);
  const [goals, setGoals] = useState<string[]>([]);
  const [kw, setKw] = useState<KwProposals | null>(null);
  const [kwBusy, setKwBusy] = useState(false);
  const [kwError, setKwError] = useState<string | null>(null);
  const loadSetup = useCallback(async () => {
    if (loadingApps || !selectedApp) return;
    const m = await loadSetupSignals([selectedApp]).catch(() => null);
    if (m?.[selectedApp.id]) setSetupSig({ appId: selectedApp.id, sig: m[selectedApp.id] });
  }, [loadingApps, selectedApp]);
  useEffect(() => { loadSetup(); }, [loadSetup]);
  useEffect(() => {
    // Relu quand une app vient d'être préparée, et au retour sur l'onglet (une étape faite ailleurs se coche).
    const again = () => { loadSetup(); };
    const onVis = () => { if (document.visibilityState === 'visible') again(); };
    window.addEventListener('appolyn:setup-changed', again);
    document.addEventListener('visibilitychange', onVis);
    return () => { window.removeEventListener('appolyn:setup-changed', again); document.removeEventListener('visibilitychange', onVis); };
  }, [loadSetup]);
  useEffect(() => { readGoals().then(setGoals); }, []);
  const setupReady = !!selectedApp && setupSig?.appId === selectedApp.id;
  const kwTracked = setupReady ? setupSig!.sig.keywords : null;
  useEffect(() => {
    // Les mots proposés à l'ajout de l'app ; sinon, lus sur la fiche (lecture seule) tant qu'aucun n'est suivi.
    setKw(null); setKwError(null);
    if (!selectedApp || kwTracked == null || kwTracked > 0) return;
    const saved = readKwProposals(selectedApp.id);
    if (saved?.terms.length) { setKw(saved); return; }
    if (!selectedApp.asc_app_id) return;
    let alive = true;
    const country = appCountry(selectedApp);
    proposeKeywords(selectedApp.id, selectedApp.asc_app_id, country).then((terms) => {
      if (!alive || !terms.length) return;
      saveKwProposals(selectedApp.id, country, terms);
      setKw({ country, terms, at: Date.now() });
    }).catch(() => { /* l'étape garde son lien vers Mots-clés */ });
    return () => { alive = false; };
  }, [selectedApp, kwTracked]);
  const followKeywords = async () => {
    if (!selectedApp || !kw) return;
    setKwBusy(true); setKwError(null);
    try { await trackKeywords(selectedApp.id, kw.terms, kw.country); await loadSetup(); }
    catch (e) { setKwError(e instanceof Error ? e.message : 'Échec de l\'ajout.'); }
    finally { setKwBusy(false); }
  };
  useEffect(() => {
    // Score ASO = celui de la page App Store (calcul de référence), partagé par app.
    try { const v = ascId ? localStorage.getItem(`aso:global:${ascId}`) : null; setAsoScore(v != null && !Number.isNaN(Number(v)) ? Number(v) : null); } catch { setAsoScore(null); }
  }, [ascId]);

  // ── Cartes ────────────────────────────────────────────────────────────────
  const notLive = hasCreds === false
    ? { text: 'Connecte App Store Connect pour voir ce chiffre.', action: { label: 'Connecter', href: '/app/settings' } }
    : !ascId && hasCreds && !loadingApps ? { text: 'Renseigne l\'identifiant App Store Connect de ton app.', action: { label: 'Mes apps', href: '/app/settings/apps' } } : null;
  const s = sales.data;
  const cur = s?.currency || 'EUR';
  const sub = subs.data;
  const salesErr = frError(sales.error);
  const vendorMissing = !!sales.error && VENDOR_RE.test(sales.error);
  const errOrNull = (src: { data: unknown; error: string | null }, msg: string | null) => {
    if (src.data != null || !src.error) return null;
    const vendor = VENDOR_RE.test(src.error);
    return { text: msg ?? src.error, action: vendor ? { label: 'Ajouter mon numéro', href: '/app/settings' } : undefined };
  };

  const aaCur = aa.data?.cur;
  const aaPrev = aa.data?.prev;
  const aaReady = aaCur?.status === 'ready';
  const aaFull = (x?: AA) => x?.status === 'ready' && (x.covered ?? 0) >= (aa.data?.days ?? Infinity);

  const cardEls: Record<CardKey, JSX.Element> = {
    downloads: (
      <KpiCard key="downloads" label="Téléchargements" icon={Download} href="/app/analytics"
        loading={sales.loading} slowText={sales.slow ? 'Lecture des rapports de ventes Apple, jour par jour.' : null}
        value={s ? nf(s.totalDownloads) : null} delta={pctChange(s?.totalDownloads, s?.previous?.downloads)}
        previous={s?.previous ? nf(s.previous.downloads) : null} series={s?.rows.map((r) => r.downloads)}
        sub={s ? 'Premiers téléchargements (sans les mises à jour)' : null}
        updatedAt={sales.savedAt} refreshing={sales.refreshing}
        unavailable={notLive ?? errOrNull(sales, salesErr)} />
    ),
    revenue: (
      <KpiCard key="revenue" label="Revenu" icon={Wallet} href="/app/finance"
        loading={sales.loading} slowText={sales.slow ? 'Lecture des rapports de ventes Apple, jour par jour.' : null}
        value={s ? money(s.totalRevenue, cur) : null} delta={pctChange(s?.totalRevenue, s?.previous?.revenue)}
        previous={s?.previous ? money(s.previous.revenue, cur) : null} series={s?.rows.map((r) => r.revenue)}
        sub={s ? 'Ce qu\'Apple te reverse (proceeds)' : null}
        updatedAt={sales.savedAt} refreshing={sales.refreshing}
        unavailable={notLive ?? errOrNull(sales, salesErr)} />
    ),
    subscribers: (
      <KpiCard key="subscribers" label="Abonnés actifs" icon={Users} href="/app/analytics"
        loading={subs.loading} slowText={subs.slow ? 'Lecture des événements d\'abonnement Apple.' : null}
        value={sub ? nf(sub.current.activeSubscribers) : null} delta={pctChange(sub?.current.activeSubscribers, sub?.previous?.activeSubscribers)}
        previous={sub?.previous ? nf(sub.previous.activeSubscribers) : null}
        sub={sub ? `${nf(sub.current.newSubscribers)} nouveau${sub.current.newSubscribers > 1 ? 'x' : ''} sur la période` : null}
        updatedAt={subs.savedAt} refreshing={subs.refreshing}
        unavailable={notLive ?? errOrNull(subs, frError(subs.error))} />
    ),
    trials: (
      <KpiCard key="trials" label="Essais actifs" icon={Hourglass} href="/app/analytics"
        loading={subs.loading} slowText={subs.slow ? 'Lecture des événements d\'abonnement Apple.' : null}
        value={sub ? nf(sub.current.activeTrials) : null} delta={pctChange(sub?.current.activeTrials, sub?.previous?.activeTrials)}
        previous={sub?.previous ? nf(sub.previous.activeTrials) : null}
        sub={sub ? `${nf(sub.current.trialsStarted)} démarré${sub.current.trialsStarted > 1 ? 's' : ''}, ${nf(sub.current.trialConversions)} converti${sub.current.trialConversions > 1 ? 's' : ''}` : null}
        updatedAt={subs.savedAt} refreshing={subs.refreshing}
        unavailable={notLive ?? errOrNull(subs, frError(subs.error))} />
    ),
    mrr: (
      <KpiCard key="mrr" label="MRR" icon={Repeat} href="/app/finance"
        loading={subs.loading} value={sub ? money(sub.current.mrr, sub.currency || cur) : null}
        delta={pctChange(sub?.current.mrr, sub?.previous?.mrr)} previous={sub?.previous ? money(sub.previous.mrr, sub.currency || cur) : null}
        sub={sub ? 'Revenu mensuel récurrent des abonnés actifs' : null}
        updatedAt={subs.savedAt} refreshing={subs.refreshing}
        unavailable={notLive ?? errOrNull(subs, frError(subs.error))} />
    ),
    rating: (
      <KpiCard key="rating" label="Note" icon={Star} href="/app/reviews"
        loading={rating.loading} slowText={rating.slow ? 'Lecture de ta note dans les 175 pays de l\'App Store (jusqu\'à une minute la première fois).' : null}
        value={rating.data?.average != null ? `${rating.data.average.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} / 5` : null}
        sub={rating.data ? `${nf(rating.data.count)} note${rating.data.count > 1 ? 's' : ''}, tous pays` : null}
        updatedAt={rating.savedAt} refreshing={rating.refreshing}
        unavailable={!ascId ? notLive : rating.data && rating.data.average == null ? { text: 'Aucune note publique pour l\'instant, dans aucun pays.' } : errOrNull(rating, rating.error ? `Note illisible : ${rating.error}.` : null)} />
    ),
    pageViews: (
      <KpiCard key="pageViews" label="Vues de la fiche" icon={Eye} href="/app/analytics"
        loading={aa.loading} slowText={aa.slow ? 'Lecture des rapports d\'analyse Apple (impressions et vues).' : null}
        value={aaReady ? nf(aaCur?.pageViews ?? 0) : null}
        delta={aaFull(aaCur) && aaFull(aaPrev) ? pctChange(aaCur?.pageViews, aaPrev?.pageViews) : null}
        previous={aaFull(aaPrev) ? nf(aaPrev?.pageViews ?? 0) : null}
        series={aaReady && aaCur?.byDay ? Object.keys(aaCur.byDay).sort().map((d) => aaCur.byDay![d].pageViews) : undefined}
        sub={aaReady ? (aaFull(aaPrev) ? `${nf(aaCur?.impressions ?? 0)} impressions` : `${nf(aaCur?.impressions ?? 0)} impressions ; sans comparaison, historique Apple trop court`) : null}
        updatedAt={aa.savedAt} refreshing={aa.refreshing}
        unavailable={notLive ?? (aa.data && !aaReady ? { text: 'Apple prépare tes rapports d\'analyse : les premiers arrivent 24 à 48 h après la demande.' } : errOrNull(aa, aa.error))} />
    ),
    health: (
      <KpiCard key="health" label="Santé de l'app" icon={HeartPulse} href="/app/health"
        loading={healthScore == null && healthSettling} value={healthScore != null ? `${healthScore} / 100` : null}
        sub={healthScore != null ? healthVerdict(healthScore) : null}
        unavailable={healthScore == null && !healthSettling ? (notLive ?? { text: 'Score pas encore calculé.' }) : null} />
    ),
  };

  // ── À faire (problèmes réels du moment) ─────────────────────────────────────
  const todos: Todo[] = [];
  for (const a of (social?.accounts ?? []).filter((x) => x.state === 'reconnect' || x.state === 'error')) {
    todos.push({ key: `acc:${a.key}`, icon: Unplug, level: 'urgent', href: '/app/marketing/organic/accounts',
      title: `Reconnecte ${networkOf(a.surface).name}${a.nameKnown ? ` ${a.name}` : ''}`, meta: `${(a.stateDetail ?? a.stateLabel).replace(/\.$/, '')} ; sans ça, ni publication ni statistiques` });
  }
  for (const a of (social?.accounts ?? []).filter((x) => x.state === 'expiring')) {
    todos.push({ key: `exp:${a.key}`, icon: AlertTriangle, level: 'high', href: '/app/marketing/organic/accounts',
      title: `Renouvelle ${networkOf(a.surface).name}${a.nameKnown ? ` ${a.name}` : ''}`, meta: a.stateDetail ?? a.stateLabel });
  }
  if (vendorMissing) todos.push({ key: 'vendor', icon: Receipt, level: 'urgent', href: '/app/settings', title: 'Ajoute ton numéro de vendeur pour voir tes ventes', meta: 'App Store Connect > Paiements et rapports financiers' });
  if (signals && signals.failedPosts > 0) todos.push({ key: 'failed', icon: XCircle, level: 'urgent', href: '/app/marketing/organic/calendar', title: `${signals.failedPosts} publication${signals.failedPosts > 1 ? 's' : ''} en échec ces 14 derniers jours`, meta: 'Marketing organique > Calendrier' });
  if (sub && sub.current.billingIssues > 0) todos.push({ key: 'billing', icon: CreditCard, level: 'high', href: '/app/analytics', title: `${sub.current.billingIssues} abonné${sub.current.billingIssues > 1 ? 's' : ''} en échec de paiement`, meta: 'Apple réessaie le prélèvement (Billing Retry) ; rien à faire de ton côté, à surveiller' });
  const revs = useMemo(() => reviews.data ?? [], [reviews.data]);
  const negNoReply = revs.filter((r) => r.rating <= 3 && !r.responseBody).length;
  const noReply = revs.filter((r) => !r.responseBody).length;
  if (negNoReply > 0) todos.push({ key: 'neg', icon: MessageSquare, level: 'urgent', href: '/app/reviews', title: `Réponds à ${negNoReply} avis négatif${negNoReply > 1 ? 's' : ''}`, meta: 'Avis App Store sans réponse' });
  else if (noReply > 0) todos.push({ key: 'reply', icon: MessageSquare, level: 'normal', href: '/app/reviews', title: `Réponds à ${noReply} avis récent${noReply > 1 ? 's' : ''}`, meta: 'Avis App Store sans réponse' });
  if (rating.data?.average != null && rating.data.count >= 5 && rating.data.average < 4) todos.push({ key: 'lowrating', icon: Star, level: 'high', href: '/app/reviews', title: `Ta note est de ${rating.data.average.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} / 5`, meta: 'Sous 4, la fiche convertit moins' });
  // « 0 € » : seulement si le revenu est CONNU à 0 et qu'aucun abonné ni essai n'existe.
  if (s && !sales.error && s.totalDownloads >= 25 && s.totalRevenue === 0 && sub && sub.current.activeSubscribers === 0 && sub.current.activeTrials === 0 && sub.current.trialsStarted === 0) {
    todos.push({ key: 'zero', icon: Wallet, level: 'high', href: '/app/analytics', title: `${nf(s.totalDownloads)} téléchargements, aucun essai ni abonnement`, meta: 'Regarde ton paywall et tes offres' });
  }
  if (signals && signals.worstWarnings > 0) todos.push({ key: 'aso', icon: Gauge, level: 'normal', href: '/app/localization', title: `Corrige ${signals.worstWarnings} point${signals.worstWarnings > 1 ? 's' : ''} ASO sur ta fiche la plus faible`, meta: 'ASO > Localisation' });
  if (asoScore != null && asoScore < 75) todos.push({ key: 'asoscore', icon: Gauge, level: 'normal', href: '/app/localization', title: `Score ASO ${asoScore} / 100 : vise 80`, meta: 'Même calcul que la page App Store' });

  // ── Analyses (3 au plus, chacune avec son rapport) ──────────────────────────
  const insights: { icon: React.ElementType; text: string; href: string }[] = [];
  if (s && s.previous && s.previous.downloads > 0) {
    const d = pctChange(s.totalDownloads, s.previous.downloads)!;
    insights.push({ icon: d >= 0 ? TrendingUp : TrendingDown, href: '/app/analytics',
      text: `${nf(s.totalDownloads)} téléchargements sur la période, contre ${nf(s.previous.downloads)} la période précédente (${d >= 0 ? '+' : ''}${Math.round(d)} %).` });
  }
  if (s && s.totalDownloads > 0 && s.totalRevenue > 0) {
    insights.push({ icon: Wallet, href: '/app/finance', text: `${money(s.totalRevenue, cur)} reversés pour ${nf(s.totalDownloads)} téléchargements : ${money(s.totalRevenue / s.totalDownloads, cur)} par téléchargement.` });
  }
  const top = s?.byCountry?.slice().sort((a, b) => b.downloads - a.downloads)[0];
  if (s && top && s.totalDownloads >= 10) {
    insights.push({ icon: Globe, href: '/app/analytics', text: `${Math.round((top.downloads / s.totalDownloads) * 100)} % de tes téléchargements viennent de ${countryName(top.code)} (${nf(top.downloads)} sur ${nf(s.totalDownloads)}).` });
  }

  // ── Activité récente (Stripe « Recent activity ») ───────────────────────────
  const activity = useMemo(() => buildActivity(sub, revs), [sub, revs]);

  // ── Bien démarrer ──────────────────────────────────────────────────────────
  const steps: SetupStep[] = setupReady ? buildSetupSteps(setupSig!.sig, { keywordProposals: kw?.terms.length ?? 0 }).map((d) => ({
    key: d.key, section: d.section, done: d.done, title: d.title, desc: d.desc,
    cta: d.cta.action === 'sdk' ? { label: d.cta.label, onClick: () => setSdkOpen(true) }
      : d.cta.action === 'keywords' ? { label: kwBusy ? 'Ajout…' : d.cta.label, onClick: followKeywords, busy: kwBusy }
      : { label: d.cta.label, href: d.cta.href },
    secondary: d.secondary,
    aside: d.key === 'keywords' && kw?.terms.length ? <KeywordAside kw={kw} error={kwError} /> : undefined,
  })) : [];
  const sections = orderedSections(goals).map((k) => ({ key: k, label: SECTION_LABELS[k] }));
  const sells = (s?.totalRevenue ?? 0) > 0 || (sub?.current.activeSubscribers ?? 0) > 0;

  const noApp = !loadingApps && apps.length === 0;
  // Shopify Home : tant qu'Apple ne donne aucun chiffre, le guide passe avant les cartes.
  const guideTop = hasCreds != null && !live;
  const guide = !loadingApps && hasCreds != null && setupReady && steps.length > 0 ? (
    <SetupGuide steps={steps} sections={sections} scope={selectedApp!.id}
      title={`Bien démarrer avec ${selectedApp!.name}`}
      subtitle="Ce guide personnalisé prépare ton app pour vendre. Chaque étape se coche toute seule dès que c'est fait."
      collapsedByDefault={sells || (live && (sales.loading || subs.loading))} />
  ) : null;

  const anyRefreshing = sales.refreshing || subs.refreshing || aa.refreshing || rating.refreshing;
  const reloadAll = () => { sales.reload(); subs.reload(); aa.reload(); rating.reload(); reviews.reload(); loadSignals(); };

  return (
    <div className="p-4 md:p-8 space-y-5 min-w-0">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">Accueil</h1>
          <p className="text-sm text-muted-foreground mt-1">{selectedApp ? `Ce qui a bougé pour ${selectedApp.name}, et ce qu'il y a à faire.` : 'Ta performance en un coup d\'œil.'}</p>
        </div>
      </div>

      <WelcomeStart show={noApp} />
      {guideTop && guide}

      {showData && (
        <>
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <PeriodPills value={periodKey} onChange={setPeriodKey} options={['7d', '30d', 'mtd', 'lastmonth']} period={period} />
            <div className="flex items-center gap-2">
              <button onClick={reloadAll} disabled={anyRefreshing} className="h-8 px-2.5 rounded-lg border border-border bg-card text-[12px] font-medium inline-flex items-center gap-1.5 hover:bg-accent disabled:opacity-60">
                <RefreshCw className={anyRefreshing ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} /> Actualiser
              </button>
              <CardPicker value={cards} onChange={setCards} />
            </div>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-3">
            {cards.map((k) => cardEls[k])}
          </div>
        </>
      )}

      {showData && (
        <div className="grid xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-4 items-start">
          <TodoList items={todos} loading={hasCreds == null || socialLoading || (live && (sales.loading || reviews.loading))} />
          <div className="space-y-4 min-w-0">
            {insights.length > 0 && (
              <Section title="Analyses" subtitle={`${fmtDay(period.from)} au ${fmtDay(period.to, true)}`}>
                <ul className="space-y-2.5">
                  {insights.slice(0, 3).map((it, i) => (
                    <li key={i} className="flex items-start gap-3 text-[13px]">
                      <it.icon className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                      <span className="flex-1">{it.text}</span>
                      <Link href={it.href} className="text-[12px] text-primary hover:underline shrink-0 inline-flex items-center gap-0.5">Voir le rapport <ArrowRight className="h-3 w-3" /></Link>
                    </li>
                  ))}
                </ul>
              </Section>
            )}
            {activity.length > 0 && (
              <Section title="Activité récente" subtitle="Abonnements et avis, tirés d'App Store Connect">
                <ul className="divide-y divide-border/50">
                  {activity.slice(0, 6).map((a, i) => (
                    <li key={i} className="flex items-center gap-3 py-2 text-[13px]">
                      <a.icon className={`h-4 w-4 shrink-0 ${a.tone}`} />
                      <span className="flex-1 min-w-0 line-clamp-2 leading-snug">{a.text}</span>
                      <span className="text-[11px] text-muted-foreground shrink-0 tabular-nums">{fmtDay(a.day)}</span>
                    </li>
                  ))}
                </ul>
              </Section>
            )}
          </div>
        </div>
      )}

      {loadingApps && !ascId && (
        <div className="grid grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-3">
          {DEFAULT_CARDS.map((k) => <KpiCard key={k} label={CARD_LABELS[k]} loading />)}
        </div>
      )}
      {/* Le guide n'apparaît qu'une fois TOUT connu : jamais une étape cochée à tort le temps que ça charge. */}
      {!guideTop && guide}
      <SdkModal open={sdkOpen} onClose={() => setSdkOpen(false)} />
      {apps.length > 0 && sales.savedAt && (
        <p className="text-[11px] text-muted-foreground">Ventes Apple relevées {timeAgo(sales.savedAt)} ; Apple publie la veille au plus tard.</p>
      )}
    </div>
  );
}

// La donnée réelle de l'étape mots-clés, à la place de l'illustration de Shopify.
function KeywordAside({ kw, error }: { kw: KwProposals; error: string | null }) {
  return (
    <div className="rounded-lg border border-border/50 bg-card p-3">
      <p className="text-[11px] text-muted-foreground mb-2">Tirés de ta fiche App Store, {countryName(kw.country)}</p>
      <div className="flex flex-wrap gap-1.5">
        {kw.terms.map((t) => <span key={t} className="px-2 py-0.5 rounded-md bg-accent text-[12px]">{t}</span>)}
      </div>
      {error && <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-2">{error}</p>}
    </div>
  );
}

// « Personnaliser » (Shopify) : choisir les cartes affichées, gardé dans le navigateur.
function CardPicker({ value, onChange }: { value: CardKey[]; onChange: (v: CardKey[]) => void }) {
  const all = Object.keys(CARD_LABELS) as CardKey[];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="h-8 px-2.5 rounded-lg border border-border bg-card text-[12px] font-medium inline-flex items-center gap-1.5 hover:bg-accent">
        <SlidersHorizontal className="h-3.5 w-3.5" /> Personnaliser
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="text-[11px] text-muted-foreground">Cartes affichées</DropdownMenuLabel>
        {all.map((k) => (
          <DropdownMenuCheckboxItem key={k} className="text-[12px]" checked={value.includes(k)} onSelect={(e) => e.preventDefault()}
            onCheckedChange={() => {
              const next = value.includes(k) ? value.filter((x) => x !== k) : all.filter((x) => value.includes(x) || x === k);
              if (next.length) onChange(next);
            }}>
            {CARD_LABELS[k]}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const EVENT_TEXT: { k: 'conversions' | 'newPaid' | 'trials' | 'trialCancellations' | 'cancellations' | 'billingIssues' | 'offerCodes' | 'refunds' | 'renewals'; one: string; many: string; icon: React.ElementType; tone: string }[] = [
  { k: 'conversions', one: 'Un essai est devenu un abonnement payant', many: '{n} essais sont devenus des abonnements payants', icon: BadgeCheck, tone: 'text-emerald-500' },
  { k: 'newPaid', one: 'Nouvel abonnement payant', many: '{n} nouveaux abonnements payants', icon: BadgeCheck, tone: 'text-emerald-500' },
  { k: 'renewals', one: 'Un abonnement renouvelé', many: '{n} abonnements renouvelés', icon: Repeat, tone: 'text-emerald-500' },
  { k: 'trials', one: 'Un essai gratuit a démarré', many: '{n} essais gratuits ont démarré', icon: PlayCircle, tone: 'text-sky-500' },
  { k: 'offerCodes', one: 'Un code d\'offre a été utilisé', many: '{n} codes d\'offre utilisés', icon: Ticket, tone: 'text-sky-500' },
  { k: 'trialCancellations', one: 'Un essai a été résilié', many: '{n} essais résiliés', icon: XCircle, tone: 'text-muted-foreground' },
  { k: 'cancellations', one: 'Un abonnement a été résilié', many: '{n} abonnements résiliés', icon: XCircle, tone: 'text-rose-500' },
  { k: 'billingIssues', one: 'Un paiement a échoué (Apple réessaie)', many: '{n} paiements ont échoué (Apple réessaie)', icon: CreditCard, tone: 'text-amber-500' },
  { k: 'refunds', one: 'Un remboursement', many: '{n} remboursements', icon: Undo2, tone: 'text-rose-500' },
];

function buildActivity(sub: Subs | null, reviews: Review[]) {
  const out: { day: string; text: string; icon: React.ElementType; tone: string }[] = [];
  for (const [day, ev] of Object.entries(sub?.byDay ?? {})) {
    for (const e of EVENT_TEXT) {
      const n = ev[e.k] ?? 0;
      if (n > 0) out.push({ day, text: n === 1 ? e.one : e.many.replace('{n}', String(n)), icon: e.icon, tone: e.tone });
    }
  }
  for (const r of reviews.slice(0, 10)) {
    out.push({ day: r.createdDate.slice(0, 10), text: `Avis ${r.rating} étoile${r.rating > 1 ? 's' : ''} (${r.territory}) : ${r.title || r.body.slice(0, 60)}`, icon: Sparkles, tone: 'text-amber-500' });
  }
  return out.sort((a, b) => b.day.localeCompare(a.day));
}

function countryName(code: string) {
  try { return new Intl.DisplayNames(['fr'], { type: 'region' }).of(code.toUpperCase()) ?? code; } catch { return code; }
}

