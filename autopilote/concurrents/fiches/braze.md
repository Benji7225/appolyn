# Braze (braze.com) — fiche du 2026-12-04

Méthode : WebFetch sur www.braze.com/pricing : ENOTFOUND (domaine non résolu dans la session, un seul essai, www.braze.com doit être autorisé dans les paramètres réseau pour aller plus loin). Aucune page éditeur lue en entier ; tout vient d'extraits de WebSearch (8 requêtes : résultats financiers FY26 et FY25, prix, avis G2, SDK et docs, glossaire et blog), y compris pour les URL braze.com et s203.q4cdn.com, donc déclaratives. Tiers lus par extrait : G2, AWS Marketplace, Vendr, Spendflo, subscribed.fyi, Vertice, withorb.com, last10k.com, stocktitan.net. Point de départ : ligne Braze de liste.csv (les chiffres de cette ligne sont recoupés plus bas quand une requête les a confirmés). Aucune inscription faite. Reddit et Capterra : non relus dans cette session, reprise de liste.csv uniquement.

## Positionnement
- Plateforme d'engagement client cross-canal : push mobile, in-app, email, SMS, WhatsApp, cartes de contenu, parcours Canvas (liste.csv ; docs braze.com, extraits).
- Cible : marques B2C mid-market et entreprise, mobile-first, pas les développeurs indés (liste.csv). Un guide de prix tiers note que la tarification vise les entreprises et convient mal aux petites sociétés et startups (extrait WebSearch, sources de prix cités plus bas).
- Société cotée au Nasdaq sous BRZE (liste.csv ; communiqué de résultats sur s203.q4cdn.com). Date d'introduction en bourse et effectif : non trouvé.
- Clients : 2 609 au 31 janv. 2026, contre 2 296 un an plus tôt et 2 044 au 31 janv. 2024 ; 333 clients à plus de 500 000 $ d'ARR en janv. 2026, contre 247 en janv. 2025 et 202 en janv. 2024 (extraits des communiqués de résultats FY26 et FY25, s203.q4cdn.com).
- Rapport avec Appolyn : adjacent (sections notifications, onboarding, clients de liste.csv). Braze sert à engager les utilisateurs d'une app déjà lancée, il ne touche ni aux stores ni à l'ASO, et n'est pas accessible à un indé.

## Chiffres publics (résultats financiers)
- FY2026 (clos le 31 janv. 2026, annoncé le 24 mars 2026) : revenu 738,2 M$, +24,4 % sur 593,4 M$ ; abonnements 701,8 M$, services professionnels et autres 36,4 M$ (extrait WebSearch du communiqué s203.q4cdn.com ; split recoupé avec last10k.com/sec-filings/brze/0001676238-26-000011.htm).
- Q4 FY26 : 205,2 M$, +27,9 % (même extrait ; un autre résumé parle de +28 %).
- FY2025 (clos le 31 janv. 2025) : 593,4 M$, +25,8 % sur 471,8 M$ en FY2024 ; abonnements 570,3 M$ (communiqué FY25, businesswire.com et s203.q4cdn.com, extrait).
- Trésorerie et profit FY26 : flux de trésorerie libre 58 M$, résultat opérationnel non-GAAP 28 M$, perte opérationnelle GAAP 144,8 M$ dont 144,9 M$ de rémunération en actions (extrait, même communiqué).
- Prévision FY2027 : revenu de 884,0 à 889,0 M$ (extrait, même communiqué).
- Les autres années antérieures à FY2024 : non trouvé dans cette session.

## Fonctionnalités page par page
Pages vues par extrait uniquement, aucune interface réelle consultée.
- Canvas : outil de parcours multi-étapes. Canvas Flow, version la plus récente à sa sortie en juillet 2022, apporte composants légers, propriétés d'entrée persistantes et édition après lancement (braze.com/docs/releases/2022/7_26_22, extrait).
- Canal push : envoi via APNs pour iOS et FCM pour Android ; push web aussi (braze.com/resources/articles/the-technical-side-of-push-notifications, extrait).
- In-app et cartes de contenu : le SDK Web affiche des messages in-app, du push et des Content Cards ; les in-app web ne s'affichent automatiquement qu'après un appel de méthode explicite à l'initialisation ; écouteur d'événements Content Cards disponible à partir de la version 7.0.0 du SDK Web (braze.com/docs/sdk/web/overview, extrait).
- Authentification du SDK disponible pour Web, Android, Swift, React Native, Flutter, Unity, Cordova, .NET MAUI et Expo (docs braze.com, extrait).
- Segmentation, attributs, templating Liquid : cités par les avis G2 (voir plus bas), pages de doc non lues.
- Canaux SMS, WhatsApp, RCS : frais d'opérateur par message en plus du prix de la plateforme (extrait, guides de prix tiers).
- Currents (export de données) : non trouvé dans cette session.

## SDK mobile
- SDK Swift pour iOS : minimum iOS 12.0, installation par Swift Package Manager ou CocoaPods ; il remplace l'ancien SDK Objective-C AppboyKit, qui n'est plus pris en charge (braze.com/docs/developer_guide/sdk_repository_guides/swift ; github.com/braze-inc/braze-swift-sdk, extraits).
- SDK Android en Kotlin : la classe Appboy.java est devenue Braze.kt (docs braze.com, notes de version juillet 2022, extrait).
- Wrappers : React Native, Flutter (pub.dev/documentation/braze_plugin), Unity (github.com/braze-inc/braze-unity-sdk), Cordova, .NET MAUI, Expo (docs braze.com, extraits).
- Versions citées sur la page « What's new » : Swift SDK 13.3.0, Android SDK 40.0.2 (braze.com/docs/releases/home, extrait, date non vue).
- Journaux de modifications des SDK publics par plateforme (braze.com/docs/developer_guide/changelogs) ; la doc propose aussi un fichier llms.txt (braze.com/docs/developer_guide/llms.txt, extrait).
- Qualité réelle d'intégration (taille du SDK, bugs) : non trouvé.

## Onboarding
- Pas de plan gratuit ; essai gratuit seulement, sur demande (liste.csv, withorb.com/pricing-atlas/braze). Durée de l'essai : non trouvé.
- Un reviewer G2 écrit que le portail d'apprentissage et les formations en direct rendent la prise en main très facile ; un autre juge les supports très complets (g2.com/products/braze/reviews, extrait).
- Coûts de mise en place évalués entre 20 000 et plus de 150 000 $ en une fois (une source tierce citée en extrait, estimation).
- Parcours d'inscription réel : non trouvé (je ne me suis pas inscrit).

## Prix et paliers (divergences)
- Aucun tarif public ni plan gratuit ; prix sur devis selon l'audience (MAU) et le volume de messages (withorb.com/pricing-atlas/braze, liste.csv).
- Vendr : médiane de 88 507 $ par an sur 256 achats, fourchette de 20 214 à 476 478 $ (vendr.com/buyer-guides/braze, extrait). liste.csv cite une fourchette de 30 K à 376 K$ et une médiane de 88,5 K à 89 K$ : les snapshots Vendr divergent.
- Spendflo : 60 000 à 200 000 $ par an (spendflo.com/blog/braze-pricing-guide, extrait). subscribed.fyi : 43 400 à 282 200 $ (extrait). automationatlas.io : 40 K à 100 K$ pour 1 à 5 M MAU, méthodologie non précisée (liste.csv).
- G2 : indice de coût perçu « $$$$$ », remise moyenne de 11 %, estimation tirée de 20 achats (g2.com/products/braze/pricing, extrait).
- Une société de benchmark classe le modèle parmi les plus chers pour les moyennes et grandes organisations ; les contrats pluriannuels baissent le prix par MAU au prix de la flexibilité (extraits, sources tierces à intérêt commercial).
- Conclusion : ne retenir aucun chiffre comme grille officielle ; Vendr est la meilleure référence de transactions.

## Intégrations et connecteurs
- SDK : Web, iOS, Android, React Native, Flutter, Unity, Cordova, .NET MAUI, Expo (voir plus haut).
- Disponible via AWS Marketplace, avec avis (aws.amazon.com/marketplace/pp/prodview-mizcm7d44hr2s, extrait).
- Intégrations partenaires (CDP, entrepôts de données), Currents : non trouvé dans cette session.

## Ce que les utilisateurs louent (sources)
- G2 : 4,5 sur 5 pour plus de 1 600 avis (liste.csv) ; la page G2 titre « Braze Reviews (1,685) » (g2.com/products/braze/reviews_and_filters, extrait).
- Capterra : 4,7 sur 5 pour 168 avis, facilité d'usage et support souvent cités (liste.csv ; capterra.com/p/155423/Appboy/reviews, non relu).
- Ressources de formation jugées très complètes (G2, extrait ci-dessus).

## Ce que les utilisateurs reprochent (sources)
- Courbe d'apprentissage raide : 159 avis G2 la citent selon liste.csv ; le résumé G2 dit que les utilisateurs ont besoin de temps et de support pour maîtriser interface et outils (g2.com/products/braze/reviews, extrait).
- Canvas, Liquid et modèle de segmentation et d'attributs difficiles à maîtriser ; un reviewer parle d'un fort effort de QA lié à Liquid (G2, extrait).
- Prix mesuré en points de données et MAU, jugé cher ; sans prix public, le budget est difficile à prévoir quand les utilisateurs augmentent (G2, extrait). Un avis cité dans liste.csv : « pricing complex, opaque, always in flux ».
- Produit pas très intuitif, nombreux réglages précis à vérifier pour que tout parte correctement (G2, extrait).
- Bugs spécifiques de Canvas : non trouvé. Reddit, Trustpilot : non trouvé.

## Stratégie SEO (types de pages, outils gratuits, pages programmatiques, blog, mots-clés)
- Grand blog et centre de ressources : articles sous braze.com/resources/articles/ et /blog/ ; exemple « What's a Push Notification? » de Todd Grennan (mai 2020), version technique « The Technical Side of Push Notifications », « What Everybody Should Know About Push Notifications » (extraits WebSearch).
- Un glossaire existe : l'article technique renvoie vers braze.com/resources/glossary/push-notification ; contenu de la page non lu (extrait).
- Localisation : mêmes articles en pt-br et ja, URL /pt-br/resources/articles/push-notification, avec version .md exposée pour certaines pages (extraits). Cela ressemble à des pages traduites en série, volume non mesuré.
- Page de prix éditeur braze.com/resources/articles/braze-pricing (version .md, extrait).
- Mots-clés visibles par le résultat : « braze pricing », « braze alternatives », « braze vs iterable » ; beaucoup de pages d'alternatives écrites par des concurrents (OneSignal, Airship, CleverTap, MoEngage, Vero, Pushwoosh) selon liste.csv, ex. getvero.com/resources/braze-pricing-explained-and-hidden-costs.
- Documentation très indexée (braze.com/docs, multilingue : es, de, fr, ja, ko, pt-br) avec changelogs de SDK (extraits).
- Outils gratuits, pages programmatiques au sens strict, trafic organique : non trouvé (pas de données Semrush ou Ahrefs).

## Changelog récent
- Notes de version publiques : braze.com/docs/releases/home et braze.com/docs/help/release_notes ; exemples d'entrées datées : 27 mai 2025 (braze.com/docs/releases/2025/5_27_25), 26 juil. 2022 (Canvas Flow). Contenu de la version de mai 2025 non lu.
- Versions SDK : Swift 13.3.0, Android 40.0.2 sur la page « What's new » (date non vue).
- Entrées de 2026 : non trouvé.

## Ce qu'Appolyn peut copier, faire mieux, éviter
- Copier : docs de développeur complètes avec changelog par SDK, notes de version publiques et fichier llms.txt, glossaire et articles d'initiation traduits qui captent la recherche en plusieurs langues, formation intégrée (portail d'apprentissage).
- Faire mieux : prix public et lisible dès le premier jour, plan gratuit pour indé, parcours simples prêts à l'emploi (modèle d'onboarding ou de notification de lancement) plutôt qu'un Canvas à maîtriser ; réponse directe aux reproches G2 sur la complexité et l'opacité des prix.
- Éviter : tarification au MAU et aux points de données sans grille publique, qui laisse les comparateurs et concurrents écrire la page « braze pricing » à sa place ; courbe d'apprentissage et effort de QA liés au templating.
- Pertinence pour un indé : très faible en tant que produit (contrat médian environ 88 K$ par an selon Vendr), utile comme référence de ce que Appolyn ne doit pas devenir et comme modèle de contenu SEO. Un SDK mobile Appolyn pour notifications resterait à évaluer en face de OneSignal et consorts, non couverts ici.
- Surveiller : croissance de 24 % et prévision FY27 de 884 à 889 M$ ; montée des clients à plus de 500 K$ d'ARR, signe d'un positionnement toujours plus haut de gamme.
- Concurrents cités : OneSignal, Airship, CleverTap, MoEngage, Vero, Pushwoosh, Iterable (liste.csv).

## Sources
- https://s203.q4cdn.com/277576744/files/doc_financials/2026/q4/2026-01-31-Braze-Inc-FY-26-Earnings-Release-FINAL.pdf
- https://s203.q4cdn.com/277576744/files/doc_financials/2025/q4/2025-01-31-Braze-Inc-Q4-FY-25-Earnings-Release-FINAL.pdf
- https://www.businesswire.com/news/home/20250327071140/en
- https://last10k.com/sec-filings/brze/0001676238-26-000011.htm
- https://www.stocktitan.net/news/BRZE/braze-reports-fiscal-year-and-fourth-quarter-2026-r0qa1ndjxhjw.html
- https://www.braze.com/ja/press-releases/braze-reports-fiscal-year-and-fourth-quarter-2026-results
- https://www.vendr.com/buyer-guides/braze
- https://www.vendr.com/marketplace/braze
- https://www.withorb.com/pricing-atlas/braze
- https://www.spendflo.com/blog/braze-pricing-guide
- https://subscribed.fyi/?p=72911
- https://www.vertice.one/inside-saas/braze-pricing
- https://www.getvero.com/resources/braze-pricing-explained-and-hidden-costs/
- https://www.braze.com/resources/articles/braze-pricing.md
- https://g2.com/products/braze/pricing
- https://www.g2.com/products/braze/reviews
- https://www.g2.com/products/braze/reviews_and_filters
- https://www.capterra.com/p/155423/Appboy/reviews
- https://aws.amazon.com/marketplace/pp/prodview-mizcm7d44hr2s
- https://braze.com/docs/releases/2022/7_26_22/
- https://braze.com/docs/releases/2025/5_27_25/
- https://www.braze.com/docs/releases/home
- https://braze.com/docs/developer_guide/sdk_repository_guides/swift/
- https://www.github.com/braze-inc/braze-swift-sdk
- https://github.com/braze-inc/braze-unity-sdk/releases
- https://www.braze.com/docs/sdk/web/overview/
- https://braze.com/docs/developer_guide/changelogs
- https://www.braze.com/docs/developer_guide/llms.txt
- https://www.braze.com/resources/articles/the-technical-side-of-push-notifications
- https://www.braze.com/resources/articles/whats-a-push-notification
- https://www.braze.com/pt-br/resources/articles/push-notification
