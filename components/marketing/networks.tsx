'use client';

import { Instagram, Music2, Youtube, Facebook, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { AccountView, Surface } from './accounts';

// Les quatre surfaces de publication, dans l'ordre déjà utilisé par le cockpit de contenu.
export const NETWORKS: { id: Surface; name: string; icon: LucideIcon; color: string }[] = [
  { id: 'tiktok', name: 'TikTok', icon: Music2, color: '#010101' },
  { id: 'instagram', name: 'Instagram', icon: Instagram, color: '#E1306C' },
  { id: 'youtube', name: 'YouTube', icon: Youtube, color: '#FF0000' },
  { id: 'facebook', name: 'Facebook', icon: Facebook, color: '#1877F2' },
];

export const networkOf = (s: Surface) => NETWORKS.find((n) => n.id === s)!;

// Couleur de courbe par réseau (graphique empilé) : teintes lisibles sur fond clair et sombre.
export const NETWORK_CHART: Record<Surface, string> = {
  tiktok: 'hsl(178 70% 40%)',
  instagram: 'hsl(330 75% 55%)',
  youtube: 'hsl(0 80% 55%)',
  facebook: 'hsl(214 85% 52%)',
};

export function NetworkIcon({ surface, className }: { surface: Surface; className?: string }) {
  const n = networkOf(surface);
  return <n.icon className={cn('h-3.5 w-3.5 shrink-0', className)} style={{ color: n.color }} aria-label={n.name} />;
}

// Avatar réel du compte avec la pastille du réseau (Buffer, Metricool) ; à défaut, le logo.
export function AccountAvatar({ account, size = 36 }: { account: Pick<AccountView, 'avatarUrl' | 'surface' | 'name'>; size?: number }) {
  const n = networkOf(account.surface);
  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
      {account.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={account.avatarUrl} alt="" className="rounded-full object-cover bg-muted" style={{ width: size, height: size }}
          referrerPolicy="no-referrer" />
      ) : (
        <span className="rounded-full flex items-center justify-center" style={{ width: size, height: size, backgroundColor: `${n.color}14` }}>
          <n.icon style={{ color: n.color, width: size * 0.45, height: size * 0.45 }} />
        </span>
      )}
      {account.avatarUrl && (
        <span className="absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full bg-card ring-1 ring-border flex items-center justify-center">
          <n.icon className="h-2.5 w-2.5" style={{ color: n.color }} />
        </span>
      )}
    </span>
  );
}
