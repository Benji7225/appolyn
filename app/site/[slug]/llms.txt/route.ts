import { loadSite } from '@/lib/server/site-load';
import { PAGE_DEFS, effectivePage } from '@/lib/site-pages';
import { buildAppLlmsTxt } from '@/lib/site-legal';

// llms.txt généré à partir du contenu du site (Storestand, AppLander : à la racine du site).
export const revalidate = 60;

export async function GET(_req: Request, { params }: { params: { slug: string } }) {
  const { site, data, model } = await loadSite(params.slug, { reviews: false });
  if (!site || !data || !model) return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  const canonical = model.meta.canonical;
  const email = site.overrides?.contactEmail;
  const ctx = { name: model.shortName, seller: data.seller, description: data.description, email, legal: site.overrides?.legal ?? null };
  const pages = PAGE_DEFS.filter((p) => effectivePage(p.key, site.pages ?? null, ctx)?.active)
    .map((p) => ({ label: p.label, url: `${canonical}/${p.key}` }));
  const faq = (model.jsonLd['@graph'] as Record<string, unknown>[]).find((n) => n['@type'] === 'FAQPage') as { mainEntity?: { name: string; acceptedAnswer: { text: string } }[] } | undefined;
  const body = buildAppLlmsTxt({
    name: model.name, description: model.meta.description, canonical, pages,
    faq: (faq?.mainEntity ?? []).map((q) => ({ q: q.name, a: q.acceptedAnswer.text })),
    appStoreUrl: model.appStoreUrl, seller: data.seller,
  });
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
}
