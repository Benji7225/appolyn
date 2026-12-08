# Paddle — fiche du 2026-12-08

Méthode : lecture des lignes Paddle et ProfitWell Metrics de liste.csv (lecture seule), puis un seul essai WebFetch sur www.paddle.com/pricing : ENOTFOUND (domaine hors liste autorisée, pas d'insistance). Ensuite 10 requêtes WebSearch : web-to-app et mobile, changelog, comparatifs de frais, avis (Indie Hackers, Trustpilot, Capterra, G2), onboarding et vérification, prix, étude Stoikk, SEO, intégrations. Les pages développeur (developer.paddle.com, versions .md) et des pages paddle.com remontent en extraits de recherche, jamais lues en entier. Reddit : aucun fil remonté. Product Hunt : aucun résultat dans la dernière recherche (la ligne CSV en citait pourtant des avis, non revérifié). Les chiffres d'impact (25 %, etc.) sont des déclarations de l'éditeur. Aucune inscription, aucun contact.

## Positionnement
- Paddle est un merchant of record (MoR) : il vend le logiciel en son nom, collecte et reverse taxes et TVA, gère litiges et conformité (paddle.com/pricing, extrait ; liste.csv). Cible historique : SaaS et éditeurs de logiciels web et desktop.
- Produit actuel : Paddle Billing (facturation d'abonnements, checkout, portail client), Paddle.js, API. Paddle indique ne pas facturer de frais mensuels, de migration ou cachés (paddle.com/pricing, extrait).
- ProfitWell Metrics : outil d'analytics d'abonnement racheté par Paddle, gratuit (paddle.com/profitwell-metrics ; liste.csv). Page « profitwell-acquisition » existante sur paddle.com. Paddle Retain (récupération de churn) listé sur la page support, détail officiel non trouvé.
- Financement : série D de 200 M$ à 1,4 Md$ de valorisation en mai 2022, menée par KKR (techcrunch.com/2022/05/09/paddle-saas-series-d ; finextra.com ; prnewswire.com, via liste.csv). Revenu : non publié, donc inconnu. Un chiffre de 75 M$ cité par multiples.vc est sans source claire et non retenu.
- Virage mobile : Paddle se positionne sur le web-to-app / app2web pour apps iOS, avec guides, étude de cas et starter kits (paddle.com/blog/whats-next-for-web2app ; paddle.com/resources/app2web-for-ios-in-the-us ; developer.paddle.com/get-started/how-paddle-works/mobile).
- Statut mobile : Paddle ne remplace pas l'achat intégré Apple. Il s'ajoute comme voie externe ; un guide Paddle dit que l'External Payments « complète » l'IAP et que beaucoup d'implémentations gardent l'IAP (paddle.com/resources/how-are-teams-growing-faster-with-ios-external-payments, extrait).

## Fonctionnalités page par page
- Checkout : checkout hébergé et checkout intégré via Paddle.js ; paiement express Apple Pay ajouté le 27 avril 2026 (developer.paddle.com/changelog, extrait). Smart Ordering, affichage optimisé des moyens de paiement, annoncé le 3 août 2026 (updates.paddle.com, extrait).
- Abonnements : essais payants (paid trials) annoncés le 17 juin 2026 (updates.paddle.com/en/paid-trials-are-now-available-in-paddle-billing). Nouveau dashboard Paddle Billing proposé en opt-in (updates.paddle.com, extrait).
- Portail client : flux d'annulation ajoutés le 9 janvier 2026 (developer.paddle.com/changelog, extrait).
- Devises et marchés : pesos chiliens et soles péruviens le 4 mars 2026 ; données de consentement au renouvellement pour la Corée du Sud le 19 mars 2026 (même changelog).
- Paddle UI : bibliothèque de composants React pour checkout, pricing et gestion d'abonnement, entrée du 20 mai 2026 (même changelog).
- Mobile : trois voies décrites dans les docs. 1) lien vers un checkout hébergé ouvert dans Safari avec price_id en paramètre (developer.paddle.com/build/mobile-apps/link-out-mobile-app-hosted-checkout-app) ; 2) starter kit Next.js sur Vercel avec Universal Links et Apple Pay (vercel.com/guides/build-commission-free-ios-checkouts-with-vercel-and-paddle) ; 3) workflow sur mesure avec Paddle.js, backend et droits maison (developer.paddle.com/build/mobile-apps/link-out-mobile-app-custom-workflow). Retour dans l'app par schéma d'URL ou Universal Link. Le navigateur est anonyme : l'identité passe en paramètres d'URL pour rattacher l'achat à l'utilisateur (extrait de recherche sur les docs).
- Web view in-app : Stoikk a intégré le checkout Paddle dans une web view (paddle.com/customers/stoikk-web-checkout-third-party-payments).
- IA : Paddle AI Toolkit (paddle.com/blog/paddle-launches-ai-toolkit-bringing-global-selling-into-ai-workflows), serveur MCP Paddle avec OAuth (4 août 2026), serveur MCP de docs (10 mars 2026) (developer.paddle.com/changelog, extrait).
- Analytics : ProfitWell Metrics gratuit : MRR, churn, segmentation, benchmarks, API (g2.com/products/profitwell-metrics-by-paddle ; liste.csv). Limite : une seule source de données, donc uniquement Paddle (paddle.com/profitwell-metrics-integration-faqs, extrait). Pas de support des apps mobiles (avis G2).

## Onboarding
- Compte sandbox : paiements de test possibles dès la création ; domaines approuvés automatiquement en sandbox (developer.paddle.com/getting-started/sandbox ; docs partenaires, extraits).
- Live : le checkout ne charge que sur des domaines approuvés, demandés manuellement dans le dashboard (paddle.com/help/start/account-verification/what-is-domain-approval). Vérification du vendeur obligatoire en live ; pour les partenaires, Paddle dit que vérification et revue de domaine sont automatisées et prennent souvent quelques minutes, davantage si le dossier est complexe (developer.paddle.com/partners/embed-billing/seller-go-live, extrait).
- Pièges relevés par les avis : refus après semaines de silence, rejet pour absence d'historique de paiement non annoncée au départ, un avis Capterra disant qu'ils n'acceptent pas vraiment les nouveaux business malgré la page startups (indiehackers.com ; capterra.com/p/173382/Paddle/reviews, extraits).
- Un domaine refusé a une page d'aide dédiée (paddle.com/help/start/account-verification/why-has-my-domain-been-rejected).
- Checklist de mise en production : developer.paddle.com/build/set-up-checklist.

## Prix et paliers
- 5 % + 0,50 $ par transaction checkout, sans frais mensuels ; tarif personnalisé pour gros volumes (paddle.com/pricing, extrait de recherche). Taux revérifié par extrait seulement, la page n'a pas pu être ouverte.
- Produits à petit prix : une page compare de Paddle mentionne 10 % sous 10 $, tandis qu'un guide tiers dit de demander un tarif custom (paddle.com/compare/gumroad ; checkoutpage.com/blog/paddle-pricing). Divergence non tranchée.
- Autres frais (sources tierces, à prendre avec prudence) : 20 $ par chargeback, versement mensuel (checkoutpage.com) ; 1 % de marge de change et 1,5 % sur ventes internationales selon dodopayments.com (concurrent).
- Exemple : une vente à 5 $ coûte 0,75 $, soit 15 % (checkoutpage.com).
- Comparaison : Stripe 2,9 % + 0,30 $ sans prise en charge des taxes ; Stripe Managed Payments annoncé comme ajoutant 3,5 % aux frais standards d'après une source tierce (dev.to/jettfu ; alexcloudstar.com, extraits, non vérifié).
- ProfitWell Metrics : gratuit, sans limite de temps (g2.com/products/profitwell-metrics-by-paddle/pricing). Paliers payants : non trouvé.
- Commissions Apple pour mémoire : l'argument de vente de Paddle est de contourner la commission des stores sur les achats externes, sans chiffre officiel Apple vérifié ici.

## Intégrations et connecteurs
- RevenueCat : intégration officielle côté RevenueCat pour valider les achats Paddle et garder un statut d'abonnement unifié avec les IAP (revenuecat.com/integrations/revenuecat-paddle ; revenuecat.com/docs/web/guides/paddle-app-to-web ; paddle.com/revenuecat-integration).
- ProfitWell Metrics vers HubSpot, Intercom, Salesforce, alertes Slack (paddle.com/integrations/profitwell-metrics-hubspot ; /profitwell-metrics-slack ; /profitwell-metrics-paddle-billing), Recharge (paddle.com/integrations/profitwell-metrics-recharge).
- Webhooks et API Paddle Billing, Paddle.js, SDK, serveur MCP (developer.paddle.com). Détail des événements webhook : non trouvé.
- Vercel : template Next.js « paddle-in-app-checkout-starter » (vercel.com/new/builds/templates/next.js/paddle-in-app-checkout-starter).
- Programme partenaires de facturation embarquée (developer.paddle.com/partners/embed-billing).
- Retain : intégration CRM tierce citée par Rayven (rayven.io), non confirmée côté Paddle.

## Ce que les utilisateurs louent
- Gestion des taxes et de la TVA mondiale qui simplifie la compta ; API développeur ; large couverture de devises (g2.com/products/paddle/reviews ; capterra.com/p/173382/Paddle/reviews, extraits).
- Notes : G2 environ 4,5/5 sur environ 237 avis (g2.com/products/paddle). ProfitWell Metrics G2 4,8/5 sur 128 avis, gratuit « forever » (g2.com/products/profitwell-metrics-by-paddle).
- Un avis Capterra juge que le support s'est nettement amélioré et que les plaintes sont anciennes (capterra.com/p/173382/Paddle/reviews).
- Paddle aurait mis en place un processus de revue de remboursements sur mesure et un crédit de frais pour un compte, selon une réponse publique relevée (extrait de recherche, source exacte non identifiée).

## Ce que les utilisateurs reprochent
- Comptes suspendus ou clos, fonds retenus : un compte fermé vers 300 $ de solde avec blocage de 60 jours ; un avis Capterra avec fermeture après 2 000 $ et fonds retenus 180 jours (indiehackers.com/post/paddle-com-suspended-my-account..., capterra.com ; anecdotes non vérifiées).
- Fil Indie Hackers « huge problems with Paddle, any alternatives » (indiehackers.com/post/huge-problems-with-paddle-any-alternatives-ec8b49c07a).
- Support lent pour une partie des utilisateurs ; Capterra : support 2,6 et note globale 3,0 sur 21 avis, G2 bien plus haut (extraits). Trustpilot : retards de paiement hors fenêtre du 2 au 15 (uk.trustpilot.com/review/paddle.com).
- Coût jugé élevé, dashboard de stats trop basique (g2.com/products/paddle/reviews).
- ProfitWell : hausse de prix de 10x signalée par un client de plus de 5 ans, manque de profondeur sur le churn (g2.com/products/profitwell/reviews).
- Reddit : aucun fil trouvé.

## Stratégie SEO
- Pages produit et solutions : /pricing, /get-billing, /solutions/startups, /integrations (liste et pages par intégration, ex. profitwell-metrics-hubspot), /customers/<étude> (paddle.com, extraits de recherche).
- Pages comparatives : /stripe-vs-paddle, /compare/gumroad et /compare/stripe (paddle.com ; learn.profitwell.com/compare/stripe). Duplication du contenu sur learn.profitwell.com (même contenu que paddle.com : étude Stoikk, guides).
- Contenu éditorial : blog (paddle.com/blog : « Paddle Forward » mensuels, web2app), ressources téléchargeables et webinaires (paddle.com/resources/...), centre d'aide (paddle.com/help), mises à jour (updates.paddle.com), docs développeur avec versions .md et llms.txt (developer.paddle.com/llms.txt), orientées agents IA.
- Mots-clés visibles via les tiers : « Paddle alternatives », « Paddle fees 2026 », « Paddle vs Lemon Squeezy », « merchant of record » ; ces requêtes sont dominées par des blogs concurrents (dodopayments.com, rework.com, checkoutpage.com, dev.to).
- Thème en croissance : « web2app », « app2web », « external payments iOS » (paddle.com/resources/web2app-funnel-fundamentals ; what-cal-ai-taught-us-about-app2web).
- Outils gratuits et pages programmatiques : aucun repéré. Page ProfitWell/learn.profitwell.com héritée de l'ancienne stratégie de contenu.
- Homonymie : « Paddle SEO » (Capterra) est un autre produit, à ne pas confondre.

## Changelog récent
- 2026-01-09 : annulation dans le portail client. 2026-03-04 : CLP et PEN. 2026-03-10 : serveur MCP de docs. 2026-03-19 : consentement de renouvellement Corée du Sud. 2026-04-27 : Apple Pay express. 2026-05-20 : Paddle UI (React). 2026-06-17 : essais payants. 2026-08-03 : Smart Ordering. 2026-08-04 : OAuth sur le serveur MCP (developer.paddle.com/changelog ; updates.paddle.com, extraits ; dates selon copies en cache divergentes).
- Novembre 2025 : bilan produit « Paddle Forward » (paddle.com/blog/paddle-forward-november-2025-product-updates).
- Lancement du Paddle AI Toolkit (date non trouvée).

## Rapport avec Appolyn
- Concurrent indirect côté paiements : Appolyn vise les indés iOS ; Paddle parle surtout aux SaaS, mais son discours web2app cible exactement les apps qui veulent éviter la commission Apple.
- À copier : guide pas à pas du lien sortant (hébergé, starter kit, sur mesure), étude de cas chiffrée, docs lisibles par IA (.md, llms.txt, MCP), pages d'intégration par outil.
- À faire mieux : frais plus bas pour petits paniers (50 c fixes pénalisants), onboarding sans refus opaque ni fonds retenus, support mobile natif (ProfitWell sans support mobile), vue unifiée IAP + web, intégration RevenueCat plus simple.
- À éviter : promesses de conversion sans données indépendantes ; dépendance à une règle Apple limitée aux storefronts US et aux non-reader apps qui exigent encore l'IAP (paddle.com/resources/app2web-for-ios-in-the-us ; revenuecat.com/blog/engineering/app-to-web-purchase-guidelines, extraits).
- Sections du README concernées : paiements, analytics, site (checkout web), finance.
- Revenu : inconnu (aucune déclaration publique de revenu retenue).

## Sources
- paddle.com/pricing ; paddle.com/profitwell-metrics ; paddle.com/profitwell-acquisition ; paddle.com/integrations/* ; paddle.com/revenuecat-integration ; paddle.com/stripe-vs-paddle ; paddle.com/compare/gumroad ; paddle.com/get-billing ; paddle.com/solutions/startups
- paddle.com/blog/whats-next-for-web2app ; /whats-next-for-app2web ; /what-cal-ai-taught-us-about-app2web ; /paddle-forward-november-2025-product-updates ; /paddle-launches-ai-toolkit-bringing-global-selling-into-ai-workflows
- paddle.com/customers/stoikk-web-checkout-third-party-payments ; paddle.com/resources/app2web-for-ios-in-the-us ; /external-payments-guide-ios-app-developers ; /how-are-teams-growing-faster-with-ios-external-payments ; /web2app-funnel-fundamentals
- paddle.com/help/start/account-verification/ (domain approval, rejected domain)
- developer.paddle.com : changelog, get-started/how-paddle-works/mobile, build/mobile-apps/*, getting-started/sandbox, build/set-up-checklist, partners/embed-billing, llms.txt
- updates.paddle.com (paid trials, Smart Ordering, nouveau dashboard)
- revenuecat.com/integrations/revenuecat-paddle ; revenuecat.com/docs/web/guides/paddle-app-to-web ; revenuecat.com/blog/engineering/app-to-web-purchase-guidelines
- vercel.com/guides/build-commission-free-ios-checkouts-with-vercel-and-paddle
- g2.com/products/paddle ; g2.com/products/profitwell-metrics-by-paddle ; capterra.com/p/173382/Paddle/reviews ; uk.trustpilot.com/review/paddle.com ; indiehackers.com (deux fils)
- checkoutpage.com/blog/paddle-pricing ; dodopayments.com/blogs/paddle-vs-lemon-squeezy ; dev.to/jettfu (comparatif frais 2026) ; alexcloudstar.com ; rework.com ; techcrunch.com/2022/05/09/paddle-saas-series-d ; rayven.io
