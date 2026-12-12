'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useDashboard } from '@/lib/app-context';
import { EmptyState, SkeletonBlock } from '@/components/dashboard/shell';
import { PAGE_DEFS, effectivePage, type SitePages } from '@/lib/site-pages';
import { EMPTY_LEGAL, LEGAL_CHOICES, APPLE_STD_EULA, appAdsIssues, type SiteLegal } from '@/lib/site-legal';
import { Globe, RefreshCw, Check, ExternalLink, ShieldCheck, FileText, Wand2 } from 'lucide-react';

const db = supabase as unknown as { from: (t: string) => any };

type Row = { slug: string; pages: SitePages | null; content: { title?: string; sellerName?: string; description?: string } | null; overrides: { contactEmail?: string; legal?: SiteLegal; appAds?: string } | null };
type Editable = Record<string, { active: boolean; title: string; body: string; auto: boolean }>;

// Pages dont le texte peut suivre le questionnaire (Storepage, Storestand, AppLander).
const GENERATED = new Set(['privacy', 'terms', 'delete-account']);

// Pages annexes du site (FAQ, contact, légales…) : préfaites + éditables, activables
// une par une, PERSISTÉES (pas de régénération auto). Servies sur le site public.
export default function SitePagesEditor() {
  const { selectedApp } = useDashboard();
  const [row, setRow] = useState<Row | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [state, setState] = useState<Editable>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [legal, setLegal] = useState<SiteLegal>(EMPTY_LEGAL);
  const [legalOn, setLegalOn] = useState(false);
  const [appAds, setAppAds] = useState('');
  const [ctxBase, setCtxBase] = useState<{ name: string; seller?: string; email?: string; description?: string }>({ name: 'ton app' });

  const load = useCallback(async () => {
    setLoaded(false); setRow(null);
    if (!selectedApp?.id) { setLoaded(true); return; }
    const { data } = await db.from('published_sites').select('slug, pages, content, overrides').eq('app_id', selectedApp.id).maybeSingle();
    if (data) {
      setRow(data as Row);
      const { data: { user } } = await supabase.auth.getUser();
      const email = (data.overrides?.contactEmail as string | undefined) || user?.email || undefined;
      const ctx = { name: (data.content?.title as string) || selectedApp.name || 'ton app', seller: data.content?.sellerName as string | undefined, description: data.content?.description as string | undefined, email };
      const lg = (data.overrides?.legal as SiteLegal | undefined) ?? null;
      setLegal({ ...EMPTY_LEGAL, ...(lg ?? {}) }); setLegalOn(!!lg);
      setAppAds((data.overrides?.appAds as string | undefined) ?? '');
      setCtxBase(ctx);
      const init: Editable = {};
      for (const def of PAGE_DEFS) {
        const saved = (data.pages as SitePages | null)?.[def.key];
        const eff = effectivePage(def.key, data.pages as SitePages | null, { ...ctx, legal: lg })!;
        init[def.key] = { active: eff.active, title: eff.title, body: eff.body, auto: !!lg && GENERATED.has(def.key) && saved?.auto !== false };
      }
      setState(init);
    }
    setLoaded(true);
  }, [selectedApp?.id, selectedApp?.name]);
  useEffect(() => { load(); }, [load]);

  const save = async () => {
    if (!selectedApp?.id || !row) return;
    setSaving(true); setSaved(false);
    const pages: SitePages = {};
    for (const [k, v] of Object.entries(state)) {
      pages[k] = GENERATED.has(k) && legalOn ? { active: v.active, title: v.title, body: v.auto ? '' : v.body, auto: v.auto } : { active: v.active, title: v.title, body: v.body };
    }
    const { data: cur } = await db.from('published_sites').select('overrides').eq('app_id', selectedApp.id).maybeSingle();
    const ov = { ...((cur?.overrides as Record<string, unknown> | null) ?? {}) };
    if (legalOn) ov.legal = legal; else delete ov.legal;
    if (appAds.trim()) ov.appAds = appAds; else delete ov.appAds;
    const { error } = await db.from('published_sites')
      .update({ pages, overrides: ov, updated_at: new Date().toISOString() })
      .eq('app_id', selectedApp.id);
    if (!error) {
      setSaved(true); setTimeout(() => setSaved(false), 1800);
      try {
        const { data: { session } } = await supabase.auth.getSession();
        await fetch('/api/revalidate-site', {
          method: 'POST',
          headers: { Authorization: `Bearer ${session?.access_token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ slug: row.slug }),
        });
      } catch { /* le cache court prendra le relais */ }
    }
    setSaving(false);
  };

  const set = (key: string, patch: Partial<{ active: boolean; title: string; body: string; auto: boolean }>) =>
    setState((s) => ({ ...s, [key]: { ...s[key], ...patch } }));

  // Texte affiché d'une page : généré en direct depuis le questionnaire tant que « texte libre » n'est pas choisi.
  const shown = (key: string, v: Editable[string]): string =>
    v.auto && legalOn
      ? effectivePage(key, { [key]: { active: true, title: v.title, body: '', auto: true } }, { ...ctxBase, legal })!.body
      : v.body;
  const adsIssues = appAdsIssues(appAds);
  const setLegalKey = (patch: Partial<SiteLegal>) => {
    setLegal((l) => ({ ...l, ...patch }));
    // « Suppression de compte » apparaît avec la case « compte » (AppLander) : on l'active en même temps.
    if ('account' in patch) setState((st) => st['delete-account'] ? { ...st, 'delete-account': { ...st['delete-account'], active: !!patch.account } } : st);
  };

  if (!selectedApp?.id) {
    return <EmptyState icon={Globe} title="Sélectionne une app" description="Choisis une app pour éditer ses pages." />;
  }

  return (
    <div>
      <p className="text-sm text-muted-foreground mb-5">Des pages prêtes à l&apos;emploi (FAQ, contact, légales), pré-remplies depuis ta fiche. Elles sont actives par défaut : relis, adapte, et désactive celles que tu ne veux pas.</p>

      {!loaded ? (
        <SkeletonBlock rows={4} />
      ) : !row ? (
        <div className="rounded-xl border border-border/40 bg-card p-8 text-center">
          <p className="text-sm text-muted-foreground mb-3">Tu n&apos;as pas encore publié de site pour cette app.</p>
          <Link href="/app/site" className="text-sm text-primary hover:underline">Aller à la Vue d&apos;ensemble pour publier →</Link>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Questionnaire des pages légales : Storepage, Storestand (cases → texte, aperçu en direct) */}
          <div className="rounded-xl border border-border/50 bg-card p-5">
            <div className="flex items-start gap-3 mb-3">
              <ShieldCheck className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-medium">Pages légales générées pour toi</h3>
                <p className="text-xs text-muted-foreground mt-0.5">Coche ce que fait ton app : la confidentialité, les conditions et la suppression de compte s&apos;écrivent toutes seules, et restent justes si tu changes une case. Ce n&apos;est pas un conseil juridique : relis-les.</p>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {LEGAL_CHOICES.map((c) => (
                <label key={c.key} className="flex items-start gap-3 rounded-lg border border-border/60 p-3 text-sm cursor-pointer hover:bg-muted/40">
                  <input type="checkbox" className="mt-0.5" checked={legal[c.key] as boolean}
                    onChange={(e) => { setLegalKey({ [c.key]: e.target.checked } as Partial<SiteLegal>); setLegalOn(true); }} />
                  <span><span className="font-medium">{c.label}</span><span className="block text-xs text-muted-foreground">{c.hint}</span></span>
                </label>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2 mt-3">
              <div>
                <label className="text-xs font-medium" htmlFor="lg-third">Services tiers utilisés (séparés par des virgules)</label>
                <input id="lg-third" value={legal.thirdParties} placeholder="Firebase, RevenueCat…" onChange={(e) => { setLegal({ ...legal, thirdParties: e.target.value }); setLegalOn(true); }}
                  className="mt-1 w-full text-sm bg-background border border-input rounded-lg px-3 h-9 focus:outline-none focus:ring-1 focus:ring-ring" />
              </div>
              <div>
                <span className="text-xs font-medium">Conditions d&apos;utilisation</span>
                <div className="mt-1 flex gap-2">
                  {([['apple', 'Contrat standard d\'Apple'], ['generated', 'Texte généré']] as const).map(([k, lab]) => (
                    <button key={k} type="button" onClick={() => { setLegal({ ...legal, termsMode: k }); setLegalOn(true); }}
                      className={`text-xs rounded-lg border px-3 h-9 transition-colors ${legal.termsMode === k ? 'border-foreground bg-foreground text-background' : 'border-input hover:bg-muted/40'}`}>{lab}</button>
                  ))}
                </div>
                {legal.termsMode === 'apple' && <p className="text-[11px] text-muted-foreground mt-1">Lien vers <a href={APPLE_STD_EULA} target="_blank" rel="noreferrer" className="text-primary hover:underline">le contrat de licence standard d&apos;Apple</a>.</p>}
              </div>
            </div>
            {legal.account && (
              <div className="mt-3">
                <label className="text-xs font-medium" htmlFor="lg-del">Étapes pour supprimer son compte dans l&apos;app (une par ligne)</label>
                <textarea id="lg-del" rows={3} value={legal.deletionSteps} placeholder={'Ouvre Réglages\nAppuie sur « Supprimer mon compte »\nConfirme'}
                  onChange={(e) => { setLegal({ ...legal, deletionSteps: e.target.value }); setLegalOn(true); }}
                  className="mt-1 w-full text-[13px] bg-background border border-input rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-ring resize-y" />
                <p className="text-[11px] text-muted-foreground mt-1">Apple exige un moyen de supprimer le compte dans l&apos;app (guideline 5.1.1(v)). La page « Supprimer mon compte » est publiée avec ces étapes.</p>
              </div>
            )}
            {!legalOn && (
              <button type="button" onClick={() => setLegalOn(true)} className="mt-3 inline-flex items-center gap-1.5 text-xs rounded-lg px-3 h-8 border border-input hover:bg-muted/40">
                <Wand2 className="h-3.5 w-3.5" /> Générer mes pages depuis ces réponses
              </button>
            )}
          </div>

          {PAGE_DEFS.filter((def) => def.key !== 'delete-account' || legal.account).map((def) => {
            const v = state[def.key];
            if (!v) return null;
            return (
              <div key={def.key} className="rounded-xl border border-border/50 bg-card p-5">
                <div className="flex items-center justify-between gap-3 mb-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-medium">{def.label}</h3>
                    {v.active && row.slug && (
                      <a href={`https://appolyn.io/site/${row.slug}/${def.key}`} target="_blank" rel="noreferrer"
                        className="text-[11px] text-primary hover:underline inline-flex items-center gap-1">
                        appolyn.io/site/{row.slug}/{def.key} <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <button onClick={() => set(def.key, { active: !v.active })} role="switch" aria-checked={v.active}
                    className={`relative h-6 w-11 rounded-full transition-colors shrink-0 ${v.active ? 'bg-emerald-500' : 'bg-muted-foreground/30'}`}>
                    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${v.active ? 'left-[22px]' : 'left-0.5'}`} />
                  </button>
                </div>
                {v.active && (
                  <div className="space-y-2.5">
                    <input value={v.title} onChange={(e) => set(def.key, { title: e.target.value })}
                      className="w-full text-sm font-medium bg-background border border-input rounded-lg px-3 h-9 focus:outline-none focus:ring-1 focus:ring-ring" />
                    {GENERATED.has(def.key) && legalOn && (
                      <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                        <span>{v.auto ? 'Texte généré depuis ton questionnaire, aperçu en direct.' : 'Texte libre : il ne suit plus le questionnaire.'}</span>
                        <button type="button" className="text-primary hover:underline shrink-0"
                          onClick={() => set(def.key, v.auto ? { auto: false, body: shown(def.key, v) } : { auto: true })}>
                          {v.auto ? 'Écrire moi-même' : 'Revenir au texte généré'}
                        </button>
                      </div>
                    )}
                    <textarea value={shown(def.key, v)} readOnly={v.auto && legalOn} onChange={(e) => set(def.key, { body: e.target.value })} rows={v.auto && legalOn ? 12 : 7}
                      className={`w-full text-[13px] border border-input rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-ring resize-y leading-relaxed ${v.auto && legalOn ? 'bg-muted/30' : 'bg-background'}`} />
                  </div>
                )}
              </div>
            );
          })}

          {/* Fichiers à la racine du site : Storestand, Storepage (app-ads.txt collé), AppLander */}
          <div className="rounded-xl border border-border/50 bg-card p-5">
            <div className="flex items-start gap-3 mb-3">
              <FileText className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-medium">Fichiers à la racine du site</h3>
                <p className="text-xs text-muted-foreground mt-0.5">Servis à l&apos;adresse de ton site : <code className="text-[11px]">/app-ads.txt</code> et <code className="text-[11px]">/llms.txt</code>.</p>
              </div>
            </div>
            <label className="text-xs font-medium" htmlFor="appads">app-ads.txt (colle les lignes données par ton régie publicitaire)</label>
            <textarea id="appads" rows={4} value={appAds} onChange={(e) => setAppAds(e.target.value)} placeholder="google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0"
              className="mt-1 w-full font-mono text-[12px] bg-background border border-input rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-ring resize-y" />
            {adsIssues.length > 0 && <ul className="mt-1 text-[11px] text-amber-600 space-y-0.5">{adsIssues.slice(0, 4).map((m) => <li key={m}>{m}</li>)}</ul>}
            <p className="text-[11px] text-muted-foreground mt-2">Vide : le fichier n&apos;est pas servi. <code className="text-[11px]">llms.txt</code> est généré automatiquement depuis ton site (nom, description, pages, questions fréquentes).</p>
          </div>

          <div className="flex items-center gap-3 sticky bottom-0 bg-background/80 backdrop-blur py-3">
            <button onClick={save} disabled={saving}
              className="inline-flex items-center gap-2 text-sm rounded-lg px-4 h-9 bg-foreground text-background font-medium hover:opacity-90 transition-opacity disabled:opacity-60">
              {saving ? <><RefreshCw className="h-4 w-4 animate-spin" /> Enregistrement…</> : saved ? <><Check className="h-4 w-4" /> Enregistré</> : 'Enregistrer'}
            </button>
            <a href={`https://appolyn.io/site/${row.slug}`} target="_blank" rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
              <ExternalLink className="h-4 w-4" /> Voir le site
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
