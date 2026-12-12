'use client';

// En-tête et barre de filtres de la page Analytics.
// - Structure : Stripe « Your overview » (titre, puis une rangée de pastilles qui se
//   lit comme une phrase : `Date range | Last 7 days ▾`, `Daily ▾`,
//   `⊗ Compare | Previous period ▾`, actions à droite).
// - Sélecteur de dates : Stripe (préréglages à gauche, deux mois côte à côte, champs
//   Début / Fin, `Effacer` / `Appliquer`), préréglages et défaut à 28 j de RevenueCat.
// - Fraîcheur : horloge de RevenueCat, « Updated 3:28 PM » de Stripe.

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { fr } from 'date-fns/locale';
import type { DateRange } from 'react-day-picker';
import { Check, ChevronDown, CircleX, CirclePlus, Clock, Download } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import {
  type PeriodState, type Gran, type PresetId, PRESETS, COMPARES, GRAN_LABEL,
  allowedGrans, effectiveGran, presetLabel, yesterdayUtc, effectiveCompare,
} from './period';
import { fmtDay, fmtRange, fmtTime } from './format';
import { HoverTip } from './ui';

const pill = 'inline-flex items-center h-8 rounded-full border border-border bg-card text-[13px] shadow-[0_1px_1px_hsl(var(--foreground)/0.03)] transition-colors';
const pillBtn = 'inline-flex items-center gap-1.5 h-full px-3 rounded-full hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-50 disabled:pointer-events-none';
const pillSolo = `${pill} gap-1.5 px-3 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-50 disabled:pointer-events-none`;
const actionBtn = 'inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-border bg-card text-[13px] font-medium hover:bg-accent transition-colors disabled:opacity-40 disabled:pointer-events-none';

export function AnalyticsHeader({ dataThrough, fetchedAt }: { dataThrough: string | null; fetchedAt: number | null }) {
  return (
    <div className="flex items-end justify-between gap-3 flex-wrap mb-3">
      <h1 className="text-2xl font-semibold tracking-tight">Analytics</h1>
      {dataThrough && (
        <span className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground">
          Données Apple jusqu&apos;au {fmtDay(dataThrough)}
          <HoverTip
            align="end"
            text={`${fetchedAt ? `Mis à jour à ${fmtTime(fetchedAt)}. ` : ''}Apple publie les ventes du jour le lendemain, et les impressions avec 1 à 3 jours de retard.`}
          >
            <Clock className="h-3.5 w-3.5 cursor-help" aria-label="Fraîcheur des données" />
          </HoverTip>
        </span>
      )}
    </div>
  );
}

export function FilterBar({
  state, onChange, serverGran, period, onExport, canExport, customize,
}: {
  state: PeriodState;
  onChange: (s: PeriodState) => void;
  serverGran: Gran | null;
  period: { from: string; to: string } | null;
  onExport: () => void;
  canExport: boolean;
  customize: ReactNode;
}) {
  const cmp = effectiveCompare(state);
  const gran = serverGran ? effectiveGran(serverGran, state.par) : null;
  const allowed = serverGran ? allowedGrans(serverGran) : [];
  return (
    <div className="flex items-center justify-between gap-2 flex-wrap mb-5">
      <div className="flex items-center gap-2 flex-wrap">
        <PeriodPill state={state} onChange={onChange} period={period} />

        <DropdownMenu>
          <DropdownMenuTrigger asChild disabled={!gran}>
            <button type="button" className={cn(pillSolo, 'text-primary font-medium')}>
              {gran ? GRAN_LABEL[gran] : 'Par jour'} <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            {(['day', 'week', 'month'] as Gran[]).map((g) => {
              const ok = allowed.includes(g);
              return (
                <DropdownMenuItem
                  key={g}
                  disabled={!ok}
                  onSelect={() => onChange({ ...state, par: g === serverGran ? null : g })}
                  className="flex items-start justify-between gap-2"
                >
                  <span>
                    {GRAN_LABEL[g]}
                    {!ok && (
                      <span className="block text-[11px] text-muted-foreground">
                        {g === 'day' ? 'Jusqu’à 92 jours' : g === 'week' ? 'Entre 93 jours et 12 mois' : 'Au-delà de 12 mois, ou en regroupant des jours'}
                      </span>
                    )}
                  </span>
                  {g === gran && <Check className="h-4 w-4 text-primary mt-0.5" />}
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>

        {state.preset === 'debut' ? (
          <HoverTip text="Rien à comparer avant ta première vente : « Depuis le début » couvre déjà tout l'historique." align="start">
            <span className={cn(pill, 'px-3 gap-1.5 text-muted-foreground opacity-60')}>
              <CirclePlus className="h-3.5 w-3.5" /> Comparer
            </span>
          </HoverTip>
        ) : cmp === 'aucun' ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className={cn(pillSolo, 'text-muted-foreground')}>
                <CirclePlus className="h-3.5 w-3.5" /> Comparer
              </button>
            </DropdownMenuTrigger>
            <CompareMenu state={state} onChange={onChange} />
          </DropdownMenu>
        ) : (
          <div className={cn(pill, 'pl-1')}>
            <button
              type="button"
              aria-label="Retirer la comparaison"
              onClick={() => onChange({ ...state, compare: 'aucun' })}
              className="h-6 w-6 inline-flex items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-accent"
            >
              <CircleX className="h-3.5 w-3.5" />
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" className={cn(pillBtn, 'pl-1.5')}>
                  <span className="text-muted-foreground">Comparer</span>
                  <span className="h-3.5 w-px bg-border" aria-hidden />
                  <span className="text-primary font-medium">{COMPARES.find((c) => c.id === cmp)?.label}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-primary" />
                </button>
              </DropdownMenuTrigger>
              <CompareMenu state={state} onChange={onChange} />
            </DropdownMenu>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button type="button" onClick={onExport} disabled={!canExport} className={actionBtn} title="Exporter les chiffres de la période en CSV (Excel)">
          <Download className="h-3.5 w-3.5" /> Exporter
        </button>
        {customize}
      </div>
    </div>
  );
}

function CompareMenu({ state, onChange }: { state: PeriodState; onChange: (s: PeriodState) => void }) {
  return (
    <DropdownMenuContent align="start" className="w-60">
      {COMPARES.map((c) => (
        <DropdownMenuItem key={c.id} onSelect={() => onChange({ ...state, compare: c.id })} className="flex items-center justify-between">
          {c.label}
          {effectiveCompare(state) === c.id && <Check className="h-4 w-4 text-primary" />}
        </DropdownMenuItem>
      ))}
    </DropdownMenuContent>
  );
}

const toDate = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
const toIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function PeriodPill({ state, onChange, period }: { state: PeriodState; onChange: (s: PeriodState) => void; period: { from: string; to: string } | null }) {
  const [open, setOpen] = useState(false);
  const [range, setRange] = useState<DateRange | undefined>();
  const [narrow, setNarrow] = useState(false);
  const yesterday = useMemo(() => yesterdayUtc(), []);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 640px)');
    const f = () => setNarrow(mq.matches);
    f(); mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, []);

  // À l'ouverture, le calendrier montre la période affichée.
  useEffect(() => {
    if (!open) return;
    const f = state.preset === 'perso' ? state.du : period?.from;
    const t = state.preset === 'perso' ? state.au : period?.to;
    setRange(f && t ? { from: toDate(f), to: toDate(t) } : undefined);
  }, [open, state.preset, state.du, state.au, period?.from, period?.to]);

  const choose = (id: PresetId) => { onChange({ ...state, preset: id, du: '', au: '', par: null }); setOpen(false); };
  const apply = () => {
    if (!range?.from) return;
    const du = toIso(range.from), au = toIso(range.to ?? range.from);
    onChange({ ...state, preset: 'perso', du, au, par: null });
    setOpen(false);
  };
  const label = state.preset === 'perso' && state.du && state.au ? fmtRange(state.du, state.au) : presetLabel(state);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className={pillSolo} aria-label={`Période : ${label}`}>
          <span className="text-muted-foreground">Période</span>
          <span className="h-3.5 w-px bg-border" aria-hidden />
          <span className="text-primary font-medium">{label}</span>
          <ChevronDown className="h-3.5 w-3.5 text-primary" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={6} className="p-0 w-auto max-w-[calc(100vw-1.5rem)] rounded-xl">
        <div className="flex flex-col sm:flex-row">
          <ul className="p-2 sm:w-48 sm:border-r border-b sm:border-b-0 border-border grid grid-cols-2 sm:grid-cols-1 gap-0.5">
            {PRESETS.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => choose(p.id)}
                  className={cn(
                    'w-full text-left text-[13px] px-2.5 py-1.5 rounded-md hover:bg-accent',
                    state.preset === p.id && 'bg-primary/10 text-primary font-medium',
                  )}
                >
                  {p.label}
                </button>
              </li>
            ))}
          </ul>
          <div className="p-3">
            <div className="flex items-center gap-2 text-[12px] flex-wrap">
              <label className="inline-flex items-center gap-1.5">
                <span className="text-muted-foreground">Début</span>
                <input
                  type="date" max={yesterday}
                  value={range?.from ? toIso(range.from) : ''}
                  onChange={(e) => e.target.value && setRange((r) => ({ from: toDate(e.target.value), to: r?.to }))}
                  className="h-8 rounded-md border border-border bg-background px-2 text-[12px]"
                />
              </label>
              <label className="inline-flex items-center gap-1.5">
                <span className="text-muted-foreground">Fin</span>
                <input
                  type="date" max={yesterday}
                  value={range?.to ? toIso(range.to) : ''}
                  onChange={(e) => e.target.value && setRange((r) => ({ from: r?.from, to: toDate(e.target.value) }))}
                  className="h-8 rounded-md border border-border bg-background px-2 text-[12px]"
                />
              </label>
            </div>
            <Calendar
              mode="range"
              locale={fr}
              weekStartsOn={1}
              numberOfMonths={narrow ? 1 : 2}
              selected={range}
              onSelect={setRange}
              defaultMonth={range?.to ? new Date(range.to.getFullYear(), range.to.getMonth() - (narrow ? 0 : 1), 1) : undefined}
              disabled={{ after: toDate(yesterday) }}
              className="px-0 pb-0"
            />
            <div className="flex items-center justify-between gap-2 pt-3 mt-1 border-t border-border">
              <span className="text-[11px] text-muted-foreground">Données d&apos;Apple jusqu&apos;à hier</span>
              <div className="flex gap-2">
                <button type="button" onClick={() => setRange(undefined)} className="h-8 px-3 rounded-lg border border-border text-[13px] hover:bg-accent">Effacer</button>
                <button type="button" onClick={apply} disabled={!range?.from} className="h-8 px-3 rounded-lg bg-primary text-primary-foreground text-[13px] font-medium hover:brightness-110 disabled:opacity-40">Appliquer</button>
              </div>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
