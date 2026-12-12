'use client';
// Briques communes de la section Paywalls.
// - Sous-menu : Résultats, Mes paywalls, Campagnes, Expériences (sections de Superwall et RevenueCat).
// - Tableau de résultats : colonnes et barre d'intervalle du tableau « Results » de Superwall
//   (captures ref/superwall-experiment-results.jpeg, ref/superwall-experiment-ids.png,
//   ref/superwall-experiment-confidence-interval.png : « 3.3% - 24.9% » au survol), (i) sur chaque en-tête.
// - Rapport par produit : « Full report » de RevenueCat segmenté par produit, sur les rapports quotidiens d'Apple.
import { useEffect, useState } from 'react';
import { Info, RefreshCw, Zap } from 'lucide-react';
import { SubNav } from '@/components/dashboard/shell';
import { authedFetch, dayLabel } from '@/lib/alerts/client';
import type { ReportEvent } from '@/lib/alerts/catalog';
import type { ResultRow } from '@/lib/paywalls/results';
import { cn } from '@/lib/utils';

export function PaywallsNav() {
  return (
    <div className="overflow-x-auto [&_a]:whitespace-nowrap">
      <SubNav items={[
        { href: '/app/paywalls', label: 'Résultats' },
        { href: '/app/paywalls/mes-paywalls', label: 'Mes paywalls' },
        { href: '/app/paywalls/campagnes', label: 'Campagnes' },
        { href: '/app/paywalls/experiences', label: 'Expériences' },
      ]} />
    </div>
  );
}

export const pct = (x: number, d = 1) => `${(x * 100).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d })} %`;
export function money(n: number | null | undefined, cur: string | null | undefined, digits = 2): string {
  if (n === null || n === undefined || !cur) return '-';
  try { return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: cur, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n); }
  catch { return `${n.toFixed(digits).replace('.', ',')} ${cur}`; }
}

export function HeadInfo({ label, info, className }: { label: string; info: string; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1', className)}>
      {label}<span title={info} className="cursor-help text-muted-foreground/70"><Info className="h-3 w-3" /></span>
    </span>
  );
}

// Barre d'intervalle de Superwall (ref/superwall-audience-results.jpg) : rail fin sur toute la largeur, intervalle à
// 95 % entre deux taquets, point sur la valeur, pourcentage à droite. Les bornes au survol (« 3,3 % - 24,9 % »).
export function CiBar({ value, ci, scale }: { value: number; ci: [number, number]; scale: number }) {
  const s = scale > 0 ? scale : 1;
  const at = (x: number) => Math.min(100, Math.max(0, (x / s) * 100));
  const lo = at(ci[0]);
  const hi = at(ci[1]);
  const v = at(value);
  return (
    <span className="inline-flex items-center gap-3 align-middle" title={`${pct(ci[0])} - ${pct(ci[1])} (intervalle de confiance à 95 %)`}>
      <span className="relative block w-[110px] h-3" aria-hidden>
        <span className="absolute inset-x-0 top-1/2 h-px bg-border" />
        <span className="absolute top-1/2 h-0.5 -translate-y-1/2 rounded bg-primary/45" style={{ left: `${lo}%`, width: `${Math.max(0.5, hi - lo)}%` }} />
        <span className="absolute top-1/2 -translate-y-1/2 h-2.5 w-px bg-primary/60" style={{ left: `${lo}%` }} />
        <span className="absolute top-1/2 -translate-y-1/2 h-2.5 w-px bg-primary/60" style={{ left: `calc(${hi}% - 1px)` }} />
        <span className="absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary" style={{ left: `${v}%` }} />
      </span>
      <span className="w-[46px] text-right tabular-nums">{pct(value)}</span>
    </span>
  );
}

// Barre de revenu de Superwall (colonne « Proceeds ») : longueur proportionnelle au plus gros revenu du tableau.
export function RevenueBar({ value, max, label }: { value: number; max: number; label: string }) {
  const w = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <span className="inline-flex items-center gap-3 align-middle">
      <span className="relative block w-[90px] h-1.5 rounded-full bg-muted" aria-hidden>
        <span className="absolute inset-y-0 left-0 rounded-full bg-primary/70" style={{ width: `${w}%` }} />
      </span>
      <span className="min-w-[64px] text-right tabular-nums">{label}</span>
    </span>
  );
}

// Définitions (Superwall quand il les donne, sinon les nôtres, écrites pareil).
export const COL_INFO = {
  paywall: 'L\'identifiant que ton app envoie avec Appolyn.paywall("…").',
  placement: 'L\'endroit de l\'app où le paywall s\'est ouvert, envoyé avec l\'affichage.',
  weight: 'Le pourcentage des utilisateurs de l\'audience qui reçoivent ce paywall.',
  users: 'Utilisateurs uniques qui ont vu le paywall.',
  views: 'Nombre d\'ouvertures du paywall. Un utilisateur qui l\'ouvre deux fois compte deux vues.',
  conversions: 'Utilisateurs qui ont acheté ou commencé un essai depuis ce paywall.',
  convRate: 'Conversions ÷ utilisateurs. La barre montre l\'intervalle de confiance à 95 % : plus elle est courte, plus le taux est sûr.',
  revenue: 'Achats de production rattachés au paywall, remboursements déduits, avant la part d\'Apple.',
  revenuePerUser: 'Revenu ÷ utilisateurs qui ont vu le paywall.',
  trialStarts: 'Essais gratuits commencés depuis ce paywall (transactions StoreKit vues par le SDK).',
  newPaid: 'Nouveaux abonnements payants : achat direct, ou premier paiement après un essai commencé ici.',
  refunds: 'Remboursements des achats faits depuis ce paywall.',
  refundRate: 'Remboursements ÷ nouveaux abonnés payants.',
  paidUsers: 'Utilisateurs qui ont payé au moins une fois depuis ce paywall.',
  viewsPerUser: 'Vues ÷ utilisateurs.',
  firstSeen: 'Premier affichage reçu sur la période.',
};

export function ResultsTable({ rows, currency, kind = 'paywall', weights, storeKit, onSelect, selected, limit }: {
  rows: ResultRow[]; currency: string | null; kind?: 'paywall' | 'placement'; weights?: Record<string, number>;
  storeKit: boolean; onSelect?: (id: string) => void; selected?: string[]; limit?: number;
}) {
  const [showAll, setShowAll] = useState(false);
  const scale = Math.max(0.05, ...rows.map((r) => r.ci[1]));
  const maxRevenue = Math.max(0, ...rows.map((r) => r.revenue));
  const shown = limit && !showAll ? rows.slice(0, limit) : rows;
  const dash = <span className="text-muted-foreground">-</span>;
  const sk = (n: number) => (storeKit ? n.toLocaleString('fr-FR') : dash);
  const th = 'font-medium px-3 py-2.5 whitespace-nowrap';
  return (
    <div>
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="text-left text-xs text-muted-foreground bg-muted/40">
              <th className={th}><HeadInfo label={kind === 'paywall' ? 'Paywall' : 'Placement'} info={kind === 'paywall' ? COL_INFO.paywall : COL_INFO.placement} /></th>
              {weights && <th className={cn(th, 'text-right')}><HeadInfo label="Poids" info={COL_INFO.weight} /></th>}
              <th className={cn(th, 'text-right')}><HeadInfo label="Utilisateurs" info={COL_INFO.users} /></th>
              <th className={cn(th, 'text-right')}><HeadInfo label="Vues" info={COL_INFO.views} /></th>
              <th className={cn(th, 'text-right')}><HeadInfo label="Conv." info={COL_INFO.conversions} /></th>
              <th className={th}><HeadInfo label="Taux de conv." info={COL_INFO.convRate} /></th>
              <th className={th}><HeadInfo label="Revenu" info={COL_INFO.revenue} /></th>
              <th className={cn(th, 'text-right')}><HeadInfo label="Revenu par utilisateur" info={COL_INFO.revenuePerUser} /></th>
              <th className={cn(th, 'text-right')}><HeadInfo label="Essais commencés" info={COL_INFO.trialStarts} /></th>
              <th className={cn(th, 'text-right')}><HeadInfo label="Nouveaux abonnés payants" info={COL_INFO.newPaid} /></th>
              <th className={cn(th, 'text-right')}><HeadInfo label="Remboursements" info={COL_INFO.refunds} /></th>
              <th className={cn(th, 'text-right')}><HeadInfo label="Taux de remb." info={COL_INFO.refundRate} /></th>
              <th className={cn(th, 'text-right')}><HeadInfo label="Payants" info={COL_INFO.paidUsers} /></th>
              <th className={cn(th, 'text-right')}><HeadInfo label="Vues par utilisateur" info={COL_INFO.viewsPerUser} /></th>
              {kind === 'paywall' && <th className={th}><HeadInfo label="Vu la 1re fois" info={COL_INFO.firstSeen} /></th>}
              {kind === 'paywall' && <th className={th}>ID du paywall</th>}
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id} className={cn('border-t border-border/40', selected?.includes(r.id) && 'bg-primary/5')}>
                <td className="px-3 py-2.5 font-medium whitespace-nowrap">
                  <span className="flex items-center gap-2.5 max-w-[240px]">
                    {onSelect && <input type="checkbox" className="accent-[hsl(var(--primary))] shrink-0" checked={!!selected?.includes(r.id)} onChange={() => onSelect(r.id)} aria-label={`Filtrer sur ${r.id}`} />}
                    {kind === 'placement' && <Zap className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
                    <span className={cn('truncate', kind === 'placement' && 'font-mono text-[12px]')} title={r.id}>{r.id}</span>
                  </span>
                </td>
                {weights && <td className="px-3 py-2.5 text-right tabular-nums">{weights[r.id] !== undefined ? `${weights[r.id].toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %` : dash}</td>}
                <td className="px-3 py-2.5 text-right tabular-nums">{r.users.toLocaleString('fr-FR')}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{r.views.toLocaleString('fr-FR')}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{r.conversions.toLocaleString('fr-FR')}</td>
                <td className="px-3 py-2.5 whitespace-nowrap">{r.conversions > 0 ? <CiBar value={r.convRate} ci={r.ci} scale={scale} /> : dash}</td>
                <td className="px-3 py-2.5 whitespace-nowrap">{currency ? <RevenueBar value={r.revenue} max={maxRevenue} label={money(r.revenue, currency)} /> : dash}</td>
                <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">{currency && r.revenue !== 0 ? money(r.revenuePerUser, currency) : dash}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{sk(r.trialStarts)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{sk(r.newPaid)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{sk(r.refunds)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{storeKit && r.refundRate !== null ? pct(r.refundRate) : dash}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{sk(r.paidUsers)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{r.viewsPerUser.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                {kind === 'paywall' && <td className="px-3 py-2.5 whitespace-nowrap text-muted-foreground">{r.firstSeen ? new Date(r.firstSeen).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'}</td>}
                {kind === 'paywall' && <td className="px-3 py-2.5 font-mono text-[11px] text-muted-foreground whitespace-nowrap">{r.id}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* Mobile : une carte par ligne, les chiffres qui comptent */}
      <div className="md:hidden divide-y divide-border/40">
        {shown.map((r) => (
          <div key={r.id} className={cn('px-4 py-3', selected?.includes(r.id) && 'bg-primary/5')}>
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 min-w-0">
                {onSelect && <input type="checkbox" className="accent-[hsl(var(--primary))] shrink-0" checked={!!selected?.includes(r.id)} onChange={() => onSelect(r.id)} aria-label={`Filtrer sur ${r.id}`} />}
                {kind === 'placement' && <Zap className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
                <span className={cn('font-medium truncate', kind === 'placement' && 'font-mono text-[12px]')}>{r.id}</span>
              </label>
              {weights && weights[r.id] !== undefined && <span className="text-[12px] text-muted-foreground">{weights[r.id].toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %</span>}
            </div>
            <div className="mt-1.5 grid grid-cols-3 gap-2 text-[12px]">
              <div><p className="text-muted-foreground">Utilisateurs</p><p className="tabular-nums">{r.users.toLocaleString('fr-FR')}</p></div>
              <div><p className="text-muted-foreground">Conv.</p><p className="tabular-nums">{r.conversions.toLocaleString('fr-FR')}</p></div>
              <div><p className="text-muted-foreground">Taux</p><p className="tabular-nums" title={`${pct(r.ci[0])} - ${pct(r.ci[1])}`}>{r.conversions ? pct(r.convRate) : '-'}</p></div>
              <div><p className="text-muted-foreground">Revenu</p><p className="tabular-nums">{currency ? money(r.revenue, currency) : '-'}</p></div>
              <div><p className="text-muted-foreground">Essais</p><p className="tabular-nums">{storeKit ? r.trialStarts : '-'}</p></div>
              <div><p className="text-muted-foreground">Payants</p><p className="tabular-nums">{storeKit ? r.newPaid : '-'}</p></div>
            </div>
          </div>
        ))}
      </div>
      {limit && rows.length > limit && (
        <button className="mt-2 ml-4 mb-3 text-[13px] font-medium text-primary hover:underline" onClick={() => setShowAll((v) => !v)}>
          {showAll ? 'Afficher moins' : `Afficher ${rows.length - limit} de plus`}
        </button>
      )}
    </div>
  );
}

// ── Rapport par produit (rapports quotidiens d'Apple) ───────────────────────────────────────────────
type ReportResponse = { state: string; from?: string; to?: string; events?: ReportEvent[]; detailThrough?: string | null; proxyError?: string | null };
const PRODUCT_COLS: { kind: string[]; label: string; info: string }[] = [
  { kind: ['trial_started'], label: 'Essais commencés', info: 'Start Free Trial dans le rapport SUBSCRIPTION_EVENT d\'Apple.' },
  { kind: ['trial_converted'], label: 'Essais convertis', info: 'Paid Subscription from Introductory Offer : l\'essai est passé au payant.' },
  { kind: ['new_subscription', 'intro_started'], label: 'Nouveaux abonnés', info: 'Subscribe (sans essai) et offres de lancement payantes.' },
  { kind: ['renewal', 'billing_recovered', 'intro_converted'], label: 'Renouvellements', info: 'Renew, y compris après une relance de paiement réussie.' },
  { kind: ['trial_cancelled'], label: 'Essais annulés', info: 'Renouvellement coupé pendant l\'essai.' },
  { kind: ['subscription_cancelled'], label: 'Abonnements annulés', info: 'Renouvellement coupé sur un abonnement payant.' },
  { kind: ['billing_issue', 'grace_period'], label: 'Problèmes de paiement', info: 'Billing Retry et période de grâce.' },
  { kind: ['subscription_expired'], label: 'Expirés', info: 'Fin d\'abonnement après une relance de paiement ratée.' },
  { kind: ['offer_redeemed'], label: 'Codes d\'offre', info: 'Start Offer Code et offres promotionnelles.' },
  { kind: ['refund'], label: 'Remboursements', info: 'Refund.' },
];

export function ProductReport({ appId, days, hasAsc }: { appId: string; days: number; hasAsc: boolean }) {
  const [data, setData] = useState<ReportResponse | null>(null);
  const [error, setError] = useState(false);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    if (!hasAsc) return;
    let cancelled = false;
    setData(null); setError(false);
    authedFetch(`/api/alerts/report-events?appId=${appId}&days=${Math.min(120, Math.max(7, days))}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j: ReportResponse) => { if (!cancelled) setData(j); })
      .catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; };
  }, [appId, days, hasAsc, reload]);

  const shell = (body: React.ReactNode, sub?: React.ReactNode) => (
    <section className="rounded-xl border border-border/50 bg-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border/50">
        <h3 className="text-sm font-semibold">Par produit</h3>
        <p className="text-[12px] text-muted-foreground mt-0.5">{sub ?? 'Rapports quotidiens d\'Apple, pour tous tes abonnés, SDK ou pas.'}</p>
      </div>
      {body}
    </section>
  );
  if (!hasAsc) return shell(<p className="px-4 py-4 text-[13px] text-muted-foreground">Relie App Store Connect à cette app pour voir les essais, abonnements et remboursements par produit.</p>);
  if (error) return shell(<div className="px-4 py-4 text-[13px] flex items-center justify-between gap-2 flex-wrap"><span className="text-rose-600">Les rapports d&apos;Apple n&apos;ont pas pu être lus.</span><button onClick={() => setReload((x) => x + 1)} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-border bg-card text-[12px] font-medium"><RefreshCw className="h-3.5 w-3.5" /> Réessayer</button></div>);
  if (!data) return shell(<div className="p-4 space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-4 rounded bg-muted/70 animate-pulse" style={{ width: `${90 - i * 15}%` }} />)}</div>);
  if (data.state !== 'ok') {
    const why = data.state === 'no-creds' ? 'Ajoute ta clé App Store Connect dans les réglages pour lire les rapports d\'Apple.' : data.state === 'no-vendor' ? 'Ajoute ton numéro de fournisseur (Vendor Number) dans les réglages App Store Connect.' : 'Rapports d\'Apple indisponibles pour cette app.';
    return shell(<p className="px-4 py-4 text-[13px] text-muted-foreground">{why}</p>);
  }
  const by: Record<string, Record<string, number>> = {};
  for (const e of data.events ?? []) {
    const p = e.provisional || !e.product ? 'Jours récents, sans détail' : e.product;
    const row = (by[p] ??= {});
    row[e.kind] = (row[e.kind] ?? 0) + e.quantity;
  }
  const products = Object.keys(by).sort((a, b) => (a.startsWith('Jours') ? 1 : b.startsWith('Jours') ? -1 : a.localeCompare(b, 'fr')));
  const sub = <>Rapports quotidiens d&apos;Apple du {data.from ? dayLabel(data.from) : '-'} au {data.to ? dayLabel(data.to) : '-'}{data.detailThrough ? `, détail par produit jusqu'au ${dayLabel(data.detailThrough)}` : ''}. Pour tous tes abonnés, SDK ou pas.</>;
  if (!products.length) return shell(<p className="px-4 py-4 text-[13px] text-muted-foreground">Aucun événement d&apos;abonnement dans les rapports d&apos;Apple sur cette période.</p>, sub);
  const val = (p: string, kinds: string[]) => kinds.reduce((s, k) => s + (by[p][k] ?? 0), 0);
  return shell(
    <div className="overflow-x-auto">
      <table className="w-full text-[13px] min-w-[760px]">
        <thead>
          <tr className="text-xs text-muted-foreground bg-muted/40">
            <th className="text-left font-medium px-3 py-2.5">Produit</th>
            {PRODUCT_COLS.map((c) => <th key={c.label} className="text-right font-medium px-3 py-2.5 whitespace-nowrap"><HeadInfo label={c.label} info={c.info} /></th>)}
          </tr>
        </thead>
        <tbody>
          {products.map((p) => (
            <tr key={p} className="border-t border-border/40">
              <td className={cn('px-3 py-2.5 font-medium whitespace-nowrap', p.startsWith('Jours') && 'font-normal text-muted-foreground')}>{p}</td>
              {PRODUCT_COLS.map((c) => { const v = val(p, c.kind); return <td key={c.label} className={cn('px-3 py-2.5 text-right tabular-nums', !v && 'text-muted-foreground/60')}>{v ? v.toLocaleString('fr-FR') : '0'}</td>; })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>,
    sub,
  );
}
