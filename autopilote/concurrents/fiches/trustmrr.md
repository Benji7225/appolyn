# TrustMRR (trustmrr.com) — fiche du 2026-12-04

Méthode : WebFetch sur trustmrr.com : ENOTFOUND (domaine non résolu dans la session, un seul essai, trustmrr.com doit être autorisé dans les paramètres réseau pour aller plus loin). Aucune page éditeur lue en entier. Tout vient d'extraits de WebSearch (5 requêtes : fonctionnement et vérification, acquisitions et frais, API et concurrents, structure d'URL et catégories, avis et reproches), y compris pour les URL trustmrr.com (llms.txt, faq, compare, why-sell-on-trustmrr, startup/*, compete/*), donc déclaratives et favorables. Tiers lus par extrait : Product Hunt, G2, makerstack.co, exitbid.io, toolcenter.ai, superframeworks.com, dev.to, woshipm.com, scam-detector.com, apify.com (scrapers), indiehackers.com. Reddit : aucun fil trouvé. Point de départ : ligne TrustMRR de liste.csv (vérifiée le 2026-11-22). Aucune inscription faite.

## Positionnement
- Base de données publique de revenus de startups vérifiés via les processeurs de paiement, avec classement et marketplace d'acquisition (extrait WebSearch sur trustmrr.com/llms.txt et toolcenter.ai ; page éditeur, auto-déclaratif).
- Créé et détenu par Marc Lou, fondateur solo sans VC, lancé en nov. 2025 (liste.csv ; producthunt.com/products/trustmrr). Motivation rapportée : lutter contre les fausses captures de MRR (extrait WebSearch, Product Hunt, commentaire du fondateur, indicatif).
- Cible : indie hackers, fondateurs SaaS et apps indés, acheteurs et vendeurs de startups (liste.csv).
- Revenu de TrustMRR : inconnu, source_revenu non trouvée. Frais de marketplace de 3 %, voir Prix.
- Échelle annoncée par l'éditeur : plus de 3 000 startups à vendre, plus de 10 000 acheteurs, plus de 20 acquisitions closes par mois (trustmrr.com/why-sell-on-trustmrr, extrait, auto-déclaratif). Un guide tiers cite 840 startups et plus via l'API (superframeworks.com/articles/trustmrr-api-ideas-indie-hackers) : chiffres non comparables, dates non vues.
- Effectif : non trouvé (solo selon liste.csv).
- Rapport avec Appolyn : adjacent. Sert aux indés mobiles à prouver leur traction (sections site, clients, launch de liste.csv) et de source de revenu pour la veille d'Appolyn.

## Fonctionnalités page par page
Pages vues par extrait uniquement.
- Page startup /startup/{slug} : fiche publique avec revenu, MRR, catégorie ; version Markdown /startup/{slug}.md (trustmrr.com/llms.txt, extrait). Certains champs sont réservés aux comptes connectés, par exemple les historiques (apify.com/memo23/trustmrr-scraper, extrait).
- Classement : rang du leaderboard, 1 = MRR le plus élevé (description du scraper apify.com/zerobreak/trustmrr-startup-scraper) ; top 10 (liste.csv). Règle exacte de classement des catégories : non trouvé.
- Pages catégories /category et /category/{slug}, plus pages stack technique, canal, récents, acquisitions, pays et fondateur (llms.txt et docs de scrapers, extraits).
- Marketplace d'acquisition : annonces de startups à vendre, listing payant par paliers, escrow (trustmrr.com/compare/trustmrr-vs-acquire, extrait).
- Pages de comparaison /compare/trustmrr-vs-flippa, vs-acquire, vs-microns et pages /compete/x-vs-y-id entre startups, par exemple datafast-vs-superx-vs-trustmrr (trustmrr.com/compete/..., extraits).
- API publique v1 : trustmrr.com/api/v1, jeton bearer, 20 requêtes par minute, endpoint GET /startups (superframeworks.com, une seule source secondaire ; doc officielle trustmrr.com/docs/api non lue).
- Application iOS listée sur l'App Store (apps.apple.com/us/app/trustmrr/id6791805354, extrait, contenu non lu). App Shopify (liste.csv).
- Pages FAQ trustmrr.com/faq : non lues.

## Comment il vérifie les revenus
- Le fondateur connecte une clé API Stripe en lecture seule, et la plateforme lit le revenu à la source ; actualisation toutes les heures ; gratuit pour le fondateur (extrait WebSearch, producthunt.com, commentaire de Marc Lou, makerstack.co/reviews/trustmrr-review). Indicatif, pas une spécification officielle.
- Autres fournisseurs : LemonSqueezy, Polar, Paddle, RevenueCat, Superwall, Dodo Payments, Creem, Whop (extrait WebSearch ; liste.csv cite aussi App Store). Liste complète non confirmée par la page éditeur.
- Limites : le llms.txt de TrustMRR dit vérifier les données des fournisseurs connectés « quand c'est possible » et liste aussi des déclarations non vérifiées, donc toutes les fiches ne sont pas forcément vérifiées par Stripe (extrait WebSearch, trustmrr.com/llms.txt). À contrôler par fiche : le libellé du badge.
- Seul le revenu passant par un processeur connecté apparaît ; le reste est invisible (extrait WebSearch, toolcenter.ai).
- La vérification ne remplace pas la due diligence d'un acheteur : exports analytics, code, contrats, transfert légal (extrait WebSearch, guide tiers).
- Incohérences observées : la fiche Tiny Startups affiche 183 974 $ all-time, 49 k$ sur 30 jours et 345 k$ au total sur la même page (liste.csv, trustmrr.com/startup/tiny-startups). Cause non trouvée.
- Audit externe de la méthode : non trouvé.

## Onboarding
- Parcours vendeur et fondateur : connecter une clé de lecture seule, badge de revenu vérifié gratuit (extrait WebSearch, toolcenter.ai).
- Parcours d'inscription réel, étapes, durée : non trouvé (je ne me suis pas inscrit).
- Documentation : trustmrr.com/faq, trustmrr.com/docs/api, llms.txt pour agents IA (extraits, non lus).

## Prix et paliers (divergences)
- Annuaire et badge vérifié : gratuit pour les fondateurs (extrait WebSearch, toolcenter.ai ; liste.csv). Un agrégateur parle d'un listing gratuit, en conflit avec le palier Starter.
- Listing Starter : 29 $ une fois (trustmrr.com/compare/trustmrr-vs-flippa et trustmrr-vs-acquire, extraits).
- Frais de marketplace : 3 % au total, dont 1,5 % côté vendeur, escrow partagé 50/50, hors palier de listing (trustmrr.com/compare/trustmrr-vs-acquire ; makerstack.co/reviews/trustmrr-review). Page éditeur, auto-déclaratif.
- Paliers supérieurs : Growth 199 $, Scale 499 $ selon une source tierce (sharedcontext.ai, cité dans liste.csv), Scale 999 $ selon une autre. Divergence, aucune ne vient de la page éditeur.
- Frais d'Acquire.com selon TrustMRR : 6 à 8 % de closing plus 25 à 100 $ par mois ; une autre source parle de 4 à 6 % (extraits). Comparaison marketing, chiffres vérifiés par l'éditeur en mai 2026.
- Accès API : tarification non trouvée.

## Intégrations et connecteurs
- Sources de revenus : Stripe, LemonSqueezy, Polar, Paddle, RevenueCat, Superwall, Dodo Payments, Creem, Whop (extrait WebSearch).
- API publique v1 (bearer, 20 req/min), llms.txt et pages .md pour agents IA (extraits).
- Scrapers tiers sur Apify, par exemple apify.com/mikolabs/trustmrr-startup-explorer, apify.com/memo23/trustmrr-scraper (non officiels).
- App Shopify (liste.csv). Intégrations de badges ou widgets externes : non trouvé.
- Intégration de l'API par un tiers dans un flux de listing : dev.to/jason_01kk/i-integrated-trustmrrs-api-into-our-listing-flow-heres-the-verified-revenue-ecosystem-in-2026-57c3 (titre seul).

## Ce que les utilisateurs louent (sources)
- Product Hunt : une seule note, 5,0 sur 1 avis (producthunt.com/products/trustmrr/reviews, extrait).
- MakerStack : note de 7,8 sur 10, utile pour la crédibilité des indés (makerstack.co/reviews/trustmrr-review, extrait ; auteur tiers).
- Points cités par des revues : revenus tirés des processeurs et non déclarés, badge gratuit, classement plus marketplace dans un seul lieu (toolcenter.ai, extrait).
- G2 : page sans contenu d'avis exploitable (g2.com/products/trustmrr/reviews).

## Ce que les utilisateurs reprochent (sources)
- Aucune plainte d'utilisateur sur les frais ou la fiabilité trouvée (liste.csv ; extraits). Reddit : non trouvé.
- Exposition des revenus aux concurrents (extrait WebSearch, revue tierce).
- Périmètre limité aux processeurs supportés (même source).
- Scam Detector donne 36,7 de score de confiance à trustmrr.com, validateur automatique peu informatif (scam-detector.com/validator/trustmrr-com-review).
- Critiques visant Marc Lou et ses cours plus que l'outil (indiehackers.com/post/dITPbYZuc10TUHJ82hQS, cité dans liste.csv).
- Revues peu neutres : ExitBid, dont l'auteur intègre l'API TrustMRR (liste.csv) ; pages /compare de TrustMRR en marketing favorable.

## Stratégie SEO (types de pages, outils gratuits, pages programmatiques, blog, mots-clés)
- Une page par startup /startup/{slug}, indexée massivement (programmatic SEO), exemples trustmrr.com/startup/iswift-dev et /startup/easyapp-site (liste.csv). Versions .md pour agents (llms.txt).
- Pages catégories /category/{slug}, stack, canal, pays, fondateur, récents, acquisitions (llms.txt, extrait).
- Pages /compare/trustmrr-vs-flippa, vs-acquire, vs-microns, page /why-sell-on-trustmrr, pages /compete/a-vs-b-id générées par paire ou par groupe de startups (extraits).
- Liens entrants : les pages startup donnent des liens dofollow vers les sites listés (exemple Tiny Startups, liste.csv). Effet SEO côté startups non mesuré.
- Effet de réseau : fondateurs affichant leur badge et leur rang, produit du fondateur le plus suivi du segment, indexation par les moteurs non confirmée par une source officielle (extrait WebSearch).
- Trafic organique, mots-clés classés, DR : non trouvé.

## Concurrents et alternatives
- DataFast : produit du même Marc Lou, analytics web, frère et non rival (pages trustmrr.com/compete/*datafast*, extrait). Ses pages de comparaison apparaissent dans l'index TrustMRR.
- Indie Hackers : revenus déclarés par les fondateurs, jugés complément et non remplacement quand on veut du vérifié (extrait WebSearch, revue tierce). Indie Hackers publie aussi des guides de vente de SaaS (indiehackers.com/post/selling-a-saas-business-under-10m-in-2026-19d8aa2448).
- Trust My MRR : clone open source, indépendant (producthunt.com/products/trust-my-mrr). OpenRevenue, FakeMRR (satire) et TrustROI vus dans des extraits, non approfondis.
- Marketplaces : Acquire.com, Flippa, Microns (pages /compare de TrustMRR) ; ExitBid et superframeworks.com listent des alternatives (extraits).
- Fonctions d'Appolyn déjà présentes chez eux : aucune sur les stores ou l'ASO.

## Usage comme source de revenu pour la veille d'Appolyn
- Les fiches /startup/{slug} fournissent revenu et MRR vérifiés pour les acteurs de liste.csv ; l'API v1 permet une récupération programmée (superframeworks.com, extrait, à confirmer dans la doc officielle).
- Limites : tous les acteurs ne sont pas listés, certaines données sont réservées aux comptes connectés, et les chiffres peuvent être contradictoires (cas Tiny Startups). Toujours citer l'URL de la fiche et la date, et noter « déclaré, non vérifié » si le badge n'est pas confirmé.
- Les revenus de la ligne TrustMRR elle-même restent « inconnu ».
- Apps mobiles : sources RevenueCat, Superwall et App Store déjà supportées, ce qui couvre les indés mobiles (liste.csv ; extrait WebSearch).

## Changelog récent
- Lancement en nov. 2025 (liste.csv). Ajout de l'app iOS, de l'API v1 et de la marketplace : dates non vues.
- Changelog public ou flux RSS : non trouvé.

## Ce qu'Appolyn peut copier, faire mieux, éviter
- Copier : vérification en lecture seule avec actualisation toutes les heures (par exemple connexion App Store Connect ou RevenueCat en lecture seule), pages publiques par app indexables avec version .md et llms.txt, pages /compare programmatiques, API publique documentée.
- Faire mieux : un kit de preuve sociale pour apps mobiles (badge de revenu, page de lancement) lié aux sections launch, site et press-kit ; libellé clair vérifié ou déclaré sur chaque chiffre ; cohérence des chiffres sur une page.
- Éviter : chiffres contradictoires sur une même page, grille de listing incohérente selon les sources, dépendance à un seul fondateur-influenceur, comparaisons auto-promotionnelles présentées comme neutres.
- Surveiller : extension du périmètre à l'App Store et aux apps mobiles, cadence de l'API, prix de l'accès API.

## Sources
- https://trustmrr.com/llms.txt
- https://trustmrr.com/faq
- https://trustmrr.com/why-sell-on-trustmrr
- https://trustmrr.com/compare/trustmrr-vs-acquire
- https://trustmrr.com/compare/trustmrr-vs-flippa
- https://trustmrr.com/startup/tiny-startups
- https://trustmrr.com/startup/the-mrr-brief
- https://trustmrr.com/compete/datafast-vs-superx-vs-trustmrr-74198
- https://www.producthunt.com/products/trustmrr/reviews
- https://www.producthunt.com/products/trust-my-mrr/alternatives
- https://www.g2.com/products/trustmrr/reviews
- https://makerstack.co/reviews/trustmrr-review/
- https://www.toolcenter.ai/en/articles/trustmrr-review-2026
- https://exitbid.io/blog/trustmrr-review-2026
- https://superframeworks.com/articles/trustmrr-api-ideas-indie-hackers
- https://apify.com/memo23/trustmrr-scraper
- https://apify.com/zerobreak/trustmrr-startup-scraper
- https://www.scam-detector.com/validator/trustmrr-com-review/
- https://www.indiehackers.com/post/selling-a-saas-business-under-10m-in-2026-19d8aa2448
- https://apps.apple.com/us/app/trustmrr/id6791805354
