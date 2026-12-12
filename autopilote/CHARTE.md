# Charte d'Appolyn (l'ossature commune de toutes les pages)

> Écrite le 12/12/2026 à partir des pages refaites sur le Mac le 11-12/12 (Avis, Concurrents, Trésorerie, Mots-clés,
> Site), qui servent de référence. Règle de Benjamin : « un truc homogène, qui fasse pro, nous ». On copie la fonction
> et la mise en scène des concurrents, jamais leur charte (couleur, police, logo) : tout se reconstruit ici.

## Briques

- Composants : `components/ui` (shadcn), icônes `lucide-react`, animations `tailwindcss-animate`. Aucune nouvelle
  dépendance visuelle.
- Ossature : `components/dashboard/shell.tsx`. `PageHeader` (titre, description d'une phrase, actions à droite),
  `SubNav` (onglets d'une section), `StatCard` (chiffre clé), `EmptyState` (état vide honnête), `SkeletonBlock` et
  `SkeletonStats` (chargement). Une page qui refait l'un de ces motifs à la main n'est pas finie.
- Un motif présent dans deux sections devient un composant partagé (dossier `components/<section>/` ou `components/dashboard/`).

## Page

- Enveloppe : `<div className="p-4 md:p-8">`. Le contenu prend toute la largeur : **aucun `max-w-*` sur le contenu
  principal** (seulement sur un paragraphe d'aide ou un formulaire étroit).
- Haut de page : `PageHeader`, puis les réglages de la page (période, pays, app) sur une ligne, puis les chiffres clés,
  puis le détail. Un réglage de période change TOUS les chiffres de la page.
- Cartes : `rounded-xl border border-border/50 bg-card`, `p-4` (chiffre) ou `p-5` (bloc). **Jamais de hauteur fixe**
  sur une carte : le texte ne doit jamais déborder. Grilles : `grid-cols-2 lg:grid-cols-3` ou `lg:grid-cols-4`, `gap-3`.
- Encadré d'information : `rounded-lg border border-primary/25 bg-primary/[0.04] p-4`.

## Texte et chiffres

- Titre de page `text-2xl font-semibold tracking-tight`, description `text-sm text-muted-foreground`.
- Libellé de carte `text-xs text-muted-foreground`, chiffre `text-2xl font-semibold tracking-tight tabular-nums`,
  aide `text-[11px] text-muted-foreground/70`.
- Tout en français, tutoiement, phrases courtes. Pas d'emoji isolé dans l'interface.
- Formats `fr-FR` : montants avec `Intl.NumberFormat('fr-FR', { style: 'currency' })` (2 décimales comme le relevé
  d'Apple, voir `components/finance/format.ts`), dates « 4 févr. 2027 », nombres `toLocaleString('fr-FR')`.
- Chaque chiffre dit d'où il vient et quand il a été relevé (« relevé Apple du 10 déc. », « estimé »), comme
  RevenueCat et Appfigures.

## Couleurs de sens

- Hausse, réussite : `text-emerald-600`. Baisse, erreur : `text-rose-600`. Attention, estimé : `text-amber-600`.
- Couleur principale : `primary` du thème (boutons, onglet actif, liens). Jamais la couleur d'un concurrent.

## États

- Chargement : la forme de ce qui arrive (`SkeletonBlock`, `SkeletonStats`), jamais « Chargement… » seul ni un faux
  zéro. Aucun écran vide plus de 2 secondes : afficher ce qui est en cache, puis rafraîchir.
- Vide : `EmptyState` qui dit ce qui apparaîtra et la vraie action pour y arriver. Jamais de fausses données à côté.
- Erreur : la phrase vraie (« Apple n'a pas encore publié le rapport du 11 déc. ») et un bouton « Réessayer ».

## Mobile

- Chaque page se vérifie à 390 px de large : rien ne déborde, les tableaux passent en cartes ou défilent dans leur
  propre cadre, les boutons d'action passent à la ligne.

## Avant de pousser

Relire la page contre cette charte et contre la liste (3) du pilote : période qui change tout, aucun chiffre figé ou
contradictoire d'une page à l'autre, aucune carte qui déborde, pleine largeur, pas d'écran vide de plus de 2 secondes.
