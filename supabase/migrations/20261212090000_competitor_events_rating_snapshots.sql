-- 12/12/2026 : pages Avis et Concurrents.
-- NON APPLIQUÉE automatiquement. Les pages fonctionnent sans elle :
-- - l'historique des versions des concurrents se lit en direct sur la page App Store ;
-- - l'instantané de base continue d'être enregistré.
-- Elle ajoute : les autres changements des concurrents (titre, captures, prix…) avec
-- leur avant/après, et l'histogramme quotidien des notes de l'app du dev par pays.

-- 1. Instantanés concurrents enrichis (avant/après possible élément par élément).
alter table if exists public.competitor_snapshots
  add column if not exists subtitle text,
  add column if not exists description text,
  add column if not exists release_notes text,
  add column if not exists version_date timestamptz,
  add column if not exists screenshot_urls text[],
  add column if not exists in_app_purchases jsonb,
  add column if not exists languages text[],
  add column if not exists file_size_bytes bigint,
  add column if not exists genres text[],
  add column if not exists app_events jsonb,
  add column if not exists rating_counts int[];

create index if not exists competitor_snapshots_competitor_captured
  on public.competitor_snapshots (competitor_id, captured_at desc);

-- 2. Événements concurrents : une ligne par changement détecté.
--    source = 'appstore_history' (version publiée, datée par Apple)
--          ou 'snapshot' (changement vu par le relevé quotidien, daté du jour du relevé).
create table if not exists public.competitor_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  competitor_id uuid not null references public.competitors(id) on delete cascade,
  kind text not null check (kind in ('version','title','subtitle','description','screenshots','icon','price','iap','category','size','languages','events','rating')),
  label text not null default '',
  detail text not null default '',
  before jsonb,
  after jsonb,
  occurred_at timestamptz not null,
  source text not null default 'snapshot' check (source in ('appstore_history','snapshot')),
  dedupe_key text not null,
  created_at timestamptz not null default now(),
  unique (competitor_id, dedupe_key)
);
create index if not exists competitor_events_competitor_occurred
  on public.competitor_events (competitor_id, occurred_at desc);
create index if not exists competitor_events_user_occurred
  on public.competitor_events (user_id, occurred_at desc);

alter table public.competitor_events enable row level security;
drop policy if exists "competitor_events_select_own" on public.competitor_events;
create policy "competitor_events_select_own" on public.competitor_events
  for select using (user_id = (select auth.uid()));
drop policy if exists "competitor_events_insert_own" on public.competitor_events;
create policy "competitor_events_insert_own" on public.competitor_events
  for insert with check (user_id = (select auth.uid()));
drop policy if exists "competitor_events_delete_own" on public.competitor_events;
create policy "competitor_events_delete_own" on public.competitor_events
  for delete using (user_id = (select auth.uid()));

-- 3. Histogramme quotidien des notes publiques de l'app du dev, par pays.
--    counts = nombre de notes de 5★ à 1★ (ordre d'Apple). Les nouvelles notes d'un jour
--    = différence entre deux jours consécutifs.
create table if not exists public.app_rating_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  app_id uuid not null references public.apps(id) on delete cascade,
  country text not null,
  captured_on date not null default current_date,
  total int not null,
  average numeric,
  counts int[] not null,
  created_at timestamptz not null default now(),
  unique (app_id, country, captured_on)
);
create index if not exists app_rating_snapshots_app_day
  on public.app_rating_snapshots (app_id, captured_on);

alter table public.app_rating_snapshots enable row level security;
drop policy if exists "app_rating_snapshots_select_own" on public.app_rating_snapshots;
create policy "app_rating_snapshots_select_own" on public.app_rating_snapshots
  for select using (user_id = (select auth.uid()));
drop policy if exists "app_rating_snapshots_insert_own" on public.app_rating_snapshots;
create policy "app_rating_snapshots_insert_own" on public.app_rating_snapshots
  for insert with check (user_id = (select auth.uid()));
drop policy if exists "app_rating_snapshots_update_own" on public.app_rating_snapshots;
create policy "app_rating_snapshots_update_own" on public.app_rating_snapshots
  for update using (user_id = (select auth.uid()));

-- 4. Relevé quotidien à 6 h UTC, sur le modèle de appolyn-daily-blog.
--    À lancer UNIQUEMENT une fois /api/cron/competitors déployé sur appolyn.io.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'appolyn-daily-competitors';
    perform cron.schedule(
      'appolyn-daily-competitors',
      '0 6 * * *',
      $cron$
      SELECT net.http_post(
        url := 'https://appolyn.io/api/cron/competitors',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'appolyn_cron_secret')
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 300000
      );
      $cron$
    );
  end if;
end $$;
