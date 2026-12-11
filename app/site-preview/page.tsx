'use client';

import { useEffect, useState } from 'react';
import { SiteView } from '@/components/site/site-view';
import type { SiteModel } from '@/lib/site-model';

// Aperçu en direct du builder de site. Le dashboard calcule le modèle (même fonction que
// le site public) et l'envoie ici par postMessage à chaque frappe : l'aperçu EST le site,
// pas une maquette (écran partagé de Storestand et Storepage, clic-pour-éditer de Framer).
export default function SitePreviewPage() {
  const [model, setModel] = useState<SiteModel | null>(null);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const d = e.data as { type?: string; model?: SiteModel; scrollTo?: string } | null;
      if (d?.type === 'appolyn-site-model' && d.model) setModel(d.model);
      if (d?.type === 'appolyn-site-scroll' && d.scrollTo) {
        const el = document.querySelector(`[data-edit="${CSS.escape(d.scrollTo)}"]`) ?? document.querySelector(`[data-edit^="${CSS.escape(d.scrollTo)}"]`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    };
    window.addEventListener('message', onMessage);
    window.parent?.postMessage({ type: 'appolyn-site-ready' }, window.location.origin);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  if (!model) {
    return <div className="flex min-h-screen items-center justify-center bg-[#fafaf8] text-sm text-neutral-500">Chargement de l&apos;aperçu…</div>;
  }
  return (
    <>
      <style>{`[data-edit]{cursor:pointer;border-radius:12px;transition:outline-color .15s}[data-edit]:hover{outline:2px dashed var(--ac);outline-offset:6px}`}</style>
      <SiteView m={model} />
    </>
  );
}
