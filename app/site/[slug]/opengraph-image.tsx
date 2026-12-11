import { ImageResponse } from 'next/server';
import { loadSite } from '@/lib/server/site-load';
import { shotSrc } from '@/lib/site-model';

// Image de PARTAGE (Open Graph) du site public d'une app, tirée du MÊME modèle que la
// page : nom court, titre (H1), couleur de l'icône, vraie capture sur un panneau de
// couleur (la mise en scène du héros de visionbreak.app). La note n'apparaît que
// au-dessus du seuil de preuve sociale, comme sur la page. ImageResponse vient de
// `next/server` (pas de `next/og` en 13.5) ; Satori ne lit pas les variables CSS ni
// le WebP : couleurs concrètes et captures en JPEG.

export const runtime = 'nodejs';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const revalidate = 3600;
export const alt = "Aperçu de l'app";

export default async function OgImage({ params }: { params: { slug: string } }) {
  const { model: m } = await loadSite(params.slug, { reviews: false });
  const accent = m?.theme.accent ?? '#4f46e5';
  const raw = m?.theme.accentRaw ?? accent;
  const name = m?.shortName ?? 'App';
  const headline = m?.hero.headline ?? '';
  const sub = m?.hero.subhead ?? '';
  const shot = m?.hero.shots[0] ?? m?.sections.flatMap((s) => (s.kind === 'gallery' ? s.shots : []))[0];
  const shotUrl = shot ? shotSrc(shot.tpl, 460).replace(/\.webp$/, '.jpg') : '';
  const offer = m?.hero.trial || m?.hero.priceLine || '';

  return new ImageResponse(
    (
      <div style={{ display: 'flex', width: '100%', height: '100%', background: '#fafaf8', fontFamily: 'sans-serif' }}>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', width: 700, padding: '0 0 0 76px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            {m?.icon ? (
              // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
              <img src={m.icon} width={72} height={72} style={{ borderRadius: 17 }} />
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 72, height: 72, borderRadius: 17, background: accent, color: '#fff', fontSize: 40, fontWeight: 800 }}>{name.charAt(0).toUpperCase()}</div>
            )}
            <div style={{ display: 'flex', fontSize: 36, fontWeight: 800, color: '#0b0d12', letterSpacing: -0.8 }}>{name}</div>
          </div>
          {headline ? <div style={{ display: 'flex', fontSize: 64, fontWeight: 900, color: '#0b0d12', marginTop: 34, lineHeight: 1.04, letterSpacing: -2 }}>{headline}</div> : <div style={{ display: 'flex' }} />}
          {sub ? <div style={{ display: 'flex', fontSize: 26, color: '#5b6170', marginTop: 22, lineHeight: 1.35, maxWidth: 580 }}>{ogSub(sub)}</div> : <div style={{ display: 'flex' }} />}
          <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginTop: 36 }}>
            <div style={{ display: 'flex', background: '#000', color: '#fff', borderRadius: 14, padding: '14px 26px', fontSize: 24, fontWeight: 700, whiteSpace: 'nowrap' }}>Télécharger sur l&apos;App Store</div>
            {offer ? <div style={{ display: 'flex', fontSize: 22, color: '#5b6170', fontWeight: 600 }}>{offer}</div> : <div style={{ display: 'flex' }} />}
            {m?.hero.rating ? <div style={{ display: 'flex', fontSize: 22, color: '#0b0d12', fontWeight: 700 }}>★ {m.hero.rating.value} · {m.hero.rating.count}</div> : <div style={{ display: 'flex' }} />}
          </div>
        </div>
        <div style={{ display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'center', margin: '34px 34px 34px 0', borderRadius: 40, background: `linear-gradient(160deg, ${raw} 0%, ${accent} 100%)`, overflow: 'hidden' }}>
          {shotUrl ? (
            // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
            <img src={shotUrl} width={250} height={541} style={{ borderRadius: 30, marginTop: 120, boxShadow: '0 30px 60px rgba(0,0,0,0.35)' }} />
          ) : <div style={{ display: 'flex' }} />}
        </div>
      </div>
    ),
    { ...size },
  );
}

/** Sous-titre de l'image : coupé à la dernière phrase entière (jamais au milieu d'une phrase). */
function ogSub(sub: string): string {
  if (sub.length <= 120) return sub;
  const head = sub.slice(0, 121);
  const end = Math.max(head.lastIndexOf('. '), head.lastIndexOf('! '), head.lastIndexOf('? '));
  if (end > 40) return head.slice(0, end + 1);
  return `${head.slice(0, head.lastIndexOf(' '))}…`;
}
