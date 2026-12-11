'use client';

// Calendrier fiscal d'Apple, exercice par exercice.
// Copié d'Appfigures (« Apple's Payout Calendar 2026-2027 ») : 4 bandeaux de trimestre avec
// « REAL DATES: SEP 27 - JAN 2 » à droite, 3 mini-calendriers par trimestre (semaines du dimanche
// au samedi), jours de virement entourés et bulle « For Oct '26 » qui dit quel mois fiscal est
// payé, puis les explications « How to use this calendar ». Navigation ‹ › d'un exercice à
// l'autre copiée du sélecteur de mois fiscal d'Apple (« ‹ January, 2018 › », « View Fiscal Calendar »).

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { fiscalYears, monthsOfFiscalYear, payDays, weeksOf, type FiscalMonth } from '@/lib/fiscal-calendar';
import { capitalize, dayShort } from '@/components/finance/format';

const WEEKDAYS = ['Di', 'Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa'];
const QUARTERS = ['1er trimestre', '2e trimestre', '3e trimestre', '4e trimestre'];

function MiniMonth({ m, pays, highlightKey }: { m: FiscalMonth; pays: Map<string, FiscalMonth>; highlightKey?: string }) {
  const weeks = weeksOf(m);
  return (
    <div className={cn('rounded-lg border bg-card p-3', highlightKey === m.key ? 'border-primary/50 ring-1 ring-primary/20' : 'border-border/50')}>
      <p className="text-sm font-medium mb-2">{capitalize(m.label)}</p>
      <div className="grid grid-cols-7 text-center text-[10px] text-muted-foreground mb-1">
        {WEEKDAYS.map((d) => <span key={d}>{d}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-y-1.5 text-center text-xs tabular-nums">
        {weeks.flat().map((day) => {
          const paid = pays.get(day);
          const n = Number(day.slice(8));
          return (
            <span key={day} className="relative flex h-8 items-center justify-center">
              {paid ? (
                <>
                  <span className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 z-10 whitespace-nowrap rounded-full bg-foreground px-1.5 py-px text-[9px] font-medium leading-tight text-background">
                    Pour {paid.shortLabel}
                  </span>
                  <span
                    className="mt-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground font-semibold"
                    title={`Virement d'Apple pour le mois fiscal de ${paid.label}${paid.estimated ? ' (estimé)' : ''}`}
                  >
                    {n}
                  </span>
                </>
              ) : (
                <span className="mt-1.5">{n}</span>
              )}
            </span>
          );
        })}
      </div>
    </div>
  );
}

export function FiscalCalendarDialog({
  open, onOpenChange, today, highlightKey,
}: { open: boolean; onOpenChange: (v: boolean) => void; today: string; highlightKey?: string }) {
  const years = useMemo(() => fiscalYears(), []);
  const pays = useMemo(() => payDays(), []);
  const current = years.find((fy) => monthsOfFiscalYear(fy).some((m) => m.start <= today && today <= m.end)) ?? years[years.length - 1];
  const [fy, setFy] = useState(current);
  const idx = years.indexOf(fy);
  const months = monthsOfFiscalYear(fy);
  const estimated = months.some((m) => m.estimated);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[min(72rem,calc(100vw-1.5rem))] max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>Calendrier fiscal d&apos;Apple</DialogTitle>
          <DialogDescription>Les jours entourés sont les jours où Apple doit virer ; la bulle dit pour quel mois fiscal.</DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => setFy(years[idx - 1])} disabled={idx <= 0}
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-border/40 bg-card text-muted-foreground hover:text-foreground disabled:opacity-40"
            aria-label="Exercice précédent"
          ><ChevronLeft className="h-4 w-4" /></button>
          <span className="text-sm font-medium min-w-[11rem] text-center">
            Exercice {fy - 1}-{fy}
            {estimated && <span className="ml-2 text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600">Estimé</span>}
          </span>
          <button
            onClick={() => setFy(years[idx + 1])} disabled={idx >= years.length - 1}
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-border/40 bg-card text-muted-foreground hover:text-foreground disabled:opacity-40"
            aria-label="Exercice suivant"
          ><ChevronRight className="h-4 w-4" /></button>
        </div>

        <div className="space-y-3">
          {[1, 2, 3, 4].map((q) => {
            const qm = months.filter((m) => m.quarter === q);
            if (qm.length === 0) return null;
            return (
              <div key={q} className="rounded-xl bg-muted/40 p-3">
                <div className="flex items-center justify-between gap-2 mb-2 px-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wide">{QUARTERS[q - 1]}</span>
                  <span className="text-[11px] uppercase tracking-wide text-muted-foreground">
                    Dates réelles : {dayShort(qm[0].start)} → {dayShort(qm[qm.length - 1].end)}
                  </span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {qm.map((m) => <MiniMonth key={m.key} m={m} pays={pays} highlightKey={highlightKey} />)}
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid gap-3 sm:grid-cols-3 text-xs text-muted-foreground">
          <p><span className="block font-medium text-foreground mb-0.5">Tu n&apos;es pas payé tout de suite</span>Apple vire environ 33 jours après la fin de chaque mois fiscal.</p>
          <p><span className="block font-medium text-foreground mb-0.5">Un calendrier à part</span>Chaque mois fiscal va du dimanche au samedi et dure 4 ou 5 semaines. L&apos;exercice 2026-2027 a une semaine de plus au 1er trimestre.</p>
          <p><span className="block font-medium text-foreground mb-0.5">Sources</span>Dates publiées par Appfigures, RevenueCat et Adapty ; le calendrier officiel n&apos;est visible que dans App Store Connect.{estimated ? ' Cet exercice n’est pas encore publié : dates estimées.' : ''}</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
