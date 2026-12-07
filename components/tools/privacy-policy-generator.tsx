'use client';

import { useEffect, useMemo, useState } from 'react';
import { EMPTY_POLICY, appleLabels, generatePolicy, policyIssues, type PolicyInput } from '@/lib/privacy-policy';

type BoolKey = { [K in keyof PolicyInput]: PolicyInput[K] extends boolean ? K : never }[keyof PolicyInput];

const CHOICES: { key: BoolKey; label: string; hint: string }[] = [
  { key: 'account', label: 'Users create an account', hint: 'Email, sign in with Apple, user ID.' },
  { key: 'purchases', label: 'Subscriptions or in-app purchases', hint: 'StoreKit, RevenueCat, Adapty…' },
  { key: 'analytics', label: 'Analytics', hint: 'Firebase, Mixpanel, PostHog, TelemetryDeck…' },
  { key: 'crash', label: 'Crash reports', hint: 'Crashlytics, Sentry…' },
  { key: 'ads', label: 'Ads or tracking across apps', hint: 'AdMob, Meta, attribution SDKs.' },
  { key: 'push', label: 'Push notifications', hint: 'APNs, OneSignal…' },
  { key: 'location', label: 'Location', hint: 'Approximate or precise.' },
  { key: 'photos', label: 'Photos or camera content', hint: 'Only if it leaves the device or you store it.' },
  { key: 'health', label: 'Health or fitness data', hint: 'HealthKit.' },
  { key: 'ai', label: 'Sends user content to an AI service', hint: 'OpenAI, Anthropic, Gemini…' },
  { key: 'children', label: 'Made for children', hint: 'Kids category: stricter rules apply, get legal advice.' },
];

export function PrivacyPolicyGenerator() {
  const [v, setV] = useState<PolicyInput>(EMPTY_POLICY);
  const [copied, setCopied] = useState<'' | 'policy' | 'labels'>('');
  // La date du jour est posée après le montage pour éviter un écart serveur/navigateur.
  useEffect(() => { setV((p) => (p.date ? p : { ...p, date: new Date().toISOString().slice(0, 10) })); }, []);

  const issues = useMemo(() => policyIssues(v), [v]);
  const text = useMemo(() => generatePolicy(v), [v]);
  const labels = useMemo(() => appleLabels(v), [v]);
  const ready = issues.length === 0;
  const input = 'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring';

  async function copy(what: 'policy' | 'labels', value: string) {
    try { await navigator.clipboard.writeText(value); setCopied(what); setTimeout(() => setCopied(''), 1800); } catch { /* presse-papiers refusé */ }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="space-y-5">
        <div>
          <label htmlFor="pp-app" className="text-sm font-medium">App name</label>
          <input id="pp-app" className={input} value={v.appName} onChange={(e) => setV({ ...v, appName: e.target.value })} />
        </div>
        <div>
          <label htmlFor="pp-dev" className="text-sm font-medium">Your name or company</label>
          <input id="pp-dev" className={input} value={v.developer} onChange={(e) => setV({ ...v, developer: e.target.value })} />
        </div>
        <div>
          <label htmlFor="pp-mail" className="text-sm font-medium">Contact email</label>
          <input id="pp-mail" type="email" className={input} value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />
        </div>
        <fieldset>
          <legend className="text-sm font-medium">What does your app do with data?</legend>
          <div className="mt-2 space-y-2">
            {CHOICES.map((c) => (
              <label key={c.key} className="flex items-start gap-3 rounded-lg border border-border p-3 text-sm cursor-pointer hover:bg-muted/40">
                <input type="checkbox" className="mt-0.5" checked={v[c.key]} onChange={(e) => setV({ ...v, [c.key]: e.target.checked })} />
                <span><span className="font-medium">{c.label}</span><span className="block text-xs text-muted-foreground">{c.hint}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor="pp-third" className="text-sm font-medium">Third-party services (optional)</label>
          <input id="pp-third" className={input} placeholder="Firebase, RevenueCat" value={v.thirdParties} onChange={(e) => setV({ ...v, thirdParties: e.target.value })} />
          <p className="mt-1 text-xs text-muted-foreground">Comma-separated. They are named in the policy.</p>
        </div>
        <p className="text-xs text-muted-foreground">Everything is computed in your browser. Nothing you type is sent or stored.</p>
      </div>

      <div className="space-y-5">
        {!ready && (
          <div className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">To finish the policy:</p>
            <ul className="mt-1 list-disc pl-5">{issues.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
        )}
        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium">Your policy</h2>
            <button type="button" disabled={!ready} onClick={() => copy('policy', text)} className="rounded-lg bg-foreground px-3 py-1.5 text-xs font-medium text-background disabled:opacity-40">
              {copied === 'policy' ? 'Copied' : 'Copy text'}
            </button>
          </div>
          <textarea readOnly value={text} rows={18} className={`${input} mt-2 font-mono text-xs`} aria-label="Generated privacy policy" />
          <p className="mt-1 text-xs text-muted-foreground">Markdown. Paste it on your website, or in App Store Connect as the Privacy Policy URL once it is online.</p>
        </div>
        <div className="rounded-xl border border-border p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-medium">Declare these in App Store Connect → App Privacy</h2>
            {labels.length > 0 && (
              <button type="button" onClick={() => copy('labels', labels.join('\n'))} className="text-xs underline">{copied === 'labels' ? 'Copied' : 'Copy'}</button>
            )}
          </div>
          {labels.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">No data collected: you can answer “Data Not Collected”.</p>
          ) : (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">{labels.map((l) => <li key={l}>{l}</li>)}</ul>
          )}
          <p className="mt-3 text-xs text-muted-foreground">Apple asks about everything collected by your app <em>and</em> by the SDKs inside it. Check each SDK’s own documentation.</p>
        </div>
        <p className="rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground">This generator gives a starting template, not legal advice. Laws differ by country and by what your app does: have a lawyer review it if you handle sensitive data or target children.</p>
      </div>
    </div>
  );
}
