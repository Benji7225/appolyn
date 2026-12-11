'use client';

import { useEffect, useMemo, useState } from 'react';
import { EMPTY_PROFILE, GROUPS, progress, toMarkdown, visibleItems, type Profile } from '@/lib/review-checklist';

const QUESTIONS: { key: keyof Profile; label: string }[] = [
  { key: 'account', label: 'Users create an account in the app' },
  { key: 'thirdPartyLogin', label: 'Login with Google, Facebook or another third-party service' },
  { key: 'purchases', label: 'Subscriptions or in-app purchases' },
  { key: 'ugc', label: 'Users post content others can see' },
  { key: 'tracking', label: 'Ads or tracking across other apps and sites' },
  { key: 'permissions', label: 'Camera, microphone, photos, location, contacts…' },
  { key: 'ai', label: 'User content is sent to a third-party AI service' },
  { key: 'encryption', label: 'Custom encryption beyond HTTPS and what iOS provides' },
];

const KEY = 'appolyn-review-checklist-v1';

export function ReviewChecklist() {
  const [profile, setProfile] = useState<Profile>(EMPTY_PROFILE);
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [ready, setReady] = useState(false);
  const [copied, setCopied] = useState(false);

  // Reprise de la progression (navigateur seulement ; peut être refusé : on ignore).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const s = JSON.parse(raw) as { profile?: Profile; done?: Record<string, boolean> };
        if (s.profile) setProfile({ ...EMPTY_PROFILE, ...s.profile });
        if (s.done) setDone(s.done);
      }
    } catch { /* stockage indisponible */ }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(KEY, JSON.stringify({ profile, done })); } catch { /* ignoré */ }
  }, [profile, done, ready]);

  const items = useMemo(() => visibleItems(profile), [profile]);
  const p = progress(items, done);

  async function copy() {
    try { await navigator.clipboard.writeText(toMarkdown(items, done)); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* refusé */ }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[320px_1fr]">
      <fieldset className="space-y-2 self-start">
        <legend className="text-sm font-medium">What does your app have?</legend>
        {QUESTIONS.map((q) => (
          <label key={q.key} className="flex items-start gap-3 rounded-lg border border-border p-3 text-sm cursor-pointer hover:bg-muted/40">
            <input type="checkbox" className="mt-0.5" checked={profile[q.key]} onChange={(e) => setProfile({ ...profile, [q.key]: e.target.checked })} />
            <span>{q.label}</span>
          </label>
        ))}
        <p className="text-xs text-muted-foreground">Your answers and ticks stay in this browser. Nothing is sent.</p>
      </fieldset>
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium">{p.done} of {p.total} done ({p.pct}%)</p>
            <div className="mt-2 h-2 w-56 max-w-full rounded-full bg-muted" role="progressbar" aria-valuenow={p.pct} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-2 rounded-full bg-foreground transition-all" style={{ width: `${p.pct}%` }} />
            </div>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={copy} className="rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted/40">{copied ? 'Copied' : 'Copy as Markdown'}</button>
            <button type="button" onClick={() => setDone({})} className="rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted/40">Reset ticks</button>
          </div>
        </div>
        {p.total > 0 && p.done === p.total && (
          <p className="mt-4 rounded-lg border border-border bg-muted/40 p-3 text-sm">Everything ticked. Apple can still ask for changes, but you covered the usual causes of rejection.</p>
        )}
        {GROUPS.map((g) => {
          const gi = items.filter((i) => i.group === g);
          if (!gi.length) return null;
          return (
            <section key={g} className="mt-6">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{g}</h3>
              <ul className="mt-2 space-y-2">
                {gi.map((i) => (
                  <li key={i.key}>
                    <label className="flex items-start gap-3 rounded-lg border border-border p-3 text-sm cursor-pointer hover:bg-muted/40">
                      <input type="checkbox" className="mt-0.5" checked={!!done[i.key]} onChange={(e) => setDone({ ...done, [i.key]: e.target.checked })} />
                      <span>
                        <span className={done[i.key] ? 'font-medium line-through text-muted-foreground' : 'font-medium'}>{i.title}</span>
                        <span className="block text-xs text-muted-foreground">{i.why}{i.rule ? ` Guideline ${i.rule}.` : ''}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
