# Expo EAS (expo.dev) — fiche du 2026-11-30

Méthode : WebFetch sur expo.dev/pricing : ENOTFOUND (domaine non résolu dans la session, un seul essai, je n'ai pas insisté ; expo.dev doit être autorisé dans les paramètres réseau pour aller plus loin). Aucune page n'a été lue en entier. Tout vient d'extraits de WebSearch (6 requêtes : prix, avis et files d'attente, changelog 2026, fonctions EAS, Series B, comparatifs CI/CD), y compris pour les pages éditeur (expo.dev, docs.expo.dev, status.expo.dev), donc déclaratives et favorables. Tiers lus par extrait : vibecoding.app, pricingsaas.com, SiliconANGLE, Georgian, The Logic, Pulse 2.0, Ventureburn, Bitrise, G2 (comparatifs), TrustRadius, Reddit via un miroir. Les lignes de liste.csv (fiche du 2026-11-21) ont servi de base de recoupement. G2 et Capterra : aucun avis EAS trouvé. Product Hunt : aucune fiche Expo/EAS trouvée dans la recherche comparative ; une fiche « EAS Observe » est citée par un annuaire (hunted.space), non ouverte. Les montants viennent d'extraits de pages éditeur et de tiers, jamais d'une lecture complète de la page tarifs.

## Positionnement
- Expo est la plateforme de développement React Native ; EAS (Expo Application Services) est l'ensemble de services cloud qui couvre le cycle de vie de l'app : build, soumission aux stores, mises à jour OTA, CI/CD, hébergement web (docs.expo.dev/eas, extrait ; page éditeur, auto-déclaratif).
- Renommage en cours : les services s'appellent désormais « Expo Services » ; EAS Workflows devient Expo Workflows, EAS Hosting Expo Hosting, EAS Insights Expo Insights, EAS Observe Expo Observe ; les commandes `eas` gardent leur nom (docs.expo.dev/eas-to-expo/). Les deux noms coexistent dans les sources.
- Financement : Series B de 45 M USD annoncée le 16 avril 2026, menée par Georgian, avec A.Capital Ventures, Leadout Capital et Red Swan Ventures selon Georgian (siliconangle.com/2026/04/16/developer-tooling-startup-expo-nabs-45m-investment ; georgian.io/posts/why-georgian-invested-in-expo ; expo.dev/blog/what-expo-s-series-b-funding-means-for-you). Divergence : un média cite d'autres investisseurs (CRV, Fathom Capital) et plus de 65 M USD de total levé (news.lavx.hu), non confirmé.
- Valorisation : divergente, 250 à 500 M USD selon Dealroom (liste.csv, non relu). Revenu : non trouvé. Un média indique que la société était déjà rentable (source secondaire, non vérifiée).
- Orientation produit : Expo Agent, assistant de codage IA en bêta publique, accélération des builds, plus d'intégrations tierces (ventureburn.com/expo-secures-45m-and-unveils-new-expo-agent-tool ; pulse2.com). Georgian cite les intégrations avec des plateformes de codage IA comme Replit.
- Cible : développeurs React Native et Expo, des indés aux équipes et grands comptes (liste.csv). Pas de lien avec l'ASO ni le marketing de fiche store.
- Effectif, date de création, fondateurs : non trouvé dans les extraits lus.

## Fonctionnalités page par page
Pages vues par extrait de recherche uniquement.
- EAS Build : service hébergé de génération de binaires Android et iOS pour projets Expo et React Native, avec gestion automatique des identifiants (docs.expo.dev/build/introduction). Plans payants : file prioritaire et « large workers » (vibecoding.app/blog/expo-eas-review, tiers). SDK 56 : EAS Build précompile certaines bibliothèques communautaires courantes (expo.dev/changelog/sdk-56, extrait).
- EAS Submit : envoi vers Google Play et App Store depuis le cloud, en une commande CLI (docs.expo.dev/eas).
- EAS Update : mises à jour OTA pour corriger de petits bogues sans repasser par les stores ; hook `useUpdates()` (docs.expo.dev/eas/update/introduction). SDK 55 : `eas update` exige le drapeau `--environment` ; diff de bytecode Hermes optionnel (expo.dev/changelog/sdk-55). SDK 56 : diff Hermes activé par défaut (expo.dev/changelog/sdk-56 ; une partie via wiki tiers).
- EAS Workflows : couche CI/CD qui enchaîne build, submit et update, lance des tests E2E Maestro, envoie des messages Slack (docs.expo.dev/eas/workflows/introduction). Page de comparaison éditeur : Workflows recommandé pour React Native et Expo, Bitrise pour le natif plus cross-platform, Codemagic pour Flutter, Xcode Cloud pour l'Apple seul (expo.dev/blog/best-ci-cd-for-mobile-apps, partisan).
- EAS Hosting : déploiement d'apps web Expo Router et React Native web, plus routes d'API (docs.expo.dev/eas). Nouveautés 2026 : non trouvé.
- EAS Insights : encore en préversion selon la page des services (docs.expo.dev/eas/). Contenu détaillé : non trouvé.
- EAS Observe : suivi de performance pour Expo et React Native (démarrage, navigation, événements, interrogeable via la CLI EAS), passé de bêta publique à disponibilité générale le 20 août 2026 (expo.dev/changelog/eas-observe-is-now-generally-available ; expo.dev/blog/introducing-observe ; détails CLI via annuaires de skills tiers). Comparable à un petit Sentry/Embrace natif à l'écosystème.
- Expo Agent : assistant IA de création d'apps, bêta publique (ventureburn.com). Fonctions détaillées : non trouvé.
- Hors EAS : Expo SDK 55 (25 févr. 2026, React Native 0.83, React 19.2) et SDK 56 (21 mai 2026, React Native 0.85, Expo UI Jetpack Compose et SwiftUI stable, Expo Widgets iOS stable) (expo.dev/changelog/sdk-55 et sdk-56).
- Lien avec l'ASO, mots-clés, screenshots, localisation de fiche store : non trouvé (hors périmètre produit).

## Onboarding
- Plan Free sans carte annoncé, sans dépassement facturé sur Free (docs.expo.dev/billing, extrait de recherche). Carte non vérifiée à l'inscription : non trouvé.
- Parcours : CLI (`eas build`, `eas submit`, `eas update`), tutoriel officiel EAS (docs.expo.dev/tutorial/eas/next-steps) ; la gestion automatique des identifiants réduit la friction iOS.
- Alertes de facturation : e-mails aux propriétaires et administrateurs à 80 % et 100 % du crédit de build inclus (extrait de recherche sur expo.dev/pricing).
- Documentation en versions .md et fichier llms-eas.txt (docs.expo.dev/llms-eas.txt) : onboarding pensé aussi pour les agents IA.
- Inscription réelle, étapes écran par écran : non trouvé (je ne me suis pas inscrit).

## Prix et paliers (divergences)
- Structure : Free 0 USD, Starter 19 USD/mois plus usage, Production 199 USD/mois plus usage, Enterprise sur devis (expo.dev/pricing et pricing.md, extraits ; vibecoding.app/blog/expo-eas-review). L'usage s'applique à tous les niveaux payants.
- Crédit de build : Starter 45 USD, Production 225 USD (liste.csv et vibecoding.app ; le crédit Production n'est pas confirmé par l'extrait éditeur). Enterprise : crédits et bande passante Update bien supérieurs (extrait éditeur).
- Free : quota de builds limité ; un résumé tiers cite 15 builds Android et 15 iOS par mois, non confirmé.
- MAU pour EAS Update : Starter 3 000, Free 1 000 (docs.expo.dev/billing/faq). Production 50 000 selon un résumé tiers, non confirmé par la doc. Divergence : un blog tiers estime Starter à environ 104 USD/mois pour 20 000 MAU avant builds (vibecoding.app, auteur n'ayant pas testé).
- Observe : à l'usage depuis le 20 août 2026 ; Free 100 000 événements/mois, 5 USD par million au-delà sur les plans payants (expo.dev/changelog/eas-observe-is-now-generally-available).
- Changement d'octobre 2026 signalé par un tracker : carte Enterprise passée de « 1M+ MAU » à « volume pricing for EAS Update », plus de concurrences incluses (pricingsaas.com/companies/expo ; extrait contradictoire sur la portée).
- Seul Enterprise a un SLA ; aucun pour Free, Starter, Production (expo.dev/services/sla).
- Builds échoués rapidement exclus de la facturation (expo.dev/changelog/2024-05-02-fast-failed-builds-exclusion, ancien).
- Les plans diffèrent surtout par priorité de file, concurrence, crédit et support. Page officielle : non lue (ENOTFOUND).

## Intégrations et connecteurs
- Stores : Google Play et App Store via EAS Submit (docs.expo.dev/eas).
- CI/CD : Workflows avec Maestro (tests E2E) et Slack (docs.expo.dev/eas/workflows/introduction). GitHub, notifications, webhooks : non trouvé dans les extraits.
- Plateformes IA de codage : intégrations profondes avec Replit citées par Georgian ; Expo Agent en propre.
- Skills d'agents (expo/skills, dont expo-observe) listés sur skills.sh : signal « agent-ready ».
- Concurrents d'écosystème cités : Bitrise (CodePush) , Codemagic, Xcode Cloud (expo.dev/blog/best-ci-cd-for-mobile-apps ; bitrise.io/resources/compare/bitrise-codepush-vs-expo-eas-update).
- Intégration ASO, RevenueCat, analytics : non trouvé.

## Ce que les utilisateurs louent (sources)
- Standard de fait pour React Native, build, submit et OTA dans une seule chaîne (liste.csv ; expo.dev/blog/best-ci-cd-for-mobile-apps, source partisane).
- Plan gratuit utilisable ; gestion automatique des identifiants (docs.expo.dev/build/introduction, éditeur).
- Bitrise reconnaît EAS Update comme une bonne option OTA pour qui build avec Expo (bitrise.io/blog/post/codepush-alternatives ; source concurrente, donc plutôt crédible comme concession).
- Avis G2 : aucun trouvé (G2 ne montre qu'un comparatif Bitrise 4,8/5 contre Codemagic 4,4/5, sans EAS). Capterra : non trouvé. Product Hunt : non trouvé pour EAS.
- Retours positifs détaillés d'utilisateurs : non trouvé hors blogs et revue vibecoding.app (auteur n'ayant pas testé).

## Ce que les utilisateurs reprochent (sources)
- Files d'attente longues sur le plan gratuit : plus d'1 h en iOS, environ 20 min d'attente avec file à zéro, timeout de 45 min (forums.expo.dev/t/build-queue-ios-very-long-waiting-time/64873 ; forums.expo.dev/t/free-tier-wait-time-even-when-build-waiting-in-queue-is-0/69338, via liste.csv).
- Post r/reactnative : attente de plusieurs heures pour les builds de développement en gratuit, tarif des dev builds jugé « mind-blowing » (miroir axebps-redlib.hf.space/r/reactnative/comments/1jpv74i, lu par extrait). Fil r/expo sur les prix : non vérifié.
- Incidents de statut : temps d'attente accrus pour le gratuit le 5 mai 2026 (status.expo.dev/incidents/0g58qd7dgcff) ; files Android en mars 2025 (status.expo.dev/incidents/sshghxs29n7j) ; files élevées Android et iOS (status.expo.dev/incidents/q05pm92yfmt0, date non lue).
- Facturation complexe : abonnement plus usage, crédit qui s'épuise en frais à l'usage (vibecoding.app/blog/expo-eas-review ; discussion GitHub expo/expo #17045 sur le « pay-as-you-go »).
- Pas de SLA sous Enterprise (expo.dev/services/sla).
- Trustpilot, G2, Capterra : non trouvé.

## Stratégie SEO (types de pages, outils gratuits, pages programmatiques, blog, mots-clés)
- Types de pages : docs.expo.dev (très indexée, versions .md et llms.txt), blog (expo.dev/blog), changelog (expo.dev/changelog, une page par SDK et par fonction), pages SDK (expo.dev/sdk/55, /56), articles guides (expo.dev/articles/shipping-to-the-app-stores/...), forum forums.expo.dev, page de statut (status.expo.dev, expo.dev/eas-build-status).
- Pages de comparaison en série : expo.dev/grow/expo-vs-codemagic_g, expo-vs-bitrise_g, titrées « EAS Workflows vs Codemagic » ; le suffixe `_g` suggère une génération en série, donc probablement programmatique, non confirmé.
- Pages concurrentes ciblées : Bitrise publie « Bitrise CodePush vs Expo EAS Update » (bitrise.io/resources/compare), preuve que « EAS Update » est un mot-clé disputé.
- Articles listicles : « best CI/CD for mobile apps » (expo.dev/blog/best-ci-cd-for-mobile-apps) qui se classe soi-même en tête.
- Mots-clés visibles : « expo eas pricing », « eas build », « eas update », « eas workflows vs bitrise / codemagic », « best ci cd for mobile apps », « expo observe ».
- Variantes de pages avec paramètres de suivi (expo.dev/pricing?utm_id=bytes) : les campagnes de newsletter pointent vers les pages tarifs.
- Outils gratuits interactifs : non trouvé. Pages par ville, par intégration ou par template : non trouvé.
- Effet de tiers : pages tarifs reprises par vibecoding.app, pricingsaas.com, devtune.ai, metacto.com.

## Changelog récent (expo.dev/changelog)
- 25 févr. 2026 : SDK 55 ; `eas update --environment` obligatoire.
- 16 avr. 2026 : Series B de 45 M USD, Expo Agent en bêta publique.
- 21 mai 2026 : SDK 56, diff Hermes par défaut, Expo UI stable, Widgets iOS stables.
- 5 mai 2026 : incident de files pour le plan gratuit (status.expo.dev).
- 20 août 2026 : EAS Observe en disponibilité générale, facturation à l'usage.
- Mi-octobre 2026 : changement de carte Enterprise (pricingsaas.com/companies/expo, tracker tiers).
- Renommage des services en « Expo ... » : date non trouvée.
- SDK 57 : une mention tierce de Xcode 26.6, aucun changelog officiel trouvé.
- Nov. 2026 : non trouvé.

## Ce qu'Appolyn peut copier, faire mieux, éviter
- Copier : changelog public par fonction et par SDK ; pages de comparaison en série (« X vs Y ») ; versions .md et llms.txt de la doc ; page de statut publique ; e-mails d'alerte à 80 % et 100 % du quota ; skills d'agents publiés.
- Faire mieux : EAS ne touche pas à la fiche store (mots-clés, screenshots, localisation, avis) ; Appolyn couvre ce que fait un indé après la soumission. Prix plat lisible face à abonnement plus usage plus crédit plus MAU. Pas de file d'attente puisque Appolyn ne compile rien. Intégration possible avec EAS Submit : proposer la fiche prête avant la soumission.
- Éviter : tiers gratuits dégradés par des files de plusieurs heures ; facturation à plusieurs compteurs ; renommage de marque (EAS vers Expo) qui brouille les recherches ; absence de SLA hors Enterprise.
- Surveiller : Expo Agent (création d'apps par IA, donc nouveaux indés), Observe et Insights qui élargissent Expo vers le suivi post-publication, et sa base installée React Native.
- Concurrents cités : Bitrise, Codemagic, Xcode Cloud, CodePush (expo.dev/blog/best-ci-cd-for-mobile-apps ; bitrise.io).

## Sources
- https://expo.dev/pricing
- https://expo.dev/pricing.md
- https://expo.dev/services/sla
- https://expo.dev/changelog/sdk-55
- https://expo.dev/changelog/sdk-56
- https://expo.dev/sdk/56
- https://expo.dev/changelog/eas-observe-is-now-generally-available
- https://expo.dev/blog/introducing-observe
- https://expo.dev/changelog/2024-05-02-fast-failed-builds-exclusion
- https://expo.dev/blog/what-expo-s-series-b-funding-means-for-you
- https://expo.dev/blog/best-ci-cd-for-mobile-apps
- https://expo.dev/grow/expo-vs-codemagic_g
- https://expo.dev/grow/expo-vs-bitrise_g
- https://expo.dev/articles/shipping-to-the-app-stores/mobile-ci-cd-setup
- https://docs.expo.dev/eas/
- https://docs.expo.dev/eas-to-expo/
- https://docs.expo.dev/billing/plans/
- https://docs.expo.dev/billing/faq/
- https://docs.expo.dev/billing/usage-based-pricing/
- https://docs.expo.dev/build/introduction.md
- https://docs.expo.dev/eas/update/introduction/
- https://docs.expo.dev/eas/workflows/introduction/
- https://docs.expo.dev/llms-eas.txt
- https://status.expo.dev/incidents/0g58qd7dgcff
- https://status.expo.dev/incidents/sshghxs29n7j
- https://status.expo.dev/incidents/q05pm92yfmt0
- https://forums.expo.dev/t/build-queue-ios-very-long-waiting-time/64873
- https://forums.expo.dev/t/free-tier-wait-time-even-when-build-waiting-in-queue-is-0/69338
- https://www.github.com/expo/expo/discussions/17045
- https://vibecoding.app/blog/expo-eas-review
- https://pricingsaas.com/companies/expo
- https://siliconangle.com/2026/04/16/developer-tooling-startup-expo-nabs-45m-investment/
- https://georgian.io/posts/why-georgian-invested-in-expo
- https://ventureburn.com/expo-secures-45m-and-unveils-new-expo-agent-tool/
- https://pulse2.com/expo-45-million-raised-for-developer-platform-expansion-and-ai-powered-app-creation/
- https://news.lavx.hu/article/expo-raises-45m-series-b-to-expand-cross-platform-development-platform
- https://www.bitrise.io/resources/compare/bitrise-codepush-vs-expo-eas-update
- https://bitrise.io/blog/post/codepush-alternatives
- https://www.g2.com/compare/bitrise-mobile-devops-platform-vs-codemagic
- https://axebps-redlib.hf.space/r/reactnative/comments/1jpv74i/expo_development_build/ml5pzkr/
- https://www.skills.sh/expo/skills/expo-observe
