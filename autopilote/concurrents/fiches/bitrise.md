# Bitrise (bitrise.io) — fiche du 2026-12-01

Méthode : WebFetch sur bitrise.io/pricing : ENOTFOUND (domaine non résolu dans la session, un seul essai, je n'ai pas insisté ; bitrise.io doit être autorisé dans les paramètres réseau pour aller plus loin). Aucune page éditeur n'a été lue en entier. Tout vient d'extraits de WebSearch (7 requêtes : prix, avis G2/Capterra, changelog, Release Management et Step Library, onboarding, financement, comparatifs), y compris pour les pages bitrise.io et docs.bitrise.io, donc déclaratives et favorables. Tiers lus par extrait : G2, Capterra, Software Advice, pricingsaas, cicdcalculator, gappsy, toolradar, CB Insights, Dealroom, TechCrunch, VentureBeat, Expo, StackShare, TrustRadius. Reddit : aucun fil trouvé. Product Hunt : non cherché en détail, non trouvé. Point de départ : ligne Bitrise de liste.csv.

## Positionnement
- Plateforme « Mobile DevOps » : CI/CD spécialisée mobile (iOS, Android, React Native, Flutter, Ionic), avec Release Management, distribution de builds, Insights et machines de build (bitrise.io/plans-pricing ; docs.bitrise.io, extraits ; page éditeur, auto-déclaratif).
- Cible : équipes mobiles de PME et grands comptes ; plan Hobby gratuit pour développeurs seuls (liste.csv). Expo la présente comme adaptée aux équipes qui livrent à la fois du natif et du cross-platform, avec la plus grande bibliothèque de steps mobiles (expo.dev/blog/best-ci-cd-for-mobile-apps ; source concurrente donc biais possible).
- Origine : startup hongroise, passée par Y Combinator, siège Budapest (tech.eu/2021/11/23/hungarian-founded-y-combinator-grad-bitrise-raises-60-million ; dealroom.co/companies/bitrise).
- Financement : Série C de 60 M$ en novembre 2021 menée par Insight Partners, total proche de 100 M$ ; investisseurs Partech, Open Ocean, Y Combinator (venturebeat.com/2021/11/23 ; insightpartners.com). Aucune levée plus récente trouvée.
- Revenu : 8,23 M$ en 2022 selon CB Insights (cbinsights.com/company/bitrise/financials) ; Dealroom donne une fourchette de 10 à 50 M$ (dealroom.co/companies/bitrise). En 2021 la société disait doubler son revenu chaque année (VentureBeat). Aucun ARR 2026 trouvé : revenu actuel inconnu. Divergence entre trackers, estimations tierces.
- Effectif : 160 salariés (CB Insights) contre 188 (Dealroom), dates différentes ; bureaux Budapest, Londres, San Francisco, Boston, Tokyo selon CB Insights. Aucun bureau à Ankara ou Barcelona dans les résultats.
- Rapport avec Appolyn : concerne la section launch (build et publication vers les stores) ; ne fait ni ASO, ni localisation, ni avis. Complément plus que rival direct.

## Fonctionnalités page par page
Pages vues par extrait uniquement.
- Workflow Editor et bitrise.yml : éditeur visuel de workflows plus onglet YAML (docs.bitrise.io/en/bitrise-ci/getting-started/getting-started).
- Step Library : catalogue public de steps par catégorie (deploy, code-sign, test, notification, access-control, artifact-info) (bitrise.io/integrations/steps ; github.com/bitrise-steplib).
- Release Management : distribution interne et externe de builds sur App Store et Google Play ; intégration TestFlight avec soumission à la revue et notification des testeurs, step « Create App Store Release » (bitrise.io/blog/post/the-latest-updates-to-release-management, article de 2024).
- Groupes de testeurs externes sans compte Bitrise requis (docs.bitrise.io, changelog T3 2026, extrait).
- Insights : suivi des builds et tests, filtres de statut des steps (bitrise.io/changelog/new-step-status-filters-in-bitrise-insights/25713) ; API Insights publique en lecture seule, pensée aussi pour les agents IA (docs.bitrise.io/en/insights/changelog).
- Build Hub : infrastructure de build pour GitHub Actions (bitrise.io/changelog, extrait ; détail non trouvé). Build Cache pour Gradle, SPM et GitHub Actions (bitrise.io/changelog/activate-bitrise-build-cache-add-on-for-gradle-v2-7-3/24177 ; save-spm-cache-v1-3-0/24152).
- Remote Dev Environments (RDE) avec suivi d'usage par API, CLI et MCP (docs.bitrise.io, T3 2026).
- CodePush : mises à jour delta (docs.bitrise.io, changelog août, année non précisée dans l'extrait).
- Planification par cron (bitrise.io/changelog/introducing-cron-based-build-scheduling-on-bitrise/24185) ; Bitrise for Desktop v1.0.0 (bitrise.io/changelog/bitrise-for-desktop-v1-0-0/26060).
- CLI : guides pour login, configuration, gestion des builds, édition de bitrise.yml ; Bitrise CLI v3 (docs.bitrise.io, extrait).
- Tests : step Maestro v1.1.0 (bitrise.io/changelog/maestro-test-v1-1-0/26474).
- Support Flutter web (bitrise.io/changelog/flutter-web-projects-now-supported-on-bitrise/25982).
- ASO, mots-clés, notes d'app, analytics produit : non trouvé (hors périmètre).

## Onboarding
- Ajout d'un projet depuis le tableau de bord via un assistant : accès au dépôt, détection du type de projet, génération d'un bitrise.yml de base avec workflows adaptés, bouton Start build pour le premier build (docs.bitrise.io/en/bitrise-ci/getting-started/adding-a-new-project, extrait).
- Guides de démarrage par plateforme : Android, iOS, Flutter, Ionic/Cordova (docs.bitrise.io/en/bitrise-ci/getting-started/quick-start-guides/...) et applications de démo avec leur bitrise.yml (devcenter.bitrise.io/en/getting-started/bitrise-demo-apps.html).
- Avis : mise en route et interface jugées faciles (G2 : « easy setup » cité 22 fois, « ease of use » 28 fois, g2.com/compare) ; Capterra note toutefois une documentation parfois clairsemée (capterra.com/p/178004/Bitrise/reviews).
- Essai gratuit à durée limitée : non trouvé (le plan Hobby est permanent). Parcours d'inscription réel : non trouvé (je ne me suis pas inscrit).

## Prix et paliers (divergences)
- Structure : Hobby, Starter, Pro, Velocity et Enterprise ; plans à paliers de concurrence avec crédits consommés selon la machine (pricingsaas.com/companies/bitrise ; bitrise.io/plans-pricing, extrait). Page officielle non lue.
- Hobby : gratuit ; 300 crédits/mois, une app privée, 90 min de timeout selon gappsy.com/tools/bitrise-io ; concurrence : 5 builds selon gappsy contre 1 selon cicdcalculator.com/bitrise-pricing-mobile-ci (divergence). Pricingsaas rapporte un passage à 500 crédits/mois, un changement du 15 nov. 2026 (Hobby ouvert aux équipes, Pay-As-You-Go) et le décrit sur pricingsaas.com/companies/bitrise/diffs/2026W47 (tracker tiers, non confirmé par l'éditeur).
- Starter : 89 $/mois en annuel ou 99 $ en mensuel, 3 builds concurrents et 10 utilisateurs (toolradar.com/tools/bitrise/pricing, liste.csv). Pricingsaas signale en sept. 2026 (semaine 39, « packaging change ») 4 builds concurrents, utilisateurs illimités avec rôles, 3 apps privées au lieu de 2 (pricingsaas.com/companies/bitrise/diffs/2026W39 ; non confirmé par l'éditeur).
- Pro : environ 192 $/mois selon G2 (g2.com/products/bitrise-mobile-devops-platform/pricing), 200 à 218 $ selon gappsy ; 10 builds macOS concurrents selon une source.
- Velocity et Enterprise : sur devis (bitrise.io/velocity-plan, extrait ; zoftwarehub.com).
- Périmé : Capterra et Software Advice affichent encore 36 $ par utilisateur et par mois (capterra.com/p/178004/Bitrise/pricing/) ; ne pas retenir.
- Nombre de minutes ou crédits par palier payant : non trouvé de façon fiable. Coûts d'extension difficiles à estimer à l'avance (gappsy.com/tools/bitrise-io).
- Comparaison à 3 : Codemagic facture à la minute, Appcircle à prix fixe par concurrence (medium.com/mobile-devops-ci-cd-ct, article d'un concurrent).

## Intégrations et connecteurs
- Fournisseurs Git : GitHub, GitLab, Bitbucket, dont Bitbucket Data Center (discuss.bitrise.io, extrait).
- Stores : App Store Connect/TestFlight, Google Play, Firebase App Distribution via steps (bitrise.io/integrations/steps/category/deploy ; extrait).
- Notifications : catégorie de steps notification (Slack, e-mail, etc., liste exacte non lue).
- LaunchDarkly : intégration listée (launchdarkly.com/docs/integrations/bitrise).
- Maestro (tests), Jira et Bitbucket (Capterra, résumé).
- OIDC pour les clouds, MCP de RDE, skill « bitrise-ci » pour agents IA, Language Server (discuss.bitrise.io, extrait, début 2026).
- Fastlane, RevenueCat, Sentry : non vérifié.

## Ce que les utilisateurs louent (sources)
- G2 : 4,8/5 sur 236 avis (g2.com/products/bitrise-mobile-devops-platform/reviews, extrait ; autres pages entre 223 et 236) ; facilité d'usage, installation simple, intégrations, support réactif (G2, résumé IA).
- Capterra : 4,9 sur 71 avis (autre extrait : 58 à 71) ; interface et mise en route jugées bonnes, flux de build personnalisables, tableau de bord (capterra.com/p/178004/Bitrise/reviews).
- Plan gratuit jugé généreux par un avis GetApp ; Starter bien structuré pour petites équipes selon toolradar.com (liste.csv).
- Plus de notes et d'avis que Codemagic (13 avis) et Appcircle sur G2 (g2.com/compare/appcircle-vs-bitrise-mobile-devops-platform-vs-codemagic).

## Ce que les utilisateurs reprochent (sources)
- G2 : cher et problèmes de prix (4 avis chacun) ; fonctions réservées aux plans supérieurs (g2.com/compare/bitrise-vs-codemagic).
- Capterra : documentation clairsemée, minutes limitées sur la version gratuite, builds iOS lents (environ 40 minutes dans un avis) (capterra.com/p/178004/Bitrise/reviews) ; selon liste.csv aussi lenteurs, builds Ionic ou React Native bloqués par les limites de durée, absence de logs en temps réel.
- Coûts d'extension difficiles à anticiper (gappsy.com/tools/bitrise-io).
- Reddit : non trouvé.

## Stratégie SEO (types de pages, outils gratuits, pages programmatiques, blog, mots-clés)
- Pages de comparaison éditeur : bitrise.io/resources/compare/bitrise-vs-circle-ci (extrait), probablement une série ; liste complète non vue.
- Catalogue de steps indexable : une page par step et par catégorie (bitrise.io/integrations/steps/category/...) ; nature programmatique probable, non confirmée.
- Changelog public avec une page par annonce (bitrise.io/changelog/... avec ID numérique), roadmap publique (bitrise.io/roadmap), blog produit trimestriel (bitrise.io/blog/post/q3-2026-product-update).
- Docs très indexées (docs.bitrise.io, ancien devcenter.bitrise.io), guides par plateforme, forum discuss.bitrise.io.
- Pages de prix par plan (/plans-pricing, /pricing/teams, /velocity-plan) ; open source du Workflow Editor (bitrise.io/features/workflow-editor/open-source).
- Outils gratuits (calculateurs, générateurs) : non trouvé.
- Mots-clés visibles : bitrise pricing, bitrise vs codemagic, bitrise alternatives, mobile CI/CD (titres et comparatifs tiers).
- Écosystème tiers : G2, Capterra, Software Advice, StackShare, TrustRadius, SaaSHub, SpotSaaS.

## Changelog récent
- T3 2026 : guides CLI, RDE (suivi d'usage), Build Cache pour GitHub Actions, groupes de testeurs externes, API Insights publique (bitrise.io/blog/post/q3-2026-product-update ; docs.bitrise.io/en/insights/changelog, extraits).
- Sept. 2026 : changement de packaging selon pricingsaas (2026W39, non confirmé).
- Nov. 2026 : changement Hobby et Pay-As-You-Go selon pricingsaas (2026W47, non confirmé).
- Début 2026 : Language Server, support Ruby et Python, skill pour agents IA, OIDC (discuss.bitrise.io, dates exactes non vues).
- Détail de chaque entrée non lu.

## Ce qu'Appolyn peut copier, faire mieux, éviter
- Copier : changelog public à une page par annonce, roadmap publique, API en lecture seule et skill/MCP pour agents IA, plan gratuit permanent, pages « vs » comparatives.
- Faire mieux : Bitrise s'arrête au build et à la distribution ; Appolyn peut relier la sortie d'un build à la fiche store, aux captures et aux notes (sections launch, apps, reviews). Prix lisibles : pas de crédits opaques ni de paliers qui bougent sans annonce.
- Éviter : pricing à crédits difficile à prévoir, fonctions critiques réservées aux plans chers, tarifs obsolètes encore affichés sur des fiches tierces.
- Surveiller : Release Management (concurrence partielle sur la soumission aux stores), RDE et agents IA, ouverture du Hobby aux équipes.
- Concurrents cités : Codemagic, Appcircle, CircleCI, Xcode Cloud, EAS (G2 ; expo.dev).

## Sources
- https://bitrise.io/plans-pricing
- https://www.bitrise.io/pricing/teams
- https://bitrise.io/velocity-plan
- https://www.g2.com/products/bitrise-mobile-devops-platform/pricing
- https://www.g2.com/products/bitrise-mobile-devops-platform/reviews
- https://www.g2.com/compare/bitrise-vs-codemagic
- https://www.g2.com/compare/appcircle-vs-bitrise-mobile-devops-platform-vs-codemagic
- https://www.capterra.com/p/178004/Bitrise/reviews/
- https://www.capterra.com/p/178004/Bitrise/pricing/
- https://www.softwareadvice.com/continuous-integration/bitrise-profile/reviews
- https://pricingsaas.com/companies/bitrise
- https://pricingsaas.com/companies/bitrise/diffs/2026W39
- https://pricingsaas.com/companies/bitrise/diffs/2026W47
- https://cicdcalculator.com/bitrise-pricing-mobile-ci
- https://toolradar.com/tools/bitrise/pricing
- https://gappsy.com/tools/bitrise-io/
- https://zoftwarehub.com/en-ae/products/bitrise/pricing
- https://medium.com/mobile-devops-ci-cd-ct/credit-based-pricing-vs-fixed-pricing-for-mobile-ci-cd-platforms-appcircle-bitrise-codemagic-11a242d54276
- https://docs.bitrise.io/en/insights/changelog
- https://bitrise.io/blog/post/q3-2026-product-update
- https://bitrise.io/changelog
- https://bitrise.io/roadmap
- https://bitrise.io/blog/post/the-latest-updates-to-release-management
- https://bitrise.io/integrations/steps
- https://docs.bitrise.io/en/bitrise-ci/getting-started/getting-started
- https://docs.bitrise.io/en/bitrise-ci/getting-started/adding-a-new-project
- https://bitrise.io/resources/compare/bitrise-vs-circle-ci
- https://launchdarkly.com/docs/integrations/bitrise
- https://www.cbinsights.com/company/bitrise/financials
- https://dealroom.co/companies/bitrise/
- https://venturebeat.com/2021/11/23/bitrise-hooks-60m-as-mobile-app-development-skyrockets
- https://tech.eu/2021/11/23/hungarian-founded-y-combinator-grad-bitrise-raises-60-million
- https://www.insightpartners.com/ideas/bitrise-raises-60m-series-c-to-build-mobile-devops-foundation-for-companies-inevitable-mobile-future/
- https://expo.dev/blog/best-ci-cd-for-mobile-apps
