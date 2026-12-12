'use client';

// Formulaire de campagne. Copié de :
//  - Whop Content Rewards (nom vu par les créateurs, type Clipping / UGC, budget, « Reward rate » par
//    1 000 vues, « Minimum payout », « Maximum payout », « Flat fee bonus », plateformes, « Available
//    content », « Requirements ») ;
//  - Insense (« What should creators do? » pré-rempli, « Don'ts », une question de sélection) ;
//  - Billo (3 exemples de vidéos au plus, « Public » / « Invite-only ») ; Dub (acceptation automatique,
//    domaine du programme pour les liens) ; Content Rewards (fenêtre de gains de 30 jours).
import { useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Field } from '@/components/creators/shared';
import {
  money, num, videoEarning, viewsAtCap, PLATFORM_LABEL, type Campaign, type Example,
} from '@/lib/creators';
import { cn } from '@/lib/utils';

export type CampaignDraft = Omit<Campaign, 'id' | 'user_id' | 'app_id' | 'slug' | 'created_at' | 'updated_at'>;

const PLATFORMS = ['tiktok', 'instagram', 'youtube', 'x'];

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-border/50 bg-card p-5 space-y-4">
      <div>
        <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
        {description && <p className="text-[13px] text-muted-foreground mt-0.5">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function Choice<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { id: T; label: string; hint: string }[] }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          className={cn(
            'text-left rounded-lg border p-3 transition-colors',
            value === o.id ? 'border-primary bg-primary/[0.04]' : 'border-border/60 hover:border-border',
          )}
        >
          <span className="text-[13px] font-medium">{o.label}</span>
          <span className="block text-[12px] text-muted-foreground mt-0.5 leading-relaxed">{o.hint}</span>
        </button>
      ))}
    </div>
  );
}

const toNum = (s: string) => {
  const n = Number(String(s).replace(',', '.').replace(/\s/g, ''));
  return Number.isFinite(n) ? n : 0;
};

// Saisie de nombre « à la française » : le texte tapé reste tel quel (virgule, champ vide),
// seule la valeur lue remonte.
function NumInput({ value, onChange, allowEmpty, integer, placeholder }: {
  value: number | null; onChange: (n: number | null) => void; allowEmpty?: boolean; integer?: boolean; placeholder?: string;
}) {
  const [text, setText] = useState(value == null ? '' : String(value).replace('.', ','));
  return (
    <Input
      inputMode={integer ? 'numeric' : 'decimal'}
      value={text}
      placeholder={placeholder}
      onChange={(e) => {
        const t = e.target.value;
        setText(t);
        if (t.trim() === '' && allowEmpty) onChange(null);
        else onChange(integer ? Math.round(toNum(t)) : toNum(t));
      }}
    />
  );
}

export function CampaignForm({
  initial, appName, saving, error, submitLabel, onSubmit, onCancel,
}: {
  initial: CampaignDraft;
  appName: string;
  saving: boolean;
  error: string;
  submitLabel: { draft?: string; publish: string };
  onSubmit: (d: CampaignDraft, publish: boolean) => void;
  onCancel?: () => void;
}) {
  const [d, setD] = useState<CampaignDraft>(initial);
  const [rule, setRule] = useState('');
  const [check, setCheck] = useState('');
  const set = <K extends keyof CampaignDraft>(k: K, v: CampaignDraft[K]) => setD((p) => ({ ...p, [k]: v }));

  const capViews = viewsAtCap(d);
  const thresholdPay = videoEarning(d.min_views, d);
  const example = useMemo(() => {
    const v = Math.max(d.min_views, 60000);
    return { views: v, pay: videoEarning(v, d) };
  }, [d]);

  const validate = (publish: boolean): string => {
    if (!d.title.trim()) return 'Donne un nom à la campagne.';
    if (d.platforms.length === 0) return 'Choisis au moins une plateforme.';
    if (publish) {
      if (!(d.rate_per_1k > 0)) return 'Indique ce que tu paies pour 1 000 vues.';
      if (d.budget == null || !(d.budget > 0)) return 'Indique le budget total de la campagne (il protège ta trésorerie, comme chez Whop).';
      if (d.max_payout != null && d.budget != null && d.max_payout > d.budget) return 'Le plafond par vidéo dépasse le budget total.';
    }
    if (d.link_mode === 'domain' && !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(d.link_domain.trim().replace(/^https?:\/\//, '').replace(/\/+$/, ''))) {
      return 'Ton domaine doit ressembler à « visionbreak.app ».';
    }
    if (d.link_mode === 'appolyn' && d.link_destination === 'redeem' && !d.offer_code.trim()) {
      return 'Le lien « Utiliser un code » a besoin du code offert (section Accès).';
    }
    if (!/^[0-9]{0,15}$/.test(d.apple_pt.trim())) return 'Le jeton fournisseur Apple ne contient que des chiffres.';
    for (const e of d.examples) {
      if (e.url.trim() && !/^https?:\/\//.test(e.url.trim())) return 'Chaque exemple doit être un lien complet (https://…).';
    }
    return '';
  };

  const submit = (publish: boolean) => {
    const msg = validate(publish);
    setCheck(msg);
    if (msg) return;
    onSubmit({
      ...d,
      title: d.title.trim(),
      requirements: d.requirements.map((r) => r.trim()).filter(Boolean),
      examples: d.examples.filter((e) => e.url.trim()).map((e) => ({ url: e.url.trim(), note: (e.note ?? '').trim() })),
      link_domain: d.link_domain.trim().replace(/^https?:\/\//, '').replace(/\/+$/, ''),
      offer_code: d.offer_code.trim(),
      apple_pt: d.apple_pt.trim(),
    }, publish);
  };

  const setExample = (i: number, patch: Partial<Example>) => set('examples', d.examples.map((e, j) => (j === i ? { ...e, ...patch } : e)));

  return (
    <div className="space-y-4">
      <Section title="L'essentiel" description="Les créateurs voient le nom de la campagne et le nom de ton app.">
        <Field label="Nom de la campagne" hint={`${d.title.length} / 80. Tu peux y mettre ton tarif, par exemple « ${appName} : 1 € les 1 000 vues ».`}>
          <Input value={d.title} maxLength={80} onChange={(e) => set('title', e.target.value)} placeholder={`${appName} : montre ta pause en vidéo`} />
        </Field>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-1.5">
            <span className="text-[13px] font-medium">Type de contenu</span>
            <Choice
              value={d.content_type}
              onChange={(v) => set('content_type', v)}
              options={[
                { id: 'ugc', label: 'UGC', hint: 'Des vidéos originales où le créateur montre ton app.' },
                { id: 'clipping', label: 'Clipping', hint: 'Des extraits courts tirés de tes propres vidéos.' },
              ]}
            />
          </div>
          <div className="space-y-1.5">
            <span className="text-[13px] font-medium">Plateformes acceptées</span>
            <div className="flex flex-wrap gap-2">
              {PLATFORMS.map((p) => {
                const on = d.platforms.includes(p);
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => set('platforms', on ? d.platforms.filter((x) => x !== p) : [...d.platforms, p])}
                    className={cn('h-9 px-3 rounded-lg border text-[13px] transition-colors', on ? 'border-primary bg-primary/[0.06] text-foreground font-medium' : 'border-border/60 text-muted-foreground hover:text-foreground')}
                  >
                    {PLATFORM_LABEL[p]}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-muted-foreground/80">Le relevé automatique des vues ne marche que pour TikTok (compte connecté par le créateur).</p>
          </div>
        </div>
      </Section>

      <Section title="Brief" description="Tout ce qui compte doit être ici : une règle qui n'est pas dans le brief ne peut pas justifier un refus.">
        <Field label="Ce que les créateurs doivent faire" hint="Message, points forts, actions obligatoires : plus c'est précis, mieux c'est.">
          <Textarea value={d.brief} onChange={(e) => set('brief', e.target.value)} rows={10} className="font-normal text-[13px] leading-relaxed" />
        </Field>
        <Field label="À éviter (facultatif)" hint="Ce qu'une vidéo ne doit jamais montrer ni dire.">
          <Textarea value={d.donts} onChange={(e) => set('donts', e.target.value)} rows={3} className="text-[13px]" placeholder="Ne pas promettre de soigner la vue. Pas de musique protégée." />
        </Field>
        <div className="space-y-1.5">
          <span className="text-[13px] font-medium">Règles</span>
          <p className="text-[11px] text-muted-foreground/80">Affichées en évidence sur la page de la campagne : mention de l&apos;app, durée, format, contenu interdit…</p>
          {d.requirements.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {d.requirements.map((r, i) => (
                <span key={i} className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-2.5 py-1.5 text-[13px] max-w-full">
                  <span className="break-words min-w-0">{r}</span>
                  <button type="button" aria-label="Retirer la règle" onClick={() => set('requirements', d.requirements.filter((_, j) => j !== i))} className="text-muted-foreground hover:text-foreground shrink-0">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <Input
              value={rule}
              maxLength={140}
              onChange={(e) => setRule(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && rule.trim()) { e.preventDefault(); set('requirements', [...d.requirements, rule.trim()]); setRule(''); } }}
              placeholder={`Écris « ${appName} » dans la description`}
            />
            <Button type="button" variant="outline" disabled={!rule.trim()} onClick={() => { set('requirements', [...d.requirements, rule.trim()]); setRule(''); }}>
              Ajouter
            </Button>
          </div>
        </div>
        <div className="space-y-1.5">
          <span className="text-[13px] font-medium">Exemples de vidéos ({d.examples.length} / 3)</span>
          <p className="text-[11px] text-muted-foreground/80">Des vidéos qui marchent, à toi ou à d&apos;autres, que les créateurs peuvent ouvrir.</p>
          {d.examples.map((e, i) => (
            <div key={i} className="flex flex-col sm:flex-row gap-2">
              <Input value={e.url} onChange={(ev) => setExample(i, { url: ev.target.value })} placeholder="https://www.tiktok.com/@…/video/…" className="sm:flex-[2]" />
              <Input value={e.note ?? ''} onChange={(ev) => setExample(i, { note: ev.target.value })} placeholder="Pourquoi elle marche (facultatif)" className="sm:flex-[2]" maxLength={120} />
              <Button type="button" variant="ghost" size="sm" onClick={() => set('examples', d.examples.filter((_, j) => j !== i))} aria-label="Retirer l'exemple"><X className="h-4 w-4" /></Button>
            </div>
          ))}
          {d.examples.length < 3 && (
            <Button type="button" variant="outline" size="sm" onClick={() => set('examples', [...d.examples, { url: '', note: '' }])}>
              <Plus className="h-4 w-4 mr-1.5" />Ajouter un exemple
            </Button>
          )}
        </div>
        <Field label="Ressources (facultatif)" hint="Un lien de dossier partagé : charte, captures de l'app, rushs à couper. Tu peux le mettre à jour plus tard.">
          <Input value={d.assets_url} onChange={(e) => set('assets_url', e.target.value)} placeholder="https://drive.google.com/…" />
        </Field>
      </Section>

      <Section title="Rémunération aux vues" description="Les créateurs gagnent selon les vues de chaque vidéo validée. Appolyn calcule ce que tu dois ; tu paies toi-même.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Pour 1 000 vues (€)">
            <NumInput value={d.rate_per_1k} onChange={(n) => set('rate_per_1k', Math.max(0, n ?? 0))} />
          </Field>
          <Field label="À partir de (vues)" hint={`Sous ce seuil, une vidéo ne gagne rien. Au seuil : ${money(thresholdPay, d.currency)}.`}>
            <NumInput integer value={d.min_views} onChange={(n) => set('min_views', Math.max(0, n ?? 0))} />
          </Field>
          <Field label="Plafond par vidéo (€)" hint={capViews ? `Une vidéo arrête de gagner à ${num(capViews)} vues.` : 'Vide : pas de plafond par vidéo.'}>
            <NumInput allowEmpty value={d.max_payout} onChange={(n) => set('max_payout', n == null ? null : Math.max(0, n))} />
          </Field>
          <Field label="Bonus fixe par vidéo (€)" hint="Facultatif : ajouté à chaque vidéo validée qui passe le seuil.">
            <NumInput value={d.flat_fee} onChange={(n) => set('flat_fee', Math.max(0, n ?? 0))} />
          </Field>
          <Field label="Budget total (€)" hint="La campagne s'arrête quand il est consommé.">
            <NumInput allowEmpty value={d.budget} onChange={(n) => set('budget', n == null ? null : Math.max(0, n))} placeholder="1000" />
          </Field>
          <Field label="Date de fin (facultatif)" hint="Vide : jusqu'à épuisement du budget.">
            <Input type="date" value={d.end_date ?? ''} onChange={(e) => set('end_date', e.target.value || null)} />
          </Field>
          <Field label="Une vidéo gagne pendant (jours)" hint="Après ce délai depuis sa soumission, ses nouvelles vues ne comptent plus.">
            <NumInput integer value={d.view_window_days} onChange={(n) => set('view_window_days', Math.min(365, Math.max(1, n || 1)))} />
          </Field>
        </div>
        <div className="rounded-lg border border-primary/25 bg-primary/[0.04] p-4 text-[13px] leading-relaxed">
          Exemple : une vidéo validée à <strong className="font-medium">{num(example.views)} vues</strong> rapporte{' '}
          <strong className="font-medium">{money(example.pay, d.currency)}</strong> au créateur.
          {d.max_payout != null && <> Au-delà de {money(d.max_payout, d.currency)}, plus rien ne s&apos;ajoute.</>}
        </div>
      </Section>

      <Section title="Accès, comptes et liens de suivi">
        <div className="grid gap-4 lg:grid-cols-2">
          <Field label="Code offert pour l'app (facultatif)" hint="Le créateur accepté le voit dans son espace, avec un lien qui ouvre « Utiliser un code » sur l'App Store. Crée d'abord ce code dans App Store Connect (codes d'offre).">
            <Input value={d.offer_code} onChange={(e) => set('offer_code', e.target.value.toUpperCase().replace(/\s/g, ''))} placeholder="VISIONCREATEUR" maxLength={64} />
          </Field>
          <Field label="Question aux candidats (facultatif)" hint="Une seule question, à laquelle chaque candidat doit répondre.">
            <Input value={d.screening_question} onChange={(e) => set('screening_question', e.target.value)} maxLength={300} placeholder="Combien d'heures par jour passes-tu sur ton téléphone ?" />
          </Field>
        </div>
        <div className="flex items-start justify-between gap-4 rounded-lg border border-border/60 p-3">
          <div>
            <p className="text-[13px] font-medium">Un compte TikTok dédié par créateur</p>
            <p className="text-[12px] text-muted-foreground mt-0.5">Un même @ ne peut pas servir à deux créateurs, et chaque vidéo doit venir du compte déclaré.</p>
          </div>
          <Switch checked={d.dedicated_account} onCheckedChange={(v) => set('dedicated_account', v)} aria-label="Un compte TikTok dédié par créateur" />
        </div>
        <div className="space-y-1.5">
          <span className="text-[13px] font-medium">Qui peut rejoindre</span>
          <Choice
            value={d.auto_approve ? 'open' : 'apply'}
            onChange={(v) => set('auto_approve', v === 'open')}
            options={[
              { id: 'apply', label: 'Sur candidature', hint: 'Tu acceptes ou refuses chaque créateur. Conseillé.' },
              { id: 'open', label: 'Ouvert', hint: 'Toute personne qui rejoint est acceptée tout de suite.' },
            ]}
          />
        </div>
        <div className="space-y-1.5">
          <span className="text-[13px] font-medium">Lien de suivi de chaque créateur</span>
          <Choice
            value={d.link_mode}
            onChange={(v) => set('link_mode', v)}
            options={[
              { id: 'appolyn', label: 'Lien Appolyn', hint: 'appolyn.io/r/<campagne>/<code> : Appolyn compte les clics puis renvoie vers l\'App Store.' },
              { id: 'domain', label: 'Mon domaine', hint: 'visionbreak.app/<code> : ton site fait la redirection, Appolyn ne voit pas les clics.' },
            ]}
          />
          {d.link_mode === 'domain' && (
            <Input value={d.link_domain} onChange={(e) => set('link_domain', e.target.value)} placeholder="visionbreak.app" className="sm:max-w-sm" />
          )}
          <p className="text-[11px] text-muted-foreground/80">Chaque créateur reçoit un code de 4 chiffres tiré au hasard, qui sert aussi de jeton de campagne Apple (ct=c1234) pour lire ses téléchargements dans App Store Connect.</p>
        </div>
        {d.link_mode === 'appolyn' && (
          <div className="space-y-1.5">
            <span className="text-[13px] font-medium">Où mène le lien</span>
            <Choice
              value={d.link_destination}
              onChange={(v) => set('link_destination', v)}
              options={[
                { id: 'store', label: 'Fiche App Store', hint: 'Pour le public du créateur, avec le jeton de campagne du créateur.' },
                { id: 'redeem', label: '« Utiliser un code »', hint: 'L\'App Store ouvre directement le code offert ci-dessus.' },
              ]}
            />
            {d.link_destination === 'store' && (
              <Field label="Jeton fournisseur Apple (pt)" hint="Facultatif. Le nombre « pt= » d'un lien de campagne créé dans App Store Connect (Analytics, Sources, Liens de campagne) : avec lui, les téléchargements de chaque créateur apparaissent dans App Analytics." className="sm:max-w-sm pt-1">
                <Input inputMode="numeric" value={d.apple_pt} onChange={(e) => set('apple_pt', e.target.value.replace(/\D/g, ''))} placeholder="128882418" />
              </Field>
            )}
          </div>
        )}
      </Section>

      {(check || error) && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/5 p-3 text-[13px] text-rose-600">{check || error}</div>
      )}

      <div className="flex items-center justify-end gap-2 flex-wrap">
        {onCancel && <Button type="button" variant="ghost" onClick={onCancel} disabled={saving}>Annuler</Button>}
        {submitLabel.draft && <Button type="button" variant="outline" onClick={() => submit(false)} disabled={saving}>{submitLabel.draft}</Button>}
        <Button type="button" onClick={() => submit(true)} disabled={saving}>{saving ? 'Enregistrement…' : submitLabel.publish}</Button>
      </div>
    </div>
  );
}
