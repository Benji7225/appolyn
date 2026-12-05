// Liens de campagne App Store (paramètres Apple `pt`, `ct`, `mt`) et couverture
// d'attribution. Fonctions pures, sans réseau : les liens se lisent ensuite dans
// App Store Connect > Analytics > Sources (campagnes), pas dans Appolyn.
// Sources : developer.apple.com/help/app-store-connect-analytics/acquisition/campaign-links/
// (ct = jeton de campagne, pt = jeton de fournisseur, mt = type de média). La longueur
// maximale du jeton `ct` varie selon les guides (30 à 40) : on reste à 30 par prudence.

export const CAMPAIGN_TOKEN_MAX = 30;

export type CampaignChannel = { id: string; label: string; token: string };

// Les libellés servent aussi de valeur pour `Appolyn.setSource("…")` : ainsi la source
// vue dans Utilisateurs et la campagne vue chez Apple portent le même nom.
export const CAMPAIGN_CHANNELS: CampaignChannel[] = [
  { id: 'tiktok', label: 'TikTok', token: 'tiktok' },
  { id: 'instagram', label: 'Instagram', token: 'instagram' },
  { id: 'youtube', label: 'YouTube', token: 'youtube' },
  { id: 'x', label: 'X (Twitter)', token: 'x' },
  { id: 'reddit', label: 'Reddit', token: 'reddit' },
  { id: 'producthunt', label: 'Product Hunt', token: 'producthunt' },
  { id: 'presse', label: 'Presse', token: 'presse' },
  { id: 'newsletter', label: 'Newsletter', token: 'newsletter' },
  { id: 'site', label: 'Site web', token: 'site' },
];

/** Normalise un nom de campagne en jeton `ct` : minuscules, sans accents, a-z 0-9 - _. */
export function sanitizeToken(input: string): string {
  return input
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, CAMPAIGN_TOKEN_MAX)
    .replace(/-+$/g, '');
}

/** Identifiant numérique de l'app dans une URL App Store (…/id123456789), sinon null. */
export function appStoreIdFromUrl(url: string | null | undefined): string | null {
  const m = (url ?? '').match(/\/id(\d{5,})/);
  return m ? m[1] : null;
}

/** Lien App Store avec campagne. Renvoie null si l'URL n'est pas une fiche App Store. */
export function buildCampaignLink(
  storeUrl: string | null | undefined,
  campaign: string,
  providerToken?: string,
): string | null {
  const id = appStoreIdFromUrl(storeUrl);
  const ct = sanitizeToken(campaign);
  if (!id || !ct) return null;
  let base: URL;
  try { base = new URL(storeUrl as string); } catch { return null; }
  if (!/(^|\.)apple\.com$/.test(base.hostname)) return null;
  const u = new URL(`${base.origin}${base.pathname}`);
  const pt = (providerToken ?? '').replace(/\D/g, '');
  if (pt) u.searchParams.set('pt', pt);
  u.searchParams.set('ct', ct);
  u.searchParams.set('mt', '8');
  return u.toString();
}

export type AttributionClient = { attributed_source: string | null; confidence: number | null };

export type AttributionCoverage = {
  total: number;
  /** Source connue : Apple Search Ads, ou déclarée par l'utilisateur / l'app. */
  known: number;
  asa: number;
  declared: number;
  /** Sans signal : classés « Organique » par défaut. */
  unknown: number;
  knownPct: number;
};

const isOrganic = (s: string | null | undefined) => {
  const v = (s ?? '').trim().toLowerCase();
  return v === '' || v === 'organic' || v === 'organique';
};

export function attributionCoverage(clients: AttributionClient[]): AttributionCoverage {
  let asa = 0, declared = 0, unknown = 0;
  for (const c of clients) {
    if (isOrganic(c.attributed_source)) { unknown++; continue; }
    if ((c.attributed_source ?? '').trim().toLowerCase() === 'apple search ads') asa++;
    else declared++;
  }
  const total = clients.length;
  const known = asa + declared;
  return { total, known, asa, declared, unknown, knownPct: total ? Math.round((known / total) * 100) : 0 };
}

/** Une source vide ou « Organic » s'affiche « Organique » (sinon deux lignes pour la même chose). */
export const displaySource = (s: string | null | undefined) => (isOrganic(s) ? 'Organique' : (s ?? '').trim());
