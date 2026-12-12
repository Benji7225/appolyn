'use client';

// Carte d'une vidéo soumise, copiée de la file de Whop Content Rewards : en-tête « This is an
// example video · 8m ago by east » avec « Reject » / « Approve », la vidéo à gauche, à droite
// « Views 60,779 » + la date du relevé (« May 8, 8 AM »), « Estimated payout $121.55 » et la courbe
// des vues. Capture : appolyn-replay-scratch/createurs/ref/whop-cr-Submissions.png.
import { useState } from 'react';
import { Check, ExternalLink, Play, X } from 'lucide-react';
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  ago, compact, dateFr, money, num, parseVideoUrl, videoEarning, windowEnd, PLATFORM_LABEL, VIDEO_STATUS,
  type Allocation, type Campaign, type Member, type Snapshot, type Video,
} from '@/lib/creators';
import { Avatar, Pill } from '@/components/creators/shared';

export function VideoCard({
  video, member, campaign, snapshots, alloc, readOnly, onApprove, onReject, onViews,
}: {
  video: Video;
  member?: Pick<Member, 'display_name' | 'tiktok_handle' | 'tiktok_verified'>;
  campaign: Campaign;
  snapshots: Snapshot[];
  alloc?: Allocation;
  readOnly?: boolean;
  onApprove?: () => void;
  onReject?: () => void;
  onViews?: () => void;
}) {
  const [playing, setPlaying] = useState(false);
  const parsed = parseVideoUrl(video.url);
  const tiktokId = parsed?.platform === 'tiktok' && parsed.id ? parsed.id : video.platform === 'tiktok' ? video.external_id : '';
  const st = VIDEO_STATUS[video.status];
  const estimate = videoEarning(video.views, campaign);
  const earned = video.status === 'approved' ? (alloc?.earned ?? 0) : estimate;
  const belowMin = video.views < campaign.min_views;
  const closed = windowEnd(video, campaign).getTime() < Date.now();
  const points = snapshots.map((s) => ({ t: new Date(s.captured_at).getTime(), v: Number(s.views) }));

  return (
    <article className="rounded-xl border border-border/50 bg-card overflow-hidden">
      <header className="flex items-start justify-between gap-3 p-4 border-b border-border/50 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <Avatar name={member?.display_name ?? '?'} size={36} />
          <div className="min-w-0">
            <p className="text-[14px] font-medium truncate">
              {member?.display_name ?? 'Créateur'}
              {member?.tiktok_handle && <span className="text-muted-foreground font-normal"> · @{member.tiktok_handle}</span>}
            </p>
            <p className="text-[12px] text-muted-foreground">
              {PLATFORM_LABEL[video.platform] ?? video.platform} · soumise {ago(video.submitted_at)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Pill className={st.cls}>{st.label}</Pill>
          {!readOnly && video.status === 'pending' && (
            <>
              <Button size="sm" variant="outline" className="text-rose-600 hover:text-rose-600 border-rose-500/30" onClick={onReject}><X className="h-3.5 w-3.5 mr-1" />Refuser</Button>
              <Button size="sm" onClick={onApprove}><Check className="h-3.5 w-3.5 mr-1" />Valider</Button>
            </>
          )}
          {!readOnly && video.status === 'approved' && (
            <Button size="sm" variant="outline" className="text-rose-600 hover:text-rose-600" onClick={onReject}>Refuser</Button>
          )}
        </div>
      </header>

      <div className={cn('grid', playing ? 'md:grid-cols-[minmax(0,300px)_1fr]' : 'md:grid-cols-[200px_1fr]')}>
        <div className="bg-black/90 flex items-center justify-center">
          {tiktokId && playing ? (
            <iframe
              src={`https://www.tiktok.com/player/v1/${tiktokId}?music_info=1&description=1`}
              title="Vidéo TikTok"
              className="w-full aspect-[9/16] max-h-[560px]"
              allow="encrypted-media; fullscreen"
            />
          ) : (
            <div className="w-full h-full min-h-[150px] flex flex-col items-center justify-center gap-3 p-4 text-center">
              {tiktokId ? (
                <button type="button" onClick={() => setPlaying(true)} className="h-14 w-14 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors" aria-label="Lire la vidéo">
                  <Play className="h-6 w-6 text-white fill-white" />
                </button>
              ) : null}
              <a href={video.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[12px] text-white/80 hover:text-white break-all">
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />Voir sur {PLATFORM_LABEL[video.platform] ?? 'la plateforme'}
              </a>
            </div>
          )}
        </div>

        <div className="p-4 md:p-5 flex flex-col gap-4 min-w-0">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <p className="text-xs text-muted-foreground">Vues</p>
              <p className="text-2xl font-semibold tracking-tight tabular-nums">{num(video.views)}</p>
              <p className="text-[11px] text-muted-foreground/80">
                {video.views_at ? <>Relevé du {dateFr(video.views_at, true)} · {video.views_source === 'tiktok' ? 'API TikTok' : 'saisi à la main'}</> : 'Pas encore relevées'}
              </p>
            </div>
            <div className="text-right ml-auto">
              <p className="text-xs text-muted-foreground">{video.status === 'approved' ? 'Gagné' : 'Gain estimé'}</p>
              <p className="text-2xl font-semibold tracking-tight tabular-nums">{money(earned, campaign.currency)}</p>
              <p className="text-[11px] text-muted-foreground/80">
                {belowMin ? <span className="text-amber-600">Sous le seuil de {compact(campaign.min_views)} vues</span>
                  : campaign.max_payout != null && estimate >= Number(campaign.max_payout) ? 'Plafond atteint'
                    : alloc && alloc.budgetCut > 0 ? <span className="text-amber-600">Budget épuisé : {money(alloc.budgetCut, campaign.currency)} non couverts</span>
                      : `${money(campaign.rate_per_1k, campaign.currency)} / 1 000 vues`}
              </p>
            </div>
          </div>

          <div className="h-36 -mx-1">
            {points.length >= 2 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={points} margin={{ top: 6, right: 8, bottom: 0, left: 0 }}>
                  <XAxis dataKey="t" type="number" domain={['dataMin', 'dataMax']} scale="time" tickFormatter={(t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" tickLine={false} axisLine={false} minTickGap={24} />
                  <YAxis tickFormatter={(v) => compact(Number(v))} tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" tickLine={false} axisLine={false} width={40} />
                  <Tooltip
                    formatter={(v) => [num(Number(v)), 'Vues']}
                    labelFormatter={(t) => new Date(Number(t)).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    contentStyle={{ fontSize: 12, borderRadius: 8 }}
                  />
                  <Line type="monotone" dataKey="v" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 2.5 }} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full rounded-lg border border-dashed border-border/60 flex items-center justify-center text-center px-4 text-[12px] text-muted-foreground">
                {points.length === 1 ? 'Un seul relevé : la courbe apparaît au deuxième.' : 'La courbe des vues apparaît dès deux relevés.'}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap text-[12px] text-muted-foreground">
            <span>
              {closed ? `Fenêtre de gains close le ${dateFr(windowEnd(video, campaign).toISOString())}` : `Les vues comptent jusqu'au ${dateFr(windowEnd(video, campaign).toISOString())}`}
              {video.note && <> · « {video.note} »</>}
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" asChild><a href={video.url} target="_blank" rel="noreferrer"><ExternalLink className="h-3.5 w-3.5 mr-1.5" />Ouvrir</a></Button>
              {!readOnly && video.status !== 'rejected' && onViews && <Button size="sm" variant="outline" onClick={onViews}>Saisir les vues</Button>}
            </div>
          </div>
          {video.status === 'rejected' && video.reject_reason && (
            <p className="rounded-lg bg-rose-500/5 border border-rose-500/20 p-3 text-[13px] text-rose-600">Motif du refus : {video.reject_reason}</p>
          )}
        </div>
      </div>
    </article>
  );
}
