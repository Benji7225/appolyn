-- 12/12/2026 : Utilisateurs (audiences, notes) et Paywalls (designs, campagnes, audiences de campagne,
-- expériences, assignations). NON APPLIQUÉE automatiquement. Additive : 7 nouvelles tables, aucune table
-- existante modifiée. Les pages fonctionnent sans elle (message « arrive avec la migration du 12/12 »).
--
-- Copié de (étude : autopilote/specs/paywalls-utilisateurs.md) :
-- - RevenueCat Audiences (ex « Customer Lists ») : un jeu de filtres enregistré, groupes en OU, conditions en ET ;
--   description de 240 caractères au plus : Adapty Segments ;
-- - RevenueCat Customer Notes : 255 caractères, 10 notes par client ;
-- - Superwall Paywalls : identifiant, notes Markdown de 10 000 caractères, archivage restaurable ;
--   RevenueCat Paywalls : statut brouillon / publié ;
-- - Superwall Campaigns : statut Active / Inactive / Archived, placements, audiences évaluées de haut en bas,
--   répartition en % entre paywalls, groupe témoin (holdout), filtre de droits, limite d'affichage ; une nouvelle
--   audience démarre en pause ; assignation collante (« they will continue to see that assignment ») ;
-- - RevenueCat Experiments : 2 à 4 variantes (A contrôle, B à D tests), type, notes, métrique principale,
--   statut, gagnant et mode de déploiement.
--
-- RLS stricte : chaque ligne appartient à user_id, et l'app (ou la campagne) doit appartenir au même compte.
-- `paywall_assignments` n'est écrite que par le serveur (clé service), le propriétaire la lit.

-- Mise à jour automatique de updated_at (nom propre à cette migration pour ne rien écraser).
create or replace function public.pwc_touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- 1. Audiences enregistrées (RevenueCat Audiences) ─────────────────────────────────────────────────
create table if not exists public.customer_audiences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  app_id uuid not null references public.apps(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 80),
  description text not null default '' check (length(description) <= 240),
  filters jsonb not null default '{"groups":[]}'::jsonb check (jsonb_typeof(filters) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists customer_audiences_app on public.customer_audiences (app_id, created_at);
drop trigger if exists customer_audiences_touch on public.customer_audiences;
create trigger customer_audiences_touch before update on public.customer_audiences
  for each row execute function public.pwc_touch_updated_at();

-- 2. Notes de fiche client (RevenueCat Customer Notes) ──────────────────────────────────────────────
-- customer_key = « sdk:<id sdk_clients> » ou « apple:<original_transaction_id> ».
create table if not exists public.customer_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  app_id uuid not null references public.apps(id) on delete cascade,
  customer_key text not null check (length(customer_key) between 1 and 200),
  body text not null check (length(btrim(body)) between 1 and 255),
  created_at timestamptz not null default now()
);
create index if not exists customer_notes_customer on public.customer_notes (app_id, customer_key, created_at desc);

create or replace function public.customer_notes_cap() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.customer_notes where app_id = new.app_id and customer_key = new.customer_key) >= 10 then
    raise exception 'Limite de 10 notes par client atteinte' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists customer_notes_cap on public.customer_notes;
create trigger customer_notes_cap before insert on public.customer_notes
  for each row execute function public.customer_notes_cap();

-- 3. Paywalls de l'éditeur (Superwall Paywalls, RevenueCat Paywalls) ───────────────────────────────
-- identifier = l'identifiant que l'app envoie avec Appolyn.paywall("…") : c'est ce qui relie la
-- configuration aux statistiques déjà reçues.
create table if not exists public.paywall_designs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  app_id uuid not null references public.apps(id) on delete cascade,
  identifier text not null check (identifier ~ '^[A-Za-z0-9_.-]{1,64}$'),
  name text not null check (length(btrim(name)) between 1 and 80),
  template text not null default 'blank' check (length(template) <= 40),
  config jsonb not null default '{}'::jsonb check (jsonb_typeof(config) = 'object'),
  status text not null default 'draft' check (status in ('draft', 'published')),
  notes text not null default '' check (length(notes) <= 10000),
  archived_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (app_id, identifier)
);
create index if not exists paywall_designs_app on public.paywall_designs (app_id, updated_at desc);
drop trigger if exists paywall_designs_touch on public.paywall_designs;
create trigger paywall_designs_touch before update on public.paywall_designs
  for each row execute function public.pwc_touch_updated_at();

-- 4. Campagnes (Superwall Campaigns) ────────────────────────────────────────────────────────────────
create table if not exists public.paywall_campaigns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  app_id uuid not null references public.apps(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 80),
  status text not null default 'inactive' check (status in ('active', 'inactive', 'archived')),
  placements text[] not null default '{}' check (cardinality(placements) <= 50),
  notes text not null default '' check (length(notes) <= 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists paywall_campaigns_app on public.paywall_campaigns (app_id, created_at);
drop trigger if exists paywall_campaigns_touch on public.paywall_campaigns;
create trigger paywall_campaigns_touch before update on public.paywall_campaigns
  for each row execute function public.pwc_touch_updated_at();

-- Répartition d'une audience : [{ "paywall": "<identifier>", "weight": 50 }, …] + holdout = 100 %
-- (Superwall : « your percentages should equal 100… unless you're purposely creating a holdout »,
-- « The holdout gets the rest », « Shares are whole numbers »). Vide = « Aucun paywall ».
create or replace function public.paywall_split_ok(variants jsonb, holdout int) returns boolean
language sql immutable as $$
  select jsonb_typeof(variants) = 'array'
    and jsonb_array_length(variants) <= 20
    and (
      jsonb_array_length(variants) = 0
      or (
        not exists (
          select 1 from jsonb_array_elements(variants) v
          where jsonb_typeof(v) <> 'object'
             or coalesce(v ->> 'paywall', '') !~ '^[A-Za-z0-9_.-]{1,64}$'
             or coalesce(v ->> 'weight', '') !~ '^[0-9]{1,3}$'
        )
        and (select coalesce(sum((v ->> 'weight')::int), 0) from jsonb_array_elements(variants) v) + holdout = 100
      )
    )
$$;

create table if not exists public.paywall_campaign_audiences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  campaign_id uuid not null references public.paywall_campaigns(id) on delete cascade,
  position int not null default 0,
  name text not null check (length(btrim(name)) between 1 and 80),
  audience_id uuid references public.customer_audiences(id) on delete set null,
  filters jsonb not null default '{"groups":[]}'::jsonb check (jsonb_typeof(filters) = 'object'),
  entitlement_rule text not null default 'unsubscribed'
    check (entitlement_rule in ('unsubscribed', 'all', 'auto_renew_off', 'expired')),
  limit_count int check (limit_count is null or limit_count between 1 and 1000),
  limit_minutes int check (limit_minutes is null or limit_minutes between 1 and 525600),
  variants jsonb not null default '[]'::jsonb,
  holdout int not null default 0 check (holdout between 0 and 100),
  status text not null default 'paused' check (status in ('live', 'paused')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint paywall_campaign_audiences_split check (public.paywall_split_ok(variants, holdout))
);
create index if not exists paywall_campaign_audiences_campaign on public.paywall_campaign_audiences (campaign_id, position);
drop trigger if exists paywall_campaign_audiences_touch on public.paywall_campaign_audiences;
create trigger paywall_campaign_audiences_touch before update on public.paywall_campaign_audiences
  for each row execute function public.pwc_touch_updated_at();

-- 5. Expériences (RevenueCat Experiments) ───────────────────────────────────────────────────────────
-- variants = [{ "key": "A", "paywall": "<identifier>" }, …] : A contrôle, B à D tests.
create table if not exists public.paywall_experiments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  app_id uuid not null references public.apps(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 80),
  type text not null default '' check (type in ('', 'intro_offer', 'free_trial', 'paywall_design', 'price_point', 'duration', 'ordering', 'other')),
  notes text not null default '' check (length(notes) <= 10000),
  metric text not null default 'initial_conversion' check (metric in ('initial_conversion', 'revenue_per_user')),
  variants jsonb not null default '[]'::jsonb check (jsonb_typeof(variants) = 'array' and jsonb_array_length(variants) <= 4),
  campaign_audience_id uuid references public.paywall_campaign_audiences(id) on delete set null,
  status text not null default 'draft' check (status in ('draft', 'running', 'stopped')),
  started_at timestamptz,
  stopped_at timestamptz,
  winner text check (winner is null or winner in ('A', 'B', 'C', 'D')),
  rollout text not null default '' check (rollout in ('', 'audience', 'none')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint paywall_experiments_running check (status = 'draft' or (jsonb_array_length(variants) between 2 and 4 and started_at is not null))
);
create index if not exists paywall_experiments_app on public.paywall_experiments (app_id, created_at desc);
drop trigger if exists paywall_experiments_touch on public.paywall_experiments;
create trigger paywall_experiments_touch before update on public.paywall_experiments
  for each row execute function public.pwc_touch_updated_at();

-- 6. Assignations collantes (Superwall) : écrites par la route du SDK (clé service) seulement ─────────
create table if not exists public.paywall_assignments (
  audience_id uuid not null references public.paywall_campaign_audiences(id) on delete cascade,
  idfv text not null check (length(idfv) between 1 and 100),
  user_id uuid not null references auth.users(id) on delete cascade,
  paywall text not null default '',
  holdout boolean not null default false,
  assigned_at timestamptz not null default now(),
  primary key (audience_id, idfv)
);

-- RLS ────────────────────────────────────────────────────────────────────────────────────────────────
alter table public.customer_audiences enable row level security;
alter table public.customer_notes enable row level security;
alter table public.paywall_designs enable row level security;
alter table public.paywall_campaigns enable row level security;
alter table public.paywall_campaign_audiences enable row level security;
alter table public.paywall_experiments enable row level security;
alter table public.paywall_assignments enable row level security;

-- Tables rattachées à une app : lecture, ajout, modification, suppression par le propriétaire de l'app.
do $$
declare t text;
begin
  foreach t in array array['customer_audiences', 'customer_notes', 'paywall_designs', 'paywall_campaigns', 'paywall_experiments'] loop
    execute format('drop policy if exists %I on public.%I', t || '_select_own', t);
    execute format('create policy %I on public.%I for select using (user_id = (select auth.uid()))', t || '_select_own', t);
    execute format('drop policy if exists %I on public.%I', t || '_insert_own', t);
    execute format('create policy %I on public.%I for insert with check (user_id = (select auth.uid()) and exists (select 1 from public.apps a where a.id = app_id and a.user_id = (select auth.uid())))', t || '_insert_own', t);
    execute format('drop policy if exists %I on public.%I', t || '_update_own', t);
    execute format('create policy %I on public.%I for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and exists (select 1 from public.apps a where a.id = app_id and a.user_id = (select auth.uid())))', t || '_update_own', t);
    execute format('drop policy if exists %I on public.%I', t || '_delete_own', t);
    execute format('create policy %I on public.%I for delete using (user_id = (select auth.uid()))', t || '_delete_own', t);
  end loop;
end $$;

-- Audiences de campagne : la campagne doit appartenir au compte.
drop policy if exists paywall_campaign_audiences_select_own on public.paywall_campaign_audiences;
create policy paywall_campaign_audiences_select_own on public.paywall_campaign_audiences
  for select using (user_id = (select auth.uid()));
drop policy if exists paywall_campaign_audiences_insert_own on public.paywall_campaign_audiences;
create policy paywall_campaign_audiences_insert_own on public.paywall_campaign_audiences
  for insert with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.paywall_campaigns c where c.id = campaign_id and c.user_id = (select auth.uid()))
  );
drop policy if exists paywall_campaign_audiences_update_own on public.paywall_campaign_audiences;
create policy paywall_campaign_audiences_update_own on public.paywall_campaign_audiences
  for update using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.paywall_campaigns c where c.id = campaign_id and c.user_id = (select auth.uid()))
  );
drop policy if exists paywall_campaign_audiences_delete_own on public.paywall_campaign_audiences;
create policy paywall_campaign_audiences_delete_own on public.paywall_campaign_audiences
  for delete using (user_id = (select auth.uid()));

-- Assignations : lecture seule pour le propriétaire.
drop policy if exists paywall_assignments_select_own on public.paywall_assignments;
create policy paywall_assignments_select_own on public.paywall_assignments
  for select using (user_id = (select auth.uid()));
