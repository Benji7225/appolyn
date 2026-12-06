// Analyse du taux d'opt-in aux notifications à partir des événements SDK
// `notification_optin` (propriété `granted`). Fonctions pures, sans réseau.
// Règle : une seule réponse compte par utilisateur, la dernière (l'utilisateur peut
// changer d'avis dans les Réglages iOS, le SDK remonte alors un nouvel événement).

export type OptInEvent = { client_id: string; created_at: string; properties: Record<string, unknown> | null };
export type OptInClient = { id: string; attributed_source: string | null; ip_country: string | null; region?: string | null };

export type OptInGroup = { label: string; granted: number; denied: number; total: number; rate: number };
export type OptInWeek = { weekStart: string; granted: number; denied: number; total: number; rate: number };

export type OptInAnalysis = {
  granted: number;
  denied: number;
  total: number;
  rate: number;
  /** Utilisateurs connus du SDK n'ayant jamais remonté de réponse. */
  unanswered: number;
  totalClients: number;
  /** Part des utilisateurs à qui la demande a été posée (0 à 100). */
  askedRate: number;
  bySource: OptInGroup[];
  byCountry: OptInGroup[];
  weeks: OptInWeek[];
};

export function isGranted(v: unknown): boolean {
  return v === true || v === 'true' || v === 1 || v === '1';
}

/** Lundi (UTC) de la semaine de la date donnée, au format AAAA-MM-JJ. */
export function weekStart(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const day = (d.getUTCDay() + 6) % 7; // lundi = 0
  d.setUTCDate(d.getUTCDate() - day);
  return d.toISOString().slice(0, 10);
}

function pct(a: number, b: number): number {
  return b > 0 ? Math.round((a / b) * 100) : 0;
}

function toGroups(map: Map<string, { granted: number; denied: number }>, minTotal: number): OptInGroup[] {
  return Array.from(map.entries())
    .map(([label, v]) => {
      const total = v.granted + v.denied;
      return { label, granted: v.granted, denied: v.denied, total, rate: pct(v.granted, total) };
    })
    .filter((g) => g.total >= minTotal)
    .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label));
}

export function analyzeOptIn(clients: OptInClient[], events: OptInEvent[]): OptInAnalysis {
  // Dernière réponse par utilisateur, quel que soit l'ordre d'arrivée des lignes.
  const last = new Map<string, { granted: boolean; at: string }>();
  for (const e of events) {
    const prev = last.get(e.client_id);
    if (!prev || e.created_at >= prev.at) last.set(e.client_id, { granted: isGranted(e.properties?.granted), at: e.created_at });
  }
  const byId = new Map(clients.map((c) => [c.id, c]));
  let granted = 0, denied = 0;
  const src = new Map<string, { granted: number; denied: number }>();
  const ctry = new Map<string, { granted: number; denied: number }>();
  const wk = new Map<string, { granted: number; denied: number }>();
  const bump = (m: Map<string, { granted: number; denied: number }>, k: string, g: boolean) => {
    const cur = m.get(k) ?? { granted: 0, denied: 0 };
    if (g) cur.granted += 1; else cur.denied += 1;
    m.set(k, cur);
  };
  for (const [id, a] of Array.from(last.entries())) {
    if (a.granted) granted += 1; else denied += 1;
    const c = byId.get(id);
    bump(src, (c?.attributed_source ?? '').trim() || 'Organique', a.granted);
    const country = (c?.ip_country ?? c?.region ?? '').trim();
    if (country) bump(ctry, country, a.granted);
    const w = weekStart(a.at);
    if (w) bump(wk, w, a.granted);
  }
  const total = granted + denied;
  const answeredKnown = Array.from(last.keys()).filter((id) => byId.has(id)).length;
  const weeks = Array.from(wk.entries())
    .map(([w, v]) => ({ weekStart: w, granted: v.granted, denied: v.denied, total: v.granted + v.denied, rate: pct(v.granted, v.granted + v.denied) }))
    .sort((a, b) => a.weekStart.localeCompare(b.weekStart))
    .slice(-8);
  return {
    granted, denied, total, rate: pct(granted, total),
    unanswered: Math.max(0, clients.length - answeredKnown),
    totalClients: clients.length,
    askedRate: pct(Math.min(answeredKnown, clients.length), clients.length),
    bySource: toGroups(src, 5),
    byCountry: toGroups(ctry, 5).slice(0, 8),
    weeks,
  };
}

export type OptInAdvice = { tone: 'ok' | 'warn' | 'info'; title: string; body: string };

/** Conseils factuels déduits des chiffres. Pas de repère externe inventé. */
export function optInAdvice(a: OptInAnalysis): OptInAdvice[] {
  const out: OptInAdvice[] = [];
  if (a.totalClients >= 20 && a.askedRate < 60) {
    out.push({
      tone: 'warn',
      title: `La demande n'est posée qu'à ${a.askedRate} % de tes utilisateurs`,
      body: `${a.unanswered.toLocaleString('fr-FR')} utilisateur(s) n'ont jamais remonté de réponse. Soit ton app ne demande pas l'autorisation à tout le monde, soit elle ne l'envoie pas à Appolyn : vérifie l'appel Appolyn.notificationOptIn(granted).`,
    });
  }
  const sources = a.bySource.filter((s) => s.total >= 10);
  if (sources.length >= 2) {
    const best = [...sources].sort((x, y) => y.rate - x.rate)[0];
    const worst = [...sources].sort((x, y) => x.rate - y.rate)[0];
    if (best.rate - worst.rate >= 15) {
      out.push({
        tone: 'info',
        title: `${best.label} accepte nettement plus que ${worst.label}`,
        body: `${best.rate} % contre ${worst.rate} % (sur ${best.total} et ${worst.total} réponses). Les canaux qui amènent des gens qui disent oui valent plus que leur volume.`,
      });
    }
  }
  if (a.weeks.length >= 3) {
    const l = a.weeks[a.weeks.length - 1], p = a.weeks[a.weeks.length - 2];
    if (l.total >= 10 && p.total >= 10 && p.rate - l.rate >= 10) {
      out.push({
        tone: 'warn',
        title: `L'opt-in a reculé de ${p.rate - l.rate} points cette semaine`,
        body: `${p.rate} % la semaine précédente, ${l.rate} % cette semaine. As-tu changé le moment ou le texte de la demande dans une récente version ?`,
      });
    }
  }
  if (a.total > 0 && a.total < 30) {
    out.push({ tone: 'info', title: 'Encore peu de réponses', body: `${a.total} réponse(s) : le taux bouge beaucoup à ce volume, attends quelques dizaines d'utilisateurs avant d'en tirer une règle.` });
  }
  return out;
}
