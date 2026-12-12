/*
  # Comptes sociaux : plusieurs comptes par réseau, rattachement à une app (12/12/2026)

  Avant : UNIQUE(user_id, platform), donc UN seul TikTok, UN seul YouTube, UNE seule
  Page Meta par utilisateur. Le fondateur publie sur 4 marques (Vision Break, Thomas,
  Romain, Lucas), chacune avec Instagram, Facebook, YouTube et TikTok, comme les
  « marques » de Metricool : Appolyn ne pouvait pas représenter ça.

  Après :
    - un compte = (user_id, platform, external_id) ; plusieurs par réseau ;
    - app_id / label : rattachement à une app et à une marque (« Thomas ») ;
    - last_synced_at / last_error : dernier relevé réussi et dernier message du réseau,
      pour les quatre états (connecté, expire bientôt, à reconnecter, erreur) ;
    - content_post_targets.account_id : le compte précis sur lequel publier (null = le
      premier compte du réseau, comportement d'avant).

  Le code de l'app marche AVANT et APRÈS cette migration (écritures sans ces colonnes,
  repli sur l'ancien comportement « un compte par réseau »).
*/

ALTER TABLE public.social_accounts DROP CONSTRAINT IF EXISTS social_accounts_user_id_platform_key;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'social_accounts_user_platform_external_key'
  ) THEN
    ALTER TABLE public.social_accounts
      ADD CONSTRAINT social_accounts_user_platform_external_key UNIQUE (user_id, platform, external_id);
  END IF;
END $$;

ALTER TABLE public.social_accounts ADD COLUMN IF NOT EXISTS app_id uuid REFERENCES public.apps(id) ON DELETE SET NULL;
ALTER TABLE public.social_accounts ADD COLUMN IF NOT EXISTS label text DEFAULT '';
ALTER TABLE public.social_accounts ADD COLUMN IF NOT EXISTS last_synced_at timestamptz;
ALTER TABLE public.social_accounts ADD COLUMN IF NOT EXISTS last_error text DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_social_accounts_app_id ON public.social_accounts(app_id);

ALTER TABLE public.content_post_targets
  ADD COLUMN IF NOT EXISTS account_id uuid REFERENCES public.social_accounts(id) ON DELETE SET NULL;
