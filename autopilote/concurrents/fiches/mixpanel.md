# Mixpanel (mixpanel.com) — fiche du 2026-12-05

Méthode : WebFetch sur mixpanel.com/pricing : ENOTFOUND (domaine non résolu dans la session, un seul essai ; mixpanel.com doit être autorisé dans les paramètres réseau pour aller plus loin). Aucune page éditeur lue en entier ; tout vient d'extraits de WebSearch (8 requêtes : prix, avis G2, financement et revenu, SDK mobiles, changelog, fonctionnalités, avis Capterra, comparatifs SEO), y compris pour les URL mixpanel.com et docs.mixpanel.com, donc déclaratives. Tiers lus par extrait : G2, Capterra, TechCrunch, CB Insights, Multiples.vc, yespress.io, techwyse.com, PostHog, Amplitude, Ramp, withorb.com. Aucune inscription faite. Reddit : aucun résultat remonté, non trouvé.

## Positionnement
- Plateforme d'analytique produit (événements, entonnoirs, rétention, parcours) étendue à la réplique de session, aux expériences et aux feature flags (mixpanel.com, extrait ; docs.mixpanel.com/guides/guides-by-topic/features, extrait).
- Cible : équipes produit et marketing, de la startup à l'entreprise ; la page d'accueil annonce « Trusted by 29,000+ companies » (mixpanel.com/pricing, extrait de titre).
- Rapport avec Appolyn : adjacent (section analytics). Mixpanel mesure le comportement dans l'app, pas les stores ni l'ASO.
- Rival direct : Amplitude, avec pages de comparaison croisées (amplitude.com/compare/mixpanel ; mixpanel.com/compare/amplitude/, extraits). PostHog, Heap et Pendo cités comme alternatives (posthog.com/compare/best-amplitude-alternatives, extrait).
- Effectif, date de création : non trouvé dans cette session.

## Chiffres publics
- Série C de 200 M$ en 2021 pour une valorisation de 1,05 Md$ (techcrunch.com/2021/11/15, extrait) ; Multiples.vc donne 1,1 Md$ : divergence mineure. Bain Capital en tête du tour (preqin.com, extrait). Série B de 65 M$ en 2014 à 865 M$ (venturebeat.com, extrait).
- Financement total : 284,52 M$ en 8 tours selon CB Insights, 77 M$ selon Clay, qui semble ne compter que certains tours : divergence.
- Clients payants : plus de 6 000 en 2021 (mixpanel.com/blog, article Série C, extrait) ; plus de 8 000 selon un profil non daté (source secondaire, à vérifier).
- Revenu : 100 M$ divulgué avec le tour de 2021 (multiples.vc, extrait) ; ARR de plus de 210 M$ en 2025 selon yespress.io, source peu fiable, non confirmée par l'éditeur.
- Société privée, aucun résultat financier audité public : non trouvé.

## Fonctionnalités page par page
Pages vues par extrait uniquement, aucune interface réelle consultée.
- Rapports cœur : Insights, Funnels, Retention, Flows, plus Boards, Metric Trees et Experiments (mixpanel.com, docs.mixpanel.com/guides, extraits).
- Session Replay : web, iOS et Android, lié aux points de sortie des entonnoirs ; 10 000 replays par mois en plan gratuit ; SDK Flutter pour le replay ajouté (mixpanel.com/free, docs.mixpanel.com/llms-full.txt, extraits).
- Experiments et Feature Flags : sur Free et Growth ; jusqu'à 10 flags actifs en Free et 50 en Growth (docs.mixpanel.com/links/whats-new, extrait).
- Warehouse Connectors : Mirror Mode synchronise aussi les suppressions de l'entrepôt ; plus de 100 intégrations annoncées (mixpanel.com/ai/info-page, mixpanel.com/m/lp-product/product-analytics, extraits).
- Mixpanel AI et agent : Mixpanel AI généralisé et activé progressivement jusqu'en juin 2026 ; serveur MCP disponible depuis avril 2026 (voir changelog).
- Lexicon (catalogue de données) : cité seulement comme métadonnées modifiables via MCP, description non trouvée.
- Enquêtes natives : absentes selon PostHog (posthog.com/compare, extrait, source concurrente).

## SDK mobile
- iOS : SDK Swift recommandé, open source Apache 2.0 (github.com/mixpanel/mixpanel-swift) ; l'ancien SDK Objective-C est déprécié, sans nouvelles fonctions (docs.mixpanel.com/docs/tracking/reference/swift, extrait).
- Android : dépendance Gradle com.mixpanel.android:mixpanel-android, suivi activé par défaut à l'initialisation (docs.mixpanel.com, extrait).
- React Native : npm mixpanel-react-native, CocoaPods par défaut, Swift Package Manager depuis la v4.1.0 ; feature flags en React Native cités à la v3.5.0 (docs.mixpanel.com/docs/tracking-methods/sdks/react-native, whats-new, extraits ; les deux numéros de version sont incohérents entre extraits, non tranchés).
- Flutter : paquet mixpanel_flutter 3.x, iOS 15.0 minimum, SPM depuis la v2.10.0 (pub.dev/documentation/mixpanel_flutter, extrait).
- Doc exposée en Markdown (.md) et llms-full.txt (docs.mixpanel.com, extraits). Qualité réelle d'intégration, poids du SDK : non trouvé.

## Onboarding
- Plan gratuit sans carte citée : non trouvé ; plan Free permanent avec jusqu'à 1 M d'événements par mois (mixpanel.com/pricing, extrait).
- Pour Free, l'accès est limité une fois 1 M atteint, sans facturation de dépassement (docs.mixpanel.com/docs/pricing, extrait).
- Des utilisateurs G2 jugent la prise en main rapide, d'autres disent l'onboarding insuffisant (g2.com/products/mixpanel/reviews, extrait).
- Parcours d'inscription réel : non trouvé (je ne me suis pas inscrit).

## Prix et paliers (divergences)
- Free : jusqu'à 1 M d'événements par mois, 5 rapports sauvegardés par siège, 10 000 replays par mois (mixpanel.com/pricing, docs.mixpanel.com/docs/pricing, extraits).
- Growth : usage, 1 M d'événements gratuit pour les plans achetés après février 2025, curseur jusqu'à 20 M ; 0,28 $ pour 1 000 événements après le palier gratuit selon mixpanel.com/data-pipeline (extrait). Au-delà de 20 M, sur devis.
- Enterprise : sur devis, jusqu'à 1 000 milliards d'événements par mois (mixpanel.com/pricing, extrait).
- Divergence : Capterra affiche 25 $ par mois forfaitaire (capterra.com/p/158740/Mixpanel/pricing) alors que l'éditeur affiche un modèle à l'usage ; retenir l'éditeur. Le chiffre 0,28 $ par 1 000 événements est cité par un seul extrait, non recoupé.
- PostHog compare 1 M d'événements gratuits chez Mixpanel à 2 M chez Amplitude (posthog.com/compare, source concurrente).

## Intégrations et connecteurs
- Plus de 100 intégrations et connecteurs d'entrepôt (mixpanel.com/m/lp-product/product-analytics, extrait). Liste précise : non trouvé.
- Pipeline de données : page mixpanel.com/data-pipeline (extrait).
- Serveur MCP pour outils d'IA depuis avril 2026 (mintlify.com/mixpanel/docs, extrait).
- Extension navigateur Data Inspector pour le SDK JavaScript (même source).
- Disponible sur AWS Marketplace avec avis (aws.amazon.com/marketplace, prodview-gjfnp5idlraru, extrait).

## Ce que les utilisateurs louent (sources)
- G2 : environ 4,5 à 4,6 sur 5 pour 1 150 à 1 371 avis selon les captures (g2.com/products/mixpanel/reviews_and_filters, extrait).
- Facilité de prise en main et suivi d'événements simple : 96 avis ; suivi en temps réel : 81 avis (G2, extrait).
- Capterra : 4,5 sur 5 pour 145 à 155 avis selon les versions en cache, mise à jour mars 2026 ; abordable pour les startups (capterra.com/p/158740/Mixpanel/reviews, extrait).
- Rapports et tableaux de bord personnalisables (G2, extrait).

## Ce que les utilisateurs reprochent (sources)
- Courbe d'apprentissage raide pour les fonctions avancées et la gestion des événements : 18 avis (g2.com/products/mixpanel/reviews, extrait).
- Prix jugé trop élevé, surtout A/B tests et passage à l'échelle après le palier gratuit (G2 ; capterra.com/p/158740/Mixpanel/reviews, extraits).
- Écarts de données et difficulté à supprimer des données superflues : 19 avis ; interface peu intuitive liée à des changements de prix récents : 14 avis (G2, extrait).
- Export de données délicat et analyse approfondie ardue (Capterra, extrait).
- Reddit, Trustpilot, Product Hunt : non trouvé.

## Stratégie SEO (types de pages, outils gratuits, pages programmatiques, blog, mots-clés)
- Pages de comparaison éditeur : mixpanel.com/compare/amplitude/ et hub mixpanel.com/compare-to (extraits).
- Blog avec listes d'alternatives : « The 7 best Amplitude alternatives for product analytics » (mixpanel.com/blog/amplitude-alternatives/, extrait) ; articles produit (mixpanel.com/blog), faits sur l'entreprise (mixpanel.com/blog/mixpanel-facts).
- Pages produit et landing : mixpanel.com/free, mixpanel.com/m/lp-product/product-analytics, tarifs en version .md (mixpanel.com/pricing.md) et version française (mixpanel.com/fr/pricing) : localisation présente, étendue non mesurée.
- Concurrents ciblent le mot-clé « mixpanel alternatives » (amplitude.com/compare/best-mixpanel-alternatives, ramp.com/vendors/mixpanel/alternatives, extraits).
- Documentation très indexée avec llms.txt (docs.mixpanel.com) et changelog public.
- Outils gratuits, pages programmatiques au sens strict, trafic organique : non trouvé (pas de données Semrush ou Ahrefs).

## Changelog récent
- 28 et 30 janv. 2026 : vue chronologique des annotations avec filtres par tag ; alertes personnalisées par webhook (mintlify.com/mixpanel/docs/resources/changelog, miroir, extrait).
- Avril 2026 : serveur MCP. 21 mai 2026 : produit « headless » d'accès programmatique (producthunt.com/products/mixpanel/launches, extrait, daté par PH). Mixpanel AI généralisé jusqu'en juin 2026.
- 9 sept. 2026 : l'agent applique un changement à tous les rapports d'un board avec étape de relecture ; versions de rapports pour Insights, Funnels, Flows, Retention (techwyse.com, source secondaire).
- Entrées d'octobre à décembre 2026 : non trouvé. Changelog officiel : docs.mixpanel.com/changelogs, non lu.

## Ce qu'Appolyn peut copier, faire mieux, éviter
- Copier : plan gratuit permanent avec seuil clair (1 M d'événements) ; SDK Swift open source, doc en Markdown et llms.txt ; pages « vs » et « alternatives » sur ses propres concurrents ; changelog public daté ; serveur MCP.
- Faire mieux : analytique pensée pour l'app mobile indé, avec événements prêts à l'emploi (installation, paywall, onboarding) et sans plan de tracking à construire ; croisement avec revenus et ASO que Mixpanel n'a pas ; prix lisible sans surprise au-delà du gratuit.
- Éviter : courbe d'apprentissage et gestion d'événements lourde ; facturation à l'événement qui grimpe vite ; modifications de prix perçues comme gênantes (G2).
- Pertinence pour un indé : élevée comme outil d'analytique gratuit déjà utilisé, donc plutôt à intégrer (export, connecteur) qu'à concurrencer frontalement.
- Concurrents cités : Amplitude, PostHog, Heap, Pendo.

## Sources
- https://mixpanel.com/pricing/
- https://mixpanel.com/pricing.md
- https://mixpanel.com/fr/pricing
- https://mixpanel.com/data-pipeline/
- https://mixpanel.com/free/
- https://docs.mixpanel.com/docs/pricing
- https://docs.mixpanel.com/docs/admin/pricing-plans
- https://www.capterra.com/p/158740/Mixpanel/pricing/
- https://www.withorb.com/pricing-atlas/mixpanel
- https://www.g2.com/products/mixpanel/reviews
- https://www.g2.com/products/mixpanel/reviews_and_filters
- https://www.capterra.com/p/158740/Mixpanel/reviews/
- https://techcrunch.com/2021/11/15/seven-years-after-last-venture-investment-mixpanel-scores-200m-series-c
- https://venturebeat.com/business/app-analytics-provider-mixpanel-becomes-latest-unicorn
- https://www.cbinsights.com/company/mixpanel/financials
- https://multiples.vc/private-comps/mixpanel
- https://clay.com/dossier/mixpanel-funding
- https://yespress.io/mixpanel
- https://mixpanel.com/blog/winning-product-analytics-series-c
- https://docs.mixpanel.com/docs/tracking/reference/swift
- https://docs.mixpanel.com/docs/tracking-methods/sdks/react-native
- https://docs.mixpanel.com/docs/tracking-methods/sdks/flutter
- https://pub.dev/documentation/mixpanel_flutter/3.2.0/
- https://docs.mixpanel.com/changelogs
- https://docs.mixpanel.com/links/whats-new
- https://docs.mixpanel.com/llms-full.txt
- https://mintlify.com/mixpanel/docs/resources/changelog
- https://www.producthunt.com/products/mixpanel/launches/mixpanel-2
- https://www.techwyse.com/news/ai-search/mixpanel-agent-board-editing-report-version-history-2026
- https://mixpanel.com/ai/info-page
- https://mixpanel.com/m/lp-product/product-analytics/
- https://mixpanel.com/compare/amplitude/
- https://mixpanel.com/compare-to
- https://mixpanel.com/blog/amplitude-alternatives/
- https://mixpanel.com/blog/mixpanel-facts
- https://www.amplitude.com/compare/mixpanel
- https://amplitude.com/compare/best-mixpanel-alternatives
- https://ramp.com/vendors/mixpanel/alternatives
- https://posthog.com/compare/best-amplitude-alternatives
- https://aws.amazon.com/marketplace/reviews/reviews-list/prodview-gjfnp5idlraru
