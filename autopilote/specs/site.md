# Appolyn, générateur de site d'app : comparatif élément par élément

Recherche du 11/12/2026. Rien n'a été modifié dans le code. Aucun compte n'a été créé et rien n'a été payé.

Toutes les captures sont dans `/private/tmp/claude-501/s/152035332825/scratchpad/references/site/`. Leurs noms sont cités tels quels plus bas. Chaque capture a un `.json` de même nom avec les balises relevées (title, description, og, apple-itunes-app, JSON-LD, H1/H2, temps de chargement).

## 0. Sources et limites

**Générateurs spécialisés ouverts pour de vrai**
- **Storestand** (storestand.app) : le concurrent le plus direct (« colle ton lien App Store »). J'ai vu sa page produit (`storestand-desktop-01..07`) et 3 sites clients (`ex-storestand-hearapy|rotatro|chartai-desktop-01..06`).
- **Storepage** (storepage.app) : page produit (`storepage-desktop-01..07`) et 2 sites clients (`ex-storepage-dotsign|keybench-desktop-01..06`).
- **AppLander.io** : page produit (`applander-io-desktop-01..07`) et 2 sites clients (`ex-applander-brezel|graderush-desktop-01..06`).
- **The Swift Kit AppLander** (theswiftk.it.com/applander) : page produit et **démo de l'éditeur en vrai** (`swiftkit-demo-desktop-01..06`, `swiftkit-editeur-01.jpg`, `swiftkit-editeur-theme-01..03`).
- **Siteify** (siteify.app) : `siteify-desktop-01..07`.
- **Carrd** : galerie de modèles et **éditeur ouvert sans compte** (`carrd-build-desktop-01..04`, `carrd-landing-01..04`, `carrd-editeur-01..03`, `carrd-editeur-a|b.jpg`).
- **Modèles Framer d'apps** : Habitline, Souma, Applio (`framer-*-desktop-01..07`).

**Introuvables ou hors sujet** (rien n'est inventé à leur place)
- Launchaco redirige maintenant vers le constructeur de Namecheap.
- « AppSite » : appsite.app est vide, appsite.io est à vendre, appsite.cc est une agence.
- Lando.ai est un domaine à vendre.
- AppLaunchpad ne fait que des captures App Store, pas de site. Il ne compte que pour la mise en scène des captures.

**Sites d'apps indépendantes**
- Opal, Structured, Things, Halide, Cal AI, Pushscroll, one sec et Brick (`indie-*-desktop-01..06`).

**Appolyn**
- Builder : capturé en local, connecté au compte du fondateur (`appolyn-builder-*`).
- Site public de Vision : capturé **en production**, https://appolyn.io/site/vision-sante-oculaire (`appolyn-site-vision-desktop-01..05`, `-mobile-01..07`). Le local répondait 500 pendant une reconstruction de `.next`, sans doute lancée par une autre session. La branche `autopilote` peut donc différer légèrement de ce qui est en ligne.
- Code lu : `app/site/[slug]/page.tsx`, `[page]/page.tsx`, `components/site/*`, `components/store-badges.tsx`, `lib/site-*.ts` et les 3 pages du dashboard.

**Ce que le site fait à la main** : visionbreak.app (`visionbreak-desktop-01..10`, `visionbreak-mobile-01..10`).

**Limites**
- Storestand, Storepage et AppLander demandent un compte pour ouvrir leur éditeur. Je les juge donc sur leur page produit et sur les sites de leurs clients.
- Les seuls éditeurs manipulés pour de vrai sont Swift Kit et Carrd.
- Les temps de chargement viennent d'un seul passage dans le Chrome du Mac. Ce sont des ordres de grandeur, pas une note Lighthouse.

---

## Verdict

- **La plomberie d'Appolyn est au niveau des spécialistes.** Il a les pages annexes, le domaine perso avec enregistrements DNS, les données structurées MobileApplication et FAQ, l'image de partage dynamique et la carte « prêt pour App Store Connect ».
- **Il perd sur ce que le visiteur voit.** Le héros n'a pas de vrai écran. Les captures ont un double cadre. Il y a un mur de texte brut, un badge en anglais sur une page en français, une preuve sociale à 1 avis et une FAQ absente.
- **Il n'a aucun aperçu en direct.** Swift Kit, Storestand, Carrd et Siteify en ont tous un.
- **visionbreak.app gagne parce qu'il est écrit et qu'il montre le produit**, pas parce qu'il a plus de fonctions. Une bonne partie de l'écart se comble avec les données qu'Appolyn a déjà : captures, liste numérotée de la description, texte promotionnel, prix, nom court, couleur de l'icône. Le reste (accroche, FAQ, offre d'essai) demande quelques champs que le builder doit rendre faciles.

---

# Partie A : le site public

## A1. Héros (et en-tête)

### Ce que font les références
- **visionbreak.app** (`visionbreak-desktop-01.jpg`, `visionbreak-mobile-01.jpg`)
  - En-tête : icône et **nom court** « Vision Break », nav (Comment ça marche, Niveaux, FAQ, Blog), bouton EN, pastille « Obtenir ».
  - Héros : pastille de positionnement « Bloqueur d'apps pour iPhone », H1 court de 2 lignes avec un mot surligné, sous-titre concret, **badge officiel en français « Télécharger dans l'App Store »**, ligne « 7 jours d'essai gratuit ».
  - À droite, un **vrai écran de l'app** animé en 4 temps (Tu scrolles / Ça bloque / Ta pause / Débloqué), avec une carte flottante « Apps débloquées ».
- **Pushscroll** (`indie-pushscroll-desktop-01.jpg`) : héros en 2 colonnes.
  - À gauche, de haut en bas : pastille « Trusted by 300K+ users » avec 3 avatars, H1 avec 2 mots en couleur, sous-titre de 2 lignes, badges Google Play et App Store.
  - À droite, **3 vrais écrans en éventail** : l'écran de blocage, l'exercice filmé et la liste.
- **Cal AI** (`indie-calai-desktop-01.jpg`) : même schéma.
  - À gauche : pastille « Loved by 5M users with 4.9 rating » et avatars, H1 de 3 lignes, un paragraphe de 2 lignes, 2 badges.
  - À droite : 2 vrais écrans avec étiquettes flottantes et une flèche dessinée.
  - Les badges sont aussi dans l'en-tête.
- **one sec** (`indie-onesec-desktop-01.jpg`), en français : H1 « Réduis ton temps d'écran de moitié », sous-titre d'une ligne, 2 boutons, un téléphone incliné et une illustration.
- **Storestand**, exemple client (`ex-storestand-hearapy-desktop-01.jpg`) : le héros met **la 1re capture App Store** dans un cadre de téléphone, sur un fond tiré de la couleur de l'icône.
- **Storestand**, sélecteur (`storestand-desktop-05.jpg`) : 8 mises en page de héros au choix.
  - Les 8 : Split, Bento, Reversed, Showcase (3 captures devant), Spotlight (l'icône en vedette), Centered, Floating, Minimal.
  - Leur promesse : « Switch with one click, your content stays put ».
- **Things** (`indie-things-desktop-01.jpg`) et **Halide** (`indie-halide-desktop-01.jpg`) : héros centrés, grande icône ou logo, une phrase, un vrai visuel produit juste en dessous.

### Gagnant
Le **split** de Pushscroll, Cal AI et visionbreak.
- À gauche : une pastille, un H1 de 8 mots au plus, un sous-titre de 2 lignes au plus, le badge dans la langue de la page, la ligne d'offre et la note si elle est crédible.
- À droite : 1 à 3 **vrais écrans**.
- Les mises en page de rechange suivent Storestand.

### Spec à reproduire (données Appolyn et saisie du dev)
1. **Nom court dans l'en-tête**
   - Prendre le `trackName` coupé au premier « : », « - » ou « | » (« Vision Break : bloque tes apps » donne « Vision Break »).
   - Le dev peut le corriger dans un champ.
   - La page calcule déjà un `shortName` (ligne 604 de page.tsx), mais l'en-tête ne s'en sert pas.
2. **H1**, par ordre de priorité. Jamais coupé par « … ».
   1. Le champ « Accroche » du dev.
   2. Le **sous-titre App Store**, 30 caractères (`appInfoLocalizations` d'App Store Connect, qu'Appolyn lit déjà par `asc-proxy` pour sa page Localisation).
   3. La 1re phrase du **texte promotionnel**, 170 caractères (`appStoreVersionLocalizations.promotionalText`, même source).
   4. La 1re phrase de la description si elle fait 70 caractères au plus.
   - Option : un mot surligné choisi par le dev, comme visionbreak, ou un mot en couleur, comme Pushscroll.
3. **Sous-titre** : le texte promotionnel ou la phrase suivante, 160 caractères au plus, **coupé à la fin d'une phrase**. Jamais de « … ».
4. **Visuel : la 1re capture iPhone.**
   - Si les captures sont des captures marketing, c'est-à-dire qu'elles ont déjà un cadre et un texte (cas de Vision), elles s'affichent **telles quelles**, coins arrondis de 24 à 32 px et ombre, **sans PhoneFrame**.
   - Si elles sont brutes, elles vont dans un PhoneFrame avec l'encoche.
   - Un interrupteur du builder (« Mes captures ont déjà un cadre ») tranche entre les deux.
   - Mise en page « Vitrine » : les 3 premières captures en éventail (Pushscroll, Showcase de Storestand).
   - La vidéo d'aperçu App Store (`appPreviewSets` dans App Store Connect) peut remplacer l'image si elle existe. visionbreak a 3 vidéos, Opal et Things ont une vidéo de présentation.
5. **Badge**
   - Badge officiel **dans la langue de la page** : « Télécharger dans l'App Store » en français. Apple fournit les badges traduits, et visionbreak utilise le français.
   - Le Google Play reste conditionnel, comme aujourd'hui.
6. **Ligne d'offre sous le badge**
   - Le prix vient de `formattedPrice` (« Gratuit »), plus « Achats intégrés » si l'app en a.
   - Champ libre du dev pour l'essai : « 7 jours d'essai gratuit », comme visionbreak.
7. **Pastille**
   - Le champ « Positionnement » du dev (« Bloqueur d'apps pour iPhone »).
   - À défaut : la catégorie suivie de « pour iPhone ».
8. **Note dans le héros** : seulement au-dessus d'un seuil de notes à fixer, voir A2.
9. **Mises en page** : Split (par défaut), Split inversé, Centré, Vitrine 3 écrans, Icône en vedette. Le contenu ne bouge pas d'une mise en page à l'autre.

### Écart Appolyn aujourd'hui (`appolyn-site-vision-desktop-01.jpg`, `-mobile-01.jpg`)
- Le visuel est un **cadre d'iPhone vide** avec l'icône et le nom. Le code l'interdit volontairement : « JAMAIS une capture recyclée » (page.tsx, lignes 388 à 391 et 436). Cette règle va contre toutes les références vues.
- L'en-tête affiche le **nom long**, coupé sur mobile (« Vision Break : bloque t… »).
- Le badge est **en anglais**, « Download on the App Store », codé en dur dans `components/store-badges.tsx`, sur une page `lang="fr"`.
- Le sous-titre est coupé au milieu par « Vision Break… ».
- La pastille dit « PRODUCTIVITÉ », c'est-à-dire la catégorie brute.
- Ni le prix ni l'essai ne sont affichés.
- L'accent est violet (#7c3aed) alors que l'icône est bleue.
- Le héros affiche « ★★★★★ 5.0 · 1 avis ».

### Pourquoi visionbreak.app est mieux, point par point
1. On voit l'app tout de suite (un vrai écran animé). Chez Appolyn, on voit un téléphone vide.
2. Le H1 est une promesse en 2 temps (« Ton scroll se bloque. Tes yeux le débloquent. »). Celui d'Appolyn est la 1re phrase de la description.
3. Le sous-titre est entier. Celui d'Appolyn finit par « … ».
4. Son badge est en français. Celui d'Appolyn est en anglais.
5. Il affiche l'essai gratuit (« 7 jours d'essai gratuit »). Appolyn ne dit rien du prix.
6. Le nom court tient sur mobile. Le nom long d'Appolyn est coupé.
7. Les couleurs sont celles de l'icône. Appolyn met un violet qui n'est pas celui de la marque.
8. Il ne met pas en avant une preuve qui dessert (« 1 avis »).

---

## A2. Preuve sociale (note, avis, récompenses, presse)

### Ce que font les références
- **Structured** (`indie-structured-desktop-02..04`)
  - Rangée de chiffres : « 15M+ downloads, 500K+ pro users, 30+ languages, 400K+ 5-star reviews ».
  - Témoignages en frise : citation, **source affichée** (« App Store ★★★★★ » ou « Instagram ») et bouton « show more ».
- **Cal AI**
  - Pastille de note dans le héros.
  - Cartes photo de créateurs (nom et citation, `indie-calai-desktop-02..03`).
  - Un H2 « Over 100k 5-star ratings ».
- **one sec** (`indie-onesec-desktop-02..03`)
  - Chiffres avec **renvois numérotés vers les études** ([1], [2], [3]).
  - Bloc « Approuvé par la science » (Max Planck, Heidelberg).
  - Grande citation d'un créateur avec photo, nom, rôle et « Regarder la vidéo ».
- **Opal** : laurier Apple Design Award et « 4.8, 200K+ ratings ».
- **Things** (`indie-things-desktop-01.jpg`) : laurier « App Store Awards 2026 Winner » sous le héros.
- **Brick** (`indie-brick-desktop-01.jpg`) : bandeau de logos de presse qui défile (WSJ, FT, Vogue, New Yorker, TechCrunch…).
- **Storestand** : il transforme les avis App Store à 4 et 5 étoiles en témoignages. Son exemple hearapy affiche quand même « 5.0 / 5 · 1 ratings ».
- **Storepage** : section « Loved by users ».
- **Swift Kit** : notes des deux stores et avis datés.

### Gagnant
- **Structured pour les avis** : citation, source, étoiles et « voir plus ».
- **Things et Opal pour les récompenses**, **Brick pour la presse**, **one sec pour les chiffres sourcés**.
- Règle commune aux indépendants : la note n'est mise en avant que quand elle est massive (200K, 5M, 300K). visionbreak, qui n'a pas de volume, n'en affiche aucune.

### Spec à reproduire
1. **Seuil de la note**
   - La note et le nombre de notes (héros, bande de chiffres, bandeau final) ne s'affichent qu'au-dessus d'un seuil, par exemple 4,5 et au moins 50 notes. Le seuil reste à fixer.
   - Sous le seuil, on n'affiche rien, comme visionbreak. L'actuel `heroRating` masquable devient automatique.
2. **Avis**
   - Source : le flux RSS des avis, déjà lu. Il faut balayer tous les pays où l'app est vendue, pas seulement le premier qui répond.
   - On garde les avis à 4 ou 5 étoiles qui font entre 40 et 280 caractères, ceux dans la langue de la page en premier.
   - Chaque carte montre le titre, le texte, le pseudo, les étoiles, le pays et la date.
   - 3 cartes, puis « Voir plus ». La section disparaît s'il y a moins de 3 avis valables.
   - Le dev peut épingler ou masquer un avis.
3. **Champs du dev** (tous facultatifs, rien n'est affiché s'ils sont vides)
   - Récompenses (« App du jour », Apple Design Award…), en laurier.
   - Citations presse : logo, phrase, lien.
   - Créateurs : photo, nom, rôle, citation et lien vidéo.
   - Chiffres, **avec une source obligatoire**, comme one sec.
4. **Libellés**
   - `userRatingCount` compte des **notes**, pas des avis : écrire « notes ».
   - Accorder le pluriel (« 1 note », « 2 notes »).

### Écart Appolyn (`appolyn-site-vision-desktop-01..02`, `-05`)
- Le héros affiche « 5.0 · 1 avis » et la bande de chiffres « ★ 5.0 / 1 / 33 ».
- Le bandeau final dit « Noté 5.0 sur 5 par 1 utilisateurs » : pluriel faux (page.tsx, ligne 697).
- Aucun bloc récompense, presse ou créateur.
- La section des avis dépend d'un seul pays.

### Pourquoi visionbreak.app est mieux
1. Il n'affiche pas une preuve faible qui fait « app vide ».
2. Il remplace la preuve chiffrée par une **preuve produit** : vrais écrans, démo à essayer sur la page (« Lancer la pause »), étapes avec photos.
3. Ses phrases de confiance sont honnêtes : « Pas un dispositif médical » est dans la FAQ et dans le pied de page.

---

## A3. Sections de fonctionnalités et « Comment ça marche »

### Ce que font les références
- **visionbreak.app** (`visionbreak-desktop-02..07`)
  - Phrase choc (« Le scroll n'a pas de fin. Vision Break en met une. »).
  - **3 étapes numérotées** (01 Tu scrolles, 02, 03), chacune avec une vraie photo ou un vrai écran (`visionbreak-mobile-03.jpg`).
  - 2 cartes visuelles « Une pause. Deux effets. ».
  - Onglets « Choisis ton niveau » (Rappel / Engagé / Hardcore), chacun avec son écran.
  - Section sombre « Pourquoi tes yeux » avec 3 faits numérotés.
- **Pushscroll** (`indie-pushscroll-desktop-02..04`)
  - Grande phrase de problème centrée.
  - Puis des **rangées alternées** : un vrai écran d'un côté ; de l'autre, une pastille thème (« Exercise Detection », « Journey Mode »), un H3 en 2 tons, un paragraphe de 2 lignes et un bouton (« Try It Now »).
- **AppLander, exemple Brezel** (`ex-applander-brezel-desktop-02..05`)
  - Grille de tuiles : icône emoji, titre, description.
  - Puis des **rangées alternées** : capture, titre, paragraphe et liste à puces cochées.
  - Puis « How Brezel works ».
- **Brick** (`indie-brick-desktop-02.jpg`) : « How it works », une phrase, des onglets par produit et 3 cartes photo.
- **Habitline sur Framer** (`framer-habitline-desktop-02..05`) : cartes bento, chacune avec un titre, une ligne et une vraie maquette d'interface.
- **Structured** : carrousel de fonctions, chacune avec une capture, un titre, une description et « learn more ».
- **Storestand, exemple hearapy** (`ex-storestand-hearapy-desktop-02`) : cartes texte avec des titres coupés et un titre qui répète la description. C'est le plus faible des spécialistes.
- **Storepage, exemple dotsign** (`ex-storepage-dotsign-desktop-03`) : cartes avec un titre et une description, sans icône décorative.

### Gagnant
- Les **rangées alternées « fonction et vrai écran »** de Pushscroll et Brezel.
- Précédées d'un **« Comment ça marche » en 3 étapes numérotées**, comme visionbreak et Brick.
- Aucune icône générique.

### Spec à reproduire
1. **Lire la structure de la description App Store**
   - Une ligne en MAJUSCULES (« COMMENT ÇA MARCHE », « TA VIE PRIVÉE », « HONNÊTE PAR PRINCIPE ») devient le **titre d'une section**.
   - Une liste « 1. 2. 3. » devient des **étapes numérotées** (01, 02, 03). La description de Vision en contient une, donc ça marche sans saisie.
   - Les puces « • », « - » ou « ✓ » deviennent une **liste cochée**, 3 au plus par rangée.
2. **Rangées alternées**, jusqu'à 4
   - Une rangée = une pastille facultative, un H3 de 6 mots au plus, un paragraphe de 2 lignes au plus, au plus 3 puces, et la **capture n°i** de l'autre côté (gauche, droite, en alternance).
   - Les captures marketing restent sans cadre.
3. **Étapes**
   - 3 cartes numérotées, chacune avec une capture.
   - Le dev peut remplacer la capture par une photo, comme visionbreak.
4. **Plus d'icônes décoratives**
   - S'il n'y a pas de visuel, un numéro ou rien du tout.
   - Ni Storepage, ni Structured, ni visionbreak ne mettent d'icône générique.
5. **Plus de mur « À propos »**
   - Le texte qui ne rentre dans aucune section est mis sous « Lire la description complète », replié, comme le « … more » de Storepage dotsign.
6. **Builder** : pour chaque rangée, le dev peut éditer le titre et le texte, choisir la capture, réordonner les rangées et en masquer.

### Écart Appolyn (`appolyn-site-vision-desktop-03.jpg`)
- **6 cartes d'une ligne** avec des icônes génériques (coche, éclair, étoile, bouclier, plus) qui n'ont aucun rapport avec le texte. Par exemple, un « + » pour « Ton Confort visuel ».
- Section **« À propos » en texte brut** : « COMMENT ÇA MARCHE 1. Tu choisis… 2. Limite atteinte… 3. … » en un seul bloc, majuscules comprises.
- Les captures ne servent qu'à la galerie, et c'est un choix du code.

### Pourquoi visionbreak.app est mieux
1. On comprend le mécanisme en 3 temps avec des images, au lieu d'un paragraphe à lire.
2. Chaque argument a son visuel. Chez Appolyn, ce sont des icônes décoratives.
3. Les niveaux sont dans des onglets avec écran, au lieu de 3 cartes texte.
4. Aucun texte brut avec des titres en majuscules collés au milieu.

---

## A4. Galerie de captures

### Ce que font les références
- **visionbreak.app** (`visionbreak-desktop-07..08`) : « Les vrais écrans. »
  - Carrousel **bord à bord** avec flèches.
  - Les captures marketing sont montrées **sans cadre supplémentaire**, coins arrondis.
- **Swift Kit**, démo : carrousel « See it in action ».
- **Brezel** : carrousel « Take a look inside ».
- **Storepage, dotsign** : rangée de captures **sans cadre**.
- **Storestand, hearapy** : grille fixe « Screenshots from… ».

### Gagnant
Carrousel bord à bord sans double cadre, avec flèches sur ordinateur et glissement sur mobile (visionbreak, Swift Kit, Brezel).

### Spec à reproduire
- Cartes de 280 px de large sur ordinateur et de 75 % de l'écran sur mobile, avec **calage** (scroll-snap) et la carte suivante qui dépasse un peu.
- Flèches précédent et suivant à partir de 768 px.
- Pas de fond gris derrière.
- Cadre de téléphone **seulement** si les captures sont brutes (même interrupteur qu'en A1).
- Toutes les captures iPhone (jusqu'à 10), en chargement différé sauf les 2 premières.
- Titre éditable. Par défaut : « Les vrais écrans de <nom court> ».

### Écart Appolyn (`appolyn-site-vision-desktop-02.jpg`)
- **Double cadre** : les captures marketing, qui ont déjà leur téléphone, sont remises dans un PhoneFrame noir.
- Le défilement est **coupé à droite**, sur un bloc de fond gris.
- Pas de flèches.
- Le titre « Un aperçu de Vision Break » utilise le nom long.

### Pourquoi visionbreak.app est mieux
1. Il n'y a qu'un cadre, donc l'écran est lisible.
2. Le carrousel va jusqu'au bord, sans coupure grise.
3. Il y a des flèches.
4. Le titre est assumé (« Les vrais écrans. »).

---

## A5. FAQ

### Ce que font les références
- **visionbreak.app** (`visionbreak-desktop-08..09`) : 2 colonnes.
  - À gauche : « Tes questions. » et « Une autre question ? Écris-nous à <email> ».
  - À droite : accordéon d'au moins 7 questions : prix, caméra, apps bloquables, tricher, quel téléphone, dispositif médical, données.
  - Données structurées FAQPage.
- **Pushscroll** et **Brezel** : FAQ et données structurées FAQPage.
- **Cal AI** et **Structured** : « Frequently asked questions ». Cal AI met « Manage Subscription » dans sa nav.
- **Siteify** : FAQ dans sa nav.

### Gagnant
visionbreak : 2 colonnes, l'email visible et des questions concrètes sur l'argent, la vie privée et la compatibilité.

### Spec à reproduire
1. **6 questions préremplies** à partir des données. Chaque réponse est marquée « à valider ». Le dev valide en un clic, et **une question validée s'affiche**. Les réponses :
   - « Combien ça coûte ? » : `formattedPrice`, « Achats intégrés » si l'app en a, et l'essai saisi en A1.
   - « Sur quel iPhone ça marche ? » : `minimumOsVersion` et appareils pris en charge (lookup iTunes).
   - « En quelles langues ? » : `languageCodesISO2A`, sans doublons.
   - « Comment résilier ? » : lien Apple de gestion des abonnements. Cal AI a un lien « Manage Subscription ».
   - « Que faites-vous de mes données ? » : tiré du questionnaire de confidentialité (A6).
   - « Comment vous contacter ? » : email de support.
2. **Ajout libre** de questions et ordre au glisser.
3. **Mise en page** : 2 colonnes sur ordinateur (titre et email à gauche, accordéon à droite), une colonne sur mobile. Données structurées FAQPage, comme aujourd'hui.

### Écart Appolyn
- **Aucune FAQ sur le site de Vision.** Elle ne s'affiche que si le dev a remplacé le texte d'exemple (test de `isBoilerplate`), et le champ est prérempli par « Décris ici… ».
- Le pied de page pointe pourtant vers « FAQ ».

### Pourquoi visionbreak.app est mieux
1. Il répond aux objections d'achat (prix, caméra, triche, données) sans qu'on quitte la page.
2. L'email est visible à côté.
3. Google peut afficher les questions (FAQPage).

---

## A6. Pied de page et pages légales

### Ce que font les références
- **visionbreak.app** (`visionbreak-desktop-10`)
  - 3 colonnes : L'app / Lire / Légal.
  - Icônes des réseaux.
  - Mention « pas un dispositif médical ».
  - **Mention des marques Apple** (App Store, Apple).
- **Storestand**
  - Confidentialité et conditions **générées à partir d'un questionnaire**.
  - **Formulaire de contact**.
  - **app-ads.txt** et **llms.txt** à la racine, plan du site.
  - Pied de page « Home / Privacy / Terms / Contact » avec « Built with Storestand ».
- **Storepage** (`storepage-desktop-03..05`)
  - Faux mail de refus App Review pour accrocher.
  - **Générateur de confidentialité à cases** avec aperçu en direct : comptes utilisateurs, analytics, infos de l'appareil, partage à des tiers, RGPD, CCPA, COPPA.
  - app-ads.txt hébergé.
- **AppLander** (`applander-io-desktop-01..03`) : « App rejected? Fix your privacy policy & support URL ». Il héberge les pages produit, confidentialité, support, conditions et **suppression de compte**, plus un blog et une doc.
- **Cal AI** : nav avec FAQ, Blog, Press, Manage Subscription et Login.

### Gagnant
- Le **questionnaire** de Storepage et Storestand pour les pages légales.
- La **page de suppression de compte** d'AppLander.
- Le **pied de page en 3 colonnes** de visionbreak.

### Spec à reproduire
1. **Pied de page en 3 colonnes**
   - App : Fonctionnalités, FAQ, Kit presse, Nouveautés.
   - Aide : Contact, Gérer mon abonnement, Supprimer mon compte.
   - Légal : Confidentialité, Conditions, Mentions légales.
   - En plus : les réseaux saisis par le dev, la mention des marques Apple, puis « © année vendeur ». « Site créé avec Appolyn » reste en offre gratuite, comme Storestand.
2. **Confidentialité** : questionnaire à cases (celles de Storepage) qui produit le texte, avec aperçu en direct. Le texte libre reste possible.
3. **Conditions** : choix entre le contrat de licence standard d'Apple (lien) et un texte généré.
4. **Support** : formulaire de contact envoyé à l'email du dev, plus l'email affiché.
5. **Suppression de compte** : page dédiée qui suit les étapes saisies par le dev. Seulement si l'app a des comptes, d'après la case du questionnaire.
6. **Fichiers à la racine du domaine** : `app-ads.txt` (contenu collé par le dev), `llms.txt` (généré à partir du contenu) et `sitemap.xml`.

### Écart Appolyn
- Les pages FAQ, Comment ça marche, Contact, Confidentialité et Conditions sont des **zones de texte libres** préremplies par « Décris ici… ». Il n'y a aucun générateur.
- Pas de page de suppression de compte, pas d'app-ads.txt, pas de llms.txt.
- Pas de mention des marques Apple ni de réseaux.
- Le pied de page affiche une liste de langues.

### Pourquoi visionbreak.app est mieux
1. Le pied de page est rangé par intention : l'app, lire, le légal.
2. Il a la mention des marques Apple et l'avertissement santé.
3. Il a ses réseaux et un blog.

---

## A7. SEO, partage, bannière Safari

### Relevé des balises (fichiers `.json` des captures)

| Site | apple-itunes-app | apple-touch-icon | hreflang | JSON-LD |
|---|---|---|---|---|
| visionbreak.app | oui | oui | fr, en, x-default | MobileApplication, WebSite, FAQPage |
| Opal | oui | oui | 2 | Organization, WebSite, MobileApplication |
| Structured | oui | oui | non | Organization, WebSite, MobileApplication |
| Pushscroll | non | oui | non | MobileApplication, FAQPage |
| Brezel (AppLander) | non | oui | non | SoftwareApplication, FAQPage |
| hearapy (Storestand) | non | oui | non | SoftwareApplication |
| dotsign (Storepage) | non | oui | non | SoftwareApplication |
| **Appolyn (Vision)** | **non** | **non** | **non** | MobileApplication seul |

**Titres comparés**
- visionbreak : « Vision Break : bloque tes apps, repose tes yeux | iPhone ».
- Appolyn : « Vision Break : bloque tes apps », c'est-à-dire le nom seul.

**Descriptions comparées**
- visionbreak : une phrase de bénéfice qui cite TikTok, Instagram, YouTube et l'essai de 7 jours.
- Appolyn : l'accroche et la suite de la description, coupée par « … ».

### Gagnant
Les balises de visionbreak, complétées par Organization comme chez Opal et Structured.

### Spec à reproduire
- `<meta name="apple-itunes-app" content="app-id=<asc_app_id>">`. Safari sur iPhone affiche alors la bannière native « Obtenir/Ouvrir ».
- `apple-touch-icon` de 180 px, tiré de l'artwork.
- **Title** : « <nom court> : <sous-titre App Store> | iPhone », 60 caractères au plus.
- **Description** : texte promotionnel ou champ du dev, 155 caractères au plus, **qui finit sur une phrase complète**. Il cite l'offre s'il y en a une.
- `og:title` et `og:description` distincts du title. `og:locale` réglé. L'image dynamique actuelle est conservée.
- JSON-LD en graphe :
  - MobileApplication : operatingSystem iOS, applicationCategory, offers et prix, `aggregateRating` **seulement au-dessus du seuil d'A2**.
  - WebSite.
  - Organization : vendeur et réseaux.
  - FAQPage.
- `hreflang` dès qu'il y a plusieurs langues (B6).
- Le sitemap couvre l'accueil, les pages annexes et le kit presse de chaque site publié.

### Écart Appolyn
- Ni bannière Safari, ni apple-touch-icon, ni hreflang.
- Le title est le nom seul. La meta description est coupée.
- Le JSON-LD n'a qu'un nœud.

### Pourquoi visionbreak.app est mieux
1. Sur iPhone, la bannière Safari donne un téléchargement en un tap.
2. Son titre contient le bénéfice et « iPhone ».
3. Sa description est une vraie phrase de vente.
4. Il déclare ses 2 langues.
5. Sa FAQ est lisible par Google.

---

## A8. Vitesse

Mesures locales en un seul passage, avec le réseau du Mac (DOM prêt / chargement complet) :

| Site | DOM prêt | Chargement complet |
|---|---|---|
| visionbreak.app (ordinateur) | 467 ms | 4,3 s |
| visionbreak.app (mobile) | 397 ms | 4,4 s |
| Appolyn Vision (ordinateur) | 647 ms | 4,9 s |
| Appolyn Vision (mobile) | 536 ms | 4,5 s |
| Pushscroll | 451 ms | 4,3 s |
| Storepage dotsign | 486 ms | 6,6 s |
| Structured | 1 028 ms | 6,1 s |
| one sec | 1 059 ms | 5,9 s |
| Storestand hearapy | 1 480 ms | 8,6 s |
| Brezel | 4 100 ms | non mesuré |

**Verdict** : Appolyn est dans le même ordre de grandeur que visionbreak et Pushscroll, et plus rapide que Storestand. La vitesse n'est pas le problème.

**Spec**
- Le jour où la 1re capture entre dans le héros, elle devient l'élément principal à charger. Il faudra :
  - `priority` et `fetchpriority="high"` sur cette capture ;
  - une taille fixée (pas de saut de mise en page) ;
  - le format AVIF ou WebP par `next/image` ;
  - le chargement différé de la galerie.
- Garder `revalidate=60`.

---

## A9. Mobile

### Ce que font les références
- **visionbreak.app** (`visionbreak-mobile-01..10`)
  - En-tête : icône, nom court, EN et pastille « Obtenir ».
  - **Barre collante en bas d'écran** (`visionbreak-mobile-03.jpg`) : icône, « Vision Break », « 7 jours d'essai gratuit » et bouton « Obtenir ». Elle reste visible pendant tout le défilement.
  - Les étapes s'empilent en cartes avec une photo.
- **Cal AI** et **Pushscroll** : badges toujours présents dans l'en-tête.
- **Safari iOS** : la bannière `apple-itunes-app` (A7) s'ajoute en haut.

### Spec à reproduire
1. **En-tête mobile** : icône, **nom court**, bouton compact « Obtenir » (texte, pas le badge anglais).
2. **Barre collante en bas** : icône, nom court, ligne d'offre et « Obtenir ».
   - Elle apparaît dès que le badge du héros sort de l'écran.
   - Elle se masque quand le bandeau final est visible.
   - Hauteur de 64 px, avec la marge de sécurité de l'iPhone (`env(safe-area-inset-bottom)`).
3. **Ordre du héros sur mobile** : pastille, H1, sous-titre de 3 lignes au plus, badge, ligne d'offre, puis la capture limitée à 60 % de la hauteur d'écran.
4. Les rangées de fonctions s'empilent, image sous le texte. La galerie se fait glisser.

### Écart Appolyn (`appolyn-site-vision-mobile-01..07`)
- Le nom est **coupé** dans l'en-tête, à côté d'un gros badge anglais.
- Le héros fait 5 lignes de texte centré qui se terminent par « … ».
- Le **cadre vide occupe un écran entier**.
- Les cartes de fonctions sont hautes, avec des icônes décoratives.
- Il n'y a pas de barre d'achat collante. Une fois passé le héros, il faut remonter pour télécharger.

### Pourquoi visionbreak.app est mieux
1. Le bouton « Obtenir » est toujours à portée de pouce (barre collante).
2. Le nom n'est pas coupé.
3. On ne tombe jamais sur un écran vide.
4. Les étapes se lisent en cartes illustrées.

---

# Partie B : le builder

## B1. Choix du modèle (mise en page, thème, couleurs)

### Ce que font les références
- **Storestand** (`storestand-desktop-05.jpg`) : 8 héros présentés en vignettes. On change d'un clic, le contenu reste. Les **couleurs de marque sont lues sur l'icône**.
- **Carrd** (`carrd-build-desktop-01..04`, `carrd-landing-01..04`)
  - « Choose a Starting Point » : onglets All / Profile / **Landing** / Form / Portfolio, et une page vierge.
  - Chaque modèle a **Select** et **Demo**.
  - Les modèles payants portent un badge PREMIUM.
- **Swift Kit** (`swiftkit-editeur-theme-01..03`)
  - Thèmes Apple Dark, Apple Light, Minimal, Vibrant.
  - Couleurs personnalisées : Primary, Background, Surface, Text, Text secondary, Border.
  - Onglet Effects.
- **Framer** : catégorie « Apps » de la boutique, chaque modèle avec un aperçu en ligne (Habitline, Souma, Applio).

### Gagnant
- **Storestand pour la mise en page** : vignettes et changement d'un clic sans perdre le contenu.
- Plus **la couleur tirée de l'icône** (Storestand) et des **thèmes préréglés** (Swift Kit).

### Spec à reproduire
1. **Grille de 5 vignettes de héros** (A1) dessinées **avec le contenu du dev** : son icône, ses captures, son texte. Un clic applique, rien n'est perdu.
2. **Thème** : Clair (par défaut) ou Sombre. Pushscroll, Opal, Halide et one sec sont sombres ; visionbreak, Cal AI et Things sont clairs.
3. **Accent automatique**
   - Couleur dominante saturée de l'icône 512 px, sans le quasi-blanc ni le quasi-noir.
   - Assombrie si le contraste sur blanc est inférieur à 4,5:1.
   - Pastilles de réglage manuel en dessous, comme aujourd'hui.
4. Pas de galerie de 50 modèles. Les sites d'apps indépendantes se ressemblent tous (split, écrans, étapes, FAQ). La variété utile, c'est la mise en page du héros et le thème.

### Écart Appolyn (`appolyn-builder-settings-desktop-02..03`)
- 2 mises en page (Split, Centré) en mini-schéma abstrait, pas avec le contenu réel.
- Un seul thème clair.
- 7 pastilles d'accent, avec un indigo #4f46e5 par défaut qui **ignore la couleur de l'icône** : le site de Vision est violet, son icône est bleue.

---

## B2. Édition des textes

### Ce que font les références
- **Swift Kit** (`swiftkit-editeur-01.jpg`) : panneau latéral « Editor LIVE » à onglets.
  - Onglets : Content, Theme, Images, Features, Reviews, Social, Setup, Effects.
  - L'onglet Content contient : nom, tagline, **headline (avec retours à la ligne pour l'emphase)**, sous-titre, URL App Store, URL Play.
  - Le panneau s'ouvre avec un bouton crayon flottant.
- **Carrd** (`carrd-editeur-a.jpg`, `carrd-editeur-b.jpg`)
  - **Clic sur un élément de la page** : il s'entoure et un panneau s'ouvre (contenu / style / animation / réglages, aide au format Markdown).
  - Barre en haut : Ajouter, Annuler, Rétablir, Aperçu, Vue mobile, Publier.
- **Storestand** : « live editor », on réordonne les sections, on édite le texte et les couleurs, l'aperçu est immédiat.
- **Siteify** (`siteify-desktop-02.jpg`, 4e carte) : éditeur en liste de sections (Hero, Highlights), chacune avec **Edit**.

### Gagnant
Le **panneau par sections** de Swift Kit et Siteify, avec le **clic dans l'aperçu** de Carrd pour aller au bon champ.

### Spec à reproduire
1. **Panneau gauche** : la liste des sections dans l'ordre de la page (En-tête, Héros, Étapes, Fonctions, Galerie, Avis, FAQ, Bandeau final, Pied de page).
   - On les réordonne au glisser.
   - Un œil permet de masquer une section.
   - Un clic ouvre les champs de la section.
2. **Chaque champ** est prérempli depuis l'App Store et porte l'étiquette « Depuis l'App Store ».
   - Un bouton « Revenir à l'App Store » remet la valeur d'origine.
   - Un compteur de caractères affiche la limite (H1 de 60, sous-titre de 160).
3. **Clic dans l'aperçu** sur un texte : le panneau ouvre le champ correspondant.
4. Les pages annexes (Confidentialité, Conditions…) deviennent des sections du même panneau, avec leur générateur (A6). Il n'y a plus de zones de texte préremplies par « Décris ici… ».

### Écart Appolyn (`appolyn-builder-settings-desktop-01..04`, `appolyn-builder-pages-desktop-01..03`)
- Réglages : **un long formulaire** de bas en haut (textes, images, 10 interrupteurs, sections libres, mise en page, accent, domaine).
- Pages : un **2e onglet séparé**, avec des zones de texte préremplies par du texte d'exemple qui, laissé tel quel, **masque la FAQ**.
- On ne peut ni réordonner les sections standard (seules les sections libres montent et descendent), ni éditer une carte de fonction, ni choisir quelle capture va où.

---

## B3. Aperçu

### Ce que font les références
- **Swift Kit** : l'aperçu se met à jour **à chaque frappe**, juste à côté du panneau.
- **Storestand** : « instant preview ».
- **Storepage** : aperçu en direct même pour la confidentialité.
- **Carrd** : la page éditée *est* l'aperçu, avec un bouton « Switch View » pour la vue mobile.

### Gagnant
Swift Kit et Carrd : écran partagé, aperçu en direct, bascule ordinateur / mobile.

### Spec à reproduire
- **Écran partagé** : panneau de 360 px à gauche, aperçu à droite.
- **Bascule Ordinateur / Mobile (390 px)**.
- Mise à jour sans enregistrer. Les composants du site public sont déjà « présentationnels purs, utilisables côté serveur ET client » d'après le commentaire de `store-badges.tsx` : le même rendu peut servir dans le dashboard.
- L'aperçu montre le **brouillon** (B4).

### Écart Appolyn
- **Aucun aperçu.** Il faut enregistrer, ouvrir le site public dans un autre onglet et attendre la revalidation, jusqu'à 60 s.

---

## B4. Publication

### Ce que font les références
- **Siteify** (`siteify-desktop-02.jpg`) : bandeau « You have unpublished changes » avec **Review** et **Discard**, et bouton **Publish**.
- **Carrd** : Publier en haut à droite.
- **Storestand** : sous-domaine gratuit et SSL dès le départ. **Fenêtre « What's New » à chaque version**, et import des apps pas encore sorties par App Store Connect.
- **AppLander** : vend le fait de passer App Review (URL de confidentialité et de support prêtes).

### Gagnant
Le brouillon et « Publier » de Siteify, plus la synchro par version de Storestand. La **carte « prêt pour App Store Connect »** d'Appolyn est déjà au niveau d'AppLander, on la garde.

### Spec à reproduire
1. **Brouillon et version en ligne.**
   - Bandeau « N modifications non publiées », avec **Publier** et **Annuler les modifications**.
   - Le bouton Enregistrer actuel, qui met en ligne directement, disparaît.
2. **Synchro automatique par version.**
   - Quand le lookup iTunes donne un nouveau `version` ou `currentVersionReleaseDate`, la synchro met à jour les captures, la note et le prix sans toucher aux textes du dev.
   - Elle ajoute une section ou une fenêtre « Nouveautés » avec `releaseNotes`. Appolyn lit déjà ce champ dans `app/api/itunes/route.ts`.
3. Le bouton « Rafraîchir » manuel reste pour forcer.

### Écart Appolyn (`appolyn-builder-desktop-01..02`)
- Pas de brouillon : enregistrer met en ligne directement.
- La mise à jour depuis l'App Store est manuelle.
- Pas de « Nouveautés ».
- Les points forts (carte d'état, copier l'URL, carte « prêt pour App Store Connect » avec URL marketing, support et confidentialité) sont à garder.

---

## B5. Domaine

### Ce que font les références
- **Les sous-domaines gratuits** : hearapy.storestand.app, brezel.applander.io, dotsign.storepage.app. Ce sont **tous des sous-domaines**, aucun n'est un chemin.
- **Storestand** : domaine perso et SSL dans l'offre Pro (6 $ par mois, payé à l'année).
- **Storepage** : domaines perso.
- **Carrd** : domaine perso en Pro (19 $ par an).

### Gagnant
Un sous-domaine gratuit propre, plus un domaine perso guidé (Appolyn a déjà ce dernier point).

### Spec à reproduire
1. **Sous-domaine gratuit** `<slug>.<domaine Appolyn>` au lieu de `appolyn.io/site/<slug>`. Le site ressemble alors à celui de l'app, et non à une page d'Appolyn.
2. **Identifiant éditable.**
   - Celui de Vision est resté `vision-sante-oculaire`, l'ancien nom, alors que l'app s'appelle Vision Break.
   - L'ancien chemin redirige en 301 vers le nouveau.
3. Le domaine perso reste tel quel : ajout, état, suppression, enregistrements DNS avec bouton copier. Ajouter seulement les données structurées et l'URL canonique vers le domaine perso, déjà fait.

### Écart Appolyn
- Chemin sous appolyn.io au lieu d'un sous-domaine.
- Identifiant figé sur l'ancien nom.
- Le reste du domaine perso est au niveau des concurrents.

---

## B6. Langues (élément transversal)

- **visionbreak.app** a une version FR et une version EN avec bouton EN et hreflang. Opal déclare 2 hreflang.
- La fiche App Store de Vision existe dans 38 langues, mais le site Appolyn n'en sert qu'une. Il affiche une **liste de 33 langues** (avec « Chinois » en double, parce que ZH revient pour le simplifié et le traditionnel) au lieu de les servir.
- **Spec**
  - Une version par langue de la fiche, à partir des localisations App Store Connect : nom, sous-titre, texte promotionnel, description et captures par langue.
  - URL `/<langue>/`, bouton de langue dans l'en-tête, hreflang.
  - Les textes du dev sont traduits à la demande.
  - Enlever les doublons de la liste des langues.

---

# Partie C : visionbreak.app contre Appolyn, en un tableau

| Élément | visionbreak.app | Appolyn (Vision) |
|---|---|---|
| Nom dans l'en-tête | court, « Vision Break » | long, coupé sur mobile |
| Visuel du héros | vrai écran animé en 4 temps | iPhone vide avec l'icône |
| H1 | promesse en 2 temps | 1re phrase de la description |
| Sous-titre | entier | coupé par « … » |
| Badge | français | anglais |
| Offre | « 7 jours d'essai gratuit » | rien |
| Couleur | celle de l'icône (bleu) | violet par défaut |
| Preuve | produit (écrans, démo) | « 5.0 · 1 avis », « par 1 utilisateurs » |
| Mécanisme | 3 étapes avec photos | texte brut « COMMENT ÇA MARCHE 1. … » |
| Fonctions | onglets avec écran, cartes visuelles | 6 cartes d'une ligne, icônes génériques |
| Galerie | bord à bord, flèches, un seul cadre | double cadre, coupée sur fond gris |
| FAQ | au moins 7 questions, 2 colonnes, email | absente |
| Mobile | barre « Obtenir » collante | rien après le héros |
| Pied de page | 3 colonnes, marques Apple, réseaux | liens et liste de langues |
| Balises | bannière Safari, apple-touch-icon, hreflang, graphe JSON-LD | aucune des trois, JSON-LD minimal |
| Langues | FR et EN | une seule langue servie |
| Vitesse | 467 ms (DOM) | 647 ms (DOM), équivalent |

---

# Partie D : changements, du plus visible au moins visible

1. **Héros avec un vrai écran**
   - La 1re capture, sans PhoneFrame si c'est une capture marketing. Mise en page Vitrine à 3 écrans en option.
   - H1 tiré du sous-titre ou du texte promotionnel App Store, jamais coupé. Sous-titre coupé en fin de phrase.
   - **Badge officiel dans la langue de la page** et ligne d'offre (prix et essai).
   - **Nom court** dans l'en-tête.
   - Supprimer la règle « jamais une capture dans le héros ».
2. **Galerie sans double cadre** : bord à bord, calage, flèches, pas de fond gris.
3. **Rangées « fonction et vrai écran » et « Comment ça marche » en 3 étapes**, construites à partir de la structure de la description (titres en majuscules, liste numérotée, puces). Plus d'icônes génériques, plus de mur « À propos » : le reste se replie dans « Lire la description complète ».
4. **Couleur tirée de l'icône**, thème Clair ou Sombre, 5 mises en page de héros en vignettes avec le contenu du dev.
5. **Mobile** : barre collante « Obtenir » en bas, nom court, ordre du héros revu.
6. **Preuve sociale honnête**
   - Seuil avant d'afficher la note. « notes » au lieu de « avis », pluriel corrigé.
   - Avis sur tous les pays (3 cartes et « Voir plus »).
   - Blocs facultatifs récompense, presse, créateurs et chiffres sourcés.
   - Langues sans doublons.
7. **FAQ préremplie** à partir des données (prix, iPhone, langues, résiliation, données, contact), validée en un clic puis affichée en 2 colonnes avec l'email.
8. **Builder avec aperçu en direct** : écran partagé, panneau par sections (réordonner, masquer, éditer, choisir la capture), clic dans l'aperçu, bascule mobile.
9. **Brouillon et « Publier »**, et synchro automatique à chaque nouvelle version avec « Nouveautés » (`releaseNotes`).
10. **Sous-domaine gratuit** et identifiant éditable avec redirection 301.
11. **Pied de page en 3 colonnes** (App / Aide / Légal), « Gérer mon abonnement », mention des marques Apple, réseaux.
12. **Balises** : `apple-itunes-app`, `apple-touch-icon`, title « nom court : sous-titre | iPhone », meta description sans « … », graphe JSON-LD (MobileApplication avec note sous seuil, WebSite, Organization, FAQPage), og:locale.
13. **Pages légales générées** : questionnaire de confidentialité avec aperçu, conditions (licence Apple ou texte généré), formulaire de support, page de suppression de compte, `app-ads.txt`, `llms.txt`, sitemap complet.
14. **Versions par langue** à partir des localisations App Store Connect, avec hreflang et bouton de langue.
15. **Vitesse** : priorité de chargement et taille fixe pour la capture du héros, formats modernes, galerie différée.
