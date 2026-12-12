# À lire au retour (une page)

> ⚠ RÉSEAU COUPÉ (12/12/2026) : les sites des éditeurs ne s'ouvrent pas depuis la veille ; l'inventaire n'avance pas. Autoriser les domaines dans les paramètres réseau de l'environnement.

> Tenu à jour par l'agent à chaque passage.

## Ce qui est prêt
- `site` : pages légales par questionnaire (confidentialité, conditions, suppression de compte), `app-ads.txt` et `llms.txt` par site, redirection 301 des anciens identifiants. Aucune clé ni migration ; textes à faire relire.
- `keywords` : colonne Opportunité (popularité × (100 − difficulté)), triable.
- `localization` : publication groupée des langues (barre « Publier N langues »), contrôles de limites, brouillons conservés.
- `apps` (éditeur ASO) : bouton « Nettoyer le champ » sur les mots-clés (doublons, mots déjà indexés, pluriels, génériques).
- `screenshots` : « Publier une langue en entier » et correction manuelle des légendes traduites (non testé contre un vrai compte ASC).
- `analytics` : carte « En bref » (lecture en clair des chiffres) et export CSV.
- `finance` (Trésorerie) : prochain versement Apple (date, jours restants), mois fiscaux et revenu réel en attente ; calendrier à revérifier dans App Store Connect (estimation hors oct./nov. 2026). Nécessite les clés ASC et le numéro de fournisseur déjà listés.
- `paywalls` : période, comparaison, verdict « gagnant ou hasard » (test z, 100 vues mini), revenu par vue, export CSV. Le SDK (`public/sdk` et `sdk-package`) gagne `paywallPurchase(id, value:, currency:)` : pousser la copie vers `Benji7225/appolyn-ios`.
- `site` : carte « Prêt pour l'App Store » (adresses support/confidentialité à coller dans App Store Connect + vérifications anti-rejet). Aucune clé, aucune migration.
- SEO : outils gratuits publics `/tools/app-store-metadata-checker` et `/tools/app-store-screenshot-sizes` (tailles officielles Apple + vérificateur de fichiers) + `/tools/app-store-listing-audit` (audit par lien App Store via iTunes Lookup, route `/api/tools/listing-audit`) + `/tools/app-store-listing-compare` (deux fiches côte à côte, route `/api/tools/listing-compare`) + `/tools/app-store-privacy-policy-generator` (générateur de politique de confidentialité + catégories App Privacy, 100 % navigateur) + `/tools/app-store-submission-checklist` (checklist de soumission adaptée, 100 % navigateur) + `/llms.txt` + index `/tools` (aucune clé requise, dans le sitemap).
- `competitors` : journal « Ce qui a changé chez tes concurrents » (titre, prix, version, captures, icône, note) et avis/jour sous chaque carte, calculés depuis les relevés existants. Aucune migration, aucune clé.
- `reviews` : carte « En bref », filtres Sans réponse/Répondus, recherche, tri, CSV, brouillons IA en lot (avis 1-3★, jamais publiés sans clic), 200 avis chargés. **Redéployer l'edge function `asc-proxy`** (plafond relevé de 50 à 200) ; clé Anthropic déjà listée.
- `settings` : connexion App Store Connect plus guidée (pas à pas, contrôles de format, diagnostics 401/403/aucune app, Key ID pré-rempli depuis le nom du .p8). **Redéployer l'edge function `asc-proxy`** (champ `appCount` ajouté à `validate-credentials`) ; la page marche aussi sans.
- `launch` : 6 étapes de conformité/lancement (assistance, confidentialité, review, suppression de compte, page de l'app, annuaires), « Comment faire » avec liens, « Ta prochaine étape ». Aucune clé, aucune migration.
- `content-ideas` : étoile « Garder » (survit à la régénération), filtre des gardées, « Créer un brouillon de post » (brouillon TikTok/Instagram/YouTube dans Contenu organique, rien publié). Aucune clé, aucune migration (la table `content_ideas` n'a pas de migration dans le dépôt : vérifier qu'elle existe en production).
- `press-kit` : page presse publique `/site/<slug>/press` (liée dans le pied du site et le sitemap) + dashboard : liste « Prêt pour un journaliste ? », accroche, à propos, fiche technique, mail de pitch FR/EN à copier (rien d'envoyé). Aucune clé, aucune migration.
- `clients` : carte « D'où viennent tes utilisateurs ? » (part des utilisateurs à source connue, rappel `Appolyn.setSource`, liens de campagne App Store par canal à copier ; les installs de ces liens se lisent dans App Store Connect › Analytics, pas dans Appolyn). Aucune clé, aucune migration.
- `notifications` : page enrichie (opt-in par semaine, source et pays, couverture de la demande, conseils, extrait Swift). Mesure seulement : aucun push envoyé. Aucune clé, aucune migration.
- `health` : vraie page Santé de l'app (`/app/health`) : score, prochain levier, 5 piliers dont la nouvelle Fraîcheur (date de la dernière version, App Store public). Carte Santé de l'accueil cliquable. Les plantages ne sont pas mesurés (dit dans la page). Aucune clé, aucune migration.

## Clés à fournir
Voir `CONNECTEURS-A-FOURNIR.md`.

## Migrations à appliquer avant de déployer
(aucune)

## Passer en production
1. Fusionner `autopilote` dans `main`.
2. Appliquer les migrations listées ci-dessus sur Supabase.
3. Renseigner les nouvelles variables d'environnement sur Vercel.
4. Déployer (`vercel deploy --prod`), puis vérifier chaque section sur appolyn.io.
