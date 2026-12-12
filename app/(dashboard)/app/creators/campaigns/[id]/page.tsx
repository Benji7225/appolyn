'use client';

// Page d'une campagne : la vue détaillée de Whop Content Rewards (gros bouton « See submissions (n) »,
// « PAID OUT $0 of $9.14 paid out », « TIME LEFT Runs until budget is spent », pastilles REWARD /
// CONTENT TYPE / MAX PAYOUT / PLATFORMS, REQUIREMENTS, boutons Edit et Archive en bas).
// Capture : appolyn-replay-scratch/createurs/ref/whop-cr-SubmissionsButton.png.
// Lien d'invitation public : Whop (la campagne est une page où l'on rejoint) + Collabstr (le brief se lit avant).
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, ExternalLink, MoreHorizontal, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { EmptyState, SkeletonBlock, StatCard } from '@/components/dashboard/shell';
import { useDashboard } from '@/lib/app-context';
import { clearCache } from '@/lib/cache';
import {
  cdb, allocate, compact, money, num, isMissingSchema, viewsAtCap, CAMPAIGN_STATUS, PLATFORM_LABEL,
  type Campaign, type CampaignStatus, type Member, type Video,
} from '@/lib/creators';
import { CampaignForm, type CampaignDraft } from '@/components/creators/campaign-form';
import { CopyButton } from '@/components/creators/copy-button';
import { MissingSchema, Pill } from '@/components/creators/shared';
import { SearchX } from 'lucide-react';

export default function CampaignPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { selectedApp } = useDashboard();
  const [c, setC] = useState<Campaign | null>(null);
  const [videos, setVideos] = useState<Video[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [state, setState] = useState<'loading' | 'ok' | 'missing' | 'notfound'>('loading');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [origin, setOrigin] = useState('');
  const [justPublished, setJustPublished] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
    setJustPublished(new URLSearchParams(window.location.search).get('publiee') === '1');
  }, []);

  const load = useCallback(async () => {
    const { data, error: e } = await cdb.from('creator_campaigns').select('*').eq('id', id).maybeSingle();
    if (e) { setState(isMissingSchema(e) ? 'missing' : 'notfound'); return; }
    if (!data) { setState('notfound'); return; }
    setC(data as Campaign);
    const [v, m] = await Promise.all([
      cdb.from('creator_videos').select('*').eq('campaign_id', id),
      cdb.from('creator_members').select('*').eq('campaign_id', id),
    ]);
    setVideos((v.data ?? []) as Video[]);
    setMembers((m.data ?? []) as Member[]);
    setState('ok');
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  const alloc = useMemo(() => (c ? allocate(videos, c) : new Map()), [videos, c]);
  if (state === 'missing') return <MissingSchema />;
  if (state === 'notfound') {
    return <EmptyState icon={SearchX} title="Campagne introuvable" description="Elle a peut-être été supprimée, ou elle appartient à un autre compte." action={<Link href="/app/creators" className="text-sm font-medium underline underline-offset-4">Toutes les campagnes</Link>} />;
  }
  if (!c) return <div className="space-y-3"><SkeletonBlock rows={3} /><SkeletonBlock rows={5} /></div>;

  const earned = Array.from(alloc.values()).reduce((s: number, a: { earned: number }) => s + a.earned, 0);
  const pct = c.budget ? Math.min(100, (earned / Number(c.budget)) * 100) : null;
  const pending = videos.filter((v) => v.status === 'pending').length;
  const views = videos.filter((v) => v.status !== 'rejected').reduce((s, v) => s + Number(v.views), 0);
  const approvedCreators = members.filter((m) => m.status === 'approved').length;
  const applicants = members.filter((m) => m.status === 'pending').length;
  const inviteUrl = `${origin}/createurs/${c.slug}`;
  const st = CAMPAIGN_STATUS[c.status];
  const daysLeft = c.end_date ? Math.ceil((new Date(c.end_date + 'T23:59:59').getTime() - Date.now()) / 86_400_000) : null;
  const capViews = viewsAtCap(c);

  const setStatus = async (s: CampaignStatus) => {
    const { error: e } = await cdb.from('creator_campaigns').update({ status: s }).eq('id', c.id);
    if (e) { setError(e.message); return; }
    clearCache('creators:');
    setC({ ...c, status: s });
  };

  const save = async (d: CampaignDraft) => {
    setSaving(true); setError('');
    const { error: e } = await cdb.from('creator_campaigns').update({ ...d, status: c.status }).eq('id', c.id);
    setSaving(false);
    if (e) { setError(e.message); return; }
    clearCache('creators:');
    setEditing(false);
    void load();
  };

  const remove = async () => {
    const { error: e } = await cdb.from('creator_campaigns').delete().eq('id', c.id);
    if (e) { setError(e.message); return; }
    clearCache('creators:');
    router.push('/app/creators');
  };

  if (editing) {
    const { id: _i, user_id: _u, app_id: _a, slug: _s, created_at: _c, updated_at: _up, ...draft } = c;
    return (
      <div className="space-y-4">
        <button type="button" onClick={() => setEditing(false)} className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" />Retour à la campagne
        </button>
        <CampaignForm
          initial={draft}
          appName={selectedApp?.name ?? ''}
          saving={saving}
          error={error}
          submitLabel={{ publish: 'Enregistrer les modifications' }}
          onSubmit={(d) => save(d)}
          onCancel={() => setEditing(false)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Link href="/app/creators" className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" />Toutes les campagnes
      </Link>

      {justPublished && c.status === 'active' && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4 text-[13px]">
          <p className="font-medium text-emerald-700 dark:text-emerald-500">Campagne publiée.</p>
          <p className="text-muted-foreground mt-0.5">Envoie le lien d&apos;invitation ci-dessous à tes créateurs : ils lisent le brief, créent leur compte et postulent.</p>
        </div>
      )}

      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg font-semibold tracking-tight break-words">{c.title}</h2>
            <Pill className={st.cls}>{st.label}</Pill>
          </div>
          <p className="text-[13px] text-muted-foreground mt-0.5">Créée le {new Date(c.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {c.status === 'draft' && <Button size="sm" onClick={() => setStatus('active')}>Publier</Button>}
          {c.status === 'paused' && <Button size="sm" onClick={() => setStatus('active')}>Reprendre</Button>}
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}><Pencil className="h-3.5 w-3.5 mr-1.5" />Modifier</Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="outline" aria-label="Plus d'actions"><MoreHorizontal className="h-4 w-4" /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {c.status === 'active' && <DropdownMenuItem onClick={() => setStatus('paused')}>Mettre en pause</DropdownMenuItem>}
              {c.status !== 'ended' && c.status !== 'draft' && <DropdownMenuItem onClick={() => setStatus('ended')}>Terminer la campagne</DropdownMenuItem>}
              {c.status === 'ended' && <DropdownMenuItem onClick={() => setStatus('active')}>Rouvrir</DropdownMenuItem>}
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-rose-600 focus:text-rose-600" onClick={() => setConfirmDelete(true)}>Supprimer la campagne</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {error && <div className="rounded-lg border border-rose-500/30 bg-rose-500/5 p-3 text-[13px] text-rose-600">{error}</div>}

      <Link
        href={`/app/creators/videos?c=${c.id}`}
        className="flex items-center justify-center h-11 rounded-xl border border-primary/30 bg-primary/[0.06] text-[14px] font-medium text-primary hover:bg-primary/10 transition-colors"
      >
        Voir les vidéos ({videos.length}){pending > 0 && ` · ${pending} à valider`}
      </Link>

      <div className="grid gap-4 md:grid-cols-2 rounded-xl border border-border/50 bg-card p-5">
        <div>
          <p className="text-xs text-muted-foreground uppercase tracking-wide">Dû aux créateurs</p>
          <div className="flex items-baseline justify-between gap-2 mt-1 text-[13px]">
            <span><span className="font-medium tabular-nums">{money(earned, c.currency)}</span>{c.budget != null && <> sur {money(c.budget, c.currency)}</>}</span>
            {pct != null && <span className="tabular-nums">{pct.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %</span>}
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-muted overflow-hidden"><div className="h-full bg-primary rounded-full" style={{ width: `${pct ?? 0}%` }} /></div>
        </div>
        <div>
          <p className="text-xs text-muted-foreground uppercase tracking-wide">Temps restant</p>
          <p className="mt-1 text-[13px]">
            {daysLeft == null ? 'Jusqu\'à épuisement du budget'
              : daysLeft > 0 ? `${daysLeft} jour${daysLeft > 1 ? 's' : ''}, jusqu'au ${new Date(c.end_date as string).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`
                : 'Date de fin passée'}
          </p>
          <div className="mt-1.5 h-2 rounded-full overflow-hidden bg-[repeating-linear-gradient(135deg,hsl(var(--muted))_0_6px,hsl(var(--muted-foreground)/0.15)_6px_12px)]" />
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Créateurs acceptés" value={num(approvedCreators)} sub={applicants > 0 ? <Link href={`/app/creators/members?c=${c.id}`} className="text-amber-600 hover:underline">{applicants} candidature{applicants > 1 ? 's' : ''} en attente</Link> : undefined} />
        <StatCard label="Vidéos à valider" value={num(pending)} />
        <StatCard label="Vues des vidéos" value={compact(views)} hint="Dernier relevé de chaque vidéo, refusées exclues" />
        <StatCard label="Vidéos validées" value={num(videos.filter((v) => v.status === 'approved').length)} />
      </div>

      <section className="rounded-xl border border-border/50 bg-card p-5 space-y-4">
        <div className="flex flex-wrap gap-x-8 gap-y-4">
          <Chip label="Rémunération"><Pill className="bg-primary/10 text-primary text-[12px]">{money(c.rate_per_1k, c.currency)} / 1 000 vues</Pill></Chip>
          <Chip label="Dès">{num(c.min_views)} vues</Chip>
          <Chip label="Plafond par vidéo">{c.max_payout == null ? 'Aucun' : <>{money(c.max_payout, c.currency)}{capViews ? <span className="text-muted-foreground"> · {compact(capViews)} vues</span> : null}</>}</Chip>
          {Number(c.flat_fee) > 0 && <Chip label="Bonus fixe">{money(c.flat_fee, c.currency)}</Chip>}
          <Chip label="Type">{c.content_type === 'ugc' ? 'UGC' : 'Clipping'}</Chip>
          <Chip label="Plateformes">{c.platforms.map((p) => PLATFORM_LABEL[p] ?? p).join(', ')}</Chip>
          <Chip label="Gains comptés">{c.view_window_days} jours après soumission</Chip>
          <Chip label="Code offert">{c.offer_code || <span className="text-muted-foreground">Aucun</span>}</Chip>
          <Chip label="Comptes">{c.dedicated_account ? 'Un compte TikTok dédié par créateur' : 'Libre'}</Chip>
          <Chip label="Accès">{c.auto_approve ? 'Ouvert' : 'Sur candidature'}</Chip>
        </div>
        {c.requirements.length > 0 && (
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1.5">Règles</p>
            <div className="flex flex-wrap gap-2">
              {c.requirements.map((r, i) => <span key={i} className="rounded-lg bg-accent px-2.5 py-1.5 text-[13px] break-words max-w-full">{r}</span>)}
            </div>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-border/50 bg-card p-5">
        <h3 className="text-[15px] font-semibold tracking-tight">Lien d&apos;invitation</h3>
        <p className="text-[13px] text-muted-foreground mt-0.5">
          {c.status === 'draft' ? 'Publie la campagne pour que ce lien s\'ouvre.' : c.status === 'active' ? 'Envoie-le à tes créateurs : ils lisent le brief, créent leur compte et postulent.' : 'La campagne ne prend plus de nouveaux créateurs.'}
        </p>
        <div className="mt-3 flex flex-col sm:flex-row gap-2">
          <code className="flex-1 min-w-0 rounded-lg border border-border/60 bg-muted/40 px-3 h-9 inline-flex items-center text-[13px] truncate">{inviteUrl.replace(/^https?:\/\//, '')}</code>
          <div className="flex gap-2">
            <CopyButton text={inviteUrl} label="Copier le lien" />
            <Button asChild size="sm" variant="outline"><a href={inviteUrl} target="_blank" rel="noreferrer"><ExternalLink className="h-3.5 w-3.5 mr-1.5" />Ouvrir</a></Button>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-border/50 bg-card p-5 space-y-4">
        <h3 className="text-[15px] font-semibold tracking-tight">Brief</h3>
        <p className="text-[13px] whitespace-pre-wrap leading-relaxed break-words">{c.brief.trim() || <span className="text-muted-foreground">Aucun brief pour l&apos;instant.</span>}</p>
        {c.donts.trim() && (
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">À éviter</p>
            <p className="text-[13px] whitespace-pre-wrap leading-relaxed break-words">{c.donts}</p>
          </div>
        )}
        {c.examples.length > 0 && (
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Exemples</p>
            <ul className="space-y-1">
              {c.examples.map((e, i) => (
                <li key={i} className="text-[13px] min-w-0">
                  <a href={e.url} target="_blank" rel="noreferrer" className="text-primary hover:underline break-all">{e.url}</a>
                  {e.note && <span className="text-muted-foreground"> · {e.note}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
        {c.assets_url && (
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Ressources</p>
            <a href={c.assets_url} target="_blank" rel="noreferrer" className="text-[13px] text-primary hover:underline break-all">{c.assets_url}</a>
          </div>
        )}
        {c.screening_question && (
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Question aux candidats</p>
            <p className="text-[13px]">{c.screening_question}</p>
          </div>
        )}
      </section>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer « {c.title} » ?</AlertDialogTitle>
            <AlertDialogDescription>
              Les candidatures, les vidéos, les messages et les paiements notés de cette campagne seront effacés. Le lien
              d&apos;invitation et les liens de suivi ne marcheront plus. Pour garder l&apos;historique, termine-la plutôt.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction className="bg-rose-600 hover:bg-rose-600/90" onClick={remove}>Supprimer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Chip({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground uppercase tracking-wide">{label}</p>
      <div className="mt-1 text-[13px] font-medium">{children}</div>
    </div>
  );
}
