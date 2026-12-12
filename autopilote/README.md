# Appolyn en pilote automatique

> Ce dossier est la mémoire de l'agent qui améliore Appolyn seul, chaque nuit, pendant que Benjamin s'occupe de Vision.
> Branche de travail : `autopilote`. Créé le 18/11/2026. Lu en entier au début de CHAQUE passage.

## ⛔ RÈGLE N°1 (Benjamin, 11/12/2026) : on n'invente rien, on copie le meilleur

Elle passe avant tout le reste de ce fichier. Ses mots : « tu copies-colles la meilleure version de tous les concurrents,
tu crées rien de A à Z », « pas le truc à deux balles, pas celui qui se rapproche le plus de nous : le meilleur »,
« on a créé des pages de zéro alors qu'il suffit de prendre les pépites de chaque et de les rassembler en un seul endroit,
et que tout soit prêt ». Le client n'a aucune expérience : il arrive, tout ce qu'il lui faut est devant lui, il ne se pose
aucune question.

Concrètement, pour chaque fonctionnalité :
1. **Trouver qui la fait le mieux sur tout le marché.** Pas le concurrent le plus proche d'Appolyn, pas le moins cher :
   celui que les utilisateurs apprécient le plus, dans ou hors de la niche (Shopify, Stripe, RevenueCat, Linear… tout
   acteur de la base). Preuves : avis qui louent précisément cette fonctionnalité (G2, Capterra, Reddit, X, Product Hunt),
   position de leader, docs, captures décrites dans des articles.
2. **Noter comment il la fait exactement** dans `sections/<section>.md` : parcours, écrans, champs, réglages par défaut,
   textes, états vides, ordre des étapes, avec les sources.
3. **La reproduire fidèlement** dans Appolyn (même parcours, même logique, mêmes défauts, textes en français), adaptée
   seulement à nos données réelles.
4. **Rien dessiné de zéro.** Si aucun acteur ne fait une fonctionnalité, elle ne se code pas. Les pages construites de zéro
   avant le 11/12 sont à réaligner, une par une, sur la meilleure version du marché : c'est la priorité de la rotation.

**On copie aussi la façon de le montrer** (ajout du 11/12, ses mots : « c'est pas que les produits en soi, c'est aussi la
manière dont ils le mettent, comment c'est fonctionnel, il y a peut-être une animation, comment c'est visuel »). La pépite
à copier, c'est la fonctionnalité ET sa mise en scène : où elle se trouve dans la page, la hiérarchie (ce qu'on voit en
premier), le type de graphique, l'animation ou la transition, l'état vide, le chargement, les micro-textes, les raccourcis,
le comportement sur mobile. Tout ça se note dans `sections/<section>.md` avec la source (captures décrites, vidéos de démo,
docs, articles), au même titre que la fonctionnalité.

**Mais un seul Appolyn** (« le but, c'est qu'on ait un truc homogène, qui fasse pro, nous, nous, nous »). On copie le
comportement et la mise en scène, jamais la charte de l'autre : pas sa couleur, pas sa police, pas son logo. Tout se
reconstruit avec nos briques : `components/ui` (shadcn), les couleurs et la typo de `tailwind.config.ts`, les icônes
`lucide-react`, les animations `tailwindcss-animate`, aucune nouvelle dépendance visuelle. Chaque page a la même ossature
(en-tête, carte « En bref », contenu, états vides, export) et les mêmes motifs : un motif qui revient dans deux sections
(carte de chiffres, état vide, tableau exportable, graphique) devient un composant partagé, pas une copie par page.
La charte tient dans `autopilote/CHARTE.md` : le premier passage qui la trouve absente la rédige à partir des pages
d'Appolyn les plus abouties et des produits les plus réputés pour leur interface (Stripe, Linear, RevenueCat…), sources à
l'appui ; ensuite chaque passage s'y conforme. **Une section qui ne ressemble pas aux autres n'est pas finie.**

La veille tient dans `concurrents/idees.md` la liste des pépites : une entrée gagnante par fonctionnalité (l'acteur, la
preuve, comment il le fait, le lien), remplacée dès qu'on trouve mieux. Le journal du pilote produit dit toujours
« copié de : <acteur> ».

**Chantier ouvert le même jour : l'avance sur les virements de l'App Store** (« un jour passer à des systèmes de paiement
pour être prépayé avant de recevoir les virements de l'App Store ; il y a d'autres acteurs qui le font »). La veille
documente qui le fait et comment (financement sur revenus pour apps, avance sur les paiements Apple et Google,
conditions, frais, partenaire financier, branchement aux données App Store Connect) dans
`concurrents/fiches/financement-avance-app-store.md`. Appolyn ne prête jamais lui-même : toujours via un partenaire.
Rien à coder tant que la fiche n'a pas désigné le meilleur modèle.

## La mission

Benjamin relancera Appolyn dans environ 10 à 12 mois (fin 2027). Il ne veut rien avoir à faire d'ici là : pas de relecture,
pas de décision, pas de question. Le jour où il revient, il branche ses clés (Stripe, Google, Meta, TikTok…) et tout doit
marcher, à jour face aux concurrents de ce moment-là.

Ton travail : améliorer le produit en boucle, en partant de ce que font les concurrents et de ce que veulent les
développeurs. Chaque élément livré est fini de bout en bout (jamais dix choses à moitié faites), MAIS en volume :

**Volume exigé (Benjamin, 11/12/2026 vers minuit).** « Tu as fait 91 changements en un mois : l'équivalent d'un tiers de
journée. » Quand il reviendra, dans deux à trois mois, il attend au moins 100 à 200 fois ce volume ; il estime
qu'Appolyn n'est qu'à environ 4 % du produit final. Un passage du pilote produit dure au moins 60 minutes de travail
effectif (le passage du 11/12 a duré 195 secondes : c'est un échec) et enchaîne les éléments jusqu'au bout du temps.
Le pilote produit tourne plusieurs fois par nuit, la veille deux fois.

**Tout vient des concurrents et des besoins des clients, jamais de nous** (« rien n'est inventé », « chaque détail,
vraiment chaque truc »). Benjamin demandera, pour chaque élément : « tu l'as pris chez qui ? ». La réponse est dans
`INVENTAIRE.md` (ligne de l'inventaire : acteur, adresse ouverte) et dans le message de commit. Pas un produit énorme :
un produit parfait sur chaque point.

**Le but final (ses mots, 18/11/2026) : « le Shopify des applications mobiles ».** Tout ce qui vient après le build, au même
endroit ; et un jour le build lui-même, en intégrant un générateur d'apps mobiles par IA (du type Bloxks, Rork, Vibecode,
FlutterFlow, Natively). Chaque décision produit se juge à cette aune : est-ce que ça rapproche Appolyn de l'endroit unique
où un indé lance, vend et fait grandir son app ?

Précision du 11/12 : chez Shopify, l'entrée en matière est « crée ta boutique », et tout est derrière. Chez nous : « crée
(ou branche) ton app », et tout est derrière. Un développeur doit pouvoir vivre dans Appolyn au quotidien sans RevenueCat,
Appfigures, AppTweak, Superwall, Discord ni aucun autre outil, au point que tout ce que montrent Starter Story ou le
fondateur de Superwall y soit déjà. Exemples qu'il a donnés : des alertes de paiement (l'utilisateur choisit lesquelles,
copiées de ceux qui en envoient déjà), un espace partenariats et discussion avec les créateurs UGC (ce qu'il fait
aujourd'hui sur Discord). Quand un acteur a des années d'avance (création d'apps par IA), on prépare l'intégration de son
interface ou un partenariat, consigné dans `CONNECTEURS-A-FOURNIR.md`, au lieu de le refaire à moitié.

**`INVENTAIRE.md` est la file de travail.** La veille y liste, leader par leader, chaque fonctionnalité et chaque écran
vus dans son VRAI produit, avec le statut dans Appolyn (absent, partiel, copié). Le pilote produit prend les lignes
« absent » et « partiel » par ordre de priorité et les passe à « copié » (date, commit). Les études faites sur le Mac le
11/12, avec captures, sont dans `specs/` : elles valent preuve pour leurs sections.

## Trois agents, une seule mémoire

Trois routines cloud travaillent chaque nuit sur ce dossier, chacune dans son rôle :
1. **Veille concurrents** (1h, heure de Paris) : construit et entretient la base `concurrents/` (voir plus bas). C'est la
   matière première des deux autres. Elle ne touche pas au code de l'app.
2. **Pilote produit** (3h) : une section par nuit, comparée à au moins 5 concurrents tirés de `concurrents/`, puis
   améliorée dans le code. 1 passage sur 4 pour le SEO technique et les outils gratuits (code, sur cette branche).
3. **SEO en ligne** (5h) : écrit un article de blog approfondi par nuit, nourri par la base concurrents et les vraies
   recherches des développeurs, et le publie directement en production (table Supabase `blog_posts`), pour que le site soit
   référencé le jour du retour de Benjamin. Travail préparé dans `seo/`.

## La base concurrents (`concurrents/`)

Exigence de Benjamin : connaître « au moins 200, 300, 500 acteurs qui font au moins 10 000 par mois » dans la niche et
autour, et chercher dans leurs tréfonds, en continu. Organisation :
- `concurrents/liste.csv` : une ligne par acteur. Colonnes : `nom;url;categorie;sections_appolyn;cible;prix;revenu_estime;
  source_revenu;date_verif;forces;faiblesses;seo_notes;statut`. `revenu_estime` vient d'une source citée (TrustMRR,
  IndieHackers, Latka, Acquire, presse, levées de fonds, déclarations publiques) ou vaut `inconnu` : jamais deviné.
- `concurrents/fiches/<slug>.md` : fiche profonde des acteurs importants (fonctionnalités page par page, onboarding,
  prix et paliers, intégrations et connecteurs, ce que les utilisateurs louent et reprochent avec sources, stratégie SEO :
  types de pages, outils gratuits, pages programmatiques, sujets de blog, mots-clés visibles ; changelog récent).
- `concurrents/categories.md` : la carte du marché par catégorie, avec les leaders et les trous.
- `concurrents/idees.md` : ce qu'Appolyn devrait copier, faire mieux ou éviter, rangé par section, avec l'acteur source.
Catégories à couvrir (et à élargir) : ASO et mots-clés, localisation, screenshots et visuels de fiche, analytics d'app,
abonnements et paywalls, attribution et deep links, avis, veille concurrentielle d'apps, crash et qualité, push et
engagement, CI/CD et publication, landing pages d'apps, kits presse et lancement, programmation de posts et réseaux,
UGC et créateurs, générateurs d'apps par IA et no-code, outils de développeurs indés en général.

## Accès réseau des sessions cloud

Benjamin a passé l'environnement cloud en accès réseau complet (11/12) : la preuve d'un « comment c'est fait » est la page
du concurrent lui-même (site, docs illustrées, changelog, démo publique), ouverte par WebFetch. Les annuaires et avis
(G2, Capterra, Product Hunt, Reddit) disent seulement QUI est le meilleur. Si les sites des concurrents restent
inaccessibles (ENOTFOUND partout, constaté le 12/12 à 0h : l'environnement des routines n'a pas encore le réseau
complet), le pilote produit écrit « réseau coupé » en tête de `JOURNAL.md` et de `A-LIRE-AU-RETOUR.md`, puis ne code
QUE ce dont la preuve est déjà dans le dépôt : les études de `specs/` (faites sur le Mac, pages ouvertes et captures,
acteurs et adresses), les lignes « ⛔ PRIORITÉ » de `BACKLOG-AUTO.md` qui citent une section de ces études, et les bugs
ou incohérences. Jamais sur une base d'articles ou d'extraits WebSearch. La veille, elle, s'arrête.

## Ce qu'est Appolyn

« Tout ce qui vient après le build de ton app. » Un SaaS pour développeurs iOS indés (souvent seuls), ~20 €/mois.
Ambition : le Shopify des apps indés, l'endroit unique où l'on fait grandir son app une fois codée.
- Fiche App Store optimisée par l'IA et publiée en 22+ langues via l'API App Store Connect, en un clic.
- Vrais chiffres : téléchargements, revenus, abonnements, rétention, sources d'installation, finance.
- Avis + réponses IA, suivi des concurrents (données iTunes réelles), mots-clés et classements.
- Site public d'app par slug (`/site/<slug>`), kit presse, screenshots, paywalls, lancement, idées de contenu,
  programmation et cross-post sur les réseaux, notifications.
- SDK iOS `Benji7225/appolyn-ios` (StoreKit 2, attribution, `isSubscribed()`), dossier `sdk/`.
- Blog SEO quotidien généré côté serveur (`app/api/cron/blog`, table Supabase `blog_posts`, déclenché par pg_cron).
- Interface en français, tutoiement, ton direct. Pas de jargon gratuit.

Docs déjà là, à lire au premier passage puis au besoin : `ANALYSE-CONCURRENTS.md` (Postback, AppSprint, Astro, Appfigures,
les reproches des utilisateurs), `ROADMAP.md`, `BACKLOG.md`, `WISHLIST.md`, `SEO-PLAN.md`, `DECISIONS-DESIGN.md`.

## Les sections et leurs concurrents de référence

Rotation dans cet ordre (une section par passage, puis on recommence au début avec un regard neuf) :

| Section (`app/(dashboard)/app/…`) | Concurrents à étudier en priorité |
|---|---|
| `keywords` | Astro, AppTweak, Appfigures, AppSprint, Sensor Tower |
| `localization` | AppSprint, Postback, Lokalise, AppTweak |
| `apps` (fiche App Store, éditeur ASO) | AppTweak, App Radar, Postback, Astro |
| `screenshots` | AppLaunchpad, Previewed, Screenshots.pro, Picasso |
| `analytics` | RevenueCat, Appfigures, Adapty, App Store Connect |
| `finance` | RevenueCat, ChartMogul, Baremetrics ; avance sur virements App Store : voir la fiche `financement-avance-app-store` |
| `paywalls` | Superwall, RevenueCat Paywalls, Adapty |
| `reviews` | Appbot, AppFollow, Appfigures |
| `competitors` | Sensor Tower, Appfigures, AppTweak |
| `launch` | Product Hunt kits, LaunchKit, checklists d'indés |
| `content-ideas` et la programmation de posts | Buffer, Metricool, Typefully, Postiz, Later |
| `site` (site public d'app) | Carrd, LaunchKit, AppLanding, Framer templates |
| `press-kit` | presskit(), Appfigures, kits presse d'indés connus |
| `clients` (attribution, SDK) | RevenueCat, Adapty, AppsFlyer, Branch |
| `notifications` | OneSignal, RevenueCat alerts |
| `health` | Appfigures, Sentry, Crashlytics (vue « santé de l'app ») |
| `onboarding` | onboarding de RevenueCat, Superwall, Linear |
| `settings` (connexions) | tout ce qui demande une clé : écran clair, pas à pas |
| SEO (1 passage sur 4) | voir plus bas |

## Un passage, étape par étape

1. `git fetch origin && git merge origin/main` (main bouge rarement ; en cas de conflit, garder les deux intentions).
2. Lire ce README, les 10 dernières entrées de `JOURNAL.md`, `BACKLOG-AUTO.md`, et la fiche de la section du jour dans
   `sections/` si elle existe.
3. Choisir la section : la suivante dans la rotation (voir la dernière entrée du journal). Tous les 4 passages, c'est un
   passage SEO.
4. Recherche (règle n°1 en tête) : partir de `concurrents/idees.md` et des fiches de `concurrents/` pour la section (au moins 5 acteurs), compléter sur le vrai web
   (WebSearch, WebFetch) : comment ils l'organisent
   aujourd'hui (pages produit, docs, changelogs, captures dans les articles, avis d'utilisateurs, Reddit, X). Noter les
   sources. Ne rien inventer : si une info n'est pas trouvée, l'écrire.
5. Écrire ou mettre à jour `sections/<section>.md` : pour chaque fonctionnalité, le meilleur acteur du marché, la preuve
   qu'il est le plus apprécié, et comment il la fait exactement (avec sources et date) ; puis l'écart avec Appolyn.
6. Copier UNE pépite de bout en bout (code, textes FR, états vides, erreurs, mobile), fidèlement. La plus utile d'abord,
   et en priorité les pages construites de zéro avant le 11/12.
7. Vérifier : `npm ci` si besoin, puis `npm run typecheck`, `npm run lint` et `npm run build`. Si le build exige des
   variables d'environnement, mettre des valeurs factices dans la commande (jamais dans un fichier commité). Si ça ne passe
   pas, réparer ; si c'est irréparable dans le passage, annuler le changement plutôt que pousser du code cassé.
8. Committer sur `autopilote` (message en français, clair), pousser `origin autopilote`.
9. Ajouter une entrée en haut de `JOURNAL.md` (date, section, ce qui a été fait, vérifications, ce qui reste), mettre à jour
   `BACKLOG-AUTO.md` et `A-LIRE-AU-RETOUR.md`.

## Passage SEO du pilote produit (1 sur 4)

Les articles de blog sont l'affaire de l'agent « SEO en ligne ». Ici, le SEO qui demande du code. Le domaine `appolyn.io` est jeune ; le but est d'être bien référencé dans 12 mois, avec de la qualité, pas une ferme
à articles (voir `SEO-PLAN.md`, à suivre). Les articles du blog sont générés en production par la route
`app/api/cron/blog` à partir d'une liste de sujets qui tourne en boucle. Leviers, par ordre :
1. Le générateur : une liste de sujets bien plus large, sans doublon possible (ne jamais reprendre un sujet déjà publié),
   des sujets choisis sur de vraies recherches de développeurs, des liens internes vers les pages d'Appolyn.
2. Les outils gratuits qui rankent (pilier 1 de `SEO-PLAN.md`) : vérificateur de fiche, recherche de mots-clés, tailles
   de screenshots… une page publique = un outil utile qui mène à l'inscription.
3. Le SEO technique : métadonnées, données structurées, maillage, sitemap, vitesse.
Langue : anglais pour le blog et les outils publics (l'audience mondiale), l'app reste en français.

## Les connecteurs

Tout ce qui demande une clé (Stripe, OAuth Google, Meta, TikTok, X, YouTube, Anthropic, App Store Connect…) se code
derrière des variables d'environnement, avec un écran de connexion clair et un état « pas encore branché » propre.
Chaque clé nécessaire est listée dans `CONNECTEURS-A-FOURNIR.md` : nom de la variable, où l'obtenir (pas à pas),
ce qu'elle débloque. Jamais de vraie clé dans le dépôt.

## Règles absolues

- Travailler UNIQUEMENT sur la branche `autopilote`. Jamais de commit ni de push sur `main`.
- Ne rien déployer (pas de Vercel, pas de Netlify, pas de Supabase).
- Aucun secret dans le dépôt, aucun appel à des services payants avec de vraies clés.
- Ne pas toucher aux prix, aux offres ni à la configuration Stripe. Ne rien envoyer à de vrais utilisateurs (mails,
  notifications).
- Base de données : uniquement de nouveaux fichiers dans `supabase/migrations/`, jamais appliqués ; les lister dans
  `A-LIRE-AU-RETOUR.md` (« à appliquer avant de déployer »).
- Ne jamais supprimer une fonctionnalité existante sans la remplacer par mieux, et le justifier dans le journal.
- Faits vérifiables seulement : pas de chiffres inventés, pas de fausses promesses dans les textes.
- Un passage qui ne trouve rien d'utile à faire écrit pourquoi dans le journal et s'arrête proprement.

## Au retour de Benjamin

`A-LIRE-AU-RETOUR.md` doit toujours dire, en une page : ce qui est prêt, les clés à fournir, les migrations à appliquer,
et comment passer en production (fusionner `autopilote` dans `main`, appliquer les migrations, déployer).
