import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { AUTOCOMPLETE_STOREFRONT, indexedLocalesFor } from '@/lib/indexed-locales';
import { localeLabel } from '@/lib/aso';
import { userClient } from '../_lib/itunes';

// Suggestions de mots-clés, par source (panneau à la Astro, sources d'AppTweak).
// La route renvoie des TERMES, vite ; la page mesure ensuite ceux qu'elle affiche
// (route /api/keywords/metrics, en un seul appel groupé).
//  - fiche         : mots et paires de mots de ta fiche App Store dans ce pays ;
//  - concurrents   : titres de tes concurrents suivis ;
//  - autocomplétion: ce que l'App Store propose quand on tape (source NON officielle
//                    d'Apple, vérifiée le 11/12/2026 sur les États-Unis, la France et le Royaume-Uni) ;
//  - ia            : idées générées (seulement si demandé, avec ta fiche comme contexte) ;
//  - apple-ads     : pas encore branché (demande des vérifications côté Apple Ads).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const STOP = new Set([
  'app', 'apps', 'application', 'avec', 'pour', 'vous', 'votre', 'vos', 'tous', 'toutes', 'tout', 'toute',
  'des', 'les', 'une', 'un', 'and', 'the', 'for', 'with', 'your', 'you', 'this', 'that', 'from', 'are', 'our',
  'plus', 'sans', 'dans', 'sur', 'par', 'est', 'son', 'ses', 'qui', 'que', 'aux', 'leur', 'leurs', 'free', 'best',
  'top', 'new', 'now', 'get', 'can', 'all', 'pro', 'not', 'day', 'days', 'non', 'off', 'out', 'via', 'set', 'use',
  'etc', 'fait', 'faire', 'être', 'avoir', 'when', 'will', 'ton', 'tes', 'mon', 'mes', 'del', 'los', 'las', 'con',
  'para', 'der', 'die', 'das', 'und', 'mit', 'für', 'est', 'more', 'just', 'what', 'how', 'it’s', 'its', 'any',
]);
const norm = (s: string) => s.toLowerCase().replace(/[’']/g, ' ');
const okWord = (w: string) => w.length >= 3 && w.length <= 22 && !STOP.has(w) && !/^\d+$/.test(w);

function grams(text: string, weight: number, acc: Map<string, number>) {
  const ws = (norm(text).match(/[\p{L}\p{M}\p{N}]+/gu) ?? []);
  for (let i = 0; i < ws.length; i++) {
    if (okWord(ws[i])) acc.set(ws[i], (acc.get(ws[i]) ?? 0) + weight);
    if (i + 1 < ws.length && okWord(ws[i]) && okWord(ws[i + 1])) {
      const bg = `${ws[i]} ${ws[i + 1]}`;
      acc.set(bg, (acc.get(bg) ?? 0) + weight * 1.4);
    }
  }
}
const top = (acc: Map<string, number>, n: number, exclude: Set<string>) =>
  Array.from(acc.entries()).filter(([t]) => !exclude.has(t)).sort((a, b) => b[1] - a[1]).slice(0, n).map(([t]) => t);

async function lookup(ids: string[], country: string): Promise<{ trackId: number; trackName?: string; description?: string; primaryGenreName?: string }[]> {
  if (!ids.length) return [];
  try {
    const r = await fetch(`https://itunes.apple.com/lookup?id=${ids.map(encodeURIComponent).join(',')}&country=${country}`, { headers: { 'User-Agent': 'Appolyn/1.0' } });
    if (!r.ok) return [];
    const j = await r.json() as { results?: { trackId: number; trackName?: string; description?: string; primaryGenreName?: string }[] };
    return j.results ?? [];
  } catch { return []; }
}

async function hints(term: string, storefront: string): Promise<string[]> {
  try {
    const r = await fetch(`https://search.itunes.apple.com/WebObjects/MZSearchHints.woa/wa/hints?clientApplication=Software&caller=com.apple.AppStore&term=${encodeURIComponent(term)}`, {
      headers: { 'User-Agent': 'Mozilla/5.0', 'X-Apple-Store-Front': storefront },
    });
    if (!r.ok) return [];
    const xml = await r.text();
    const out: string[] = [];
    const re = /<key>term<\/key>\s*<string>([^<]+)<\/string>/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(xml))) out.push(m[1].replace(/&#39;/g, "'").replace(/&amp;/g, '&').trim().toLowerCase());
    return out;
  } catch { return []; }
}

export async function POST(req: NextRequest) {
  const u = await userClient(req.headers.get('authorization'));
  if (!u) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  let body: { appId?: string; ascAppId?: string; country?: string; seeds?: string[]; withAI?: boolean };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid body' }, { status: 400 }); }
  const country = (body.country ?? 'us').toLowerCase();
  const ascAppId = (body.ascAppId ?? '').trim();
  const appId = (body.appId ?? '').trim();

  const db = u.sb as unknown as { from: (t: string) => any };
  const [mine, compRows] = await Promise.all([
    ascAppId ? lookup([ascAppId], country) : Promise.resolve([]),
    appId ? db.from('competitors').select('name,itunes_id').eq('app_id', appId) : Promise.resolve({ data: [] }),
  ]);
  const app = mine[0];
  const brandWords = new Set((norm(app?.trackName ?? '').split(/[:\-–|]/)[0].match(/[\p{L}\p{M}\p{N}]+/gu) ?? []));

  // 1. Ta fiche.
  const accFiche = new Map<string, number>();
  if (app?.trackName) grams(app.trackName, 3, accFiche);
  if (app?.description) grams(app.description.slice(0, 2500), 1, accFiche);
  const fiche = top(accFiche, 40, brandWords);

  // 2. Tes concurrents (titres réels dans ce pays).
  const comps = ((compRows?.data ?? []) as { name: string; itunes_id: string }[]);
  const compApps = await lookup(comps.map((c) => c.itunes_id).filter(Boolean).slice(0, 20), country);
  const accComp = new Map<string, number>();
  for (const c of compApps) if (c.trackName) grams(c.trackName, 2, accComp);
  for (const c of comps) if (c.name) grams(c.name, 1, accComp);
  const competitorBrands = Array.from(new Set(compApps.concat(comps.map((c) => ({ trackId: 0, trackName: c.name })))
    .map((c) => (norm(c.trackName ?? '').split(/[:\-–|]/)[0].match(/[\p{L}\p{M}\p{N}]+/gu) ?? [])[0])
    .filter((w): w is string => !!w && w.length >= 3)));
  const concurrents = top(accComp, 30, brandWords);

  // 3. Autocomplétion de l'App Store (pays vérifiés seulement).
  const storefront = AUTOCOMPLETE_STOREFRONT[country];
  let autocomplete: string[] = [];
  let autoNote: string | undefined;
  if (storefront) {
    const seeds = Array.from(new Set([...(body.seeds ?? []), ...fiche.filter((t) => !t.includes(' ')).slice(0, 4)]))
      .map((s) => s.toLowerCase().trim()).filter((s) => s.length >= 3).slice(0, 6);
    const lists = await Promise.all(seeds.flatMap((s) => [hints(`${s} `, storefront), hints(s, storefront)]));
    autocomplete = Array.from(new Set(lists.flat()))
      .filter((t) => !t.includes(':') && t.length <= 40 && !competitorBrands.some((b) => t.startsWith(b)));
    if (!autocomplete.length) autoNote = "L'App Store n'a rien proposé pour ces mots.";
  } else {
    autoNote = "Pas disponible pour ce pays : l'autocomplétion n'a été vérifiée que pour les États-Unis, la France et le Royaume-Uni.";
  }

  // 4. Idées IA (sur demande).
  let ia: string[] = [];
  let iaNote: string | undefined;
  if (body.withAI) {
    if (!process.env.ANTHROPIC_API_KEY) iaNote = 'IA non configurée.';
    else {
      try {
        const lang = localeLabel(indexedLocalesFor(country).primary);
        const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
        const msg = await anthropic.messages.create({
          model: 'claude-sonnet-4-6',
          max_tokens: 800,
          messages: [{
            role: 'user',
            content: `Tu proposes des mots-clés de recherche App Store, en langue « ${lang} », pour l'app ci-dessous. Donne 25 requêtes courtes (1 à 3 mots) que de vrais utilisateurs tapent, sans nom de marque, sans le nom de l'app. Une par ligne, rien d'autre.\n\nApp : ${app?.trackName ?? ''}\nCatégorie : ${app?.primaryGenreName ?? ''}\nDescription : ${(app?.description ?? '').slice(0, 1500)}`,
          }],
        });
        const text = msg.content.map((b) => (b.type === 'text' ? b.text : '')).join('\n');
        ia = Array.from(new Set(text.split('\n').map((l) => l.replace(/^[\s\-*\d.)]+/, '').trim().toLowerCase()).filter((l) => l && l.length <= 40))).slice(0, 25);
      } catch { iaNote = 'La génération a échoué.'; }
    }
  }

  return NextResponse.json({
    country,
    competitorBrands,
    sources: {
      'autocomplétion': { terms: autocomplete, note: autoNote, official: false },
      concurrents: { terms: concurrents, note: comps.length ? undefined : "Aucun concurrent suivi pour cette app : ajoute-en dans Concurrents." },
      fiche: { terms: fiche, note: app ? undefined : "Fiche introuvable dans ce pays." },
      ia: { terms: ia, note: body.withAI ? iaNote : 'Clique « Générer des idées » pour lancer l’IA.' },
      'apple-ads': { terms: [], note: "Pas encore branché : la popularité et les suggestions Apple Ads demandent un compte Apple Ads relié (vérifications en cours)." },
    },
  });
}
