// Chargement partagé d'un site publié : ligne published_sites + données App Store
// publiques + modèle rendu. Utilisé par l'accueil, les pages annexes, l'image de partage
// et l'apple-touch-icon, pour qu'ils affichent tous la même marque (nom court, couleur
// tirée de l'icône). `cache` évite de refaire le travail entre generateMetadata et la page.

import { cache } from 'react';
import { createClient } from '@supabase/supabase-js';
import { resolveStoreData } from '@/lib/server/site-data';
import { buildSiteModel, mergeStoreData, storeDataFromSnapshot, siteCanonical, type SiteOverrides, type SiteModel, type SiteStoreData } from '@/lib/site-model';
import type { SitePages } from '@/lib/site-pages';

const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);

export type PublishedSite = { slug: string; asc_app_id: string; country: string; content: Record<string, unknown> | null; active?: boolean; overrides?: SiteOverrides | null; pages?: SitePages | null };

export const getPublishedSite = cache(async (slug: string): Promise<PublishedSite | null> => {
  const { data } = await sb.from('published_sites').select('slug, asc_app_id, country, content, active, overrides, pages').eq('slug', slug).eq('status', 'published').maybeSingle();
  return (data as PublishedSite) ?? null;
});

// Identifiant renommé dans le builder : l'ancien chemin redirige en 301 (spec B5.2).
export const renamedSlug = cache(async (slug: string): Promise<string | null> => {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return null;
  const { data } = await sb.from('published_sites').select('slug').eq('status', 'published').filter('overrides->previousSlugs', 'cs', JSON.stringify([slug])).limit(1);
  return (data as { slug: string }[] | null)?.[0]?.slug ?? null;
});

// Adresse complète vers laquelle rediriger (301) un ancien identifiant : le domaine perso ou le
// sous-domaine gratuit du site renommé s'il y en a un (Shopify : redirections d'URL), sinon /site/<nouveau>.
export async function renamedTarget(slug: string, sub = ''): Promise<string | null> {
  const to = await renamedSlug(slug);
  if (!to) return null;
  const site = await getPublishedSite(to);
  const canonical = siteCanonical(to, site?.overrides);
  return canonical.startsWith('https://appolyn.io/') ? `/site/${to}${sub}` : `${canonical}${sub}`;
}

export const loadSite = cache(async (slug: string, opts: { reviews?: boolean } = {}): Promise<{ site: PublishedSite | null; data: SiteStoreData | null; model: SiteModel | null }> => {
  const site = await getPublishedSite(slug);
  if (!site || site.active === false) return { site, data: null, model: null };
  const live = await resolveStoreData(site.asc_app_id, site.country, opts);
  const data = mergeStoreData(live, storeDataFromSnapshot(site.content, site.asc_app_id, site.country));
  if (!data) return { site, data: null, model: null };
  const model = buildSiteModel(data, site.overrides, {
    slug, base: `/site/${slug}`, canonical: siteCanonical(slug, site.overrides), pages: site.pages ?? null,
  });
  return { site, data, model };
});
