'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, CircleAlert, Instagram, Facebook, Check } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/dashboard/shell';

// Finalise une connexion sociale. Le retour OAuth nous a passé, dans le fragment de
// l'URL, un « dépôt » signé contenant les jetons DÉJÀ CHIFFRÉS. On le décode (aucun
// secret ici, on ne déchiffre jamais) et on écrit la ligne sous les RLS de l'utilisateur.
//
// 12/12 :
// - Meta : on ne prend plus la première Page venue. Toutes les Pages et leurs comptes
//   Instagram sont listés, l'utilisateur coche ceux à connecter (Metricool, article « Le
//   compte connecté n'est pas le bon » ; Buffer liste les Pages après la connexion).
// - Plusieurs comptes par réseau : un compte = (réseau, identifiant chez le réseau).
//   Tant que la migration du 12/12 n'est pas appliquée, la base n'en garde qu'un par
//   réseau : on le dit au lieu de faire semblant.

type Item = {
  p: string; name?: string; ext?: string;
  at?: string; rt?: string; exp_token?: string | null; scopes?: string;
  meta?: Record<string, unknown>;
};
type Deposit = { v?: number; u: string; p: string; choose?: boolean; items?: Item[] } & Item;

function decodeDeposit(d: string): Deposit | null {
  try {
    const body = d.split('.')[0].replace(/-/g, '+').replace(/_/g, '/');
    const json = new TextDecoder().decode(Uint8Array.from(atob(body), (c) => c.charCodeAt(0)));
    return JSON.parse(json) as Deposit;
  } catch {
    return null;
  }
}

type SaveOutcome = { saved: number; replacedSingle: boolean; error: string | null };

// Écrit un compte sans dépendre des colonnes ajoutées par la migration du 12/12 :
// 1. met à jour le même compte (réseau + identifiant) s'il existe ;
// 2. sinon l'insère ;
// 3. si la base refuse (contrainte « un compte par réseau », avant migration), remplace
//    l'unique compte du réseau, comme avant.
async function saveAccount(userId: string, it: Item): Promise<'updated' | 'inserted' | 'replaced'> {
  const payload = {
    account_name: it.name ?? '',
    access_token: it.at ?? '',
    refresh_token: it.rt ?? '',
    token_expires_at: it.exp_token ?? null,
    scopes: it.scopes ?? '',
    meta: (it.meta ?? {}) as never,
    status: 'connected',
    updated_at: new Date().toISOString(),
  };
  const ext = it.ext ?? '';
  const upd = await supabase.from('social_accounts').update(payload)
    .eq('user_id', userId).eq('platform', it.p).eq('external_id', ext).select('id');
  if (upd.error) throw new Error(upd.error.message);
  if ((upd.data ?? []).length > 0) return 'updated';

  const ins = await supabase.from('social_accounts').insert({ ...payload, user_id: userId, platform: it.p, external_id: ext });
  if (!ins.error) return 'inserted';
  if (ins.error.code !== '23505') throw new Error(ins.error.message);

  const rep = await supabase.from('social_accounts').update({ ...payload, external_id: ext })
    .eq('user_id', userId).eq('platform', it.p);
  if (rep.error) throw new Error(rep.error.message);
  return 'replaced';
}

async function saveAll(userId: string, items: Item[]): Promise<SaveOutcome> {
  let saved = 0;
  let replacedSingle = false;
  try {
    for (const it of items) {
      const r = await saveAccount(userId, it);
      saved++;
      if (r === 'replaced' && saved > 1) replacedSingle = true;
    }
    return { saved, replacedSingle, error: null };
  } catch (e) {
    return { saved, replacedSingle, error: e instanceof Error ? e.message : 'Enregistrement impossible.' };
  }
}

type Choice = { facebook: boolean; instagram: boolean };

export default function SocialConnectedPage() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [deposit, setDeposit] = useState<Deposit | null>(null);
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  const finish = (p: string, n: number, single: boolean) => {
    window.history.replaceState(null, '', '/app/social/connected');
    const q = new URLSearchParams({ connected: p, n: String(n) });
    if (single) q.set('single', '1');
    router.replace(`/app/marketing/organic/accounts?${q.toString()}`);
  };

  useEffect(() => {
    (async () => {
      const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const d = params.get('d');
      const payload = d ? decodeDeposit(d) : null;
      if (!payload) { setError('Lien de connexion invalide.'); return; }

      const { data: { user } } = await supabase.auth.getUser();
      if (!user || user.id !== payload.u) { setError('Session invalide. Reconnecte-toi puis réessaie.'); return; }

      // Ancien format (un seul compte à plat) : encore produit par un onglet ouvert avant la mise à jour.
      const items: Item[] = payload.items ?? [{ p: payload.p, name: payload.name, ext: payload.ext, at: payload.at, rt: payload.rt, exp_token: payload.exp_token, scopes: payload.scopes, meta: payload.meta }];

      if (payload.choose) {
        // Meta : on attend le choix de l'utilisateur. Par défaut, rien n'est coché.
        const init: Record<string, Choice> = {};
        for (const it of items) init[it.ext ?? ''] = { facebook: false, instagram: false };
        setChoices(init);
        setDeposit({ ...payload, items });
        return;
      }

      const res = await saveAll(user.id, items);
      if (res.error) { setError('Enregistrement impossible : ' + res.error); return; }
      finish(payload.p, res.saved, res.replacedSingle);
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const confirmChoice = async () => {
    if (!deposit?.items) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setError('Session expirée.'); return; }
    const picked = deposit.items
      .map((it) => ({ it, c: choices[it.ext ?? ''] }))
      .filter(({ c }) => c && (c.facebook || c.instagram))
      .map(({ it, c }) => ({ ...it, meta: { ...(it.meta ?? {}), connect_facebook: c.facebook, connect_instagram: c.instagram } }));
    if (picked.length === 0) { setNotice('Coche au moins une Page ou un compte Instagram.'); return; }
    setSaving(true);
    const res = await saveAll(user.id, picked);
    setSaving(false);
    if (res.error) { setError('Enregistrement impossible : ' + res.error); return; }
    finish('meta', res.saved, res.replacedSingle);
  };

  if (error) {
    return (
      <div className="p-4 md:p-8 flex items-center gap-2 text-sm text-muted-foreground">
        <CircleAlert className="h-4 w-4 text-destructive" /> {error}
      </div>
    );
  }

  if (deposit?.choose && deposit.items) {
    const count = Object.values(choices).reduce((s, c) => s + (c.facebook ? 1 : 0) + (c.instagram ? 1 : 0), 0);
    return (
      <div className="p-4 md:p-8">
        <PageHeader
          title="Choisis tes comptes Meta"
          description="Coche les Pages Facebook et les comptes Instagram à connecter. Chaque compte coché aura sa propre carte, ses statistiques et ses publications."
        />
        <div className="rounded-xl border border-border/50 bg-card card-pop divide-y divide-border/50">
          {deposit.items.map((it) => {
            const m = (it.meta ?? {}) as Record<string, string | number | null>;
            const c = choices[it.ext ?? ''] ?? { facebook: false, instagram: false };
            const set = (patch: Partial<Choice>) => setChoices((s) => ({ ...s, [it.ext ?? '']: { ...c, ...patch } }));
            return (
              <div key={it.ext} className="p-4 grid gap-3 md:grid-cols-2">
                <AccountToggle
                  checked={c.facebook}
                  onChange={(v) => set({ facebook: v })}
                  icon={<Facebook className="h-4 w-4 text-[#1877F2]" />}
                  avatar={String(m.page_avatar_url ?? '')}
                  title={String(m.page_name ?? it.name ?? 'Page')}
                  sub={`Page Facebook${typeof m.page_followers === 'number' ? ` · ${m.page_followers.toLocaleString('fr-FR')} abonnés` : ''}`}
                />
                {m.ig_user_id ? (
                  <AccountToggle
                    checked={c.instagram}
                    onChange={(v) => set({ instagram: v })}
                    icon={<Instagram className="h-4 w-4 text-[#E1306C]" />}
                    avatar={String(m.ig_avatar_url ?? '')}
                    title={`@${String(m.ig_username ?? '')}`}
                    sub={`Instagram lié à cette Page${typeof m.ig_followers === 'number' ? ` · ${m.ig_followers.toLocaleString('fr-FR')} abonnés` : ''}`}
                  />
                ) : (
                  <p className="text-[12px] text-muted-foreground self-center">
                    Aucun compte Instagram professionnel lié à cette Page.
                  </p>
                )}
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-3 mt-4 flex-wrap">
          <Button onClick={confirmChoice} disabled={saving || count === 0}>
            {saving ? <><Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> Enregistrement</> : `Connecter ${count} compte${count > 1 ? 's' : ''}`}
          </Button>
          <Button variant="outline" onClick={() => router.replace('/app/marketing/organic/accounts')}>Annuler</Button>
          {notice && <span className="text-[12px] text-amber-600">{notice}</span>}
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 flex items-center gap-2 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" /> Finalisation de la connexion
    </div>
  );
}

function AccountToggle({ checked, onChange, icon, avatar, title, sub }: {
  checked: boolean; onChange: (v: boolean) => void; icon: React.ReactNode; avatar: string; title: string; sub: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-colors ${checked ? 'border-primary/50 bg-primary/5' : 'border-border hover:bg-accent'}`}
    >
      <span className={`h-5 w-5 rounded-md border flex items-center justify-center shrink-0 ${checked ? 'bg-primary border-primary text-primary-foreground' : 'border-border'}`}>
        {checked && <Check className="h-3.5 w-3.5" />}
      </span>
      {avatar ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={avatar} alt="" className="h-9 w-9 rounded-full object-cover shrink-0" />
      ) : (
        <span className="h-9 w-9 rounded-full bg-muted flex items-center justify-center shrink-0">{icon}</span>
      )}
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 text-sm font-medium truncate">{icon}{title}</span>
        <span className="block text-[12px] text-muted-foreground truncate">{sub}</span>
      </span>
    </button>
  );
}
