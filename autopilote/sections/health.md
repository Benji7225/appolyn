# Section `health` — Santé de l'app (fiche du 08/12/2026)

Route : `/app/health` (avant ce passage : simple redirection vers l'accueil ; les piliers étaient calculés mais affichés nulle part, seul le chiffre global apparaissait dans une carte de l'accueil).

## À quoi ça sert, et ce que le dev veut en 30 secondes
« Mon app va-t-elle bien, et quelle est la première chose à faire ? » Un score sur 100, la raison de ce score, un seul prochain levier. Pas un tableau de bord de plus.

## Ce que font les concurrents (sources : fiches du dépôt, extraits WebSearch datés dans les fiches ; sites éditeurs non relus ce passage)
- **Sentry** (`fiches/sentry.md`, 29/11/2026) : suivi d'erreurs, ANR, démarrages à froid/chaud, Session Replay mobile, Size Analysis (Emerge Tools, rachat 05/2025). Reproches : interface déroutante, trop de notifications.
- **Firebase Crashlytics** (`fiches/firebase-crashlytics.md`, 05/12/2026) : gratuit, issues regroupées par fréquence, alertes de vélocité/régression, stabilité par version. Cité comme déjà installé dans la majorité des projets Firebase (sans part de marché chiffrée).
- **Appfigures** (`fiches/appfigures.md`) : suivi des notes, avis, ventes ; incidents de collecte notés (17 h de panne de notes le 22/04/2025).
- **Postback / AppTweak / App Radar** : pas de score de santé global trouvé dans nos fiches. Un seul nombre qui résume ASO + lancement + réputation semble un espace libre ; non vérifié sur le web ce passage.

## Position d'Appolyn
Appolyn ne fait pas de crash reporting (SDK dédiés, symbolication : hors périmètre, Crashlytics est gratuit). La « santé » d'Appolyn = santé **commerciale** de l'app après le build : lancement, langues, note, fraîcheur, suivi ASO. La page le dit en clair et renvoie vers Xcode Organizer / Crashlytics / Sentry pour les plantages.

## Décisions
- Page réelle `/app/health` : score, « À faire en premier » (pilier le plus faible), liste des 5 piliers avec barre, chiffre réel derrière chaque score (ex. « 4,3/5 · 128 notes », « Version 1.4, sortie il y a 2 mois »), texte d'aide, lien d'action, poids.
- Nouveau pilier **Fraîcheur** (20 %) : date de la version courante (`currentVersionReleaseDate`, API iTunes Lookup publique). Seuils 45/90/180/365 jours = repère Appolyn, déclaré comme tel dans la page.
- Poids : lancement 20, langues 20, réputation 25, suivi 15, fraîcheur 20 (somme 100). Un pilier non mesurable est exclu et le score est renormalisé (comportement inchangé).
- Un seul appel iTunes pour note + fraîcheur ; carte « Santé » de l'accueil cliquable ; entrée ⌘K.
- Le score peut bouger légèrement pour les apps existantes (nouveaux poids + pilier) : assumé.

## Reste / idées
- Historique du score (courbe) : demande une table + cron (migration à écrire).
- Pilier « avis sans réponse » (asc-proxy `get-ratings`), pilier « plantages » si l'on lit un jour Crashlytics/Sentry via clé.
- Alerte cloche quand le score chute ou que la version a plus de 180 jours.
- Note par pays (aujourd'hui États-Unis seulement).
