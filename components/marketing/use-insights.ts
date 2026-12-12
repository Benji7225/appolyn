'use client';

import { useCallback, useEffect, useState } from 'react';
import { getCache, setCache } from '@/lib/cache';
import { authHeaders } from './use-accounts';
import type { Surface } from './accounts';

export type InsightPost = {
  key: string; accountKey: string; accountId: string; surface: Surface; postId: string;
  publishedAt: string | null; caption: string; permalink: string; thumbnail: string; mediaType: string;
  views: number | null; likes: number | null; comments: number | null; shares: number | null; saves: number | null;
  interactions: number; engagement: number | null; snapshotDay: string;
};
export type Totals = { views: number | null; interactions: number | null; newFollowers: number | null; followers: number | null; posts: number };
export type DailyPoint = { day: string; surface: Surface; views: number | null; interactions: number | null; followers: number | null };
export type AccountRowStats = {
  key: string; posts: number; views: number | null; medianViews: number | null; interactions: number | null;
  engagement: number | null; followers: number | null; followersDelta: number | null;
};
export type InsightsPayload =
  | { status: 'not-installed' }
  | {
    status: 'ok' | 'empty';
    from: string; to: string; prevFrom: string; prevTo: string; firstDay: string | null; lastUpdated: string | null;
    summary: { current: Totals; previous: Totals };
    daily: DailyPoint[];
    byAccount: AccountRowStats[];
    posts: InsightPost[];
  };

export function useInsights(from: string, to: string, accounts: string[] | null) {
  const qs = new URLSearchParams({ from, to });
  if (accounts && accounts.length) qs.set('accounts', accounts.join(','));
  const key = `social:insights:${qs.toString()}`;
  const cached = getCache<InsightsPayload>(key);
  const [data, setData] = useState<InsightsPayload | null>(cached ?? null);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading((l) => l || !getCache(key));
    try {
      const r = await fetch(`/api/social/insights?${qs.toString()}`, { headers: await authHeaders(), cache: 'no-store' });
      const j = await r.json() as InsightsPayload & { error?: string };
      if (!r.ok || (j as { error?: string }).error) throw new Error((j as { error?: string }).error ?? `HTTP ${r.status}`);
      setData(j);
      setCache(key, j);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Lecture des statistiques impossible.');
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    const c = getCache<InsightsPayload>(key);
    setData(c ?? null);
    setLoading(!c);
    load();
  }, [key, load]);

  return { data, loading, error, reload: load };
}
