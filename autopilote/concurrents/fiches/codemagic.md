# Codemagic (codemagic.io) — fiche du 2026-12-01

Méthode : WebFetch sur codemagic.io/pricing : ENOTFOUND (domaine non résolu dans la session, un seul essai, je n'ai pas insisté ; codemagic.io doit être autorisé dans les paramètres réseau pour aller plus loin ; docs.codemagic.io non fetché, indiqué inaccessible dans liste.csv). Aucune page éditeur n'a été lue en entier. Tout vient d'extraits de WebSearch (6 requêtes : prix, avis G2/Capterra, changelog, onboarding et publication, société et financement, comparatif avec Bitrise), y compris pour codemagic.io, docs.codemagic.io et blog.codemagic.io, donc déclaratifs et favorables. Tiers lus par extrait : G2, Capterra (sous le nom Nevercode), Software Advice, cicdcalculator, toolradar, GitHub Marketplace, CB Insights, Very Good Ventures, Expo, StackShare, Spotsaas. Reddit : aucun fil trouvé. Product Hunt : une page « nevercode/launches » existe (producthunt.com/products/nevercode/launches), non lue. Point de départ : ligne Codemagic de liste.csv.

## Positionnement
- CI/CD pour apps mobiles : build, test, signature et publication, historiquement pour Flutter, étendu à React Native, Ionic, Unity, natif iOS et Android, KMM (codemagic.io et docs.codemagic.io, extraits ; page éditeur, auto-déclaratif).
- Cible : développeurs Flutter et cross-platform, des indés aux équipes (liste.csv). Expo le décrit comme un bon choix pour Flutter ayant commencé comme CI/CD Flutter (expo.dev/blog/best-ci-cd-for-mobile-apps ; source concurrente). Spotsaas : « streamlined Flutter and cross-platform » (spotsaas.com/compare/codemagic-vs-bitrise).
- Origine : produit de Nevercode, société née d'un hackathon en 2012 ; Codemagic lancé à Flutter Live en décembre 2018 selon la page éditeur codemagic.io/about-us ; CB Insights indique une fondation en 2017 (divergence mineure). Partenariat avec Google pour le triage de tickets dans plusieurs dépôts Flutter (codemagic.io/about-us).
- Siège : Tartu (Estonie) selon une source ; Poole (Royaume-Uni) selon une autre (divergence, peut-être entité UK).
- Dirigeant : Martin Remmelgas, CEO selon Very Good Ventures (verygood.ventures) ; Crunchbase cite Martin Jeret pour Nevercode (divergence, non tranchée). Fondateurs : non confirmés.
- Financement : 1,5 M$ en 3 tours, dernier tour seed en janvier 2019, dont Venrex (cbinsights.com/company/codemagic/financials ; tiers non vérifié).
- Revenu : inconnu, aucun chiffre trouvé ; source_revenu non trouvé.
- Rapport avec Appolyn : concerne la section launch (build et publication vers les stores) ; pas d'ASO ni d'avis. Complément plutôt que rival, mais proche de la cible Flutter.

## Fonctionnalités page par page
Pages vues par extrait uniquement.
- Flutter workflow editor : éditeur visuel plus simple mais moins flexible, à côté de codemagic.yaml qui donne le contrôle complet (docs.codemagic.io/yaml-quick-start/building-a-flutter-app/).
- codemagic.yaml : bloc publishing pour Google Play (credentials, track, in_app_update_priority) et App Store Connect (clé API via integrations) (docs.codemagic.io/yaml-publishing/app-store-connect/).
- Parcours de publication : build signé, distribution interne (TestFlight, Google Play internal), puis workflows séparés de mise en production (docs.codemagic.io/yaml-quick-start/first-signed-build/).
- Signature : gestion de la signature iOS via CLI Codemagic (keychain, app-store-connect, xcode-project) (guide tiers japonais, issoh.co.jp/md/tech/5594).
- Codemagic CLI tools : versioning du numéro de build avec contrôle de la recherche (What's New, juin 2026, extrait).
- App Preview : CLI Dart générant des QR codes par pull request pour Android, iOS et macOS (pub.dev/packages/codemagic_app_preview, v0.2.2).
- Tableaux de bord de build partageables hors Codemagic (What's New, octobre 2026).
- Machines : macOS M2 par défaut, macOS M4, Linux X2 et Windows (docs.codemagic.io/billing/pricing). Xcode 27.2 par défaut depuis le 29 nov. 2026 (codemagic.io/whats-new, extrait).
- Mises à jour de code Flutter : intégration Shorebird (docs.shorebird.dev/code-push/ci/codemagic/) ; la page comparative éditeur cite aussi CodePush pour React Native (codemagic.io/codemagic-vs-bitrise).
- Guide de migration depuis Bitrise et depuis App Center (docs.codemagic.io/yaml-quick-start/migrating-from-bitrise).
- ASO, mots-clés, analytics produit : non trouvé (hors périmètre).

## Onboarding
- Deux voies : éditeur de workflow Flutter pour débuter, ou codemagic.yaml (docs.codemagic.io/yaml-quick-start/building-a-flutter-app/).
- App Store Connect : clé API dédiée (Issuer ID, Key ID, fichier .p8, permission App Manager) ; Google Play : clé JSON de compte de service et au moins une piste interne déjà créée (docs.codemagic.io/yaml-publishing/app-store-connect/, extrait).
- Guide communautaire complet Flutter de bout en bout (freecodecamp.org/news/build-a-complete-flutter-ci-cd-pipeline-with-codemagic/).
- Gratuit : 500 minutes macOS M2 par mois sur compte personnel, sans carte obligatoire : non trouvé. Parcours d'inscription réel : non trouvé (je ne me suis pas inscrit).
- Avis : Capterra donne facilité d'usage 4,6 (capterra.com/p/152573/Nevercode/reviews). Reproches de documentation insuffisante pour débutants (GetApp, liste.csv).

## Prix et paliers (divergences)
- Gratuit : 500 minutes macOS M2 par mois, compte personnel, remise à zéro le 1er du mois, un build en parallèle ; ne s'applique pas aux équipes (docs.codemagic.io/billing/pricing, extrait).
- Pay-as-you-go : macOS M2 0,095 $/min, macOS M4 0,114 $/min, Linux X2 et Windows 0,045 $/min (docs.codemagic.io/billing/pricing.md ; liste.csv). Slot de concurrence supplémentaire 49 $/mois en pay-as-you-go (liste.csv).
- Plan annuel fixe : 3 990 $/an pour M2 avec minutes illimitées et 3 concurrences, soit environ 332,50 $/mois ; point d'équilibre cité vers 3 500 minutes M2/mois (cicdcalculator.com/codemagic-pricing ; tiers, non confirmé par la page officielle non lue).
- Divergences : GitHub Marketplace affiche 0,038 $/min (ancien palier, github.com/marketplace/codemagic-ci-cd) ; Capterra affiche un prix de départ de 0,04 $ ; certains agrégateurs listent M1 ou M4 à d'autres tarifs.
- Nouvelle tarification annoncée : blog.codemagic.io/new-pricing (titre vu, contenu non lu).
- La page codemagic.io/pricing mentionne M2 comme configuration par défaut (extrait). Tarif Enterprise ou self-hosted : non trouvé.
- Comparaison éditeur : 150 minutes gratuites chez Bitrise contre 500 chez Codemagic (codemagic.io/codemagic-vs-bitrise ; source partiale et ancienne, Bitrise ayant changé depuis).

## Intégrations et connecteurs
- Git : GitHub, GitLab, Bitbucket (blog.codemagic.io/tags/gitlab, extrait ; autres hébergeurs non vérifiés).
- Stores : App Store Connect, TestFlight, Google Play (docs.codemagic.io).
- Shorebird (code push Flutter) ; un guide signale que le token CI Shorebird obtenu avec `shorebird login:ci` cesse de fonctionner après septembre 2026 (issoh.co.jp, tiers) : vérifier.
- Firebase, Slack, e-mail : listés comme notifications ou distribution dans les docs, non vérifiés dans les extraits.
- Documentation avec llms.txt (docs.codemagic.io/llms.txt) et pages .md.
- RevenueCat, Sentry, Fastlane : non vérifié.

## Ce que les utilisateurs louent (sources)
- Capterra (sous le nom Nevercode) : 4,7 sur 125 avis, 98 % de notes au-dessus de 4 (capterra.com/p/152573/Nevercode/reviews ; liste.csv donne 124 avis, divergence mineure).
- G2 : 4,4 sur 13 avis (g2.com/products/codemagic/reviews) ; G2 compare 8,3/10 sur 5 avis dans un autre extrait (échantillon très petit).
- Avis Capterra : prix jugé bon par un utilisateur, un autre sans plainte (extrait).
- Points forts relevés par liste.csv : machines M2 par défaut, 500 minutes gratuites, adapté Flutter.
- Écosystème Flutter : podcast et article Very Good Ventures (verygood.ventures/blog/inside-codemagics-rise-flutter-community-and-the-future-of-developer-tools).

## Ce que les utilisateurs reprochent (sources)
- G2 : prix jugé élevé ; impossible d'obtenir les notes de version après un build iOS (g2.com/products/codemagic/reviews, extrait) ; difficulté à garder éditeur de workflow et YAML synchronisés (liste.csv).
- GetApp : machines Mac chères dans certains pays, documentation insuffisante pour débutants, logs peu lisibles (liste.csv).
- Software Advice : pas de moyen simple de joindre le support ou de demander une fonction, renvoi vers Slack (softwareadvice.com/app-development/codemagic-profile/reviews).
- Tableau comparatif d'Appcircle (vendeur concurrent) marque Codemagic « Limited » pour les intégrations mobiles (dev.to/appcircle/best-cicd-tools-for-mobile-2216) : biais vendeur.
- Reddit : non trouvé. Échantillon d'avis petit.

## Stratégie SEO (types de pages, outils gratuits, pages programmatiques, blog, mots-clés)
- Pages de comparaison propres : codemagic.io/codemagic-vs-bitrise et /codemagic-vs-github-actions ; version blog « Codemagic vs Bitrise: In depth comparison » (blog.codemagic.io/codemagic-vs-bitrise/).
- Page de migration depuis Bitrise et App Center dans la doc (capture de requêtes « migrate from Bitrise »).
- Blog séparé blog.codemagic.io avec tags (product-updates, gitlab, desktop, workflow, driver-tests), nombreux tutoriels Flutter et React Native.
- Page « What's New » mensuelle (codemagic.io/whats-new).
- Docs avec .md et llms.txt (docs.codemagic.io/llms.txt).
- Page de prix avec calculateur (liste.csv). Outils gratuits SEO au sens grand public : non trouvé ; le package open source App Preview sert de lead magnet.
- Pages programmatiques : non trouvé.
- Mots-clés visibles : codemagic pricing, codemagic vs bitrise, flutter ci cd, flutter codemagic yaml, migrating from bitrise.
- Contenu tiers abondant : freeCodeCamp, DEV Community, StackShare, G2 comparatifs.

## Changelog récent
- Nov. 2026 : liste blanche de domaines pour destinataires d'e-mails externes ; Xcode 27.2 par défaut le 29 novembre (codemagic.io/whats-new, extrait).
- Oct. 2026 : vérification obligatoire des nouveaux destinataires externes ; tableaux de bord de build partageables (activables par les propriétaires d'équipe).
- Août 2026 : Xcode 26.6 par défaut à partir du 6 septembre ; champ de recherche d'apps pour les comptes à nombreuses apps.
- Juin 2026 : contrôle du comportement de recherche du numéro de build dans les CLI tools.
- Septembre 2026 et juillet 2026 : non trouvé.

## Ce qu'Appolyn peut copier, faire mieux, éviter
- Copier : page « What's New » mensuelle et datée ; page de migration depuis un concurrent ; pages « X vs Y » en deux formats (landing et blog) ; paquet open source (App Preview) comme aimant ; docs en .md et llms.txt ; palier gratuit exprimé en unité concrète (500 minutes).
- Faire mieux : Codemagic ne couvre ni la fiche store, ni les captures, ni les avis ; Appolyn peut relier un build publié à ces éléments. Documentation et support plus accessibles aux débutants (reproches GetApp et Software Advice). Un support par canal clair plutôt que renvoi vers Slack.
- Éviter : double mode éditeur visuel et YAML qui se désynchronisent ; tarification à la minute selon la machine, difficile à prévoir ; prix hors États-Unis jugés élevés.
- Surveiller : Shorebird et mises à jour de code, pages de comparaison avec Bitrise, nouveaux plans sur blog.codemagic.io/new-pricing.
- Concurrents cités : Bitrise, Appcircle, GitHub Actions, CircleCI, Semaphore (G2).

## Sources
- https://codemagic.io/pricing
- https://docs.codemagic.io/billing/pricing/
- https://docs.codemagic.io/billing/pricing.md
- https://blog.codemagic.io/new-pricing
- https://codemagic.io/whats-new
- https://codemagic.io/about-us
- https://codemagic.io/codemagic-vs-bitrise
- https://blog.codemagic.io/codemagic-vs-bitrise/
- https://blog.codemagic.io/tags/product-updates/
- https://docs.codemagic.io/llms.txt
- https://docs.codemagic.io/yaml-quick-start/building-a-flutter-app/
- https://docs.codemagic.io/yaml-quick-start/first-signed-build/
- https://docs.codemagic.io/yaml-publishing/app-store-connect/
- https://docs.codemagic.io/yaml-quick-start/migrating-from-bitrise
- https://docs.shorebird.dev/code-push/ci/codemagic/
- https://pub.dev/packages/codemagic_app_preview
- https://www.g2.com/products/codemagic/reviews
- https://www.g2.com/products/codemagic/pricing
- https://www.g2.com/compare/bitrise-vs-codemagic
- https://www.capterra.com/p/152573/Nevercode/reviews/
- https://www.capterra.com/p/152573/Nevercode/pricing/
- https://www.softwareadvice.com/app-development/codemagic-profile/reviews/
- https://www.getapp.co.uk/software/2056900/codemagic
- https://www.producthunt.com/products/nevercode/launches
- https://cicdcalculator.com/codemagic-pricing
- https://toolradar.com/tools/codemagic/pricing
- https://www.github.com/marketplace/codemagic-ci-cd
- https://www.cbinsights.com/company/codemagic/financials
- https://www.crunchbase.com/organization/nevercode
- https://verygood.ventures/blog/inside-codemagics-rise-flutter-community-and-the-future-of-developer-tools.md
- https://expo.dev/blog/best-ci-cd-for-mobile-apps
- https://dev.to/appcircle/best-cicd-tools-for-mobile-2216
- https://www.spotsaas.com/compare/codemagic-vs-bitrise
- https://www.freecodecamp.org/news/build-a-complete-flutter-ci-cd-pipeline-with-codemagic/
- https://www.issoh.co.jp/md/tech/5594
