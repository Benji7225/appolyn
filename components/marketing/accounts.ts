// État d'un compte social, calculé à CHAQUE affichage (et par la tâche quotidienne)
// à partir des dates d'expiration, jamais un badge « Connecté » figé.
//
// Copié de Metricool :
// - durées documentées des jetons (Meta 60 jours, TikTok 365 jours ; aide « durée des
//   connexions et des jetons », metricool-help-duree-tokens-1..2.png) ;
// - une déconnexion est un ÉTAT visible avec alerte et reconnexion en un clic
//   (aide « réseaux sociaux déconnectés », metricool-help-reconnexion-1..4.png).
// Google : un jeton de renouvellement inutilisé pendant 6 mois est révoqué
// (documentation OAuth 2.0 de Google, « refresh token expiration »).
//
// Fichier pur (aucun import serveur ni client) : utilisé par la route
// /api/social/accounts, par la tâche quotidienne et par l'interface.

export type Surface = 'tiktok' | 'instagram' | 'youtube' | 'facebook';
export type AccountState = 'connected' | 'expiring' | 'reconnect' | 'error';

export const SURFACE_NAMES: Record<Surface, string> = {
  tiktok: 'TikTok', instagram: 'Instagram', youtube: 'YouTube', facebook: 'Facebook',
};

// Ligne brute de social_accounts (colonnes ajoutées par la migration du 12/12 optionnelles).
export type SocialAccountRow = {
  id: string;
  user_id?: string;
  platform: string; // 'tiktok' | 'youtube' | 'meta' (Facebook + Instagram)
  account_name: string | null;
  external_id: string | null;
  access_token?: string | null;
  refresh_token?: string | null;
  token_expires_at: string | null;
  scopes: string | null;
  meta: Record<string, unknown> | null;
  status: string;
  created_at: string;
  updated_at: string;
  app_id?: string | null;
  label?: string | null;
  last_synced_at?: string | null;
  last_error?: string | null;
};

export type MissingPermission = { metric: string; scope: string };

export type AccountView = {
  key: string; // `${id}:${surface}` (une ligne Meta = une carte Facebook + une carte Instagram)
  id: string;
  platform: string;
  surface: Surface;
  name: string;
  nameKnown: boolean;
  handle: string | null;
  avatarUrl: string | null;
  profileUrl: string | null;
  followers: number | null;
  appId: string | null;
  label: string | null;
  state: AccountState;
  stateLabel: string;
  stateDetail: string | null;
  expiresAt: string | null;
  renewable: boolean; // « Renouveler » possible sans repasser par la connexion
  lastSyncedAt: string | null;
  lastError: string | null;
  missing: MissingPermission[];
  connectedAt: string;
};

const DAY = 86_400_000;
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() && Number.isFinite(Number(v)) ? Number(v) : null);

function fmtDate(t: number) {
  return new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function grantedScopes(row: Pick<SocialAccountRow, 'scopes' | 'meta'>): string[] {
  const m = (row.meta ?? {}) as Record<string, unknown>;
  const fromMeta = Array.isArray(m.granted_scopes) ? (m.granted_scopes as unknown[]).filter((x): x is string => typeof x === 'string') : [];
  const fromCol = (row.scopes ?? '').split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
  return Array.from(new Set(fromMeta.concat(fromCol)));
}

// Permissions qui manquent pour chaque métrique, par surface (lu dans les scopes
// réellement accordés, enregistrés à la connexion).
export function missingPermissions(surface: Surface, scopes: string[]): MissingPermission[] {
  const has = (s: string) => scopes.some((x) => x === s || x.endsWith(`/${s}`));
  const out: MissingPermission[] = [];
  if (surface === 'instagram') {
    if (!has('instagram_manage_insights')) {
      out.push({ metric: 'Vues', scope: 'instagram_manage_insights' });
      out.push({ metric: 'Partages et enregistrements', scope: 'instagram_manage_insights' });
    }
  } else if (surface === 'facebook') {
    if (!has('read_insights')) out.push({ metric: 'Vues', scope: 'read_insights' });
  } else if (surface === 'tiktok') {
    if (!has('user.info.stats')) out.push({ metric: 'Abonnés', scope: 'user.info.stats' });
    if (!has('video.list')) {
      out.push({ metric: 'Vues', scope: 'video.list' });
      out.push({ metric: 'Interactions', scope: 'video.list' });
    }
  }
  return out;
}

// Le nom enregistré par l'ancienne connexion TikTok était le mot « TikTok » (d'où le
// lien vers tiktok.com/@TikTok) : on le traite comme inconnu.
function legacyPlaceholder(surface: Surface, name: string | null) {
  if (!name) return true;
  return surface === 'tiktok' && name.toLowerCase() === 'tiktok';
}

function profileUrlOf(surface: Surface, row: SocialAccountRow): string | null {
  const m = (row.meta ?? {}) as Record<string, unknown>;
  if (surface === 'instagram') {
    const u = str(m.ig_username);
    return u ? `https://www.instagram.com/${u}` : null;
  }
  if (surface === 'facebook') {
    const id = str(m.page_id) ?? str(row.external_id);
    return id ? `https://www.facebook.com/${id}` : null;
  }
  if (surface === 'youtube') {
    const h = str(m.handle);
    if (h) return `https://www.youtube.com/${h.startsWith('@') ? h : `@${h}`}`;
    return row.external_id ? `https://www.youtube.com/channel/${row.external_id}` : null;
  }
  const username = str(m.username);
  if (username) return `https://www.tiktok.com/@${username.replace(/^@/, '')}`;
  return str(m.profile_deep_link);
}

export function surfacesOf(row: SocialAccountRow): Surface[] {
  if (row.platform === 'meta') {
    const m = (row.meta ?? {}) as Record<string, unknown>;
    const out: Surface[] = [];
    // Choix fait après la connexion Meta (connect_facebook / connect_instagram) ;
    // les anciennes lignes, sans choix, couvrent la Page et son Instagram.
    if (m.connect_facebook !== false && (str(m.page_id) || str(row.external_id))) out.push('facebook');
    if (m.connect_instagram !== false && str(m.ig_user_id)) out.push('instagram');
    return out;
  }
  if (row.platform === 'tiktok' || row.platform === 'youtube' || row.platform === 'instagram' || row.platform === 'facebook') {
    return [row.platform as Surface];
  }
  return [];
}

export function computeState(row: SocialAccountRow, now = Date.now()): {
  state: AccountState; label: string; detail: string | null; expiresAt: string | null; renewable: boolean;
} {
  const m = (row.meta ?? {}) as Record<string, unknown>;
  const lastError = str(row.last_error) ?? str(m.last_error);
  const access = row.token_expires_at ? new Date(row.token_expires_at).getTime() : null;
  const updated = new Date(row.updated_at || row.created_at).getTime();
  const lastOk = Math.max(updated, row.last_synced_at ? new Date(row.last_synced_at).getTime() : 0);
  // hasRefresh : la ligne a un jeton de renouvellement (on ne regarde que sa présence).
  const hasRefresh = !!(row.refresh_token && row.refresh_token.length > 0) || m.has_refresh === true;

  if (row.status === 'error') {
    return { state: 'error', label: 'Erreur', detail: lastError ?? 'Le réseau a refusé la dernière requête.', expiresAt: row.token_expires_at, renewable: false };
  }
  if (row.status === 'expired') {
    return { state: 'reconnect', label: 'À reconnecter', detail: lastError ?? 'Le réseau a révoqué l\'accès.', expiresAt: row.token_expires_at, renewable: false };
  }

  // Jusqu'où l'accès peut vivre sans que l'utilisateur repasse par la connexion.
  let horizon: number | null = access;
  let renewPath = false;
  if (row.platform === 'youtube' && hasRefresh) {
    horizon = lastOk + 182 * DAY; // refresh token révoqué après 6 mois sans usage
    renewPath = true;
  } else if (row.platform === 'tiktok' && hasRefresh) {
    // Durée renvoyée par TikTok à la connexion (refresh_expires_in) ; sinon 365 jours
    // depuis la dernière écriture des jetons (durée documentée par TikTok et Metricool).
    const rExp = str(m.refresh_expires_at);
    horizon = rExp ? new Date(rExp).getTime() : updated + 365 * DAY;
    renewPath = true;
  } else if (row.platform === 'meta') {
    horizon = access; // l'échange contre un jeton long ne marche qu'avec un jeton encore valide
    renewPath = access != null && access > now;
  }

  if (horizon != null && horizon <= now) {
    return {
      state: 'reconnect', label: 'À reconnecter',
      detail: `Accès expiré depuis le ${fmtDate(horizon)}.`,
      expiresAt: new Date(horizon).toISOString(), renewable: false,
    };
  }

  // Jeton d'accès court (YouTube 1 h, TikTok 24 h) mort et jamais renouvelé depuis :
  // il se renouvelle sans reconnexion, mais rien ne marche tant que ce n'est pas fait.
  const accessDead = access != null && access <= now;
  const recentlyRenewed = now - lastOk < 2 * DAY;
  if (accessDead && renewPath && !recentlyRenewed) {
    return {
      state: 'expiring', label: 'Jeton expiré',
      detail: `Expiré depuis le ${fmtDate(access!)} ; se renouvelle sans reconnexion.`,
      expiresAt: row.token_expires_at, renewable: true,
    };
  }

  if (horizon != null && horizon - now < 7 * DAY) {
    const d = Math.max(1, Math.ceil((horizon - now) / DAY));
    return {
      state: 'expiring', label: 'Expire bientôt',
      detail: `Expire dans ${d} jour${d > 1 ? 's' : ''} (le ${fmtDate(horizon)}).`,
      expiresAt: new Date(horizon).toISOString(), renewable: renewPath,
    };
  }

  return {
    state: 'connected', label: 'Connecté', detail: null,
    expiresAt: horizon != null ? new Date(horizon).toISOString() : null, renewable: renewPath,
  };
}

export function toViews(row: SocialAccountRow, followersBySurface: Partial<Record<Surface, number>> = {}, now = Date.now()): AccountView[] {
  const m = (row.meta ?? {}) as Record<string, unknown>;
  const st = computeState(row, now);
  const scopes = grantedScopes(row);
  return surfacesOf(row).map((surface) => {
    let name: string | null;
    let handle: string | null = null;
    let avatar: string | null = null;
    let followers: number | null = followersBySurface[surface] ?? null;
    if (surface === 'instagram') {
      handle = str(m.ig_username);
      name = handle ? `@${handle}` : null;
      avatar = str(m.ig_avatar_url);
      if (followers == null) followers = num(m.ig_followers);
    } else if (surface === 'facebook') {
      name = str(m.page_name) ?? (str(row.account_name)?.replace(/^Page\s+/, '') ?? null);
      avatar = str(m.page_avatar_url);
      if (followers == null) followers = num(m.page_followers);
    } else {
      name = str(m.display_name) ?? str(row.account_name);
      handle = str(m.username) ?? str(m.handle);
      avatar = str(m.avatar_url);
      if (followers == null) followers = num(m.followers);
    }
    const known = !legacyPlaceholder(surface, name);
    return {
      key: `${row.id}:${surface}`,
      id: row.id,
      platform: row.platform,
      surface,
      name: known && name ? name : `Compte ${SURFACE_NAMES[surface]}`,
      nameKnown: known,
      handle,
      avatarUrl: avatar,
      profileUrl: profileUrlOf(surface, row),
      followers,
      appId: row.app_id ?? null,
      label: str(row.label) ?? null,
      state: st.state,
      stateLabel: st.label,
      stateDetail: st.detail,
      expiresAt: st.expiresAt,
      renewable: st.renewable,
      lastSyncedAt: row.last_synced_at ?? str(m.last_synced_at),
      lastError: str(row.last_error) ?? str(m.last_error),
      missing: missingPermissions(surface, scopes),
      connectedAt: row.created_at,
    };
  });
}
