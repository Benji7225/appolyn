'use client';

// Créateurs : la liste des partenaires et des candidatures de Dub Partners (onglets Pending /
// Approved / Rejected, recherche par nom, e-mail ou lien, sélection multiple et « Approve » en
// lot, « Export as CSV ») et de Collabstr (candidat = pitch + réponses aux questions).
// Captures : ref/dub-partenaires-statuts.png, ref/dub-candidatures-tableau.png.
import { useEffect, useMemo, useState } from 'react';
import { BadgeCheck, Download, Search, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { EmptyState, SkeletonBlock } from '@/components/dashboard/shell';
import { useDashboard } from '@/lib/app-context';
import { clearCache } from '@/lib/cache';
import { countryName, flagEmoji } from '@/lib/countries-fr';
import {
  cdb, allocate, csvDownload, dateFr, memberTotals, money, num, trackingLink, MEMBER_STATUS,
  type Member, type MemberStatus,
} from '@/lib/creators';
import {
  Avatar, CampaignPicker, CountTabs, MissingSchema, NoCampaign, Pill, useCampaigns, useSelectedCampaign,
} from '@/components/creators/shared';
import { useCampaignData } from '@/components/creators/use-campaign-data';
import { MemberSheet } from '@/components/creators/member-sheet';
import { RejectDialog } from '@/components/creators/decision-dialog';

export default function CreatorsMembersPage() {
  const { selectedApp, loadingApps } = useDashboard();
  const { campaigns, loading, missing } = useCampaigns(selectedApp?.id);
  const [campaign, choose] = useSelectedCampaign(campaigns);
  const { data, error, missing: missing2, reload, setData } = useCampaignData(campaign?.id);
  const [tab, setTab] = useState<MemberStatus>('pending');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<{ m: Member; ban: boolean } | null>(null);
  const [origin, setOrigin] = useState('');
  const [actionError, setActionError] = useState('');

  useEffect(() => { setOrigin(window.location.origin); }, []);
  useEffect(() => { setSelected([]); }, [tab, campaign?.id]);
  // Onglet de départ : les candidatures s'il y en a (Dub ouvre « Pending »), sinon les acceptés.
  useEffect(() => {
    if (!data) return;
    if (!data.members.some((m) => m.status === 'pending') && tab === 'pending' && data.members.some((m) => m.status === 'approved')) setTab('approved');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaign?.id, data === null]);

  const alloc = useMemo(() => (campaign && data ? allocate(data.videos, campaign) : new Map()), [campaign, data]);
  const counts = useMemo(() => {
    const c: Record<MemberStatus, number> = { pending: 0, approved: 0, rejected: 0, banned: 0 };
    for (const m of data?.members ?? []) c[m.status]++;
    return c;
  }, [data]);
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^@/, '');
    return (data?.members ?? []).filter((m) => m.status === tab).filter((m) => !q
      || m.display_name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q)
      || m.tiktok_handle.includes(q) || m.link_code.includes(q));
  }, [data, tab, query]);

  if (missing || missing2) return <MissingSchema />;
  if (loadingApps || (loading && campaigns.length === 0)) return <SkeletonBlock rows={6} />;
  if (campaigns.length === 0) return <NoCampaign />;
  if (!campaign) return <SkeletonBlock rows={6} />;

  const totalsOf = (m: Member) => memberTotals(m.id, data?.videos ?? [], alloc, data?.payouts ?? [], data?.clicks[m.id] ?? 0);

  const decide = async (ids: string[], status: MemberStatus, reason = '') => {
    setActionError('');
    const { error: e } = await cdb.from('creator_members')
      .update({ status, decision_reason: reason, decided_at: new Date().toISOString() })
      .in('id', ids);
    if (e) { setActionError(e.message); return; }
    if (status === 'banned') {
      // Whop « Also ban this user for botting » : toutes ses vidéos en attente sont refusées.
      await cdb.from('creator_videos').update({ status: 'rejected', reject_reason: reason || 'Créateur banni de la campagne.', reviewed_at: new Date().toISOString() })
        .in('member_id', ids).eq('status', 'pending');
    }
    if (data) setData({ ...data, members: data.members.map((m) => (ids.includes(m.id) ? { ...m, status, decision_reason: reason, decided_at: new Date().toISOString() } : m)) });
    setSelected([]);
    clearCache('creators:');
    void reload();
  };

  const exportCsv = () => {
    const list = data?.members ?? [];
    csvDownload(`createurs-${campaign.slug}.csv`,
      ['nom', 'email', 'tiktok', 'verifie', 'pays', 'statut', 'code', 'lien', 'vues', 'videos_validees', 'gagne_eur', 'paye_eur', 'reste_du_eur', 'candidature'],
      list.map((m) => {
        const t = totalsOf(m);
        return [m.display_name, m.email, m.tiktok_handle ? '@' + m.tiktok_handle : '', m.tiktok_verified ? 'oui' : 'non', m.country,
          MEMBER_STATUS[m.status].label, m.link_code, trackingLink(campaign, m.link_code, origin), t.views, t.approved,
          t.earned.toFixed(2).replace('.', ','), t.paid.toFixed(2).replace('.', ','), t.due.toFixed(2).replace('.', ','), m.created_at.slice(0, 10)];
      }));
  };

  const current = (data?.members ?? []).find((m) => m.id === open) ?? null;
  const allChecked = rows.length > 0 && rows.every((r) => selected.includes(r.id));

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
        <CampaignPicker campaigns={campaigns} value={campaign} onChange={choose} />
        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nom, e-mail, @ ou code" className="h-9 pl-8 text-[13px]" />
          </div>
          <Button size="sm" variant="outline" onClick={exportCsv} disabled={!data?.members.length}><Download className="h-3.5 w-3.5 mr-1.5" />CSV</Button>
        </div>
      </div>

      <CountTabs
        value={tab}
        onChange={setTab}
        tabs={(['pending', 'approved', 'rejected', 'banned'] as MemberStatus[]).map((s) => ({ id: s, label: s === 'pending' ? 'Candidatures' : s === 'approved' ? 'Acceptés' : s === 'rejected' ? 'Refusés' : 'Bannis', count: counts[s] }))}
      />

      {(error || actionError) && <div className="rounded-lg border border-rose-500/30 bg-rose-500/5 p-3 text-[13px] text-rose-600">{error || actionError}</div>}

      {tab === 'pending' && selected.length > 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-card p-2 pl-3 text-[13px]">
          <span className="flex-1">{selected.length} sélectionné{selected.length > 1 ? 's' : ''}</span>
          <Button size="sm" onClick={() => decide(selected, 'approved')}>Accepter</Button>
          <Button size="sm" variant="outline" onClick={() => decide(selected, 'rejected')}>Refuser</Button>
        </div>
      )}

      {!data ? <SkeletonBlock rows={5} /> : rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title={query ? 'Aucun créateur ne correspond' : tab === 'pending' ? 'Aucune candidature en attente' : tab === 'approved' ? 'Aucun créateur accepté' : tab === 'rejected' ? 'Aucun refus' : 'Personne n\'est banni'}
          description={tab === 'pending' && !query ? 'Envoie le lien d\'invitation de la campagne : chaque candidature arrive ici, avec la présentation du créateur et son compte TikTok.' : 'Change d\'onglet ou de recherche.'}
        />
      ) : (
        <div className="rounded-xl border border-border/50 bg-card overflow-hidden">
          <div className="overflow-x-auto scrollbar-macos">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="text-left text-xs text-muted-foreground border-b border-border/50">
                  {tab === 'pending' && (
                    <th className="w-10 pl-4 py-2.5">
                      <Checkbox checked={allChecked} onCheckedChange={(v) => setSelected(v === true ? rows.map((r) => r.id) : [])} aria-label="Tout sélectionner" />
                    </th>
                  )}
                  <th className="px-4 py-2.5 font-medium">Créateur</th>
                  <th className="px-4 py-2.5 font-medium">TikTok</th>
                  <th className="px-4 py-2.5 font-medium hidden md:table-cell">Pays</th>
                  {tab === 'pending' ? (
                    <th className="px-4 py-2.5 font-medium hidden lg:table-cell">Présentation</th>
                  ) : (
                    <>
                      <th className="px-4 py-2.5 font-medium hidden md:table-cell">Code</th>
                      <th className="px-4 py-2.5 font-medium text-right">Vues</th>
                      <th className="px-4 py-2.5 font-medium text-right hidden sm:table-cell">Gagné</th>
                      <th className="px-4 py-2.5 font-medium text-right">Reste dû</th>
                    </>
                  )}
                  <th className="px-4 py-2.5 font-medium hidden lg:table-cell">{tab === 'pending' ? 'Reçue' : 'Depuis'}</th>
                  {tab === 'pending' && <th className="px-4 py-2.5" />}
                </tr>
              </thead>
              <tbody>
                {rows.map((m) => {
                  const t = totalsOf(m);
                  return (
                    <tr key={m.id} className="border-b border-border/40 last:border-0 hover:bg-accent/40 cursor-pointer" onClick={() => setOpen(m.id)}>
                      {tab === 'pending' && (
                        <td className="pl-4 py-3" onClick={(e) => e.stopPropagation()}>
                          <Checkbox checked={selected.includes(m.id)} onCheckedChange={(v) => setSelected((p) => (v === true ? [...p, m.id] : p.filter((x) => x !== m.id)))} aria-label={`Sélectionner ${m.display_name}`} />
                        </td>
                      )}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar name={m.display_name} size={28} />
                          <div className="min-w-0">
                            <p className="font-medium truncate max-w-[160px] sm:max-w-[220px]">{m.display_name || 'Créateur'}</p>
                            <p className="text-[11px] text-muted-foreground truncate max-w-[160px] sm:max-w-[220px]">{m.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {m.tiktok_handle ? <span className="inline-flex items-center gap-1">@{m.tiktok_handle}{m.tiktok_verified && <BadgeCheck className="h-3.5 w-3.5 text-primary" aria-label="Vérifié" />}</span> : '–'}
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell whitespace-nowrap">{m.country ? `${flagEmoji(m.country)} ${countryName(m.country)}` : '–'}</td>
                      {tab === 'pending' ? (
                        <td className="px-4 py-3 hidden lg:table-cell max-w-[320px]"><p className="truncate text-muted-foreground">{m.pitch || '–'}</p></td>
                      ) : (
                        <>
                          <td className="px-4 py-3 hidden md:table-cell tabular-nums">{m.link_code}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{num(t.views)}</td>
                          <td className="px-4 py-3 text-right tabular-nums hidden sm:table-cell">{money(t.earned, campaign.currency)}</td>
                          <td className="px-4 py-3 text-right tabular-nums font-medium">{money(t.due, campaign.currency)}</td>
                        </>
                      )}
                      <td className="px-4 py-3 hidden lg:table-cell text-muted-foreground whitespace-nowrap">{dateFr(m.status === 'pending' ? m.created_at : m.decided_at ?? m.created_at)}</td>
                      {tab === 'pending' && (
                        <td className="px-4 py-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <div className="inline-flex gap-1.5">
                            <Button size="sm" variant="outline" onClick={() => setRejecting({ m, ban: false })}>Refuser</Button>
                            <Button size="sm" onClick={() => decide([m.id], 'approved')}>Accepter</Button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="text-[11px] text-muted-foreground/80">
        Statuts : {Object.values(MEMBER_STATUS).map((s) => s.label).join(', ')}. Un créateur accepté accède au brief, aux salons, à son lien de suivi et au code offert.
      </p>

      <MemberSheet
        open={!!current}
        onOpenChange={(v) => { if (!v) setOpen(null); }}
        member={current}
        campaign={campaign}
        totals={current ? totalsOf(current) : null}
        videos={data?.videos ?? []}
        payouts={data?.payouts ?? []}
        alloc={alloc}
        origin={origin}
        onApprove={(m) => decide([m.id], 'approved')}
        onReject={(m) => setRejecting({ m, ban: false })}
        onBan={(m) => setRejecting({ m, ban: true })}
        onMessage={() => setOpen(null)}
      />

      <RejectDialog
        open={!!rejecting}
        onOpenChange={(v) => { if (!v) setRejecting(null); }}
        title={rejecting?.ban ? `Bannir ${rejecting.m.display_name} ?` : `Refuser la candidature de ${rejecting?.m.display_name ?? ''} ?`}
        description={rejecting?.ban
          ? 'Il perd l\'accès aux salons et ses vidéos en attente sont refusées. Les vidéos déjà validées restent dues.'
          : 'Le créateur verra ce motif dans son espace. Tu pourras l\'accepter plus tard depuis l\'onglet Refusés.'}
        onConfirm={async (reason) => { if (rejecting) await decide([rejecting.m.id], rejecting.ban ? 'banned' : 'rejected', reason); }}
      />
    </div>
  );
}
