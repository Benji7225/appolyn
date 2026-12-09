// Calcul de l'entonnoir d'onboarding à partir des événements SDK `screen_view`.
// Fonction pure (testable sans navigateur ni base).
//
// Ordre des écrans : l'ordre RÉEL du parcours (rang médian de la première vue de
// chaque écran chez chaque utilisateur), pas l'ordre de popularité. Un écran
// facultatif (vu par certains seulement) garde donc sa vraie place au lieu de
// fausser le calcul du décrochage.

export type ScreenEvent = { clientId: string; name: string; at: string };

export type FunnelStep = {
  name: string;
  reached: number;   // utilisateurs ayant vu cet écran
  pct: number;       // % du plus grand effectif (= 100 %)
  lost: number;      // utilisateurs perdus depuis l'écran précédent (0 si l'effectif remonte)
  dropFromPrev: number; // % perdu depuis l'écran précédent (0 si l'effectif remonte)
  optional: boolean; // plus d'utilisateurs que l'écran d'avant : écran souvent contourné en amont ou mal suivi
};

export type FunnelResult = { steps: FunnelStep[]; users: number };

function median(values: number[]): number {
  const v = [...values].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

export function computeOnboardingFunnel(events: ScreenEvent[]): FunnelResult {
  // 1. Par utilisateur : écrans dans l'ordre de première vue.
  const byClient = new Map<string, ScreenEvent[]>();
  for (const e of events) {
    const name = e.name.trim();
    if (!name) continue;
    const list = byClient.get(e.clientId) ?? [];
    list.push({ ...e, name });
    byClient.set(e.clientId, list);
  }
  const ranks = new Map<string, number[]>();
  const reachedBy = new Map<string, number>();
  byClient.forEach((list) => {
    list.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
    const seen = new Set<string>();
    let rank = 0;
    for (const e of list) {
      if (seen.has(e.name)) continue;
      seen.add(e.name);
      const r = ranks.get(e.name) ?? [];
      r.push(rank++);
      ranks.set(e.name, r);
      reachedBy.set(e.name, (reachedBy.get(e.name) ?? 0) + 1);
    }
  });
  // 2. Ordre = rang médian, puis effectif décroissant, puis nom (stable).
  const names = Array.from(ranks.keys()).sort((a, b) => {
    const d = median(ranks.get(a)!) - median(ranks.get(b)!);
    if (d !== 0) return d;
    const c = (reachedBy.get(b) ?? 0) - (reachedBy.get(a) ?? 0);
    return c !== 0 ? c : a.localeCompare(b);
  });
  const base = names.reduce((m, n) => Math.max(m, reachedBy.get(n) ?? 0), 0);
  const steps = names.map((name, i) => {
    const reached = reachedBy.get(name) ?? 0;
    const prev = i === 0 ? reached : reachedBy.get(names[i - 1]) ?? 0;
    const lost = Math.max(0, prev - reached);
    return {
      name, reached,
      pct: base ? Math.round((reached / base) * 100) : 0,
      lost,
      dropFromPrev: prev ? Math.round((lost / prev) * 100) : 0,
      optional: i > 0 && reached > prev,
    };
  });
  return { steps, users: byClient.size };
}

export function funnelToCsv(steps: FunnelStep[]): string {
  const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const rows = steps.map((s, i) => [i + 1, esc(s.name), s.reached, s.pct, s.lost, s.dropFromPrev].join(';'));
  return ['etape;ecran;utilisateurs;pct_du_max;perdus;perte_pct', ...rows].join('\n');
}
