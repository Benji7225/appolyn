# Section `content-ideas` (Idées de contenu)

## À quoi ça sert
À partir de la vraie fiche App Store, produire des idées de vidéos courtes (6) ou d'annonces de lancement (4), prêtes à tourner ou à poster. En 30 secondes le dev veut : une idée qu'il peut filmer aujourd'hui, et la poster sans tout recopier.

## Concurrents et sources (fiches du dépôt, extraits WebSearch du 27-30/11/2026 : déclaratif)
- Buffer (fiches/buffer.md) : bibliothèque d'idées + assistant IA qui transforme une idée en brouillon, variantes par plateforme ; outils gratuits (Hook Generator) sans compte.
- Metricool (fiches/metricool.md) : plan gratuit permanent, MCP ouvert, rapports partageables.
- Postiz (fiches/postiz.md) : programmation open source multi-réseaux.
- Foreplay (idees.md) : swipe file d'exemples ; Poppy AI : croissance par créateurs/affiliés (chiffre déclaratif).
- Typefully, Later : non rouverts ce passage (domaines non fetchés) ; rien affirmé sur eux.
- Constat : ces outils partent d'une idée générique. Aucun ne part de la fiche App Store réelle de l'app ; c'est l'avantage d'Appolyn.

## Ce qui manquait
Les idées vivaient dans un cul-de-sac : on copiait le texte à la main vers le module de publication ; une régénération faisait disparaître les bonnes idées de l'écran ; aucun moyen de marquer celles qu'on garde.

## Fait (01/12/2026)
- Étoile « Garder » par idée ; filtre « Voir les gardées » ; les idées gardées survivent à « Régénérer ».
- Bouton « Créer un brouillon de post » (vidéos) : crée un brouillon dans Contenu organique avec script (texte à l'écran + plan), légende et hashtags pour TikTok, Instagram et YouTube ; rien n'est publié. Lien « Brouillon créé · l'ouvrir » ensuite.
- État stocké dans le JSON existant de `content_ideas` (champs `starred`, `postId`) : aucune migration.

## Reste
Idées programmées sur un calendrier de la semaine ; modèles Product Hunt/Show HN (voir `launch`) ; ajout de la légende/hashtags dans le menu d'idées du cockpit (aujourd'hui hook + script) ; lien du brouillon vers le post précis ; migration de `content_ideas` absente du dépôt (table créée hors migrations : à vérifier au retour).
