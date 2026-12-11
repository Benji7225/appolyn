import { supabase } from '@/lib/supabase';
import { ASC_PROXY_URL } from '@/lib/asc-proxy-url';
import { LAUNCH_KEYS } from '@/lib/launch-checklist';

// Source UNIQUE de l'avancement du lancement, pour la page Lancement ET le score
// de santé (avant le 11/12, Santé disait 0/26 pendant que Lancement disait 7/26).
// Étape faite = cochée à la main OU détectée dans tes vraies données.

const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

/** Étapes qu'Appolyn voit déjà faites dans tes données (fiche, captures, mots-clés, SDK, concurrents, abonnés, app publiée). */
export async function detectLaunchAuto(appId: string, ascAppId: string): Promise<Set<string>> {
  const found = new Set<string>();
  if (!appId) return found;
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
      const post = (action: string, body: object) =>
        fetch(`${ASC_PROXY_URL}?action=${action}`, { method: 'POST', headers, body: JSON.stringify(body) }).then((r) => r.json()).catch(() => ({}));
      const [loc, shot, sub, pub] = await Promise.all([
        post('get-localizations', { appId: ascAppId }),
        post('get-screenshots', { appId: ascAppId }),
        post('get-subscriptions', { ascAppId, rangeDays: 30 }),
        fetch(`https://itunes.apple.com/lookup?id=${encodeURIComponent(ascAppId)}&country=us`).then((r) => r.json()).catch(() => ({})),
      ]);
      const locs = (loc.localizations ?? []) as { title?: string; subtitle?: string; description?: string }[];
      if (locs.length > 0) found.add('localization');
      if (locs.some((l) => (l.title || l.subtitle || l.description))) found.add('aso_metadata');
      const shots = (shot.sets ?? []).flatMap((s: { screenshots?: { url?: string }[] }) => s.screenshots ?? []).filter((x: { url?: string }) => x.url);
      if (shots.length > 0) found.add('screenshots');
      // L'app vend un abonnement = prix et offres configurés (essais compris).
      const c = sub?.current ?? {};
      if ((c.activeSubscribers ?? 0) > 0 || (c.trialsStarted ?? 0) > 0 || (c.activeTrials ?? 0) > 0) found.add('pricing');
      // Fiche visible sur l'App Store = app publiée.
      if ((pub.resultCount ?? 0) > 0) { found.add('publish'); found.add('track'); }
    }
  } catch { /* l'auto-détection est un bonus, jamais bloquante */ }
  return found;
}

/** Étapes cochées à la main. */
export async function loadLaunchManual(appId: string): Promise<Set<string>> {
  if (!appId) return new Set();
  const { data } = await supabase.from('launch_checklist').select('task_key,done').eq('app_id', appId);
  return new Set(((data ?? []) as { task_key: string; done: boolean }[]).filter((r) => r.done).map((r) => r.task_key));
}

/** Nombre d'étapes faites (main + détectées), sur le total de la checklist. */
export function launchProgress(manual: Set<string>, auto: Set<string>) {
  const doneKeys = LAUNCH_KEYS.filter((k) => manual.has(k) || auto.has(k));
  return { done: doneKeys.length, total: LAUNCH_KEYS.length };
}
