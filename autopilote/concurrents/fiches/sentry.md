# Sentry (sentry.io) — fiche du 2026-11-29

Méthode : WebFetch sur sentry.io/pricing/ : ENOTFOUND (domaine non résolu dans la session, un seul essai, je n'ai pas insisté ; sentry.io doit être autorisé dans les paramètres réseau pour aller plus loin). Aucune page n'a été lue en entier. Tout vient d'extraits de WebSearch (8 requêtes : prix, fonctions mobiles, avis G2/Capterra, changelog et Seer, financement, Emerge Tools, Reddit/alternatives), y compris pour les pages Sentry (sentry.io, docs.sentry.io, blog.sentry.io), donc déclaratives et favorables. Tiers lus par extrait : G2, Capterra, Orb, Activepieces, Last9, Middleware, CubeAPM, Sacra, Contrary, CB Insights, TrueUp, Komo, comparatifs de concurrents (Drizz, Quash, UXCam). Reddit : aucun fil trouvé. Product Hunt : aucune fiche trouvée. Les extraits de prix ne contenaient pas les chiffres de la page officielle : tous les montants viennent de tiers. Les fonctions Sentry non mobiles (APM web, logs, cron) ne sont citées que si elles touchent le mobile.

## Positionnement
- Plateforme de suivi d'erreurs, de performance et de replay pour développeurs web et mobile ; SDK mobiles pour Android, iOS, React Native, Flutter et d'autres frameworks (sentry.io/for/mobile/, page éditeur, auto-déclaratif).
- Origine : projet open source créé par David Cramer vers 2008 pour la communauté Django, SaaS lancé en 2012 (accel.com/podcast-episodes/how-sentrys-david-cramer-turned-an-open-source-side-project-into-a-3b-business ; sources tierces). Cofondateurs cités : Chris Jennings et David Cramer. Divergence : Komo donne 2011 (komo.ai/directory/sentry).
- Valorisation d'environ 3 Md USD après une Series E en mai 2022 ; total levé 217 M USD en 6 tours selon une source, 216,5 M USD en 7 tours selon CB Insights (cbinsights.com/company/sentry/financials). Divergence mineure.
- ARR : 128 M USD en 2023, estimation Sacra, non déclarée par l'entreprise (sacra.com/research/sentry-disrupting-new-relic) ; environ 100 M USD cités par Accel pour 2022. Revenu 2026 : non trouvé (Dealroom donne seulement une fourchette, d'après liste.csv).
- Effectif : environ 360 (TrueUp) à 400 (Komo, YesPress), divergence, non vérifié.
- Acquisitions : Specto (nov. 2021), Codecov (nov. 2022), Syntax (avril 2023), Emerge Tools (6 mai 2025, prix non divulgué) (sentry.io/about/press-releases/sentry-acquires-emerge-tools-to-enhance-its-mobile-app-monitoring-solution/).
- Cible : équipes web et mobile, des indés (plan gratuit 1 utilisateur) aux grands comptes ; pas centré sur le mobile seul.

## Fonctionnalités page par page
Pages vues par extrait de recherche uniquement.
- Page mobile (sentry.io/for/mobile/) : suivi des crashs, ANR et problèmes de performance sur iOS, Android, React Native, Flutter.
- Session Replay mobile : passé de bêta ouverte à disponibilité générale (sentry.io/changelog/session-replay-for-mobile-is-now-generally-available/). Disponible sur Android, iOS, React Native et Flutter ; versions minimales citées : Android 7.20.0, React Native 6.5.0, Flutter 8.12.0 (docs.sentry.io/product/explore/session-replay/mobile). Date exacte de la GA : non trouvée.
- Contrôle manuel du replay : API start/stop/pause/resume sur iOS ; Flutter configuration seule, sans API manuelle (docs.sentry.io, extrait).
- iOS : suivi des démarrages à froid et à chaud (docs.sentry.io/platforms/apple/guides/ios/features). React Native : initialisation du SDK iOS dans AppDelegate pour capturer les crashs au démarrage (docs.sentry.io/platforms/react-native/.../app-start-error-capture/).
- Erreurs natives, ANR et app hangs sur iOS et Android pour React Native (mcpservers.org, résumé du SDK, source secondaire).
- Size Analysis : analyse de taille d'app mobile, issue de la technologie Emerge Tools ; annoncée le 10 févr. 2026, GA pour le suivi d'apps mobiles (sentry.io/about/press-releases/sentry-introduces-size-analysis/ ; docs.sentry.io/product/size-analysis/). S'intègre à la CI et au contrôle de version.
- Métriques via les SDK Flutter et iOS ; formulaire de feedback utilisateur par secousse (shake) sur SDK mobiles, source miroir tierce (sent.withconfetti.com), à vérifier.
- Seer : agent de débogage IA. Janv. 2026 : extension au développement local et à la revue de code, tarification forfaitaire à usage illimité (businesswire.com/news/home/20260127739891/en). Avr. 2026 : Seer Agent, investigation en langage naturel (sentry.io/about/press-releases/sentry-launches-seer-agent/). La page Seer cite le mobile dans son périmètre.
- Lien avec l'ASO, les mots-clés, la localisation de fiche store : non trouvé (hors périmètre produit).

## Onboarding
- Plan Developer gratuit sans limite de durée ; essai de 14 jours de Business sans carte bancaire (sentry.io/pricing, extrait de recherche).
- Avis : installation décrite comme très facile, y compris sur un projet React Native (G2, avis cités par résumé).
- Capterra : confusion initiale, beaucoup d'informations à digérer (capterra.com/p/165426/sentry/reviews).
- Auto-hébergement possible (open source), mais jugé difficile à installer par un avis Capterra.
- Page de migration depuis Crashlytics (sentry.io/from/crashlytics) et landing « App Center alternative » (sentry.io/lp/app-center-alternative) : onboarding ciblé sur les migrants.
- Parcours d'inscription réel, étapes : non trouvé (je ne me suis pas inscrit).

## Prix et paliers (divergences)
- Structure : Developer (gratuit, 1 utilisateur), Team, Business, Enterprise sur devis (g2.com/products/sentry/pricing ; capterra.com/p/165426/sentry/pricing).
- Team : 26 USD/mois en annuel, 29 USD en mensuel ; Business : 80 USD/mois en annuel, 89 USD en mensuel (agrégateurs ; markaicode, activepieces, cubeapm). Aucun chiffre lu sur la page officielle.
- Quotas : 5 000 erreurs/mois en Developer, 50 000 en Team et Business (activepieces.com, tiers ; ces montants sont à vérifier).
- Facturation en quotas séparés (erreurs, transactions de performance, replays, pièces jointes) ; le dépassement est facturé à l'usage ou on réserve du volume à l'avance, environ 20 % moins cher selon un guide (withorb.com/pricing-atlas/sentry ; last9.io/blog/sentry-pricing/).
- Business ajoute gestion avancée des quotas, SSO, rétention plus longue selon des tiers (divergence : une source dit que les quotas Team et Business sont quasi identiques).
- Sources de dates avril à septembre 2026, chiffres approximatifs. Page officielle sentry.io/pricing : non lue (ENOTFOUND).

## Intégrations et connecteurs
- Intégrations Slack, GitHub, Jira, PagerDuty : non trouvé dans les extraits de recherche (je n'ai pas pu vérifier la liste officielle). Un avis G2 cite de bonnes intégrations avec la pile de l'utilisateur.
- SDK mobiles : Android, iOS, React Native (dont Expo), Flutter (docs.sentry.io/platforms/).
- CI et contrôle de version pour Size Analysis (voir plus haut).
- Codecov (acquis en 2022) : couverture de tests, hors mobile.
- Seer et serveur MCP / skills d'agents (mcpservers.org/agent-skills/sentry/sentry-react-native-sdk) : signal « agent-ready ».
- Intégration App Store Connect ou Google Play (publication, fiches) : non trouvé.

## Ce que les utilisateurs louent (sources)
- G2 : environ 4,5/5 ; nombre d'avis divergent selon les captures (124, 220, 242, 515) ; liste.csv donne 125 (g2.com/products/sentry/reviews).
- Capterra : 4,5/5 sur 71 avis selon la fiche vérifiée de liste.csv ; une autre page affiche 4,6/5 sur 23 avis (capterra.com/p/166136/Sentry/reviews/) : divergence, deux fiches distinctes.
- Points forts : installation facile, alertes temps réel, rapports d'erreur détaillés, intégrations, coût abordable (G2 et Capterra, résumés machine).
- Un concurrent (Rollbar) lui reconnaît des SDK mobiles étendus (rollbar.com/blog/sentry-alternatives).
- Plan gratuit et open source.

## Ce que les utilisateurs reprochent (sources)
- Interface qui déroute au début, volume de notifications, réglage fin des alertes (G2, Capterra).
- Tracing et logs jugés limités par un avis Capterra et un avis G2 ; stack traces non résolues malgré les source maps (un avis G2) ; ralentissement en développement (un avis G2).
- Auto-hébergement difficile (un avis Capterra).
- Facture imprévisible après un pic d'erreurs : un mauvais déploiement peut consommer le quota mensuel en un jour (dev.to/libme ; last9.io, sources de concurrents donc biaisées).
- Capterra liste aussi un avis noté 1,0 sans contenu exploitable.
- Reddit, Trustpilot : non trouvé. Comparatifs Drizz, Quash, UXCam, Rollbar : sources partisanes.

## Stratégie SEO
- Contenu très abondant : blog.sentry.io, docs.sentry.io (une doc par plateforme et par SDK, très indexée), changelog public (sentry.io/changelog/) et communiqués (sentry.io/about/press-releases/).
- Landing pages par plateforme (sentry.io/for/react-native/, sentry.io/for/mobile/, variantes avec paramètres de suivi) et pages de migration (sentry.io/from/crashlytics).
- Pages tarifs reprises par de nombreux blogs tiers (Orb, Last9, Middleware, CubeAPM, Activepieces) ; de nombreux articles « Sentry alternatives » écrits par des concurrents (Drizz, Quash, UXCam, Pydantic, Rollbar), donc la requête « sentry alternative » est disputée.
- Versions Markdown des pages (suffixe .md, signal « agent-ready »). Un llms.txt : non trouvé.
- Comparatifs G2 contre Bugsnag et Crashlytics (g2.com/compare). Product Hunt : non trouvé. Outils gratuits interactifs : non trouvé.

## Changelog récent (sentry.io/changelog, docs.sentry.io/changelog)
- Janv. 2026 : Seer étendu au développement local et à la revue de code, prix forfaitaire (BusinessWire, 27 janv.).
- Févr. 2026 : Size Analysis, GA pour le mobile (10 févr.).
- Avr. 2026 : Seer Agent, investigation en langage naturel.
- Date non précisée : métriques sur SDK Flutter et iOS ; feedback par secousse (à vérifier).
- Mai 2025 : acquisition d'Emerge Tools.
- Mai à novembre 2026 : non trouvé ; un résumé « summer 2026 » apparaît sans contenu lisible. Les pages de changelog sont des instantanés paginés, l'index est peut-être en retard.

## Ce qu'Appolyn peut copier, faire mieux, éviter
- Copier : changelog public daté ; pages de migration (« depuis Crashlytics ») ; landing par plateforme ; plan gratuit permanent plus essai sans carte ; versions .md des pages pour les agents ; communiqués réguliers.
- Faire mieux : Sentry est un outil de monitoring généraliste (crash, performance, replay) sans lien avec la fiche App Store, les mots-clés ou les screenshots ; Appolyn peut croiser crashs et note de la fiche dans la section santé, sans quotas multiples. Prix plat lisible (environ 20 EUR/mois) face à une facture à quotas séparés. Peu d'indices de lecture simple pour un indé : interface jugée déroutante au début.
- Éviter : facturation par quotas séparés sans plafond ; interface surchargée ; volume d'alertes non filtré.
- Surveiller : Seer (IA de débogage), Size Analysis et Session Replay mobile, qui élargissent Sentry vers la qualité mobile complète ; sa base installée et ses pages « alternatives ».
- Concurrents cités : Crashlytics, Bugsnag, Embrace, Instabug, Raygun, Rollbar (g2.com/compare ; dev.to/libme).

## Sources
- https://sentry.io/pricing/
- https://sentry.io/for/mobile/
- https://sentry.io/for/react-native/
- https://sentry.io/from/crashlytics
- https://sentry.io/lp/app-center-alternative
- https://sentry.io/changelog/session-replay-for-mobile-is-now-generally-available/
- https://sentry.io/changelog/
- https://sentry.io/about/press-releases/sentry-acquires-emerge-tools-to-enhance-its-mobile-app-monitoring-solution/
- https://sentry.io/about/press-releases/sentry-introduces-size-analysis/
- https://sentry.io/about/press-releases/sentry-launches-seer-agent/
- https://sentry.io/about/press-releases/sentry-expands-seer-ai-debugging-agent
- https://docs.sentry.io/product/explore/session-replay/mobile
- https://docs.sentry.io/platforms/apple/guides/ios/features
- https://docs.sentry.io/platforms/react-native/guides/expo/manual-setup/app-start-error-capture/
- https://docs.sentry.io/product/size-analysis/
- https://www.businesswire.com/news/home/20260127739891/en/Sentry-Adds-Local-Development-and-Code-Review-Debugging-to-Seer
- https://www.g2.com/products/sentry/reviews
- https://www.g2.com/products/sentry/pricing
- https://www.capterra.com/p/165426/Sentry/reviews
- https://www.capterra.com/p/166136/Sentry/reviews/
- https://capterra.com/p/165426/sentry/pricing
- https://www.withorb.com/pricing-atlas/sentry
- https://www.activepieces.com/blog/sentry-pricing-2026-developer-team-business-plans
- https://last9.io/blog/sentry-pricing/
- https://markaicode.com/pricing/sentry-pricing/
- https://cubeapm.com/blog/sentry-pricing-review/
- https://sacra.com/research/sentry-disrupting-new-relic
- https://www.cbinsights.com/company/sentry/financials
- https://trueup.io/co/sentry
- https://komo.ai/directory/sentry
- https://accel.com/podcast-episodes/how-sentrys-david-cramer-turned-an-open-source-side-project-into-a-3b-business
- https://rollbar.com/blog/sentry-alternatives
- https://dev.to/libme/sentry-alternatives-when-error-tracking-bills-grow-faster-than-your-user-base-4pf5
- https://quashbugs.com/blog/best-sentry-alternatives
- https://www.drizz.dev/post/best-alternatives-to-sentry-and-bugsnag-for-mobile-app-error-tracking
- https://mcpservers.org/agent-skills/sentry/sentry-react-native-sdk
- https://sent.withconfetti.com/changelog/?page=3
