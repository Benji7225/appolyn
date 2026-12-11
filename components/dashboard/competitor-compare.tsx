'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Check, Plus, RefreshCw, Star } from 'lucide-react';
import type { StorePage, StoreSimilar } from '@/lib/server/app-store-page';
import { updatesIn } from '@/lib/competitor-changes';
import { cn } from '@/lib/utils';

// « Toi face à tes concurrents » : ton app en première colonne, chaque concurrent à côté
// (tableau côte à côte d'AppTweak), plus la rangée « Concurrents proposés par l'App Store »
// (les apps « Vous aimerez peut-être aussi » de TA fiche, à suivre en un clic).

export type CompareColumn = {
  key: string; name: string; iconUrl: string | null; isSelf?: boolean;
  /** undefined = en cours de chargement, null = pas de fiche sur cette vitrine. */
  page: StorePage | null | undefined;
  newRatings30: { value: string; hint?: string } | null;
};

const fr = (n: number, d = 0) => n.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
function relDays(iso: string | null) {
  if (!iso || Number.isNaN(Date.parse(iso))) return '';
  const d = Math.round((Date.parse(new Date().toISOString().slice(0, 10)) - Date.parse(new Date(iso).toISOString().slice(0, 10))) / 86400000);
  return d <= 0 ? "aujourd'hui" : d === 1 ? 'hier' : `il y a ${d} j`;
}
const priceValue = (s: string) => {
  const m = s.replace(/\s/g, '').match(/(\d+(?:[.,]\d+)?)/);
  return m ? Number(m[1].replace(',', '.')) : NaN;
};
function iapRange(page: StorePage): string {
  if (!page.iaps.length) return 'Aucun';
  const sorted = [...page.iaps].filter((p) => !Number.isNaN(priceValue(p.price))).sort((a, b) => priceValue(a.price) - priceValue(b.price));
  if (!sorted.length) return `${page.iaps.length} offre${page.iaps.length > 1 ? 's' : ''}`;
  const lo = sorted[0].price, hi = sorted[sorted.length - 1].price;
  return `${lo === hi ? lo : `${lo} à ${hi}`} · ${page.iaps.length} offre${page.iaps.length > 1 ? 's' : ''}`;
}
function Count({ text, max }: { text: string; max: number }) {
  if (!text) return <span className="text-muted-foreground">Aucun</span>;
  return (
    <span className="block min-w-0">
      <span className="block truncate" title={text}>{text}</span>
      <span className={cn('text-[11px] tabular-nums', text.length > max ? 'text-rose-600' : text.length >= max - 5 ? 'text-emerald-600' : 'text-muted-foreground')}>
        {text.length}/{max} caractères
      </span>
    </span>
  );
}

type Row = { label: string; render: (c: CompareColumn, p: StorePage) => React.ReactNode };
const ROWS: Row[] = [
  { label: 'Note', render: (_c, p) => p.ratings && p.ratings.total > 0
    ? <span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />{fr(p.ratings.average, 1)} <span className="text-muted-foreground">· {fr(p.ratings.total)}</span></span>
    : <span className="text-muted-foreground">Pas assez de notes</span> },
  { label: 'Nouvelles notes sur 30 j', render: (c) => c.newRatings30
    ? <span className="block"><span className="tabular-nums">{c.newRatings30.value}</span>{c.newRatings30.hint && <span className="block text-[11px] text-muted-foreground">{c.newRatings30.hint}</span>}</span>
    : <span className="text-muted-foreground">Dès 2 relevés</span> },
  { label: 'Dernière version', render: (_c, p) => p.versions[0]
    ? <span className="block"><span className="tabular-nums">{p.versions[0].version}</span><span className="block text-[11px] text-muted-foreground">{relDays(p.versions[0].date)}</span></span>
    : <span className="text-muted-foreground">—</span> },
  { label: 'Mises à jour sur 90 j', render: (_c, p) => { const u = updatesIn(p.versions, 90); return <span className="tabular-nums font-medium">{u.count}{u.capped ? '+' : ''}</span>; } },
  { label: 'Prix', render: (_c, p) => p.isFree === true ? 'Gratuit' : p.priceFormatted ?? <span className="text-muted-foreground">—</span> },
  { label: 'Achats intégrés', render: (_c, p) => <span className="block truncate" title={p.iaps.map((x) => `${x.name} : ${x.price}`).join('\n')}>{iapRange(p)}</span> },
  { label: 'Titre', render: (_c, p) => <Count text={p.title} max={30} /> },
  { label: 'Sous-titre', render: (_c, p) => <Count text={p.subtitle} max={30} /> },
  { label: 'Captures iPhone', render: (_c, p) => <span className="tabular-nums">{p.screenshots.length}</span> },
  { label: 'Langues', render: (_c, p) => <span className="tabular-nums" title={p.languages.join(', ')}>{p.languages.length || '—'}</span> },
  { label: 'Taille', render: (_c, p) => p.size || <span className="text-muted-foreground">—</span> },
];

export function CompareTable({ columns, countryLabel }: { columns: CompareColumn[]; countryLabel: string }) {
  const colW = 190;
  return (
    <section className="rounded-xl border border-border/50 bg-card min-w-0">
      <div className="p-4 pb-3">
        <h2 className="text-sm font-semibold">Toi face à tes concurrents</h2>
        <p className="text-xs text-muted-foreground mt-0.5">Fiches App Store publiques, vitrine {countryLabel}. Ta colonne est surlignée.</p>
      </div>
      <div className="overflow-x-auto border-t border-border/40">
        <table className="w-full text-xs" style={{ minWidth: 170 + columns.length * colW }}>
          <thead>
            <tr className="border-b border-border/40">
              <th className="sticky left-0 z-10 bg-card w-[170px] text-left font-medium text-muted-foreground px-4 py-3" />
              {columns.map((c) => (
                <th key={c.key} className={cn('text-left font-medium px-3 py-3 align-top', c.isSelf && 'bg-primary/[0.06]')} style={{ width: colW }}>
                  <span className="flex items-center gap-2 min-w-0">
                    {c.iconUrl ? <Image src={c.iconUrl} alt="" width={28} height={28} className="rounded-lg shrink-0" unoptimized /> : <span className="h-7 w-7 rounded-lg bg-accent shrink-0" />}
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] text-foreground" title={c.name}>{c.name}</span>
                      {c.isSelf && <span className="block text-[10px] font-semibold uppercase tracking-wide text-primary">Ton app</span>}
                    </span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.label} className="border-b border-border/30 last:border-0">
                <th scope="row" className="sticky left-0 z-10 bg-card text-left align-top font-normal text-muted-foreground px-4 py-2.5 whitespace-nowrap">{r.label}</th>
                {columns.map((c) => (
                  <td key={c.key} className={cn('px-3 py-2.5 align-top max-w-0', c.isSelf && 'bg-primary/[0.06]')}>
                    {c.page === undefined ? <span className="block h-3.5 w-20 rounded bg-muted animate-pulse" />
                      : c.page === null ? <span className="text-muted-foreground">Absente de cette vitrine</span>
                      : r.render(c, c.page)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function SuggestedCompetitors({ items, loading, tracked, busyId, onAdd, countryLabel }: {
  items: StoreSimilar[]; loading: boolean; tracked: Set<string>; busyId: string | null;
  onAdd: (s: StoreSimilar) => void; countryLabel: string;
}) {
  // Sur téléphone, 4 propositions puis « Voir les autres » (la liste complète prenait tout l'écran).
  const [more, setMore] = useState(false);
  const MOBILE_MAX = 4;
  if (!loading && items.length === 0) return null;
  return (
    <section className="rounded-xl border border-border/50 bg-card p-4 min-w-0">
      <h2 className="text-sm font-semibold">Concurrents proposés par l&apos;App Store</h2>
      <p className="text-xs text-muted-foreground mt-0.5">Les apps « Vous aimerez peut-être aussi » de ta fiche ({countryLabel}). Un clic pour les suivre.</p>
      <div className="mt-3 grid gap-2 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {loading && items.length === 0
          ? Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-[60px] rounded-lg bg-muted/70 animate-pulse" />)
          : items.map((s, i) => {
            const isTracked = tracked.has(s.id);
            return (
              <div key={s.id} className={cn('items-center gap-2.5 rounded-lg border border-border/40 p-2.5 min-w-0', i >= MOBILE_MAX && !more ? 'hidden sm:flex' : 'flex')}>
                {s.iconUrl ? <Image src={s.iconUrl} alt="" width={40} height={40} className="rounded-xl shrink-0" unoptimized /> : <span className="h-10 w-10 rounded-xl bg-accent shrink-0" />}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium truncate" title={s.title}>{s.title}</p>
                  <p className="text-[11px] text-muted-foreground truncate" title={s.subtitle}>{s.subtitle || ' '}</p>
                  {s.rating != null && s.rating > 0 && (
                    <p className="text-[11px] text-muted-foreground inline-flex items-center gap-0.5"><Star className="h-3 w-3 fill-amber-400 text-amber-400" />{fr(s.rating, 1)}{s.ratingCount ? ` · ${fr(s.ratingCount)}` : ''}</p>
                  )}
                </div>
                {isTracked ? (
                  <span className="shrink-0 inline-flex items-center gap-1 text-[11px] text-emerald-600"><Check className="h-3.5 w-3.5" />Suivi</span>
                ) : (
                  <button onClick={() => onAdd(s)} disabled={!!busyId} aria-label={`Suivre ${s.title}`} title="Suivre ce concurrent"
                    className="shrink-0 h-8 w-8 rounded-lg border border-border/60 inline-flex items-center justify-center hover:bg-primary hover:text-primary-foreground hover:border-primary transition-colors disabled:opacity-40">
                    {busyId === s.id ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-4 w-4" />}
                  </button>
                )}
              </div>
            );
          })}
      </div>
      {items.length > MOBILE_MAX && (
        <button onClick={() => setMore((v) => !v)} className="sm:hidden mt-2 text-xs text-primary hover:underline">
          {more ? 'Réduire' : `Voir les ${items.length - MOBILE_MAX} autres`}
        </button>
      )}
    </section>
  );
}
