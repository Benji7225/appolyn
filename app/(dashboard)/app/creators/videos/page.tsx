'use client';

// Vidéos soumises : la file de validation de Whop Content Rewards (onglets Pending / Approved /
// Rejected avec compteurs, carte par soumission avec lecteur, vues et gain, « Approve » avec
// « Do not ask again », « Reject » avec motif et bannissement), budget consommé en tête
// (« $X of $Y paid out »), vues relevées pendant 30 jours (Content Rewards).
// Captures : ref/whop-cr-Submissions.png, ref/whop-cr-Approve.png, ref/whop-cr-Reject.png.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search, Video as VideoIcon, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { EmptyState, SkeletonBlock } from '@/components/dashboard/shell';
import { useDashboard } from '@/lib/app-context';
import { clearCache } from '@/lib/cache';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import {
  cdb, allocate, isMissingSchema, money, num, videoEarning,
  type Snapshot, type Video, type VideoStatus,
} from '@/lib/creators';
import {
  CampaignPicker, CountTabs, MissingSchema, NoCampaign, useCampaigns, useSelectedCampaign,
} from '@/components/creators/shared';
import { useCampaignData } from '@/components/creators/use-campaign-data';
import { VideoCard } from '@/components/creators/video-card';
import { RejectDialog } from '@/components/creators/decision-dialog';
import { ApproveDialog, ViewsDialog, shouldConfirmApprove } from '@/components/creators/views-dialog';

type Sort = 'recent' | 'views' | 'earned';
type Filter = 'all' | 'below' | 'cap';
type AutoStatus = { ready: boolean; missing: string[]; approved: number; connected: number };

const PAGE = 12;

async function authHeader(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const t = data.session?.access_token;
  return t ? { Authorization: `Bearer ${t}` } : {};
}

export default function CreatorsVideosPage() {
  const { selectedApp, loadingApps } = useDashboard();
  const { campaigns, loading, missing } = useCampaigns(selectedApp?.id);
  const [campaign, choose] = useSelectedCampaign(campaigns);
  const { data, error, missing: missing2, reload, setData } = useCampaignData(campaign?.id);
  const [snaps, setSnaps] = useState<Snapshot[]>([]);
  const [tab, setTab] = useState<VideoStatus>('pending');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('recent');
  const [filter, setFilter] = useState<Filter>('all');
  const [limit, setLimit] = useState(PAGE);
  const [approving, setApproving] = useState<Video | null>(null);
  const [rejecting, setRejecting] = useState<Video | null>(null);
  const [viewsFor, setViewsFor] = useState<Video | null>(null);
  const [auto, setAuto] = useState<AutoStatus | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');

  const loadSnaps = useCallback(async () => {
    if (!campaign) return;
    const { data: s, error: e } = await cdb.from('creator_view_snapshots')
      .select('id, video_id, views, captured_at, source').eq('campaign_id', campaign.id).order('captured_at', { ascending: true }).limit(5000);
    if (!e) setSnaps((s ?? []) as Snapshot[]);
  }, [campaign]);

  useEffect(() => { setSnaps([]); void loadSnaps(); }, [loadSnaps]);
  useEffect(() => { setLimit(PAGE); }, [tab, query, sort, filter, campaign?.id]);
  useEffect(() => {
    if (!campaign) return;
    let off = false;
    (async () => {
      try {
        const r = await fetch(`/api/creators/views/refresh?campaign=${campaign.id}`, { headers: await authHeader() });
        if (r.ok && !off) setAuto(await r.json() as AutoStatus);
      } catch { /* l'encart reste sur « saisie à la main » */ }
    })();
    return () => { off = true; };
  }, [campaign]);
  // Onglet de départ : « À valider » s'il y a de quoi faire (Whop ouvre Pending), sinon « Validées ».
  useEffect(() => {
    if (!data) return;
    if (tab === 'pending' && !data.videos.some((v) => v.status === 'pending') && data.videos.some((v) => v.status === 'approved')) setTab('approved');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaign?.id, data === null]);

  const alloc = useMemo(() => (campaign && data ? allocate(data.videos, campaign) : new Map()), [campaign, data]);
  const members = useMemo(() => new Map((data?.members ?? []).map((m) => [m.id, m])), [data]);
  const snapsBy = useMemo(() => {
    const out = new Map<string, Snapshot[]>();
    for (const s of snaps) out.set(s.video_id, [...(out.get(s.video_id) ?? []), s]);
    return out;
  }, [snaps]);
  const counts = useMemo(() => {
    const c: Record<VideoStatus, number> = { pending: 0, approved: 0, rejected: 0 };
    for (const v of data?.videos ?? []) c[v.status]++;
    return c;
  }, [data]);
  const used = useMemo(() => Array.from(alloc.values()).reduce((s, a) => s + a.earned, 0), [alloc]);

  const rows = useMemo(() => {
    if (!campaign) return [];
    const q = query.trim().toLowerCase().replace(/^@/, '');
    const list = (data?.videos ?? []).filter((v) => v.status === tab).filter((v) => {
      if (!q) return true;
      const m = members.get(v.member_id);
      return v.url.toLowerCase().includes(q) || (m?.display_name.toLowerCase().includes(q) ?? false) || (m?.tiktok_handle.includes(q) ?? false);
    }).filter((v) => {
      if (filter === 'below') return v.views < campaign.min_views;
      if (filter === 'cap') return campaign.max_payout != null && videoEarning(v.views, campaign) >= Number(campaign.max_payout);
      return true;
    });
    const gain = (v: Video) => (v.status === 'approved' ? alloc.get(v.id)?.earned ?? 0 : videoEarning(v.views, campaign));
    return [...list].sort((a, b) => (sort === 'views' ? b.views - a.views : sort === 'earned' ? gain(b) - gain(a) : b.submitted_at.localeCompare(a.submitted_at)));
  }, [campaign, data, tab, query, filter, sort, members, alloc]);

  if (missing || missing2) return <MissingSchema />;
  if (loadingApps || (loading && campaigns.length === 0)) return <SkeletonBlock rows={6} />;
  if (campaigns.length === 0) return <NoCampaign />;
  if (!campaign) return <SkeletonBlock rows={6} />;

  const patchVideo = (id: string, patch: Partial<Video>) => {
    if (data) setData({ ...data, videos: data.videos.map((v) => (v.id === id ? { ...v, ...patch } : v)) });
  };
  const after = () => { clearCache('creators:'); void reload(); };

  const approve = async (v: Video) => {
    setActionError('');
    const reviewed = new Date().toISOString();
    const { error: e } = await cdb.from('creator_videos').update({ status: 'approved', reject_reason: '', reviewed_at: reviewed }).eq('id', v.id);
    if (e) { setActionError(e.message); return; }
    patchVideo(v.id, { status: 'approved', reject_reason: '', reviewed_at: reviewed });
    after();
  };

  const reject = async (v: Video, reason: string, ban: boolean) => {
    setActionError('');
    const reviewed = new Date().toISOString();
    const { error: e } = await cdb.from('creator_videos').update({ status: 'rejected', reject_reason: reason, reviewed_at: reviewed }).eq('id', v.id);
    if (e) { setActionError(e.message); return; }
    patchVideo(v.id, { status: 'rejected', reject_reason: reason, reviewed_at: reviewed });
    if (ban) {
      // Whop « Also ban this user for botting » : le créateur est banni, ses autres vidéos en attente refusées.
      await cdb.from('creator_members').update({ status: 'banned', decision_reason: reason, decided_at: reviewed }).eq('id', v.member_id);
      await cdb.from('creator_videos').update({ status: 'rejected', reject_reason: reason, reviewed_at: reviewed }).eq('member_id', v.member_id).eq('status', 'pending');
    }
    after();
  };

  const saveViews = async (v: Video, views: number, capturedAt: string): Promise<string | null> => {
    const { error: e } = await cdb.from('creator_view_snapshots').insert({ video_id: v.id, campaign_id: v.campaign_id, views, captured_at: capturedAt, source: 'manuel' });
    if (e) return isMissingSchema(e) ? 'Les tables ne sont pas installées.' : e.message;
    await Promise.all([reload(), loadSnaps()]);
    clearCache('creators:');
    return null;
  };

  const refresh = async () => {
    setRefreshing(true); setNotice(''); setActionError('');
    try {
      const r = await fetch('/api/creators/views/refresh', {
        method: 'POST', headers: { 'Content-Type': 'application/json', ...(await authHeader()) }, body: JSON.stringify({ campaignId: campaign.id }),
      });
      const j = await r.json() as { updated?: number; notFound?: number; errors?: string[]; error?: string };
      if (!r.ok) setActionError(j.error ?? 'Relevé impossible.');
      else {
        const parts = [`${num(j.updated ?? 0)} vidéo${(j.updated ?? 0) > 1 ? 's' : ''} relevée${(j.updated ?? 0) > 1 ? 's' : ''}`];
        if (j.notFound) parts.push(`${j.notFound} introuvable${j.notFound > 1 ? 's' : ''} sur le compte connecté du créateur`);
        setNotice(parts.join(', ') + '.' + (j.errors?.length ? ' ' + j.errors.join(' ') : ''));
        await Promise.all([reload(), loadSnaps()]);
      }
    } catch { setActionError('Relevé impossible : le serveur ne répond pas.'); }
    setRefreshing(false);
  };

  const budget = campaign.budget == null ? null : Number(campaign.budget);
  const pct = budget ? Math.min(100, (used / budget) * 100) : 0;
  const approvingMember = approving ? members.get(approving.member_id)?.display_name ?? 'ce créateur' : '';

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
        <CampaignPicker campaigns={campaigns} value={campaign} onChange={choose} />
        <div className="flex items-center gap-3 text-[13px]">
          <div className="min-w-0">
            <p className="text-muted-foreground">
              <span className="text-foreground font-medium tabular-nums">{money(used, campaign.currency)}</span>
              {budget != null ? <> sur {money(budget, campaign.currency)} de budget</> : ' gagnés, sans budget fixé'}
            </p>
            {budget != null && (
              <div className="h-1.5 w-full sm:w-56 rounded-full bg-muted mt-1 overflow-hidden">
                <div className={cn('h-full rounded-full', pct >= 90 ? 'bg-amber-500' : 'bg-primary')} style={{ width: `${pct}%` }} />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Relevé des vues : automatique quand TikTok l'autorise (Content Rewards), sinon à la main. */}
      <div className={cn('rounded-lg border p-4 text-[13px] flex flex-col sm:flex-row sm:items-start gap-3',
        auto?.ready ? 'border-primary/25 bg-primary/[0.04]' : 'border-border/60 bg-card')}>
        <Zap className={cn('h-4 w-4 shrink-0 mt-0.5', auto?.ready ? 'text-primary' : 'text-muted-foreground')} />
        <div className="flex-1 min-w-0 space-y-1">
          {auto?.ready ? (
            <>
              <p className="font-medium">Relevé automatique des vues par TikTok</p>
              <p className="text-muted-foreground">{auto.connected} créateur{auto.connected > 1 ? 's' : ''} sur {auto.approved} {auto.connected > 1 ? 'ont' : 'a'} connecté leur compte TikTok. Les autres vidéos se saisissent à la main.</p>
            </>
          ) : (
            <>
              <p className="font-medium">Vues saisies à la main pour l&apos;instant</p>
              <p className="text-muted-foreground">Le relevé automatique (le créateur connecte son TikTok, Appolyn lit ses vues par l&apos;API officielle, comme Content Rewards) n&apos;est pas encore ouvert. En attendant, ouvre la vidéo, recopie le nombre de vues avec « Saisir les vues » : chaque relevé est daté et trace la courbe.</p>
              {auto && auto.missing.length > 0 && (
                <ul className="text-[12px] text-muted-foreground/90 list-disc pl-4 pt-1 space-y-0.5">
                  {auto.missing.map((m) => <li key={m}>{m}</li>)}
                </ul>
              )}
            </>
          )}
          {notice && <p className="text-emerald-600 pt-1">{notice}</p>}
        </div>
        {auto?.ready && (
          <Button size="sm" onClick={refresh} disabled={refreshing || auto.connected === 0} className="shrink-0">
            <RefreshCw className={cn('h-3.5 w-3.5 mr-1.5', refreshing && 'animate-spin')} />Relever les vues
          </Button>
        )}
      </div>

      <CountTabs
        value={tab}
        onChange={setTab}
        tabs={(['pending', 'approved', 'rejected'] as VideoStatus[]).map((s) => ({ id: s, label: s === 'pending' ? 'À valider' : s === 'approved' ? 'Validées' : 'Refusées', count: counts[s] }))}
      />

      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Créateur, @ ou lien" className="h-9 pl-8 text-[13px]" />
        </div>
        <div className="flex items-center gap-1 overflow-x-auto scrollbar-macos">
          {([['all', 'Toutes'], ['below', 'Sous le seuil'], ['cap', 'Au plafond']] as [Filter, string][]).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={cn('h-8 px-3 rounded-full text-[12px] border whitespace-nowrap transition-colors',
                filter === id ? 'border-primary/40 bg-primary/10 text-primary font-medium' : 'border-border/60 text-muted-foreground hover:text-foreground')}
            >
              {label}
            </button>
          ))}
        </div>
        <Select value={sort} onValueChange={(v) => setSort(v as Sort)}>
          <SelectTrigger className="h-9 w-full sm:w-44 text-[13px] sm:ml-auto"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="recent">Plus récentes</SelectItem>
            <SelectItem value="views">Plus de vues</SelectItem>
            <SelectItem value="earned">Plus gros gains</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {(error || actionError) && <div className="rounded-lg border border-rose-500/30 bg-rose-500/5 p-3 text-[13px] text-rose-600">{error || actionError}</div>}

      {!data ? <SkeletonBlock rows={5} /> : rows.length === 0 ? (
        <EmptyState
          icon={VideoIcon}
          title={query || filter !== 'all' ? 'Aucune vidéo ne correspond' : tab === 'pending' ? 'Aucune vidéo à valider' : tab === 'approved' ? 'Aucune vidéo validée' : 'Aucune vidéo refusée'}
          description={query || filter !== 'all' ? 'Change de recherche ou de filtre.' : tab === 'pending' ? 'Quand un créateur accepté publie sa vidéo, il colle le lien dans son espace : elle arrive ici pour que tu la valides.' : 'Change d\'onglet.'}
        />
      ) : (
        <div className="space-y-3">
          {rows.slice(0, limit).map((v) => (
            <VideoCard
              key={v.id}
              video={v}
              member={members.get(v.member_id)}
              campaign={campaign}
              snapshots={snapsBy.get(v.id) ?? []}
              alloc={alloc.get(v.id)}
              onApprove={() => (shouldConfirmApprove() ? setApproving(v) : void approve(v))}
              onReject={() => setRejecting(v)}
              onViews={() => setViewsFor(v)}
            />
          ))}
          {rows.length > limit && (
            <div className="flex justify-center">
              <Button variant="outline" size="sm" onClick={() => setLimit((l) => l + PAGE)}>Voir {Math.min(PAGE, rows.length - limit)} de plus ({rows.length - limit} restantes)</Button>
            </div>
          )}
        </div>
      )}

      <ApproveDialog
        video={approving}
        memberName={approvingMember}
        onOpenChange={(o) => { if (!o) setApproving(null); }}
        onConfirm={async () => { if (approving) await approve(approving); }}
      />
      <RejectDialog
        open={!!rejecting}
        onOpenChange={(o) => { if (!o) setRejecting(null); }}
        title={`Refuser la vidéo de ${rejecting ? members.get(rejecting.member_id)?.display_name ?? 'ce créateur' : ''} ?`}
        description="Le créateur voit le motif dans son espace. Une vidéo refusée ne gagne rien."
        required
        banLabel="Bannir aussi ce créateur de la campagne (fausses vues, vidéo volée)"
        onConfirm={async (reason, ban) => { if (rejecting) await reject(rejecting, reason, ban); }}
      />
      <ViewsDialog
        video={viewsFor}
        campaign={campaign}
        onOpenChange={(o) => { if (!o) setViewsFor(null); }}
        onSave={(views, at) => (viewsFor ? saveViews(viewsFor, views, at) : Promise.resolve(null))}
      />
    </div>
  );
}
