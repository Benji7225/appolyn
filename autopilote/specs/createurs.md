# Espace créateurs (partenariats UGC) : étude des concurrents

Étude du 12/12/2026, faite sur le Mac. Demande de Benjamin : « un espace de partenariat où les créateurs parlent avec le
créateur de l'app, comme mon Discord ». Aujourd'hui il gère ses créatrices UGC sur Discord (salons, fils, briefs). Le
but : vivre dans Appolyn sans Discord ni autre outil.

Règle suivie : on n'invente rien. Chaque élément ci-dessous dit qui le fait le mieux, comment, et où on l'a vu.
Captures et textes bruts : `/Users/ordibenj/appolyn-replay-scratch/createurs/ref/` (noté `ref/`).

## 0. Son vrai modèle (Vision), repris comme réglages par défaut

| Réglage | Valeur de Benjamin | Où ça vit dans Appolyn |
|---|---|---|
| Paiement aux vues | 1 € les 1 000 vues, dès 10 000 vues, plafond 300 € par vidéo | `rate_per_1k = 1`, `min_views = 10000`, `max_payout = 300` (valeurs par défaut du formulaire) |
| Accès à l'app | offert par un code créateur (`VISIONCREATEUR`) | champ « Code offert » de la campagne, montré au créateur accepté |
| Compte | une créatrice = un compte TikTok dédié | case « Un compte TikTok dédié par créateur », cochée par défaut ; un même @ ne peut pas servir deux fois dans une campagne |
| Lien de suivi | `visionbreak.app/<4 chiffres>` | code de 4 chiffres tiré au hasard par créateur, lien `<ton domaine>/<code>` ou lien Appolyn qui compte les clics |

## 1. Qui on a ouvert, et pour quoi

| Acteur | Ce qu'il fait le mieux | Adresses ouvertes | Captures |
|---|---|---|---|
| **Whop Content Rewards** | Campagne payée aux 1 000 vues : formulaire, budget, seuil, plafond, file de soumissions, validation, refus motivé | docs.whop.com/memberships-and-access/third-party-apps/content-rewards.md ; whop.com/blog/set-up-content-rewards/ ; whop.com/blog/whop-content-rewards/ ; whop.com/content-rewards-terms-of-service/ ; whop.com/content-rewards/ | `ref/whop-cr-*.png` (8 captures officielles du blog Whop), `ref/whop-content-rewards.png` |
| **Content Rewards** (contentrewards.com, place de marché du clipping) | Règles fines : fenêtre de 30 jours, seuil, plafond, comptes connectés et vérifiés, statuts | contentrewards.com/faqs.md ; contentrewards.com/articles/how-brands-pay-creators-per-1000-views ; contentrewards.com/ | `ref/contentrewards-accueil.png`, `ref/contentrewards-faq.png` |
| **Vyro** (clipping, MrBeast) | Même modèle aux vues (3 $/1 000 vues) ; confirme le parcours lien → vues vérifiées | vyro.com ; opus.pro/blog/mrbeasts-vyro | `ref/vyro-accueil.png` |
| **Discord** | Salons, fils, rôles, salons privés | support.discord.com/hc/en-us/articles/4403205878423-Threads-FAQ ; …/214836687-Role-Management-101 ; docs.discord.com/developers/topics/threads | `ref/discord-threads-faq.png` (+ `.txt`), `ref/discord-roles.png` (+ `.txt`) |
| **Dub Partners** | Liste des partenaires et leurs statuts, candidatures, page d'un partenaire (liens, codes, paiements), messagerie à 3 panneaux, registre des paiements | dub.co/help/article/managing-program-partners.md ; …/program-applications.md ; …/messaging-partners.md ; …/partner-payouts | `ref/dub-*.png` (8 captures officielles) |
| **Billo** | Brief vidéo : durée, format, exemples (3 liens), exigences | intercom.help/billoapp/en/articles/4825120-how-to-create-a-brief | `ref/billo-brief-*.png`, `ref/billo-accueil.png`, `ref/billo-comment.png` |
| **Insense** | Brief : « What should creators do? » pré-rempli, « Don'ts », question de sélection | help.insense.pro/4339 ; help.insense.pro/article/4336 ; help.insense.pro/article/4337 | `ref/insense-brief-*.png`, `ref/insense-accueil.png` |
| **Collabstr** | Candidature (pitch, réponse aux questions, « J'accepte »), onglets des candidats, refus | collabstr.com/help/post-a-campaign ; …/review-and-hire-campaign-applicants ; …/apply-to-a-campaign | `ref/collabstr-*.png` (+ `.txt`) |
| **Refersion** | Code par affilié (« Promotion Methods ») | support.refersion.com/en/articles/1064024-how-to-create-coupon-codes | `ref/refersion-*.png` |
| **Superfiliate**, **Impact** | Lien et page par créateur, tableau de bord du créateur (vu, retenu Dub qui est plus net) | superfiliate.com ; impact.com/creator/ | `ref/superfiliate-accueil.png`, `ref/impact-createurs.png` |

## 2. Fonctionnalité par fonctionnalité : acteur retenu, pourquoi, comment

### 2.1 Campagne (côté développeur)

- **Formulaire de campagne : Whop.** C'est le seul acteur qui paie aux vues avec seuil ET plafond, exactement le modèle de
  Benjamin. Champs de Whop (docs) : nom (vu par les créateurs), type (Clipping / UGC), catégorie, budget, « Reward rate »
  par 1 000 vues, « Minimum payout » (montant qu'une vidéo doit gagner avant d'entrer en revue : 3 $ et 6 $ = 2 000 vues),
  « Maximum payout » (protège le budget), « Flat fee bonus » (optionnel), plateformes acceptées, « Available content »
  (lien de document partageable), « Requirements ». Appolyn reprend ces champs. Différence assumée : le seuil se règle
  en **vues** (Benjamin raisonne « dès 10 000 vues ») et on affiche l'équivalent en euros, comme l'exemple de Whop.
- **Brief : Insense + Billo.** Insense pré-remplit « What should creators do? » (« Main content messaging: / Main
  product features: Feature 1, 2, 3 / Required actions: », `ref/insense-brief-video-asset2.png`) et ajoute « Don'ts »
  (optionnel). Billo limite les exemples à **3 liens** (« Content examples: Up to 3 links ») et rappelle que tout doit
  être dans le brief, pas dans le chat (« Share key script or requirement details outside Billo… cannot guarantee »).
  Appolyn : brief pré-rempli en français, « À éviter », 3 exemples de vidéos maximum, et la phrase de Billo/Content
  Rewards en aide (« ce qui n'est pas dans le brief ne peut pas motiver un refus »).
- **Règles affichées en pastilles : Whop** (« REQUIREMENTS : Must tag @ourbusiness in the post description »,
  `ref/whop-cr-SubmissionsButton.png`).
- **Question de sélection : Insense** (une question, optionnelle, `ref/insense-brief-screening.png`) ; Billo et
  Collabstr font pareil (jusqu'à 10 chez Collabstr). On garde une question, comme Insense.
- **Accès : Dub** (« auto-approve » dans les réglages, non recommandé) et Billo (« Public » / « Invite-only »).
  Appolyn : « Sur candidature » par défaut, « Ouvert : acceptation automatique » en option.
- **Statuts de campagne : Whop** (« Pending budget » puis « Active », « Runs until budget is spent ») et Content Rewards
  (« scheduled, active, or paused »). Appolyn : Brouillon, Active, En pause, Terminée (pas de dépôt d'argent : Appolyn ne
  paie rien).
- **Carte de campagne dans la liste : Whop** (`ref/whop-cr-UsedCR.png`) : visuel, titre, « Runs until budget is spent »,
  barre « $121.55 of $1,000.00 to be paid out » + pourcentage, puis Reward / Category / Type / Views, « 1 submissions »,
  « Review 0 open ». Copié tel quel (sans visuel : l'icône de l'app).
- **Page de campagne : Whop** (`ref/whop-cr-SubmissionsButton.png`) : gros bouton « See submissions (n) », PAID OUT et TIME
  LEFT avec barres, pastilles REWARD / CONTENT TYPE / MAX PAYOUT / PLATFORMS, REQUIREMENTS, puis boutons en bas (Edit,
  Archive). Copié.
- **Lien d'invitation public : Whop** (la campagne est une page publique où l'on rejoint) + **Collabstr** (le créateur lit
  le brief avant de postuler). Adresse : `appolyn.io/createurs/<identifiant>`.
- **Fenêtre de gains : Content Rewards** (« A clip usually earns for 30 days after you submit it »). Réglage par défaut
  30 jours.

### 2.2 Créateurs

- **Liste et statuts : Dub** (Approved, Invited, Declined, Archived, Banned, Deactivated) + onglets de candidatures de Dub
  (Pending, Approved, Rejected, Unverified) et de Collabstr (Applicants, Shortlisted, Invited, Messaged, Hired, Archived).
  Appolyn garde le cœur commun : **En attente, Acceptés, Refusés, Bannis**, avec compteur sur chaque onglet (Whop met aussi
  un compteur par onglet).
- **Candidature : Collabstr** (« Price », pitch de 100 à 1 000 caractères, réponses aux questions, « I agree to the above
  requirements », « Submit Application ») et Dub (site et réseaux déclarés). Appolyn : nom, @TikTok, pays, pitch, réponse à
  la question, case « J'ai lu le brief et j'accepte les règles ». Pas de prix proposé : la rémunération est fixée aux vues.
- **Refus : Dub** (« Reason for rejection », partagé au candidat) et Collabstr (« Choose a reason, then click Decline »).
  **Bannir : Whop** (« Also ban this user for botting » : rejette toutes ses soumissions).
- **Compte TikTok déclaré, vérifié par connexion : Content Rewards** (« Creators can submit only from social accounts they
  have connected and verified », « Verified at the source… secure platform connections », `ref/contentrewards-accueil.png`)
  et Whop (CGU : « connect their social media accounts »). Appolyn : le @ est déclaré à la candidature (non vérifié), puis
  le créateur connecte son TikTok (OAuth) depuis son espace : le compte devient « vérifié ».
- **Une vidéo doit venir du compte déclaré : Content Rewards** (refus pour « wrong platform », « reused content »).
  Appolyn refuse à la soumission un lien publié par un autre @ et un lien déjà soumis.
- **Lien et code par créateur : Dub** (page du partenaire : tableau « Links » avec Clicks / Leads / Conversions, et
  « Discount codes » avec « Create code », `ref/dub-partenaire-vue.png`) + **Refersion** (un code rattaché à un affilié,
  « Promotion Methods », `ref/refersion-methodes-promotion.png`). Domaine perso du programme : Dub (`getacme.link/lauren`).
  Appolyn : code de 4 chiffres par créateur (modèle de Benjamin), lien `<domaine>/<code>` ou lien Appolyn
  `appolyn.io/r/<campagne>/<code>` qui compte les clics et renvoie vers l'App Store avec `ct=c<code>` (lisible dans App
  Store Connect > Campagnes) ou vers l'écran « utiliser un code ».
- **Fiche d'un créateur : Dub** : en-tête de chiffres (Clicks, Leads, Sales, Revenue, Commissions, Net revenue), onglets
  Links / Payouts / Comments, panneau Profil (pays, réseaux, réponse à la candidature, « Partner since »). Appolyn :
  Vues, Vidéos validées, Gagné, Payé, Reste dû ; lien et code ; vidéos ; paiements ; candidature.

### 2.3 Vidéos soumises

- **File de validation : Whop** (`ref/whop-cr-Submissions.png`) : en-tête « Submissions n » et « Budget $0 of $1,000.0 paid
  out (0%) », onglets « Pending / Approved / Flagged / Rejected » avec compteurs, recherche « Search by username », tri
  « Recent », filtres en pastilles (« All », « Below minimum payout »…), puis une carte par vidéo : titre, « 8m ago by
  east », boutons « Reject » / « Approve », à gauche la vidéo, à droite « Views 60,779 », la date du relevé (« May 8,
  8 AM »), « Estimated payout $121.55 » et la courbe des vues. Copié (sans « Flagged » : pas de relecteur IA chez nous).
- **Refus : Whop** (`ref/whop-cr-Reject.png`) : « Reject submission by east? », motif obligatoire de 255 caractères max
  avec compteur « 0 / 255 », case « Also ban this user for botting », boutons « Cancel » / « Reject ». Copié.
- **Validation : Whop** (`ref/whop-cr-Approve.png`) : confirmation avec « Do not ask again ». Copié (mémorisé dans le
  navigateur).
- **Pas de validation automatique** : Whop valide seul après 48 h si son IA juge la vidéo conforme ; Content Rewards dit
  l'inverse (« A brand human approves each one »). Sans IA de revue, Appolyn suit Content Rewards : un humain valide.

### 2.4 Relevé des vues et calcul des gains

- **Comment Whop et Content Rewards relèvent les vues** : depuis le compte social connecté du créateur (« Platform data :
  TikTok Connected », « Content Rewards reads the views on each post itself »), avec la date du relevé et la courbe. Le
  gain se calcule ainsi (Content Rewards) : vues ÷ 1 000 × tarif, rien sous le seuil, plafonné par vidéo, la vidéo arrête
  de gagner au plafond ; fenêtre de 30 jours ; le gain d'une vidéo n'est dû qu'une fois validée (Whop : « paid based on
  views only after you approve »). Le budget se consomme dans l'ordre (CGU Whop : « first come, first served »).
- **Appolyn** : le créateur connecte son TikTok (TikTok Login Kit, scope `video.list`), Appolyn lit `view_count` de SES
  vidéos par l'API officielle de TikTok et enregistre un relevé daté. Aucun scraping. **Tant que TikTok n'a pas accordé
  `video.list` à l'app Appolyn**, le relevé automatique est indisponible et l'interface le dit ; le développeur saisit
  alors les vues à la main (chiffre lu sur TikTok, daté), chaque relevé étant gardé pour la courbe.

### 2.5 Messages (façon Discord)

- **Salons : Discord.** Un serveur Discord neuf a un seul salon texte, `#general` (relevé dans les résultats de recherche, guide CUNY non ouvert) ; les salons réservés
  à un rôle (« Private Channel », `ref/discord-roles.txt`). **Annonces : Whop** (« Announcements : … Members get a
  notification ») et Discord (salons d'annonces). Appolyn crée deux salons par campagne : `#annonces` (seul le développeur
  écrit) et `#général`, et le développeur peut en ajouter (Discord « Create Channel »).
- **Fils : Discord** (`ref/discord-threads-faq.txt`) : on survole un message, « Create Thread », titre optionnel, le fil
  s'affiche sous le message de départ ; « Hide After Inactivity » 3 jours par défaut. Appolyn : « Créer un fil » au survol,
  titre optionnel, aperçu « n messages » sous le message, panneau du fil à droite. (Pas d'archivage automatique : rien à
  nettoyer à notre échelle.)
- **Discussions individuelles : Dub Messages** (`ref/dub-messages-panneaux.png`) : 3 panneaux « Inbox / Conversation /
  Details », ligne de conversation = point non lu, nom, avatar, extrait, date ; messages groupés par jour (« Jun 10,
  2026 »), nom et heure au-dessus de la bulle, coche de remise ; « Type a message… », « Send ⌘↵ » ; à droite, le profil et
  les chiffres du partenaire. Appolyn : section « Messages privés » sous les salons, et panneau « Détails » du créateur.
- **Rôles : Discord** (couleur du rôle sur le nom). Appolyn : deux rôles fixes, « Équipe » (le développeur, en couleur
  principale) et « Créateur ».
- **Messages groupés par auteur, Entrée pour envoyer, Maj+Entrée pour aller à la ligne, non lus en gras : Discord.**

### 2.6 Paiements dus

- **Registre : Dub Payouts** (`ref/dub-paiements-entete.png`) : en-tête « Pending payouts » / « Total paid », tableau
  « Period / Partner / Status / Paid / Amount », statuts « Pending, Processing, Sent, Completed, Failed, Canceled »,
  « Confirm payouts », « Exclude » ; paiement minimum optionnel (0, 10, 20, 50, 100 $). Appolyn ne paie rien (ni Stripe ni
  virement) : il calcule ce qui est dû par créateur (gains des vidéos validées moins ce qui est déjà noté payé) et le
  développeur **note** un paiement fait ailleurs (« Marquer comme payé » : montant, date, moyen). Statuts : À payer,
  Payé. Export CSV comme Dub (« Export as CSV »).

### 2.7 Côté créateur

- **Accès : Dub Partners** (le partenaire a son propre compte ; candidature visible côté programme, statut « Unverified »
  tant qu'il n'a pas de compte) et Whop / Content Rewards (compte du créateur). L'authentification Supabase du projet offre
  déjà e-mail + mot de passe et Google (pages `/login`, `/signup`) : le créateur crée son compte de la même façon, sur la
  page de la campagne, sans passer par le tableau de bord.
- **Page publique de campagne : Whop + Collabstr** : titre, app, pastilles de rémunération, budget consommé (« PAID OUT »),
  règles, avertissement (« By submitting, you grant… », Whop), puis « Rejoindre ».
- **Portail : Whop** (brief, soumission, vues et gains estimés par vidéo) + **Dub** (lien, code, paiements, messages).
  Onglets : Brief, Messages, Mes vidéos, Gains.

## 3. Ce qui n'est PAS copié, et pourquoi

- Paiement réel, dépôt de budget, frais de plateforme (Whop 10 %, Dub 5 %) : interdit ici (aucun paiement).
- Relecteur IA et validation automatique à 48 h (Whop) : pas d'IA de revue, et Content Rewards fait l'inverse.
- Place de marché publique de campagnes (Content Rewards, Collabstr) : hors demande (Benjamin recrute lui-même).
- Courriels de notification (Dub) : aucun envoi d'e-mail dans ce chantier.
