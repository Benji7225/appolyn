# Amplitude (amplitude.com) — fiche du 2026-12-05

Méthode : WebFetch sur amplitude.com/pricing : ENOTFOUND (domaine non résolu dans la session, un seul essai ; amplitude.com doit être autorisé dans les paramètres réseau pour aller plus loin). Aucune page éditeur lue en entier ; tout vient d'extraits de WebSearch (5 requêtes : résultats FY2025, prix et plans, SDK, notes de version 2026, blog et outils), y compris pour les URL amplitude.com, donc déclaratives. Point de départ : ligne Amplitude de liste.csv (avis G2 et Capterra, Vendr et UXCam repris de cette ligne, non relus dans cette session). Aucune inscription faite. Reddit et Trustpilot : non relus.

## Positionnement
- Plateforme d'analytics produit (événements, funnels, rétention, cohortes), avec en plus Session Replay, Guides et Surveys, Experiment et agents IA (amplitude.com/releases, amplitude.com/docs/sdks, extraits).
- Cible : équipes produit et data, de la startup à l'entreprise, web et mobile (liste.csv). Programme Startups : 1 an de plan Growth gratuit (extrait WebSearch, amplitude.com/pricing) ; critères divergents dans liste.csv (moins de 10 M$ levés et moins de 20 salariés selon la page pricing, moins de 30 M$ et 150 salariés selon la page startups).
- Société cotée au Nasdaq sous AMPL (liste.csv ; communiqué amplitude.com/press). Date d'introduction en bourse et effectif : non trouvé.
- Clients : environ 4 700 contre 4 500 le trimestre précédent, chiffre d'un résumé StockStory, non confirmé comme « clients payants » (extrait WebSearch). 698 clients à plus de 100 K$ d'ARR (+18 %), 56 à plus de 1 M$ (+33 %), 74 % de l'ARR chez des clients multi-produits (extrait, communiqué T4 FY2025).
- Rapport avec Appolyn : adjacent (sections analytics, onboarding de liste.csv). Amplitude mesure le comportement dans l'app, il ne touche ni aux stores ni à l'ASO. Plan gratuit utilisable par un indé, mais l'outil est pensé pour des équipes.

## Chiffres publics (résultats financiers)
- FY2025 (annoncé le 18 fév. 2026) : revenu 343,2 M$, +15 % ; T4 91,4 M$, +17 % (extrait WebSearch, amplitude.com/press/amplitude-announces-fourth-quarter-and-fiscal-year-2025-financial-results ; businesswire.com/news/home/20260218166598/en).
- ARR fin 2025 : 366 M$, +17 % sur un an, +18 M$ sur le trimestre ; 312 M$ fin 2024 (même extrait ; liste.csv).
- Prévision FY2026 : revenu de 390,0 à 398,0 M$ (même extrait).
- Profit, trésorerie, rémunération en actions, années antérieures à FY2024 : non trouvé dans cette session.

## Fonctionnalités page par page
Pages vues par extrait uniquement, aucune interface réelle consultée.
- Analytics : événements, funnels, rétention, cohortes, parcours (Pathfinder cité par userpilot.com/blog/amplitude-pathfinder, extrait ; liste.csv).
- Autocapture : pages vues, sessions, clics, interactions de formulaire sur Browser, iOS, Android, React Native et Flutter ; sur Android, désactivé par défaut pour la plupart des types et à activer à l'initialisation (amplitude.com/docs/get-started/autocapture, extrait).
- Session Replay : SDK unifié iOS (Swift) et Android ; React Native sorti le 29 août 2026 ; Flutter via un package autonome, iOS et Android, sans Flutter Web ni desktop (amplitude.com/docs/sdks/session-replay, extraits). Statuts de maturité contradictoires selon les pages (voir SDK).
- Session Replay Agent v2 : analyse vidéo des replays combinée à l'autocapture et à l'analytics, disponible sur tous les plans, GA le 2 juin 2026 (amplitude.com/releases/session-replay-agent-v2, extrait).
- Guides et Surveys : campagnes in-app, version embarquée sur mobile le 5 août 2026, déclencheurs multiples le 18 août 2026 (amplitude.com/releases, extrait).
- Agents IA : Data Assistant Agent (13 août 2026), Agent Analytics (20 août 2026), Dashboard Agent, AI Feedback, serveur MCP (amplitude.com/releases et amplitude.com/press, extraits).
- Experiment : SDK dédiés (amplitude.com/docs/sdks/experiment-sdks, extrait). Fonctionnement détaillé : non trouvé.
- Templates de tableaux de bord, Event Taxonomy Generator, Prompt Library, Benchmarks (navigation du site, extrait).

## SDK mobile
- Analytics : SDK natifs iOS (Swift), Android (Kotlin), React Native, Flutter (amplitude.com/docs/sdks/analytics, extrait).
- Session Replay : unifié iOS et Android ; React Native listé en bêta dans l'index des docs alors qu'un changelog dit passé de bêta à GA ; Flutter marqué Early Access dans une page et GA le 1er oct. 2026 dans le changelog (amplitude.com/releases/session-replay-for-flutter-sdk-1-0-0 et session-replay-for-react-native, extraits). Divergence à vérifier dans la doc live.
- Journaux de modifications publics par SDK sur amplitude.com/releases ; versions numérotées des SDK : non trouvé.
- Qualité réelle d'intégration (taille du SDK, bugs) : non trouvé. UXCam note l'absence d'autocapture et de heatmaps natifs sur mobile (uxcam.com/blog/amplitude-alternatives, source concurrente, via liste.csv) ; l'autocapture mobile existe pourtant dans la doc actuelle, donc ce reproche est peut-être périmé.

## Onboarding
- Plan gratuit Starter, sans carte indiquée : pas d'essai nécessaire (amplitude.com/pricing, extrait).
- Programme Startups d'un an de Growth gratuit (voir positionnement).
- Docs en plusieurs langues (en, fr, ja, ko, extraits) ; Event Taxonomy Generator, guides de tracking et modèle de maturité en ressources (extrait navigation).
- Reviewers G2 : interface facile (environ 295 avis), mais Capterra parle d'une prise en main dure pour les nouveaux (liste.csv, non relu).
- Parcours d'inscription réel : non trouvé (je ne me suis pas inscrit).

## Prix et paliers (divergences)
- Plans : Starter (gratuit), Plus, Growth, Enterprise (amplitude.com/docs/admin/billing-use/plans-and-billing, extrait). 
- Starter : 10 000 MTU et 2 M d'événements par mois selon la page pricing allemande et userpilot.com ; Spendflo cite jusqu'à 50 K MTU (spendflo.com/blog/amplitude-pricing-guide), jugé possiblement périmé. liste.csv ne retient que 2 M d'événements.
- Plus : à partir de 49 $/mois, facturé annuellement selon Spendflo ; liste.csv cite des paliers de 1 K à 300 K MTU et -20 % en annuel (amplitude.com/plus) ; userpilot.com : jusqu'à 300 K MTU ou 25 M d'événements.
- Growth et Enterprise : sur devis.
- Rétention : 1 an gratuit, 2 ans Plus, 7 ans Growth et Enterprise (docs, extrait).
- Dépassement : même tarif unitaire selon la FAQ Amplitude (amplitude.com/docs/faq/billing-and-plans) ; un avis tiers parle de 20 à 50 % au-dessus du tarif contractuel (liste.csv). Divergence non tranchée.
- Vendr : médiane environ 66 K$/an (vendr.com/marketplace/amplitude) ; userpilot.com cite 64 K$ (liste.csv). G2 pricing : page datée du 10 oct. 2024, possiblement périmée (g2.com/products/amplitude-analytics/pricing).

## Intégrations et connecteurs
- SDK : Browser, iOS, Android, React Native, Flutter (voir plus haut).
- Serveur MCP pour outils IA, avec authentification gérée par l'entreprise depuis le 27 oct. 2026 (amplitude.com/releases, extrait).
- Intégrations CDP, entrepôts de données, marketplace AWS (avis cités dans liste.csv) : liste et détail non trouvés.

## Ce que les utilisateurs louent (sources)
- G2 : 4,5 sur 5 pour 2 895 avis ; Capterra : 4,6 sur 5 pour 67 avis (liste.csv ; g2.com/products/amplitude-analytics/reviews et capterra.com/p/158741/Amplitude/reviews, non relus).
- Interface facile (environ 295 avis G2), graphiques de rétention, funnels et cohortes puissants (liste.csv).
- Plan gratuit de 2 M d'événements utile pour démarrer (liste.csv).

## Ce que les utilisateurs reprochent (sources)
- Coût : environ 57 avis G2 le jugent cher, avec hausse selon l'usage et les fonctions avancées (g2.com/products/amplitude-analytics/reviews, avis AWS Marketplace, via liste.csv).
- Complexité : environ 54 avis G2 citent des fonctions difficiles à interpréter ; Capterra : dur à prendre en main pour les nouveaux (liste.csv).
- Taxonomie d'événements à planifier, sinon analyses faussées ; fonctions avancées réservées aux plans supérieurs (liste.csv).
- Reddit, Trustpilot : non trouvé (liste.csv signale aucun fil Reddit trouvé).

## Stratégie SEO (types de pages, outils gratuits, pages programmatiques, blog, mots-clés)
- Grand blog multilingue (en, es, de, fr, pt, ja, ko) avec tags et catégories (amplitude.com/blog/category/insights, extrait). Pilier de contenu : « North Star Metric » (billet de 2016 amplitude.com/blog/2016/03/22/product-north-star-metric, articles dérivés, billet du 15 juil. 2026 sur bon et mauvais North Star, North Star Playbook en téléchargement) (extraits).
- Outils et ressources gratuits cités par la navigation : Templates de dashboards, Benchmarks, Prompt Library, Tracking Guides, Maturity Model, Event Taxonomy Generator, Free Chart Maker (extrait). Contenu des pages non lu.
- Glossaire : lien présent dans la navigation, contenu non vu (extrait).
- Pages comparatives : amplitude.com/compare/best-posthog-alternatives-mobile-apps, aussi en .md (liste.csv). Les concurrents écrivent « Amplitude alternatives » : PostHog (posthog.com/compare/best-amplitude-alternatives), Userpilot, UXCam, Matomo, Better Stack, FullStory (liste.csv).
- Mots-clés visibles : « amplitude alternatives », « amplitude pricing », « north star metric » (extraits).
- Pages programmatiques au sens strict, trafic organique : non trouvé (pas de données Semrush ou Ahrefs).

## Changelog récent
- Journal public : amplitude.com/releases (« What we shipped »), plus community.amplitude.com/product-updates et amplitude.com/roadmap (extraits). Dernières entrées vues, titres seuls :
- 29 oct. 2026 : Headless Guides & Surveys via API développeur, CLI et MCP. 27 oct. 2026 : auth gérée par l'entreprise pour le MCP.
- 1er oct. 2026 : Session Replay Flutter GA. 10 sept. : distribution uniforme des guides. 4 sept. : meilleur support du shadow DOM. 29 août : Session Replay React Native.
- 28 août : exclusions d'utilisateurs au niveau projet. 20 août : Agent Analytics. 18 août : agent global sur Discord, déclencheurs multiples. 17 août : outils MCP consolidés. 13 août : Data Assistant Agent. 5 août : Guides et Surveys embarqués sur mobile. 2 juin : Session Replay Agent v2 GA.
- Entrées de nov. et déc. 2026 : non trouvé. Détails de chaque note non lus.

## Ce qu'Appolyn peut copier, faire mieux, éviter
- Copier : changelog public daté par produit et par SDK, ressources gratuites (templates, générateur de taxonomie d'événements), pilier de contenu unique autour d'un concept (North Star), blog traduit, plan gratuit généreux, programme Startups, serveur MCP et accès CLI pour les agents IA.
- Faire mieux : analytics préconfigurés pour une app indé (pas de taxonomie à planifier, métriques prêtes : rétention, conversion paywall) ; prix lisible sans MTU ni événements ; interface simple face aux reproches de complexité.
- Éviter : tarification en MTU et volume d'événements avec surcoûts de dépassement flous, et fonctions utiles derrière les plans chers ; fiches de maturité des SDK contradictoires entre docs et changelog.
- Pertinence pour un indé : moyenne. Le plan gratuit est utilisable, mais le coût monte vite (médiane Vendr environ 66 K$/an) et l'outil vise des équipes produit.
- Surveiller : virage agents IA et MCP (août à octobre 2026), croissance ARR de 17 %, prévision FY2026 de 390 à 398 M$.
- Concurrents cités : PostHog, Userpilot, UXCam, Matomo, Better Stack, FullStory (liste.csv).

## Sources
- https://www.amplitude.com/press/amplitude-announces-fourth-quarter-and-fiscal-year-2025-financial-results
- https://www.businesswire.com/news/home/20260218166598/en
- https://seekingalpha.com/pr/20404763
- https://www.barchart.com/story/news/309738/ampl-q4-deep-dive-ai-agents-and-platform-expansion-drive-enterprise-momentum
- https://amplitude.com/docs/admin/billing-use/plans-and-billing
- https://amplitude.com/pricing.md
- https://amplitude.com/de-de/pricing
- https://amplitude.com/docs/faq/billing-and-plans
- https://spendflo.com/blog/amplitude-pricing-guide
- https://userpilot.com/blog/amplitude-pathfinder
- https://g2.com/products/amplitude-analytics/pricing
- https://www.g2.com/products/amplitude-analytics/reviews
- https://www.capterra.com/p/158741/Amplitude/reviews
- https://www.vendr.com/marketplace/amplitude
- https://www.uxcam.com/blog/amplitude-alternatives
- https://amplitude.com/compare/best-posthog-alternatives-mobile-apps
- https://posthog.com/compare/best-amplitude-alternatives
- https://amplitude.com/docs/sdks
- https://amplitude.com/docs/sdks/analytics
- https://amplitude.com/docs/get-started/autocapture
- https://amplitude.com/docs/sdks/session-replay/session-replay-flutter-standalone-sdk
- https://amplitude.com/releases/session-replay-for-flutter-sdk-1-0-0
- https://amplitude.com/releases/session-replay-for-react-native
- https://amplitude.com/releases/session-replay-agent-v2
- https://amplitude.com/releases
- https://community.amplitude.com/product-updates
- https://amplitude.com/roadmap
- https://www.amplitude.com/blog/category/insights
- https://amplitude.com/blog/2016/03/22/product-north-star-metric
- https://amplitude.com/resources/north-star-playbook
