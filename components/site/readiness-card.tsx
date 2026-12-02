'use client';

import { useState } from 'react';
import { Copy, Check, CheckCircle2, AlertTriangle, Info, ExternalLink } from 'lucide-react';
import { computeReadiness, type ReadinessRow } from '@/lib/site-readiness';

// Carte « Prêt pour l'App Store » : les 3 adresses à coller dans App Store Connect et ce qui
// risquerait de faire refuser la version (page de support ou de confidentialité manquante).
export function ReadinessCard({ row, accountEmail }: { row: ReadinessRow; accountEmail?: string }) {
  const r = computeReadiness(row, accountEmail);
  const [copied, setCopied] = useState('');
  const hasDomain = !!row.overrides?.domain?.trim();

  const copy = (id: string, text: string) => {
    try { navigator.clipboard?.writeText(text); } catch { /* ignore */ }
    setCopied(id);
    setTimeout(() => setCopied(''), 1500);
  };

  const ready = r.blocking === 0;

  return (
    <div className="rounded-xl border border-border/50 bg-card p-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h3 className="text-sm font-medium inline-flex items-center gap-2">
            {ready ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : <AlertTriangle className="h-4 w-4 text-amber-500" />}
            Prêt pour l&apos;App Store
          </h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-xl">
            {ready
              ? 'Tes pages de support et de confidentialité sont en ligne. Colle ces adresses dans App Store Connect (fiche de la version, champs ci-dessous).'
              : `${r.blocking} point${r.blocking > 1 ? 's' : ''} à corriger avant de coller ces adresses dans App Store Connect : Apple demande une URL de support et une politique de confidentialité qui répondent.`}
          </p>
        </div>
        <span className={`text-[11px] font-medium rounded-full px-2 py-0.5 ${ready ? 'bg-emerald-500/15 text-emerald-600' : 'bg-amber-500/15 text-amber-600'}`}>
          {ready ? (r.advice ? `OK · ${r.advice} conseil${r.advice > 1 ? 's' : ''}` : 'Tout est bon') : `${r.blocking} à corriger`}
        </span>
      </div>

      <div className="mt-4 space-y-2">
        {r.urls.map((u) => (
          <div key={u.id} className="flex items-center gap-2 rounded-lg border border-border/40 px-3 py-2">
            <div className="min-w-0 flex-1">
              <div className="text-[11px] text-muted-foreground">
                App Store Connect › {u.ascField}{u.required ? '' : ' (facultatif)'}
              </div>
              <div className={`text-xs truncate ${u.usable ? '' : 'text-muted-foreground line-through'}`} title={u.url}>{u.url}</div>
            </div>
            <button onClick={() => copy(u.id, u.url)} disabled={!u.usable}
              className="inline-flex items-center gap-1.5 text-xs rounded-md border border-border/60 px-2 py-1 hover:bg-accent transition-colors disabled:opacity-40 shrink-0">
              {copied === u.id ? <><Check className="h-3.5 w-3.5 text-emerald-500" /> Copié</> : <><Copy className="h-3.5 w-3.5" /> Copier</>}
            </button>
            {u.usable && (
              <a href={u.url} target="_blank" rel="noreferrer" aria-label={`Ouvrir ${u.label}`}
                className="inline-flex items-center rounded-md border border-border/60 p-1.5 hover:bg-accent transition-colors shrink-0">
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        ))}
      </div>
      {hasDomain && (
        <p className="text-[11px] text-muted-foreground mt-2">
          Ces adresses utilisent ton domaine {row.overrides?.domain?.trim()}. Vérifie qu&apos;il est validé dans « Personnaliser » : tant qu&apos;il ne répond pas, Apple ne verra rien.
        </p>
      )}

      <ul className="mt-4 space-y-2">
        {r.checks.map((c) => (
          <li key={c.id} className="flex items-start gap-2 text-xs">
            {c.ok ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 mt-0.5 shrink-0" />
              : c.required ? <AlertTriangle className="h-3.5 w-3.5 text-amber-500 mt-0.5 shrink-0" />
              : <Info className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />}
            <div className="min-w-0">
              <span className="font-medium">{c.label}</span>
              <span className="text-muted-foreground"> · {c.detail}</span>
              {!c.ok && c.fixHref && <> <a href={c.fixHref} className="text-primary hover:underline">Corriger →</a></>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
