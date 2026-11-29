# Postiz (postiz.com) — fiche du 2026-11-29

Méthode : WebFetch sur postiz.com/pricing : ENOTFOUND (domaine non résolu dans la session, un seul essai, je n'ai pas insisté ; postiz.com doit être autorisé dans les paramètres réseau pour aller plus loin). Aucune page n'a été lue en entier. Tout vient d'extraits de WebSearch (7 requêtes : prix, avis G2/Product Hunt/AppSumo, changelog GitHub, intégrations/API/MCP, revenus et croissance, reproches), y compris pour les pages Postiz (postiz.com/about, postiz.com/blog, docs.postiz.com) et le dépôt GitHub gitroomhq/postiz-app, donc déclaratifs et favorables. Tiers lus par extrait : G2, Product Hunt, AppSumo, newreleases.io, Cloudron forum, superframeworks.com, Indie Hackers (page d'aperçu), toolradar, blogs comparatifs (Blotato, SocialChamp, SocialRails, Mallary), plusieurs sites d'avis à visée affiliée. La ligne Postiz de liste.csv (date_verif 2026-11-22) a servi de point de départ. Reddit : aucun fil trouvé (la recherche n'en a pas remonté, bien que le fondateur dise publier chaque version sur r/selfhosted). Capterra, Trustpilot : non trouvé. Chiffres de revenus : déclaratifs, non audités.

## Positionnement
- Planificateur de réseaux sociaux open source (licence AGPL-3.0, github.com/gitroomhq/postiz-app), auto-hébergeable ou en cloud payant. Se présente désormais comme « agentic social media scheduling platform » (postiz.com/about) ; le README parle d'outil de planification avec IA, analytics et collaboration d'équipe.
- Origine : le fondateur Nevo David (ex-ingénieur, ex-croissance chez Novu) a fermé son produit précédent Gitroom après six mois, puis ouvert Postiz en septembre 2024 (superframeworks.com/case-study/postiz, résumé de recherche). Le dépôt GitHub s'appelle encore gitroomhq.
- Équipe : une seule personne selon le même récit (juillet 2026) ; non vérifié ailleurs.
- Revenus déclarés : 145 K$ de MRR annoncés par le fondateur le 2 juil. 2026 (superframeworks.com/case-study/postiz) ; 21 K$ en mars 2026, 80 K$ en avril, 118 K$ en juin selon la même source. Divergence : Indie Hackers titre « 1,3 M$ ARR en deux ans » (indiehackers.com/post/hbMiXIoZsueV9D3L58DP) et un extrait cite 113 K$ de MRR avant la vague agents ; liste.csv cite plus de 160 K$ et près de 5000 abonnés payants, date incertaine. Rien de plus récent que juillet 2026 : non trouvé.
- Levée de fonds : non trouvé. Distribution : « l'open source n'est pas un modèle économique, c'est un moteur de distribution » (citation attribuée au fondateur, superframeworks.com).
- Moteur de croissance 2026 : repositionnement vers les agents IA (OpenClaw, CLI postiz-agent, serveur MCP) (superframeworks.com ; github.com/gitroomhq/postiz-agent).
- Cible : créateurs, petites équipes, agences, développeurs à l'aise avec Docker (liste.csv).

## Fonctionnalités page par page
Pages vues par extrait de recherche uniquement.
- Planification de posts multi-réseaux : 28+ plateformes selon la doc API (docs.postiz.com/public-api), 30+ selon Product Hunt. Réseaux nommés : X, LinkedIn (perso et pages), Facebook, Instagram, Threads, Bluesky, Mastodon (mintlify.com/gitroomhq/postiz-app) ; Nostr cité par postiz.com/compare via liste.csv. Divergence de décompte non tranchée.
- Vue calendrier : aucune source ne la décrit dans les extraits ; non trouvé.
- Éditeur visuel type Canva et assistant IA : cités par des avis G2 (via liste.csv, g2.com/products/postiz/reviews).
- Analytics et collaboration d'équipe : mentionnés dans le README ; profondeur des rapports jugée faible par des utilisateurs (voir reproches).
- Quotas IA (images, vidéos) par palier ; vidéo IA limitée en Standard (docs.postiz.com/cloud/plans.md, via résumé).
- Page agent : postiz.com/agent (CLI « Postiz for AI agents », npm install -g postiz, selon le blog Postiz, vendeur).
- Serveur MCP : outils integrationList, integrationSchema, schedulePostTool (blog Postiz, déclaratif) ; v2.20.0 ajoute OAuth2 pour MCP ; v2.25.0 parle d'un connecteur MCP auto-hébergé (newreleases.io).
- API publique : clé dans l'en-tête Authorization, limite par défaut 30 requêtes par heure ; l'API appelle « integrations » ce que l'UI appelle « channels » (docs.postiz.com/public-api/introduction.md).
- Webhooks, n8n, Make : cités par la page About ; page Make (make.com/integrations/postiz).

## Onboarding
- Essai gratuit de 7 jours cité par une seule source (blotato.com/blog/postiz-pricing) ; une autre source affirme l'absence de plan cloud gratuit permanent (aitoolsatlas.ai). Carte requise : non trouvé.
- Auto-hébergement : Docker, serveur, base, stockage, e-mail, domaine, SSL ; l'utilisateur doit obtenir lui-même les approbations des API des réseaux (README GitHub). Doc de dépannage dédiée (docs.postiz.com/self-host/troubleshooting.md : dépassement du tas Node pendant pnpm install sur petites VM).
- Un avis G2 loue une bonne documentation et des vidéos de mise en place (g2.com/products/postiz/reviews, extrait).
- Parcours d'inscription réel, étapes : non trouvé (je ne me suis pas inscrit).

## Prix et paliers (divergences)
- Cloud : Standard 29 $/mois (5 canaux), Team 39 $ (10), Pro 49 $ (30), Ultimate 99 $ (100) ; en annuel 23, 31, 39, 79 $/mois, soit environ -20 % (docs.postiz.com/cloud/plans.md ; toolradar.com/tools/postiz/pricing ; blotato.com).
- Auto-hébergement : 0 $ (AGPL-3.0), coût d'infrastructure à la charge de l'utilisateur (apis.io/plans/postiz).
- Divergence posts : Standard à 400 posts/mois selon plusieurs sources, illimité selon Blotato ; la doc officielle dit que les plans se différencient par les canaux, pas le volume (extrait).
- Membres d'équipe : aucun en Standard, illimités à partir de Team (agrégateurs).
- Divergence essai : 7 jours (une source) contre pas de gratuit permanent.
- Page officielle postiz.com/pricing : non lue (ENOTFOUND). Plaintes Trustpilot sur annulation et prélèvements inattendus rapportées par un blog tiers, non vérifiées.

## Intégrations et connecteurs
- Réseaux : voir plus haut (28+ ou 30+).
- Automatisation : n8n, Make, webhooks, API REST publique (postiz.com/about ; make.com/integrations/postiz).
- Agents : MCP (ChatGPT, Claude, Cursor, n8n cités par Product Hunt), CLI, skills pour agents (github.com/gitroomhq/postiz-agent) ; Composio (composio.dev/toolkits/postiz_mcp) et Glide (glideapps.com/integrations/postiz_mcp) proposent un connecteur tiers.
- Envoi d'e-mails : Amazon SES ajouté en v2.26.0 (newreleases.io).
- Hébergement tiers : paquet Cloudron (forum.cloudron.io/topic/13465).
- Apple App Store Connect, Google Play : sans objet / non trouvé.

## Ce que les utilisateurs louent (sources)
- G2 : 4,8/5 sur 51 avis ; « solide alternative open source » ; UI/UX, fonctions, auto-hébergement possible, le moins cher pour programmer ses contenus (g2.com/products/postiz/reviews, extrait). Un avis isolé à 3,5/5 loue l'UI mais note les limites imposées par les réseaux.
- Product Hunt : 4,1/5 sur 9 avis, puis 4,2/5 sur 10 selon la page (producthunt.com/products/postiz/reviews) : interface propre, large couverture, mélange planification/analytics/regroupement des canaux.
- AppSumo : avis 4 étoiles, communauté open source forte, auto-hébergement possible mais approbations des API à gérer soi-même (appsumo.com/products/postiz/reviews).
- Open source sans restriction de fonctions entre hébergé et auto-hébergé (G2 via liste.csv).
- Échantillons petits, plusieurs blogs comparatifs à visée affiliée : à pondérer.

## Ce que les utilisateurs reprochent (sources)
- Auto-hébergement intimidant pour les non-développeurs : serveur, base, stockage, e-mail, sauvegardes, mises à jour (extraits de sites d'avis).
- Product Hunt : pas de duplication ou de création en masse simple, white-label et fonctions client/équipe limités, reporting peu profond (producthunt.com/products/postiz?page=2).
- AppSumo : support à améliorer, stabilité douteuse (appsumo.com/products/postiz/reviews/promising-but-needs-better-support-and-381141).
- Limites de connexion Instagram, lacunes de certaines fonctions IA (un site d'avis, non confirmé).
- Pas de plan cloud gratuit permanent ; plaintes sur l'annulation (non vérifiées).
- Fiabilité des sources : socialrails.com et buildfastwithai.com attribuent des citations à Product Hunt/Capterra que je n'ai pu vérifier. Reddit : non trouvé.

## Stratégie SEO
- Blog éditeur actif : listes « Top 12 Open Source Social Media Scheduler Tools » (postiz.com/blog/open-source-social-media-scheduler), études de cas (postiz.com/blog/ai-builders-postiz-98k-month-millions-views).
- Pages de comparaison : postiz.com/compare (vs SocialBee, vs Mixpost, d'après liste.csv) ; nombreuses comparaisons tierces (blotato, postfa.st, socialrails, mallary.ai).
- Pages programmatiques : « landing pages pour chaque cas d'usage d'agent » revendiquées par le fondateur (superframeworks.com) ; non vérifié sur le site.
- Documentation indexée avec fichiers .md (docs.postiz.com/...md : index de documentation lisible par agents), signal « agent-ready ».
- Distribution : GitHub (étoiles), publication de chaque version sur r/selfhosted, mentions dans des articles OpenClaw (superframeworks.com).
- Annuaires : G2, Product Hunt, AppSumo, openalternative.co, alternativeto.net, enterprisedna.co.
- Part de trafic, mots-clés : non trouvé.

## Changelog récent
- v2.26.0 : tokens de canaux chiffrés, liens de connexion, Amazon SES, 40+ correctifs (newreleases.io/project/github/gitroomhq/postiz-app/release/v2.26.0).
- v2.25.0 : commentaires d'aperçu, connecteur MCP auto-hébergé, app responsive, 50+ correctifs de fournisseurs (même site).
- v2.21.8 : correctif de failles de sécurité PSA-2026-2CAQ96 et PSA-2026-WWFR8X, mise à jour immédiate recommandée.
- v2.20.0 : OAuth2 pour MCP, URL MCP séparée.
- Dates : les pages n'affichent que des temps relatifs ; dates exactes non trouvées (github.com/gitroomhq/postiz-app/releases à consulter). Un wiki tiers donne v2.18.0 en février 2026 (obsolète).
- Cadence : plusieurs versions mineures en 2026, rythme élevé.

## Ce qu'Appolyn peut copier, faire mieux, éviter
- Copier : repositionnement agents/MCP/CLI pour une croissance organique ; docs lisibles par agents ; pages de comparaison ; publication de chaque version sur Reddit ; pages par cas d'usage ; tarification lisible par nombre de canaux.
- Faire mieux : Postiz est un planificateur généraliste de posts sociaux ; il ne couvre ni App Store Connect ni la localisation de fiches (non trouvé). Appolyn peut viser la fiche App Store et les screenshots en 22+ langues, sans serveur à maintenir, pour des indés. Support réactif et fiabilité là où Postiz est critiqué.
- Éviter : auto-hébergement comme seul chemin pour les non-techniques ; absence de plan gratuit clair et essai flou ; quota de posts ambigu entre sources ; dépendance à des API de réseaux tierces à faire approuver.
- Surveiller : Postiz comme outil de la section content-ideas/launch d'Appolyn (liste.csv) ; son MCP et son CLI ; la durabilité d'un projet dont un seul fondateur est cité ; Mixpost et Blotato comme alternatives.

## Sources
- https://postiz.com/pricing (non lu, ENOTFOUND ; vu en résultat)
- https://postiz.com/about
- https://postiz.com/agent
- https://postiz.com/blog/open-source-social-media-scheduler
- https://postiz.com/blog/ai-builders-postiz-98k-month-millions-views
- https://docs.postiz.com/cloud/plans.md
- https://docs.postiz.com/public-api/introduction.md
- https://docs.postiz.com/self-host/troubleshooting.md
- https://github.com/gitroomhq/postiz-app
- https://github.com/gitroomhq/postiz-agent
- https://newreleases.io/project/github/gitroomhq/postiz-app/release/v2.26.0
- https://newreleases.io/project/github/gitroomhq/postiz-app/release/v2.25.0
- https://newreleases.io/project/github/gitroomhq/postiz-app/release/v2.21.8
- https://newreleases.io/project/github/gitroomhq/postiz-app/release/v2.20.0
- https://forum.cloudron.io/topic/13465/postiz-package-updates/63
- https://www.g2.com/products/postiz/reviews
- https://www.producthunt.com/products/postiz/reviews
- https://appsumo.com/products/postiz/reviews/
- https://superframeworks.com/case-study/postiz
- https://www.indiehackers.com/post/hbMiXIoZsueV9D3L58DP
- https://toolradar.com/tools/postiz/pricing
- https://apis.io/plans/postiz/postiz-plans-pricing/
- https://www.blotato.com/blog/postiz-pricing
- https://www.make.com/integrations/postiz
- https://www.mintlify.com/gitroomhq/postiz-app
- https://composio.dev/toolkits/postiz_mcp
- https://aitoolsatlas.ai/tools/postiz/pros-cons
- /home/user/appolyn/autopilote/concurrents/liste.csv (ligne Postiz)
