# Appolyn : Marketing (organique + publicité) et Accueil, comparés aux vrais produits

Recherche du 11/12/2026, lecture seule. Aucun code modifié, aucun compte créé, le compte Metricool du fondateur n'a pas été ouvert (seulement le site public et l'aide).

**Où sont les captures.** Tous les chemins ci-dessous partent de `/private/tmp/claude-501/s/152035332825/scratchpad/references/`. Captures pleine page : `marketing-accueil/<nom>-N.png`, avec le texte de chaque page dans `marketing-accueil/<nom>.txt`. Images d'interface tirées des aides et des pages produit : `marketing-accueil/img/`.

**Appolyn capturé** sur http://localhost:3000, en 1440x1000, après 10 s d'attente, avec les vraies données Vision. Fichiers : `marketing-accueil/appolyn-*.png` et `.txt`.

**Limites à connaître**
1. **Le serveur local est en retard sur le code.** Le serveur de localhost:3000 tourne depuis 17:55 sur une version compilée, avec des noms de fichiers JS à empreinte. Il n'intègre pas les commits de la session parallèle, faits à partir de 23:19 :
   - f2a2994 : notes publiques, période côté serveur ;
   - 726fb6b : squelettes de chargement ;
   - 2316423 : cache des rapports de ventes, revenu converti.

   La recapture de 23:40 donne une image identique, octet pour octet, à celle de 23:18. Cette copie est gardée sous `marketing-accueil/appolyn-accueil-avant-f2a2994.png`. Ce qui suit sur l'Accueil décrit donc ce que voit un utilisateur avant ces commits, puis précise ce que le code actuel change.
2. **Expiration des jetons : déduite, pas lue en base.** La lecture directe de `social_accounts` (`token_expires_at`) avec la clé service a été refusée par le garde-fou. L'expiration est déduite du code et des durées officielles des jetons.
3. **SearchAdsHQ et SplitMetrics Acquire sont un seul produit.** SearchAdsHQ s'appelle SplitMetrics Acquire depuis mai 2022. Le 4e acteur Apple Ads étudié est donc MobileAction (SearchAds.com).
4. **Buffer Analyze n'existe plus.** Il a été retiré le 07/10/2026 et remplacé par Buffer Insights (l'ancienne aide renvoie 404). C'est Insights qui est étudié.

---

## 0. Réponse à « est-ce que la partie marketing, c'est bon ? »

Non. Aujourd'hui, l'organique et la publicité sont des maquettes branchées sur une seule vraie chose : la publication de posts.

- **Les statistiques ne sont jamais demandées aux réseaux.** Les cartes Portée, Engagement et Abonnés affichent un tiret écrit en dur dans le code.
- **« Connecté » ne veut rien dire.** Le badge signifie seulement qu'une ligne existe en base, jamais que le jeton marche.
- **Ce n'est pas le bon compte Instagram.** Celui qui est connecté est `therichest.app`, un ancien compte, et pas un des comptes Vision.
- **Le lien TikTok est faux.** Il ouvre `tiktok.com/@TikTok`.
- **Le post « à venir » est un vieux brouillon.** C'est un brouillon de test du 11 juin, compté comme « Programmé ».
- **La page publicité est entièrement figée.** Tout y est écrit en dur : « Juin 2026 », quatre régies « Bientôt », aucun appel à Apple Ads.

### Cause exacte des statistiques vides (lu dans le code, branche `autopilote`)

1. **Les valeurs sont écrites en dur.** Dans `components/dashboard/marketing-channels.tsx` :
   ```tsx
   <StatCard label="Portée totale" value="—" .../>
   <StatCard label="Engagement moyen" value="—" .../>
   <StatCard label="Abonnés" value="—" .../>
   ```
   L'onglet Analytics (`OrganicAnalytics`) renvoie toujours le même état vide, « Analytics en attente : Connectez au moins un réseau social… », alors que 4 comptes sont affichés « Connecté ».
2. **Rien ne lit les statistiques.** Il n'existe aucune route, aucune tâche planifiée et aucune table pour ça. Les seuls appels aux réseaux sont la connexion (`app/api/oauth/*`) et la publication (`lib/server/publishers.ts`, `app/api/cron/publish`).
3. **Le badge « Connecté » n'est jamais remis en cause.** Il vaut `social_accounts.status = 'connected'`, et rien ne vérifie `token_expires_at` ni ne passe le statut à « expiré » :
   - **TikTok.** Le jeton d'accès dure 24 h. Le jeton de renouvellement est enregistré (champ `rt`) mais jamais utilisé.
   - **YouTube.** Le jeton n'est renouvelé qu'au moment de publier.
   - **Meta.** Le jeton utilisateur dure environ 60 jours.
   - **Conclusion.** Le contenu date de juin (le brouillon du 11/06). Le jeton TikTok est donc très probablement mort depuis longtemps, et le jeton Meta l'est sans doute aussi.
4. **Même avec un appel, une partie des chiffres serait impossible ou fausse.**
   - **TikTok** est branché sur la clé *sandbox*, avec les seules permissions `user.info.basic, video.publish, video.upload`. Il manque `user.info.stats` et `video.list`.
   - **Meta** n'a pas `instagram_manage_insights` ni `read_insights`, donc ni portée ni vues. La connexion prend en plus la première Page Facebook venue (`pages.data[0]`), d'où le mauvais compte Instagram.
5. **Un seul compte par réseau et par utilisateur.** La contrainte est `onConflict: 'user_id,platform'`. Le fondateur a 4 marques avec chacune Instagram, Facebook, YouTube et TikTok, comme dans Metricool : Appolyn ne peut pas représenter ça.

---

## 1. Connexion des comptes

### Ce que font les acteurs

**Metricool** (la référence, utilisée tous les jours par le fondateur)
- **Une page Connexions par marque.** Chaque réseau a un gros bouton « CONNECTER », avec TikTok personnel et TikTok Business séparés. Capture : `marketing-accueil/img/metricool-help-reconnexion-img1.png`.
- **Une déconnexion est un état visible, avec alerte.** Quand un réseau révoque l'accès, Metricool envoie une notification « par e-mail et dans l'application », toutes deux activées par défaut et déconseillées à couper. La reconnexion se fait en un clic, et les données se resynchronisent toutes seules. Source : https://help.metricool.com/fr/reseaux-sociaux-deconnectes-comment-les-reconnecter-dans-metricool-thnrd (`marketing-accueil/metricool-help-reconnexion-1..4.png`).
- **Durées de jetons documentées.** Meta 60 jours, TikTok 365 jours, LinkedIn 60, Pinterest 60, X sans date. Source : https://help.metricool.com/fr/duree-des-connexions-et-des-jetons-sur-les-reseaux-sociaux-avec-metricool-lnfvm (`marketing-accueil/metricool-help-duree-tokens-1..2.png`).
- **Instagram se connecte via Facebook pour avoir toutes les métriques.** Les métriques d'abonnés exigent un compte Business ou Creator d'au moins 100 abonnés. Source : https://help.metricool.com/fr/metriques-instagram-ght51 (`marketing-accueil/metricool-help-instagram-metrics-1..6.png`).
- **Un article « Le compte connecté n'est pas le bon »** existe dans l'aide, ce qui montre que le choix du compte est un sujet traité.

**SplitMetrics Acquire**
- **État honnête quand une source manque.** La carte affiche une icône (i) orange et « Data Unavailable », avec un lien « Go to Integrations ». Capture : `marketing-accueil/img/splitmetrics-help-overview-dashboard-img1.png`.

**AppTweak**
- **Connexion en 3 étapes numérotées.** « Select an Integration », puis « Log In », puis « Confirmation ». Le prérequis (le rôle ACCOUNT ADMIN) est dit avant de commencer. Capture : `marketing-accueil/img/apptweak-help-campaign-mgmt-img1.png`.

### Gagnant
Metricool pour l'état des connexions et les alertes, SplitMetrics pour l'état « donnée indisponible » qui dit quoi faire.

### Spec à reproduire
1. **Une carte par compte, pas par réseau.**
   - Contenu : avatar, @nom réel, nom du réseau, et le nombre d'abonnés quand il est disponible.
   - Plusieurs comptes possibles par réseau.
   - Rattachement à une app : Vision Break, Thomas, Romain, Lucas.
2. **Quatre états, calculés à chaque affichage et par la tâche quotidienne.**
   - **Connecté** : point vert et « Synchronisé il y a X min ».
   - **Expire bientôt** : moins de 7 jours, orange, bouton « Renouveler ».
   - **À reconnecter** : rouge, bouton « Reconnecter », plus une bannière en haut du Marketing et une ligne dans « À faire » de l'Accueil.
   - **Erreur** : avec le message renvoyé par le réseau.
3. **Renouvellement automatique quand le réseau le permet.**
   - TikTok : jeton de renouvellement valable 365 jours.
   - Google : jeton de renouvellement.
   - Meta : échange contre un jeton long.

   L'alerte ne part que si le renouvellement échoue.
4. **Choix du compte après la connexion Meta.** Afficher la liste des Pages et des comptes Instagram renvoyés, puis cocher ceux à connecter. Ne plus prendre `pages.data[0]`.
5. **Remplacer les tirets par des messages qui disent quoi faire.** Quand une métrique est indisponible, afficher par exemple « Portée Instagram : nécessite l'autorisation Statistiques. Reconnecter » (le schéma SplitMetrics).

### Écart avec Appolyn
Capture : `marketing-accueil/appolyn-marketing-organic.png`.
- Le badge « Connecté » reste vert pour toujours.
- Aucun @ réel n'est affiché. TikTok renvoie vers `@TikTok`, parce que le retour de connexion enregistre `name: 'TikTok'`.
- Instagram est `therichest.app`.
- Un seul compte par réseau.
- Aucune alerte.
- Le bouton « Déconnecter » supprime la ligne : pas de « Reconnecter ».

### Faisable avec ce qui est déjà branché
- **Faisable tout de suite :**
  - les états, à partir de `token_expires_at` qui est déjà enregistré ;
  - le renouvellement TikTok et YouTube (les jetons de renouvellement sont déjà stockés et chiffrés) ;
  - le choix de la Page Meta (la liste `me/accounts` est déjà appelée) ;
  - le nom et l'avatar TikTok (`display_name` et `avatar_url` sont dans `user.info.basic`).
- **Demande une permission en plus :** le vrai @ TikTok et le lien de profil, via `username` et `profile_deep_link`, qui exigent `user.info.profile`.
- **Plusieurs comptes par réseau :** demande une migration de la contrainte `user_id,platform`.

---

## 2. Tableau de bord des statistiques

### Ce que font les acteurs

**Metricool**
- **Choix de période :** Hier, La semaine dernière, Mois en cours, 30 derniers jours, Mois précédent, 3, 6 ou 12 derniers mois. Plus « Période principale » et « Créer une vue de comparaison ». Captures : `marketing-accueil/img/metricool-help-onglet-analyses-img1.png` et `img2.png`, `marketing-accueil/img/metricool-help-comparaison-img1.png`.
- **Comparaison toujours avec une période précédente de même durée** (« 30 derniers jours » comparé aux 30 jours d'avant).
  - Sans historique suffisant, le pourcentage n'est pas affiché, plutôt qu'un chiffre faux.
  - Source : https://help.metricool.com/fr/comment-fonctionnent-les-periodes-de-comparaison-dans-vos-metriques-yj8tx
- **Par réseau, des onglets :** Évolution générale, Portée / Vues, Interactions, Activité du profil.
  - Chaque onglet a un sélecteur « Métrique » et « Ventiler par », plus des cartes colorées avec flèche de tendance.
  - Exemple : Abonnés 452,17K, Non-abonnés 679,14K, Inconnu 653.
  - Captures : `marketing-accueil/img/metricool-help-instagram-metrics-img1.png`, `img/metricool-help-onglet-analyses-img5.png`.
- **Chaque graphique se bascule en tableau.** Capture : `img/metricool-help-onglet-analyses-img4.png`.
- **La portée est montrée en moyenne quotidienne**, parce qu'additionner des jours fausse l'unicité. Pour un total, Metricool renvoie vers les vues (aide Instagram).
- **Les sections sans données sont masquées.** L'outil « Explorer les insights » pose des questions par IA.
- Source : https://help.metricool.com/fr/comment-utiliser-et-explorer-longlet-analyses-lmd52 (`marketing-accueil/metricool-help-onglet-analyses-1..7.png`).

**Buffer Insights** (le plus clair à reproduire)
- **Barre du haut :** pastilles 7 days / **30 days** (par défaut) / Month to date / Last month / Custom, filtres Channels et Tags, Export.
- **« Summary » en 4 cartes :** Impressions 521.4k +14,0 %, Reactions, Comments, Posts. La variante montre, sous la valeur, « 6,892 in previous period », avec la ligne « Compared to Aug 16 – 22 ».
- **Ensuite :** « Top 5 Posts », un graphique « Posts » par compte (barres horizontales), puis un tableau de performances par compte.
- **Export :** un .zip de 3 CSV (summary, posts, timeseries).
- Captures : `marketing-accueil/buffer-insights-produit-1.png`, `-2.png`, page https://buffer.com/insights.
- Aide : https://support.buffer.com/articles/getting-started-with-buffers-analytics-features-UVAe3hwLD8 (`marketing-accueil/buffer-help-insights-1..5.png`). Elle décrit, par compte, « Summary, Metrics chart, and Performance per Post table ».

**Later**
- **La médiane plutôt que la moyenne** pour les posts : « we use a median formula rather than an average ».
  - Post Summary = portée, likes, commentaires et engagement médians.
  - Rapport de performance sur 90 jours, partageable.
  - Source : https://help.later.com/en/articles/14677441 (`marketing-accueil/later-help-ig-performance-report-1..4.png`).
- **Vue d'ensemble :** total de posts, abonnés, clics du lien en bio, top posts, bascule 7 ou 30 jours. Source : https://help.later.com/en/articles/14680833 (`marketing-accueil/later-help-ig-analytics-plan-1..3.png`).
- **Graphique de performance :** sélecteur 7 Days / 1 Month / 3 Months, barres de performance LOW à HIGH, croissance des abonnés. Capture : `marketing-accueil/img/later-analytics-post-perf.png`, page https://later.com/instagram-scheduler/analytics/.

**Hootsuite**
- **Graphiques :** courbe « Follower count », « Post performance » période actuelle superposée à la précédente, carte de chaleur des meilleures heures. Capture : `marketing-accueil/img/hootsuite-analytics-hero.png`.
- **Comparaison au secteur** (« Industry vs you »). Capture : `marketing-accueil/img/hootsuite-analytics-benchmark.png`, page https://www.hootsuite.com/platform/analytics.

### Gagnant
**Buffer Insights** pour la mise en scène : 4 cartes, « X la période précédente », Top 5, tableau par compte. **Metricool** pour les règles de calcul : période égale, pourcentage masqué sans historique, vues pour les totaux, portée en moyenne. **Later** pour la médiane par post.

### Spec à reproduire (Marketing organique, vue d'ensemble)
1. **En-tête.**
   - Pastilles : 7 j, **30 j** (par défaut), Mois en cours, Mois dernier, Personnalisé.
   - Filtres : Comptes (multi-choix, groupés par app ou marque) et Réseau.
   - Bouton Exporter (CSV).
   - Sous les pastilles : « Comparé au 12 nov. – 11 déc. ».
2. **Résumé en 4 cartes, toujours dans cet ordre.**
   - Les cartes :
     - **Vues** : somme des vues des posts publiés pendant la période ;
     - **Interactions** : likes, commentaires, partages et enregistrements ;
     - **Nouveaux abonnés**, avec le total en petit ;
     - **Posts publiés**.
   - Chaque carte affiche :
     - la valeur ;
     - une flèche et le pourcentage, ou rien sans historique ;
     - la ligne grise « 1 083 la période précédente ».
   - Si un réseau ne fournit pas une métrique, la carte le dit en une ligne avec un lien. Pas de tiret.
3. **Graphique quotidien.**
   - Une courbe par réseau, empilée, avec un sélecteur de métrique (Vues, Interactions, Abonnés).
   - Bascule graphique ou tableau (Metricool).
4. **Tableau par compte.** Colonnes : Posts, Vues, **Vues médianes par post** (Later), Interactions, Taux d'engagement (interactions / vues), Abonnés, variation des abonnés.
5. **Meilleurs posts** (section 3 ci-dessous).
6. **Fraîcheur.** « Mis à jour il y a 2 h » et un bouton « Actualiser ».

### Écart avec Appolyn
Captures : `marketing-accueil/appolyn-marketing-organic.png` et `appolyn-marketing-organic-analytics.png`.
- Trois cartes affichent un tiret écrit en dur. La quatrième, « Posts à venir : 1 Programmés », est fausse.
- Il n'y a ni période, ni comparaison, ni graphique, ni tableau, ni export.
- L'onglet Analytics demande de « connecter au moins un réseau » alors que 4 comptes sont affichés « Connecté ».
- Le « vous » cohabite avec le « tu » ailleurs dans l'interface.

### Faisable avec ce qui est déjà branché
Permissions actuelles, lues dans `app/api/oauth/*/start`.

**YouTube** (`youtube.readonly`) : **faisable tout de suite.**
- `channels.list?part=statistics&mine=true` donne abonnés, vues totales et nombre de vidéos.
- `videos.list?part=statistics,snippet` donne vues, likes et commentaires par vidéo.
- **Pas de série quotidienne fournie par l'API.** Il faut une tâche quotidienne qui enregistre un instantané. Proposition : tables `social_stats_daily` (compte, jour, abonnés, vues totales) et `social_post_stats` (post, jour, vues, likes, commentaires).
- **Variante plus complète :** ajouter `yt-analytics.readonly` au consentement Google pour les vues par jour et le temps de visionnage.

**Instagram** (`instagram_basic`) : **faisable tout de suite, en partie.**
- `/{ig-user-id}?fields=followers_count,media_count,username,profile_picture_url` donne les abonnés.
- `/{ig-user-id}/media?fields=like_count,comments_count,timestamp,permalink,thumbnail_url,media_product_type` donne likes et commentaires par post.
- **Vues, portée, partages et enregistrements : impossibles sans `instagram_manage_insights`.** Pour les comptes ayant un rôle sur l'app Meta (le fondateur), la permission s'utilise sans App Review. Pour les clients, l'App Review est obligatoire.

**Facebook** (`pages_read_engagement`) : **faisable tout de suite.**
- `/{page-id}?fields=followers_count,fan_count` donne les abonnés.
- `/{page-id}/published_posts?fields=reactions.summary(true),comments.summary(true),shares` donne réactions, commentaires et partages.
- Les impressions demandent `read_insights`.

**TikTok** : **rien d'utile sans nouvelles permissions.**
- Il faut ajouter `user.info.stats` (abonnés, likes, nombre de vidéos) et `video.list` (`view_count`, `like_count`, `comment_count`, `share_count` par vidéo).
- Il faut aussi passer sur la clé de production (`TIKTOK_CLIENT_KEY`, présente dans `.env` mais inutilisée) et une revue d'app TikTok.

**Prérequis commun :** des jetons valides et les bons comptes (section 1). Sinon on afficherait les chiffres de `therichest.app`.

---

## 3. Meilleurs posts

### Ce que font les acteurs

**Buffer Insights.** Un bloc « Top 5 Posts », avec la période et une bascule **Reactions / Comments**. Chaque carte contient :
- le rang (« #1 ») et la valeur (« 3,812 Reactions ») ;
- l'icône du réseau et la date ;
- le début de la légende et la miniature ;
- deux actions : voir les commentaires, re-partager.

Captures : `marketing-accueil/buffer-insights-produit-1.png` et `-2.png`.

**Later.** Top posts par likes, commentaires ou clics dans la vue d'ensemble. Dans le rapport de performance, « Best Performing Stories : your top 5 Stories from the last 7 days ». Capture : `marketing-accueil/later-help-ig-performance-report-1..4.png`.

**Metricool.** Liste complète des publications, avec :
- une recherche, un choix de colonnes et des **en-têtes triables** ;
- « Télécharger le CSV » et « Ajouter au tableau de bord » ;
- par post, « Analyses avancées », qui montrent l'évolution quotidienne du post sur ses 30 premiers jours.

Captures : `marketing-accueil/img/metricool-help-onglet-analyses-img6.png` (liste) et `img7.png` (analyses avancées).

**Hootsuite.** Fiche détaillée d'un post. Capture : `marketing-accueil/img/hootsuite-analytics-post-details.png`.

### Gagnant
**Buffer** pour le bloc Top 5 sur la vue d'ensemble, **Metricool** pour la liste triable et l'évolution d'un post.

### Spec à reproduire
1. **Bloc « Top 5 posts » sous le résumé.**
   - Bascule **Vues / Interactions / Abonnés gagnés** si disponible. Par défaut Vues, qui est la métrique de distribution du fondateur.
   - 5 cartes, chacune avec : rang, valeur, icône du réseau, compte, date, miniature, début de la légende, liens « Ouvrir le post » et « Dupliquer en brouillon ».
2. **Lien « Tous les posts » vers une liste triable.**
   - Colonnes : date, compte, réseau, vues, likes, commentaires, partages, engagement.
   - Export CSV.
3. **Clic sur un post : sa courbe de vues jour par jour** depuis la publication (instantanés quotidiens).

### Écart avec Appolyn
Rien n'existe. L'onglet Contenu (`marketing-accueil/appolyn-marketing-organic-content.png`) liste les posts créés dans Appolyn par date de création, avec leur statut, sans aucun chiffre.

### Faisable avec ce qui est déjà branché
- **YouTube et Facebook :** classement par vues ou réactions, faisable tout de suite.
- **Instagram :** classement par likes et commentaires seulement, les vues demandant `instagram_manage_insights`.
- **TikTok :** demande `video.list`.
- **Point important :** les posts du fondateur sont publiés par Metricool, pas par Appolyn. Le Top 5 doit donc lire **tous les posts du compte via l'API**, pas seulement la table `content_posts`.

---

## 4. Calendrier et planificateur

### Ce que font les acteurs

**Buffer** (https://support.buffer.com/articles/how-to-use-buffers-calendar-feature-FSSKbH32DN, `marketing-accueil/buffer-help-calendar-1..6.png`)
- **Vues :** Semaine et Mois, avec des filtres par compte, type de post, statut et tags.
- **Créer et déplacer :**
  - création par « + New Post » ou par clic sur un créneau ;
  - déplacement par glisser-déposer pour reprogrammer.
- **Créneaux recommandés.** Avec 3 comptes ou moins, une semaine vide n'est pas blanche : « We fill it with recommended posting slots labeled Add a Post ». C'est jusqu'à 3 créneaux par compte et par semaine, selon l'objectif de publication, le planning et le fuseau horaire. Un clic ouvre l'éditeur avec le compte et l'heure déjà choisis.
- **Brouillons à part.** La vue « No Date » regroupe les brouillons sans date, avec leur nombre à côté. Options : afficher les heures de publication, afficher les posts en échec.

**Metricool** (https://help.metricool.com/fr/comment-planifier-du-contenu-depuis-mon-calendrier-metricool-q8ymv, captures `marketing-accueil/img/metricool-help-calendar-img1..5.png`, page produit https://metricool.com/planner/ et `marketing-accueil/metricool-planner-produit-1..6.png`)
- **L'éditeur :** icônes des réseaux à cocher, aperçu par réseau (POST / FEED), et un menu final **Brouillon / Soumettre pour vérification / Programmer / Publier maintenant**.
- **Meilleures heures en fond du calendrier.** C'est une carte de chaleur, colonnes = jours, lignes = heures : « Plus la couleur est foncée, meilleures sont les performances ».
  - Le calcul peut prendre jusqu'à 7 jours après la connexion, et demande au moins 100 abonnés.
  - En dessous, Metricool l'écrit clairement : « estimation basée sur des études comportementales… pas spécifiques à votre compte ». C'est aussi le cas pour un TikTok personnel.
  - Source : https://help.metricool.com/fr/meilleurs-moments-pour-publier-sur-metricool-w7ll9 (`marketing-accueil/metricool-help-best-time-1..5.png`).

**Later.** Carte de chaleur des heures avec l'infobulle « Mon May 4 (10AM to 12PM) 2,477 Followers Online ». Une flamme « Best time to post » est posée directement sur le créneau du calendrier. Capture : `marketing-accueil/img/later-analytics-posting-times.png`.

**Hootsuite.** « Best time to publish » se trouve dans Analytics, avec un **objectif** à choisir : étendre la portée, notoriété, engagement ou trafic. C'est une grille jours x heures calculée sur 30 jours de données du compte, dans son fuseau. Source : https://help.hootsuite.com/s/article/best-times (texte récupéré par WebFetch, capture `marketing-accueil/hootsuite-help-best-times-1..5.png`).

### Gagnant
**Buffer** pour la mécanique du calendrier : semaine/mois, clic sur créneau, glisser-déposer, créneaux suggérés, « Sans date ». **Metricool** pour les meilleures heures en fond, avec le libellé honnête quand c'est une estimation. **Later** pour la flamme sur le créneau.

### Spec à reproduire
1. **Onglet « Calendrier », vue Semaine par défaut, bascule Mois.**
   - Une colonne par jour et une ligne par heure.
   - Chaque post : pastille du réseau, miniature, heure, statut (couleur), compte.
   - Filtres : compte, réseau, statut.
2. **Créer et reprogrammer.**
   - Clic sur un créneau : l'éditeur actuel s'ouvre, avec la date et les comptes préremplis.
   - Glisser-déposer pour reprogrammer.
3. **Meilleurs créneaux.**
   - Fond coloré du plus clair au plus foncé.
   - Une flamme sur les 3 meilleurs créneaux de la semaine par compte.
   - Une semaine vide affiche « + Ajouter un post » sur ces créneaux.
4. **Colonne latérale « Sans date ».** Les brouillons, avec leur nombre, à glisser dans le calendrier.
5. **Bloc « Posts à venir » de la vue d'ensemble.**
   - Seulement `status = 'scheduled'` et `scheduled_at >= maintenant`, triés par date, avec le titre ou le début de la légende.
   - Les brouillons comptent dans « Brouillons », jamais dans « Programmés ».

### Écart avec Appolyn
- Il n'y a pas de calendrier. La programmation passe par un champ `datetime-local` dans le tiroir d'édition (`components/dashboard/content-cockpit.tsx`).
- La liste est triée par date de création.
- Aucun créneau suggéré, aucune meilleure heure.
- La requête « à venir » de `marketing-channels.tsx` n'a aucun filtre :
  ```ts
  supabase.from('content_posts').select('id,title,scheduled_at,content_post_targets(platform)')
    .order('scheduled_at', { ascending: true, nullsFirst: false }).limit(5)
  ```
  D'où le brouillon « Sans titre » du 11 juin affiché comme « à venir ».

### Faisable avec ce qui est déjà branché
- **Calendrier, glisser-déposer, « Sans date » et filtre « à venir » :** 100 % faisable tout de suite. Ce sont les données internes de `content_posts`.
- **Meilleures heures avec les données du compte :**
  - **Instagram :** l'audience en ligne (`online_followers`) exige `instagram_manage_insights`.
  - **YouTube :** exige `yt-analytics.readonly`.
  - **TikTok :** comptes Business seulement.
  - **Ce qui reste possible tout de suite, une fois les statistiques en place :** classer ses propres posts par jour et heure de publication selon leurs vues (« Tes posts publiés le mardi vers 19 h font 2x plus de vues »). Sinon, afficher clairement « Estimation générale, pas encore tes données », comme Metricool.

---

## 5. Publicité Apple Search Ads

### Ce que font les acteurs

**Apple Ads (l'interface d'Apple)**
- **Tableau « Manage Your Campaigns ».** Capture : `marketing-accueil/img/asa-campaigns-dashboard.jpg`.
  - Colonnes : Campaign Name (avec l'icône de l'app), Status (Running / Paused), Country, Ad Placement, Daily Budget, Installs (Total), etc.
  - Une ligne **TOTALS** en bas.
  - Au-dessus : sélecteur « Last 7 days », boutons Create Campaign, Actions, Filters, View: Enabled, Edit columns.
  - En pied de page : « Reporting is not in real time… last three hours », et le fuseau horaire de reporting.
- **Métriques disponibles.** Avg CPA (Tap-Through / Total), Avg CPM, Avg CPT, Avg Daily Spend, Conversion Rate, Impressions, Installs (Tap-Through / Total / View-Through), New Downloads, Redownloads, Spend, Taps, TTR.
  - Par défaut : **7 derniers jours sans aujourd'hui**.
  - Plages : Today, Yesterday, Last 7 Days, This Week, Last Week, Last 30 Days, Last 4/12 Weeks, This Month, Last Month, Custom.
  - Jusqu'à 20 filtres, 6 sauvegardables.
  - Sources : https://ads.apple.com/app-store/help/reporting/0024-view-campaigns-dashboard-metrics (`marketing-accueil/asa-help-campaigns-metrics-1..5.png`) et https://ads.apple.com/app-store/help/get-started/0013-understand-dashboards-and-settings (`marketing-accueil/asa-help-dashboards-1..5.png`).
- **Graphiques.** Capture : `marketing-accueil/img/asa-charts-line.jpg` et `img/asa-charts-bar.jpg`.
  - Une métrique (« 7,377,922 Impressions ») comparée à une deuxième au choix (« Choose to compare »).
  - Bascule Hourly / Daily.
  - Menu à gauche : Date, Countries, Ad Groups, Devices, Age, Gender, Locations.
  - « Download Data » et « Last updated ».
  - Source : https://ads.apple.com/app-store/help/reporting/0025-use-the-charts-dashboard (`marketing-accueil/asa-help-charts-1..5.png`).

**SplitMetrics Acquire (ex-SearchAdsHQ)**
- **Overview :** « Total Summary » en cartes (Conversions Rate, Spend, Conversions Revenue, Installs), puis Storefronts (carte du monde ou barres), Trends, Top list, et « Biggest changes » (hausses en bleu, baisses en jaune). Filtres : Storefront, Ad placement, Status.
- **Revenu non relié :** la carte affiche « Data Unavailable », avec « link a Mobile Measurement Partner… Go to Integrations ».
- Sources : https://help.splitmetrics.com/en/articles/6138922-splitmetrics-acquire-overview-dashboard (`marketing-accueil/splitmetrics-help-overview-dashboard-1..2.png`, `img/splitmetrics-help-overview-dashboard-img1.png`) et https://splitmetrics.com/acquire/ (`marketing-accueil/splitmetrics-acquire-produit-1..5.png`).

**AppTweak**
- **Cartes KPI.** « Installs (Tap-Through) 27,300 +22 % », « Spend +15 % », « Average CPI -6 % » en **vert**, parce qu'une baisse du coût est une bonne nouvelle.
- **Courbe des installations annotée** avec les actions faites : « 14 keywords added », « Bid rule applied ».
- **Tableau des mots-clés :** Max CPT Bid, SOV, Spend, icônes des concurrents.
- Capture : `marketing-accueil/img/apptweak-asa-produit-img1.png`, page https://www.apptweak.com/en/apple-search-ads-manager (`marketing-accueil/apptweak-asa-produit-1..5.png`).
- **Connexion en 3 étapes** (`img/apptweak-help-campaign-mgmt-img1.png`).
- **Fenêtre « Create a new campaign »** : Search Results, Search Tab, Today Tab, Product Pages, Duplicate a Campaign (`img/apptweak-help-campaign-mgmt-img3.png`).
- **Historique importé :** 89 jours au jour, 52 semaines, 23 mois.
- **Graphique** sur 30 jours au jour, sans aujourd'hui.
- **Modèles de campagnes :** Brand, Competitor, Generic, Custom.
- Source : https://help.apptweak.com/en/articles/10456953-campaign-management-for-apple-ads (`marketing-accueil/apptweak-help-campaign-mgmt-1..2.png`).

**MobileAction (SearchAds.com)**
- **Overview :** 7 derniers jours par défaut (7 / 14 / 28).
- **Cartes :** Spend, Impressions, Taps, Installs et Goals, avec le pourcentage d'évolution par rapport à la période précédente. Le **vert = amélioration, selon la métrique** : une baisse des dépenses compte comme bonne.
- **Carte Goals sans MMP :** elle invite à en connecter un.
- Source : https://helpcenter.mobileaction.co/en/open-overview-and-set-your-filters (`marketing-accueil/mobileaction-help-overview-1..5.png`).

### Gagnant
- **Structure :** le **tableau des campagnes d'Apple**, avec sa ligne TOTAUX, ses statuts et l'avertissement de délai.
- **Haut de page :** les **cartes KPI d'AppTweak et MobileAction**, avec le vert ou le rouge choisi selon la métrique.
- **Annotations :** la **courbe annotée d'AppTweak**.
- **Données manquantes :** l'état **« Données indisponibles » de SplitMetrics**.
- **Connexion :** le **parcours en 3 étapes d'AppTweak**.

### Spec à reproduire (Marketing publicité)
1. **Connexion Apple Ads en 3 étapes numérotées.**
   1. Choisir Apple Ads.
   2. Créer l'accès API. Appolyn génère la paire de clés et affiche la clé publique avec un bouton Copier. L'utilisateur la colle dans Apple Ads (Paramètres du compte, API), avec un rôle en lecture seule pour commencer.
   3. Coller `clientId`, `teamId` et `keyId`, puis tester.

   L'écran de confirmation affiche le nom de l'organisation, le nombre de campagnes et la date du plus ancien historique importé.
2. **En-tête.**
   - Période : **7 derniers jours sans aujourd'hui** par défaut (Apple), puis 14 j, 30 j, Mois en cours, Mois dernier, Perso.
   - « Comparé à : période précédente ».
   - Mention « Les données Apple ont jusqu'à 3 h de retard ».
3. **6 cartes KPI.**
   - Les métriques : Dépenses, Installations (total), CPA moyen, CPT moyen, TTR, Taux de conversion.
   - Sur chaque carte : la valeur, et le pourcentage par rapport à la période précédente, coloré selon la métrique (CPA en baisse = vert).
4. **Courbe quotidienne.**
   - Installations et dépenses, avec une deuxième métrique au choix (Apple).
   - Des repères sur les changements faits depuis Appolyn (AppTweak).
5. **Tableau des campagnes.**
   - Colonnes : Nom, Statut, Pays, Emplacement, Budget quotidien, Dépenses, Impressions, Taps, Installations, CPA, TTR, CR.
   - Ligne **TOTAUX**.
   - Clic sur une campagne : ses groupes d'annonces et mots-clés (CPT max, dépenses, installations, CPA).
6. **ROAS et revenu par campagne.**
   - Carte « Données indisponibles : branche le SDK Appolyn pour relier tes revenus à tes campagnes » (le schéma SplitMetrics).
   - Plus tard, le SDK peut transmettre le jeton d'attribution AdServices pour calculer le revenu par mot-clé.
7. **Retirer ce qui ne marche pas.**
   - « Juin 2026 » est écrit en dur.
   - Meta Ads, TikTok Ads et Google UAC sont en « Bientôt » : les sortir du haut de page, ou les mettre dans une ligne discrète « Prochaines régies ».
   - Le lien « Comptes connectés » pointe vers `/app/settings/connections`.

### Écart avec Appolyn
Captures : `marketing-accueil/appolyn-marketing-paid.png`, `appolyn-marketing-paid-campaigns.png` et `appolyn-marketing-paid-analytics.png`.
- Tout est figé dans le code (`PAID_CHANNELS` avec le statut `disconnected`, `PaidAnalytics` en état vide). Les 4 cartes Dépenses, Installations, CPI et ROAS affichent un tiret.
- Le budget est daté « Juin 2026 ».
- Aucun appel à Apple Ads.

### Faisable avec ce qui est déjà branché
- Rien n'est branché dans Appolyn. En revanche, l'API Apple Ads v5 est **déjà utilisée avec succès** par le fondateur dans `livrables/Vision/app/scripts/apple_ads.rb`, avec ces appels :
  - jeton : `https://appleid.apple.com/auth/oauth2/token` ;
  - campagnes, groupes d'annonces et mots-clés : `GET /campaigns`, `/adgroups`, `/targetingkeywords` ;
  - rapports : `/reports/campaigns`.
- **Ce qu'il faut construire :** une fonction serveur qui stocke ces identifiants chiffrés, sur le modèle de `asc-proxy`.
- **Données réelles disponibles :** la campagne Vision est en pause depuis le 21/09, il y a donc un historique réel à afficher.

---

## 6. Accueil

### Ce que font les acteurs

**RevenueCat Overview** (https://www.revenuecat.com/docs/dashboard-and-metrics/overview, `marketing-accueil/img/rc-overview-cards.png`, `img/rc-web-overview.png`)
- **6 cartes :** Active Trials, Active Subscriptions, MRR, Revenue (28 days), New Customers (28 days), Active Customers.
- **Chaque carte :** la valeur, une **mini-courbe**, et une **icône d'horloge qui dit la fraîcheur** de la donnée. **Un clic ouvre le graphique** de la métrique.
- **En dessous :** les transactions récentes, en temps réel.

**Stripe Home** (https://docs.stripe.com/dashboard/basics, https://support.stripe.com/questions/dashboard-home-page-charts-for-business-insights, `marketing-accueil/img/stripe-home.png`, `img/stripe-compare-picker.png`)
- **« Today » :** le volume du jour superposé à celui d'hier, heure par heure, plus le solde et les virements.
- **« Your overview » :**
  - réglages : « Last 7 days », « Daily », **« Compare : Previous period »** ;
  - cartes ajoutables et modifiables. Chacune affiche : la valeur, « $0.00 previous period », une courbe, **« Updated 3:28 PM »**, « View more ».
- **Les notifications importantes** (litiges, vérifications) sont sur l'accueil.

**Shopify Home** (https://help.shopify.com/en/manual/shopify-admin/shopify-home, `marketing-accueil/shopify-help-home-1..2.png`)
- **Boutique neuve :** les tâches de mise en route passent avant tout.
- **Ensuite :** 4 métriques sur 30 jours (Sessions, Total sales, Total orders, Conversion rate), avec sélecteurs de période et de canal, et le **choix des 4 métriques par l'utilisateur**.
- **En dessous :**
  - les tâches de commandes avec leur nombre, non masquables ;
  - des cartes de conseils et guides avec progression « X of Y tasks », masquables ;
  - des insights : jusqu'à 3 par jour, valables 24 h, avec « View report ».

**Linear**
- **Accueil réglable par l'utilisateur :** Inbox, My Issues ou une vue favorite.
- **Inbox, onglets « Priority 4 » et « Other 12 » :** « The new Priority tab separates what needs your attention from what can wait ». Chaque ligne : avatar, titre, raison (« Didier assigned the issue to you »), âge (« 1h »).
  - Captures : `marketing-accueil/img/linear-docs-inbox-img1.png`, https://linear.app/docs/inbox, https://linear.app/changelog/2026-09-03-priority-inbox (`marketing-accueil/linear-changelog-priority-inbox-1..3.png`).
- **My issues :** des groupes avec un compteur (In Review 1, In Progress 1, Backlog 1), dans l'ordre de l'urgence. Capture : `marketing-accueil/img/linear-docs-my-issues-img1.png`, https://linear.app/docs/my-issues.
- **Pulse :** un fil « For me / Popular / Recent » et un résumé quotidien. Capture : `marketing-accueil/img/linear-changelog-pulse-img1..3.png`.

### Gagnant
- **RevenueCat** pour les cartes : mini-courbe, fraîcheur, clic vers le graphique.
- **Stripe** pour la comparaison écrite (« X période précédente ») et « Mis à jour à ».
- **Shopify** pour l'ordre : la mise en route d'abord tant que l'app n'a pas vendu, les chiffres d'abord ensuite, et un guide masquable.
- **Linear Priority** pour la liste « À faire » courte et triée.

### Spec à reproduire (Accueil, de haut en bas)
1. **En-tête.**
   - Sélecteur d'app et pastilles 7 j / **30 j** / Mois en cours / Mois dernier.
   - « Comparé à la période précédente (12 oct. – 10 nov.) ».
2. **Rangée de 4 à 6 cartes**, choisissables comme chez Shopify.
   - **Les cartes :**
     - Téléchargements ;
     - Revenu (proceeds, en €) ;
     - Essais actifs et Abonnés actifs (rapport SUBSCRIPTION) ;
     - Note (notes publiques iTunes, tous pays) ;
     - Vues de la fiche (App Analytics).
   - **Le contenu de chaque carte :**
     - la valeur ;
     - le pourcentage, avec « 12 la période précédente » en gris ;
     - une mini-courbe ;
     - « Mis à jour il y a 14 min ».
   - **Le comportement :**
     - **chaque carte charge seule**, avec un squelette à sa forme ;
     - **le dernier chiffre connu s'affiche tout de suite**, depuis la base, puis se met à jour ;
     - un clic ouvre la page Analytics sur cette métrique.
3. **« À faire » : 5 lignes au plus, triées par impact** (Linear Priority).
   - Exemples de lignes :
     - « 3 avis sans réponse » ;
     - « TikTok à reconnecter » ;
     - « 2 posts en échec » ;
     - « Campagne Apple Ads en pause depuis 81 jours » ;
     - « Essai qui se termine demain ».
   - Chaque ligne : une icône, la raison et l'âge, un clic mène à l'endroit où agir.
4. **« Bien démarrer » repliable** (le guide Shopify).
   - « 6 sur 8 étapes » avec une barre et « Masquer le guide ».
   - Pour une app déjà en vente, il passe **sous** les chiffres et reste replié.
   - Il disparaît une fois terminé.
5. **Insights : 3 au plus**, avec « Voir le rapport ». Chacun est vrai et chiffré, par exemple « Téléchargements +38 % vs les 30 jours précédents ».
6. **Activité récente** (RevenueCat) : derniers essais, conversions, renouvellements et avis, avec leur heure.

### Écart avec Appolyn
Captures : `marketing-accueil/appolyn-accueil.png` et `.txt`, identiques à `appolyn-accueil-avant-f2a2994.*`.

1. **Lenteur.**
   - Mesure seconde par seconde :
     - 1 à 4 s : rien ;
     - 5 à 9 s : 3 cartes à « … » ;
     - 10 s : les chiffres.
   - Cause dans `app/(dashboard)/app/page.tsx` :
     - **un seul indicateur de chargement** pour les 3 cartes ;
     - un `Promise.all` qui attend le plus lent ;
     - `get-sales` sans période vaut 30 jours plus `compare:'prev'`, soit environ 60 rapports quotidiens Apple ;
     - depuis f2a2994, `/api/ratings` interroge environ 175 boutiques iTunes en plus ;
     - le cache est seulement en mémoire, donc un rechargement relit tout.
   - Le commit 2316423 met en cache les rapports de ventes dans `asc_report_days`. La migration `20261211230000_asc_report_cache.sql` est **écrite, pas appliquée** (message du commit f2a2994). À vérifier une fois appliquée et le serveur relancé.
2. **Delta trompeur.** Le « +510 % » compare la 2e moitié des 30 jours à la 1re (`halfDelta`). Le serveur calcule pourtant `previous`, qui n'est pas utilisé. Le code actuel (lignes 273-297) utilise toujours `halfDelta`.
3. **Revenu affiché en tiret.** La fausse recommandation « 71 téléchargements mais 0 € : tes offres ne convertissent pas » s'affiche alors que Vision a eu un essai converti en paiement le 30/11, dans la fenêtre. Origine probable : le revenu des abonnements mal lu. Les commits du soir (revenu converti devise par devise) visent ce point, à revérifier après relance du serveur. La règle de recommandation (`totalRevenue === 0`) ne doit pas tirer sur un revenu inconnu.
4. **Note « Connecte App Store Connect » alors qu'ASC est connecté.** L'API ASC ne fournit pas la note. f2a2994 corrige dans le code (notes iTunes publiques, « Aucune note pour l'instant »), mais ce n'est pas encore servi en local.
5. **« Bien démarrer » 6/8.**
   - Le guide n'est pas masquable et passe avant les actions, alors que l'app vend déjà.
   - L'étape suivante proposée, « Branche le SDK », n'a rien à voir avec la distribution, qui est la priorité du fondateur.
6. **Aucune mini-courbe, aucune fraîcheur, aucun clic vers un graphique.** Le code dit que les graphiques vivent dans Analytics. Il n'y a ni liste « À faire » chiffrée, ni activité récente.

### Faisable avec ce qui est déjà branché
Tout est faisable avec ASC (`asc-proxy` : ventes, abonnements, avis, App Analytics) et `/api/ratings` :
- chargement par carte ;
- lecture du dernier instantané en base ;
- période précédente déjà calculée côté serveur ;
- liste « À faire » : avis sans réponse, comptes à reconnecter (section 1), posts en échec (`content_posts.status = 'failed'`), campagne Apple Ads (section 5) ;
- activité récente (rapport SUBSCRIPTION_EVENT).

---

## 7. Liste ordonnée des changements

Ordre choisi : ce qui rend les chiffres vrais d'abord, puis ce qui les rend utiles.

1. **Connexions honnêtes (préalable à tout le reste).**
   - **Bons comptes :** choix de la Page et du compte Instagram après la connexion Meta (fini `pages.data[0]`), et plusieurs comptes par réseau rattachés à une app (migration de `user_id,platform`).
   - **Jetons vivants :** renouvellement automatique TikTok et YouTube (jetons de renouvellement déjà stockés), et états Connecté / Expire bientôt / À reconnecter calculés sur `token_expires_at`.
   - **Alertes :** bannière et ligne « À faire » (Metricool).
   - **Identité réelle :** avatar et nom réels, et correction du lien TikTok `@TikTok`.
2. **Statistiques organiques réelles.**
   - **Collecte :** une tâche quotidienne qui enregistre les instantanés (`social_stats_daily`, `social_post_stats`).
   - **Vue d'ensemble façon Buffer :**
     - période et « Comparé à » ;
     - 4 cartes Vues / Interactions / Nouveaux abonnés / Posts avec « X la période précédente » ;
     - graphique quotidien ;
     - tableau par compte avec vues médianes.
   - **Faisable tout de suite :** YouTube (abonnés, vues), Instagram et Facebook (abonnés, likes, commentaires).
   - **À demander :** `instagram_manage_insights` et `read_insights` (vues et portée), `user.info.stats` et `video.list` sur la clé TikTok de production. Plus de tirets en dur : une phrase qui dit quoi faire.
3. **Meilleurs posts.** Un Top 5 sur la vue d'ensemble (Buffer, bascule Vues / Interactions) et une liste triable avec export CSV et courbe par post (Metricool). Ils lisent tous les posts du compte, y compris ceux publiés par Metricool.
4. **Calendrier.**
   - Vue semaine/mois avec clic sur créneau et glisser-déposer.
   - Colonne « Sans date » pour les brouillons (Buffer).
   - Meilleurs créneaux en fond avec flamme (Metricool, Later), libellés « estimation » tant que les données du compte manquent.
   - Correction immédiate du bloc « Posts à venir » : programmés et futurs seulement, les brouillons comptés à part.
5. **Apple Ads réel.**
   - Connexion par clé API en 3 étapes (AppTweak), avec la même API que `apple_ads.rb`.
   - 6 cartes KPI comparées à la période précédente, colorées selon la métrique (MobileAction, AppTweak).
   - Tableau des campagnes avec TOTAUX, statut et avertissement « 3 h de retard » (Apple).
   - ROAS en « Données indisponibles : branche le SDK ».
   - Retrait du « Juin 2026 » et des régies « Bientôt » du haut de page.
6. **Accueil.**
   - **Chargement :** chaque carte charge seule avec le dernier chiffre connu et « Mis à jour il y a » (RevenueCat, Stripe), et la migration du cache appliquée.
   - **Chiffres justes :** delta contre la période précédente de même durée au lieu de moitié contre moitié, revenu juste et recommandation « 0 € » bloquée quand le revenu est inconnu.
   - **Lecture :** cartes cliquables vers leur graphique, avec mini-courbe.
   - **Actions :** liste « À faire » courte et chiffrée (Linear Priority), et « Bien démarrer » repliable sous les chiffres pour une app qui vend (Shopify).

Corrections rapides à faire en premier, car quelques lignes chacune :
- le filtre « Posts à venir » ;
- le message de l'onglet Analytics qui demande de connecter un réseau alors que 4 le sont ;
- « Juin 2026 » écrit en dur ;
- le lien TikTok ;
- la recommandation « 0 € » ;
- le « vous » dans une interface en « tu ».
