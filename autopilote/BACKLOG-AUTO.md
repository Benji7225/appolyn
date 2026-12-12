# Backlog du pilote automatique

> Tenu par l'agent. Une ligne par idée : section · amélioration · pourquoi (concurrent ou besoin) · priorité.
> Les anciens fichiers `BACKLOG.md`, `WISHLIST.md` et `ROADMAP.md` à la racine contiennent les demandes de Benjamin de
> juin à septembre 2026 : les reprendre ici au fil des passages, en priorité.

## ⛔ EN COURS SUR LE MAC (session de Benjamin, depuis le 11/12 au soir) : n'y touche pas

Sections refaites à la main contre les vrais produits concurrents, après le verdict de Benjamin (30/100) :
**ossature commune des pages (largeur, en-tête, chargements)**, **accueil** (`app/(dashboard)/app/page.tsx`), **analytics**, **marketing** (organique, pub, connexions, `social`), et la fonction serveur **asc-proxy**.
Libérées le 12/12 vers 1h (refaites et poussées : 6d34c71, 98c8c7d, b403dc3, a410ccb) : **reviews**, **competitors**, **finance**, **site**, **keywords**, **localization** ; et **health**, **launch**, que personne ne refait sur le Mac (garde l'API de `lib/use-app-health.ts` telle quelle : l'accueil la lit). Tu peux y travailler, en partant de ce qui est fait (lis le code avant, ne refais pas).

- ✅ copié 2026-12-12 (voir JOURNAL) · site · pages légales générées par questionnaire (confidentialité, conditions, mentions légales) · Storepage et Storestand (questionnaire), spec `specs/site.md` §A6 point 4 · haute
- ✅ copié 2026-12-12 (voir JOURNAL) · site · page « Suppression de compte » qui suit les étapes saisies par le dev, seulement si l'app a des comptes (case du questionnaire) · AppLander (`specs/site.md` §A6 point 5) · haute
- ✅ copié 2026-12-12 (voir JOURNAL) · site · `app-ads.txt` (collé par le dev) et `llms.txt` (généré) à la racine du site de chaque app · Storestand, AppLander (`specs/site.md` §A6 point 6) · haute
- ⛔ PRIORITÉ (12/12) · site · une version par langue à partir des localisations App Store Connect (nom, sous-titre, description, captures), URL `/<langue>/`, bouton de langue, hreflang, liste des langues sans doublon · visionbreak.app (FR/EN), spec `specs/site.md` §B6 · haute
- site · l'étape 01 de « Comment ça marche » prend un titre de 63 caractères tiré de la description : le raccourcir à 50 et choisir une capture plus juste pour l'étape 02 · visionbreak.app (étapes courtes) · moyenne
- ✅ copié 2026-12-12 · site · après renommage d'identifiant, la redirection 301 d'un sous-domaine doit viser le nouveau sous-domaine, pas `/site/<nouveau>` · Shopify (redirections d'URL) · moyenne
- reviews · retirer la lecture `averageUserRating` dans asc-proxy : ces champs n'existent pas dans l'API App Store Connect (la note publique vient de l'API iTunes, déjà en place) · à faire sur le Mac (asc-proxy verrouillé) · basse
Prends la section suivante de la rotation en dehors de cette liste. Cette liste est retirée à la main quand la session a fini.

- ⛔ PRIORITÉ (vu le 11/12 sur un aperçu local avec les vraies données de Vision) · health · le pilier « Préparation au lancement » affiche 0 étape sur 26 alors que la page Lancement affiche 7/26 : `lib/use-app-health.ts` ne compte que les lignes `launch_checklist` cochées à la main, pas les étapes détectées automatiquement (`auto` dans `app/(dashboard)/app/launch/page.tsx`). Une seule source de vérité pour les deux pages · deux chiffres différents pour la même chose = produit pas pro · haute
- ⛔ PRIORITÉ (11/12) · charte · homogénéiser les pages existantes à `CHARTE.md` (ex. emoji 📈 isolé dans Avis, ossature de page variable d'une section à l'autre) · règle de Benjamin : « un truc homogène, qui fasse pro » · haute
- keywords · export CSV des mots-clés suivis · standard chez les outils ASO · moyenne
- keywords · tableau lisible sur mobile (grille à colonnes fixes) · usage téléphone · haute
- keywords · actualisation quotidienne serveur (cron) du rang · sinon l'historique n'avance que si la page est ouverte · haute
- keywords · volume Apple officiel via Search Ads (connecteur) · AppTweak/Astro l'ont · haute (clé requise)
- localization · aperçu avant/après par langue avant publication · Dragoman, MetaSync · haute
- localization · brouillons sauvegardés en base (migration à écrire) · aujourd'hui perdus si on ferme l'onglet · haute
- localization · export/import CSV des textes · Dragoman · moyenne
- localization · détection de mots-clés dupliqués titre/sous-titre/mots-clés · bonne pratique ASO · moyenne
- apps · suggérer des mots-clés pour remplir l'espace libéré par « Nettoyer le champ » (depuis keywords) · AppTweak/Astro · haute
- apps · liste de mots génériques par langue (aujourd'hui anglais seulement) · moyenne
- apps · aperçu de la fiche comme dans les résultats de recherche · moyenne
- SEO · (fait 25/11) outil tailles de screenshots · confirmer le set iPhone Duo (avril 2027) sur la page Apple puis l'ajouter · moyenne
- SEO · (fait 29/11) audit de fiche par URL App Store · comparer deux apps côte à côte (la sienne vs un concurrent), pages programmatiques par catégorie · moyenne
- SEO · (fait 03/12) comparateur de deux fiches + llms.txt · pages « Appolyn vs X » sourcées, llms-full.txt, lien « Comparer » depuis l'audit · Sonar, Superwall · moyenne
- screenshots · option « remplacer » dans l'edge function upload-screenshot (supprimer les captures du set avant envoi) · l'envoi s'ajoute aujourd'hui, limite Apple 10 par taille · haute
- screenshots · embarquer les polices CJK/arabe/hébreu/thaï dans le dépôt (aujourd'hui jsDelivr) · haute
- screenshots · mockups d'appareils et fonds (Previewed, AppLaunchpad) · moyenne
- screenshots · export ZIP des images traduites par langue · moyenne
- analytics · export CSV des produits et abonnements · moyenne
- analytics · revenu net vs brut et remboursements · Appfigures · moyenne
- analytics · alerte quand le revenu chute (via notifications) · haute
- analytics · phrases « En bref » pour la rétention et l'onboarding · moyenne
- finance · montant exact versé via Finance Reports API ASC (rapports financiers) · remplace l'estimation · haute
- finance · alerte « versement dans 3 jours » via notifications · moyenne
- finance · export CSV des mois fiscaux · moyenne
- finance · mettre à jour l'ancre du calendrier fiscal quand Apple/Appfigures publient 2027-2028 · moyenne
- paywalls · (fait 26/11) période, verdict, revenu par vue, CSV · import depuis RevenueCat · Superwall (guide de migration) · moyenne
- paywalls · segmentation par pays / version d'app · Qonversion, Adapty · moyenne
- paywalls · pages « Appolyn vs RevenueCat/Adapty/Superwall » honnêtes · Qonversion · moyenne
- paywalls · documenter `paywallPurchase(value:currency:)` dans la doc SDK et le dépôt appolyn-ios (copie à pousser) · haute
- reviews · (fait 27/11) tri, recherche, CSV, brouillons en lot · pagination au-delà de 200, modèles de réponse enregistrés, règles automatiques, alerte nouvel avis 1-2★ via notifications · Appbot/AppFollow/Appfigures · haute
- reviews · avis Google Play, MCP lecture des avis · AppFollow/Appbot · moyenne
- competitors · (fait 28/11) journal des changements + avis/jour · migration pour stocker sous-titre, description, notes de version dans `competitor_snapshots` · AppTweak ASO Intelligence · haute
- competitors · relevé serveur quotidien (cron) + alerte via notifications sur changement de prix/titre · AppFollow, Appfigures · haute
- competitors · comparaison côte à côte avec sa propre app · moyenne
- launch · (fait 30/11) étapes de conformité, « Comment faire », prochaine étape · date de lancement + compte à rebours (migration), auto-détection site/kit presse, rappels via notifications, modèles de posts Product Hunt/Show HN · haute
- content-ideas · (fait 01/12) étoile, brouillon de post en un clic · calendrier de la semaine, légende/hashtags dans le menu d'idées du cockpit, lien vers le post précis · moyenne
- site · (fait 02/12) carte « Prêt pour l'App Store » (adresses ASC + vérifications) · page Support dédiée, générateur de politique de confidentialité guidé, Smart App Banner, mur d'avis, vérification serveur des URL · haute
- press-kit · (fait 04/12) page presse publique /press, liste de contrôle, textes FR/EN, mail de pitch · ZIP des visuels, page presse en anglais, citations de presse éditables, analytics de visites (migration), mockups d'appareils · haute
- clients · (fait 05/12) carte d'acquisition : couverture de source + liens de campagne App Store · redirection /go/<canal> avec comptage (migration), alerte « source inconnue élevée », doc SDK de setSource · Branch/Linkrunner/Dub · moyenne
- notifications · (fait 06/12) opt-in par semaine/source/pays + conseils · alerte cloche « opt-in en baisse », envoi de push (clé APNs/OneSignal), opt-in par version d'app · OneSignal/Braze · moyenne
- SEO · (fait 07/12) générateur de politique de confidentialité iOS · version française, lien depuis la carte « Prêt pour l'App Store » (Site), hébergement de la politique sur le site d'app · Termageddon/CookieYes · moyenne
- health · (fait 08/12) page Santé + pilier Fraîcheur · Sentry/Crashlytics (stabilité), absence de score global chez les concurrents de nos fiches · fait
- health · historique du score (courbe, table + cron, migration à écrire) · haute
- health · pilier « avis sans réponse » via asc-proxy · moyenne
- health · alerte cloche : version de plus de 180 jours ou score en baisse · moyenne
- onboarding · (fait 09/12) ordre réel, période, CSV · segmentation par version/pays, utilisateurs perdus cliquables, calcul serveur au-delà de 8 000 événements, vérificateur de suivi des écrans · Mixpanel/PostHog · moyenne
- settings · (fait 10/12) pas à pas + diagnostics de la clé ASC · bouton « supprimer ma clé » (action edge function), alerte clé révoquée via notifications · haute
- SEO · (fait 11/12) checklist de soumission App Store · version française, liens vers articles de rejets, pages par motif de rejet · moyenne
