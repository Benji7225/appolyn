# Clés à fournir au retour

> Une ligne par variable d'environnement : nom · où l'obtenir (pas à pas) · ce qu'elle débloque · déjà codé ou non.

(rien de nouveau au passage 1 ; futur : accès Apple Search Ads pour le volume officiel de mots-clés, non codé)

## Trésorerie (passage 7)
Aucune nouvelle clé : réutilise la clé API App Store Connect et le numéro de fournisseur (Sales and Trends) des réglages. Débloque : prochain versement Apple et revenu par mois fiscal.

## Paywalls (passage 9)
Aucune clé. Pour le revenu par paywall, l'app du dev doit appeler `Appolyn.paywallPurchase(id, value:, currency:)` (SDK mis à jour).
- (27/11 · reviews : aucune nouvelle clé ; réutilise ANTHROPIC_API_KEY et les clés App Store Connect déjà listées.)
- (28/11 · competitors : aucune clé ; données publiques iTunes.)
- (30/11 · launch : aucune clé.)

## Passage 14 (01/12/2026)
Aucune nouvelle clé (content-ideas réutilise ANTHROPIC_API_KEY déjà listée).

## Passage 15 (02/12/2026)
Aucune nouvelle clé (site : carte « Prêt pour l'App Store » calculée depuis les données existantes).

## Passage 16 (03/12/2026)
Aucune nouvelle clé (comparateur de fiches et llms.txt : API iTunes Lookup publique).

## Passage 18 (05/12/2026)
Aucune nouvelle clé (clients : liens de campagne construits localement ; le jeton fournisseur `pt` optionnel est saisi par l'utilisateur dans la page, non stocké).

## Passage 19 (06/12/2026)
Aucune nouvelle clé (notifications : lecture des événements SDK existants). Envoi de push éventuel plus tard : clé APNs ou compte OneSignal, non branché.
