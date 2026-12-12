'use client';

// Une destination (une adresse e-mail, un salon Slack, un navigateur…) et ses préférences.
// Copié de (autopilote/specs/alertes.md §2.2, §2.4, §2.7) :
// - carte repliable, « Tout activer » / « Tout désactiver » / « Retirer », groupes repliables avec un
//   interrupteur et une phrase d'aide par événement, enregistrement immédiat : Dodo Payments ;
// - groupes Abonnements / Essais / Problèmes : Adapty ; préréglage « Revenus seulement » : Superwall ;
// - « App : Toutes les apps », « Actif / Désactivé » : RevenueCat (webhooks) ;
// - environnement « Production seulement » / « Production et sandbox » : Superwall ;
// - rythme temps réel ou une fois par jour : AppFollow (« Send alert daily »), Appfigures (« Daily ») ;
// - résumé quotidien / hebdomadaire / mensuel : Adapty (rapports) ;
// - « Envoyer une alerte de test » : Shopify, RevenueCat ; journal « Événement | Statut |
//   Environnement | Date et heure », état vide « Aucune donnée » : Adapty (« Last sent events »).
import { useEffect, useState } from 'react';
import { Bell, ChevronDown, Globe, Hash, Loader2, Mail, MessageSquare, RefreshCw, Send, Trash2, Webhook } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Switch } from '@/components/ui/switch';
import { ALL_KINDS, GROUPS, KINDS, REVENUE_KINDS, kindHelp, kindInfo, type DestinationRow } from '@/lib/alerts/catalog';
import { authedFetch, db } from '@/lib/alerts/client';

export const CHANNEL_ICON = { in_app: Bell, slack: Hash, discord: MessageSquare, email: Mail, push: Globe, webhook: Webhook } as const;

const btn = 'inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-border bg-card text-[13px] hover:bg-accent disabled:opacity-50';
const selectCls = 'h-9 w-full rounded-lg border border-border bg-background px-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30';

type Delivery = { id: string; kind: string; status: string; environment: string; detail: string; test: boolean; created_at: string };

export function destinationTitle(d: DestinationRow): string {
  if (d.name) return d.name;
  if (d.channel === 'in_app') return 'Cloche d\'Appolyn';
  if (d.channel === 'email') return d.target;
  if (d.channel === 'push') return 'Ce navigateur';
  try { const u = new URL(d.target); return `${u.hostname}…${d.target.slice(-6)}`; } catch { return d.target || 'Destination'; }
}

export function DestinationCard({
  dest, apps, defaultOpen, onChange, onRemove,
}: {
  dest: DestinationRow;
  apps: { id: string; name: string }[];
  defaultOpen?: boolean;
  onChange: (patch: Partial<DestinationRow>) => Promise<boolean>;
  onRemove?: () => void;
}) {
  const [open, setOpen] = useState(!!defaultOpen);
  const [openGroups, setOpenGroups] = useState<string[]>(['subscriptions', 'trials']);
  const [saved, setSaved] = useState<'' | 'saving' | 'ok' | 'error'>('');
  const [test, setTest] = useState<{ state: 'idle' | 'sending' | 'sent' | 'failed'; detail?: string; digest?: boolean }>({ state: 'idle' });
  const [log, setLog] = useState<Delivery[] | null>(null);
  const Icon = CHANNEL_ICON[dest.channel];

  const loadLog = async () => {
    if (!dest.id) { setLog([]); return; }
    const { data } = await db.from('alert_deliveries').select('id, kind, status, environment, detail, test, created_at')
      .eq('destination_id', dest.id).order('created_at', { ascending: false }).limit(10);
    setLog((data ?? []) as Delivery[]);
  };
  useEffect(() => {
    if (open) loadLog();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, dest.id]);

  const save = async (patch: Partial<DestinationRow>) => {
    setSaved('saving');
    const ok = await onChange(patch);
    setSaved(ok ? 'ok' : 'error');
    if (ok) setTimeout(() => setSaved(''), 1500);
  };
  const toggleKind = (k: string, on: boolean) => save({ events: on ? Array.from(new Set([...dest.events, k])) : dest.events.filter((e) => e !== k) });
  const toggleDigest = (k: string, on: boolean) => save({ digests: on ? Array.from(new Set([...dest.digests, k])) : dest.digests.filter((e) => e !== k) });

  const sendTest = async (digest?: string) => {
    setTest({ state: 'sending', digest: !!digest });
    try {
      const r = await authedFetch('/api/alerts/test', { method: 'POST', body: JSON.stringify({ destinationId: dest.id || 'in_app', appId: dest.app_id ?? apps[0]?.id, digest }) });
      const j = await r.json() as { status?: string; detail?: string; error?: string };
      setTest({ state: j.status === 'sent' ? 'sent' : 'failed', detail: j.detail ?? j.error, digest: !!digest });
    } catch {
      setTest({ state: 'failed', detail: 'Appolyn ne répond pas. Réessaie dans un instant.' });
    }
    loadLog();
  };

  const on = dest.events.length;
  const isRevenue = on === REVENUE_KINDS.length && REVENUE_KINDS.every((k) => dest.events.includes(k));

  return (
    <div className={cn('rounded-xl border bg-card', dest.enabled ? 'border-border/60' : 'border-dashed border-border/60')}>
      <div className="flex items-center gap-3 px-4 py-3">
        <span className="h-8 w-8 rounded-lg bg-accent flex items-center justify-center shrink-0"><Icon className="h-4 w-4 text-muted-foreground" /></span>
        <button type="button" onClick={() => setOpen((v) => !v)} className="min-w-0 flex-1 text-left" aria-expanded={open}>
          <span className="block text-sm font-medium truncate">{destinationTitle(dest)}</span>
          <span className="block text-[12px] text-muted-foreground truncate">
            {dest.enabled ? (on === ALL_KINDS.length ? 'Tous les événements' : isRevenue ? 'Revenus seulement' : `${on} type${on > 1 ? 's' : ''} d'événement`) : 'Désactivée'}
            {' · '}{dest.environment === 'both' ? 'production et sandbox' : 'production seulement'}
            {dest.cadence === 'daily' ? ' · une fois par jour' : ' · temps réel'}
          </span>
        </button>
        <span className="text-[11px] text-muted-foreground w-16 text-right hidden sm:block">
          {saved === 'saving' ? 'Enregistrement…' : saved === 'ok' ? 'Enregistré' : saved === 'error' ? <span className="text-rose-600">Échec</span> : ''}
        </span>
        <Switch checked={dest.enabled} onCheckedChange={(v) => save({ enabled: v })} aria-label={dest.enabled ? 'Active' : 'Désactivée'} />
        <button type="button" onClick={() => setOpen((v) => !v)} className="h-8 w-8 rounded-lg hover:bg-accent flex items-center justify-center" aria-label="Déplier">
          <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
        </button>
      </div>

      {open && (
        <div className="border-t border-border/50 px-4 py-4 space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            <button type="button" className={btn} onClick={() => save({ events: [...ALL_KINDS] })}>Tout activer</button>
            <button type="button" className={btn} onClick={() => save({ events: [...REVENUE_KINDS] })}>Revenus seulement</button>
            <button type="button" className={btn} onClick={() => save({ events: [] })}>Tout désactiver</button>
            {onRemove && (
              <button type="button" onClick={onRemove} className="ml-auto inline-flex items-center gap-1.5 text-[13px] text-rose-600 hover:underline">
                <Trash2 className="h-3.5 w-3.5" />Retirer
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block min-w-0">
              <span className="text-xs text-muted-foreground">App</span>
              <select className={selectCls} value={dest.app_id ?? ''} onChange={(e) => save({ app_id: e.target.value || null })}>
                <option value="">Toutes les apps</option>
                {apps.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </label>
            <label className="block min-w-0">
              <span className="text-xs text-muted-foreground">Environnement</span>
              <select className={selectCls} value={dest.environment} onChange={(e) => save({ environment: e.target.value as DestinationRow['environment'] })}>
                <option value="production">Production seulement</option>
                <option value="both">Production et sandbox</option>
              </select>
            </label>
            <label className="block min-w-0">
              <span className="text-xs text-muted-foreground">Rythme</span>
              <select className={selectCls} value={dest.cadence} onChange={(e) => save({ cadence: e.target.value as DestinationRow['cadence'] })}>
                <option value="realtime">Dès que ça arrive</option>
                <option value="daily">Une fois par jour</option>
              </select>
            </label>
          </div>
          <div>
            <p className="text-xs text-muted-foreground mb-1.5">Résumé de tes chiffres, envoyé dès qu&apos;Apple publie ses rapports de la veille (l&apos;après-midi, heure de Paris)</p>
            <div className="flex items-center gap-4 flex-wrap text-sm">
              {[{ id: 'daily', label: 'Quotidien' }, { id: 'weekly', label: 'Hebdomadaire (lundi)' }, { id: 'monthly', label: 'Mensuel (le 1er)' }].map((o) => (
                <label key={o.id} className="inline-flex items-center gap-2">
                  <input type="checkbox" className="h-4 w-4 accent-[hsl(var(--primary))]" checked={dest.digests.includes(o.id)} onChange={(e) => toggleDigest(o.id, e.target.checked)} />
                  {o.label}
                </label>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-border/50 divide-y divide-border/50">
            {GROUPS.map((g) => {
              const kinds = KINDS.filter((k) => k.group === g.id);
              const n = kinds.filter((k) => dest.events.includes(k.kind)).length;
              const gOpen = openGroups.includes(g.id);
              return (
                <div key={g.id}>
                  <button type="button" onClick={() => setOpenGroups((s) => gOpen ? s.filter((x) => x !== g.id) : [...s, g.id])}
                    className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-accent/40">
                    <span className="text-sm font-medium">{g.label}</span>
                    <span className="flex items-center gap-2 text-[12px] text-muted-foreground">{n}/{kinds.length} activés<ChevronDown className={cn('h-4 w-4 transition-transform', gOpen && 'rotate-180')} /></span>
                  </button>
                  {gOpen && (
                    <ul className="px-4 pb-3 space-y-3">
                      {kinds.map((k) => (
                        <li key={k.kind} className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <p className="text-sm"><span className="mr-1.5" aria-hidden>{k.emoji}</span>{k.label}</p>
                            <p className="text-[12px] text-muted-foreground">{kindHelp(k.kind)}</p>
                          </div>
                          <Switch checked={dest.events.includes(k.kind)} onCheckedChange={(v) => toggleKind(k.kind, v)} aria-label={k.label} />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>

          {(dest.id || dest.channel === 'in_app') && (
            <div>
              <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
                <h3 className="text-sm font-medium">Derniers envois</h3>
                <div className="flex items-center gap-2">
                  <button type="button" className={btn} onClick={() => sendTest()} disabled={test.state === 'sending'}>
                    {test.state === 'sending' && !test.digest ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}Envoyer une alerte de test
                  </button>
                  {dest.digests.length > 0 && (
                    <button type="button" className={btn} onClick={() => sendTest(dest.digests.includes('daily') ? 'daily' : dest.digests[0])} disabled={test.state === 'sending'}>
                      {test.state === 'sending' && test.digest ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}Envoyer un résumé de test
                    </button>
                  )}
                  <button type="button" className={btn} onClick={loadLog} aria-label="Rafraîchir"><RefreshCw className="h-3.5 w-3.5" /><span className="hidden sm:inline">Rafraîchir</span></button>
                </div>
              </div>
              {test.state === 'sent' && <p className="text-[13px] text-emerald-600 mb-2">{test.digest ? 'Résumé de test envoyé, avec tes vrais chiffres.' : 'Alerte de test envoyée.'} {test.detail}</p>}
              {test.state === 'failed' && <p className="text-[13px] text-rose-600 mb-2">{test.digest ? 'Le résumé de test n\'est pas parti' : 'L\'alerte de test n\'est pas partie'} : {test.detail}</p>}
              <div className="rounded-lg border border-border/50 overflow-x-auto">
                <table className="w-full text-[13px] min-w-[480px]">
                  <thead className="bg-muted/40 text-muted-foreground">
                    <tr>
                      <th className="text-left font-medium px-3 py-1.5">Événement</th>
                      <th className="text-left font-medium px-3 py-1.5">Statut</th>
                      <th className="text-left font-medium px-3 py-1.5">Environnement</th>
                      <th className="text-left font-medium px-3 py-1.5">Date et heure</th>
                    </tr>
                  </thead>
                  <tbody>
                    {log === null ? (
                      <tr><td colSpan={4} className="px-3 py-2"><div className="h-3 w-40 rounded bg-muted animate-pulse" /></td></tr>
                    ) : log.length === 0 ? (
                      <tr><td colSpan={4} className="px-3 py-3 text-center text-muted-foreground">Aucune donnée</td></tr>
                    ) : log.map((l) => (
                      <tr key={l.id} className="border-t border-border/40">
                        <td className="px-3 py-1.5">{l.test ? '🧪 ' : ''}{kindInfo(l.kind).label}</td>
                        <td className="px-3 py-1.5">
                          <span className={l.status === 'sent' ? 'text-emerald-600' : 'text-rose-600'}>{l.status === 'sent' ? 'Envoyé' : 'Échec'}</span>
                          {l.status === 'failed' && l.detail && <span className="block text-[11px] text-muted-foreground max-w-[260px]">{l.detail.replace(/^(daily|weekly|monthly|events):\S+ · /, '')}</span>}
                        </td>
                        <td className="px-3 py-1.5 text-muted-foreground">{/sandbox/i.test(l.environment) ? 'Sandbox' : 'Production'}</td>
                        <td className="px-3 py-1.5 text-muted-foreground">{new Date(l.created_at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</td>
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
