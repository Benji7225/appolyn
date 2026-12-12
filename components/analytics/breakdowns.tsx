'use client';

// Répartitions par pays et par produit.
// - Pays : Appfigures « Where are your downloads coming from? » (drapeau, nom complet,
//   barre de part, %, lien vers le détail) ; bascule de métrique et tableau triable
//   avec variation (tableau des apps d'Appfigures) ; sobriété du tableau d'Apple.
// - Produits : rapports de ventes d'Apple (SKU, titre, type, unités payantes), colonnes
//   du tableau de paiements d'Appfigures (Produit, Type, Transactions, Revenu, Part).
// Hauteur libre, 8 lignes au plus, « Voir tout » au-delà : jamais de débordement.

import { useMemo, useState } from 'react';
import { ChevronRight, Globe, Info, Tag } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { countryName, flagEmoji, fmtInt, fmtMoney, fmtPct, productTypeLabel } from './format';
import { Bone, HoverTip, Panel } from './ui';
import type { SalesData, View } from './use-analytics-data';

type CountryRow = { code: string; downloads: number; revenue: number };
type Metric = 'downloads' | 'revenue';

const fmtM = (m: Metric, v: number) => (m === 'revenue' ? fmtMoney(v) : fmtInt(v));

export function CountriesCard({ rows, prevRows, view, caption }: {
  rows: CountryRow[]; prevRows: CountryRow[] | null; view: View; caption: string;
}) {
  const [metric, setMetric] = useState<Metric>('downloads');
  const [open, setOpen] = useState(false);
  if (view === 'skeleton') return <ListSkeleton title="Pays" />;
  const total = rows.reduce((s, r) => s + Math.max(0, r[metric]), 0);
  const shown = rows.filter((r) => r[metric] > 0).sort((a, b) => b[metric] - a[metric]);
  const top = shown.slice(0, 8);
  const count = shown.length;
  const allCount = rows.filter((r) => r.downloads > 0 || r.revenue > 0).length;

  return (
    <Panel view={view} className="p-5 h-full flex flex-col">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight inline-flex items-center gap-1.5"><Globe className="h-4 w-4 text-muted-foreground" /> Pays</h2>
          <p className="text-[12px] text-muted-foreground mt-0.5">{caption}</p>
        </div>
        <Segmented value={metric} onChange={setMetric} options={[{ id: 'downloads', label: 'Téléchargements' }, { id: 'revenue', label: 'Revenu' }]} />
      </div>
      {top.length === 0 ? (
        <p className="mt-6 mb-2 text-[13px] text-muted-foreground">
          {metric === 'revenue' ? 'Aucun revenu sur la période.' : 'Aucun téléchargement sur la période.'}
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {top.map((r) => {
            const share = total > 0 ? (r[metric] / total) * 100 : 0;
            return (
              <li key={r.code}>
                <div className="flex items-center gap-2.5 text-[13px]">
                  <span className="text-base leading-none w-5 text-center" aria-hidden>{flagEmoji(r.code)}</span>
                  <span className="flex-1 min-w-0 truncate" title={countryName(r.code)}>{countryName(r.code)}</span>
                  <span className="tabular-nums text-muted-foreground">{fmtM(metric, r[metric])}</span>
                  <span className="tabular-nums font-medium w-14 text-right">{fmtPct(share)}</span>
                </div>
                <div className="mt-1.5 ml-[30px] h-1.5 rounded-full bg-accent overflow-hidden">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(share, 1.5)}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-auto pt-4">
        <button type="button" onClick={() => setOpen(true)} disabled={rows.length === 0} className="inline-flex items-center gap-1 text-[13px] text-primary hover:underline disabled:opacity-40 disabled:no-underline">
          {allCount > top.length ? `Voir les ${fmtInt(allCount)} pays` : 'Voir le tableau détaillé'} <ChevronRight className="h-3.5 w-3.5" />
        </button>
        {count > top.length && <span className="ml-2 text-[12px] text-muted-foreground">({count - top.length} de plus)</span>}
      </div>
      <CountriesDialog open={open} onOpenChange={setOpen} rows={rows} prevRows={prevRows} caption={caption} />
    </Panel>
  );
}

type SortKey = 'name' | 'downloads' | 'revenue' | 'share' | 'variation';

function CountriesDialog({ open, onOpenChange, rows, prevRows, caption }: {
  open: boolean; onOpenChange: (v: boolean) => void; rows: CountryRow[]; prevRows: CountryRow[] | null; caption: string;
}) {
  const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 }>({ k: 'downloads', dir: -1 });
  const totalRev = rows.reduce((s, r) => s + Math.max(0, r.revenue), 0);
  const prev = useMemo(() => new Map((prevRows ?? []).map((r) => [r.code, r])), [prevRows]);
  const data = rows
    .filter((r) => r.downloads > 0 || r.revenue > 0)
    .map((r) => {
      const p = prev.get(r.code);
      const variation = prevRows ? (p && p.downloads > 0 ? ((r.downloads - p.downloads) / p.downloads) * 100 : null) : null;
      return { ...r, name: countryName(r.code), share: totalRev > 0 ? (r.revenue / totalRev) * 100 : 0, variation, prevDl: p?.downloads ?? 0 };
    })
    .sort((a, b) => {
      const k = sort.k;
      if (k === 'name') return a.name.localeCompare(b.name, 'fr') * sort.dir;
      const va = (a[k] ?? -Infinity) as number, vb = (b[k] ?? -Infinity) as number;
      return (va - vb) * sort.dir || a.name.localeCompare(b.name, 'fr');
    });
  const th = (k: SortKey, label: string, right = true) => (
    <th className={cn('px-3 py-2 font-medium text-muted-foreground whitespace-nowrap', right ? 'text-right' : 'text-left')}>
      <button type="button" onClick={() => setSort((s) => ({ k, dir: s.k === k ? (s.dir === 1 ? -1 : 1) : (k === 'name' ? 1 : -1) }))} className="hover:text-foreground">
        {label}{sort.k === k ? (sort.dir === -1 ? ' ↓' : ' ↑') : ''}
      </button>
    </th>
  );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl p-0 gap-0">
        <DialogHeader className="px-5 pt-5 pb-3">
          <DialogTitle>Tous les pays</DialogTitle>
          <DialogDescription>{caption}. Revenu en euros convertis au taux du jour (estimation).</DialogDescription>
        </DialogHeader>
        <div className="max-h-[65vh] overflow-auto scrollbar-macos border-t border-border">
          <table className="w-full text-[13px] tabular-nums">
            <thead className="sticky top-0 bg-card z-10 border-b border-border">
              <tr>{th('name', 'Pays', false)}{th('downloads', 'Téléchargements')}{th('revenue', 'Revenu')}{th('share', 'Part du revenu')}{th('variation', 'Variation')}</tr>
            </thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.code} className="border-b border-border/60 last:border-0">
                  <td className="px-3 py-2"><span className="mr-2" aria-hidden>{flagEmoji(r.code)}</span>{r.name}</td>
                  <td className="px-3 py-2 text-right">{fmtInt(r.downloads)}</td>
                  <td className="px-3 py-2 text-right">{fmtMoney(r.revenue)}</td>
                  <td className="px-3 py-2 text-right">{totalRev > 0 ? fmtPct(r.share) : '—'}</td>
                  <td className={cn('px-3 py-2 text-right', r.variation != null && r.variation > 0 && 'text-emerald-600', r.variation != null && r.variation < 0 && 'text-rose-600')}>
                    {!prevRows ? '—' : r.variation == null ? <span className="text-muted-foreground">0 avant</span> : `${r.variation > 0 ? '+' : ''}${Math.round(r.variation)} %`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="px-5 py-3 text-[11px] text-muted-foreground border-t border-border">Variation : téléchargements comparés à la période de comparaison choisie.</p>
      </DialogContent>
    </Dialog>
  );
}

export function ProductsCard({ products, view, caption }: {
  products: NonNullable<SalesData['byProduct']>; view: View; caption: string;
}) {
  if (view === 'skeleton') return <ListSkeleton title="Produits" />;
  const sold = products.filter((p) => p.revenue > 0 || p.paidUnits > 0).sort((a, b) => b.revenue - a.revenue);
  const total = sold.reduce((s, p) => s + Math.max(0, p.revenue), 0);
  const top = sold.slice(0, 8);
  return (
    <Panel view={view} className="p-5 h-full flex flex-col">
      <div>
        <h2 className="text-[15px] font-semibold tracking-tight inline-flex items-center gap-1.5">
          <Tag className="h-4 w-4 text-muted-foreground" /> Produits
          <HoverTip text="Tiré des rapports de ventes d'Apple, produit par produit. Les essais gratuits (0 €) ne comptent pas comme transactions. Montants en euros convertis au taux du jour (estimation)." align="start">
            <Info className="h-3.5 w-3.5 text-muted-foreground/50 cursor-help" aria-hidden />
          </HoverTip>
        </h2>
        <p className="text-[12px] text-muted-foreground mt-0.5">{caption}</p>
      </div>
      {top.length === 0 ? (
        <p className="mt-6 mb-2 text-[13px] text-muted-foreground">Aucun achat intégré ni abonnement payé sur la période.</p>
      ) : (
        <div className="mt-3 -mx-2 overflow-x-auto">
          <table className="w-full text-[13px] tabular-nums">
            <thead>
              <tr className="text-[11px] uppercase tracking-wide text-muted-foreground">
                <th className="px-2 py-1.5 text-left font-medium">Produit</th>
                <th className="px-2 py-1.5 text-left font-medium hidden sm:table-cell">Type</th>
                <th className="px-2 py-1.5 text-right font-medium">Transactions</th>
                <th className="px-2 py-1.5 text-right font-medium">Revenu</th>
                <th className="px-2 py-1.5 text-right font-medium">Part</th>
              </tr>
            </thead>
            <tbody>
              {top.map((p) => (
                <tr key={p.sku} className="border-t border-border/60">
                  <td className="px-2 py-2 min-w-0">
                    <span className="block truncate max-w-[220px]" title={p.title}>{p.title || p.sku}</span>
                    <span className="block text-[11px] text-muted-foreground truncate max-w-[220px]">{p.sku}</span>
                  </td>
                  <td className="px-2 py-2 text-muted-foreground hidden sm:table-cell">{productTypeLabel(p.type, `${p.sku} ${p.title}`)}</td>
                  <td className="px-2 py-2 text-right whitespace-nowrap">{fmtInt(p.paidUnits)}</td>
                  <td className="px-2 py-2 text-right font-medium whitespace-nowrap">{fmtMoney(p.revenue)}</td>
                  <td className="px-2 py-2 text-right text-muted-foreground whitespace-nowrap">{total > 0 ? fmtPct((p.revenue / total) * 100) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {sold.length > top.length && <p className="px-2 pt-2 text-[12px] text-muted-foreground">+ {sold.length - top.length} autres produits dans l&apos;export CSV</p>}
        </div>
      )}
    </Panel>
  );
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { id: T; label: string }[] }) {
  return (
    <div className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5 text-[12px]" role="tablist">
      {options.map((o) => (
        <button
          key={o.id} type="button" role="tab" aria-selected={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn('h-7 px-2.5 rounded-md transition-colors', value === o.id ? 'bg-card shadow-sm font-medium text-foreground' : 'text-muted-foreground hover:text-foreground')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function ListSkeleton({ title }: { title: string }) {
  return (
    <div className="rounded-xl border border-border bg-card card-pop p-5 h-full" aria-busy="true" aria-label={`Chargement : ${title}`}>
      <p className="text-[15px] font-semibold tracking-tight">{title}</p>
      <Bone className="mt-1.5 h-3 w-24" />
      <div className="mt-4 space-y-3.5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i}><div className="flex justify-between"><Bone className="h-3 w-32" /><Bone className="h-3 w-12" /></div><Bone className="mt-1.5 h-1.5 w-full" /></div>
        ))}
      </div>
    </div>
  );
}
