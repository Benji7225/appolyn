'use client';

// Fiche d'un créateur : la page partenaire de Dub (chiffres en tête « Clicks, Leads, Sales,
// Revenue, Commissions, Net revenue », tableau « Links », « Discount codes », onglets Payouts,
// panneau Profil avec pays, réseaux et réponse à la candidature, « Partner since »).
// Capture : appolyn-replay-scratch/createurs/ref/dub-partenaire-vue.png.
import Link from 'next/link';
import { BadgeCheck, ExternalLink, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { countryName, flagEmoji } from '@/lib/countries-fr';
import {
  dateFr, money, num, trackingLink, displayLink, MEMBER_STATUS, VIDEO_STATUS,
  type Allocation, type Campaign, type Member, type MemberTotals, type Payout, type Video,
} from '@/lib/creators';
import { CopyButton } from '@/components/creators/copy-button';
import { Avatar, Pill } from '@/components/creators/shared';

export function MemberSheet({
  open, onOpenChange, member, campaign, totals, videos, payouts, alloc, origin, onApprove, onReject, onBan, onMessage,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  member: Member | null;
  campaign: Campaign;
  totals: MemberTotals | null;
  videos: Video[];
  payouts: Payout[];
  alloc: Map<string, Allocation>;
  origin: string;
  onApprove: (m: Member) => void;
  onReject: (m: Member) => void;
  onBan: (m: Member) => void;
  onMessage: (m: Member) => void;
}) {
  if (!member) return null;
  const st = MEMBER_STATUS[member.status];
  const link = trackingLink(campaign, member.link_code, origin);
  const mine = videos.filter((v) => v.member_id === member.id);
  const paid = payouts.filter((p) => p.member_id === member.id);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-xl overflow-y-auto scrollbar-macos">
        <SheetHeader className="text-left">
          <div className="flex items-center gap-3">
            <Avatar name={member.display_name} size={44} />
            <div className="min-w-0">
              <SheetTitle className="truncate">{member.display_name || 'Créateur'}</SheetTitle>
              <SheetDescription className="truncate">{member.email}</SheetDescription>
            </div>
            <Pill className={`${st.cls} ml-auto`}>{st.label}</Pill>
          </div>
        </SheetHeader>

        <div className="mt-5 space-y-5 text-[13px]">
          {totals && (
            <div className="grid grid-cols-3 gap-px rounded-xl border border-border/50 bg-border/50 overflow-hidden">
              {[
                ['Vues', num(totals.views)],
                ['Clics du lien', campaign.link_mode === 'appolyn' ? num(totals.clicks) : '–'],
                ['Vidéos validées', num(totals.approved)],
                ['Gagné', money(totals.earned, campaign.currency)],
                ['Payé', money(totals.paid, campaign.currency)],
                ['Reste dû', money(totals.due, campaign.currency)],
              ].map(([l, v]) => (
                <div key={l} className="bg-card p-3">
                  <p className="text-[11px] text-muted-foreground">{l}</p>
                  <p className="font-semibold tabular-nums mt-0.5">{v}</p>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {member.status === 'pending' && <Button size="sm" onClick={() => onApprove(member)}>Accepter</Button>}
            {member.status === 'rejected' && <Button size="sm" variant="outline" onClick={() => onApprove(member)}>Accepter quand même</Button>}
            {member.status === 'approved' && (
              <Button size="sm" variant="outline" asChild>
                <Link href={`/app/creators/messages?c=${campaign.id}&m=${member.id}`} onClick={() => onMessage(member)}><MessageSquare className="h-3.5 w-3.5 mr-1.5" />Écrire</Link>
              </Button>
            )}
            {member.status === 'pending' && <Button size="sm" variant="outline" onClick={() => onReject(member)}>Refuser</Button>}
            {member.status !== 'banned' && member.status !== 'rejected' && (
              <Button size="sm" variant="ghost" className="text-rose-600 hover:text-rose-600" onClick={() => onBan(member)}>Bannir</Button>
            )}
          </div>

          <section className="space-y-2">
            <h3 className="font-semibold">Lien et code de suivi</h3>
            <div className="rounded-lg border border-border/60 divide-y divide-border/60">
              <div className="flex items-center justify-between gap-2 p-3">
                <div className="min-w-0">
                  <p className="text-[11px] text-muted-foreground">Lien</p>
                  <p className="font-medium truncate">{displayLink(link)}</p>
                </div>
                <CopyButton text={link} />
              </div>
              <div className="flex items-center justify-between gap-2 p-3">
                <div className="min-w-0">
                  <p className="text-[11px] text-muted-foreground">Code du créateur</p>
                  <p className="font-medium tabular-nums">{member.link_code}<span className="text-muted-foreground font-normal"> · jeton Apple ct=c{member.link_code}</span></p>
                </div>
                <CopyButton text={member.link_code} />
              </div>
              {campaign.offer_code && (
                <div className="p-3">
                  <p className="text-[11px] text-muted-foreground">Code offert (accès à l&apos;app)</p>
                  <p className="font-medium">{campaign.offer_code}</p>
                </div>
              )}
            </div>
            {campaign.link_mode === 'domain' && (
              <p className="text-[11px] text-muted-foreground">Ce lien passe par ton site : Appolyn ne compte pas ses clics. Pour les compter ici, choisis « Lien Appolyn » dans la campagne.</p>
            )}
          </section>

          <section className="space-y-2">
            <h3 className="font-semibold">Compte TikTok</h3>
            {member.tiktok_handle ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-border/60 p-3">
                <div className="min-w-0">
                  <p className="font-medium flex items-center gap-1.5">
                    @{member.tiktok_handle}
                    {member.tiktok_verified && <BadgeCheck className="h-4 w-4 text-primary" aria-label="Compte vérifié" />}
                  </p>
                  <p className="text-[11px] text-muted-foreground">{member.tiktok_verified ? 'Vérifié : le créateur a connecté ce compte à Appolyn.' : 'Déclaré à la candidature, pas encore connecté par le créateur.'}</p>
                </div>
                <Button asChild size="sm" variant="outline"><a href={`https://www.tiktok.com/@${member.tiktok_handle}`} target="_blank" rel="noreferrer"><ExternalLink className="h-3.5 w-3.5 mr-1.5" />Profil</a></Button>
              </div>
            ) : <p className="text-muted-foreground">Aucun compte déclaré.</p>}
          </section>

          <section className="space-y-2">
            <h3 className="font-semibold">Candidature</h3>
            <div className="rounded-lg border border-border/60 p-3 space-y-2">
              <p className="text-muted-foreground">
                {member.country && <>{flagEmoji(member.country)} {countryName(member.country)} · </>}Candidature du {dateFr(member.created_at)}
                {member.decided_at && member.status === 'approved' && <> · accepté le {dateFr(member.decided_at)}</>}
              </p>
              {member.pitch ? <p className="whitespace-pre-wrap break-words">{member.pitch}</p> : <p className="text-muted-foreground">Pas de présentation.</p>}
              {campaign.screening_question && (
                <div>
                  <p className="text-[11px] text-muted-foreground">{campaign.screening_question}</p>
                  <p className="whitespace-pre-wrap break-words">{member.screening_answer || '–'}</p>
                </div>
              )}
              {member.decision_reason && (member.status === 'rejected' || member.status === 'banned') && (
                <p className="text-rose-600">Motif : {member.decision_reason}</p>
              )}
            </div>
          </section>

          <section className="space-y-2">
            <h3 className="font-semibold">Vidéos ({mine.length})</h3>
            {mine.length === 0 ? <p className="text-muted-foreground">Aucune vidéo soumise.</p> : (
              <ul className="rounded-lg border border-border/60 divide-y divide-border/60">
                {mine.map((v) => (
                  <li key={v.id} className="flex items-center justify-between gap-2 p-3">
                    <div className="min-w-0">
                      <a href={v.url} target="_blank" rel="noreferrer" className="text-primary hover:underline truncate block">{displayLink(v.url)}</a>
                      <p className="text-[11px] text-muted-foreground">{dateFr(v.submitted_at)} · {num(v.views)} vues</p>
                    </div>
                    <div className="text-right shrink-0">
                      <Pill className={VIDEO_STATUS[v.status].cls}>{VIDEO_STATUS[v.status].label}</Pill>
                      {v.status === 'approved' && <p className="text-[12px] font-medium tabular-nums mt-1">{money(alloc.get(v.id)?.earned ?? 0, campaign.currency)}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-2">
            <h3 className="font-semibold">Paiements notés ({paid.length})</h3>
            {paid.length === 0 ? <p className="text-muted-foreground">Aucun paiement noté.</p> : (
              <ul className="rounded-lg border border-border/60 divide-y divide-border/60">
                {paid.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2 p-3">
                    <span>{dateFr(p.paid_on)}{p.method && <span className="text-muted-foreground"> · {p.method}</span>}</span>
                    <span className="font-medium tabular-nums">{money(p.amount, p.currency)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}
