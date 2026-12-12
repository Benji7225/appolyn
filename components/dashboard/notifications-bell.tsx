'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, Plug, AppWindow, Hash, Code2, CheckCircle2, TrendingDown, Rocket } from 'lucide-react';
import { kindInfo } from '@/lib/alerts/catalog';
import { ago } from '@/lib/alerts/client';
import { supabase } from '@/lib/supabase';
import { useDashboard } from '@/lib/app-context';
import { LAUNCH_KEYS } from '@/lib/launch-checklist';

// Accès dynamique aux tables (même pattern typé que le dashboard, évite le bruit TS).
const db = supabase as unknown as { from: (t: string) => any };

const iconBtn =
  'h-8 w-8 rounded-lg flex items-center justify-center text-neutral-300 hover:text-white hover:bg-white/10 transition-colors';

// Alertes de paiement (table alert_inbox, remplie par /api/alerts) : cloche de Dodo Payments,
// « Each notification gives a short summary of a recent event. Click a notification to mark it as read. »
type InboxItem = { id: string; kind: string; title: string; body: string; href: string; test: boolean; read_at: string | null; created_at: string };

type Notif = {
  id: string;
  title: string;
  desc: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
};

// Centre de notifications in-app : agrège les VRAIES alertes actionnables dérivées de l'état
// réel du compte (mêmes signaux que le SetupChecklist de l'accueil : ASC connecté, app ajoutée,
// App ID renseigné, SDK branché). Aucune donnée inventée. Quand tout est en place et qu'il n'y
// a rien à faire, on l'affiche clairement plutôt qu'un faux « aucune notification ».
export function NotificationsBell() {
  const { apps, selectedApp } = useDashboard();
  const [open, setOpen] = useState(false);
  const [hasCreds, setHasCreds] = useState<boolean | null>(null);
  const [hasSdk, setHasSdk] = useState<boolean | null>(null);
  const [ratingAlert, setRatingAlert] = useState<{ from: number; to: number } | null>(null);
  const [launchAlert, setLaunchAlert] = useState<number | null>(null);
  const [inbox, setInbox] = useState<InboxItem[]>([]);
  const router = useRouter();

  // Table absente (migration pas encore appliquée) : la cloche reste comme avant, sans erreur.
  const loadInbox = useCallback(() => {
    db.from('alert_inbox').select('id, kind, title, body, href, test, read_at, created_at')
      .order('created_at', { ascending: false }).limit(8)
      .then((res: { data: InboxItem[] | null; error: unknown }) => setInbox(res.error ? [] : (res.data ?? [])), () => {});
  }, []);
  useEffect(() => {
    loadInbox();
    const t = setInterval(() => { if (document.visibilityState === 'visible') loadInbox(); }, 60_000);
    return () => clearInterval(t);
  }, [loadInbox]);
  const unread = inbox.filter((i) => !i.read_at);

  const openAlert = (i: InboxItem) => {
    setOpen(false);
    if (!i.read_at) {
      const now = new Date().toISOString();
      setInbox((list) => list.map((x) => (x.id === i.id ? { ...x, read_at: now } : x)));
      db.from('alert_inbox').update({ read_at: now }).eq('id', i.id).then(() => {}, () => {});
    }
    router.push(i.href && i.href.startsWith('/') ? i.href : '/app/notifications');
  };
  const markAllRead = () => {
    const ids = unread.map((i) => i.id);
    if (ids.length === 0) return;
    const now = new Date().toISOString();
    setInbox((list) => list.map((x) => (x.read_at ? x : { ...x, read_at: now })));
    db.from('alert_inbox').update({ read_at: now }).in('id', ids).then(() => {}, () => {});
  };

  useEffect(() => {
    db.from('asc_credentials').select('id').maybeSingle()
      .then((res: { data: unknown }) => setHasCreds(!!res.data));
  }, []);

  // Alertes dérivées des vraies données de suivi de l'app sélectionnée.
  const selAppId = selectedApp?.id;
  useEffect(() => {
    if (!selAppId) { setRatingAlert(null); setLaunchAlert(null); return; }
    db.from('rating_history').select('avg,captured_on').eq('app_id', selAppId).order('captured_on', { ascending: true })
      .then((res: { data: { avg: number | null }[] | null }) => {
        const pts = (res.data ?? []).filter((p) => p.avg != null) as { avg: number }[];
        if (pts.length >= 2) {
          const from = pts[0].avg, to = pts[pts.length - 1].avg;
          setRatingAlert(to < from - 0.1 ? { from, to } : null);
        } else setRatingAlert(null);
      });
    db.from('launch_checklist').select('id', { count: 'exact', head: true }).eq('app_id', selAppId).eq('done', true)
      .then((res: { count: number | null }) => {
        const done = res.count ?? 0;
        setLaunchAlert(done > 0 && done < LAUNCH_KEYS.length ? done : null);
      });
  }, [selAppId]);

  const appIds = apps.map((a) => a.id).join(',');
  useEffect(() => {
    if (!appIds) { setHasSdk(false); return; }
    db.from('sdk_clients').select('id', { count: 'exact', head: true })
      .in('app_id', appIds.split(','))
      .then((res: { count: number | null }) => setHasSdk((res.count ?? 0) > 0));
  }, [appIds]);

  const loading = hasCreds === null || hasSdk === null;
  const hasApp = apps.length > 0;
  const hasAscId = !!selectedApp?.asc_app_id;

  const notifs: Notif[] = [];
  if (hasCreds === false) {
    notifs.push({
      id: 'creds', icon: Plug,
      title: 'Connecte ton App Store Connect',
      desc: 'Colle ta clé .p8 pour débloquer tes données.',
      href: '/app/settings/app-store-connect',
    });
  } else if (hasCreds === true) {
    if (!hasApp) {
      notifs.push({
        id: 'app', icon: AppWindow,
        title: 'Ajoute ta première app',
        desc: 'Pour commencer à suivre son ASO.',
        href: '/app/settings/apps',
      });
    } else if (!hasAscId) {
      notifs.push({
        id: 'ascid', icon: Hash,
        title: `Renseigne l'App ID${selectedApp?.name ? ' de ' + selectedApp.name : ''}`,
        desc: 'Nécessaire pour récupérer tes données App Store Connect.',
        href: '/app/settings/apps',
      });
    }
  }
  if (hasSdk === false) {
    notifs.push({
      id: 'sdk', icon: Code2,
      title: 'Branche le SDK Appolyn',
      desc: 'Une ligne de code pour capter tes clients et tes analytics.',
      href: '/app/settings/connections',
    });
  }
  if (ratingAlert) {
    notifs.push({
      id: 'rating', icon: TrendingDown,
      title: `Ta note a baissé (${ratingAlert.from.toFixed(1)} → ${ratingAlert.to.toFixed(1)})`,
      desc: 'Réponds à tes avis pour la remonter.',
      href: '/app/reviews',
    });
  }
  if (launchAlert != null) {
    notifs.push({
      id: 'launch', icon: Rocket,
      title: `Continue ta checklist de lancement (${launchAlert}/${LAUNCH_KEYS.length})`,
      desc: 'Quelques étapes pour un lancement réussi.',
      href: '/app/launch',
    });
  }

  const count = notifs.length + unread.length;

  return (
    <div className="relative">
      <button onClick={() => setOpen((v) => !v)} className={iconBtn} title="Notifications">
        <Bell className="h-4 w-4" />
        {(!loading || unread.length > 0) && count > 0 && (
          <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-primary text-[10px] font-bold text-primary-foreground flex items-center justify-center">
            {count}
          </span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="fixed inset-x-2 top-14 sm:absolute sm:inset-x-auto sm:top-full sm:right-0 mt-1.5 z-50 sm:w-[340px] rounded-xl border border-border bg-popover text-popover-foreground shadow-xl shadow-black/10 py-1.5">
            {inbox.length > 0 && (
              <div className="pb-1.5 mb-1.5 border-b border-border/60">
                <div className="flex items-center justify-between px-3 py-1">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Alertes</p>
                  {unread.length > 0 && (
                    <button type="button" onClick={markAllRead} className="text-[11px] text-primary hover:underline">Tout marquer comme lu</button>
                  )}
                </div>
                <div className="max-h-[320px] overflow-y-auto">
                  {inbox.map((i) => (
                    <button key={i.id} type="button" onClick={() => openAlert(i)}
                      className="w-full text-left flex items-start gap-2.5 px-3 py-2 hover:bg-accent">
                      <span className="text-[14px] leading-none mt-0.5 shrink-0" aria-hidden>{kindInfo(i.kind).emoji}</span>
                      <span className="min-w-0 flex-1">
                        <span className={`block text-[13px] leading-tight ${i.read_at ? 'text-muted-foreground' : 'font-medium'}`}>{i.title}</span>
                        <span className="block text-[12px] text-muted-foreground leading-snug mt-0.5 line-clamp-2">{i.body}</span>
                        <span className="block text-[11px] text-muted-foreground/70 mt-0.5">{ago(i.created_at)}</span>
                      </span>
                      {!i.read_at && <span className="h-2 w-2 rounded-full bg-primary mt-1.5 shrink-0" aria-label="Non lue" />}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between px-3 pt-1">
                  <Link href="/app/notifications" onClick={() => setOpen(false)} className="text-[12px] text-primary hover:underline">Voir le fil</Link>
                  <Link href="/app/notifications/reglages" onClick={() => setOpen(false)} className="text-[12px] text-muted-foreground hover:text-foreground">Choisir mes alertes</Link>
                </div>
              </div>
            )}
            <p className="px-3 py-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Notifications
            </p>
            {loading && (
              <p className="px-3 py-3 text-[13px] text-muted-foreground">Chargement…</p>
            )}
            {!loading && count === 0 && (
              <div className="px-3 py-3 flex items-start gap-2 text-[13px] text-muted-foreground">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 mt-0.5 shrink-0" />
                <span>Tout est connecté. Tes données arrivent ici.</span>
              </div>
            )}
            {!loading && notifs.map((n) => (
              <Link
                key={n.id}
                href={n.href}
                onClick={() => setOpen(false)}
                className="flex items-start gap-2.5 px-3 py-2.5 hover:bg-accent"
              >
                <n.icon className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                <span className="min-w-0">
                  <span className="block text-[13px] font-medium leading-tight">{n.title}</span>
                  <span className="block text-[12px] text-muted-foreground leading-tight mt-0.5">{n.desc}</span>
                </span>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
