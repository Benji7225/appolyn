# Section `site` (site public d'app) — passage 15, 02/12/2026

## À quoi ça sert
Donner à l'indé un vrai site pour son app en un clic, alimenté par sa fiche App Store, avec les pages que
**Apple exige** : une URL d'assistance et une URL de politique de confidentialité (champs de la fiche de version
dans App Store Connect ; la marketing URL est facultative). En 30 secondes le dev veut : publier, avoir les
adresses à coller dans App Store Connect, être sûr de ne pas être rejeté pour une page manquante.

## Concurrents regardés (fiches et lignes de `concurrents/liste.csv`, extraits déjà relevés ; pas de nouvelle recherche web ce passage, la plupart des domaines sont bloqués)
- Carrd (page simple, gratuit puis ~9-19 $/an) : généraliste, ne lit pas la fiche App Store.
- Framer (10-30 $/mois par site) : design libre, aucun lien avec App Store Connect.
- AppLaunchFlow / NewAppLander (39 $ une fois) / Landico / AppLandr : page d'app générée depuis les assets ou l'URL du store ; aucun ne propose, dans ce qu'on a relevé, de vérifier les URL exigées par Apple.
- Landingsite.ai, Unicorn Platform, Launchrock, Waitlister : pages génériques ou d'attente.
Idées déjà notées dans `concurrents/idees.md` (section `site`) : lire la vraie fiche, pas de génération sans lien avec ASC.

## Ce qu'avait déjà Appolyn
Publication en un clic, rafraîchissement, interrupteur en ligne/masqué, personnalisation (textes, couleur, domaine),
pages annexes FAQ/Comment ça marche/Contact/Confidentialité/Conditions, JSON-LD, sitemap.

## Ce qui manquait
Le dev devait deviner les URL à donner à Apple (`/site/<slug>/contact`, `/privacy`) et ne savait pas si ses pages
étaient actives, si un e-mail de contact figurait sur la page de support, ou si la politique était encore le modèle.

## Fait (02/12/2026)
Carte **« Prêt pour l'App Store »** sur la page Site (`components/site/readiness-card.tsx`, logique pure dans
`lib/site-readiness.ts`) : les 3 adresses avec bouton Copier/Ouvrir et le champ App Store Connect correspondant ;
7 vérifications (site en ligne, Contact actif, e-mail de contact, Confidentialité active : bloquantes ; politique
relue, captures présentes, domaine perso : conseils), lien « Corriger » vers la bonne page. Gère le domaine perso.
Limite connue : on ne sait pas depuis la carte si le domaine perso est validé (rappel affiché).

## Reste / idées
- Page Support dédiée (aujourd'hui la page Contact sert d'URL d'assistance) ; générateur de politique de confidentialité guidé par questions (sans conseil juridique) ; lien Universal Links / Smart App Banner (`apple-itunes-app`) sur le site ; mur d'avis intégrable (Testimonial.to) ; auto-détection pour l'étape « site » de `launch` ; vérification d'URL côté serveur (HEAD) avant de recommander la copie.

## Pages légales par questionnaire, suppression de compte, app-ads.txt, llms.txt (12/12/2026, réseau coupé)

Preuve : `autopilote/specs/site.md` §A6 points 2, 3, 5, 6 (étude faite sur le Mac, pages ouvertes). Aucun site concurrent ouvert ce soir.
- Questionnaire à cases (confidentialité, conditions, suppression) avec aperçu en direct, texte libre possible : **Storepage** (`storepage-desktop-03..05`) et **Storestand**.
- Conditions : contrat standard d'Apple (lien) ou texte généré : §A6 point 3.
- Page « Supprimer mon compte » qui suit les étapes saisies, seulement si la case « compte » est cochée : **AppLander** (`applander-io-desktop-01..03`).
- `app-ads.txt` collé par le dev et `llms.txt` généré, à la racine du site : **Storestand**, **Storepage**, **AppLander**.
Code : `lib/site-legal.ts` (générateurs FR), `lib/site-pages.ts` (page `delete-account`, texte généré), `app/site/[slug]/app-ads.txt`, `llms.txt`, onglet « Pages annexes ». Stockage dans `published_sites.overrides` (legal, appAds) : aucune migration.
Limite : textes juridiques génériques, non relus par un juriste ; la structure des textes reprend celle de notre outil gratuit EN (`lib/privacy-policy.ts`), pas le texte d'un concurrent.
