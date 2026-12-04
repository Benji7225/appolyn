# PostHog (posthog.com) — fiche du 2026-12-04

Méthode : WebFetch sur posthog.com/pricing : ENOTFOUND (domaine non résolu dans la session, un seul essai, posthog.com doit être autorisé dans les paramètres réseau pour aller plus loin). Domaine bloqué : posthog.com. Aucune page éditeur lue en entier. Tout vient d'extraits de WebSearch (6 requêtes : prix, SDK iOS et replay mobile, SEO, avis G2, changelog, feature flags mobiles), y compris pour les URL posthog.com (docs, blog, handbook, changelog), donc déclaratives et favorables. Tiers lus par extrait : G2, DEV Community, withorb.com, schematichq.com, userpilot.com, Amplitude (source concurrente, via liste.csv). Capterra : aucun résultat. Reddit : aucun fil trouvé. Point de départ : ligne PostHog de liste.csv (vérifiée le 2026-11-22). Aucune inscription faite.

## Positionnement
- Suite produit tout-en-un, open source, avec self-host possible : product analytics, web analytics, session replay (dont mobile), feature flags, A/B tests, surveys, data warehouse (posthog.com, liste.csv). Les changelogs récents ajoutent AI Observability, error tracking, transactional email et Customer Analytics (posthog.com/changelog, extraits).
- Cible : développeurs et équipes produit, de la startup à la scale-up (liste.csv). Pas de siège payant : toute l'équipe peut être invitée (avis G2, schematichq.com).
- Financement : Série E de 75 M$ à 1,4 Md$ de valorisation (sept. ou oct. 2025, Peak XV) ; Série D de 70 M$ à 920 M$ (juin 2025, Stripe) (posthog.com/blog/series-e.md, builtin.com, via liste.csv). Total levé divergent : environ 172 M$ (CB Insights) contre 194 M$ (handbook PostHog).
- Revenu : ARR estimé à environ 58 M$ en février 2026, en hausse de 112 % sur un an (Sacra, sacra.com/c/posthog, estimation tierce non confirmée). Le cofondateur dit seulement « plusieurs dizaines de M$ d'ARR » (liste.csv). Effectif : non trouvé.
- Culture de transparence : handbook, pricing et code publics (liste.csv).
- Rapport avec Appolyn : concurrent partiel sur la section analytics. PostHog est généraliste, sans ASO, sans stores, sans localisation ni avis d'app.

## Fonctionnalités page par page
Pages vues par extrait uniquement.
- Product analytics et web analytics : 1 M d'événements gratuits par mois (posthog.com/pricing, extrait).
- Session replay web et mobile : facturés séparément, chacun avec son palier gratuit (posthog.com/session-replay/pricing, extrait).
- Replay mobile : disponible pour iOS, Android, React Native, Flutter selon le blog « How we built mobile replay (and why it took so long) » (posthog.com/blog/mobile-session-replay). Un extrait indique que le support est passé de bêta à disponibilité générale pour iOS, Android et React Native (texte coupé pour Flutter). Des miroirs de docs plus anciens disent encore « beta » (www.mintlify.com/PostHog/posthog/integration/mobile). Statut actuel non confirmé.
- Replay iOS : nécessite le SDK iOS 3.6.0 ou plus (posthog.com/docs/session-replay/ios). React Native : Android API 26+ et iOS 13+, Expo Go non supporté (build de développement requis) (posthog.com/docs/session-replay/react-native). Une page de prévisualisation indique que Flutter sur iOS n'est pas supporté, non vérifié sur la version actuelle.
- Feature flags : installation documentée pour iOS, Android, Flutter, React Native et Kotlin Multiplatform (posthog.com/docs/feature-flags/installation/ios, flutter, react-native, kmp). Bootstrapping des valeurs de flags pris en charge sur web, React Native, iOS, Android, Flutter (extrait de docs). Comportement hors ligne ou en cache sur mobile : non trouvé.
- Évaluation locale des flags : réservée aux SDK serveur, la clé locale ne doit jamais atteindre une application mobile (posthog.com/docs/feature-flags/local-evaluation, extrait).
- Expérimentations : facturées avec les feature flags (schematichq.com, extrait). Surveys, error tracking, data warehouse : présents (pricing, extrait), détail non lu.
- Tutoriels d'installation : « How to set up iOS session replay » et « How to set up feature flags in iOS » (posthog.com/tutorials/ios-session-replay, ios-feature-flags).
- Étude de cas mobile : Swype utilise le replay mobile pour tests et insights (posthog.com/customers/swype).
- Docs en Markdown pour LLM (posthog.com/llms.txt, extrait) ; docs de référence du SDK iOS (posthog.com/docs/references/posthog-ios.md).

## Onboarding
- Pas de carte requise pour le palier gratuit (liste.csv ; posthog.com/faq).
- Page d'essai et d'inscription cloud (posthog.com/trial, archive.posthog.com/signup, extraits). Choix de région UE (posthog.com/eu).
- Une commande « setup wizard » existe pour le support (changelog 12 nov. 2026, extrait). Wizard d'installation du SDK : non trouvé.
- Parcours d'inscription réel, checklist, durée d'activation : non trouvé (je ne me suis pas inscrit).
- G2 : facilité de mise en place est le point le plus loué, mais la courbe d'apprentissage est le reproche n°1 (www.g2.com/products/posthog/reviews, extrait agrégé).
- Migration iOS : CocoaPods bloque la publication du 2 au 6 nov. 2026, dépôt en lecture seule à partir du 2 déc. 2026, nouvelles versions du SDK iOS uniquement via Swift Package Manager (posthog.com/docs/session-replay/react-native, extrait).

## Prix et paliers (divergences)
Page officielle non lue en direct. Modèle : usage par produit, sans abonnement fixe, limites de facturation réglables par produit (extrait WebSearch, dev.to/beton/posthog-pricing-teardown-2026).
- Gratuit par mois : 1 M d'événements, 5 K replays web, 1 M de requêtes de feature flags, 100 K exceptions d'error tracking, 1 500 réponses de surveys (extrait de la page pricing).
- Replay mobile : 2 500 enregistrements gratuits par mois, tranche suivante (2,5 K à 15 K) à 0,0100 $ par enregistrement mobile, tranche 15 K à 50 K à 0,0070 $ (extrait de posthog.com/session-replay/pricing). Les tranches au-delà divergent selon les sources.
- Replay web : 0,0050 $ par enregistrement de 5 K à 15 K puis dégressif (liste.csv). Un teardown 2026 dit que le gratuit est passé de 15 K à 5 K (dev.to), la page officielle affiche 5 K.
- Événements : divergence. La page product analytics cite 0,00005 $ par événement pour 1 à 2 M, la page pricing 0,0000343 $ pour 15 à 50 M, un blog tiers et Orb citent 0,000198 $ après 1 M (liste.csv). Voir le calculateur live.
- Add-ons plateforme (SSO, SLA) : Boost 250 $/mois, Scale 750 $/mois, Enterprise 2 000 $/mois selon un teardown tiers (dev.to), non confirmé.
- Pour un indé mobile : reste gratuit jusqu'à environ 2 500 replays mobiles, 5 000 replays web ou 1 M de requêtes de flags par mois (extrait WebSearch).
- Prévisibilité : difficile selon un avis G2 qui a choisi un autre outil (g2.com/survey_responses/posthog-review-7933959). Essai de durée limitée : non trouvé.

## Intégrations et connecteurs
- SDK : iOS (Swift Package Manager, CocoaPods jusqu'au 2 déc. 2026), Android (Gradle, SDK minimum 21), React Native, Flutter (iOS 13+), Kotlin Multiplatform (posthog.com/docs/libraries, extraits). Nouveau package Laravel (6 nov. 2026) ; SDK serveur Node, Python, Go, Rust passés au pipeline v1 (19 nov. 2026).
- Data warehouse : 31 nouvelles sources le 19 nov. 2026, Postgres CDC en disponibilité générale le 12 nov. 2026 (changelog, extraits).
- Transactional email depuis les SDK serveur (changelog, 17 nov. 2026). Slack, Stripe, Zapier : non vérifié (Stripe est investisseur, pas démontré comme intégration).
- Extension Chrome Toolbar (changelog, 12 nov. 2026).
- Intégration RevenueCat, App Store Connect, Superwall : non trouvé.

## Ce que les utilisateurs louent (sources)
- G2 : environ 4,5 sur 5 pour environ 1 050 avis (www.g2.com/products/posthog/reviews, extrait).
- Palier gratuit généreux et modèle à l'usage flexible, équipe entière sans siège (G2, extraits ; schematichq.com).
- Facilité de mise en place, suite tout-en-un, contenu et communauté dev très forts (liste.csv).
- Transparence : handbook, code ouvert (liste.csv).
- Capterra, Product Hunt : non trouvé dans cette session.

## Ce que les utilisateurs reprochent (sources)
- Courbe d'apprentissage et manque de tutoriels : environ 95 à 120 avis G2 (www.g2.com/products/posthog/reviews).
- Interface dense et confuse, setup et doc difficiles pour les non-techniques (avis G2, extrait).
- Prix compliqué et imprévisible, un évaluateur parti pour cette raison (g2.com/survey_responses/posthog-review-7933959).
- Mobile : avis G2 signalent des manques de fonctions vidéo et mobiles, un titre dit « Needs Mobile App » (extrait). Mobile jugé moins mûr qu'Amplitude et Mixpanel par Amplitude (amplitude.com/compare/best-posthog-alternatives-mobile-apps, source concurrente).
- Pérennité de la société questionnée par un avis G2 (liste.csv). Reddit : non trouvé, un guide tiers évoque des cas de « quasi gratuit » à « 60 k$/mois », anecdotique et non vérifié (liste.csv).

## Stratégie SEO (types de pages, outils gratuits, pages programmatiques, blog, mots-clés)
- Contenu comme pilier, SEO « lent et cumulatif », guide interne (posthog.com/handbook/content/seo-guide, extrait ; premier principe : se positionner en expert du sujet).
- Pages comparatives : plus de 25 000 inscriptions après lecture d'une comparaison depuis 2021 ; environ 90 pages de comparaison et de roundups maintenues comme un chantier d'ingénierie ; ton équitable, sans attaquer les rivaux (posthog.com/blog/comparison-content-guide, extrait).
- Pages par concurrent et par catégorie : vs Hotjar, LaunchDarkly, Datadog ; alternatives à UXCam (posthog.com/compare/best-uxcam-alternatives, via liste.csv) ; roundups mobiles : « 7 best session replay tools for mobile apps » (posthog.com/blog/best-mobile-app-session-replay-tools), « The 9 best mobile app A/B testing tools » (posthog.com/compare/best-mobile-app-ab-testing-tools), meilleurs outils d'analytics mobile (posthog.com/compare/best-mobile-app-analytics-tools).
- Pages produit par fonction avec prix dédiés (posthog.com/session-replay/pricing, replay-vision/pricing), guides pédagogiques « learn » (posthog.com/learn/feature-flags/pocket-guide), tutoriels (posthog.com/tutorials/ios-session-replay), études de cas (posthog.com/customers), newsletter (posthog.com/newsletter/seo-for-startups).
- Pages programmatiques au sens strict : la structure de comparaisons et de tutoriels par plateforme y ressemble, mais l'éditeur ne l'appelle pas ainsi, non confirmé.
- Outils gratuits (calculateurs, générateurs) : non trouvé dans les extraits.
- Docs et changelog en .md, llms.txt pour les assistants IA (posthog.com/llms.txt, changelog.md).
- Trafic organique et mots-clés classés : non trouvé (pas de données Semrush ou Ahrefs).

## Changelog récent
- 26 nov. 2026 : offline evaluations pour AI Observability. 19 nov. : 31 sources warehouse, SDK serveur v1. 17 nov. : transactional email pour tous les SDK serveur. 16 nov. : gestion centrale des clés d'API personnelles.
- 12 nov. 2026 : Postgres CDC en GA, extension Chrome Toolbar, commande de setup wizard de support. 11 nov. : nouvelle Web UI (contenu non décrit). 9 nov. : traçage Firebase Genkit. 6 nov. : package Laravel.
- Dashboards inter-projets, révision des liens publics lors du retrait d'un membre (nov. 2026).
- Dates approximatives, pages jumelées dans les extraits (posthog.com/changelog/2026.md). Entrées postérieures au 26 nov. : non trouvé. Nouveautés mobiles spécifiques en novembre : non trouvé.

## Ce qu'Appolyn peut copier, faire mieux, éviter
- Copier : changelog public daté avec une page par entrée et version .md, docs en Markdown et llms.txt, pages de comparaison honnêtes et maintenues, roundups par plateforme mobile, tutoriels d'installation par SDK, palier gratuit généreux sans siège, limites de facturation réglables par produit.
- Faire mieux : PostHog dit « Needs Mobile App » selon G2 et son mobile reste jugé moins mûr, donc proposer un tableau de bord mobile-first pour indés (revenus, ASO, avis) sans courbe d'apprentissage ; une grille de prix unique et lisible ; flags et replay reliés à la fiche store.
- Éviter : tarification à l'usage multi-produits difficile à prévoir (avis G2), interface dense, changement de statut bêta/GA flou dans la doc, dépendance à des gestionnaires de paquets en transition (CocoaPods).
- Surveiller : replay mobile (iOS, Android, React Native, Flutter), prix du replay mobile, sources warehouse (RevenueCat, App Store), extension de la couverture SEO mobile.
- Concurrents cités par PostHog : UXCam, LogRocket, Hotjar, FullStory, LaunchDarkly, GrowthBook, Statsig (extraits blog). Concurrents mobiles dans liste.csv : Amplitude, UXCam, Countly, TelemetryDeck, Aptabase.

## Sources
- https://posthog.com/pricing
- https://posthog.com/pricing.md
- https://posthog.com/session-replay/pricing
- https://posthog.com/faq
- https://posthog.com/trial/
- https://posthog.com/eu
- https://posthog.com/docs/session-replay/ios
- https://posthog.com/docs/session-replay/react-native
- https://posthog.com/blog/mobile-session-replay
- https://posthog.com/blog/best-mobile-app-session-replay-tools
- https://posthog.com/compare/best-mobile-app-ab-testing-tools
- https://posthog.com/compare/best-mobile-app-analytics-tools
- https://posthog.com/docs/feature-flags/installation/ios
- https://posthog.com/docs/feature-flags/installation/kmp
- https://posthog.com/docs/feature-flags/local-evaluation
- https://posthog.com/tutorials/ios-session-replay
- https://posthog.com/tutorials/ios-feature-flags
- https://posthog.com/customers/swype
- https://posthog.com/handbook/content/seo-guide
- https://posthog.com/blog/comparison-content-guide
- https://posthog.com/newsletter/seo-for-startups.md
- https://posthog.com/changelog/2026.md
- https://posthog.com/llms.txt
- https://www.g2.com/products/posthog/reviews
- https://www.g2.com/survey_responses/posthog-review-7933959
- https://dev.to/beton/posthog-pricing-teardown-2026-57oo
- https://www.withorb.com/pricing-atlas/posthog
- https://schematichq.com/blog/posthog-pricing
- https://www.mintlify.com/PostHog/posthog/integration/mobile
- https://sacra.com/c/posthog
- https://amplitude.com/compare/best-posthog-alternatives-mobile-apps
