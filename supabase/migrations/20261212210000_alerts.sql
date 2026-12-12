-- 12/12/2026 : Alertes de paiement et d'événements (page Notifications › Alertes).
-- NON APPLIQUÉE automatiquement. Additive : 5 nouvelles tables, aucune table existante modifiée.
-- Les pages et les routes fonctionnent sans elle (message honnête « pas encore activé »).
--
-- Copié de :
-- - RevenueCat et Superwall : une adresse par app pour les App Store Server Notifications V2,
--   transfert vers l'ancien serveur (« Forwarding URL », `forward_replaced`) ;
-- - Dodo Payments : une destination par adresse ou salon, chacune avec ses préférences, 10 au plus ;
-- - Adapty (« Last sent events ») et RevenueCat (« Webhook Events ») : journal d'envoi ;
-- - Dodo (« In-App ») : la cloche du tableau de bord.
-- Étude : autopilote/specs/alertes.md.
--
-- Écritures du serveur (réception Apple, envois) : clé service uniquement. RLS stricte par user_id.

-- 1. Adresse de réception d'une app (une par app). Le jeton est dans l'URL donnée à Apple.
create table if not exists public.alert_endpoints (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  app_id uuid not null references public.apps(id) on delete cascade,
  token text not null unique check (length(token) >= 32),
  forward_url text not null default '',
  last_received_at timestamptz,
  last_environment text,
  received_count int not null default 0,
  last_error text not null default '',
  created_at timestamptz not null default now(),
  unique (app_id)
);
alter table public.alert_endpoints enable row level security;
drop policy if exists "alert_endpoints_select_own" on public.alert_endpoints;
create policy "alert_endpoints_select_own" on public.alert_endpoints
  for select using (user_id = (select auth.uid()));
drop policy if exists "alert_endpoints_insert_own" on public.alert_endpoints;
create policy "alert_endpoints_insert_own" on public.alert_endpoints
  for insert with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.apps a where a.id = app_id and a.user_id = (select auth.uid()))
  );
drop policy if exists "alert_endpoints_update_own" on public.alert_endpoints;
create policy "alert_endpoints_update_own" on public.alert_endpoints
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "alert_endpoints_delete_own" on public.alert_endpoints;
create policy "alert_endpoints_delete_own" on public.alert_endpoints
  for delete using (user_id = (select auth.uid()));

-- 2. Événements reçus d'Apple (une ligne par notification V2, dédoublonnée par notificationUUID :
--    Apple renvoie la même notification jusqu'à 5 fois si on ne répond pas 200).
create table if not exists public.app_store_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  app_id uuid not null references public.apps(id) on delete cascade,
  notification_uuid text not null unique,
  notification_type text not null,
  subtype text not null default '',
  kind text not null,
  environment text not null default 'Production',
  product_id text not null default '',
  price numeric,
  currency text not null default '',
  country text not null default '',
  offer_type int,
  offer_discount_type text not null default '',
  transaction_id text not null default '',
  original_transaction_id text not null default '',
  occurred_at timestamptz not null,
  expires_at timestamptz,
  payload jsonb not null default '{}'::jsonb,
  deliveries jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists app_store_events_app_occurred on public.app_store_events (app_id, occurred_at desc);
create index if not exists app_store_events_user_occurred on public.app_store_events (user_id, occurred_at desc);
create index if not exists app_store_events_original on public.app_store_events (app_id, original_transaction_id, occurred_at desc);
alter table public.app_store_events enable row level security;
drop policy if exists "app_store_events_select_own" on public.app_store_events;
create policy "app_store_events_select_own" on public.app_store_events
  for select using (user_id = (select auth.uid()));

-- 3. Destinations : une ligne par adresse e-mail, salon Slack, salon Discord, webhook, navigateur.
--    events = types d'événements activés (catalogue lib/alerts/catalog.ts) ; app_id null = toutes les apps.
create table if not exists public.alert_destinations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  channel text not null check (channel in ('in_app','email','slack','discord','webhook','push')),
  name text not null default '',
  target text not null default '',
  auth_header text not null default '',
  push_subscription jsonb,
  app_id uuid references public.apps(id) on delete cascade,
  environment text not null default 'production' check (environment in ('production','both')),
  events text[] not null default '{}',
  cadence text not null default 'realtime' check (cadence in ('realtime','daily')),
  digests text[] not null default '{}',
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists alert_destinations_user on public.alert_destinations (user_id);
alter table public.alert_destinations enable row level security;
drop policy if exists "alert_destinations_select_own" on public.alert_destinations;
create policy "alert_destinations_select_own" on public.alert_destinations
  for select using (user_id = (select auth.uid()));
drop policy if exists "alert_destinations_insert_own" on public.alert_destinations;
create policy "alert_destinations_insert_own" on public.alert_destinations
  for insert with check (
    user_id = (select auth.uid())
    and (app_id is null or exists (select 1 from public.apps a where a.id = app_id and a.user_id = (select auth.uid())))
  );
drop policy if exists "alert_destinations_update_own" on public.alert_destinations;
create policy "alert_destinations_update_own" on public.alert_destinations
  for update using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (app_id is null or exists (select 1 from public.apps a where a.id = app_id and a.user_id = (select auth.uid())))
  );
drop policy if exists "alert_destinations_delete_own" on public.alert_destinations;
create policy "alert_destinations_delete_own" on public.alert_destinations
  for delete using (user_id = (select auth.uid()));

-- Plafond de 10 destinations par compte, comme Dodo Payments (« up to 10 notification channels »).
create or replace function public.alert_destinations_cap() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.alert_destinations where user_id = new.user_id) >= 10 then
    raise exception 'Limite de 10 destinations atteinte' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists alert_destinations_cap on public.alert_destinations;
create trigger alert_destinations_cap before insert on public.alert_destinations
  for each row execute function public.alert_destinations_cap();

-- 4. Cloche « Dans Appolyn » : une ligne par alerte, marquée lue au clic (Dodo « In-App »).
create table if not exists public.alert_inbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  app_id uuid references public.apps(id) on delete cascade,
  event_id uuid references public.app_store_events(id) on delete cascade,
  kind text not null,
  title text not null,
  body text not null default '',
  href text not null default '',
  test boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists alert_inbox_user_created on public.alert_inbox (user_id, created_at desc);
alter table public.alert_inbox enable row level security;
drop policy if exists "alert_inbox_select_own" on public.alert_inbox;
create policy "alert_inbox_select_own" on public.alert_inbox
  for select using (user_id = (select auth.uid()));
drop policy if exists "alert_inbox_update_own" on public.alert_inbox;
create policy "alert_inbox_update_own" on public.alert_inbox
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "alert_inbox_delete_own" on public.alert_inbox;
create policy "alert_inbox_delete_own" on public.alert_inbox
  for delete using (user_id = (select auth.uid()));

-- 5. Journal d'envoi par destination (Adapty « Last sent events » : Événement | Statut | Environnement | Date).
create table if not exists public.alert_deliveries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  destination_id uuid not null references public.alert_destinations(id) on delete cascade,
  event_id uuid references public.app_store_events(id) on delete set null,
  kind text not null,
  environment text not null default 'Production',
  status text not null check (status in ('sent','failed')),
  detail text not null default '',
  test boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists alert_deliveries_destination_created on public.alert_deliveries (destination_id, created_at desc);
alter table public.alert_deliveries enable row level security;
drop policy if exists "alert_deliveries_select_own" on public.alert_deliveries;
create policy "alert_deliveries_select_own" on public.alert_deliveries
  for select using (user_id = (select auth.uid()));
