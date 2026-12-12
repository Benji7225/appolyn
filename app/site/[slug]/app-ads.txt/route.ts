import { getPublishedSite } from '@/lib/server/site-load';
import { cleanAppAds } from '@/lib/site-legal';

// app-ads.txt à la racine du site de l'app (Storestand, Storepage : contenu collé par le dev,
// servi tel quel en texte brut). Sur un domaine perso ou un sous-domaine gratuit, le middleware
// réécrit /app-ads.txt vers cette route. Sans contenu : 404, comme un fichier absent.
export const revalidate = 60;

export async function GET(_req: Request, { params }: { params: { slug: string } }) {
  const site = await getPublishedSite(params.slug);
  const body = cleanAppAds(site?.overrides?.appAds);
  if (!site || site.active === false || !body) return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  return new Response(body + '\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
}
