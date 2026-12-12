/*
  # Statistiques organiques : relevé quotidien (12/12/2026)

  Aucun réseau ne donne l'historique avec les permissions actuelles : chaque jour, la
  tâche /api/cron/social-stats enregistre un instantané par compte (abonnés, vues
  totales) et par post (vues, likes, commentaires, partages, enregistrements).
  Copié de Buffer Insights (Summary, Top 5 posts, tableau par compte) et de Metricool
  (comparaison à la période précédente, évolution d'un post jour par jour).

  Sécurité : RLS activé, lecture de SES lignes seulement ; écriture réservée au serveur
  (clé service : tâche quotidienne et bouton « Actualiser »).
*/

CREATE TABLE IF NOT EXISTS public.social_stats_daily (
  account_id uuid NOT NULL REFERENCES public.social_accounts(id) ON DELETE CASCADE,
  surface text NOT NULL CHECK (surface IN ('instagram', 'facebook', 'youtube', 'tiktok')),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day date NOT NULL,
  followers bigint,        -- null = le réseau ne le fournit pas avec les permissions accordées
  total_views bigint,      -- vues totales de la chaîne (YouTube)
  total_likes bigint,      -- likes totaux du compte (TikTok, user.info.stats)
  media_count integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, surface, day)
);
CREATE INDEX IF NOT EXISTS idx_social_stats_daily_user_day ON public.social_stats_daily(user_id, day);

CREATE TABLE IF NOT EXISTS public.social_post_stats (
  account_id uuid NOT NULL REFERENCES public.social_accounts(id) ON DELETE CASCADE,
  surface text NOT NULL CHECK (surface IN ('instagram', 'facebook', 'youtube', 'tiktok')),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  post_id text NOT NULL,   -- identifiant du post chez le réseau
  day date NOT NULL,
  published_at timestamptz,
  caption text DEFAULT '',
  permalink text DEFAULT '',
  thumbnail_url text DEFAULT '',
  media_type text DEFAULT '',
  views bigint,
  likes bigint,
  comments bigint,
  shares bigint,
  saves bigint,
  reach bigint,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, surface, post_id, day)
);
CREATE INDEX IF NOT EXISTS idx_social_post_stats_user_day ON public.social_post_stats(user_id, day);
CREATE INDEX IF NOT EXISTS idx_social_post_stats_published ON public.social_post_stats(user_id, published_at);

ALTER TABLE public.social_stats_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_post_stats ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "social_stats_daily_select_own" ON public.social_stats_daily;
CREATE POLICY "social_stats_daily_select_own" ON public.social_stats_daily
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS "social_post_stats_select_own" ON public.social_post_stats;
CREATE POLICY "social_post_stats_select_own" ON public.social_post_stats
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

-- Relevé quotidien à 5 h 30 UTC (renouvellement des jetons + instantanés).
-- À lancer UNIQUEMENT une fois /api/cron/social-stats déployé sur appolyn.io.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'appolyn-daily-social-stats';
    PERFORM cron.schedule(
      'appolyn-daily-social-stats',
      '30 5 * * *',
      $cron$
      SELECT net.http_post(
        url := 'https://appolyn.io/api/cron/social-stats',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'appolyn_cron_secret')
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 300000
      );
      $cron$
    );
  END IF;
END $$;
