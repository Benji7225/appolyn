import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'crypto';
import { auditMetadata, termValue, keywordTerms } from '@/lib/aso';
import { scoringCountryForLocale } from '@/lib/indexed-locales';
import { measure, ndjson, userClient } from '../_lib/itunes';

// Score ASO de TOUTES les langues en un seul appel (page Localisation).
// Même calcul que /api/aso-score (structure × efficacité réelle des mots-clés),
// avec deux différences voulues :
//  - TOUS les termes du champ mots-clés sont notés (plus seulement les 10 premiers) ;
//  - le rang est cherché dans les 200 premiers résultats (affiché tel quel), mais la note
//    ne compte « tu rankes » que dans le top 50, comme avant : la note reste comparable.
// Les résultats en cache (même contenu = même empreinte) partent tout de suite ;
// les autres suivent, langue par langue, dès qu'ils sont calculés.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const WASTEFUL = new Set(['app', 'apps', 'the', 'and', 'for', 'with', 'your', 'free', 'best', 'top', 'a', 'an', 'of', 'to', 'in', 'on', 'is', 'it', 'le', 'la', 'les', 'de', 'des', 'et', 'un', 'une']);
const MAX_TERMS = 30;
const RANK_SCORE_DEPTH = 50;

type KwBreak = { term: string; difficulty: number; popularity: number; ranks: boolean; rank: number | null; verdict: string; measured: boolean };
type LocIn = { locale: string; legacyCountry?: string; title?: string; subtitle?: string; keywords?: string; description?: string; promotional_text?: string };

export async function POST(req: NextRequest) {
  const u = await userClient(req.headers.get('authorization'));
  if (!u) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  // mode « fast » (page) : un score déjà calculé par l'ancienne route (10 premiers
  // termes) est renvoyé tel quel, marqué allTerms:false. Mode « full » (fenêtre
  // d'édition) : on note tous les termes.
  let body: { ascAppId?: string | null; locales?: LocIn[]; mode?: 'fast' | 'full' };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid body' }, { status: 400 }); }
  const ascAppId = body.ascAppId ?? null;

  const prepared = (body.locales ?? []).slice(0, 60).map((l) => {
    const fields = {
      title: (l.title ?? '').trim(), subtitle: (l.subtitle ?? '').trim(), keywords: (l.keywords ?? '').trim(),
      description: (l.description ?? '').trim(), promotional_text: (l.promotional_text ?? '').trim(),
    };
    const country = scoringCountryForLocale(l.locale);
    const hash = createHash('sha256')
      .update(['v3', l.locale, country, ascAppId ?? '', fields.title, fields.subtitle, fields.keywords, fields.description.slice(0, 2000), fields.promotional_text].join('\u0001'))
      .digest('hex').slice(0, 32);
    // Empreinte de l'ancienne route /api/aso-score (même formule, même séparateur \u0001
    // invisible entre les champs), pour réutiliser son cache.
    const legacyCountry = (l.legacyCountry ?? l.locale.split('-')[1] ?? 'us').toLowerCase();
    const legacyHash = createHash('sha256')
      .update([l.locale, legacyCountry, ascAppId ?? '', fields.title, fields.subtitle, fields.keywords, fields.description.slice(0, 2000), fields.promotional_text].join('\u0001'))
      .digest('hex').slice(0, 32);
    return { locale: l.locale, country, fields, hash, legacyHash };
  });
  const full = body.mode === 'full';

  return ndjson(async (send) => {
    // 1. Le cache, en une requête.
    const hashes = prepared.flatMap((p) => (full ? [p.hash] : [p.hash, p.legacyHash]));
    const cached = new Map<string, Record<string, unknown>>();
    if (hashes.length) {
      const { data } = await u.sb.from('aso_scores').select('locale,content_hash,score,verdict,issues,keyword_suggestions').in('content_hash', hashes);
      for (const r of (data ?? []) as Record<string, unknown>[]) cached.set(`${r.locale}|${r.content_hash}`, r);
    }
    const todo: typeof prepared = [];
    for (const p of prepared) {
      const f = p.fields;
      if (!f.title && !f.subtitle && !f.keywords && !f.description) {
        send({ type: 'score', locale: p.locale, country: p.country, score: 0, verdict: 'Cette langue est vide.', issues: ['Aucun contenu à analyser.'], keywords: [], weak: [], cached: true });
        continue;
      }
      const v2 = cached.get(`${p.locale}|${p.hash}`);
      const c = v2 ?? (full ? undefined : cached.get(`${p.locale}|${p.legacyHash}`));
      if (c) {
        const kws = ((c.keyword_suggestions ?? []) as KwBreak[]).map((k) => ({ ...k, measured: k.measured ?? true }));
        const allTerms = !!v2 || kws.length >= keywordTerms(f.keywords).filter((t) => t.length >= 2 && !WASTEFUL.has(t.toLowerCase())).length;
        send({ type: 'score', locale: p.locale, country: p.country, score: c.score, verdict: c.verdict, issues: c.issues ?? [], keywords: kws, weak: kws.filter((k) => k.verdict === 'saturé' || k.verdict === 'très difficile').map((k) => k.term), cached: true, allTerms });
      } else todo.push(p);
    }

    // 2. Le reste, langue par langue (les appels App Store sont partagés et limités).
    await Promise.all(todo.map(async (p) => {
      const f = p.fields;
      const audit = auditMetadata(f);
      let terms = keywordTerms(f.keywords).map((t) => t.toLowerCase()).filter((t) => t.length >= 2 && !WASTEFUL.has(t));
      if (terms.length === 0) {
        const words = `${f.title} ${f.subtitle}`.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
        terms = Array.from(new Set(words)).filter((w) => w.length >= 3 && !WASTEFUL.has(w));
      }
      terms = terms.slice(0, MAX_TERMS);
      const breakdown: KwBreak[] = [];
      const values: number[] = [];
      for (const m of await Promise.all(terms.map((t) => measure(t, p.country, ascAppId)))) {
        if (m.status !== 'ok') {
          breakdown.push({ term: m.keyword, difficulty: 0, popularity: 0, ranks: false, rank: null, verdict: 'pas relevé', measured: false });
          continue;
        }
        // La note garde le seuil historique (top 50) : être 180e ne vaut pas « tu rankes ».
        // Le rang réel, lui, est lu et affiché jusqu'à 200.
        const ranksTop = m.rank != null && m.rank <= RANK_SCORE_DEPTH;
        const { v, verdict } = termValue(m.difficulty, m.popularity, ranksTop);
        values.push(v);
        breakdown.push({ term: m.keyword, difficulty: m.difficulty, popularity: m.popularity, ranks: ranksTop, rank: m.rank, verdict, measured: true });
      }
      const K = values.length ? values.reduce((s, v) => s + v, 0) / values.length : 0.5;
      const score = Math.max(0, Math.min(100, Math.round(audit.score * (0.4 + 0.6 * K))));
      const weak = breakdown.filter((b) => b.verdict === 'saturé' || b.verdict === 'très difficile').map((b) => b.term);
      const measured = breakdown.filter((b) => b.measured);
      const winnable = measured.filter((b) => b.verdict === 'jouable' || b.verdict === 'accessible' || b.verdict === 'tu rankes').length;
      const verdict = measured.length
        ? `${winnable}/${measured.length} mots-clés réellement jouables sur ${p.country.toUpperCase()}`
        : 'Aucun mot-clé mesuré.';
      const issues = [
        ...audit.findings.slice(0, 4).map((x) => x.message),
        ...weak.map((t) => {
          const b = breakdown.find((x) => x.term === t)!;
          return `Mot-clé trop concurrentiel : « ${t} » (difficulté ${b.difficulty}/100 sur ${p.country.toUpperCase()}). Vise un terme plus précis.`;
        }),
      ];
      send({ type: 'score', locale: p.locale, country: p.country, score, verdict, issues, keywords: breakdown, weak, cached: false, allTerms: true });
      // Un score n'est mis en cache que si tous ses termes ont été mesurés.
      if (measured.length === breakdown.length) {
        await u.sb.from('aso_scores').upsert({
          user_id: u.userId, locale: p.locale, content_hash: p.hash, score, verdict,
          issues, keyword_suggestions: breakdown, suggested_title: '', suggested_subtitle: '', suggested_keywords: '',
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id,locale,content_hash' });
      }
    }));
    send({ type: 'done' });
  });
}
