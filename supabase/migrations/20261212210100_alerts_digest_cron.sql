-- 12/12/2026 : Alertes, résumé quotidien. NON APPLIQUÉE automatiquement.
-- À appliquer SEULEMENT après le déploiement de /api/cron/alerts-digest sur appolyn.io
-- (sinon pg_cron appelle une adresse qui n'existe pas encore). Dépend de 20261212210000_alerts.sql.
-- Passage chaque heure de 15 h à 21 h UTC : les chiffres viennent des rapports d'Apple, publiés
-- dans l'après-midi (heure de Paris). La route envoie dès que le rapport de la veille est là
-- (Appfigures : « quand tous les stores ont publié »), au plus tard au passage de 21 h, et
-- n'envoie jamais deux fois la même période à la même destination.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'appolyn-alerts-digest';
    perform cron.schedule(
      'appolyn-alerts-digest',
      '0 15-21 * * *',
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
