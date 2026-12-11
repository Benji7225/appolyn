# Carte du marché (mise à jour 11/12/2026, passage 24 : 626 acteurs, voir liste.csv)

Cible à terme : 300 à 500 acteurs. Sources : WebSearch, G2, Capterra, comparatifs (les sites éditeurs sont presque tous bloqués, voir JOURNAL.md). Les prix et revenus tiers divergent souvent : voir la ligne de chaque acteur.

| Catégorie | Leaders / acteurs | Trou pour Appolyn |
|---|---|---|
| Abonnements et paywalls | RevenueCat, Superwall, Adapty (~6,9 M$/an, estimation Latka), Qonversion (~1,7 M$/an, Latka), Purchasely, Apphud ; Glassfy fermé fin 2024 | lire leurs données plutôt que les remplacer ; capter les clients orphelins de Glassfy |
| ASO et mots-clés | AppTweak, App Radar (signalement de faillite 2023 chez CB Insights, site actif en 2026), AppFollow, MobileAction, Gummicube (service géré), ASOMobile, Astro (9 $), AppSprint, Sonar, AppDrift, ASOdesk, FoxData, SplitMetrics Acquire | publication multilingue en un clic : personne |
| Veille d'apps | Sensor Tower, Similarweb, AppStoreSpy, AppMagic (racheté par Sensor Tower, mai 2026 selon PR Newswire) | version légère et abordable |
| Avis | AppFollow, Appbot, App Radar, Replient (réponses IA dès 39 €/mois), AppReviewBot (SEO programmatique) | réponses IA incluses dans le même outil |
| Analytics d'app | Appfigures, Mixpanel, Amplitude, PostHog, TelemetryDeck, Aptabase, Countly, UXCam, DataFast | revenus + ASO ensemble ; analytics sans données perso (TelemetryDeck, Aptabase) pour indés |
| Attribution et deep links | Postback, AppsFlyer, Branch, Adjust, Singular, Kochava, Tenjin, Linkrunner, Appstack, Dub (après l'arrêt de Firebase Dynamic Links le 25/08/2025) | attribution par contenu pour indés ; deep links simples |
| Localisation | Lokalise, Crowdin, Phrase, Tolgee, Localazy | spécifique métadonnées App Store |
| Screenshots | AppLaunchpad, AppScreens, Screenshots.pro, Previewed, AppScreenshotStudio (SEO /compare, API, MCP), Shotlingo (40+ langues) | |
| Générateurs d'apps IA et no-code | Rork, Emergent (100 M$ d'ARR déclaré, non audité), FlutterFlow, Lovable, Bolt, Natively, Vibecode, Bloxks, Draftbit, Adalo, Glide, Bubble, Anything (2 M$ d'ARR déclaré). Lovable : 400 M$ d'ARR déclaré (fév. 2026, TechCrunch) | passerelle build → lancement |
| CI/CD | Bitrise, Codemagic, Expo EAS, Appcircle, fastlane (open source), Runway (release mobile) | |
| Crash, push | Crashlytics, Sentry, Bugsnag, Embrace (racheté par Palo Alto Networks, juil. 2026), Luciq (ex Instabug), OneSignal, Braze, CleverTap, Pushwoosh, Customer.io, Airship | |
| Réseaux sociaux | Buffer, Typefully, Postiz, Later, Metricool, Publer, Hypefury, Taplio, Blotato | |
| Landing pages d'apps | Carrd, Framer, Unicorn Platform, AppLaunchFlow, NewAppLander | page d'app liée aux vraies données de la fiche |
| Kits presse et lancement | PressKitHero (générique), BetaList (lancement) | quasi vide : kit presse pensé pour apps |
| UGC et créateurs | Billo (dès 99 $/vidéo), Insense, Arcads (10 M$ d'ARR annoncé), Creatify (9 M$ d'ARR annoncé) | un seul acteur trouvé : à creuser |
| Outils d'indés généraux | TrustMRR (revenus vérifiés, créé par Marc Lou), ChartMogul | |

Passage 3 : 27 acteurs ajoutés, 15 lignes approfondies. Chiffres de revenu = déclarations ou estimations tierces citées dans le CSV, jamais audités.

Catégories encore maigres : kits presse et lancement (2 acteurs), landing pages d'apps (4), avis (5), CI/CD (6), finance d'abonnements (ChartMogul seul, Baremetrics à ajouter), beta-testing (TestFlight tools, aucun encore), Apple Ads (SplitMetrics seul). Aucun fil Reddit exploitable trouvé. Lignes encore « à approfondir » : 30 (voir liste.csv). Natively, Vibecode, Bloxks : existence à confirmer.

## Ajouts du passage 4 (21/11/2026) : 24 acteurs
| Catégorie | Nouveaux acteurs | Lecture |
|---|---|---|
| Finance d'abonnements | Baremetrics (dès 108 $/mois selon G2, ~1,5 M$/an estimation), ProfitWell Metrics by Paddle | seuls outils MRR/churn généralistes : aucun n'est pensé pour une app mobile ; trou pour Appolyn (revenus App Store + abonnements) |
| Beta-testing / distribution | TestApp.io, Diawi, TestFairy, Appalize | catégorie jusque-là vide ; prix contradictoires, peu d'avis indépendants |
| Apple Ads / ROAS | AppSkale (129 $/mois selon AlternativeTo), ASO.dev | niche, ciblée sur la dépense publicitaire |
| Landing pages d'apps | Landico, Siteify | jeunes, vus surtout sur Product Hunt / App Store ; aucun ne lit les vraies données de la fiche |
| Kit presse | presskit.gg (jeux, dès 39 €/an selon un comparatif) | orienté jeux, pas apps : le trou « kit presse d'app » reste ouvert |
| Avis | AppReply (Standard 79 à 99 $/mois selon sources) | cher pour un indé |
| No-code / wrappers mobiles | Thunkable, Median, Softr | Median et Natively (wrappers de site web) montrent une demande « site → app » ; Natively n'est PAS un générateur IA (corrigé) |
| CI/CD | Buddy, CircleCI | génériques, peu centrés mobile |
| Push / notifications | MoEngage, Knock, Courier, Novu (open source, 10 000 exécutions gratuites) | marché consolidé côté entreprise ; Novu = alternative auto-hébergée |
| Feedback produit | Canny (gratuit 25 utilisateurs suivis), Featurebase, Fider (open source) | adjacent : feedback/roadmap/changelog, pas de lien avec les stores |

Lignes approfondies au passage 4 : Natively, Vibecode, Bloxks, Adalo, Glide, Bubble, Apphud, Dub, Crashlytics, Sentry, OneSignal, Mixpanel, Bitrise, Codemagic, Expo EAS. Revenus sourcés (estimations tierces) : Sentry (128 M$ d'ARR 2023, Sacra), Mixpanel (~210 M$ en 2025, Latka), OneSignal (~21,6 M$ en 2024, Latka), Bitrise (8,23 M$ en 2022, CB Insights), Bubble (25,9 M$ en 2021, CB Insights), Dub (~1 M$ d'ARR, arr.club, contradictoire). Expo : Series B de 45 M$ (avril 2026). Vibecode : seed de 9 à 9,4 M$ (août 2025). Apphud : passage à 10 000 $ de MTR gratuit.

Catégories encore maigres : outils de lancement Product Hunt (rien de vérifié trouvé), UGC pour apps, crash et qualité (aucun ajout ce passage), Reddit toujours introuvable. 15 lignes encore « à approfondir ».

## Ajouts du passage 5 (22/11/2026) : 20 acteurs, total 153
| Catégorie | Nouveaux acteurs | Lecture |
|---|---|---|
| Lancement (annuaires) | Uneed (~10 k$/mois, Indie Hackers, déclaration du fondateur), Fazier, Peerlist Launchpad | alternatives à Product Hunt ; prix divergents selon sources |
| Beta-testing | TestFlight (Apple), BetaTesting, Firebase App Distribution | TestFlight gratuit et incontournable : s'y brancher, pas le concurrencer |
| Apple Ads | Apple Ads (Basic/Advanced), ASA Agent | peu d'outils indés ; ASA Agent mal documenté (URL à confirmer) |
| UGC | Collabstr, MakeUGC | marchés de créateurs, prix divergents |
| Crash / qualité | Shake, Raygun, Datadog RUM mobile | peu d'avis publics, faiblesses peu documentées |
| Générateurs d'apps IA | Rocket.new (4,5 M$ d'ARR annoncé à la levée seed 2025), Replit (~525 M$ d'ARR, valueaddvc, avril 2026) | Replit confirme que le build passe par les grandes plateformes |
| CI/CD | Xcode Cloud | natif Apple, gratuit en partie : référence pour les indés iOS |
| Paiements / abonnements web | Paddle, Lemon Squeezy | paiements hors store ; prix Lemon Squeezy non confirmés |
| Analytics / push | Heap (Contentsquare), Pusher Beams, Firebase Cloud Messaging | push gratuit côté Firebase : le push seul ne se vend pas |

Lignes approfondies au passage 5 : Braze (738,2 M$ de revenu FY2026, communiqué), Amplitude (ARR 366 M$, communiqué), PostHog (~58 M$ d'ARR, estimation Sacra), Buffer, Typefully (~1,4 M$, Starter Story, divergent), Postiz (145 à 160 k$ de MRR déclaré), Later, Metricool (8,5 M$ ou 11 M€ d'ARR selon source), Carrd, Framer (50 M$ d'ARR, Sacra), TrustMRR, Billo, AppLaunchFlow, NewAppLander, PressKitHero. Plus aucune ligne « à approfondir ». Fiches écrites : postback, sonar, appdrift.
Trous restants : Reddit introuvable, avis indépendants rares pour les outils ASO récents (Sonar, AppDrift, Postback), peu d'acteurs ≥10 k$/mois prouvés côté indés.

## Ajouts du passage 6 (23/11/2026) : 24 acteurs, total 177
| Catégorie | Nouveaux acteurs | Lecture |
| --- | --- | --- |
| Lancement | Product Hunt, Microlaunch | Product Hunt reste la référence de visibilité ; données de prix anciennes, à revérifier |
| Mockups / visuels | Mockuuups Studio, Rotato | outils de mockups génériques, prix divergents selon les agrégateurs ; aucun ne publie vers les stores |
| Privacy et conformité | iubenda, Termly | générateurs de politiques de confidentialité : demande réelle des indés (App Store exige une politique) ; trou : politique + privacy manifest liés à l'app |
| Crash et qualité | Bugfender | logs distants pour mobile, petit acteur |
| Feedback in-app | Alchemer Mobile (ex Apptentive) | orienté entreprise |
| Tests A/B de fiche | Geeklab | alternative aux tests natifs Apple (Product Page Optimization) ; domaine non confirmé |
| Prix localisés | Parity Deals | prix par pouvoir d'achat (web) : idée transposable aux prix d'abonnement par pays |
| UGC | JoinBrands | marché de créateurs |
| ASO | Asolytics, Apptica | acteurs secondaires, données peu documentées |
| Boilerplates et dev indé | ShipFast (TrustMRR : 1,27 M$ cumulés au 21/10/2026, ~2 k$ sur 30 jours, le fondateur déclare lui-même une baisse), Ignite (Infinite Red), Capawesome | le marché des kits de démarrage existe mais n'est pas stable |
| Paiements / abonnements web | Stripe (app-to-web), FastSpring, Polar, Nami ML | le contournement des frais store progresse (Stripe) ; frais exacts non confirmés |
| SEO / analytics / réseaux | Outrank (274 k$ de MRR cité par Starter Story, non vérifié), Plausible (1 M$ d'ARR selon son blog), Hootsuite | Plausible : preuve qu'un analytics simple se vend |
| Générateurs | Appy Pie | no-code historique, prix divergents |

Lignes approfondies au passage 6 (15) : Astro, Rork, Kochava, fastlane, Emergent (100 M$ d'ARR, estimation Sacra fév. 2026 ; série C de 130 M$ à 1,5 Md$ en juillet 2026), Replient, Aptabase, Appcircle (~2 M$, Latka), ASOMobile, Draftbit, Customer.io (plus de 100 M$ d'ARR, annonce du CEO sept. 2025), Airship, Gummicube (donnée Latka de 2018 seulement), UXCam, Countly (~5,1 M$ en 2025, Latka). Aucun des 24 nouveaux n'est prouvé à plus de 10 k$/mois côté indés, à part les revenus cités ci-dessus.
Trous restants : Reddit toujours introuvable ; avis indépendants rares ; acteurs ≥10 k$/mois prouvés peu nombreux côté indés ; un seul WebSearch par acteur sur les 24 nouveaux (à approfondir au prochain passage : Product Hunt, iubenda, Termly, Geeklab, Nami ML, Polar).

## Ajouts du passage 7 (24/11/2026) : 25 acteurs, total 202
| Catégorie | Nouveaux acteurs | Lecture |
| --- | --- | --- |
| Tests A/B de fiche et Apple Ads | Storemaven (~34,6 M$/an, estimation StartupHub, propriété de Zynga depuis 2022), Astra (Redbox Mobile) | Storemaven = référence entreprise sur devis ; aucun outil abordable pour indé : trou |
| Veille d'apps | Apptopia (~15,9 M$/an, estimation Latka oct. 2024, divergente selon sources) | cher et sur devis, comme Sensor Tower |
| ASO | ASOScan (de 15 à 299 $/mois selon TrustRadius), TheTool (dès ~34 € selon Capterra) | petits acteurs sans revenu ni avis significatifs |
| Lancement | Launching Next (soumission gratuite) | annuaire de lancement de plus |
| Confidentialité | TermsFeed | politique de confidentialité d'app : trou « politique liée à la fiche App Store » toujours ouvert |
| Feedback / changelog | Beamer, Frill, Sleekplan | adjacents ; reproches souvent tirés de pages de concurrents (biaisés) |
| Réseaux | Pallyy, SocialBee | SocialBee sans plan gratuit, dès 29 $/mois |
| UGC / visuels / démo | TopView AI, Shots.so, SwiftShip Previews (dès 29 $ en achat unique, Setapp) | mockups et vidéos app preview : peu d'acteurs, avis quasi inexistants |
| Expérimentation et flags | Statsig, LaunchDarkly, GrowthBook, ConfigCat, Smartlook | adjacents côté dev ; paliers gratuits généreux, pas un terrain pour Appolyn |
| Générateurs / CI-CD | Fastshot (génère de l'Expo), Capgo (mises à jour live Capacitor, dès 12 $/mois) | Fastshot confirme le chemin « IA → Expo → store » |
| Localisation | Transifex (dès ~135 $/mois), Weblate (open source), Lingo.dev (IA, usage) | Lingo.dev : localisation IA pour développeurs, aucun ne vise les métadonnées App Store |

Lignes approfondies au passage 7 (15, aucune n'était encore marquée « à approfondir », choix des plus maigres) : Siteify, Tenjin, Courier, Peerlist Launchpad, TestFlight, Landico, Publer, MakeUGC, AppSkale, AppReply, MoEngage, Hypefury, Novu, ASA Agent, Fider. Fiches écrites : app-radar, appbot, applaunchpad. Correction : le revenu TrustMRR cité pour AppLaunchpad concernait « applaunchpage », un autre produit, et a été retiré ; App Radar : le rachat par SplitMetrics (16/11/2023) est confirmé par la presse, la « faillite » de CB Insights ne l'est pas.
Trous restants : aucun nouvel acteur « landing pages d'apps » trouvé ; Reddit introuvable ; revenus presque tous inconnus ; 202 acteurs sur 300 à 500.

## Ajouts du passage 8 (25/11/2026) : 24 acteurs, total 226
| Catégorie | Nouveaux acteurs | Lecture |
| --- | --- | --- |
| Landing pages / pré-lancement | Launchrock (20,75 à 29 $/mois selon sources), Landingsite.ai (4 à 12 $/mois, divergent) | génériques ; aucun ne lit les vraies données de la fiche App Store : trou toujours ouvert |
| Kit presse | Pressdeck (49 $ à vie sur AppSumo, 6,66 à 10 $/mois ailleurs) | produit récent, sans avis ; kit presse « d'app » reste quasi vide |
| Mockups / vidéos | Placeit (14,95 $/mois selon la plupart des listings), Smartmockups (existence du site à reconfirmer, une entrée Trustpilot le dit fermé) | génériques, reproches Trustpilot/BBB pour Placeit |
| UGC / créateurs | Trend.io (dès 100 $ G2 ou 550 $ FindClout), Cohley (sur devis) | marchés de créateurs pour marques, pas pour apps indés |
| Avis d'apps | ReplyArgus (lancé juillet 2026, dès 9,99 $/mois, une seule source) | concurrent direct des réponses IA ; domaine à confirmer |
| Générateurs d'apps IA / no-code | RapidNative, a0.dev, Bravo Studio | petits acteurs, peu d'avis indépendants ; le chemin « IA → Expo → store » se confirme |
| Crash / qualité | Bugsee (~18 avis G2), Shipbook | peu de reproches documentés |
| Push | Batch (prix opaques, 149 $/mois à 1 000 EUR/mois selon sources), WonderPush | marché entreprise, prix non publics |
| Beta-testing | Testers Community (testeurs payants, règle des 12 testeurs de Google Play) | demande réelle côté Android ; hors périmètre iOS d'Appolyn |
| ASO / Apple Ads | Applyra (domaine non confirmé), Asapty (sans prix public) | outils d'ASO pour indés : segment encombré |
| Analytics / abonnements web | AppMetrica (Yandex, gratuit ; données stockées en Russie, sujet de réputation), FunnelFox (web-to-app, pas de prix public) | FunnelFox confirme la vague web-to-app |
| Localisation | Applanga (devenu GlobalLink Strings, TransPerfect), Localizely | orientés fichiers de chaînes, pas métadonnées App Store |
| Outils d'indés | Loops (~731 k$/an selon Latka, lecture divergente), Crisp (« eight-figure ARR » cité par un podcast, non vérifié) | e-mail produit et support : adjacents |

Lignes approfondies au passage 8 (15, aucune n'était marquée « à approfondir », choix des plus maigres) : Lemon Squeezy, Buddy, Knock, Softr, CircleCI, Paddle, Heap, Pusher Beams, Apptica, Ignite, Fazier, Collabstr, Median, Canny, Featurebase.
**Alerte : Lemon Squeezy** serait annoncé en arrêt (inscriptions fermées ; paiements stoppés le 31/03/2027 avec migration vers Stripe Managed Payments) d'après des sources secondaires dont des concurrents (checkoutpage.com, dodopayments.com, techstartups.com, mjtsai.com du 19/11/2026) : annonce officielle non lue, à reconfirmer. Si vrai : même scénario que Glassfy, des clients orphelins à capter.
Fiches écrites : flutterflow, mobileaction, bolt, qonversion. Aucune fiche de plus de 60 jours (les plus anciennes datent du 18/11/2026).
Trous restants : Reddit introuvable ; revenus presque tous inconnus ; aucun WebFetch concluant (tout par extraits WebSearch) ; 226 acteurs sur 300 à 500.

## Ajouts du passage 9 (26/11/2026) : 25 acteurs, total 251
| Catégorie | Nouveaux acteurs | Lecture |
|---|---|---|
| Veille d'apps / tableaux de bord indés | AppGoblin (open source Apache-2.0, 0 à 299 $/mois), Apps Finboard (revenus + coûts Google Ads / Apple Ads, profit net par app), IndieBuddy (tableau de bord solo dev : avis, ASO, revenus, vu sur Product Hunt) | trois jeunes concurrents directs de la vision « un seul endroit » ; aucun avis solide, aucun revenu prouvé |
| ASO / Apple Ads | SearchMan (dès 25 $ par app, AppGrooves), AdCider (enchères Apple Ads automatisées, essai 14 jours) | peu d'avis (0 sur G2 pour AdCider) |
| Avis et réponses IA | Rewo, RevBell (app macOS barre de menus, Trousseau) | prix plancher très bas (Rewo dès 9 $/mois selon Capterra), aucun avis client |
| Privacy / consentement | consentmanager (SDK mobile dès 49 €/mois, avis Trustpilot 1 étoile sur le SDK), AppConsent (SFBX, dès 15 €/mois) | catégorie neuve pour la base ; lien avec les exigences Apple (ATT, privacy labels) |
| Rétention d'abonnements / web-to-app | Churnkey (cancel flows, prix opaque 199 à 399 $/mois selon sources), Appcharge (jeux, levées de 26 M$ puis 58 M$) | web-to-app visé surtout par les jeux ; l'indé abonnement reste peu servi |
| Qualité et outillage Xcode | Emerge Tools (taille d'app, racheté par Sentry en 2025 selon CB Insights), Tuist (open core, cache de build), Maestro (tests UI, 0,10 $/flow run) | outils de dev natifs : se brancher plutôt que concurrencer |
| Localisation | SimpleLocalize (dès 12 $/mois) | prix d'entrée bas face à Crowdin et Lokalise |
| Beta / distribution | Applivery (G2 4,8 environ 40 avis, dès 2 €/user/mois) | orienté entreprise / MDM |
| Analytics / CDP | Segment (Twilio) | facturation par MTU critiquée |
| Générateurs d'apps no-code / IA | Dreamflow (Flutter, avis 2,5/5 chez Nubia Magazine), AppMySite (WordPress, dès 69 $/mois), BuildFire (dès 165 $/mois, Capterra 4,4/5 sur 129 avis) | modèles à crédits ou à prix agence : l'indé reste mal servi |
| Réseaux / lancement / vidéo | Tweet Hunter (X), Ayrshare (API sociale), DevHunt (lancement outils dev), Screen Studio (démos, licence à vie retirée), Captions (Trustpilot 1,5/5 sur 96 avis) | Ayrshare = brique API possible pour la programmation de posts |

Lignes approfondies au passage 9 (15, les plus maigres) : Diawi, TelemetryDeck (grille de juillet 2026 : gratuit 50 000 événements/mois, Indie 9 €), Apple Ads (plafond Basic 10 000 $/app/mois selon Apple), TestApp.io, TestFairy, Xcode Cloud, ASO.dev, Replit, Datadog RUM, presskit.gg, Hootsuite (Advanced 399 $/utilisateur/mois), Capawesome, Thunkable, Appalize, Appy Pie.
Trous restants : UGC pour apps (un seul ajout), tests A/B de fiche store (rien de nouveau), kit presse d'app, Reddit, revenus : aucun des 25 nouveaux n'a de revenu sourcé (ceux ≥10 k$/mois prouvés restent rares côté indés).

## Ajouts du passage 10 (27/11/2026) : 27 acteurs, total 278
| Catégorie | Nouveaux acteurs | Lecture |
|---|---|---|
| UGC et créateurs pour apps | Influee (abonnement + 10 % de frais, 229 à 999 $/mois selon source ; App Store 3,88/5 sur 196 avis), The Social Cat (99 à 299 $/mois), Minisocial (2 500 $ pour 25 influenceurs), HourlyUGC, NanoSocial, Statusphere | catégorie la moins remplie jusqu'ici : 6 acteurs, tous orientés marques e-commerce, très peu spécifiques aux apps ; aucun revenu sourcé |
| Vidéos d'App Preview et screenshots | PreviewKit, StoreCut, StoreView (apps Mac/iOS, URL = fiche App Store), Launchmatic | outils d'indé à achats intégrés ; trou : aucun ne lie la vidéo à la fiche multilingue |
| Découverte et communautés d'indés | iOS Dev Weekly (newsletter, ~10 k$/mois estimation tierce non vérifiée), Hacking with Swift, Indie Hackers, Beta Family (testeurs), Mobbin (bibliothèque de captures d'apps) | canaux de distribution plus que concurrents : où publier le lancement d'Appolyn |
| Revenu d'indés | Gumroad (~21 M$ de revenu selon un titre Sacra, date non vérifiée), Buy Me a Coffee (5 % de frais, plan gratuit) | |
| Attribution / support / qualité | Airbridge (MMP), Helpshift (support in-app), Rollbar (gratuit 5 000 occurrences), Bitdrift (observabilité mobile) | |
| Localisation | POEditor, Smartling (entreprise, Capterra 3,4/5 sur 18 avis) | |
| Réseaux, ASO, générateurs IA | Mixpost (open source auto-hébergé), ASO World (vend avis et installs : à éviter côté règles des stores), Sleek (design d'écrans mobiles par IA, 20 109 $ de MRR selon TrustMRR, divergent : 15 091 $ selon ShipByData), Magically (mince, non vérifié) | Sleek est le seul ajout avec un revenu ≥10 k$/mois sourcé |

Lignes approfondies au passage 10 (15) : AppTweak, Superwall, RevenueCat, NewAppLander, ProfitWell, IndieBuddy, Outrank (~1 M$ d'ARR selon Indie Hackers, trackers tiers 1,4 à 3 M$), Baremetrics (~1,5 M$ Latka, contredit par d'autres sources), BetaTesting, SearchMan, Geeklab (~720 k$/an en 2023, Latka), Apps Finboard, AppConsent, Postback, Bugfender (~500 k$ d'ARR selon HackerNoon, ancien ; rachat par Guardsquare signalé le 10/11/2026, source unique à recouper).
Trous restants : tests A/B de fiche store et kit presse d'app (aucune nouveauté trouvée), Reddit, revenus ≥10 k$/mois prouvés.

## Passage 11 (28/11/2026) : 27 acteurs ajoutés (total 305), 15 lignes approfondies
| Catégorie | Nouveaux acteurs | Lecture |
|---|---|---|
| Générateurs d'apps IA | Base44 (Wix ; ~59 M$ d'ARR fin 2025, 100 M$ début 2026 selon Wix, >200 M$ août 2026 estimation Sacra à confirmer ; l'app mobile est un wrapper web view), Famous.ai (Trustpilot 4,2/5, 855 avis), OnSpace.AI, Woz (seed 6 M$, oct. 2025) | Base44 est le plus gros acteur ajouté ; la part « vraie app native » reste le trou |
| Landing pages, waitlist, presse | Waitlister, AppLandr, SwipePages, Prefinery, Press Kitty (orienté jeux) | kit presse pour apps : toujours un seul acteur trouvé, et il vise les jeux |
| Tests A/B de fiche store | Apple Product Page Optimization, Google Play Store Listing Experiments | natifs et gratuits : tout outil tiers doit apporter mieux (IA, lien avec la localisation) |
| Avis et revenus d'abonnements | Replynx, AppSpeaker (Google Play seul), RCKit, RCMate, RevenueDot (alternative open source à RevenueCat) | beaucoup de petits dashboards RevenueCat tiers : la demande d'un tableau de bord lisible existe |
| ASO / veille | Kwrds, App Store Monitor (Apify) | suivi de rang à petit prix |
| Qualité, attribution, onboarding | Drizz (seed 2,7 M$), Quash, Redirectly, Respectlytics, AppUFO (xcstrings), FlwKit | micro-outils d'indés nombreux, quasi aucun revenu prouvé |
| UGC, feedback, bêta | Archive (e-commerce), FeedbackWall, BetaDrop | |

Lignes approfondies au passage 11 : NanoSocial, HourlyUGC, Magically, iOS Dev Weekly, Bitdrift, Smartling, Indie Hackers, Minisocial, ShipFast, Plausible, Beta Family, Sleek, Parity Deals, RevBell, Raygun. Seul revenu ≥10 k$/mois sourcé parmi les ajouts : Base44. Push et engagement : aucun nouvel acteur crédible. Trous : Reddit, revenus prouvés, kit presse d'app.

## Passage 12 (29/11/2026) : 27 acteurs ajoutés (total 332), 15 lignes approfondies, 3 fiches
| Catégorie | Nouveaux acteurs | Lecture |
|---|---|---|
| Générateurs d'apps IA / no-code | Same (web seulement), Codia AI (design vers code, prix divergents 19 à 29 $), Kodular (Android, gratuit selon le site), Instamobile (kits React Native), ButterKit (kit SwiftUI, Pro 99 $ unique selon un tiers), Orchids (fermeture signalée le 18/07/2026 par un annuaire, à vérifier) | beaucoup de petits acteurs, peu d'avis indépendants ; les reproches viennent souvent de concurrents |
| Push et engagement | Swrve (20 000 $/an), Notificare, WebEngage (prix très divergents), Pushy, Adbrix (IGAWorks) | marché entreprise, prix opaques : un palier indé lisible reste libre |
| Crash et qualité | GlitchTip (compatible Sentry, open source), LogRocket, Pendo (outils web/produit, pertinence mobile limitée) | GlitchTip = alternative auto-hébergée à Sentry |
| Landing pages / lancement | AppLinkr, Storepage (vus seulement sur Product Hunt) | toujours aucun outil qui lit la vraie fiche App Store |
| Beta-testing | Betatesters.io (fiche Product Hunt seule) | peu documenté |
| Outils d'indés (revenus ≥10 k$/mois sourcés) | Buttondown (~15 k$ de MRR en déc. 2022), Senja (50 k$ de MRR en oct. 2024, Indie Hackers), Bannerbear (~50 k$ de MRR en 2021 ; Latka 991 k$ de revenu 2024, estimation) | seuls ajouts avec un revenu prouvé ; chiffres anciens ou déclaratifs |
| Feedback, support, posts | Nolt, Chatwoot, Planable, FeedHive | adjacents, prix divergents |
| CI/CD, veille, web-to-app | Shorebird (code push Flutter), AppBrain (Google Play, Intelligence 75 $/mois), Xsolla Web Shop (jeux) | Shorebird confirme la demande de mises à jour sans passage en revue |

Lignes approfondies au passage 12 (15, aucune « à approfondir ») : Rollbar, POEditor, Batch, WonderPush, Nami ML, Shake, Alchemer Mobile, Asolytics, JoinBrands, Buy Me a Coffee, Gumroad (21 M$ en 2023 selon Sacra, 12,18 M$ en 2024 sur sa fiche, Latka 23,8 M$ : divergent), Mixpost, Helpshift, CleverTap, Statusphere. Fiches écrites : emergent, sentry, postiz.
Trous restants : UGC pour apps (aucun ajout), kit presse d'app, Reddit, revenus ≥10 k$/mois prouvés (rares côté indés), tous les ajouts viennent d'extraits WebSearch.


## Ajouts du passage 13 (30/11/2026) : 27 acteurs, total 359
| Catégorie | Nouveaux acteurs | Lecture |
|---|---|---|
| Support et feedback in-app | Gleap (ARR à 7 chiffres déclaré, IndieHackers), Usersnap (~6,5 M$/an, Latka) | adjacent, aucun lien avec les stores ; trou : avis App Store + feedback in-app dans le même fil |
| Deep links et QR | Short.io, Bitly (100 M$ d'ARR, communiqué), Rebrandly (estimations contradictoires), Uniqode | généralistes ; peu de données sur le mobile ; trou : liens d'attribution simples par fiche d'app |
| Kits presse | Prezly (~4 M$/an, Latka, ancien) | PR généraliste : le kit presse pensé pour apps reste libre |
| Finance d'abonnements | Chargebee (revenu non vérifié) | facturation SaaS, pas mobile ; ChartMogul (fiche) traite App Store/Google Play comme sources parmi d'autres |
| Beta-testing, Apple Ads, icônes, revenus d'indés | Updraft, AdPilot, AppIconGenerator, Hoopvia | niches jeunes, domaines propres non confirmés |
| Paiements MoR (web-to-app) | Creem (5 k$ MRR déclaré AppSumo, seed 5 M€), Dodo Payments | alternatives à Paddle/Lemon Squeezy pour indés |
| Canaux d'indés | Mobile Dev Memo, Indie App Santa | canaux de découverte et d'achats médias, pas des concurrents |
| CI/CD | Semaphore, Cirrus CI, Expo EAS (fiche) | EAS : Series B 45 M$ (avril 2026, selon la fiche), EAS Observe GA août 2026 : Expo glisse vers le suivi post-publication |
| Notifications | SuprSend, Engagespot, MagicBell | infrastructure multicanal, prix à l'usage |
| Réseaux sociaux | Loomly, SocialPilot, Vista Social, Metricool (fiche) | marché saturé ; Metricool a MCP gratuit et rapports PDF |
| Localisation | Locize, LingoHub | TMS généralistes |
| UGC | UGCfy AI | un de plus, sourcing faible |

Constat : aucun des 27 nouveaux n'a de revenu ≥10 k$/mois solidement sourcé hors Bitly, Usersnap, Prezly, Short.io, Rebrandly, Gleap (chiffres Latka/IndieHackers, parfois anciens). Les trous de catégories restent : kit presse d'app, générateurs d'apps IA récents, analytics/attribution pour indés, mockups, Reddit.


## Ajouts du passage 14 (01/12/2026) : 23 acteurs, total 382
| Catégorie | Nouveaux acteurs | Lecture |
|---|---|---|
| Landing pages | Leadpages, Unbounce, Instapage | généralistes web, chers (G2 : prix élevé) ; revenus tiers très divergents (Unbounce 23 à 50,9 M$/an selon sources) ; aucun ne lit les données d'une fiche d'app : trou confirmé |
| Presse / relations presse | Muck Rack (~108 M$ d'ARR, Sacra, avril 2026), Prowly (G2 4,2 sur 113 avis) | le PR généraliste est un gros marché mais cher et sans lien avec les apps : le kit presse d'app reste libre |
| UGC et créateurs | Foreplay (bibliothèque de pubs, pas de génération), Poppy AI (~400 k$/mois déclaré, Starter Story, non audité) | Poppy AI : seul revenu ≥10 k$/mois côté UGC, divergent selon sources |
| Preuve sociale / avis | Testimonial.to (fondateur solo, ~2,4 M$ en 2024 selon Latka, estimation) | modèle simple et rentable : à imiter pour les avis sur le site d'app |
| Tests mobiles (device cloud) | BrowserStack (~230 M$ en 2025, Sacra), Sauce Labs (66 à 92 M$/an, estimations), Kobiton, Appetize | gros marché, jugé cher pour indés (G2, Capterra) ; Appolyn n'y entre pas, il peut juste lier |
| Générateurs d'apps / web vers app | MobiLoud (~1,2 M$ en 2025, Latka seul ; dès 399 $/mois), Despia (intégrations RevenueCat et OneSignal), Tempo Labs (seed 5 M$, React Native via Expo) | « site → app » et IA convergent vers Expo/RevenueCat : brancher, pas concurrencer |
| ASO récents | ASOTools (G2 4,8 sur 19 avis, page vendeur), ASO Meter (audit IA, modèle crédits), ASO Studio (app Mac, pages /vs/ programmatiques) | marché ASO bas de gamme très encombré, revenus nuls ou faibles vérifiés (TrustMRR) |
| Paywalls et abonnements | Nuxie (concurrent Superwall, pages comparatives), BillDog (0,50 % annoncé contre 1 %, vendeur) | la guerre des frais de revenu s'ouvre sous RevenueCat ; sources vendeur uniquement |
| Screenshots / mockups | AppMockup Generator (593 $ sur 30 jours, TrustMRR, listé à vendre), Screenshot Bro (185 $ sur 30 jours, TrustMRR) | beaucoup de petits outils à revenu faible : la valeur est dans la publication, pas dans l'image |
| Analytics privacy-first | AppGlance (gratuit jusqu'à 100 k événements, vendeur) | de plus en plus d'alternatives à TelemetryDeck |

Lignes approfondies au passage 14 (15, aucune « à approfondir ») : Bloxks, Instamobile, Orchids (possiblement arrêté le 18/07/2026, un annuaire seulement), FlwKit, BuildFire, RCMate, AppBrain, Same, Updraft, Localazy, Swrve (racheté par MessageGears en janv. 2023), SplitMetrics Acquire, Uneed, Localizely, AdPilot. Fiches écrites : bitrise, codemagic, replit.
Constat : aucun des nouveaux indés n'a un revenu ≥10 k$/mois solide ; seuls des gros acteurs établis (BrowserStack, Sauce Labs, Muck Rack) et Poppy AI (déclaratif) dépassent. Trous restants : Reddit, revenus d'indés prouvés, analytics/attribution pour indés, vérification directe des sites (tout vient de WebSearch).

## Ajouts du passage 15 (02/12/2026) : 21 acteurs, 15 lignes approfondies
| Catégorie | Nouveaux acteurs | Lecture |
|---|---|---|
| Réponses IA aux avis App Store | Vink, AppReviews.ai, Review Agent (StoreCopilot) | trois petites apps iOS/Mac sans site confirmé, peu d'avis : la catégorie se remplit d'outils d'indés ; Appolyn y répond déjà dans le même outil que l'ASO |
| Finance et métriques d'abonnements | RevPilot, MRR.io | alternatives à Baremetrics pour indés ; RevPilot annonce un gratuit sous 10 000 $ MRR (prix divergents) |
| Générateurs d'apps IA | AppX (≈3 000 $ MRR, extrait TrustMRR non vérifié), iSwift.dev (≈810 $ MRR, non vérifié) | niches React Native/Expo et SwiftUI natif, petits revenus |
| CI/CD et publication | RocketSim, App Store Connect CLI (asc), ShipNotes, Ship Happens | outillage Xcode et automatisation App Store Connect : zone de recouvrement directe avec le publication-en-un-clic d'Appolyn |
| Mockups et screenshots | MakeShots, ListingShots, AppGrowthKit (≈163 $ MRR) | encore des générateurs d'images à très faible revenu |
| Autres | PaywallPro (paywalls), UGCMade (UGC IA), TesterBuddy (beta-testing), OpenPanel (analytics open source), QR TIGER (QR dynamiques), Kickstart de Paul Hudson (planification de lancement), Wily (Apple Ads) | |

Constat : aucun des 21 n'atteint 10 000 $/mois avec une source ; les 10 k+ restent chez les acteurs établis. Trous persistants : Apple Ads (un seul nouvel acteur, peu d'infos), deep links dédiés indés, annuaires de lancement, programmation de posts et pré-lancement (rien trouvé ce passage). Lignes approfondies : Instapage, UGCfy AI, Unbounce, SocialPilot, Locize, Rebrandly, Cirrus CI (arrêt annoncé le 1er juin 2026 selon sources secondaires, à confirmer), Leadpages, Engagespot, Muck Rack, MagicBell, LingoHub, Loomly, Uniqode, ASO Meter.

## Ajouts du passage 16 (03/12/2026) : 28 acteurs
| Catégorie | Nouveaux acteurs | Lecture |
|---|---|---|
| Programmation de posts pour indés | Post Bridge (≈32 k$ sur 30 jours, TrustMRR juin 2026, seul acteur ≥10 k$/mois prouvé du lot), Zernio (ex Late, API) | les petits outils verticaux « posts vidéo courts » gagnent de l'argent face à Buffer et Later ; Later a pivoté vers l'influence (rachat de Mavely) |
| Deep links et liens | ChottuLink (gratuit jusqu'à 25 000 MAU), LinkHopp, OpeninApp | après Firebase Dynamic Links, l'offre gratuite est la norme : Appolyn ne peut pas facturer ses liens seuls |
| Annuaires de lancement | Tiny Startups, Startup Fame, SideProjectors, Turbo0 | surtout des annuaires à backlinks ; revenus contradictoires (Tiny Startups sur TrustMRR) |
| Revenus et communautés d'indés | Starter Story (≈1,1 M$/an en 2023, déclaré), CatMRR (revenus via API RevenueCat), Indie App Accelerator | CatMRR : preuve de revenus d'apps par connexion directe, ce qu'Appolyn pourrait afficher |
| Abonnements / analytics légers | Iaptic (validation de reçus), AppBoom (attribution Apple Ads sur iOS) | niches à micro-prix |
| Générateurs d'apps no-code | Tapcart (Shopify, ≈250 à 1000 $/mois), GoodBarber, Shoutem, Blink | segment e-commerce et agences, cher ; pas notre cible indé mais prouve la valeur du « tout en un » |
| Localisation, engagement, UGC | Smartcat, Gridly, Iterable, HeyGen (200 M$ ARR annoncé), Upfluence, Aspire | enterprise ; HeyGen est le seul géant (déclaration éditeur) |
| Finance d'abonnements, crash | Recurly, Orb, Lago, BugSplat | orientés SaaS web, peu pertinents pour des indés iOS |

Trous restants : Apple Ads (tous les outils trouvés étaient déjà listés), ASO/mots-clés, screenshots, avis d'apps et CI/CD mobile (non couverts ce passage), Reddit, revenus d'indés prouvés ≥10 k$/mois.

## Ajouts du passage 17 (04/12/2026) : 30 acteurs, total 461
| Catégorie | Nouveaux acteurs | Lecture |
|---|---|---|
| ASO et mots-clés (outils d'indés, MCP) | Asoly (app Mac + MCP, Pro 9,99 €/mois selon miroirs, non confirmé), aso-mcp (PyPI, MIT, gratuit), App Store Operator, Lite ASO, KeyASO, Appcompete ASO, HackTheStore | vague d'outils ASO locaux ou MCP gratuits à 0-10 € : le mot-clé seul devient une commodité, la valeur d'Appolyn doit être la publication multilingue et le reste du cycle |
| Veille d'apps | PageCrawl (alertes de changement de fiche store) | surveillance de pages générique, pas pensée app |
| Revenus d'indés vérifiés | Scrappy Startups, Unicorne (sur base TrustMRR), StartupRank, BeliveMRR, MakerLead | clones et classements autour de TrustMRR (fiche écrite) : tous lisent Stripe, aucun l'App Store Connect |
| Avis | Rwiz AI (289 $ paiement unique selon G2, 89 $ selon d'autres) | prix unique, concurrence directe des réponses IA d'Appolyn |
| Communautés | Reddit r/iOSProgramming | canal de diffusion, pas un produit |
| Landing pages / sites | Webflow (~280 M$ 2024, Sacra), Tilda | généralistes, grosses bases ; aucune liaison aux données d'app |
| Réseaux sociaux | Sprout Social (~457,5 M$ 2025, source secondaire), Agorapulse, Sendible | gamme entreprise/agences, chère ; hors cible indé |
| CI/CD et tests mobiles | Buildkite, Moropo (tests Maestro sans Mac) | Moropo cible les équipes Expo |
| Analytics web privacy | Fathom (~1 M$/mois, estimation Starter Story), Simple Analytics (34,4 k$ MRR, page Open Startup), Matomo | pour le site d'app d'Appolyn ; modèle « open startup » à imiter |
| Localisation | DeepL, Localise.biz | traduction brute : Appolyn ajoute le contexte App Store |
| Kit presse | Qwoted (mise en relation journalistes-experts) | piste d'outreach, pas un kit |
| IA générative | v0 (Vercel), Higgsfield (~230 M$ ARR, Sacra) | v0 : générateur d'UI web ; Higgsfield : vidéos IA pour pubs |

Fiches écrites ce passage : PostHog, TrustMRR, Braze. Braze : 738,2 M$ de revenu FY26 (+24,4 %), contrat médian ~88,5 k$/an selon Vendr, hors cible indé. Écartés : Mocha (fermeture au 01/08/2026 non confirmée). Trous restants : Apple Ads (rien de nouveau trouvé), screenshots, CI/CD mobile, vrais revenus ≥10 k$/mois d'apps iOS indés avec preuve.


## Ajouts du passage 18 (05/12/2026) : 23 acteurs, 15 lignes approfondies
| Catégorie | Nouveaux acteurs | Lecture |
|---|---|---|
| CI/CD et tests mobiles | TestMu AI (ex LambdaTest, rebrand janv. 2026), Katalon, HeadSpin, Applitools, testRigor, Waldo (Tricentis, statut 2026 à confirmer), Buildstash (distribution de builds) | marché de tests dominé par l'entreprise, prix sur devis ; trou : tests/QA pensés pour l'indé, hors périmètre Appolyn mais à surveiller |
| Apple Ads | Cascade (70 $/mois + 10 % des dépenses, multicanal) | toujours un trou : peu d'outils Apple Ads pour indés |
| Feature flags, A/B, CDP | Flagsmith (~1,5 M$/an, estimation Latka), Unleash (série B 35 M$, mars 2026), DevCycle, Optimizely Feature Experimentation, RudderStack | outils d'équipes ; l'A/B de fiche store reste le créneau d'Appolyn |
| Support et onboarding in-app | Intercom (~400 M$ ARR, estimation Sacra), Zendesk (200 M$ d'ARR IA déclaré), Appcues, Userpilot | acteurs lourds, aucun lié à l'App Store |
| Privacy et conformité mobile | Usercentrics (Apps CMP), Didomi | prix sur devis ; trou : politique de confidentialité guidée pour indés |
| Screenshots | Appshots (183 $ MRR, TrustMRR) | micro-acteur, prix d'entrée 8 $/mois |
| Landing pages | Dorik (G2 4,6/5, dès 49 $/mois selon Capterra) | généraliste |
| Communautés | MicroConf (Connect dès 49 $/mois) | canal de diffusion pour indés |
| Générateurs d'apps IA | Softgen (33 $/an + IA à l'usage) | vibe coding généraliste |

Lignes approfondies : HackTheStore, Lite ASO, KeyASO, Appcompete ASO, PageCrawl, Qwoted, Localise.biz, Higgsfield (revenu annualisé 700 M$ déclaré à la levée d'août 2026), Moropo, Rwiz AI, Fathom, Tilda, Sendible, Buildkite (~17,9 M$, Latka), Reddit r/iOSProgramming. Fiches écrites : Mixpanel, Amplitude (FY2025 343,2 M$), Firebase Crashlytics. Trous restants : Apple Ads, générateurs d'apps IA (aucun ajouté), attribution et push pour indés, revenus ≥10 k$/mois prouvés d'apps iOS indés.


## Ajouts du passage 19 (06/12/2026) : 27 acteurs, total 510, 15 lignes approfondies
| Catégorie | Nouveaux acteurs | Lecture |
|---|---|---|
| Générateurs d'apps IA et no-code | Dyad (local, open source), Hostinger Horizons (web apps responsives seulement, pas d'app native App Store selon la FAQ Hostinger), AppNative, Greta (identité à confirmer : plusieurs produits du même nom), Zite (web, outils internes) | seul Dyad/AppNative visent vraiment le mobile ; le « build → store » reste ouvert pour Appolyn |
| Apple Ads | Adoya, PeakASA, ASAPilot | trois petits outils d'enchères/monitoring, aucun avis indépendant trouvé ; les URL sont des pages Product Hunt ou de préproduction |
| Attribution et deep links | Trackier (>5 M$/an déclaré), Affise MMP (~11,3 M$ en 2024, Latka), URLgenius | MMP d'affiliation orientés performance, hors cible indé |
| Push | Reteno, Gravitec (web push seulement) | peu pertinents pour des indés iOS |
| Revenus d'indés iOS prouvés | Cal AI (~2 M$/mois début 2025 ; chiffres d'interviews, TechCrunch dit ne pas pouvoir les valider), Slopes (1 M$ d'ARR en 2022, RevenueCat), portefeuille de Viktor Seraleev (60 k$/mois, Indie Hackers), MonAi (~50 k$/mois de portefeuille, Indie Hackers) | seuls ≥10 k$/mois de ce passage, tous déclaratifs |
| Screenshots / mockups | Hotpot.ai, AppShotter, Screenhance | prix lus parfois via des pages de concurrents (biais) |
| Avis | ReviewPilot (16 $/mois contre 1 500 INR selon sources), AppDesk for App Store Connect | concurrents directs des réponses IA |
| UGC, finance d'apps, lancement | viral.app, Apptally, NewSub, miSales, Indie Dev Tools | micro-acteurs, domaines non confirmés |

Lignes approfondies : BeliveMRR, MakerLead, StartupRank, Scrappy Startups, Unicorne, Applitools, Waldo, Simple Analytics, v0, aso-mcp, Appshots, Cascade, Katalon, Matomo, ListingShots. Fiches écrites : Singular (123 lignes), Baremetrics (147), Bubble (136). Correction : Baremetrics n'a pas été « racheté via Indie Hackers » mais vendu 4 M$ cash par Josh Pigford en 2020 (Indie Hackers, Startups For The Rest Of Us) ; acheteur Xenon Partners cité par Webrazzi seulement.
Trous restants : Apple Ads (outils trop récents pour avoir des avis), générateurs d'apps natifs iOS, kit presse d'app, revenus d'indés vérifiés par une source indépendante. Base à 510 acteurs : le plafond de 500 est atteint, prochains passages = qualité et fiches.

## Ajouts du passage 20 (07/12/2026) : 21 acteurs, total 532
| Catégorie | Nouveaux acteurs | Lecture |
|---|---|---|
| Générateurs d'apps natifs iOS par IA | Bitrig, Superapp, Nativeline (Swift/SwiftUI) ; CatDoes (React Native/Expo) | trou « natif iOS » partiellement comblé ; aucun revenu trouvé, prix divergents, domaines propres non confirmés pour Bitrig, Nativeline, CatDoes |
| Apple Ads | Bullseye - Apple Ads Manager, Monitor and Manage Search Ads (Remote Sunrise) | apps natives de gestion Apple Ads ; aucun revenu ni avis trouvé |
| Kits presse | presskit() (dopresskit) | orienté jeux indés, toujours rien de pensé pour les apps |
| Revenus d'indés iOS prouvés | WordPal (100 k$/mois déclaré, Adapty estime 70 k$), HabitKit (28 k$ MRR fin 2025) | tous déclaratifs ; seuls acteurs ≥10 k$/mois de ce passage avec Survicate (5 M$ ARR annoncé) et Social Champ (4,4 M$, Latka) |
| Beta-testing, deep links/QR, push | Centercode, Flowcode, Insider One | grands acteurs entreprise, peu utiles aux indés |
| Privacy et conformité | Termageddon, CookieYes | politiques et consentement : un indé en a besoin au lancement |
| Paiements web-to-app | Whop (estimation Sacra non vérifiée), Aghanim (jeux mobiles) | web shops hors store |
| Feedback et sondages in-app | Userback, Survicate | adjacent |
| Posts, mockups | Social Champ, Artboard Studio, Pixelied | génériques |

Ligne douteuse écartée : Momego et deux doublons (Indie Dev Tools, MonAi) non ajoutés.
Lignes approfondies : miSales, MakeShots, MonAi, Indie Dev Tools (corrigé : annuaire d'outils sur Product Hunt, pas un kit presse), LinkHopp, Sprout Social, DeepL, Testimonial.to, AppDesk, AppShotter, NewSub, OpenPanel, MRR.io, Seraleev, UGCMade. Fiches écrites : bloxks, product-hunt, fastlane.
Trous restants : kit presse d'app (toujours vide), Apple Ads (peu d'avis), revenus d'indés vérifiés indépendamment, avis réels sur les petits outils (souvent introuvables). Base à 532 acteurs, plafond de 500 dépassé : consolider plutôt qu'ajouter.

## Ajouts du passage 21 (08/12/2026) : 21 acteurs, total 553, 15 lignes approfondies
- Apple Ads (trou comblé en partie) : AdsKitty, AdsBuddy, Campaign Manager for App Ads, App Ads Manager : petits outils, apps iOS ou PH ; prix et avis quasi introuvables. Aucun leader indé identifié : place à prendre pour une vue Apple Ads native liée aux revenus.
- Presse : Featured.com (suite de HARO, fermé le 09/12/2024 selon une seule source) et Cision (entreprise, sans prix public). Aucun kit presse d'app dédié trouvé.
- Revenus d'indés iOS (déclaratifs, non vérifiés) : Cardstock, Momego, Connor Burd : à ne pas citer comme faits.
- Générateurs iOS natifs : Dactyl, Sketchflow.ai (prix contradictoires, domaines à confirmer).
- Paiements web-to-app : Fungies.io (5 % + 0,50 $ ou 0 % + 0,50 $ selon la page). Fiches profondes : Stripe (Managed Payments, ~7,1 % + 0,30 $ calcul Appolyn), Paddle (5 % + 0,50 $), Dub.
- Deep links : Detour, WarpLink, Dub. Posts : Tailwind, SocialBu. Analytics : Microsoft Clarity mobile, Umami (web). No-code : SAP Build Apps, Swiftspeed. Push : Optimove. Beta : BetaCircle.
- Trous restants : aucun nouvel acteur avec preuve ≥10 k$/mois ; générateurs IA mobile-first indés ; liste à consolider (plafond 500 dépassé).


## Ajouts du passage 22 (09/12/2026) : 21 acteurs, total 574, 15 lignes approfondies, fiches Gummicube, Kochava, Carrd
- Apple Ads / Search Ads (catégorie encore mince) : AppStance (optimisation IA, grille tiers Free/19 $), Catchbase (Phiture, 499 ou 1 500 €/mois selon la source), SearchAds.com (MobileAction, plan gratuit ; propriété contestée avec AppTweak), Webtonic (agence, SEO programmatique par ville). Aucun revenu prouvé.
- Veille d'apps pour indés : Appark, GapQuery (positionné agents IA / MCP, dès 49 $), GetAppNiche (39 $/mois ou 299 $ à vie, outils gratuits d'acquisition).
- No-code mobile : Andromo, AppsGeyser (modèles par type d'app), AppMaster. Trou : toujours aucun générateur IA mobile-first indé avec preuve de revenu.
- Lancement : KickoffLabs, GetWaitlist (plus de gratuit depuis juin 2025), Viral Loops (waitlists virales), Open-Launch (annuaire open source MIT). Kit presse d'app : toujours aucun acteur dédié.
- Distribution de builds et OTA : Ionic Appflow (fin de vente annoncée par des concurrents, à vérifier), AppsOnAir, Loadly.io, Zunoy AppShare. Push : Notifee (maintenance incertaine). Avis : PlayReply, ReplyToAppReviews (quasi sans données).
- Écarté : Similarweb App Intelligence (ex-42matters) = doublon de la ligne Similarweb.
- Lignes approfondies : AdsBuddy, Slopes, Apptally, App Store Operator, App Ads Manager, Hotpot.ai, Adoya, SocialBu, Screenhance, TestMu AI, AppMockup Generator, Vink, OpeninApp, Affise MMP, Campaign Manager for App Ads.
- Trous : revenus prouvés d'indés (aucun ajout ≥10 k$/mois), kit presse d'app, avis réels sur les petits outils ; liste au-dessus du plafond de 500, à consolider.

## Ajouts du passage 23 (10/12/2026) : 28 acteurs, total 602, 15 lignes approfondies, fiches Phrase, ASOMobile, Hootsuite
| Catégorie | Nouveaux acteurs | Lecture |
|---|---|---|
| Monétisation publicitaire in-app | AppLovin (MAX), Google AdMob, Unity LevelPlay, Appodeal, Liftoff, InMobi | catégorie jusque-là absente : revenu d'apps gratuites, adjacent aux paywalls ; Appolyn ne la couvre pas |
| SEO généraliste | Ahrefs, Semrush, Surfer SEO, SE Ranking | outils que les indés utilisent pour leur site et blog ; pas d'angle app |
| Vidéo courte et affiliation | OpusClip, Submagic, Rewardful, FirstPromoter | promotion d'app par clips ; parrainage/affiliation pour SaaS |
| Générateurs d'apps IA | Newly, Choicely | Newly = générateur mobile-first ; trou : aucun ne mène au lancement |
| Rétention d'abonnements | ProsperStack, Churn Buster | cancel flows et relance de paiements ; peu pensés pour les abonnements App Store |
| Support et e-mail | Help Scout, Plain, Kit, beehiiv, MailerLite | outils d'indés généraux ; Kit seul avec revenu sourcé (Sacra, ~52 M$ ARR 2025) |
| Icônes | Icon Composer (Apple), Cloudinary App Icon Generator, IconDino, Iconic | l'outil officiel Apple est gratuit : ne pas concurrencer, relier |
| Indé avec revenu | AppSignals (7 $/mois, TrustMRR) | aucun acteur ≥10 k$/mois prouvé dans ce lot hors Kit |

Fiches : Phrase (TMS, pas de connecteur App Store Connect trouvé, donc trou), ASOMobile (plan Indie 47 $/an-mensuel 59 $ selon concurrents, 16 outils gratuits), Hootsuite (99 à 399 $ par utilisateur, reproches : prix, prélèvements, déconnexions). Trous restants : kit presse d'app, indés iOS à revenus prouvés, générateurs d'apps natifs iOS. Au-dessus de 500 acteurs : consolidation à faire.

## Passage 24 (11/12/2026) : 24 acteurs ajoutés (total 626, bien au-delà du plafond de 500 : consolider plutôt qu'ajouter)
| Catégorie | Ajouts | Constat | Trou pour Appolyn |
|---|---|---|---|
| Push et engagement léger | NativeNotify, PushBots, Pushover | offres à bas prix pour indés, peu d'avis indépendants | notifications incluses, sans second outil |
| Feedback et support in-app | UserVoice, Sprig, Mopinion | outils d'entreprise, prix opaques ou par siège | feedback léger lié aux avis App Store |
| Beta-testing humain | Applause, Testlio | services gérés d'entreprise (Testlio : 19,47 M$ levés, cbinsights) | testeurs pour indés à prix fixe |
| No-code, web-to-app, funnels | web2wave, Heyflow, Appilix, Convertify, searchad.ai | prix divergents ; Convertify cité pour le risque de rejet Apple d'un simple site reconditionné | web-to-app et pages de lancement dans le même outil |
| Apps d'indés (preuve de marché, pas des concurrents) | Flighty, HoursTracker, Overcast | revenus seulement estimés par des tiers | aucun revenu vérifié ≥10 k$/mois ajouté |
| ASO / avis / screenshots / localisation | AppVector, TotalASO, AppSigma, ASOshots, Xlocalize, LocaFlow | outils récents, domaines et prix à confirmer ; TotalASO annonce 18 000 $ MRR (extrait TrustMRR, non confirmé) | publication multilingue en un clic reste unique |
| Crash et facturation | Measure (open source), Autumn (facturation sur Stripe) | Autumn est web et IA, pas mobile | — |
Fiches écrites : AppLaunchFlow (ASO, textes, localisation), Previewed (mockups), AppReviewBot (avis). Lignes enrichies (15) : surtout régies publicitaires (InMobi, Liftoff, LevelPlay, AppLovin), SEO généraliste (Semrush, Ahrefs, SE Ranking, Surfer), générateurs d'icônes, OpusClip, Rewardful, MailerLite, AppSignals.
Trous restants : kit presse d'app, deep links pour indés (aucun candidat nouveau, tous déjà listés), revenus d'indés iOS prouvés ≥10 k$/mois, Apple Ads.
