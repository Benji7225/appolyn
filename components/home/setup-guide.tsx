'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Circle, ChevronDown, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePref } from './use-source';

// « Bien démarrer », copié du guide de configuration de Shopify (shopify-help-home-1.png) :
// une carte repliable SOUS les chiffres, « 3 sur 8 étapes terminées » + barre, une seule
// étape ouverte à la fois avec son bouton, « Masquer le guide » (et le rouvrir), et la
// carte disparaît quand tout est fait. Repliée d'office quand l'app vend déjà.

export type SetupStep = {
  key: string; done: boolean; title: string; desc: string;
  cta: { label: string; href?: string; onClick?: () => void };
};

export function SetupGuide({ steps, collapsedByDefault }: { steps: SetupStep[]; collapsedByDefault: boolean }) {
  const [hidden, setHidden] = usePref<boolean>('guide-hidden', false);
  const [open, setOpen] = useState(!collapsedByDefault);
  useEffect(() => { setOpen(!collapsedByDefault); }, [collapsedByDefault]);
  const done = steps.filter((s) => s.done).length;
  const firstTodo = steps.find((s) => !s.done)?.key ?? null;
  const [active, setActive] = useState<string | null>(firstTodo);
  useEffect(() => { setActive(firstTodo); }, [firstTodo]);

  if (done === steps.length) return null;
  if (hidden) {
    return (
      <button onClick={() => setHidden(false)} className="text-[12px] text-muted-foreground hover:text-foreground hover:underline">
        Afficher le guide « Bien démarrer » ({done} sur {steps.length} étapes terminées)
      </button>
    );
  }
  return (
    <section className="rounded-xl border border-border/50 bg-card card-pop">
      <div className="flex items-start justify-between gap-3 p-4 md:p-5">
        <button className="text-left flex-1 min-w-0" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          <h2 className="text-sm font-medium">Bien démarrer avec Appolyn</h2>
          <p className="text-[12px] text-muted-foreground mt-0.5">Ce qu&apos;il reste à brancher pour que chaque chiffre de l&apos;Accueil soit réel. Ça se coche tout seul.</p>
          <div className="flex items-center gap-3 mt-3">
            <span className="text-[12px] text-muted-foreground tabular-nums shrink-0">{done} sur {steps.length} étapes terminées</span>
            <div className="h-1.5 rounded-full bg-accent overflow-hidden flex-1 max-w-[220px]">
              <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.max(4, Math.round((done / steps.length) * 100))}%` }} />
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
        <ol className="border-t border-border/50 p-2 md:p-3 space-y-0.5">
          {steps.map((s) => {
            const isOpen = active === s.key;
            return (
              <li key={s.key} className={cn('rounded-lg', isOpen && 'bg-accent/60')}>
                <button className="w-full flex items-center gap-3 px-3 py-2.5 text-left" onClick={() => setActive(isOpen ? null : s.key)}>
                  {s.done ? <CheckCircle2 className="h-5 w-5 text-primary shrink-0" /> : <Circle className="h-5 w-5 text-muted-foreground/50 shrink-0" />}
                  <span className={cn('text-sm flex-1', s.done ? 'text-muted-foreground line-through' : isOpen && 'font-medium')}>{s.title}</span>
                </button>
                {isOpen && (
                  <div className="pl-11 pr-3 pb-3 -mt-1">
                    <p className="text-[13px] text-muted-foreground leading-relaxed">{s.desc}</p>
                    {!s.done && (s.cta.href ? (
                      <Link href={s.cta.href} className="inline-flex items-center mt-2.5 h-8 px-3 rounded-md bg-primary text-primary-foreground text-[12px] font-medium hover:bg-primary/90">{s.cta.label}</Link>
                    ) : (
                      <button onClick={s.cta.onClick} className="inline-flex items-center mt-2.5 h-8 px-3 rounded-md bg-primary text-primary-foreground text-[12px] font-medium hover:bg-primary/90">{s.cta.label}</button>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
