import { ImageResponse } from 'next/server';
import { loadSite } from '@/lib/server/site-load';

// apple-touch-icon (180 px) du site public = l'icône de l'app, pour l'écran d'accueil
// iOS et les favoris Safari (comme visionbreak.app). Repli : initiale sur la couleur.
export const runtime = 'nodejs';
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';
export const revalidate = 86400;

export default async function AppleIcon({ params }: { params: { slug: string } }) {
  const { model: m } = await loadSite(params.slug, { reviews: false });
  const icon = m?.icon ?? '';
  return new ImageResponse(
    (
      <div style={{ display: 'flex', width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center', background: icon ? '#ffffff' : (m?.theme.accent ?? '#4f46e5') }}>
        {icon ? (
          // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
          <img src={icon} width={180} height={180} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          <div style={{ display: 'flex', fontSize: 100, fontWeight: 800, color: '#ffffff' }}>{(m?.shortName ?? 'A').charAt(0).toUpperCase()}</div>
        )}
      </div>
    ),
    { ...size },
  );
}
