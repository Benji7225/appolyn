'use client';

// ── Utilisateurs › Répartition ───────────────────────────────────────────────────────────────────────
// Les analyses qui vivaient sur l'ancienne page Utilisateurs, gardées telles quelles : d'où viennent tes
// utilisateurs (carte d'acquisition), répartition par propriété collectée dans l'app, revenu par profil
// (ARPU par choix), revenu par source. Un clic sur une valeur ouvre la liste des clients filtrée
// (constructeur d'audiences de RevenueCat).
import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { BarChart3, TrendingUp, Megaphone, Users } from 'lucide-react';
import { useDashboard } from '@/lib/app-context';
import { FUNNEL_COLOR } from '@/lib/funnel';
import { AcquisitionCard } from '@/components/clients/acquisition-card';
import { displaySource } from '@/lib/campaign-links';
import { PageHeader, EmptyState, SkeletonBlock } from '@/components/dashboard/shell';
import { ClientsNav } from '@/components/customers/ui';
import { udb as db } from '@/lib/customers/db';
import type { SdkClientRow as SdkClient } from '@/lib/customers/model';

const humanizeKey = (k: string) =>
  k.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^\w/, (c) => c.toUpperCase());
const fmtVal = (v: unknown): string =>
  typeof v === 'boolean' ? (v ? 'Oui' : 'Non')
    : Array.isArray(v) ? v.map(String).join(', ')
    : v == null ? '—' : String(v);
const curSymbol = (cur?: string | null) => (cur === 'USD' ? '$' : cur === 'GBP' ? '£' : '€');
const fmtMoney = (n: number, cur?: string | null) => `${n.toFixed(2).replace('.', ',')} ${curSymbol(cur)}`;

export default function RepartitionPage() {
  const { selectedApp } = useDashboard();
  const router = useRouter();
  const [sdkClients, setSdkClients] = useState<SdkClient[]>([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setLoaded(false);
    (async () => {
      if (!selectedApp?.id) { setSdkClients([]); setLoaded(true); return; }
      const { data } = await db.from('sdk_clients').select('*').eq('app_id', selectedApp.id).order('last_seen', { ascending: false }).limit(2000);
      if (!cancelled) { setSdkClients((data ?? []) as SdkClient[]); setLoaded(true); }
    })();
    return () => { cancelled = true; };
  }, [selectedApp?.id]);
  // Un clic sur une valeur ouvre la liste des clients filtrée.
  const filter = null as { key: string; value: string } | null;
  const setFilter = (f: { key: string; value: string } | null) => {
    if (!f) return;
    router.push(f.key === '__source' ? `/app/clients?source=${encodeURIComponent(f.value)}` : `/app/clients?attr=${encodeURIComponent(f.key)}&val=${encodeURIComponent(f.value)}`);
  };
  // Segmentation : la répartition de TES utilisateurs par propriété qu'ils ont
  // choisie dans ton app (niveau, genre, objectif…). On prend la valeur la plus
  // récente de chaque utilisateur par clé, puis on agrège. 100% réel (SDK), on ne
  // garde que les propriétés catégorielles (peu de valeurs distinctes).
  const [segments, setSegments] = useState<{ key: string; total: number; values: { value: string; count: number }[] }[]>([]);
  // Valeur (formatée) de chaque propriété par utilisateur, pour filtrer la table.
  const [clientProps, setClientProps] = useState<Record<string, Record<string, string>>>({});
    useEffect(() => {
    let cancelled = false;
    (async () => {
      const ids = sdkClients.map((c) => c.id);
      if (ids.length === 0) { setSegments([]); setClientProps({}); return; }
      // Seulement ce que l'app déclare sur l'utilisateur (setUserProperty, setSource), pas les propriétés
      // techniques des autres événements (id d'un paywall, nom d'écran) : mêmes attributs que la fiche client.
      const { data } = await db.from('sdk_events').select('client_id, properties').in('client_id', ids).in('event', ['user_property', 'source'])
        .order('created_at', { ascending: false }).limit(5000);
      if (cancelled) return;
      const rows = (data ?? []) as { client_id: string; properties: Record<string, unknown> | null }[];
      const latest: Record<string, Record<string, unknown>> = {};
      for (const r of rows) {
        if (!r.properties || typeof r.properties !== 'object') continue;
        const cur = latest[r.client_id] ?? (latest[r.client_id] = {});
        for (const [k, v] of Object.entries(r.properties)) {
          if (k === '_ctx') continue;
          if (!(k in cur) && v != null && v !== '') cur[k] = v;
        }
      }
      const counts: Record<string, Record<string, number>> = {};
      for (const cid of Object.keys(latest)) {
        for (const [k, v] of Object.entries(latest[cid])) {
          const vs = fmtVal(v);
          counts[k] = counts[k] ?? {};
          counts[k][vs] = (counts[k][vs] ?? 0) + 1;
        }
      }
      const segs = Object.entries(counts).map(([key, vc]) => {
        const values = Object.entries(vc).map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count);
        const total = values.reduce((s, v) => s + v.count, 0);
        return { key, total, values };
      }).filter((s) => s.values.length >= 1 && s.values.length <= 12).sort((a, b) => b.total - a.total);
      setSegments(segs);
      const cpf: Record<string, Record<string, string>> = {};
      for (const cid of Object.keys(latest)) { cpf[cid] = {}; for (const [k, v] of Object.entries(latest[cid])) cpf[cid][k] = fmtVal(v); }
      setClientProps(cpf);
    })();
    return () => { cancelled = true; };
  }, [sdkClients]);

  // Croisement propriété × revenu : pour chaque choix collecté dans l'app, le
  // revenu moyen par utilisateur (ARPU) et le taux de payants. Répond à « est-ce
  // que mes "Engagé" paient plus ? ». 100% réel : revenu SDK × propriété SDK.
  const domCur = useMemo(() => {
    const c: Record<string, number> = {};
    for (const x of sdkClients) if (x.currency) c[x.currency] = (c[x.currency] ?? 0) + 1;
    return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'EUR';
  }, [sdkClients]);
  const totalRevenue = useMemo(() => sdkClients.reduce((s, c) => s + (Number(c.total_revenue) || 0), 0), [sdkClients]);
  const overallArpu = sdkClients.length ? totalRevenue / sdkClients.length : 0;
  const incomeByProp = useMemo(() => {
    type Cell = { value: string; users: number; payers: number; revenue: number };
    const byKey: Record<string, Record<string, Cell>> = {};
    for (const c of sdkClients) {
      const props = clientProps[c.id];
      if (!props) continue;
      const rev = Number(c.total_revenue) || 0;
      const paid = !!c.has_purchased || rev > 0;
      for (const [k, v] of Object.entries(props)) {
        const bucket = (byKey[k] ??= {});
        const cell = bucket[v] ?? (bucket[v] = { value: v, users: 0, payers: 0, revenue: 0 });
        cell.users += 1; if (paid) cell.payers += 1; cell.revenue += rev;
      }
    }
    return Object.entries(byKey).map(([key, cells]) => {
      const values = Object.values(cells)
        .map((c) => ({ ...c, arpu: c.users ? c.revenue / c.users : 0, payRate: c.users ? c.payers / c.users : 0 }))
        .sort((a, b) => b.arpu - a.arpu);
      const payers = values.reduce((s, v) => s + v.payers, 0);
      return { key, values, payers, maxArpu: values[0]?.arpu ?? 0 };
    }).filter((g) => g.values.length >= 2 && g.values.length <= 12 && g.payers >= 1)
      .sort((a, b) => b.payers - a.payers);
  }, [sdkClients, clientProps]);
  // Le segment le plus rentable (≥2 utilisateurs, nettement au-dessus de la moyenne).
  const topInsight = useMemo(() => {
    let best: { key: string; value: string; arpu: number } | null = null;
    for (const g of incomeByProp) for (const v of g.values) {
      if (v.users >= 2 && (!best || v.arpu > best.arpu)) best = { key: g.key, value: v.value, arpu: v.arpu };
    }
    return best && overallArpu > 0 && best.arpu > overallArpu * 1.2 ? best : null;
  }, [incomeByProp, overallArpu]);

  // Revenu par SOURCE d'acquisition : quel canal ramène les utilisateurs qui
  // paient. La source vit directement sur sdk_clients (attributed_source), pas
  // dans les properties. 100% réel : revenu SDK × source SDK.
  const incomeBySource = useMemo(() => {
    const m: Record<string, { users: number; payers: number; revenue: number }> = {};
    for (const c of sdkClients) {
      const src = displaySource(c.attributed_source);
      const rev = Number(c.total_revenue) || 0;
      const paid = !!c.has_purchased || rev > 0;
      const cell = (m[src] ??= { users: 0, payers: 0, revenue: 0 });
      cell.users += 1; if (paid) cell.payers += 1; cell.revenue += rev;
    }
    const rows = Object.entries(m).map(([source, v]) => ({
      source, ...v, arpu: v.users ? v.revenue / v.users : 0, payRate: v.users ? v.payers / v.users : 0,
    })).sort((a, b) => b.arpu - a.arpu);
    return { rows, maxArpu: rows[0]?.arpu ?? 0, payers: rows.reduce((s, x) => s + x.payers, 0) };
  }, [sdkClients]);
  const nothing = loaded && sdkClients.length === 0;
  return (
    <div className="p-4 md:p-8">
      <PageHeader title="Utilisateurs" description="D'où viennent tes utilisateurs, ce qu'ils choisissent dans ton app, et qui paie le plus." />
      <ClientsNav />
      <AcquisitionCard storeUrl={selectedApp?.store_url} clients={sdkClients} />

      {/* Segmentation : répartition par propriété collectée dans l'app */}
      {segments.length > 0 && (
        <div className="mb-6">
          <h2 className="text-sm font-medium mb-3 inline-flex items-center gap-2"><BarChart3 className="h-4 w-4 text-muted-foreground" /> Répartition de tes utilisateurs <span className="text-muted-foreground font-normal">· d&apos;après ce que ton app collecte</span></h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {segments.map((s) => (
              <div key={s.key} className="bg-card border border-border/40 rounded-xl p-4">
                <p className="text-xs font-medium mb-2.5">{humanizeKey(s.key)} <span className="text-muted-foreground font-normal">· {s.total}</span></p>
                <div className="space-y-2">
                  {s.values.slice(0, 6).map((v) => {
                    const pct = Math.round((v.count / s.total) * 100);
                    const active = filter?.key === s.key && filter?.value === v.value;
                    return (
                      <button key={v.value} type="button"
                        onClick={() => setFilter(active ? null : { key: s.key, value: v.value })}
                        title={active ? 'Retirer le filtre' : `Filtrer : ${humanizeKey(s.key)} = ${v.value}`}
                        className={`w-full text-left rounded-md px-1.5 py-1 -mx-1.5 transition-colors ${active ? 'bg-primary/10' : 'hover:bg-accent/50'}`}>
                        <div className="flex items-center justify-between text-xs mb-0.5 gap-2">
                          <span className={`truncate ${active ? 'text-primary font-medium' : ''}`}>{v.value}</span>
                          <span className="text-muted-foreground tabular-nums shrink-0">{pct}% · {v.count}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-accent overflow-hidden">
                          <div className={`h-full rounded-full ${active ? 'bg-primary' : 'bg-primary/60'}`} style={{ width: `${Math.max(pct, 2)}%` }} />
                        </div>
                      </button>
                    );
                  })}
                  {s.values.length > 6 && <p className="text-[11px] text-muted-foreground">+{s.values.length - 6} autres valeurs</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Croisement propriété × revenu : qui paie le plus, par choix dans l'app */}
      {incomeByProp.length > 0 && (
        <div className="mb-6">
          <h2 className="text-sm font-medium mb-3 inline-flex items-center gap-2"><TrendingUp className="h-4 w-4 text-muted-foreground" /> Revenu par profil <span className="text-muted-foreground font-normal">· qui paie le plus, selon les choix dans ton app</span></h2>
          {topInsight && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] p-4 mb-4 flex items-start gap-2.5">
              <TrendingUp className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
              <p className="text-sm">Tes utilisateurs « {topInsight.value} » ({humanizeKey(topInsight.key)}) rapportent <strong>{fmtMoney(topInsight.arpu, domCur)}</strong> en moyenne, soit <strong>{(topInsight.arpu / overallArpu).toFixed(1)}×</strong> la moyenne de l&apos;app. C&apos;est ton segment le plus rentable, donne-lui la priorité.</p>
            </div>
          )}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {incomeByProp.map((g) => (
              <div key={g.key} className="bg-card border border-border/40 rounded-xl p-4">
                <p className="text-xs font-medium mb-2.5">{humanizeKey(g.key)} <span className="text-muted-foreground font-normal">· revenu moyen / utilisateur</span></p>
                <div className="space-y-2.5">
                  {g.values.slice(0, 6).map((v) => {
                    const pct = g.maxArpu ? Math.round((v.arpu / g.maxArpu) * 100) : 0;
                    const active = filter?.key === g.key && filter?.value === v.value;
                    return (
                      <button key={v.value} type="button"
                        onClick={() => setFilter(active ? null : { key: g.key, value: v.value })}
                        title={active ? 'Retirer le filtre' : `Filtrer : ${humanizeKey(g.key)} = ${v.value}`}
                        className={`w-full text-left rounded-md px-1.5 py-1 -mx-1.5 transition-colors ${active ? 'bg-primary/10' : 'hover:bg-accent/50'}`}>
                        <div className="flex items-center justify-between text-xs mb-0.5 gap-2">
                          <span className={`truncate ${active ? 'text-primary font-medium' : ''}`}>{v.value}</span>
                          <span className="text-foreground font-medium tabular-nums shrink-0">{fmtMoney(v.arpu, domCur)}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-accent overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${Math.max(pct, 2)}%`, backgroundColor: FUNNEL_COLOR.payers, opacity: active ? 1 : 0.6 }} />
                        </div>
                        <p className="text-[10px] text-muted-foreground mt-0.5 tabular-nums">{v.users} utilisateur(s) · {Math.round(v.payRate * 100)}% payants</p>
                      </button>
                    );
                  })}
                  {g.values.length > 6 && <p className="text-[11px] text-muted-foreground">+{g.values.length - 6} autres valeurs</p>}
                </div>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground mt-3">Revenu moyen par utilisateur (ARPU) = total encaissé ÷ nombre d&apos;utilisateurs ayant ce choix. Clique une valeur pour ouvrir la liste des clients filtrée.</p>
        </div>
      )}

      {/* Revenu par source d'acquisition : quel canal ramène les payants */}
      {incomeBySource.payers > 0 && incomeBySource.rows.length > 0 && (
        <div className="mb-6">
          <h2 className="text-sm font-medium mb-3 inline-flex items-center gap-2"><Megaphone className="h-4 w-4 text-muted-foreground" /> Revenu par source d&apos;acquisition <span className="text-muted-foreground font-normal">· quel canal ramène les payants</span></h2>
          <div className="bg-card border border-border/40 rounded-xl p-4">
            <div className="space-y-3">
              {incomeBySource.rows.slice(0, 8).map((r) => {
                const pct = incomeBySource.maxArpu ? Math.round((r.arpu / incomeBySource.maxArpu) * 100) : 0;
                return (
                  <button type="button" key={r.source} onClick={() => setFilter({ key: '__source', value: r.source })} title={`Voir les clients venus de ${r.source}`} className="block w-full text-left rounded-md px-1.5 py-1 -mx-1.5 hover:bg-accent/50 transition-colors">
                    <div className="flex items-center justify-between text-xs mb-1 gap-2">
                      <span className="truncate font-medium">{r.source}</span>
                      <span className="tabular-nums shrink-0">{fmtMoney(r.arpu, domCur)} <span className="text-muted-foreground font-normal">/ utilisateur</span></span>
                    </div>
                    <div className="h-1.5 rounded-full bg-accent overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${Math.max(pct, 2)}%`, backgroundColor: FUNNEL_COLOR.payers }} />
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-0.5 tabular-nums">{r.users} utilisateur(s) · {Math.round(r.payRate * 100)}% payants · {r.revenue.toFixed(2)} {curSymbol(domCur)} encaissés</p>
                  </button>
                );
              })}
            </div>
            {incomeBySource.rows.length > 8 && <p className="text-[11px] text-muted-foreground mt-3">+{incomeBySource.rows.length - 8} autres sources</p>}
          </div>
          <p className="text-[11px] text-muted-foreground mt-3">Source détectée automatiquement (Apple Search Ads + la question d&apos;où viens-tu de ton onboarding). Le vert = revenu, comme l&apos;étape « Payants » de ton entonnoir.</p>
        </div>
      )}
      {!loaded && <SkeletonBlock rows={5} />}
      {nothing && (
        <EmptyState icon={Users} title="La répartition apparaîtra ici"
          description="Dès que le SDK envoie tes utilisateurs et leurs choix (niveau, objectif, source…), tu vois leur répartition et le revenu de chaque profil." />
      )}
    </div>
  );
}
