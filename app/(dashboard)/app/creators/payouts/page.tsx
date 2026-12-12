'use client';

// Paiements dus : le registre de Dub Partners « Payouts » (en-tête « Pending payouts » et
// « Total paid », tableau Période / Partenaire / Statut / Payé / Montant, export) recalculé à
// partir des vues validées. Appolyn n'envoie aucun argent : le développeur paie lui-même puis
// note le paiement (« Mark as paid » de Dub pour les paiements faits hors plateforme).
// Captures : ref/dub-paiements-tableau.png, ref/dub-paiements-entete.png.
import { useEffect, useMemo, useState } from 'react';
import { Download, Info, Trash2, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState, SkeletonBlock, StatCard } from '@/components/dashboard/shell';
import { useDashboard } from '@/lib/app-context';
import { clearCache } from '@/lib/cache';
import { cn } from '@/lib/utils';
import {
  cdb, allocate, csvDownload, dateFr, memberTotals, money, num,
  type Member, type Payout,
} from '@/lib/creators';
import {
  Avatar, CampaignPicker, CountTabs, Field, MissingSchema, NoCampaign, Pill, useCampaigns, useSelectedCampaign,
} from '@/components/creators/shared';
import { useCampaignData } from '@/components/creators/use-campaign-data';

type Tab = 'due' | 'history';
const METHODS = ['Virement', 'PayPal', 'Wise', 'Revolut', 'Twint'];

export default function CreatorsPayoutsPage() {
  const { selectedApp, loadingApps } = useDashboard();
  const { campaigns, loading, missing } = useCampaigns(selectedApp?.id);
  const [campaign, choose] = useSelectedCampaign(campaigns);
  const { data, error, missing: missing2, reload } = useCampaignData(campaign?.id);
  const [tab, setTab] = useState<Tab>('due');
  const [paying, setPaying] = useState<{ m: Member; due: number } | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');

  const alloc = useMemo(() => (campaign && data ? allocate(data.videos, campaign) : new Map()), [campaign, data]);
  const rows = useMemo(() => (data?.members ?? []).map((m) => {
    const t = memberTotals(m.id, data?.videos ?? [], alloc, data?.payouts ?? [], 0);
    const approved = (data?.videos ?? []).filter((v) => v.member_id === m.id && v.status === 'approved').map((v) => v.reviewed_at ?? v.submitted_at).sort();
    return { m, t, from: approved[0] ?? null, to: approved[approved.length - 1] ?? null };
  }).filter((r) => r.t.earned > 0 || r.t.paid > 0).sort((a, b) => b.t.due - a.t.due || b.t.earned - a.t.earned), [data, alloc]);
  const totals = useMemo(() => rows.reduce((s, r) => ({ due: s.due + r.t.due, paid: s.paid + r.t.paid, earned: s.earned + r.t.earned }), { due: 0, paid: 0, earned: 0 }), [rows]);
  const names = useMemo(() => new Map((data?.members ?? []).map((m) => [m.id, m.display_name])), [data]);

  if (missing || missing2) return <MissingSchema />;
  if (loadingApps || (loading && campaigns.length === 0)) return <SkeletonBlock rows={6} />;
  if (campaigns.length === 0) return <NoCampaign />;
  if (!campaign) return <SkeletonBlock rows={6} />;

  const cur = campaign.currency;
  const exportCsv = () => csvDownload(`paiements-${campaign.slug}.csv`,
    ['date', 'createur', 'montant_eur', 'moyen', 'note'],
    (data?.payouts ?? []).map((p) => [p.paid_on, names.get(p.member_id) ?? '', Number(p.amount).toFixed(2).replace('.', ','), p.method, p.note]));

  const removePayout = async (id: string) => {
    setActionError('');
    const { error: e } = await cdb.from('creator_payouts').delete().eq('id', id);
    if (e) setActionError(e.message);
    setRemoving(null);
    clearCache('creators:');
    await reload();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
        <CampaignPicker campaigns={campaigns} value={campaign} onChange={choose} />
        <Button size="sm" variant="outline" onClick={exportCsv} disabled={!data?.payouts.length}><Download className="h-3.5 w-3.5 mr-1.5" />CSV des paiements</Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatCard label="À payer" value={money(totals.due, cur)} hint={`${rows.filter((r) => r.t.due > 0).length} créateur${rows.filter((r) => r.t.due > 0).length > 1 ? 's' : ''}`} />
        <StatCard label="Total payé" value={money(totals.paid, cur)} hint={`${data?.payouts.length ?? 0} paiement${(data?.payouts.length ?? 0) > 1 ? 's' : ''} noté${(data?.payouts.length ?? 0) > 1 ? 's' : ''}`} />
        <StatCard label="Gagné par les créateurs" value={money(totals.earned, cur)} hint={campaign.budget != null ? `sur ${money(Number(campaign.budget), cur)} de budget` : 'sans budget fixé'} />
      </div>

      <div className="rounded-lg border border-primary/25 bg-primary/[0.04] p-4 text-[13px] flex gap-3">
        <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
        <p className="text-muted-foreground">
          Appolyn calcule ce que tu dois à chaque créateur à partir des vues des vidéos <span className="text-foreground">validées</span> ({money(campaign.rate_per_1k, cur)} les 1 000 vues dès {num(campaign.min_views)} vues{campaign.max_payout != null ? `, ${money(Number(campaign.max_payout), cur)} au plus par vidéo` : ''}). Appolyn n&apos;envoie aucun argent : tu paies le créateur toi-même, puis tu notes le paiement ici. Il le voit aussitôt dans son espace.
        </p>
      </div>

      <CountTabs
        value={tab}
        onChange={setTab}
        tabs={[{ id: 'due' as Tab, label: 'Par créateur', count: rows.length }, { id: 'history' as Tab, label: 'Paiements notés', count: data?.payouts.length ?? 0 }]}
      />

      {(error || actionError) && <div className="rounded-lg border border-rose-500/30 bg-rose-500/5 p-3 text-[13px] text-rose-600">{error || actionError}</div>}

      {!data ? <SkeletonBlock rows={4} /> : tab === 'due' ? (
        rows.length === 0 ? (
          <EmptyState icon={Wallet} title="Rien à payer pour l'instant" description="Dès qu'une vidéo validée dépasse le seuil de vues, ce qu'elle a gagné s'ajoute ici, créateur par créateur." />
        ) : (
          <div className="rounded-xl border border-border/50 bg-card overflow-hidden">
            <div className="overflow-x-auto scrollbar-macos">
              <table className="w-full text-[13px] min-w-[640px]">
                <thead>
                  <tr className="border-b border-border/50 text-left text-[12px] text-muted-foreground">
                    <th className="font-medium px-4 py-2.5">Créateur</th>
                    <th className="font-medium px-4 py-2.5">Période</th>
                    <th className="font-medium px-4 py-2.5">Statut</th>
                    <th className="font-medium px-4 py-2.5 text-right">Gagné</th>
                    <th className="font-medium px-4 py-2.5 text-right">Payé</th>
                    <th className="font-medium px-4 py-2.5 text-right">Reste dû</th>
                    <th className="px-4 py-2.5" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ m, t, from, to }) => (
                    <tr key={m.id} className="border-b border-border/40 last:border-0">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar name={m.display_name} size={28} />
                          <div className="min-w-0">
                            <p className="font-medium truncate">{m.display_name}</p>
                            {m.tiktok_handle && <p className="text-[11px] text-muted-foreground">@{m.tiktok_handle}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{from ? `${dateFr(from)}${to && to.slice(0, 10) !== from.slice(0, 10) ? ` → ${dateFr(to)}` : ''}` : '—'}</td>
                      <td className="px-4 py-3">
                        {t.due > 0
                          ? <Pill className="bg-amber-500/10 text-amber-600">{t.paid > 0 ? 'Payé en partie' : 'À payer'}</Pill>
                          : <Pill className="bg-emerald-500/10 text-emerald-600">Payé</Pill>}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{money(t.earned, cur)}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">{money(t.paid, cur)}</td>
                      <td className={cn('px-4 py-3 text-right tabular-nums font-semibold', t.due > 0 ? 'text-foreground' : 'text-muted-foreground')}>{money(t.due, cur)}</td>
                      <td className="px-4 py-3 text-right">
                        <Button size="sm" variant={t.due > 0 ? 'default' : 'outline'} onClick={() => setPaying({ m, due: t.due })}>
                          {t.due > 0 ? 'Marquer comme payé' : 'Noter un paiement'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : (data.payouts.length === 0 ? (
        <EmptyState icon={Wallet} title="Aucun paiement noté" description="Quand tu as payé un créateur, « Marquer comme payé » garde la date, le montant et le moyen de paiement." />
      ) : (
        <div className="rounded-xl border border-border/50 bg-card overflow-hidden">
          <div className="overflow-x-auto scrollbar-macos">
            <table className="w-full text-[13px] min-w-[560px]">
              <thead>
                <tr className="border-b border-border/50 text-left text-[12px] text-muted-foreground">
                  <th className="font-medium px-4 py-2.5">Date</th>
                  <th className="font-medium px-4 py-2.5">Créateur</th>
                  <th className="font-medium px-4 py-2.5">Moyen</th>
                  <th className="font-medium px-4 py-2.5">Note</th>
                  <th className="font-medium px-4 py-2.5 text-right">Montant</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {data.payouts.map((p: Payout) => (
                  <tr key={p.id} className="border-b border-border/40 last:border-0">
                    <td className="px-4 py-3 whitespace-nowrap">{dateFr(p.paid_on)}</td>
                    <td className="px-4 py-3">{names.get(p.member_id) ?? 'Créateur'}</td>
                    <td className="px-4 py-3 text-muted-foreground">{p.method || '—'}</td>
                    <td className="px-4 py-3 text-muted-foreground max-w-[240px] truncate">{p.note || '—'}</td>
                    <td className="px-4 py-3 text-right tabular-nums font-medium">{money(Number(p.amount), p.currency)}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {removing === p.id ? (
                        <span className="text-[12px]">Retirer ? <button type="button" className="text-rose-600 font-medium px-1" onClick={() => void removePayout(p.id)}>Oui</button><button type="button" className="text-muted-foreground px-1" onClick={() => setRemoving(null)}>Non</button></span>
                      ) : (
                        <button type="button" onClick={() => setRemoving(p.id)} className="p-1 text-muted-foreground hover:text-rose-600" title="Retirer ce paiement (erreur de saisie)" aria-label="Retirer ce paiement"><Trash2 className="h-3.5 w-3.5" /></button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}

      <PayDialog
        target={paying}
        currency={cur}
        onOpenChange={(o) => { if (!o) setPaying(null); }}
        onSave={async (amount, paidOn, method, note) => {
          if (!paying) return null;
          const { error: e } = await cdb.from('creator_payouts').insert({
            campaign_id: campaign.id, member_id: paying.m.id, amount, currency: cur, method, note, paid_on: paidOn,
          });
          if (e) return e.message;
          clearCache('creators:');
          await reload();
          return null;
        }}
      />
    </div>
  );
}

function PayDialog({ target, currency, onOpenChange, onSave }: {
  target: { m: Member; due: number } | null;
  currency: string;
  onOpenChange: (v: boolean) => void;
  onSave: (amount: number, paidOn: string, method: string, note: string) => Promise<string | null>;
}) {
  const [amount, setAmount] = useState('');
  const [paidOn, setPaidOn] = useState('');
  const [method, setMethod] = useState('Virement');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!target) return;
    setAmount(target.due > 0 ? target.due.toFixed(2).replace('.', ',') : '');
    setPaidOn(new Date().toISOString().slice(0, 10));
    setMethod('Virement'); setNote(''); setErr(''); setBusy(false);
  }, [target]);
  const value = Number(amount.replace(/\s/g, '').replace(',', '.'));
  return (
    <Dialog open={!!target} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Paiement à {target?.m.display_name}</DialogTitle>
          <DialogDescription>
            Note un paiement que tu as déjà fait. Appolyn n&apos;envoie pas d&apos;argent.{target && target.due > 0 ? ` Reste dû : ${money(target.due, currency)}.` : ''}
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Montant (€)">
            <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
          </Field>
          <Field label="Payé le">
            <Input type="date" value={paidOn} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setPaidOn(e.target.value)} />
          </Field>
        </div>
        <Field label="Moyen de paiement">
          <div className="flex flex-wrap gap-1.5">
            {METHODS.map((m) => (
              <button key={m} type="button" onClick={() => setMethod(m)}
                className={cn('h-8 px-3 rounded-full text-[12px] border', method === m ? 'border-primary/40 bg-primary/10 text-primary font-medium' : 'border-border/60 text-muted-foreground hover:text-foreground')}>{m}</button>
            ))}
          </div>
          <Input value={method} onChange={(e) => setMethod(e.target.value)} maxLength={60} className="mt-2" />
        </Field>
        <Field label="Note (facultatif)">
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Référence du virement, période…" maxLength={300} />
        </Field>
        {err && <p className="text-[13px] text-rose-600">{err}</p>}
        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Annuler</Button>
          <Button disabled={busy || !(value > 0) || !paidOn} onClick={async () => {
            setBusy(true); setErr('');
            const e = await onSave(Math.round(value * 100) / 100, paidOn, method.trim(), note.trim());
            setBusy(false);
            if (e) setErr(e); else onOpenChange(false);
          }}>Enregistrer le paiement</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
