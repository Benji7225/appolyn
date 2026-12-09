# Section `onboarding` — Entonnoir d'onboarding de l'app du dev (fiche du 09/12/2026)

Route : `/app/onboarding`. Lit les événements SDK `screen_view` (`Appolyn.screen` / `.appolynScreen`).

## À quoi ça sert, et ce que le dev veut en 30 secondes
« À quel écran mes nouveaux utilisateurs décrochent-ils, et que corriger en premier ? » Un entonnoir, le plus gros décrochage nommé, un conseil IA avec prompt prêt à coller.

## Ce que font les concurrents (sources : WebSearch du 09/12/2026, extraits ; fiches mixpanel/amplitude/posthog/adapty/revenuecat/superwall du dépôt ; sites éditeurs non relus en entier)
- **Mixpanel, Amplitude, PostHog** : entonnoir avec conversion vers l'étape suivante, perte par étape, conversion globale ; PostHog permet de cliquer le chiffre de perte pour voir les utilisateurs concernés. Mixpanel et Amplitude exigent une séquence d'événements définie à la main et une fenêtre de conversion explicite. Les sources divergent sur la fenêtre (1 jour pour un onboarding d'une session selon la doc Mixpanel citée ; 7 à 14 jours selon la recette PostHog). Source : mixpanel-docs.mintlify.app/reports/funnels, posthog.com/blog/how-to-find-and-fix-app-onboarding-drop-off.
- Avertissement commun : un événement non émis ressemble à un décrochage réel ; vérifier le suivi avant d'agir.
- **Adapty / Superwall / RevenueCat** : construisent les onboardings (Flows, Funnels) plutôt que de seulement les mesurer (fiches).
- Appolyn : pas de séquence à définir, le parcours se déduit des écrans suivis.

## Ce qui manquait chez nous
- Écrans classés par popularité : un écran facultatif faussait le « décrochage ».
- Aucune période, aucun export, lecture tronquée (8 000 événements) sans le dire.

## Fait (09/12/2026)
- `lib/onboarding-funnel.ts` (fonction pure) : ordre = rang médian de la première vue par utilisateur ; une hausse d'effectif est signalée « écran facultatif ou contourné » au lieu d'un décrochage négatif ; base 100 % = écran le plus vu.
- Filtre de période (7/30/90 j, Tout), export CSV (séparateur `;`, BOM UTF-8), avertissement quand les plafonds de lecture sont atteints, état vide adapté à la période.

## Reste
- Segmentation par version d'app / pays, utilisateurs perdus cliquables (PostHog), lien « écran → paywall » avec la section paywalls, vérificateur « tes écrans sont-ils bien suivis ? », agrégation côté serveur (aujourd'hui plafonnée côté client).
