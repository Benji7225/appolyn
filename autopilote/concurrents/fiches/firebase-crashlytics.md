# Firebase Crashlytics (firebase.google.com) — fiche du 2026-12-05

Méthode : WebFetch sur firebase.google.com/pricing : ENOTFOUND (domaine non résolu dans la session, un seul essai, firebase.google.com doit être autorisé dans les paramètres réseau pour aller plus loin). Aucune page éditeur lue en entier ; tout vient d'extraits de WebSearch (9 requêtes : prix et plans Firebase, avis G2 et Capterra, notes de version SDK, annonces I/O 2026, fonctionnalités et export BigQuery, comparatifs Sentry, démarrage SDK, quotas Analytics et App Distribution, Crashlytics web), y compris pour les URL firebase.google.com et firebase.blog, donc déclaratives. Tiers lus par extrait : G2, Capterra, sentry.io, uxcam.com. Firebase Analytics, Cloud Messaging (FCM) et App Distribution sont traités en contexte, pas en profondeur. Aucune inscription faite. Reddit : une requête, aucun fil trouvé. Pas de fichier liste.csv relu pour cette fiche.

## Positionnement
- Outil gratuit de rapport de plantages (crash reporting) en temps réel pour apps mobiles, intégré à la plateforme Firebase de Google ; il regroupe les événements similaires en « issues » classées par fréquence (firebase.google.com/docs/crashlytics, extrait).
- Plateformes : Android, Apple (iOS), Unity, Flutter (via Pub) ; support Web en préversion publique depuis novembre 2026 (firebase.google.com/support/release-notes, extrait ; firebase.google.com/docs/crashlytics/web/get-started, extrait).
- Cible : développeurs mobiles de toute taille, de l'indé à l'entreprise, déjà dans l'écosystème Google/Firebase. Gratuit sur tous les plans, donc aucune barrière d'entrée (firebase.google.com/docs/projects/billing/firebase-pricing-plans, extrait).
- Éditeur : Google (la marque Firebase). Société cotée mère Alphabet ; chiffres propres à Firebase ou à Crashlytics : non trouvé.
- Rapport avec Appolyn : adjacent (sections analytics, health, notifications avec FCM, launch avec App Distribution). Crashlytics sert à diagnostiquer les plantages d'une app déjà lancée ; il ne touche ni aux stores ni à l'ASO, et c'est un concurrent à l'attention d'un indé parce qu'il est gratuit et déjà installé dans la majorité des projets Firebase (affirmation de contexte, part de marché : non trouvé).
- Concurrents cités par les tiers : Sentry, Instabug, Embrace, Bugsee, ACRA, Rollbar (g2.com/compare/..., extraits).

## Chiffres publics
- Revenu de Firebase, de Crashlytics ou nombre d'utilisateurs : non trouvé (recherche sur les annonces I/O 2026 et Cloud Next 2026 sans chiffre).
- G2 « Google Firebase Crashlytics » : 4,4 sur 5 pour 32 avis (autre extrait : 4,3 pour 30 avis, selon la page en cache) ; fiche G2 séparée « Crashlytics » : 4,5 sur 5 pour 68 avis (g2.com/products/google-firebase-crashlytics/reviews, g2.com/compare/crashlytics-vs-firebase, extraits).
- Capterra : 4,9 sur 5 pour 14 avis, facilité d'usage 4,6 (capterra.com/p/213147/Crashlytics, extrait).
- Revenu estimé : inconnu (produit gratuit, aucune source).

## Fonctionnalités page par page
Pages vues par extrait uniquement, aucune console réelle consultée.
- Issues : regroupement automatique des événements par un moteur d'analyse ; plus un issue reçoit d'événements, plus il monte dans le tableau (firebase.google.com/docs/crashlytics, extrait).
- Fil d'Ariane (breadcrumbs) : actions de l'utilisateur avant le plantage, avec les paramètres des événements, affichées dans la trace de pile (firebase.google.com/docs/crashlytics, extrait).
- Alertes : « velocity alerts » (priorité haute, quand un issue dépasse un seuil), régression et nouvel issue en priorité basse ; réception par Slack, PagerDuty, Jira ou email selon un billet de blog de 2020 (firebase.googleblog.com/2020/07/top-five-reasons-to-use-crashlytics.html, extrait ; configuration actuelle : non vérifiée). Les versions minimales de SDK pour les velocity alerts diffèrent entre Android et iOS (firebase.google.com/docs/crashlytics/troubleshooting, extrait).
- Filtre par piste Google Play : intégration pour filtrer les rapports Android par track (firebase.google.com/docs/crashlytics, extrait).
- Export BigQuery : table batch rafraîchie une fois par jour, export en streaming temps réel en option ; facturation BigQuery (stockage et requêtes) ; non pris en charge pour le Web (firebase.google.com/docs/crashlytics/bigquery-export, extrait). Tableaux de bord personnalisés à partir des données exportées (firebase.google.com/docs/crashlytics/bigquery-custom-dashboards, extrait).
- Journalisation personnalisée limitée à 64 ko (firebase.google.com/docs/projects/billing/firebase-pricing-plans, extrait).
- Surveillance de la stabilité des dernières versions (Release monitoring) : page existante (firebase.google.com/docs/release/release-monitoring, extrait ; contenu non lu).
- Contexte : Analytics, App Distribution, FCM, A/B Testing, App Check, In-App Messaging et Performance Monitoring sont tous listés comme produits sans coût (firebase.google.com/pricing, extrait).
- Détail des écrans de la console (filtres, tri, stabilité par version) : non trouvé.

## SDK mobile
- iOS : installation par Swift Package Manager (File > Add Packages, dépôt du SDK Apple Firebase, bibliothèque Crashlytics) ; ajout d'une phase de build « Run Script » pour envoyer les dSYM ; plantage de test forcé pour envoyer le premier rapport (firebase.google.com/docs/crashlytics/ios/get-started, extrait).
- Android : plugin Gradle Crashlytics au niveau projet ; le guide NDK cite Android Gradle plugin 8.1.0 et plugin Google services 4.4.1 ; version 2.9.9 du plugin pour les projets sur d'anciennes versions de Gradle (firebase.google.com/docs/crashlytics/android/get-started-ndk, extrait). Page de démarrage Android standard : non relue.
- Unity : import du paquet SDK ; sur Apple, le plugin d'éditeur configure l'envoi des symboles ; Android IL2CPP demande une commande Firebase CLI crashlytics:symbols:upload ; le SDK Unity 8.6.1 et suivants inclut le rapport NDK (firebase.google.com/docs/crashlytics/unity/get-started, extrait).
- Flutter : ajout par Pub ; historique des versions renvoyé vers le CHANGELOG FlutterFire sur GitHub (firebase.google.com/docs/crashlytics/troubleshooting, extrait). Étapes détaillées : non trouvé.
- Web : SDK JavaScript en préversion publique, fonctions recordError et flush (firebase.google.com/docs/reference/js/crashlytics, extrait).
- Qualité réelle d'intégration (poids du SDK, impact démarrage, bugs) : non trouvé.

## Onboarding
- Pas d'essai ni de plan à choisir : projet Firebase gratuit (plan Spark), ajout du SDK, collecte automatique des rapports ensuite (firebase.google.com/docs/crashlytics/ios/get-started, extrait).
- Capterra : un reviewer juge l'installation très facile et la documentation claire (capterra.com/p/213147/Crashlytics/reviews, extrait).
- Pas de carte bancaire requise pour Spark : non vérifié directement ; la source dit seulement que Spark suffit en production pour les produits sans coût.
- Durée réelle de mise en route et parcours de création de compte : non trouvé (je ne me suis pas inscrit).

## Prix et paliers (divergences)
- Crashlytics est sans coût sur les deux plans : Spark (sans coût) et Blaze (paiement à l'usage) ; Blaze n'ajoute ni fonctionnalité ni quota à Crashlytics (firebase.google.com/docs/projects/billing/firebase-pricing-plans, extrait).
- Analytics, App Distribution, FCM, A/B Testing, App Check, In-App Messaging, Performance Monitoring : listés « no-cost » ; quotas appliqués par projet, usage sans coût de Blaze calculé par jour (firebase.google.com/pricing, extrait). Valeurs chiffrées des quotas (événements, utilisateurs, testeurs) : non trouvé.
- Coûts annexes : BigQuery pour l'export de données Crashlytics (stockage et requêtes) (firebase.google.com/docs/crashlytics/bigquery-export, extrait).
- Web non applicable dans le tableau de prix actuel, alors que la préversion web est annoncée en novembre 2026 (extraits ci-dessus) : divergence de datation, pas de tarif web trouvé.
- Divergence de datation des annonces : notes de version du 12 novembre 2026 contre billet de blog du 19 novembre 2026 pour Crashlytics Web (extraits ci-dessus).
- Conclusion : gratuit sans limite de volume connue ; aucune divergence de prix entre sources, seulement des quotas non lus.

## Intégrations et connecteurs
- Google Play (filtre par track), BigQuery (export batch et streaming), Slack / PagerDuty / Jira / email pour les alertes (sources et réserves ci-dessus).
- Écosystème Firebase : Analytics, FCM, App Distribution, Performance Monitoring, A/B Testing ; vérifié seulement par la liste des produits sans coût.
- Intégrations tierces actuelles (Jira, Slack) : non vérifiées dans les pages de configuration ; autres connecteurs : non trouvé.

## Ce que les utilisateurs louent (sources)
- Crashlytics 4,9 sur 5 sur Capterra pour 14 avis : lisibilité, simplicité, gratuité, installation facile (capterra.com/p/213147/Crashlytics/reviews, extrait).
- G2 : intégration à l'écosystème Firebase qui renforce les fonctions (g2.com/products/google-firebase-crashlytics/reviews, résumé en extrait).
- UXCam (concurrent à intérêt commercial) reconnaît l'intérêt de Crashlytics pour les équipes qui veulent une intégration étroite avec Firebase et le support de Google (uxcam.com/blog/sentry-vs-crashlytics, extrait).

## Ce que les utilisateurs reprochent (sources)
- Écosystème Firebase difficile à parcourir : certains utilisateurs trouvent les nombreuses fonctions et la documentation difficiles à naviguer (g2.com/products/google-firebase-crashlytics/reviews, résumé en extrait).
- G2 sur Firebase en général (pas seulement Crashlytics) : coût et prix cités comme inconvénients, signal faible pour ce produit (g2.com, extrait).
- Sentry affirme que Crashlytics ne donne que des traces de pile limitées et manque de captures d'écran et de suspect commits (sentry.io/from/crashlytics, sentry.io/resources/sentry-vs-crashlytics-mobile-developers-guide, extraits) : source concurrente, biaisée.
- Échantillons faibles : 14 à 32 avis par fiche ; Reddit et Trustpilot : non trouvé.

## Stratégie SEO (types de pages, outils gratuits, pages programmatiques, blog, mots-clés)
- Documentation très indexée sur firebase.google.com/docs/crashlytics (démarrage par plateforme : ios, android, unity, web ; troubleshooting par plateforme ; export BigQuery), avec versions .md.txt exposées et llms.txt pour le SDK JS (extraits WebSearch).
- Localisation : les pages existent en de, es-419, ja, ru, id, hi, pt-BR et d'autres langues via le paramètre hl (extraits) ; miroir firebase.google.cn.
- Blog officiel firebase.blog (annonces I/O 2026 du 19 mai 2026, Cloud Next 2026) et ancien firebase.googleblog.com (billet « top five reasons to use crashlytics », juillet 2020) (extraits).
- Pages de notes de version publiques par plateforme (firebase.google.com/support/release-notes/android et /releases) (extraits).
- Pages de prix éditeur : firebase.google.com/pricing et /docs/projects/billing/firebase-pricing-plans (extraits).
- Concurrents qui captent la requête de comparaison : sentry.io/from/crashlytics (page dédiée à la migration), sentry.io guide Sentry vs Crashlytics, uxcam.com, pages de comparaison G2 (extraits).
- Mots-clés visibles par les résultats : « firebase crashlytics », « crashlytics vs sentry », « firebase pricing », « crashlytics get started ». Pas de données Semrush ou Ahrefs.
- Outils gratuits, pages programmatiques au sens strict : non trouvé.

## Changelog récent
- 12 nov. 2026 : Crashlytics pour les apps web en préversion ; blog du 19 nov. 2026 : préversion publique (extraits ; divergence de date notée plus haut).
- Nov. 2026 : mise à jour des SDK Android dont Crashlytics et Crashlytics NDK (extrait) ; SDK Flutter 5.2.0 du 16 nov. 2026 et SDK Apple 13.2.0 sans détail Crashlytics (extrait).
- Juil. 2026 (mise à jour BoM Android) : Crashlytics 20.1.0 marque les événements fatals avec des déclencheurs OOM et Anomaly sur API 37 et plus (extrait). Crashlytics 21.0.1 et NDK 21.0.1 : correctif d'une fuite de descripteur de fichier à la lecture de la trace native (extrait, date non vue).
- I/O 2026 (19 mai 2026) : accent sur l'IA (Firebase AI Logic en disponibilité générale) ; rien de spécifique sur FCM, App Distribution, Analytics ou Crashlytics dans les extraits (firebase.blog/posts/2026/05/google-io-2026-announcements).

## Ce qu'Appolyn peut copier, faire mieux, éviter
- Copier : documentation par plateforme avec pages de démarrage courtes et test de première réussite (plantage de test forcé) ; notes de version publiques par SDK ; pages multilingues ; produit gratuit qui attire l'adoption.
- Faire mieux : lier la santé de l'app (plantages) à la fiche store, aux avis et aux notes de version dans un seul tableau de bord pour indé, là où Firebase éclate les besoins entre plusieurs produits ; documentation moins dispersée que celle reprochée sur G2.
- Éviter : dépendre d'un SDK propre pour les plantages sans valeur supplémentaire face à un outil gratuit ; se positionner face à Google sur le prix. L'angle de différenciation doit être l'après-lancement orienté stores (ASO, avis, paywalls), pas la télémétrie brute.
- Pertinence pour un indé : élevée en tant que standard de fait gratuit ; Appolyn devrait s'intégrer (import de données Crashlytics via BigQuery, Google Play) plutôt que concurrencer.
- Surveiller : extension Web de Crashlytics (préversion), export BigQuery, intégration IA de Firebase (I/O 2026).
- Concurrents cités : Sentry, Instabug, Embrace, Bugsee, ACRA, Rollbar (G2, extraits).

## Sources
- https://firebase.google.com/pricing
- https://firebase.google.com/pricing.md.txt
- https://firebase.google.com/docs/projects/billing/firebase-pricing-plans
- https://firebase.google.com/docs/crashlytics/
- https://firebase.google.com/docs/crashlytics/troubleshooting
- https://firebase.google.com/docs/crashlytics/bigquery-export.md.txt
- https://firebase.google.com/docs/crashlytics/bigquery-custom-dashboards.md.txt
- https://firebase.google.com/docs/crashlytics/export-data-to-cloud
- https://firebase.google.com/docs/crashlytics/ios/get-started
- https://firebase.google.com/docs/crashlytics/android/get-started-ndk.md.txt
- https://firebase.google.com/docs/crashlytics/unity/get-started
- https://firebase.google.com/docs/crashlytics/web/get-started.md.txt
- https://firebase.google.com/docs/reference/js/crashlytics
- https://firebase.google.com/docs/release/release-monitoring
- https://firebase.google.com/support/release-notes/android
- https://firebase.google.com/support/releases
- https://firebase.googleblog.com/2020/07/top-five-reasons-to-use-crashlytics.html
- https://firebase.blog/posts/2026/05/google-io-2026-announcements
- https://firebase.blog/posts/2026/04/Cloud-Next-2026-announcements
- https://www.g2.com/products/google-firebase-crashlytics/reviews_and_filters
- https://www.g2.com/compare/crashlytics-vs-firebase
- https://www.g2.com/compare/google-firebase-crashlytics-vs-sentry
- https://www.capterra.com/p/213147/Crashlytics/reviews/
- https://sentry.io/from/crashlytics
- https://sentry.io/resources/sentry-vs-crashlytics-mobile-developers-guide
- https://uxcam.com/blog/sentry-vs-crashlytics
