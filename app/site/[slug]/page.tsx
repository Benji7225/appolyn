import { notFound, permanentRedirect } from 'next/navigation';
import type { CSSProperties } from 'react';
import type { Metadata } from 'next';
import { SiteView } from '@/components/site/site-view';
import { siteTheme } from '@/lib/site-theme';
import { loadSite, renamedSlug } from '@/lib/server/site-load';

// Site marketing PUBLIC d'une app, publié depuis Appolyn. Tout vient de la vraie fiche
// App Store (lue en direct, avec en repli la capture faite à la publication) et des
// réglages du dev. Le rendu est celui de l'aperçu du builder (même modèle, même vue).
export const revalidate = 60;

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const { site, model: m } = await loadSite(params.slug);
  if (!site || site.active === false) return { title: 'Site indisponible', robots: { index: false } };
  if (!m) return { title: 'Bientôt disponible' };
  // Favicon et apple-touch-icon : routes-fichiers ./icon.tsx et ./apple-icon.tsx (pas
  // metadata.icons, qui casse l'émission des icônes-fichiers en 13.5). Image de partage :
  // ./opengraph-image.tsx.
  return {
    title: { absolute: m.meta.title },
    description: m.meta.description,
    alternates: { canonical: m.meta.canonical },
    themeColor: m.meta.themeColor,
    openGraph: { title: m.meta.ogTitle, description: m.meta.ogDescription, type: 'website', url: m.meta.canonical, locale: m.meta.locale, siteName: m.shortName },
    twitter: { card: 'summary_large_image', title: m.meta.ogTitle, description: m.meta.ogDescription },
    // Bannière native de Safari sur iPhone (« Obtenir / Ouvrir »), comme visionbreak.app,
    // Opal et Structured.
    other: { 'apple-itunes-app': `app-id=${m.ascAppId}` },
  };
}

export default async function PublicSitePage({ params }: { params: { slug: string } }) {
  const { site, model } = await loadSite(params.slug);
  if (!site) {
    const to = await renamedSlug(params.slug);
    if (to) permanentRedirect(`/site/${to}`);
    notFound();
  }
  if (site.active === false) notFound();

  if (!model) {
    const theme = siteTheme(site.overrides?.accent);
    return (
      <div style={theme.vars as unknown as CSSProperties} className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[var(--surface)] px-6 text-center text-[var(--ink)]">
        <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(50% 50% at 50% 0%, var(--ac-glow) 0%, transparent 60%)' }} />
        <div className="relative">
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Bientôt disponible</h1>
          <p className="mx-auto mt-3 max-w-md text-[var(--sub)]">Cette app arrive très vite sur l&apos;App Store. Reviens dans quelques jours.</p>
          <a href="https://appolyn.io" target="_blank" rel="noreferrer" className="mt-12 inline-block text-xs text-[var(--sub)] hover:text-[var(--ink)]">Site créé avec Appolyn</a>
        </div>
      </div>
    );
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(model.jsonLd) }} />
      <SiteView m={model} />
    </>
  );
}
