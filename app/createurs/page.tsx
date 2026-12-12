'use client';

// Accueil de l'espace créateurs : connexion, puis la liste de ses campagnes avec leur statut
// (Dub Partners : « Programs », un programme par marque, statut de la candidature).
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ChevronRight, Handshake } from 'lucide-react';
import { cdb, isMissingSchema, CAMPAIGN_STATUS, MEMBER_STATUS, type CampaignStatus, type MemberStatus } from '@/lib/creators';
import { Pill } from '@/components/creators/shared';
import { AuthPanel, Notice, PortalShell, useSessionUser } from '@/components/creators/portal';

type Mine = { member_id: string; my_status: MemberStatus; campaign_id: string; slug: string; title: string; status: CampaignStatus; app_name: string; app_icon: string; joined_at: string };

export default function CreatorsHomePage() {
  const { user, ready } = useSessionUser();
  const [list, setList] = useState<Mine[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) { setList(null); return; }
    void cdb.rpc('creator_my_campaigns').then(({ data, error: e }: { data: Mine[] | null; error: { code?: string; message: string } | null }) => {
      if (e) { setError(isMissingSchema(e) ? 'L\'espace créateurs n\'est pas encore ouvert sur Appolyn.' : e.message); setList([]); return; }
      setList(data ?? []);
    });
  }, [user]);

  return (
    <PortalShell user={user}>
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Espace créateurs</h1>
          <p className="text-[14px] text-muted-foreground mt-1">Tes campagnes, tes vidéos, tes vues et tes gains, au même endroit. Tu discutes avec l&apos;équipe de l&apos;app directement ici.</p>
        </div>
        {!ready ? (
          <div className="h-40 rounded-xl border border-border/50 bg-card animate-pulse" />
        ) : !user ? (
          <div className="grid md:grid-cols-[1fr_360px] gap-6 items-start">
            <div className="rounded-xl border border-border/50 bg-card p-5 space-y-3 text-[14px]">
              <p className="font-medium">Comment ça marche</p>
              <ol className="space-y-2 text-muted-foreground list-decimal pl-5">
                <li>Tu ouvres le lien d&apos;invitation d&apos;une campagne et tu lis le brief.</li>
                <li>Tu crées ton compte et tu envoies ta candidature avec ton compte TikTok.</li>
                <li>Une fois accepté, tu reçois ton lien, ton code et l&apos;accès à l&apos;app.</li>
                <li>Tu publies, tu colles le lien de ta vidéo : tes vues et tes gains s&apos;affichent ici.</li>
              </ol>
            </div>
            <div className="rounded-xl border border-border/50 bg-card p-5">
              <AuthPanel returnPath="/createurs" title="Connecte-toi" subtitle="Avec le compte utilisé pour rejoindre ta campagne." />
            </div>
          </div>
        ) : error ? (
          <Notice tone="warn">{error}</Notice>
        ) : list === null ? (
          <div className="space-y-2">{[0, 1].map((i) => <div key={i} className="h-16 rounded-xl border border-border/50 bg-card animate-pulse" />)}</div>
        ) : list.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/60 p-8 text-center space-y-2">
            <Handshake className="h-6 w-6 text-muted-foreground mx-auto" />
            <p className="font-medium">Aucune campagne pour l&apos;instant</p>
            <p className="text-[13px] text-muted-foreground">Ouvre le lien d&apos;invitation que l&apos;équipe d&apos;une app t&apos;a envoyé pour la rejoindre.</p>
          </div>
        ) : (
          <div className="rounded-xl border border-border/50 bg-card divide-y divide-border/50 overflow-hidden">
            {list.map((c) => (
              <Link key={c.member_id} href={c.my_status === 'approved' ? `/createurs/${c.slug}/espace` : `/createurs/${c.slug}`} className="flex items-center gap-3 p-4 hover:bg-muted/40">
                {c.app_icon
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={c.app_icon} alt="" className="h-10 w-10 rounded-[22%] border border-border/50 shrink-0" />
                  : <span className="h-10 w-10 rounded-[22%] bg-accent shrink-0" />}
                <div className="min-w-0 flex-1">
                  <p className="font-medium truncate">{c.title}</p>
                  <p className="text-[12px] text-muted-foreground truncate">{c.app_name} · {CAMPAIGN_STATUS[c.status]?.label ?? c.status}</p>
                </div>
                <Pill className={MEMBER_STATUS[c.my_status].cls}>{c.my_status === 'pending' ? 'Candidature en attente' : MEMBER_STATUS[c.my_status].label}</Pill>
                <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
              </Link>
            ))}
          </div>
        )}
      </div>
    </PortalShell>
  );
}
