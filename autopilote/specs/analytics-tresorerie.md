# Appolyn : pages Analytics et Trésorerie, ce que font les meilleurs et ce qu'on copie

Recherche du 11/12/2026. Règle : on n'invente rien, on copie la fonction ET la mise en scène des produits réels, jamais leur charte.

Toutes les captures sont dans `/private/tmp/claude-501/s/152035332825/scratchpad/references/analytics/` (noté `R/` ci-dessous ; les images tirées des docs sont dans `R/img/`).

---

## 0. Ce que j'ai mesuré sur la version actuelle (localhost:3000, compte de Benjamin, app Vision)

**Attention, l'état du code a bougé pendant la recherche.** Le serveur local tourne sur un build de 17h54 (code `bd3f03e`). Trois commits sont arrivés sur `autopilote` entre 23h19 et 23h23 (`f2a2994`, `f462d70`, `726fb6b`) : abonnements, essais et impressions sur la même période que les ventes, Trésorerie en pleine largeur, composants squelettes. Ils ne sont pas encore construits sur localhost, la fonction `asc-proxy` n'est pas redéployée et la migration de cache (`asc_report_days`, `asc_analytics_instances`) est « écrite, pas appliquée ». Les mesures ci-dessous décrivent donc ce que Benjamin voit aujourd'hui. Pour chaque point, je précise si le nouveau code le règle.

Captures : `R/appolyn-analytics-30j-full.png`, `R/appolyn-analytics-30j-viewport.png`, `R/appolyn-analytics-24h-viewport.png`, `R/appolyn-analytics-debut-viewport.png`, `R/appolyn-tresorerie-full.png`.

| Constat (mesuré) | Cause dans le code | Réglé par les commits de 23h ? |
|---|---|---|
| L'entonnoir affiche **1 395 impressions et 131 vues fiche** sur 24 h, 30 j ET « depuis le début ». Les téléchargements, eux, bougent (6 / 71 / 154). Sur 24 h, il affiche donc « CVR App Store : 5 % » (6 ÷ 131), un chiffre absurde. | `get-app-analytics` ne recevait pas la période et lisait les 14 premières instances renvoyées par Apple. La clé de cache `appanalytics:${ascAppId}` ignorait la période. | Oui en code (`from`/`to` envoyés, cache par période). À vérifier après build + déploiement. |
| « Payants : 0 » dans l'entonnoir alors que Vision a un vrai client payant depuis le 30/11. | `payers = clientStats.paying` (table SDK `sdk_clients`), tous temps confondus, et Vision n'envoie pas ses achats au SDK. | En partie : les payants viennent maintenant des rapports d'abonnement d'Apple (`newSubscribers`). |
| **« Depuis le début » : revenu 0,00 €** alors que « 30 derniers jours » affiche 18,49 €. | `all` = 1 825 jours, donc granularité mensuelle : le mois en cours n'a pas encore de rapport mensuel chez Apple, il manque toujours ; le rapport mensuel de novembre ne remonte pas le paiement. | Non. |
| **4 cartes débordent de leur cadre** : Rétention (contenu 240 px pour 234 px de cadre), Abonnements (243/234), Revenu par pays (313/234, « Espagne » coupée), Entonnoir d'onboarding (321/234, le bouton « Brancher le SDK » sort de la carte et chevauche la carte du dessous). | Grille `auto-rows-[7rem]` + `row-span-2` : hauteur figée à 7 rem par rangée, quel que soit le contenu. | Non. |
| Le libellé « Téléchargements » est coupé en « Téléchargemer » par le badge de variation. | Carte KPI de 1/6 de largeur, libellé et badge sur la même ligne. | Non. |
| **12 tuiles en double en bas de page** (Revenu/jour, Abonnés actifs, MRR, ARR, Nouveaux abonnés, Résiliations, Renouvellement, Churn, ARPPU, LTV, Meilleur pays, Pays actifs), alors que le commentaire du code dit « réduit de 11 à 6 tuiles ». | `orderedTiles` ajoute à la fin toutes les tuiles du catalogue absentes de la disposition : les KPI cachés par défaut reviennent tous. | Non. |
| Chargement initial de 30 j : **13,6 s** ; changement de période : environ 4 s ; Trésorerie : 4,2 s. Pendant ce temps, les cartes affichent **« 0,00 € »** et les graphes « Chargement... ». | Chaque affichage retélécharge 30 rapports quotidiens + 30 pour la comparaison (90 + 90 pour les abonnements) chez Apple. Le cache est une `Map` en mémoire qui meurt au rechargement. `totals` démarre à 0. | En partie : cache des rapports écrit (migration non appliquée), squelettes ajoutés au shell mais pas encore utilisés dans Analytics. |
| « Revenu ↗100 % · Avant : 0,00 € » ; « Perdus 2 ↗100 % » en **vert**. | `pct(a, 0)` renvoie 100 ; le badge est vert dès que la valeur monte, même pour une perte. | Non. |
| « Dernières 24 h » montre en fait le rapport d'hier (10/12). | Apple publie les ventes à J+1, le serveur prend `end = hier`, `span = 1`. | Non. |
| Revenu par pays : « VN » affiché en code ; 6 lignes à 0,00 € sous la France. | Table `COUNTRY_NAMES` limitée à 34 pays ; tri par revenu sans filtrer les zéros. | Non. |
| **Le revenu additionne des devises différentes.** `proceeds × units` est sommé ligne à ligne, puis formaté en euros. Une vente en bahts ou en dollars est comptée comme si c'étaient des euros. | Colonne « Currency of Proceeds » ignorée dans `get-sales` (doc Apple : « Developer Proceeds » est exprimé dans « the currency in which the developer is paid »). Même chose pour le MRR. | Non (la colonne est conservée en cache, jamais utilisée). |
| Trésorerie : « Prochain versement 31 décembre 2026, environ 0,00 € ». La vraie vente (30/11) est rangée dans « Décembre 2026 : 29 nov. → 26 déc., versé le 28 janv. (estimé) ». | `lib/apple-payouts.ts` suppose 5-4-4 semaines partout. Or Appfigures (calendrier 2026-2027) indique que **le T1 2027 a une semaine en plus** : mois fiscal de décembre = **29/11/2026 → 02/01/2027, versé le 04/02/2027** ; janvier = 03/01 → 30/01, versé le 11/03/2027. Les dates « 28 janv. » et « 4 mars » d'Appolyn sont fausses. | Non. |
| Trésorerie bornée à 1 136 px sur 1 440 (la « ligne invisible »). | `max-w-4xl`. | Oui (`f2a2994`, pleine largeur). |

---

## 1. En-tête de page

**Ce que font les leaders**

- **Stripe** (`R/img/stripe-home.png`, https://support.stripe.com/questions/dashboard-home-page-charts-for-business-insights) : titre de section (« Your overview »), puis **une rangée de filtres juste sous le titre**, à gauche : `Date range | Last 7 days ▾`, `Daily ▾`, `⊗ Compare | Previous period ▾`. À droite : `+ Add` et `⚙ Edit`.
- **RevenueCat Charts** (`R/img/rc-v3-1.png`, `R/img/rc-v3-2.png`, https://www.revenuecat.com/blog/engineering/revenuecat-charts-v3-fresher-data-better-decisions) : titre + `(i)` à gauche ; à droite, les actions `Refresh`, `Save chart`, `Share`, `Export` (bouton principal). Deuxième ligne : `Filter`, `Segment`, mesure à gauche ; `Weekly`, `Last 12 months`, `Compare: Previous 12 months`, `Line` à droite.
- **RevenueCat Overview** (`R/img/rc-nav-1.png`) : titre « Overview », puis des pastilles de projet (`All projects`, `Dipsea`, `CatGPT`) au-dessus des cartes.
- **App Store Connect Analytics** (`R/img/apple-analytics-hero.png`) : nom de l'app + onglets, titre de section « Acquisition » à gauche et, à droite, **un sélecteur de date à flèches** `‹ May 31 ›`.

**Gagnant : Stripe pour la structure (titre, puis une ligne de filtres en pastilles), RevenueCat pour les actions à droite.** Les filtres sous le titre se lisent comme une phrase (« période : 28 derniers jours, par jour, comparé à la période précédente »), un `<select>` natif dans l'en-tête ne se lit pas.

**À reproduire**
- Ligne 1 : `Analytics` (h1) à gauche. À droite, la fraîcheur en texte discret : `Données Apple jusqu'au 10 déc.` + icône horloge avec infobulle « Mis à jour à 23 h 10 » (horloge de RevenueCat, « Updated 3:28 PM » de Stripe).
- Ligne 2 (pastilles, à gauche) : `Période | 28 derniers jours ▾` · `Par jour ▾` · `Comparer | Période précédente ▾ ⊗`. À droite : `Exporter` (CSV) et `Personnaliser`.
- Pas de phrase de description sous le titre (aucun des quatre n'en met sur un tableau de bord).

**Écart actuel** : deux `<select>` natifs et deux boutons icône dans l'en-tête, description « Tes ventes réelles, depuis tes rapports App Store », aucune fraîcheur affichée.

---

## 2. Sélecteur de période et comparaison

**Ce que font les leaders**

- **RevenueCat** (`R/img/rc-date-range.png`) : `Last 7 days`, `Last 28 days`, `Last 90 days`, `Last 12 months`, `Year to date`, `Last year`, `All time`, puis « Custom Range » avec deux champs date. Défaut de l'Overview : **28 jours**. Résolution séparée (`R/img/rc-resolution.png`) : `Daily / Weekly / Monthly / Quarterly / Yearly`. La dernière période incomplète est **en pointillé** sur la courbe et **hachurée** dans le tableau (`R/img/rc-export-data.png`).
- **Stripe** (`R/img/stripe-date-picker.png`) : colonne de préréglages à gauche (`Today`, `Last 7 days`, `Last 4 weeks`, `Last 6 months`, `Last 12 months`, `Month to date`, `Quarter to date`, `Year to date`, `All time`), **deux mois de calendrier côte à côte**, champs `Start` / `End`, boutons `Clear` / `Apply`. Comparaison (`R/img/stripe-compare-picker.png`) : `Previous period ✓`, `Previous week`, `Previous month`, `Previous year`, `Custom`, et une croix ⊗ dans la pastille pour l'enlever. Doc Stripe : pour les longues périodes, le tableau passe tout seul en semaines ou en mois.
- **Shopify** (https://help.shopify.com/en/manual/reports-and-analytics/shopify-reports/overview-dashboard/using-the-overview-dashboard) : défaut **90 jours** ; comparaison « Previous period », « Previous year », « Custom » ou « **No comparison** » ; la période en cours est marquée « en cours » sur les graphes.
- **Apple** : flèches ‹ › pour avancer ou reculer d'une période complète.
- **Appfigures** (`R/img/af-analytics-hero.png`) : défaut **« Last 28 days »**, la courbe de comparaison est en pointillé et la légende dit « 28 days ago ».

**Gagnant : Stripe pour le sélecteur (préréglages + deux mois + Appliquer), RevenueCat pour les préréglages et le défaut à 28 jours.** 28 jours = 4 semaines pleines : la comparaison met en face les mêmes jours de semaine, pas de biais du week-end (RevenueCat et Appfigures ont fait ce choix).

**À reproduire**
- Préréglages, dans cet ordre : `Hier`, `7 derniers jours`, `28 derniers jours` (défaut), `90 derniers jours`, `12 derniers mois`, `Mois en cours`, `Année en cours`, `Depuis le début`, puis `Personnalisée` (deux mois, Début / Fin, `Effacer` / `Appliquer`). **« Hier », pas « 24 h »** : Apple publie à J+1, on ne promet pas du temps réel qu'on n'a pas.
- Résolution : `Jour / Semaine / Mois`, choisie automatiquement (≤ 92 j : jour, ≤ 372 j : semaine, au-delà : mois, comme aujourd'hui côté serveur), modifiable, en désactivant les combinaisons absurdes (« Jour » sur 5 ans).
- Comparer : `Période précédente` (défaut), `Même période l'an dernier`, `Aucune comparaison`, croix ⊗ dans la pastille.
- **Quand on change la période, TOUT suit** : cartes, graphe, entonnoir, pays, produits, « En bref ». Seules exceptions, les photos « aujourd'hui » (MRR, abonnés actifs, essais en cours), dont la carte le dit en sous-titre (« Aujourd'hui » chez nous, « In total » chez RevenueCat).
- La période choisie s'écrit dans l'URL (`?periode=28j&comparer=prec`) pour qu'un rechargement ou un lien partagé la garde (RevenueCat « Share », Stripe garde ses filtres dans l'URL).
- Dernier point de la courbe en pointillé si la période est incomplète (aujourd'hui, semaine ou mois en cours).

**Écart actuel** : 7 options dont « Dernières 24 h » trompeuse, défaut 30 j, pas de calendrier (deux `<input type=date>`), comparaison sans croix, rien en pointillé ; et jusqu'au code de 23h, entonnoir et abonnements ne suivaient pas la période.

---

## 3. Cartes de chiffres clés

**Ce que font les leaders**

- **RevenueCat Overview** (`R/img/rc-overview-cards.png`, https://www.revenuecat.com/docs/dashboard-and-metrics/overview) : **6 cartes en 3 × 2** : `Active Trials`, `Active Subscriptions`, `MRR`, puis `Revenue`, `New Customers`, `Active Customers`. Libellé en haut à gauche, icône en haut à droite, très gros chiffre, sous-titre qui dit la fenêtre (« In total », « Monthly Recurring Revenue », « Last 28 days ») + horloge de fraîcheur, **sparkline pleine largeur collée au bas de la carte**, dernier segment en pointillé. « Click on each card to see the corresponding chart. »
- **Apple** (`R/img/apple-analytics-hero.png`, `R/img/apple-analytics-sales.png`) : libellé en capitales + `(i)`, gros chiffre et **variation verte juste à côté** (`273K +17%`), sparkline en aire sous le chiffre ; 3 grandes cartes puis 3 petites sans sparkline. Ventes : `Proceeds`, `Paying Users`, `In-App Purchases`.
- **Stripe** (`R/img/stripe-home.png`) : titre + `(i)`, valeur, puis **« $0.00 previous period » en texte, sans pourcentage quand la période précédente vaut 0**, graphe avec la période précédente en pointillé gris, pied « Updated 3:28 PM » + « View more ».
- **Appfigures** (`R/img/af-analytics-f1.png`) : les chiffres clés sont **les onglets du graphe principal** (`Downloads 37K ↑32%`, `Paying subs. 1.5K ↑22%`, `Revenue $18.5K ↑10%`, `Net MRR`, `New ratings ↓9%` en rouge) ; cliquer un onglet change la courbe.
- **Shopify** (`R/shopify-analytics-produit.png`) : « Ventes totales 250 000 € ↗ 42 % », libellé souligné en pointillé (survol = définition), icône pour ouvrir le rapport.

**Gagnant : RevenueCat pour le contenu et la forme de la carte, Appfigures pour le clic qui pilote le graphe principal, Stripe pour la règle « pas de % quand l'avant vaut 0 ».**

**À reproduire**
- 6 cartes, 3 par ligne sur grand écran (2 sur tablette, 1 sur mobile), dans cet ordre :
  1. **Revenu** (proceeds de la période, en euros convertis), sous-titre « Sur 28 j ».
  2. **MRR** (photo du jour), sous-titre « Aujourd'hui ».
  3. **Abonnés payants** (photo du jour, essais exclus, comme `Active Subscriptions` de RevenueCat), sous-titre « Aujourd'hui ».
  4. **Essais en cours** (photo du jour), sous-titre « Aujourd'hui ».
  5. **Téléchargements** (1res installations de la période).
  6. **Conversion de la fiche** : téléchargements ÷ impressions uniques, la définition d'Apple (« Calculated by dividing total downloads and pre-orders by unique device impressions »).
- Anatomie d'une carte : libellé + `(i)` (définition au survol) en haut à gauche ; gros chiffre ; dessous, `↑ 12 %` coloré puis `vs 14,20 € période précédente` en gris (Stripe) ; sparkline pleine largeur en bas, dernier point en pointillé si incomplet.
- Variation : si l'avant vaut 0, pas de pourcentage, seulement « 0 € période précédente » (Stripe). Pour les métriques où baisser est bien (résiliations, churn, remboursements, abonnés perdus), la couleur s'inverse : une hausse est rouge (réglage « favorable trend » de Databox, https://help.databox.com/how-to-change-the-percentage-change-color-for-a-metric). RevenueCat et Appfigures colorent par signe ; sur une métrique « perdus », ça donne du vert pour une mauvaise nouvelle, c'est exactement le bug actuel.
- Clic sur une carte = cette métrique s'affiche dans le graphe principal, la carte active est soulignée (onglets Appfigures).
- Personnaliser (Stripe `Add` / `Edit` → `Apply`) : on choisit parmi le catalogue, mais **une tuile cachée reste cachée**.

**Écart actuel** : 6 tuiles de 1/6 de largeur sans sparkline (Revenu, Téléchargements, Revenu/téléch., ARPU, Essais, Conversion d'essai), dont 3 SDK qui affichent « — » pour Vision ; 12 autres tuiles ressortent en bas à cause du bug de réconciliation ; « ↗100 % » quand l'avant vaut 0 ; « Perdus ↗100 % » en vert ; libellé tronqué ; les cartes ne pilotent rien.

---

## 4. Graphique principal

**Ce que font les leaders**

- **RevenueCat** (`R/img/rc-v3-1.png`) : résumé au-dessus de la courbe, « **2.0%** average churn Rate », puis « **+12.00%** from previous 12 months » ; courbe actuelle en couleur pleine, période de comparaison en **gris clair** ; dernier point en pointillé ; légende en bas avec les deux plages de dates (« Dec 17 '24 - Dec 17 '25 » / « Dec 17 '23 - Dec 17 '24 ») ; au survol, l'écart en % avec la période précédente à ce point-là. Mesure au choix pour le revenu (doc Revenue chart) : `Revenue`, `Revenue (net of taxes)`, `Proceeds`, `Gross revenue before refunds`. **Tableau de données sous le graphe** avec colonne « Row Average » et la dernière colonne hachurée (`R/img/rc-export-data.png`), bouton `Export`.
- **RevenueCat, mouvements d'abonnés** (`R/img/rc-v3-5.png`) : barres vers le haut pour les nouveaux (vert) et réabonnements (vert clair), vers le bas pour les perdus (bleu), une ligne grise pour le solde net.
- **Appfigures** (`R/img/af-analytics-hero.png`) : onglets-KPI au-dessus, courbe pleine + « 28 days ago » en pointillé, pied de carte `Last 28 days ▾` et `Sales report ›`.
- **Apple** (`R/img/apple-acquisition.png`) : courbe en haut, **tableau de répartition en dessous** (pastille de couleur, libellé, valeur alignée à droite).
- **Sensor Tower** (`R/img/st-market.png`) : sous-titre de contexte (« App Store • Sep 4, 2024 - Dec 2, 2024 • US »), week-ends grisés, **marqueurs d'événements numérotés sous l'axe X** (mises à jour, mises en avant), infobulle qui liste toutes les séries + total.

**Gagnant : RevenueCat** (résumé + comparaison grise + pointillé + tableau dessous), avec les onglets d'Appfigures et les marqueurs de Sensor Tower.

**À reproduire**
- Une seule grande carte pleine largeur juste sous les 6 cartes (pas deux demi-graphes côte à côte).
- En haut à gauche, le résumé : gros chiffre de la métrique choisie + `↑ 12 % vs période précédente`.
- Ligne de contrôles de la carte : `Revenu ▾` (Proceeds / Ventes TTC client, les deux colonnes existent dans le rapport Apple : « Developer Proceeds » et « Customer Price »), `Courbe / Barres`.
- Courbe actuelle pleine, comparaison en gris (pointillé, comme Stripe et Appfigures), dernier point incomplet en pointillé, légende en bas avec les deux plages de dates en clair (« 14 nov. – 11 déc. » / « 17 oct. – 13 nov. »).
- Infobulle : date, valeur actuelle, valeur comparée, écart en %.
- Marqueurs sous l'axe X : sorties de version de l'app et changements de fiche publiés depuis Appolyn (pastille numérotée, infobulle « Version 1.1.3 en ligne » / « Mots-clés FR modifiés »).
- Sous le graphe, tableau repliable « Données » (une colonne par jour, semaine ou mois, dernière colonne hachurée si incomplète, colonne « Moyenne »), et `Exporter en CSV`.
- Pour les abonnements : graphe « Mouvements » façon RevenueCat (nouveaux au-dessus de zéro, perdus en dessous, solde net en ligne).

**Écart actuel** : deux demi-cartes (« Revenu journalier » en aire, « Téléchargements » en barres) sans comparaison, sans résumé, sans pointillé, sans tableau ; l'axe Y du revenu n'a pas d'unité (« 20 » au lieu de « 20 € »).

---

## 5. Entonnoir de conversion

**Ce que font les leaders**

- **Mixpanel** (`R/img/mixpanel-funnel-header.png`, `R/img/mixpanel-funnel-4.png`, https://docs.mixpanel.com/docs/reports/funnels/funnels-quickstart) : **barres verticales, une par étape**, la première à 100 %. Chaque barre a sa partie convertie pleine et sa partie perdue **en fantôme** au-dessus, avec le % et le nombre dans une étiquette. À gauche, le résumé en gros, « **OVERALL CONVERSION 74.88%** », avec sa définition en petit (« Uniques in Specific Order, who converted within 30 days »). Préréglages de dates en boutons (`Today`, `7D`, `30D`, `3M`...) + `Compare`. Tableau en dessous : par étape, nombre, taux depuis l'étape précédente, temps médian pour passer.
- **RevenueCat** (`R/img/rc-conversion-funnel.png`, https://www.revenuecat.com/docs/dashboard-and-metrics/charts/conversion-to-paying-chart) : 3 blocs (`New Customers` → `Trial Starts` → `Trial Conversions`) reliés par des trapèzes pâles qui montrent la perte. Logique de **cohorte** : les clients sont rangés à leur date d'arrivée, la conversion est mesurée dans une fenêtre (0, 3, 7, 14, 30 jours ou illimitée), et « a cohort that is younger than the selected window is marked incomplete ».
- **Apple** : « Conversion Rate » = téléchargements ÷ impressions uniques ; cohortes « Day 1 / Day 7 / Day 35 Download to Paid » (doc du tableau de bord App Store Connect Analytics) ; graphe « Download to Paid Conversion » en barres (`R/img/apple-analytics-sales.png`).

**Gagnant : Mixpanel pour la mise en scène (barres + perte fantôme + taux global à gauche), RevenueCat pour l'honnêteté (fenêtre et cohortes incomplètes), Apple pour les définitions.** Personne parmi eux n'utilise un cône : il écrase les petites étapes (on ne voit pas 1 payant à côté de 1 395 impressions).

**À reproduire**
- 5 barres verticales de même largeur : `Impressions` → `Vues de la fiche` → `Téléchargements` → `Essais commencés` → `Payants`.
- Au-dessus de chaque barre : nombre et % du départ. Entre deux barres : `−90,6 % · 1 264 perdus` (rouge discret).
- À gauche : « **Conversion globale 0,07 %** », dessous en petit : « des impressions de la période sont devenues payantes ».
- **Même période et même source pour les trois premières étapes** : impressions, vues ET téléchargements tirés du même rapport App Analytics (« App Store Discovery and Engagement » + « App Store Downloads »), pas les téléchargements des rapports de ventes : on ne divise pas deux sources qui ne comptent pas pareil. Essais et payants : rapports d'événements d'abonnement d'Apple sur la même période.
- Avertissement à la RevenueCat : si la période se termine il y a moins de 7 jours (durée de l'essai de Vision), la barre « Payants » est hachurée avec l'infobulle « Des essais de cette période sont encore en cours ».
- Si Apple n'a pas encore publié les impressions de la période (délai de 1 à 3 jours), les deux premières barres affichent « Pas encore publié par Apple » au lieu de garder les anciens chiffres.
- V2, quand le SDK est branché : bascule `Événements de la période / Cohorte (même utilisateur)` avec la fenêtre `7 / 14 / 30 jours`.

**Écart actuel** : cône en trapèzes ; impressions figées quelle que soit la période (bug réglé dans le code de 23h, pas encore en ligne) ; téléchargements des ventes divisés par des vues App Analytics (« CVR 54 % » puis « 5 % ») ; « Payants 0 » via le SDK.

---

## 6. Tableaux par pays et par produit

**Ce que font les leaders**

- **Appfigures** (`R/img/af-analytics-hero.png`) : carte « Where are your downloads coming from? », carte du monde + liste : drapeau, nom complet, barre de part, %, chevron ; pied `Last 28 days ▾` + `Sales report ›`. Tableau des apps triable (Revenue ▾, Paying subs., Downloads...), **variation sous chaque valeur**.
- **Shopify** (`R/shopify-analytics-produit.png`) : « Ventes brutes par pays », nom du pays au-dessus de la barre, valeur à droite de la barre.
- **Apple** (`R/img/apple-acquisition.png`) : tableau sobre, pastille de couleur, libellé, valeur alignée à droite, en capitales grises pour les en-têtes.
- **RevenueCat** : tout se découpe par `Country` ou `Product` via « Segment » (doc Charts).
- **Appfigures Payments** (`R/img/af-payments-report.png`) : arbre app → achats intégrés → produits, colonnes `Estimated / Actual / Paid`.

**Gagnant : Appfigures** (liste avec drapeau + nom + barre + %, bascule de métrique, lien vers le détail), avec la sobriété du tableau Apple pour la vue complète.

**À reproduire**
- Carte « Pays » : bascule `Revenu / Téléchargements` en haut à droite ; 8 lignes maximum (drapeau, nom français via `Intl.DisplayNames('fr', { type: 'region' })`, barre de part, %, valeur) ; **pas de lignes à 0 sur la métrique affichée** ; pied `Voir les 18 pays ›` qui ouvre le tableau complet triable : Pays, Téléchargements, Revenu, Part du revenu, Variation.
- Carte « Produits » **depuis les rapports de ventes d'Apple** (SKU, titre, type, prix client, proceeds sont dans chaque ligne), pas depuis le SDK : Produit, Type (Abonnement annuel, mensuel, achat unique), Transactions, Revenu, Part. Les essais gratuits à 0 € n'y entrent pas.
- Les deux cartes ont une hauteur qui suit leur contenu ; au-delà de 8 lignes, c'est « Voir tout », jamais un débordement.

**Écart actuel** : « Revenu par pays » coupé par le cadre, code « VN » brut, 6 lignes à 0,00 € ; « Revenu par produit » vide pour Vision (dépend du SDK) alors qu'Apple fournit l'info.

---

## 7. États vides, chargement, largeur et grille

**Ce que font les leaders**

- **Chargement, Stripe** (`R/stripe-demo-payouts-0.png` puis `R/stripe-demo-payouts-b-0.png`) : le squelette a **exactement la forme du contenu final** (barre de titre, gros montant, bouton, deux lignes de détail, pastilles de filtre, en-têtes du tableau, 4 lignes grises). Rien ne saute à l'arrivée des données, et aucun faux 0 n'est affiché.
- **Vitesse, RevenueCat** : « For most customers, subscription metrics update in real time. New Customers and Active Customers may be cached for 1–2 hours » (doc Overview). Les chiffres sont précalculés, la page ne refait pas les calculs à chaque visite. Appfigures précalcule aussi (rapports quotidiens stockés).
- **États vides, Apple** : « Analytics overview dashboard widgets only display when data is available » : une carte sans donnée n'est pas affichée. RevenueCat garde la carte et affiche 0.
- **Fraîcheur et données incomplètes, Shopify** : une icône sur la métrique touchée par un retard de données, explication au survol.
- **Largeur, Shopify Polaris** : la largeur « large » (« full width with whitespace ») est faite pour « Display data-rich content like dashboards or analytics » ; « small » sert aux formulaires (https://shopify.dev/docs/api/app-home/polaris-web-components/structure/page). RevenueCat (`R/img/rc-web-overview.png`) : le panneau de contenu va jusqu'au bord droit.

**Gagnant : Stripe pour le chargement, Apple pour les états vides des cartes secondaires, Polaris pour la largeur.**

**À reproduire**
- **Données** : les rapports Apple déjà lus sont stockés (un rapport quotidien publié ne change plus) ; la page lit la base, plus Apple. C'est ce que prévoit la migration `asc_report_days` / `asc_analytics_instances` du commit `f2a2994` : **à appliquer**. Objectif : moins de 1 s pour afficher, quelle que soit la période.
- **Chargement** : squelette à la forme de chaque bloc (les composants `SkeletonBlock` / `SkeletonStats` existent depuis `726fb6b`) ; jamais « 0,00 € » ni « Chargement... » en texte ; au changement de période, on garde les chiffres d'avant en grisé avec une fine barre de progression en haut de la carte, puis on remplace.
- **Vide** : les 6 cartes principales et le graphe restent visibles avec « 0 » (comme RevenueCat) ; les blocs secondaires qui dépendent du SDK (rétention, onboarding) passent dans une seule ligne repliée en bas, « Rétention et onboarding : branche le SDK pour les voir », au lieu de quatre grandes cartes d'explication.
- **Largeur** : pleine largeur, marges de page de 32 px (déjà le cas sur Analytics, réglé pour la Trésorerie).
- **Grille** : 12 colonnes, **hauteur de rangée libre** (plus de `auto-rows-[7rem]`), hauteur des graphes fixée à l'intérieur de la carte (280 à 320 px), listes limitées à 8 lignes. Ordre : 6 cartes (3 + 3), graphe principal pleine largeur, entonnoir pleine largeur, puis Pays | Produits en deux colonnes, puis Abonnements (mouvements) pleine largeur.

---

## 8. Trésorerie : carte « Prochain virement »

**Ce que font les leaders**

- **Stripe, Payouts** (`R/stripe-demo-payouts-b-0.png`, https://docs.stripe.com/connect/supported-embedded-components/payouts) : « Total balance **$1,370.10** » en gros ; actions `Pay out` / `See details` à droite ; dessous, deux colonnes : « Available to pay out $1,370.10 » et « Next payout : Manual (Update) ». Accueil Stripe (`R/img/stripe-home.png`) : « USD balance $21.66 · Estimated future payouts », « Payouts : — » si rien n'est prévu.
- **Apple, Payments and Financial Reports** (`R/img/apple-payments-1.png`, https://developer.apple.com/help/app-store-connect/getting-paid/view-payments-and-proceeds) : en haut à gauche, **le montant dans la devise de la banque** (« 3,236,342.62 USD ») et la banque (« EXAMPLE BANK 1 - ****52329 ») ; à côté, « 231,525 Total Units Sold » ; à droite, **la date du paiement + badge « Paid »** ; « Updated March 7, 2018 ». Tant que ce n'est pas versé : « Total Estimated Proceeds... The actual amount you actually receive may be different », à cause du taux de change et de la retenue fiscale.
- **Shopify** (https://help.shopify.com/en/manual/payments/shopify-payments/payouts/view-details) : sections « Pending » (pas encore dans un virement), « Reserve », puis les virements groupés par date ; « Pending amounts and payout dates are estimates ». Statuts : `Scheduled`, `Deposited`, `Failed`. Montant minimum : en dessous, « the payout stays in a pending state until more funds are available ».

**Gagnant : Apple pour le contenu (c'est la seule source de vérité de ce virement), Stripe pour la mise en scène (un gros montant + deux colonnes de détail).**

**À reproduire**
- Carte pleine largeur en tête de page :
  - Ligne 1 : « Prochain virement d'Apple » + badge `Estimé` (ambre) / `Versé` (vert, quand la date est passée et le mois clôturé).
  - **Montant en gros d'abord** (`≈ 18,49 €`), puis **la date** à droite, en gros aussi (`4 févr. 2027`) avec `dans 55 jours` dessous, comme Apple qui met la date à droite du montant.
  - Deux colonnes de détail (Stripe) : « Pour les ventes du 29 nov. au 2 janv. (mois fiscal de décembre) » et « En attente chez Apple : 18,49 € » (somme des mois pas encore versés).
- **Le prochain virement est le prochain mois avec un montant à verser.** Si le mois fiscal le plus proche vaut 0 €, on n'annonce pas « 31 décembre, environ 0,00 € » : on écrit « Pas de virement le 31 déc. : aucune vente sur le mois fiscal de novembre » et la carte montre le suivant.
- Montant estimé = proceeds des rapports de ventes **convertis devise par devise** (voir § 11), avec l'infobulle d'Apple en français : « Estimation. Le montant reçu peut changer avec le taux de change du jour du paiement et la retenue fiscale éventuelle. »
- Une ligne sur le seuil (Shopify, Apple « Balance Carried Forward ») : « Seuil de paiement Apple : atteint ». Doc Apple « Minimum payment threshold » : 0,02 USD pour un compte en euros, 40 USD par défaut pour les pays non listés ; en dessous, le solde est reporté au mois suivant.

**Écart actuel** : la date est en gros mais le montant est caché dans une phrase (« environ 0,00 € ») ; le mois affiché est vide ; pas de statut, pas de seuil, pas de total en attente dans la carte.

---

## 9. Trésorerie : calendrier fiscal

**Ce que font les leaders**

- **Appfigures** (`R/img/af-fiscal-2027.png`, https://help.appfigures.com/en/article/apples-fiscal-payout-calendar-2026-2027-14y0j5z/) : 12 mini-calendriers par trimestre, **les jours de paiement entourés**, avec une bulle « For Oct '26 » qui dit quel mois fiscal est payé. Bandeau de chaque trimestre : « REAL DATES: SEP 27 - JAN 2 ». Règles : chaque mois va du dimanche au samedi ; chaque trimestre = 5 + 4 + 4 semaines ; « Every 5th or 6th year... an extra week is added to Q1. Important: 2026-2027 is this year » ; paiement 33 jours après la fin du mois fiscal. Table 2026-2027 : octobre 27/09 → 31/10, versé le 03/12/2026 ; novembre 01/11 → 28/11, versé le 31/12/2026 ; **décembre 29/11/2026 → 02/01/2027, versé le 04/02/2027** ; **janvier 03/01 → 30/01, versé le 11/03/2027** ; février 31/01 → 27/02, versé le 08/04 ; mars 28/02 → 03/04, versé le 06/05.
- **Apple** (`R/img/apple-payments-2.png`) : sélecteur de mois fiscal `‹ January, 2018 ›` ; la liste déroulante montre les mois fiscaux en mini-calendriers et un lien « View Fiscal Calendar ».

**Gagnant : Appfigures** (calendrier visuel, jour de paiement marqué, mois fiscal écrit dans la bulle) ; **les dates se recopient depuis la table publiée, on ne les recalcule pas.**

**À reproduire**
- Sous la carte du prochain virement : une liste « Mois fiscaux », une ligne par mois, du plus récent au plus ancien : `Décembre 2026` · « Ventes du 29 nov. au 2 janv. » · statut `En cours` (bleu) / `Clôturé, en attente` (ambre) / `Versé` (vert) · « Versé le 4 févr. » · montant à droite.
- Lien « Voir le calendrier fiscal » : 12 mini-calendriers façon Appfigures, jours de virement marqués, bulle « Pour déc. 26 ».
- `lib/apple-payouts.ts` : remplacer le calcul 5-4-4 par la table publiée 2026-2027 (et l'année suivante dès qu'elle sort), avec le badge « estimé » au-delà de la table.

**Écart actuel** : **dates fausses** pour décembre (fin le 26/12 au lieu du 02/01, versement le 28/01 au lieu du 04/02) et pour janvier (début le 27/12 au lieu du 03/01, versement le 04/03 au lieu du 11/03), parce que la semaine en plus du T1 2027 n'est pas prise en compte. Seulement 3 mois affichés, aucun mois passé.

---

## 10. Trésorerie : historique des virements

**Ce que font les leaders**

- **Stripe** (`R/stripe-demo-payouts-b-0.png`) : pastilles de filtre `Status`, `Amount`, `Method`, `Date` + `Export` ; tableau `Date | Status (badge vert « Paid ») | Destination (« STRIPE TEST BANK ••••6789 ») | Amount (« $10.00 USD »)`.
- **Shopify** : virements groupés par date de versement, filtres Statut et Date (`Today`, `This week`, `This month`), export CSV ; le détail d'un virement le décompose en ventes, remboursements, ajustements, frais.
- **Appfigures** (`R/img/af-payments-report.png`) : par mois fiscal, colonnes `Estimated` (rapports quotidiens) / `Actual` (rapports financiers) / `Paid` (rapports de paiement), soulignées en pointillé (définition au survol), découpage app → achats intégrés → produits, `Export...`.

**Gagnant : Stripe pour la forme du tableau, Appfigures pour les trois colonnes Estimé / Réel / Versé**, qui disent honnêtement d'où vient chaque chiffre.

**À reproduire**
- Tableau « Historique » : `Date du virement | Mois fiscal | Statut | Estimé | Réel (rapport financier) | Versé`, export CSV. Une ligne repliable par mois montre le détail par produit (rapports de ventes).
- « Estimé » = rapports de ventes quotidiens ; « Réel » = rapport financier du mois fiscal (`GET /v1/financeReports`, `reportType=FINANCIAL`, `reportDate=YYYY-MM` du mois fiscal), disponible environ une semaine après la fin du mois fiscal ; « Versé » = voir § 12 (pas disponible par l'API).

**Écart actuel** : pas d'historique du tout.

---

## 11. Trésorerie : détail par devise et par pays

**Ce que fait Apple** (`R/img/apple-payments-1.png`, https://developer-rno.apple.com/help/app-store-connect/reference/reporting/payment-information) : une ligne par région et devise (« Australia (AUD) »), colonnes `Units Sold`, `Earned` (devise locale), `Taxes and Adjustments`, `Total Owed` (« 42,345.76 (AUD) »), `Exchange Rate` (« 0.77298 », affiché seulement une fois le paiement fait), `Proceeds` dans la devise de la banque (« 36,701.51 USD »). Doc : « our bank converts payment amounts into the currency of your bank account », taux « typically the spot rate on the date of payment ». Appfigures : les rapports quotidiens convertissent au taux du jour (estimation), le rapport financier une fois par mois fiscal, le paiement une dernière fois.

**Gagnant : Apple**, c'est le relevé officiel ; on le recopie tel quel.

**À reproduire**
- Dans chaque mois fiscal déplié : `Région (devise) | Unités | Gagné (devise locale) | Taux estimé | ≈ en €`. Pied de tableau : « Taux de change estimés (BCE, au jour de la vente) ; Apple applique son taux le jour du paiement. »
- Le même calcul par devise doit servir à la page Analytics : on convertit chaque ligne de proceeds dans la devise de Benjamin **avant** de sommer.

**Écart actuel** : aucune notion de devise, les montants de toutes les devises sont additionnés tels quels.

---

## 12. Ce qui n'est PAS faisable avec les données d'Appolyn (franchement)

- **Le montant exactement viré et le taux de change d'Apple** : ils n'apparaissent que dans App Store Connect (Paiements et rapports financiers). L'API n'expose que les rapports `FINANCIAL` et `FINANCE_DETAIL` (doc « Download finance reports ») ; je n'y ai pas vu le taux appliqué ni le montant versé (à confirmer au premier téléchargement d'un rapport). La colonne « Versé » restera vide, ou saisie à la main par Benjamin.
- **La banque et sa devise** (pour le seuil et la conversion) : absentes de l'API. Il faut une question dans les réglages (« Ta banque est en EUR, en France ? »).
- **Du temps réel « aujourd'hui »** comme Stripe ou RevenueCat : les ventes d'Apple arrivent à J+1, App Analytics à J+1 à J+3. Le temps réel n'existe qu'avec le SDK, et seulement pour les apps qui l'ont intégré (Vision ne remonte pas ses achats au SDK aujourd'hui).
- **Un entonnoir par utilisateur** (le même utilisateur passe de la fiche au paiement) : impossible avec les rapports agrégés d'Apple. Apple a des cohortes « Download to Paid » dans son tableau de bord ; je n'ai pas vérifié qu'elles sont dans l'API Analytics Reports. Sans ça, l'entonnoir v1 compte des événements de la même période, avec l'avertissement adapté.
- **Impressions « uniques »** : à vérifier dans le TSV « App Store Discovery and Engagement » (colonne `Unique Counts`). Si elle n'y est pas, on écrit « Conversion de la fiche (impressions totales) » pour ne pas prétendre suivre la définition d'Apple.
- **« New / Active customers » façon RevenueCat** et **la rétention** : SDK uniquement.
- **Les comparaisons avec d'autres apps** (benchmarks d'Apple) : dans l'interface d'Apple, pas dans les rapports qu'Appolyn lit.
- **« Avancer ta trésorerie »** : aucune donnée, aucun partenaire. Stripe n'affiche son offre Capital que quand une offre existe pour le compte ; le simulateur « hypothèse 85 % / 2 % » est à retirer de la page tant qu'il n'y a pas de partenaire (aujourd'hui il occupe plus de place que le vrai sujet).

---

## 13. Les changements à faire, du plus visible au moins visible

Chacun avec les données qu'Appolyn a vraiment (API App Store Connect : ventes, abonnements, rapports financiers ; rapports App Analytics ; SDK Appolyn).

1. **Grille sans hauteur fixe + fin des tuiles en double.** Retirer `auto-rows-[7rem]` et les `row-span` ; corriger `orderedTiles` pour qu'une tuile cachée le reste. Les 4 cartes qui débordent et les 12 tuiles fantômes disparaissent. (Front seul.)
2. **Barre de filtres façon Stripe sous le titre** : Période (`Hier`… `28 derniers jours` par défaut… `Depuis le début`, calendrier deux mois), résolution, `Comparer | Période précédente ⊗`, fraîcheur « Données Apple jusqu'au… ». Période dans l'URL. (Front.)
3. **6 cartes RevenueCat** (Revenu, MRR, Abonnés payants, Essais en cours, Téléchargements, Conversion de la fiche) : sous-titre de fenêtre, sparkline, `↑ x %` + « vs … période précédente », pas de % quand l'avant vaut 0, couleur inversée pour les pertes, clic = métrique du graphe principal. (Données : ventes + rapports d'abonnement + App Analytics.)
4. **Graphe principal pleine largeur** : résumé en tête, comparaison en gris pointillé, dernier point incomplet en pointillé, infobulle avec l'écart, tableau « Données » + CSV, mesure Proceeds / Prix client. (Rapports de ventes.)
5. **Trésorerie, carte « Prochain virement »** : montant en gros + date + statut, prochain mois avec un montant réel (plus de « environ 0,00 € »), total en attente, seuil. (Rapports de ventes convertis + calendrier publié.)
6. **Calendrier fiscal corrigé** : table Appfigures 2026-2027 recopiée (décembre = 29/11 → 02/01, versé le 04/02 ; janvier = 03/01 → 30/01, versé le 11/03) au lieu du calcul 5-4-4 ; mini-calendriers avec les jours de virement. (Table publiée.)
7. **Entonnoir en barres Mixpanel** : 5 barres, perte entre chaque, conversion globale à gauche, trois premières étapes tirées de la même source App Analytics sur la même période, hachures si des essais sont encore en cours. Suppression du cône. (App Analytics + événements d'abonnement ; code de 23h à construire et déployer d'abord.)
8. **Chargement en moins d'une seconde** : appliquer la migration `asc_report_days` / `asc_analytics_instances` et lire la base ; squelettes à la forme des blocs ; plus jamais « 0,00 € » pendant le chargement. (Back + front, la moitié est déjà écrite.)
9. **Conversion des devises avant toute somme** (colonne « Currency of Proceeds ») pour le revenu, le MRR, les pays et la Trésorerie ; détail par devise façon Apple dans chaque mois fiscal. (Rapports de ventes + un taux de référence quotidien public, par exemple BCE.)
10. **« Depuis le début » et « 12 mois » calculés sur les jours stockés**, plus sur les rapports mensuels (qui oublient le mois en cours) : fin du « 0,00 € depuis le début ». (Rapports quotidiens stockés.)
11. **Pays et produits** : noms français par `Intl.DisplayNames`, lignes à 0 masquées, bascule Revenu / Téléchargements, « Voir tout » ; produits tirés des rapports de ventes (SKU), plus du SDK. (Rapports de ventes.)
12. **Historique des virements** avec colonnes Estimé / Réel (rapport `FINANCIAL` de l'API) / Versé (vide ou saisi), export CSV. (API financeReports.)
13. **Marqueurs de versions et de changements de fiche sous l'axe du graphe** (Sensor Tower). (Versions vues par Appolyn + publications faites depuis Appolyn.)
14. **Rétention et onboarding repliés en une ligne** tant que le SDK n'envoie rien ; retrait du simulateur « Avancer ta trésorerie ». (Front.)
