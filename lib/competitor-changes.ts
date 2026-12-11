// Journal des changements des concurrents (fonctions pures, partagées par la page et le
// relevé quotidien côté serveur). Aucune donnée inventée :
// - les VERSIONS viennent de l'historique publié par l'App Store, datées par Apple ;
// - les AUTRES changements (titre, captures, prix…) viennent de la comparaison de deux
//   relevés réels pris par Appolyn, datés du jour où Appolyn les a vus.

export type IapPair = { name: string; price: string };
export type StoreEventLite = { id: string; title: string; subtitle?: string };

export type SnapLike = {
  captured_at: string; title: string | null; price: number | null; currency: string | null;
  average_rating: number | null; rating_count: number | null; version: string | null;
  icon_url: string | null; screenshot_count: number | null;
  // Champs enrichis (relevé serveur). Absents des anciens relevés : on ne compare alors pas.
  subtitle?: string | null; description?: string | null; release_notes?: string | null;
  screenshot_urls?: string[] | null; in_app_purchases?: IapPair[] | null; languages?: string[] | null;
  file_size_bytes?: number | null; genres?: string[] | null; app_events?: StoreEventLite[] | null;
};

export type ChangeKind =
  | 'version' | 'title' | 'subtitle' | 'description' | 'screenshots' | 'icon'
  | 'price' | 'iap' | 'category' | 'size' | 'languages' | 'events' | 'rating';

// Valeur d'un côté de l'avant/après (sérialisable telle quelle en jsonb).
// changed : positions des captures dont les pixels ont réellement changé (comparaison faite).
export type ChangeSide = { text?: string; urls?: string[]; pairs?: IapPair[]; items?: string[]; changed?: number[] };

export type ChangeEvent = {
  competitorId: string; name: string; at: string; kind: ChangeKind; label: string; detail: string;
  before?: ChangeSide | null; after?: ChangeSide | null;
  /** Notes de version (événements « version » seulement). */
  notes?: string;
  source?: 'appstore_history' | 'snapshot';
};

export const KIND_LABEL: Record<ChangeKind, string> = {
  version: 'Version', title: 'Titre', subtitle: 'Sous-titre', description: 'Description', screenshots: 'Captures',
  icon: 'Icône', price: 'Prix', iap: 'Achats intégrés', category: 'Catégorie', size: 'Taille', languages: 'Langues',
  events: 'Événements', rating: 'Note',
};

export const KIND_ORDER: ChangeKind[] = [
  'version', 'title', 'subtitle', 'icon', 'screenshots', 'description', 'price', 'iap', 'events', 'category', 'languages', 'size', 'rating',
];

const fr2 = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function fmtPrice(p: number | null, cur: string | null) {
  if (p == null) return '—';
  if (p === 0) return 'Gratuit';
  return `${p} ${cur ?? ''}`.trim();
}
function fmtSize(b: number) {
  const mb = b / (1024 * 1024);
  return mb >= 1024 ? `${(mb / 1024).toFixed(1).replace('.', ',')} Go` : `${Math.round(mb)} Mo`;
}

// L'hôte (is1…is5.mzstatic.com) et la taille changent sans que l'icône change : on compare le chemin.
export function iconKey(url: string | null): string {
  if (!url) return '';
  try {
    const u = new URL(url);
    const parts = u.pathname.split('/');
    parts.pop();
    return parts.join('/');
  } catch { return url; }
}
// Même règle pour une capture : son chemin sans le nom de taille final.
export const shotKey = (url: string) => iconKey(url) || url;

const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
const has = <T,>(v: T | null | undefined): v is T => v !== null && v !== undefined;

type Change = Omit<ChangeEvent, 'competitorId' | 'name'>;

// Changements notables entre deux relevés consécutifs. `includeVersion` : seulement quand
// l'historique officiel de l'App Store n'est pas disponible (sinon doublon).
export function diffSnapshots(cur: SnapLike, prev: SnapLike, opts: { includeVersion?: boolean } = {}): Change[] {
  const at = cur.captured_at;
  const out: Change[] = [];
  const src = 'snapshot' as const;
  if (cur.title && prev.title && cur.title !== prev.title)
    out.push({ at, source: src, kind: 'title', label: 'Titre modifié', detail: `« ${prev.title} » → « ${cur.title} »`, before: { text: prev.title }, after: { text: cur.title } });
  if (has(cur.subtitle) && has(prev.subtitle) && cur.subtitle !== prev.subtitle)
    out.push({ at, source: src, kind: 'subtitle', label: 'Sous-titre modifié', detail: `« ${prev.subtitle || '(vide)'} » → « ${cur.subtitle || '(vide)'} »`, before: { text: prev.subtitle }, after: { text: cur.subtitle } });
  if (has(cur.description) && has(prev.description) && cur.description.trim() !== prev.description.trim())
    out.push({ at, source: src, kind: 'description', label: 'Description modifiée', detail: 'Texte de la description modifié', before: { text: prev.description }, after: { text: cur.description } });
  if (opts.includeVersion && cur.version && prev.version && cur.version !== prev.version)
    out.push({ at, source: src, kind: 'version', label: 'Nouvelle version', detail: `${prev.version} → ${cur.version}`, before: { text: prev.version }, after: { text: cur.version }, notes: cur.release_notes ?? undefined });
  if (has(cur.screenshot_urls) && has(prev.screenshot_urls)) {
    const a = prev.screenshot_urls.map(shotKey), b = cur.screenshot_urls.map(shotKey);
    if (!sameList(a, b)) {
      const added = b.filter((x) => !a.includes(x)).length;
      const removed = a.filter((x) => !b.includes(x)).length;
      const parts = [added ? `${added} ajoutée${added > 1 ? 's' : ''}` : '', removed ? `${removed} retirée${removed > 1 ? 's' : ''}` : '', !added && !removed ? 'ordre changé' : ''].filter(Boolean);
      out.push({ at, source: src, kind: 'screenshots', label: 'Captures modifiées', detail: parts.join(', '), before: { urls: prev.screenshot_urls }, after: { urls: cur.screenshot_urls } });
    }
  } else if (cur.screenshot_count != null && prev.screenshot_count != null && cur.screenshot_count !== prev.screenshot_count) {
    out.push({ at, source: src, kind: 'screenshots', label: 'Captures modifiées', detail: `${prev.screenshot_count} → ${cur.screenshot_count}`, before: { text: String(prev.screenshot_count) }, after: { text: String(cur.screenshot_count) } });
  }
  const ia = iconKey(cur.icon_url), ib = iconKey(prev.icon_url);
  if (ia && ib && ia !== ib)
    out.push({ at, source: src, kind: 'icon', label: 'Icône changée', detail: 'Nouvelle icône sur la fiche', before: { urls: [prev.icon_url!] }, after: { urls: [cur.icon_url!] } });
  if (cur.price != null && prev.price != null && cur.price !== prev.price)
    out.push({ at, source: src, kind: 'price', label: 'Prix modifié', detail: `${fmtPrice(prev.price, prev.currency)} → ${fmtPrice(cur.price, cur.currency)}`, before: { text: fmtPrice(prev.price, prev.currency) }, after: { text: fmtPrice(cur.price, cur.currency) } });
  if (has(cur.in_app_purchases) && has(prev.in_app_purchases)) {
    const k = (l: IapPair[]) => l.map((p) => `${p.name}=${p.price}`);
    if (!sameList(k(prev.in_app_purchases), k(cur.in_app_purchases)))
      out.push({ at, source: src, kind: 'iap', label: 'Achats intégrés modifiés', detail: `${prev.in_app_purchases.length} → ${cur.in_app_purchases.length} offres affichées`, before: { pairs: prev.in_app_purchases }, after: { pairs: cur.in_app_purchases } });
  }
  if (has(cur.genres) && has(prev.genres) && !sameList(prev.genres, cur.genres))
    out.push({ at, source: src, kind: 'category', label: 'Catégorie modifiée', detail: `${prev.genres[0] ?? '—'} → ${cur.genres[0] ?? '—'}`, before: { items: prev.genres }, after: { items: cur.genres } });
  if (has(cur.languages) && has(prev.languages)) {
    const a = [...prev.languages].sort(), b = [...cur.languages].sort();
    if (!sameList(a, b))
      out.push({ at, source: src, kind: 'languages', label: 'Langues modifiées', detail: `${a.length} → ${b.length} langues`, before: { items: a }, after: { items: b } });
  }
  if (has(cur.file_size_bytes) && has(prev.file_size_bytes) && prev.file_size_bytes > 0) {
    const ratio = Math.abs(cur.file_size_bytes - prev.file_size_bytes) / prev.file_size_bytes;
    if (ratio >= 0.05)
      out.push({ at, source: src, kind: 'size', label: 'Taille modifiée', detail: `${fmtSize(prev.file_size_bytes)} → ${fmtSize(cur.file_size_bytes)}`, before: { text: fmtSize(prev.file_size_bytes) }, after: { text: fmtSize(cur.file_size_bytes) } });
  }
  if (has(cur.app_events) && has(prev.app_events)) {
    const a = prev.app_events.map((e) => e.id || e.title), b = cur.app_events.map((e) => e.id || e.title);
    const added = cur.app_events.filter((e) => !a.includes(e.id || e.title));
    if (added.length > 0 || !sameList(a, b))
      out.push({ at, source: src, kind: 'events', label: added.length ? 'Nouvel événement intégré' : 'Événements modifiés', detail: added.length ? added.map((e) => `« ${e.title} »`).join(', ') : `${a.length} → ${b.length}`, before: { items: prev.app_events.map((e) => e.title) }, after: { items: cur.app_events.map((e) => e.title) } });
  }
  if (cur.average_rating != null && prev.average_rating != null) {
    const d = Math.round((cur.average_rating - prev.average_rating) * 100) / 100;
    if (Math.abs(d) >= 0.1)
      out.push({ at, source: src, kind: 'rating', label: d < 0 ? 'Note en baisse' : 'Note en hausse', detail: `${fr2(prev.average_rating)} → ${fr2(cur.average_rating)}`, before: { text: fr2(prev.average_rating) }, after: { text: fr2(cur.average_rating) } });
  }
  return out;
}

// Changements tirés des relevés Appolyn, de tous les concurrents, du plus récent au plus ancien.
export function buildTimeline(
  competitors: { id: string; name: string | null; itunes_id: string }[],
  snaps: Record<string, SnapLike[]>, // chaque liste triée du plus récent au plus ancien
  sinceMs?: number,
  opts: { includeVersion?: boolean } = {},
): ChangeEvent[] {
  const events: ChangeEvent[] = [];
  for (const c of competitors) {
    const list = snaps[c.id] ?? [];
    const name = list[0]?.title ?? c.name ?? c.itunes_id;
    for (let i = 0; i < list.length - 1; i++) {
      for (const e of diffSnapshots(list[i], list[i + 1], opts)) {
        if (sinceMs != null && new Date(e.at).getTime() < sinceMs) continue;
        events.push({ ...e, competitorId: c.id, name });
      }
    }
  }
  return sortEvents(events);
}

// Historique officiel des versions (le plus récent d'abord) → événements datés par Apple.
export function versionEvents(
  competitorId: string, name: string,
  versions: { version: string; date: string | null; notes: string }[],
): ChangeEvent[] {
  const out: ChangeEvent[] = [];
  versions.forEach((v, i) => {
    if (!v.date) return;
    const prev = versions[i + 1]?.version;
    out.push({
      competitorId, name, at: v.date, kind: 'version', source: 'appstore_history',
      label: 'Nouvelle version', detail: prev ? `${prev} → ${v.version}` : `Version ${v.version}`,
      before: prev ? { text: prev } : null, after: { text: v.version }, notes: v.notes,
    });
  });
  return out;
}

export function sortEvents(events: ChangeEvent[]): ChangeEvent[] {
  return [...events].sort((x, y) => (x.at < y.at ? 1 : x.at > y.at ? -1 : 0));
}

// Fusion sans doublon (même app, même type, même jour, même valeur d'arrivée).
// Apple change l'adresse de l'icône (et parfois des captures) à chaque build, même
// quand l'image est identique. Un changement d'icône ou de captures n'est gardé que si
// la comparaison des pixels (lib/server/image-compare.ts) le confirme.
export type ImagePair = { a: string; b: string; kind: 'icon' | 'shot'; i?: number };
export const imagePairKey = (p: ImagePair) => `${p.kind}|${p.a}|${p.b}`;

export function imagePairs(e: Pick<ChangeEvent, 'kind' | 'before' | 'after'>): ImagePair[] {
  if (e.kind === 'icon' && e.before?.urls?.[0] && e.after?.urls?.[0]) return [{ a: e.before.urls[0], b: e.after.urls[0], kind: 'icon' }];
  const bu = e.before?.urls, au = e.after?.urls;
  if (e.kind === 'screenshots' && bu && au && bu.length === au.length)
    return bu.map((u, i) => ({ a: u, b: au[i], kind: 'shot' as const, i })).filter((p) => p.a !== p.b);
  return [];
}

/**
 * verdict : true = images différentes, false = identiques, null = comparaison impossible,
 * undefined = pas encore comparé. Renvoie l'événement corrigé, null s'il est faux,
 * 'pending' s'il faut attendre la comparaison.
 */
export function confirmImageChange<T extends Pick<ChangeEvent, 'kind' | 'before' | 'after' | 'detail'>>(e: T, verdict: (p: ImagePair) => boolean | null | undefined): T | null | 'pending' {
  if (e.kind !== 'icon' && e.kind !== 'screenshots') return e;
  const pairs = imagePairs(e);
  if (!pairs.length) return e;
  const v = pairs.map(verdict);
  if (v.some((x) => x === undefined)) return 'pending';
  const changed = v.filter((x) => x !== false).length;
  if (!changed) return null;
  if (e.kind === 'screenshots') {
    const n = e.after?.urls?.length ?? pairs.length;
    const idx = pairs.filter((_, j) => v[j] !== false).map((p) => p.i ?? 0);
    return {
      ...e, detail: `${changed} capture${changed > 1 ? 's' : ''} changée${changed > 1 ? 's' : ''} sur ${n}`,
      before: { ...e.before, changed: idx }, after: { ...e.after, changed: idx },
    };
  }
  return e;
}

export function mergeEvents(...lists: ChangeEvent[][]): ChangeEvent[] {
  const seen = new Set<string>();
  const out: ChangeEvent[] = [];
  for (const e of lists.flat()) {
    const k = e.kind === 'version'
      ? `${e.competitorId}|version|${e.after?.text ?? e.detail}`
      : `${e.competitorId}|${e.kind}|${e.at.slice(0, 10)}|${JSON.stringify(e.after ? { ...e.after, changed: undefined } : e.detail)}`;
    if (seen.has(k)) continue;
    seen.add(k); out.push(e);
  }
  return sortEvents(out);
}

// Clé stable d'un événement en base (évite de l'écrire deux fois).
export function eventDedupeKey(e: Pick<ChangeEvent, 'kind' | 'at' | 'after' | 'detail'>): string {
  if (e.kind === 'version') return `version:${e.after?.text ?? e.detail}`;
  const payload = JSON.stringify(e.after ?? e.detail);
  let h = 0;
  for (let i = 0; i < payload.length; i++) h = (h * 31 + payload.charCodeAt(i)) | 0;
  return `${e.kind}:${e.at.slice(0, 10)}:${(h >>> 0).toString(36)}`;
}

// Mises à jour publiées sur les `days` derniers jours, d'après l'historique officiel.
// `capped` : l'historique d'Apple s'arrête à 25 versions et elles tombent toutes dans la
// fenêtre, donc le vrai nombre peut être plus grand.
export function updatesIn(versions: { date: string | null }[], days: number, now = Date.now()): { count: number; capped: boolean } {
  const limit = now - days * 86400000;
  const count = versions.filter((v) => v.date && new Date(v.date).getTime() >= limit).length;
  return { count, capped: versions.length >= 25 && count === versions.length };
}

// Nouvelles notes par jour sur la fenêtre (élan public d'une app). null si on manque de recul.
export function reviewVelocity(list: SnapLike[], days = 30, now = Date.now()): { perDay: number; spanDays: number } | null {
  const withCount = list.filter((s) => s.rating_count != null);
  if (withCount.length < 2) return null;
  const latest = withCount[0];
  const limit = now - days * 86400000;
  let base = withCount[withCount.length - 1];
  for (const s of withCount) { if (new Date(s.captured_at).getTime() >= limit) base = s; else break; }
  if (base === latest) base = withCount[1];
  const span = (new Date(latest.captured_at).getTime() - new Date(base.captured_at).getTime()) / 86400000;
  if (span < 1) return null;
  const delta = (latest.rating_count ?? 0) - (base.rating_count ?? 0);
  return { perDay: Math.max(0, delta) / span, spanDays: span };
}

// Texte brut pour copier le journal (veille d'équipe, notes de lancement).
export function timelineToText(events: ChangeEvent[]): string {
  return events.map((e) => `${new Date(e.at).toLocaleDateString('fr-FR')} · ${e.name} · ${e.label} : ${e.detail}`).join('\n');
}
