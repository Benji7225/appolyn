# Section `settings` — Connexion App Store Connect (fiche du 10/12/2026)

Route : `/app/settings/app-store-connect` (les autres onglets : compte, abonnement, SDK, sécurité, mes apps, partage).

## À quoi ça sert, et ce que le dev veut en 30 secondes
« Brancher mon compte Apple sans me tromper, et savoir tout de suite si ça marche. » C'est la porte d'entrée de tout le produit : sans clé, aucune donnée réelle.

## Ce que disent les sources (WebSearch du 10/12/2026 ; guides tiers et docs d'éditeurs, pas la page Apple elle-même, non relue)
- Où : App Store Connect › Utilisateurs et accès › Intégrations ; visible seulement par le titulaire et les Admins (wishkit.io, aso.dev, funnelhound.app).
- Key ID : 10 caractères ; Issuer ID : UUID, un par équipe ; une clé individuelle n'a pas d'Issuer ID ; le .p8 ne se télécharge qu'une fois (wishkit.io, extenify.app).
- 401 = trio Key ID / Issuer ID / .p8 incohérent (souvent inversés) ; 403 = clé valide mais rôle ou accès insuffisant ; contrat Apple en attente = accès bloqué (extenify.app, funnelhound.app).
- Qonversion (documentation.qonversion.io) : « No apps linked to this API key » = identifiants bons mais aucun accès aux apps.
- Rôle : sources divergentes sur ce qui est strictement nécessaire (Admin / App Manager). Non tranché ; on recommande Admin ou App Manager.
- Appfigures, AppFollow, RevenueCat, AppTweak : docs de connexion non retrouvées dans ce passage (rien d'affirmé sur elles).

## Ce qui manquait chez nous
- Un seul message générique « Identifiants invalides », aucune piste ; aucun contrôle de format avant l'envoi ; Key ID à retaper ; pas de pas à pas complet (rôle, clé d'équipe, .p8 à usage unique) ; état « clé enregistrée » invisible au chargement ; redirection automatique même si aucune app n'était visible.

## Fait (10/12/2026)
- `lib/asc-credentials.ts` (pur) : contrôles de format (Key ID, Issuer ID avec détection d'inversion, Vendor Number, .p8 coupé/certificat), Key ID tiré du nom `AuthKey_XXXXXXXXXX.p8`, diagnostic FR selon le statut Apple (401, 403, 429, 5xx, illisible, aucune app visible).
- Page : pas à pas repliable (ouvert tant qu'aucune clé), indices sous les champs, import du .p8 qui pré-remplit le Key ID, badge « clé enregistrée (pas encore testée) », encadré de diagnostic coloré, redirection seulement si tout est bon.
- `supabase/functions/asc-proxy/index.ts` : `validate-credentials` renvoie en plus `appCount` (0 ou 1, lecture limitée à 1 app). **Fonction à redéployer** ; sans ça, la page marche (sans l'alerte « aucune app »).

## Reste
- Bouton « Déconnecter / supprimer ma clé » (action edge function + suppression de la ligne chiffrée) ; rappel quand la clé est révoquée (alerte via notifications) ; vérifier le rôle exigé sur la doc Apple ; écran de connexion unique pour les autres connecteurs (Search Ads, Stripe) le jour où ils existent.
