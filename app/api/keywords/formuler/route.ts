import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { localeLabel, LIMITS } from '@/lib/aso';
import { userClient } from '../_lib/itunes';

// L'IA ne fait que FORMULER : elle réécrit le titre et le sous-titre d'une locale
// pour qu'ils se lisent bien, en gardant EXACTEMENT les mots choisis par le moteur
// déterministe. On vérifie sa réponse : un mot perdu, un mot ajouté qui n'est pas
// un petit mot de liaison, ou une limite dépassée, et on garde la version d'origine.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MODEL = 'claude-sonnet-4-6';
const words = (s: string) => (s.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? []);
const stem = (w: string) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
// Petits mots autorisés en plus (liaison), toutes langues courantes.
const GLUE = new Set(['and', 'for', 'your', 'the', 'to', 'with', 'a', 'of', 'et', 'pour', 'ta', 'tes', 'ton', 'le', 'la', 'les', 'de', 'des', 'du', 'y', 'e', 'para', 'tus', 'tu', 'el', 'los', 'und', 'für', 'dein', 'deine', 'di', 'per', 'il', 'i', 'en', 'je', 'je', 'app', 'apps']);

export async function POST(req: NextRequest) {
  const u = await userClient(req.headers.get('authorization'));
  if (!u) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!process.env.ANTHROPIC_API_KEY) return NextResponse.json({ error: 'IA non configurée.' }, { status: 500 });
  let body: { locale?: string; brand?: string; title?: string; subtitle?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid body' }, { status: 400 }); }
  const locale = body.locale ?? 'en-US';
  const title = (body.title ?? '').trim();
  const subtitle = (body.subtitle ?? '').trim();
  const brand = (body.brand ?? '').trim();

  const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const prompt = `Langue : ${localeLabel(locale)} (${locale}).
Réécris ce titre et ce sous-titre d'App Store pour qu'ils se lisent naturellement, SANS changer les mots :
- garde TOUS les mots ci-dessous (tu peux changer leur ordre, leur casse, ajouter des petits mots de liaison comme « et », « pour », « & ») ;
- n'ajoute aucun autre mot, aucune marque, aucun emoji ;
- le titre commence par la marque « ${brand} » ;
- titre ≤ ${LIMITS.title} caractères, sous-titre ≤ ${LIMITS.subtitle} caractères ;
- aucun mot du titre n'est répété dans le sous-titre.

Titre : ${title}
Sous-titre : ${subtitle}

Réponds en JSON : {"title": "...", "subtitle": "..."}`;
  try {
    const msg = await anthropic.messages.create({ model: MODEL, max_tokens: 300, messages: [{ role: 'user', content: prompt }] });
    const text = msg.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
    const j = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) as { title?: string; subtitle?: string };
    const nt = (j.title ?? '').trim();
    const ns = (j.subtitle ?? '').trim();
    const need = new Set(words(`${title} ${subtitle}`).map(stem));
    const got = new Set(words(`${nt} ${ns}`).map(stem));
    const lost = Array.from(need).filter((w) => !got.has(w) && !GLUE.has(w));
    const extra = Array.from(got).filter((w) => !need.has(w) && !GLUE.has(w));
    const ok = nt.length > 0 && nt.length <= LIMITS.title && ns.length <= LIMITS.subtitle && (!brand || nt.toLowerCase().startsWith(brand.toLowerCase())) && lost.length === 0 && extra.length === 0;
    if (!ok) {
      return NextResponse.json({ title, subtitle, kept: true, reason: lost.length ? `l'IA perdait ${lost.join(', ')}` : extra.length ? `l'IA ajoutait ${extra.join(', ')}` : 'limites ou marque non respectées' });
    }
    return NextResponse.json({ title: nt, subtitle: ns, kept: false });
  } catch {
    return NextResponse.json({ title, subtitle, kept: true, reason: 'la reformulation a échoué' });
  }
}
