'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useDashboard } from '@/lib/app-context';
import { PageHeader, EmptyState, SkeletonBlock } from '@/components/dashboard/shell';
import { Bell, Smartphone, AlertTriangle, Lightbulb, Copy, Check } from 'lucide-react';
import { AlertsNav } from '@/components/alerts/alerts-nav';
import { analyzeOptIn, optInAdvice, type OptInAnalysis, type OptInGroup } from '@/lib/notification-optin';

// New tables aren't in the generated DB types yet; access them untyped.
const db = supabase as unknown as { from: (t: string) => any };

const SNIPPET = `// 1. Explique d'abord pourquoi, avec ta propre alerte.
// 2. Ne déclenche la demande iOS que si l'utilisateur dit « Oui ».
let center = UNUserNotificationCenter.current()
let granted = (try? await center.requestAuthorization(options: [.alert, .badge, .sound])) ?? false
Appolyn.notificationOptIn(granted)`;

function Rate({ g }: { g: OptInGroup }) {
  return (
    <div>
      <div className="flex items-center justify-between text-sm mb-1">
        <span className="truncate font-medium">{g.label}</span>
        <span className="tabular-nums text-muted-foreground shrink-0 ml-2">{g.rate}% <span className="text-[11px]">· {g.total} rép.</span></span>
      </div>
      <div className="h-1.5 rounded-full bg-accent overflow-hidden"><div className="h-full bg-emerald-500" style={{ width: `${g.rate}%` }} /></div>
    </div>
  );
}

// Notifications : ton taux d'opt-in (qui accepte de recevoir des notifications), son évolution,
// sa répartition par source et par pays, et des conseils déduits de TES chiffres.
// 100% réel : events SDK `notification_optin` (dernière réponse par utilisateur).
export default function NotificationsOptInPage() {
  const { selectedApp } = useDashboard();
  const [a, setA] = useState<OptInAnalysis | null>(null);
  const [error, setError] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!selectedApp?.id) { setA(null); return; }
      setA(null); setError(false);
      const { data: clients, error: e1 } = await db.from('sdk_clients').select('id, attributed_source, ip_country, region').eq('app_id', selectedApp.id).limit(2000);
      if (e1) { if (!cancelled) setError(true); return; }
      const list = (clients ?? []) as { id: string; attributed_source: string | null; ip_country: string | null; region: string | null }[];
      if (list.length === 0) { if (!cancelled) setA(analyzeOptIn([], [])); return; }
      const { data: events, error: e2 } = await db.from('sdk_events').select('client_id, properties, created_at')
        .eq('event', 'notification_optin').in('client_id', list.map((c) => c.id)).order('created_at', { ascending: true }).limit(8000);
      if (e2) { if (!cancelled) setError(true); return; }
      if (!cancelled) setA(analyzeOptIn(list, (events ?? []) as never[]));
    })();
    return () => { cancelled = true; };
  }, [selectedApp?.id]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(SNIPPET); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* presse-papiers indisponible */ }
  };

  if (!selectedApp) {
    return (
      <div className="p-4 md:p-8">
        <PageHeader title="Notifications" description="Ton taux d'opt-in aux notifications." />
        <AlertsNav />
        <EmptyState icon={Smartphone} title="Ajoute d'abord une app"
          description="Sélectionne une app pour voir son taux d'opt-in aux notifications."
          action={<a href="/app/settings/apps" className="text-sm text-primary hover:underline">Ouvrir Mes apps →</a>} />
      </div>
    );
  }

  const rate = a?.rate ?? 0;
  const color = rate >= 55 ? 'text-emerald-600' : rate >= 35 ? 'text-amber-600' : 'text-rose-600';
  const advice = a ? optInAdvice(a) : [];

  return (
    <div className="p-4 md:p-8 scrollbar-macos">
      <PageHeader
        title="Notifications"
        description="Combien de tes utilisateurs acceptent de recevoir des notifications, et comment ça évolue. Plus ton opt-in est haut, plus tu peux les faire revenir."
      />
      <AlertsNav />

      {error ? (
        <div className="rounded-xl border border-border/40 bg-card p-10 text-center text-sm text-muted-foreground">Impossible de charger tes données pour l&apos;instant. Recharge la page dans un instant.</div>
      ) : a === null ? (
        <SkeletonBlock rows={4} />
      ) : a.total === 0 ? (
        <div className="rounded-xl border border-border/40 bg-card p-8 text-center">
          <div className="w-12 h-12 rounded-2xl border border-border/40 flex items-center justify-center mx-auto mb-3"><Bell className="h-5 w-5 text-muted-foreground" /></div>
          <h3 className="text-sm font-medium mb-1">Ton taux d&apos;opt-in apparaîtra ici</h3>
          <p className="text-sm text-muted-foreground max-w-md mx-auto mb-4">Dès que ton app demande l&apos;autorisation d&apos;envoyer des notifications et remonte la réponse, tu vois ici ton taux d&apos;opt-in. Une ligne suffit après la demande :</p>
          <pre className="text-left text-[12px] bg-accent rounded-lg p-3 overflow-x-auto"><code>Appolyn.notificationOptIn(granted)</code></pre>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="bg-card border border-border/40 rounded-xl p-6 flex flex-col items-center justify-center text-center">
              <p className="text-xs text-muted-foreground mb-1">Taux d&apos;opt-in</p>
              <p className={`text-4xl font-semibold tabular-nums ${color}`}>{a.rate}%</p>
              <p className="text-[11px] text-muted-foreground/70 mt-1">repère indicatif : il varie beaucoup selon le type d&apos;app</p>
            </div>
            <div className="bg-card border border-border/40 rounded-xl p-6 flex flex-col justify-center gap-3">
              <div className="flex items-center justify-between">
                <span className="text-sm inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Autorisé</span>
                <span className="text-sm font-semibold tabular-nums">{a.granted.toLocaleString('fr-FR')}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-rose-400" /> Refusé</span>
                <span className="text-sm font-semibold tabular-nums">{a.denied.toLocaleString('fr-FR')}</span>
              </div>
              <div className="h-2 rounded-full bg-accent overflow-hidden mt-1 flex">
                <div className="h-full bg-emerald-500" style={{ width: `${a.rate}%` }} />
                <div className="h-full bg-rose-400" style={{ width: `${100 - a.rate}%` }} />
              </div>
              <p className="text-[11px] text-muted-foreground">{a.total.toLocaleString('fr-FR')} utilisateur(s) ont répondu sur {a.totalClients.toLocaleString('fr-FR')} connus du SDK.</p>
            </div>
          </div>

          {advice.length > 0 && (
            <div className="space-y-2">
              {advice.map((v) => (
                <div key={v.title} className={`rounded-xl border p-4 flex gap-3 ${v.tone === 'warn' ? 'border-amber-500/40 bg-amber-500/5' : 'border-border/40 bg-card'}`}>
                  {v.tone === 'warn' ? <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" /> : <Lightbulb className="h-4 w-4 text-primary mt-0.5 shrink-0" />}
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{v.title}</p>
                    <p className="text-[13px] text-muted-foreground mt-0.5">{v.body}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {a.weeks.length >= 2 && (
            <div className="bg-card border border-border/40 rounded-xl p-5">
              <h2 className="text-sm font-medium mb-3">Opt-in par semaine <span className="text-muted-foreground font-normal">· selon la date de la dernière réponse</span></h2>
              <div className="flex items-end gap-2 h-28">
                {a.weeks.map((w) => (
                  <div key={w.weekStart} className="flex-1 flex flex-col items-center justify-end h-full min-w-0" title={`Semaine du ${new Date(w.weekStart).toLocaleDateString('fr-FR')} : ${w.rate}% (${w.total} réponses)`}>
                    <span className="text-[10px] tabular-nums text-muted-foreground mb-1">{w.rate}%</span>
                    <div className="w-full rounded-t bg-emerald-500/80" style={{ height: `${Math.max(4, w.rate)}%` }} />
                  </div>
                ))}
              </div>
              <div className="flex gap-2 mt-1.5">
                {a.weeks.map((w) => (
                  <span key={w.weekStart} className="flex-1 text-center text-[10px] text-muted-foreground truncate">{new Date(w.weekStart).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}</span>
                ))}
              </div>
            </div>
          )}

          {(a.bySource.length > 0 || a.byCountry.length > 0) && (
            <div className="grid md:grid-cols-2 gap-4">
              {a.bySource.length > 0 && (
                <div className="bg-card border border-border/40 rounded-xl p-5 space-y-3">
                  <h2 className="text-sm font-medium">Par source d&apos;acquisition</h2>
                  {a.bySource.slice(0, 8).map((g) => <Rate key={g.label} g={g} />)}
                  <p className="text-[11px] text-muted-foreground">Seules les sources avec au moins 5 réponses sont affichées.</p>
                </div>
              )}
              {a.byCountry.length > 0 && (
                <div className="bg-card border border-border/40 rounded-xl p-5 space-y-3">
                  <h2 className="text-sm font-medium">Par pays</h2>
                  {a.byCountry.map((g) => <Rate key={g.label} g={g} />)}
                  <p className="text-[11px] text-muted-foreground">Seuls les pays avec au moins 5 réponses sont affichés.</p>
                </div>
              )}
            </div>
          )}

          <div className="bg-card border border-border/40 rounded-xl p-5">
            <div className="flex items-start justify-between gap-3 mb-2">
              <div>
                <h2 className="text-sm font-medium">Demander au bon moment</h2>
                <p className="text-[13px] text-muted-foreground mt-0.5">iOS ne te laisse poser la question système qu&apos;une fois : si l&apos;utilisateur refuse, il faut passer par les Réglages. Pose d&apos;abord ta propre question (pourquoi tu notifies, ce qu&apos;il y gagne), et ne déclenche celle d&apos;Apple que sur un « Oui ». Source : documentation Apple (UNUserNotificationCenter).</p>
              </div>
              <button onClick={copy} className="shrink-0 inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border border-border/60 hover:bg-accent">
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}{copied ? 'Copié' : 'Copier'}
              </button>
            </div>
            <pre className="text-[12px] bg-accent rounded-lg p-3 overflow-x-auto"><code>{SNIPPET}</code></pre>
          </div>
        </div>
      )}
    </div>
  );
}
