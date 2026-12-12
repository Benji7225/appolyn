'use client';

// Messages : les salons de la campagne et une discussion privée par créateur, façon Discord,
// avec la fiche du créateur à droite de sa discussion (Dub Partners « Messages »).
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { BadgeCheck, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SkeletonBlock } from '@/components/dashboard/shell';
import { useDashboard } from '@/lib/app-context';
import { supabase } from '@/lib/supabase';
import { allocate, memberTotals, money, num, MEMBER_STATUS } from '@/lib/creators';
import {
  Avatar, CampaignPicker, MissingSchema, NoCampaign, Pill, useCampaigns, useSelectedCampaign,
} from '@/components/creators/shared';
import { useCampaignData } from '@/components/creators/use-campaign-data';
import { CreatorChat } from '@/components/creators/chat';

export default function CreatorsMessagesPage() {
  const { selectedApp, loadingApps } = useDashboard();
  const { campaigns, loading, missing } = useCampaigns(selectedApp?.id);
  const [campaign, choose] = useSelectedCampaign(campaigns);
  const { data, missing: missing2 } = useCampaignData(campaign?.id);
  const [userId, setUserId] = useState('');
  const [initialMember, setInitialMember] = useState<string | null>(null);

  useEffect(() => {
    void supabase.auth.getUser().then(({ data: d }) => setUserId(d.user?.id ?? ''));
    try { setInitialMember(new URLSearchParams(window.location.search).get('m')); } catch { /* ignore */ }
  }, []);

  const alloc = useMemo(() => (campaign && data ? allocate(data.videos, campaign) : new Map()), [campaign, data]);
  const people = useMemo(() => (data?.members ?? []).map((m) => ({
    id: m.id, name: m.display_name || m.email || 'Créateur', handle: m.tiktok_handle, approved: m.status === 'approved',
  })), [data]);

  if (missing || missing2) return <MissingSchema />;
  if (loadingApps || (loading && campaigns.length === 0)) return <SkeletonBlock rows={6} />;
  if (campaigns.length === 0) return <NoCampaign />;
  if (!campaign || !userId) return <SkeletonBlock rows={6} />;

  const aside = (memberId: string) => {
    const m = data?.members.find((x) => x.id === memberId);
    if (!m) return null;
    const t = memberTotals(m.id, data?.videos ?? [], alloc, data?.payouts ?? [], data?.clicks[m.id] ?? 0);
    const st = MEMBER_STATUS[m.status];
    return (
      <div className="p-4 space-y-4 text-[13px]">
        <div className="flex flex-col items-center text-center gap-2 pt-2">
          <Avatar name={m.display_name} size={56} />
          <div>
            <p className="text-[15px] font-semibold">{m.display_name}</p>
            {m.tiktok_handle && (
              <a href={`https://www.tiktok.com/@${m.tiktok_handle}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground">
                @{m.tiktok_handle}{m.tiktok_verified && <BadgeCheck className="h-3.5 w-3.5 text-primary" />}<ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
          <Pill className={st.cls}>{st.label}</Pill>
        </div>
        <dl className="grid grid-cols-2 gap-2">
          {[
            ['Vues', num(t.views)],
            ['Vidéos validées', num(t.approved)],
            ['Gagné', money(t.earned, campaign.currency)],
            ['Reste dû', money(t.due, campaign.currency)],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg border border-border/50 p-2.5">
              <dt className="text-[11px] text-muted-foreground">{k}</dt>
              <dd className="font-semibold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="space-y-1 text-muted-foreground">
          <p>Code de suivi : <span className="text-foreground font-mono">{m.link_code}</span></p>
          <p>Clics sur son lien : <span className="text-foreground tabular-nums">{num(t.clicks)}</span></p>
          {m.email && <p className="truncate">E-mail : <span className="text-foreground">{m.email}</span></p>}
        </div>
        <Button asChild variant="outline" size="sm" className="w-full">
          <Link href={`/app/creators/members?c=${campaign.id}`}>Voir sa fiche</Link>
        </Button>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
        <CampaignPicker campaigns={campaigns} value={campaign} onChange={choose} />
        <p className="text-[12px] text-muted-foreground">Les créateurs acceptés voient les salons et leur discussion privée depuis leur espace.</p>
      </div>
      <CreatorChat
        key={campaign.id}
        campaign={campaign}
        appName={selectedApp?.name ?? 'ton app'}
        me={{ userId, isOwner: true }}
        people={people}
        initialMember={initialMember}
        aside={aside}
      />
    </div>
  );
}
