# Section `clients` (page « Utilisateurs » : attribution, SDK) — passage 18, 05/12/2026

## À quoi ça sert, et le dev en 30 secondes
Voir qui sont les vrais utilisateurs, d'où ils viennent, lesquels paient. En 30 secondes le dev veut : « quel canal me ramène des payants ? » et « comment brancher ça sans me battre ».

## Ce qu'il y avait
Table d'utilisateurs SDK, segments, revenu par profil, revenu par source. Sources automatiques : Apple Search Ads (jeton AdServices) et `Appolyn.setSource` (réponse d'onboarding, confiance 1). Tout le reste = « Organic » par défaut, sans le dire.

## Les concurrents (fiches du dépôt ; sites éditeurs non relus, extraits WebSearch)
- Branch, AppsFlyer, Adjust : attribution par liens/empreinte, sur devis ou palier d'entreprise (fiches `branch.md`, `appsflyer.md`, `adjust.md`).
- Linkrunner : gratuit jusqu'à 25 000 installs attribués (liste.csv) ; Appstack : ROAS pour l'acquisition payante (liste.csv).
- Postback : attribution + revenus pour indés avec RevenueCat/Superwall, 9 $/mois (liste.csv, `postback.md`).
- RevenueCat, Adapty : attributs d'abonné et intégrations d'attribution plutôt que liens propres (fiches).
- Dub : liens courts et deep links open source (liste.csv).
- Apple : liens de campagne `pt`/`ct`/`mt`, lisibles dans App Store Connect › Analytics › Sources (https://developer.apple.com/help/app-store-connect-analytics/acquisition/campaign-links/). Longueur max de `ct` : 30 ou 40 selon les guides (appy.to, utm.builders), Apple ne la donne pas dans l'extrait lu : on plafonne à 30.

## Ce qui manquait
1. Aucune mesure de la part d'utilisateurs dont la source est connue : « Organique » cachait le « on ne sait pas ».
2. Aucun moyen simple de mettre un lien traçable dans une bio ou un post (l'indé n'a pas de MMP à 0 €).
3. « Organic » (base) et « Organique » (page) pouvaient donner deux lignes pour la même chose.

## Décidé et fait
- Carte « D'où viennent tes utilisateurs ? » : couverture de la source (ASA / déclarée / sans signal), rappel de `setSource`, générateur de liens de campagne App Store par canal (TikTok, Instagram, YouTube, X, Reddit, Product Hunt, Presse, Newsletter, Site, + champ libre), jeton fournisseur optionnel, copie en un clic. `lib/campaign-links.ts`, `components/clients/acquisition-card.tsx`.
- Fusion « Organic » / « Organique ».
- Honnêteté : le texte dit que les installs de ces liens se lisent chez Apple, pas dans Appolyn.

## Reste (voir BACKLOG-AUTO)
Relier les installs de campagne à chaque utilisateur (impossible sans MMP/empreinte : à décider), alerte « source inconnue élevée », page /go/<canal> qui redirige et compte les clics (migration), doc SDK `setSource`.
