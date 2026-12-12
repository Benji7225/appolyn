'use client';

// Formulaires d'ajout d'une destination, un par canal. Copiés de (autopilote/specs/alertes.md §2.4) :
// - Slack : formulaire de Superwall (URL du webhook, « Include Sandbox », « Event Type », bouton
//   « Enable Slack »), aide en étapes et message de réussite de RevenueCat, « Keep this URL secure » ;
// - Discord : une URL de webhook et le guide de Discord, comme RevenueCat ;
// - E-mail : « Your Emails / Add one or more recipient emails… / Add Email » de Dodo Payments, plusieurs
//   adresses séparées par une virgule comme AppFollow ;
// - Webhook : formulaire de RevenueCat (nom, URL, en-tête Authorization, environnement, filtre app et type) ;
// - Push : notifications du navigateur (Web Push), activées depuis ce navigateur.
import { useState } from 'react';
import { Loader2, Plus } from 'lucide-react';
import { ALL_KINDS, KINDS, REVENUE_KINDS, checkTarget, type Channel, type DestinationRow } from '@/lib/alerts/catalog';

const input = 'h-9 w-full rounded-lg border border-border bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30';
const primary = 'inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50';

export type NewDestination = Partial<DestinationRow> & { channel: Channel };

function Field({ label, help, children }: { label: string; help?: string; children: React.ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="text-[13px] font-medium">{label}</span>
      <div className="mt-1">{children}</div>
      {help && <span className="block text-[12px] text-muted-foreground mt-1">{help}</span>}
    </label>
  );
}

const DIGESTS_DEFAULT = ['daily', 'weekly', 'monthly']; // les 3 rapports d'office d'Appfigures

function urlB64ToUint8Array(b64: string): Uint8Array {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function browserLabel(): string {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const b = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Navigateur';
  const os = /iPhone|iPad/.test(ua) ? 'iPhone' : /Mac OS X/.test(ua) ? 'Mac' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : '';
  return os ? `${b} sur ${os}` : b;
}

export function AddDestination({
  channel, apps, full, accountEmail, pushKey, onAdd,
}: {
  channel: Channel;
  apps: { id: string; name: string }[];
  full: boolean;
  accountEmail: string;
  pushKey: string | null;
  onAdd: (d: NewDestination) => Promise<string | null>;
}) {
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [authHeader, setAuthHeader] = useState('');
  const [env, setEnv] = useState<'production' | 'both'>(channel === 'webhook' ? 'both' : 'production');
  const [preset, setPreset] = useState<'all' | 'revenue'>('all');
  const [appId, setAppId] = useState('');
  const [kind, setKind] = useState('');
  const [emails, setEmails] = useState(accountEmail);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const allowLocal = typeof window !== 'undefined' && /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname);

  if (full) {
    return <p className="text-[13px] text-muted-foreground">Tu as 10 destinations : retire-en une pour en ajouter une autre.</p>;
  }

  const submit = async (d: NewDestination, success: string) => {
    setBusy(true); setError(''); setDone('');
    const err = await onAdd(d);
    setBusy(false);
    if (err) { setError(err); return; }
    setDone(success); setUrl(''); setName(''); setAuthHeader('');
  };

  if (channel === 'slack' || channel === 'discord') {
    const label = channel === 'slack' ? 'Slack' : 'Discord';
    const onSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      const bad = checkTarget(channel, url, allowLocal);
      if (bad) { setError(bad); return; }
      submit({ channel, target: url.trim(), name: name.trim(), environment: env, events: preset === 'revenue' ? [...REVENUE_KINDS] : [...ALL_KINDS], digests: DIGESTS_DEFAULT },
        `C'est prêt ! Appolyn va envoyer tes événements dans ${label}.`);
    };
    return (
      <form onSubmit={onSubmit} className="space-y-3">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <Field label={`URL du webhook ${label}`} help="Garde cette URL secrète : elle permet de poster dans ton salon.">
            <input className={input} value={url} onChange={(e) => setUrl(e.target.value)} placeholder={channel === 'slack' ? 'https://hooks.slack.com/services/T…/B…/…' : 'https://discord.com/api/webhooks/…'} autoComplete="off" spellCheck={false} />
          </Field>
          <Field label="Nom (facultatif)" help="Pour t'y retrouver, par exemple le nom du salon.">
            <input className={input} value={name} onChange={(e) => setName(e.target.value)} placeholder="#ventes" />
          </Field>
          <Field label="Inclure la sandbox">
            <select className={input} value={env} onChange={(e) => setEnv(e.target.value as 'production' | 'both')}>
              <option value="production">Production seulement</option>
              <option value="both">Production et sandbox</option>
            </select>
          </Field>
          <Field label="Événements" help={preset === 'revenue' ? 'Achats payés, renouvellements, essais convertis et remboursements.' : 'Tu pourras en retirer un par un ensuite.'}>
            <select className={input} value={preset} onChange={(e) => setPreset(e.target.value as 'all' | 'revenue')}>
              <option value="all">Tous les événements</option>
              <option value="revenue">Revenus seulement</option>
            </select>
          </Field>
        </div>
        <details className="rounded-lg border border-border/50 bg-muted/30 px-3 py-2 text-[13px]">
          <summary className="cursor-pointer font-medium">Où trouver cette URL ?</summary>
          {channel === 'slack' ? (
            <ol className="list-decimal pl-5 mt-2 space-y-1 text-muted-foreground">
              <li>Va sur <a href="https://api.slack.com/apps" target="_blank" rel="noreferrer" className="text-primary hover:underline">api.slack.com/apps</a> et crée une app. Appelle-la « Appolyn » et choisis ton espace de travail. Clique sur « Create App ».</li>
              <li>Dans la barre latérale, ouvre « Incoming Webhooks » et active l&apos;interrupteur. Clique ensuite sur « Add New Webhook to Workspace ».</li>
              <li>Choisis le salon où poster, puis clique sur « Authorize ».</li>
              <li>Copie l&apos;URL (elle commence par https://hooks.slack.com/services/) et colle-la ici.</li>
            </ol>
          ) : (
            <p className="mt-2 text-muted-foreground">
              Autorise un webhook à poster dans ton serveur Discord (guide de Discord : <a href="https://support.discord.com/hc/en-us/articles/228383668-Intro-to-Webhooks" target="_blank" rel="noreferrer" className="text-primary hover:underline">Intro to Webhooks</a>), puis colle son URL ici.
            </p>
          )}
          <p className="mt-2 text-muted-foreground">Pour recevoir l&apos;alerte sur ton téléphone, installe l&apos;app {label} et active ses notifications pour ce salon.</p>
        </details>
        {error && <p className="text-[13px] text-rose-600">{error}</p>}
        {done && <p className="text-[13px] text-emerald-600">{done}</p>}
        <button type="submit" className={primary} disabled={busy || !url.trim()}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}Activer {label}
        </button>
      </form>
    );
  }

  if (channel === 'email') {
    const onSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      const bad = checkTarget('email', emails);
      if (bad) { setError(bad); return; }
      const list = emails.split(',').map((s) => s.trim()).filter(Boolean).join(', ');
      submit({ channel, target: list, name: '', environment: 'production', events: [...ALL_KINDS], digests: DIGESTS_DEFAULT }, 'Adresse ajoutée.');
    };
    return (
      <form onSubmit={onSubmit} className="flex items-end gap-2 flex-wrap">
        <div className="flex-1 min-w-[220px]">
          <Field label="Adresse e-mail" help="Sépare plusieurs adresses par une virgule.">
            <input className={input} type="text" inputMode="email" value={emails} onChange={(e) => setEmails(e.target.value)} placeholder="toi@exemple.com" />
          </Field>
        </div>
        <button type="submit" className={`${primary} mb-[22px]`} disabled={busy || !emails.trim()}><Plus className="h-4 w-4" />Ajouter une adresse</button>
        {error && <p className="w-full text-[13px] text-rose-600">{error}</p>}
        {done && <p className="w-full text-[13px] text-emerald-600">{done}</p>}
      </form>
    );
  }

  if (channel === 'push') {
    const enable = async () => {
      setError(''); setDone('');
      if (!pushKey) return;
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) { setError('Ce navigateur ne gère pas les notifications push.'); return; }
      setBusy(true);
      try {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') { setBusy(false); setError('Tu as refusé les notifications : autorise-les dans les réglages du navigateur pour ce site.'); return; }
        const reg = await navigator.serviceWorker.register('/alerts-sw.js');
        await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8Array(pushKey) as BufferSource });
        const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
        await submit({ channel, name: browserLabel(), push_subscription: json, environment: 'production', events: [...ALL_KINDS], digests: [] }, 'Push activé sur ce navigateur.');
      } catch {
        setBusy(false);
        setError('Activation impossible sur ce navigateur.');
      }
    };
    return (
      <div className="space-y-2">
        <button type="button" onClick={enable} className={primary} disabled={busy || !pushKey}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}Activer sur ce navigateur
        </button>
        {error && <p className="text-[13px] text-rose-600">{error}</p>}
        {done && <p className="text-[13px] text-emerald-600">{done}</p>}
      </div>
    );
  }

  if (channel === 'webhook') {
    const onSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      const bad = checkTarget('webhook', url, allowLocal);
      if (bad) { setError(bad); return; }
      submit({
        channel, target: url.trim(), name: name.trim(), auth_header: authHeader.trim(), environment: env, app_id: appId || null,
        events: kind ? [kind] : [...ALL_KINDS], digests: [],
      }, 'Webhook ajouté.');
    };
    return (
      <form onSubmit={onSubmit} className="space-y-3">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <Field label="Nom du webhook" help="Donne un nom à ce webhook.">
            <input className={input} value={name} onChange={(e) => setName(e.target.value)} placeholder="Mon serveur" />
          </Field>
          <Field label="URL du webhook" help="L'adresse https de ton serveur qui recevra les requêtes POST.">
            <input className={input} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://api.tondomaine.com/endpoint" autoComplete="off" spellCheck={false} />
          </Field>
          <Field label="Valeur de l'en-tête Authorization" help="Facultatif. Appolyn enverra un en-tête HTTP Authorization avec cette valeur à chaque requête.">
            <input className={input} value={authHeader} onChange={(e) => setAuthHeader(e.target.value)} placeholder="Bearer Xz3aHxYNQFcdgRvb" autoComplete="off" spellCheck={false} />
          </Field>
          <Field label="Environnement">
            <select className={input} value={env} onChange={(e) => setEnv(e.target.value as 'production' | 'both')}>
              <option value="both">Production et sandbox</option>
              <option value="production">Production seulement</option>
            </select>
          </Field>
          <Field label="App">
            <select className={input} value={appId} onChange={(e) => setAppId(e.target.value)}>
              <option value="">Toutes les apps</option>
              {apps.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </Field>
          <Field label="Type d'événement">
            <select className={input} value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="">Tous les événements</option>
              {KINDS.map((k) => <option key={k.kind} value={k.kind}>{k.label}</option>)}
            </select>
          </Field>
        </div>
        <p className="text-[12px] text-muted-foreground">Chaque requête est un POST JSON au format des webhooks de RevenueCat (<code>api_version</code>, <code>event.type</code>, <code>product_id</code>, <code>price</code>, <code>country_code</code>…), avec en plus <code>appolyn_type</code>.</p>
        {error && <p className="text-[13px] text-rose-600">{error}</p>}
        {done && <p className="text-[13px] text-emerald-600">{done}</p>}
        <button type="submit" className={primary} disabled={busy || !url.trim()}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}Ajouter le webhook</button>
      </form>
    );
  }
  return null;
}
