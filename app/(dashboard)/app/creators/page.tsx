'use client';

// Campagnes : la liste de Whop Content Rewards (« Content rewards », bouton « + Create content
// reward », section « Active n », carte avec barre « $121.55 of $1,000.00 to be paid out 12.1% »,
// Reward / Category / Type / Views, « 1 submissions », « Review 0 open »).
// Captures : appolyn-replay-scratch/createurs/ref/whop-cr-UsedCR.png.
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { HelpCircle, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { SkeletonBlock } from '@/components/dashboard/shell';
import { useDashboard } from '@/lib/app-context';
import { getCache, setCache } from '@/lib/cache';
import {
  cdb, allocate, compact, money, CAMPAIGN_STATUS, PLATFORM_LABEL,
  type Campaign, type CampaignStatus, type Member, type Video,
} from '@/lib/creators';
import { MissingSchema, NoCampaign, Pill, useCampaigns } from '@/components/creators/shared';
import { cn } from '@/lib/utils';

type Stats = { videos: Video[]; members: Pick<Member, 'id' | 'campaign_id' | 'status'>[] };

const ORDER: CampaignStatus[] = ['active', 'paused', 'draft', 'ended'];
const GROUP_LABEL: Record<CampaignStatus, string> = { active: 'Actives', paused: 'En pause', draft: 'Brouillons', ended: 'Terminées' };

export default function CreatorsCampaignsPage() {
  const { selectedApp, loadingApps } = useDashboard();
  const { campaigns, loading, missing, error } = useCampaigns(selectedApp?.id);
  const statsKey = `creators:stats:${selectedApp?.id ?? ''}`;
  const [stats, setStats] = useState<Stats | null>(() => getCache<Stats>(statsKey) ?? null);

  useEffect(() => {
    if (campaigns.length === 0) return;
    const ids = campaigns.map((c) => c.id);
    let cancelled = false;
    (async () => {
      const [v, m] = await Promise.all([
        cdb.from('creator_videos').select('id,campaign_id,member_id,status,views,submitted_at,reviewed_at').in('campaign_id', ids),
        cdb.from('creator_members').select('id,campaign_id,status').in('campaign_id', ids),
      ]);
      if (cancelled || v.error || m.error) return;
      const next = { videos: (v.data ?? []) as Video[], members: (m.data ?? []) as Stats['members'] };
      setStats(next); setCache(statsKey, next);
    })();
    return () => { cancelled = true; };
  }, [campaigns, statsKey]);

  const groups = useMemo(() => ORDER.map((s) => ({ s, list: campaigns.filter((c) => c.status === s) })).filter((g) => g.list.length), [campaigns]);

  const actions = (
    <div className="flex items-center gap-2 flex-wrap">
      <Popover>
        <PopoverTrigger asChild>
          <button type="button" className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground">
            <HelpCircle className="h-3.5 w-3.5" />C&apos;est quoi une campagne ?
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-80 text-[13px] leading-relaxed">
          Des créateurs publient des vidéos sur ton app depuis leurs propres comptes. Tu valides chaque vidéo, et tu les
          paies selon leurs vues : un tarif pour 1 000 vues, à partir d&apos;un seuil, avec un plafond par vidéo. Appolyn
          calcule ce que tu dois ; tu paies toi-même, en dehors d&apos;Appolyn.
        </PopoverContent>
      </Popover>
      {!missing && (
        <Button asChild size="sm">
          <Link href="/app/creators/new"><Plus className="h-4 w-4 mr-1.5" />Créer une campagne</Link>
        </Button>
      )}
    </div>
  );

  if (missing) return <MissingSchema />;
  if (loadingApps || (loading && campaigns.length === 0)) {
    return <div className="space-y-3"><SkeletonBlock rows={4} /><SkeletonBlock rows={4} /></div>;
  }
  if (!selectedApp) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-[13px] text-muted-foreground">
          Campagnes de <span className="text-foreground font-medium">{selectedApp.name}</span>
        </p>
        {actions}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 text-sm text-rose-600">
          Lecture des campagnes impossible : {error}
        </div>
      )}

      {campaigns.length === 0 && !error ? <NoCampaign /> : groups.map((g) => (
        <section key={g.s} className="space-y-2">
          <h2 className="text-[13px] font-medium text-muted-foreground">
            {GROUP_LABEL[g.s]} <span className="tabular-nums">{g.list.length}</span>
          </h2>
          <div className="space-y-3">
            {g.list.map((c) => <CampaignCard key={c.id} c={c} stats={stats} icon={selectedApp.icon_url} />)}
          </div>
        </section>
      ))}
    </div>
  );
}

function CampaignCard({ c, stats, icon }: { c: Campaign; stats: Stats | null; icon: string }) {
  const videos = (stats?.videos ?? []).filter((v) => v.campaign_id === c.id);
  const alloc = allocate(videos, c);
  const earned = Array.from(alloc.values()).reduce((s, a) => s + a.earned, 0);
  const pct = c.budget ? Math.min(100, (earned / Number(c.budget)) * 100) : null;
  const views = videos.filter((v) => v.status !== 'rejected').reduce((s, v) => s + Number(v.views), 0);
  const pending = videos.filter((v) => v.status === 'pending').length;
  const creators = (stats?.members ?? []).filter((m) => m.campaign_id === c.id && m.status === 'approved').length;
  const applicants = (stats?.members ?? []).filter((m) => m.campaign_id === c.id && m.status === 'pending').length;
  const st = CAMPAIGN_STATUS[c.status];
  const runs = c.end_date ? `Jusqu'au ${new Date(c.end_date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}` : 'Jusqu\'à épuisement du budget';

  return (
    <Link
      href={`/app/creators/campaigns/${c.id}`}
      className="block rounded-xl border border-border/50 bg-card p-4 md:p-5 hover:border-border transition-colors"
    >
      <div className="flex gap-4">
        {icon
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={icon} alt="" className="hidden sm:block h-20 w-20 rounded-2xl border border-border/50 shrink-0 object-cover" />
          : <div className="hidden sm:block h-20 w-20 rounded-2xl bg-accent shrink-0" />}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <h3 className="text-[15px] font-semibold tracking-tight min-w-0 break-words">{c.title}</h3>
            <div className="flex items-center gap-1.5 flex-wrap">
              <Pill className={st.cls}>{st.label}</Pill>
              {c.status === 'active' && <Pill className="bg-emerald-500/10 text-emerald-600">{runs}</Pill>}
            </div>
          </div>

          <div className="mt-3">
            <div className="flex items-baseline justify-between gap-3 text-[13px]">
              <span className="min-w-0">
                {c.budget != null
                  ? <><span className="font-medium tabular-nums">{money(earned, c.currency)}</span> sur {money(c.budget, c.currency)} à payer</>
                  : <><span className="font-medium tabular-nums">{money(earned, c.currency)}</span> à payer · budget non fixé</>}
              </span>
              {pct != null && <span className="tabular-nums font-medium">{pct.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %</span>}
            </div>
            <div className="mt-1.5 h-2 rounded-full bg-muted overflow-hidden">
              <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct ?? 0}%` }} />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 text-[13px]">
            <Meta label="Rémunération">
              <Pill className="bg-primary/10 text-primary text-[12px]">{money(c.rate_per_1k, c.currency)} / 1 000 vues</Pill>
            </Meta>
            <Meta label="Type">{c.content_type === 'ugc' ? 'UGC' : 'Clipping'}</Meta>
            <Meta label="Plateformes">{c.platforms.map((p) => PLATFORM_LABEL[p] ?? p).join(', ')}</Meta>
            <Meta label="Vues">{stats ? compact(views) : '…'}</Meta>
            <Meta label="Créateurs">
              {stats ? <>{creators}{applicants > 0 && <span className="text-amber-600"> · {applicants} en attente</span>}</> : '…'}
            </Meta>
            <Meta label="Vidéos">
              {stats ? <>{videos.length}{pending > 0 && <span className={cn('text-primary')}> · {pending} à valider</span>}</> : '…'}
            </Meta>
          </div>
        </div>
      </div>
    </Link>
  );
}

function Meta({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="mt-0.5 font-medium truncate">{children}</div>
    </div>
  );
}
