'use client';

// Entonnoir de conversion en barres.
// - Mise en scène : Mixpanel Funnels (une barre verticale par étape, la première à
//   100 %, la partie perdue en fantôme au-dessus de la partie convertie, étiquette %
//   + nombre sur chaque barre, axe 0-100 %, « OVERALL CONVERSION » en gros à gauche
//   avec sa définition en petit).
// - Honnêteté : RevenueCat (une cohorte trop jeune pour la fenêtre d'essai est
//   marquée incomplète : barre hachurée).
// - Définitions : Apple (conversion = téléchargements ÷ impressions).
// Couleurs : le code officiel des étapes d'Appolyn (lib/funnel).

import { Fragment } from 'react';
import { Filter, Info } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FUNNEL_COLOR, type FunnelStageKey } from '@/lib/funnel';
import { fmtInt, fmtPct } from './format';
import { Bone, HATCH, HoverTip, Panel } from './ui';
import type { View } from './use-analytics-data';

export type FunnelStep = {
  key: FunnelStageKey; label: string; value: number | null;
  /** Texte affiché à la place de la barre quand la valeur manque. */
  missing?: string;
  hint: string;
  hatched?: string | null;
};

const TRACK = 'h-[200px] sm:h-[220px]';

export function FunnelBars({ steps, caption, sources, view, warning }: {
  steps: FunnelStep[]; caption: string; sources: string; view: View; warning?: string | null;
}) {
  if (view === 'skeleton') return <FunnelSkeleton />;
  const first = steps[0]?.value ?? null;
  const last = steps[steps.length - 1]?.value ?? null;
  const overall = first != null && last != null && first > 0 ? (last / first) * 100 : null;
  const pctOf = (v: number | null) => (v != null && first != null && first > 0 ? (v / first) * 100 : null);

  return (
    <Panel view={view} className="p-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight inline-flex items-center gap-1.5">
            <Filter className="h-4 w-4 text-muted-foreground" /> Entonnoir de conversion
          </h2>
          <p className="text-[12px] text-muted-foreground mt-0.5">{caption}</p>
        </div>
      </div>
      {warning && <p className="mt-2 text-[12px] text-amber-700 dark:text-amber-400">{warning}</p>}

      <div className="mt-4 flex flex-col xl:flex-row gap-6">
        <div className="xl:w-52 shrink-0">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Conversion globale</p>
          <p className="mt-1 text-[32px] leading-9 font-semibold tracking-tight tabular-nums">{overall == null ? '—' : fmtPct(overall)}</p>
          <p className="mt-1 text-[12px] text-muted-foreground leading-snug">
            {overall == null
              ? 'Se calcule dès qu’Apple fournit les impressions de la période.'
              : 'des impressions de la période sont devenues des abonnés payants, sur la même période.'}
          </p>
        </div>

        <div className="flex-1 min-w-0 flex">
          {/* Axe 0-100 % (Mixpanel) */}
          <div className={cn('relative w-10 shrink-0 text-[10px] text-muted-foreground tabular-nums', TRACK)} aria-hidden>
            {[100, 75, 50, 25, 0].map((t) => (
              <span key={t} className="absolute right-1.5 -translate-y-1/2 whitespace-nowrap" style={{ top: `${100 - t}%` }}>{t} %</span>
            ))}
          </div>
          <div className="relative flex-1 min-w-0">
            <div className={cn('absolute inset-x-0 top-0 pointer-events-none', TRACK)} aria-hidden>
              {[0, 25, 50, 75, 100].map((t) => (
                <div key={t} className="absolute inset-x-0 border-t border-border/70" style={{ top: `${t}%` }} />
              ))}
            </div>
            <div className="relative grid items-start" style={{ gridTemplateColumns: steps.map((_, i) => (i === 0 ? 'minmax(0,1fr)' : 'auto minmax(0,1fr)')).join(' ') }}>
              {steps.map((s, i) => {
                const pct = pctOf(s.value);
                const prev = i > 0 ? steps[i - 1].value : null;
                const prevPct = i > 0 ? pctOf(prev) : null;
                const lost = s.value != null && prev != null ? prev - s.value : null;
                const dropPct = s.value != null && prev != null && prev > 0 ? ((prev - s.value) / prev) * 100 : null;
                const color = FUNNEL_COLOR[s.key];
                return (
                  <Fragment key={s.key}>
                    {i > 0 && (
                      <div className={cn('flex flex-col justify-end items-center pb-2 w-1 sm:w-[74px] sm:px-1 text-center', TRACK)}>
                        {dropPct != null && lost != null && dropPct > 0 && (
                          <>
                            <span className="hidden sm:block text-[11px] font-medium text-rose-600/90 tabular-nums">−{fmtPct(dropPct)}</span>
                            <span className="hidden sm:block text-[10px] text-muted-foreground tabular-nums leading-tight">{fmtInt(lost)} perdus</span>
                          </>
                        )}
                      </div>
                    )}
                    <div className="min-w-0 px-0.5 sm:px-1">
                      <div
                        className={cn('relative', TRACK)}
                        style={s.hatched ? { backgroundImage: HATCH } : undefined}
                      >
                        {s.value == null ? (
                          <div className="absolute inset-x-0 bottom-0 h-1/2 rounded-t-md border border-dashed border-border flex items-center justify-center p-1.5">
                            <span className="text-[10px] sm:text-[11px] text-muted-foreground text-center leading-tight">{s.missing ?? 'Indisponible'}</span>
                          </div>
                        ) : (
                          <>
                            {prevPct != null && (
                              <div className="absolute inset-x-0 bottom-0 rounded-t-md" style={{ height: `${prevPct}%`, background: `${color}1f` }} />
                            )}
                            <div
                              className="absolute inset-x-0 bottom-0 rounded-t-md"
                              style={{ height: pct != null && pct > 0 ? `max(${pct}%, 3px)` : '0px', background: color }}
                            />
                            <div
                              className="hidden sm:block absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md border border-border bg-card px-1.5 py-0.5 text-center shadow-sm"
                              style={{ bottom: `calc(${Math.min(pct ?? 0, 100)}% + 6px)`, ...(pct != null && pct > 82 ? { bottom: 'auto', top: '6px' } : {}) }}
                            >
                              <span className="block text-[11px] font-semibold tabular-nums leading-tight">{pct == null ? '—' : fmtPct(pct)}</span>
                              <span className="block text-[10px] text-muted-foreground tabular-nums leading-tight">{fmtInt(s.value)}</span>
                            </div>
                          </>
                        )}
                      </div>
                      {/* Libellé centré sous la barre ; plus large que la barre, il déborde
                          dans les colonnes d'écart (74 px), jamais sur le voisin. */}
                      <div className="mt-2 text-center">
                        <p className={cn('text-[12px] font-medium leading-tight flex items-center gap-1 whitespace-nowrap', i === steps.length - 1 ? 'justify-end' : 'justify-center')}>
                          <span className="text-muted-foreground tabular-nums">{i + 1}</span>
                          <span className="hidden sm:inline">{s.label}</span>
                          <span className="hidden sm:inline-flex shrink-0">
                            <HoverTip text={s.hatched ? `${s.hint} ${s.hatched}` : s.hint} side="top" align={i === steps.length - 1 ? 'end' : i === 0 ? 'start' : 'center'}>
                              <Info className="h-3 w-3 text-muted-foreground/50 cursor-help shrink-0" aria-hidden />
                            </HoverTip>
                          </span>
                        </p>
                      </div>
                    </div>
                  </Fragment>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      {/* Petit écran : les étapes en liste numérotée sous les barres (les libellés ne
          tiennent pas sous des barres de 40 px). Mixpanel numérote déjà ses étapes. */}
      <ol className="sm:hidden mt-4 divide-y divide-border/60 text-[12px]">
        {steps.map((s, i) => {
          const pct = pctOf(s.value);
          const prev = i > 0 ? steps[i - 1].value : null;
          const dropPct = s.value != null && prev != null && prev > 0 ? ((prev - s.value) / prev) * 100 : null;
          return (
            <li key={s.key} className="flex items-center gap-2 py-1.5">
              <span className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ background: FUNNEL_COLOR[s.key] }} aria-hidden />
              <span className="text-muted-foreground tabular-nums w-3">{i + 1}</span>
              <span className="font-medium truncate">{s.label}</span>
              <span className="ml-auto tabular-nums">{s.value == null ? '—' : fmtInt(s.value)}</span>
              <span className="w-14 text-right tabular-nums text-muted-foreground">{pct == null ? '' : fmtPct(pct)}</span>
              <span className="w-14 text-right tabular-nums text-rose-600/90">{dropPct != null && dropPct > 0 ? `−${fmtPct(dropPct)}` : ''}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-4 pt-3 border-t border-border/60 text-[11px] text-muted-foreground leading-relaxed">{sources}</p>
    </Panel>
  );
}

function FunnelSkeleton() {
  return (
    <div className="rounded-xl border border-border bg-card card-pop p-5" aria-busy="true" aria-label="Chargement de l'entonnoir">
      <Bone className="h-4 w-44" />
      <Bone className="mt-2 h-3 w-72" />
      <div className="mt-4 flex flex-col xl:flex-row gap-6">
        <div className="xl:w-52"><Bone className="h-3 w-28" /><Bone className="mt-2 h-8 w-24" /><Bone className="mt-2 h-3 w-40" /></div>
        <div className={cn('flex-1 flex items-end gap-6 pl-9', TRACK)}>
          {[100, 40, 18, 8, 4].map((h, i) => <div key={i} className="flex-1 rounded-t-md bg-muted animate-pulse" style={{ height: `${h}%` }} />)}
        </div>
      </div>
    </div>
  );
}
