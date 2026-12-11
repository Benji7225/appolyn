'use client';

// Briques INTERACTIVES du site public d'une app. Chacune copie une mise en scène vue
// chez un site de référence (voir references/site.md) :
// - SiteTopBar : en-tête collant avec icône, nom court et pastille « Obtenir »
//   (visionbreak.app, visionbreak-desktop-01 / -mobile-01) ;
// - GalleryScroller : carrousel bord à bord, calage, flèches dès 768 px
//   (visionbreak-desktop-07, Swift Kit « See it in action », Brezel) ;
// - StickyGetBar : barre « Obtenir » collée en bas sur mobile (visionbreak-mobile-03) ;
// - MoreToggle : « Voir plus » sous 3 avis (Structured, indie-structured-desktop-04) ;
// - PreviewBridge : clic sur un texte de l'aperçu → le builder ouvre le bon champ
//   (Carrd, carrd-editeur-a).

import { useEffect, useRef, useState, type ReactNode } from 'react';

export function SiteTopBar({ children }: { children: ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <header className={`sticky top-0 z-40 border-b backdrop-blur-xl backdrop-saturate-150 transition-[box-shadow,border-color] duration-300 ${scrolled ? 'border-[var(--line)] bg-[color-mix(in_srgb,var(--surface)_86%,transparent)] shadow-[0_1px_24px_-12px_rgba(15,23,42,0.35)]' : 'border-transparent bg-[color-mix(in_srgb,var(--surface)_70%,transparent)]'}`}>
      {children}
    </header>
  );
}

export function GalleryScroller({ children, label, header }: { children: ReactNode; label: string; header: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const on = () => setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 });
    on();
    el.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => { el.removeEventListener('scroll', on); window.removeEventListener('resize', on); };
  }, []);
  const go = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>('[data-card]');
    el.scrollBy({ left: dir * ((card?.offsetWidth ?? 280) + 20) * 2, behavior: 'smooth' });
  };
  const pad = 'max(20px, calc((100vw - 1200px) / 2 + 32px))';
  return (
    <>
      <div className="mx-auto flex max-w-[1200px] items-end justify-between gap-6 px-5 sm:px-8">
        <div className="min-w-0">{header}</div>
        <div className="hidden shrink-0 gap-2 md:flex">
          {([-1, 1] as const).map((d) => (
            <button key={d} type="button" onClick={() => go(d)} disabled={d === -1 ? edge.start : edge.end}
              aria-label={d === -1 ? 'Écrans précédents' : 'Écrans suivants'}
              className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--card)] text-[var(--ink)] shadow-sm transition hover:border-[var(--ac-line)] hover:text-[var(--ac-ink)] disabled:opacity-35">
              <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d={d === -1 ? 'M12.5 4.5 7 10l5.5 5.5' : 'M7.5 4.5 13 10l-5.5 5.5'} />
              </svg>
            </button>
          ))}
        </div>
      </div>
      <div ref={ref} role="region" aria-label={label} tabIndex={0}
        className="-mb-8 mt-6 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-16 pt-4 outline-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ paddingLeft: pad, paddingRight: pad, scrollPaddingLeft: pad }}>
        {children}
      </div>
    </>
  );
}

/** Barre « Obtenir » collée en bas de l'écran sur mobile. Apparaît dès que le badge du
 *  héros sort de l'écran, se masque quand le bandeau final est visible (spec A9.2). */
export function StickyGetBar({ children }: { children: ReactNode }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    // Visible quand le bouton du héros est passé au-dessus de l'écran et que l'appel final
    // n'est pas encore à l'écran (deux mesures par défilement ; React ignore un état inchangé).
    const hero = document.getElementById('hero-cta');
    const fin = document.getElementById('final-cta');
    if (!hero) return;
    const update = () => {
      const heroOut = hero.getBoundingClientRect().bottom < 0;
      const finalIn = fin ? fin.getBoundingClientRect().top < window.innerHeight : false;
      setShow(heroOut && !finalIn);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);
  return (
    <div aria-hidden={!show}
      className={`fixed inset-x-0 bottom-0 z-50 px-3 pt-2 transition-all duration-300 md:hidden ${show ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-full opacity-0'}`}
      style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 10px)' }}>
      {children}
    </div>
  );
}

export function MoreToggle({ children, more, label = 'Voir plus' }: { children: ReactNode; more: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {children}
      {open && more}
      {!open && (
        <div className="mt-8 flex justify-center">
          <button type="button" onClick={() => setOpen(true)}
            className="rounded-full border border-[var(--line)] bg-[var(--card)] px-5 py-2.5 text-sm font-semibold text-[var(--ink)] shadow-sm transition hover:border-[var(--ac-line)] hover:text-[var(--ac-ink)]">
            {label}
          </button>
        </div>
      )}
    </>
  );
}

/** Dans l'aperçu du builder : un clic sur un élément marqué `data-edit` prévient le
 *  builder (qui ouvre le champ correspondant) ; les liens ne naviguent pas. */
export function PreviewBridge() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      const edit = t?.closest<HTMLElement>('[data-edit]');
      const link = t?.closest('a');
      if (link) e.preventDefault();
      if (edit) {
        e.preventDefault();
        window.parent?.postMessage({ type: 'appolyn-site-edit', key: edit.dataset.edit }, window.location.origin);
      }
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);
  return null;
}
