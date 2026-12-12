import { PageHeader, SubNav } from '@/components/dashboard/shell';

// Section Créateurs (partenariats UGC) : un titre + une barre d'onglets, comme Site et Réglages.
// Chaque onglet copie le meilleur acteur : campagnes et vidéos de Whop Content Rewards,
// créateurs et paiements de Dub Partners, messages de Discord et de Dub (autopilote/specs/createurs.md).
export default function CreatorsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="p-4 md:p-8 scrollbar-macos">
      <PageHeader
        title="Créateurs"
        description="Tes partenariats UGC au même endroit : campagnes payées aux vues, candidatures, vidéos à valider, messages et paiements dus."
      />
      <div className="overflow-x-auto scrollbar-macos">
        <SubNav
          items={[
            { href: '/app/creators', label: 'Campagnes' },
            { href: '/app/creators/members', label: 'Créateurs' },
            { href: '/app/creators/videos', label: 'Vidéos' },
            { href: '/app/creators/messages', label: 'Messages' },
            { href: '/app/creators/payouts', label: 'Paiements dus' },
          ]}
        />
      </div>
      {children}
    </div>
  );
}
