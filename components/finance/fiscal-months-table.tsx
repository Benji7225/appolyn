'use client';

// Tableau « Mois fiscaux » : une ligne par mois fiscal, du plus récent au plus ancien.
// Forme copiée de Stripe (Payouts : tableau Date | Status en pastille | Amount, bouton Export) ;
// colonnes Estimé / Réel / Versé copiées du rapport « Payments » d'Appfigures (soulignées en
// pointillé = définition au survol, ligne dépliable app → produits) ; détail par devise copié du
// relevé d'Apple (Payments and Financial Reports : Region or Type | Units Sold | Earned |
// Exchange Rate | Proceeds).

import { Fragment, useState } from 'react';
import { CalendarDays, ChevronRight, Download } from 'lucide-react';
import { cn } from '@/lib/utils';
import { InfoHint } from '@/components/dashboard/info-hint';
import { bestAmount, payoutStatus, type FiscalMonth, type MonthAmounts } from '@/lib/apple-payouts';
import {
  capitalize, currencyName, dayMedium, dayShort, eur, money, productTypeLabel, regionName,
} from '@/components/finance/format';

type Status = { text: string; cls: string };

export function monthStatus(m: FiscalMonth, today: string, a: MonthAmounts | undefined): Status {
  const s = payoutStatus(m, today);
  if (s === 'running') return { text: 'En cours', cls: 'bg-sky-500/10 text-sky-600' };
  const amount = bestAmount(a);
  if (amount && amount.value === 0) return { text: 'Pas de virement', cls: 'bg-muted text-muted-foreground' };
  if (s === 'closed') return { text: 'Clôturé, en attente', cls: 'bg-amber-500/10 text-amber-600' };
  return { text: 'Versé', cls: 'bg-emerald-500/10 text-emerald-600' };
}

const pulse = <span className="inline-block h-3.5 w-14 rounded-md bg-muted animate-pulse align-middle" aria-label="Chargement" />;

// Cellule « Réel » : rapport financier d'Apple, publié après la clôture du mois fiscal.
function RealCell({ m, today, a }: { m: FiscalMonth; today: string; a: MonthAmounts | undefined }) {
  if (payoutStatus(m, today) === 'running') return <span className="text-muted-foreground/60">—</span>;
  if (a?.finance === undefined) return pulse;
  if (a.finance === null) return <span className="text-muted-foreground/60" title="Rapport financier illisible pour le moment">—</span>;
  if (a.finance.available) {
    const v = a.finance.totalRevenue ?? 0;
    return <span className="tabular-nums">{a.finance.exactInBase ? '' : '≈ '}{eur(v)}</span>;
  }
  // Apple répond « aucune vente » tant que le rapport n'est pas publié : si l'estimation dit qu'il y a eu
  // des ventes, c'est qu'il n'est pas encore publié ; sinon, le mois vaut vraiment 0.
  if ((a.sales?.totalRevenue ?? 0) !== 0) return <span className="text-[11px] text-muted-foreground">Pas encore publié</span>;
  return <span className="tabular-nums text-muted-foreground/60">{eur(0)}</span>;
}

function EstimatedCell({ a }: { a: MonthAmounts | undefined }) {
  if (a?.sales === undefined) return pulse;
  if (a.sales === null) return <span className="text-muted-foreground/60" title="Rapports de ventes illisibles pour le moment">—</span>;
  const v = a.sales.totalRevenue;
  return <span className={cn('tabular-nums', v === 0 && 'text-muted-foreground/60')}>{eur(v)}</span>;
}

const GRID = 'md:grid-cols-[1.25rem_minmax(0,2fr)_10rem_minmax(0,1fr)_7rem_8rem_6rem]';

export function FiscalMonthsTable({
  months, today, amounts, onOpenCalendar, onExport,
}: {
  months: FiscalMonth[];
  today: string;
  amounts: Record<string, MonthAmounts>;
  onOpenCalendar: () => void;
  onExport: () => void;
}) {
  const [open, setOpen] = useState<string | null>(null);

  return (
    <section className="rounded-xl border border-border bg-card card-pop mb-4" aria-label="Mois fiscaux">
      <div className="px-4 md:px-5 py-3 border-b border-border/50 flex items-center justify-between gap-3 flex-wrap">
        <h2 className="text-sm font-medium">Mois fiscaux</h2>
        <div className="flex items-center gap-2">
          <button onClick={onOpenCalendar} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground h-8 px-3 rounded-lg border border-border/40 bg-card">
            <CalendarDays className="h-3.5 w-3.5" /> Calendrier fiscal
          </button>
          <button onClick={onExport} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground h-8 px-3 rounded-lg border border-border/40 bg-card">
            <Download className="h-3.5 w-3.5" /> Exporter en CSV
          </button>
        </div>
      </div>

      {/* En-têtes (écran large) */}
      <div className={cn('hidden md:grid items-center gap-3 px-5 py-2 border-b border-border/40 text-[11px] uppercase tracking-wide text-muted-foreground', GRID)}>
        <span />
        <span>Mois fiscal</span>
        <span>Statut</span>
        <span>Date du virement</span>
        <span className="flex items-center justify-end gap-1">Estimé <InfoHint side="bottom" text="Tiré de tes rapports de ventes quotidiens : proceeds (après commission d'Apple), convertis en euros devise par devise au taux du jour." /></span>
        <span className="flex items-center justify-end gap-1">Réel <InfoHint side="bottom" text="Tiré du rapport financier d'Apple pour ce mois fiscal, publié après sa clôture. Exact en euros pour les ventes en euros ; les autres devises sont converties au taux du jour." /></span>
        <span className="flex items-center justify-end gap-1">Versé <InfoHint side="bottom" text="Le montant viré sur ta banque n'apparaît que dans App Store Connect (Paiements et rapports financiers) : l'API d'Apple ne le donne pas." /></span>
      </div>

      <ul className="divide-y divide-border/40 [&>li:last-child]:rounded-b-xl [&>li:last-child>button]:rounded-b-xl">
        {months.map((m) => {
          const a = amounts[m.key];
          const st = monthStatus(m, today, a);
          const isOpen = open === m.key;
          return (
            <Fragment key={m.key}>
              <li>
                <button
                  onClick={() => setOpen(isOpen ? null : m.key)}
                  aria-expanded={isOpen}
                  className={cn('w-full text-left grid grid-cols-[1.25rem_minmax(0,1fr)_auto] md:items-center gap-3 px-4 md:px-5 py-3 hover:bg-muted/40 transition-colors', GRID)}
                >
                  <ChevronRight className={cn('h-4 w-4 text-muted-foreground transition-transform mt-0.5 md:mt-0', isOpen && 'rotate-90')} aria-hidden />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{capitalize(m.label)}</span>
                    <span className="block text-[11px] text-muted-foreground">Ventes du {dayShort(m.start)} au {dayShort(m.end)}</span>
                    <span className="md:hidden block text-[11px] text-muted-foreground mt-0.5">
                      Virement le {dayMedium(m.payDate)}{m.estimated ? ' (estimé)' : ''}
                    </span>
                  </span>
                  {/* Mobile : montant + statut à droite */}
                  <span className="md:hidden flex flex-col items-end gap-1 text-sm font-semibold">
                    <EstimatedCell a={a} />
                    <span className={cn('text-[10px] font-medium px-2 py-0.5 rounded-full whitespace-nowrap', st.cls)}>{st.text}</span>
                  </span>
                  {/* Écran large : une colonne par donnée */}
                  <span className="hidden md:block">
                    <span className={cn('text-[11px] font-medium px-2 py-0.5 rounded-full whitespace-nowrap', st.cls)}>{st.text}</span>
                  </span>
                  <span className="hidden md:block text-sm">
                    {dayMedium(m.payDate)}
                    {m.estimated && <span className="ml-1 text-[11px] text-amber-600">(estimé)</span>}
                  </span>
                  <span className="hidden md:block text-sm font-semibold text-right"><EstimatedCell a={a} /></span>
                  <span className="hidden md:block text-sm text-right"><RealCell m={m} today={today} a={a} /></span>
                  <span className="hidden md:block text-sm text-right text-muted-foreground/60">—</span>
                </button>
              </li>
              {isOpen && (
                <li className="bg-muted/30 px-4 md:px-5 py-4 md:pl-14">
                  <MonthDetail m={m} today={today} a={a} />
                </li>
              )}
            </Fragment>
          );
        })}
      </ul>
    </section>
  );
}

// Détail d'un mois : produits (Appfigures) et devises (Apple).
function MonthDetail({ m, today, a }: { m: FiscalMonth; today: string; a: MonthAmounts | undefined }) {
  const sales = a?.sales ?? null;
  const fin = a?.finance?.available ? a.finance : null;

  // Produits : estimé (rapports de ventes) et réel (rapport financier), par SKU.
  const products = new Map<string, { title: string; sku: string; type: string; paid: number; est: number; real: number | null }>();
  for (const p of sales?.byProduct ?? []) {
    if (p.revenue === 0 && p.paidUnits === 0) continue;
    products.set(p.sku || p.title, { title: p.title, sku: p.sku, type: p.type, paid: p.paidUnits, est: p.revenue, real: null });
  }
  if (fin) {
    const fromSales = new Set(products.keys());
    for (const r of fin.rows ?? []) {
      const k = r.sku || r.title;
      const c = fin.byCurrency?.find((x) => x.currency === r.currency);
      const eurValue = r.currency === 'EUR' ? r.amount : c?.rate ? r.amount / c.rate : 0;
      const p = products.get(k) ?? { title: r.title, sku: r.sku, type: r.productType, paid: 0, est: 0, real: null };
      p.real = (p.real ?? 0) + eurValue;
      // Un produit absent des rapports de ventes : ses unités viennent du rapport financier.
      if (!fromSales.has(k)) p.paid += r.quantity;
      products.set(k, p);
    }
  }

  // Devises : rapport financier (région + devise, comme Apple) s'il est publié, sinon rapports de ventes.
  type CurRow = { label: string; units: number; earned: number; currency: string; rate: number | null; eurValue: number | null };
  const curRows: CurRow[] = [];
  if (fin) {
    const byPair = new Map<string, CurRow>();
    for (const r of fin.rows ?? []) {
      const k = `${r.country}|${r.currency}`;
      const c = fin.byCurrency?.find((x) => x.currency === r.currency);
      const row = byPair.get(k) ?? { label: `${regionName(r.country)} (${r.currency})`, units: 0, earned: 0, currency: r.currency, rate: c?.rate ?? null, eurValue: 0 };
      row.units += r.quantity;
      row.earned += r.amount;
      byPair.set(k, row);
    }
    for (const row of Array.from(byPair.values())) {
      row.eurValue = row.currency === 'EUR' ? row.earned : row.rate ? row.earned / row.rate : null;
      curRows.push(row);
    }
  } else {
    for (const c of sales?.byCurrency ?? []) {
      curRows.push({ label: `${currencyName(c.currency)} (${c.currency})`, units: c.units, earned: c.proceeds, currency: c.currency, rate: c.rate, eurValue: c.revenue });
    }
  }
  curRows.sort((x, y) => (y.eurValue ?? 0) - (x.eurValue ?? 0));
  const fx = fin?.fx ?? sales?.fx ?? null;
  const running = payoutStatus(m, today) === 'running';
  const productList = Array.from(products.values()).sort((x, y) => (y.real ?? y.est) - (x.real ?? x.est));

  return (
    <div className="space-y-4">
      {/* Résumé du mois, utile surtout sur mobile où les colonnes Réel et Versé sont masquées */}
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div><dt className="text-muted-foreground">Ventes</dt><dd className="font-medium mt-0.5">{dayShort(m.start)} → {dayMedium(m.end)}</dd></div>
        <div><dt className="text-muted-foreground">Virement</dt><dd className="font-medium mt-0.5">{dayMedium(m.payDate)}{m.estimated ? ' (estimé)' : ''}</dd></div>
        <div>
          <dt className="text-muted-foreground">Rapport financier d&apos;Apple</dt>
          <dd className="font-medium mt-0.5">
            {running ? 'Après la clôture du mois' : fin ? `Publié (${dayShort(fin.start ?? m.start)} → ${dayShort(fin.end ?? m.end)})` : a?.finance === undefined ? '…' : (sales?.totalRevenue ?? 0) !== 0 ? 'Pas encore publié' : 'Aucune vente'}
          </dd>
        </div>
        <div><dt className="text-muted-foreground">Versé</dt><dd className="font-medium mt-0.5">Visible dans App Store Connect</dd></div>
      </dl>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-border/50 bg-card overflow-x-auto">
          <p className="px-3 py-2 text-xs font-medium border-b border-border/40">Par produit</p>
          {productList.length === 0 ? (
            <p className="px-3 py-3 text-xs text-muted-foreground">Aucune vente payante sur ce mois fiscal.</p>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  <th className="text-left font-normal px-3 py-1.5">Produit</th>
                  <th className="text-right font-normal px-3 py-1.5">Ventes payées</th>
                  <th className="text-right font-normal px-3 py-1.5">Estimé</th>
                  <th className="text-right font-normal px-3 py-1.5">Réel</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/30">
                {productList.map((p) => (
                  <tr key={p.sku || p.title}>
                    <td className="px-3 py-2 min-w-[9rem]">
                      <span className="font-medium">{p.title || p.sku}</span>
                      <span className="block text-[10px] text-muted-foreground">{productTypeLabel(p.type)}{p.sku ? ` · ${p.sku}` : ''}</span>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{p.paid}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{eur(p.est)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{p.real === null ? <span className="text-muted-foreground/60">—</span> : eur(p.real)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="rounded-lg border border-border/50 bg-card overflow-x-auto">
          <p className="px-3 py-2 text-xs font-medium border-b border-border/40">
            Par {fin ? 'région et devise' : 'devise'}
            <span className="font-normal text-muted-foreground"> · {fin ? "rapport financier d'Apple" : 'rapports de ventes'}</span>
          </p>
          {curRows.length === 0 ? (
            <p className="px-3 py-3 text-xs text-muted-foreground">Aucun montant à verser sur ce mois fiscal.</p>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  <th className="text-left font-normal px-3 py-1.5">{fin ? 'Région (devise)' : 'Devise'}</th>
                  <th className="text-right font-normal px-3 py-1.5">Unités</th>
                  <th className="text-right font-normal px-3 py-1.5">Gagné</th>
                  <th className="text-right font-normal px-3 py-1.5">Taux estimé</th>
                  <th className="text-right font-normal px-3 py-1.5">≈ en euros</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/30">
                {curRows.map((c) => (
                  <tr key={c.label}>
                    <td className="px-3 py-2 whitespace-nowrap">{c.label}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{c.units}</td>
                    <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{money(c.earned, c.currency)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{c.currency === 'EUR' ? '1' : c.rate ? (1 / c.rate).toPrecision(5).replace('.', ',') : '—'}</td>
                    <td className="px-3 py-2 text-right tabular-nums font-medium whitespace-nowrap">{c.eurValue === null ? '—' : eur(c.eurValue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="px-3 py-2 text-[10px] text-muted-foreground border-t border-border/40">
            Taux de change estimés{fx ? ` (${fx.source}, ${dayShort(fx.date)})` : ''} : euros pour une unité de la devise. Apple applique son taux le jour du paiement.
          </p>
        </div>
      </div>
    </div>
  );
}

export function FiscalMonthsSkeleton({ rows = 5 }: { rows?: number }) {
  const bar = 'rounded-md bg-muted animate-pulse';
  return (
    <div className="rounded-xl border border-border bg-card card-pop mb-4 overflow-hidden" aria-busy="true" aria-label="Chargement">
      <div className="px-5 py-3 border-b border-border/50 flex items-center justify-between">
        <div className={`h-4 w-28 ${bar}`} />
        <div className="flex gap-2"><div className={`h-8 w-32 ${bar}`} /><div className={`h-8 w-32 ${bar}`} /></div>
      </div>
      <div className="divide-y divide-border/40">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="px-5 py-3.5 flex items-center gap-4">
            <div className="flex-1">
              <div className={`h-3.5 w-32 ${bar}`} />
              <div className={`h-3 w-44 mt-1.5 ${bar} opacity-70`} />
            </div>
            <div className={`hidden md:block h-5 w-24 rounded-full bg-muted animate-pulse`} />
            <div className={`h-4 w-16 ${bar}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
