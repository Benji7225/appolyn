// Adresse de la fonction serveur App Store Connect (asc-proxy).
// Par défaut : celle du projet Supabase. NEXT_PUBLIC_ASC_PROXY_URL sert seulement à
// tester une nouvelle version de la fonction en local avant de la déployer.
export const ASC_PROXY_URL =
  process.env.NEXT_PUBLIC_ASC_PROXY_URL || `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/asc-proxy`;
