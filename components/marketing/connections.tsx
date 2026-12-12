'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle, CheckCircle2, ExternalLink, Loader2, Plus, RefreshCw, Unplug, CircleAlert, Clock, Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useDashboard } from '@/lib/app-context';
import { SkeletonBlock } from '@/components/dashboard/shell';
import { NETWORKS, AccountAvatar, networkOf } from './networks';
import { Unavailable } from './kpi';
import { timeAgo } from './period';
import { useSocialAccounts, authHeaders } from './use-accounts';
import type { AccountView, AccountState, Surface } from './accounts';

// Connexions des comptes sociaux, refaites le 12/12 :
// - une carte PAR COMPTE (plus par réseau), plusieurs comptes par réseau, avec l'avatar,
//   le vrai nom, le @ et les abonnés ; rattachement à une app et à une marque
//   (Metricool : une page Connexions par marque, img/metricool-help-reconnexion-img1.png) ;
// - quatre états calculés à chaque affichage : Connecté (point vert + « Synchronisé il y
//   a X »), Expire bientôt (orange, Renouveler), À reconnecter (rouge, Reconnecter),
//   Erreur (message du réseau) — Metricool, aide « réseaux sociaux déconnectés » ;
// - ce qui manque pour une statistique est dit en une phrase avec l'action, comme la
//   carte « Data Unavailable » de SplitMetrics (img/splitmetrics-help-overview-dashboard-img1.png).

const STATE_STYLE: Record<AccountState, { dot: string; text: string; pill: string }> = {
  connected: { dot: 'bg-emerald-500', text: 'text-emerald-600', pill: 'text-emerald-600 bg-emerald-500/10' },
  expiring: { dot: 'bg-amber-500', text: 'text-amber-600', pill: 'text-amber-700 bg-amber-500/10' },
  reconnect: { dot: 'bg-rose-500', text: 'text-rose-600', pill: 'text-rose-600 bg-rose-500/10' },
  error: { dot: 'bg-rose-500', text: 'text-rose-600', pill: 'text-rose-600 bg-rose-500/10' },
};

// Instagram et Facebook passent par la même connexion Meta (Facebook Login).
const oauthPlatform = (s: Surface) => (s === 'facebook' || s === 'instagram' ? 'meta' : s);

export async function startConnect(surface: Surface): Promise<string | null> {
  try {
    const r = await fetch(`/api/oauth/${oauthPlatform(surface)}/start`, { method: 'POST', headers: await authHeaders() });
    const j = await r.json() as { url?: string; error?: string };
    if (j.url) { window.location.href = j.url; return null; }
    return j.error ?? 'Connexion impossible.';
  } catch {
    return 'Connexion impossible (réseau).';
  }
}

// ─── Bannière d'alerte (haut de chaque onglet Marketing) ─────────────────────
// Metricool alerte « par e-mail et dans l'application » quand un réseau révoque l'accès.
export function ReconnectBanner() {
  const { data } = useSocialAccounts();
  const bad = (data?.accounts ?? []).filter((a) => a.state === 'reconnect' || a.state === 'error');
  const soon = (data?.accounts ?? []).filter((a) => a.state === 'expiring');
  if (bad.length === 0 && soon.length === 0) return null;
  const list = bad.length ? bad : soon;
  const names = list.slice(0, 3).map((a) => `${networkOf(a.surface).name} ${a.nameKnown ? a.name : ''}`.trim()).join(', ');
  return (
    <div className={cn(
      'flex items-center gap-3 rounded-xl border px-4 py-3 mb-5 text-sm',
      bad.length ? 'border-rose-500/30 bg-rose-500/5' : 'border-amber-500/30 bg-amber-500/5',
    )}>
      <AlertTriangle className={cn('h-4 w-4 shrink-0', bad.length ? 'text-rose-500' : 'text-amber-500')} />
      <p className="flex-1 min-w-0">
        <span className="font-medium">
          {bad.length
            ? `${bad.length} compte${bad.length > 1 ? 's' : ''} à reconnecter`
            : `${soon.length} compte${soon.length > 1 ? 's' : ''} à renouveler`}
        </span>
        <span className="text-muted-foreground"> : {names}{list.length > 3 ? ` et ${list.length - 3} autre${list.length - 3 > 1 ? 's' : ''}` : ''}. Sans ça, ni publication ni statistiques.</span>
      </p>
      <Link href="/app/marketing/organic/accounts" className="text-[12px] font-medium text-primary hover:underline shrink-0">
        {bad.length ? 'Reconnecter' : 'Renouveler'}
      </Link>
    </div>
  );
}

// ─── Page Connexions ────────────────────────────────────────────────────────
export function SocialConnections() {
  const { data, loading, error, reload, setData } = useSocialAccounts();
  const { apps } = useDashboard();
  const params = useSearchParams();
  const [connecting, setConnecting] = useState<Surface | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: 'ok' | 'err' | 'warn'; text: string } | null>(null);

  useEffect(() => {
    const err = params.get('error');
    const ok = params.get('connected');
    if (err) setMessage({ tone: 'err', text: err });
    else if (ok) {
      const n = Number(params.get('n') ?? '1');
      if (params.get('single') === '1') {
        setMessage({ tone: 'warn', text: 'La base n\'accepte encore qu\'un compte par réseau : seul le dernier compte choisi a été gardé. La migration « plusieurs comptes par réseau » est à appliquer.' });
      } else {
        setMessage({ tone: 'ok', text: `${n} compte${n > 1 ? 's' : ''} ${networkName(ok)} connecté${n > 1 ? 's' : ''}.` });
      }
    }
  }, [params]);

  const accounts = useMemo(() => data?.accounts ?? [], [data]);
  const groups = useMemo(() => {
    const map = new Map<string, AccountView[]>();
    for (const a of accounts) {
      const k = a.label || '';
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(a);
    }
    return Array.from(map.entries()).sort((a, b) => (a[0] === '' ? 1 : b[0] === '' ? -1 : a[0].localeCompare(b[0])));
  }, [accounts]);

  const connect = async (s: Surface) => {
    setConnecting(s);
    const err = await startConnect(s);
    if (err) { setConnecting(null); setMessage({ tone: 'err', text: err }); }
  };

  const renew = async (a: AccountView) => {
    setBusy(a.key);
    try {
      const r = await fetch('/api/social/refresh', {
        method: 'POST', headers: { ...(await authHeaders()), 'Content-Type': 'application/json' }, body: JSON.stringify({ id: a.id }),
      });
      const j = await r.json() as { ok?: boolean; error?: string | null; revoked?: boolean };
      if (j.ok) setMessage({ tone: 'ok', text: `${networkOf(a.surface).name} renouvelé.` });
      else setMessage({ tone: 'err', text: `${j.error ?? 'Renouvellement refusé.'}${j.revoked ? ' Reconnecte ce compte.' : ''}` });
    } catch {
      setMessage({ tone: 'err', text: 'Renouvellement impossible (réseau).' });
    }
    setBusy(null);
    reload();
  };

  const disconnect = async (a: AccountView) => {
    const sameRow = accounts.filter((x) => x.id === a.id);
    const what = sameRow.length > 1 ? sameRow.map((x) => `${networkOf(x.surface).name} ${x.name}`).join(' et ') : `${networkOf(a.surface).name} ${a.name}`;
    if (!confirm(`Déconnecter ${what} ? Les posts programmés sur ce compte ne partiront plus.`)) return;
    setBusy(a.key);
    await fetch(`/api/social/accounts?id=${encodeURIComponent(a.id)}`, { method: 'DELETE', headers: await authHeaders() });
    setBusy(null);
    reload();
  };

  const attach = async (a: AccountView, patch: { appId?: string | null; label?: string | null }) => {
    const r = await fetch('/api/social/accounts', {
      method: 'PATCH', headers: { ...(await authHeaders()), 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: a.id, ...patch }),
    });
    const j = await r.json() as { ok?: boolean; error?: string };
    if (!j.ok) { setMessage({ tone: 'err', text: j.error ?? 'Rattachement impossible.' }); return; }
    if (data) {
      setData({
        ...data,
        accounts: data.accounts.map((x) => (x.id === a.id ? {
          ...x,
          appId: patch.appId !== undefined ? patch.appId : x.appId,
          label: patch.label !== undefined ? (patch.label || null) : x.label,
        } : x)),
      });
    }
  };

  return (
    <div className="space-y-5">
      {message && (
        <div className={cn(
          'flex items-start gap-2 rounded-xl border px-4 py-3 text-sm',
          message.tone === 'ok' && 'border-emerald-500/30 bg-emerald-500/5',
          message.tone === 'err' && 'border-rose-500/30 bg-rose-500/5',
          message.tone === 'warn' && 'border-amber-500/30 bg-amber-500/5',
        )}>
          {message.tone === 'ok' ? <CheckCircle2 className="h-4 w-4 text-emerald-500 mt-0.5 shrink-0" /> : <CircleAlert className={cn('h-4 w-4 mt-0.5 shrink-0', message.tone === 'err' ? 'text-rose-500' : 'text-amber-500')} />}
          <span className="flex-1">{message.text}</span>
          <button onClick={() => setMessage(null)} className="text-[12px] text-muted-foreground hover:text-foreground">Fermer</button>
        </div>
      )}

      {/* Ajouter un compte : un bouton par réseau, comme la page Connexions de Metricool. */}
      <section className="rounded-xl border border-border/50 bg-card card-pop p-4 md:p-5">
        <h2 className="text-sm font-medium">Ajouter un compte</h2>
        <p className="text-[12px] text-muted-foreground mt-0.5">
          Plusieurs comptes par réseau. Instagram se connecte via la Page Facebook à laquelle il est lié : après la connexion Meta, tu choisis les Pages et les comptes Instagram à garder.
        </p>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mt-3">
          {NETWORKS.map((n) => (
            <button
              key={n.id}
              onClick={() => connect(n.id)}
              disabled={connecting != null}
              className="h-10 rounded-lg border border-border hover:bg-accent disabled:opacity-50 inline-flex items-center justify-center gap-2 text-[13px] font-medium transition-colors"
            >
              {connecting === n.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <n.icon className="h-4 w-4" style={{ color: n.color }} />}
              {connecting === n.id ? 'Ouverture' : <><Plus className="h-3.5 w-3.5 -mr-1 text-muted-foreground" /> {n.name}</>}
            </button>
          ))}
        </div>
      </section>

      {loading && !data ? (
        <SkeletonBlock rows={4} />
      ) : error && !data ? (
        <Unavailable text={`Lecture des comptes impossible : ${error}.`} action={{ label: 'Réessayer', onClick: reload }} />
      ) : accounts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border/60 bg-card/40 p-8 text-center">
          <Users className="h-5 w-5 text-muted-foreground mx-auto" />
          <p className="text-sm font-medium mt-2">Aucun compte connecté</p>
          <p className="text-[12px] text-muted-foreground mt-1">Connecte un compte pour publier depuis Appolyn et suivre tes vues, tes interactions et tes abonnés.</p>
        </div>
      ) : (
        groups.map(([label, list]) => (
          <section key={label || 'sans-marque'}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 mb-2">
              <h2 className="text-sm font-medium whitespace-nowrap">
                {label || (groups.length > 1 ? 'Sans marque' : 'Tes comptes')}
                <span className="text-muted-foreground font-normal"> · {list.length}</span>
              </h2>
              {!data?.schema.multi && label === '' && (
                <span className="text-[11px] text-muted-foreground">Un compte par réseau tant que la base n&apos;est pas mise à jour</span>
              )}
            </div>
            <div className="grid md:grid-cols-2 2xl:grid-cols-3 gap-3">
              {list.map((a) => (
                <AccountCard
                  key={a.key}
                  account={a}
                  apps={apps.map((x) => ({ id: x.id, name: x.name }))}
                  multi={!!data?.schema.multi}
                  busy={busy === a.key}
                  onRenew={() => renew(a)}
                  onReconnect={() => connect(a.surface)}
                  onDisconnect={() => disconnect(a)}
                  onAttach={(p) => attach(a, p)}
                />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}

function networkName(p: string) {
  if (p === 'meta') return 'Meta';
  return NETWORKS.find((n) => n.id === p)?.name ?? p;
}

function AccountCard({ account: a, apps, multi, busy, onRenew, onReconnect, onDisconnect, onAttach }: {
  account: AccountView; apps: { id: string; name: string }[]; multi: boolean; busy: boolean;
  onRenew: () => void; onReconnect: () => void; onDisconnect: () => void;
  onAttach: (p: { appId?: string | null; label?: string | null }) => void;
}) {
  const st = STATE_STYLE[a.state];
  const net = networkOf(a.surface);
  const [label, setLabel] = useState(a.label ?? '');
  useEffect(() => { setLabel(a.label ?? ''); }, [a.label]);

  return (
    <div className={cn(
      'rounded-xl border bg-card card-pop p-4 flex flex-col gap-3 min-w-0',
      a.state === 'reconnect' || a.state === 'error' ? 'border-rose-500/30' : a.state === 'expiring' ? 'border-amber-500/30' : 'border-border/50',
    )}>
      <div className="flex items-start gap-3 min-w-0">
        <AccountAvatar account={a} size={40} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <p className="text-sm font-medium truncate">{a.name}</p>
            {a.profileUrl && (
              <a href={a.profileUrl} target="_blank" rel="noreferrer" title="Ouvrir le profil" className="text-muted-foreground hover:text-foreground shrink-0">
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
          <p className="text-[12px] text-muted-foreground truncate">
            {net.name}
            {a.handle && a.surface !== 'instagram' ? ` · ${a.handle.startsWith('@') ? a.handle : `@${a.handle}`}` : ''}
            {a.followers != null ? ` · ${a.followers.toLocaleString('fr-FR')} abonnés` : ''}
          </p>
        </div>
        <span className={cn('inline-flex items-center gap-1.5 text-[11px] font-medium rounded-full px-2 py-0.5 shrink-0', st.pill)}>
          <span className={cn('h-1.5 w-1.5 rounded-full', st.dot)} />
          {a.stateLabel}
        </span>
      </div>

      <div className="space-y-1.5 text-[12px]">
        {a.stateDetail && (
          <p className={cn('leading-snug', st.text)}>{a.stateDetail}</p>
        )}
        {!a.nameKnown && (
          <Unavailable text="Nom du compte inconnu : enregistré par l'ancienne connexion." action={{ label: 'Reconnecter', onClick: onReconnect }} />
        )}
        {a.state === 'connected' || a.state === 'expiring' ? (
          <p className="inline-flex items-center gap-1 text-muted-foreground">
            <Clock className="h-3 w-3" />
            {a.lastSyncedAt ? `Synchronisé ${timeAgo(a.lastSyncedAt)}` : 'Statistiques pas encore relevées (relevé quotidien)'}
          </p>
        ) : null}
        {a.lastError && a.state !== 'error' && (
          <p className="text-muted-foreground leading-snug">Dernier message du réseau : {a.lastError}</p>
        )}
        {Array.from(new Set(a.missing.map((m) => m.scope))).map((scope) => {
          const metrics = a.missing.filter((m) => m.scope === scope).map((m) => m.metric).join(', ');
          return (
            <Unavailable
              key={scope}
              text={`${metrics} ${net.name} : nécessite l'autorisation ${scope}.`}
              action={{ label: 'Reconnecter', onClick: onReconnect }}
            />
          );
        })}
      </div>

      {multi && (
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[11px] text-muted-foreground">
            Marque
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              onBlur={() => { if ((a.label ?? '') !== label.trim()) onAttach({ label: label.trim() }); }}
              placeholder="ex. Thomas"
              className="mt-0.5 h-8 w-full rounded-md border border-border bg-background px-2 text-[12px] text-foreground"
            />
          </label>
          <label className="text-[11px] text-muted-foreground">
            App
            <select
              value={a.appId ?? ''}
              onChange={(e) => onAttach({ appId: e.target.value || null })}
              className="mt-0.5 h-8 w-full rounded-md border border-border bg-background px-2 text-[12px] text-foreground"
            >
              <option value="">Aucune</option>
              {apps.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </label>
        </div>
      )}

      <div className="flex items-center gap-2 flex-wrap mt-auto pt-1">
        {(a.state === 'expiring' && a.renewable) && (
          <button onClick={onRenew} disabled={busy}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-[12px] font-medium bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-50">
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} Renouveler
          </button>
        )}
        {(a.state === 'reconnect' || a.state === 'error' || (a.state === 'expiring' && !a.renewable)) && (
          <button onClick={onReconnect} disabled={busy}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-[12px] font-medium bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-50">
            <RefreshCw className="h-3.5 w-3.5" /> Reconnecter
          </button>
        )}
        <button onClick={onDisconnect} disabled={busy}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-[12px] font-medium border border-border text-muted-foreground hover:bg-accent disabled:opacity-50 ml-auto">
          <Unplug className="h-3.5 w-3.5" /> Déconnecter
        </button>
      </div>
    </div>
  );
}
