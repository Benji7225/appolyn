'use client';
// Fiche client. Copiée de (étude : autopilote/specs/paywalls-utilisateurs.md §1.2) :
// - RevenueCat « Customer Profile » : « Customer details » (lignes dans son ordre, une sur deux grisée), « Notes »
//   (255 caractères, 10 au plus, « Added … on … », menu « ··· »), « Customer history » (icône ronde par type, phrase,
//   date grise, « View Detail » → « Event Details » avec le JSON brut), colonne droite « Entitlements »,
//   « App User IDs » (« Original App User ID » + « Copy »), « Attributes » (« Search »), « Attribution ».
// - Adapty « Profile » : retour « ← Profiles / <nom> », tirets quand une valeur manque, carte « Attribution »
//   (« Status », « Channel »), lignes de la carte « Product » (état, échéance, offre utilisée).
// - Mixpanel « Activity Feed » : jours avec calendrier, heure + nom d'événement + chevron qui déplie les propriétés,
//   boutons « Last 30 days » (30, 60, 90, tout) et « Hide Events ».
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft, CalendarDays, Check, ChevronDown, Copy, DollarSign, EyeOff, Hourglass, Info, MoreHorizontal, Plus,
  RefreshCw, Search, TriangleAlert, User, UserX, CircleSlash, Gift,
} from 'lucide-react';
import { useDashboard } from '@/lib/app-context';
import { EmptyState, SkeletonBlock } from '@/components/dashboard/shell';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuCheckboxItem, DropdownMenuLabel, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { Flag, RenewBadge, StatusBadge, dateTime, keyFromParam, money, relative, shortDate } from '@/components/customers/ui';
import { loadCustomers, loadJourney } from '@/lib/customers/load';
import { udb } from '@/lib/customers/db';
import { SDK_TX_EVENTS, type Customer, type SdkEventRow, type Subscription } from '@/lib/customers/model';
import { buildHistory, deviceName, groupByDay, journeyName, journeySuffix, JOURNEY_RANGES, type HistoryEntry, type HistoryTone } from '@/lib/customers/history';
import { isMissingTable } from '@/lib/alerts/client';
import { countryName } from '@/lib/countries-fr';
import { displaySource } from '@/lib/campaign-links';
import { cn } from '@/lib/utils';

const btn = 'inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-border bg-card text-[12px] font-medium hover:bg-accent transition-colors disabled:opacity-50';
const primaryBtn = 'inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-primary text-primary-foreground text-[12px] font-medium hover:opacity-90 transition-opacity disabled:opacity-50';
const card = 'rounded-xl border border-border/50 bg-card';
const NOTE_MAX = 255;
const NOTES_MAX = 10;
const JOURNEY_PAGE = 150;

type Note = { id: string; body: string; created_at: string };

function CopyButton({ value, label = 'Copier' }: { value: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => { navigator.clipboard?.writeText(value).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); }).catch(() => {}); }}
      className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline shrink-0"
      aria-label={`${label} ${value}`}
    >
      {done ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}{done ? 'Copié' : label}
    </button>
  );
}

const TONE: Record<HistoryTone, { Icon: typeof RefreshCw; cls: string }> = {
  renew: { Icon: RefreshCw, cls: 'bg-emerald-500/10 text-emerald-600' },
  money: { Icon: DollarSign, cls: 'bg-emerald-500/10 text-emerald-600' },
  person: { Icon: User, cls: 'bg-violet-500/10 text-violet-600' },
  trial: { Icon: Hourglass, cls: 'bg-amber-500/10 text-amber-600' },
  warn: { Icon: TriangleAlert, cls: 'bg-rose-500/10 text-rose-600' },
  neutral: { Icon: CircleSlash, cls: 'bg-muted text-muted-foreground' },
};

// Phrase de l'historique : produit et montant en gras, comme RevenueCat.
function Phrase({ h }: { h: HistoryEntry }) {
  const parts = h.text.split(/(\{p\}|\{m\})/);
  return (
    <span>
      {parts.map((p, i) => p === '{p}' ? <strong key={i} className="font-medium">{h.product ?? 'un produit'}</strong>
        : p === '{m}' ? <strong key={i} className="font-medium">{h.amount}</strong> : <span key={i}>{p}</span>)}
    </span>
  );
}

function SectionTitle({ title, info, right }: { title: string; info?: string; right?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 mb-3">
      <h2 className="text-[15px] font-semibold flex items-center gap-1.5">
        {title}
        {info && <span title={info} className="text-muted-foreground cursor-help"><Info className="h-3.5 w-3.5" /></span>}
      </h2>
      {right}
    </div>
  );
}

// Ligne clé / valeur, une sur deux grisée (« Customer details » de RevenueCat).
function Rows({ rows }: { rows: { label: string; value: React.ReactNode; info?: string }[] }) {
  return (
    <dl className="text-sm">
      {rows.map((r, i) => (
        <div key={r.label} className={cn('grid grid-cols-[minmax(0,38%)_minmax(0,1fr)] gap-3 px-3 py-2 rounded-md', i % 2 === 1 && 'bg-muted/50')}>
          <dt className="text-muted-foreground flex items-center gap-1">{r.label}{r.info && <span title={r.info} className="cursor-help"><Info className="h-3 w-3" /></span>}</dt>
          <dd className="min-w-0 break-words">{r.value ?? '-'}</dd>
        </div>
      ))}
    </dl>
  );
}

function subLine(s: Subscription): string {
  if (!s.expiresAt) return s.nonSubscription ? 'Achat unique, sans échéance' : 'Échéance inconnue';
  const d = shortDate(s.expiresAt);
  if (s.status === 'trialing') return s.autoRenew === 'renew' ? `Essai jusqu'au ${d}, puis abonnement (${relative(s.expiresAt)})` : `Essai jusqu'au ${d}, sans suite (${relative(s.expiresAt)})`;
  if (s.status === 'billing_retry') return `Paiement en échec depuis le ${d}, Apple réessaie`;
  if (s.status === 'grace') return `Paiement en échec, accès gardé pendant la période de grâce`;
  return s.autoRenew === 'renew' ? `Se renouvelle le ${d} (${relative(s.expiresAt)})` : `Expire le ${d} (${relative(s.expiresAt)})`;
}

export default function CustomerPage() {
  const params = useParams<{ key: string }>();
  const key = keyFromParam(params?.key ?? '');
  const { selectedApp } = useDashboard();
  const appId = selectedApp?.id;

  const [state, setState] = useState<'loading' | 'ok' | 'notfound' | 'error'>('loading');
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [appleState, setAppleState] = useState<'ok' | 'missing' | 'error'>('ok');
  const [journey, setJourney] = useState<SdkEventRow[] | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (!appId) return;
    let cancelled = false;
    setState('loading'); setJourney(null);
    loadCustomers(appId).then(async (d) => {
      if (cancelled) return;
      setAppleState(d.apple);
      const c = d.customers.find((x) => x.key === key) ?? null;
      setCustomer(c);
      setState(c ? 'ok' : d.sdkError ? 'error' : 'notfound');
      if (c?.sdk) {
        const ev = await loadJourney(c.sdk.id).catch(() => []);
        if (!cancelled) setJourney(ev);
      } else setJourney([]);
    }).catch(() => { if (!cancelled) setState('error'); });
    return () => { cancelled = true; };
  }, [appId, key, reload]);

  // ── Notes (RevenueCat) ──
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [notesMissing, setNotesMissing] = useState(false);
  const [noteDraft, setNoteDraft] = useState<string | null>(null);
  const [noteError, setNoteError] = useState('');
  const loadNotes = useCallback(async () => {
    if (!appId) return;
    const { data, error } = await udb.from('customer_notes').select('id, body, created_at').eq('app_id', appId).eq('customer_key', key).order('created_at', { ascending: false });
    if (error) { setNotesMissing(isMissingTable(error)); setNotes([]); return; }
    setNotesMissing(false); setNotes((data ?? []) as Note[]);
  }, [appId, key]);
  useEffect(() => { loadNotes(); }, [loadNotes]);
  const saveNote = async () => {
    const body = (noteDraft ?? '').trim();
    if (!body || !appId) return;
    if (body.length > NOTE_MAX) { setNoteError(`${NOTE_MAX} caractères au plus.`); return; }
    const { data: { user } } = await (await import('@/lib/supabase')).supabase.auth.getUser();
    const { error } = await udb.from('customer_notes').insert({ user_id: user?.id, app_id: appId, customer_key: key, body });
    if (error) { setNoteError(isMissingTable(error) ? 'Les notes arrivent avec la migration du 12/12, pas encore appliquée.' : /10/.test(error.message ?? '') ? `${NOTES_MAX} notes au plus par client : supprime une note pour en ajouter une.` : 'La note n\'a pas pu être enregistrée. Réessaie.'); return; }
    setNoteDraft(null); setNoteError(''); loadNotes();
  };
  const deleteNote = async (id: string) => { await udb.from('customer_notes').delete().eq('id', id); loadNotes(); };

  // ── Historique et parcours ──
  const sdkTx = useMemo(() => (journey ?? []).filter((e) => (SDK_TX_EVENTS as readonly string[]).includes(e.event)), [journey]);
  const history = useMemo(() => (customer ? buildHistory(customer, sdkTx) : []), [customer, sdkTx]);
  const [detail, setDetail] = useState<HistoryEntry | null>(null);
  const [historyLimit, setHistoryLimit] = useState(20);

  const [range, setRange] = useState<number>(30);
  const [hidden, setHidden] = useState<string[]>([]);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [journeyLimit, setJourneyLimit] = useState(JOURNEY_PAGE);
  const eventTypes = useMemo(() => Array.from(new Set((journey ?? []).map((e) => e.event))).sort((a, b) => journeyName(a).localeCompare(journeyName(b), 'fr')), [journey]);
  const visibleJourney = useMemo(() => {
    const since = range ? Date.now() - range * 86400_000 : 0;
    return (journey ?? []).filter((e) => !hidden.includes(e.event) && Date.parse(e.created_at) >= since);
  }, [journey, hidden, range]);
  const days = useMemo(() => groupByDay(visibleJourney.slice(0, journeyLimit)), [visibleJourney, journeyLimit]);

  // ── Attributs ──
  const [attrQuery, setAttrQuery] = useState('');

  if (!appId || state === 'loading') {
    return (
      <div className="p-4 md:p-8 space-y-4">
        <div className="h-4 w-40 rounded bg-muted animate-pulse" />
        <div className="h-7 w-80 max-w-full rounded bg-muted animate-pulse" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-4"><SkeletonBlock rows={8} /><SkeletonBlock rows={5} /></div>
          <div className="space-y-4"><SkeletonBlock rows={3} /><SkeletonBlock rows={4} /></div>
        </div>
      </div>
    );
  }

  const back = (
    <Link href="/app/clients" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft className="h-4 w-4" /> Clients
    </Link>
  );

  if (state === 'error' || state === 'notfound' || !customer) {
    return (
      <div className="p-4 md:p-8 space-y-4">
        {back}
        {state === 'error' ? (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 text-sm flex items-center justify-between gap-3 flex-wrap">
            <span className="text-rose-600">Impossible de charger ce client pour le moment.</span>
            <button className={btn} onClick={() => setReload((x) => x + 1)}><RefreshCw className="h-3.5 w-3.5" /> Réessayer</button>
          </div>
        ) : (
          <EmptyState icon={UserX} title="Client introuvable"
            description={`Aucun client « ${key.replace(/^(sdk|apple):/, '')} » dans ${selectedApp?.name ?? 'cette app'}. Il appartient peut-être à une autre app : change d'app en haut à droite.`}
            action={<Link href="/app/clients" className={primaryBtn}>Retour aux clients</Link>} />
        )}
      </div>
    );
  }

  const c = customer;
  const sdk = c.sdk;
  const active = c.subscriptions.filter((s) => ['active', 'trialing', 'grace', 'billing_retry'].includes(s.status));
  const purchases = history.filter((h) => h.source !== 'app');
  const attrRows: { k: string; v: string; reserved?: boolean }[] = [
    ...(sdk ? [
      { k: 'idfv', v: sdk.idfv, reserved: true },
      { k: 'Ville (IP)', v: sdk.ip_city ?? '', reserved: true },
      { k: 'Fuseau horaire', v: sdk.timezone ?? '', reserved: true },
      { k: 'Écran', v: sdk.screen_w && sdk.screen_h ? `${sdk.screen_w} × ${sdk.screen_h}` : '', reserved: true },
      { k: 'Région de l\'appareil', v: sdk.region ?? '', reserved: true },
    ] : []),
    ...Object.entries(c.attributes).map(([k, v]) => ({ k, v })),
  ].filter((r) => r.v !== '');
  const q = attrQuery.trim().toLowerCase();
  const attrShown = q ? attrRows.filter((r) => r.k.toLowerCase().includes(q) || r.v.toLowerCase().includes(q)) : attrRows;
  const countryLabel = c.country ? `${countryName(c.country)}` : null;

  return (
    <div className="p-4 md:p-8">
      {/* En-tête : fil d'Adapty, identifiant de RevenueCat */}
      <div className="mb-6 space-y-2">
        <div className="flex items-center gap-1.5 text-sm text-muted-foreground min-w-0">
          {back}<span>/</span><span className="truncate text-foreground font-mono text-[13px]">{c.appUserId}</span>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="text-xl md:text-2xl font-semibold tracking-tight font-mono break-all min-w-0">{c.appUserId}</h1>
          <CopyButton value={c.appUserId} />
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <Flag code={c.country ?? c.storeCountry} />
          {c.status ? <StatusBadge status={c.status} /> : <span className="text-[12px] text-muted-foreground">Aucun achat</span>}
          {c.autoRenew && <RenewBadge value={c.autoRenew} />}
          {c.kind === 'apple' && <span className="text-[11px] rounded-full bg-muted px-2 py-0.5 text-muted-foreground">Anonyme, connu par les notifications d&apos;Apple</span>}
          {c.sandbox && <span className="text-[11px] rounded-full bg-muted px-2 py-0.5 text-muted-foreground">Achat sandbox</span>}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] items-start">
        {/* ── Colonne principale ── */}
        <div className="space-y-6 min-w-0">
          <section className={cn(card, 'p-4 md:p-5')}>
            <SectionTitle title="Détails du client" />
            <Rows rows={[
              { label: 'Identifiant d\'utilisateur', value: <span className="flex items-center gap-2 min-w-0"><span className="font-mono text-[12px] truncate">{c.appUserId}</span><CopyButton value={c.appUserId} /></span>,
                info: c.kind === 'sdk' ? 'L\'IDFV de l\'appareil, envoyé par le SDK Appolyn.' : 'Identifiant de transaction d\'origine d\'Apple : ce client n\'est connu que par les notifications d\'Apple.' },
              { label: 'Dernière version de l\'app', value: c.appVersion ?? '-' },
              { label: 'Pays', value: countryLabel ? <span className="inline-flex items-center gap-1.5"><Flag code={c.country} />{countryLabel}</span> : '-', info: 'Pays de la dernière adresse IP vue par le SDK, sinon pays du store.' },
              { label: 'Total dépensé', value: c.spent > 0 ? money(c.spent, c.currency) : '-', info: 'Achats de production, remboursements déduits, dans la devise payée.' },
              { label: 'Dernière ouverture', value: c.kind === 'sdk' ? dateTime(c.lastSeen) : '-' },
              { label: 'Client depuis', value: dateTime(c.firstSeen) },
              { label: 'Dernière version d\'iOS', value: c.osVersion ? `${c.platform ?? 'iOS'} ${c.osVersion}` : '-' },
              { label: 'Dernière langue', value: c.language ?? '-' },
              { label: 'Appareil', value: deviceName(c.device) ?? '-' },
              ...(c.storeCountry && c.storeCountry !== c.country ? [{ label: 'Pays du store', value: <span className="inline-flex items-center gap-1.5"><Flag code={c.storeCountry} />{countryName(c.storeCountry)}</span> }] : []),
            ]} />
          </section>

          {/* Notes (RevenueCat) */}
          <section className={cn(card, 'p-4 md:p-5')}>
            <SectionTitle title="Notes" right={!notesMissing && noteDraft === null && (
              <button className="inline-flex items-center gap-1 text-[13px] font-medium text-primary hover:underline disabled:opacity-50 disabled:no-underline"
                disabled={(notes?.length ?? 0) >= NOTES_MAX} title={(notes?.length ?? 0) >= NOTES_MAX ? `${NOTES_MAX} notes au plus par client` : undefined}
                onClick={() => { setNoteDraft(''); setNoteError(''); }}>
                <Plus className="h-3.5 w-3.5" /> Ajouter une note
              </button>
            )} />
            {notesMissing ? (
              <p className="text-[13px] text-muted-foreground">Les notes arrivent avec la migration du 12/12, pas encore appliquée.</p>
            ) : (
              <div className="space-y-3">
                {noteDraft !== null && (
                  <div className="space-y-2">
                    <textarea autoFocus value={noteDraft} maxLength={NOTE_MAX} rows={3} onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="Ex. A écrit au support le 3 déc. : voulait un reçu pour sa mutuelle."
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className={cn('text-[11px] tabular-nums', noteDraft.length >= NOTE_MAX ? 'text-rose-600' : 'text-muted-foreground')}>{noteDraft.length} / {NOTE_MAX}</span>
                      <div className="flex items-center gap-2">
                        <button className={btn} onClick={() => { setNoteDraft(null); setNoteError(''); }}>Annuler</button>
                        <button className={primaryBtn} disabled={!noteDraft.trim()} onClick={saveNote}>Enregistrer</button>
                      </div>
                    </div>
                    {noteError && <p className="text-[12px] text-rose-600">{noteError}</p>}
                  </div>
                )}
                {notes === null ? <div className="h-10 rounded bg-muted/60 animate-pulse" /> : notes.length === 0 && noteDraft === null ? (
                  <p className="text-[13px] text-muted-foreground">Aucune note. Garde ici ce que le support doit savoir sur ce client.</p>
                ) : notes.map((n) => (
                  <div key={n.id} className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm whitespace-pre-wrap break-words">{n.body}</p>
                      <p className="text-[12px] text-muted-foreground mt-0.5">Ajoutée le {dateTime(n.created_at, false)}</p>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger className="h-7 w-7 inline-flex items-center justify-center rounded-md hover:bg-accent text-muted-foreground shrink-0" aria-label="Actions de la note"><MoreHorizontal className="h-4 w-4" /></DropdownMenuTrigger>
                      <DropdownMenuContent align="end"><DropdownMenuItem className="text-rose-600" onClick={() => deleteNote(n.id)}>Supprimer</DropdownMenuItem></DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Historique client (RevenueCat) */}
          <section className={cn(card, 'p-4 md:p-5')}>
            <SectionTitle title="Historique client" info="Les achats, essais, renouvellements, résiliations et remboursements, du plus récent au plus ancien. Source : notifications d'Apple, sinon les achats vus par le SDK." />
            {appleState === 'missing' && c.kind === 'sdk' && (
              <p className="text-[12px] text-muted-foreground mb-3">Résiliations, problèmes de paiement et expirations arrivent avec les notifications d&apos;Apple (migration du 12/12, pas encore appliquée). En attendant : les achats vus par le SDK.</p>
            )}
            <ol className="space-y-4">
              {history.slice(0, historyLimit).map((h) => {
                const t = TONE[h.tone];
                return (
                  <li key={h.id} className="flex items-start gap-3">
                    <span className={cn('h-8 w-8 rounded-full inline-flex items-center justify-center shrink-0', t.cls)}><t.Icon className="h-4 w-4" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-snug"><Phrase h={h} /></p>
                      <p className="text-[12px] text-muted-foreground mt-0.5">{dateTime(h.at, false)}{h.source === 'sdk' && ' · vu par le SDK'}</p>
                    </div>
                    {h.detail && <button className="text-[13px] font-medium text-primary hover:underline shrink-0 self-center" onClick={() => setDetail(h)}>Voir le détail</button>}
                  </li>
                );
              })}
            </ol>
            {history.length > historyLimit && <button className={cn(btn, 'mt-4')} onClick={() => setHistoryLimit((x) => x + 50)}>Afficher plus ({history.length - historyLimit})</button>}
            {purchases.length === 0 && <p className="text-[13px] text-muted-foreground mt-3">Aucun achat reçu pour ce client.</p>}
          </section>

          {/* Parcours (Activity Feed de Mixpanel) */}
          <section className={cn(card, 'p-4 md:p-5')}>
            <SectionTitle title="Parcours" info="Tout ce que l'app a envoyé pour ce client, du plus récent au plus ancien : ouvertures, écrans, paywalls, achats, attributs."
              right={c.kind === 'sdk' && (
                <div className="flex items-center gap-2">
                  <DropdownMenu>
                    <DropdownMenuTrigger className={btn}><CalendarDays className="h-3.5 w-3.5" />{JOURNEY_RANGES.find((r) => r.days === range)?.label}</DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {JOURNEY_RANGES.map((r) => <DropdownMenuItem key={r.days} onClick={() => { setRange(r.days); setJourneyLimit(JOURNEY_PAGE); }}>{r.label}</DropdownMenuItem>)}
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <DropdownMenu>
                    <DropdownMenuTrigger className={cn(btn, hidden.length > 0 && 'border-primary/40 text-primary')} disabled={!eventTypes.length}>
                      <EyeOff className="h-3.5 w-3.5" /><span className="hidden sm:inline">Masquer des événements</span>{hidden.length > 0 && <span className="tabular-nums">({hidden.length})</span>}
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-64">
                      <DropdownMenuLabel className="text-[12px]">Événements affichés</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      {eventTypes.map((ev) => (
                        <DropdownMenuCheckboxItem key={ev} checked={!hidden.includes(ev)} onSelect={(e) => e.preventDefault()}
                          onCheckedChange={(on) => setHidden((h) => (on ? h.filter((x) => x !== ev) : [...h, ev]))}>
                          {journeyName(ev)}
                        </DropdownMenuCheckboxItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              )} />
            {c.kind === 'apple' ? (
              <p className="text-[13px] text-muted-foreground">Ce client n&apos;est connu que par les notifications d&apos;Apple : son parcours dans l&apos;app apparaît quand l&apos;app envoie ses événements avec le SDK Appolyn.</p>
            ) : journey === null ? (
              <SkeletonBlock rows={5} className="border-0 p-0" />
            ) : visibleJourney.length === 0 ? (
              <div className="text-[13px] text-muted-foreground flex items-center gap-2 flex-wrap">
                {journey.length === 0 ? 'Aucun événement reçu pour ce client.' : `Aucun événement${range ? ` sur les ${range} derniers jours` : ''}${hidden.length ? ' avec ces filtres' : ''}.`}
                {range !== 0 && journey.length > 0 && <button className="text-primary hover:underline" onClick={() => setRange(0)}>Tout afficher</button>}
              </div>
            ) : (
              <div className="-mx-4 md:-mx-5">
                {days.map((d) => (
                  <div key={d.day}>
                    <div className="flex items-center gap-2 px-4 md:px-5 py-2.5 text-[13px] font-semibold border-t border-border/50">
                      <CalendarDays className="h-4 w-4 text-muted-foreground" />{d.label}
                    </div>
                    {d.events.map((e, i) => {
                      const id = e.id ?? `${d.day}-${i}`;
                      const props = Object.entries(e.properties ?? {}).filter(([k]) => k !== '_ctx');
                      const ctx = (e.properties?._ctx ?? null) as Record<string, unknown> | null;
                      const suffix = journeySuffix(e);
                      return (
                        <div key={id} className="border-t border-border/30 ml-4 md:ml-11">
                          <button className="w-full flex items-center gap-3 pr-4 md:pr-5 py-2.5 text-left hover:bg-accent/40" onClick={() => setOpen((o) => ({ ...o, [id]: !o[id] }))} aria-expanded={!!open[id]}>
                            <span className="text-[12px] text-muted-foreground tabular-nums w-16 shrink-0">{new Date(e.created_at).toLocaleTimeString('fr-FR')}</span>
                            <span className="text-sm min-w-0 flex-1 truncate">{journeyName(e.event)}{suffix && <span className="text-muted-foreground"> · {suffix}</span>}</span>
                            <ChevronDown className={cn('h-4 w-4 text-muted-foreground shrink-0 transition-transform', open[id] && 'rotate-180')} />
                          </button>
                          {open[id] && (
                            <div className="pb-3 pr-4 md:pr-5 pl-[76px] text-[12px] space-y-1">
                              <div className="grid grid-cols-[minmax(0,40%)_minmax(0,1fr)] gap-x-3 gap-y-1">
                                <span className="text-muted-foreground">Événement</span><span className="font-mono break-all">{e.event}</span>
                                {e.value != null && <><span className="text-muted-foreground">Valeur</span><span>{e.currency ? money(e.value, e.currency) : e.value}</span></>}
                                {props.map(([k, v]) => <Fragment key={k}><span className="text-muted-foreground break-all">{k}</span><span className="break-all">{typeof v === 'object' ? JSON.stringify(v) : String(v)}</span></Fragment>)}
                                {ctx && Object.entries(ctx).filter(([, v]) => v != null && v !== '').map(([k, v]) => <Fragment key={`ctx-${k}`}><span className="text-muted-foreground/80 break-all">{k}</span><span className="text-muted-foreground break-all">{typeof v === 'object' ? JSON.stringify(v) : String(v)}</span></Fragment>)}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
                {visibleJourney.length > journeyLimit && (
                  <div className="border-t border-border/50 px-4 md:px-5 pt-3 flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[12px] text-muted-foreground">{journeyLimit} sur {visibleJourney.length.toLocaleString('fr-FR')} événements</span>
                    <button className={btn} onClick={() => setJourneyLimit((x) => x + JOURNEY_PAGE)}>Afficher plus</button>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        {/* ── Colonne droite ── */}
        <div className="space-y-6 min-w-0">
          {/* Droits actifs (Entitlements de RevenueCat, lignes de la carte Product d'Adapty) */}
          <section className={cn(card, 'p-4')}>
            <SectionTitle title="Droits actifs" info="Les abonnements qui donnent accès à l'app en ce moment : actifs, en essai, en période de grâce ou en relance de paiement."
              right={<button className="inline-flex items-center gap-1 text-[12px] font-medium text-muted-foreground cursor-not-allowed" disabled title="Offrir l'accès demande que l'app lise ses droits sur Appolyn (SDK) : pas encore possible."><Gift className="h-3.5 w-3.5" /> Offrir</button>} />
            {active.length === 0 ? (
              <p className="text-[13px] text-muted-foreground">Aucun droit actif.</p>
            ) : (
              <div className="space-y-3">
                {active.map((s) => (
                  <div key={s.originalTransactionId} className="rounded-lg border border-border/50 p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium truncate">{s.productId || 'Produit inconnu'}</span>
                      <StatusBadge status={s.status} />
                    </div>
                    <p className="text-[12px] text-muted-foreground">{subLine(s)}</p>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {s.autoRenew && <RenewBadge value={s.autoRenew} />}
                      {s.trialStartAt && <span className="text-[11px] rounded-full bg-muted px-2 py-0.5 text-muted-foreground">Essai utilisé</span>}
                      {s.sandbox && <span className="text-[11px] rounded-full bg-muted px-2 py-0.5 text-muted-foreground">Sandbox</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <p className="text-[11px] text-muted-foreground mt-3">Offrir l&apos;accès à la main arrive quand le SDK lira les droits sur Appolyn.</p>
          </section>

          {/* Identifiants (App User IDs de RevenueCat) */}
          <section className={cn(card, 'p-4')}>
            <SectionTitle title="Identifiants" info="L'identifiant du client et ceux de ses abonnements chez Apple (identifiant de transaction d'origine), pour retrouver un achat dans App Store Connect ou une réclamation." />
            <ul className="space-y-3">
              <li className="min-w-0">
                <p className="font-mono text-[12px] break-all">{c.appUserId}</p>
                <p className="text-[12px] text-muted-foreground flex items-center gap-2">{c.kind === 'sdk' ? 'Identifiant d\'origine (IDFV)' : 'Transaction d\'origine Apple'}<CopyButton value={c.appUserId} /></p>
              </li>
              {c.kind === 'sdk' && c.subscriptions.map((s, i) => (
                <li key={s.originalTransactionId} className="min-w-0">
                  <p className="font-mono text-[12px] break-all">{s.originalTransactionId}</p>
                  <p className="text-[12px] text-muted-foreground flex items-center gap-2">Abonnement n°{i + 1}{s.productId && `, ${s.productId}`}<CopyButton value={s.originalTransactionId} /></p>
                </li>
              ))}
              {c.kind === 'sdk' && c.subscriptions.length === 0 && c.transactionIds.slice(0, 5).map((t, i) => (
                <li key={t} className="min-w-0">
                  <p className="font-mono text-[12px] break-all">{t}</p>
                  <p className="text-[12px] text-muted-foreground flex items-center gap-2">Transaction n°{i + 1}, vue par le SDK<CopyButton value={t} /></p>
                </li>
              ))}
            </ul>
          </section>

          {/* Attributs (Attributes de RevenueCat, « Search ») */}
          <section className={cn(card, 'p-4')}>
            <SectionTitle title="Attributs" info="Ce que l'app sait de ce client : l'appareil, et ce qu'elle déclare avec Appolyn.setUserProperty (niveau, objectif…)." />
            {attrRows.length === 0 ? (
              <p className="text-[13px] text-muted-foreground">{c.kind === 'apple' ? 'Aucun attribut : ce client n\'est connu que par Apple.' : 'Aucun attribut reçu.'}</p>
            ) : (
              <>
                <div className="relative mb-2">
                  <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input value={attrQuery} onChange={(e) => setAttrQuery(e.target.value)} placeholder="Rechercher"
                    className="w-full h-8 rounded-lg border border-border bg-background pl-8 pr-2 text-[12px] focus:outline-none focus:ring-2 focus:ring-primary/30" />
                </div>
                <dl className="text-[13px] divide-y divide-border/40">
                  {attrShown.map((r) => (
                    <div key={r.k} className="flex items-start justify-between gap-3 py-1.5">
                      <dt className={cn('min-w-0 break-all', r.reserved ? 'text-muted-foreground' : 'font-medium')}>{r.k}</dt>
                      <dd className={cn('text-right min-w-0 break-all', r.k === 'idfv' && 'font-mono text-[11px]')}>{r.v}</dd>
                    </div>
                  ))}
                  {attrShown.length === 0 && <p className="py-2 text-[12px] text-muted-foreground">Aucun attribut ne correspond.</p>}
                </dl>
              </>
            )}
          </section>

          {/* Attribution (Adapty, RevenueCat) */}
          <section className={cn(card, 'p-4')}>
            <SectionTitle title="Attribution" />
            {c.kind === 'apple' ? (
              <p className="text-[13px] text-muted-foreground">Inconnue sans le SDK.</p>
            ) : (
              <dl className="text-[13px] space-y-1.5">
                <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Statut</dt><dd>{!c.source || /organic|organique/i.test(c.source) ? 'Organique' : 'Non organique'}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Canal</dt><dd className="text-right">{c.source ? displaySource(c.source) : '-'}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Fiabilité</dt><dd className="text-right">{c.confidence === 1 ? (c.source === 'Apple Search Ads' ? 'Certaine (Apple Search Ads)' : 'Certaine (déclarée)') : c.source && !/organic/i.test(c.source) ? 'Lien de campagne' : 'Par défaut, sans signal'}</dd></div>
              </dl>
            )}
          </section>
        </div>
      </div>

      {/* Détail de l'événement (Event Details de RevenueCat) */}
      <Sheet open={!!detail} onOpenChange={(o) => { if (!o) setDetail(null); }}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Détail de l&apos;événement</SheetTitle>
            <SheetDescription>{detail && <Phrase h={detail} />}</SheetDescription>
          </SheetHeader>
          {detail?.detail && (
            <div className="mt-4 space-y-4">
              <Rows rows={[
                { label: 'ID', value: <span className="font-mono text-[12px] break-all">{detail.detail.id || '-'}</span> },
                { label: 'Client', value: <span className="font-mono text-[12px] break-all">{c.appUserId}</span> },
                { label: 'Date', value: dateTime(detail.at) },
                { label: 'Type', value: <span className="font-mono text-[12px]">{detail.detail.type}</span> },
                { label: 'Source', value: detail.source === 'apple' ? 'Notification d\'Apple' : 'SDK Appolyn (StoreKit)' },
              ]} />
              <div>
                <h3 className="text-sm font-semibold mb-2">Données de l&apos;événement</h3>
                <pre className="rounded-lg bg-muted/60 p-3 text-[11px] leading-relaxed overflow-x-auto whitespace-pre-wrap break-all">{JSON.stringify(detail.detail.data, null, 2)}</pre>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
