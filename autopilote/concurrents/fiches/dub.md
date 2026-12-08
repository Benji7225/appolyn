# Dub (dub.co) — fiche du 2026-12-08

Méthode : un seul essai de WebFetch sur dub.co/pricing : ENOTFOUND (dub.co hors liste autorisée de la session). Aucune page éditeur lue en entier. Tout vient d'extraits de WebSearch (6 requêtes : prix, avis G2/Capterra/Reddit, deep links et SDK, outils gratuits et SEO, intégrations et partenaires, GitHub et licence). Point de départ : ligne Dub de liste.csv (lecture seule), complétée et recoupée. Les extraits de docs `.md` et de pages dub.co remontent via la recherche mais n'ont pas été ouverts. Aucune inscription faite. Là où une information n'a pas été retrouvée, c'est écrit « non trouvé ».

## Positionnement
- Plateforme open source de liens courts et d'attribution : liens de marque, analytics, deep links mobiles, suivi de conversions et programme de partenaires (dub.co/links, dub.co/partners ; TechCrunch, 2025-01-16, techcrunch.com/2025/01/16/dub-co-is-an-open-source-url-shortener-and-link-attribution-engine-packed-into-one, via liste.csv).
- Deux produits à tarification séparée : Dub Links (dub.co/pricing/links) et Dub Partners (dub.co/pricing/partners).
- Positionné comme alternative à Firebase Dynamic Links, arrêté le 25/08/2025 (dub.co/blog/firebase-alternative, via liste.csv).
- Catégorisation : G2 classe Dub dans « Affiliate Marketing Software », pas dans les raccourcisseurs de liens (g2.com/products/dub/reviews). Signe que le centre de gravité commercial se déplace vers le partenariat et l'affiliation.
- Open source : licence AGPLv3 selon le README du dépôt (raw.githubusercontent.com/dubinc/dub/main/README.md). Un miroir tiers indique que certaines parties exigent une licence commerciale (github.com/code/app-dub-agpl) ; à prendre avec prudence.
- Société : Dub Technologies, Inc. (miroir tiers, github.com/code/app-dub-agpl). Fondateur, effectif, levées : non trouvé dans cette session.
- Étoiles GitHub : environ 16 455 étoiles et 1 638 forks selon un agrégateur, date incertaine (repos.ecosyste.ms/hosts/GitHub/repositories/dubinc%2Fdub).
- Revenu : environ 1 M USD d'ARR en avril 2026 selon un tracker tiers sans source primaire (arr.club/dub) ; estimations modélisées contradictoires 4,1 M USD (startuphub.ai/startups/dub) et 1,1 M USD (prospeo.io/c/dub-co-revenue) (liste.csv). Fiabilité faible, ne pas citer comme fait. Ne pas confondre avec dub (dubapp.com).
- Chiffres de marque auto-déclarés sur dub.co/partners : plus de 2 M USD de paiements partenaires par mois et plus de 6 000 partenaires actifs (extrait de recherche, non vérifié).

## Fonctionnalités page par page
Descriptions tirées d'extraits de recherche ; pages éditeur non ouvertes.
- Liens courts (dub.co/links) : domaines personnalisés, analytics en temps réel, modèles UTM, générateur de QR code inclus dans le créateur de lien (dub.co/help/article/dub-link-builder ; dub.co/blog/new-link-builder).
- Link builder : création de lien avec UTM et QR code au même endroit (dub.co/blog/new-link-builder, extrait).
- Link-in-bio : sources contradictoires. Bitly (concurrent) dit que Dub laisse l'utilisateur le coder (bitly.com/blog/bitly-vs-dub/) ; un annuaire évoque des pages dub.co/nom. Non tranché.
- Deep links mobiles (dub.co/docs/concepts/deep-links/quickstart) : ouverture de l'app, repli vers le store, deferred deep linking (dub.co/docs/concepts/deep-links/deferred-deep-linking).
- Attribution des deep links : mesure des liens vers utilisateurs et revenus dans l'app (dub.co/docs/concepts/deep-links/attribution).
- SDK mobiles côté client : iOS (beta) via Swift Package Manager avec `Dub.setup` (clé publiable et domaine), React Native (beta) avec `trackOpen` ; Android « bientôt » (dub.co/docs/sdks/client-side-mobile/introduction). Une PR GitHub de docs est plus floue sur React Native (github.com/dubinc/docs/pull/232), donc provisoire.
- Guide de migration depuis Firebase Dynamic Links (dub.co/docs/concepts/deep-links/migrating-from-firebase, via liste.csv).
- Suivi de conversions (leads, ventes) via Stripe, Shopify, Segment (dub.co/docs/integrations).
- Dub Partners : programme d'affiliation avec inscription des partenaires, suivi des leads, conversions et paiements, récompenses forfaitaires ou en partage de revenus (dub.co/partners, extrait).
- API et SDK serveur, webhooks (webhook `link.clicked` cité sur dub.co/changelog/page/2, extrait). Détail des endpoints : non trouvé.
- Analytics mobiles détaillés (rétention, sessions, événements in-app) : non trouvé. Dub se limite à la couche lien et conversion.

## Onboarding
- Parcours d'inscription pas à pas : non trouvé (aucune inscription faite, site non lisible).
- Offre gratuite sans carte indiquée : « gratuit pour toujours » avec 25 nouveaux liens et 1 000 événements suivis par mois (dub.co/pricing/links, extrait).
- Essai gratuit de 14 jours sur les paliers payants selon un comparatif (extrait de recherche, première source non nommée).
- Documentation riche et indexable, avec index « Documentation Index » et versions `.md` (dub.co/docs/*.md) : bonne lisibilité pour les agents et assistants IA.
- Guides de démarrage rapide pour les deep links et pour Stripe (dub.co/docs/concepts/deep-links/quickstart ; dub.co/docs/integrations/stripe).
- Pour les partenaires : guide d'onboarding pas à pas et calendrier de paiement non trouvés.
- Support : G2 cite un support proactif (g2.com/products/dub/reviews). Canaux (Discord, chat) : non trouvé.

## Prix et paliers (sources divergentes)
Dub Links, comparatifs de septembre 2026 (extraits de recherche, dont dupple.com/tools/dub et fiches d'annuaires) :
- Free : 0 USD, 25 nouveaux liens par mois, 1 000 événements suivis par mois.
- Pro : 30 USD par mois, 3 utilisateurs, 1 000 nouveaux liens, 50 000 événements, 1 an de rétention, 10 domaines.
- Business : 90 USD par mois, 10 000 nouveaux liens, 250 000 événements, 10 utilisateurs, 100 domaines, 3 ans de rétention.
- Advanced : 300 USD par mois, 50 000 nouveaux liens, 1 M d'événements, 250 domaines, 20 utilisateurs, 5 ans de rétention, limites d'API relevées.
- Enterprise : sur devis, facturation annuelle.
Divergences :
- Pro à 27 USD sur un extrait de dub.co/pricing/links, Pro 25 USD annuel (snapshot mai 2026), Business 75 USD et Advanced 250 USD sans offre gratuite (frontdeskreview.com/software/link-shorteners/dub, juin 2026), Business 90 USD (toolradar.com/tools/dub-co/pricing, novembre 2026) (liste.csv).
- Le tableau de dub.co/pricing montre pour Business 5 000 liens courts par mois, contre 10 000 ailleurs (extrait de recherche).
- Conclusion : grille actuelle probablement 0 / 30 / 90 / 300, mais non lue sur la page éditeur. La grille a bougé plusieurs fois (dub.co/blog/new-pricing).
Dub Partners (dub.co/pricing/partners, extrait) : à partir de Business à 90 USD par mois, jusqu'à 2 500 USD de paiements partenaires par mois, 500 partenaires, frais de paiement de 5 % ; partenaires illimités sur Advanced.
Contraintes mobiles : deep links à partir de Pro selon le quickstart, attribution des deep links à partir de Business selon la page d'attribution (extraits de recherche, deux pages éditeur en contradiction) ; l'intégration Stripe est réservée à Business et plus.

## Intégrations et connecteurs
- Officielles et maintenues : Zapier, Make, Stripe, Shopify, Segment, WordPress, Raycast, Slack (dub.co/docs/integrations).
- Zapier : déclencheurs Dub Partners (inscription de partenaire, candidature, création de vente) (dub.co/integrations/zapier).
- Autres : Composio, Dropshare, plugin Craft CMS (dub.co/integrations/composio ; dub.co/integrations/dropshare ; plugins.craftcms.com/dub/changelog).
- Mobile : SDK iOS et React Native en beta, Android absent (dub.co/docs/sdks/client-side-mobile/introduction).
- RevenueCat, App Store Connect, Google Play, AppsFlyer, Adjust, Firebase (hors migration) : non trouvé.
- Auto-hébergement du cœur open source (github.com/dubinc/dub).

## Ce que les utilisateurs louent (sources)
- G2 : note 4,9 sur 23 avis. Points les plus cités : installation facile, support proactif, suivi simple, tableau de bord intuitif, analytics en temps réel (g2.com/products/dub/reviews).
- SaaSworthy : 5/5 sur 14 notes ; un avis de mars 2024 provenant de Trustpilot décrit la migration de plus de 5 000 liens (saasworthy.com/product/dub-co/reviews).
- Presse : TechCrunch salue le mélange raccourcisseur open source et moteur d'attribution (2025-01-16).
- Reddit, Product Hunt, Capterra : aucun avis trouvé sur Dub lui-même (Capterra remonte Dubb, produit différent).

## Ce qu'ils reprochent (sources)
- G2 : cher (2 avis), conversion à améliorer (1 avis), gestion des liens à améliorer (1 avis) (g2.com/products/dub/reviews). Échantillon petit.
- Concurrents : moins d'outils SDK que Branch ou AppsFlyer (u2l.ai/blog/firebase-dynamic-links-alternative, source concurrente) ; Bitly dit que le link-in-bio est à coder soi-même (bitly.com/blog/bitly-vs-dub/, source concurrente).
- Mobile : Android non supporté et SDK en beta (dub.co/docs/sdks/client-side-mobile/introduction) ; fait documentaire, pas un reproche d'utilisateur.
- Grille tarifaire instable et exigences de plan contradictoires entre pages (voir Prix).
- Licence mixte : AGPL plus parties commerciales (github.com/code/app-dub-agpl, tiers).
- Aucun avis d'indie dev mobile trouvé.

## Stratégie SEO (types de pages, outils gratuits, pages programmatiques, blog, mots-clés)
- Pages produit séparées par usage : dub.co/links, dub.co/partners, dub.co/solutions, dub.co/integrations/<outil> (une page par intégration, dont Stripe, Zapier, Composio, Dropshare).
- Pages de prix par produit : dub.co/pricing/links, dub.co/pricing/partners.
- Centre d'aide indexé : dub.co/help/article/* (ex. dub-link-builder, pro-plan, dub-links).
- Docs publiques très indexées avec versions `.md` : dub.co/docs/concepts/deep-links/*, dub.co/docs/sdks/*.
- Blog et changelog publics : dub.co/blog (catégorie company), dub.co/changelog (pagination, ex. page/2) ; articles cités : new-pricing, new-link-builder, firebase-alternative.
- Page de capture d'un mot-clé de migration : « Firebase Dynamic Links alternative » (dub.co/blog/firebase-alternative ; docs de migration).
- Outils gratuits : QR code et UTM intégrés au créateur de lien, pas de pages d'outil autonomes vérifiées (dub.co/blog/new-link-builder). Pages programmatiques massives : non trouvé.
- Présence sur annuaires et comparatifs : AlternativeTo (alternativeto.net/software/dub, avec plus de 12 pages d'alternatives), G2, SaaSworthy, Product Hunt via tiers, pages « vs » de concurrents (t.ly/compare/tly/dub, bitly.com/blog/bitly-vs-dub/).
- Effet GitHub : dépôt public populaire, source de liens entrants et de confiance (github.com/dubinc/dub).
- Mots-clés visibles : link shortener, open source URL shortener, link attribution, Firebase Dynamic Links alternative, deep links, affiliate program software, partner program.
- Volumes de trafic : non trouvé.

## Changelog récent
- Page publique dub.co/changelog (pagination) : seule trace retrouvée, une entrée sur le webhook `link.clicked`, non datée (dub.co/changelog/page/2, extrait).
- Aucune entrée 2026 sur les SDK ou l'attribution retrouvée dans cette session.
- Repères datés : janvier 2025 couverture TechCrunch ; 25/08/2025 fin de Firebase Dynamic Links (contexte de la migration) ; mai 2026 snapshot Pro 25 USD ; juin 2026 revue Business 75 / Advanced 250 ; septembre 2026 grille 30 / 90 / 300 ; novembre 2026 Business 90 USD.
- Statut des SDK : iOS et React Native en beta, Android à venir (docs indexées, date non trouvée).

## Rapport avec Appolyn
- Recoupement : section acquisition/liens d'Appolyn (liens de campagne, deep links vers l'App Store, attribution des installs). Dub est la référence open source dans ce couloir, et son virage vers l'affiliation (Dub Partners) ouvre une piste « programme de parrainage d'app ».
- Copier : docs avec version `.md` lisible par les IA ; une page par intégration ; guide de migration ciblant un produit arrêté (Firebase) ; offre gratuite lisible ; QR code et UTM natifs dans le créateur de lien ; dépôt public comme canal de confiance.
- Faire mieux : couverture indie iOS de bout en bout (lien, install, abonnement RevenueCat, revenu), Android et SDK stables, tarif lisible et stable, lien entre campagnes et ASO ; Dub ne couvre ni store ni avis ni mots-clés.
- Éviter : exigences de plan contradictoires entre pages ; grille tarifaire qui change souvent ; licence mixte floue ; SDK en beta sans calendrier.
- Surveiller : sortie du SDK Android, sortie de beta iOS, intégration RevenueCat ou App Store Connect, évolution des prix (les deep links à Pro ou Business), part de l'affiliation dans le produit.
- Risque de confusion de marque avec dub (dubapp.com) et Dubb (capterra).

## Domaines bloqués
- dub.co : ENOTFOUND (un essai de WebFetch). À autoriser dans le réseau de la session pour lire les pages prix, docs et changelog.
- Non essayés : g2.com, github.com, capterra.com (lus uniquement via extraits de recherche).

## Sources
- https://dub.co/pricing (non lu, ENOTFOUND)
- https://dub.co/pricing/links (extrait)
- https://dub.co/pricing/partners (extrait)
- https://dub.co/blog/new-pricing (extrait)
- https://dub.co/blog/new-link-builder (extrait)
- https://dub.co/blog/firebase-alternative (via liste.csv)
- https://dub.co/blog (extrait)
- https://dub.co/changelog/page/2 (extrait)
- https://dub.co/help/article/dub-link-builder (extrait)
- https://dub.co/help/article/pro-plan (extrait)
- https://dub.co/links (extrait)
- https://dub.co/partners (extrait)
- https://dub.co/solutions (extrait)
- https://dub.co/integrations/zapier (extrait)
- https://dub.co/integrations/stripe (extrait)
- https://dub.co/docs/integrations (extrait)
- https://dub.co/docs/integrations/stripe.md (extrait)
- https://dub.co/docs/concepts/deep-links/quickstart (extrait)
- https://dub.co/docs/concepts/deep-links/attribution (extrait)
- https://dub.co/docs/concepts/deep-links/deferred-deep-linking (extrait)
- https://dub.co/docs/concepts/deep-links/migrating-from-firebase (via liste.csv)
- https://dub.co/docs/sdks/client-side-mobile/introduction (extrait)
- https://github.com/dubinc/dub
- https://raw.githubusercontent.com/dubinc/dub/main/README.md (extrait)
- https://github.com/dubinc/docs/pull/232 (extrait)
- https://github.com/code/app-dub-agpl (miroir tiers)
- https://repos.ecosyste.ms/hosts/GitHub/repositories/dubinc%2Fdub
- https://www.g2.com/products/dub/reviews
- https://www.saasworthy.com/product/dub-co/reviews
- https://alternativeto.net/software/dub
- https://bitly.com/blog/bitly-vs-dub/ (concurrent)
- https://t.ly/compare/tly/dub (concurrent)
- https://dupple.com/tools/dub
- https://frontdeskreview.com/software/link-shorteners/dub
- https://toolradar.com/tools/dub-co/pricing
- https://u2l.ai/blog/firebase-dynamic-links-alternative (concurrent)
- https://techcrunch.com/2025/01/16/dub-co-is-an-open-source-url-shortener-and-link-attribution-engine-packed-into-one
- https://arr.club/dub ; https://startuphub.ai/startups/dub ; https://prospeo.io/c/dub-co-revenue
- https://plugins.craftcms.com/dub/changelog
