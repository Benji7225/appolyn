'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useDashboard } from '@/lib/app-context';
import { PageHeader, EmptyState } from '@/components/dashboard/shell';
import { getCache, setCache } from '@/lib/cache';
import { LAUNCH_PHASES, LAUNCH_KEYS } from '@/lib/launch-checklist';
import { Rocket, CheckCircle2, Circle, ArrowRight, Smartphone, Sparkles, ChevronDown, ExternalLink, Target } from 'lucide-react';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export default function LaunchPage() {
  const { selectedApp } = useDashboard();
  const appId = selectedApp?.id ?? '';
  const ascAppId = selectedApp?.asc_app_id ?? '';

  const [done, setDone] = useState<Set<string>>(new Set());
  const [auto, setAuto] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [hideDone, setHideDone] = useState(false);

  // Auto-détection : on coche tout seul ce qui est DÉJÀ fait, à partir de tes vraies
  // données (fiche, captures, mots-clés, SDK, concurrents, abonnés, app publiée).
  // Pas besoin de cocher à la main ce qu'Appolyn voit déjà.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!appId) { setAuto(new Set()); return; }
      const found = new Set<string>();
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        const headers = { Authorization: `Bearer ${token}`, apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' };
        const [kw, sdk, comp] = await Promise.all([
          supabase.from('keyword_searches').select('id', { count: 'exact', head: true }).eq('app_id', appId),
          supabase.from('sdk_clients').select('id', { count: 'exact', head: true }).eq('app_id', appId),
          supabase.from('competitors').select('id', { count: 'exact', head: true }).eq('app_id', appId),
        ]);
        if ((kw.count ?? 0) > 0) found.add('keywords');
        if ((sdk.count ?? 0) > 0) found.add('sdk');
        if ((comp.count ?? 0) > 0) found.add('competitors');
        if (ascAppId) {
          const post = (action: string, body: object) => fetch(`${SUPABASE_URL}/functions/v1/asc-proxy?action=${action}`, { method: 'POST', headers, body: JSON.stringify(body) }).then((r) => r.json()).catch(() => ({}));
          const [loc, shot, sub, pub] = await Promise.all([
            post('get-localizations', { appId: ascAppId }),
            post('get-screenshots', { appId: ascAppId }),
            post('get-subscriptions', { ascAppId, rangeDays: 30 }),
            fetch(`/api/itunes?action=lookup&id=${encodeURIComponent(ascAppId)}&country=us`, { headers: { Authorization: `Bearer ${token}` } }).then((r) => r.json()).catch(() => ({})),
          ]);
          const locs = (loc.localizations ?? []) as { title?: string; subtitle?: string; description?: string }[];
          if (locs.length > 0) found.add('localization');
          if (locs.some((l) => (l.title || l.subtitle || l.description))) found.add('aso_metadata');
          const shots = (shot.sets ?? []).flatMap((s: { screenshots?: { url?: string }[] }) => s.screenshots ?? []).filter((x: { url?: string }) => x.url);
          if (shots.length > 0) found.add('screenshots');
          if ((sub.activeSubscribers ?? 0) > 0) found.add('pricing');
          if (pub.result) { found.add('publish'); found.add('track'); }
        }
      } catch { /* l'auto-détection est un bonus, jamais bloquante */ }
      if (!cancelled) setAuto(found);
    })();
    return () => { cancelled = true; };
  }, [appId, ascAppId]);

  const load = useCallback(async () => {
    if (!appId) { setDone(new Set()); return; }
    const key = `launch:${appId}`;
    const cached = getCache<string[]>(key);
    if (cached) setDone(new Set(cached));
    const { data } = await supabase.from('launch_checklist').select('task_key,done').eq('app_id', appId);
    const set = new Set(((data ?? []) as { task_key: string; done: boolean }[]).filter((r) => r.done).map((r) => r.task_key));
    setDone(set);
    setCache(key, Array.from(set));
  }, [appId]);

  useEffect(() => { load(); }, [load]);

  const toggle = async (taskKey: string) => {
    if (!appId) return;
    const isDone = done.has(taskKey);
    const next = new Set(done);
    if (isDone) next.delete(taskKey); else next.add(taskKey);
    setDone(next);
    setCache(`launch:${appId}`, Array.from(next));
    setSaving(taskKey);
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await supabase.from('launch_checklist').upsert(
        { user_id: user.id, app_id: appId, task_key: taskKey, done: !isDone, updated_at: new Date().toISOString() },
        { onConflict: 'app_id,task_key' },
      );
    }
    setSaving(null);
  };

  if (!appId) {
    return (
      <div className="p-4 md:p-8">
        <PageHeader title="Lancement" description="Ta checklist guidée pour lancer ton app et en faire un succès." />
        <EmptyState
          icon={Smartphone}
          title="Ajoute d'abord une app"
          description="Sélectionne ou ajoute une app pour suivre ta checklist de lancement, étape par étape."
          action={<a href="/app/settings/apps" className="text-sm text-primary hover:underline">Ouvrir Mes apps →</a>}
        />
      </div>
    );
  }

  const effDone = (k: string) => done.has(k) || auto.has(k);
  const total = LAUNCH_KEYS.length;
  const doneCount = LAUNCH_KEYS.filter(effDone).length;
  const pct = total ? Math.round((doneCount / total) * 100) : 0;
  const nextItem = LAUNCH_PHASES.flatMap((p) => p.items).find((i) => !effDone(i.key));

  return (
    <div className="p-4 md:p-8 scrollbar-macos">
      <PageHeader
        title="Lancement"
        description="Ta checklist guidée pour lancer ton app et en faire un succès. Coche au fur et à mesure, la progression est sauvegardée par app."
      />

      {/* Progression globale */}
      <div className="bg-card border border-border/50 card-pop rounded-xl p-6 mb-6">
        <div className="flex items-center justify-between gap-4 mb-3 flex-wrap">
          <div className="flex items-center gap-2">
            <Rocket className="h-4 w-4 text-primary" />
            <p className="text-sm font-medium">Préparation du lancement{selectedApp?.name ? ` · ${selectedApp.name}` : ''}</p>
          </div>
          <span className="text-sm text-muted-foreground tabular-nums">{doneCount}/{total} · {pct}%</span>
        </div>
        <div className="h-2 rounded-full bg-accent overflow-hidden">
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.max(pct, 2)}%` }} />
        </div>
        <p className="text-xs text-muted-foreground mt-3">Appolyn coche tout seul ce qui est déjà fait (✨ détecté). Le reste, c&apos;est à toi.</p>
        {pct < 100 && doneCount === 0 && <p className="text-xs text-muted-foreground mt-2">Rien de coché pour l&apos;instant : commence par « Ta prochaine étape » ci-dessous.</p>}
        {pct === 100 && <p className="text-xs text-emerald-600 mt-2">🚀 Tout est coché. Beau lancement, maintenant place à la croissance.</p>}
      </div>

      {nextItem && (
        <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 mb-6 flex items-start gap-3">
          <Target className="h-4 w-4 text-primary mt-0.5 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-xs text-primary font-medium">Ta prochaine étape</p>
            <p className="text-sm font-medium mt-0.5">{nextItem.title}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{nextItem.desc}</p>
          </div>
          <button type="button" onClick={() => setOpen(nextItem.key)} className="shrink-0 text-xs text-primary hover:underline whitespace-nowrap">Voir comment faire</button>
        </div>
      )}

      <label className="flex items-center gap-2 text-xs text-muted-foreground mb-4 cursor-pointer w-fit">
        <input type="checkbox" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} />
        Masquer les étapes terminées
      </label>

      <div className="space-y-6">
        {LAUNCH_PHASES.map((phase) => {
          const phaseDone = phase.items.filter((i) => effDone(i.key)).length;
          return (
            <div key={phase.phase} className="bg-card border border-border/40 rounded-xl p-5">
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-sm font-medium">{phase.phase}</h3>
                <span className="text-xs text-muted-foreground tabular-nums">{phaseDone}/{phase.items.length}</span>
              </div>
              <p className="text-xs text-muted-foreground mb-4">{phase.subtitle}</p>
              <ol className="space-y-1">
                {phase.items.filter((item) => !(hideDone && effDone(item.key))).map((item) => {
                  const isAuto = auto.has(item.key);
                  const isDone = done.has(item.key) || isAuto;
                  const isOpen = open === item.key;
                  return (
                    <li key={item.key} className="flex items-start gap-3 rounded-lg px-2 py-2 hover:bg-accent/40 transition-colors">
                      <button
                        type="button"
                        onClick={() => { if (!isAuto) toggle(item.key); }}
                        disabled={saving === item.key || isAuto}
                        className="mt-0.5 shrink-0"
                        title={isAuto ? 'Détecté automatiquement' : undefined}
                        aria-label={isDone ? 'Décocher' : 'Cocher'}
                      >
                        {isDone
                          ? <CheckCircle2 className="h-5 w-5 text-primary" />
                          : <Circle className="h-5 w-5 text-muted-foreground/40 hover:text-primary transition-colors" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className={`text-sm font-medium inline-flex items-center gap-1.5 ${isDone ? 'text-muted-foreground line-through' : ''}`}>
                          {item.title}
                          {isAuto && <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-primary bg-primary/10 rounded-full px-1.5 py-0.5 no-underline"><Sparkles className="h-2.5 w-2.5" /> détecté</span>}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p>
                        {item.how && (
                          <button type="button" onClick={() => setOpen(isOpen ? null : item.key)} aria-expanded={isOpen} className="mt-1.5 inline-flex items-center gap-1 text-xs text-primary hover:underline">
                            Comment faire <ChevronDown className={`h-3 w-3 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                          </button>
                        )}
                        {item.how && isOpen && (
                          <div className="mt-2 rounded-lg bg-accent/40 p-3">
                            <ul className="list-disc pl-4 space-y-1 text-xs text-muted-foreground">
                              {item.how.map((h) => <li key={h}>{h}</li>)}
                            </ul>
                            {item.links && item.links.length > 0 && (
                              <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2">
                                {item.links.map((l) => (
                                  <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
                                    {l.label} <ExternalLink className="h-3 w-3" />
                                  </a>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                      {item.href && (
                        <Link href={item.href} className="shrink-0 mt-0.5 inline-flex items-center gap-1 text-xs text-primary hover:underline whitespace-nowrap">
                          Ouvrir <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          );
        })}
      </div>
    </div>
  );
}
