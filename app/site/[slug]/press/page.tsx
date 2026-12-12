import type { SiteLegal } from '@/lib/site-legal';
import { notFound } from 'next/navigation';
import type { CSSProperties } from 'react';
import { createClient } from '@supabase/supabase-js';
import type { Metadata } from 'next';
import { SiteHeader, SiteFooter, type NavLink } from '@/components/site/site-chrome';
import { siteTheme } from '@/lib/site-theme';
import { PAGE_DEFS, effectivePage, type SitePages } from '@/lib/site-pages';
import { factSheet, boilerplate, oneLiner, type PressData } from '@/lib/press-kit';

// Page presse publique d'une app : fiche technique, accroche, texte « à propos » et visuels
// téléchargeables, construits depuis les données PUBLIQUES de l'App Store. Une seule adresse
// à envoyer aux journalistes. Servie seulement si le site est en ligne.
export const revalidate = 300;

const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);

type Snapshot = { title?: string; sellerName?: string; artworkUrl?: string; iconUrl?: string; description?: string; url?: string };
type Overrides = { title?: string; description?: string; accent?: string; contactEmail?: string; domain?: string; legal?: SiteLegal };
type Site = { asc_app_id: string; active?: boolean; pages: SitePages | null; content: Snapshot | null; overrides?: Overrides | null };

async function getSite(slug: string): Promise<Site | null> {
  const { data } = await sb.from('published_sites').select('asc_app_id, active, pages, content, overrides').eq('slug', slug).eq('status', 'published').maybeSingle();
  return (data as Site) ?? null;
}

type Live = PressData & { icon: string; screenshots: string[] };

async function resolveLive(site: Site): Promise<Live> {
  const c = site.content ?? {};
  let a: Record<string, unknown> | undefined;
  for (const cc of ['fr', 'us', 'gb', 'de']) {
    try {
      const r = await fetch(`https://itunes.apple.com/lookup?id=${encodeURIComponent(site.asc_app_id)}&country=${cc}`, { next: { revalidate: 600 } });
      const j = await r.json() as { results?: Record<string, unknown>[] };
      a = (j.results ?? [])[0];
      if (a) break;
    } catch { /* storefront suivant */ }
  }
  const str = (v: unknown) => (typeof v === 'string' ? v : undefined);
  const num = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && v !== '' && !Number.isNaN(Number(v)) ? Number(v) : null);
  const arr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  return {
    name: site.overrides?.title?.trim() || str(a?.trackName) || c.title || 'App',
    seller: str(a?.sellerName) || c.sellerName,
    genre: str(a?.primaryGenreName),
    price: str(a?.formattedPrice),
    rating: num(a?.averageUserRating),
    ratingCount: num(a?.userRatingCount),
    version: str(a?.version),
    releaseDate: str(a?.releaseDate) ?? null,
    updatedDate: str(a?.currentVersionReleaseDate) ?? null,
    fileSizeBytes: num(a?.fileSizeBytes),
    minOs: str(a?.minimumOsVersion),
    contentRating: str(a?.trackContentRating),
    languages: arr(a?.languageCodesISO2A),
    url: str(a?.trackViewUrl) || c.url || `https://apps.apple.com/app/id${site.asc_app_id}`,
    description: site.overrides?.description?.trim() || str(a?.description) || c.description,
    icon: str(a?.artworkUrl512) || str(a?.artworkUrl100) || c.artworkUrl || c.iconUrl || '',
    screenshots: arr(a?.screenshotUrls),
  };
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const site = await getSite(params.slug);
  if (!site || site.active === false) return { title: 'Page indisponible' };
  const name = site.overrides?.title?.trim() || site.content?.title || 'App';
  const base = site.overrides?.domain?.trim() ? `https://${site.overrides.domain.trim()}/press` : `/site/${params.slug}/press`;
  return {
    title: `Presse · ${name}`,
    description: `Kit presse de ${name} : fiche technique, visuels et texte de présentation à télécharger.`,
    themeColor: site.overrides?.accent || '#4f46e5',
    alternates: { canonical: base },
  };
}

export default async function PressPage({ params }: { params: { slug: string } }) {
  const site = await getSite(params.slug);
  if (!site || site.active === false) notFound();
  const d = await resolveLive(site);
  const theme = siteTheme(site.overrides?.accent);
  const email = site.overrides?.contactEmail?.trim();
  const facts = factSheet(d, 'fr');
  const hook = oneLiner(d.description);
  const about = boilerplate(d, 'fr');

  const navCtx = { name: d.name, seller: d.seller, description: d.description, email, legal: site.overrides?.legal ?? null };
  const nav: NavLink[] = PAGE_DEFS.filter((p) => effectivePage(p.key, site.pages, navCtx)?.active)
    .map((p) => ({ href: `/site/${params.slug}/${p.key}`, label: p.label }));

  return (
    <div style={theme.vars as unknown as CSSProperties} className="min-h-screen bg-[var(--surface)] text-[var(--ink)] antialiased">
      <SiteHeader name={d.name} icon={d.icon} homeHref={`/site/${params.slug}`} appStoreUrl={d.url ?? ''} />
      <main>
        <section className="relative overflow-hidden border-b border-[var(--line)]">
          <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(60% 60% at 50% 0%, var(--ac-glow) 0%, transparent 60%), linear-gradient(180deg, var(--ac-softer) 0%, var(--surface) 80%)' }} />
          <div className="relative mx-auto max-w-3xl px-5 py-14 text-center sm:px-8 sm:py-16">
            {d.icon && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={d.icon} alt={d.name} className="mx-auto mb-4 h-20 w-20 rounded-[18px] ring-1 ring-black/5" />
            )}
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ac-ink)]">Kit presse</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{d.name}</h1>
            {hook && <p className="mx-auto mt-3 max-w-xl text-[15px] leading-relaxed text-[var(--sub)]">{hook}</p>}
          </div>
        </section>

        <div className="mx-auto max-w-3xl space-y-12 px-5 py-12 sm:px-8">
          <section>
            <h2 className="text-lg font-semibold">Fiche technique</h2>
            <dl className="mt-4 divide-y divide-[var(--line)] rounded-xl border border-[var(--line)]">
              {facts.map((f) => (
                <div key={f.label} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-4 py-3 text-sm">
                  <dt className="text-[var(--sub)]">{f.label}</dt>
                  <dd className="min-w-0 break-words text-right font-medium">
                    {/^https?:\/\//.test(f.value)
                      ? <a href={f.value} target="_blank" rel="noreferrer" className="text-[var(--ac-ink)] hover:underline">{f.value}</a>
                      : f.value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section>
            <h2 className="text-lg font-semibold">À propos</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-[var(--sub)]">{about}</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold">Visuels à télécharger</h2>
            <p className="mt-1 text-sm text-[var(--sub)]">Icône et captures issues de la fiche App Store, en pleine résolution (clic droit ou « Télécharger »).</p>
            {d.icon && (
              <a href={d.icon} download target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-3 rounded-xl border border-[var(--line)] px-4 py-3 text-sm font-medium transition-colors hover:bg-[var(--ac-softer)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={d.icon} alt="" className="h-10 w-10 rounded-[10px]" />
                Télécharger l&apos;icône
              </a>
            )}
            {d.screenshots.length > 0 ? (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {d.screenshots.map((s, i) => (
                  <a key={s} href={s} target="_blank" rel="noreferrer" className="group block overflow-hidden rounded-xl border border-[var(--line)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={s} alt={`Capture ${i + 1} de ${d.name}`} loading="lazy" className="w-full object-cover" />
                    <span className="block px-3 py-2 text-xs text-[var(--sub)] group-hover:text-[var(--ac-ink)]">Capture {i + 1} · Télécharger</span>
                  </a>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-sm text-[var(--sub)]">Les captures seront ajoutées dès leur publication sur l&apos;App Store.</p>
            )}
          </section>

          <section>
            <h2 className="text-lg font-semibold">Contact presse</h2>
            {email ? (
              <p className="mt-3 text-[15px] text-[var(--sub)]">Demande de code promo, interview, question : <a href={`mailto:${email}`} className="font-medium text-[var(--ac-ink)] hover:underline">{email}</a></p>
            ) : (
              <p className="mt-3 text-[15px] text-[var(--sub)]">Pour toute demande, passe par <a href={`/site/${params.slug}/contact`} className="font-medium text-[var(--ac-ink)] hover:underline">la page Contact</a>.</p>
            )}
          </section>
        </div>
      </main>
      <SiteFooter name={d.name} seller={d.seller} slug={params.slug} pages={nav} languages={[]} icon={d.icon} appStoreUrl={d.url ?? ''} />
    </div>
  );
}
