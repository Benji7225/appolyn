'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronRight, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Segmented } from '@/components/marketing/kpi';

// « À faire », copié de la boîte de réception de Linear (linear-docs-inbox-img1.png) :
// une ligne par sujet, icône de priorité à gauche, une phrase qui dit quoi faire, la
// source en gris, onglets « Priorité » / « Autres ». Seulement des PROBLÈMES réels du
// moment ; la mise en place vit dans « Bien démarrer » (jamais les deux à la fois).

export type Todo = {
  key: string; icon: React.ElementType; title: string; meta: string; href: string;
  level: 'urgent' | 'high' | 'normal';
};

const LEVEL: Record<Todo['level'], { rank: number; cls: string; label: string }> = {
  urgent: { rank: 3, cls: 'text-rose-600 bg-rose-500/10', label: 'Urgent' },
  high: { rank: 2, cls: 'text-amber-600 bg-amber-500/10', label: 'Important' },
  normal: { rank: 1, cls: 'text-muted-foreground bg-muted', label: 'Normal' },
};

export function TodoList({ items, loading }: { items: Todo[]; loading: boolean }) {
  const sorted = items.slice().sort((a, b) => LEVEL[b.level].rank - LEVEL[a.level].rank);
  const prio = sorted.slice(0, 5);
  const rest = sorted.slice(5);
  const [tab, setTab] = useState<'prio' | 'rest'>('prio');
  const list = tab === 'prio' ? prio : rest;
  return (
    <section className="rounded-xl border border-border/50 bg-card card-pop p-4 md:p-5 min-w-0">
      <div className="flex items-center justify-between gap-3 mb-2">
        <h2 className="text-sm font-medium">À faire</h2>
        {rest.length > 0 && (
          <Segmented size="xs" value={tab} onChange={setTab} items={[
            { value: 'prio', label: `Priorité (${prio.length})` }, { value: 'rest', label: `Autres (${rest.length})` },
          ]} />
        )}
      </div>
      {items.length === 0 ? (
        loading ? (
          <div className="space-y-2" aria-busy="true" aria-label="Chargement">
            {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-9 rounded-md bg-muted/50 animate-pulse" />)}
          </div>
        ) : (
          <p className="text-[13px] text-muted-foreground inline-flex items-center gap-2 py-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Rien d&apos;urgent : aucun compte à reconnecter, aucun avis en attente, aucune publication en échec.
          </p>
        )
      ) : (
        <>
        <ul className="-mx-2">
          {list.map((t) => (
            <li key={t.key}>
              <Link href={t.href} className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-accent group min-w-0">
                <span className={cn('h-7 w-7 rounded-md inline-flex items-center justify-center shrink-0', LEVEL[t.level].cls)} title={LEVEL[t.level].label}>
                  <t.icon className="h-3.5 w-3.5" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-[13px] leading-snug">{t.title}</span>
                  <span className="block text-[11px] text-muted-foreground line-clamp-2 leading-snug">{t.meta}</span>
                </span>
                <ChevronRight className="h-4 w-4 text-muted-foreground/60 group-hover:text-foreground shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
        {loading && (
          <p className="flex items-center gap-2 px-0.5 pt-1.5 text-[11px] text-muted-foreground" aria-live="polite">
            <span className="h-1.5 w-1.5 rounded-full bg-primary/70 animate-pulse" />
            Vérification des autres sources en cours (comptes, ventes, avis)
          </p>
        )}
        </>
      )}
    </section>
  );
}
