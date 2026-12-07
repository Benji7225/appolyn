# fastlane — fiche du 2026-12-07

Méthode : WebFetch sur docs.fastlane.tools et connortumbleson.com : ENOTFOUND (domaines à autoriser dans les paramètres réseau, un seul essai chacun). Lus : page GitHub fastlane/fastlane (étoiles, outils), page GitHub des releases (6 dernières versions, sans année affichée). Le reste vient d'extraits de WebSearch (3 requêtes) : opencollective.com/fastlane/updates, issues.ecosyste.ms, mintlify.com, buildkite.com, Packt et miroirs GitHub. Reddit : aucun fil trouvé. Point de départ : ligne fastlane de liste.csv (date_verif 2026-11-23). Aucune inscription faite, aucun git exécuté.

## Positionnement
- Outil open source (licence MIT) pour automatiser build et publication d'apps iOS et Android ; description du dépôt : « The easiest way to automate building and releasing your iOS and Android apps » (github.com/fastlane/fastlane).
- Outil en ligne de commande Ruby, local ou sur CI ; reste l'usage standard de signature et d'upload en CI auto-gérée (liste.csv, citant expo.dev/blog/best-ci-cd-for-mobile-apps et capawesome.io/docs/blog/comparing-ci-cd-platforms-for-ios-apps).
- Dépôt : 42,6k étoiles, 6,1k forks, 41 PR ouvertes (github.com/fastlane/fastlane, lu le 2026-12-07). Issues ouvertes : 499 sur la page GitHub, 668 selon un miroir cité par la recherche (issues.ecosyste.ms). Divergence, non tranchée.
- Gouvernance : sous la Mobile Native Foundation (Linux Foundation), transfert terminé début 2026 (opencollective.com/fastlane/updates, via liste.csv).
- Financement : Google a cessé de financer fin 2021, maintenance par bénévoles (connortumbleson.com/2025/12/01/a-history-of-fastlane, extrait de recherche, page non lue).
- Revenu : non applicable. Budget annuel Open Collective estimé à 375 $, solde 149,59 $ (opencollective.com/fastlane, via liste.csv, non revérifié).
- Rapport avec Appolyn : outil en ligne de commande pour développeur à l'aise avec Ruby et CI ; ne couvre ni analytics, ni avis, ni ASO, ni revenus.

## Fonctionnalités (outils par outil)
Descriptions issues d'extraits de recherche, pas de la doc officielle (non lue).
- deliver : envoie binaire, captures et métadonnées vers l'App Store avec une seule commande (extrait de recherche, miroirs GitHub et Packt). Version 2.241.1 : tailles de captures iPhone Duo ajoutées (github.com/fastlane/fastlane/releases).
- pilot : gère testeurs et builds TestFlight depuis le terminal (extrait de recherche).
- match : synchronise certificats et profils de provisioning dans une équipe, stockage partagé (extrait de recherche). Version 2.240.1 : envoi immédiat des certificats vers le stockage (releases).
- snapshot : capture automatique de screenshots localisés iOS (extrait de recherche). Version 2.241.1 : noms d'appareils iPhone 18 Pro (releases).
- frameit : habille les captures dans des cadres d'appareils (extrait de recherche). Version 2.242.0 : support des cadres iPhone Duo (releases).
- supply : équivalent Android de deliver, envoi vers Google Play (extrait de recherche).
- Autres dossiers listés sur GitHub : cert, gym, scan, screengrab, sigh, precheck, produce, spaceship, trainer, pem, credentials_manager, fastlane_core (github.com/fastlane/fastlane) ; rôles non décrits sur la page lue.
- Usage type : lane Fastfile qui enchaîne match, snapshot, frameit, gym puis deliver ; lane bêta avec pilot (extrait de recherche).
- Interface graphique, métriques, revenus, avis, ASO : non trouvé (liste.csv indique « pas d'UI, pas de métriques ni de revenus »).

## Onboarding
- Installation et prise en main sur docs.fastlane.tools : page non lue (ENOTFOUND).
- Prérequis connus : Ruby 3.1 minimum depuis 2.239.0, Ruby 3.3 ou plus conseillé (opencollective.com/fastlane/updates/ruby-3-1-is-now-required-september-2026-update).
- Configuration par un fichier Fastfile (liste.csv : courbe Ruby/Fastfile et signature complexes).
- Guide de dépannage tiers pour CI hébergée (buildkite.com/docs/agent/buildkite-hosted/macos/troubleshooting-fastlane) : sous Ruby 3.4+ les gems mutex_m et abbrev ne sont plus des gems par défaut ; sous Ruby 3.5+ ostruct doit être ajouté.
- Temps de mise en route, support officiel : non trouvé.

## Prix et paliers
- Gratuit, licence MIT ; aucun palier payant (liste.csv, opencollective.com/fastlane).
- Dons Open Collective de 5 à 50 $ (liste.csv).
- Coût indirect : machine macOS ou minutes de CI, non chiffré ici.

## Intégrations et connecteurs
- CI : Codemagic, Bitrise, CircleCI (circleci.com/docs documente fastlane, via liste.csv des autres fiches), Buildkite (buildkite.com/docs).
- BetaDrop se déclare compatible fastlane (listing AlternativeTo, via liste.csv) ; Emerge Tools propose un plugin fastlane (blog.bikemap.net, via liste.csv).
- Stores : App Store Connect, TestFlight, Google Play via deliver, pilot, supply.
- Alternatives citées : EAS d'Expo, Codemagic, Bitrise, Xcode Cloud (expo.dev/blog/best-ci-cd-for-mobile-apps, source avec biais vendeur) ; App Store Connect CLI (github.com/rudrankriyam/App-Store-Connect-CLI).

## Ce que les utilisateurs louent
- Standard de fait pour signature, screenshots et upload aux stores (liste.csv).
- Forte base installée : 42,6k étoiles, 6,1k forks (github.com/fastlane/fastlane).
- Gratuit et open source sous licence MIT.
- Avis G2, Capterra, Product Hunt : non trouvé.

## Ce qu'ils reprochent (avis réels, GitHub, maintenance 2026)
- Reddit : aucun fil trouvé. G2 et Capterra : non trouvé. Aucun avis d'utilisateur direct lu ; les points ci-dessous viennent de sources projet et de tiers.
- Courbe Ruby et Fastfile, signature complexe, pas d'UI (liste.csv ; jugement de synthèse, non un avis nominatif).
- Ruptures liées à Ruby : fastlane 2.235.0 abandonne Ruby 2.7 (opencollective.com/fastlane/updates/the-end-of-ruby-2-june-2026-update) ; 2.239.0 abandonne Ruby 3.0, et la mainteneuse ou le mainteneur prévoit de passer à Ruby 3.4 en abandonnant 3.1 et 3.2 d'ici 6 à 8 mois (opencollective.com/fastlane/updates/ruby-3-1-is-now-required-september-2026-update).
- Casses sous Ruby récents (mutex_m, abbrev, ostruct) documentées par Buildkite (voir Onboarding).
- Maintenance : bénévolat depuis 2021 (connortumbleson.com, extrait). Activité sur le mois précédant la mise à jour de septembre 2026 : 24 PR fusionnées, 12 contributeurs, 19 issues closies (opencollective.com). Délai moyen de clôture des issues : environ 2 mois (issues.ecosyste.ms, extrait).
- Article « Breaking changes vs infinite support » (connortumbleson.com/2026/03/09), page non lue : contenu non vérifié.
- Annonce de dépréciation du projet : aucune trouvée.

## Stratégie SEO (docs, pages)
- Documentation officielle docs.fastlane.tools (pages « actions » avec bandeau d'installation, vues en résultat de recherche) : structure non lue, ENOTFOUND.
- Site fastlane.tools : non lu.
- Pages tierces fortes : miroirs et forks GitHub avec le README « deliver • snapshot • frameit • pem • sigh... », mintlify.com/fastlane/fastlane (doc non officielle indexée), rubydoc.info, ruby-toolbox.com, AUR (aur.archlinux.org/packages/fastlane), codetriage.com.
- Comparatifs de CI qui citent fastlane : expo.dev, capawesome.io, stackshare.io/stackups/codemagic-vs-fastlane (via liste.csv).
- Blog et mises à jour : opencollective.com/fastlane/updates (publications mensuelles).
- Outils gratuits, pages programmatiques, mots-clés ciblés : non trouvé.

## Changelog récent (releases GitHub ; l'année n'est pas affichée sur la page, 2026 déduite du recoupement avec les billets Open Collective de juin et septembre 2026)
- 2.242.0 (16 novembre) : suppression des actions hockey et typetalk, `lanes --json` n'émet que du JSON, cadres iPhone Duo pour frameit, nouvelle API d'exécution de commandes.
- 2.241.2 (26 octobre) : correctifs de sécurité pour spaceship, Fastlane.Swift et match ; sigh n'installe plus les profils hors macOS.
- 2.241.1 (15 octobre) : retour en arrière sur les clés API App Store Connect pour produce, tailles de captures iPhone Duo pour deliver, noms iPhone 18 Pro pour snapshot.
- 2.241.0 (10 octobre) : durcissements de sécurité (échappement des arguments shell, masquage des valeurs sensibles), dépréciations (install_xcode_plugin, splunkmint, apteligent, lcov, xcode_server_get_assets), upload_to_testflight envoie le binaire de gym.
- 2.240.1 (15 septembre) : gem cgi pour Ruby 4, match envoie les certificats immédiatement.
- 2.240.0 (14 septembre) : correction de faux échecs à l'envoi TestFlight, nouvelle option disallow_xcodebuild_settings_lookup pour gym, scan et snapshot.
- Rythme : releases mensuelles (opencollective.com/fastlane/updates/monthly-releases, via liste.csv). La page releases de GitHub n'a pas affiché de « dernière release » sur la page principale.

## Rapport avec Appolyn (publication metadata et screenshots)
- Chevauchement direct : deliver (métadonnées, captures, binaire), snapshot et frameit (captures localisées et cadres) couvrent la publication de fiche ; supply fait de même pour Google Play.
- Différence : fastlane exécute, il ne conçoit ni ne mesure. Pas d'ASO, pas de traduction en 22 langues, pas d'analytics, pas d'avis IA.
- Idée d'intégration : Appolyn peut exporter des métadonnées et captures dans la structure de dossiers attendue par deliver (hypothèse de produit, non vérifiée dans la doc) ou s'appuyer sur fastlane pour l'upload.
- À copier : modèle de lanes composables, sortie JSON pour CI (`lanes --json`), prise en compte rapide des nouveaux appareils (iPhone Duo, iPhone 18 Pro).
- À faire mieux : interface sans Ruby, métriques, reprise des rejets, aide à la signature.
- À éviter : dépendance à la maintenance bénévole sans plan B ; conserver une alternative via l'API App Store Connect (cf. App Store Connect CLI).
- Surveiller : transfert Mobile Native Foundation, passage à Ruby 3.4, état des issues ouvertes.

## Points douteux
- Nombre d'issues ouvertes : 499 (GitHub) contre 668 (miroir).
- Année des releases non affichée ; 2026 déduite.
- Rôles des outils tirés de miroirs et de résumés de recherche, pas de docs.fastlane.tools.
- Aucun avis utilisateur direct (Reddit, G2) trouvé.

## Sources
- https://github.com/fastlane/fastlane
- https://github.com/fastlane/fastlane/releases
- https://opencollective.com/fastlane/updates
- https://opencollective.com/fastlane/updates/the-end-of-ruby-2-june-2026-update
- https://opencollective.com/fastlane/updates/ruby-3-1-is-now-required-september-2026-update
- https://opencollective.com/fastlane/updates/monthly-releases
- https://issues.ecosyste.ms/hosts/GitHub/repositories/fastlane%2Ffastlane
- https://connortumbleson.com/2025/12/01/a-history-of-fastlane/ (non lu)
- https://connortumbleson.com/2026/03/09/breaking-changes-vs-infinite-support/ (non lu)
- https://buildkite.com/docs/agent/buildkite-hosted/macos/troubleshooting-fastlane
- https://www.mintlify.com/fastlane/fastlane/tools/overview
- https://docs.fastlane.tools (non lu, ENOTFOUND)
- https://expo.dev/blog/best-ci-cd-for-mobile-apps
- https://capawesome.io/docs/blog/comparing-ci-cd-platforms-for-ios-apps
- https://github.com/rudrankriyam/App-Store-Connect-CLI
