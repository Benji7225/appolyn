'use client';

// ── Alertes › Réglages ────────────────────────────────────────────────────────
// « L'utilisateur choisit lesquelles » : quelles alertes, et où. Copié de (autopilote/specs/alertes.md §2.2) :
// - onglets de canal en haut, une carte repliable par destination avec ses propres préférences,
//   enregistrement immédiat, 10 destinations au plus : Dodo Payments (Settings › Communication) ;
// - « Dans Appolyn » activé par défaut pour tout : Adapty (« On » partout), RevenueCat Mobile (« allow all ») ;
// - formulaires d'ajout : components/alerts/add-destination.tsx ; carte : components/alerts/destination-card.tsx.
// Un canal qui demande une clé absente côté serveur (e-mail, push) le dit tel quel.
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Info, Lock } from 'lucide-react';
import { useDashboard } from '@/lib/app-context';
import { supabase } from '@/lib/supabase';
import { PageHeader, EmptyState, SkeletonBlock } from '@/components/dashboard/shell';
import { AlertsNav } from '@/components/alerts/alerts-nav';
import { DestinationCard, CHANNEL_ICON } from '@/components/alerts/destination-card';
import { AddDestination, type NewDestination } from '@/components/alerts/add-destination';
import { ALL_KINDS, CHANNELS, MAX_DESTINATIONS, type Channel, type DestinationRow } from '@/lib/alerts/catalog';
import { authedFetch, db, isMissingTable } from '@/lib/alerts/client';
import { cn } from '@/lib/utils';

type Status = { service: boolean; email: boolean; pushPublicKey: string | null };

const INTRO: Record<Channel, { title: string; text: string }> = {
  in_app: { title: 'Cloche d\'Appolyn', text: 'Chaque alerte apparaît dans la cloche en haut d\'Appolyn, avec un court résumé. Un clic la marque comme lue.' },
  slack: { title: 'Salons Slack', text: 'Reçois chaque événement dans un salon Slack : montant, produit, pays et numéro de transaction.' },
  discord: { title: 'Salons Discord', text: 'Reçois chaque événement dans un salon Discord, avec le même détail que sur Slack.' },
  email: { title: 'Tes adresses', text: 'Ajoute une ou plusieurs adresses pour recevoir les événements. Chaque adresse a ses propres préférences.' },
  push: { title: 'Notifications du navigateur', text: 'Une notification sur ton ordinateur ou ton téléphone, même quand Appolyn est fermé.' },
  webhook: { title: 'Webhooks', text: 'Appolyn envoie chaque événement à ton serveur, en POST JSON.' },
};

export default function AlertsSettingsPage() {
  const { apps } = useDashboard();
  const appList = useMemo(() => apps.map((a) => ({ id: a.id, name: a.name })), [apps]);
  const [tab, setTab] = useState<Channel>('in_app');
  const [rows, setRows] = useState<DestinationRow[] | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'not-installed' | 'error'>('loading');
  const [status, setStatus] = useState<Status | null>(null);
  const [userId, setUserId] = useState('');
  const [email, setEmail] = useState('');
  const [newId, setNewId] = useState('');

  useEffect(() => {
    // Lien direct vers un canal (?canal=email depuis le pied des e-mails d'alerte, comme Dodo Payments).
    const wanted = new URLSearchParams(window.location.search).get('canal');
    if (wanted && CHANNELS.some((c) => c.id === wanted)) setTab(wanted as Channel);
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUserId(user?.id ?? ''); setEmail(user?.email ?? '');
      const r = await db.from('alert_destinations').select('*').order('created_at', { ascending: true });
      if (isMissingTable(r.error)) { setState('not-installed'); return; }
      if (r.error) { setState('error'); return; }
      setRows((r.data ?? []) as DestinationRow[]); setState('ok');
    })();
    fetch('/api/alerts/status').then((r) => r.json()).then(setStatus).catch(() => setStatus({ service: false, email: false, pushPublicKey: null }));
  }, []);

  const list = rows ?? [];
  const inApp: DestinationRow = list.find((d) => d.channel === 'in_app') ?? {
    id: '', user_id: userId, channel: 'in_app', name: '', target: '', auth_header: '', push_subscription: null, app_id: null,
    environment: 'production', events: [...ALL_KINDS], cadence: 'realtime', digests: [], enabled: true, created_at: '', updated_at: '',
  };
  const full = list.length >= MAX_DESTINATIONS;

  const update = async (d: DestinationRow, patch: Partial<DestinationRow>): Promise<boolean> => {
    // Cloche : la ligne n'existe qu'après le premier réglage (avant, elle reçoit tout).
    if (!d.id) {
      const ins = await db.from('alert_destinations').insert({ ...inApp, ...patch, id: undefined, created_at: undefined, updated_at: undefined, user_id: userId }).select('*').single();
      if (ins.error) return false;
      setRows((r) => [...(r ?? []), ins.data as DestinationRow]);
      return true;
    }
    const prev = rows;
    setRows((r) => (r ?? []).map((x) => (x.id === d.id ? { ...x, ...patch } : x)));
    const res = await db.from('alert_destinations').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', d.id);
    if (res.error) { setRows(prev); return false; }
    return true;
  };

  const remove = async (d: DestinationRow) => {
    if (!window.confirm(`Retirer « ${d.name || d.target || 'cette destination'} » ? Elle ne recevra plus rien.`)) return;
    const res = await db.from('alert_destinations').delete().eq('id', d.id);
    if (!res.error) setRows((r) => (r ?? []).filter((x) => x.id !== d.id));
  };

  const add = async (d: NewDestination): Promise<string | null> => {
    const res = await db.from('alert_destinations').insert({ user_id: userId, cadence: 'realtime', enabled: true, ...d }).select('*').single();
    if (res.error) return /Limite de 10/.test(res.error.message ?? '') ? 'Tu as déjà 10 destinations.' : 'Ajout impossible pour le moment. Réessaie dans un instant.';
    const row = res.data as DestinationRow;
    setRows((r) => [...(r ?? []), row]);
    setNewId(row.id);
    return null;
  };

  const header = (
    <PageHeader title="Alertes" description="Choisis quelles alertes tu reçois, et où. Chaque destination a ses propres préférences, enregistrées dès que tu les changes." />
  );

  if (state === 'not-installed') {
    return (
      <div className="p-4 md:p-8">
        {header}
        <AlertsNav />
        <EmptyState icon={Lock} title="Les alertes ne sont pas encore activées sur Appolyn"
          description="Le fil des événements marche déjà avec tes rapports Apple. Le choix des alertes (cloche, Slack, Discord, e-mail, push, webhook) sera disponible dès la mise à jour de la base d'Appolyn."
          action={<Link href="/app/notifications" className="text-sm font-medium text-primary hover:underline">Voir le fil</Link>} />
      </div>
    );
  }

  const inTab = tab === 'in_app' ? [inApp] : list.filter((d) => d.channel === tab);
  const Icon = CHANNEL_ICON[tab];
  const keyMissing = (tab === 'email' && status && !status.email) || (tab === 'push' && status && !status.pushPublicKey);

  return (
    <div className="p-4 md:p-8">
      {header}
      <AlertsNav />

      {/* Onglets de canal (Dodo Payments : Email / In-App / Push Notifications). */}
      <div className="overflow-x-auto -mx-1 px-1 mb-4">
        <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-card p-1">
          {CHANNELS.map((c) => {
            const n = c.id === 'in_app' ? (inApp.enabled ? 1 : 0) : list.filter((d) => d.channel === c.id).length;
            const I = CHANNEL_ICON[c.id];
            return (
              <button key={c.id} type="button" onClick={() => setTab(c.id)} aria-pressed={tab === c.id}
                className={cn('inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-[13px] whitespace-nowrap transition-colors',
                  tab === c.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground hover:bg-accent')}>
                <I className="h-3.5 w-3.5" />{c.label}{n > 0 && <span className={cn('text-[11px] tabular-nums', tab === c.id ? 'opacity-80' : 'text-muted-foreground')}>{n}</span>}
              </button>
            );
          })}
        </div>
      </div>

      {state === 'loading' ? <SkeletonBlock rows={5} /> : state === 'error' ? (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 text-sm text-rose-600">
          Impossible de lire tes réglages pour le moment. <button type="button" onClick={() => window.location.reload()} className="underline">Réessayer</button>
        </div>
      ) : (
        <section className="rounded-xl border border-border/50 bg-card p-5 space-y-4">
          <div className="flex items-start gap-3">
            <span className="h-9 w-9 rounded-lg bg-accent flex items-center justify-center shrink-0"><Icon className="h-4 w-4 text-muted-foreground" /></span>
            <div className="min-w-0">
              <h2 className="text-sm font-medium">{INTRO[tab].title}</h2>
              <p className="text-sm text-muted-foreground mt-0.5">{INTRO[tab].text}</p>
            </div>
          </div>

          {keyMissing && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 flex gap-2 text-[13px]">
              <Info className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <p>
                {tab === 'email'
                  ? 'L\'envoi d\'e-mails n\'est pas encore branché sur Appolyn. Tes adresses et leurs préférences sont gardées : les e-mails partiront dès que le service d\'envoi sera activé. En attendant, la cloche, Slack et Discord marchent déjà.'
                  : 'Les notifications du navigateur ne sont pas encore branchées sur Appolyn (clé de signature du serveur à fournir). En attendant, la cloche, Slack et Discord marchent déjà, y compris sur ton téléphone avec leurs apps.'}
              </p>
            </div>
          )}
          {status && !status.service && (
            <p className="text-[12px] text-amber-600">Ce serveur n&apos;a pas sa clé de service : l&apos;alerte de test ne peut pas partir d&apos;ici.</p>
          )}

          {tab !== 'in_app' && (
            <div className="rounded-xl border border-dashed border-border/70 p-4">
              <AddDestination key={tab} channel={tab} apps={appList} full={full} accountEmail={email} pushKey={status?.pushPublicKey ?? null} onAdd={add} />
            </div>
          )}

          <div className="space-y-3">
            {inTab.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">Aucune destination {CHANNELS.find((c) => c.id === tab)?.label} pour l&apos;instant.</p>
            ) : inTab.map((d) => (
              <DestinationCard key={d.id || 'in_app'} dest={d} apps={appList} defaultOpen={tab === 'in_app' || d.id === newId}
                onChange={(patch) => update(d, patch)} onRemove={d.channel === 'in_app' ? undefined : () => remove(d)} />
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground/70">{list.length}/{MAX_DESTINATIONS} destinations utilisées.</p>
        </section>
      )}
    </div>
  );
}
