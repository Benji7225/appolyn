# Appolyn : sections Utilisateurs et Paywalls, copiées sur les leaders

Étude du 12/12/2026, faite sur le Mac. But de Benjamin : « le Shopify des applications mobiles ». Un développeur ne
doit plus avoir besoin de RevenueCat ni de Superwall. Règle : on n'invente rien. Chaque écran, texte, indicateur et
état vide vient d'un concurrent ; on copie la fonction et la mise en scène, jamais la charte (`autopilote/CHARTE.md`).

- Relevés bruts, libellés anglais cités tels quels :
  - `/Users/ordibenj/appolyn-replay-scratch/paywalls/notes-utilisateurs.md` ;
  - `/Users/ordibenj/appolyn-replay-scratch/paywalls/notes-paywalls.md`.
- Captures officielles (docs et blogs des concurrents, vérifiées une à une) : `/Users/ordibenj/appolyn-replay-scratch/paywalls/ref/`
  (noté `ref/`). Textes bruts des pages : `.../paywalls/sources/`.
- Captures d'Appolyn après travail : `.../paywalls/captures/`.

Limites : aucune connexion à un tableau de bord concurrent, rien que les docs, blogs et captures publiques. « Non trouvé »
veut dire : pas vu sur une page réellement ouverte.

---

## 0. D'où viennent les données (ce qui existe, ce qui manque)

| Source | Ce qu'elle donne | État pour Vision (12/12) |
|---|---|---|
| SDK Appolyn (`sdk_clients`, `sdk_events`) | un client par IDFV : appareil, pays IP, langue, version, source, attributs (`user_property`), parcours (`screen_view`, `paywall_view`, `paywall_purchase`…), transactions StoreKit (`trial_start`, `subscribe`, `renewal`, `purchase`, `refund` avec `product_id`, `transaction_id`, `environment`) | **0 client** : Vision 1.1.3 n'embarque pas le SDK (décision du 11/12 : « aucun suivi dans l'app ») |
| Notifications serveur d'Apple V2 (`app_store_events`, migration `20261212210000_alerts.sql`) | chaque événement d'abonnement : produit, prix, pays du store, offre, `transaction_id`, `original_transaction_id`, expiration, environnement | migration **pas appliquée**, URL pas posée chez Apple |
| Rapports quotidiens d'Apple (asc-proxy `get-subscriptions`, route `/api/alerts/report-events`) | abonnés actifs, essais en cours, MRR (rapport SUBSCRIPTION), événements anonymes par jour, pays, produit, offre (SUBSCRIPTION_EVENT) | **réel** : c'est la seule donnée de Vision aujourd'hui |

**Le lien SDK ↔ Apple.** Le SDK envoie le `transaction_id` de chaque transaction StoreKit. Apple envoie le même
identifiant et l'`original_transaction_id` de l'abonnement. Un abonnement Apple appartient au client SDK dont un
événement porte l'un de ses identifiants. C'est le modèle de RevenueCat : un client = un identifiant d'utilisateur, ses
abonnements = ses identifiants de transaction d'origine.

**Un client sans SDK.** Une souscription Apple que rien ne relie au SDK devient un client « anonyme », identifié par son
`original_transaction_id`. C'est ce que fait RevenueCat avec `$RCAnonymousID` : on garde la ligne, sans la deviner.

**Ce qui manque d'Apple (asc-proxy, à ne pas toucher ici) :**
- le rapport **SUBSCRIBER** (Sales and Trends, quotidien, version 1_3). C'est le seul rapport d'Apple qui donne une ligne
  par abonné, avec un « Subscriber ID » anonyme. Avec lui, la liste des clients de Vision serait remplie dès aujourd'hui,
  sans SDK ni notifications. À ajouter dans asc-proxy : action `get-subscriber-report` ;
- les prix des produits d'abonnement (`/v1/subscriptionGroups/{id}/subscriptions` puis `prices`) pour pré-remplir les
  forfaits des modèles de paywall. `get-subscription-summary` appelle `/apps/{id}/subscriptions`, qui ne renvoie rien.

---

## 1. Utilisateurs

### 1.1 Liste des clients : RevenueCat « Customers » (gagnant)

Captures : `ref/revenuecat-customers-list-fullpage.png`, `ref/revenuecat-audiences-table.png`,
`ref/revenuecat-audiences-default.png`, `ref/revenuecat-audiences-custom.png`, `ref/revenuecat-audiences-stats.png`,
`ref/revenuecat-audiences-filters.png`, `ref/revenuecat-search-dialog.png`. Comparés : Adapty Profiles
(`ref/adapty-profiles-list-*.{png,webp}`), Mixpanel Users (`ref/mixpanel-users-page.png`), PostHog People (doc).

Pourquoi RevenueCat : c'est le seul qui part de l'abonnement (statut, renouvellement, dépense), et c'est le produit à
remplacer. Adapty a la même liste, en moins lisible (9 colonnes).

**À reproduire :**
- **Panneau gauche « Audiences »** (RevenueCat « Lists ») : « + Nouvelle audience », « Rechercher une audience… »,
  5 audiences par défaut, puis « Audiences enregistrées » avec un signet et un menu « ··· ».
  - Les 5 par défaut, définitions traduites de la doc RevenueCat :
    - « Tous les clients » (All customers) : un aperçu de chaque client ;
    - « Abonnement actif » (Active subscription) : abonnement ou essai de production pas expiré, y compris annulé,
      offre de lancement, période de grâce et problème de paiement ;
    - « Sandbox » : un achat sandbox ;
    - « Achat unique » (Non-subscription) : un achat non renouvelable de production ;
    - « Expirés » (Expired) : abonnement ou essai de production expiré, sans autre abonnement actif.
  - Sur mobile, le panneau devient une liste déroulante au-dessus du tableau.
- **En-tête** : nom de l'audience + (i), « Tout exporter » (Export all) à droite.
- **Recherche** (RevenueCat, correspondance exacte) : identifiant d'utilisateur (IDFV), identifiant de transaction,
  identifiant de transaction d'origine. Aide : « Recherche exacte : colle un identifiant entier. »
- **4 compteurs** : « Clients », « Essais actifs », « Abonnements actifs », « Revenu total » (Customers, Active Trials,
  Active Subscriptions, Total Revenue). Avec un filtre, chaque carte affiche « avant → après » (capture
  `revenuecat-audiences-stats.png`). Les essais, abonnements et revenus ne comptent que la production (doc RevenueCat).
  Quand la liste est vide mais que les rapports d'Apple ont des chiffres, les cartes « Essais actifs » et
  « Abonnements actifs » montrent ceux d'Apple, avec la mention « rapport Apple du … » (règle de la charte : chaque
  chiffre dit d'où il vient).
- **Filtres** (constructeur RevenueCat, capture `revenuecat-audiences-filters.png`) : bouton « Filtrer » avec pastille
  du nombre, lignes « si » puis « ou », conditions [champ] [opérateur] [valeurs en puces] [×], « + Ajouter une
  condition » (ET), « + Ajouter un groupe » (OU), « Tout effacer », puis « Enregistrer l'audience ».
  Champs retenus, ceux de la liste RevenueCat que nos données remplissent vraiment :
  - « Statut d'abonnement » (Subscription status) ;
  - « Renouvellement automatique » (Auto-renewal status) ;
  - « Essai en cours » (Currently trialing) ;
  - « Dernier produit » (Latest product) ;
  - « Produits achetés » (All purchased product identifiers) ;
  - « Pays (dernière IP) » (Last seen country) et « Pays du store » (Store country) ;
  - « Plateforme » (Platform), « Version de l'app » (App version), « Langue » (Locale) ;
  - « Source » (Media source) ;
  - « Première vue » (First seen or purchased) et « Dernière vue » (Last seen) ;
  - « Total dépensé » (Total spent) ;
  - « A fait un achat sandbox » (Has made sandbox purchase) ;
  - « Attribut personnalisé » (Custom attribute) ;
  - « Identifiant d'utilisateur » (App user ID).
  Opérateurs : « est », « n'est pas », « est l'un de », « n'est aucun de », « contient », « est vide », « n'est pas
  vide », « avant », « après », « dans les derniers », « ≥ », « ≤ » (valeurs API de RevenueCat, traduites).
- **Tableau** (5 colonnes de RevenueCat, capture `revenuecat-audiences-table.png`) : « Client » (drapeau + identifiant),
  « Statut d'abonnement », « Renouvellement auto », « Dépensé », « Dernier achat ». Vide = « - ».
  - Pastilles de statut, mêmes icônes et couleurs de sens :
    - « Actif » (vert, coche), « Essai en cours » (ambre, sablier) ;
    - « En période de grâce » (ambre, triangle), « En relance de paiement » (rouge, triangle) ;
    - « Expiré » (gris), « Inconnu » (gris, i).
    - « En pause » et « Incomplet » n'existent pas sur l'App Store, on ne les montre pas.
  - Renouvellement : « Va se renouveler » (Set to renew, vert), « Va s'arrêter » (Set to cancel, rouge).
  - « Inconnu » : client SDK qui a acheté, sans notification d'Apple pour donner l'état réel. Info-bulle : « Branche les
    notifications d'Apple pour connaître son statut exact. »
- **Pagination** : RevenueCat montre un échantillon + « Tout exporter ». On garde 100 lignes, comme sa liste d'origine
  (« RevenueCat displays the 100 most recently seen customers »), et « Afficher 100 de plus » en bas.
- **Export** : CSV séparé par des points-virgules, colonnes du CSV de RevenueCat qu'on remplit (`app_user_id`, `first_seen_at`,
  `last_seen_at`, `last_seen_app_version`, `last_seen_ip_country`, `last_seen_platform_version`, `last_seen_locale`,
  `media_source`, `idfv`, `custom_attributes`, `has_made_sandbox_purchase`, `latest_product`, `first_purchase_at`,
  `trial_start_at`, `latest_expiration_at`, `total_spent`, `latest_store_country`, `latest_auto_renew_intent`,
  `all_purchased_product_ids`, `status`, `currency`). Téléchargement direct (pas d'e-mail : la liste est déjà dans le
  navigateur).
- **États** :
  - chargement = forme des 4 cartes et du tableau ;
  - aucun client = état vide qui dit les 2 voies réelles : brancher le SDK, ou poser l'URL des notifications d'Apple
    (lien vers Alertes › Branchement). Plus la remarque honnête : pour Vision, les rapports d'Apple sont anonymes, ils
    donnent les compteurs mais pas la liste ;
  - aucun résultat de filtre = « Aucun client ne correspond à ces filtres. » + « Effacer les filtres » ;
  - migration absente = la liste marche avec le SDK seul ; « Enregistrer l'audience » dit « Les audiences enregistrées
    arrivent avec la migration du 12/12. ».
- **Mobile** : le tableau passe en cartes (charte).

### 1.2 Fiche client : RevenueCat « Customer Profile » + Adapty pour la mise en page pleine page

Captures : `ref/revenuecat-profile-customer-details.png`, `-customer-notes.png`, `-customer-history.png`,
`-event-details.png`, `-entitlements.png`, `-aliases.png`, `-attributes.png`, `ref/adapty-profile-page-full.webp`,
`ref/adapty-profile-add-access-level.png`.

**Ordre (doc RevenueCat), en deux colonnes comme sa fiche :**
- **Colonne principale :**
  1. **« Détails du client »** (Customer details), lignes dans l'ordre RevenueCat : « Identifiant d'utilisateur »
     (copier), « Dernière version de l'app », « Pays », « Total dépensé », « Dernière ouverture », « Client depuis »
     (User Since), « Dernière version d'iOS », « Dernière langue ». Plus nos champs : « Appareil », « Source ».
     Dates au format RevenueCat traduit : « 4 déc. 2026 à 09:12 (il y a 8 jours) ».
  2. **« Notes »** : « + Ajouter une note », 255 caractères, 10 notes au plus (limites RevenueCat). Sous chaque note :
     « Ajoutée le 12 déc. 2026 à 21:40 », menu « ··· » → « Supprimer ». Demande la migration.
  3. **« Historique client »** (Customer history) : anti-chronologique, une icône ronde par type (renouvellement vert,
     « € » vert, personne violette), une phrase, la date grise, « Voir le détail » à droite. Phrases :
     - « A renouvelé son abonnement à <produit> pour <montant> », « A commencé un abonnement à <produit> pour
       <montant> », « A ouvert l'app pour la dernière fois », « A utilisé l'app pour la première fois » (formes longues
       vues sur la capture) ;
     - les autres types, avec les noms du tableau de la doc RevenueCat : « A commencé un essai », « Est passé de l'essai
       au payant », « A coupé le renouvellement », « S'est réabonné », « A eu un problème de paiement », « A été
       remboursé », « A fait un achat », « A changé de formule ».
     - « Voir le détail » ouvre le panneau « Détail de l'événement » (Event Details) : « ID », « Client », « Date »,
       « Type » (type Apple), puis « Données de l'événement » en JSON brut.
     - Vide : « Aucun achat reçu pour ce client. » (doc RevenueCat : « we haven't received a purchase receipt »).
  4. **« Parcours »** : Activity Feed de Mixpanel (`ref/mixpanel-user-profile-activity-feed.png`), seul concurrent qui
     groupe par jour. En-têtes de jour avec calendrier (« 4 décembre 2026 »), sous chaque jour l'heure + le nom
     d'événement en phrase + chevron qui déplie les propriétés. Boutons « 30 derniers jours » (30, 60, 90, tout,
     comme Mixpanel) et « Masquer des événements » (Hide Events). Le groupement par session n'existe chez aucun des
     quatre : on ne l'invente pas.
- **Colonne droite :**
  5. **« Droits actifs »** (Entitlements) : par abonnement, le produit, son statut, « Se renouvelle dans 6 jours » ou
     « Expire dans 2 jours ». Sans droits : « Aucun droit actif ». « Offrir l'accès » (Grant) attend le SDK (voir §3).
  6. **« Identifiants »** (App User IDs) : l'IDFV « Identifiant d'origine » + « Copier », puis chaque identifiant de
     transaction d'origine « Abonnement n°1 ».
  7. **« Attributs »** (Attributes) : « Rechercher », liste clé / valeur (attributs envoyés par `setUserProperty`).
  8. **« Attribution »** : « Source », « Confiance », comme la carte Attribution de RevenueCat et d'Adapty.
- **En-tête** : retour « ← Clients » (fil d'Adapty), identifiant en titre, pastille de statut et de renouvellement.
- **État vide** : client sans achat = tirets partout, comme la fiche « Untitled » d'Adapty.
- **Mobile** : une colonne, dans l'ordre ci-dessus.

### 1.3 Audiences (segments) : RevenueCat Audiences, échantillon d'Adapty

- Une audience = un jeu de filtres enregistré (RevenueCat). Le même objet sert au ciblage des paywalls (RevenueCat
  Targeting : « Targeting uses the same filters as Audiences »). Pas de deuxième notion « segment » à côté.
- Création depuis la liste : « Enregistrer l'audience » → nom (requis) et description (240 caractères, Adapty).
- Ouvrir une audience = la liste filtrée (RevenueCat). Menu « ··· » : « Renommer », « Dupliquer », « Supprimer ».
- Demande la migration (`customer_audiences`).

### 1.4 Cohortes : Adapty « Cohorts » (seul tableau documenté avec capture)

Captures : `ref/adapty-cohorts-table-marks.webp`, `ref/adapty-cohorts-filters.webp`. RevenueCat Cohort Explorer :
doc sans capture.

- Lignes = mois d'arrivée (« Cohorte », nombre de clients avec l'icône personne), ligne « Total » en tête.
- Colonnes = « Revenu à J0 », « J3 », « J7 », « J14 », « J30 », « J60 », « J90 » (mode « par jours » d'Adapty), puis
  « Revenu total », « ARPU », « ARPPU ».
- Cellule hachurée = période pas encore finie (Adapty). Couleur plus foncée selon la valeur (Adapty).
- Bascule « Revenu | Payants » (Adapty « Revenue | Absolute # » et métrique « Payers »).
- Source : SDK (date de première vue + revenus datés). Sans SDK : état vide.

### 1.5 Ce qui reste de l'ancienne page

La répartition par propriété, le revenu par profil, le revenu par source et la carte d'acquisition existaient déjà.
Ils passent dans l'onglet « Répartition » de la section, sans changement de fond.

---

## 2. Paywalls

### 2.1 Résultats par paywall : Superwall « Results » (gagnant), statistiques de RevenueCat

Captures : `ref/superwall-audience-results.jpg`, `ref/superwall-experiment-results.jpeg`, `ref/superwall-experiment-ids.png`,
`ref/superwall-experiment-confidence-interval.png`, `ref/superwall-experiment-metric-hover.png`.

Pourquoi Superwall : c'est le seul qui met toutes les métriques d'un paywall sur une ligne, avec l'intervalle sur le taux.
Sa page « Paywalls » n'a plus de chiffres (« Campaign results are no longer viewed from this page »). Nos résultats
vivent donc dans un tableau à la Superwall, en tête de section.

**À reproduire :**
- Réglages : période (7, 30, 90 jours, tout), « Production / Sandbox » (bouton « Production » de Superwall), export CSV.
- 4 cartes : « Utilisateurs », « Ouvertures de paywall », « Conversions », « Converti » (métriques d'Overview de
  Superwall : Users, Paywall Opens, Conversions, Converted).
- **Tableau « Paywalls »**, colonnes de Superwall dans l'ordre, celles qu'on sait remplir :
  - « Paywall », « Utilisateurs », « Vues », « Conv. », « Taux de conv. » (point + barre d'intervalle à 95 %, valeur
    au survol « 3,3 % - 24,9 % ») ;
  - « Revenu », « Revenu par utilisateur », « Essais commencés », « Nouveaux abonnés payants », « Remboursements » ;
  - « Vues par utilisateur », « Ajouté le », « ID du paywall ».
  - Chaque en-tête a son (i) avec la définition de Superwall traduite.
  - « Essais commencés », « Nouveaux abonnés payants » et « Remboursements » se remplissent quand le SDK met
    `paywall_id` sur ses événements StoreKit. Superwall le dit : « Conversions are an SDK reported event, while trial
    and subscription starts are server reported events ». En attendant : « — ».
- **Tableau « Placements »** (Superwall) : mêmes colonnes par placement. Se remplit quand le SDK envoie `placement`
  avec `paywall_view`.
- **Par produit (rapports Apple)** : lignes par produit, comme le « Full report » de RevenueCat (« Metric › Product »,
  segment « Product »). Colonnes : essais commencés, essais convertis, nouveaux abonnés, renouvellements,
  annulations, remboursements. C'est la vraie donnée de Vision aujourd'hui.
- **En bref** : le verdict existant reste (test à deux proportions), en tête.
- **États** :
  - chargement = forme ;
  - aucun événement SDK = état vide de Superwall (« Revenue Tracking Missing » devient « Le SDK n'a encore envoyé aucun
    affichage de paywall » + « Connecter » ), et le tableau par produit d'Apple reste visible ;
  - erreur = phrase vraie + « Réessayer ».

### 2.2 Modèles et éditeur : RevenueCat Paywalls (galerie, liste, éditeur) + Superwall (cartes, notes)

Captures : `ref/revenuecat-paywalls-create-new.png`, `ref/revenuecat-paywalls-template-gallery.png`,
`ref/revenuecat-paywalls-list-duplicate.png`, `ref/revenuecat-paywalls-editor.png`, `ref/superwall-paywalls-list.png`,
`ref/superwall-paywalls-new-menu.jpg`, `ref/superwall-templates-gallery.png`, `ref/superwall-templates-gallery-2.png`,
`ref/superwall-editor-areas.png`, `ref/adapty-template-library.webp`.

- **Liste « Mes paywalls »** : grille de cartes de Superwall (nom, statut « Actif / Inactif », « Modifié il y a 2 j »,
  aperçu iPhone), filtres « Tous / Actifs / Inactifs / Archivés » et recherche « par nom, identifiant, produit ou
  notes » (Superwall). Actions sous la carte : « Aperçu », « Notes », « Dupliquer », « Archiver » (Superwall).
  Notes : Markdown, 10 000 caractères, jamais envoyées à l'app (Superwall).
- **État vide** (RevenueCat, capture `revenuecat-paywalls-create-new.png`) : « Aucun paywall pour l'instant » /
  « Les paywalls sont les écrans que tu montres à tes clients pour restreindre tout ou partie des fonctions de ton app. »,
  2 cartes « Partir d'un modèle » et « Partir de zéro ». « Générer avec l'IA » et « Importer depuis Figma » : pas
  repris (rien derrière aujourd'hui).
- **Galerie** (fenêtre « Choisir un modèle » de RevenueCat, filtres « Nombre de forfaits » et « Essai gratuit mis en
  avant ») avec les cartes de Superwall (nom, aperçu plein écran). Modèles = les mises en page relevées sur les
  captures de Superwall, nommées par ce qu'elles font, chacune avec sa source :
  - « Essai expliqué » : frise Aujourd'hui / Demain / Jour 7 (« Roi », « DocuSnap » : « How your 7-day free trial works ») ;
  - « Trois forfaits » : 3 forfaits, badge « −60 % » sur l'annuel (« Mood Bubble ») ;
  - « Liste d'avantages » : coches + un forfait (« EduAI », « Outside », « PocketShop ») ;
  - « Essai à activer » : interrupteur « Pas sûr ? Active l'essai gratuit. » (« Free Trial Slider ») ;
  - « Deux paliers » : 2 forfaits à cocher, « Le plus populaire » (« Team Snap ») ;
  - « Page vierge » (« Start from Scratch » d'Adapty, « Create from scratch » de RevenueCat).
- **Éditeur** (3 zones de Superwall : panneau gauche, aperçu iPhone au centre, réglages à droite ; barre haute de
  RevenueCat : nom + crayon, « Aperçu », « Dupliquer », « Enregistrer le brouillon », « Publier ») :
  - textes, forfaits (identifiant de produit App Store, libellé, prix affiché, badge, essai), avantages, couleur
    principale, bouton, liens légaux ;
  - variables de Superwall dans les textes : `{{ products.selected.price }}`, `{{ products.selected.period }}` ;
  - aperçu clair / sombre (RevenueCat), sélecteur d'appareil « iPhone » / « iPhone SE » (Superwall).
  - « Publier » ne montre rien aux utilisateurs tant que le paywall n'est pas dans une campagne (texte de Superwall :
    « Setting your paywall live doesn't necessarily mean that users will see it »), et tant que le SDK ne sait pas
    afficher un paywall distant (§3).

### 2.3 Campagnes, placements, audiences : Superwall (gagnant)

Captures : `ref/superwall-campaigns-list-metrics.png`, `ref/superwall-audiences-list.png`,
`ref/superwall-audience-filters-everyone.png`, `ref/superwall-audience-paywalls-split.png`,
`ref/superwall-placements-standard-events.png`. Comparés : RevenueCat Targeting (`ref/revenuecat-targeting-*.png`),
Adapty Placements (`ref/adapty-placements-list.webp`, `ref/adapty-placement-audiences-priority.webp`).

- **Liste « Campagnes »** : sous-titre « Sers tes paywalls, lance des expériences et plus » (Superwall), « + Nouvelle
  campagne », onglets « Toutes / Actives / Inactives / Archivées ». Ligne : nom, puces des placements (« + 2 de plus »),
  « Ouvertures », « Conversions », « Taux de conv. » (calculés sur les placements de la campagne), badge
  « Aucun paywall » quand l'audience n'en a pas.
- **Détail** : colonne gauche « Placements » + « + » et « Audiences · Évaluées de haut en bas » (numérotées, flèches
  pour réordonner) ; à droite l'audience choisie avec ses onglets « Filtres », « Paywalls », « Résultats ».
  - Filtres : 3 blocs de Superwall : « Filtres » (« Aucun filtre, tout le monde correspond », filtres de l'audience
    Appolyn ou d'une audience enregistrée), « Droits » (« Montrer aux non-abonnés » par défaut, liste des options de
    Superwall : non-abonnés, tous, renouvellement coupé, droits expirés), « Limite » (« 1 fois toutes les 60 minutes »).
  - Paywalls : cartes « 50 % des utilisateurs » + crayon, nom, aperçu iPhone, « + Ajouter un paywall », tuile
    « Groupe témoin » (holdout) : « Le groupe témoin prend le reste ». Total vérifié à 100 %.
  - Résultats : le tableau de 2.1 filtré sur les paywalls de l'audience, avec la colonne « Poids » (Weight) de Superwall.
- **Placements standards** (Superwall, liste exacte) : `app_install`, `app_launch`, `session_start`, `paywall_decline`,
  `transaction_fail`, `transaction_abandon`, plus ceux de l'app. Ajout : « Ajouter un placement », champ « Nom de
  l'événement » et liste des placements vus par le SDK avec leur compteur « 24 sur les dernières 24 h » (Superwall).
- Une nouvelle audience démarre « En pause » (Superwall : « starts paused »), on la passe « En ligne ».

### 2.4 Expériences A/B : RevenueCat Experiments (gagnant), Win % de Superwall, durée d'Adapty

Captures : `ref/revenuecat-experiment-*.png`, `ref/superwall-blog-win-percent-ci.webp`, `ref/adapty-abtest-*.{png,webp}`.

Pourquoi RevenueCat : la seule page de résultats qui dit en une phrase qui gagne (« … is the recommended winner ») et
propose quoi faire ensuite. Superwall a le même calcul (Win % bayésien, couronne à 95 %) en moins guidé.

- **Liste** : « + Nouvelle expérience » ; vide = les 6 types de RevenueCat (« Offre de lancement », « Essai gratuit »,
  « Design du paywall », « Prix », « Durée d'abonnement », « Ordre des forfaits ») avec leurs phrases traduites.
- **Création** : « Nom de l'expérience », « Type » (facultatif), « Notes » (facultatif), « Variante A (contrôle) »,
  « Variante B (test) », jusqu'à D (4 variantes, RevenueCat). Chaque variante = un paywall (identifiant envoyé par le
  SDK). Métrique principale : « Taux de conversion initial » (RevenueCat), « Revenu par utilisateur ».
- **Résultats** :
  - Onglets « Résumé » / « Rapport complet » / « Variantes » (RevenueCat : Results summary, Full report, Variants setup).
  - Carte « Détails » : statut, période (« 16 févr. → 22 févr. (6 jours) »), ID ; carte « Notes ».
  - Tableau « Variante | Résultat | Écart | Chance de gagner » ; A affiche « Contrôle » ; écart vert / rouge ; trophée
    devant la meilleure chance.
  - Intervalle crédible à 95 % de l'écart, barre verte (au-dessus de 0 %), rouge (en dessous), grise (à cheval).
  - Courbe cumulée du taux par variante.
  - **Gagnant** dès 95 % de chance (seuil de RevenueCat et Superwall) : encart « [B] <paywall> est le gagnant
    recommandé » + « Les résultats montrent une amélioration statistiquement significative de ta métrique principale
    avec 97,5 % de chance de gagner. » + « Examiner et désigner le gagnant ».
  - Fenêtre « Examiner et désigner le gagnant » : « Variante gagnante », « Choisis comment déployer » :
    « Mettre la variante à 100 % dans son audience » / « Désigner le gagnant sans déployer » ; « Annuler » /
    « Enregistrer et arrêter l'expérience ».
  - Avant 95 % : rappel d'Adapty (« At least 2 weeks » pour une prédiction fiable) : « Laisse tourner au moins
    2 semaines avant de conclure. »
  - Méthode : loi bêta par variante (a priori uniforme), 20 000 tirages ; « Chance de gagner » = part des tirages où la
    variante bat le contrôle (RevenueCat). Ce vocabulaire est celui de RevenueCat (« credible interval ») et le calcul
    est bayésien comme le Win % de Superwall.
- **Ce qui marche sans le SDK distant** : les résultats se calculent sur les vrais `paywall_view` / `paywall_purchase`
  par identifiant de paywall, entre le début et la fin de l'expérience. Le tirage des variantes se fait dans l'app
  (le développeur l'a codé) tant que le SDK n'affiche pas les paywalls distants.

---

## 3. Ce qui attend le SDK iOS (contrat, aucun code d'app modifié)

Le SDK actuel (`public/sdk/Appolyn.swift`) envoie déjà `paywall_view` (`id`), `paywall_purchase` (`id`, montant) et les
transactions StoreKit. Pour que tout ce qui précède soit complet, il faut :

1. **`paywall_id` et `placement` sur les événements** :
   - `paywall_view` : `{ id, placement?, experiment_id?, variant? }` ;
   - les événements StoreKit (`trial_start`, `subscribe`, `purchase`, `refund`) : ajouter
     `paywall_id` = dernier paywall montré dans les 30 minutes avant l'achat (Superwall attribue la transaction au
     paywall qui l'a présentée).
   Effet : « Essais commencés », « Nouveaux abonnés payants », « Remboursements » par paywall, et le tableau Placements.
2. **`appAccountToken`** : à l'achat, passer `Product.PurchaseOption.appAccountToken(UUID)` dérivé de l'IDFV et l'envoyer
   une fois au serveur (`user_property` `_app_account_token`). Apple le renvoie dans chaque notification : le lien
   client ↔ abonnement ne dépend plus des seuls identifiants de transaction.
3. **Paywall distant** : `Appolyn.register(placement: "…")` demande à `GET /api/sdk/paywall?placement=…&idfv=…` la
   configuration à afficher. Réponse :
   ```json
   { "paywall": { "identifier": "annuel-essai", "template": "trial_timeline", "config": { "...": "voir lib/paywalls/templates.ts" } },
     "experiment": { "id": "uuid", "variant": "B" } | null,
     "holdout": false }
   ```
   La route se branche sur les tables de la migration (campagnes, audiences, expériences). Le SDK dessine le modèle en
   SwiftUI, envoie `paywall_view` avec `placement`, `experiment_id`, `variant`, puis achète avec StoreKit.
   Tant que ce n'est pas fait, « Publier » enregistre la configuration sans rien montrer aux utilisateurs (dit dans
   l'éditeur).
4. **État d'accès** : envoyer `customerInfo` (droits actifs, expiration, déjà calculé par `computeCustomerInfo`) au
   lancement (`entitlements`). Sans les notifications d'Apple, c'est ce qui remplace « Inconnu » par un vrai statut.
   « Offrir l'accès » (Grant de RevenueCat) demande en plus que le SDK lise un droit accordé par le serveur.

---

## 4. Migration additive (pas appliquée par moi)

`supabase/migrations/20261212230000_paywalls_customers.sql`, testée dans PGlite :
- `customer_audiences` : audiences enregistrées (nom, description, filtres JSON) ;
- `customer_notes` : notes de fiche client (255 caractères, 10 par client) ;
- `paywall_designs` : paywalls de l'éditeur (identifiant, modèle, configuration JSON, statut, notes, archivage) ;
- `paywall_campaigns` : campagnes (nom, statut, placements) ;
- `paywall_campaign_audiences` : audiences d'une campagne (ordre, filtres, droits, limite, répartition, groupe témoin, statut) ;
- `paywall_experiments` : expériences (variantes, type, métrique, notes, statut, dates, gagnant).
RLS stricte par `user_id`, l'app doit appartenir au compte. Sans la migration, chaque page le dit et la lecture des
résultats (SDK, Apple) continue de marcher.
