'use client';

import { useMemo, useState } from 'react';
import { Check, Copy, Link2, ExternalLink } from 'lucide-react';
import {
  CAMPAIGN_CHANNELS, CAMPAIGN_TOKEN_MAX, appStoreIdFromUrl, attributionCoverage,
  buildCampaignLink, sanitizeToken, type AttributionClient,
} from '@/lib/campaign-links';

// Carte « D'où viennent tes utilisateurs ? » : couverture d'attribution réelle
// (Apple Search Ads + source déclarée dans l'app) et liens de campagne App Store
// à coller dans chaque bio / post. Les installs de ces liens se lisent dans
// App Store Connect > Analytics > Sources ; Appolyn ne les reçoit pas tout seul.
export function AcquisitionCard({ storeUrl, clients }: { storeUrl: string | null | undefined; clients: AttributionClient[] }) {
  const [copied, setCopied] = useState<string | null>(null);
  const [provider, setProvider] = useState('');
  const [custom, setCustom] = useState('');
  const cov = useMemo(() => attributionCoverage(clients), [clients]);
  const hasId = !!appStoreIdFromUrl(storeUrl);

  const copy = async (text: string, id: string) => {
    try { await navigator.clipboard.writeText(text); } catch { /* presse-papiers indisponible */ }
    setCopied(id); setTimeout(() => setCopied((c) => (c === id ? null : c)), 1500);
  };

  const rows = [
    ...CAMPAIGN_CHANNELS.map((c) => ({ id: c.id, label: c.label, link: buildCampaignLink(storeUrl, c.token, provider) })),
    ...(sanitizeToken(custom) ? [{ id: 'custom', label: sanitizeToken(custom), link: buildCampaignLink(storeUrl, custom, provider) }] : []),
  ];
  const swift = 'Appolyn.setSource("TikTok") // le choix de ton utilisateur à la question « Comment as-tu connu l\'app ? »';

  return (
    <div className="mb-6 bg-card border border-border/40 rounded-xl p-4 md:p-5">
      <h2 className="text-sm font-medium inline-flex items-center gap-2"><Link2 className="h-4 w-4 text-muted-foreground" /> D&apos;où viennent tes utilisateurs ?</h2>

      {cov.total === 0 ? (
        <p className="text-xs text-muted-foreground mt-2">Pas encore d&apos;utilisateur : connecte le SDK pour voir ici la part de tes installs dont on connaît la source.</p>
      ) : (
        <div className="mt-3">
          <div className="flex items-center justify-between text-xs mb-1">
            <span><span className="font-medium tabular-nums">{cov.knownPct}%</span> de tes {cov.total} utilisateurs ont une source connue</span>
            <span className="text-muted-foreground tabular-nums">{cov.asa} Apple Search Ads · {cov.declared} déclarée(s) · {cov.unknown} sans signal</span>
          </div>
          <div className="h-1.5 rounded-full bg-accent overflow-hidden"><div className="h-full rounded-full bg-foreground/70" style={{ width: `${Math.max(cov.knownPct, cov.known ? 2 : 0)}%` }} /></div>
          {cov.unknown > 0 && cov.knownPct < 50 && (
            <p className="text-[11px] text-muted-foreground mt-2">« Sans signal » est compté en Organique par défaut : ce n&apos;est pas forcément vrai. Le plus fiable : demande-le à l&apos;utilisateur dans ton onboarding, puis envoie sa réponse.</p>
          )}
        </div>
      )}

      <div className="mt-4 rounded-lg border border-border/40 bg-accent/30 p-3">
        <p className="text-xs font-medium mb-1">Source déclarée par l&apos;utilisateur (la plus fiable)</p>
        <div className="flex items-start gap-2">
          <code className="text-[11px] flex-1 min-w-0 break-words">{swift}</code>
          <button onClick={() => copy(swift, 'swift')} title="Copier" className="shrink-0 p-1.5 rounded-md hover:bg-accent">
            {copied === 'swift' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      <div className="mt-4">
        <p className="text-xs font-medium">Liens de campagne App Store</p>
        <p className="text-[11px] text-muted-foreground mt-0.5">Un lien par canal à mettre dans ta bio, tes posts ou ta newsletter. Apple compte les vues et les installs par campagne dans App Store Connect › Analytics › Sources ; ça ne remonte pas dans Appolyn.</p>
        {!hasId ? (
          <p className="text-xs text-muted-foreground mt-3 rounded-lg border border-dashed border-border/60 p-3">Aucune adresse App Store enregistrée pour cette app (du type apps.apple.com/…/id123456789) : dès qu&apos;elle y sera, les liens apparaîtront ici.</p>
        ) : (
          <>
            <div className="flex flex-col sm:flex-row gap-2 mt-3">
              <input value={provider} onChange={(e) => setProvider(e.target.value)} inputMode="numeric" placeholder="Jeton fournisseur (pt), optionnel"
                className="h-9 flex-1 rounded-lg border border-border/60 bg-background px-3 text-xs" aria-label="Jeton fournisseur" />
              <input value={custom} onChange={(e) => setCustom(e.target.value)} maxLength={60} placeholder={`Autre campagne (${CAMPAIGN_TOKEN_MAX} car. max)`}
                className="h-9 flex-1 rounded-lg border border-border/60 bg-background px-3 text-xs" aria-label="Autre campagne" />
            </div>
            <ul className="mt-3 divide-y divide-border/40">
              {rows.map((r) => (
                <li key={r.id} className="flex items-center gap-2 py-2">
                  <span className="text-xs font-medium w-28 shrink-0 truncate">{r.label}</span>
                  <code className="text-[10px] text-muted-foreground flex-1 min-w-0 truncate" title={r.link ?? ''}>{r.link}</code>
                  <button disabled={!r.link} onClick={() => r.link && copy(r.link, r.id)} className="shrink-0 inline-flex items-center gap-1 text-xs px-2 h-8 rounded-md border border-border/60 hover:bg-accent disabled:opacity-40">
                    {copied === r.id ? <><Check className="h-3.5 w-3.5 text-emerald-500" /> Copié</> : <><Copy className="h-3.5 w-3.5" /> Copier</>}
                  </button>
                </li>
              ))}
            </ul>
            <p className="text-[11px] text-muted-foreground mt-2 inline-flex items-center gap-1">
              Le jeton fournisseur se trouve dans App Store Connect › Analytics › Liens de campagne. <ExternalLink className="h-3 w-3" />
            </p>
          </>
        )}
      </div>
    </div>
  );
}
