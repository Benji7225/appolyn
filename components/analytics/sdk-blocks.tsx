'use client';

// Rétention et entonnoir d'onboarding : ces blocs ne vivent que des événements du SDK
// Appolyn. Tant que le SDK n'envoie rien, ils sont repliés en une seule ligne honnête
// (Apple : « les widgets ne s'affichent que quand des données existent ») au lieu de
// grandes cartes d'explication vides.

import { useEffect, useState } from 'react';
import { ArrowDown, ArrowRight, CalendarCheck, Plug } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { funnelStepColor } from '@/lib/funnel';
import { InfoHint } from '@/components/dashboard/info-hint';
import { SdkModal } from '@/components/dashboard/sdk-modal';
import { fmtInt } from './format';

type Coh = { eligible: number; retained: number };

export function SdkBlocks({ appId }: { appId: string | null }) {
  const [retention, setRetention] = useState<{ d1: Coh; d7: Coh; d30: Coh } | null>(null);
  const [steps, setSteps] = useState<{ name: string; users: number }[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoaded(false);
    if (!appId) { setRetention(null); setSteps([]); return; }
    (async () => {
      // Rétention J1/J7/J30 : jour 0 = 1re activité de l'appareil (idfv).
      const ret = (async () => {
        const { data } = await supabase.from('sdk_events').select('idfv, created_at').eq('app_id', appId)
          .not('idfv', 'is', null).order('created_at', { ascending: true }).limit(20000);
        const evs = (data ?? []) as { idfv: string | null; created_at: string }[];
        const first = new Map<string, number>(); const days = new Map<string, Set<number>>();
        for (const e of evs) {
          if (!e.idfv) continue;
          const t = new Date(e.created_at).getTime();
          let f = first.get(e.idfv);
          if (f === undefined) { f = t; first.set(e.idfv, t); days.set(e.idfv, new Set<number>()); }
          days.get(e.idfv)!.add(Math.floor((t - f) / 86400000));
        }
        const now = Date.now();
        const calc = (n: number): Coh => {
          let eligible = 0, retained = 0;
          first.forEach((f, id) => { if (Math.floor((now - f) / 86400000) < n) return; eligible += 1; if (days.get(id)!.has(n)) retained += 1; });
          return { eligible, retained };
        };
        return { d1: calc(1), d7: calc(7), d30: calc(30) };
      })();
      // Onboarding : utilisateurs distincts par écran, dans l'ordre de première apparition.
      const onb = (async () => {
        const { data } = await supabase.from('sdk_events').select('idfv, properties, created_at').eq('app_id', appId)
          .eq('event', 'screen_view').order('created_at', { ascending: true }).limit(5000);
        const evs = (data ?? []) as { idfv: string | null; properties: Record<string, unknown> | null }[];
        const map = new Map<string, Set<string>>(); const order: string[] = [];
        for (const r of evs) {
          const name = r.properties && typeof r.properties.name === 'string' ? r.properties.name : null;
          if (!name) continue;
          if (!map.has(name)) { map.set(name, new Set()); order.push(name); }
          if (r.idfv) map.get(name)!.add(r.idfv);
        }
        return order.map((name) => ({ name, users: map.get(name)!.size }));
      })();
      try {
        const [r, o] = await Promise.all([ret, onb]);
        if (!alive) return;
        setRetention(r); setSteps(o);
      } catch { if (alive) { setRetention(null); setSteps([]); } }
      if (alive) setLoaded(true);
    })();
    return () => { alive = false; };
  }, [appId]);

  const hasRet = !!retention && retention.d1.eligible + retention.d7.eligible + retention.d30.eligible > 0;
  const hasOnb = steps.length > 0;
  if (!loaded) return null;

  if (!hasRet && !hasOnb) {
    return (
      <>
        <div className="rounded-xl border border-dashed border-border bg-card/60 px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
          <p className="text-[13px] text-muted-foreground inline-flex items-center gap-2">
            <Plug className="h-4 w-4 shrink-0" />
            Rétention et onboarding : branche le SDK pour les voir.
          </p>
          <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1 text-[13px] font-medium text-primary hover:underline">
            Brancher le SDK <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <SdkModal open={open} onClose={() => setOpen(false)} />
      </>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
      {hasRet && retention && <RetentionCard r={retention} />}
      {hasOnb && <OnboardingCard steps={steps} />}
    </div>
  );
}

function RetentionCard({ r }: { r: { d1: Coh; d7: Coh; d30: Coh } }) {
  const defs = [
    { label: 'Jour 1', coh: r.d1, good: 30 }, { label: 'Jour 7', coh: r.d7, good: 15 }, { label: 'Jour 30', coh: r.d30, good: 7 },
  ];
  return (
    <section className="rounded-xl border border-border bg-card card-pop p-5">
      <h2 className="text-[15px] font-semibold tracking-tight inline-flex items-center gap-1.5">
        <CalendarCheck className="h-4 w-4 text-muted-foreground" /> Rétention
        <InfoHint text="Combien de tes utilisateurs reviennent dans l'app 1, 7 et 30 jours après leur première ouverture (événements du SDK)." />
      </h2>
      <div className="mt-4 space-y-3.5">
        {defs.map((d) => {
          const rate = d.coh.eligible > 0 ? Math.round((d.coh.retained / d.coh.eligible) * 100) : null;
          return (
            <div key={d.label}>
              <div className="flex items-center justify-between text-[13px]"><span>{d.label}</span><span className="font-semibold tabular-nums">{rate == null ? '—' : `${rate} %`}</span></div>
              <div className="mt-1 h-2 rounded-full bg-accent overflow-hidden"><div className="h-full rounded-full bg-primary" style={{ width: `${rate ?? 0}%` }} /></div>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {d.coh.eligible > 0 ? `${fmtInt(d.coh.retained)} sur ${fmtInt(d.coh.eligible)} revenus · repère ${d.good} %+` : 'Pas encore d’utilisateurs assez anciens'}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function OnboardingCard({ steps }: { steps: { name: string; users: number }[] }) {
  const first = steps[0]?.users ?? 0;
  return (
    <section className="rounded-xl border border-border bg-card card-pop p-5">
      <h2 className="text-[15px] font-semibold tracking-tight inline-flex items-center gap-1.5">
        <ArrowDown className="h-4 w-4 text-muted-foreground" /> Entonnoir d&apos;onboarding
        <InfoHint text="À chaque écran de ton onboarding, combien d'utilisateurs continuent (événements screen_view du SDK)." />
      </h2>
      <div className="mt-4 space-y-2.5">
        {steps.map((s, i) => {
          const share = first > 0 ? (s.users / first) * 100 : 0;
          const color = funnelStepColor(i, steps.length);
          return (
            <div key={s.name}>
              <div className="flex justify-between text-[13px]"><span className="truncate">{s.name}</span><span className="tabular-nums">{fmtInt(s.users)} <span className="text-muted-foreground text-[11px]">{Math.round(share)} %</span></span></div>
              <div className="mt-1 h-2 rounded-full bg-accent overflow-hidden"><div className="h-full rounded-full" style={{ width: `${Math.max(share, 2)}%`, background: color }} /></div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
