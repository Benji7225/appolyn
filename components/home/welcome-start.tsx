'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Search, Code2, Sparkles, type LucideIcon } from 'lucide-react';
import { AddAppDialog } from '@/components/dashboard/add-app-dialog';
import type { FlowStart } from '@/components/apps/add-app-flow';

// Accueil d'un compte sans app : la carte de bienvenue de Shopify Home 2026
// (ref/shopify-home-setup-cards-candu-2026.png) : « Welcome to Shopify! Where do you want to
// start? », puis des cartes titre + une ligne + image + petit bouton. Les 3 cartes reprennent
// les 3 choix de la création de projet de Superwall (« Where is your app today? »).

type Card = { key: string; title: string; text: string; icon: LucideIcon; tint: string; cta: string; start?: FlowStart; href?: string };

const CARDS: Card[] = [
  { key: 'live', title: 'Ajoute ton app de l\'App Store', text: 'Cherche-la : on remplit le nom, l\'icône, tes concurrents et ton site.', icon: Search, tint: 'from-sky-500/20 to-sky-500/5 text-sky-600 dark:text-sky-400', cta: 'Chercher mon app', start: 'search' },
  { key: 'dev', title: 'Ajoute une app en développement', text: 'Par son nom et son bundle ID, avant même la review d\'Apple.', icon: Code2, tint: 'from-violet-500/20 to-violet-500/5 text-violet-600 dark:text-violet-400', cta: 'Ajouter en développement', start: 'dev' },
  { key: 'none', title: 'Crée ton app avec l\'IA', text: 'Rork, Vibecode, Bolt… : compare les constructeurs d\'apps, puis reviens l\'ajouter.', icon: Sparkles, tint: 'from-amber-500/20 to-amber-500/5 text-amber-600 dark:text-amber-400', cta: 'Voir les outils', href: '/app/apps/creer' },
];

// La fenêtre d'ajout reste montée quand la première app arrive : sinon elle se fermerait au
// milieu (concurrents, préparation) dès que la liste des apps n'est plus vide.
export function WelcomeStart({ show }: { show: boolean }) {
  const [start, setStart] = useState<FlowStart | null>(null);
  const dialog = <AddAppDialog trigger={null} open={start != null} start={start ?? 'where'} onOpenChange={(v) => { if (!v) setStart(null); }} />;
  return (
    <>
    {show && <section className="py-4 md:py-8">
      <div className="text-center mb-6 md:mb-8">
        <p className="text-xl md:text-2xl font-semibold tracking-tight text-muted-foreground">Bienvenue sur Appolyn !</p>
        <h2 className="text-xl md:text-2xl font-semibold tracking-tight">Par où veux-tu commencer ?</h2>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {CARDS.map((c) => {
          const btn = 'inline-flex items-center h-8 px-3 rounded-lg border border-border bg-card text-[12px] font-medium hover:bg-accent shadow-sm';
          return (
            <div key={c.key} className="rounded-xl border border-border/50 bg-card p-4 md:p-5 flex flex-col">
              <h3 className="text-sm font-medium">{c.title}</h3>
              <p className="text-[12px] text-muted-foreground mt-1">{c.text}</p>
              <div className={`my-4 h-28 md:h-36 rounded-lg bg-gradient-to-b ${c.tint} flex items-center justify-center`}>
                <div className="h-14 w-14 rounded-2xl bg-card border border-border/50 shadow-sm flex items-center justify-center">
                  <c.icon className="h-6 w-6" />
                </div>
              </div>
              <div className="mt-auto">
                {c.href
                  ? <Link href={c.href} className={btn}>{c.cta}</Link>
                  : <button onClick={() => setStart(c.start!)} className={btn}>{c.cta}</button>}
              </div>
            </div>
          );
        })}
      </div>
    </section>}
    {dialog}
    </>
  );
}
