# Appolyn : pages Avis et Concurrents, comparées aux vrais produits

Recherche du 11/12/2026. Aucune ligne de code modifiée.
Captures : `/private/tmp/claude-501/s/152035332825/scratchpad/references/avis-concurrents/` (noté `cap/` plus bas).
Données brutes téléchargées (pages App Store, flux RSS, articles d'aide) : `cap/donnees-brutes/`.

Règle suivie : on copie la fonction et sa mise en scène, jamais la charte. Chaque spécification ne s'appuie que sur des données publiques et gratuites testées par curl le 11/12/2026.

---

## 0. Ce qui ne va pas aujourd'hui (vérifié, pas supposé)

### Page Avis
- **Appel réel de `get-ratings` depuis la session locale (lecture seule) :** `{"averageRating":null,"ratingCount":null,"reviews":[]}`.
  - `reviews: []` est juste : Vision n'a aucun avis écrit.
  - Les deux `null` viennent de la requête `/apps/{id}?fields[apps]=averageUserRating,userRatingCount` (`supabase/functions/asc-proxy/index.ts`, l. 1109 le 11/12). Ces champs n'existent pas dans l'API App Store Connect, donc la note n'arrive jamais.
- **Conséquences :**
  - Le sous-titre « · 5,0★ (1) » ne s'affiche jamais.
  - `recordRatingPoint` sort tout de suite (`if (avgV == null) return`). La table `rating_history` de Vision est vide (vérifié), donc la promesse « L'évolution de ta note se construit automatiquement (1 point par jour) » est fausse.
  - Écran affiché : « Aucun avis pour l'instant. Les avis apparaîtront ici dès que des utilisateurs noteront ton app ». Or un utilisateur l'a notée. L'App Store FR affiche « 5,0 sur 5 · 1 notes » avec l'histogramme (`cap/appstore-vision-fr-notes.png`). Appolyn : `cap/appolyn-avis-actuel-1.png`.

### Page Concurrents
- **État réel dans la base (lecture seule) :** Vision suit un seul concurrent, **Babbel**, ajouté le 21/06/2026, avec **un seul instantané** (v22.2.1).
- **Depuis cet ajout :**
  - Babbel a publié au moins 25 versions (la page App Store en liste 25, de la 22.2.x à la 22.25.0 du 03/12/2026, dont 16 dans les 90 derniers jours).
  - Son nombre de notes US est passé de 742 145 (valeur figée sur la carte Appolyn) à 759 853.
  - Appolyn affiche pourtant « Premier relevé enregistré pour 1 concurrent » et « Aucun changement détecté pour l'instant » (`cap/appolyn-concurrents-actuel-1.png`).
- **Le relevé « toutes les 6 h quand tu ouvres la page » ne se déclenche pas.** Test : page ouverte 25 s, toujours 1 seul instantané en base ensuite.
  - Cause probable, lue dans le code : `load(true)` appelle `refreshAll()` dans le même effet que `setCompetitors(list)`. `refreshAll` boucle alors sur `competitors` capturé au premier rendu (liste vide), donc aucun relevé n'est pris.
  - Aucune tâche planifiée n'existe pour les concurrents : `app/api/cron/` ne contient que `blog` et `publish`, déclenchés par pg_cron.
- **Même s'il tournait, l'instantané ne permet aucun avant/après.**
  - La table `competitor_snapshots` ne garde que `title, price, average_rating, rating_count, version, icon_url, screenshot_count`.
  - Il manque les URL des captures, le sous-titre, la description, les notes de version, les achats intégrés et l'histogramme.
- **Concurrent hors sujet :** Babbel n'est pas un concurrent de Vision. L'App Store propose lui-même les bons (voir C1).

---

## 1. Données publiques et gratuites, testées par curl

| # | Source | Ce qu'elle donne (vérifié) | Vision 6780281756 | Opal 1497465230 | Limites |
|---|---|---|---|---|---|
| 1 | `https://itunes.apple.com/lookup?id=<ID>&country=<cc>` | `averageUserRating`, `userRatingCount`, `…ForCurrentVersion`, `version`, `currentVersionReleaseDate`, `releaseNotes`, `trackName`, `description`, `screenshotUrls[]`, `ipadScreenshotUrls[]`, `artworkUrl512`, `price`, `fileSizeBytes`, `genres`, `languageCodesISO2A`, `sellerName` | FR : 5 / **1 note**, v1.1.2, 7 captures. US, CH, BE, CA, GB, DE, ES, IT, TH : 0 note | US : 4,72 / 92 921 notes. FR : 4,73 / 14 221 | Un pays par appel (15 pays en 2,8 s). Pas de sous-titre, pas d'histogramme |
| 2 | `https://itunes.apple.com/<cc>/rss/customerreviews/page=<1..10>/id=<ID>/sortby=mostrecent/json` | Avis **écrits** seulement : `id`, `author.name`, `im:rating`, `im:version`, `title`, `content`, `updated`, `im:voteSum` | 0 avis dans les 10 pays testés (le flux n'a pas de clé `entry`) | 50 avis par page, `rel=last` = page 10, donc 500 au plus par pays | Aucune note sans texte. 500 avis maximum |
| 3 | `https://apps.apple.com/<cc>/app/id<ID>` (redirection 301 vers l'URL avec slug, donc `curl -L`, 0,5 à 0,9 Mo) | JSON dans `<script type="application/json" id="serialized-server-data">`, chemin `data[0].data` (détail ci-dessous) | FR : `ratingCounts [1,0,0,0,0]`, 1 note, 6 versions. US : `status` « This app hasn't received enough ratings or reviews to display an overview. » | US : `ratingCounts [80651, 5994, 1905, 1108, 3301]`, 92 959 notes, 8 avis mis en avant, 25 versions | Historique plafonné aux **25 dernières versions** (Opal, ScreenZen, ClearSpace, Instagram, Babbel : toujours 25). Page lourde |
| 4 | `https://itunes.apple.com/<cc>/customer-reviews/id<ID>?displayable-kind=11` + en-tête `X-Apple-Store-Front: <storefront>-<langue>,<n>` (FR `143442-3,32`, US `143441-1,29`) | `ratingCount`, `ratingCountList` (ordre 1★ → 5★), **`totalNumberOfReviews` = nombre d'avis écrits**, `ratingAverage` arrondi au demi | FR : `totalNumberOfReviews: 0` (pas de `ratingCount` renvoyé) | US : 92 959 notes, **8 459 avis écrits**. FR : 14 221 notes, 858 avis écrits | Non documenté. Sans l'en-tête, la réponse n'est pas du JSON. À garder en secours |
| 5 | Captures d'écran actuelles | Source 1 : `screenshotUrls` (URL fixes). Source 3 : `shelfMapping.product_media_phone_.items[].screenshot.template` (`…/fr-01-bloque.png/{w}x{h}{c}.{f}`, avec largeur et hauteur) | 7 captures FR | 8 captures US | Localisées par pays |

### Où sont les données dans la page App Store (source 3)

Chemin de base : `data[0].data`.

- **Note et histogramme :** `shelfMapping.productRatings.items[0]` = `{ ratingAverage, totalNumberOfRatings, ratingCounts: [5★, 4★, 3★, 2★, 1★], status? }`. Le champ `status` porte le message d'Apple quand il n'y a pas assez de notes.
- **Avis mis en avant :** `shelfMapping.allProductReviews.items[]`. Ce sont environ 8 avis `{ id, title, contents, rating, reviewerName, date }`, plus un bloc `EditorsChoice` le cas échéant. Les « Featured Reviews » de Sensor Tower sont exactement ces avis : mêmes 3 premiers, dont « you won't regret it!!! » de xroshu, 22/09/2026.
- **Historique des versions :**
  - Dernière version : `shelfMapping.mostRecentVersion.items[0]` (`primarySubtitle` « Version 4.27 », `secondarySubtitle` = date ISO lisible, `text` = notes).
  - Historique complet : dans `shelfMapping.mostRecentVersion.seeAllAction`, chercher la clé `pageData`, puis `.shelves[0].items[]` (25 au plus, du plus récent au plus ancien, chacun avec `primarySubtitle` = numéro, `secondarySubtitle` = date, `text` = notes).
- **Titre, sous-titre, icône :** `lockup.title`, `lockup.subtitle` (Vision : « Une pause yeux pour débloquer »), `lockup.icon`.
- **Description :** `shelfMapping.description.items[0].paragraph.text`.
- **Achats intégrés et autres infos :** `shelfMapping.information.items[]` avec `title` égal à « Achats intégrés » / « In-App Purchases » (paires `leadingText` / `trailingText`, par ex. « Vision + (annuel) » / « 29,99 € »), « Taille », « Langues », « Âge », « Catégorie ».
- **Événements intégrés :** `shelfMapping.appEvents.items[]`.
- **Apps similaires :** `shelfMapping.similarItems` (« Vous aimerez peut-être aussi », 10 apps). Pour Vision FR : Dopaminer 6761141206, Pausora 6782759863, Time Wallet 6791634978, Mute 6812493167, Waqt 6770054860…

### Contre-vérification

- Le panneau « Rating Breakdown » public de Sensor Tower pour Opal (80 617 / 5 993 / 1 902 / 1 107 / 3 302) recoupe la source 3 à quelques notes près, au décalage de date près (`cap/sensortower-public-opal-ratings-1.png`).
- Pour Vision FR, Sensor Tower affiche **0 note** alors qu'Apple en affiche 1 (`cap/sensortower-public-vision-fr-1.png`). Sur une petite app, la page Apple est plus fraîche que Sensor Tower.
- Appolyn appelle déjà les sources 1 et 2 (`app/api/itunes/route.ts` : `lookup`, `detail` qui lit la page RSS 1, `geo` qui interroge 42 pays). Il ne s'en sert pas pour la page Avis de ta propre app.

### Hors périmètre gratuit

- Le champ mots-clés iOS, les tests PPO et les téléchargements réels des concurrents ne sont dans aucune donnée publique testée.
- Je n'ai pas trouvé le texte promotionnel dans les données testées.
- data.ai a été absorbé par Sensor Tower en 2024 : pas de produit séparé à capturer.

---

## 2. Page Avis, élément par élément

### A1. Note globale (notes avec ET sans texte)

**Ce que font les autres :**
- **App Store, la référence que l'utilisateur voit** (https://apps.apple.com/fr/app/id6780281756, `cap/appstore-vision-fr-notes.png`) :
  - grand « 5,0 sur 5 », histogramme à 5 barres, « 1 notes » ;
  - aucun bloc d'avis quand il n'y en a pas.
- **Appbot** (https://support.appbot.co/help-docs/how-to-use-ratings/, `cap/appbot-ratings-current.png`, `cap/appbot-ratings-over-time.png`) :
  - page « Ratings » sous-titrée « Star ratings with and without text as displayed in the app stores » ;
  - bandeau « Current in USA · Matches the app store » ;
  - ligne verte « Current Live App Store Stats · Stats correct as of just now » ;
  - 3 tuiles : Rating Count (« 7,428 Total ratings »), Avg Stars (étoiles + « 4.8 Stars »), Stars Breakdown.
- **AppFollow Rating Analysis** (https://support.appfollow.io/hc/en-us/articles/360020979238, `cap/appfollow-rating-analysis-34897906694673.png`) :
  - bloc « Summary » avec « Ratings over time 572.7k **+39.5k** », « Total displayed rating 4.877 **+0.001** », « Total displayed rating breakdown » ;
  - l'aide sépare noir sur blanc « Total Ratings (With and Without Reviews) » et « Only Ratings With Reviews » (`cap/appfollow-help-types-of-ratings-1.png`).
- **Sensor Tower public** (https://app.sensortower.com/overview/1497465230?country=US, `cap/sensortower-public-opal-ratings-1.png`) : carte « Average Rating », étoiles et nombre, puis « Rating Breakdown ».

**Gagnant :** Appbot pour la mise en scène (dit en toutes lettres « avec et sans texte », « comme sur l'App Store », fraîcheur horodatée), avec les deltas d'AppFollow.

**À reproduire :**
- En tête de page, 3 tuiles :
  - **Notes** : total tous pays, et « +n sur 7 j » dès 2 relevés ;
  - **Note moyenne** : moyenne pondérée par pays, avec 2 décimales et étoiles ;
  - **Répartition** : barre empilée 5★ → 1★ avec % et nombre.
- Sous-titre fixe : « Toutes les notes, avec ou sans commentaire, comme sur ta fiche App Store. »
- Ligne de fraîcheur : « À jour il y a 12 min · source : App Store ».
- **Données :**
  - lookup (source 1) sur les pays de l'action `geo` existante : total = Σ `userRatingCount` ; moyenne = Σ(moyenne × nombre) / Σ nombre ;
  - histogramme = page App Store (source 3) des seuls pays qui ont au moins 1 note (un seul appel pour Vision).
- Vision affichera : « 1 note · 5,0 · 100 % 5★ · France ».

**Écart avec Appolyn :** rien ne s'affiche, parce que la note est demandée à l'API App Store Connect, qui ne la fournit pas.

### A2. Note par pays

**Ce que font les autres :**
- **Appbot Countries** (https://support.appbot.co/help-docs/how-to-use-countries/, `cap/appbot-countries.png`) :
  - un tableau trié par volume, une ligne par pays : note moyenne, répartition du sentiment, nombre d'avis, % du volume, mini-courbe ;
  - en-têtes cliquables pour trier.
- **Appbot Ratings :** filtre Pays. La page s'ouvre sur le pays qui a le plus de notes.
- **AppFollow :**
  - filtre Pays avec une vue « Worldwide » ;
  - « The country filter lists only the countries you uploaded ratings for, along with the number of ratings in each » (article 360020979238).
- **App Store Connect** (https://developer.apple.com/help/app-store-connect/monitor-ratings-and-reviews/view-ratings-and-reviews, `cap/asc-help-view-ratings.png`) :
  - menu pays en haut à gauche ;
  - Apple rappelle : « a single overview rating for your app for each country or region ».

**Gagnant :** le tableau Appbot, avec la règle AppFollow (ne lister que les pays qui ont des notes, avec leur nombre).

**À reproduire :**
- Tableau « Par pays » trié par nombre de notes, avec les colonnes : Drapeau + pays · Notes · Moyenne · mini-barre 5 segments · Avis écrits · +7 j.
- Uniquement les pays qui ont au moins 1 note. Le clic filtre toute la page sur ce pays.
- **Données :**
  - lookup par pays (notes, moyenne) ;
  - histogramme par la page du pays ;
  - avis écrits = nombre d'entrées RSS (jusqu'à 500), ou `totalNumberOfReviews` (source 4) en secours.
- Vision : une seule ligne, « 🇫🇷 France · 1 · 5,0 · 0 avis écrit ».

**Écart :** absent de la page Avis. Les notes par pays n'existent que dans la fiche d'un concurrent (« Où il est le plus téléchargé »).

### A3. Histogramme des étoiles et son évolution

**Ce que font les autres :**
- **App Store :** 5 barres sans chiffres.
- **Sensor Tower et Appbot :** 5 lignes « ★★★★★ 80,617 » + barre horizontale.
- **AppFollow, deux graphiques :**
  - « Total displayed rating distribution » : colonnes empilées par étoile, ligne bleue « Publicly displayed rating », triangles rouges « App update » sur l'axe, bascule Weekly / Monthly (`cap/appfollow-rating-analysis-34897906694673.png`) ;
  - « Star distribution » des **nouvelles** notes par jour : colonnes empilées, ligne « Average », infobulle par étoile, carrés « Featured » (`cap/appfollow-rating-analysis-4409346113425.png`) ;
  - méthode documentée : « Incremental » = différence entre deux relevés publics quotidiens.
- **Sensor Tower 2014 :** « Review Breakdown Per Day » avec des lignes violettes aux dates de mise à jour. Le survol affiche « Version Update · Icon Change · Screenshot Change » (`cap/sensortower-blog-before-after-2.png`).
- **Appbot :** il faut au moins 5 relevés avant d'afficher la courbe, et « We snapshot ratings once a day from when the app is first tracked ».

**Gagnant :** lignes chiffrées Sensor Tower/Appbot pour l'état du jour, et le graphique AppFollow des nouvelles notes par jour avec les marqueurs de version.

**À reproduire :**
- Bloc « Répartition » : 5 lignes « 5★ ▇▇▇▇ 1 (100 %) ».
- Graphique « Nouvelles notes par jour » :
  - colonnes empilées par étoile = différence entre deux histogrammes quotidiens, par pays puis additionnés ;
  - ligne = moyenne des nouvelles notes ;
  - triangles = tes versions, avec numéro et date. L'historique est lu dans ta propre page App Store, et les 6 versions de Vision sont toutes disponibles.
- Relevé quotidien par pg_cron, comme `cron/blog`.
- Tant qu'il y a moins de 2 relevés : on montre l'histogramme du jour, avec la phrase « La courbe démarre aujourd'hui (1 relevé par jour) ». Jamais de bloc vide.

**Écart :** Appolyn n'a que des puces de filtre 5★…1★, et une courbe de moyenne (`RatingTrend`) qui ne peut pas se remplir (voir §0).

### A4. Liste des avis écrits

**Ce que font les autres :**
- **Appfigures** (https://appfigures.com/products/reviews-ratings, `cap/appfigures-reviews-ratings-5.png`) :
  - carte : icône de l'app avec la version dessous (« v1.4.1 »), étoiles, titre en gras, texte, « By Xnickblack19 », drapeau + pays à droite.
- **AppFollow Reviews feed** (`cap/appfollow-competitors-51346577688081.png`, https://support.appfollow.io/hc/en-us/articles/360020979878) :
  - en haut, des indicateurs : Sentiment score, Replies, Reply rate, Store reply time, chacun avec sa variation ;
  - onglets « Reviews to Report 119 · No replies 1820 · Draft replies » ;
  - carte : date et heure, « Report », menu ⋮ ;
  - colonne droite : Username, Country (drapeau), Review language, App version ;
  - étiquettes, et champ « Write a reply… » directement sous l'avis.
- **AppTweak App Reviews Manager** (https://help.apptweak.com/en/articles/6817601-how-to-use-app-reviews-manager, `cap/apptweak-help-reviews-manager-3.png`) :
  - barre d'indicateurs « Total reviews 3071 · Reviews w/o reply 2141 · Average rating 3.87 · Star distribution » ;
  - 2 vues par défaut : « All reviews » et « Negative w/o reply ».

**Gagnant :** la carte AppFollow (métadonnées en colonne, réponse sous l'avis), avec la barre d'indicateurs et les vues par défaut d'AppTweak.

**À reproduire :**
- Carte :
  - étoiles + titre en gras ;
  - texte ;
  - ligne grise « pseudo · 🇫🇷 France · v1.1.2 · 23 nov. 2026 » ;
  - à droite, statut « Sans réponse » ou « Répondu ».
- Barre au-dessus de la liste : « Avis écrits · Sans réponse · Note moyenne des avis écrits · Répartition ».
- **Données :**
  - API App Store Connect `customerReviews` pour ta propre app (`territory`, `createdDate`, `reviewerNickname`, `rating`, `title`, `body`) ;
  - pays en clair plutôt que le code « FRA » ;
  - version = `im:version` du RSS quand l'avis y figure (même auteur, titre et date). Sinon on n'affiche pas de version, on ne la devine pas.

**Écart :** Appolyn a déjà la carte de base, un résumé « En bref » et l'export CSV. Il manque la version, le pays en clair, la barre d'indicateurs et le lien avec les notes sans texte.

### A5. État « des notes mais aucun avis écrit » (le cas de Vision)

**Ce que font les autres :**
- **App Store FR :** la note et l'histogramme s'affichent, aucun bloc d'avis.
- **App Store US :** phrase d'Apple « This app hasn't received enough ratings or reviews to display an overview. » (`cap/appstore-vision-us-notes.png`).
- **Sensor Tower :** deux cartes côte à côte.
  - À gauche « Featured Reviews » avec l'encadré « No reviews available in this country/region. » ;
  - à droite « Average Rating » et « Rating Breakdown », toujours remplis (`cap/sensortower-public-vision-fr-1.png`).
- **AppFollow et Appbot :** deux pages distinctes, Notes et Avis. Le graphique des avis « provides data for ratings with reviews only ».

**Gagnant :** les deux cartes de Sensor Tower : les notes restent visibles même quand les avis sont vides.

**À reproduire :**
- Jamais d'écran vide plein page si le nombre de notes est supérieur à 0. Les blocs A1 à A3 restent affichés.
- À la place de la liste : « **1 note, 0 avis écrit.** Sur l'App Store, la plupart des gens notent sans écrire. Ta note (5,0 en France) est comptée et affichée sur ta fiche. Les avis écrits arriveront ici dès le premier. » + bouton « Voir ma fiche App Store ».
- Écran vide uniquement si le total est 0 dans tous les pays, avec la phrase d'Apple : « Pas encore assez de notes pour afficher une note globale sur l'App Store. »
- **Données :** lookup ; `totalNumberOfReviews` (source 4) ou RSS vide pour le « 0 avis écrit ».

**Écart :** Appolyn dit « Aucun avis pour l'instant… dès que des utilisateurs noteront ton app ». C'est faux pour Vision, et c'est exactement la question du fondateur.

### A6. Filtres et tri

**Ce que font les autres :**
- **App Store Connect :** pays, « All Versions », « All Ratings », « All Reviews » (avis modifiés ou répondus).
- **Appfigures :** « Filter reviews by star rating, version, country, or keyword ».
- **AppFollow :**
  - panneau de droite : Period (7, 30, 90 j, cette année, personnalisé), Review rating (cases 5★…1★), Review language, Country ;
  - tri « Newest first » ;
  - onglets avec compteurs (`cap/appfollow-competitors-51346577688081.png`).
- **AppTweak :**
  - vues enregistrées (nom et couleur) ;
  - filtre « Review update status » : No update / Review updated / Rating updated / **Updated after reply**.

**Gagnant :** les onglets avec compteurs et le panneau d'AppFollow, plus la vue « Négatifs sans réponse » et le filtre « modifié après ta réponse » d'AppTweak.

**À reproduire :**
- Onglets « Tous (n) · Sans réponse (n) · Négatifs sans réponse (n) · Brouillons (n) ».
- Filtres : étoiles (choix multiple), pays (seulement ceux présents), version, période (7, 30, 90 j, tout), recherche.
- Tri : récents, anciens, note.
- **Données :** l'API App Store Connect accepte `filter[rating]`, `filter[territory]` et `sort` ; la version vient du RSS.

**Écart :** Appolyn propose une seule étoile à la fois (en double avec les puces du haut), Tous/Sans réponse/Répondus sans compteurs, la recherche, le tri et le CSV. Il manque pays, version, période, compteurs et vue « Négatifs sans réponse ».

### A7. Réponse

**Ce que font les autres :**
- **Appfigures :** bloc « Reply to this review », menu « Select Template », case « Save this reply as a template » (`cap/appfigures-reviews-ratings-5.png`).
- **AppFollow :**
  - champ de réponse sous l'avis ;
  - réponse publiée affichée « Developer console · date · status is Replied » ;
  - lien « Save reply as template » ;
  - indicateurs Reply rate et Store reply time (`cap/appfollow-help-reviews-feed-2.png`).
- **AppTweak :** « Show thread » (historique avis/réponse), filtre « Updated after reply ».

**Gagnant :** Appfigures pour les modèles, AppFollow pour le statut et le taux de réponse.

**À reproduire :**
- Garder le brouillon IA actuel, et ajouter :
  - un menu « Modèles » avec « Enregistrer comme modèle » ;
  - le statut réel renvoyé par Apple (`state` de la réponse : en attente de publication, ou publiée), lu dans `include=response` ;
  - dans la barre du haut, l'indicateur « Taux de réponse ».

**Écart :**
- `get-ratings` lit `state` mais le jette (l. 1105).
- Après publication, l'écran affiche « Réponse publiée » même si Apple ne l'a pas encore mise en ligne.
- Pas de modèles.

### A8. Traduction

**Ce que font les autres :**
- **AppTweak :** bouton « Translate reviews » en haut à droite des filtres. La traduction s'affiche sous chaque avis et chaque réponse, avec le code de langue entre crochets.
- **AppFollow :** interrupteur « Translation » dans les réglages du flux, ligne « Review language » sur chaque carte, action ⋮ « Translate ».
- **Appfigures :** « Automatic Translation: understand reviews from any country in your preferred language instantly ».

**Gagnant :** AppTweak (un bouton, la traduction sous l'original, langue indiquée).

**À reproduire :**
- Bouton « Traduire en français ». Sous chaque avis non français, le texte traduit en gris avec « [EN → FR] ».
- Le brouillon de réponse est rédigé dans la langue de l'avis.
- **Données :** la route IA existante d'Appolyn.

**Écart :** absent.

### A9. Alertes

**Ce que font les autres :**
- **Appfigures** (`cap/appfigures-reviews-ratings-4.png`) :
  - alerte « New Reviews · When there are new user reviews » ;
  - options Apps et Star rating ;
  - envoi par e-mail, Slack ou mobile ;
  - e-mail type « There are 4 new reviews for 7 Minute Workout », avec des cartes (étoiles, titre, texte, « By … · v6.3.1 · United States »).
- **AppFollow :** intégrations Slack, Teams, webhook et e-mail, bouton « Set up monitoring agent ».
- **AppTweak Smart Insights :** fil interne, Slack « instant » (app, pays, store), e-mail.

**Gagnant :** Appfigures (une règle avec filtres et un e-mail lisible).

**À reproduire :**
- Interrupteur « Me prévenir par e-mail », avec filtres étoiles (par ex. 1-2★ seulement) et pays.
- Un récapitulatif par jour qui liste :
  - les **nouvelles notes**, détectées par l'écart de l'histogramme quotidien : « +1 note 5★ en France », ce qu'aucun e-mail d'Apple ne dit à un dev indé ;
  - les nouveaux avis écrits, en cartes au format Appfigures.
- Déclenché par la même tâche pg_cron que A3.

**Écart :** aucune alerte d'avis dans Appolyn. Aucune tâche planifiée ne lit les avis.

---

## 3. Page Concurrents, élément par élément

### C1. Ajout d'un concurrent

**Ce que font les autres :**
- **AppFollow Competitor Apps** (https://support.appfollow.io/hc/en-us/articles/360020832857) :
  - parcours « Add new » → plateforme → nom ou URL collée → pays → « Add as competitor » ;
  - choix des concurrents dès l'inscription ;
  - concurrents marqués « C » dans le sélecteur d'app.
- **MobileAction App Update Timeline** (https://helpcenter.mobileaction.co/en/track-app-version-updates-with-app-update-timeline) :
  - « You do not need to have the app added to your MobileAction platform account to view its update history » ;
  - jusqu'à 9 concurrents en lignes (`cap/mobileaction-timeline-image4.png`).
- **AppTweak :** « If the app isn't followed, AppTweak will only show changes in versions ». Suivre l'app déclenche le suivi complet des métadonnées à partir de ce jour (`cap/apptweak-help-timeline-*.png`, FAQ).

**Gagnant :** MobileAction (l'historique est visible tout de suite), avec les suggestions d'AppFollow à l'inscription.

**À reproduire :**
- Garder la recherche en direct actuelle.
- Ajouter au-dessus une rangée « Concurrents proposés par l'App Store » : les 10 apps de `similarItems` de **ta** page App Store, chacune avec un bouton +. Pour Vision : Dopaminer, Pausora, Time Wallet, Mute, Waqt…
- À l'ajout, 3 actions immédiates :
  1. un instantané complet (liste de C4) ;
  2. l'import des 25 dernières versions publiées (source 3) ;
  3. un message « 25 mises à jour importées depuis l'App Store (depuis le 05/08/2026) ».

**Écart :** l'ajout ne prend qu'un instantané pauvre, ne propose aucun concurrent, et le seul concurrent suivi (Babbel) est hors sujet.

### C2. Carte et tableau de comparaison

**Ce que font les autres :**
- **AppTweak ASO Report** (https://help.apptweak.com/en/articles/4368270, `cap/apptweak-help-compare-metadata-2.png`) :
  - tableau avec ton app et tes concurrents en colonnes (icônes) ;
  - lignes ASO Score / App Texts / App Visuals / App Info, avec pastilles de couleur ;
  - vue détaillée par onglets (Name, Subtitle, Description, Screenshots, Reviews and Ratings, Versions…), une ligne par app avec le nombre de caractères.
- **Appfigures Compare apps** (`cap/appfigures-app-intelligence-4.png`) :
  - une courbe par app sur le même graphique ;
  - carte d'app : icône, nom, sous-titre, « ★ 4.55 (14.9M) », catégories, « Released 10 years ago », « Updated 1 day ago ».
- **AppFollow, page d'une app** (`cap/appfollow-competitors-51346611202449.png`) :
  - en-tête : icône, nom, éditeur, « 4.8 ★ 663.7k ratings » ;
  - tuiles Category / Price / Size ;
  - sélecteur de version « 11.11.1 | Sep 18, 2026 ».
- **MobileAction :** ligne d'en-tête « Calm · Health & Fitness · ★ 4.72 · Free · … · View in App Store ».

**Gagnant :** le tableau côte à côte d'AppTweak pour comparer, la carte Appfigures pour chaque app.

**À reproduire :**
- Tableau « Toi face à tes concurrents ». Colonnes = ton app (en premier, surlignée) + chaque concurrent.
- Lignes, toutes tirées des données gratuites :
  - Note (moyenne · nombre, pays choisi) ;
  - Nouvelles notes sur 30 j ;
  - Dernière version (numéro + « il y a 4 j ») ;
  - Mises à jour sur 90 j (comptées dans l'historique : Babbel 16, Opal 16, Vision 4) ;
  - Prix et achats intégrés (fourchette lue dans `information`) ;
  - Titre (n/30 caractères) ;
  - Sous-titre (n/30) ;
  - Nombre de captures ;
  - Langues ;
  - Taille.
- Carte de chaque concurrent : en plus de l'actuelle, « v22.25.0 · il y a 8 j » et « 16 mises à jour en 90 j ».

**Écart :** Appolyn n'a que des cartes (icône, nom, note figée depuis juin), sans ta propre app et sans tableau.

### C3. Frise des changements, remplie dès le premier jour

**Ce que font les autres :**
- **MobileAction** (`cap/mobileaction-timeline-image4.png`, `-image3.png`, `-image1.png`, `-image2.png`) :
  - grille : une ligne par app (ton app + concurrents), une colonne par jour, une pastille verte par mise à jour ;
  - survol « V 6.87.1 · Version · Size » ;
  - dessous, bloc « Updates » : « Last Update Date · Version · 9 Updates Found », puis une ligne par date avec des puces (Version, Size) ;
  - filtres « All Update Types » (Title, Subtitle, Promotional Text, Description, What's New…) et période (Last 7/14/30/90 days).
- **AppTweak ASO Timeline** (`cap/apptweak-help-timeline-2.png`, `cap/apptweak-help-metadata-history-2.png`) :
  - même grille, avec des pastilles vertes (mise à jour), orange (test A/B), violettes (événement) ;
  - le survol liste les éléments changés ;
  - filtre avec compteur par type (« Screenshots 34 changes », « Version 9 changes ») ;
  - 90 jours par défaut.
- **AppFollow Update Timeline** (https://support.appfollow.io/hc/en-us/articles/360020978778, `cap/appfollow-update-timeline-360020857398.png`, `cap/appfollow-update-timeline-50871882498065.png`) :
  - calendrier « Summary » : point bleu « Metadata Updates », rond clair « Visual Updates », infobulle « 1.43.0 · Dec 15, 2020 · Details → » ;
  - dessous, flux « Recent updates » ;
  - 14 types : Title, Description, Short Description, Icon, Screenshots, Video, Price, In-App Purchases, Category, Developer Name, Url, Version, In-App Events, Page Header.
- **Appfigures** (https://app.appfigures.com/reports/app-profile/ua_KsmJbV/update-timeline, `cap/appfigures-update-timeline-1.png`) :
  - titre « A complete history of all updates to this app, highlighting important metadata changes and release notes » ;
  - « This app has been updated 100 times » ;
  - carte = version, « 0 seconds ago », store, Release Notes, « Name changed in 1 language », « Subtitle changed in 1 language » ;
  - filtres Name / Subtitle / Description / File size changes.
- **Sensor Tower 2014** (`cap/sensortower-blog-update-timeline-2.png`) : une ligne par date, avec des puces colorées « Version », « Screenshots », « Description ».

**Comment ils remplissent l'historique au premier jour :**
- MobileAction et Appfigures montrent tout de suite l'historique des versions de n'importe quelle app.
- AppTweak affiche les « changes in versions » même pour une app non suivie.
- AppFollow et Appbot disent clairement que les notes ne sont relevées qu'**à partir du jour d'ajout**, sans rattrapage.
- Donc : les **versions** viennent de l'historique publié par l'App Store, les **autres changements** du relevé quotidien.

**Gagnant :** la grille de MobileAction (ton app + concurrents sur les mêmes jours), avec en dessous le flux de cartes d'Appfigures/AppFollow.

**À reproduire :**
- Grille : lignes = ton app + chaque concurrent, colonnes = jours de la période (7, 30, 90 j). Deux types de pastilles : « Version » (plein) et « Fiche » (contour : titre, captures, prix…).
- Survol : « 22.25.0 · 03/12 · Version, Notes de version ».
- Dessous, le flux du plus récent au plus ancien. Chaque carte : icône, nom, date, puces de type, extrait des notes de version, bouton « Voir avant / après ».
- Ligne d'info : « Versions : historique officiel de l'App Store (25 dernières). Titre, captures, prix, etc. : suivis depuis le jj/mm, jour de l'ajout. »
- Avec Babbel et 90 jours, on verrait 16 versions au lieu de « Premier relevé ».
- **Données :**
  - `versionHistory` de la source 3, datée par Apple. On affiche cette date de publication, pas la date de détection ;
  - stockage dans une table d'événements (app, type, avant, après, date, source « historique App Store » ou « relevé Appolyn »).

**Écart :** le journal d'Appolyn ne compare que des instantanés Appolyn. Il ne pouvait donc qu'être vide, et il l'est.

### C4. Détection quotidienne

**Ce que font les autres :**
- **AppTweak :** « Every day our tool scans all the app pages in our database ».
- **AppFollow :** « We start collecting ratings at the backend as soon as the app is added », sur les pages publiques de chaque pays.
- **Appbot :** « We snapshot ratings once a day ».

**Gagnant :** un relevé côté serveur une fois par jour (tous le font, aucun ne dépend de l'ouverture d'une page).

**À reproduire :**
- Route `app/api/cron/competitors`, protégée par `CRON_SECRET` et lancée par pg_cron chaque jour, comme `cron/blog`.
- Pour chaque concurrent et pour ta propre app : lookup + page App Store du pays suivi.
- Instantané enregistré, puis comparaison avec la veille :

| Type | Champ | Source |
|---|---|---|
| Version + notes | `version` / `releaseNotes` / `currentVersionReleaseDate` | 1 et 3 |
| Titre | `trackName` | 1 |
| Sous-titre | `lockup.subtitle` | 3 |
| Description | `description` | 1 |
| Icône | chemin de `artworkUrl512` (règle `iconKey` actuelle) | 1 |
| Captures | liste ordonnée `screenshotUrls` : ajoutées, retirées, réordonnées | 1 |
| Prix | `price` | 1 |
| Achats intégrés | paires nom/prix de `information` | 3 |
| Catégorie | `genres` | 1 |
| Taille | `fileSizeBytes` | 1 |
| Langues | `languageCodesISO2A` | 1 |
| Événements intégrés | `appEvents` | 3 |
| Note | seuil ± 0,1, et nouvelles notes par jour | 1 et 3 |

- Garder la mise à jour à l'ouverture de la page en complément, après avoir corrigé la fermeture sur la liste vide (§0).

**Écart :** aucune tâche planifiée. La mise à jour à l'ouverture ne tourne pas. Il manque 7 des 13 types, et le sous-titre, les achats intégrés et les événements ne sont même pas lus.

### C5. Avant / après

**Ce que font les autres :**
- **AppFollow** (`cap/appfollow-update-timeline-360020769117.png`) :
  - en-tête « Version 10.2.3 → 11.0.0 · Release Date | Last metadata update », puis Release Notes ;
  - deux colonnes « Old » (filet rouge) et « New » (filet vert), élément par élément : Icon, Screenshots (par appareil), Description.
- **AppTweak :**
  - bouton « Before/After » : captures côte à côte (`cap/apptweak-help-timeline-3.png`) ;
  - pour le texte, « highlighted in red is what has been deleted, text in green is what has been added », avec du texte barré (`cap/apptweak-help-metadata-history-2.png`).
- **MobileAction** (`cap/mobileaction-timeline-image5.png`) :
  - panneau avec la date et des flèches ‹ › pour passer d'une mise à jour à l'autre ;
  - par élément, une pastille grise « BEFORE » et une verte « AFTER ».
- **Sensor Tower 2014 :** captures « ajoutées / retirées » séparées iPhone/iPad, description en rouge et vert, icône avant/après.

**Gagnant :** les colonnes Ancien/Nouveau d'AppFollow, avec le surlignage mot à mot d'AppTweak et les flèches ‹ › de MobileAction.

**À reproduire :**
- Panneau latéral : « Babbel · 03/12/2026 ‹ › ».
- Une section par élément changé, deux colonnes « Avant » / « Après » :
  - **captures :** vignettes à partir du `template` (`{w}x{h}`), badges « ajoutée » et « retirée » ;
  - **texte** (titre, sous-titre, description, notes de version) : diff mot à mot, supprimé en rouge barré, ajouté en vert ;
  - **prix et achats intégrés :** lignes avant/après.
- Pour une version importée de l'historique App Store : seulement « Version 22.24.2 → 22.25.0 » et les notes. On ne montre pas d'avant/après de captures inventé.

**Écart :** impossible aujourd'hui. Seul le nombre de captures est stocké, et le journal n'affiche que « 7 → 8 ».

### C6. Alertes concurrents

**Ce que font les autres :**
- **AppTweak Smart Insights** (https://www.apptweak.com/en/aso-blog/smart-insights-monitor-competitors-app-store-updates) :
  - alertes sur les changements de métadonnées et la mise en avant ;
  - fil interne, Slack « instant » (app, pays, store) et e-mail ;
  - le clic ouvre « which metadata element changed, when, and a before/after comparison ».
- **MobileAction :** bouton « Create Alerts » dans l'en-tête de la frise.
- **Appfigures :** « Competitor Alerts: daily competitor performance alerts delivered automatically » (`cap/appfigures-app-intelligence-*.png`).

**Gagnant :** AppTweak (l'alerte mène directement à l'avant/après).

**À reproduire :**
- Un e-mail par jour, « Ce qui a changé chez tes concurrents hier », groupé par app, avec des puces (Version, Captures, Prix…) et un lien vers l'avant/après de C5.
- Une pastille avec le nombre de nouveautés sur « Concurrents » dans la barre latérale.
- Même tâche pg_cron que C4.

**Écart :** absent.

---

## 4. Changements, dans l'ordre

1. **Avis : afficher la vraie note.** Lire note et nombre de notes par pays avec le lookup public (pays de l'action `geo`), au lieu des champs App Store Connect qui n'existent pas. Tuiles A1 et tableau A2. Corrige « pourquoi mes avis n'apparaissent pas ».
2. **Avis : état « notes sans avis écrit » (A5).** « 1 note, 0 avis écrit… », avec les blocs de note toujours visibles. Plus jamais « Aucun avis » quand la fiche affiche une note.
3. **Concurrents : importer l'historique des versions dès l'ajout (C1, C3).** Les 25 dernières versions, lues dans le JSON de la page App Store et datées par Apple. Babbel passe de « Premier relevé » à 16 mises à jour sur 90 jours, sans attendre.
4. **Relevé quotidien côté serveur (C4, A3).** Route `cron/competitors` lancée par pg_cron, qui couvre aussi ta propre app (histogramme par pays). Instantané enrichi (sous-titre, description, URL des captures, notes de version, achats intégrés, langues, taille, événements). Corriger aussi la mise à jour à l'ouverture, qui boucle sur une liste vide.
5. **Avant / après (C5).** Colonnes Avant/Après, diff de texte rouge/vert, captures ajoutées/retirées, flèches ‹ ›.
6. **Frise en grille (C3).** Ton app et tes concurrents sur les mêmes jours, flux de cartes en dessous, filtres par type avec compteurs, période 7/30/90 j.
7. **Concurrents proposés par l'App Store (C1).** Les 10 apps de « Vous aimerez peut-être aussi » de ta propre fiche, à ajouter en un clic.
8. **Tableau « Toi face à tes concurrents » (C2).** Note, nouvelles notes sur 30 j, dernière version, rythme de mises à jour, prix et achats intégrés, titre et sous-titre avec nombre de caractères, captures, langues.
9. **Avis : histogramme et nouvelles notes par jour (A3).** Colonnes empilées par étoile, avec les marqueurs de tes versions.
10. **Avis : carte enrichie, barre d'indicateurs, onglets avec compteurs, filtres pays/version/période (A4, A6).**
11. **Alertes (A9, C6).** Récapitulatif quotidien par e-mail : nouvelles notes, nouveaux avis, changements des concurrents avec lien vers l'avant/après.
12. **Réponse (A7) et traduction (A8).** Statut réel de la réponse chez Apple, modèles de réponse, taux de réponse, bouton « Traduire ».
