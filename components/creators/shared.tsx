'use client';

// Briques communes de l'espace créateurs (tableau de bord du développeur).
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Database, Handshake, Plus } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/shell';
import { Button } from '@/components/ui/button';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { getCache, setCache } from '@/lib/cache';
import { cn } from '@/lib/utils';
import {
  cdb, isMissingSchema, CREATOR_MIGRATION, CAMPAIGN_STATUS, type Campaign,
} from '@/lib/creators';

export function Pill({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap', className)}>
      {children}
    </span>
  );
}

// Migration pas encore appliquée : on le dit, sans planter et sans fausses données.
export function MissingSchema() {
  return (
    <EmptyState
      icon={Database}
      title="L'espace créateurs n'est pas encore installé"
      description={`Les tables des campagnes, des créateurs, des vidéos et des messages n'existent pas encore dans la base. Il faut appliquer la migration ${CREATOR_MIGRATION}, puis recharger cette page.`}
    />
  );
}

export function NoCampaign() {
  return (
    <EmptyState
      icon={Handshake}
      title="Aucune campagne pour cette app"
      description="Crée une campagne : un brief, ta rémunération aux vues et un lien d'invitation à envoyer à tes créateurs. Les candidatures, les vidéos et les messages arrivent ici."
      action={<Button asChild size="sm"><Link href="/app/creators/new"><Plus className="h-4 w-4 mr-1.5" />Créer une campagne</Link></Button>}
    />
  );
}

export type CampaignsState = {
  campaigns: Campaign[];
  loading: boolean;
  missing: boolean;
  error: string;
  reload: () => Promise<void>;
};

// Campagnes de l'app sélectionnée : cache d'abord (aucun écran vide), puis rafraîchissement.
export function useCampaigns(appId: string | undefined): CampaignsState {
  const key = `creators:campaigns:${appId ?? ''}`;
  const [campaigns, setCampaigns] = useState<Campaign[]>(() => getCache<Campaign[]>(key) ?? []);
  const [loading, setLoading] = useState(!getCache<Campaign[]>(key));
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    if (!appId) { setCampaigns([]); setLoading(false); return; }
    const { data, error: e } = await cdb.from('creator_campaigns').select('*').eq('app_id', appId).order('created_at', { ascending: false });
    if (e) {
      if (isMissingSchema(e)) setMissing(true); else setError(e.message);
      setLoading(false);
      return;
    }
    const rows = (data ?? []) as Campaign[];
    setCampaigns(rows); setCache(key, rows); setMissing(false); setError(''); setLoading(false);
  }, [appId, key]);

  useEffect(() => {
    const cached = getCache<Campaign[]>(key);
    setCampaigns(cached ?? []);
    setLoading(!cached);
    void reload();
  }, [key, reload]);

  return { campaigns, loading, missing, error, reload };
}

const PICK_KEY = 'appolyn.creators.campaign';

// Campagne choisie pour les onglets Créateurs, Vidéos, Messages et Paiements (mémorisée).
export function useSelectedCampaign(campaigns: Campaign[]): [Campaign | null, (id: string) => void] {
  const [id, setId] = useState('');
  useEffect(() => {
    if (campaigns.length === 0) return;
    let saved = '';
    try {
      const fromUrl = new URLSearchParams(window.location.search).get('c') ?? '';
      saved = fromUrl || localStorage.getItem(PICK_KEY) || '';
    } catch { /* navigation privée */ }
    setId((prev) => {
      if (prev && campaigns.some((c) => c.id === prev)) return prev;
      if (saved && campaigns.some((c) => c.id === saved)) return saved;
      return (campaigns.find((c) => c.status === 'active') ?? campaigns[0]).id;
    });
  }, [campaigns]);
  const choose = useCallback((next: string) => {
    setId(next);
    try { localStorage.setItem(PICK_KEY, next); } catch { /* ignore */ }
  }, []);
  return [campaigns.find((c) => c.id === id) ?? null, choose];
}

export function CampaignPicker({ campaigns, value, onChange }: { campaigns: Campaign[]; value: Campaign | null; onChange: (id: string) => void }) {
  return (
    <Select value={value?.id ?? ''} onValueChange={onChange}>
      <SelectTrigger className="h-9 w-full sm:w-[320px] text-[13px]" aria-label="Campagne">
        <SelectValue placeholder="Choisis une campagne" />
      </SelectTrigger>
      <SelectContent>
        {campaigns.map((c) => (
          <SelectItem key={c.id} value={c.id} className="text-[13px]">
            <span className="truncate">{c.title}</span>
            <span className="ml-2 text-muted-foreground">· {CAMPAIGN_STATUS[c.status].label}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

// Onglets à compteur de Whop (« Pending 1 », « Approved 0 ») et de Dub (Applications).
export function CountTabs<T extends string>({ tabs, value, onChange }: {
  tabs: { id: T; label: string; count?: number; icon?: React.ReactNode }[];
  value: T;
  onChange: (t: T) => void;
}) {
  return (
    <div className="flex items-center gap-1 border-b border-border/40 overflow-x-auto scrollbar-macos">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onChange(t.id)}
          className={cn(
            'px-3 h-9 inline-flex items-center gap-1.5 text-[13px] border-b-2 -mb-px whitespace-nowrap transition-colors',
            value === t.id ? 'border-primary text-foreground font-medium' : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          {t.icon}
          {t.label}
          {t.count != null && (
            <span className={cn('rounded-full px-1.5 text-[11px] tabular-nums', value === t.id ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground')}>
              {t.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn('block space-y-1.5', className)}>
      <span className="text-[13px] font-medium">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-muted-foreground/80 leading-relaxed">{hint}</span>}
    </label>
  );
}

// Initiales en pastille (avatar sans photo, comme la liste des membres de Discord).
export function Avatar({ name, owner, size = 32 }: { name: string; owner?: boolean; size?: number }) {
  const initials = name.replace(/^Équipe\s+/, '').split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase() || '?';
  return (
    <span
      className={cn('inline-flex items-center justify-center rounded-full shrink-0 font-semibold', owner ? 'bg-primary text-primary-foreground' : 'bg-accent text-foreground')}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
      aria-hidden
    >
      {initials}
    </span>
  );
}
