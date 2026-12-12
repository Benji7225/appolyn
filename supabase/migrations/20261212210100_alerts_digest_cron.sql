-- 12/12/2026 : Alertes, résumé quotidien. NON APPLIQUÉE automatiquement.
-- À appliquer SEULEMENT après le déploiement de /api/cron/alerts-digest sur appolyn.io
-- (sinon pg_cron appelle une adresse qui n'existe pas encore). Dépend de 20261212210000_alerts.sql.
-- Résumé quotidien à 8 h UTC (9 h à Paris l'hiver, comme Adapty « 9 a.m. local time »).
--    À lancer UNIQUEMENT une fois /api/cron/alerts-digest déployé sur appolyn.io.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'appolyn-alerts-digest';
    perform cron.schedule(
      'appolyn-alerts-digest',
      '0 8 * * *',
      $cron$
      SELECT net.http_post(
        url := 'https://appolyn.io/api/cron/alerts-digest',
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
