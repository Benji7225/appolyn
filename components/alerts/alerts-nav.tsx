'use client';

import { SubNav } from '@/components/dashboard/shell';

// Onglets de la section : le fil (Overview « Recent transactions » de RevenueCat), les réglages
// par destination (Dodo Payments « Communication »), le branchement Apple (Superwall « Server
// notifications ») et l'opt-in aux notifications de l'app (page d'origine de cette section).
export function AlertsNav() {
  // Sur mobile, les onglets défilent sur une ligne au lieu de passer à la ligne.
  return (
    <div className="overflow-x-auto [&_a]:whitespace-nowrap">
    <SubNav
      items={[
        { href: '/app/notifications', label: 'Fil' },
        { href: '/app/notifications/reglages', label: 'Réglages' },
        { href: '/app/notifications/apple', label: 'Branchement Apple' },
        { href: '/app/notifications/opt-in', label: 'Opt-in de ton app' },
      ]}
    />
    </div>
  );
}
