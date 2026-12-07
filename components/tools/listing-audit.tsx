'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { AuditItem, AuditLevel } from '@/lib/listing-audit';

type Result = {
  app: { id: string; country: string; name: string; subtitle: string | null; seller: string; genre: string; icon: string | null; url: string | null };
  audit: { score: number; items: AuditItem[] };
};

const LEVEL: Record<AuditLevel, { label: string; cls: string }> = {
  bad: { label: 'Fix', cls: 'border-red-500/40 bg-red-500/5 text-red-600 dark:text-red-400' },
  warn: { label: 'Improve', cls: 'border-amber-500/40 bg-amber-500/5 text-amber-700 dark:text-amber-400' },
  good: { label: 'Good', cls: 'border-emerald-500/40 bg-emerald-500/5 text-emerald-700 dark:text-emerald-400' },
  info: { label: 'Note', cls: 'border-border bg-muted/40 text-foreground' },
};
const ORDER: AuditLevel[] = ['bad', 'warn', 'info', 'good'];

export function ListingAudit() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [res, setRes] = useState<Result | null>(null);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim() || loading) return;
    setLoading(true); setError(''); setRes(null);
    try {
      const r = await fetch(`/api/tools/listing-audit?url=${encodeURIComponent(url.trim())}`);
      const j = await r.json();
      if (!r.ok) setError(j.error ?? 'Something went wrong.'); else setRes(j as Result);
    } catch { setError('Network error. Check your connection and try again.'); }
    setLoading(false);
  }

  const items = res ? [...res.audit.items].sort((a, b) => ORDER.indexOf(a.level) - ORDER.indexOf(b.level)) : [];

  return (
    <div>
      <form onSubmit={run} className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor="listing-url" className="sr-only">App Store link or app ID</label>
        <input id="listing-url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://apps.apple.com/us/app/your-app/id123456789"
          className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring" />
        <button type="submit" disabled={loading || !url.trim()} className="rounded-lg bg-foreground px-5 py-2 text-sm font-medium text-background disabled:opacity-50">
          {loading ? 'Reading the listing…' : 'Audit this listing'}
        </button>
      </form>
      {error && <p role="alert" className="mt-4 rounded-lg border border-red-500/40 bg-red-500/5 p-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
      {!res && !error && !loading && <p className="mt-4 text-sm text-muted-foreground">Works with any app already live on the App Store, yours or a competitor’s. Nothing is stored.</p>}
      {res && (
        <div className="mt-8">
          <div className="flex items-center gap-4">
            {res.app.icon && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={res.app.icon} alt="" width={56} height={56} className="rounded-xl border border-border" />
            )}
            <div className="min-w-0">
              <p className="truncate font-medium">{res.app.name}</p>
              <p className="truncate text-sm text-muted-foreground">{[res.app.seller, res.app.genre, res.app.country.toUpperCase()].filter(Boolean).join(' · ')}</p>
            </div>
            <div className="ml-auto text-right">
              <p className="text-3xl font-semibold tabular-nums">{res.audit.score}<span className="text-base text-muted-foreground">/100</span></p>
              <p className="text-xs text-muted-foreground">visible-listing score</p>
            </div>
          </div>
          <ul className="mt-6 space-y-2">
            {items.map((it, i) => (
              <li key={i} className={`rounded-lg border p-3 text-sm ${LEVEL[it.level].cls}`}>
                <span className="font-medium">{it.area} · {LEVEL[it.level].label}.</span> {it.text}
              </li>
            ))}
          </ul>
          <p className="mt-6 text-xs text-muted-foreground">Only what the public App Store shows is audited: the hidden keyword field and search rankings are not visible from outside. Appolyn reads them for your own app.</p>
          <p className="mt-4 text-sm text-muted-foreground">Want to see how it stacks up? <Link href="/tools/app-store-listing-compare" className="underline">Compare it with another app</Link>.</p>
          <div className="mt-6 rounded-xl border border-border bg-muted/30 p-5">
            <p className="font-medium">Fix it in one place</p>
            <p className="mt-1 text-sm text-muted-foreground">Appolyn rewrites your listing with AI, checks keywords against real rankings and publishes it in 22+ languages through the App Store Connect API.</p>
            <Link href="/signup" className="mt-3 inline-block text-sm font-medium underline">Try Appolyn</Link>
          </div>
        </div>
      )}
    </div>
  );
}
