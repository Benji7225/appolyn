-- ─────────────────────────────────────────────────────────────────────────────
-- Espace créateurs (partenariats UGC), 12/12/2026. Migration ADDITIVE : uniquement de
-- nouvelles tables et fonctions, préfixe creator_. Étude : autopilote/specs/createurs.md.
--
--  creator_campaigns       campagne payée aux vues (Whop Content Rewards)
--  creator_members         créateurs d'une campagne : candidature, statut, @TikTok, code de suivi (Dub, Collabstr)
--  creator_videos          vidéos soumises : à valider / validée / refusée (Whop)
--  creator_view_snapshots  relevés de vues datés, pour la courbe et le calcul (Whop, Content Rewards)
--  creator_payouts         paiements NOTÉS par le développeur (registre, aucun paiement réel) (Dub Payouts)
--  creator_channels        salons d'une campagne et discussions individuelles (Discord, Dub Messages)
--  creator_threads         fils ouverts depuis un message (Discord)
--  creator_messages        messages
--  creator_reads           dernier passage dans un salon (non lus)
--  creator_social_tokens   jetons TikTok du créateur, CHIFFRÉS (relevé automatique des vues)
--  creator_link_clicks     clics sur les liens de suivi Appolyn (/r/<campagne>/<code>)
--
-- RLS stricte : le développeur ne voit que SES campagnes ; un créateur ne voit que les
-- campagnes où il est inscrit, ses vidéos, ses paiements et les salons auxquels il a accès.
-- ─────────────────────────────────────────────────────────────────────────────

-- ── Tables ──────────────────────────────────────────────────────────────────

create table if not exists public.creator_campaigns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  app_id uuid not null references public.apps(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9-]{4,60}$'),
  title text not null check (char_length(title) between 1 and 80),
  content_type text not null default 'ugc' check (content_type in ('ugc', 'clipping')),
  status text not null default 'draft' check (status in ('draft', 'active', 'paused', 'ended')),
  brief text not null default '' check (char_length(brief) <= 8000),
  donts text not null default '' check (char_length(donts) <= 4000),
  requirements text[] not null default '{}',
  examples jsonb not null default '[]'::jsonb,
  assets_url text not null default '',
  platforms text[] not null default '{tiktok}',
  currency text not null default 'EUR',
  rate_per_1k numeric(10,2) not null default 1 check (rate_per_1k >= 0),
  min_views integer not null default 10000 check (min_views >= 0),
  max_payout numeric(10,2) check (max_payout is null or max_payout >= 0),
  flat_fee numeric(10,2) not null default 0 check (flat_fee >= 0),
  budget numeric(12,2) check (budget is null or budget >= 0),
  end_date date,
  view_window_days integer not null default 30 check (view_window_days between 1 and 365),
  offer_code text not null default '',
  dedicated_account boolean not null default true,
  auto_approve boolean not null default false,
  screening_question text not null default '' check (char_length(screening_question) <= 300),
  link_mode text not null default 'appolyn' check (link_mode in ('appolyn', 'domain')),
  link_domain text not null default '',
  link_destination text not null default 'store' check (link_destination in ('store', 'redeem')),
  -- Jeton fournisseur Apple (pt) : avec ct=c<code>, App Analytics compte les téléchargements par créateur.
  apple_pt text not null default '' check (apple_pt ~ '^[0-9]{0,15}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists creator_campaigns_user_idx on public.creator_campaigns(user_id);
create index if not exists creator_campaigns_app_idx on public.creator_campaigns(app_id);

create table if not exists public.creator_members (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.creator_campaigns(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'banned')),
  display_name text not null default '' check (char_length(display_name) <= 80),
  email text not null default '',
  country text not null default '',
  tiktok_handle text not null default '' check (tiktok_handle ~ '^[a-z0-9._]{0,40}$'),
  tiktok_verified boolean not null default false,
  tiktok_open_id text not null default '',
  pitch text not null default '' check (char_length(pitch) <= 1000),
  screening_answer text not null default '' check (char_length(screening_answer) <= 1000),
  link_code text not null check (link_code ~ '^[0-9]{4,6}$'),
  decision_reason text not null default '' check (char_length(decision_reason) <= 255),
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  unique (campaign_id, user_id),
  unique (campaign_id, link_code)
);
create unique index if not exists creator_members_handle_uidx
  on public.creator_members(campaign_id, tiktok_handle) where tiktok_handle <> '';
create index if not exists creator_members_user_idx on public.creator_members(user_id);

create table if not exists public.creator_videos (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.creator_campaigns(id) on delete cascade,
  member_id uuid not null references public.creator_members(id) on delete cascade,
  url text not null check (char_length(url) between 10 and 500),
  platform text not null default 'tiktok' check (platform in ('tiktok', 'instagram', 'youtube', 'x')),
  external_id text not null default '',
  author_handle text not null default '',
  note text not null default '' check (char_length(note) <= 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reject_reason text not null default '' check (char_length(reject_reason) <= 255),
  views bigint not null default 0 check (views >= 0),
  views_at timestamptz,
  views_source text not null default '',
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  unique (campaign_id, url)
);
create index if not exists creator_videos_campaign_idx on public.creator_videos(campaign_id, status);
create index if not exists creator_videos_member_idx on public.creator_videos(member_id);

create table if not exists public.creator_view_snapshots (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.creator_videos(id) on delete cascade,
  campaign_id uuid not null references public.creator_campaigns(id) on delete cascade,
  views bigint not null check (views >= 0),
  captured_at timestamptz not null default now(),
  source text not null default 'manuel' check (source in ('manuel', 'tiktok'))
);
create index if not exists creator_view_snapshots_video_idx on public.creator_view_snapshots(video_id, captured_at);

create table if not exists public.creator_payouts (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.creator_campaigns(id) on delete cascade,
  member_id uuid not null references public.creator_members(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  currency text not null default 'EUR',
  method text not null default '' check (char_length(method) <= 60),
  note text not null default '' check (char_length(note) <= 300),
  paid_on date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists creator_payouts_campaign_idx on public.creator_payouts(campaign_id);

create table if not exists public.creator_channels (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.creator_campaigns(id) on delete cascade,
  kind text not null default 'channel' check (kind in ('channel', 'dm')),
  name text not null default '' check (char_length(name) <= 40),
  topic text not null default '' check (char_length(topic) <= 200),
  owner_only boolean not null default false,
  member_id uuid references public.creator_members(id) on delete cascade,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  check ((kind = 'dm') = (member_id is not null))
);
create unique index if not exists creator_channels_dm_uidx on public.creator_channels(member_id) where kind = 'dm';
create unique index if not exists creator_channels_name_uidx on public.creator_channels(campaign_id, name) where kind = 'channel';
create index if not exists creator_channels_campaign_idx on public.creator_channels(campaign_id);

create table if not exists public.creator_messages (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.creator_channels(id) on delete cascade,
  campaign_id uuid not null references public.creator_campaigns(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null default '',
  from_owner boolean not null default false,
  body text not null check (char_length(body) between 1 and 4000),
  parent_id uuid references public.creator_messages(id) on delete cascade,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz
);
create index if not exists creator_messages_channel_idx on public.creator_messages(channel_id, created_at);
create index if not exists creator_messages_parent_idx on public.creator_messages(parent_id);

create table if not exists public.creator_threads (
  message_id uuid primary key references public.creator_messages(id) on delete cascade,
  channel_id uuid not null references public.creator_channels(id) on delete cascade,
  title text not null default '' check (char_length(title) <= 100),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.creator_reads (
  user_id uuid not null references auth.users(id) on delete cascade,
  channel_id uuid not null references public.creator_channels(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (user_id, channel_id)
);

create table if not exists public.creator_social_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null default 'tiktok' check (platform in ('tiktok')),
  open_id text not null,
  username text not null default '',
  display_name text not null default '',
  avatar_url text not null default '',
  access_token text not null default '',
  refresh_token text not null default '',
  expires_at timestamptz,
  refresh_expires_at timestamptz,
  scopes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, platform, open_id)
);

create table if not exists public.creator_link_clicks (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.creator_campaigns(id) on delete cascade,
  member_id uuid not null references public.creator_members(id) on delete cascade,
  clicked_at timestamptz not null default now(),
  source text not null default '',
  country text not null default '',
  device text not null default '',
  is_bot boolean not null default false
);
create index if not exists creator_link_clicks_member_idx on public.creator_link_clicks(member_id, clicked_at);

-- ── Fonctions d'accès (SECURITY DEFINER : évitent la récursion des politiques) ──

create or replace function public.creator_is_owner(p_campaign uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.creator_campaigns c where c.id = p_campaign and c.user_id = auth.uid());
$$;

-- Fiche « acceptée » du créateur connecté dans cette campagne (null sinon).
create or replace function public.creator_my_member(p_campaign uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select m.id from public.creator_members m
  where m.campaign_id = p_campaign and m.user_id = auth.uid() and m.status = 'approved'
  limit 1;
$$;

create or replace function public.creator_can_read_channel(p_channel uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.creator_channels ch
    where ch.id = p_channel and (
      public.creator_is_owner(ch.campaign_id)
      or (ch.kind = 'channel' and public.creator_my_member(ch.campaign_id) is not null)
      or (ch.kind = 'dm' and ch.member_id = public.creator_my_member(ch.campaign_id))
    )
  );
$$;

create or replace function public.creator_can_write_channel(p_channel uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.creator_channels ch
    join public.creator_campaigns c on c.id = ch.campaign_id
    where ch.id = p_channel and (
      c.user_id = auth.uid()
      or (c.status <> 'ended' and ch.kind = 'channel' and not ch.owner_only and public.creator_my_member(ch.campaign_id) is not null)
      or (c.status <> 'ended' and ch.kind = 'dm' and ch.member_id = public.creator_my_member(ch.campaign_id))
    )
  );
$$;

-- Gain d'une vidéo (Whop / Content Rewards) : rien sous le seuil de vues, vues ÷ 1 000 × tarif
-- + bonus fixe, plafonné par vidéo. Même formule que lib/creators.ts (videoEarning).
create or replace function public.creator_video_earning(
  p_views bigint, p_rate numeric, p_min_views integer, p_max numeric, p_flat numeric
) returns numeric language sql immutable as $$
  select case
    when coalesce(p_views, 0) < coalesce(p_min_views, 0) then 0
    else round(least(coalesce(p_max, 1e12), (p_views::numeric / 1000) * p_rate + coalesce(p_flat, 0)), 2)
  end;
$$;

-- ── Déclencheurs ────────────────────────────────────────────────────────────

create or replace function public.creator_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists creator_campaigns_touch on public.creator_campaigns;
create trigger creator_campaigns_touch before update on public.creator_campaigns
  for each row execute function public.creator_touch_updated_at();

-- Nouvelle campagne : les deux salons de départ (Whop « Announcements » + Discord « #general »).
create or replace function public.creator_campaign_default_channels()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.creator_channels (campaign_id, kind, name, topic, owner_only, position) values
    (new.id, 'channel', 'annonces', 'Les nouvelles de l''équipe. Seule l''équipe écrit ici.', true, 0),
    (new.id, 'channel', 'général', 'Questions, idées et entraide entre créateurs.', false, 1);
  return new;
end;
$$;
drop trigger if exists creator_campaigns_channels on public.creator_campaigns;
create trigger creator_campaigns_channels after insert on public.creator_campaigns
  for each row execute function public.creator_campaign_default_channels();

-- Message : la campagne, l'auteur affiché et le rôle viennent de la base, pas du navigateur.
create or replace function public.creator_message_fill()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_campaign uuid;
  v_owner uuid;
  v_app text;
  v_name text;
begin
  select ch.campaign_id, c.user_id, a.name into v_campaign, v_owner, v_app
  from public.creator_channels ch
  join public.creator_campaigns c on c.id = ch.campaign_id
  join public.apps a on a.id = c.app_id
  where ch.id = new.channel_id;
  new.campaign_id := v_campaign;
  new.author_id := auth.uid();
  new.from_owner := (v_owner = auth.uid());
  if new.from_owner then
    new.author_name := 'Équipe ' || coalesce(v_app, '');
  else
    select nullif(m.display_name, '') into v_name from public.creator_members m
    where m.campaign_id = v_campaign and m.user_id = auth.uid() limit 1;
    new.author_name := coalesce(v_name, 'Créateur');
  end if;
  new.created_at := now();
  new.edited_at := null;
  new.deleted_at := null;
  if new.parent_id is not null and not exists (
    select 1 from public.creator_messages p where p.id = new.parent_id and p.channel_id = new.channel_id and p.parent_id is null
  ) then
    raise exception 'Fil introuvable dans ce salon.';
  end if;
  return new;
end;
$$;
drop trigger if exists creator_messages_fill on public.creator_messages;
create trigger creator_messages_fill before insert on public.creator_messages
  for each row execute function public.creator_message_fill();

-- Modification d'un message : seuls le texte (par son auteur) et l'effacement changent. Le
-- salon, l'auteur, le nom affiché et la marque « Équipe » sont figés : personne ne se fait
-- passer pour l'équipe ni ne déplace un message dans #annonces.
create or replace function public.creator_message_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.channel_id := old.channel_id;
  new.campaign_id := old.campaign_id;
  new.author_id := old.author_id;
  new.author_name := old.author_name;
  new.from_owner := old.from_owner;
  new.parent_id := old.parent_id;
  new.created_at := old.created_at;
  if old.deleted_at is not null then
    return old;
  end if;
  if new.body is distinct from old.body then
    if auth.uid() is distinct from old.author_id then
      new.body := old.body;
      new.edited_at := old.edited_at;
    else
      new.edited_at := now();
    end if;
  else
    new.edited_at := old.edited_at;
  end if;
  if new.deleted_at is not null then
    new.deleted_at := now();
    new.body := '(message supprimé)';
  end if;
  return new;
end;
$$;
drop trigger if exists creator_messages_guard on public.creator_messages;
create trigger creator_messages_guard before update on public.creator_messages
  for each row execute function public.creator_message_guard();

create or replace function public.creator_thread_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.message_id := old.message_id;
  new.channel_id := old.channel_id;
  new.created_by := old.created_by;
  new.created_at := old.created_at;
  return new;
end;
$$;
drop trigger if exists creator_threads_guard on public.creator_threads;
create trigger creator_threads_guard before update on public.creator_threads
  for each row execute function public.creator_thread_guard();

-- Relevé de vues : la vidéo garde le dernier chiffre connu (le plus récent) relevé PENDANT sa
-- fenêtre de gains (Content Rewards : « a clip usually earns for 30 days after you submit it »).
-- Un relevé plus tardif reste dans l'historique (courbe) sans changer les vues payées.
create or replace function public.creator_snapshot_apply()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.creator_videos v
     set views = new.views, views_at = new.captured_at, views_source = new.source
    from public.creator_campaigns c
   where v.id = new.video_id and c.id = v.campaign_id
     and (v.views_at is null or v.views_at <= new.captured_at)
     and new.captured_at <= v.submitted_at + make_interval(days => c.view_window_days);
  return new;
end;
$$;
drop trigger if exists creator_view_snapshots_apply on public.creator_view_snapshots;
create trigger creator_view_snapshots_apply after insert on public.creator_view_snapshots
  for each row execute function public.creator_snapshot_apply();

-- Relevé : la campagne vient de la vidéo.
create or replace function public.creator_snapshot_fill()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  select v.campaign_id into new.campaign_id from public.creator_videos v where v.id = new.video_id;
  return new;
end;
$$;
drop trigger if exists creator_view_snapshots_fill on public.creator_view_snapshots;
create trigger creator_view_snapshots_fill before insert on public.creator_view_snapshots
  for each row execute function public.creator_snapshot_fill();

-- Vidéo soumise par un créateur : la campagne vient de sa fiche, le statut part « à valider ».
create or replace function public.creator_video_fill()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  select m.campaign_id into new.campaign_id from public.creator_members m where m.id = new.member_id;
  if not public.creator_is_owner(new.campaign_id) then
    new.status := 'pending';
    new.reject_reason := '';
    new.views := 0;
    new.views_at := null;
    new.views_source := '';
    new.reviewed_at := null;
    new.submitted_at := now();
  end if;
  return new;
end;
$$;
drop trigger if exists creator_videos_fill on public.creator_videos;
create trigger creator_videos_fill before insert on public.creator_videos
  for each row execute function public.creator_video_fill();

-- ── RLS ─────────────────────────────────────────────────────────────────────

alter table public.creator_campaigns enable row level security;
alter table public.creator_members enable row level security;
alter table public.creator_videos enable row level security;
alter table public.creator_view_snapshots enable row level security;
alter table public.creator_payouts enable row level security;
alter table public.creator_channels enable row level security;
alter table public.creator_messages enable row level security;
alter table public.creator_threads enable row level security;
alter table public.creator_reads enable row level security;
alter table public.creator_social_tokens enable row level security;
alter table public.creator_link_clicks enable row level security;

-- Campagnes : le développeur fait tout sur les siennes ; un créateur ACCEPTÉ lit la sienne (code offert
-- compris). En attente, il ne voit que la page publique (creator_campaign_public, sans le code).
create policy "creator_campaigns owner all" on public.creator_campaigns for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.apps a where a.id = app_id and a.user_id = auth.uid()));
create policy "creator_campaigns member read" on public.creator_campaigns for select to authenticated
  using (public.creator_my_member(creator_campaigns.id) is not null);

-- Créateurs : le développeur lit, décide (statut, motif), supprime ; le créateur lit SA fiche.
-- La candidature passe par creator_apply() (contrôles : campagne active, compte unique, code tiré au sort).
create policy "creator_members owner read" on public.creator_members for select to authenticated
  using (public.creator_is_owner(campaign_id));
create policy "creator_members owner update" on public.creator_members for update to authenticated
  using (public.creator_is_owner(campaign_id)) with check (public.creator_is_owner(campaign_id));
create policy "creator_members owner delete" on public.creator_members for delete to authenticated
  using (public.creator_is_owner(campaign_id));
create policy "creator_members self read" on public.creator_members for select to authenticated
  using (user_id = auth.uid());

-- Vidéos : le développeur fait tout ; le créateur accepté soumet et lit les siennes, retire une vidéo en attente.
create policy "creator_videos owner all" on public.creator_videos for all to authenticated
  using (public.creator_is_owner(campaign_id)) with check (public.creator_is_owner(campaign_id));
create policy "creator_videos self read" on public.creator_videos for select to authenticated
  using (exists (select 1 from public.creator_members m where m.id = member_id and m.user_id = auth.uid()));
create policy "creator_videos self insert" on public.creator_videos for insert to authenticated
  with check (
    exists (
      select 1 from public.creator_members m
      join public.creator_campaigns c on c.id = m.campaign_id
      where m.id = creator_videos.member_id and m.user_id = auth.uid() and m.status = 'approved'
        and c.id = creator_videos.campaign_id and c.status = 'active'
    )
    and status = 'pending' and views = 0
  );
create policy "creator_videos self delete pending" on public.creator_videos for delete to authenticated
  using (status = 'pending' and exists (select 1 from public.creator_members m where m.id = member_id and m.user_id = auth.uid()));

-- Relevés de vues : le développeur saisit et lit ; le créateur lit ceux de ses vidéos.
create policy "creator_view_snapshots owner all" on public.creator_view_snapshots for all to authenticated
  using (public.creator_is_owner(campaign_id))
  with check (exists (select 1 from public.creator_videos v where v.id = video_id and public.creator_is_owner(v.campaign_id)));
create policy "creator_view_snapshots self read" on public.creator_view_snapshots for select to authenticated
  using (exists (
    select 1 from public.creator_videos v join public.creator_members m on m.id = v.member_id
    where v.id = video_id and m.user_id = auth.uid()
  ));

-- Paiements notés : le développeur fait tout ; le créateur lit les siens.
create policy "creator_payouts owner all" on public.creator_payouts for all to authenticated
  using (public.creator_is_owner(campaign_id))
  with check (exists (select 1 from public.creator_members m where m.id = creator_payouts.member_id and m.campaign_id = creator_payouts.campaign_id)
              and public.creator_is_owner(campaign_id));
create policy "creator_payouts self read" on public.creator_payouts for select to authenticated
  using (exists (select 1 from public.creator_members m where m.id = member_id and m.user_id = auth.uid()));

-- Salons : le développeur crée et gère ; un créateur accepté lit les salons et SA discussion individuelle.
create policy "creator_channels owner all" on public.creator_channels for all to authenticated
  using (public.creator_is_owner(campaign_id))
  with check (public.creator_is_owner(campaign_id)
              and (member_id is null or exists (select 1 from public.creator_members m where m.id = creator_channels.member_id and m.campaign_id = creator_channels.campaign_id)));
create policy "creator_channels member read" on public.creator_channels for select to authenticated
  using (public.creator_can_read_channel(id));

-- Messages : lecture si accès au salon ; écriture si droit d'écrire ; chacun modifie ou efface les siens.
create policy "creator_messages read" on public.creator_messages for select to authenticated
  using (public.creator_can_read_channel(channel_id));
create policy "creator_messages insert" on public.creator_messages for insert to authenticated
  with check (author_id = auth.uid() and public.creator_can_write_channel(channel_id));
create policy "creator_messages update own" on public.creator_messages for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid() and public.creator_can_read_channel(channel_id));
create policy "creator_messages owner moderate" on public.creator_messages for update to authenticated
  using (public.creator_is_owner(campaign_id)) with check (public.creator_is_owner(campaign_id));

create policy "creator_threads read" on public.creator_threads for select to authenticated
  using (public.creator_can_read_channel(channel_id));
create policy "creator_threads insert" on public.creator_threads for insert to authenticated
  with check (created_by = auth.uid() and public.creator_can_write_channel(channel_id)
              and exists (select 1 from public.creator_messages m where m.id = creator_threads.message_id and m.channel_id = creator_threads.channel_id and m.parent_id is null));
create policy "creator_threads update" on public.creator_threads for update to authenticated
  using (created_by = auth.uid() or exists (select 1 from public.creator_channels ch where ch.id = channel_id and public.creator_is_owner(ch.campaign_id)))
  with check (public.creator_can_read_channel(channel_id));

create policy "creator_reads own" on public.creator_reads for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.creator_can_read_channel(channel_id));

-- Jetons TikTok : écrits SEULEMENT par le serveur (clé service, après la connexion TikTok et
-- chiffrés) : sinon un créateur pourrait inscrire le @ d'un autre et obtenir la pastille
-- « vérifié ». Le créateur voit et supprime les siens (déconnexion).
create policy "creator_social_tokens own read" on public.creator_social_tokens for select to authenticated
  using (user_id = auth.uid());
create policy "creator_social_tokens own delete" on public.creator_social_tokens for delete to authenticated
  using (user_id = auth.uid());

-- Clics : le développeur lit ceux de ses campagnes ; le créateur lit les siens. Écriture : creator_link_hit().
create policy "creator_link_clicks owner read" on public.creator_link_clicks for select to authenticated
  using (public.creator_is_owner(campaign_id));
create policy "creator_link_clicks self read" on public.creator_link_clicks for select to authenticated
  using (exists (select 1 from public.creator_members m where m.id = member_id and m.user_id = auth.uid()));

-- ── Fonctions appelées par l'interface ──────────────────────────────────────

-- Page publique d'une campagne (visiteur non connecté compris). Jamais un brouillon.
create or replace function public.creator_campaign_public(p_slug text)
returns table (
  id uuid, slug text, title text, content_type text, status text, brief text, donts text,
  requirements text[], examples jsonb, assets_url text, platforms text[], currency text,
  rate_per_1k numeric, min_views integer, max_payout numeric, flat_fee numeric, budget numeric,
  end_date date, view_window_days integer, dedicated_account boolean, auto_approve boolean,
  screening_question text, app_name text, app_icon text, app_store_url text,
  budget_used numeric, creators_count integer, is_owner boolean, my_status text
) language sql stable security definer set search_path = public as $$
  select c.id, c.slug, c.title, c.content_type, c.status, c.brief, c.donts,
         c.requirements, c.examples, c.assets_url, c.platforms, c.currency,
         c.rate_per_1k, c.min_views, c.max_payout, c.flat_fee, c.budget,
         c.end_date, c.view_window_days, c.dedicated_account, c.auto_approve,
         c.screening_question, a.name, a.icon_url, a.store_url,
         coalesce((select sum(public.creator_video_earning(v.views, c.rate_per_1k, c.min_views, c.max_payout, c.flat_fee))
                   from public.creator_videos v where v.campaign_id = c.id and v.status = 'approved'), 0),
         (select count(*)::int from public.creator_members m where m.campaign_id = c.id and m.status = 'approved'),
         (c.user_id = auth.uid()),
         (select m.status from public.creator_members m where m.campaign_id = c.id and m.user_id = auth.uid() limit 1)
  from public.creator_campaigns c
  join public.apps a on a.id = c.app_id
  where c.slug = lower(p_slug) and c.status <> 'draft';
$$;

-- Les campagnes du créateur connecté, acceptées ou non (accueil de son espace, comme la liste
-- des programmes d'un partenaire Dub).
create or replace function public.creator_my_campaigns()
returns table (member_id uuid, my_status text, campaign_id uuid, slug text, title text, status text,
               app_name text, app_icon text, joined_at timestamptz)
language sql stable security definer set search_path = public as $$
  select m.id, m.status, c.id, c.slug, c.title, c.status, a.name, a.icon_url, m.created_at
  from public.creator_members m
  join public.creator_campaigns c on c.id = m.campaign_id and c.status <> 'draft'
  join public.apps a on a.id = c.app_id
  where m.user_id = auth.uid()
  order by m.created_at desc;
$$;

-- Candidature (Collabstr « Submit Application », Dub « Applications ») : contrôles côté base.
create or replace function public.creator_apply(
  p_slug text, p_display_name text, p_tiktok_handle text, p_country text, p_pitch text, p_screening_answer text
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_c public.creator_campaigns%rowtype;
  v_existing public.creator_members%rowtype;
  v_handle text := lower(regexp_replace(coalesce(p_tiktok_handle, ''), '^@', ''));
  v_code text;
  v_email text;
  v_id uuid;
  i int := 0;
begin
  if auth.uid() is null then raise exception 'Connecte-toi pour rejoindre la campagne.'; end if;
  select * into v_c from public.creator_campaigns where slug = lower(p_slug);
  if not found or v_c.status = 'draft' then raise exception 'Campagne introuvable.'; end if;
  if v_c.status <> 'active' then raise exception 'Cette campagne ne prend plus de créateurs.'; end if;
  if v_c.user_id = auth.uid() then raise exception 'C''est ta propre campagne : partage ce lien à tes créateurs.'; end if;

  select * into v_existing from public.creator_members where campaign_id = v_c.id and user_id = auth.uid();
  if found then
    if v_existing.status in ('rejected', 'banned') then raise exception 'Ta candidature à cette campagne a été refusée.'; end if;
    return v_existing.id;
  end if;

  if char_length(trim(coalesce(p_display_name, ''))) = 0 then raise exception 'Indique ton prénom ou ton nom de créateur.'; end if;
  if v_handle !~ '^[a-z0-9._]{2,24}$' then raise exception 'Ton @TikTok n''est pas valide.'; end if;
  if v_c.dedicated_account and exists (
    select 1 from public.creator_members where campaign_id = v_c.id and tiktok_handle = v_handle
  ) then
    raise exception 'Ce compte TikTok est déjà inscrit à cette campagne : un compte par créateur.';
  end if;
  if char_length(trim(coalesce(v_c.screening_question, ''))) > 0 and char_length(trim(coalesce(p_screening_answer, ''))) = 0 then
    raise exception 'Réponds à la question de la campagne.';
  end if;

  -- Code de suivi : 4 chiffres tirés au hasard, uniques parmi toutes les campagnes de cette app.
  loop
    i := i + 1;
    v_code := lpad((floor(random() * 10000))::int::text, 4, '0');
    if i > 60 then v_code := lpad((floor(random() * 1000000))::int::text, 6, '0'); end if;
    exit when not exists (
      select 1 from public.creator_members m join public.creator_campaigns c on c.id = m.campaign_id
      where c.app_id = v_c.app_id and m.link_code = v_code
    );
  end loop;

  select u.email into v_email from auth.users u where u.id = auth.uid();

  insert into public.creator_members (campaign_id, user_id, status, display_name, email, country, tiktok_handle,
                                      pitch, screening_answer, link_code, decided_at)
  values (v_c.id, auth.uid(), case when v_c.auto_approve then 'approved' else 'pending' end,
          left(trim(p_display_name), 80), coalesce(v_email, ''), left(coalesce(p_country, ''), 2), v_handle,
          left(coalesce(p_pitch, ''), 1000), left(coalesce(p_screening_answer, ''), 1000), v_code,
          case when v_c.auto_approve then now() else null end)
  returning id into v_id;
  return v_id;
end;
$$;

-- Discussion individuelle (Dub Messages) : ouverte par le développeur ou par le créateur accepté.
create or replace function public.creator_open_dm(p_member uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_m public.creator_members%rowtype;
  v_id uuid;
begin
  select * into v_m from public.creator_members where id = p_member;
  if not found then raise exception 'Créateur introuvable.'; end if;
  if not (public.creator_is_owner(v_m.campaign_id) or (v_m.user_id = auth.uid() and v_m.status = 'approved')) then
    raise exception 'Accès refusé.';
  end if;
  select id into v_id from public.creator_channels where member_id = p_member and kind = 'dm';
  if v_id is null then
    insert into public.creator_channels (campaign_id, kind, member_id, position)
    values (v_m.campaign_id, 'dm', p_member, 100)
    returning id into v_id;
  end if;
  return v_id;
end;
$$;

-- TikTok connecté (OAuth) : la fiche du créateur prend le vrai @ et passe « vérifiée ».
create or replace function public.creator_link_tiktok(p_member uuid, p_open_id text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_m public.creator_members%rowtype;
  v_t public.creator_social_tokens%rowtype;
  v_c public.creator_campaigns%rowtype;
begin
  select * into v_m from public.creator_members where id = p_member and user_id = auth.uid();
  if not found then raise exception 'Fiche introuvable.'; end if;
  select * into v_t from public.creator_social_tokens where user_id = auth.uid() and platform = 'tiktok' and open_id = p_open_id;
  if not found then raise exception 'Compte TikTok non connecté.'; end if;
  select * into v_c from public.creator_campaigns where id = v_m.campaign_id;
  if v_c.dedicated_account and v_t.username <> '' and exists (
    select 1 from public.creator_members where campaign_id = v_m.campaign_id and id <> v_m.id
      and (tiktok_open_id = p_open_id or tiktok_handle = lower(v_t.username))
  ) then
    raise exception 'Ce compte TikTok est déjà utilisé par un autre créateur de la campagne.';
  end if;
  update public.creator_members
     set tiktok_open_id = p_open_id,
         tiktok_verified = true,
         tiktok_handle = case when v_t.username <> '' then lower(v_t.username) else tiktok_handle end
   where id = v_m.id;
end;
$$;

-- Lien de suivi Appolyn /r/<campagne>/<code> : compte le clic, renvoie de quoi rediriger.
create or replace function public.creator_link_hit(
  p_slug text, p_code text, p_source text, p_country text, p_device text, p_is_bot boolean
) returns table (r_store_url text, r_asc_app_id text, r_offer_code text, r_destination text, r_link_code text, r_apple_pt text)
language plpgsql security definer set search_path = public as $$
declare
  v_c public.creator_campaigns%rowtype;
  v_m public.creator_members%rowtype;
begin
  select * into v_c from public.creator_campaigns c where c.slug = lower(p_slug) and c.status <> 'draft';
  if not found then return; end if;
  select * into v_m from public.creator_members m where m.campaign_id = v_c.id and m.link_code = p_code and m.status = 'approved';
  if not found then return; end if;
  insert into public.creator_link_clicks (campaign_id, member_id, source, country, device, is_bot)
  values (v_c.id, v_m.id, left(coalesce(p_source, ''), 30), left(coalesce(p_country, ''), 2),
          left(coalesce(p_device, ''), 20), coalesce(p_is_bot, false));
  return query
    select coalesce(a.store_url, ''), coalesce(a.asc_app_id, ''), v_c.offer_code, v_c.link_destination, v_m.link_code, v_c.apple_pt
    from public.apps a where a.id = v_c.app_id;
end;
$$;

revoke all on function public.creator_apply(text, text, text, text, text, text) from public, anon;
revoke all on function public.creator_open_dm(uuid) from public, anon;
revoke all on function public.creator_link_tiktok(uuid, text) from public, anon;
revoke all on function public.creator_my_campaigns() from public, anon;
grant execute on function public.creator_campaign_public(text) to anon, authenticated;
grant execute on function public.creator_my_campaigns() to authenticated;
grant execute on function public.creator_apply(text, text, text, text, text, text) to authenticated;
grant execute on function public.creator_open_dm(uuid) to authenticated;
grant execute on function public.creator_link_tiktok(uuid, text) to authenticated;
grant execute on function public.creator_link_hit(text, text, text, text, text, boolean) to anon, authenticated;

-- Messages en direct (Supabase Realtime respecte la RLS de creator_messages).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'creator_messages') then
    alter publication supabase_realtime add table public.creator_messages;
  end if;
end;
$$;
