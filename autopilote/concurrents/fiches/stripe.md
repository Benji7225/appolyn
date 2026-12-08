# Stripe (stripe.com) — fiche du 2026-12-08

Méthode : WebFetch sur stripe.com/blog/building-for-the-next-wave-of-app-monetization : ENOTFOUND (un seul essai ; stripe.com doit être autorisé dans les domaines réseau de la session). Aucune page éditeur lue en entier. Tout vient d'extraits de 10 WebSearch (Managed Payments et frais, app-to-web iOS, avis G2 de Stripe Billing, prix de Billing et changelog, The Paypers, retours indés, annonces Sessions 2026, plaintes sur les réserves, intégration RevenueCat, éligibilité Managed Payments). Les sources citées sont les URL remontées par la recherche ; les chiffres éditeur sont signalés « chiffre éditeur ». Périmètre : seule la partie utile à Appolyn (Checkout app-to-web, Managed Payments, Billing pour apps mobiles indés), pas tout Stripe. Aucune inscription faite. Point de départ : la ligne Stripe de liste.csv (vérifiée le 2026-11-23, statut ok).

## Positionnement
- Infrastructure de paiement mondiale ; sur le segment mobile, Stripe se présente comme le moyen de réduire les frais des stores : « jusqu'à 90 % » d'économie face aux 15-30 % des stores (stripe.com/guides/how-app-developers-can-reduce-fees-and-create-an-optimized-checkout ; chiffre éditeur, repris dans liste.csv).
- Contexte juridique : en mai 2025 Apple a modifié ses règles pour autoriser les liens vers un paiement externe pour les biens numériques (thepaypers.com, article sur le guide Stripe ; stripe.com/blog/building-for-the-next-wave-of-app-monetization). Un extrait de recherche mentionne aussi la décision Epic v. Apple aux États-Unis ; son statut d'appel n'est pas confirmé dans les résultats.
- Offre en deux étages pour les apps : Checkout hébergé (Stripe est le processeur, le dev reste vendeur) et Managed Payments (Stripe devient marchand de référence, merchant of record, et gère taxe indirecte, fraude, litiges) (stripe.com/en-fr/managed-payments ; support.stripe.com/questions/managed-payments-pricing).
- Le billet « Building for the next wave of app monetization » décrit Managed Payments comme un service de marchand de référence pour les développeurs iOS et Android (extrait de recherche).
- Rachat de Lemon Squeezy par Stripe en juillet 2024, selon un article tiers (dev.to, comparatif 2026) : Stripe couvre aussi le segment « MoR pour indés » par une autre marque.
- Revenu de Stripe dans ce segment, nombre d'apps clientes : non trouvé. `revenu_estime` du CSV reste « inconnu ».

## Fonctionnalités page par page
- Checkout hébergé pour app-to-web : lien dans l'app vers une page de paiement Stripe ouverte dans le navigateur externe, pas dans une WebView (une WebView passerait mal la revue App Store) ; retour dans l'app par universal links (stripe.com/guides/how-app-developers-can-reduce-fees-and-create-an-optimized-checkout ; thepaypers.com).
- Annonce du billet : checkout « en une ligne de code » et portail client hébergé (stripe.com/blog/building-for-the-next-wave-of-app-monetization, repris dans liste.csv).
- Android : lien externe ou payment sheet native (stripe.com, repris dans liste.csv).
- Managed Payments : réservé aux produits numériques (logiciels, jeux, médias numériques, cours en ligne, services fournis électroniquement) ; exclut biens physiques, services professionnels, événements en personne (docs.stripe.com/payments/managed-payments/eligibility).
- Taxe : couverture de plus de 80 pays pour la taxe indirecte (TVA, GST, sales tax) selon les docs ; hors de ces pays, la conformité reste au vendeur (docs.stripe.com/payments/managed-payments/how-it-works).
- Abonnements : Billing est supporté avec Managed Payments ; le client voit l'historique, annule, change de moyen de paiement via Link ; pour une souscription créée par Checkout Session avec Managed Payments, `default_payment_method` ne se modifie pas par l'API, seulement via le Customer Portal (docs.stripe.com/payments/managed-payments/eligibility).
- Paiements par lien : Managed Payments supporté sur les Payment Links depuis le 2026-03-25 (docs.stripe.com/changelog/dahlia/2026-03-25/adds-support-for-managed-payments-on-payment-links).
- Adaptive Pricing (devises locales) activé d'office sur Managed Payments, sans frais supplémentaire (support.stripe.com/questions/managed-payments-pricing).
- Stripe Tax : 0,5 % par transaction là où le vendeur est enregistré (stripe.com/en-us/billing/pricing, extrait).
- Limites : pas de Connect ni plateformes, pas de domaines personnalisés sur le checkout Managed Payments, Klarna et Afterpay désactivés, pas d'intégration fiscale tierce (docs.stripe.com/payments/managed-payments/eligibility et how-it-works).
- Entitlements mobiles, analytics d'abonnés type MRR cohortes pour apps, paywalls natifs : non trouvé dans ces produits (voir RevenueCat dans Rapport avec Appolyn).

## Onboarding
- Création de compte Stripe puis activation Checkout : non testé (aucune inscription faite). Le billet parle d'une intégration en une ligne de code (stripe.com/blog/building-for-the-next-wave-of-app-monetization).
- Managed Payments : accès soumis à une revue d'éligibilité (type d'activité, géographie) ; localisations listées en Amérique du Nord et en Europe, dont États-Unis, Canada, Royaume-Uni (docs.stripe.com/payments/managed-payments/eligibility). Liste complète des pays marchands : non trouvée.
- Un article Paddle (concurrent, donc partial) affirme que Brésil, Inde et Chine sont exclus ; non vérifié (paddle.com/resources/stripe-managed-payments).
- Activation possible au niveau de la transaction : l'éditeur choisit quand et où l'utiliser (extrait support.stripe.com/questions/managed-payments-pricing).
- Documentation : très complète, versions `.md` publiques, changelog API daté (docs.stripe.com/changelog, docs.stripe.com/payments/managed-payments/changelog).
- Pour un indé iOS : il faut un backend ou une fonction serveur pour créer la Checkout Session et recevoir les webhooks ; la complexité côté dev est un point cité par la communauté (dev.to, « Stripe web checkout in a mobile app », extrait ; détail non lu).

## Prix et paliers
- Traitement standard : 2,9 % + 0,30 $ par paiement réussi (G2, stripe-billing/reviews ; techcrunch.com, extrait). Pays hors États-Unis : non trouvé.
- Checkout : inclus avec Payments, aucun frais distinct trouvé (stripe.com/en-us/billing/pricing, extrait).
- Billing : offre à l'usage à 0,7 % du volume Billing, sans frais récurrents (stripe.com/en-us/billing/pricing, extrait ; withorb.com/blog/stripe-billing-pricing).
- Managed Payments : +3,5 % par transaction réussie en plus des frais de traitement ; ce forfait inclut taxe indirecte mondiale, prévention de la fraude, réponses aux litiges, support via Link (stripe.com/en-fr/managed-payments, page régionale). La page de prix principale n'affiche pas le chiffre ; à confirmer par pays.
- Contrat IC+ : le markup contractuel s'applique aussi aux transactions Managed Payments (extrait de FAQ).
- Stripe affirme que le coût réel des autres marchands de référence tourne autour de 7-9 % (support.stripe.com/questions/managed-payments-pricing ; cadrage éditeur, pas une donnée indépendante).
- Comparaison indépendante : Paddle et Lemon Squeezy autour de 5 % + 0,50 $, Creem 3,9 % + 0,40 $ (dev.to/jettfu et dev.to/devtoolpicks, extraits).
- Total estimé pour Managed Payments avec Billing : 2,9 % + 3,5 % + 0,7 % + 0,30 $, soit environ 7,1 % + 0,30 $. Calcul d'Appolyn à partir des chiffres ci-dessus, non publié tel quel par Stripe ; Billing s'applique ou non selon l'usage.
- Aucun frais d'installation ni minimum mensuel (extrait Managed Payments).

## Intégrations et connecteurs
- RevenueCat : Web Billing et Web Purchase Button utilisent Stripe pour les paiements web et synchronisent les entitlements iOS, Android, web ; frais Stripe standard plus frais RevenueCat habituels (1 % au-delà de 2 500 $ de MTR pour Pro) ; l'intégration Stripe Billing de RevenueCat affiche 0,7 % ou 620 $ par mois (revenuecat.com/docs/web/integrations/stripe ; revenuecat.com/billing.md ; extraits). Un document dédié existe : revenuecat.com/docs/web/integrations/stripe/stripe-managed-payments.md.
- Expo : article « Web payment pages are here on iOS » pour activer le checkout externe dans une app Expo (expo.dev/blog/mobile-app-payment-processing-best-practices).
- Adapty : guide « can you use Stripe for in-app purchases » (adapty.io/blog/can-you-use-stripe-for-in-app-purchases).
- SDK Stripe : mobile iOS, Android, React Native, Flutter : non trouvé dans ces extraits ; à vérifier.
- Webhooks, API : non lus (docs non ouvertes).

## Ce que les utilisateurs louent (sources)
- G2 Stripe Billing : environ 4,4/5 avec 129 à 141 avis selon la page ; éloges sur la simplicité de mise en route, l'automatisation des paiements récurrents, l'intégration avec d'autres outils, un support jugé utile (g2.com/products/stripe-billing/reviews, extrait).
- Fiabilité et API jugées plus agréables pour les développeurs que Paddle, dont l'API est dite moins conviviale (dev.to/devtoolpicks, extrait).
- Le contrôle de la marque : avec Stripe seul, le reçu et le prix restent au nom du vendeur, alors que chez Paddle le nom de Paddle apparaît (extrait de recherche dev.to). À noter : en mode Managed Payments, le statut de vendeur change ; effet sur les reçus non trouvé.
- Avis spécifiques à Managed Payments d'utilisateurs réels : non trouvé (produit récent). Un billet userjot.com/blog/stripe-managed-payments-for-saas existe (non lu).

## Ce qu'ils reprochent (sources)
- G2 : « Expensive » (5 avis) et « Pricing Issues » (4 avis) en tête des points négatifs de Billing ; structure tarifaire jugée complexe ; intégration parfois difficile pour un premier usage (g2.com/compare, extraits).
- Réserves et gels de fonds : plaintes BBB (1 466 plaintes sur 3 ans selon le profil BBB), Trustpilot, Indie Hackers. Exemples : réserve de 25 % puis fermeture du compte en mai 2025 (BBB, plainte déposée) ; fonds retenus 23 mois au lieu de 90 jours (indiehackers.com/post/stripe-hold-for-23-months-despite-being-told-90-days-f5d259c594) ; blocage de 210 jours (indiehackers.com/post/stripes-210-day-hold-practices-yes-you-read-that-right-a77dba9917) ; Ask HN sur 120 jours (hn.svelte.dev/item/33299222). Auto-déclarés, non vérifiés.
- Médiateur financier britannique : décisions partagées, réserve jugée raisonnable dans un cas, rétention au-delà de 120 jours jugée fautive dans un autre (financial-ombudsman.org.uk, DRN-5618845 et DRN-5955530).
- Hors Managed Payments, la taxe reste à la charge du vendeur : Stripe Tax calcule mais ne déclare pas (dev.to, extrait).
- Conversion : Stripe reconnaît que sortir l'utilisateur de l'app peut réduire la conversion (stripe.com/guides, via thepaypers.com).
- Apple n'exporte pas les données d'achat IAP, donc pas de migration automatique des abonnés existants ; peut ne pas s'appliquer hors des États-Unis (stripe.com/resources/more/in-app-vs-out-of-app-billing, repris dans liste.csv).
- Managed Payments : pas de domaine personnalisé, pas de Connect, localisations marchandes limitées (docs.stripe.com).

## Stratégie SEO (types de pages, outils gratuits, pages programmatiques, blog, mots-clés)
- Déclinaison locale massive des mêmes pages : les résultats montrent des dizaines de variantes /en-fr/, /en-cy/, /en-ca/, /nz/, /in/, /de/, /es/, /cn/ pour managed-payments, pricing, billing/pricing et le guide app developers (stripe.com, extraits). Pages programmatiques par pays et langue.
- Guides et ressources : stripe.com/guides/how-app-developers-can-reduce-fees-and-create-an-optimized-checkout, stripe.com/resources/more/in-app-vs-out-of-app-billing (contenu pédagogique visant « reduce app store fees », « external checkout », « in-app vs out-of-app billing »).
- Blog produit : building-for-the-next-wave-of-app-monetization, everything-we-announced-at-sessions-2026, top-product-updates-sessions-2025 (titres vus en recherche).
- Docs en tant que SEO : pages `.md` indexées, changelog daté par version d'API (Clover, Dahlia), pages d'éligibilité et de fonctionnement.
- Pages de prix indexées par pays avec variantes de PDF (stripe.com/pricing?facet1=pdf).
- Page comparative contre RevenueCat, Paddle ou Lemon Squeezy : non trouvée côté éditeur ; ces comparatifs sont laissés aux tiers (dev.to, freemius.com, paddle.com/resources/stripe-managed-payments).
- Outils gratuits (calculateurs de frais, générateur de factures) : non trouvé dans ces extraits. Volumes de trafic et mots-clés classés : non trouvé.

## Changelog récent
- 2026-02-25 (Clover) : Managed Payments en préversion publique (docs.stripe.com/changelog/clover/2026-02-25/managed-payments).
- 2026-03-25 (Dahlia) : support sur les Payment Links (docs.stripe.com/changelog/dahlia/2026-03-25/adds-support-for-managed-payments-on-payment-links).
- 2026-04-22 (Dahlia) : Managed Payments avec les Checkout Sessions (docs.stripe.com/changelog/dahlia/2026-04-22/managed-payments).
- Sessions 2026 : « tous les business numériques peuvent désormais utiliser Managed Payments » (stripe.com/blog/everything-we-announced-at-sessions-2026, extrait ; date de GA exacte non trouvée). Stripe avait annoncé un lancement à l'été 2025 ; le calendrier a glissé (extrait de recherche).
- Mai 2025 : guide Stripe pour les liens externes iOS (thepaypers.com).
- Journal des modifications Managed Payments : docs.stripe.com/payments/managed-payments/changelog (non lu).

## Rapport avec Appolyn
- Stripe n'est pas un concurrent direct ; c'est une brique que le dev indé branche, directement ou via RevenueCat, Adapty, Purchasely. Section README concernée : paiements et abonnements (page Revenus), par rapport aux acteurs de la catégorie « paiements web-to-app ».
- Copier : le guide pédagogique « réduire les frais » comme angle de contenu ; les pages d'éligibilité claires ; le changelog daté ; la déclinaison locale des pages.
- Faire mieux : lire les ventes Stripe (Checkout, Billing) à côté des ventes App Store pour afficher un revenu unifié par app ; guider le dev (backend, webhooks, universal links) ; alerter sur les gels de fonds et sur la part de revenu web. Entitlements : laisser à RevenueCat, ne pas concurrencer.
- Éviter : promettre « jusqu'à 90 % d'économie » sans le coût réel (3,5 % Managed Payments + 0,7 % Billing + 2,9 %) ; ignorer que la taxe reste au vendeur hors Managed Payments ; supposer que les règles de lien externe valent hors États-Unis.
- Surveiller : extension géographique de Managed Payments, éventuelle UI de revenus pour apps, évolution du cadre Apple (appel Epic), partenariats RevenueCat et Expo.
- Risque : Stripe pourrait ajouter un tableau de bord revenus apps ; rien trouvé à ce jour.

## Sources
- https://stripe.com/blog/building-for-the-next-wave-of-app-monetization (non lu, ENOTFOUND ; extraits)
- https://stripe.com/guides/how-app-developers-can-reduce-fees-and-create-an-optimized-checkout (extrait)
- https://stripe.com/resources/more/in-app-vs-out-of-app-billing (via liste.csv)
- https://stripe.com/en-fr/managed-payments (extrait)
- https://support.stripe.com/questions/managed-payments-pricing (extrait)
- https://stripe.com/en-us/billing/pricing (extrait)
- https://stripe.com/blog/everything-we-announced-at-sessions-2026 (extrait)
- https://docs.stripe.com/payments/managed-payments/eligibility (extrait)
- https://docs.stripe.com/payments/managed-payments/how-it-works (extrait)
- https://docs.stripe.com/payments/managed-payments/changelog (non lu)
- https://docs.stripe.com/changelog/clover/2026-02-25/managed-payments
- https://docs.stripe.com/changelog/dahlia/2026-03-25/adds-support-for-managed-payments-on-payment-links
- https://docs.stripe.com/changelog/dahlia/2026-04-22/managed-payments
- https://thepaypers.com/payments/news/stripe-offers-ios-developers-a-way-around-app-store-fees
- https://techcrunch.com/?p=3002053
- https://www.g2.com/products/stripe-billing/reviews
- https://www.g2.com/compare/paddle-vs-stripe-billing
- https://www.revenuecat.com/docs/web/integrations/stripe.md
- https://www.revenuecat.com/billing.md
- https://www.revenuecat.com/docs/web/integrations/stripe/stripe-managed-payments.md
- https://expo.dev/blog/mobile-app-payment-processing-best-practices
- https://adapty.io/blog/can-you-use-stripe-for-in-app-purchases/
- https://www.withorb.com/blog/stripe-billing-pricing
- https://www.paddle.com/resources/stripe-managed-payments
- https://dev.to/jettfu/stripe-vs-paddle-vs-lemon-squeezy-fee-comparison-2026-2c77
- https://dev.to/devtoolpicks/lemon-squeezy-vs-stripe-vs-paddle-which-should-solo-devs-use-in-2026-2jm9
- https://www.indiehackers.com/post/stripe-hold-for-23-months-despite-being-told-90-days-f5d259c594
- https://www.indiehackers.com/post/stripes-210-day-hold-practices-yes-you-read-that-right-a77dba9917
- https://hn.svelte.dev/item/33299222
- https://www.financial-ombudsman.org.uk/decision/DRN-5618845.pdf
- https://prod.bbb.org/us/ca/south-san-francisco/profile/payment-processing-services/stripe-inc-1116-437157/complaints
- https://userjot.com/blog/stripe-managed-payments-for-saas (non lu)
