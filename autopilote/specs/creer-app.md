# Entrée d'Appolyn : de l'inscription à l'app prête (étude des concurrents)

Étude du 12/12/2026, faite sur le Mac, en lecture seule (aucun compte créé, aucune connexion, aucun formulaire
rempli chez les concurrents). But de Benjamin : « le Shopify des applications mobiles ». Chez Shopify, on crée sa
boutique et tout le reste suit ; chez Appolyn, on ajoute (ou on crée) son app et tout le reste suit : site,
mots-clés, concurrents, analytics, avis, alertes de paiement, créateurs.

Règle suivie : on n'invente rien. Chaque écran, texte, étape et état vide vient d'un acteur nommé ci-dessous.
Captures et textes bruts : `/Users/ordibenj/appolyn-replay-scratch/creer/ref/` (noté `ref/`). Le Chrome du Mac est
en français : certaines captures de pages publiques sont en français, les textes anglais cités viennent de la page
d'origine (curl `Accept-Language: en` ou WebFetch). Captures d'Appolyn avant et après : `…/creer/captures/`.

## 0. Ce qu'Appolyn avait avant cette étude (captures `captures/avant-*.png`)

- Inscription : e-mail + mot de passe ou Google, puis directement l'Accueil. Aucune question, aucun parcours.
- Ajout d'app (`components/dashboard/add-app-dialog.tsx`) : liste des apps App Store Connect si la clé existe, sinon
  un formulaire (nom, bundle ID, App ID App Store Connect, plateforme). Pas de recherche App Store, pas d'icône, et
  l'icône et l'adresse App Store (`apps.icon_url`, `apps.store_url`) ne sont jamais remplies.
- Rien n'est rempli après l'ajout : pas de concurrents, pas de mots-clés, le site attend que l'on ouvre son éditeur.
- Accueil : carte « Bien démarrer » (Shopify) à 8 étapes, à plat, masquable d'un bloc.
- Mes apps (`/app/settings/apps`) : cartes avec une icône de téléphone générique, le bundle ID, un crayon et une
  corbeille. Pas de recherche, pas de note, pas d'état de configuration, pas d'ouverture d'une app.
- Changement d'app : menu de la barre du haut (hors périmètre : fichier tenu par un autre agent).
- « Je n'ai pas encore d'app » : rien.

## 1. Qui on a ouvert, et pour quoi

| Acteur | Ce qu'il fait le mieux | Sources ouvertes | Captures |
|---|---|---|---|
| **Shopify** (inscription, Home, sélecteur) | Questions d'accueil, guide de configuration, sourcing sans produit, carte d'app partenaire | help.shopify.com (sign-up, shopify-home, store-switcher, organisation), shopify.dev (composition Setup guide, modèle Homepage, règles d'onboarding), candu.ai (parcours 2022 et 2026), apps.shopify.com (catégorie Sourcing options), shopify.com/find-products | `ref/shopify-*.png`, `ref/shopifydev-*.png` (+ `.txt`) |
| **Superwall** | « Where is your app today? » en 3 cartes, recherche qui remplit nom + icône + bundle ID, « Not my app », écran « Each step shows here as it finishes », page Projects, sélecteur de projet | superwall.com/docs/dashboard/creating-applications, …/app-store-connect-keys, …/overview-settings-organization, …/quickstart | `ref/superwall-*.jpg/png` (+ `.txt`) |
| **RevenueCat** | Projet puis « Add app » par plateforme, formulaire des clés (dépôt du .p8, Key ID, Issuer ID, erreurs en ligne, « Valid credentials »), annuaire des constructeurs d'apps | revenuecat.com/docs (projects/connect-a-store, in-app-purchase-key-configuration, app-store-connect-api-key-configuration, projects/overview), revenuecat.com/integrations | `ref/revenuecat-*.png` (+ `.txt`) |
| **Appfigures** | Ligne de résultat de recherche : icône + badge du store, nom avec la partie tapée surlignée, « Éditeur · iOS » | help.appfigures.com (track competitors, link App Store Connect, manage apps, revenue tracking) | `ref/appfigures-*.png` (+ `.txt`) |
| **AppTweak** | Sélecteur de pays « Search for an app in 🇺🇸 United States », choix des concurrents « Choose up to 24 competitors from our suggestions », « 3 out of 24 selected », « You can always change or add competitors later », état vide de My Apps | help.apptweak.com (5252560, 5252667, 4381413) | `ref/apptweak-*.png` (+ `.txt`) |
| **Astro** | Recherche par nom, éditeur ou lien App Store collé ; note et nombre de notes sur la ligne | tryastro.app/docs/add-your-first-app, first-access | `ref/astro-*.png` (+ `.txt`) |
| **Adapty** | Échelle d'attente « Waiting / Active / Delayed / Stalled », quickstart en 5 étapes | adapty.io/docs (app-store-connection-configuration, quickstart) | `ref/adapty-*.webp` (+ `.txt`) |
| **Linear** | Pas de checklist, un seul chemin, « Skip for now », un champ par écran | linear.app/docs (start-guide, workspaces), candu.ai/blog/linear-onboarding-teardown | `ref/linear-*.png/gif` (+ `.txt`) |
| **Rork, Vibecode, a0.dev, Bolt, FlutterFlow, Bloxks** | Constructeurs d'apps par IA (pages d'accueil, prix, docs de publication, programmes d'affiliation) | rork.com, vibecodeapp.com, a0.dev, bolt.new + support.bolt.new/integrations/expo, flutterflow.io, bloxks.app | `ref/<outil>-accueil.png`, `ref/<outil>-prix.png` (+ `.txt`), logos `ref/logos/` |
| **Vibecode (comparatif)** | Tableau « Builder / What it is / iPhone and Android / Publishing / Price », « checked on December 9, 2026 » | vibecodeapp.com (« 15 best mobile app creators and AI app builders in 2026 ») | `ref/bonus-vibecode-liste-builders.png` |

Non trouvé dans une source officielle (donc non copié) : le « Mark as done » de Shopify, le libellé exact « All
stores », une checklist « Get started » dans le tableau de bord de RevenueCat, une checklist chez Linear (il n'en a
pas, par choix), le texte de la page Produits vide de l'admin Shopify (il faut un compte), « Find products to sell ».

## 2. Élément par élément : qui on copie, pourquoi, comment

### 2.1 Inscription, puis questions d'accueil (`/bienvenue`)

- **Mise en page : Shopify 2022** (`ref/shopify-onboarding-2022-q2-dropship-candu.png`) : carte blanche centrée, logo
  en haut, **barre de progression sans compteur d'étapes** (principe de Candu : « Show progress, not steps »), « Retour »
  à partir de l'écran 2, « Passer » en lien texte, bouton principal à droite. Aucune barre latérale (l'admin
  n'apparaît qu'après).
- **Écran 1, les objectifs : Shopify 2026** (`ref/shopify-onboarding-02-question-candu-2026.png`) : un seul écran à
  pastilles multi-choix, « + » au repos et « ✓ » quand c'est choisi, « Select all that apply. We'll tailor your setup. »,
  bouton pleine largeur « Continue ». Chez Appolyn : « Qu'est-ce qu'on peut t'aider à faire ? » / « Choisis tout ce qui
  s'applique. On adapte ta configuration. » ; pastilles tirées des sections réelles d'Appolyn : « Être trouvé sur
  l'App Store », « Suivre mes ventes et abonnements », « Recevoir mes paiements en direct », « Répondre à mes avis »,
  « Avoir un site pour mon app », « Travailler avec des créateurs ». Les réponses changent l'ordre du guide de
  configuration (comme Shopify : « We'll help you get set up based on your business needs »).
- **Écran 2, où en est l'app : Superwall** (`ref/superwall-create-02-where-is-your-app.jpg`) : « Where is your app
  today? » / « Pick the closest match. You can add more apps later. », trois cartes (icône, titre, une ligne). Chez
  Appolyn : « Où en est ton app aujourd'hui ? » / « Choisis ce qui s'en rapproche le plus. Tu pourras ajouter
  d'autres apps plus tard. »
  - « En ligne sur l'App Store » / « Cherche-la : on remplit le nom, l'icône et le bundle ID. » (Superwall, mot pour mot) ;
  - « Encore en développement » / « Pas encore sur l'App Store. Ajoute-la par son nom, et branche Appolyn avant de
    l'envoyer en review. » (Superwall, mot pour mot) ;
  - la 3e carte de Superwall (« It's a web app ») ne s'applique pas : elle est remplacée par la réponse « Non » de la
    question dropshipping de Shopify 2022 (`ref/shopify-onboarding-2022-q2-dropship-candu.png`, « sell products
    without storing the inventory yourself ») : « Je n'ai pas encore d'app » / « Crée-la avec un constructeur d'apps
    par IA, puis reviens l'ajouter ici. » Elle mène à la page « Crée ton app avec… » (§ 2.6).
- **Passer : Shopify et Linear** (« Skip customized setup », « Skip for now ») : on peut toujours passer, on arrive
  alors sur l'Accueil avec la carte de bienvenue.
- **Google** : après la connexion Google, un compte sans app arrive sur `/bienvenue` (même parcours), un compte qui a
  déjà des apps arrive sur l'Accueil.

### 2.2 Ajout d'une app (fenêtre « Ajouter une app », et la même chose en pleine page dans `/bienvenue`)

1. **Choix « Où en est ton app » : Superwall** (ci-dessus). Si une clé App Store Connect est déjà enregistrée, on
   montre d'abord les apps de ce compte qui ne sont pas encore ajoutées (Superwall : « if your organization already has
   Apple keys saved […] Superwall tries the keys on the new app ») : un clic, zéro saisie.
2. **Recherche App Store** :
   - **Pays : AppTweak** (`ref/apptweak-add-app-03.png`) : « Search for an app in 🇺🇸 United States ▾ » →
     « Chercher dans l'App Store 🇫🇷 France ▾ ». Les principales vitrines d'abord.
   - **Champ : AppTweak + Astro + Superwall** : « Search for an app by name or publisher » (AppTweak), lien App Store
     collé (Astro), App Store ID (Superwall) → « Nom de l'app, éditeur, lien App Store ou identifiant ».
   - **Résultats pendant la frappe : Appfigures** (`ref/appfigures-add-competitors-02-search.png`) : icône avec un
     petit badge du store, nom avec la partie tapée **surlignée en jaune**, puis « Éditeur · iOS ». **Plus la note
     d'Astro** (`ref/astro-searchbar.png`, « Rating count / Average Rating ») : « ★ 4,8 (15 633) ».
   - **Déjà ajoutée** : ligne grisée « Déjà ajoutée » (ancien comportement d'Appolyn, gardé).
   - **Rien trouvé : Superwall** « Create "your search" manually » → « Ajouter « … » à la main » (ouvre le formulaire
     « en développement » prérempli), et la phrase de Superwall « If it lists other apps but not yours, go back and
     choose Still in development » → « Ton app n'est pas dans la liste ? Ajoute-la comme app en développement. »
   - **Chargement** : lignes squelettes (charte). **Erreur** : « La recherche App Store ne répond pas. » + Réessayer.
3. **Confirmation : Superwall** « Not my app » : la fiche trouvée (icône 64, nom, éditeur, bundle ID, catégorie, note)
   avec « Ce n'est pas mon app » (retour à la recherche) et « Ajouter cette app ».
4. **Formulaire « en développement » : Superwall** : plateforme « iOS / Android / iOS et Android », « Nom de l'app »,
   « Bundle ID (si tu l'as) ». Si le bundle ID correspond à une app déjà publiée, on la montre avec « C'est mon app » /
   « Ce n'est pas mon app » (Superwall : « If an ID matches an app that's already in a store, Superwall shows that
   listing. Click Not my app if it's the wrong one »). Si le bundle ID est dans le compte App Store Connect relié,
   l'identifiant App Store Connect se remplit seul.
5. **Concurrents : AppTweak** (`ref/apptweak-add-app-04.png`) : « Who are your competitors? » / « Choose up to 24
   competitors from our suggestions or search manually », compteur « 3 out of 24 selected », lignes « ✓ Selected »,
   « You can always change or add competitors later », [Back] [Finish]. Suggestions = les « Vous aimerez aussi » de la
   fiche App Store de l'app (déjà lues par la page Concurrents), les 3 premières cochées comme chez AppTweak.
   Seulement pour une app déjà en ligne.
6. **Préparation : Superwall** (`ref/superwall-asc-02-setup-automatic.jpg`) : « Setting up App Store Connect » / « Each
   step shows here as it finishes. », une ligne par étape avec ✓, roue ou grisé, et un détail vrai sous chaque titre
   (« Created as "Superwall" with the App Manager role. »). Chez Appolyn : « Préparation de {app} » / « Chaque étape
   s'affiche ici dès qu'elle est finie. » ; lignes :
   - « Ton app » : nom et bundle ID ;
   - « Fiche App Store » : lue dans le pays choisi (langues, captures, note) ;
   - « App Store Connect » : clé reconnue pour cette app, sinon « Clé manquante » avec « Plus tard » (Superwall
     « Skip for now ») ;
   - « Concurrents » : N ajoutés, leurs mises à jour importées ;
   - « Site » : brouillon prêt, rien n'est en ligne (Shopify : la boutique neuve est protégée par mot de passe jusqu'au
     lancement) ;
   - « Mots-clés » : N mots proposés, tirés de la fiche (ils attendent un clic dans le guide, rien n'est suivi en douce).
   Fermer à tout moment : « Before the app is created, nothing is saved. After it's created, closing the dialog
   takes you to the new app, and the steps you finished stay saved. » (Superwall, repris tel quel).
7. **Fin** : [Terminé] ouvre l'Accueil de la nouvelle app, où attend le guide de configuration.

### 2.3 Remplissage automatique (ce qui est lu, ce qui est écrit)

- **Lu, jamais écrit chez Apple** : fiche publique (route `/api/itunes`), page App Store (route `/api/store-page`,
  « Vous aimerez aussi »), données du site (route `/api/site/data`), apps du compte App Store Connect (`list-apps`,
  lecture). Aucune action qui écrit chez Apple.
- **Écrit dans Appolyn, au clic de l'utilisateur** : la ligne `apps` (avec `icon_url` et `store_url`, enfin
  remplies), les concurrents cochés (`competitors`, puis relevé `/api/competitors/refresh` comme la page Concurrents).
- **Proposé, pas écrit** : les mots-clés (le guide les affiche avec « Suivre ces N mots-clés ») et le site (brouillon
  dans l'éditeur, en ligne seulement après « Publier », comme Shopify).

### 2.4 Guide de configuration persistant (Accueil, carte « Bien démarrer »)

Modèle : **Shopify**, composition officielle de shopify.dev (`ref/shopifydev-setup-guide-capture.png`) et Setup guide
Winter '23 (`ref/shopify-setup-guide-2022-personalized-candu.png`, `ref/shopify-setup-guide-winter23-avada.png`).

- En-tête : titre, sous-titre « Use this personalized guide to get your store ready for sales. » → « Ce guide
  personnalisé prépare {app} pour vendre. », « 0 out of 3 steps completed » → « 2 sur 7 étapes terminées », barre fine,
  X « Masquer le guide » et chevron pour replier (Shopify, déjà là).
- **Sections en capitales, repliables : Shopify Winter '23** (« SET UP YOUR STORE », « LAUNCH YOUR STORE »…) :
  « RELIER TON APP », « ÊTRE TROUVÉ », « ENCAISSER ».
- **Étapes : Shopify** : cercle pointillé tant que ce n'est pas fait, coche pleine quand c'est fait ; **une seule
  ouverte**, la suivante s'ouvre d'elle-même ; dans l'étape ouverte : texte, bouton principal, bouton secondaire
  (« Image requirements » chez shopify.dev → « Comment faire »), et une illustration à droite (chez Appolyn : la
  donnée réelle de l'étape, par exemple les mots-clés proposés).
- **Cochage automatique sur un vrai événement : Shopify** (« discrete steps that are automatically marked as
  complete », Candu : « only marked as complete after a product event is fired ») et Superwall (« these items will
  check off automatically ») : clé App Store Connect enregistrée, fiche App Store reliée, SDK qui a envoyé un
  événement, mots-clés suivis, concurrents ajoutés, site publié, notifications Apple reçues.
- **Toast à la fin d'une étape : shopify.dev** (« Step 1 completed! ») → « Étape terminée : … ».
- **Étape qu'on masque : shopify.dev** (« If your onboarding isn't essential, then make it dismissible ») et la carte
  « Remind me later » : « Masquer cette étape » sur une étape, qui sort du compte ; « Réafficher » en bas.
- **Mémorisé : shopify.dev** (« use local storage or a database entry ») : dans le navigateur, par app.
- **Disparaît quand tout est fait** (Shopify Home : après la configuration, la Home montre les métriques).
- **Une app sans données** (nouveau compte) : la carte de bienvenue de **Shopify Home 2026**
  (`ref/shopify-home-setup-cards-candu-2026.png`) : « Welcome to Shopify! Where do you want to start? » → « Bienvenue
  sur Appolyn ! Par où veux-tu commencer ? », puis des cartes titre + une ligne + bouton, qui reprennent les 3 choix de
  Superwall.

### 2.5 Liste des apps et changement d'app

- **Page : Superwall Projects** (`ref/superwall-org-02-projects.jpg`) : « Projects » / « Open a project to go to its
  dashboard. », champ « Search projects », [+ Create project], lignes icône / nom / chevron → « Mes apps » / « Ouvre une
  app pour aller à son tableau de bord. », « Chercher une app », [+ Ajouter une app].
- **Ligne enrichie : Superwall Overview d'organisation + AppTweak My Apps** (`ref/superwall-org-01-overview.jpg`,
  `ref/apptweak-my-apps-capture.png`) : icônes de plateforme (Superwall), note (AppTweak), avancement de la
  configuration (le guide de Shopify, « 5 sur 7 »), date d'ajout (Shopify Dev Dashboard « Last logged in »), ✓ sur
  l'app ouverte (Superwall), menu ⋮ (Shopify Dev Dashboard, AppTweak).
- **État vide : AppTweak** (`ref/apptweak-my-apps-capture.png`) : « Search for your apps or competitors » / « Find the
  apps you'd like to track and follow them for quick access. » [+ Add an app] → « Ajoute ta première app » / « Cherche-la
  sur l'App Store ou ajoute-la en développement : on remplit le reste. » [+ Ajouter une app] [Je n'ai pas encore d'app].
- **Changer d'app au clavier : Superwall** (« In the command palette, search for Create project ») et le sélecteur de
  Superwall (« Search projects and organizations », ✓ sur l'app courante) : la palette ⌘K liste les apps (« Ouvrir
  Vision ») et « Ajouter une app ». Le menu de la barre du haut n'est pas touché (fichier d'un autre agent).

### 2.6 « Je n'ai pas encore d'app » (`/app/apps/creer`)

- **Tête : Shopify**, état vide de shopify.dev (`ref/shopify-etat-vide-pattern.png`, « Add your first product » /
  une seule action principale, l'alternative en secondaire) et l'aide « Sourcing products » (`ref/shopify-aide-
  produits-sources.png`, « consider the following options: » : des options, pas des promesses).
- **Cartes : Shopify App Store** (`ref/shopify-appstore-cartes.png`) : icône carrée à gauche, nom, une ligne de faits,
  une phrase courte. On n'a ni note ni avis à montrer (inventer est interdit) : la ligne de note devient une ligne de
  faits vérifiés (« Swift natif · dès 20 $/mois »).
- **Étiquette de catégorie : annuaire des partenaires de RevenueCat** (`ref/revenuecat-partenaires.png`, catégorie
  « AI App Builder ») : filtre par technologie (Swift natif, React Native/Expo, Flutter).
- **Vue « Comparer » : tableau de Vibecode** (`ref/bonus-vibecode-liste-builders.png`, colonnes « Builder | What it is |
  iPhone and Android | Publishing | Price », « checked on December 9, 2026 ») : « Prix lus le 12 déc. 2026 », lien vers
  la page de prix de chaque outil.
- **Et ensuite : Superwall** (« Still in development […] add Superwall before you submit for review ») : « Quand elle
  est sur TestFlight, ajoute-la en développement : Appolyn prépare ta fiche, ton site et tes mots-clés avant la
  sortie. »
- **Aucun lien d'affiliation, aucun badge « Partenaire »** : liens officiels nus. Rork (20 %, rork.com, « Powered by
  Tolt ») et Bolt (parrainage 15 % plafonné à 50 $) ont des programmes : y adhérer est une décision de Benjamin.
- **Bloxks : non affiché** (décision à prendre par Benjamin, voir § 4).

Faits relevés le 12/12/2026 (sources : `ref/<outil>-prix.txt`, `ref/<outil>-accueil.txt`) :

| Outil | Techno | Publication App Store | Prix d'entrée | Gratuit | Affiliation publique |
|---|---|---|---|---|---|
| Rork (rork.com) | Swift/SwiftUI, Kotlin | build cloud vers App Store Connect et TestFlight | 20 $/mois | design seulement (35 crédits/mois) | oui, 20 % (affilates.rork.com) |
| Vibecode (vibecodeapp.com) | Swift/SwiftUI, Kotlin, web | build, envoi et soumission, dès Plus | 20 $/mois | 1re app gratuite | non (parrainage en crédits) |
| a0.dev | React Native / Expo | « One-click app publishing » | 20 $/mois | aucun | non trouvé |
| Bolt (bolt.new) | Expo / React Native | à la main via Expo EAS | 25 $/mois | oui (1M jetons/mois) | parrainage 15 %, plafonné à 50 $ |
| FlutterFlow | Flutter | « One-click store deployment » dès Basic | 39 $/mois | oui, sans publication | non (programme arrêté) |
| Bloxks (bloxks.app, Bloxks SAS, Paris) | « React » | fiche, captures, build et soumission | 25 €/mois | non (10 € de crédit offerts) | non (ambassadeurs sans argent) |

## 3. Ce qui est construit, et où

| Élément | Fichier | Copié de |
|---|---|---|
| Lecture App Store, ajout d'app, concurrents, mots-clés proposés, état du guide (une seule couche de données) | `lib/app-setup.ts` | voir § 2.2 à 2.4 |
| Parcours d'ajout (fenêtre et pleine page) | `components/apps/add-app-flow.tsx`, `components/dashboard/add-app-dialog.tsx` | Superwall, AppTweak, Appfigures, Astro |
| Questions d'accueil | `app/(onboarding)/bienvenue/page.tsx` | Shopify 2022 et 2026, Superwall, Linear |
| Guide de configuration | `components/home/setup-guide.tsx`, `lib/setup-steps.ts` | Shopify (shopify.dev, Winter '23), Superwall |
| Bienvenue sur l'Accueil sans app | `components/home/welcome-start.tsx` | Shopify Home 2026 |
| Mes apps | `app/(dashboard)/app/settings/apps/page.tsx`, `components/apps/app-icon.tsx` | Superwall Projects, AppTweak My Apps, Shopify Dev Dashboard |
| Changer d'app au clavier | `components/dashboard/command-palette.tsx` | Superwall |
| Crée ton app avec… | `app/(dashboard)/app/apps/creer/page.tsx`, `lib/app-builders.ts` | Shopify App Store, RevenueCat, Vibecode |

Aucune migration : tout tient dans les tables existantes (`apps.icon_url` et `apps.store_url` existaient sans être
remplies). L'état du guide (étapes masquées, guide masqué, réponses aux questions d'accueil) vit dans le navigateur,
comme le permet shopify.dev ; les réponses sont aussi gardées dans le profil du compte (métadonnées Supabase Auth)
pour suivre l'utilisateur d'un appareil à l'autre.

## 4. Décisions laissées à Benjamin

1. **Lister Bloxks ou non.** Pour : outil français, complet, payé en euros, et tu l'as cité. Contre : il fait déjà la
   fiche ASO, les captures et l'analytics, et sa page d'accueil cite un avis « Enfin le Shopify des applications
   mobiles » : on enverrait nos visiteurs chez un concurrent direct. Par défaut : non affiché (une ligne à changer dans
   `lib/app-builders.ts`, `listed: true`).
2. **Programmes d'affiliation** : Rork (20 %) et Bolt (15 %, 50 $ max) existent. S'inscrire est à toi ; aucun lien
   d'affiliation n'est en place.
3. **Logos des outils** : repris de leurs icônes publiques (`ref/logos/origine.txt`), sans autorisation de leur part
   (usage nominatif, comme l'annuaire de RevenueCat). À retirer si tu préfères des initiales.
