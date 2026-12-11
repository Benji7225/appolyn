# SEO technique et outils gratuits

## À quoi ça sert
Faire venir des développeurs via Google : un outil gratuit utile = une page qui ranke sur une intention précise et mène à l'inscription (SEO-PLAN.md, pilier 1).

## Concurrents (recherche WebSearch, 21/11/2026, déclaratif)
- AppLaunchFlow : « App Store metadata checker », gratuit sans inscription, compte caractères et octets UTF-8, côté navigateur (applaunchflow.com/tools/app-store-metadata-checker).
- AppScreenshotStudio : compteur de caractères gratuit, 5 champs iOS, bouton IA de réécriture (appscreenshotstudio.com/tools/character-counter).
- AppDrift : character counter et ASO audit gratuits (appdrift.co/tools).
- MobileAction : Metadata Optimizer (aide en ligne), ASOMobile : 16 outils gratuits dont analyseur de texte.
- AppTweak / Appfigures : aucun outil gratuit équivalent trouvé dans cette recherche (non confirmé).

## Décision
Les compteurs de caractères existent déjà ailleurs : on se distingue par le nettoyage du champ mots-clés (doublons, mots génériques, mots déjà indexés via titre/sous-titre, singulier/pluriel) avec résultat copiable, en anglais, sans inscription, 100 % navigateur.

## Fait
- `/tools` (index) et `/tools/app-store-metadata-checker` : `lib/metadata-check.ts` (logique pure), `components/tools/metadata-checker.tsx`. JSON-LD WebApplication + FAQPage, canonical, OG, sitemap, liens en-tête/pied de page et landing.

## Passage 25/11/2026 : outil tailles de screenshots
- Concurrents vus : ScreenKit, Wishkit, AppScreenshotStudio, ButterKit, AppScreenStudio, Newly, appscreens.store (guides de tailles, WebSearch 25/11) ; les guides se contredisent sur l'exigence iPhone (6.9" vs « medium »). Tranché avec la page officielle Apple « Screenshot specifications » (lue le 25/11/2026) : minimum = Dynamic Island (medium) 1206×2622 ou 1179×2556 ; Face ID (large) requis si Dynamic Island (large) absent ; iPad 13" requis si l'app tourne sur iPad ; 1 à 10 par taille ; PNG/JPEG sans alpha.
- Différenciation : pas seulement un tableau, un vérificateur de fichiers 100 % navigateur (taille, format, canal alpha PNG, plus de 10 par set, taille la plus proche à viser).
- Fait : `/tools/app-store-screenshot-sizes`, `lib/screenshot-sizes.ts`, `components/tools/screenshot-size-checker.tsx`, JSON-LD + FAQ, sitemap, index /tools.
- Limite : la page Apple mentionne un set « iPhone Duo » obligatoire dès avril 2027 (SDK iOS 27.1) : lecture par résumé automatique, non confirmée, volontairement NON incluse. À revérifier à la main. Mac/TV/Vision/Watch non validés.

## Passage 29/11/2026 : audit de fiche par URL App Store
- Concurrent de référence : AppDrift « ASO audit » gratuit (appdrift.co/tools, WebSearch 21/11, déclaratif) ; pas relu ce passage (aucune nouvelle recherche web, décision tirée du backlog).
- Fait : `/tools/app-store-listing-audit` : l'utilisateur colle un lien App Store ou un ID, la route `app/api/tools/listing-audit` lit l'API iTunes Lookup (publique, sans clé, rien stocké, limite 20 requêtes/min/IP en mémoire d'instance), `lib/listing-audit.ts` (pur) audite titre, sous-titre, captures, description, mises à jour, notes de version, avis, langues. Fonctionne aussi sur un concurrent. FAQ + JSON-LD, sitemap, index /tools.
- Honnêteté : le champ mots-clés caché et les classements ne sont pas visibles de l'extérieur, c'est écrit sur la page ; le sous-titre n'est pas toujours renvoyé par iTunes Lookup : signalé « non exposé », jamais compté en erreur. Les seuils (20 car., 5 captures, 500 car., 180/365 jours, 4/4,5★, 50 avis) sont des heuristiques d'Appolyn, pas des règles Apple.
- Non testé contre le vrai service iTunes (hors réseau autorisé de la session) ni dans un navigateur.

## Passage 03/12/2026 : comparateur de deux fiches + llms.txt
- Concurrents revus (fiches du dépôt, pas de nouvelle recherche web ce passage) : AppDrift (audit/outils gratuits), AppLaunchFlow, AppScreenshotStudio (llms.txt, /compare), Sonar et Superwall (doc lisible par IA). Aucun outil gratuit « deux apps côte à côte » trouvé dans ces fiches (non confirmé ailleurs).
- Fait : `/tools/app-store-listing-compare` (route `app/api/tools/listing-compare`, `lib/listing-compare.ts` pur, `components/tools/listing-compare.tsx`) : titre, sous-titre, note, nombre d'avis, captures, langues, dernière mise à jour, prix ; vainqueur par ligne seulement quand la comparaison a un sens (pas la description, pas l'ancienneté) ; phrases de synthèse. FAQ + JSON-LD, sitemap, index /tools. `/llms.txt` (route statique) listant outils, blog, docs.
- Honnêteté : aucune estimation de revenu ou de mots-clés ; la page dit ce qui n'est pas public.
- Non testé contre le vrai service iTunes ni dans un navigateur ; logique testée à la main.

## Reste
Aperçu de fiche, pages « Appolyn vs X » (faits à sourcer), llms-full.txt, pages programmatiques par catégorie, lien « Comparer » depuis l'audit.

## Passage 07/12/2026 : générateur de politique de confidentialité
- Recherche : pas de nouvelle recherche web (fiches et idees.md du dépôt : idée « politique de confidentialité et consentement générés » notée au passage 20 avec Termageddon et CookieYes ; besoin absent d'Appolyn). Les catégories « App Privacy » sont les noms de l'étiquette d'App Store Connect ; la phrase sur l'URL de politique obligatoire est tirée des règles App Store Connect connues, à revérifier sur la page Apple.
- Fait : `/tools/app-store-privacy-policy-generator` (`lib/privacy-policy.ts` pur, `components/tools/privacy-policy-generator.tsx`) : cases à cocher (compte, achats, analytics, crash, pubs, push, localisation, photos, santé, IA, enfants) → politique en markdown copiable + liste des catégories « App Privacy » à déclarer. 100 % navigateur, avertissement « pas un conseil juridique ». FAQ + JSON-LD, sitemap, index /tools, llms.txt ; lien « Comparer » depuis l'audit.
- Limites : texte en anglais seulement, un seul modèle, pas de pages RGPD détaillées ; l'app n'enregistre rien. Non testé dans un navigateur.
- Reste : version française, lien depuis la carte « Prêt pour l'App Store » du dashboard (Site) vers ce générateur, hébergement de la politique sur le site d'app, Smart App Banner.

## Passage 11/12/2026 : checklist de soumission App Store
- Recherche : pas de nouvelle recherche web ce passage (fiches du dépôt ; sites éditeurs souvent bloqués). Contenu tiré des App Store Review Guidelines connues (2.1, 2.3, 3.1.1, 3.1.2, 4.2, 4.8, 5.1.1, 5.1.2, 1.2, 1.5) : numéros à revérifier à la main sur la page Apple. Aucun concurrent gratuit « checklist adaptée à l'app » confirmé (non vérifié).
- Fait : `/tools/app-store-submission-checklist` (`lib/review-checklist.ts` pur, `components/tools/review-checklist.tsx`) : 8 questions (compte, login tiers, achats, UGC, suivi, permissions, IA, chiffrement) filtrent 23 points au plus, progression, copie en Markdown, ticks gardés dans le navigateur (localStorage protégé). FAQ + JSON-LD, sitemap, index /tools, llms.txt.
- Honnêteté : « pas la liste officielle Apple », ne garantit pas l'approbation. Non testé dans un navigateur.
- Reste : version française, liens vers les articles de blog sur les rejets, pages par motif de rejet.
