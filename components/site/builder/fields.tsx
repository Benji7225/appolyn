'use client';

// Briques du panneau d'édition du builder de site. Chaque champ texte montre d'où
// vient sa valeur (« Depuis l'App Store » tant que le dev n'y a pas touché, comme
// Storepage qui préremplit tout depuis la fiche) et permet d'y revenir en un clic.

import { useRef, useState, type ReactNode } from 'react';
import { supabase } from '@/lib/supabase';
import { RefreshCw, Upload, X, Store, RotateCcw } from 'lucide-react';

export function FieldText({
  id, label, value, auto, onChange, max, textarea, rows = 3, placeholder, hint, autoLabel = 'Depuis l\'App Store',
}: {
  id?: string; label: string; value: string | undefined; auto?: string; onChange: (v: string | undefined) => void;
  max?: number; textarea?: boolean; rows?: number; placeholder?: string; hint?: ReactNode; autoLabel?: string;
}) {
  const own = value !== undefined;
  const shown = own ? value : (auto ?? '');
  const len = shown.length;
  const over = max != null && len > max;
  const cls = 'mt-1.5 w-full text-[13px] bg-background border border-input rounded-lg px-3 focus:outline-none focus:ring-1 focus:ring-ring';
  return (
    <label className="block" htmlFor={id}>
      <span className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-foreground/80">{label}</span>
        <span className="flex shrink-0 items-center gap-2">
          {!own && auto ? (
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-sky-500/10 px-2 py-0.5 text-[10px] font-medium text-sky-700 dark:text-sky-300"><Store className="h-3 w-3" />{autoLabel}</span>
          ) : own && auto !== undefined ? (
            <button type="button" onClick={(e) => { e.preventDefault(); onChange(undefined); }} className="inline-flex items-center gap-1 text-[10px] font-medium text-muted-foreground hover:text-foreground">
              <RotateCcw className="h-3 w-3" />Revenir à l&apos;App Store
            </button>
          ) : null}
          {max != null && <span className={`text-[10px] tabular-nums ${over ? 'text-amber-600 font-semibold' : 'text-muted-foreground'}`}>{len}/{max}</span>}
        </span>
      </span>
      {textarea ? (
        <textarea id={id} value={shown} rows={rows} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={`${cls} py-2 resize-y leading-relaxed ${own ? '' : 'text-foreground/70'}`} />
      ) : (
        <input id={id} value={shown} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={`${cls} h-9 ${own ? '' : 'text-foreground/70'}`} />
      )}
      {over && <span className="mt-1 block text-[11px] text-amber-700">Au-delà de {max} caractères, le texte passe sur trop de lignes.</span>}
      {hint && <span className="mt-1 block text-[11px] leading-snug text-muted-foreground">{hint}</span>}
    </label>
  );
}

export function PlainInput({ value, onChange, placeholder, className = '' }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <input value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)}
      className={`w-full text-[13px] bg-background border border-input rounded-lg px-3 h-9 focus:outline-none focus:ring-1 focus:ring-ring ${className}`} />
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${checked ? 'bg-emerald-500' : 'bg-muted-foreground/30'}`}>
      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${checked ? 'left-[18px]' : 'left-0.5'}`} />
    </button>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: ReactNode }[]; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5">
      {options.map((o) => (
        <button key={o.id} type="button" onClick={() => onChange(o.id)}
          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 h-7 text-xs font-medium transition-colors ${value === o.id ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

// Upload direct vers Supabase Storage (bucket public content-media, même mécanisme
// que le cockpit de contenu) ou collage d'une URL.
export function ImageInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const upload = async (file: File) => {
    if (!file.type.startsWith('image/')) { setErr('Choisis un fichier image.'); return; }
    if (file.size > 8 * 1024 * 1024) { setErr('Image trop lourde (8 Mo maximum).'); return; }
    setUploading(true); setErr('');
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Session expirée.');
      const ext = (file.name.split('.').pop() || 'png').toLowerCase();
      const path = `${user.id}/site/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from('content-media').upload(path, file, { cacheControl: '3600', upsert: false });
      if (error) throw error;
      const { data: pub } = supabase.storage.from('content-media').getPublicUrl(path);
      onChange(pub.publicUrl);
    } catch (e) { setErr(e instanceof Error ? e.message : 'Échec de l\'envoi.'); }
    setUploading(false);
  };

  return (
    <div>
      <div className="flex items-start gap-3">
        {value?.trim() && (
          <div className="relative shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={value} alt="Aperçu" className="h-16 w-16 rounded-lg border border-border/40 object-cover" />
            <button type="button" onClick={() => onChange('')} title="Retirer" className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full border border-border bg-background text-muted-foreground shadow-sm hover:text-destructive">
              <X className="h-3 w-3" />
            </button>
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <input ref={inputRef} type="file" accept="image/*" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.currentTarget.value = ''; }} />
          <button type="button" onClick={() => inputRef.current?.click()} disabled={uploading}
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-border px-3 text-xs hover:bg-accent disabled:opacity-50">
            {uploading ? <><RefreshCw className="h-3.5 w-3.5 animate-spin" /> Envoi…</> : <><Upload className="h-3.5 w-3.5" /> {value?.trim() ? 'Remplacer' : 'Téléverser une image'}</>}
          </button>
          <input value={value} onChange={(e) => onChange(e.target.value)} placeholder="ou colle l'URL d'une image"
            className="h-8 w-full rounded-lg border border-input bg-background px-3 text-xs focus:outline-none focus:ring-1 focus:ring-ring" />
        </div>
      </div>
      {err && <p className="mt-1.5 text-[11px] text-destructive">{err}</p>}
    </div>
  );
}
