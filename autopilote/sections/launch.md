# Section `launch` (Lancement)

## À quoi ça sert
Une checklist guidée avant / pendant / après la sortie, par app, avec auto-détection de ce qui est déjà fait.
En 30 secondes le dev veut savoir : « qu'est-ce que je fais maintenant ? » et « comment ? ».

## Concurrents et sources (WebSearch 30/11/2026, guides d'éditeurs et de blogueurs : déclaratif, à croiser)
- Checklists de lancement : getlaunchlist.com, screenhance.com, openhunts.com, theswiftk.it.com (NewAppLander), guides dev.to : structure avant/jour J/après, calendrier 4 à 6 semaines.
- Product Hunt : guides dev.to conseillent 00:01 heure du Pacifique, présence toute la journée ; avis divergents sur le jour idéal.
- Rejets App Store : pages Apple « Before submitting for review », RevenueCat « ultimate guide to App Store rejections », Expo « rejection reasons » : compte de démo fonctionnel, URL d'assistance et de confidentialité qui s'ouvrent, étiquettes de confidentialité cohérentes, suppression de compte dans l'app, backend en ligne.
- Annuaires : Uneed, Fazier, Peerlist, BetaList (idees.md ; tarifs et conditions changent, non vérifiés ici).
- Ces concurrents ont des checklists statiques ; aucun ne coche seul à partir des données réelles de l'app (avantage Appolyn).

## Ce qui manquait
Pas de « comment faire », pas de prochaine étape claire, aucune étape de conformité de soumission (le plus gros risque de retard), aucun annuaire.

## Fait (30/11/2026)
- 6 nouvelles étapes : URL d'assistance, étiquettes de confidentialité, notes + compte de démo, suppression de compte, page de l'app, annuaires de lancement.
- « Comment faire » dépliable (étapes + liens officiels) sur 10 étapes ; carte « Ta prochaine étape » ; masquer les étapes terminées ; état vide guidé.
- Aucune migration : les étapes sont stockées par clé libre dans `launch_checklist`. Le score de santé et la cloche utilisent `LAUNCH_KEYS` : le dénominateur passe de 20 à 26.

## Reste
Auto-détection des nouvelles étapes (site publié, kit presse), date de lancement + compte à rebours (migration), rappels via notifications, modèles de posts Product Hunt / Show HN, détail des 10 autres étapes.
