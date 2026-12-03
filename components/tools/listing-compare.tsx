'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { CompareRow } from '@/lib/listing-compare';

type Head = { id: string; country: string; name: string; seller: string; genre: string; icon: string | null };
type Result = { a: Head; b: Head; rows: CompareRow[]; summary: string[] };

function AppHead({ h }: { h: Head }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      {h.icon && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={h.icon} alt="" width={36} height={36} className="rounded-lg border border-border" />
      )}
      <div className="min-w-0"><p className="truncate text-sm font-medium">{h.name}</p><p className="truncate text-xs text-muted-foreground">{h.genre}</p></div>
    </div>
  );
}

export function ListingCompare() {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [res, setRes] = useState<Result | null>(null);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (!a.trim() || !b.trim() || loading) return;
    setLoading(true); setError(''); setRes(null);
    try {
      const r = await fetch(`/api/tools/listing-compare?a=${encodeURIComponent(a.trim())}&b=${encodeURIComponent(b.trim())}`);
      const j = await r.json();
      if (!r.ok) setError(j.error ?? 'Something went wrong.'); else setRes(j as Result);
    } catch { setError('Network error. Check your connection and try again.'); }
    setLoading(false);
  }

  const cell = (win: boolean) => `px-3 py-2 text-sm tabular-nums ${win ? 'font-semibold text-emerald-700 dark:text-emerald-400' : ''}`;
  const input = 'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring';

  return (
    <div>
      <form onSubmit={run} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label htmlFor="cmp-a" className="mb-1 block text-xs text-muted-foreground">Your app</label>
            <input id="cmp-a" value={a} onChange={(e) => setA(e.target.value)} placeholder="App Store link or ID" className={input} /></div>
          <div><label htmlFor="cmp-b" className="mb-1 block text-xs text-muted-foreground">A competitor</label>
            <input id="cmp-b" value={b} onChange={(e) => setB(e.target.value)} placeholder="App Store link or ID" className={input} /></div>
        </div>
        <button type="submit" disabled={loading || !a.trim() || !b.trim()} className="rounded-lg bg-foreground px-5 py-2 text-sm font-medium text-background disabled:opacity-50">
          {loading ? 'Reading both listings…' : 'Compare'}
        </button>
      </form>
      {error && <p role="alert" className="mt-4 rounded-lg border border-red-500/40 bg-red-500/5 p-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
      {!res && !error && !loading && <p className="mt-4 text-sm text-muted-foreground">Both apps must be live on the App Store. Nothing is stored.</p>}
      {res && (
        <div className="mt-8">
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[480px] text-left">
              <thead className="bg-muted/40">
                <tr><th className="px-3 py-2 text-xs font-medium text-muted-foreground">Measure</th>
                  <th className="px-3 py-2"><AppHead h={res.a} /></th><th className="px-3 py-2"><AppHead h={res.b} /></th></tr>
              </thead>
              <tbody>
                {res.rows.map((r) => (
                  <tr key={r.metric} className="border-t border-border">
                    <th scope="row" className="px-3 py-2 text-sm font-normal text-muted-foreground">{r.metric}{r.hint && <span className="block text-xs">{r.hint}</span>}</th>
                    <td className={cell(r.winner === 'a')}>{r.a}</td>
                    <td className={cell(r.winner === 'b')}>{r.b}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Green = ahead on that measure. These are public-listing heuristics, not a ranking guarantee.</p>
          <ul className="mt-6 space-y-2">
            {res.summary.map((s, i) => <li key={i} className="rounded-lg border border-border bg-muted/30 p-3 text-sm">{s}</li>)}
          </ul>
          <div className="mt-6 rounded-xl border border-border bg-muted/30 p-5">
            <p className="font-medium">Track them every day</p>
            <p className="mt-1 text-sm text-muted-foreground">Appolyn watches your competitors’ titles, prices, versions, screenshots and ratings and lists what changed.</p>
            <Link href="/signup" className="mt-3 inline-block text-sm font-medium underline">Try Appolyn</Link>
          </div>
        </div>
      )}
    </div>
  );
}
