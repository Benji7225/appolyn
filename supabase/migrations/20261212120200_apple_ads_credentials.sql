/*
  # Apple Ads : accès API par clé (12/12/2026)

  Même API que l'Apple Search Ads Campaign Management API v5 (jeton OAuth
  client_credentials signé ES256). Parcours copié d'AppTweak (connexion en 3 étapes) :
  Appolyn génère la paire de clés, l'utilisateur dépose la clé PUBLIQUE dans Apple Ads
  (Paramètres du compte > API), puis colle clientId, teamId et keyId.

  Sécurité, sur le modèle de asc_credentials (20260608160000) :
    - la clé privée est chiffrée au repos (AES-256-GCM, même schéma que les jetons
      sociaux) par la route serveur avant écriture ;
    - le navigateur ne lit QUE les colonnes non secrètes et n'écrit rien : les écritures
      passent par /api/apple-ads/* (clé service) ;
    - RLS : chaque ligne appartient à son utilisateur.
*/

CREATE TABLE IF NOT EXISTS public.apple_ads_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id text NOT NULL DEFAULT '',
  team_id text NOT NULL DEFAULT '',
  key_id text NOT NULL DEFAULT '',
  public_key text NOT NULL DEFAULT '',
  private_key text NOT NULL DEFAULT '',     -- chiffrée (v1:…), jamais lisible par le navigateur
  org_id bigint,
  org_name text NOT NULL DEFAULT '',
  currency text NOT NULL DEFAULT '',
  time_zone text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'connected', 'error')),
  last_error text NOT NULL DEFAULT '',
  connected_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.apple_ads_credentials ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.apple_ads_credentials FROM anon;
REVOKE ALL ON public.apple_ads_credentials FROM authenticated;
GRANT SELECT (id, user_id, client_id, team_id, key_id, public_key, org_id, org_name, currency, time_zone, status, last_error, connected_at, created_at, updated_at)
  ON public.apple_ads_credentials TO authenticated;

DROP POLICY IF EXISTS "apple_ads_credentials_select_own" ON public.apple_ads_credentials;
CREATE POLICY "apple_ads_credentials_select_own" ON public.apple_ads_credentials
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
