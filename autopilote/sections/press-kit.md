# Section `press-kit` — passage 17, 04/12/2026

## À quoi ça sert
Donner à l'indé un dossier de presse prêt à envoyer à un journaliste, un blogueur ou un curateur (Product Hunt, newsletters, Reddit) sans rien saisir. En 30 secondes le dev veut : UNE adresse à coller dans un mail, un texte d'accroche et un « à propos » déjà écrits, les visuels à télécharger, et savoir si son kit est assez complet pour ne pas être ignoré.

## Ce que font les autres (sources, 04/12/2026)
- **presskit() / dopresskit** (Rami Ismail, jeux) : pages générées depuis des fichiers XML, nécessite un hébergement PHP ; script non maintenu depuis ~2014 selon presskit.gg (source concurrente, à prendre avec prudence). Réimplémentation statique npm `presskit`. (dopresskit.com, npmjs.com/package/presskit)
- **presskit.gg** : plugin WordPress pour jeux, fiche technique et téléchargement groupé des captures (page de comparaison du site lui-même). Pensé jeux, pas apps.
- **PressKitHero** : kit hébergé (sections images, logos, communiqués, équipe), gratuit 1 kit, puis 20 et 80 $/mois (page startups du site). Je n'ai trouvé aucune confirmation d'un ZIP groupé ni d'analytics de visites chez lui.
- **Sonar** (trysonar.app, article « app press release and press kit ») : conseille une fiche produit (nom, éditeur, date, appareils, marchés, langues, prix, liens store) datée et versionnée, plus une feuille de preuves privée.
- **Guides d'indés** (GameAnalytics, Impress, InMobi, AppMasters) : un kit contient description, captures, icône/logo, profil de l'app, contact ; la fiche technique est le centre ; tout téléchargeable ; un kit sans visuels ou sans contact est souvent ignoré.
- **Previewed, Pressdeck, Press Kitty** : mockups/vidéos ou kits génériques, aucun ne lit la fiche App Store.
Constat : personne ne génère le kit d'une app iOS à partir de sa fiche App Store, tenu à jour tout seul. Le trou reste ouvert (déjà noté dans `concurrents/categories.md`).

## Ce qu'avait Appolyn
Une page de dashboard qui affichait icône, faits clés, description, captures (téléchargeables) et un export Markdown. Rien de partageable par lien, aucun texte rédigé, aucun mail, aucun contrôle.

## Fait (04/12/2026)
- **Page presse publique** `/site/<slug>/press` (domaine perso : `/press`) : fiche technique, accroche, « à propos », icône et captures en pleine résolution, contact presse (e-mail du site, sinon page Contact). Données en direct depuis iTunes Lookup (4 storefronts en repli), site masqué = 404. Lien « Presse » dans le pied de page du site et dans le sitemap.
- **Dashboard press-kit** : lien copiable/ouvrable, liste « Prêt pour un journaliste ? » (6 contrôles : page publique, e-mail, accroche, icône, ≥3 captures, ≥5 avis), textes prêts à copier en FR/EN (accroche, à propos, fiche technique, mail de pitch avec crochets à remplir ; rien n'est envoyé).
- Logique pure dans `lib/press-kit.ts` ; un champ inconnu est omis, jamais deviné ; la note n'est pas affichée sous 5 avis.

## Reste / idées
- Téléchargement groupé en ZIP des visuels (route serveur) ; page presse en anglais (`?lang=en`) ; section « Citations de presse » éditable ; vidéo/app preview ; analytics de visites de la page presse (table à migrer) ; mockups d'appareils (Previewed) ; modèle de communiqué complet ; liste d'annuaires et de journalistes (pas de base fiable trouvée : ne pas inventer).
- Non testé dans un navigateur ni contre l'API iTunes réelle.
