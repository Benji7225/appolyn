-- 12/12/2026 : relevé quotidien des mots-clés suivis, côté serveur (modèle Astro / AppTweak).
-- La page Mots-clés lit la dernière valeur datée au lieu de tout recalculer à l'ouverture :
-- chiffres immédiats, historique réel, mouvements sur 24 h, et la différence entre
-- « Non classé » (relevé fait, app absente des 200 premiers) et « Pas relevé ».
--
-- Écrit UNIQUEMENT par la route /api/keywords/cron (clé service). Le navigateur ne fait
-- que lire ses propres lignes (RLS). Tant que cette migration n'est pas appliquée, la
-- page retombe sur le calcul en direct (elle détecte l'absence de la table).

create table if not exists public.keyword_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  app_id uuid references public.apps(id) on delete cascade,
  keyword_search_id uuid not null references public.keyword_searches(id) on delete cascade,
  keyword text not null,
  country text not null,
  captured_on date not null default current_date,
  checked_at timestamptz not null default now(),
  status text not null default 'ok' check (status in ('ok', 'error')),
  -- ESTIMATION à partir des avis des 10 premières apps. Ce n'est PAS la popularité Apple.
  popularity_estimate smallint,
  -- Popularité Apple Ads (5 à 100), vide tant que la source n'est pas branchée.
  popularity_apple smallint,
  difficulty smallint,
  -- Rang de l'app dans les `depth` premiers résultats ; null avec status 'ok' = non classé.
  rank smallint,
  depth smallint not null default 200,
  results_count smallint,
  -- Les 10 premières apps : [{ trackId, trackName, artworkUrl100, userRatingCount }]
  top_apps jsonb not null default '[]'::jsonb,
  source text not null default 'itunes-search-web',
  created_at timestamptz not null default now(),
  unique (keyword_search_id, captured_on)
);

create index if not exists keyword_snapshots_app_day on public.keyword_snapshots (app_id, captured_on desc);
create index if not exists keyword_snapshots_search_day on public.keyword_snapshots (keyword_search_id, captured_on desc);

alter table public.keyword_snapshots enable row level security;

drop policy if exists "keyword_snapshots_select_own" on public.keyword_snapshots;
create policy "keyword_snapshots_select_own" on public.keyword_snapshots
  for select using (user_id = (select auth.uid()));
-- Aucune politique d'écriture : seul le relevé serveur (clé service) écrit.

-- Relevé : toutes les heures de 1 h à 6 h UTC. Chaque passage traite ce qui n'a pas
-- encore été relevé aujourd'hui, au rythme qu'accepte Apple (~20 appels par minute).
-- À lancer UNIQUEMENT une fois /api/keywords/cron déployé sur appolyn.io.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'appolyn-keyword-snapshots';
    perform cron.schedule(
      'appolyn-keyword-snapshots',
      '10 1-6 * * *',
      $cron$
      SELECT net.http_post(
        url := 'https://appolyn.io/api/keywords/cron',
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
