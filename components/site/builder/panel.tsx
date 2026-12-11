'use client';

// Panneau d'édition du builder de site : une rubrique par section de la page, dans
// l'ordre de la page (Storestand), champs préremplis depuis la fiche App Store avec leur
// provenance (Storepage), réordonnables par glisser-déposer et masquables (Framer).

import { useState, type ReactNode, type HTMLAttributes } from 'react';
import {
  shotSrc, SECTION_LABELS,
  type SiteOverrides, type SiteStoreData, type HeroLayout, type FaqEntry, type Shot, type SiteModel,
  type Award, type PressQuote, type Creator, type SourcedStat, type Socials,
} from '@/lib/site-model';
import type { SiteSection } from '@/lib/site-pages';
import { FieldText, PlainInput, Switch, Segmented, ImageInput } from '@/components/site/builder/fields';
import { Eye, EyeOff, GripVertical, ChevronDown, ChevronUp, Plus, Trash2, Check, Pin, PinOff, Info } from 'lucide-react';

const LAYOUTS: { id: HeroLayout; label: string; from: string }[] = [
  { id: 'split', label: 'Texte + écran', from: 'façon visionbreak.app' },
  { id: 'reversed', label: 'Écran + texte', from: 'texte à droite' },
  { id: 'centered', label: 'Centré', from: 'façon Things' },
  { id: 'showcase', label: '3 écrans', from: 'façon Pushscroll' },
  { id: 'spotlight', label: 'Icône en vedette', from: 'façon Storestand' },
];

const ACCENT_PRESETS = ['#2563eb', '#16a34a', '#7c3aed', '#db2777', '#ea580c', '#0891b2', '#111827'];

/* ─────────── Panneau d'édition ─────────── */

export type SetOv = (fn: (o: SiteOverrides) => SiteOverrides) => void;
export type PanelProps = {
  model: SiteModel; data: SiteStoreData; draft: SiteOverrides;
  set: <K extends keyof SiteOverrides>(k: K, v: SiteOverrides[K]) => void; setOv: SetOv;
  open: string; toggleOpen: (k: string) => void; accountEmail: string;
};

export function Panel(p: PanelProps) {
  const { model, draft, setOv, open, toggleOpen } = p;
  const order = model.builder.order;
  const hidden = new Set(model.builder.hidden);
  const [dragKey, setDragKey] = useState('');

  const move = (from: string, to: string) => {
    if (from === to) return;
    const next = order.filter((k) => k !== from);
    const i = next.indexOf(to);
    next.splice(i < 0 ? next.length : i, 0, from);
    setOv((o) => ({ ...o, order: next }));
  };
  const step = (k: string, dir: -1 | 1) => {
    const i = order.indexOf(k); const j = i + dir;
    if (i < 0 || j < 0 || j >= order.length) return;
    const next = [...order]; [next[i], next[j]] = [next[j], next[i]];
    setOv((o) => ({ ...o, order: next }));
  };
  const toggleHidden = (k: string) => setOv((o) => {
    const s = new Set(model.builder.hidden);
    if (s.has(k)) s.delete(k); else s.add(k);
    return { ...o, hidden: Array.from(s) };
  });
  const addCustom = () => {
    const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : String(Date.now());
    setOv((o) => ({ ...o, sections: [...(o.sections ?? []), { id, title: 'Nouvelle section', body: '' }] }));
    setTimeout(() => toggleOpen(`custom:${id}`), 30);
  };

  const customLabel = (k: string) => (draft.sections ?? []).find((s) => `custom:${s.id}` === k)?.title?.trim() || 'Section libre';

  return (
    <div className="divide-y divide-border/50">
      <Group id="hero" title="En-tête de page" subtitle="Nom, titre, sous-titre, offre, mise en page" open={open === 'hero'} onToggle={() => toggleOpen('hero')}>
        <HeroEditor {...p} />
      </Group>
      <Group id="style" title="Couleur et thème" subtitle="Tirés de ton icône par défaut" open={open === 'style'} onToggle={() => toggleOpen('style')}>
        <StyleEditor {...p} />
      </Group>

      <div className="px-4 pb-1 pt-4">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">Sections de la page</p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">Glisse pour réordonner, l&apos;œil pour masquer.</p>
      </div>
      {order.map((k) => {
        const isCustom = k.startsWith('custom:');
        const label = isCustom ? customLabel(k) : SECTION_LABELS[k] ?? k;
        const avail = isCustom || model.builder.available[k] !== false;
        const isHidden = hidden.has(k);
        return (
          <div key={k} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (dragKey) move(dragKey, k); setDragKey(''); }}
            className={dragKey === k ? 'opacity-50' : ''}>
            <Group id={k} headerProps={{ draggable: true, onDragStart: () => setDragKey(k), onDragEnd: () => setDragKey('') }} title={label} open={open === k} onToggle={() => toggleOpen(k)} dim={isHidden || !avail}
              subtitle={isHidden ? 'Masquée' : !avail ? unavailableReason(k, model) : undefined}
              lead={<GripVertical className="h-3.5 w-3.5 shrink-0 cursor-grab text-muted-foreground/60" />}
              actions={(
                <>
                  <button type="button" onClick={(e) => { e.stopPropagation(); step(k, -1); }} title="Monter" className="rounded p-1 text-muted-foreground/70 hover:bg-accent hover:text-foreground"><ChevronUp className="h-3.5 w-3.5" /></button>
                  <button type="button" onClick={(e) => { e.stopPropagation(); step(k, 1); }} title="Descendre" className="rounded p-1 text-muted-foreground/70 hover:bg-accent hover:text-foreground"><ChevronDown className="h-3.5 w-3.5" /></button>
                  <button type="button" onClick={(e) => { e.stopPropagation(); toggleHidden(k); }} title={isHidden ? 'Afficher' : 'Masquer'} className="rounded p-1 text-muted-foreground/70 hover:bg-accent hover:text-foreground">
                    {isHidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </>
              )}>
              <SectionEditor k={k} {...p} />
            </Group>
          </div>
        );
      })}
      <div className="px-4 py-3">
        <button type="button" onClick={addCustom} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-dashed border-border px-3 text-xs text-muted-foreground hover:bg-accent hover:text-foreground">
          <Plus className="h-3.5 w-3.5" />Ajouter une section libre
        </button>
      </div>
      <Group id="footer" title="Pied de page et contact" subtitle="Email, réseaux, lien Google Play" open={open === 'footer'} onToggle={() => toggleOpen('footer')}>
        <FooterEditor {...p} />
      </Group>
    </div>
  );
}

function unavailableReason(k: string, m: SiteModel): string {
  switch (k) {
    case 'statement': return 'Vide : écris ta phrase';
    case 'how': return 'Pas d\'étapes numérotées dans ta description';
    case 'features': return 'Pas de titres de section dans ta description';
    case 'gallery': return 'Pas de captures';
    case 'proof': return 'Vide : ajoute un prix, un article, un chiffre';
    case 'reviews': return `Il faut 3 avis 4-5★ (${m.builder.validReviews.length} aujourd'hui)`;
    case 'whatsnew': return 'Pas de notes de version';
    case 'faq': return 'Aucune réponse validée';
    default: return 'Vide';
  }
}

function Group({ id, title, subtitle, open, onToggle, children, actions, lead, dim, headerProps }: {
  id: string; title: string; subtitle?: string; open: boolean; onToggle: () => void; children: ReactNode; actions?: ReactNode; lead?: ReactNode; dim?: boolean;
  headerProps?: HTMLAttributes<HTMLDivElement>;
}) {
  return (
    <section id={`sec-${id}`}>
      <div {...headerProps} role="button" tabIndex={0} onClick={onToggle} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle(); } }}
        className={`group flex cursor-pointer items-center gap-2 px-4 py-3 hover:bg-accent/40 ${open ? 'bg-accent/30' : ''}`}>
        {lead}
        <div className="min-w-0 flex-1">
          <p className={`truncate text-[13px] font-semibold ${dim ? 'text-muted-foreground' : 'text-foreground'}`}>{title}</p>
          {subtitle && <p className="truncate text-[11px] text-muted-foreground">{subtitle}</p>}
        </div>
        {actions && <div className="flex items-center opacity-70 group-hover:opacity-100">{actions}</div>}
        <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} />
      </div>
      {open && <div className="space-y-4 px-4 pb-5 pt-2">{children}</div>}
    </section>
  );
}

/* ── En-tête ── */

function HeroEditor({ model, data, draft, set }: PanelProps) {
  const a = model.auto;
  return (
    <>
      <FieldText id="f-hero.shortName" label="Nom court" value={draft.shortName} auto={a.shortName} max={20}
        onChange={(v) => set('shortName', v)} hint={<>Logo, onglet du navigateur, barre « Obtenir » sur mobile.{data.name !== a.shortName ? <> Tiré de « {data.name} » : ce qui suit le « : » est retiré.</> : null}</>} />
      <FieldText id="f-hero.positioning" label="Pastille au-dessus du titre" value={draft.positioning} auto={a.positioning} max={40}
        onChange={(v) => set('positioning', v)} hint="Comme « Fitness app for iPhone » chez Pushscroll : ta catégorie et l'appareil." />
      <FieldText id="f-hero.tagline" label="Titre (H1)" value={draft.tagline} auto={a.headline} max={60}
        onChange={(v) => set('tagline', v)} hint="Par défaut ton sous-titre App Store : la promesse en une ligne." />
      <FieldText id="f-hero.highlight" label="Mot du titre à surligner" value={draft.highlight} onChange={(v) => set('highlight', v)} max={30}
        placeholder="ex. pause yeux" hint="Facultatif. Mis dans la couleur de l'app, comme le mot surligné du titre de visionbreak.app." />
      <FieldText id="f-hero.subhead" label="Sous-titre" value={draft.subhead} auto={a.subhead} max={160} textarea rows={3}
        onChange={(v) => set('subhead', v)} hint="Par défaut le 1er paragraphe de ta description, coupé à la fin d'une phrase." />
      <FieldText id="f-hero.offer" label="Offre sous le bouton" value={draft.offer} auto={a.offer} max={40}
        onChange={(v) => set('offer', v)} autoLabel="Lu dans ta description"
        hint={a.offer ? 'Vide cette case si tu n\'offres plus d\'essai gratuit.' : 'Aucun essai gratuit trouvé dans ta description. Écris-le ici si tu en as un.'} />

      <div>
        <p className="text-xs font-medium text-foreground/80">Mise en page</p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {LAYOUTS.map((l) => (
            <button key={l.id} type="button" onClick={() => set('layout', l.id === 'split' && !draft.template ? undefined : l.id)}
              className={`rounded-lg border p-1.5 text-left transition-colors ${model.hero.layout === l.id ? 'border-primary ring-1 ring-primary' : 'border-border hover:bg-accent'}`}>
              <LayoutThumb layout={l.id} model={model} shots={data.screenshots} />
              <p className="mt-1 truncate text-[11px] font-medium">{l.label}</p>
              <p className="truncate text-[10px] text-muted-foreground">{l.from}</p>
            </button>
          ))}
        </div>
      </div>

      <label className="flex items-center justify-between gap-3">
        <span>
          <span className="block text-xs font-medium text-foreground/80">Cadre d&apos;iPhone autour des captures</span>
          <span className="block text-[11px] text-muted-foreground">Désactivé par défaut : tes captures ont souvent déjà leur propre cadre.</span>
        </span>
        <Switch checked={!!draft.deviceFrame} onChange={(v) => set('deviceFrame', v || undefined)} label="Cadre d'iPhone" />
      </label>

      <div>
        <p className="text-xs font-medium text-foreground/80">Image d&apos;en-tête à la place de la capture</p>
        <p className="mb-2 text-[11px] text-muted-foreground">Facultatif. Par défaut, ta première capture App Store.</p>
        <ImageInput value={draft.heroImage ?? ''} onChange={(v) => set('heroImage', v || undefined)} />
      </div>
    </>
  );
}

// Vignette de mise en page rendue avec TON contenu (couleur de l'icône, tes captures,
// ton titre), comme les modèles de héros de Storestand montrés avec l'app du dev.
function LayoutThumb({ layout, model, shots }: { layout: HeroLayout; model: SiteModel; shots: Shot[] }) {
  const ac = model.theme.accent;
  const raw = model.theme.accentRaw;
  const s = shots[0] ? shotSrc(shots[0].tpl, 120) : '';
  const s2 = shots[1] ? shotSrc(shots[1].tpl, 120) : s;
  const s3 = shots[2] ? shotSrc(shots[2].tpl, 120) : s;
  const title = model.hero.headline.split(' ').slice(0, 4).join(' ');
  /* eslint-disable @next/next/no-img-element */
  const phone = (src: string, cls = '') => src ? <img src={src} alt="" className={`rounded-[3px] object-cover shadow-sm ${cls}`} /> : <div className={`rounded-[3px] bg-neutral-300 ${cls}`} />;
  const panel = (child: ReactNode, cls = '') => <div className={`flex items-center justify-center rounded-[4px] ${cls}`} style={{ background: `linear-gradient(170deg, ${raw}, ${ac})` }}>{child}</div>;
  const text = (center = false) => (
    <div className={`flex min-w-0 flex-col gap-[3px] ${center ? 'items-center text-center' : ''}`}>
      <span className="text-[6px] font-black leading-[1.05] text-neutral-900">{title}</span>
      <span className="h-[2px] w-8 rounded bg-neutral-300" />
      <span className="h-[4px] w-6 rounded-[1px] bg-neutral-900" />
    </div>
  );
  return (
    <div className="h-[58px] overflow-hidden rounded-[5px] bg-[#fafaf8] p-1.5 ring-1 ring-black/5">
      {layout === 'split' && <div className="flex h-full items-center gap-1.5"><div className="flex-1">{text()}</div>{panel(phone(s, 'h-[38px] w-[18px]'), 'h-full w-[34px]')}</div>}
      {layout === 'reversed' && <div className="flex h-full items-center gap-1.5">{panel(phone(s, 'h-[38px] w-[18px]'), 'h-full w-[34px]')}<div className="flex-1">{text()}</div></div>}
      {layout === 'centered' && <div className="flex h-full flex-col items-center gap-1">{text(true)}{panel(phone(s, 'mt-1 h-[16px] w-[10px]'), 'h-[16px] w-[60%] items-start overflow-hidden')}</div>}
      {layout === 'showcase' && <div className="flex h-full flex-col items-center gap-1">{text(true)}<div className="flex items-end gap-[3px]">{phone(s2, 'h-[16px] w-[8px] -rotate-6')}{phone(s, 'h-[20px] w-[10px]')}{phone(s3, 'h-[16px] w-[8px] rotate-6')}</div></div>}
      {layout === 'spotlight' && <div className="flex h-full flex-col items-center gap-[3px]">{model.icon ? <img src={model.icon} alt="" className="h-[11px] w-[11px] rounded-[3px]" /> : <span className="h-[11px] w-[11px] rounded-[3px]" style={{ background: ac }} />}{text(true)}<div className="flex items-end gap-[2px]">{phone(s2, 'h-[10px] w-[5px]')}{phone(s, 'h-[12px] w-[6px]')}{phone(s3, 'h-[10px] w-[5px]')}</div></div>}
    </div>
  );
  /* eslint-enable @next/next/no-img-element */
}

/* ── Couleur, thème ── */

function StyleEditor({ data, draft, set, setOv, model }: PanelProps) {
  const auto = draft.accentMode !== 'custom';
  return (
    <>
      <div>
        <p className="text-xs font-medium text-foreground/80">Thème</p>
        <div className="mt-2"><Segmented value={draft.theme ?? 'light'} onChange={(v) => set('theme', v === 'light' ? undefined : v)} options={[{ id: 'light', label: 'Clair' }, { id: 'dark', label: 'Sombre' }]} /></div>
      </div>
      <div>
        <p className="text-xs font-medium text-foreground/80">Couleur d&apos;accent</p>
        <p className="mb-2 text-[11px] text-muted-foreground">Par défaut la couleur dominante de ton icône, assombrie si besoin pour rester lisible.</p>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setOv((o) => ({ ...o, accentMode: undefined, accent: undefined }))}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-2 pr-3 text-[11px] font-medium ${auto ? 'border-foreground' : 'border-border hover:bg-accent'}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {data.icon && <img src={data.icon} alt="" className="h-5 w-5 rounded-[5px]" />}
            <span className="h-3 w-3 rounded-full" style={{ background: data.iconColor ?? model.theme.accentRaw }} />Icône
          </button>
          {ACCENT_PRESETS.map((c) => (
            <button key={c} type="button" aria-label={c} onClick={() => setOv((o) => ({ ...o, accentMode: 'custom', accent: c }))}
              className={`h-7 w-7 rounded-full border-2 transition-transform ${!auto && draft.accent === c ? 'scale-110 border-foreground' : 'border-transparent'}`} style={{ background: c }} />
          ))}
          <label className="relative h-7 w-7 cursor-pointer overflow-hidden rounded-full border border-border" title="Couleur libre">
            <input type="color" value={draft.accent ?? data.iconColor ?? '#2563eb'} onChange={(e) => setOv((o) => ({ ...o, accentMode: 'custom', accent: e.target.value }))} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
            <span className="absolute inset-0 flex items-center justify-center text-[11px] text-muted-foreground">+</span>
          </label>
        </div>
        {model.theme.accent.toLowerCase() !== model.theme.accentRaw.toLowerCase() && (
          <p className="mt-2 text-[11px] text-muted-foreground">Boutons en {model.theme.accent} (au lieu de {model.theme.accentRaw}) pour un texte blanc lisible.</p>
        )}
      </div>
    </>
  );
}

/* ── Sections ── */

function ShotPicker({ shots, value, current, onChange }: { shots: Shot[]; value: number | null | undefined; current: Shot | null; onChange: (v: number | null | undefined) => void }) {
  if (!shots.length) return null;
  return (
    <div>
      <p className="text-[11px] font-medium text-foreground/70">Capture</p>
      <div className="mt-1.5 flex gap-1.5 overflow-x-auto pb-1">
        <button type="button" onClick={() => onChange(undefined)} className={`flex h-[58px] w-[30px] shrink-0 items-center justify-center rounded-md border text-[9px] leading-tight ${value === undefined ? 'border-primary text-primary' : 'border-border text-muted-foreground'}`}>Auto</button>
        {shots.map((s, i) => (
          <button key={i} type="button" onClick={() => onChange(i)}
            className={`shrink-0 overflow-hidden rounded-md border-2 ${value === i || (value === undefined && current?.tpl === s.tpl) ? 'border-primary' : 'border-transparent'}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={shotSrc(s.tpl, 80)} alt={`Capture ${i + 1}`} className="h-[54px] w-[25px] object-cover" loading="lazy" />
          </button>
        ))}
        <button type="button" onClick={() => onChange(null)} className={`flex h-[58px] w-[30px] shrink-0 items-center justify-center rounded-md border text-[9px] leading-tight ${value === null ? 'border-primary text-primary' : 'border-border text-muted-foreground'}`}>Aucune</button>
      </div>
    </div>
  );
}

function SectionEditor({ k, model, data, draft, set, setOv, accountEmail }: PanelProps & { k: string }) {
  const sec = model.sections.find((s) => s.key === k);

  if (k.startsWith('custom:')) {
    const id = k.slice(7);
    const s = (draft.sections ?? []).find((x) => x.id === id);
    if (!s) return null;
    const upd = (patch: Partial<SiteSection>) => setOv((o) => ({ ...o, sections: (o.sections ?? []).map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
    return (
      <>
        <FieldText id={`f-${k}`} label="Titre" value={s.title} onChange={(v) => upd({ title: v ?? '' })} max={70} />
        <FieldText label="Texte" value={s.body} onChange={(v) => upd({ body: v ?? '' })} textarea rows={5} />
        <div><p className="mb-2 text-xs font-medium text-foreground/80">Image (facultative)</p><ImageInput value={s.image ?? ''} onChange={(v) => upd({ image: v || undefined })} /></div>
        <button type="button" onClick={() => setOv((o) => ({ ...o, sections: (o.sections ?? []).filter((x) => x.id !== id), order: (o.order ?? []).filter((x) => x !== k) }))}
          className="inline-flex items-center gap-1.5 text-xs text-destructive/80 hover:text-destructive"><Trash2 className="h-3.5 w-3.5" />Supprimer cette section</button>
      </>
    );
  }

  switch (k) {
    case 'statement':
      return (
        <FieldText id="f-statement" label="La phrase « problème »" value={draft.statement} auto={model.auto.statement} textarea rows={4} max={280}
          onChange={(v) => set('statement', v)} hint="La 1re phrase s'affiche en grand, la 2e dans ta couleur, comme le « On scrolle 4 h par jour » de Pushscroll." />
      );
    case 'how': {
      const steps = sec?.kind === 'how' ? sec.steps : [];
      if (!steps.length) return <Note>Écris tes étapes numérotées (« 1. … 2. … 3. … ») dans ta description App Store : elles deviennent cette section.</Note>;
      return (
        <>
          <FieldText id="f-how.title" label="Titre de la section" value={draft.howTitle} auto={`${model.shortName} en ${steps.length} étapes.`} max={60} onChange={(v) => set('howTitle', v)} autoLabel="Automatique" />
          {steps.map((st) => {
            const o = draft.steps?.[st.key] ?? {};
            const upd = (patch: Partial<typeof o>) => setOv((ov) => ({ ...ov, steps: { ...(ov.steps ?? {}), [st.key]: { ...(ov.steps?.[st.key] ?? {}), ...patch } } }));
            return (
              <div key={st.key} id={`f-how.${st.key}`} className="space-y-2.5 rounded-lg border border-border/60 p-3">
                <p className="text-[11px] font-bold text-muted-foreground">Étape {st.n}</p>
                <FieldText label="Titre" value={o.title} auto={o.title === undefined ? st.title : ''} onChange={(v) => upd({ title: v })} max={50} />
                <FieldText label="Texte" value={o.text} auto={o.text === undefined ? st.text : ''} onChange={(v) => upd({ text: v })} textarea rows={2} max={140} />
                <ShotPicker shots={data.screenshots} value={o.shot} current={st.shot} onChange={(v) => upd({ shot: v })} />
              </div>
            );
          })}
        </>
      );
    }
    case 'features': {
      const keys = model.builder.rowKeys;
      if (!keys.length) return <Note>Mets des titres en MAJUSCULES dans ta description (ex. « TROIS NIVEAUX ») : chaque bloc devient une rangée « fonction + vrai écran ».</Note>;
      const rows = sec?.kind === 'features' ? sec.rows : [];
      return (
        <>
          {keys.map((rk) => {
            const r = rows.find((x) => x.key === rk.key);
            const o = draft.rows?.[rk.key] ?? {};
            const upd = (patch: Partial<typeof o>) => setOv((ov) => ({ ...ov, rows: { ...(ov.rows ?? {}), [rk.key]: { ...(ov.rows?.[rk.key] ?? {}), ...patch } } }));
            return (
              <div key={rk.key} id={`f-features.${rk.key}`} className={`space-y-2.5 rounded-lg border border-border/60 p-3 ${o.hidden ? 'opacity-60' : ''}`}>
                <div className="flex items-center justify-between">
                  <p className="truncate text-[11px] font-bold text-muted-foreground">{rk.title}</p>
                  <button type="button" onClick={() => upd({ hidden: o.hidden ? undefined : true })} className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground">
                    {o.hidden ? <><Eye className="h-3 w-3" />Afficher</> : <><EyeOff className="h-3 w-3" />Masquer</>}
                  </button>
                </div>
                {!o.hidden && r && (
                  <>
                    <FieldText label="Pastille" value={o.pill} onChange={(v) => upd({ pill: v })} max={24} placeholder="ex. Nouveau" />
                    <FieldText label="Titre" value={o.title} auto={o.title === undefined ? r.title : ''} onChange={(v) => upd({ title: v })} max={60} />
                    <FieldText label="Texte" value={o.text} auto={o.text === undefined ? r.text : ''} onChange={(v) => upd({ text: v })} textarea rows={3} max={220} />
                    <ShotPicker shots={data.screenshots} value={o.shot} current={r.shot} onChange={(v) => upd({ shot: v })} />
                  </>
                )}
              </div>
            );
          })}
        </>
      );
    }
    case 'gallery':
      return <FieldText id="f-gallery.title" label="Titre de la galerie" value={draft.galleryTitle} auto={`Les vrais écrans de ${model.shortName}.`} max={60} onChange={(v) => set('galleryTitle', v)} autoLabel="Automatique" />;
    case 'proof':
      return <ProofEditor draft={draft} setOv={setOv} />;
    case 'reviews':
      return <ReviewsEditor model={model} draft={draft} setOv={setOv} />;
    case 'whatsnew':
      return <Note>Synchronisée avec l&apos;App Store : les notes de la version {data.version || 'en cours'} s&apos;affichent ici et changent à chaque mise à jour, sans rien faire.</Note>;
    case 'faq':
      return <FaqEditor model={model} draft={draft} setOv={setOv} accountEmail={accountEmail} />;
    case 'description':
      return <Note>Ta description App Store complète, repliée derrière « Lire la description complète ». Elle sert au référencement et se met à jour toute seule.</Note>;
    case 'cta': {
      const auto = sec?.kind === 'cta' ? sec.title : '';
      return <FieldText id="f-cta.title" label="Titre du bandeau final" value={draft.ctaTitle} auto={draft.ctaTitle === undefined ? auto : ''} max={50} onChange={(v) => set('ctaTitle', v)} autoLabel="Automatique" />;
    }
    default:
      return null;
  }
}

function Note({ children }: { children: ReactNode }) {
  return <p className="flex gap-2 rounded-lg bg-muted/50 p-3 text-[12px] leading-relaxed text-muted-foreground"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>{children}</span></p>;
}

/* ── FAQ : réponses préremplies, validées en un clic ── */

function FaqEditor({ model, draft, setOv, accountEmail }: { model: SiteModel; draft: SiteOverrides; setOv: SetOv; accountEmail: string }) {
  const saved = draft.faq ?? [];
  const autos = model.builder.faqAuto;
  const customs = saved.filter((f) => f.custom);
  const upd = (id: string, patch: Partial<FaqEntry>) => setOv((o) => {
    const list = [...(o.faq ?? [])];
    const i = list.findIndex((f) => f.id === id);
    if (i < 0) list.push({ id, q: '', a: '', ok: false, ...patch });
    else list[i] = { ...list[i], ...patch };
    return { ...o, faq: list };
  });
  const validated = autos.filter((a) => saved.find((s) => s.id === a.id)?.ok).length + customs.filter((c) => c.ok).length;
  return (
    <>
      <Note>Réponses écrites depuis ta fiche App Store (prix, iPhone, langues, résiliation, données, contact). Une réponse n&apos;apparaît sur ton site public qu&apos;après « Valider ». {validated} validée{validated > 1 ? 's' : ''}.</Note>
      {!draft.contactEmail && accountEmail && (
        <p className="text-[11px] text-muted-foreground">Pas d&apos;email de contact : la FAQ renvoie vers ta page Contact. <button type="button" className="text-primary hover:underline" onClick={() => setOv((o) => ({ ...o, contactEmail: accountEmail }))}>Utiliser {accountEmail}</button></p>
      )}
      {autos.map((a) => {
        const s = saved.find((x) => x.id === a.id);
        const ok = !!s?.ok;
        return (
          <div key={a.id} className={`space-y-2 rounded-lg border p-3 ${ok ? 'border-emerald-500/40 bg-emerald-500/[0.03]' : 'border-border/60'}`}>
            <FieldText label="Question" value={s?.q || undefined} auto={a.q} onChange={(v) => upd(a.id, { q: v ?? '' })} max={80} autoLabel="Préremplie" />
            <FieldText label="Réponse" value={s?.a || undefined} auto={a.a} onChange={(v) => upd(a.id, { a: v ?? '' })} textarea rows={3} autoLabel="Préremplie" />
            <div className="flex items-center gap-2">
              {ok ? (
                <>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700"><Check className="h-3.5 w-3.5" />Validée, visible</span>
                  <button type="button" onClick={() => upd(a.id, { ok: false })} className="text-[11px] text-muted-foreground hover:text-foreground">Retirer</button>
                </>
              ) : (
                <button type="button" onClick={() => upd(a.id, { ok: true })} className="inline-flex h-7 items-center gap-1 rounded-md bg-foreground px-2.5 text-[11px] font-semibold text-background hover:opacity-90"><Check className="h-3 w-3" />Valider</button>
              )}
            </div>
          </div>
        );
      })}
      {customs.map((c) => (
        <div key={c.id} className="space-y-2 rounded-lg border border-border/60 p-3">
          <FieldText label="Question" value={c.q} onChange={(v) => upd(c.id, { q: v ?? '' })} max={80} />
          <FieldText label="Réponse" value={c.a} onChange={(v) => upd(c.id, { a: v ?? '' })} textarea rows={3} />
          <button type="button" onClick={() => setOv((o) => ({ ...o, faq: (o.faq ?? []).filter((f) => f.id !== c.id) }))} className="inline-flex items-center gap-1 text-[11px] text-destructive/80 hover:text-destructive"><Trash2 className="h-3 w-3" />Supprimer</button>
        </div>
      ))}
      <button type="button" onClick={() => upd(`c-${Date.now().toString(36)}`, { custom: true, ok: true, q: '', a: '' })}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-dashed border-border px-3 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"><Plus className="h-3.5 w-3.5" />Ajouter une question</button>
    </>
  );
}

/* ── Avis : tous les pays, épinglés ou masqués ── */

function ReviewsEditor({ model, draft, setOv }: { model: SiteModel; draft: SiteOverrides; setOv: SetOv }) {
  const list = model.builder.validReviews;
  const hidden = new Set(draft.reviewsHidden ?? []);
  const pinned = new Set(draft.reviewsPinned ?? []);
  const toggle = (key: 'reviewsHidden' | 'reviewsPinned', id: string) => setOv((o) => {
    const s = new Set(o[key] ?? []);
    if (s.has(id)) s.delete(id); else s.add(id);
    return { ...o, [key]: Array.from(s) };
  });
  if (!list.length) {
    return <Note>Aucun avis écrit à 4 ou 5 étoiles (entre 40 et 280 caractères) sur les vitrines où ton app est notée. La section s&apos;affichera toute seule à partir de 3 avis. On n&apos;invente rien.</Note>;
  }
  return (
    <>
      <Note>{list.length} avis à 4-5★ trouvés, tous pays confondus. 3 s&apos;affichent, « Voir plus » montre les suivants. {list.length < 3 ? 'Il en faut au moins 3 pour afficher la section.' : ''}</Note>
      {list.map((r) => (
        <div key={r.id} className={`rounded-lg border border-border/60 p-3 text-[12px] ${hidden.has(r.id) ? 'opacity-50' : ''}`}>
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-semibold">{'★'.repeat(r.rating)} {r.title}</span>
            <span className="flex shrink-0 gap-1">
              <button type="button" title={pinned.has(r.id) ? 'Désépingler' : 'Épingler en premier'} onClick={() => toggle('reviewsPinned', r.id)} className="rounded p-1 text-muted-foreground hover:bg-accent">{pinned.has(r.id) ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}</button>
              <button type="button" title={hidden.has(r.id) ? 'Afficher' : 'Masquer'} onClick={() => toggle('reviewsHidden', r.id)} className="rounded p-1 text-muted-foreground hover:bg-accent">{hidden.has(r.id) ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}</button>
            </span>
          </div>
          <p className="mt-1 line-clamp-3 text-muted-foreground">{r.text}</p>
          <p className="mt-1 text-[10px] text-muted-foreground">{r.author} · {r.countryName}{r.dateLabel ? ` · ${r.dateLabel}` : ''}</p>
        </div>
      ))}
    </>
  );
}

/* ── Preuve sociale sourcée ── */

type ListField<T> = { key: keyof T & string; label: string; placeholder?: string; textarea?: boolean };
function ListEditor<T extends Record<string, unknown>>({ title, items, fields, empty, onChange, blank, hint }: {
  title: string; items: T[]; fields: ListField<T>[]; empty: T; blank: string; onChange: (v: T[]) => void; hint?: string;
}) {
  return (
    <div>
      <p className="text-xs font-medium text-foreground/80">{title}</p>
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
      <div className="mt-2 space-y-2">
        {items.map((it, i) => (
          <div key={i} className="space-y-1.5 rounded-lg border border-border/60 p-2.5">
            {fields.map((f) => f.textarea ? (
              <textarea key={f.key} value={String(it[f.key] ?? '')} placeholder={f.placeholder ?? f.label} rows={2}
                onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, [f.key]: e.target.value } : x)))}
                className="w-full resize-y rounded-lg border border-input bg-background px-3 py-1.5 text-[13px] focus:outline-none focus:ring-1 focus:ring-ring" />
            ) : (
              <PlainInput key={f.key} value={String(it[f.key] ?? '')} placeholder={f.placeholder ?? f.label}
                onChange={(v) => onChange(items.map((x, j) => (j === i ? { ...x, [f.key]: v } : x)))} />
            ))}
            <button type="button" onClick={() => onChange(items.filter((_, j) => j !== i))} className="inline-flex items-center gap-1 text-[11px] text-destructive/80 hover:text-destructive"><Trash2 className="h-3 w-3" />Retirer</button>
          </div>
        ))}
        <button type="button" onClick={() => onChange([...items, { ...empty }])} className="inline-flex h-7 items-center gap-1 rounded-md border border-dashed border-border px-2.5 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground"><Plus className="h-3 w-3" />{blank}</button>
      </div>
    </div>
  );
}

function ProofEditor({ draft, setOv }: { draft: SiteOverrides; setOv: SetOv }) {
  return (
    <>
      <Note>Seulement du vrai et du vérifiable : chaque chiffre a sa source, chaque citation son lien. Vide = la section n&apos;apparaît pas.</Note>
      <ListEditor<Award> title="Récompenses" items={draft.awards ?? []} empty={{ title: '', detail: '' }} blank="Ajouter une récompense"
        fields={[{ key: 'title', label: 'ex. App du jour' }, { key: 'detail', label: 'ex. App Store France, mars 2026' }]}
        onChange={(v) => setOv((o) => ({ ...o, awards: v }))} hint="Affichées entre deux lauriers, comme chez Structured." />
      <ListEditor<PressQuote> title="Presse" items={draft.press ?? []} empty={{ name: '', quote: '', url: '' }} blank="Ajouter un article"
        fields={[{ key: 'name', label: 'Média' }, { key: 'quote', label: 'Citation exacte', textarea: true }, { key: 'url', label: 'Lien vers l\'article' }]}
        onChange={(v) => setOv((o) => ({ ...o, press: v }))} />
      <ListEditor<Creator> title="Créateurs" items={draft.creators ?? []} empty={{ name: '', role: '', quote: '' }} blank="Ajouter un créateur"
        fields={[{ key: 'name', label: 'Nom ou @compte' }, { key: 'role', label: 'ex. 120 k abonnés TikTok' }, { key: 'quote', label: 'Ce qu\'il a dit', textarea: true }]}
        onChange={(v) => setOv((o) => ({ ...o, creators: v }))} />
      <ListEditor<SourcedStat> title="Chiffres sourcés" items={draft.stats ?? []} empty={{ value: '', label: '', source: '', url: '' }} blank="Ajouter un chiffre"
        fields={[{ key: 'value', label: 'ex. 4 h 37' }, { key: 'label', label: 'ex. passées chaque jour sur le téléphone' }, { key: 'source', label: 'Source (obligatoire)' }, { key: 'url', label: 'Lien de la source' }]}
        onChange={(v) => setOv((o) => ({ ...o, stats: v }))} hint="Comme le « Studies show… [1] » de Pushscroll : la source est citée sous le chiffre." />
    </>
  );
}

/* ── Pied de page ── */

const SOCIALS: { key: keyof Socials; label: string }[] = [
  { key: 'instagram', label: 'Instagram' }, { key: 'tiktok', label: 'TikTok' }, { key: 'youtube', label: 'YouTube' },
  { key: 'x', label: 'X' }, { key: 'facebook', label: 'Facebook' }, { key: 'linkedin', label: 'LinkedIn' },
];

function FooterEditor({ draft, set, setOv, accountEmail }: PanelProps) {
  return (
    <>
      <FieldText id="f-footer.email" label="Email de contact" value={draft.contactEmail} onChange={(v) => set('contactEmail', v)}
        placeholder={accountEmail || 'toi@exemple.com'} hint="Affiché à côté de la FAQ et dans les pages Contact et Confidentialité." />
      {!draft.contactEmail && accountEmail && (
        <button type="button" onClick={() => set('contactEmail', accountEmail)} className="-mt-2 text-[11px] text-primary hover:underline">Utiliser {accountEmail}</button>
      )}
      <FieldText label="Lien Google Play (si ton app y est)" value={draft.playUrl} onChange={(v) => set('playUrl', v)} placeholder="https://play.google.com/store/apps/details?id=…" />
      <div>
        <p className="text-xs font-medium text-foreground/80">Réseaux sociaux</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {SOCIALS.map((s) => (
            <PlainInput key={s.key} value={draft.socials?.[s.key] ?? ''} placeholder={s.label}
              onChange={(v) => setOv((o) => ({ ...o, socials: { ...(o.socials ?? {}), [s.key]: v || undefined } }))} />
          ))}
        </div>
      </div>
    </>
  );
}
