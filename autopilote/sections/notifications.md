# Section `notifications` (fiche du 06/12/2026)

## À quoi sert la section
Deux choses : (1) la page `/app/notifications` : combien d'utilisateurs de l'app acceptent les notifications push (événement SDK `notification_optin`) ; (2) la cloche du bandeau : alertes in-app actionnables (connexions manquantes, note en baisse, checklist de lancement). Appolyn n'envoie pas de push lui-même : il mesure et conseille.

## Ce que veut le dev en 30 secondes
Savoir si son taux d'opt-in est bon, s'il baisse, d'où viennent ceux qui refusent, et quoi changer.

## Ce que font les autres (sources : fiches du dépôt, extraits WebSearch, sites éditeurs non relus)
- OneSignal (fiches/onesignal.md) : envoi multicanal et Journeys ; gratuit plafonné à 1 000 MAU mobiles depuis sept./oct. 2026 ; reproches de G2 : courbe d'apprentissage, fonctions avancées peu intuitives.
- Braze (fiches/braze.md) : parcours entreprise, prix au MAU opaque ; trop lourd pour un indé.
- RevenueCat (fiches/revenuecat.md) : alertes et intégrations (dont OneSignal) côté abonnements, pas de suivi d'opt-in.
- Engagespot, MagicBell, Batch, WonderPush, Pushy, CleverTap (liste.csv, idees.md) : API/envoi, quotas et prix divergents.
- Aucun de ces outils ne relie l'opt-in à la source d'acquisition ni au moment de la demande pour un indé ; ils vendent l'envoi.

## Ce qui manquait chez nous
Un chiffre unique sans évolution, sans répartition, sans conseil, sans gestion d'erreur ; un repère « 55 % » non sourcé.

## Décision (passage 19)
Rester sur la mesure (pas d'envoi : coût, prix opaques, aucun envoi à de vrais utilisateurs autorisé). Livré : tendance par semaine, répartition par source et par pays (seuil 5 réponses), couverture de la demande (utilisateurs sans réponse), conseils déduits des chiffres (`lib/notification-optin.ts`), message d'erreur de chargement, extrait Swift « demander au bon moment » (pré-alerte maison avant la question Apple), repère « 55 % » remplacé par une mention neutre.

## Reste
Alerte cloche « opt-in en baisse » ; envoi de push (connecteur APNs/OneSignal à brancher, clé requise) ; opt-in par version d'app (nécessite la version dans l'événement) ; relevé historique en base.
