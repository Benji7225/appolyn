'use client';

// Sélecteur de pays à la Astro : recherche, « Déjà suivis » puis les autres par taille
// de marché, nombre de mots-clés suivis, et un « i » qui montre les langues indexées
// dans la vitrine (table d'Apple). Les 175 vitrines de l'App Store.
import { useMemo, useState } from 'react';
import { Search, Info, Check } from 'lucide-react';
import { STOREFRONTS, indexedLocalesFor, countryName, flagEmoji, marketWeight } from '@/lib/indexed-locales';
import { localeLabel } from '@/lib/aso';

export function indexedSummary(country: string, appLocales?: Set<string>): string {
  const il = indexedLocalesFor(country);
  const tag = (l: string) => `${localeLabel(l)} (${l})${appLocales && !appLocales.has(l) ? ', absente de ta fiche' : ''}`;
  return `Langue principale : ${tag(il.primary)}.${il.secondary.length ? ` Aussi indexé : ${il.secondary.map(tag).join(', ')}.` : ' Aucune autre langue indexée.'}`;
}

export function LocaleFlags({ country, appLocales }: { country: string; appLocales?: Set<string> }) {
  const il = indexedLocalesFor(country);
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {il.all.map((l, i) => (
        <span key={l} className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium ${i === 0 ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'} ${appLocales && !appLocales.has(l) ? 'line-through opacity-60' : ''}`}
          title={`${localeLabel(l)}${i === 0 ? ' (langue principale)' : ' (indexée en plus)'}${appLocales && !appLocales.has(l) ? ' : absente de ta fiche' : ''}`}>
          {l}
        </span>
      ))}
    </span>
  );
}

export function CountryPicker({ selected, onChange, trackedCounts = {}, appLocales, multi = true }: {
  selected: string[];
  onChange: (next: string[]) => void;
  trackedCounts?: Record<string, number>;
  appLocales?: Set<string>;
  multi?: boolean;
}) {
  const [q, setQ] = useState('');
  const [openInfo, setOpenInfo] = useState<string | null>(null);
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const rows = useMemo(() => {
    const all = STOREFRONTS.map((c) => ({ code: c, name: countryName(c), tracked: trackedCounts[c] ?? 0 }));
    const f = q.trim() ? all.filter((r) => norm(r.name).includes(norm(q)) || r.code === q.trim().toLowerCase()) : all;
    const followed = f.filter((r) => r.tracked > 0).sort((a, b) => b.tracked - a.tracked || marketWeight(b.code) - marketWeight(a.code));
    const others = f.filter((r) => r.tracked === 0).sort((a, b) => marketWeight(b.code) - marketWeight(a.code) || a.name.localeCompare(b.name));
    return { followed, others };
  }, [q, trackedCounts]);

  const toggle = (c: string) => {
    if (!multi) { onChange([c]); return; }
    onChange(selected.includes(c) ? selected.filter((x) => x !== c) : [...selected, c]);
  };

  const Row = ({ code, name, tracked }: { code: string; name: string; tracked: number }) => {
    const on = selected.includes(code);
    return (
      <div className={`group flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 cursor-pointer transition-colors ${on ? 'bg-primary/5' : 'hover:bg-accent/50'}`} onClick={() => toggle(code)}>
        <span className={`flex h-4 w-4 items-center justify-center rounded border shrink-0 ${on ? 'bg-primary border-primary text-primary-foreground' : 'border-border'}`}>{on && <Check className="h-3 w-3" />}</span>
        <span className="text-base leading-none" aria-hidden>{flagEmoji(code)}</span>
        <span className="text-[13px] truncate flex-1 min-w-0">{name}</span>
        {tracked > 0 && <span className="text-[11px] text-muted-foreground tabular-nums shrink-0">{tracked} mot{tracked > 1 ? 's' : ''}</span>}
        <span className="text-[10px] text-muted-foreground shrink-0 hidden sm:inline">{indexedLocalesFor(code).all.length} langue{indexedLocalesFor(code).all.length > 1 ? 's' : ''}</span>
        <button type="button" onClick={(e) => { e.stopPropagation(); setOpenInfo(openInfo === code ? null : code); }}
          className="shrink-0 rounded p-0.5 text-muted-foreground/60 hover:text-foreground" title={indexedSummary(code, appLocales)} aria-label={`Langues indexées : ${name}`}>
          <Info className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  };

  return (
    <div className="rounded-xl border border-border/50 bg-card">
      <div className="p-3 border-b border-border/40">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un pays (175 vitrines)…"
            className="w-full h-9 pl-8 pr-3 rounded-lg border border-border/60 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20" />
        </div>
      </div>
      <div className="max-h-[380px] overflow-y-auto scrollbar-macos p-1.5">
        {rows.followed.length > 0 && (
          <>
            <p className="px-2.5 pt-1.5 pb-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Déjà suivis</p>
            {rows.followed.map((r) => <div key={r.code}><Row {...r} />{openInfo === r.code && <InfoLine code={r.code} appLocales={appLocales} />}</div>)}
          </>
        )}
        <p className="px-2.5 pt-2 pb-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{rows.followed.length ? 'Autres pays, par taille de marché' : 'Pays, par taille de marché'}</p>
        {rows.others.map((r) => <div key={r.code}><Row {...r} />{openInfo === r.code && <InfoLine code={r.code} appLocales={appLocales} />}</div>)}
        {rows.followed.length + rows.others.length === 0 && <p className="px-3 py-6 text-center text-xs text-muted-foreground">Aucun pays ne correspond.</p>}
      </div>
    </div>
  );
}

function InfoLine({ code, appLocales }: { code: string; appLocales?: Set<string> }) {
  return (
    <div className="mx-2.5 mb-1.5 rounded-lg bg-muted/50 px-2.5 py-2 text-[11px] text-muted-foreground leading-relaxed">
      <p>{indexedSummary(code, appLocales)}</p>
      <div className="mt-1.5"><LocaleFlags country={code} appLocales={appLocales} /></div>
    </div>
  );
}
