# Replit — Agent mobile (replit.com) — fiche du 2026-12-01

Méthode : WebFetch sur replit.com/pricing : ENOTFOUND (domaine non résolu dans la session, un seul essai, je n'ai pas insisté ; replit.com doit être autorisé dans les paramètres réseau pour aller plus loin). Aucune page n'a été lue en entier. Tout vient d'extraits de WebSearch (7 requêtes : prix, mobile et publication, avis Trustpilot/G2/Capterra, financement et ARR, intégrations, SEO, plan Starter), y compris pour docs.replit.com, donc déclaratif et favorable. Tiers lus par extrait : Trustpilot, G2, Capterra, The Register, Sacra, valueaddvc, Dealroom, SiliconANGLE, Built In, Orb, Softr, AllAboutCookies, AlternativeTo, Expo. Reddit : aucun fil trouvé. Point de départ : ligne « Replit (Agent mobile) » de liste.csv (le nom du fichier de sortie est « replient » par convention de la tâche).

## Positionnement
- Plateforme de création d'applications par IA (« vibe coding ») dans le navigateur : on décrit une idée, l'Agent écrit, exécute et déploie ; type d'app « Mobile app » disponible depuis l'accueil (docs.replit.com/replitai/building-mobile-apps ; page éditeur, auto-déclaratif).
- Mobile : apps Expo / React Native, aperçu sur téléphone via Expo Go, build cloud, soumission vers App Store Connect / TestFlight (docs.replit.com/tutorials/build-and-launch-a-mobile-app).
- Partenariat avec Expo : « Expo Launch » prend le dépôt Expo vers l'App Store (expo.dev/services/launch ; expo.dev/blog/from-idea-to-app-with-replit-and-expo).
- Cible : débutants à professionnels, équipes (liste.csv) ; plans Core pour individus, Pro jusqu'à 15 builders (docs.replit.com/help/pricing-and-plans).
- Financement : Série D de 400 M$ le 11 mars 2026 menée par Georgian, valorisation 9 Md$, soit le triple en six mois (siliconangle.com/2026/03/12 ; builtin.com ; trendingtopics.eu). Tour précédent : 250 M$ à 3 Md$ en septembre 2025, mené par Prysm Capital (techcrunch.com/2025/09/10). Divergence de nom : la ligne liste.csv parle de « levée de 400 M$ » sans tour, les sources disent Série D.
- Revenu : Sacra estime 253 M$ d'ARR en octobre 2025 ; 525 M$ annualisés en avril 2026 (sacra.com/research/replit ; valueaddvc.com/company/replit, qui donne ~300 M$ fin 2025). Objectif public de 1 Md$ d'ARR fin 2026 (projection, non un fait). TechCrunch cite 150 M$ annualisés en septembre 2025 (titre de techcrunch.com/2025/09/10) : écart avec Sacra à cette même date, non expliqué. Estimations tierces, non auditées ; pas de chiffre propre au mobile.
- Rapport avec Appolyn : touche apps et launch (création d'app et publication), pas l'ASO, la localisation, ni la santé après publication. Un utilisateur Replit est un client potentiel d'Appolyn après la mise en ligne.

## Fonctionnalités page par page
Pages vues par extrait uniquement.
- Agent : construit l'app à partir d'une description ; modes à effort et Free Mode pour l'usage courant ; confirmation avant tâche payante (docs.replit.com/billing/ai-billing).
- Mobile app : aperçu via Expo Go (QR code sur le lien de Publish, pour prévisualisation uniquement), appli Replit Android pour du natif là où disponible ; pour un build iOS natif, utiliser l'éditeur de projet sur replit.com (docs.replit.com/replitai/building-mobile-apps ; docs plans).
- Publication iOS : onglet Publishing, choix du projet Expo, connexion à Apple (compte Apple Developer avec 2FA), « Launch » crée, signe et envoie le build vers TestFlight ; la mise en ligne publique reste à finir dans App Store Connect (docs.replit.com/build/mobile-upload-ios ; tutorials/build-and-launch-a-mobile-app).
- Connectors : l'Agent lit et écrit dans des services connectés, connexion unique réutilisable (docs.replit.com/chat/connectors).
- Intégrations gérées : Stripe (paiements et abonnements), base de données PostgreSQL intégrée (docs.replit.com/features/integrations/overview).
- Collaboration : jusqu'à 5 collaborateurs en Core, 15 builders en Pro (docs plans).
- Tâches parallèles de l'Agent : 1 en Core, 10 en Pro (liste.csv ; docs.replit.com/help/pricing-and-plans pour Pro).
- Agent 4 : mentionné par liste.csv et Dealroom (dealroom.co/news/126729) ; détails non trouvés.
- ASO, captures store, avis, analytics : non trouvé.

## Onboarding
- Plan Starter gratuit sans limite de durée, crédits d'Agent quotidiens jusqu'à un plafond mensuel, Lite build uniquement, une app publiée gratuite (docs.replit.com/billing/plans/starter-plan, extrait). Montants de crédits non précisés dans les extraits.
- Core et Pro : Free Mode avec allocation renouvelée toutes les 5 heures et plafond hebdomadaire (docs.replit.com/help/free-agent-mode, extrait).
- App mobile Replit : création de compte ou connexion ; mise à niveau via Account puis Upgrade ; Pro non achetable dans l'app (docs.replit.com/billing/plans).
- Publication d'une app mobile : exige un compte Apple Developer payant (99 $/an : ce montant vient de liste.csv pour Xcode Cloud, non revérifié ici).
- Parcours d'inscription réel, nombre d'étapes : non trouvé (je ne me suis pas inscrit).

## Prix et paliers (divergences)
- Starter : gratuit, voir onboarding.
- Core : 20 $/mois ou 18 $/mois en annuel avec 20 $ de crédits mensuels non reportés (docs.replit.com/billing/plans/replit-core ; withorb.com/pricing-atlas/replit, Core 18 $ annuel au 26 oct. 2026). Capterra affiche 25 $ : probablement périmé (capterra.com/p/10011212/Replit/pricing/).
- Pro : 100 $/mois (90 $ en annuel), jusqu'à 15 builders, 10 tâches parallèles, crédits reportés 2 mois (docs.replit.com/help/pricing-and-plans ; alternativeto.net/news/2026/2/replit-restructures-plans-with-lower-core-pricing-and-launches-pro-for-advanced-teams).
- Enterprise : sur devis. Crédits supplémentaires achetables avec remises sur gros packs (docs).
- Agent à tarification selon l'effort et la complexité de la requête, y compris en mode Plan (docs.replit.com/help/pricing-and-plans) ; The Register avait déjà documenté en septembre 2025 une hausse brutale des coûts avec Agent 3 (theregister.com/2025/09/18/replit_agent3_pricing).
- Connecteurs tiers : exigent Core ou Teams selon une page, Core, Pro ou Enterprise selon une autre (docs.replit.com ; divergence).
- Prix officiel replit.com/pricing : non lu.

## Intégrations et connecteurs
- Apple Developer / App Store Connect / TestFlight pour les apps mobiles (docs).
- Expo / Expo Go / Expo Launch.
- GitHub : connecteur et contrôle de source (docs.replit.com/features/integrations/overview).
- Stripe pour les paiements ; PostgreSQL intégré. Supabase : non trouvé dans l'extrait.
- Mentions RevenueCat dans un guide de monétisation (revenuecat.com/guides/revenuecat-replit/decide-how-to-monetize, via liste.csv).
- Google Play, Firebase, analytics tiers : non trouvé.

## Ce que les utilisateurs louent (sources)
- G2 : environ 4,5/5 (g2.com/products/replit/reviews ; nombre d'avis variable, 389 vu sur une page de pagination).
- Capterra : fiche existante (capterra.com/p/10011212/Replit) ; chiffres non lus.
- Rapidité du passage de l'idée à l'app, courbe d'entrée basse pour non-développeurs (synthèse de résumés d'avis, non détaillée).
- Presse et investisseurs : valorisation 9 Md$ et croissance rapide (siliconangle.com ; sacra.com).
- Trustpilot, notes positives : non détaillées.

## Ce que les utilisateurs reprochent (sources)
- Trustpilot : 3,1 à 3,3/5 sur environ 1 425 à 1 475 avis selon la page (ca.trustpilot.com/review/replit.com ; trustpilot.com/review/repl.it) ; coûts qui explosent, avertissements tardifs, facturation après annulation, un abonnement de 20 $ consommé en une nuit par l'activité de fond de l'Agent, une app retirée sans avertissement (avis non vérifiés). Un résumé tiers vient d'emergent.sh, concurrent de Replit.
- G2 : cher, tarification confuse, frais imprévus, difficulté à estimer le coût d'un projet, résultats de code médiocres, fiabilité, support (g2.com/products/replit/reviews?rating=1).
- Capterra : 47 % des avis qui parlent de coût d'Agent sont négatifs (résumé tiers, petit échantillon, Capterra).
- The Register, sept. 2025 : coûts multipliés en un week-end d'essais ratés avec Agent 3.
- Publication iOS : compte Apple Developer obligatoire, finalisation manuelle dans App Store Connect, fonctions matérielles (caméra, push, haptique) à tester sur vrai téléphone (docs.replit.com ; liste.csv). Mise à jour de l'app iPhone Replit bloquée environ 4 mois par la revue Apple (appleinsider.com/articles/26/05/15, liste.csv).
- Reddit : non trouvé.

## Stratégie SEO (types de pages, outils gratuits, pages programmatiques, blog, mots-clés)
- Documentation très détaillée et indexée avec versions .md et traduites (docs.replit.com/.../*.md, /ja/, /pt/, /fr/, /ko/) ; changelog daté (docs.replit.com/updates/2026/02/20/changelog).
- Blog (replit.com/blog, ancien blog.repl.it) avec articles de modèles pour entreprises (replit.com/blog/business-tool-templates : 8 modèles à dupliquer).
- Galerie de modèles communautaires (repl.it/templates/community-featured) ; pages programmatiques massives non confirmées (aucune preuve trouvée dans la recherche dédiée).
- Outils gratuits SEO : non trouvé.
- Pages de prix par plan dans la doc (docs.replit.com/billing/plans/replit-core, /replit-pro, /starter-plan).
- Contenu tiers très abondant sur le prix : Softr, AllAboutCookies, Orb, Superblocks, Emergent, Capterra, AlternativeTo.
- Mots-clés visibles : replit pricing, replit mobile app, replit agent pricing, build ios app with ai, replit alternatives.
- Forte présence dans des rapports d'analystes (Sacra, SaaStr).

## Changelog récent
- Mars 2026 : Série D 400 M$ à 9 Md$ et lancement d'Agent 4 (dealroom.co/news/126729 ; siliconangle.com/2026/03/12).
- 20 février 2026 : restructuration des plans, Core à prix réduit et lancement de Pro (docs.replit.com/updates/2026/02/20/changelog ; alternativeto.net/news/2026/2).
- Mobile Agent : disponible depuis février 2025 (liste.csv) ; flux de publication iOS via Publishing/Launch dans les docs actuelles.
- Avril 2026 : 525 M$ annualisés selon Sacra et valueaddvc (estimation).
- Mai 2026 : app Replit iPhone retardée par la revue Apple (appleinsider).
- Sept. 2025 : polémique sur la tarification d'Agent 3 (theregister.com).
- Détail des autres entrées de changelog 2026 : non trouvé.

## Ce qu'Appolyn peut copier, faire mieux, éviter
- Copier : plan gratuit permanent avec plafond clair ; guides de publication pas à pas côté docs ; modèles à dupliquer ; partenariat avec l'écosystème (Expo Launch) ; docs en .md et traduites ; changelog daté.
- Faire mieux : Replit s'arrête à la soumission, alors que la valeur d'Appolyn commence là (fiche store, localisation en 22 langues, captures, avis, analytics). Accueillir les apps créées par IA avec un parcours « après le build ». Prix prévisible, sans consommation d'Agent opaque.
- Éviter : facturation à l'effort avec dépassements, avertissements tardifs, facturation après annulation ; flou entre plans et connecteurs ; dépendance à la revue Apple pour la distribution.
- Surveiller : Replit comme source d'acquisition (apps créées par Agent) et concurrent éventuel s'il ajoute des outils de lancement ; Expo Launch ; Agent 4.
- Concurrents cités : Lovable, Emergent, Bolt, Thunkable (emergent.sh/learn/, softr.io).

## Sources
- https://replit.com/pricing
- https://docs.replit.com/help/pricing-and-plans
- https://docs.replit.com/billing/ai-billing
- https://docs.replit.com/billing/plans
- https://docs.replit.com/billing/plans/replit-core
- https://docs.replit.com/billing/plans/starter-plan
- https://docs.replit.com/help/free-agent-mode
- https://docs.replit.com/updates/2026/02/20/changelog
- https://docs.replit.com/tutorials/build-and-launch-a-mobile-app
- https://docs.replit.com/replitai/building-mobile-apps
- https://docs.replit.com/build/mobile-upload-ios
- https://docs.replit.com/features/integrations/overview
- https://docs.replit.com/chat/connectors
- https://replit.com/blog/business-tool-templates
- https://expo.dev/services/launch
- https://expo.dev/blog/from-idea-to-app-with-replit-and-expo
- https://alternativeto.net/news/2026/2/replit-restructures-plans-with-lower-core-pricing-and-launches-pro-for-advanced-teams
- https://www.withorb.com/pricing-atlas/replit
- https://www.softr.io/blog/replit-pricing
- https://allaboutcookies.org/replit-pricing
- https://superblocks.com/blog/replit-pricing
- https://emergent.sh/learn/replit-pricing
- https://www.capterra.com/p/10011212/Replit/pricing/
- https://www.g2.com/products/replit/reviews
- https://ca.trustpilot.com/review/replit.com
- https://www.trustpilot.com/review/repl.it
- https://www.theregister.com/2025/09/18/replit_agent3_pricing/
- https://sacra.com/research/replit
- https://valueaddvc.com/company/replit
- https://dealroom.co/news/126729-replit-confirms-400m-series-d-at-9b-valuation-launches-agent-4-to-let-an/
- https://siliconangle.com/2026/03/12/vibe-coding-startup-replit-closes-400m-round-9b-valuation/
- https://builtin.com/articles/replit-rasies-400m-series-d-9b-valuation-20260313
- https://www.trendingtopics.eu/replit-raises-400m-tripling-its-valuation-to-9-billion-in-six-months/
- https://techcrunch.com/2025/09/10/replit-hits-3b-valuation-on-150m-annualized-revenue
- https://appleinsider.com/articles/26/05/15
