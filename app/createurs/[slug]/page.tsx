'use client';

// Page publique d'une campagne (le lien d'invitation) : la fiche de campagne de Whop Content
// Rewards (taux « par 1 000 vues », plafond, budget consommé en barre, plateformes, exigences,
// exemples) avec la candidature de Collabstr (présentation + réponse à la question de la
// marque, case « j'ai lu le brief ») et le compte créé sur place (Dub Partners).
// Captures : ref/whop-cr-UsedCR.png, ref/collabstr-campagnes.png, ref/dub-partenaire-vue.png.
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Clock, ExternalLink, Lock, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { countryName, flagEmoji } from '@/lib/countries-fr';
import { cn } from '@/lib/utils';
import {
  cdb, compact, dateFr, isMissingSchema, money, normalizeHandle, num, viewsAtCap, CAMPAIGN_STATUS, PLATFORM_LABEL,
  type Member, type PublicCampaign,
} from '@/lib/creators';
import { Field, Pill } from '@/components/creators/shared';
import { AuthPanel, Notice, PortalShell, useSessionUser } from '@/components/creators/portal';

const COUNTRIES = ['FR', 'BE', 'CH', 'CA', 'LU', 'MA', 'TN', 'DZ', 'SN', 'CI', 'US', 'GB', 'DE', 'ES', 'IT', 'PT', 'NL'];

export default function PublicCampaignPage({ params }: { params: { slug: string } }) {
  const { user, ready } = useSessionUser();
  const [c, setC] = useState<PublicCampaign | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'notfound' | 'missing' | 'error'>('loading');
  const [me, setMe] = useState<Member | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await cdb.rpc('creator_campaign_public', { p_slug: params.slug });
    if (error) { setState(isMissingSchema(error) ? 'missing' : 'error'); return; }
    const row = ((data ?? []) as PublicCampaign[])[0];
    if (!row) { setState('notfound'); return; }
    setC(row); setState('ok');
  }, [params.slug]);

  useEffect(() => { void load(); }, [load, user?.id]);
  useEffect(() => {
    if (!user || !c) { setMe(null); return; }
    void cdb.from('creator_members').select('*').eq('campaign_id', c.id).eq('user_id', user.id).maybeSingle()
      .then(({ data }: { data: Member | null }) => setMe(data));
  }, [user, c]);

  return (
    <PortalShell user={user}>
      {state === 'loading' ? (
        <div className="mx-auto w-full max-w-6xl grid lg:grid-cols-[1fr_380px] gap-6">
          <div className="h-[420px] rounded-xl border border-border/50 bg-card animate-pulse" />
          <div className="h-[320px] rounded-xl border border-border/50 bg-card animate-pulse" />
        </div>
      ) : state !== 'ok' || !c ? (
        <div className="mx-auto w-full max-w-lg text-center py-16 space-y-2">
          <p className="text-lg font-semibold">{state === 'notfound' ? 'Campagne introuvable' : state === 'missing' ? 'Page pas encore disponible' : 'Page indisponible'}</p>
          <p className="text-[14px] text-muted-foreground">
            {state === 'notfound' ? 'Ce lien ne mène à aucune campagne ouverte. Vérifie le lien reçu, ou demande-en un nouveau à l\'équipe de l\'app.'
              : state === 'missing' ? 'L\'espace créateurs n\'est pas encore ouvert sur Appolyn.'
                : 'Réessaie dans un instant.'}
          </p>
        </div>
      ) : (
        <div className="mx-auto w-full max-w-6xl grid lg:grid-cols-[minmax(0,1fr)_380px] gap-6 items-start">
          <CampaignDetails c={c} />
          <aside className="lg:sticky lg:top-6 space-y-3">
            <JoinCard c={c} me={me} ready={ready} signedIn={!!user} defaultName={(user?.user_metadata?.full_name as string | undefined) ?? ''} onJoined={async () => { await load(); }} onMember={setMe} />
          </aside>
        </div>
      )}
    </PortalShell>
  );
}

function CampaignDetails({ c }: { c: PublicCampaign }) {
  const st = CAMPAIGN_STATUS[c.status];
  const used = c.budget != null ? Math.min(Number(c.budget), Number(c.budget_used)) : Number(c.budget_used);
  const pct = c.budget ? Math.min(100, (used / Number(c.budget)) * 100) : 0;
  const cap = viewsAtCap(c);
  return (
    <div className="space-y-5 min-w-0">
      <div className="flex items-start gap-4">
        {c.app_icon
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={c.app_icon} alt="" className="h-16 w-16 rounded-[22%] border border-border/50 shrink-0" />
          : <span className="h-16 w-16 rounded-[22%] bg-accent shrink-0" />}
        <div className="min-w-0 space-y-1">
          <p className="text-[13px] text-muted-foreground">{c.app_name}{c.app_store_url && <> · <a href={c.app_store_url} target="_blank" rel="noreferrer" className="hover:text-foreground inline-flex items-center gap-1">App Store<ExternalLink className="h-3 w-3" /></a></>}</p>
          <h1 className="text-2xl md:text-[28px] font-semibold tracking-tight leading-tight break-words">{c.title}</h1>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Pill className={st.cls}>{st.label}</Pill>
            {c.platforms.map((p) => <Pill key={p} className="bg-accent text-foreground">{PLATFORM_LABEL[p] ?? p}</Pill>)}
            <Pill className="bg-accent text-foreground">{c.content_type === 'clipping' ? 'Clipping' : 'UGC'}</Pill>
            <span className="text-[12px] text-muted-foreground inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" />{c.creators_count} créateur{c.creators_count > 1 ? 's' : ''}</span>
          </div>
        </div>
      </div>

      {/* Rémunération : le bloc « Reward rate » de Whop. */}
      <section className="rounded-xl border border-border/50 bg-card p-5 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div><p className="text-xs text-muted-foreground">Pour 1 000 vues</p><p className="text-xl font-semibold tabular-nums">{money(c.rate_per_1k, c.currency)}</p></div>
          <div><p className="text-xs text-muted-foreground">À partir de</p><p className="text-xl font-semibold tabular-nums">{compact(c.min_views)} vues</p></div>
          <div><p className="text-xs text-muted-foreground">Maximum par vidéo</p><p className="text-xl font-semibold tabular-nums">{c.max_payout != null ? money(Number(c.max_payout), c.currency) : 'Aucun'}</p></div>
          <div><p className="text-xs text-muted-foreground">Vues comptées</p><p className="text-xl font-semibold tabular-nums">{c.view_window_days} jours</p></div>
        </div>
        {c.budget != null && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-[12px] text-muted-foreground"><span>{money(used, c.currency)} gagnés par les créateurs</span><span>Budget {money(Number(c.budget), c.currency)}</span></div>
            <div className="h-2 rounded-full bg-muted overflow-hidden"><div className={cn('h-full rounded-full', pct >= 90 ? 'bg-amber-500' : 'bg-primary')} style={{ width: `${pct}%` }} /></div>
          </div>
        )}
        <p className="text-[12px] text-muted-foreground">
          Exemple : une vidéo à {num(Math.max(c.min_views, 60000))} vues rapporte {money(Math.min(Number(c.max_payout ?? Infinity), Math.max(c.min_views, 60000) / 1000 * Number(c.rate_per_1k) + Number(c.flat_fee)), c.currency)}.
          {cap != null && <> Le maximum est atteint vers {compact(cap)} vues.</>}
          {Number(c.flat_fee) > 0 && <> Chaque vidéo validée qui atteint le seuil reçoit aussi {money(Number(c.flat_fee), c.currency)} de prime fixe.</>}
          {c.end_date && <> Campagne ouverte jusqu&apos;au {dateFr(c.end_date)}.</>}
        </p>
      </section>

      {c.brief.trim() && (
        <section className="rounded-xl border border-border/50 bg-card p-5 space-y-2">
          <h2 className="text-[15px] font-semibold">Le brief</h2>
          <p className="text-[14px] leading-6 whitespace-pre-wrap break-words">{c.brief}</p>
        </section>
      )}
      {(c.requirements.length > 0 || c.donts.trim()) && (
        <section className="rounded-xl border border-border/50 bg-card p-5 space-y-3">
          <h2 className="text-[15px] font-semibold">Règles de la vidéo</h2>
          {c.requirements.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {c.requirements.map((r) => <li key={r} className="inline-flex items-center gap-1.5 rounded-full border border-border/60 px-3 py-1 text-[13px]"><Check className="h-3.5 w-3.5 text-emerald-600" />{r}</li>)}
            </ul>
          )}
          {c.donts.trim() && <div className="text-[13px]"><p className="font-medium text-rose-600 mb-1">À éviter</p><p className="whitespace-pre-wrap text-muted-foreground">{c.donts}</p></div>}
        </section>
      )}
      {c.examples.length > 0 && (
        <section className="rounded-xl border border-border/50 bg-card p-5 space-y-3">
          <h2 className="text-[15px] font-semibold">Exemples à suivre</h2>
          <ul className="space-y-2">
            {c.examples.map((e, i) => (
              <li key={i} className="flex items-start gap-2 text-[13px]">
                <span className="h-5 w-5 rounded-full bg-accent text-[11px] font-semibold flex items-center justify-center shrink-0">{i + 1}</span>
                <div className="min-w-0">
                  <a href={e.url} target="_blank" rel="noreferrer" className="text-primary hover:underline break-all">{e.url.replace(/^https?:\/\//, '')}</a>
                  {e.note && <p className="text-muted-foreground">{e.note}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="rounded-xl border border-border/50 bg-card p-5 space-y-2 text-[13px] text-muted-foreground">
        <h2 className="text-[15px] font-semibold text-foreground">Comment tu es payé</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>Tu publies sur ton compte {c.dedicated_account ? 'TikTok dédié à cette app (un compte par créateur)' : 'déclaré'}, puis tu colles le lien de la vidéo dans ton espace.</li>
          <li>L&apos;équipe valide chaque vidéo. Les vues comptent pendant {c.view_window_days} jours après l&apos;envoi.</li>
          <li>Les gains s&apos;affichent dans ton espace. L&apos;équipe te paie directement et note chaque paiement.</li>
          <li>Les vues achetées, les robots ou une vidéo qui n&apos;est pas la tienne : vidéo refusée et accès retiré.</li>
        </ul>
        {c.assets_url && <p className="inline-flex items-center gap-1.5 pt-1"><Lock className="h-3.5 w-3.5" />Ressources (captures, rushs) partagées une fois accepté.</p>}
      </section>
    </div>
  );
}

function JoinCard({ c, me, ready, signedIn, defaultName, onJoined, onMember }: {
  c: PublicCampaign; me: Member | null; ready: boolean; signedIn: boolean; defaultName: string;
  onJoined: () => Promise<void>; onMember: (m: Member | null) => void;
}) {
  const [name, setName] = useState(defaultName);
  const [handle, setHandle] = useState('');
  const [country, setCountry] = useState('FR');
  const [pitch, setPitch] = useState('');
  const [answer, setAnswer] = useState('');
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { if (defaultName && !name) setName(defaultName); }, [defaultName, name]);
  const status = me?.status ?? c.my_status;
  const cleanHandle = useMemo(() => normalizeHandle(handle), [handle]);

  const box = (children: React.ReactNode) => <div className="rounded-xl border border-border/50 bg-card p-5 space-y-4">{children}</div>;

  if (!ready) return box(<div className="h-48 animate-pulse rounded-lg bg-muted" />);
  if (c.is_owner) {
    return box(<>
      <p className="text-[15px] font-semibold">C&apos;est ta campagne</p>
      <p className="text-[13px] text-muted-foreground">Voici ce que voient les créateurs qui ouvrent ton lien d&apos;invitation.</p>
      <Button asChild className="w-full"><Link href="/app/creators">Retour au tableau de bord</Link></Button>
    </>);
  }
  if (status === 'approved') {
    return box(<>
      <p className="text-[15px] font-semibold inline-flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600" />Tu fais partie de la campagne</p>
      <p className="text-[13px] text-muted-foreground">Ton lien, ton code, l&apos;accès à l&apos;app, les messages et tes gains sont dans ton espace.</p>
      <Button asChild className="w-full"><Link href={`/createurs/${c.slug}/espace`}>Ouvrir mon espace<ArrowRight className="h-4 w-4 ml-1.5" /></Link></Button>
    </>);
  }
  if (status === 'pending') {
    return box(<>
      <p className="text-[15px] font-semibold inline-flex items-center gap-2"><Clock className="h-4 w-4 text-amber-600" />Candidature envoyée</p>
      <p className="text-[13px] text-muted-foreground">L&apos;équipe de {c.app_name} la regarde. Dès qu&apos;elle t&apos;accepte, ton espace s&apos;ouvre avec ton lien et l&apos;accès à l&apos;app.</p>
      {me && <p className="text-[12px] text-muted-foreground">Envoyée le {dateFr(me.created_at)} avec @{me.tiktok_handle}.</p>}
    </>);
  }
  if (status === 'rejected' || status === 'banned') {
    return box(<>
      <p className="text-[15px] font-semibold">{status === 'banned' ? 'Tu ne participes plus à cette campagne' : 'Candidature non retenue'}</p>
      {me?.decision_reason && <p className="text-[13px] text-muted-foreground">« {me.decision_reason} »</p>}
      <p className="text-[12px] text-muted-foreground">Merci d&apos;avoir postulé.</p>
    </>);
  }
  if (c.status !== 'active') {
    return box(<>
      <p className="text-[15px] font-semibold">{c.status === 'paused' ? 'Campagne en pause' : 'Campagne terminée'}</p>
      <p className="text-[13px] text-muted-foreground">{c.status === 'paused' ? 'Elle ne prend pas de nouveaux créateurs pour le moment. Reviens plus tard.' : 'Elle ne prend plus de créateurs.'}</p>
    </>);
  }
  if (!signedIn) {
    return box(<AuthPanel returnPath={`/createurs/${c.slug}`} title="Rejoindre la campagne" subtitle="Crée ton compte en 20 secondes, puis envoie ta candidature." />);
  }

  const submit = async () => {
    setError('');
    if (!name.trim()) { setError('Indique ton prénom ou ton nom de créateur.'); return; }
    if (!/^[a-z0-9._]{2,24}$/.test(cleanHandle)) { setError('Indique ton @ TikTok (lettres, chiffres, point ou tiret bas).'); return; }
    if (c.screening_question?.trim() && !answer.trim()) { setError('Réponds à la question de l\'équipe.'); return; }
    if (!agree) { setError('Coche la case pour confirmer que tu as lu le brief.'); return; }
    setBusy(true);
    const { data, error: e } = await cdb.rpc('creator_apply', {
      p_slug: c.slug, p_display_name: name.trim(), p_tiktok_handle: cleanHandle, p_country: country === 'ZZ' ? '' : country, p_pitch: pitch.trim(), p_screening_answer: answer.trim(),
    });
    setBusy(false);
    if (e) { setError(e.message); return; }
    const { data: row } = await cdb.from('creator_members').select('*').eq('id', data as string).maybeSingle();
    onMember(row as Member | null);
    await onJoined();
    if ((row as Member | null)?.status === 'approved') window.location.href = `/createurs/${c.slug}/espace`;
  };

  return box(<>
    <div>
      <p className="text-[15px] font-semibold">{c.auto_approve ? 'Rejoindre la campagne' : 'Envoyer ma candidature'}</p>
      <p className="text-[13px] text-muted-foreground mt-0.5">{c.auto_approve ? 'Tu es accepté tout de suite.' : `L'équipe de ${c.app_name} te répond dans ton espace.`}</p>
    </div>
    <Field label="Ton prénom ou nom de créateur">
      <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Léa" />
    </Field>
    <Field label="Ton compte TikTok" hint={c.dedicated_account ? 'Un compte dédié à cette app : tu publies ces vidéos dessus, et nulle part ailleurs.' : undefined}>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[14px] text-muted-foreground">@</span>
        <Input value={handle} onChange={(e) => setHandle(e.target.value.replace(/\s/g, ''))} maxLength={40} placeholder="lea.visionbreak" className="pl-7" autoCapitalize="none" autoCorrect="off" />
      </div>
    </Field>
    <Field label="Pays">
      <Select value={country} onValueChange={setCountry}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          {COUNTRIES.map((k) => <SelectItem key={k} value={k}>{flagEmoji(k)} {countryName(k)}</SelectItem>)}
          <SelectItem value="ZZ">Autre pays</SelectItem>
        </SelectContent>
      </Select>
    </Field>
    {c.screening_question?.trim() && (
      <Field label={c.screening_question}>
        <Textarea value={answer} onChange={(e) => setAnswer(e.target.value)} rows={3} maxLength={1000} />
      </Field>
    )}
    <Field label="Pourquoi toi ? (facultatif)" hint={`${pitch.length} / 1 000. Ton style, tes vidéos qui ont marché, ton audience.`}>
      <Textarea value={pitch} onChange={(e) => setPitch(e.target.value)} rows={3} maxLength={1000} />
    </Field>
    <label className="flex items-start gap-2 text-[13px] cursor-pointer">
      <Checkbox checked={agree} onCheckedChange={(v) => setAgree(v === true)} className="mt-0.5" />
      <span>J&apos;ai lu le brief et j&apos;accepte les règles de la campagne.</span>
    </label>
    {error && <Notice tone="error">{error}</Notice>}
    <Button className="w-full" onClick={() => void submit()} disabled={busy}>{busy ? 'Envoi…' : c.auto_approve ? 'Rejoindre' : 'Envoyer ma candidature'}</Button>
  </>);
}
