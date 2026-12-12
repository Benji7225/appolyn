'use client';

// Données d'une campagne pour les onglets Créateurs, Vidéos et Paiements dus : cache d'abord
// (aucun écran vide en revenant sur l'onglet), puis lecture fraîche.
import { useCallback, useEffect, useState } from 'react';
import { getCache, setCache } from '@/lib/cache';
import { cdb, isMissingSchema, type Member, type Payout, type Video } from '@/lib/creators';

export type CampaignData = {
  members: Member[];
  videos: Video[];
  payouts: Payout[];
  clicks: Record<string, number>;
};

export function useCampaignData(campaignId: string | undefined) {
  const key = `creators:data:${campaignId ?? ''}`;
  const [data, setData] = useState<CampaignData | null>(() => getCache<CampaignData>(key) ?? null);
  const [error, setError] = useState('');
  const [missing, setMissing] = useState(false);

  const reload = useCallback(async () => {
    if (!campaignId) return;
    const [m, v, p, k] = await Promise.all([
      cdb.from('creator_members').select('*').eq('campaign_id', campaignId).order('created_at', { ascending: false }),
      cdb.from('creator_videos').select('*').eq('campaign_id', campaignId).order('submitted_at', { ascending: false }),
      cdb.from('creator_payouts').select('*').eq('campaign_id', campaignId).order('paid_on', { ascending: false }),
      cdb.from('creator_link_clicks').select('member_id').eq('campaign_id', campaignId).eq('is_bot', false).limit(20000),
    ]);
    const firstErr = m.error ?? v.error ?? p.error ?? k.error;
    if (firstErr) {
      if (isMissingSchema(firstErr)) setMissing(true); else setError(firstErr.message);
      return;
    }
    const clicks: Record<string, number> = {};
    for (const r of (k.data ?? []) as { member_id: string }[]) clicks[r.member_id] = (clicks[r.member_id] ?? 0) + 1;
    const next: CampaignData = { members: m.data as Member[], videos: v.data as Video[], payouts: p.data as Payout[], clicks };
    setData(next); setCache(key, next); setError('');
  }, [campaignId, key]);

  useEffect(() => {
    setData(getCache<CampaignData>(key) ?? null);
    void reload();
  }, [key, reload]);

  return { data, error, missing, reload, setData };
}
