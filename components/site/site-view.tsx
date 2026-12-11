// Rendu du SITE PUBLIC d'une app à partir de son modèle (lib/site-model.ts).
// Présentationnel : utilisé par la page publique (serveur) ET par l'aperçu en direct
// du builder (client, dans une iframe). Chaque bloc cite sa référence copiée.

import type { CSSProperties, ReactNode } from 'react';
import { AppStoreBadge, GooglePlayBadge } from '@/components/store-badges';
import { RevealController } from '@/components/site/reveal-controller';
import { SiteTopBar, GalleryScroller, StickyGetBar, MoreToggle, PreviewBridge } from '@/components/site/site-client';
import { shotSrc, type SiteModel, type Shot, type SectionModel, type StepModel, type RowModel, type Socials } from '@/lib/site-model';

// React 18.2 ne connaît pas encore `fetchPriority` : attribut HTML en minuscules.
const HIGH = { fetchpriority: 'high' } as Record<string, string>;

const WRAP = 'mx-auto max-w-[1200px] px-5 sm:px-8';

/* ─────────── Petites briques ─────────── */

// Capture d'écran : SANS cadre si c'est une capture marketing (elle a déjà son
// téléphone, comme sur visionbreak.app et Storepage dotsign), dans un cadre d'iPhone
// avec l'îlot dynamique si elle est brute (interrupteur du builder, spec A1.4).
function ShotImg({ shot, width, frame, priority = false, className = '', alt, sizes }: { shot: Shot; width: number; frame: boolean; priority?: boolean; className?: string; alt: string; sizes?: string }) {
  const ratio = shot.h && shot.w ? shot.h / shot.w : 2796 / 1290;
  const src = shotSrc(shot.tpl, width);
  const srcSet = shot.tpl.includes('{w}') ? `${shotSrc(shot.tpl, width)} 1x, ${shotSrc(shot.tpl, width * 2)} 2x` : undefined;
  const img = (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} srcSet={srcSet} sizes={sizes} alt={alt} width={width} height={Math.round(width * ratio)}
      loading={priority ? 'eager' : 'lazy'} decoding={priority ? 'sync' : 'async'}
      {...(priority ? HIGH : {})}
      className={`block h-auto w-full ${frame ? 'rounded-[calc(var(--r)-6px)]' : 'rounded-[var(--r)]'}`} />
  );
  if (!frame) {
    return <div className={`relative shadow-[0_30px_60px_-24px_rgba(10,20,40,0.45)] [--r:28px] ${className}`} style={{ borderRadius: 28 }}>{img}</div>;
  }
  return (
    <div className={`relative rounded-[34px] bg-[#0b0b0d] p-[7px] shadow-[0_30px_60px_-24px_rgba(10,20,40,0.5)] ring-1 ring-black/20 [--r:34px] ${className}`}>
      <span aria-hidden className="absolute left-1/2 top-[14px] z-10 h-[18px] w-[30%] -translate-x-1/2 rounded-full bg-black" />
      {img}
    </div>
  );
}

function Eyebrow({ children, center = false }: { children: ReactNode; center?: boolean }) {
  return (
    <p className={`flex items-center gap-3 text-[13px] font-bold text-[var(--ac-ink)] ${center ? 'justify-center' : ''}`}>
      <span aria-hidden className="h-[3px] w-6 rounded-full bg-[var(--ac)]" />{children}
    </p>
  );
}

function Stars({ value, className = '' }: { value: number; className?: string }) {
  return (
    <span className={`relative inline-block align-middle leading-none ${className}`} aria-label={`${value} sur 5`}>
      <span className="text-[var(--line)]">★★★★★</span>
      <span className="absolute inset-0 overflow-hidden text-amber-500" style={{ width: `${Math.max(0, Math.min(1, value / 5)) * 100}%` }}>★★★★★</span>
    </span>
  );
}

const GetButton = ({ href, className = '' }: { href: string; className?: string }) => (
  <a href={href} target="_blank" rel="noreferrer"
    className={`inline-flex items-center justify-center rounded-full bg-[var(--ac)] font-bold text-[var(--ac-on)] shadow-[inset_0_-3px_0_rgba(0,0,0,0.18)] transition hover:brightness-110 ${className}`}>
    Obtenir
  </a>
);

function Headline({ text, highlight, className, editKey }: { text: string; highlight: string; className: string; editKey: string }) {
  const i = highlight ? text.toLocaleLowerCase('fr').indexOf(highlight.toLocaleLowerCase('fr')) : -1;
  return (
    <h1 data-edit={editKey} className={className}>
      {i < 0 ? text : (
        <>
          {text.slice(0, i)}
          {/* Mot surligné en pastille d'accent, comme « Tes yeux » sur visionbreak.app. */}
          <span className="relative mx-[0.04em] inline-block -rotate-[1.5deg] rounded-[0.22em] bg-[var(--ac)] px-[0.16em] pb-[0.04em] text-[var(--ac-on)] shadow-[0_0.08em_0_var(--ac-deep)]">{text.slice(i, i + highlight.length)}</span>
          {text.slice(i + highlight.length)}
        </>
      )}
    </h1>
  );
}

/* ─────────── Héros (spec A1) ─────────── */

function HeroText({ m, center }: { m: SiteModel; center: boolean }) {
  const h = m.hero;
  return (
    <div className={center ? 'mx-auto max-w-3xl text-center' : 'max-w-[600px]'}>
      {h.pill && (
        <span data-edit="hero.positioning" className="inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--card)] px-3.5 py-1.5 text-[13px] font-semibold text-[var(--ink)] shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <span aria-hidden className="h-2 w-2 rounded-full bg-[var(--ac-raw)] ring-4 ring-[var(--ac-soft)]" />{h.pill}
        </span>
      )}
      {h.rating && (
        <p className={`mt-4 flex items-center gap-2 text-sm text-[var(--sub)] ${center ? 'justify-center' : ''}`}>
          <Stars value={+h.rating.value.replace(',', '.')} /> <strong className="text-[var(--ink)]">{h.rating.value}</strong> · {h.rating.count} sur l&apos;App Store
        </p>
      )}
      <Headline editKey="hero.tagline" text={h.headline} highlight={h.highlight}
        className={`mt-6 text-balance text-[44px] font-black leading-[1.02] tracking-[-0.045em] text-[var(--ink)] sm:text-[60px] lg:text-[74px] ${center ? 'mx-auto' : ''}`} />
      {h.subhead && (
        <p data-edit="hero.subhead" className={`mt-6 text-pretty text-[18px] leading-[1.55] text-[var(--sub)] line-clamp-4 sm:text-[19px] sm:line-clamp-none ${center ? 'mx-auto max-w-2xl' : 'max-w-[540px]'}`}>{h.subhead}</p>
      )}
      <div id="hero-cta" className={`mt-9 flex flex-wrap items-center gap-x-5 gap-y-4 ${center ? 'justify-center' : ''}`}>
        <AppStoreBadge href={m.appStoreUrl} lang="fr" />
        {m.playUrl && <GooglePlayBadge href={m.playUrl} lang="fr" />}
        {(h.trial || h.priceLine) && (
          <div data-edit="hero.offer" className="text-[15px] leading-snug">
            {h.trial && (
              <p className="flex items-center gap-2 font-medium text-[var(--ink)]">
                <svg viewBox="0 0 20 20" className="h-4 w-4 text-[var(--ac-ink)]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3" y="7.5" width="14" height="9.5" rx="1.5" /><path d="M2.5 7.5h15M10 7.5V17M10 7.5S8.6 3 6.4 3.6C4.6 4.1 5.6 7.5 10 7.5zm0 0s1.4-4.5 3.6-3.9c1.8.5.8 3.9-3.6 3.9z" /></svg>
                {h.trial}
              </p>
            )}
            {h.priceLine && <p className={`text-[var(--sub)] ${h.trial ? 'mt-0.5 text-[13px] pl-6' : ''}`}>{h.priceLine}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

// Panneau d'accent derrière l'écran : la couleur de l'icône en dégradé et une trame de
// points, comme le visuel du héros de visionbreak.app (visionbreak-desktop-01) et le
// fond tiré de l'icône de Storestand (ex-storestand-hearapy-desktop-01).
function AccentPanel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`relative overflow-hidden rounded-[36px] sm:rounded-[44px] ${className}`}
      style={{ background: 'linear-gradient(170deg, var(--ac-light) 0%, var(--ac-raw) 62%, var(--ac) 100%)' }}>
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-50" style={{ backgroundImage: 'radial-gradient(rgba(255,255,255,0.35) 1px, transparent 1.2px)', backgroundSize: '18px 18px' }} />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1/2" style={{ background: 'radial-gradient(60% 80% at 50% 0%, rgba(255,255,255,0.35), transparent 70%)' }} />
      {children}
    </div>
  );
}

function HeroVisual({ m }: { m: SiteModel }) {
  const h = m.hero;
  if (h.image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={h.image} alt={m.shortName} {...HIGH} className="w-full rounded-[36px] object-cover shadow-2xl ring-1 ring-black/5" />
    );
  }
  if (!h.shots.length) {
    return (
      <AccentPanel className="flex aspect-square items-center justify-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {m.icon && <img src={m.icon} alt={m.shortName} className="h-32 w-32 rounded-[30px] shadow-2xl" />}
      </AccentPanel>
    );
  }
  return (
    <AccentPanel className="flex items-center justify-center px-6 py-10 sm:py-14 lg:min-h-[640px]">
      <div className="w-[min(72vw,330px)] max-h-[60vh] sm:max-h-none" style={{ maxWidth: 'min(330px, calc(60vh * 0.46))' }}>
        <ShotImg shot={h.shots[0]} width={360} frame={h.deviceFrame} priority alt={`${m.shortName} sur iPhone`} />
      </div>
    </AccentPanel>
  );
}

// Vitrine 3 écrans en éventail (Pushscroll indie-pushscroll-desktop-01, Showcase de
// Storestand storestand-desktop-05).
function Fan({ m, size = 300 }: { m: SiteModel; size?: number }) {
  const s = m.hero.shots;
  if (s.length < 2) return <HeroVisual m={m} />;
  return (
    <div className="relative flex items-center justify-center py-6">
      <div aria-hidden className="pointer-events-none absolute inset-x-[10%] top-[12%] bottom-[8%] rounded-full blur-3xl" style={{ background: 'radial-gradient(closest-side, var(--ac-glow), transparent)' }} />
      {s[1] && <div className="relative z-0 -mr-[14%] hidden w-[31%] translate-y-[6%] -rotate-[7deg] opacity-95 sm:block" style={{ maxWidth: size * 0.86 }}><ShotImg shot={s[1]} width={300} frame={m.hero.deviceFrame} alt={`${m.shortName}, écran 2`} /></div>}
      <div className="relative z-10 w-[62%] sm:w-[36%]" style={{ maxWidth: size }}><ShotImg shot={s[0]} width={360} frame={m.hero.deviceFrame} priority alt={`${m.shortName} sur iPhone`} /></div>
      {s[2] && <div className="relative z-0 -ml-[14%] hidden w-[31%] translate-y-[6%] rotate-[7deg] opacity-95 sm:block" style={{ maxWidth: size * 0.86 }}><ShotImg shot={s[2]} width={300} frame={m.hero.deviceFrame} alt={`${m.shortName}, écran 3`} /></div>}
    </div>
  );
}

function Hero({ m }: { m: SiteModel }) {
  const L = m.hero.layout;
  if (L === 'centered') {
    // Centré (one sec, Things) : texte au centre, le vrai écran juste en dessous.
    return (
      <section className={`${WRAP} pb-16 pt-12 sm:pt-20`}>
        <HeroText m={m} center />
        <div className="mx-auto mt-14 max-w-[980px]">
          {m.hero.shots[0] && !m.hero.image ? (
            <AccentPanel className="flex h-[440px] justify-center overflow-hidden px-6 pt-12 sm:h-[540px]">
              <div className="w-[min(70vw,320px)]"><ShotImg shot={m.hero.shots[0]} width={360} frame={m.hero.deviceFrame} priority alt={`${m.shortName} sur iPhone`} /></div>
            </AccentPanel>
          ) : <HeroVisual m={m} />}
        </div>
      </section>
    );
  }
  if (L === 'showcase') {
    return (
      <section className={`${WRAP} pb-14 pt-12 sm:pt-20`}>
        <HeroText m={m} center />
        <div className="mx-auto mt-10 max-w-[1000px]"><Fan m={m} /></div>
      </section>
    );
  }
  if (L === 'spotlight') {
    // Icône en vedette (Spotlight de Storestand, Things indie-things-desktop-01).
    return (
      <section className={`${WRAP} pb-14 pt-14 sm:pt-20`}>
        {m.icon && (
          <div className="relative mx-auto mb-8 h-28 w-28 sm:h-32 sm:w-32">
            <div aria-hidden className="absolute -inset-10 rounded-full blur-2xl" style={{ background: 'radial-gradient(closest-side, var(--ac-glow), transparent)' }} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={m.icon} alt={m.shortName} width={128} height={128} {...HIGH} className="relative h-full w-full rounded-[28%] shadow-[0_20px_40px_-12px_rgba(0,0,0,0.35)] ring-1 ring-black/5" />
          </div>
        )}
        <HeroText m={m} center />
        {m.hero.shots.length > 0 && <div className="mx-auto mt-10 max-w-[900px]"><Fan m={m} size={260} /></div>}
      </section>
    );
  }
  // Split (défaut) et Split inversé : texte d'un côté, le vrai écran de l'autre
  // (visionbreak-desktop-01, indie-pushscroll-desktop-01, indie-calai-desktop-01).
  return (
    <section className={`${WRAP} pb-16 pt-8 sm:pt-12 lg:pb-24 lg:pt-14`}>
      <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,540px)] lg:gap-14">
        <div className={L === 'reversed' ? 'lg:order-2' : ''}><HeroText m={m} center={false} /></div>
        <div className={L === 'reversed' ? 'lg:order-1' : ''}><HeroVisual m={m} /></div>
      </div>
    </section>
  );
}

/* ─────────── Sections ─────────── */

// Phrase « problème » : 1re phrase à l'encre, la 2e en couleur d'accent, le reste en
// sous-texte (visionbreak-desktop-02 « Le scroll n'a pas de fin. Vision Break en met
// une. » ; grande phrase centrée de Pushscroll, indie-pushscroll-desktop-02).
function Statement({ s }: { s: Extract<SectionModel, { kind: 'statement' }> }) {
  const parts = s.rest ? s.rest.match(/[^.!?…]+[.!?…]+[»"]?\s*/g) ?? [s.rest] : [];
  const accent = parts[0]?.trim() ?? '';
  const after = parts.slice(1).join('').trim();
  const long = (s.lead + accent).length > 110;
  return (
    <section data-reveal className={`${WRAP} py-16 sm:py-24`}>
      <h2 data-edit="statement" className={`max-w-[1000px] text-balance font-black tracking-[-0.04em] text-[var(--ink)] ${long ? 'text-[32px] leading-[1.12] sm:text-[44px]' : 'text-[40px] leading-[1.05] sm:text-[64px]'}`}>
        {s.lead}{accent && <> <span className="text-[var(--ac-ink)]">{accent}</span></>}
      </h2>
      {after && <p className="mt-6 max-w-[620px] text-[18px] leading-[1.6] text-[var(--sub)] sm:text-[19px]">{after}</p>}
    </section>
  );
}

// Comment ça marche : cartes numérotées 01, 02, 03 avec un vrai écran, dans un grand
// bloc arrondi (visionbreak-desktop-02/03, visionbreak-mobile-03 ; Brick).
function StepCard({ st, m }: { st: StepModel; m: SiteModel }) {
  return (
    <li data-edit={`how.${st.key}`} className="flex flex-col overflow-hidden rounded-[30px] border border-[var(--line)] bg-[var(--card)] p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      {(st.image || st.shot) && (
        <div className="relative h-[300px] overflow-hidden rounded-[22px] sm:h-[340px]" style={{ background: 'linear-gradient(170deg, var(--ac-light), var(--ac-raw))' }}>
          {st.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={st.image} alt={st.title} loading="lazy" className="h-full w-full object-cover" />
          ) : st.shot && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shotSrc(st.shot.tpl, 420)} alt={st.title} loading="lazy" width={420} height={Math.round(420 * st.shot.h / st.shot.w)} className="absolute inset-x-0 top-0 mx-auto w-[86%] max-w-[340px] rounded-b-none rounded-t-[22px] pt-0 sm:w-full sm:max-w-none" style={{ objectFit: 'cover', objectPosition: 'top' }} />
          )}
        </div>
      )}
      <div className="px-3 pb-4 pt-6">
        <p className="text-[15px] font-extrabold text-[var(--ac-ink)]">{st.n}</p>
        <h3 className="mt-2 text-balance text-[23px] font-extrabold leading-[1.15] tracking-[-0.02em] text-[var(--ink)] sm:text-[25px]">{st.title}</h3>
        {st.text && <p className="mt-3 text-[16px] leading-[1.6] text-[var(--sub)]">{st.text}</p>}
      </div>
    </li>
  );
}

function How({ s, m }: { s: Extract<SectionModel, { kind: 'how' }>; m: SiteModel }) {
  return (
    <section id="comment" data-reveal className="scroll-mt-20 px-2 sm:px-4">
      <div className="mx-auto max-w-[1408px] rounded-[40px] bg-[var(--panel)] py-16 sm:rounded-[48px] sm:py-24">
        <div className={WRAP}>
          <Eyebrow>{s.eyebrow}</Eyebrow>
          <h2 data-edit="how.title" className="mt-4 max-w-[760px] text-balance text-[36px] font-black leading-[1.04] tracking-[-0.04em] text-[var(--ink)] sm:text-[56px]">{s.title}</h2>
          <ol className={`mt-12 grid gap-5 ${s.steps.length >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'} ${s.steps.length === 4 ? 'lg:grid-cols-4' : ''}`}>
            {s.steps.map((st) => <StepCard key={st.key} st={st} m={m} />)}
          </ol>
        </div>
      </div>
    </section>
  );
}

// Rangées alternées « fonction + vrai écran » : pastille, titre, paragraphe court,
// 3 puces cochées, l'écran de l'autre côté (indie-pushscroll-desktop-03,
// ex-applander-brezel-desktop-03/04).
function Row({ r, m }: { r: RowModel; m: SiteModel }) {
  const text = (
    <div className={r.shot ? '' : 'mx-auto max-w-2xl text-center'}>
      {r.pill && <span className="inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--card)] px-3.5 py-1.5 text-[13px] font-semibold text-[var(--ink)]"><span className="h-1.5 w-1.5 rounded-full bg-[var(--ac-raw)]" />{r.pill}</span>}
      <h3 className={`text-balance text-[32px] font-black leading-[1.06] tracking-[-0.035em] text-[var(--ink)] sm:text-[44px] ${r.pill ? 'mt-5' : ''}`}>{r.title}</h3>
      {r.text && <p className="mt-5 max-w-[520px] text-[18px] leading-[1.6] text-[var(--sub)]">{r.text}</p>}
      {r.bullets.length > 0 && (
        <ul className={`mt-7 space-y-4 ${r.shot ? '' : 'inline-block text-left'}`}>
          {r.bullets.map((b, i) => (
            <li key={i} className="flex gap-3.5">
              <span className="mt-[3px] flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--ac)] text-[var(--ac-on)]">
                <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m5 10.5 3.2 3.2L15 7" /></svg>
              </span>
              <p className="text-[17px] leading-[1.55] text-[var(--ink)]">
                {b.lead ? <><strong className="font-bold">{b.lead}</strong> <span className="text-[var(--sub)]">{b.text}</span></> : b.text}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
  if (!r.shot) return <div data-edit={`features.${r.key}`} className="py-6">{text}</div>;
  return (
    <div data-edit={`features.${r.key}`} className="grid items-center gap-10 md:grid-cols-2 md:gap-16">
      <div className={r.flip ? 'md:order-2' : ''}>
        <div className="relative flex justify-center rounded-[36px] bg-[var(--panel)] px-6 py-10 sm:py-14">
          <div aria-hidden className="pointer-events-none absolute inset-8 rounded-full blur-3xl" style={{ background: 'radial-gradient(closest-side, var(--ac-glow), transparent)' }} />
          <div className="relative w-[min(66vw,290px)]"><ShotImg shot={r.shot} width={320} frame={m.hero.deviceFrame} alt={r.title} /></div>
        </div>
      </div>
      <div className={r.flip ? 'md:order-1' : ''}>{text}</div>
    </div>
  );
}

function Features({ s, m }: { s: Extract<SectionModel, { kind: 'features' }>; m: SiteModel }) {
  return (
    <section id="fonctionnalites" data-reveal className={`${WRAP} scroll-mt-20 py-20 sm:py-28`}>
      <div className="space-y-20 sm:space-y-28">
        {s.rows.map((r) => <Row key={r.key} r={r} m={m} />)}
      </div>
    </section>
  );
}

// Galerie : « Les vrais écrans. », carrousel bord à bord, une seule couche de cadre,
// flèches dès 768 px (visionbreak-desktop-07/08).
function Gallery({ s, m }: { s: Extract<SectionModel, { kind: 'gallery' }>; m: SiteModel }) {
  return (
    <section id="ecrans" data-reveal className="scroll-mt-20 overflow-hidden py-16 sm:py-24">
      <GalleryScroller label={s.title} header={<>
        <Eyebrow>Écrans</Eyebrow>
        <h2 data-edit="gallery.title" className="mt-4 text-balance text-[36px] font-black leading-[1.04] tracking-[-0.04em] text-[var(--ink)] sm:text-[52px]">{s.title}</h2>
      </>}>
        {s.shots.map((sh, i) => (
          <div key={i} data-card className="w-[75vw] shrink-0 snap-start sm:w-[280px]">
            <ShotImg shot={sh} width={300} frame={m.hero.deviceFrame} priority={false} alt={`${m.shortName}, écran ${i + 1}`} />
          </div>
        ))}
      </GalleryScroller>
    </section>
  );
}

// Lauriers (Things « App Store Awards », Opal), presse (Brick), créateurs (one sec),
// chiffres AVEC source numérotée (one sec indie-onesec-desktop-02).
function Laurel({ flip = false }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 24 48" className={`h-12 w-6 text-[var(--ink)] ${flip ? '-scale-x-100' : ''}`} fill="currentColor" aria-hidden>
      {[6, 14, 22, 30, 38].map((y, i) => <ellipse key={i} cx={14 - i * 0.6} cy={y} rx="3" ry="6.5" transform={`rotate(${-38 + i * 9} ${14 - i * 0.6} ${y})`} opacity={0.9} />)}
    </svg>
  );
}

function Proof({ s }: { s: Extract<SectionModel, { kind: 'proof' }> }) {
  return (
    <section data-reveal data-edit="proof" className={`${WRAP} space-y-16 py-16 sm:py-20`}>
      {s.awards.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-x-12 gap-y-6">
          {s.awards.map((a, i) => (
            <div key={i} className="flex items-center gap-2">
              <Laurel />
              <div className="text-center leading-tight"><p className="text-[15px] font-extrabold text-[var(--ink)]">{a.title}</p>{a.detail && <p className="text-[12px] text-[var(--sub)]">{a.detail}</p>}</div>
              <Laurel flip />
            </div>
          ))}
        </div>
      )}
      {s.stats.length > 0 && (
        <div>
          <div className="grid gap-8 text-center sm:grid-cols-3">
            {s.stats.map((st, i) => (
              <div key={i}>
                <p className="text-[44px] font-black tracking-[-0.04em] text-[var(--ink)]">{st.value}<sup className="ml-1 text-[14px] font-bold text-[var(--ac-ink)]">[{i + 1}]</sup></p>
                <p className="mt-1 text-[15px] text-[var(--sub)]">{st.label}</p>
              </div>
            ))}
          </div>
          <ol className="mx-auto mt-8 max-w-3xl space-y-1 text-[12px] text-[var(--sub)]">
            {s.stats.map((st, i) => <li key={i}>[{i + 1}] {st.url ? <a href={st.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">{st.source}</a> : st.source}</li>)}
          </ol>
        </div>
      )}
      {s.press.length > 0 && (
        <div className="grid gap-5 md:grid-cols-3">
          {s.press.map((p, i) => (
            <figure key={i} className="rounded-[26px] border border-[var(--line)] bg-[var(--card)] p-6">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {p.logo ? <img src={p.logo} alt={p.name} className="h-7 w-auto opacity-80" loading="lazy" /> : <p className="text-[15px] font-black uppercase tracking-wide text-[var(--ink)]">{p.name}</p>}
              <blockquote className="mt-4 text-[17px] leading-[1.5] text-[var(--ink)]">« {p.quote} »</blockquote>
              {p.url && <a href={p.url} target="_blank" rel="noreferrer" className="mt-4 inline-block text-[13px] font-semibold text-[var(--ac-ink)]">Lire l&apos;article</a>}
            </figure>
          ))}
        </div>
      )}
      {s.creators.map((c, i) => (
        <figure key={i} className="mx-auto grid max-w-4xl items-center gap-8 rounded-[32px] bg-[var(--panel)] p-8 sm:grid-cols-[160px_1fr] sm:p-10">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {c.photo ? <img src={c.photo} alt={c.name} loading="lazy" className="h-40 w-40 rounded-[28px] object-cover" /> : <div />}
          <div>
            <blockquote className="text-balance text-[24px] font-bold leading-[1.3] tracking-[-0.02em] text-[var(--ink)]">« {c.quote} »</blockquote>
            <figcaption className="mt-4 text-[15px] text-[var(--sub)]"><strong className="text-[var(--ink)]">{c.name}</strong>{c.role ? `, ${c.role}` : ''}{c.video && <> · <a href={c.video} target="_blank" rel="noreferrer" className="font-semibold text-[var(--ac-ink)]">Regarder la vidéo</a></>}</figcaption>
          </div>
        </figure>
      ))}
    </section>
  );
}

// Avis : citation, étoiles, pseudo, pays, date et source « App Store » (Structured).
function Reviews({ s }: { s: Extract<SectionModel, { kind: 'reviews' }> }) {
  const card = (r: (typeof s.items)[number]) => (
    <figure key={r.id} className="flex flex-col rounded-[26px] border border-[var(--line)] bg-[var(--card)] p-6">
      <div className="flex items-center justify-between gap-3 text-[12px] text-[var(--sub)]">
        <Stars value={r.rating} className="text-[15px]" />
        <span>App Store · {r.countryName}</span>
      </div>
      {r.title && <figcaption className="mt-4 text-[17px] font-bold text-[var(--ink)]">{r.title}</figcaption>}
      <blockquote className="mt-2 flex-1 text-[15px] leading-[1.6] text-[var(--sub)]">{r.text}</blockquote>
      <p className="mt-4 text-[13px] font-semibold text-[var(--ink)]">{r.author}{r.dateLabel && <span className="font-normal text-[var(--sub)]"> · {r.dateLabel}</span>}</p>
    </figure>
  );
  return (
    <section id="avis" data-reveal data-edit="reviews" className={`${WRAP} scroll-mt-20 py-16 sm:py-24`}>
      <Eyebrow>Avis</Eyebrow>
      <h2 className="mt-4 text-[36px] font-black leading-[1.04] tracking-[-0.04em] text-[var(--ink)] sm:text-[52px]">{s.title}</h2>
      {s.rating && <p className="mt-3 flex items-center gap-2 text-[15px] text-[var(--sub)]"><Stars value={+s.rating.value.replace(',', '.')} /> <strong className="text-[var(--ink)]">{s.rating.value}</strong> · {s.rating.count} sur l&apos;App Store</p>}
      <MoreToggle more={<div className="mt-5 grid gap-5 md:grid-cols-3">{s.items.slice(3).map(card)}</div>}>
        <div className="mt-10 grid gap-5 md:grid-cols-3">{s.items.slice(0, 3).map(card)}</div>
      </MoreToggle>
    </section>
  );
}

// Nouveautés (fenêtre « What's New » à chaque version de Storestand) : notes de version.
function WhatsNew({ s }: { s: Extract<SectionModel, { kind: 'whatsnew' }> }) {
  return (
    <section id="nouveautes" data-reveal className={`${WRAP} scroll-mt-20 py-12`}>
      <div className="mx-auto max-w-[860px] rounded-[30px] border border-[var(--line)] bg-[var(--card)] p-7 sm:p-10">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-[24px] font-black tracking-[-0.03em] text-[var(--ink)]">Nouveautés de la version {s.version}</h2>
          {s.date && <p className="text-[14px] text-[var(--sub)]">{s.date}</p>}
        </div>
        <ul className="mt-5 space-y-2.5">
          {s.notes.map((n, i) => <li key={i} className="flex gap-3 text-[16px] leading-[1.55] text-[var(--sub)]"><span aria-hidden className="mt-[10px] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--ac-raw)]" />{n}</li>)}
        </ul>
      </div>
    </section>
  );
}

// FAQ en 2 colonnes : titre et email à gauche, accordéon à droite (visionbreak-desktop-08/09).
function Faq({ s, m }: { s: Extract<SectionModel, { kind: 'faq' }>; m: SiteModel }) {
  return (
    <section id="faq" data-reveal className={`${WRAP} scroll-mt-20 py-20 sm:py-28`}>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,420px)_1fr] lg:gap-20">
        <div>
          <Eyebrow>FAQ</Eyebrow>
          <h2 className="mt-4 text-[44px] font-black leading-[1] tracking-[-0.045em] text-[var(--ink)] sm:text-[64px]">{s.title}</h2>
          <p data-edit="footer.email" className="mt-6 text-[18px] leading-[1.6] text-[var(--sub)]">
            Une autre question ? {s.email
              ? <>Écris-nous à <a href={`mailto:${s.email}`} className="font-medium text-[var(--ac-ink)] underline underline-offset-4">{s.email}</a>, on répond.</>
              : <>Passe par la <a href={s.contactHref} className="font-medium text-[var(--ac-ink)] underline underline-offset-4">page Contact</a>.</>}
          </p>
        </div>
        <div className="border-t border-[var(--line)]" data-edit="faq">
          {s.items.map((it) => (
            <details key={it.id} className="group border-b border-[var(--line)]">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 text-[19px] font-bold tracking-[-0.01em] text-[var(--ink)] [&::-webkit-details-marker]:hidden">
                <span className="flex items-center gap-3">
                  {it.q}
                  {m.preview && !it.ok && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">À valider</span>}
                </span>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--panel)] text-[var(--ink)] transition-transform group-open:rotate-45">
                  <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M10 4v12M4 10h12" /></svg>
                </span>
              </summary>
              <div className="pb-6 pr-12 text-[16px] leading-[1.65] text-[var(--sub)]">
                <p>{it.a}</p>
                {it.link && <a href={it.link.href} target="_blank" rel="noreferrer" className="mt-3 inline-block font-semibold text-[var(--ac-ink)]">{it.link.label} →</a>}
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

// « Lire la description complète », replié (le « … more » de Storepage dotsign).
function Description({ s }: { s: Extract<SectionModel, { kind: 'description' }> }) {
  const blocks = [s.structure.intro, ...s.structure.blocks];
  return (
    <section data-reveal className={`${WRAP} pb-6`}>
      <details className="group mx-auto max-w-[860px] rounded-[26px] border border-[var(--line)] bg-[var(--card)]">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-7 py-5 text-[16px] font-bold text-[var(--ink)] [&::-webkit-details-marker]:hidden">
          Lire la description complète
          <svg viewBox="0 0 20 20" className="h-4 w-4 text-[var(--sub)] transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 7.5 5 5 5-5" /></svg>
        </summary>
        <div className="space-y-5 border-t border-[var(--line)] px-7 pb-8 pt-6 text-[15px] leading-[1.65] text-[var(--sub)]">
          {blocks.map((b, i) => (
            <div key={i}>
              {b.heading && <h3 className="mb-2 text-[13px] font-extrabold uppercase tracking-[0.08em] text-[var(--ink)]">{b.heading}</h3>}
              {b.paras.map((p, k) => <p key={k} className="mb-2 break-words">{p}</p>)}
              {b.numbered.length > 0 && <ol className="list-decimal space-y-1 pl-5">{b.numbered.map((n, k) => <li key={k}>{n}</li>)}</ol>}
              {b.bullets.length > 0 && <ul className="list-disc space-y-1 pl-5">{b.bullets.map((n, k) => <li key={k}>{n}</li>)}</ul>}
            </div>
          ))}
        </div>
      </details>
    </section>
  );
}

function Custom({ s }: { s: Extract<SectionModel, { kind: 'custom' }> }) {
  const paras = (s.section.body ?? '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  return (
    <section data-reveal data-edit={s.key} className={`${WRAP} py-16 sm:py-20`}>
      <div className={s.section.image ? 'grid items-center gap-12 md:grid-cols-2' : 'mx-auto max-w-2xl'}>
        <div className={s.flip ? 'md:order-2' : ''}>
          {s.section.title && <h2 className="text-balance text-[32px] font-black leading-[1.06] tracking-[-0.035em] text-[var(--ink)] sm:text-[44px]">{s.section.title}</h2>}
          <div className="mt-5 space-y-4">{paras.map((p, k) => <p key={k} className="text-[18px] leading-[1.6] text-[var(--sub)]">{p}</p>)}</div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {s.section.image && <img src={s.section.image} alt={s.section.title || ''} loading="lazy" className={`w-full rounded-[32px] object-cover shadow-lg ${s.flip ? 'md:order-1' : ''}`} />}
      </div>
    </section>
  );
}

// Bandeau final sur la couleur de l'app, badge en français (visionbreak-desktop-10).
function Cta({ s, m }: { s: Extract<SectionModel, { kind: 'cta' }>; m: SiteModel }) {
  return (
    <section id="final-cta" data-reveal className="px-2 pb-4 pt-10 sm:px-4">
      <AccentPanel className="mx-auto max-w-[1408px] px-6 py-20 text-center sm:py-28">
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {m.icon && <img src={m.icon} alt={m.shortName} width={88} height={88} loading="lazy" className="mx-auto mb-7 h-[88px] w-[88px] rounded-[22px] shadow-[0_20px_40px_-14px_rgba(0,0,0,0.45)] ring-1 ring-white/30" />}
          <h2 data-edit="cta.title" className="mx-auto max-w-3xl text-balance text-[40px] font-black leading-[1.02] tracking-[-0.045em] text-white [text-shadow:0_2px_24px_rgba(0,0,0,0.12)] sm:text-[64px]">{s.title}</h2>
          {s.offer && <p className="mt-5 text-[18px] font-medium text-white/90">{s.offer}</p>}
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <AppStoreBadge href={m.appStoreUrl} lang="fr" />
            {m.playUrl && <GooglePlayBadge href={m.playUrl} lang="fr" />}
          </div>
        </div>
      </AccentPanel>
    </section>
  );
}

/* ─────────── En-tête, pied de page ─────────── */

const SOCIAL_PATHS: Record<keyof Socials, string> = {
  instagram: 'M12 7.3a4.7 4.7 0 1 0 0 9.4 4.7 4.7 0 0 0 0-9.4zm0 7.7a3 3 0 1 1 0-6 3 3 0 0 1 0 6zm6-7.9a1.1 1.1 0 1 1-2.2 0 1.1 1.1 0 0 1 2.2 0zM12 4.6c2.4 0 2.7 0 3.6.1 2.4.1 3.6 1.3 3.7 3.7.1.9.1 1.2.1 3.6s0 2.7-.1 3.6c-.1 2.4-1.3 3.6-3.7 3.7-.9.1-1.2.1-3.6.1s-2.7 0-3.6-.1c-2.4-.1-3.6-1.3-3.7-3.7-.1-.9-.1-1.2-.1-3.6s0-2.7.1-3.6C4.8 6 6 4.8 8.4 4.7c.9-.1 1.2-.1 3.6-.1zM12 3c-2.4 0-2.8 0-3.7.1-3.3.1-5.1 2-5.2 5.2C3 9.2 3 9.6 3 12s0 2.8.1 3.7c.1 3.3 2 5.1 5.2 5.2.9.1 1.3.1 3.7.1s2.8 0 3.7-.1c3.3-.1 5.1-2 5.2-5.2.1-.9.1-1.3.1-3.7s0-2.8-.1-3.7c-.1-3.3-2-5.1-5.2-5.2C14.8 3 14.4 3 12 3z',
  tiktok: 'M16.6 5.8A4.3 4.3 0 0 1 15.5 3h-3.1v12.4a2.6 2.6 0 1 1-2.6-2.6c.3 0 .5 0 .8.1V9.7a5.7 5.7 0 1 0 4.9 5.7V9.1a7.4 7.4 0 0 0 4.3 1.4V7.4a4.3 4.3 0 0 1-3.2-1.6z',
  youtube: 'M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2C2 8.8 2 12 2 12s0 3.2.4 4.8a2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8c.4-1.6.4-4.8.4-4.8s0-3.2-.4-4.8zM10 15V9l5.2 3L10 15z',
  x: 'M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.2-8.3L2 3h6.4l4.4 5.8L17.8 3zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5z',
  facebook: 'M13.5 21v-7.5H16l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.5V4.4c-.3 0-1.2-.1-2.2-.1-2.2 0-3.8 1.4-3.8 3.9v2.3H8v3h2.5V21h3z',
  linkedin: 'M6.9 8.8H3.6V20h3.3V8.8zM5.3 3.6a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8zM20.4 13.7c0-3-1.6-5.2-4.6-5.2-1.4 0-2.4.8-2.8 1.6V8.8H9.8V20h3.3v-5.6c0-1.5.3-2.9 2.1-2.9s1.8 1.7 1.8 3V20h3.4v-6.3z',
};

function Header({ m }: { m: SiteModel }) {
  return (
    <SiteTopBar>
      <div className={`${WRAP} flex h-[68px] items-center justify-between gap-4 sm:h-[76px]`}>
        <a href={m.base} className="flex min-w-0 items-center gap-2.5" data-edit="hero.shortName">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {m.icon && <img src={m.icon} alt="" width={40} height={40} className="h-9 w-9 shrink-0 rounded-[10px] ring-1 ring-black/5 sm:h-10 sm:w-10 sm:rounded-[11px]" />}
          <span className="truncate text-[18px] font-extrabold tracking-[-0.02em] text-[var(--ink)] sm:text-[19px]">{m.shortName}</span>
        </a>
        <nav className="hidden items-center gap-8 md:flex">
          {m.nav.map((l) => <a key={l.href} href={l.href} className="text-[15px] font-semibold text-[var(--sub)] transition-colors hover:text-[var(--ink)]">{l.label}</a>)}
        </nav>
        <GetButton href={m.appStoreUrl} className="h-10 shrink-0 px-5 text-[15px] sm:h-11 sm:px-6" />
      </div>
    </SiteTopBar>
  );
}

function Footer({ m }: { m: SiteModel }) {
  const f = m.footer;
  return (
    <footer className="pb-28 pt-16 md:pb-14" data-edit="footer">
      <div className={WRAP}>
        <div className="grid grid-cols-2 gap-x-8 gap-y-10 md:grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,1fr))] md:gap-12">
          <div className="col-span-2 md:col-span-1">
            <a href={m.base} className="flex items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {m.icon && <img src={m.icon} alt="" width={40} height={40} loading="lazy" className="h-10 w-10 rounded-[11px] ring-1 ring-black/5" />}
              <span className="text-[19px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">{m.shortName}</span>
            </a>
            {f.tagline && <p className="mt-4 max-w-[320px] text-[15px] leading-[1.55] text-[var(--sub)]">{f.tagline}</p>}
            {f.socials.length > 0 && (
              <div className="mt-5 flex gap-2.5">
                {f.socials.map((s) => (
                  <a key={s.kind} href={s.href} target="_blank" rel="noreferrer" aria-label={s.kind} className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-[var(--line)] bg-[var(--card)] text-[var(--ink)] transition hover:border-[var(--ac-line)] hover:text-[var(--ac-ink)]">
                    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="currentColor"><path d={SOCIAL_PATHS[s.kind]} /></svg>
                  </a>
                ))}
              </div>
            )}
          </div>
          {f.columns.map((c) => (
            <div key={c.title}>
              <p className="text-[13px] font-bold text-[var(--sub)]">{c.title}</p>
              <ul className="mt-4 space-y-3">
                {c.links.map((l) => (
                  <li key={l.href}><a href={l.href} {...(l.external ? { target: '_blank', rel: 'noreferrer' } : {})} className="text-[15px] text-[var(--ink)] opacity-85 transition hover:text-[var(--ac-ink)] hover:opacity-100">{l.label}</a></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-14 space-y-2 border-t border-[var(--line)] pt-7 text-[13px] leading-[1.6] text-[var(--sub)]">
          <p>{f.copyright}{f.disclaimer ? ` ${f.disclaimer}` : ''}</p>
          <p>{f.trademark}</p>
          {f.credit && <p><a href="https://appolyn.io" target="_blank" rel="noreferrer" className="transition hover:text-[var(--ink)]">Site créé avec Appolyn</a></p>}
        </div>
      </div>
    </footer>
  );
}

/* ─────────── Page complète ─────────── */

export function SiteView({ m, children }: { m: SiteModel; children?: ReactNode }) {
  const body = m.sections.map((s) => {
    switch (s.kind) {
      case 'statement': return <Statement key={s.key} s={s} />;
      case 'how': return <How key={s.key} s={s} m={m} />;
      case 'features': return <Features key={s.key} s={s} m={m} />;
      case 'gallery': return <Gallery key={s.key} s={s} m={m} />;
      case 'proof': return <Proof key={s.key} s={s} />;
      case 'reviews': return <Reviews key={s.key} s={s} />;
      case 'whatsnew': return <WhatsNew key={s.key} s={s} />;
      case 'faq': return <Faq key={s.key} s={s} m={m} />;
      case 'description': return <Description key={s.key} s={s} />;
      case 'custom': return <Custom key={s.key} s={s} />;
      case 'cta': return <Cta key={s.key} s={s} m={m} />;
      default: return null;
    }
  });
  return (
    <div style={m.theme.vars as unknown as CSSProperties} className={`min-h-screen bg-[var(--surface)] font-sans text-[var(--ink)] antialiased ${m.theme.dark ? 'dark-site' : ''}`}>
      {!m.preview && <RevealController />}
      {m.preview && <PreviewBridge />}
      <Header m={m} />
      <main>
        <Hero m={m} />
        {children}
        {body}
      </main>
      <Footer m={m} />
      <StickyGetBar>
        <div className="flex h-16 items-center gap-3 rounded-[22px] border border-[var(--line)] bg-[var(--card)] py-2 pl-2 pr-2 shadow-[0_12px_40px_-12px_rgba(0,0,0,0.35)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {m.icon && <img src={m.icon} alt="" width={48} height={48} className="h-12 w-12 rounded-[12px]" />}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[16px] font-extrabold tracking-[-0.01em] text-[var(--ink)]">{m.shortName}</p>
            {m.sticky.line && <p className="truncate text-[13px] text-[var(--sub)]">{m.sticky.line}</p>}
          </div>
          <GetButton href={m.appStoreUrl} className="h-11 shrink-0 px-6 text-[16px]" />
        </div>
      </StickyGetBar>
    </div>
  );
}

/** En-tête + pied de page seuls, pour les pages annexes (Contact, Confidentialité…). */
export function SiteFrame({ m, children }: { m: SiteModel; children: ReactNode }) {
  return (
    <div style={m.theme.vars as unknown as CSSProperties} className="min-h-screen bg-[var(--surface)] font-sans text-[var(--ink)] antialiased">
      <Header m={m} />
      <main>{children}</main>
      <Footer m={m} />
    </div>
  );
}
