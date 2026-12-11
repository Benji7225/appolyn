# Appolyn : les mots-clés ASO, comparés aux meilleurs outils (11/12/2026)

Recherche produit pour Appolyn (branche `autopilote`). Aucune ligne de code modifiée, aucun compte créé, aucune connexion, aucun paiement.

Toutes les captures sont dans `/private/tmp/claude-501/s/152035332825/scratchpad/references/keywords/`. Dans ce document, un nom de capture comme `astro-chart.png` désigne toujours ce dossier.

**D'où viennent les captures des concurrents :** leurs centres d'aide officiels, qui montrent des captures du vrai produit, leurs démos publiques gratuites (l'optimiseur d'Appfigures, l'outil de localisations d'Astro) et leurs sites. Je n'ai rien testé derrière une connexion : une capture d'aide peut avoir quelques versions de retard sur le produit.

**Outils non couverts :**
- AppFollow : aucune capture publique exploitable de son module mots-clés.
- Keyword Tool : c'est un générateur de suggestions par autocomplétion. Il ne sert pas pour l'optimiseur, mais sa fonction est reprise au §2.2 (source « autocomplétion »).
- Sensor Tower : seulement un vieil article de blog (Traffic Score de 0 à 10, Difficulty de 1 à 10). App Radar, racheté par SplitMetrics, le remplace ici.

---

## 0. En bref

**« Est-ce que la partie mot-clé est fonctionnelle et rapide ? »**

- **Rapide côté données, lent côté page.** Les requêtes elles-mêmes prennent 0,7 à 1,1 s. Pourtant les chiffres apparaissent à **6,4 s à froid et 5,5 s à chaud** sur la page Mots-clés, et le score global n'arrive qu'à **9,6 s** sur la page Localisation. La différence vient du démarrage du JavaScript : un trou de 2,7 s entre les premiers chunks et les suivants. C'est probablement le serveur de développement, il faut remesurer en production.
- **Fonctionnelle en apparence, fausse sur le fond.** La « Popularité » n'est pas une popularité de recherche. C'est la somme des avis des 10 premières apps passée au log (`lib/aso.ts`, `computeKeywordMetrics`). Résultat : « take » sort à 99, « social » à 99, « media » à 99, « vision » à 87. Tous les outils sérieux affichent la popularité Apple Search Ads (de 5 à 100, médiane vers 27 selon AppTweak).
- **L'optimisation automatique par pays décrite par le fondateur n'existe pas.** Le bouton « Générer les N manquantes (IA) » traduit locale par locale, sans aucune donnée de mots-clés. Dans le code, une langue = un pays. Les langues « cachées » qu'Apple indexe dans chaque vitrine ne sont prises en compte nulle part.

**Les gagnants, élément par élément :**
- Tableau : Astro pour la ligne, Appfigures pour les résumés, AppTweak pour le pied de tableau.
- Suggestions : Astro pour le parcours, AppTweak pour les sources.
- Scores : popularité Apple Ads présentée comme chez ASO.dev.
- Pays : le sélecteur d'Astro.
- **Optimisation par pays : le Meta Builder d'ASO.dev**, plus le Metadata Simulator et l'ASO Agent d'AppTweak, plus les jetons d'Asodesk.
- Publication : Appolyn le fait déjà, avec la mise en scène d'App Radar à reprendre.
- Vitesse : le modèle Astro et AppTweak, c'est-à-dire un relevé en tâche de fond et un affichage de la dernière valeur, datée.

---

## 1. Appolyn aujourd'hui (mesuré le 11/12/2026 sur `localhost:3000`)

### Captures

| Capture | Ce qu'elle montre |
|---|---|
| `appolyn-keywords.png` | Page Mots-clés, 1 mot-clé suivi (« vision » FR) |
| `appolyn-keywords-suggestions.png` | Après « Découvrir » |
| `appolyn-keywords-expanded.png` | Ligne dépliée : message « Reviens demain » et top 10 |
| `appolyn-localization.png`, `appolyn-localization-10s.png` | Grille des langues, score global 66/100 |
| `appolyn-localization-editor-enUS.png`, `appolyn-localization-editor-frFR.png` | Modale d'édition |

### Mesures

| Mesure | Valeur |
|---|---|
| Mots-clés, à froid : texte de la page / chiffres | 5,4 s / 6,4 s |
| Mots-clés, à chaud : coquille / chiffres | 4,8 s / 5,5 s |
| Requêtes Supabase / proxy `itunes-search` | 40 à 230 ms / 136 ms |
| Bouton « Découvrir » (suggestions) | 1,4 s |
| Localisation : cartes / score global | 6,5 s / 9,6 s |
| Action `get-localizations` de `asc-proxy` | 2,6 s |
| Appels `/api/aso-score` après les cartes | environ 31, de 68 à 244 ms chacun, de 7,8 à 9,8 s |

Charge du Mac pendant les mesures : entre 3,9 et 6,6. Les temps sont donc un peu gonflés.

### Défauts constatés, preuves à l'appui

1. **Popularité fausse.** La formule : `log10(somme des avis du top 10 + 1) / 7,3 × 100`. Elle mesure la taille des apps qui sortent sur le mot, pas le nombre de recherches. Suggestions renvoyées pour Vision aux États-Unis : « take » pop 99 / diff 47, « camera checks » 57/18, « vision break » 61/32, « eyes » 72/52, « locks » 62/53. Pour en-US, la modale note « social » 99 et « media » 99.
2. **Difficulté acceptable dans l'idée**, parce qu'elle est calculée sur le top 10, comme chez AppTweak et Appfigures. Formule : moyenne de `log10(avis + 1)`, plus la part des titres du top 10 qui contiennent le mot-clé.
3. **Rang.** C'est la position de l'app dans les 50 résultats de l'API iTunes Search.
   - Vérifié aujourd'hui sur « vision » en France : l'API iTunes et la recherche web `apps.apple.com/fr/iphone/search?term=vision` donnent **les 8 mêmes premières apps dans le même ordre** (10 en commun sur les 12 premières).
   - Le rang est donc une bonne approximation de la recherche web de l'App Store. La recherche réelle sur iPhone, personnalisée et avec la publicité, n'est vérifiable avec aucune source gratuite.
   - Les vrais défauts sont ailleurs : le rang s'arrête à 50, il n'est recalculé qu'à l'ouverture de la page, et il n'a aucun historique côté serveur.
4. **10 pays codés en dur** sur la page Mots-clés : us, gb, de, fr, jp, au, ca, br, in, kr.
5. **Historique de rang.** Un point par jour, et seulement si quelqu'un ouvre la page. Sinon, la ligne dépliée affiche « L'historique de rang se construit automatiquement… Reviens demain ».
6. **Tout est recalculé à chaque visite**, avec un appel iTunes par mot-clé. L'API iTunes accepte environ 20 appels par minute et par adresse IP : 100 mots-clés sur 5 pays ne tiennent pas dans une ouverture de page.
7. **Localisation pensée par langue, jamais par pays.**
   - `ASC_LOCALES` associe chaque langue à un seul pays (par exemple `ca` → `es`).
   - Elle compte **39 langues alors qu'Apple en liste 50**. Il manque bn, gu, kn, ml, mr, or, pa, sl, ta, te, ur.
   - La barre affiche une incohérence : « 38 / 39 langues · 2 marché(s) à conquérir ».
8. **La note des mots-clés dans la modale s'arrête à 10 termes.** Vision en-US en a 15, les 5 derniers ne sont jamais notés.
9. **La génération IA (`/api/generate-metadata`) ne reçoit aucune donnée de mots-clés.**
   - « Améliorer avec l'IA » garde la version qui a le meilleur score, mais ce score repose sur la fausse popularité.
   - Ce qui est bon et à garder : `cleanKeywords` retire les doublons, les mots génériques, les mots déjà présents dans le titre ou le sous-titre, et le singulier ou pluriel d'un mot déjà là. `dropTitleWords` garantit le « zéro répétition » côté serveur. Ces deux règles ne travaillent qu'**à l'intérieur d'une locale**.
10. **Le sous-titre de la page dit déjà le manque :** « Le volume de recherche exact nécessite Apple Search Ads (à venir) ».

---

## 2. Élément par élément

### 2.1 Tableau des mots-clés suivis

**Les acteurs**

- **Astro.** Sources : https://tryastro.app/ et https://tryastro.app/docs/data-overview-keywords/. Captures `astro-hero.png`, `astro-chart.png`, `astro-app-list.png`.
  - Colonnes : Keyword, Notes, Last update, Popularity (nombre et mini-barre rouge, jaune ou verte), Difficulty (nombre et barre rouge quand elle est élevée), Position (laurier pour le haut du classement, flèches vertes ou rouges de variation), Apps in Ranking (5 icônes et « +187 »).
  - Notes de version 2026.18.0 du 09/12/2026 : la courbe de rang distingue « Out of ranking » (× dans une bande rouge « Out ») de « Not checked » (ligne grise en pointillés).
- **AppTweak.** Source : https://help.apptweak.com/en/articles/4056262-how-to-analyze-your-keyword-list. Captures `apptweak-keyword-table-01.png` à `-08.png`.
  - Colonnes Volume, Max Reach, Results, Difficulty de 0 à 100 (difficulté à entrer dans le top 10), Chance, KEI, Relevancy, Rank avec son mini-historique, Growth (« in » en vert, « out » en rouge), Installs, et « Edit Columns ».
  - Badges M (le mot est dans les métadonnées) et B (marque).
  - **Pied de tableau** avec les moyennes : No. Keywords 10, Volume 9, Difficulty 37, Chance 87, KEI 32, Rank « 3 (2 unranked) ».
  - Ajout par copier-coller (virgules ou retours à la ligne), mise à jour toutes les 24 h.
- **Appfigures.** Source : https://help.appfigures.com/en/article/keyword-performance-9f0ocx/. Capture `appfigures-keyword-performance.jpg`.
  - **Trois cartes au-dessus du tableau** :
    - Average Rank 6 ↑1, avec High 1 et Low 9 ;
    - Keyword Distribution : Top 5, Top 25, Top 100, au-delà de 100 ;
    - Keyword Movement : ↑6 Went up, ↓2 Went down, Unchanged, avec une barre verte et rouge.
  - Graphique jusqu'à 10 mots-clés, à l'heure ou au jour, avec des alertes.
- **App Radar.** Source : https://help.appradar.com/en/articles/9562303-store-listing-editor. Captures `appradar-editor-01.png` à `-08.png`.
  - Onglet Tracker : Keyword avec un bouton graphique, Type (badge B), Rank (« unranked » en gris), Change (▲ vert, ▼ rouge), Volume avec mini-barre, Difficulty, période « Last 7 Days ».

**Gagnant : Astro pour la ligne**, la plus lisible avec un nombre, une barre colorée et des icônes. On y ajoute **les 3 cartes d'Appfigures** au-dessus et **le pied de tableau d'AppTweak**.

**La spécification à reproduire**

1. **Au-dessus du tableau, 3 cartes à la Appfigures :**
   - Rang moyen, avec sa variation sur 7 jours et le meilleur et le pire rang ;
   - Répartition : Top 5, Top 25, Top 100, au-delà de 100, non classé ;
   - Mouvements sur 24 h : montés en vert, descendus en rouge, inchangés.
2. **Colonnes, dans cet ordre :**
   - case à cocher ;
   - **Mot-clé**, avec le drapeau du pays et des badges **T**, **S** ou **K** quand le mot est déjà dans le titre, le sous-titre ou le champ mots-clés de la version en ligne (le badge M d'AppTweak, précisé par champ comme dans son simulateur) ;
   - **Popularité** : nombre et mini-barre ;
   - **Difficulté** : nombre et mini-barre ;
   - **Opportunité** : c'est l'équivalent du KEI d'AppTweak, à garder ;
   - **Position** : « #3 » et une flèche colorée avec l'écart sur 24 h ;
   - **Apps en tête** : 5 icônes et « +N », comme chez Astro ;
   - **Relevé** : « il y a 3 h », le « Last update » d'Astro.
3. **Les couleurs, avec des bandes prises chez les concurrents et non inventées :**
   - Popularité, bandes d'ASO.dev : 0 à 5 très faible (gris), 6 à 19 faible, 20 à 59 moyenne, 60 à 84 haute, 85 à 100 très haute.
   - Difficulté, bandes d'Appfigures : 0 à 9, 10 à 19, 20 à 59, 60 à 84, 85 à 100. Rouge au-dessus de 75 : c'est le seuil recommandé par Astro.
4. **Le rang sans tiret.**
   - « Non classé » en gris, comme chez App Radar.
   - « Pas encore relevé » en pointillés, comme chez Astro.
   - Aujourd'hui Appolyn affiche un tiret dans les deux cas.
5. **Le graphique de la ligne dépliée :**
   - jusqu'à 10 mots-clés superposés (Appfigures) ;
   - l'axe vertical inversé, avec la 1re place en haut ;
   - une bande « Hors classement » et une ligne pointillée « Pas relevé » (Astro) ;
   - **un trait vertical à chaque version publiée** (AppTweak Monitor, captures `apptweak-monitor-01.png` à `-05.png`).
6. **Pied de tableau** : nombre de mots-clés, popularité moyenne, difficulté moyenne, rang moyen « 12 (3 non classés) ».
7. **Sélection multiple et barre d'actions** : Supprimer, Exporter en CSV, « Envoyer dans l'optimiseur ». Ce sont « Move to table » et « Analyze all » chez AppTweak.
8. **Le tri par clic sur la colonne en 3 états** existe déjà dans Appolyn : on le garde.

**Écart avec Appolyn**
- Appolyn affiche des anneaux de 40 px (MetricRing) sans plage de valeurs.
- Le rang affiché en tiret ne dit pas pourquoi il manque.
- L'historique n'existe que si la page a été ouverte.
- Il n'y a ni résumés, ni pied de tableau, ni sélection multiple, ni export, ni date de relevé, ni badge « déjà dans mes métadonnées ».

### 2.2 Ajout de mots-clés et suggestions

**Les acteurs**

- **Astro.** Sources : https://tryastro.app/docs/how-to-add-keywords/ et https://tryastro.app/docs/spy-on-competitors-keywords/. Captures `astro-suggestions.png`, `astro-add-keywords.png`, `astro-spy-competitors.png`.
  - Un bouton orange permanent : « Found 3.486 Suggestions ».
  - Il ouvre une feuille avec les colonnes Select, Suggestion, Popularity, Difficulty, Apps Count.
  - On peut filtrer (« Popularity > 20 »), puis **« Select Top 100 »** et **« Add Selected »**.
  - Les suggestions viennent d'une base partagée entre tous les utilisateurs.
- **AppTweak.** Source : https://help.apptweak.com/en/articles/4055902-find-keywords-for-your-app-using-our-keyword-suggestion-tools. Captures `apptweak-suggestions-01.png` à `-20`.
  - Un onglet par source : Metadata, Top Ranked, Top Installs, Apple Search Ads, **Store Auto-Complete** (le mot tapé, suivi de a, b, c…), AI Generator, Semantic, Clusters, Category, Trending.
  - Chips « + travel | 50 », **grisées avec une coche quand le mot est déjà suivi**.
  - Boutons « Analyze all » et « Move to table ».
- **Appfigures.** Source : https://help.appfigures.com/en/article/suggested-keywords-1xjpf82/.
  - Jusqu'à 250 suggestions, avec des préréglages par popularité et par concurrence (Very High 85 à 100, High 60 à 84, Medium 20 à 59, Low 10 à 19, Very Low 0 à 9).
  - Les 5 premières icônes, et un bouton +.
- **Asodesk.** Source : https://help.asodesk.com/text-metadata-builder. Captures `asodesk-tmb-01.png` à `-05.png`.
  - Tableaux **« UnUsed Report »** (mots suivis absents des métadonnées) et « Used Report », avec les colonnes Daily impr., Search Ads Popularity, iPhone rank, Total apps, et les boutons Copy et Add.

**Gagnant : le parcours d'Astro** (un compteur permanent, une feuille filtrable, l'ajout en masse) **avec les sources d'AppTweak** en onglets.

**La spécification à reproduire**

1. **Le champ d'ajout :**
   - il accepte les virgules ET les retours à la ligne (AppTweak) ;
   - on peut coller 100 mots d'un coup, insérés en une seule requête ;
   - le pays courant est présélectionné, avec une case « Ajouter dans tous mes pays ».
2. **Le bouton permanent au-dessus du tableau** : « 1 240 suggestions ». Il ouvre un panneau latéral.
3. **Les onglets de source dans le panneau :**
   - Autocomplétion App Store ;
   - Mots de mes concurrents (Appolyn a déjà `rankedKeywordsFor`) ;
   - Apple Ads ;
   - Mes métadonnées ;
   - Idées IA.
4. **Les colonnes du panneau :** case à cocher, suggestion, popularité, difficulté, nombre d'apps. Filtres rapides « Popularité ≥ 20 » et « Difficulté < 75 », plus les préréglages d'Appfigures.
5. **Les actions :** « Sélectionner les 100 meilleurs » et « Ajouter la sélection (n) ».
6. **Dans l'optimiseur, les chips à la AppTweak** : « + mot | pop », grisées avec une coche si le mot est déjà suivi.
7. **La liste « Suivis mais absents de tes métadonnées »**, comme le UnUsed Report d'Asodesk, avec un bouton qui envoie le mot vers un champ.

**Écart avec Appolyn**
- « Découvrir » renvoie au plus 8 suggestions. Elles sortent de 14 candidats pris dans le titre, la description et les noms des concurrents, filtrés par diff ≤ 55 et pop ≥ 6.
- Une seule source, des valeurs absurdes (« take » à 99), aucun ajout en masse.
- La saisie insère les mots un par un, à la suite.

### 2.3 Scores de popularité et de difficulté

**Les acteurs**

- **La source officielle d'Apple : l'Apple Ads Platform API (v1).**
  - `POST /v1/suggestions/keywords/query` renvoie `{text, popularity}`. Il demande l'Adam ID de l'app (`promotedObjectId`) et accepte les filtres `terms` et `countriesOrRegions`.
  - `POST /v1/insights/apps/search-term-popularity/query` prend des filtres `searchTerm` (EQUALS, IN, CONTAINS, STARTS_WITH), `countryOrRegion` et `genre` (15 valeurs, dont HEALTH_FITNESS et PRODUCTIVITY_UTILITIES). Il renvoie `searchPopularity1to100`, `rankInGenre` et `searchPopularityInGenre`, à la semaine ou au mois, jusqu'à 10 000 lignes par page.
  - Documentation : https://developer.apple.com/documentation/apple-ads-platform-api (copies dans `kw-web/asa-*.md`).
- **AppTweak.** Source : https://help.apptweak.com/en/articles/15921268-apptweak-keyword-volume-estimate-and-search-popularity-explained.
  - Popularité de 5 à 100, exponentielle, médiane vers 27.
  - **Octobre 2025** : Apple affiche 5 en dessous d'un seuil. Aux États-Unis, environ les trois quarts des mots-clés qui étaient au-dessus de 5 sont tombés à 5.
  - **22/10/2026** : Apple regroupe le singulier et le pluriel et donne la popularité à la forme la plus cherchée. Exemple en Allemagne : « dating app » passe de 70 à 73, « dating apps » de 40 à 23.
  - Difficulté de 0 à 100 sur le top 10, plus Chance et KEI.
- **Astro.** Popularité tirée d'Apple Ads, recommandée au-dessus de 25. Difficulté maison, recommandée sous 75. Popularité rafraîchie tous les 7 jours.
- **Appfigures.** Source : https://help.appfigures.com/en/article/understanding-app-store-optimization-metrics-1pcnt7t/. Popularité de 0 à 100 tirée d'Apple Ads et d'autres données. Concurrence (Competitiveness) calculée sur le top 10. Capture `appfigures-competitiveness-1.png`.
- **ASO.dev.** Source : https://aso.dev/aso/sap/. Captures `asodev-sap-01.webp` et `asodev-sap-02.webp`.
  - Bandes : Very high 85 à 100, High 60 à 84, Medium 20 à 59, Low 6 à 19, Very low 0 à 5.
  - **Une infobulle donne la date de la donnée et son historique.**
  - Deux colonnes, Latest et Average. La moyenne exclut les 5 enregistrés après le 29/09/2025.

**Gagnant**
- Popularité : **le chiffre Apple Ads brut**, que tous les outils sérieux affichent, **présenté comme chez ASO.dev** (bande, date, historique).
- Difficulté : le calcul sur le top 10 (AppTweak, Appfigures), qu'Appolyn fait déjà.

**La spécification à reproduire**

1. **La colonne « Popularité (Apple) » :**
   - valeur de 5 à 100 ;
   - infobulle : « Popularité Apple Search Ads, relevée le 08/12/2026. Moyenne sur 4 semaines : 41. Échelle de 5 à 100, une valeur sous le seuil d'Apple s'affiche 5. Le singulier et le pluriel sont regroupés depuis le 22/10/2026. » ;
   - un clic ouvre l'historique hebdomadaire.
2. **Tant qu'aucune source Apple n'est branchée**, la colonne s'appelle « Estimation » avec un badge gris « estimé ». L'infobulle dit : « Calculée à partir des avis des 10 premières apps, ce n'est pas un volume de recherche. » Ne plus jamais présenter l'estimation comme une popularité.
3. **Difficulté de 0 à 100**, calculée comme aujourd'hui sur le top 10. On ajoute « Résultats » (le nombre d'apps qui sortent sur le mot, le Results d'AppTweak ou l'Apps Count d'Astro).
4. **L'Opportunité** est recalculée sur la vraie popularité.
5. **Dans l'optimiseur, une note « Rec » de 1 à 4 barres**, comme chez AppTweak. Elle tient compte de l'opportunité, du rang actuel et de la pertinence. La marque de l'app a toujours la note maximale. Les marques concurrentes et les mots de popularité inférieure à 8 ne sont jamais recommandés (règle d'AppTweak).

**Écart avec Appolyn**
- La popularité est fausse (voir §1).
- Aucune date, aucune bande, aucun historique.
- Apple Ads est marqué « à venir ».
- Appolyn n'a aucun connecteur Apple Ads : le seul usage d'Apple Ads dans le code est le jeton d'attribution du SDK, dans `app/api/sdk/ingest/route.ts`.

### 2.4 Le choix des pays

**Les acteurs**

- **Astro.** Capture `astro-select-country.png`.
  - Liste des vitrines avec drapeau, nom et **nombre de mots-clés suivis dans ce pays**.
  - Une icône « i » montre **la langue principale et les langues secondaires** indexées dans cette vitrine.
  - 91 vitrines, celles d'Apple Ads.
- **ASO.dev.** Source : https://aso.dev/metadata/meta-builder/. Captures `asodev-meta-builder.png` et `asodev-metabuilder-01.png`.
  - En haut : « COUNTRY US: United States ».
  - Juste dessous, **la rangée des drapeaux de toutes les locales indexées aux États-Unis** : en-US, ar-SA, es-MX, fr, ko, pt-BR, ru, vi, zh-Hans, zh-Hant.
- **Asodesk.** Captures `asodesk-tmb-01.png` à `-05.png`. Liens « + Additional Language (Spanish (es-MX)) », « (Russian ru) », « (zh-Hans) », « (Arabic ar) », « (French fr-FR) », « (pt-BR) », « (ko) », « (vi) », soit exactement la liste secondaire des États-Unis.
- **L'outil gratuit d'Astro.** https://tryastro.app/tools/localizations, capture `astro-tool-localizations.png`. La table pays → langues indexées en libre accès.
- **Apple.** https://developer.apple.com/help/app-store-connect/reference/app-store-localizations (la table de référence, en annexe A). Capture `asodesk-help-app-store-localizations.png`.

**Gagnant : le sélecteur d'Astro**, avec la rangée de locales d'ASO.dev sous chaque pays choisi.

**La spécification à reproduire**

1. **Un sélecteur multi-pays :**
   - recherche ;
   - deux groupes : « Déjà suivis », puis les autres classés par taille de marché ;
   - chaque ligne : drapeau, nom, nombre de mots-clés suivis, et un « i » qui affiche par exemple « Langue principale : français. Aussi indexé : anglais (Royaume-Uni) ».
2. **La liste des pays = les vitrines d'Apple Ads**, qui ont une popularité. Les autres sont marquées « sans popularité Apple ».
3. **Dès la sélection, un récapitulatif :**
   - « 3 pays → 11 locales à remplir » ;
   - les locales partagées sont signalées. Exemple : en-GB est indexé à la fois en France et en Allemagne, et dans 172 vitrines au total ; ses mots doivent donc servir tous ces pays.

**Écart avec Appolyn**
- 10 pays codés en dur sur la page Mots-clés.
- Une page Localisation organisée par langue et non par pays.
- Aucune notion de langue secondaire.
- `ASC_LOCALES` associe une langue à un seul pays.

### 2.5 L'optimisation automatique des métadonnées par pays (le cœur de la demande)

**Les acteurs**

- **ASO.dev Meta Builder.** https://aso.dev/metadata/meta-builder/, captures `asodev-meta-builder.png` et `asodev-metabuilder-01.png`. Règles : https://aso.dev/metadata/cross-localization/, capture `asodev-crossloc-01.webp`.
  - Le seul outil qui **raisonne pays → grappe de locales**.
  - Une carte **« Metadata coverage » avant et après** : Coverage 64,1 %, Full 3/9, Partial 4/9, Not covered 2/9.
  - Une carte par locale : titre avec barre de progression 21/30, alertes « Duplicated in Title: photo » et « Title duplicated in Subtitle » avec les drapeaux des locales concernées.
  - Un tableau des phrases : mots couverts soulignés, Rank, statut Full / Partial / Not covered, Value %, et les drapeaux des locales qui couvrent la phrase.
  - Bascule Phrases / Words, et un menu Add qui envoie un mot vers une locale et un champ précis.
  - Validation en trois niveaux (Errors, Warnings, Information), enregistrée en brouillon.
- **AppTweak Metadata Simulator.** https://help.apptweak.com/en/articles/400809-test-your-keyword-selection-to-optimize-your-metadata, captures `apptweak-metadata-simulator-01.png` à `-03`.
  - À gauche, « Metadata worksheet » : App Name, Subtitle et Keyword Field, chacun en version Current et en Drafts (« Create new draft »), avec un compteur Characters et un TMS (Total Market Searches).
  - Chips « Add keywords to your list: + spanish 46 ».
  - **« Compare current with draft 1 »** : Added en vert, Removed en rouge, Kept.
  - Alertes : emoji, marque concurrente, répétition entre titre et sous-titre.
  - À droite, la liste des mots-clés avec **un point de couleur par champ** dans la colonne Draft (sarcelle = App Name, violet = Subtitle, rose = Keyword Field), plus Vol., Rank et Rec. de 1 à 4 barres.
- **AppTweak ASO Agent.** https://help.apptweak.com/en/articles/13762384-aso-agent-your-ai-expert-for-organic-keyword-optimization, captures `apptweak-aso-agent-01.png` à `-15`.
  - Une « Proposal 1 » en tableau Field / Proposed value, avec les compteurs 28/30, 25/30, 99/100.
  - « Rules respected », les mots ajoutés et retirés, et une justification.
  - Réservé à l'offre Enterprise.
- **Asodesk Text Metadata Builder.** https://help.asodesk.com/text-metadata-builder, captures `asodesk-tmb-01.png` à `-05`.
  - Les mots apparaissent en **jetons colorés** dans Name, Subtitle et Keywords.
  - **Compteur rouge quand le champ est sous-utilisé (6/30), vert quand il est presque plein (29/30).**
  - Liens « + Additional Language » ; boutons Stop-words Manager, Copy par champ, « Link App Store Connect ».
- **MobileAction Metadata Optimizer.** https://helpcenter.mobileaction.co/en/about-metadata-optimizer et https://helpcenter.mobileaction.co/en/score-and-optimize-your-apps-title-and-subtitle. Captures `mobileaction-metadata-optimizer-01.png`, `-02.png` et `mobileaction-help-*.png`.
  - Champs « Test a new Title » à 24/30, avec des chips **notées pendant la frappe** (« sleep 55 ✓ »).
  - Boutons « Get my Title » et « Get my Subtitle ».
  - Character Analysis, Keyword Density.
  - Ne publie pas.
- **Appfigures Keyword List Optimizer.** https://appfigures.com/resources/app-store-connect-keyword-optimizer (démo publique, testée avec les mots-clés de Vision). Capture `appfigures-keyword-list-optimizer-public.png`. Aide : https://help.appfigures.com/en/article/keyword-list-optimizer-rdm74r/.
  - Il découpe en mots et retire doublons, espaces, pluriels et mots vides.
  - Pastille **« ⚠ 24 saved, 4 over »**.
  - Tableau « Possible Combinations ».

**Gagnant**
- **ASO.dev pour la structure**, car c'est le seul à partir du pays.
- **AppTweak pour le brouillon face à la version en ligne**, la note « Rec » et la proposition avec ses « règles respectées ».
- **Asodesk** pour les jetons et les compteurs colorés.
- **Appfigures** pour « X caractères économisés ».

**Le parcours à reproduire, écran par écran**

*Écran 0, l'entrée.* Un bouton « Optimiser par pays » en haut de la page Localisation et dans la barre d'actions de la page Mots-clés.

*Écran 1, « Choisis tes pays ».*
- Le sélecteur du §2.4.
- En bas, un récapitulatif sur le modèle de la rangée de locales d'ASO.dev : « États-Unis, France, Allemagne → 13 locales à remplir », chaque pays suivi de ses drapeaux.
- Bouton « Continuer ».

*Écran 2, « Les mots-clés retenus ».*
- Un onglet par pays.
- La liste des mots candidats : les mots suivis et les suggestions, avec popularité, difficulté, rang et Rec.
- Présélection par règle :
  - popularité ≥ 20 (bande « moyenne » d'ASO.dev ; Astro recommande plus de 25) ;
  - difficulté < 75 (Astro) ;
  - aucune marque concurrente (AppTweak) ;
  - case de pertinence cochée par l'utilisateur.
- Compteur « 42 mots retenus, popularité cumulée 1 180 » : c'est le TMS d'AppTweak.

*Écran 3, « La proposition ». Il s'affiche en quelques secondes, avec un squelette pendant le calcul.*
- **Carte de couverture avant et après** (ASO.dev et TMS d'AppTweak) : « Couverture 64 % → 91 % · Phrases complètes 3/9 → 8/9 · Popularité couverte 520 → 1 040 ».
- **Une carte par pays**, et dedans une sous-carte par locale :
  - Titre, Sous-titre, Mots-clés, chacun avec une barre de progression et un compteur ;
  - les mots en jetons colorés par champ (sarcelle, violet, rose, les codes d'AppTweak) ;
  - un bouton « Copier » par champ (Asodesk).
- **Les compteurs :**
  - vert à partir de 90 % de la limite (27/30 chez App Radar, 29/30 chez Asodesk) ;
  - ambre en dessous (App Radar met 2196/4000, soit 55 %, en ambre) ;
  - rouge quand le champ est très sous-utilisé (6/30 chez Asodesk) ou dépasse la limite, et la publication est alors bloquée ;
  - la frontière exacte entre l'ambre et le rouge n'a été observée chez personne : 50 % est un choix à valider ;
  - le champ mots-clés affiche aussi « 98/100 · 2 libres · 24 économisés », comme Appfigures.
- **Le tableau des phrases** (ASO.dev) : phrase, popularité, rang actuel, statut (Complète, Partielle, Non couverte), drapeaux des locales qui la couvrent. Bascule Phrases / Mots.
- **Le comparatif** (AppTweak) : Ajoutés en vert, Retirés en rouge, Gardés, pour chaque locale.
- **La justification**, une ligne par champ (ASO Agent) : « "eye strain" ajouté : popularité 48, difficulté 31, absent aujourd'hui ».
- **Les alertes en trois niveaux** (ASO.dev) :
  - Erreur : dépassement de longueur, emoji, « AI » dans une locale indexée en Chine continentale ;
  - Avertissement : mot répété entre titre et sous-titre, titre recopié dans le sous-titre, marque concurrente, locale partagée qui sacrifie un autre pays ;
  - Information : mot gratuit inutile (app, game, for).
- Tout reste modifiable à la main. Les jetons sont rescorés pendant la frappe, comme chez MobileAction.
- Boutons : « Régénérer », « Enregistrer le brouillon », « Continuer ».

*Écran 4, « Vérifier et publier ».* Voir le §2.6.

**Les règles de remplissage.** L'algorithme est déterministe ; l'IA ne fait que tourner les phrases.

1. Pour chaque pays choisi, on prend **la liste des locales indexées dans la table d'Apple** (annexe A).
2. **La marque va en tête du titre.** Les mots en tête du titre ont la priorité (ASO.dev), et la marque a toujours la note maximale (AppTweak).
3. Les mots sont classés par valeur, opportunité × pertinence, de la plus forte à la plus faible.
   - Le titre (30 caractères) reçoit la marque et 1 ou 2 mots forts.
   - Le sous-titre (30) reçoit les suivants, dans une phrase lisible.
   - Le champ mots-clés (100) reçoit le reste : des mots seuls, séparés par des virgules sans espace.
4. **Chaque mot n'est indexé qu'une fois par vitrine** (ASO.dev).
   - Aucun mot dans le champ mots-clés ne doit déjà être dans le titre ou le sous-titre de la même locale. `cleanKeywords` et `dropTitleWords` le font déjà : on les garde.
   - **Nouveau** : aucun mot ne doit être répété **d'une locale à l'autre dans une même vitrine**. Aux États-Unis, en-US et es-MX ne doivent pas porter le même mot.
5. **Une phrase n'est couverte en entier que si tous ses mots sont dans la même locale** (ASO.dev). Les mots d'une phrase visée doivent donc aller ensemble.
   - Les mots composés du titre en CamelCase sont découpés par Apple (ASO.dev).
6. On n'ajoute pas un pluriel si le singulier est déjà là. C'est encore plus vrai depuis le regroupement d'Apple du 22/10/2026.
   - Les mots gratuits, indexés pour tout le monde (app, apps, game, for), ne prennent jamais de place.
7. **Les locales partagées se règlent par arbitrage, jamais en silence.**
   - On peut remplir une locale avec une autre langue (ASO.dev). Par exemple, es-MX peut porter des mots anglais pour les États-Unis.
   - Mais es-MX est aussi la langue principale du Mexique (19 vitrines au total), et fr-FR celle de la France.
   - L'écran doit afficher : « es-MX sert aussi le Mexique : y mettre de l'anglais pour les États-Unis fait perdre le Mexique. » La proposition par défaut ne sacrifie jamais la langue principale d'un pays choisi.
8. **Aucune localisation vide n'est créée** (ASO.dev).
9. **Pas de « AI »** dans les locales indexées en Chine continentale (ASO.dev).

**Écart avec Appolyn**
- Pas d'entrée par pays.
- La génération IA se fait locale par locale, sans données.
- Rien n'est fait pour les locales cachées.
- Ni couverture avant et après, ni phrases, ni comparatif, ni justification.
- La non-répétition s'arrête à une locale.

**Exemple concret avec Vision**, métadonnées lues le 11/12 dans Appolyn :
- en-GB est une copie exacte de en-US. Or en-GB n'est pas indexé aux États-Unis ; il l'est dans 172 vitrines, dont la France et l'Allemagne en langue secondaire. Ses 100 caractères pourraient porter d'autres mots anglais.
- Le champ mots-clés de en-US fait 96/100 et répète « app » / « apps » entre le titre et le sous-titre. Ce sont des mots gratuits, donc du gaspillage sans effet.
- Aux États-Unis, Vision a 9 locales cachées : es-MX, fr-FR, zh-Hans, zh-Hant, ar-SA, ko, pt-BR, ru, vi. Toutes sont aussi la langue principale d'un autre pays. C'est exactement le cas où l'arbitrage du point 7 doit s'afficher.
- **Une correction à faire au fondateur** : en-GB et fr-CA ne sont PAS indexés aux États-Unis (la table d'Apple, annexe A). fr-CA l'est au Canada.

### 2.6 La publication vers App Store Connect

**Les acteurs**

- **App Radar.** https://help.appradar.com/en/articles/9562303-store-listing-editor, captures `appradar-help-store-listing-editor.png` et `appradar-editor-01.png` à `-08`.
  - Sélecteur de locales « Added Locales… English (United States) (Primary) », avec une recherche.
  - Menu **Import & Export** : Import écrase le brouillon avec ce qui est en ligne ; Export envoie vers App Store Connect ou Google Play.
  - Une ligne d'état **« Version 111 (1.45.12). Edited <date> »**.
  - Conseils en couleur : rouge = erreur, jaune = suggestion, gris = optimisation.
- **ASO.dev.** Publie directement dans App Store Connect, en partant d'un brouillon validé. Pages repérées mais non lues : https://aso.dev/metadata/editor/ et https://aso.dev/metadata/bulk-editor/.
- **Asodesk.** Bouton « Link App Store Connect » et Export.
- **MobileAction et AppTweak** (Simulator) **ne publient pas** : il faut copier-coller dans App Store Connect.

**Gagnant**
- Sur le fond, **Appolyn est déjà au niveau d'App Radar et d'ASO.dev**. Ses actions `asc-proxy` couvrent `get-localizations`, `update-localization` et `publish-localizations` (4 en parallèle, une réponse 409 `editable:false` s'il n'y a pas de version modifiable), plus `create-version`.
- **La mise en scène est à reprendre chez App Radar.**

**La spécification à reproduire, pour l'écran 4 du parcours**

1. **La ligne d'état de la version**, comme chez App Radar : « Version 1.1.3 (114) · En attente de review · modifiée le 11/12 à 22:23 ». Si aucune version n'est modifiable : « Créer la version 1.1.4 pour publier » (`create-version` existe déjà).
2. **La liste des locales modifiées**, avec une case par locale et son comparatif (ajoutés, retirés). Les erreurs bloquent la locale concernée, les avertissements demandent une confirmation.
3. **Le bouton « Publier 8 langues sur App Store Connect »**, puis **la progression locale par locale** (en cours, publiée, échec avec « Réessayer »). Aujourd'hui Appolyn publie par paquets de 6 mais n'affiche pas l'état de chaque locale.
4. **Import** : « Recharger depuis App Store Connect » écrase le brouillon, comme chez App Radar.
5. **Après publication :**
   - un instantané de l'avant est gardé **à chaque publication**. Aujourd'hui `metadata_snapshots` ne le fait qu'à la première lecture ;
   - un bouton « Revenir à la version précédente » ;
   - un trait vertical sur la courbe de rang (AppTweak Monitor), pour voir l'effet du changement.

**Écart avec Appolyn :** la mise en scène, l'état de chaque locale, l'instantané par publication, l'annulation et le lien avec la courbe de rang.

### 2.7 Vitesse et chargement

**Les acteurs**
- **Astro** : les données sont stockées sur la machine, l'affichage est immédiat, la mise à jour automatique a lieu « every 24 hours when the app is running », et la popularité est rafraîchie tous les 7 jours (https://tryastro.app/docs/data-overview-keywords/).
- **AppTweak** : mise à jour toutes les 24 h.
- **Appfigures** : à l'heure ou au jour.
- Tous affichent **la dernière valeur enregistrée, avec sa date**, et ne recalculent jamais à l'ouverture.

**Gagnant : le modèle Astro / AppTweak**, un relevé en tâche de fond et une lecture depuis la base.

**La spécification à reproduire**

1. **Une table `keyword_snapshots`** (app, mot-clé, pays, date, popularité, difficulté, rang, top apps) remplie par **une tâche quotidienne côté serveur** (cron Supabase ou Vercel Schedules).
   - Au rythme d'iTunes (environ 20 appels par minute), 500 couples mot-clé × pays prennent environ 25 minutes la nuit. C'est acceptable.
2. **La page lit la base en une requête.** Objectif : des chiffres moins d'une seconde après la coquille. L'historique, les variations et les mouvements en découlent gratuitement.
3. **Un bouton « Actualiser »** avec un indicateur par ligne, limité pour respecter le quota.
4. **Des lignes squelettes** pendant le chargement, au lieu d'une page vide.
5. **Localisation :**
   - le résultat de `get-localizations` (2,6 s) est mis en cache en base et rafraîchi en tâche de fond ;
   - les 31 appels à `/api/aso-score` deviennent **un seul appel groupé**.
6. **Remesurer en build de production** (`next build` puis `next start`) avant de juger le démarrage JavaScript. Le trou de 2,7 s ressemble à la compilation du mode développement.

**Écart avec Appolyn :** tout est recalculé à l'ouverture, sans date, sans historique côté serveur, et la page Localisation fait 31 appels pour un seul score.

---

## 3. Ce qui est faisable gratuitement, et ce qui demande une source payante

| Donnée | Source gratuite | Ce qu'elle vaut | Source payante | Verdict |
|---|---|---|---|---|
| **Popularité de recherche** | **Apple Ads Platform API, officielle.** Il faut un compte Apple Ads avec des identifiants API ; Benjamin en a un, avec la campagne 2144642934 en pause et le script `apple_ads.rb` côté Jarvis. | La vraie valeur Apple, de 5 à 100. Astro, ASO.dev, AppTweak et Appfigures l'affichent. | AppTweak Volume Estimate (volume estimé en recherches) | **Faisable gratuitement.** Trois points à vérifier avant de coder : (1) les insights marchent-ils sans campagne active ? (2) `keywords/query` accepte-t-il l'Adam ID d'une app qui n'appartient pas au compte ? (3) les conditions d'Apple Ads permettent-elles de montrer ces chiffres aux clients d'Appolyn ? Les concurrents le font, mais je ne l'ai pas vérifié. Plan B : chaque client relie son propre compte Apple Ads. |
| **Rang** | API iTunes Search (`limit=200`) | Proche de la recherche web de l'App Store (8 premières apps identiques sur « vision » en France, vérifié le 11/12). La recherche personnalisée de l'iPhone reste invérifiable. | Les outils payants simulent la recherche d'un appareil | **Gratuit, suffisant**, à étiqueter « rang recherche App Store (web) » et à étendre à 200 résultats. |
| **Suggestions par autocomplétion** | Le point d'accès Apple qui donne les suggestions de recherche (non documenté). C'est la source « Store Auto-Complete » d'AppTweak et celle de Keyword Tool. | Les mots que les gens tapent vraiment | Non | **Possible mais non officiel.** Je ne l'ai pas testé : mes garde-fous ont bloqué l'appel à cette adresse non documentée. Il faut valider sa stabilité avant de s'y fier. |
| **Suggestions Apple Ads** | `POST /v1/suggestions/keywords/query` | Officiel, avec la popularité | Non | Gratuit, mêmes réserves que la popularité. |
| **Difficulté** | Calcul maison sur le top 10 iTunes | Même principe qu'AppTweak et Appfigures | Non | **Gratuit, déjà là.** |
| **Mots où rankent les concurrents** | iTunes, en testant des termes (`rankedKeywordsFor` existe déjà) | Partiel | AppTweak, Sensor Tower, Appfigures (exhaustif) | Gratuit en partiel. L'exhaustif est payant et inutile au début. |
| **Téléchargements par mot-clé, taux de conversion** | Non | Non | AppTweak (Installs, cvr), Sensor Tower | Payant seulement. À laisser de côté. |
| **Table des locales indexées par vitrine** | La documentation d'Apple (annexe A) | Exacte | Non | Gratuit, à coder en dur. |
| **Rédaction** | Claude Sonnet 4.6, déjà branché | Correcte une fois nourrie de données | Non | Déjà payé. |

---

## 4. Les changements, du plus important au moins important

1. **Brancher la vraie popularité Apple Ads**, avec les endpoints `search-term-popularity` et `suggestions/keywords`.
   - L'afficher avec sa bande, sa date et son historique, comme ASO.dev.
   - En attendant, renommer la colonne « Estimation » et ajouter le badge « estimé ».
   - Sans ça, l'optimiseur choisirait des mots sur une fausse mesure (« take » à 99).
2. **Construire l'optimiseur par pays** (§2.5), en 4 écrans : pays → mots retenus → proposition → publication.
   - La table d'Apple des locales indexées est codée en dur.
   - L'algorithme est déterministe, l'IA ne fait que la formulation.
   - La non-répétition vaut à l'intérieur d'une locale ET entre les locales d'une même vitrine.
   - Couverture avant et après, phrases complètes ou partielles, comparatif ajoutés / retirés / gardés, alertes en 3 niveaux, arbitrage des locales partagées.
3. **Faire le relevé quotidien côté serveur** (`keyword_snapshots`) et faire lire la base par la page.
   - Chiffres en moins d'une seconde, historique réel, « Non classé » distinct de « Pas relevé », mouvements sur 24 h.
   - Un seul appel groupé pour les scores de la page Localisation. Remesurer en production.
4. **Une publication de niveau App Radar** : ligne d'état de la version, comparatif par locale, validation bloquante, progression locale par locale avec « Réessayer », instantané à chaque publication, annulation, trait de version sur la courbe de rang.
5. **Le tableau à la Astro :**
   - nombre et barre colorée selon les bandes d'ASO.dev et d'Appfigures, à la place des anneaux ;
   - badges T / S / K, date de relevé ;
   - 3 cartes de résumé à la Appfigures, pied de tableau à la AppTweak ;
   - sélection multiple avec export et « Envoyer dans l'optimiseur ».
6. **Des suggestions qui viennent de plusieurs sources**, dans un panneau à la Astro : compteur permanent, filtres, « Sélectionner les 100 meilleurs », ajout en masse. Ajout par virgules ou retours à la ligne, inséré en une seule requête.
7. **Des pays et des langues complets** :
   - toutes les vitrines d'Apple Ads, avec le « i » des langues indexées ;
   - les 50 langues d'Apple (ajouter bn, gu, kn, ml, mr, or, pa, sl, ta, te, ur) ;
   - corriger « 38 / 39 · 2 marchés ».
8. **Le rang** : 200 résultats au lieu de 50, étiqueté « recherche App Store (web) ».
9. **Noter tous les termes du champ mots-clés dans la modale**, pas seulement les 10 premiers. Ajouter l'indicateur « X économisés, Y libres » à la Appfigures et les jetons notés pendant la frappe à la MobileAction.
10. **Le tableau des combinaisons de mots** (« Possible Combinations » d'Appfigures, vue Combinations d'AppTweak), avec la popularité de chaque phrase formée par les mots du titre, du sous-titre et du champ mots-clés.

---

## Annexe A. Les locales indexées par vitrine (source Apple)

Source : https://developer.apple.com/help/app-store-connect/reference/app-store-localizations

| Vitrine | Langue principale | Langues secondaires indexées |
|---|---|---|
| États-Unis | English (U.S.) | Arabic, Chinese (Simplified), Chinese (Traditional), French, Korean, Portuguese (Brazil), Russian, Spanish (Mexico), Vietnamese |
| Royaume-Uni | English (U.K.) | aucune |
| Canada | English (Canada) | French (Canada) |
| France | French | English (U.K.) |
| Allemagne | German | English (U.K.) |
| Suisse | German | English (U.K.), French, Italian |
| Belgique | English (U.K.) | Dutch, French |
| Australie | English (Australia) | English (U.K.) |
| Mexique | Spanish (Mexico) | English (U.K.) |
| Espagne | Spanish (Spain) | Catalan, English (U.K.) |
| Brésil | Portuguese (Brazil) | English (U.K.) |
| Japon | Japanese | English (U.S.) |
| Chine continentale | Chinese (Simplified) | English (U.K.) |
| Taïwan, Hong Kong | Chinese (Traditional) | English (U.K.) |
| Inde | English (U.K.) | Bangla, Gujarati, Hindi, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, Telugu, Urdu |

Ordres de grandeur : en-GB est indexé dans 172 vitrines (135 en langue principale, 37 en secondaire), fr-FR dans 32, es-MX dans 19, ar-SA dans 17.

**Astuce d'ASO.dev :** la langue principale de l'app est indexée dans toutes les vitrines. Choisir comme langue principale une langue qu'on ne vise pas libère de la place.

## Annexe B. Les fichiers d'Appolyn lus (rien de modifié)

- `app/(dashboard)/app/keywords/page.tsx` (702 lignes)
- `app/(dashboard)/app/localization/page.tsx` (970 lignes ; un autre agent l'a modifié pendant ma session pour passer par `lib/asc-proxy-url.ts`, la logique est la même)
- `lib/aso.ts`
- `app/api/keyword-suggestions/route.ts`
- `app/api/aso-score/route.ts`
- `app/api/improve-metadata/route.ts`
- `app/api/generate-metadata/route.ts`
- `app/api/itunes/route.ts`
- `supabase/functions/itunes-search/index.ts`
- `supabase/functions/asc-proxy/index.ts` (actions get-localizations, ligne 271 ; update-localization, 361 ; publish-localizations, 430 ; create-version, 572)

Les pages des concurrents téléchargées sont dans `/private/tmp/claude-501/s/152035332825/scratchpad/kw-web/` et la comparaison iTunes / recherche web dans `/private/tmp/claude-501/s/152035332825/scratchpad/kw-web2/`.
