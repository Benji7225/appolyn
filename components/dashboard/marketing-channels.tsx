'use client';

import { Suspense, useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { ContentCockpit } from '@/components/dashboard/content-cockpit';
import { PageHeader, SubNav, SkeletonBlock } from '@/components/dashboard/shell';
import { OrganicOverview } from '@/components/marketing/organic-insights';
import { PostsTable } from '@/components/marketing/posts-table';
import { ContentCalendar } from '@/components/marketing/content-calendar';
import { SocialConnections, ReconnectBanner } from '@/components/marketing/connections';
import { AppleAds } from '@/components/marketing/apple-ads';

// Marketing : organique (réseaux sociaux) et publicité (Apple Ads).
//
// Organique, onglets copiés de Buffer (Insights, Publish > Calendar, Channels) :
//   Vue d'ensemble = Buffer Insights ; Posts = liste Metricool ; Calendrier = Buffer + Metricool ;
//   Contenu = le cockpit existant ; Comptes = page Channels de Buffer / Connexions de Metricool.
// Publicité : Apple Ads seulement (la seule régie branchée). Plus de « Bientôt » ni de
// fausses cartes Meta Ads, TikTok Ads, Google : une seule ligne discrète en bas.
//
// Avant : des StatCard avec value="—" écrits en dur, « Juin 2026 » en dur, un bloc « à venir »
// sans filtre (un brouillon du 11 juin compté « Programmé »), un filtre de canaux qui ne
// filtrait rien.

const ORGANIC_TABS = [
  { href: '/app/marketing/organic', label: "Vue d'ensemble" },
  { href: '/app/marketing/organic/analytics', label: 'Posts' },
  { href: '/app/marketing/organic/calendar', label: 'Calendrier' },
  { href: '/app/marketing/organic/content', label: 'Contenu' },
  { href: '/app/marketing/organic/accounts', label: 'Comptes' },
];

const PAID_TABS = [
  { href: '/app/marketing/paid', label: "Vue d'ensemble" },
  { href: '/app/marketing/paid/campaigns', label: 'Campagnes' },
  { href: '/app/marketing/paid/analytics', label: 'Évolution' },
];

export function MarketingSection({ kind, sub }: { kind: 'organic' | 'paid'; sub?: string }) {
  const isOrganic = kind === 'organic';
  // Sur mobile les onglets défilent : l'onglet actif est ramené à l'écran (sinon « Comptes » reste caché).
  const navRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  useEffect(() => {
    const el = navRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    const active = Array.from(el.querySelectorAll('a')).find((a) => a.getAttribute('href') === pathname);
    if (active) el.scrollLeft += active.getBoundingClientRect().left - el.getBoundingClientRect().left - (el.clientWidth - active.offsetWidth) / 2;
  }, [pathname]);
  const title = isOrganic ? 'Marketing organique' : 'Publicité';
  const desc = isOrganic
    ? 'Tes réseaux sociaux : ce que tes posts rapportent, ce qui est programmé, tes comptes.'
    : 'Tes campagnes Apple Ads, lues directement chez Apple.';

  return (
    <div className="p-4 md:p-8 scrollbar-macos min-w-0">
      <PageHeader title={title} description={desc} />
      <div ref={navRef} className="overflow-x-auto -mx-1 px-1 [&>div]:w-max [&>div]:min-w-full [&_a]:whitespace-nowrap [&_a]:shrink-0">
        <SubNav items={isOrganic ? ORGANIC_TABS : PAID_TABS} />
      </div>
      {isOrganic ? (
        <>
          {sub !== 'accounts' && <ReconnectBanner />}
          {sub === 'analytics' ? <PostsTable />
            : sub === 'calendar' ? <ContentCalendar />
              : sub === 'content' ? <ContentCockpit />
                : sub === 'accounts' ? (
                  <Suspense fallback={<SkeletonBlock rows={4} />}>
                    <SocialConnections />
                  </Suspense>
                )
                  : <OrganicOverview />}
        </>
      ) : (
        <>
          <AppleAds view={sub === 'campaigns' ? 'campaigns' : sub === 'analytics' ? 'trend' : 'overview'} />
          <p className="text-[11px] text-muted-foreground mt-8">
            Prochaines régies : Meta Ads, TikTok Ads, Google Ads. Elles ne sont pas branchées.
          </p>
        </>
      )}
    </div>
  );
}
