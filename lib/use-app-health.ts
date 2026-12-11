'use client';

import { ASC_PROXY_URL } from '@/lib/asc-proxy-url';
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { ASC_LOCALES } from '@/lib/aso';
import { detectLaunchAuto, loadLaunchManual, launchProgress } from '@/lib/launch-auto';
import { freshnessScore, daysSince, formatAge, ratingScore } from '@/lib/health-freshness';
import { Globe, Star, Rocket, Swords, RefreshCw, type LucideIcon } from 'lucide-react';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const healthColor = (s: number) => (s >= 80 ? 'text-emerald-500' : s >= 50 ? 'text-amber-500' : 'text-rose-500');
export const healthBar = (s: number) => (s >= 80 ? 'bg-emerald-500' : s >= 50 ? 'bg-amber-500' : 'bg-rose-500');
export const healthVerdict = (s: number) => (s >= 80 ? 'Excellent' : s >= 60 ? 'Bon' : s >= 40 ? 'À améliorer' : 'Faible');

// Scores résolus par pilier, persistés par app pour un score STABLE au rechargement
// (mêmes données → même score). 'keep' = échec transitoire, on garde la valeur connue.
type Scores = { launch: number | null; coverage: number | null; rating: number | null; tracking: number | null; freshness?: number | null; facts?: Record<string, string> };
const SKEY = (id: string) => `health:scores:${id}`;
function loadScores(id: string): Scores | null {
  try { const r = localStorage.getItem(SKEY(id)); return r ? (JSON.parse(r) as Scores) : null; } catch { return null; }
}
function saveScores(id: string, s: Scores) {
  try { localStorage.setItem(SKEY(id), JSON.stringify(s)); } catch { /* ignore */ }
}
// Petit retry : un échec réseau transitoire ne doit pas faire chuter le score.
async function fetchRetry(url: string, opts: RequestInit, tries = 2): Promise<Response | null> {
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(url, opts); if (r.ok) return r; } catch { /* retry */ }
    if (i < tries - 1) await new Promise((res) => setTimeout(res, 350));
  }
  return null;
}

export type Pillar = {
  key: string;
  label: string;
  icon: LucideIcon;
  weight: number;
  score: number | null; // null = donnée pas encore disponible (honnête, exclu du calcul)
  pending?: boolean;     // true = en cours de chargement (≠ « à connecter »)
  detail: string;
  fact?: string;         // chiffre réel derrière le score (ex. « 4,3/5 · 128 notes »)
  href: string;
  cta: string;
};

// Score de santé global de l'app : un seul nombre + les leviers à actionner, sur des
// signaux 100% réels. Chaque pilier est indépendant ; donnée manquante = honnêtement
// « à connecter » et exclu du calcul (jamais inventé). Score STABLE (persisté + 'keep').
// Hook réutilisable (Accueil + ailleurs) pour ne pas dupliquer la logique.
export function useAppHealth(appId: string, ascAppId: string) {
  const [pillars, setPillars] = useState<Pillar[] | null>(null);

  const makePillars = useCallback((s: Scores, pending: Set<string>): Pillar[] => [
    { key: 'launch', label: 'Préparation au lancement', icon: Rocket, weight: 20, score: s.launch, pending: pending.has('launch'), fact: s.facts?.launch, detail: 'Avance ta checklist guidée de lancement.', href: '/app/launch', cta: 'Ouvrir la checklist' },
    { key: 'coverage', label: 'Couverture des langues', icon: Globe, weight: 20, score: s.coverage, pending: pending.has('coverage'), fact: s.facts?.coverage, detail: ascAppId ? 'Ajoute des langues pour toucher plus de marchés.' : 'Connecte App Store Connect pour mesurer.', href: '/app/localization', cta: 'Voir la couverture' },
    { key: 'reputation', label: 'Réputation (note)', icon: Star, weight: 25, score: s.rating, pending: pending.has('reputation'), fact: s.facts?.reputation, detail: ascAppId ? 'Réponds aux avis pour soigner ta note.' : 'Connecte App Store Connect pour mesurer.', href: '/app/reviews', cta: 'Gérer les avis' },
    { key: 'tracking', label: 'Suivi & veille', icon: Swords, weight: 15, score: s.tracking, pending: pending.has('tracking'), fact: s.facts?.tracking, detail: 'Suis des mots-clés et des concurrents pour piloter ton ASO.', href: '/app/competitors', cta: 'Ajouter des concurrents' },
    { key: 'freshness', label: 'Fraîcheur (dernière mise à jour)', icon: RefreshCw, weight: 20, score: s.freshness ?? null, pending: pending.has('freshness'), fact: s.facts?.freshness, detail: ascAppId ? 'Sors une mise à jour régulière : les utilisateurs et l\'équipe de review y voient une app vivante.' : 'Connecte App Store Connect pour mesurer.', href: '/app/apps', cta: 'Préparer une mise à jour' },
  ], [ascAppId]);

  const compute = useCallback(async () => {
    if (!appId) { setPillars(null); return; }

    const persisted = loadScores(appId);
    const scores: Scores = { launch: null, coverage: null, rating: null, tracking: null, freshness: null, ...persisted, facts: { ...(persisted?.facts ?? {}) } };
    const inScope = !!ascAppId;
    const pending = new Set<string>();
    if (scores.launch == null) pending.add('launch');
    if (inScope && scores.coverage == null) pending.add('coverage');
    if (inScope && scores.rating == null) pending.add('reputation');
    if (scores.tracking == null) pending.add('tracking');
    if (inScope && scores.freshness == null) pending.add('freshness');
    setPillars(makePillars(scores, pending));

    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;

    // 'keep' = échec transitoire → on conserve la dernière valeur connue (pas d'exclusion
    // surprise qui ferait varier le score). null = vraiment pas de donnée (déterministe).
    const resolve = (key: string, field: 'launch' | 'coverage' | 'rating' | 'tracking' | 'freshness', value: number | null | 'keep', fact?: string) => {
      if (value !== 'keep') { scores[field] = value; if (fact) scores.facts![key] = fact; else delete scores.facts![key]; }
      pending.delete(key);
      setPillars(makePillars(scores, pending));
    };

    type R = { v: number | null | 'keep'; fact?: string };
    const fr = (n: number) => n.toLocaleString('fr-FR');

    // Même calcul que la page Lancement : cochées à la main + détectées (lib/launch-auto).
    const launchP: Promise<R> = Promise.all([loadLaunchManual(appId), detectLaunchAuto(appId, ascAppId ?? '')])
      .then(([manual, auto]) => {
        const { done: n, total } = launchProgress(manual, auto);
        return { v: Math.round((n / total) * 100), fact: `${n} étape${n > 1 ? 's' : ''} sur ${total}` };
      })
      .catch(() => ({ v: 'keep' as const }));

    const coverageP: Promise<R> = (async () => {
      if (!inScope) return { v: null };
      const r = await fetchRetry(`${ASC_PROXY_URL}?action=get-localizations`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ appId: ascAppId }),
      });
      if (!r) return { v: 'keep' };
      try {
        const j = await r.json() as { localizations?: { locale: string }[]; error?: string };
        if (j.error || !j.localizations) return { v: 'keep' };
        const covered = new Set(j.localizations.map((l) => l.locale));
        const n = ASC_LOCALES.filter((l) => covered.has(l.code)).length;
        return { v: Math.round((n / ASC_LOCALES.length) * 100), fact: `${n} langue${n > 1 ? 's' : ''} sur ${ASC_LOCALES.length}` };
      } catch { return { v: 'keep' }; }
    })();

    // UN SEUL appel iTunes Lookup (données publiques) pour la note ET la fraîcheur.
    const lookupP: Promise<{ rating: R; freshness: R }> = (async () => {
      if (!inScope) return { rating: { v: null }, freshness: { v: null } };
      const r = await fetchRetry(`/api/itunes?action=lookup&id=${encodeURIComponent(ascAppId)}&country=us`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!r) return { rating: { v: 'keep' }, freshness: { v: 'keep' } };
      try {
        const j = await r.json() as { result?: { averageRating: number | null; ratingCount: number | null; version?: string; currentVersionReleaseDate?: string | null } | null; error?: string };
        if (!('result' in j)) return { rating: { v: 'keep' }, freshness: { v: 'keep' } };
        if (!j.result) return { rating: { v: null }, freshness: { v: null } }; // pas (encore) publique / introuvable = déterministe
        // Note de TOUS les pays (moyenne pondérée), pas seulement des États-Unis :
        // une app française notée en France seulement affichait « pas de note ».
        const all = await fetch(`/api/ratings?id=${encodeURIComponent(ascAppId)}`).then((x) => x.json()).catch(() => null) as { average: number | null; count: number; byCountry: { code: string }[] } | null;
        const avg = all ? all.average : j.result.averageRating;
        const cnt = all ? all.count : j.result.ratingCount;
        const where = all && all.byCountry.length === 1 ? ` (${all.byCountry[0].code})` : all && all.byCountry.length > 1 ? ` dans ${all.byCountry.length} pays` : '';
        const rating: R = avg == null
          ? { v: null }
          : { v: ratingScore(avg), fact: `${avg.toFixed(1).replace('.', ',')}/5 · ${fr(cnt ?? 0)} note${(cnt ?? 0) > 1 ? 's' : ''}${where}` };
        const days = daysSince(j.result.currentVersionReleaseDate);
        const freshness: R = days == null
          ? { v: null }
          : { v: freshnessScore(days), fact: `${j.result.version ? `Version ${j.result.version}, sortie ` : 'Sortie '}${formatAge(days)}` };
        return { rating, freshness };
      } catch { return { rating: { v: 'keep' }, freshness: { v: 'keep' } }; }
    })();

    const trackingP: Promise<R> = (async () => {
      // Suivi PAR APP (concurrents + mots-clés de CETTE app, pas toutes confondues).
      const [comp, kw] = await Promise.all([
        supabase.from('competitors').select('id', { count: 'exact', head: true }).eq('app_id', appId),
        supabase.from('keyword_searches').select('id', { count: 'exact', head: true }).eq('app_id', appId),
      ]);
      const c = comp.count ?? 0;
      const k = kw.count ?? 0;
      return { v: Math.min(100, (c > 0 ? 50 : 0) + Math.min(50, k * 10)), fact: `${c} concurrent${c > 1 ? 's' : ''} · ${k} mot${k > 1 ? 's' : ''}-clé${k > 1 ? 's' : ''} suivi${k > 1 ? 's' : ''}` };
    })();

    launchP.then((x) => resolve('launch', 'launch', x.v, x.fact));
    coverageP.then((x) => resolve('coverage', 'coverage', x.v, x.fact));
    lookupP.then((x) => { resolve('reputation', 'rating', x.rating.v, x.rating.fact); resolve('freshness', 'freshness', x.freshness.v, x.freshness.fact); });
    trackingP.then((x) => resolve('tracking', 'tracking', x.v, x.fact));

    await Promise.all([launchP, coverageP, lookupP, trackingP]);
    saveScores(appId, scores);
  }, [appId, ascAppId, makePillars]);

  useEffect(() => { compute(); }, [compute]);

  const available = (pillars ?? []).filter((p) => p.score != null) as (Pillar & { score: number })[];
  const totalWeight = available.reduce((s, p) => s + p.weight, 0);
  const overall = totalWeight ? Math.round(available.reduce((s, p) => s + p.score * p.weight, 0) / totalWeight) : null;
  const weakest = [...available].sort((a, b) => a.score - b.score)[0] ?? null;
  const settling = (pillars ?? []).some((p) => p.pending);

  return { pillars, overall, weakest, settling };
}
