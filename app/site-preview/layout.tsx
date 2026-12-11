import type { Metadata } from 'next';

// Aperçu en direct du builder (chargé dans une iframe du dashboard) : jamais indexé.
export const metadata: Metadata = { title: 'Aperçu du site', robots: { index: false, follow: false } };

export default function SitePreviewLayout({ children }: { children: React.ReactNode }) {
  return children;
}
