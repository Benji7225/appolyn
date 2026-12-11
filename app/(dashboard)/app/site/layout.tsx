import { PageHeader, SubNav } from '@/components/dashboard/shell';

// Section Site : un seul titre + une barre d'onglets (façon Réglages / Marketing),
// pas de sous-entrées dans le menu de gauche. Chaque onglet est une vraie route.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="p-4 md:p-8 scrollbar-macos">
      <PageHeader title="Site" description="Le site de ton app, construit depuis sa vraie fiche App Store : tu retouches, tu vois le résultat en direct, tu publies." />
      <SubNav
        items={[
          { href: '/app/site', label: 'Éditeur' },
          { href: '/app/site/pages', label: 'Pages annexes' },
          { href: '/app/site/settings', label: 'Publication et domaine' },
        ]}
      />
      {children}
    </div>
  );
}
