import { notFound, permanentRedirect } from 'next/navigation';
import type { Metadata } from 'next';
import { SiteFrame } from '@/components/site/site-view';
import { loadSite, renamedSlug } from '@/lib/server/site-load';
import { effectivePage, cleanPublicBody, pageDef } from '@/lib/site-pages';
import type { SiteModel, Link } from '@/lib/site-model';

// Page annexe d'un site public (FAQ, contact, légales…), éditée par le dev et servie
// seulement si elle est activée. Même en-tête, même pied de page et même couleur que
// l'accueil (même modèle). Indexable par Google.
export const revalidate = 60;

// Les ancres de l'accueil (« #faq ») deviennent des liens vers l'accueil.
function frameModel(m: SiteModel): SiteModel {
  const fix = (l: Link): Link => (l.href.startsWith('#') ? { ...l, href: `${m.base}${l.href}` } : l);
  return { ...m, nav: m.nav.map(fix), footer: { ...m.footer, columns: m.footer.columns.map((c) => ({ ...c, links: c.links.map(fix) })) } };
}

export async function generateMetadata({ params }: { params: { slug: string; page: string } }): Promise<Metadata> {
  const { site, data, model } = await loadSite(params.slug, { reviews: false });
  if (!site || site.active === false || !model || !data || !pageDef(params.page)) return { title: 'Page indisponible', robots: { index: false } };
  const eff = effectivePage(params.page, site.pages ?? null, { name: model.shortName, seller: data.seller, description: data.description, email: site.overrides?.contactEmail, legal: site.overrides?.legal });
  if (!eff || !eff.active) return { title: 'Page indisponible', robots: { index: false } };
  return {
    title: { absolute: `${eff.title} | ${model.shortName}` },
    themeColor: model.meta.themeColor,
    alternates: { canonical: `${model.meta.canonical}/${params.page}` },
    other: { 'apple-itunes-app': `app-id=${model.ascAppId}` },
  };
}

export default async function PublicSiteAnnexPage({ params }: { params: { slug: string; page: string } }) {
  const { site, data, model } = await loadSite(params.slug, { reviews: false });
  if (!site) {
    const to = await renamedSlug(params.slug);
    if (to) permanentRedirect(`/site/${to}/${params.page}`);
    notFound();
  }
  if (site.active === false || !model || !data || !pageDef(params.page)) notFound();
  const email = site.overrides?.contactEmail?.trim() || '';
  const eff = effectivePage(params.page, site.pages ?? null, { name: model.shortName, seller: data.seller, description: data.description, email, legal: site.overrides?.legal });
  if (!eff || !eff.active) notFound();

  return (
    <SiteFrame m={frameModel(model)}>
      <section className="border-b border-[var(--line)]">
        <div className="mx-auto max-w-[760px] px-5 pb-12 pt-14 sm:px-8 sm:pt-20">
          <p className="text-[13px] font-bold uppercase tracking-[0.12em] text-[var(--ac-ink)]">{model.shortName}</p>
          <h1 className="mt-3 text-[40px] font-black leading-[1.05] tracking-[-0.03em] sm:text-[52px]">{eff.title}</h1>
        </div>
      </section>
      <div className="mx-auto max-w-[760px] px-5 py-12 sm:px-8">
        <div className="whitespace-pre-line text-[16px] leading-[1.7] text-[var(--sub)]">{cleanPublicBody(eff.body, { email, seller: data.seller })}</div>
        {/* Contact sans email : un vrai canal quand même (l'assistance de la fiche App Store). */}
        {params.page === 'contact' && !email && (
          <p className="mt-4 text-[16px] leading-[1.7] text-[var(--sub)]">
            Besoin d&apos;aide ? Retrouve l&apos;assistance sur <a href={model.appStoreUrl} target="_blank" rel="noreferrer" className="font-semibold text-[var(--ac-ink)] hover:underline">la fiche App Store</a>.
          </p>
        )}
        <div className="mt-12 border-t border-[var(--line)] pt-8">
          <a href={model.base} className="text-[15px] font-semibold text-[var(--ac-ink)] hover:underline">&larr; Retour à l&apos;accueil</a>
        </div>
      </div>
    </SiteFrame>
  );
}
