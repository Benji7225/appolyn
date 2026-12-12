'use client';

// « Personnaliser » : Stripe (boutons `Add` / `Edit` du tableau de bord, puis `Apply`).
// On choisit ses cartes et ses blocs dans le catalogue ; une carte cachée reste cachée
// (fin du bug qui faisait ressortir 12 tuiles en double en bas de page).

import { useEffect, useState } from 'react';
import { Settings2 } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Checkbox } from '@/components/ui/checkbox';

const KEY = 'appolyn.analytics.layout.v2';

export type Layout = { cards: string[]; blocks: string[] };

export function useLayout(defaults: Layout, known: { cards: string[]; blocks: string[] }) {
  const [layout, setLayout] = useState<Layout>(defaults);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return;
      const v = JSON.parse(raw) as Layout;
      // On garde l'ordre du catalogue et on oublie ce qui n'existe plus ; rien n'est
      // ajouté d'office : ce que la personne a caché reste caché.
      setLayout({
        cards: known.cards.filter((c) => v.cards?.includes(c)),
        blocks: known.blocks.filter((b) => v.blocks?.includes(b)),
      });
    } catch { /* ignore */ }
    // Anciennes clés de la grille à tuiles (bug des tuiles en double) : plus lues.
    try { localStorage.removeItem('analytics:layout'); localStorage.removeItem('analytics:hidden'); } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const save = (l: Layout) => {
    setLayout(l);
    try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { /* ignore */ }
  };
  return [layout, save] as const;
}

export function CustomizeButton({
  layout, onApply, defaults, cards, blocks,
}: {
  layout: Layout; onApply: (l: Layout) => void; defaults: Layout;
  cards: { id: string; label: string; group: string }[];
  blocks: { id: string; label: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Layout>(layout);
  useEffect(() => { if (open) setDraft(layout); }, [open, layout]);
  const toggle = (kind: 'cards' | 'blocks', id: string) =>
    setDraft((d) => ({ ...d, [kind]: d[kind].includes(id) ? d[kind].filter((x) => x !== id) : [...d[kind], id] }));
  const groups = Array.from(new Set(cards.map((c) => c.group)));
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-border bg-card text-[13px] font-medium hover:bg-accent transition-colors">
          <Settings2 className="h-3.5 w-3.5" /> Personnaliser
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={6} className="w-80 p-0 rounded-xl">
        <div className="max-h-[70vh] overflow-y-auto scrollbar-macos p-4 space-y-4">
          {groups.map((g) => (
            <fieldset key={g}>
              <legend className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground mb-2">{g}</legend>
              <div className="space-y-2">
                {cards.filter((c) => c.group === g).map((c) => (
                  <label key={c.id} className="flex items-center gap-2.5 text-[13px] cursor-pointer">
                    <Checkbox checked={draft.cards.includes(c.id)} onCheckedChange={() => toggle('cards', c.id)} />
                    {c.label}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <fieldset>
            <legend className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground mb-2">Blocs</legend>
            <div className="space-y-2">
              {blocks.map((b) => (
                <label key={b.id} className="flex items-center gap-2.5 text-[13px] cursor-pointer">
                  <Checkbox checked={draft.blocks.includes(b.id)} onCheckedChange={() => toggle('blocks', b.id)} />
                  {b.label}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-border px-4 py-3">
          <button type="button" onClick={() => setDraft(defaults)} className="text-[13px] text-muted-foreground hover:text-foreground">Rétablir</button>
          <div className="flex gap-2">
            <button type="button" onClick={() => setOpen(false)} className="h-8 px-3 rounded-lg border border-border text-[13px] hover:bg-accent">Annuler</button>
            <button type="button" onClick={() => { onApply(draft); setOpen(false); }} className="h-8 px-3 rounded-lg bg-primary text-primary-foreground text-[13px] font-medium hover:brightness-110">Appliquer</button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
