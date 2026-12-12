'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { createPortal } from 'react-dom';
import { CheckCircle2, CircleDashed, ChevronDown, X, Loader2, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';

// « Bien démarrer », copié de Shopify (autopilote/specs/creer-app.md § 2.4) :
// - la carte du guide de configuration (shopify-help-home-1.png, Setup guide Winter '23) :
//   titre, sous-titre, « 2 sur 7 étapes terminées » + barre sur toute la largeur, « Masquer
//   le guide » (X) et chevron pour replier ; la carte disparaît quand tout est fait ;
// - les sections en capitales, repliables (Winter '23 : « SET UP YOUR STORE »…) ;
// - une seule étape ouverte, cercle pointillé tant qu'elle n'est pas faite, coche pleine
//   ensuite ; dans l'étape ouverte : texte, bouton principal, bouton secondaire, et à droite
//   la donnée réelle de l'étape à la place de l'illustration (composition shopify.dev) ;
// - « Masquer cette étape » (shopify.dev : « make it dismissible »), « Réafficher » en bas ;
// - le toast à la fin d'une étape (shopify.dev : « Step 1 completed! ») ;
// - mémorisé dans le navigateur, par app (shopify.dev : « use local storage »).

export type SetupStep = {
  key: string; done: boolean; title: string; desc: string;
  cta: { label: string; href?: string; onClick?: () => void; busy?: boolean };
  /** Clé de section (voir `sections`). */
  section?: string;
  secondary?: { label: string; href?: string; onClick?: () => void };
  /** La donnée réelle de l'étape, à droite du texte (l'illustration de Shopify). */
  aside?: React.ReactNode;
  /** false : l'étape ne peut pas être masquée. */
  skippable?: boolean;
};

const KEY = (scope: string, k: string) => `appolyn:setup:${scope}:${k}`;

/** Préférence locale qui suit le changement d'app (revient à la valeur par défaut si rien n'est gardé). */
function useScoped<T>(scope: string, k: string, initial: T): [T, (v: T) => void, boolean] {
  const [state, setState] = useState<{ scope: string; v: T; ready: boolean }>({ scope: '', v: initial, ready: false });
  const init = useRef(initial);
  useEffect(() => {
    let v = init.current;
    try { const raw = localStorage.getItem(KEY(scope, k)); if (raw != null) v = JSON.parse(raw) as T; } catch { /* défaut */ }
    setState({ scope, v, ready: true });
  }, [scope, k]);
  const set = useCallback((v: T) => {
    setState({ scope, v, ready: true });
    try { localStorage.setItem(KEY(scope, k), JSON.stringify(v)); } catch { /* ignore */ }
  }, [scope, k]);
  const ready = state.ready && state.scope === scope;
  return [ready ? state.v : initial, set, ready];
}

export function SetupGuide({
  steps, collapsedByDefault, sections, scope = 'all',
  title = 'Bien démarrer avec Appolyn',
  subtitle = 'Ce qu\'il reste à brancher pour que chaque chiffre de l\'Accueil soit réel. Ça se coche tout seul.',
}: {
  steps: SetupStep[];
  collapsedByDefault: boolean;
  sections?: { key: string; label: string }[];
  scope?: string;
  title?: string;
  subtitle?: string;
}) {
  const [hidden, setHidden] = useScoped<boolean>(scope, 'hidden', false);
  const [skipped, setSkipped] = useScoped<string[]>(scope, 'skipped', []);
  const [seenDone, setSeenDone, seenReady] = useScoped<string[] | null>(scope, 'done', null);
  const [open, setOpen] = useState(!collapsedByDefault);
  useEffect(() => { setOpen(!collapsedByDefault); }, [collapsedByDefault]);

  const visible = useMemo(() => steps.filter((s) => s.done || !skipped.includes(s.key)), [steps, skipped]);
  const hiddenSteps = steps.filter((s) => !s.done && skipped.includes(s.key));
  const done = visible.filter((s) => s.done).length;
  const firstTodo = visible.find((s) => !s.done)?.key ?? null;
  const [active, setActive] = useState<string | null>(firstTodo);
  useEffect(() => { setActive(firstTodo); }, [firstTodo]);

  // Sections : celle qui contient l'étape à faire est ouverte, les autres repliées (Winter '23).
  const groups = useMemo(() => {
    if (!sections?.length) return [{ key: '', label: '', steps: visible }];
    return sections.map((sec) => ({ ...sec, steps: visible.filter((s) => s.section === sec.key) })).filter((g) => g.steps.length);
  }, [sections, visible]);
  const firstTodoSection = visible.find((s) => !s.done)?.section ?? '';
  const [openSections, setOpenSections] = useState<string[]>([]);
  useEffect(() => { setOpenSections(firstTodoSection ? [firstTodoSection] : []); }, [firstTodoSection, scope]);

  // L'étape ouverte vient d'être faite : la suivante s'ouvre d'elle-même (Shopify), sans forcer
  // une étape faite que l'on rouvre pour la relire.
  const order = groups.flatMap((g) => g.steps);
  const prevDone = useRef<string[] | null>(null);
  const doneNow = steps.filter((s) => s.done).map((s) => s.key);
  useEffect(() => {
    const before = prevDone.current;
    prevDone.current = doneNow;
    if (!before || !active || before.includes(active) || !doneNow.includes(active)) return;
    const i = order.findIndex((s) => s.key === active);
    const next = [...order.slice(i + 1), ...order.slice(0, Math.max(0, i))].find((s) => !s.done);
    if (!next) return;
    setActive(next.key);
    if (next.section) setOpenSections((o) => (o.includes(next.section!) ? o : [...o, next.section!]));
  }, [doneNow.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  // Toast « Étape terminée » : une étape passée à « faite » depuis la dernière visite de cette app.
  const [toast, setToast] = useState<string | null>(null);
  const doneKeys = steps.filter((s) => s.done).map((s) => s.key).sort().join(',');
  useEffect(() => {
    if (!seenReady) return;
    const now = doneKeys ? doneKeys.split(',') : [];
    if (seenDone == null) { setSeenDone(now); return; }
    const fresh = steps.filter((s) => s.done && !seenDone.includes(s.key));
    if (fresh.length) setToast(fresh.length === 1 ? `Étape terminée : ${fresh[0].title}` : `${fresh.length} étapes terminées`);
    if (now.join(',') !== [...seenDone].sort().join(',')) setSeenDone(now);
  }, [doneKeys, seenReady]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const toastEl = toast && typeof document !== 'undefined' ? createPortal(
    <div role="status" aria-live="polite" className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] flex items-center gap-2.5 rounded-xl bg-foreground text-background px-4 py-2.5 text-[13px] shadow-lg">
      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
      <span className="min-w-0 truncate">{toast}</span>
      <button onClick={() => setToast(null)} aria-label="Fermer" className="shrink-0 opacity-70 hover:opacity-100"><X className="h-3.5 w-3.5" /></button>
    </div>,
    document.body,
  ) : null;

  if (done === visible.length) {
    if (!hiddenSteps.length) return toastEl;
    return (
      <>
        <button onClick={() => setSkipped([])} className="text-[12px] text-muted-foreground hover:text-foreground hover:underline">
          Bien démarrer : {hiddenSteps.length} étape{hiddenSteps.length > 1 ? 's' : ''} masquée{hiddenSteps.length > 1 ? 's' : ''}. Réafficher
        </button>
        {toastEl}
      </>
    );
  }
  if (hidden) {
    return (
      <>
        <button onClick={() => setHidden(false)} className="text-[12px] text-muted-foreground hover:text-foreground hover:underline">
          Afficher le guide « Bien démarrer » ({done} sur {visible.length} étapes terminées)
        </button>
        {toastEl}
      </>
    );
  }

  const pct = Math.max(3, Math.round((done / visible.length) * 100));
  const renderStep = (s: SetupStep) => {
    const isOpen = active === s.key;
    const Icon = s.done ? CheckCircle2 : CircleDashed;
    return (
      <li key={s.key} className={cn('rounded-lg', isOpen && 'bg-accent/50')}>
        <button className="w-full flex items-center gap-3 px-3 py-2.5 text-left" onClick={() => setActive(isOpen ? null : s.key)} aria-expanded={isOpen}>
          <Icon className={cn('h-5 w-5 shrink-0', s.done ? 'text-primary' : 'text-muted-foreground/60')} />
          <span className={cn('text-sm flex-1 min-w-0', s.done && 'text-muted-foreground', isOpen && !s.done && 'font-medium')}>{s.title}</span>
        </button>
        {isOpen && (
          <div className="pl-11 pr-3 pb-3.5 -mt-1 grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-start">
            <div className="min-w-0">
              <p className="text-[13px] text-muted-foreground leading-relaxed">{s.desc}</p>
              {!s.done && (
                <div className="flex flex-wrap items-center gap-2 mt-3">
                  {s.cta.href ? (
                    <Link href={s.cta.href} className="inline-flex items-center h-8 px-3 rounded-md bg-primary text-primary-foreground text-[12px] font-medium hover:bg-primary/90">{s.cta.label}</Link>
                  ) : (
                    <button onClick={s.cta.onClick} disabled={s.cta.busy} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-primary text-primary-foreground text-[12px] font-medium hover:bg-primary/90 disabled:opacity-60">
                      {s.cta.busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}{s.cta.label}
                    </button>
                  )}
                  {s.secondary && (s.secondary.href ? (
                    <Link href={s.secondary.href} className="inline-flex items-center h-8 px-3 rounded-md border border-border bg-card text-[12px] font-medium hover:bg-accent">{s.secondary.label}</Link>
                  ) : (
                    <button onClick={s.secondary.onClick} className="inline-flex items-center h-8 px-3 rounded-md border border-border bg-card text-[12px] font-medium hover:bg-accent">{s.secondary.label}</button>
                  ))}
                  {s.skippable !== false && (
                    <button onClick={() => {
                      setSkipped([...skipped.filter((k) => k !== s.key), s.key]);
                      const i = order.findIndex((x) => x.key === s.key);
                      const next = [...order.slice(i + 1), ...order.slice(0, Math.max(0, i))].find((x) => !x.done && x.key !== s.key);
                      setActive(next?.key ?? null);
                      if (next?.section) setOpenSections((o) => (o.includes(next.section!) ? o : [...o, next.section!]));
                    }}
                      className="inline-flex items-center gap-1 h-8 px-2 rounded-md text-[12px] text-muted-foreground hover:text-foreground hover:bg-accent">
                      <EyeOff className="h-3.5 w-3.5" /> Masquer cette étape
                    </button>
                  )}
                </div>
              )}
            </div>
            {s.aside && <div className="min-w-0 md:w-[260px]">{s.aside}</div>}
          </div>
        )}
      </li>
    );
  };

  return (
    <section className="rounded-xl border border-border/50 bg-card card-pop overflow-hidden">
      <div className="flex items-start justify-between gap-3 p-4 md:p-5">
        <button className="text-left flex-1 min-w-0" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          <h2 className="text-sm font-medium">{title}</h2>
          <p className="text-[12px] text-muted-foreground mt-0.5">{subtitle}</p>
          <div className="flex items-center gap-3 mt-3">
            <span className="text-[12px] text-muted-foreground tabular-nums shrink-0">{done} sur {visible.length} étapes terminées</span>
            <div className="h-1.5 rounded-full bg-accent overflow-hidden flex-1" role="progressbar" aria-valuemin={0} aria-valuemax={visible.length} aria-valuenow={done} aria-label="Avancement">
              <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${pct}%` }} />
            </div>
          </div>
        </button>
        <div className="flex items-center gap-1 shrink-0">
          <button onClick={() => setHidden(true)} className="h-8 px-2 rounded-md text-[12px] text-muted-foreground hover:bg-accent inline-flex items-center gap-1" title="Masquer le guide">
            <X className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Masquer le guide</span>
          </button>
          <button onClick={() => setOpen((o) => !o)} className="h-8 w-8 rounded-md hover:bg-accent inline-flex items-center justify-center" aria-label={open ? 'Replier' : 'Déplier'}>
            <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
          </button>
        </div>
      </div>
      {open && (
        <div className="border-t border-border/50">
          {groups.map((g) => {
            if (!g.key) return <ol key="all" className="p-2 md:p-3 space-y-0.5">{g.steps.map(renderStep)}</ol>;
            const isOpen = openSections.includes(g.key);
            const gDone = g.steps.filter((s) => s.done).length;
            return (
              <div key={g.key} className="border-b border-border/50 last:border-b-0">
                <button onClick={() => setOpenSections(isOpen ? openSections.filter((k) => k !== g.key) : [...openSections, g.key])}
                  aria-expanded={isOpen}
                  className="w-full flex items-center gap-2 px-4 md:px-5 py-3 bg-accent/30 hover:bg-accent/50 text-left">
                  <span className="text-[11px] font-semibold uppercase tracking-wider flex-1">{g.label}</span>
                  {gDone === g.steps.length
                    ? <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400"><CheckCircle2 className="h-3.5 w-3.5" />Terminé</span>
                    : <span className="text-[11px] text-muted-foreground tabular-nums">{gDone} sur {g.steps.length}</span>}
                  <ChevronDown className={cn('h-4 w-4 text-muted-foreground transition-transform', isOpen && 'rotate-180')} />
                </button>
                {isOpen && <ol className="p-2 md:p-3 space-y-0.5">{g.steps.map(renderStep)}</ol>}
              </div>
            );
          })}
          {hiddenSteps.length > 0 && (
            <div className="px-4 md:px-5 py-2.5 border-t border-border/50 text-[12px] text-muted-foreground">
              {hiddenSteps.length} étape{hiddenSteps.length > 1 ? 's' : ''} masquée{hiddenSteps.length > 1 ? 's' : ''} ({hiddenSteps.map((s) => s.title).join(', ')}).{' '}
              <button onClick={() => setSkipped([])} className="text-primary hover:underline">Réafficher</button>
            </div>
          )}
        </div>
      )}
      {toastEl}
    </section>
  );
}
