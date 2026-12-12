import type { Metadata } from 'next';

// Portail des créateurs : pages publiques des campagnes et espace de chaque créateur.
// Pas d'indexation : une campagne se partage par son lien d'invitation (Whop, Collabstr).
export const metadata: Metadata = {
  title: 'Espace créateurs · Appolyn',
  description: 'Rejoins une campagne, publie tes vidéos et suis tes vues et tes gains.',
  robots: { index: false, follow: false },
};

export default function CreatorsPortalLayout({ children }: { children: React.ReactNode }) {
  return children;
}
