// Espace créateurs (partenariats UGC) : types, calculs et formats partagés par le tableau de
// bord du développeur et le portail des créateurs. Étude : autopilote/specs/createurs.md.
// Les tables viennent de supabase/migrations/20261212200000_creator_space.sql : elles ne
// sont pas encore dans lib/database.types.ts, d'où le client non typé `cdb`.
import { supabase } from '@/lib/supabase';

export const cdb = supabase as unknown as { from: (t: string) => any; rpc: (f: string, a?: Record<string, unknown>) => any };

export const CREATOR_MIGRATION = 'supabase/migrations/20261212200000_creator_space.sql';

export type CampaignStatus = 'draft' | 'active' | 'paused' | 'ended';
export type MemberStatus = 'pending' | 'approved' | 'rejected' | 'banned';
export type VideoStatus = 'pending' | 'approved' | 'rejected';

export type Example = { url: string; note?: string };

export type Campaign = {
  id: string;
  user_id: string;
  app_id: string;
  slug: string;
  title: string;
  content_type: 'ugc' | 'clipping';
  status: CampaignStatus;
  brief: string;
  donts: string;
  requirements: string[];
  examples: Example[];
  assets_url: string;
  platforms: string[];
  currency: string;
  rate_per_1k: number;
  min_views: number;
  max_payout: number | null;
  flat_fee: number;
  budget: number | null;
  end_date: string | null;
  view_window_days: number;
  offer_code: string;
  dedicated_account: boolean;
  auto_approve: boolean;
  screening_question: string;
  link_mode: 'appolyn' | 'domain';
  link_domain: string;
  link_destination: 'store' | 'redeem';
  apple_pt: string;
  created_at: string;
  updated_at: string;
};

export type Member = {
  id: string;
  campaign_id: string;
  user_id: string;
  status: MemberStatus;
  display_name: string;
  email: string;
  country: string;
  tiktok_handle: string;
  tiktok_verified: boolean;
  tiktok_open_id: string;
  pitch: string;
  screening_answer: string;
  link_code: string;
  decision_reason: string;
  decided_at: string | null;
  created_at: string;
};

export type Video = {
  id: string;
  campaign_id: string;
  member_id: string;
  url: string;
  platform: string;
  external_id: string;
  author_handle: string;
  note: string;
  status: VideoStatus;
  reject_reason: string;
  views: number;
  views_at: string | null;
  views_source: string;
  submitted_at: string;
  reviewed_at: string | null;
};

export type Snapshot = { id: string; video_id: string; views: number; captured_at: string; source: string };

export type Payout = {
  id: string;
  campaign_id: string;
  member_id: string;
  amount: number;
  currency: string;
  method: string;
  note: string;
  paid_on: string;
  created_at: string;
};

export type Channel = {
  id: string;
  campaign_id: string;
  kind: 'channel' | 'dm';
  name: string;
  topic: string;
  owner_only: boolean;
  member_id: string | null;
  position: number;
  created_at: string;
};

export type Message = {
  id: string;
  channel_id: string;
  campaign_id: string;
  author_id: string;
  author_name: string;
  from_owner: boolean;
  body: string;
  parent_id: string | null;
  created_at: string;
  edited_at: string | null;
  deleted_at: string | null;
};

export type Thread = { message_id: string; channel_id: string; title: string; created_by: string; created_at: string };

// Campagne telle que la voit un visiteur (fonction creator_campaign_public).
export type PublicCampaign = Pick<Campaign,
  'id' | 'slug' | 'title' | 'content_type' | 'status' | 'brief' | 'donts' | 'requirements' | 'examples' | 'assets_url'
  | 'platforms' | 'currency' | 'rate_per_1k' | 'min_views' | 'max_payout' | 'flat_fee' | 'budget' | 'end_date'
  | 'view_window_days' | 'dedicated_account' | 'auto_approve' | 'screening_question'> & {
  app_name: string;
  app_icon: string;
  app_store_url: string;
  budget_used: number;
  creators_count: number;
  is_owner: boolean | null;
  my_status: MemberStatus | null;
};

// ── Table absente (migration pas encore appliquée) ──────────────────────────
export function isMissingSchema(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const code = err.code ?? '';
  const msg = (err.message ?? '').toLowerCase();
  return ['PGRST205', 'PGRST202', '42P01', '42883'].includes(code)
    || msg.includes('schema cache') || (msg.includes('does not exist') && msg.includes('creator_'));
}

// ── Réglages par défaut : le vrai modèle de Benjamin pour Vision ────────────
// 1 € les 1 000 vues dès 10 000 vues, plafond 300 € par vidéo, un compte TikTok dédié par
// créatrice, accès offert par un code créateur, lien de suivi <domaine>/<4 chiffres>.
// Le brief reprend le modèle pré-rempli d'Insense (« What should creators do? »).
export const DEFAULT_BRIEF = [
  'Message principal :',
  '',
  '',
  'Points forts de l\'app :',
  '- ',
  '- ',
  '- ',
  '',
  'Actions obligatoires :',
  '- ',
].join('\n');

export function defaultCampaign(): Omit<Campaign, 'id' | 'user_id' | 'app_id' | 'slug' | 'created_at' | 'updated_at'> {
  return {
    title: '',
    content_type: 'ugc',
    status: 'draft',
    brief: DEFAULT_BRIEF,
    donts: '',
    requirements: [],
    examples: [],
    assets_url: '',
    platforms: ['tiktok'],
    currency: 'EUR',
    rate_per_1k: 1,
    min_views: 10000,
    max_payout: 300,
    flat_fee: 0,
    budget: null,
    end_date: null,
    view_window_days: 30,
    offer_code: '',
    dedicated_account: true,
    auto_approve: false,
    screening_question: '',
    link_mode: 'appolyn',
    link_domain: '',
    link_destination: 'store',
    apple_pt: '',
  };
}

// Identifiant public : titre simplifié + 4 caractères au hasard (lien d'invitation).
export function makeSlug(title: string): string {
  const base = title.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/g, '');
  const rnd = Math.random().toString(36).slice(2, 6).padEnd(4, '0');
  return `${base || 'campagne'}-${rnd}`;
}

// ── Gains (Whop « Reward rate », « Minimum payout », « Maximum payout », « Flat fee ») ──
// Même formule que la fonction SQL creator_video_earning.
export function videoEarning(views: number, c: Pick<Campaign, 'rate_per_1k' | 'min_views' | 'max_payout' | 'flat_fee'>): number {
  const v = Math.max(0, Number(views) || 0);
  if (v < (c.min_views ?? 0)) return 0;
  const raw = (v / 1000) * Number(c.rate_per_1k) + Number(c.flat_fee || 0);
  const capped = c.max_payout == null ? raw : Math.min(Number(c.max_payout), raw);
  return Math.round(capped * 100) / 100;
}

/** Vues à partir desquelles le plafond est atteint (la vidéo arrête de gagner). */
export function viewsAtCap(c: Pick<Campaign, 'rate_per_1k' | 'max_payout' | 'flat_fee'>): number | null {
  if (c.max_payout == null || !Number(c.rate_per_1k)) return null;
  return Math.ceil(((Number(c.max_payout) - Number(c.flat_fee || 0)) / Number(c.rate_per_1k)) * 1000);
}

/** La fenêtre de gains est-elle passée ? (Content Rewards : 30 jours après la soumission.) */
export function windowEnd(v: Pick<Video, 'submitted_at'>, c: Pick<Campaign, 'view_window_days'>): Date {
  return new Date(new Date(v.submitted_at).getTime() + c.view_window_days * 86_400_000);
}

export type Allocation = { earned: number; capped: boolean; belowMin: boolean; budgetCut: number };

/**
 * Gains des vidéos VALIDÉES, dans l'ordre de validation (CGU Whop : « first come, first
 * served ») : quand le budget est épuisé, les suivantes ne gagnent plus.
 */
export function allocate(videos: Video[], c: Campaign): Map<string, Allocation> {
  const out = new Map<string, Allocation>();
  let left = c.budget == null ? Infinity : Number(c.budget);
  const approved = videos.filter((v) => v.status === 'approved')
    .sort((a, b) => (a.reviewed_at ?? a.submitted_at).localeCompare(b.reviewed_at ?? b.submitted_at));
  for (const v of approved) {
    const full = videoEarning(v.views, c);
    const earned = Math.round(Math.min(full, Math.max(0, left)) * 100) / 100;
    left -= earned;
    out.set(v.id, {
      earned,
      capped: c.max_payout != null && full >= Number(c.max_payout) && v.views > 0,
      belowMin: v.views < c.min_views,
      budgetCut: Math.round((full - earned) * 100) / 100,
    });
  }
  return out;
}

export type MemberTotals = { views: number; approved: number; pending: number; earned: number; paid: number; due: number; clicks: number };

export function memberTotals(memberId: string, videos: Video[], alloc: Map<string, Allocation>, payouts: Payout[], clicks = 0): MemberTotals {
  const mine = videos.filter((v) => v.member_id === memberId);
  const earned = mine.reduce((s, v) => s + (alloc.get(v.id)?.earned ?? 0), 0);
  const paid = payouts.filter((p) => p.member_id === memberId).reduce((s, p) => s + Number(p.amount), 0);
  const r2 = (n: number) => Math.round(n * 100) / 100;
  return {
    views: mine.filter((v) => v.status !== 'rejected').reduce((s, v) => s + Number(v.views), 0),
    approved: mine.filter((v) => v.status === 'approved').length,
    pending: mine.filter((v) => v.status === 'pending').length,
    earned: r2(earned),
    paid: r2(paid),
    due: r2(Math.max(0, earned - paid)),
    clicks,
  };
}

// ── Liens TikTok ────────────────────────────────────────────────────────────
export type ParsedVideo = { platform: 'tiktok' | 'instagram' | 'youtube' | 'x' | null; handle: string; id: string; short: boolean; canonical: string };

export function parseVideoUrl(raw: string): ParsedVideo | null {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return null; }
  const host = u.hostname.replace(/^www\.|^m\./, '').toLowerCase();
  if (host === 'vm.tiktok.com' || host === 'vt.tiktok.com' || (host === 'tiktok.com' && u.pathname.startsWith('/t/'))) {
    return { platform: 'tiktok', handle: '', id: '', short: true, canonical: `https://${u.hostname}${u.pathname}` };
  }
  if (host === 'tiktok.com') {
    const m = u.pathname.match(/^\/@([^/]+)\/(?:video|photo)\/(\d{8,25})/);
    if (!m) return null;
    const handle = decodeURIComponent(m[1]).toLowerCase();
    return { platform: 'tiktok', handle, id: m[2], short: false, canonical: `https://www.tiktok.com/@${handle}/video/${m[2]}` };
  }
  if (host === 'instagram.com') {
    const m = u.pathname.match(/^\/(?:reel|reels|p)\/([A-Za-z0-9_-]+)/);
    return m ? { platform: 'instagram', handle: '', id: m[1], short: false, canonical: `https://www.instagram.com/reel/${m[1]}/` } : null;
  }
  if (host === 'youtube.com' || host === 'youtu.be') {
    const m = u.pathname.match(/^\/shorts\/([A-Za-z0-9_-]{6,})/) ?? (host === 'youtu.be' ? u.pathname.match(/^\/([A-Za-z0-9_-]{6,})/) : null);
    return m ? { platform: 'youtube', handle: '', id: m[1], short: false, canonical: `https://www.youtube.com/shorts/${m[1]}` } : null;
  }
  return null;
}

export const normalizeHandle = (h: string) => h.trim().replace(/^@/, '').toLowerCase();

// ── Lien de suivi par créateur (Dub : domaine du programme + clé du partenaire) ──
export function trackingLink(c: Pick<Campaign, 'link_mode' | 'link_domain' | 'slug'>, code: string, origin: string): string {
  if (c.link_mode === 'domain' && c.link_domain.trim()) {
    const d = c.link_domain.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');
    return `https://${d}/${code}`;
  }
  return `${origin.replace(/\/+$/, '')}/r/${c.slug}/${code}`;
}
export const displayLink = (url: string) => url.replace(/^https?:\/\//, '');

/** Identifiant Apple de l'app (…/id6780281756). */
export function appleIdFrom(storeUrl: string | null | undefined, ascId?: string | null): string | null {
  const m = (storeUrl ?? '').match(/\/id(\d{5,})/);
  if (m) return m[1];
  const n = (ascId ?? '').match(/\d{5,12}/);
  return n ? n[0] : null;
}

/** Écran « utiliser un code » de l'App Store, avec le code offert (modèle VISIONCREATEUR). */
export function redeemLink(appleId: string | null, code: string): string | null {
  if (!appleId || !code.trim()) return null;
  return `https://apps.apple.com/redeem?ctx=offercodes&id=${appleId}&code=${encodeURIComponent(code.trim())}`;
}

// ── Formats (charte : fr-FR, 2 décimales comme le relevé d'Apple) ───────────
export function money(n: number | null | undefined, currency = 'EUR'): string {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n ?? 0));
}
export const num = (n: number | null | undefined) => Number(n ?? 0).toLocaleString('fr-FR');
export function compact(n: number): string {
  return new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}
export function dateFr(iso: string | null | undefined, withTime = false): string {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}) });
}
export function ago(iso: string | null | undefined): string {
  if (!iso) return '';
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'à l\'instant';
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  if (s < 86400 * 30) return `il y a ${Math.floor(s / 86400)} j`;
  return dateFr(iso);
}

export const CAMPAIGN_STATUS: Record<CampaignStatus, { label: string; cls: string }> = {
  draft: { label: 'Brouillon', cls: 'bg-muted text-muted-foreground' },
  active: { label: 'Active', cls: 'bg-emerald-500/10 text-emerald-600' },
  paused: { label: 'En pause', cls: 'bg-amber-500/10 text-amber-600' },
  ended: { label: 'Terminée', cls: 'bg-muted text-muted-foreground' },
};
export const MEMBER_STATUS: Record<MemberStatus, { label: string; cls: string }> = {
  pending: { label: 'En attente', cls: 'bg-amber-500/10 text-amber-600' },
  approved: { label: 'Accepté', cls: 'bg-emerald-500/10 text-emerald-600' },
  rejected: { label: 'Refusé', cls: 'bg-muted text-muted-foreground' },
  banned: { label: 'Banni', cls: 'bg-rose-500/10 text-rose-600' },
};
export const VIDEO_STATUS: Record<VideoStatus, { label: string; cls: string }> = {
  pending: { label: 'À valider', cls: 'bg-amber-500/10 text-amber-600' },
  approved: { label: 'Validée', cls: 'bg-emerald-500/10 text-emerald-600' },
  rejected: { label: 'Refusée', cls: 'bg-rose-500/10 text-rose-600' },
};
export const PLATFORM_LABEL: Record<string, string> = { tiktok: 'TikTok', instagram: 'Instagram', youtube: 'YouTube Shorts', x: 'X' };

export function csvDownload(name: string, head: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => {
    const s = String(v ?? '');
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const blob = new Blob(['﻿' + [head.join(';'), ...rows.map((r) => r.map(esc).join(';'))].join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}
