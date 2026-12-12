'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { lookupStore, appCountry } from '@/lib/app-setup';
import type { App } from '@/lib/database.types';

// Icône d'une app, partout pareille : l'icône App Store enregistrée à l'ajout ; sinon lue
// une fois sur l'App Store (gardée dans le navigateur, rien n'est écrit en base) ; sinon des
// initiales sur une couleur tirée du nom, comme les boutiques du Dev Dashboard de Shopify
// (shopify-devdashboard-2026-03-stores-index.png).

const PALETTE = ['bg-sky-500', 'bg-violet-500', 'bg-emerald-500', 'bg-amber-500', 'bg-rose-500', 'bg-indigo-500', 'bg-teal-500', 'bg-orange-500'];
const hue = (s: string) => PALETTE[Array.from(s).reduce((a, c) => a + c.charCodeAt(0), 0) % PALETTE.length];
const initials = (name: string) => (name.trim().match(/[\p{L}\p{N}]+/gu) ?? ['?']).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

const memo = new Map<string, string>();

export function useAppIconUrl(app: Pick<App, 'id' | 'icon_url' | 'asc_app_id' | 'store_url'> | null | undefined): string {
  const stored = app?.icon_url || '';
  const ascId = app?.asc_app_id || '';
  const appId = app?.id ?? '';
  const storeUrl = app?.store_url ?? '';
  const [url, setUrl] = useState<string>(stored || memo.get(ascId) || '');
  useEffect(() => {
    if (stored) { setUrl(stored); return; }
    if (!/^\d{6,}$/.test(ascId)) { setUrl(''); return; }
    const key = `appolyn:icon:${ascId}`;
    const hit = memo.get(ascId) ?? (() => { try { return localStorage.getItem(key) ?? ''; } catch { return ''; } })();
    if (hit) { memo.set(ascId, hit); setUrl(hit); return; }
    let off = false;
    lookupStore(ascId, appCountry({ id: appId, store_url: storeUrl })).then((r) => {
      if (off || !r?.icon) return;
      memo.set(ascId, r.icon);
      try { localStorage.setItem(key, r.icon); } catch { /* ignore */ }
      setUrl(r.icon);
    }).catch(() => { /* initiales */ });
    return () => { off = true; };
  }, [stored, ascId, appId, storeUrl]);
  return url;
}

export function AppIcon({ app, name, src, size = 40, className }: {
  app?: Pick<App, 'id' | 'icon_url' | 'asc_app_id' | 'store_url' | 'name'> | null;
  name?: string; src?: string; size?: number; className?: string;
}) {
  const looked = useAppIconUrl(src ? null : app);
  const url = src || looked;
  const label = name ?? app?.name ?? '';
  const [broken, setBroken] = useState(false);
  useEffect(() => { setBroken(false); }, [url]);
  const style = { width: size, height: size, borderRadius: Math.round(size * 0.225) };
  if (url && !broken) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" width={size} height={size} style={style} onError={() => setBroken(true)}
      className={cn('shrink-0 object-cover ring-1 ring-black/5 bg-muted', className)} />;
  }
  return (
    <span style={{ ...style, fontSize: Math.max(10, Math.round(size * 0.36)) }} aria-hidden
      className={cn('shrink-0 inline-flex items-center justify-center font-semibold text-white', hue(label || '?'), className)}>
      {initials(label || '?')}
    </span>
  );
}
