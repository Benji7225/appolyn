'use client';

// Nouvelle campagne : le formulaire « Content reward setup » de Whop, en page plutôt qu'en
// fenêtre (le brief est long), avec les réglages par défaut du vrai modèle de Benjamin.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useDashboard } from '@/lib/app-context';
import { clearCache } from '@/lib/cache';
import { cdb, defaultCampaign, isMissingSchema, makeSlug } from '@/lib/creators';
import { CampaignForm, type CampaignDraft } from '@/components/creators/campaign-form';
import { MissingSchema } from '@/components/creators/shared';
import { SkeletonBlock } from '@/components/dashboard/shell';

export default function NewCampaignPage() {
  const router = useRouter();
  const { selectedApp, loadingApps } = useDashboard();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    cdb.from('creator_campaigns').select('id').limit(1).then(({ error: e }: { error: { code?: string; message?: string } | null }) => {
      if (isMissingSchema(e)) setMissing(true);
    });
  }, []);

  const create = async (d: CampaignDraft, publish: boolean) => {
    if (!selectedApp) return;
    setSaving(true); setError('');
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSaving(false); setError('Session expirée : reconnecte-toi.'); return; }
    let lastErr = '';
    for (let i = 0; i < 3; i++) {
      const { data, error: e } = await cdb.from('creator_campaigns')
        .insert({ ...d, status: publish ? 'active' : 'draft', user_id: user.id, app_id: selectedApp.id, slug: makeSlug(d.title) })
        .select('id').single();
      if (!e && data) {
        clearCache('creators:');
        router.push(`/app/creators/campaigns/${data.id}${publish ? '?publiee=1' : ''}`);
        return;
      }
      if (isMissingSchema(e)) { setMissing(true); break; }
      lastErr = e?.message ?? 'Enregistrement impossible.';
      if (!/duplicate key|unique/i.test(lastErr)) break; // identifiant déjà pris : on retire au sort
    }
    setError(lastErr);
    setSaving(false);
  };

  if (missing) return <MissingSchema />;
  if (loadingApps) return <SkeletonBlock rows={6} />;
  if (!selectedApp) return null;

  return (
    <div className="space-y-4">
      <Link href="/app/creators" className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" />Toutes les campagnes
      </Link>
      <div>
        <h2 className="text-lg font-semibold tracking-tight">Nouvelle campagne pour {selectedApp.name}</h2>
        <p className="text-[13px] text-muted-foreground mt-0.5">Les valeurs proposées sont celles d&apos;une vraie campagne : 1 € les 1 000 vues dès 10 000 vues, 300 € au plus par vidéo, un compte TikTok par créateur.</p>
      </div>
      <CampaignForm
        initial={defaultCampaign()}
        appName={selectedApp.name}
        saving={saving}
        error={error}
        submitLabel={{ draft: 'Enregistrer le brouillon', publish: 'Publier la campagne' }}
        onSubmit={create}
        onCancel={() => router.push('/app/creators')}
      />
    </div>
  );
}
