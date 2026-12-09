# Carrd (carrd.co) — fiche du 2026-12-09

Méthode : aucun WebFetch tenté (consigne : sites éditeurs souvent ENOTFOUND). Tout vient d'extraits de WebSearch (7 requêtes : prix et paliers, docs et fonctions, avis et limites, histoire du fondateur sur Indie Hackers, intégrations, templates d'apps, changelog, alternatives). Point de départ : ligne Carrd de liste.csv, recoupée. Les pages carrd.co/docs remontent en extraits, parfois tronqués ou contradictoires. Aucune inscription faite. Information non retrouvée : « non trouvé ».

## Positionnement
- Constructeur de sites d'une seule page, très bon marché : landing, portfolio, lien en bio (tech.co/website-builders/carrd-review).
- Sources décrivant Carrd comme la façon la moins chère de publier une page unique, avec un plan gratuit jusqu'à trois sites (dev.to/devtoolpicks/framer-vs-webflow-vs-carrd-for-indie-hackers-in-2026-which-should-you-use-4m7f).
- Fondateur solo pseudonyme, AJ (ajlkn), qui avait déjà une expérience des templates (HTML5 UP, Pixelarity) ; premiers clients venus de ses projets précédents (indiehackers.com/podcast/087-aj-of-carrd ; indiehackers.com/post/dbeoP4bDlEL3zzsivdgj).
- Croissance « sans marketing en limitant les fonctions » selon le titre d'un article IH+ (indiehackers.com/post/dbeoP4bDlEL3zzsivdgj, lecture payante non faite).
- Revenu : environ 2 M USD d'ARR selon Indie Hackers (titre du post, 2023 cité par un commentateur) ; 30 000 USD par mois à l'époque du podcast de 2019 ; plus de 1 M USD d'ARR au moment d'un AMA IH (indiehackers.com/post/hi-im-aj-maker-of-carrd-and-after-2-5m-sites-1m-arr-and-a-funding-round-probably-time-for-an-ama-1b7fcf52fe). Estimation StarterStory : plus de 800 000 utilisateurs et 1,2 M de sites, 1,5 M USD par an (starterstory.com/stories/carrd-breakdown-287e625a-9fa9-452a-9f3c-b443c111a1f6), estimation indirecte.
- AJ a levé un petit tour de seed (titre de l'AMA IH ; résumé du podcast 228). Montant : non trouvé.
- Pas spécifique aux apps mobiles : aucun badge App Store natif trouvé (onepagelove.com et recherche).

## Fonctionnalités page par page
- Éditeur : sections qui simulent plusieurs pages sur un seul site (source tierce citée par la recherche), éléments, widgets, formulaires, icônes (carrd.co/docs/pro/features).
- Domaine personnalisé avec SSL Let's Encrypt (carrd.co, extrait).
- Formulaires personnalisés : connexion à Zapier, Make, n8n et Airtable, envoi vers une URL, paiements via Stripe Checkout (carrd.co/docs/pro/features, extrait).
- Widgets intégrables : Stripe, PayPal, Gumroad, Typeform, Facebook (carrd.co/docs/pro/features, extrait).
- Analytics optionnels : Google Analytics, Plausible, Matomo et autres ; PostHog Web Analytics ajouté le 28 avril 2026 pour Pro Standard et plus (carrd.co/docs/general/changelog, extrait).
- Pro Plus : protection par mot de passe, export des fichiers du site, URLs canoniques, variables (extrait de recherche d'un comparatif).
- Panneau Éléments pour naviguer dans la structure du site (changelog carrd.com, extrait, date non confirmée).
- Multipage, blog, CMS, e-commerce intégré : absents (tech.co ; ecommerce-platforms.com/articles/carrd-review).
- Templates d'app : « Dark Startup » (Zite, requiert Pro Plus) et un modèle « Mobile App Landing Page » (Pro Standard ou plus) ; « Worldy » à 19 USD sur Gumroad (onepagelove.com/dark-startup ; anticode.gumroad.com/l/carrd-template-for-mobile-app ; pixasquare.gumroad.com/l/ratha).
- Vitrine du fondateur : landingpagefor.carrd.co (extrait).

## Onboarding
- Plan gratuit utilisable sans carte ; essai gratuit de Pro incluant domaine personnalisé, sans carte (carrd.co/docs/pro/trial).
- Éditeur visuel à sections ; guides communautaires et tutoriels (nocode.mba/articles/carrd-guide-tutorial).
- Une application d'iOS peut être présentée en environ 30 minutes selon un guide tiers (superappp.com/blog/how-to-make-a-landing-page-for-your-app-2026).
- Apple exige une URL de support et une URL de politique de confidentialité dans App Store Connect ; Carrd peut les héberger, mais aucun gabarit dédié n'est confirmé (superappp.com, extrait).
- Documentation officielle : carrd.co/docs ; temps jusqu'à la première page publiée, parcours détaillé : non trouvé.

## Prix et paliers
- Free : 0 USD, trois sites, bandeau Carrd (liste.csv ; dev.to).
- Pro Lite : 9 USD par an (trois sites selon des sources, divergence sur la limite) ; sans domaine personnalisé ni formulaires ni widgets (carrd.co/docs/pro/plans ; landingi.com/carrd/pricing/).
- Pro Standard : 19 USD par an pour 10 sites ; domaine personnalisé, formulaires, widgets, Google Analytics, méta-balises, embeds, polices locales (carrd.co/docs/pro/plans ; onepagelove.com/carrd-pricing).
- Pro Plus : 49 USD par an pour 25 sites ; mots de passe, export, URLs canoniques, variables, formulaires de paiement Stripe (cartmango.com/carrd-review/ : « requires Pro Plus or higher »).
- Montée par nombre de sites : Pro Standard jusqu'à 599 USD pour 1 000 sites, Pro Plus jusqu'à 999 USD pour 1 000 sites (extrait de recherche d'un comparatif).
- Divergences : un guide donne 19 USD pour Pro Lite, un snapshot de carrd.co/pro montre Pro Standard à 69 USD pour un palier supérieur, un autre comparatif indique Google Analytics sur Pro Standard et un autre sur Pro Plus. Un suivi tiers signale un changement de page de prix fin octobre 2026 classé « fonction ajoutée », sans hausse (pricingsaas.com/companies/carrd/diffs/2026W44, extrait).
- Pas de paiement mensuel selon une source (via liste.csv). Conclusion : grille 0 / 9 / 19 / 49 par an probable, à vérifier sur carrd.co/pro.

## Intégrations et connecteurs
- Zapier, Make, n8n, Airtable via formulaires personnalisés (carrd.co/docs/pro/features).
- Paiements : Stripe Checkout ; widgets Stripe, PayPal, Gumroad (carrd.co/docs/pro/features).
- E-mail : Mailchimp via connecteurs tiers (Albato, Integrately) et non natif (albato.com/connect/carrd-with-mailchimp) ; Buttondown propose une intégration (buttondown.com/features/integrations/carrd).
- Analytics : Google Analytics, Plausible, Matomo, PostHog ; guide Fathom (usefathom.com/docs/integrations/carrd).
- Code embarqué via menu « Embed » (guide Fathom, extrait).
- Ecwid : intégration e-commerce documentée par Ecwid (support.ecwid.com/hc/en-us/articles/25228352598812, extrait).
- App Store, Google Play, RevenueCat, App Store Connect : non trouvé.

## Ce que les utilisateurs louent (sources)
- G2 : environ 4,5 sur 5 sur 34 avis ; Product Hunt : 4,8 sur 24 avis (g2.com/products/carrd/reviews ; producthunt.com/posts/carrd/reviews, extraits).
- Capterra (Australie) : 4,6 sur 5 sur 28 avis ; valeur pour l'argent 4,7, fonctions 4,2 (capterra.com.au/reviews/210119/carrd).
- Trustpilot : un avis juge Pro Standard « a steal » face à Wix ou Squarespace (uk.trustpilot.com/review/carrd.co).
- Presse : interface simple et prix très bas cités comme points forts (tech.co ; thectoclub.com/tools/carrd-review/).
- Fondateur : produit rapide, croissance sans marketing, solo (indiehackers.com).

## Ce qu'ils reprochent (sources)
- Une seule page : pas de site multipage (tech.co/website-builders/carrd-review).
- Pas de blog ni d'e-commerce (ecommerce-platforms.com/articles/carrd-review).
- SEO : un reviewer Capterra souhaite un SEO plus facile, par exemple balises H1 et H2 (capterra.com/p/210119/Carrd/reviews).
- Un blog tiers conseille Framer ou Webflow si le référencement organique compte (dev.to/devtoolpicks/framer-vs-webflow-vs-carrd-for-indie-hackers-in-2026-which-should-you-use-4m7f, opinion).
- Personnalisation limitée : un avis dit qu'un site complexe est impossible (thectoclub.com ; extrait).
- Fonctions clés derrière Pro, et plan à retenir confus entre Standard et Plus (cartmango.com ; extraits contradictoires).
- Pas d'outil de blog pour apps ni de lien App Store natif (voir Fonctionnalités).
- Reddit : aucun fil trouvé.

## Stratégie SEO (types de pages, outils gratuits, pages programmatiques, blog, mots-clés)
- Site officiel centré sur la page d'accueil, les docs (carrd.co/docs/*) et la galerie de templates ; blog marketing quasi absent (via liste.csv).
- Docs publiques très indexées : plans, fonctions Pro, essai, changelog (carrd.co/docs/pro/plans ; carrd.co/docs/general/changelog).
- Écosystème de templates tiers (Gumroad, Product Hunt, onepagelove) qui crée des liens et du contenu hors site (onepagelove.com/dark-startup ; producthunt.com/products/ultimate-carrd-landing-page-kit).
- Les sites créés avec Carrd portent un bandeau « Made with Carrd » sur le plan gratuit : canal viral implicite (liste.csv, bandeau).
- Dépendance aux comparatifs : onepagelove.com/carrd-pricing, landingi.com/carrd/pricing, pixpa.com/blog/best-carrd-alternatives, beehiiv.com/blog/carrd-alternatives, alternativeto.net/software/carrd/.
- Outils gratuits autonomes : non trouvé. Pages programmatiques : non trouvé.
- Mots-clés visibles : carrd pricing, carrd alternatives, carrd review, carrd template, one page website builder, carrd vs webflow.
- Volumes de trafic : non trouvé.

## Changelog récent
- 28 avril 2026 : prise en charge de PostHog Web Analytics pour Pro Standard et plus (carrd.co/docs/general/changelog, extrait).
- Mars 2026 : nouvelles icônes dont Fluxer, Foto, Furbooru (extrait).
- Min et Max sur les champs de date des formulaires personnalisés (extrait, date non précisée).
- Août 2026 : panneau Éléments (changelog carrd.com, extrait ; dates des deux copies du changelog incohérentes).
- Fin octobre 2026 : changement sur la page de prix classé « fonction ajoutée » par un traqueur tiers, sans détail (pricingsaas.com/companies/carrd/diffs/2026W44).
- Annonce « Carrd 4.0 » : non trouvée.

## Ce qu'Appolyn peut copier / faire mieux / éviter
- Copier : prix annuel très bas et lisible, plan gratuit puis Pro à 9 à 49 USD par an ; essai Pro sans carte ; changelog public ; docs indexées ; discipline de fonctions limitées qui garde le produit simple (indiehackers.com).
- Copier : galerie de templates et un écosystème tiers vendant des templates d'apps.
- Faire mieux : page d'app native (badges App Store et Google Play, captures, avis, liens profonds, QR code), politique de confidentialité et page de support prêtes pour App Store Connect, blog et multi-pages pour le SEO.
- Faire mieux : balises SEO et données structurées (SoftwareApplication) intégrées, ce que Carrd offre peu.
- Faire mieux : clarté du plan à choisir (un seul palier utile plutôt que trois qui divergent selon les sources).
- Éviter : bandeau gratuit qui nuit à la crédibilité d'une app ; fonctions clés derrière un palier haut sans message clair ; absence de blog.
- Surveiller : une page « Carrd pour apps », intégration stores, hausse de prix, passage au multipage.
- Concurrents proches de l'usage : Framer, Webflow (g2.com/compare/carrd-vs-framer ; g2.com/compare/carrd-vs-webflow).

## Domaines bloqués
- Aucun WebFetch tenté. carrd.co, g2.com, capterra.com lus uniquement via extraits de recherche, non ouverts. L'article IH+ sur les 2 M USD d'ARR est réservé aux abonnés (non lu).
- Aucun résultat Reddit.

## Sources
- https://carrd.co/docs/pro/plans (extrait)
- https://carrd.co/docs/pro/features (extrait)
- https://carrd.co/docs/pro/trial (extrait)
- https://carrd.co/pro (extrait)
- https://carrd.co/docs/general/changelog (extrait)
- https://carrd.com/docs/general/changelog (extrait)
- https://carrd.co/ (extrait)
- https://www.g2.com/products/carrd/reviews (extrait)
- https://www.capterra.com/p/210119/Carrd/reviews (extrait)
- https://www.capterra.com.au/reviews/210119/carrd (extrait)
- https://www.producthunt.com/posts/carrd/reviews (extrait)
- https://uk.trustpilot.com/review/carrd.co (extrait)
- https://tech.co/website-builders/carrd-review
- https://ecommerce-platforms.com/articles/carrd-review
- https://thectoclub.com/tools/carrd-review/
- https://cartmango.com/carrd-review/
- https://firstsiteguide.com/carrd-review/
- https://onepagelove.com/carrd-pricing
- https://landingi.com/carrd/pricing/
- https://www.joinsecret.com/carrd/pricing
- https://pricingsaas.com/companies/carrd/diffs/2026W44
- https://www.indiehackers.com/post/dbeoP4bDlEL3zzsivdgj
- https://www.indiehackers.com/podcast/087-aj-of-carrd
- https://www.indiehackers.com/post/hi-im-aj-maker-of-carrd-and-after-2-5m-sites-1m-arr-and-a-funding-round-probably-time-for-an-ama-1b7fcf52fe
- https://www.starterstory.com/stories/carrd-breakdown-287e625a-9fa9-452a-9f3c-b443c111a1f6
- https://onepagelove.com/dark-startup
- https://anticode.gumroad.com/l/carrd-template-for-mobile-app
- https://pixasquare.gumroad.com/l/ratha
- https://www.superappp.com/blog/how-to-make-a-landing-page-for-your-app-2026
- https://albato.com/connect/carrd-with-mailchimp
- https://buttondown.com/features/integrations/carrd
- https://usefathom.com/docs/integrations/carrd
- https://dev.to/devtoolpicks/framer-vs-webflow-vs-carrd-for-indie-hackers-in-2026-which-should-you-use-4m7f
- https://www.g2.com/compare/carrd-vs-framer
- https://www.pixpa.com/blog/best-carrd-alternatives
- https://alternativeto.net/software/carrd/
