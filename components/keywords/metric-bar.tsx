'use client';

// Cellules du tableau des mots-clés, à la Astro : un nombre + une mini-barre dont la
// couleur suit des bandes reprises des concurrents (pas inventées) :
//  - estimation : bandes d'ASO.dev (0-5, 6-19, 20-59, 60-84, 85-100) ;
//  - difficulté : bandes d'Appfigures (0-9, 10-19, 20-59, 60-84, 85-100), rouge dès 75 (Astro).
import { popularityBand, difficultyBand, ESTIMATE_NOTE, RANK_SOURCE_NOTE } from '@/lib/aso';
import { counterTone } from './engine';

const POP_COLOR: Record<string, string> = {
  muted: 'bg-muted-foreground/30', low: 'bg-rose-400', mid: 'bg-amber-400', high: 'bg-emerald-500', top: 'bg-emerald-600',
};
const DIFF_COLOR: Record<string, string> = {
  top: 'bg-emerald-500', high: 'bg-emerald-400', mid: 'bg-amber-400', low: 'bg-orange-500',
};

export function MetricBar({ value, kind, loading, title }: { value?: number | null; kind: 'estimate' | 'difficulty'; loading?: boolean; title?: string }) {
  if (value == null) {
    return loading
      ? <div className="flex items-center gap-2" aria-busy="true"><span className="h-3.5 w-6 rounded bg-muted animate-pulse" /><span className="h-1.5 w-12 rounded-full bg-muted animate-pulse" /></div>
      : <span className="text-[11px] text-muted-foreground" title="Pas encore relevé">pas relevé</span>;
  }
  const v = Math.max(0, Math.min(100, Math.round(value)));
  let color: string; let band: string;
  if (kind === 'estimate') { const b = popularityBand(v); color = POP_COLOR[b.tone]; band = b.label; }
  else { const b = difficultyBand(v); color = b.red ? 'bg-rose-500' : DIFF_COLOR[b.tone]; band = b.label; }
  return (
    <div className="flex items-center gap-2 min-w-0" title={title ?? `${kind === 'estimate' ? 'Estimation' : 'Difficulté'} ${v}/100 · ${band}`}>
      <span className="w-6 text-right text-[13px] font-semibold tabular-nums">{v}</span>
      <span className="relative h-1.5 w-12 rounded-full bg-muted overflow-hidden shrink-0">
        <span className={`absolute inset-y-0 left-0 rounded-full ${color}`} style={{ width: `${Math.max(4, v)}%` }} />
      </span>
    </div>
  );
}

/** Badge gris « estimé » : la colonne n'est PAS la popularité Apple. */
export function EstimateBadge() {
  return (
    <span className="inline-flex items-center rounded px-1 py-px text-[9px] font-medium normal-case tracking-normal bg-muted text-muted-foreground" title={ESTIMATE_NOTE}>
      estimé
    </span>
  );
}

/** Rang : « #3 », « Non classé » (gris, App Radar) ou « Pas relevé » (pointillés, Astro). */
export function RankCell({ rank, measured, loading, delta, depth = 200, error }: { rank: number | null | undefined; measured: boolean; loading?: boolean; delta?: number | null; depth?: number; error?: string }) {
  if (!measured) {
    if (loading) return <span className="h-3.5 w-10 rounded bg-muted animate-pulse inline-block" aria-busy="true" />;
    return (
      <span className="inline-flex items-center whitespace-nowrap rounded-md border border-dashed border-muted-foreground/40 px-1.5 py-0.5 text-[11px] text-muted-foreground" title={error ?? 'Ce mot n’a pas encore été relevé.'}>
        Pas relevé
      </span>
    );
  }
  if (rank == null) {
    return <span className="inline-flex items-center whitespace-nowrap rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground" title={`Relevé fait : ton app n’est pas dans les ${depth} premiers résultats. ${RANK_SOURCE_NOTE}`}>Non classé</span>;
  }
  const tone = rank <= 10 ? 'text-emerald-600' : rank <= 50 ? 'text-amber-600' : 'text-foreground';
  return (
    <span className="inline-flex items-center gap-1.5" title={RANK_SOURCE_NOTE}>
      <span className={`text-[13px] font-semibold tabular-nums ${tone}`}>#{rank}</span>
      {delta != null && delta !== 0 && (
        <span className={`text-[11px] font-medium tabular-nums ${delta > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{delta > 0 ? `▲${delta}` : `▼${-delta}`}</span>
      )}
    </span>
  );
}

const FIELD_STYLE: Record<'T' | 'S' | 'K', { cls: string; label: string }> = {
  T: { cls: 'bg-teal-500/20 text-teal-700 dark:text-teal-300', label: 'dans le titre' },
  S: { cls: 'bg-violet-500/20 text-violet-700 dark:text-violet-300', label: 'dans le sous-titre' },
  K: { cls: 'bg-pink-500/20 text-pink-700 dark:text-pink-300', label: 'dans le champ mots-clés' },
};

/** Badges T / S / K : le mot est déjà dans le titre, le sous-titre ou le champ mots-clés en ligne. */
export function FieldBadges({ fields }: { fields: ('T' | 'S' | 'K')[] }) {
  if (!fields.length) return null;
  return (
    <span className="inline-flex items-center gap-0.5 shrink-0">
      {fields.map((f) => (
        <span key={f} className={`inline-flex h-[18px] w-[18px] items-center justify-center rounded text-[10px] font-bold ${FIELD_STYLE[f].cls}`} title={`Déjà ${FIELD_STYLE[f].label} de ta fiche en ligne`}>{f}</span>
      ))}
    </span>
  );
}

/** Note « Rec » de 1 à 4 barres (AppTweak). 0 = jamais recommandé. */
export function RecBars({ bars, reason }: { bars: number; reason: string }) {
  return (
    <span className="inline-flex items-end gap-0.5 h-3.5" title={`Recommandation ${bars}/4 : ${reason}`}>
      {[1, 2, 3, 4].map((i) => (
        <span key={i} className={`w-1 rounded-sm ${i <= bars ? (bars >= 3 ? 'bg-emerald-500' : bars === 2 ? 'bg-amber-400' : 'bg-muted-foreground/50') : 'bg-muted'}`} style={{ height: `${4 + i * 2.5}px` }} />
      ))}
    </span>
  );
}

/** Compteur de caractères coloré : vert ≥ 90 %, ambre, rouge sous 50 % ou au-delà de la limite. */
export function CharCounter({ len, max, extra }: { len: number; max: number; extra?: string }) {
  const tone = counterTone(len, max);
  const cls = tone === 'green' ? 'text-emerald-600' : tone === 'amber' ? 'text-amber-600' : 'text-rose-600';
  const bar = tone === 'green' ? 'bg-emerald-500' : tone === 'amber' ? 'bg-amber-400' : 'bg-rose-500';
  return (
    <span className="inline-flex items-center gap-2 text-[11px] tabular-nums">
      <span className="relative h-1 w-14 rounded-full bg-muted overflow-hidden">
        <span className={`absolute inset-y-0 left-0 ${bar}`} style={{ width: `${Math.min(100, (len / max) * 100)}%` }} />
      </span>
      <span className={`font-medium ${cls}`}>{len}/{max}</span>
      {extra && <span className="text-muted-foreground">{extra}</span>}
    </span>
  );
}
