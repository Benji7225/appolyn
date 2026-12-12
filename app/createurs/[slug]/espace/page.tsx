'use client';

// Espace du créateur dans une campagne. Copié de Dub Partners (tableau de bord du partenaire :
// son lien et sa clé à copier, clics, gains, paiements reçus, messages avec la marque) et de
// Whop Content Rewards / Content Rewards (« Submit » d'un lien de vidéo publiée sur le compte
// connecté, statut de chaque soumission, vues et gains, motif de refus visible).
// Captures : ref/dub-partenaire-vue.png, ref/dub-partenaire-liens.png, ref/whop-cr-SubmissionsButton.png.
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck, Clock, ExternalLink, Gift, Link2, MessagesSquare, Plus, ScrollText, Trash2, Video as VideoIcon, Wallet,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import {
  cdb, allocate, appleIdFrom, dateFr, isMissingSchema, memberTotals, money, num, parseVideoUrl, redeemLink, trackingLink,
  CAMPAIGN_STATUS, PLATFORM_LABEL,
  type Campaign, type Member, type Payout, type PublicCampaign, type Snapshot, type Video,
} from '@/lib/creators';
import { CountTabs, Pill } from '@/components/creators/shared';
import { CopyButton } from '@/components/creators/copy-button';
import { VideoCard } from '@/components/creators/video-card';
import { CreatorChat } from '@/components/creators/chat';
import { AuthPanel, Notice, PortalShell, useSessionUser } from '@/components/creators/portal';

type Tab = 'brief' | 'messages' | 'videos' | 'gains';
type Readiness = { ready: boolean; missing: string[] };

async function authHeader(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const t = data.session?.access_token;
  return t ? { Authorization: `Bearer ${t}` } : {};
}

export default function CreatorSpacePage({ params }: { params: { slug: string } }) {
  const { user, ready } = useSessionUser();
  const [pub, setPub] = useState<PublicCampaign | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'notfound' | 'missing'>('loading');
  const [member, setMember] = useState<Member | null | undefined>(undefined);
  const [full, setFull] = useState<Campaign | null>(null);
  const [videos, setVideos] = useState<Video[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [snaps, setSnaps] = useState<Snapshot[]>([]);
  const [clicks, setClicks] = useState(0);
  const [tab, setTab] = useState<Tab>('videos');
  const [origin, setOrigin] = useState('');
  const [flash, setFlash] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => { setOrigin(window.location.origin); }, []);

  const load = useCallback(async () => {
    if (!user) return;
    const { data, error } = await cdb.rpc('creator_campaign_public', { p_slug: params.slug });
    if (error) { setState(isMissingSchema(error) ? 'missing' : 'notfound'); return; }
    const p = ((data ?? []) as PublicCampaign[])[0];
    if (!p) { setState('notfound'); return; }
    setPub(p); setState('ok');
    const { data: m } = await cdb.from('creator_members').select('*').eq('campaign_id', p.id).eq('user_id', user.id).maybeSingle();
    setMember((m as Member | null) ?? null);
    if (!m || (m as Member).status !== 'approved') return;
    const [c, v, pay, s, k] = await Promise.all([
      cdb.from('creator_campaigns').select('*').eq('id', p.id).maybeSingle(),
      cdb.from('creator_videos').select('*').eq('member_id', (m as Member).id).order('submitted_at', { ascending: false }),
      cdb.from('creator_payouts').select('*').eq('member_id', (m as Member).id).order('paid_on', { ascending: false }),
      cdb.from('creator_view_snapshots').select('id, video_id, views, captured_at, source').eq('campaign_id', p.id).order('captured_at', { ascending: true }).limit(3000),
      cdb.from('creator_link_clicks').select('id', { count: 'exact', head: true }).eq('member_id', (m as Member).id).eq('is_bot', false),
    ]);
    setFull((c.data as Campaign | null) ?? null);
    setVideos((v.data ?? []) as Video[]);
    setPayouts((pay.data ?? []) as Payout[]);
    setSnaps((s.data ?? []) as Snapshot[]);
    setClicks(k.count ?? 0);
  }, [params.slug, user]);

  useEffect(() => { void load(); }, [load]);

  // Retour de la connexion TikTok : la pastille « vérifié » se pose sur la fiche.
  useEffect(() => {
    if (!user) return;
    const q = new URLSearchParams(window.location.search);
    const openId = q.get('tiktok');
    const m = q.get('m');
    const err = q.get('tiktok_error');
    if (!openId && !err) return;
    window.history.replaceState(null, '', window.location.pathname);
    if (err) { setFlash({ tone: 'error', text: `Connexion TikTok impossible : ${err}` }); return; }
    void cdb.rpc('creator_link_tiktok', { p_member: m, p_open_id: openId }).then(({ error }: { error: { message: string } | null }) => {
      setFlash(error ? { tone: 'error', text: error.message } : { tone: 'ok', text: 'Ton compte TikTok est connecté : tes vues seront relevées automatiquement.' });
      void load();
    });
  }, [user, load]);

  if (!ready) return <PortalShell user={null}><div className="mx-auto w-full max-w-6xl h-64 rounded-xl border border-border/50 bg-card animate-pulse" /></PortalShell>;
  if (!user) {
    return (
      <PortalShell user={null}>
        <div className="mx-auto w-full max-w-sm rounded-xl border border-border/50 bg-card p-5">
          <AuthPanel returnPath={`/createurs/${params.slug}/espace`} title="Connecte-toi à ton espace" subtitle="Avec le compte utilisé pour rejoindre la campagne." />
        </div>
      </PortalShell>
    );
  }
  if (state !== 'ok' || !pub || member === undefined) {
    return (
      <PortalShell user={user}>
        {state === 'loading' || (state === 'ok' && member === undefined) ? (
          <div className="mx-auto w-full max-w-6xl space-y-4"><div className="h-28 rounded-xl border border-border/50 bg-card animate-pulse" /><div className="h-64 rounded-xl border border-border/50 bg-card animate-pulse" /></div>
        ) : (
          <div className="mx-auto max-w-lg text-center py-16 space-y-2">
            <p className="text-lg font-semibold">{state === 'missing' ? 'Espace pas encore disponible' : 'Campagne introuvable'}</p>
            <p className="text-[14px] text-muted-foreground">{state === 'missing' ? 'L\'espace créateurs n\'est pas encore ouvert sur Appolyn.' : 'Ce lien ne mène à aucune campagne ouverte.'}</p>
            <Button asChild variant="outline" size="sm"><Link href="/createurs">Mes campagnes</Link></Button>
          </div>
        )}
      </PortalShell>
    );
  }
  if (!member || member.status !== 'approved') {
    return (
      <PortalShell user={user}>
        <div className="mx-auto max-w-lg py-12 space-y-4 text-center">
          {!member ? (
            <>
              <p className="text-lg font-semibold">Tu ne fais pas encore partie de cette campagne</p>
              <Button asChild><Link href={`/createurs/${pub.slug}`}>Voir la campagne et postuler</Link></Button>
            </>
          ) : member.status === 'pending' ? (
            <>
              <Clock className="h-8 w-8 text-amber-600 mx-auto" />
              <p className="text-lg font-semibold">Candidature en attente</p>
              <p className="text-[14px] text-muted-foreground">L&apos;équipe de {pub.app_name} regarde ta candidature (envoyée le {dateFr(member.created_at)}). Ton espace s&apos;ouvre ici dès qu&apos;elle t&apos;accepte.</p>
              <Button asChild variant="outline"><Link href={`/createurs/${pub.slug}`}>Relire le brief</Link></Button>
            </>
          ) : (
            <>
              <p className="text-lg font-semibold">{member.status === 'banned' ? 'Tu ne participes plus à cette campagne' : 'Candidature non retenue'}</p>
              {member.decision_reason && <p className="text-[14px] text-muted-foreground">« {member.decision_reason} »</p>}
            </>
          )}
        </div>
      </PortalShell>
    );
  }

  return (
    <PortalShell user={user}>
      <Space
        pub={pub} full={full} member={member} videos={videos} payouts={payouts} snaps={snaps} clicks={clicks}
        origin={origin} tab={tab} setTab={setTab} flash={flash} setFlash={setFlash} userId={user.id} reload={load}
      />
    </PortalShell>
  );
}

function Space({
  pub, full, member, videos, payouts, snaps, clicks, origin, tab, setTab, flash, setFlash, userId, reload,
}: {
  pub: PublicCampaign; full: Campaign | null; member: Member; videos: Video[]; payouts: Payout[]; snaps: Snapshot[]; clicks: number;
  origin: string; tab: Tab; setTab: (t: Tab) => void; flash: { tone: 'ok' | 'error'; text: string } | null;
  setFlash: (f: { tone: 'ok' | 'error'; text: string } | null) => void; userId: string; reload: () => Promise<void>;
}) {
  const campaign: Campaign | null = full;
  const alloc = useMemo(() => (campaign ? allocate(videos, campaign) : new Map()), [campaign, videos]);
  const totals = memberTotals(member.id, videos, alloc, payouts, clicks);
  const st = CAMPAIGN_STATUS[pub.status];
  const link = campaign ? trackingLink(campaign, member.link_code, origin) : '';
  const appleId = appleIdFrom(pub.app_store_url);
  const offer = campaign?.offer_code ? redeemLink(appleId, campaign.offer_code) : null;
  const snapsBy = useMemo(() => {
    const out = new Map<string, Snapshot[]>();
    for (const s of snaps) out.set(s.video_id, [...(out.get(s.video_id) ?? []), s]);
    return out;
  }, [snaps]);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5">
      <div className="flex items-start gap-4 flex-wrap">
        {pub.app_icon
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={pub.app_icon} alt="" className="h-12 w-12 rounded-[22%] border border-border/50 shrink-0" />
          : <span className="h-12 w-12 rounded-[22%] bg-accent shrink-0" />}
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-muted-foreground">{pub.app_name} · <Link href={`/createurs/${pub.slug}`} className="hover:text-foreground">page de la campagne</Link></p>
          <h1 className="text-xl md:text-2xl font-semibold tracking-tight break-words">{pub.title}</h1>
        </div>
        <Pill className={st.cls}>{st.label}</Pill>
      </div>

      {flash && <Notice tone={flash.tone}><div className="flex items-start gap-2"><span className="flex-1">{flash.text}</span><button type="button" onClick={() => setFlash(null)} className="text-[12px] opacity-70">Fermer</button></div></Notice>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          ['Vues', num(totals.views), `${totals.approved} vidéo${totals.approved > 1 ? 's' : ''} validée${totals.approved > 1 ? 's' : ''}`],
          ['Gagné', money(totals.earned, pub.currency), `${money(pub.rate_per_1k, pub.currency)} / 1 000 vues dès ${num(pub.min_views)}`],
          ['Déjà reçu', money(totals.paid, pub.currency), `${payouts.length} paiement${payouts.length > 1 ? 's' : ''}`],
          ['À recevoir', money(totals.due, pub.currency), 'payé par l\'équipe de l\'app'],
        ].map(([k, v, h]) => (
          <div key={k} className="rounded-xl border border-border/50 bg-card p-4">
            <p className="text-xs text-muted-foreground">{k}</p>
            <p className="text-2xl font-semibold tracking-tight mt-1 tabular-nums">{v}</p>
            <p className="text-[11px] text-muted-foreground/80 mt-1">{h}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-3">
        <div className="rounded-xl border border-border/50 bg-card p-4 space-y-2 min-w-0">
          <p className="text-[13px] font-medium inline-flex items-center gap-1.5"><Link2 className="h-4 w-4 text-muted-foreground" />Ton lien</p>
          <div className="flex items-center gap-2 min-w-0">
            <code className="flex-1 min-w-0 truncate rounded-md bg-muted px-2.5 py-1.5 text-[13px]">{link.replace(/^https?:\/\//, '')}</code>
            <CopyButton text={link} />
          </div>
          <p className="text-[11px] text-muted-foreground">Code {member.link_code} · {campaign?.link_mode === 'domain' ? 'mets ce lien dans ta bio' : `${num(clicks)} clic${clicks > 1 ? 's' : ''}`}</p>
        </div>
        <div className="rounded-xl border border-border/50 bg-card p-4 space-y-2 min-w-0">
          <p className="text-[13px] font-medium inline-flex items-center gap-1.5"><Gift className="h-4 w-4 text-muted-foreground" />Accès à l&apos;app offert</p>
          {campaign?.offer_code ? (
            <>
              <div className="flex items-center gap-2">
                <code className="flex-1 min-w-0 truncate rounded-md bg-muted px-2.5 py-1.5 text-[13px] font-semibold">{campaign.offer_code}</code>
                <CopyButton text={campaign.offer_code} />
              </div>
              {offer
                ? <a href={offer} target="_blank" rel="noreferrer" className="text-[12px] text-primary hover:underline inline-flex items-center gap-1">Activer le code sur l&apos;App Store<ExternalLink className="h-3 w-3" /></a>
                : <p className="text-[11px] text-muted-foreground">À saisir dans l&apos;App Store, « Utiliser une carte cadeau ou un code ».</p>}
            </>
          ) : <p className="text-[12px] text-muted-foreground">L&apos;équipe te donne l&apos;accès dans les messages.</p>}
        </div>
        <TikTokCard member={member} onFlash={setFlash} />
      </div>

      <CountTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'videos' as Tab, label: 'Mes vidéos', count: videos.length, icon: <VideoIcon className="h-3.5 w-3.5" /> },
          { id: 'messages' as Tab, label: 'Messages', icon: <MessagesSquare className="h-3.5 w-3.5" /> },
          { id: 'brief' as Tab, label: 'Brief', icon: <ScrollText className="h-3.5 w-3.5" /> },
          { id: 'gains' as Tab, label: 'Gains', count: payouts.length, icon: <Wallet className="h-3.5 w-3.5" /> },
        ]}
      />

      {tab === 'videos' && campaign && (
        <div className="space-y-4">
          <SubmitVideo campaign={campaign} pub={pub} member={member} onDone={reload} />
          {videos.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/60 p-8 text-center text-[13px] text-muted-foreground">
              Aucune vidéo envoyée. Publie ta vidéo sur TikTok, copie son lien et colle-le ci-dessus.
            </div>
          ) : videos.map((v) => (
            <div key={v.id} className="space-y-1.5">
              <VideoCard video={v} member={member} campaign={campaign} snapshots={snapsBy.get(v.id) ?? []} alloc={alloc.get(v.id)} readOnly />
              {v.status === 'pending' && (
                <div className="flex justify-end">
                  <button type="button" className="text-[12px] text-muted-foreground hover:text-rose-600 inline-flex items-center gap-1" onClick={async () => {
                    const { error } = await cdb.from('creator_videos').delete().eq('id', v.id);
                    if (error) setFlash({ tone: 'error', text: error.message }); else await reload();
                  }}><Trash2 className="h-3.5 w-3.5" />Retirer cette vidéo</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {tab === 'messages' && (
        <CreatorChat campaign={pub} appName={pub.app_name} me={{ userId, isOwner: false, memberId: member.id }} className="h-[72dvh] min-h-[480px]" />
      )}
      {tab === 'brief' && (
        <div className="space-y-3">
          <div className="rounded-xl border border-border/50 bg-card p-5 space-y-2">
            <h2 className="text-[15px] font-semibold">Le brief</h2>
            <p className="text-[14px] leading-6 whitespace-pre-wrap break-words">{pub.brief || 'Pas de brief écrit : demande à l\'équipe dans les messages.'}</p>
          </div>
          {(pub.requirements.length > 0 || pub.donts.trim()) && (
            <div className="rounded-xl border border-border/50 bg-card p-5 space-y-2 text-[13px]">
              <h2 className="text-[15px] font-semibold">Règles</h2>
              {pub.requirements.length > 0 && <ul className="list-disc pl-5 space-y-1">{pub.requirements.map((r) => <li key={r}>{r}</li>)}</ul>}
              {pub.donts.trim() && <p className="text-muted-foreground whitespace-pre-wrap"><span className="text-rose-600 font-medium">À éviter : </span>{pub.donts}</p>}
            </div>
          )}
          {pub.examples.length > 0 && (
            <div className="rounded-xl border border-border/50 bg-card p-5 space-y-2 text-[13px]">
              <h2 className="text-[15px] font-semibold">Exemples</h2>
              {pub.examples.map((e, i) => <p key={i}><a href={e.url} target="_blank" rel="noreferrer" className="text-primary hover:underline break-all">{e.url.replace(/^https?:\/\//, '')}</a>{e.note && <span className="text-muted-foreground"> · {e.note}</span>}</p>)}
            </div>
          )}
          {campaign?.assets_url && (
            <a href={campaign.assets_url} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-xl border border-border/50 bg-card p-4 text-[13px] hover:border-primary/40">
              <ExternalLink className="h-4 w-4 text-muted-foreground" /><span className="flex-1">Ressources de la campagne (captures, rushs, charte)</span>
            </a>
          )}
        </div>
      )}
      {tab === 'gains' && (
        <div className="space-y-3">
          <div className="rounded-lg border border-primary/25 bg-primary/[0.04] p-4 text-[13px] text-muted-foreground">
            Chaque vidéo validée rapporte {money(pub.rate_per_1k, pub.currency)} les 1 000 vues dès {num(pub.min_views)} vues{pub.max_payout != null ? `, jusqu'à ${money(Number(pub.max_payout), pub.currency)}` : ''}. Les vues comptent {pub.view_window_days} jours après l&apos;envoi. L&apos;équipe de {pub.app_name} te paie directement et note chaque paiement ici.
          </div>
          {payouts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/60 p-8 text-center text-[13px] text-muted-foreground">Aucun paiement reçu pour l&apos;instant.</div>
          ) : (
            <div className="rounded-xl border border-border/50 bg-card overflow-hidden">
              <div className="overflow-x-auto scrollbar-macos">
                <table className="w-full text-[13px] min-w-[420px]">
                  <thead><tr className="border-b border-border/50 text-left text-[12px] text-muted-foreground"><th className="font-medium px-4 py-2.5">Date</th><th className="font-medium px-4 py-2.5">Moyen</th><th className="font-medium px-4 py-2.5">Note</th><th className="font-medium px-4 py-2.5 text-right">Montant</th></tr></thead>
                  <tbody>
                    {payouts.map((p) => (
                      <tr key={p.id} className="border-b border-border/40 last:border-0">
                        <td className="px-4 py-3">{dateFr(p.paid_on)}</td>
                        <td className="px-4 py-3 text-muted-foreground">{p.method || '—'}</td>
                        <td className="px-4 py-3 text-muted-foreground">{p.note || '—'}</td>
                        <td className="px-4 py-3 text-right font-medium tabular-nums">{money(Number(p.amount), p.currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function TikTokCard({ member, onFlash }: { member: Member; onFlash: (f: { tone: 'ok' | 'error'; text: string } | null) => void }) {
  const [ready, setReady] = useState<Readiness | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void (async () => {
      try {
        const r = await fetch('/api/creators/tiktok/start', { headers: await authHeader() });
        if (r.ok) setReady(await r.json() as Readiness);
      } catch { /* état inconnu : on n'affiche pas le bouton */ }
    })();
  }, []);
  const connect = async () => {
    setBusy(true);
    try {
      const r = await fetch('/api/creators/tiktok/start', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await authHeader()) }, body: JSON.stringify({ memberId: member.id }) });
      const j = await r.json() as { url?: string; error?: string };
      if (j.url) { window.location.href = j.url; return; }
      onFlash({ tone: 'error', text: j.error ?? 'Connexion TikTok impossible.' });
    } catch { onFlash({ tone: 'error', text: 'Connexion TikTok impossible.' }); }
    setBusy(false);
  };
  return (
    <div className="rounded-xl border border-border/50 bg-card p-4 space-y-2 min-w-0">
      <p className="text-[13px] font-medium">Ton compte TikTok</p>
      <p className="text-[14px] inline-flex items-center gap-1.5">
        @{member.tiktok_handle || '?'}
        {member.tiktok_verified ? <BadgeCheck className="h-4 w-4 text-primary" /> : null}
      </p>
      {member.tiktok_verified ? (
        <p className="text-[11px] text-muted-foreground">Connecté : tes vues sont relevées automatiquement par TikTok.</p>
      ) : ready?.ready ? (
        <Button size="sm" variant="outline" onClick={() => void connect()} disabled={busy}>Connecter mon TikTok</Button>
      ) : (
        <p className="text-[11px] text-muted-foreground">Le relevé automatique par TikTok n&apos;est pas encore ouvert : l&apos;équipe relève tes vues à la main en attendant.</p>
      )}
    </div>
  );
}

// « Submit » de Whop : un lien de vidéo publiée, vérifié avant l'envoi (plateforme de la
// campagne, vidéo du compte déclaré, pas de doublon).
function SubmitVideo({ campaign, pub, member, onDone }: { campaign: Campaign; pub: PublicCampaign; member: Member; onDone: () => Promise<void> }) {
  const [url, setUrl] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const closed = campaign.status !== 'active';

  const submit = async () => {
    setError(''); setOk('');
    let p = parseVideoUrl(url);
    if (!p || !p.platform) { setError('Colle le lien complet de ta vidéo publiée (TikTok, Instagram ou YouTube).'); return; }
    setBusy(true);
    if (p.platform === 'tiktok' && p.short) {
      try {
        const r = await fetch('/api/creators/resolve', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await authHeader()) }, body: JSON.stringify({ url: p.canonical }) });
        const j = await r.json() as { url?: string; error?: string };
        p = j.url ? parseVideoUrl(j.url) : null;
        if (!p) { setError(j.error ?? 'Lien court illisible : ouvre la vidéo et copie son lien complet.'); setBusy(false); return; }
      } catch { setError('Lien court illisible : ouvre la vidéo et copie son lien complet.'); setBusy(false); return; }
    }
    if (!p.platform || !campaign.platforms.includes(p.platform)) {
      setError(`Cette campagne accepte seulement : ${campaign.platforms.map((x) => PLATFORM_LABEL[x] ?? x).join(', ')}.`); setBusy(false); return;
    }
    if (p.platform === 'tiktok' && member.tiktok_handle && p.handle && p.handle !== member.tiktok_handle) {
      setError(`Cette vidéo est publiée par @${p.handle}, pas par ton compte @${member.tiktok_handle}. Publie-la sur ton compte de la campagne.`); setBusy(false); return;
    }
    const { error: e } = await cdb.from('creator_videos').insert({
      campaign_id: campaign.id, member_id: member.id, url: p.canonical, platform: p.platform, external_id: p.id, author_handle: p.handle, note: note.trim(),
    });
    setBusy(false);
    if (e) { setError(e.code === '23505' ? 'Cette vidéo est déjà envoyée.' : e.message); return; }
    setUrl(''); setNote('');
    setOk(`Vidéo envoyée. L'équipe de ${pub.app_name} la valide, puis tes vues s'affichent ici.`);
    await onDone();
  };

  return (
    <div className="rounded-xl border border-border/50 bg-card p-4 space-y-3">
      <p className="text-[14px] font-medium inline-flex items-center gap-1.5"><Plus className="h-4 w-4" />Envoyer une vidéo publiée</p>
      {closed ? (
        <p className="text-[13px] text-muted-foreground">La campagne {pub.status === 'paused' ? 'est en pause' : 'est terminée'} : on ne peut plus envoyer de vidéo.</p>
      ) : (
        <>
          <div className="flex flex-col sm:flex-row gap-2">
            <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.tiktok.com/@toncompte/video/…" className="flex-1" inputMode="url" autoCapitalize="none" />
            <Button onClick={() => void submit()} disabled={busy || !url.trim()} className={cn('sm:w-40')}>{busy ? 'Vérification…' : 'Envoyer'}</Button>
          </div>
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Un mot pour l'équipe (facultatif)" maxLength={300} />
          {error && <Notice tone="error">{error}</Notice>}
          {ok && <Notice tone="ok">{ok}</Notice>}
        </>
      )}
    </div>
  );
}
