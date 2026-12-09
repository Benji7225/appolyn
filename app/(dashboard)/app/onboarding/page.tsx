'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useDashboard } from '@/lib/app-context';
import { PageHeader, EmptyState } from '@/components/dashboard/shell';
import { Workflow, Smartphone, TrendingDown, Sparkles, Copy, Check, Download } from 'lucide-react';
import { funnelStepColor } from '@/lib/funnel';
import { computeOnboardingFunnel, funnelToCsv, type FunnelStep } from '@/lib/onboarding-funnel';

// New tables aren't in the generated DB types yet; access them untyped.
const db = supabase as unknown as { from: (t: string) => any };

type Step = FunnelStep;
const EVENT_LIMIT = 8000;
const CLIENT_LIMIT = 2000;
const PERIODS = [{ k: 7, label: '7 j' }, { k: 30, label: '30 j' }, { k: 90, label: '90 j' }, { k: 0, label: 'Tout' }];

// Entonnoir d'onboarding : où tes utilisateurs décrochent. 100% réel, lit les
// events SDK `screen_view` (marque tes écrans avec Appolyn.screen / .appolynScreen).
// Écrans ordonnés par portée (du plus vu au moins vu = forme d'entonnoir).
type Advice = { diagnosis: string; actions: string[]; prompt: string };

export default function OnboardingPage() {
  const { selectedApp } = useDashboard();
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [totalUsers, setTotalUsers] = useState(0);
  const [advice, setAdvice] = useState<Advice | null>(null);
  const [advLoading, setAdvLoading] = useState(false);
  const [advError, setAdvError] = useState('');
  const [copied, setCopied] = useState(false);
  const [days, setDays] = useState(30);
  const [truncated, setTruncated] = useState(false);

  // Conseil IA : on envoie l'entonnoir RÉEL à /api/advise-funnel et on reçoit un
  // diagnostic + des leviers + un prompt prêt à coller pour l'IA du dev. On ne
  // pousse jamais de code : Appolyn conseille, le dev applique.
  const askAdvice = async () => {
    if (!steps || steps.length < 2) return;
    setAdvLoading(true); setAdvError(''); setAdvice(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const r = await fetch('/api/advise-funnel', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session?.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'onboarding', appName: selectedApp?.name, steps }),
      });
      const j = await r.json();
      if (j.error) setAdvError(j.error); else setAdvice(j.advice as Advice);
    } catch { setAdvError('Conseil indisponible pour le moment.'); }
    setAdvLoading(false);
  };
  useEffect(() => { setAdvice(null); setAdvError(''); }, [selectedApp?.id]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!selectedApp?.id) { setSteps(null); return; }
      setSteps(null);
      const { data: clients } = await db.from('sdk_clients').select('id').eq('app_id', selectedApp.id).limit(CLIENT_LIMIT);
      const ids = ((clients ?? []) as { id: string }[]).map((c) => c.id);
      if (ids.length === 0) { if (!cancelled) { setSteps([]); setTotalUsers(0); } return; }
      let q = db.from('sdk_events').select('client_id, created_at, properties')
        .eq('event', 'screen_view').in('client_id', ids).order('created_at', { ascending: true }).limit(EVENT_LIMIT);
      if (days > 0) q = q.gte('created_at', new Date(Date.now() - days * 86400000).toISOString());
      const { data: events } = await q;
      const rows = (events ?? []) as { client_id: string; created_at: string; properties: Record<string, unknown> | null }[];
      const res = computeOnboardingFunnel(rows.map((e) => ({ clientId: e.client_id, at: e.created_at, name: String(e.properties?.name ?? '') })));
      if (!cancelled) { setSteps(res.steps); setTotalUsers(res.users); setTruncated(rows.length >= EVENT_LIMIT || ids.length >= CLIENT_LIMIT); }
    })();
    return () => { cancelled = true; };
  }, [selectedApp?.id, days]);

  const exportCsv = () => {
    if (!steps?.length) return;
    const url = URL.createObjectURL(new Blob(['\uFEFF' + funnelToCsv(steps)], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = `onboarding-${selectedApp?.name ?? 'app'}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  if (!selectedApp) {
    return (
      <div className="p-4 md:p-8">
        <PageHeader title="Onboarding" description="Où tes utilisateurs décrochent dans ton onboarding." />
        <EmptyState icon={Smartphone} title="Ajoute d'abord une app"
          description="Sélectionne une app pour voir l'entonnoir de son onboarding."
          action={<a href="/app/settings/apps" className="text-sm text-primary hover:underline">Ouvrir Mes apps →</a>} />
      </div>
    );
  }

  // Plus gros décrochage (hors 1re marche) = le levier à corriger en priorité.
  const worst = (steps ?? []).slice(1).reduce<Step | null>((m, s) => (!m || s.dropFromPrev > m.dropFromPrev ? s : m), null);

  return (
    <div className="p-4 md:p-8 scrollbar-macos">
      <PageHeader
        title="Onboarding"
        description="L'entonnoir de ton onboarding, calculé sur tes vrais utilisateurs (SDK). Repère l'écran où ça décroche pour le corriger."
      />

      <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
        <div className="inline-flex rounded-lg border border-border/40 p-0.5" role="group" aria-label="Période">
          {PERIODS.map((p) => (
            <button key={p.k} onClick={() => setDays(p.k)} aria-pressed={days === p.k}
              className={`px-3 h-8 text-xs rounded-md transition-colors ${days === p.k ? 'bg-foreground text-background font-medium' : 'text-muted-foreground hover:text-foreground'}`}>{p.label}</button>
          ))}
        </div>
        {steps && steps.length > 0 && (
          <button onClick={exportCsv} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground h-8 px-2">
            <Download className="h-3.5 w-3.5" /> Exporter en CSV
          </button>
        )}
      </div>

      {steps === null ? (
        <div className="rounded-xl border border-border/40 bg-card p-10 text-center text-sm text-muted-foreground">Chargement de l&apos;entonnoir…</div>
      ) : steps.length === 0 ? (
        <div className="rounded-xl border border-border/40 bg-card p-10 text-center">
          <div className="w-12 h-12 rounded-2xl border border-border/40 flex items-center justify-center mx-auto mb-3"><Workflow className="h-5 w-5 text-muted-foreground" /></div>
          <h3 className="text-sm font-medium mb-1">{days > 0 ? `Aucun écran suivi sur les ${days} derniers jours` : 'Ton parcours d\u2019onboarding apparaîtra ici'}</h3>
          {days > 0 && <p className="text-xs text-muted-foreground mb-2">Essaie « Tout » si ton app est récente, ou vérifie que le SDK envoie bien tes écrans.</p>}
          <p className="text-sm text-muted-foreground max-w-md mx-auto">Une fois le SDK Appolyn branché dans ton app, on te montre à quel écran tes utilisateurs décrochent pendant l&apos;onboarding. Rien à régler ici : donne le SDK à ton IA, elle s&apos;occupe du reste et Appolyn calcule l&apos;ordre et le décrochage tout seul.</p>
        </div>
      ) : (
        <>
          {worst && worst.dropFromPrev > 0 && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.06] p-4 mb-6 flex items-start gap-2.5">
              <TrendingDown className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <p className="text-sm">Plus gros décrochage : <strong>{worst.dropFromPrev}%</strong> des utilisateurs quittent avant l&apos;écran « {worst.name} ». C&apos;est le levier à corriger en priorité.</p>
            </div>
          )}
          {/* Conseil IA : diagnostic + leviers + prompt prêt à donner à ton IA */}
          <div className="mb-5">
            {!advice ? (
              <div>
                <button onClick={askAdvice} disabled={advLoading}
                  className="inline-flex items-center gap-2 text-sm rounded-lg px-4 h-10 bg-foreground text-background font-medium hover:opacity-90 transition-opacity disabled:opacity-60">
                  <Sparkles className="h-4 w-4" /> {advLoading ? 'Analyse…' : 'Conseil IA pour corriger'}
                </button>
                {advError && <p className="text-xs text-rose-500 mt-2">{advError}</p>}
              </div>
            ) : (
              <div className="rounded-xl border border-border/40 bg-card p-5 space-y-4">
                <div className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" /><h3 className="text-sm font-medium">Conseil IA</h3></div>
                <p className="text-sm">{advice.diagnosis}</p>
                {advice.actions.length > 0 && (
                  <ul className="space-y-1.5">
                    {advice.actions.map((a, i) => <li key={i} className="text-sm text-muted-foreground flex gap-2"><span className="text-primary shrink-0">•</span><span>{a}</span></li>)}
                  </ul>
                )}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <p className="text-xs font-medium">Prompt à donner à ton IA</p>
                    <button onClick={() => { navigator.clipboard?.writeText(advice.prompt); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
                      className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                      {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />} {copied ? 'Copié' : 'Copier'}
                    </button>
                  </div>
                  <pre className="text-xs bg-accent/40 rounded-lg p-3 whitespace-pre-wrap font-mono leading-relaxed">{advice.prompt}</pre>
                </div>
                <p className="text-[11px] text-muted-foreground/70">Appolyn te conseille, ton IA applique. On ne touche jamais à ton code tout seul.</p>
              </div>
            )}
          </div>
          <p className="text-xs text-muted-foreground mb-3">{totalUsers.toLocaleString('fr-FR')} utilisateur(s) avec au moins un écran suivi.</p>
          {truncated && <p className="text-xs text-amber-600 mb-3">Beaucoup de données : seuls les {EVENT_LIMIT.toLocaleString('fr-FR')} premiers événements de la période (et {CLIENT_LIMIT.toLocaleString('fr-FR')} utilisateurs au plus) sont lus. Réduis la période pour un calcul complet.</p>}
          {/* Meme langage visuel que l'entonnoir de la page Analytics : barres
              pleine largeur qui retrecissent, degrade bleu -> violet le long des
              marches, et la PERTE lisible entre deux ecrans. La perte est
              l'information utile ; l'effectif seul ne dit pas ou ca fuit. */}
          <div>
            {steps.map((s, i) => {
              const lost = s.lost;
              const color = funnelStepColor(i, steps.length);
              return (
                <div key={s.name}>
                  {i > 0 && (
                    <div className="flex items-center gap-2 pl-3 py-1">
                      <span className="text-muted-foreground/40 text-[11px] leading-none">↓</span>
                      {s.optional ? (
                        <span className="text-[11px] text-muted-foreground/70" title="Plus d'utilisateurs ici qu'à l'écran d'avant : écran contourné en amont ou facultatif">écran facultatif ou contourné</span>
                      ) : s.dropFromPrev > 0 ? (
                        <span
                          className="text-[11px] tabular-nums text-rose-500 inline-flex items-center gap-1"
                          title={`${lost.toLocaleString('fr-FR')} utilisateur(s) quittent entre « ${steps[i - 1].name} » et « ${s.name} »`}
                        >
                          <TrendingDown className="h-3 w-3" />
                          -{s.dropFromPrev} %
                          <span className="text-muted-foreground/70">{s.lost.toLocaleString('fr-FR')} perdus</span>
                        </span>
                      ) : (
                        <span className="text-[11px] text-muted-foreground/50">aucune perte</span>
                      )}
                    </div>
                  )}
                  <div className="group" title={`${s.reached.toLocaleString('fr-FR')} utilisateurs ont atteint cet écran, soit ${s.pct} % du premier`}>
                    <div className="flex items-baseline justify-between gap-3 mb-1">
                      <p className="text-sm font-medium truncate">
                        <span className="text-muted-foreground tabular-nums mr-2">{i + 1}.</span>{s.name}
                      </p>
                      <div className="flex items-baseline gap-2.5 shrink-0 text-sm tabular-nums">
                        <span className="text-muted-foreground">{s.reached.toLocaleString('fr-FR')}</span>
                        <span className="font-semibold w-10 text-right">{s.pct} %</span>
                      </div>
                    </div>
                    <div className="h-7 rounded-md bg-accent/60 overflow-hidden">
                      <div
                        className="h-full rounded-md transition-all duration-500 group-hover:brightness-110"
                        style={{
                          width: `${Math.max(s.pct, 3)}%`,
                          background: `linear-gradient(180deg, ${color} 0%, ${color}d9 100%)`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
            {steps.length > 1 && steps[0].reached > 0 && (
              <div className="mt-4 pt-3 border-t border-border/40 flex items-baseline justify-between">
                <span className="text-[11px] text-muted-foreground">Conversion de bout en bout</span>
                <span className="text-[13px] tabular-nums font-medium">
                  {((steps[steps.length - 1].reached / steps[0].reached) * 100).toFixed(1).replace('.', ',')} %
                </span>
              </div>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground mt-3">Écrans dans l&apos;ordre réel du parcours (rang médian de la première vue). Le % est relatif à l&apos;écran le plus vu (= 100 %).</p>
        </>
      )}
    </div>
  );
}
