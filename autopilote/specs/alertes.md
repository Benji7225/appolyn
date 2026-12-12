# Appolyn : alertes de paiement et d'événements, comparées aux vrais produits

Recherche du 12/12/2026. Aucune ligne de code modifiée, rien commité.
Captures : `/Users/ordibenj/appolyn-replay-scratch/alertes/ref/` (noté `ref/` plus bas).
Sources téléchargées (docs en Markdown, JSON des docs Apple) : `/Users/ordibenj/appolyn-replay-scratch/alertes/sources/` (noté `src/`).

Règle suivie : on copie la fonction et sa mise en scène, jamais la charte. Chaque libellé anglais est cité tel quel, suivi de la traduction française proposée. « Non trouvé » veut dire : pas vu sur une page réellement ouverte.

Limites de la recherche :
- Aucune connexion à un tableau de bord (Stripe, RevenueCat, Appfigures, AppFollow), aucun formulaire envoyé, aucun webhook réel.
- Deux lectures ont été refusées par le garde-fou et n'ont pas été contournées : la page Stripe « Communication preferences » (tableau de bord connecté) et l'aide Ko-fi (403).

---

## 0. Ce qui existe aujourd'hui dans Appolyn (code de la branche `autopilote`, lu sans rien modifier)

- **Aucun récepteur des notifications serveur d'Apple.** Aucune occurrence de `notificationType` ni de `signedPayload` dans `app/`, `lib/` ou `supabase/`.
- **L'argent vient de rapports, pas d'événements.** `supabase/functions/asc-proxy/index.ts` lit `get-sales`, `get-finance-report`, `get-subscription-summary` et `get-subscriptions`. Rien n'arrive en temps réel.
- **Aucune sortie.** Pas de Slack, pas de Discord, pas de webhook. Aucun service d'envoi d'e-mail : ni Resend, ni SendGrid, ni Postmark dans `package.json`, `lib/`, `app/` ou `supabase/`. Pas de web push.
- **Le nom « Notifications » est déjà pris.** `app/(dashboard)/app/notifications/page.tsx` affiche le taux d'opt-in aux notifications des utilisateurs de l'app. La nouvelle fonction s'appelle donc **« Alertes »**, comme « Alerts Hub » chez Appfigures et l'expéditeur « RevenueCat Alerts ».
- **La clé API App Store Connect est déjà là.** La table `asc_credentials` stocke Key ID, Issuer ID, la clé .p8 et le Vendor Number (page `settings/app-store-connect`). `asc-proxy` fait déjà des `PATCH`.
- **Il manque la clé « In-App Purchase ».** C'est elle qu'utilise l'App Store Server API (notification de test, historique).

---

## 1. Faits Apple qui fixent le cadre

Pages ouvertes :
- https://developer.apple.com/help/app-store-connect/configure-in-app-purchase-settings/enter-server-urls-for-app-store-server-notifications
- https://developer.apple.com/documentation/appstoreservernotifications/enabling-app-store-server-notifications
- https://developer.apple.com/documentation/appstoreservernotifications/responding-to-app-store-server-notifications
- https://developer.apple.com/documentation/appstoreservernotifications/notificationtype
- https://developer.apple.com/documentation/appstoreserverapi/request-a-test-notification
- https://developer.apple.com/documentation/appstoreserverapi/creating-api-keys-to-authorize-api-requests
- https://developer.apple.com/documentation/technotes/tn3180-reverting-app-store-server-notifications-v1
- https://developer.apple.com/documentation/appstoreconnectapi/appupdaterequest/data-data.dictionary/attributes-data.dictionary
- https://developer.apple.com/documentation/appstoreserverapi/jwstransactiondecodedpayload, `offertype`, `offerdiscounttype`

### Une seule URL par environnement
- Il y a une URL de production et une URL sandbox, rien de plus.
- Texte d'Apple : « If you do not provide a Sandbox URL in App Store Connect, please note that the App Store will automatically send notifications for both environments to the Production URL provided. If you only provide a Sandbox URL, no notifications will be sent in production. »
- Conséquence : si le dev a déjà mis l'URL de RevenueCat, de Superwall ou de son serveur, Appolyn ne peut pas s'ajouter à côté. Il faut un transfert (voir 2.1).

### L'URL se pose par l'API App Store Connect, avec la clé qu'Appolyn a déjà
- Endpoint « Modify an App » : `PATCH /v1/apps/{id}`.
- Attributs :
  - `subscriptionStatusUrl` et `subscriptionStatusUrlVersion` (valeurs `V1` ou `V2`) ;
  - `subscriptionStatusUrlForSandbox` et `subscriptionStatusUrlVersionForSandbox`.
- La réponse d'exemple de TN3180 renvoie ces 4 champs.
- C'est ce que font « Apply in App Store Connect » (RevenueCat) et « Configure URL for me » (Superwall, « using the API key you saved »).
- Rôle minimum de la clé pour ce PATCH : non trouvé.

### Ce que doit faire le serveur
- HTTPS, TLS 1.2 ou plus. Si un port est indiqué : 443 ou au moins 1024. Liste blanche d'IP éventuelle : `17.0.0.0/8`.
- Répondre 200 à 206 quand c'est reçu. Avec 40x ou 50x, Apple réessaie.
- V2 : 5 nouvelles tentatives, à 1, 12, 24, 48 et 72 h après la précédente.
- Texte d'Apple : « Retry notifications are available only in the production environment. In the sandbox environment, the App Store server attempts to send the notification one time. »

### Ce qui demande la clé « In-App Purchase »
- « Request a Test Notification » envoie une notification `TEST` et renvoie un `testNotificationToken`. « Get Test Notification Status » dit ensuite ce que le serveur a répondu.
- « Get Notification History » sert à récupérer les notifications manquées.
- Ces trois endpoints sont dans l'App Store Server API, qui demande une clé « In-App Purchase ».
- Chemin dans App Store Connect : Users and Access → Integrations → Keys → In-App Purchase → « Generate In-App Purchase Key ».

### Contenu d'une transaction (`JWSTransactionDecodedPayload`)
- Champs utiles :
  - `productId` et `price` (prix × 1000), avec `currency` ;
  - `storefront` : pays, code à 3 lettres ;
  - `offerType` : 1 intro, 2 promo, 3 code d'offre, 4 win-back, 5 rétention ;
  - `offerDiscountType` : `FREE_TRIAL`, `PAY_AS_YOU_GO`, `PAY_UP_FRONT`, `ONE_TIME` ;
  - `environment`, `originalTransactionId`, `purchaseDate` et `revocationDate`.
- **Il n'y a ni nom ni e-mail du client.** Le « from Jenny Rosen » de Stripe est donc impossible. On met le pays à la place, comme RevenueCat Mobile (voir 2.5).

### Table officielle « événement → notification »
Elle vient de la doc `notificationType`, section « Handle use cases for In-App Purchase life-cycle events ». Elle est reprise en 2.3.

---

## 2. Élément par élément

### 2.1 Page de connexion des notifications serveur App Store

**Ce que font les autres :**
- **RevenueCat**
  - Doc : https://www.revenuecat.com/docs/platform-resources/server-notifications/apple-server-notifications.
  - Captures : `ref/revenuecat-apple-s2s-url.png`, `ref/revenuecat-track-new-purchases-toggle.png`.
  - Place : fiche de l'app iOS (Apps → app iOS), section « Apple Server to Server notification settings ».
  - Champ « Apple Server Notification URL » avec un bouton copier. À droite, l'état **« No notifications received »**.
  - Aide sous le champ : « Optionally send Apple server notifications directly to RevenueCat. More information ».
  - Bouton **« Apply in App Store Connect »** : « This will automatically apply the URL in App Store Connect to both the Production and Sandbox environments. »
  - Champ **« Apple Server Notification Forwarding URL »** : RevenueCat renvoie chaque notification à ton serveur. Bouton « Save Changes » en haut à droite.
  - Interrupteur « Track new purchases from server-to-server notifications ».
  - Réglage manuel en 3 étapes : copier l'URL, la coller dans « Production Server URL » ET dans « Sandbox Server URL », puis choisir la version. Doc : « Version 2 notifications are recommended ».
  - Comportement : une notification pour un utilisateur inconnu reçoit 200, est ignorée et ne met pas à jour l'heure de la dernière réception.
- **Superwall**
  - Doc : https://superwall.com/docs/dashboard/dashboard-settings/app-store-server-notifications.
  - Captures : `ref/superwall-assn-overview-settings-rev-tracking-setup-server.png`, `ref/superwall-assn-overview-settings-rev-tracking-v2.png`.
  - Place : « Settings → Revenue Tracking », section « Server notifications » de la carte « Required », sous les lignes des clés.
  - Phrase d'intro : « Apple sends App Store Server Notifications whenever something happens to a subscription: a purchase, renewal, cancellation, refund or billing issue. »
  - Superwall lit l'URL actuelle dans App Store Connect avec la clé API enregistrée.
  - L'état « reçu » se base sur les événements Apple des 30 derniers jours. « If the last one arrived 7 or more days ago, the section says how many days ago instead. »
  - 8 pastilles d'état, détaillées dans le tableau ci-dessous.
  - Boutons : « Configure URL for me », « Copy URL », « Set it by hand », « Open App Store Connect », « Check again ».
  - Quand une autre URL est déjà en place : « Superwall asks before replacing it, because that server stops receiving your app's notifications. »
  - Par l'API, les options `replace` et `forward_replaced` font que Superwall renvoie ensuite chaque notification à l'ancien serveur, « exactly as Apple sent it ».
  - Plusieurs chemins possibles = des onglets : « Straight from Apple » / « Through RevenueCat » / « Through your server ». Le dernier contient un extrait de code et un « Prompt for your coding agent ».
  - Quand tout est en ordre, l'URL se replie sous « Show this app's URL ».
  - Avertissement : « Treat your app's URL like a secret. It contains your app's token, which delivers events into your app. »
  - Conseil de test, tiré de sa doc Slack : « iOS: Use TestFlight with a sandbox Apple ID. StoreKit Configuration files do not generate App Store Server Notifications ».
- **Apple, App Store Connect**
  - Source : l'aide Apple listée au §1.
  - Captures : `ref/apple-asc-prod-server-url.png`, `ref/apple-asc-sandbox-server-url.png`. La capture Superwall `...setup-server.png` montre aussi l'écran.
  - Texte de la section : « App Store server notifications provide information about key events related to your in-app purchases. To test notifications before implementing them in production, you can set up a separate sandbox server URL. Learn More ».
  - Deux cases côte à côte, « Production Server URL » et « Sandbox Server URL », chacune avec « Set Up URL ».
  - Fenêtre de saisie :
    - titre « Production Server URL » ;
    - texte « Enter a URL on your server to use for in-app purchase status updates. » ;
    - compteur de 255 caractères ;
    - choix « Version 1 (deprecated) » / « Version 2 » ;
    - boutons « Cancel » / « Save ».

| Pastille Superwall | Sens (doc Superwall) | Pour Appolyn |
|---|---|---|
| Set | Apple sends your app's notifications to its Superwall URL. | « Configurée » |
| Reaching Superwall | Apple's notifications are arriving at Superwall, but Superwall can't confirm that Apple sends them to your app's URL (forwarding). | « Reçues par Appolyn » |
| Another server | Apple sends your app's notifications to another server, and they aren't arriving at Superwall. | « Autre serveur » |
| Not set | Apple has no server notification URL for your app. | « Non configurée » |
| Needs the API key | Save the App Store Connect API key so Superwall can read the URL. | « Clé API requise », avec un lien vers Réglages › App Store Connect |
| Needs the bundle ID | Save your app's bundle ID. | Inutile : Appolyn connaît déjà l'app |
| No access | Your role can't see where Apple sends this app's notifications. | Inutile tant qu'Appolyn n'a pas de rôles d'équipe |
| Couldn't check | Superwall couldn't read the URL from App Store Connect with the saved key. | « Impossible de vérifier » |

**Gagnant :**
- Superwall pour la mise en scène : il lit l'état chez Apple, configure tout en un clic et propose 3 chemins. C'est le seul qui dit au dev où partent vraiment ses notifications, et c'est justement le piège de l'URL unique.
- RevenueCat pour le bloc URL, la ligne d'état « No notifications received » et le champ de transfert.
- Apple pour les étapes manuelles.

**À reproduire :**
- **Place :** Réglages › App Store Connect, juste sous la clé API (place Superwall). L'état vide de la page Alertes renvoie ici.
- **Ordre du bloc :**
  1. **Titre et intro.** Titre « Notifications serveur App Store ». Phrase de Superwall traduite : « Apple envoie une notification à chaque événement d'abonnement : achat, renouvellement, annulation, remboursement ou problème de paiement. »
  2. **État.** Pastille (tableau ci-dessus) et ligne d'état :
     - « Aucune notification reçue » (No notifications received) ;
     - sinon, à partir de 7 jours sans rien : « Dernière notification il y a 9 jours » (comportement Superwall).
  3. **Si rien n'est configuré.** Bouton principal « Configurer l'URL pour moi » (Configure URL for me). Il envoie le `PATCH /v1/apps/{id}` avec les 4 attributs en `V2`, pour la production et la sandbox. Lien secondaire « Le faire à la main » (Set it by hand).
  4. **Si une autre URL est déjà en place.**
     - On demande avant de remplacer (Superwall). Texte traduit de sa doc : « Apple envoie déjà les notifications de cette app à <url>. Si Appolyn la remplace, ce serveur ne les recevra plus. »
     - Case « Continuer à les transmettre à ce serveur ». Elle remplit le champ de transfert (comportement `forward_replaced` de Superwall, champ « Forwarding URL » de RevenueCat).
  5. **Onglets Superwall :** « Directement depuis Apple » / « Via RevenueCat » / « Via ton serveur ».
     - *Via RevenueCat* (étapes de la doc RevenueCat) : dans RevenueCat, Apps → app iOS → « Apple Server to Server notification settings ». Coller l'URL Appolyn dans « Apple Server Notification Forwarding URL », puis « Save Changes ».
     - *Via ton serveur* : transférer la requête d'Apple sans la modifier, avant toute autre logique (Superwall). Fournir l'extrait Node de Superwall ou RevenueCat, avec l'URL déjà remplie.
  6. **L'URL.** Champ « URL de notification Appolyn » et bouton « Copier l'URL » (Copy URL). Avertissement de Superwall : « Garde cette URL secrète : elle contient le jeton de ton app. »
  7. **Boutons d'action.** « Ouvrir App Store Connect » (Open App Store Connect) et « Vérifier à nouveau » (Check again : relit l'URL chez Apple).
  8. **Quand tout va bien.** Une fois « Configurée » et au moins une notification reçue, le bloc se replie sous « Afficher l'URL de cette app » (Show this app's URL).
  9. **Test.**
     - Texte de Superwall : « Pour tester : fais un achat avec un compte sandbox dans TestFlight. Les fichiers StoreKit Configuration ne déclenchent pas de notification serveur. »
     - Le bouton « Envoyer une notification de test » n'apparaît que si on ajoute un champ pour la clé In-App Purchase, puisqu'il appelle l'endpoint Apple.
- **Étapes manuelles (aide Apple traduite, dans « Le faire à la main ») :**
  - Rôle requis : Account Holder, Admin, App Manager ou Marketing.
  1. Dans Apps, sélectionne ton app.
  2. Dans la barre latérale, sous General, clique sur App Information.
  3. Descends jusqu'à General Information, puis jusqu'à App Store Server Notifications.
  4. Sous Production Server URL, clique sur Set Up URL.
  5. Colle l'URL Appolyn.
  6. Choisis Version 2, pas « Version 1 (deprecated) ».
  7. Clique sur Save.
  8. Refais les étapes 4 à 7 sous Sandbox Server URL.
  - Note d'Apple : sans URL sandbox, les notifications des deux environnements partent vers l'URL de production.
  - Pour modifier : « Next to the URL you want to edit, click Edit ».
  - Les noms de menus restent en anglais, tels que dans l'aide Apple. La version française de l'interface d'App Store Connect n'a pas été vérifiée.

**Écart :** tout est à faire.
- La route de réception : vérifier la signature d'Apple et répondre 200 vite.
- Une URL par app, avec un jeton.
- Le PATCH pour poser l'URL et la lecture de l'URL en place.
- L'état et le transfert.

### 2.2 Tableau « type d'événement × canal »

**Ce que font les autres :**
- **Stripe**
  - https://docs.stripe.com/get-started/account/teams : « configure email notifications under Communication preferences in your Personal details settings ».
  - Le réglage est propre à chaque membre de l'équipe.
  - Événements cités :
    - successful payment received, application fee collected ;
    - payment disputed, payment marked elevated risk ;
    - mentioned in a note, customer sends incorrect amount for an invoice ;
    - webhook delivery fails.
  - « For a full list ... go to your Communication preferences under Profile. »
  - https://support.stripe.com/questions/set-up-account-email-notifications : « Each team member can choose to receive or opt out of receiving any of the default notifications. »
  - https://support.stripe.com/questions/how-to-opt-out-of-emails-from-stripe (ouverte, rien de plus sur la mise en page).
  - **Mise en page du tableau Stripe : non trouvée.** Elle est derrière la connexion, et la lecture a été refusée.
- **Dodo Payments**
  - Doc : https://docs.dodopayments.com/features/communication-preferences.
  - Captures : `ref/dodo-commprefs-overview.png`, `-channel-selector.png`, `-email-notifications.png`, `-add-email-modal.png`, `-in-app-notifications.png`, `-push-notifications.png`, `-payout-refund-notifications.png`, `-subscriptions-disputes.png`.
  - Place : Settings → onglet « Communication ». Onglets de canal : « Email », « In-App », « Push Notifications ».
  - « A business can have up to 10 notification channels in total across email, in-app, and push. »
  - Section « Your Emails » : « Add one or more recipient emails to receive event updates. Each address can have its own notification preferences. » Bouton « Add Email », fenêtre avec le champ « Email Address ».
  - Une adresse dépliée montre « Enable All », « Disable All » et « Remove email », puis les groupes repliables. Chaque événement a son interrupteur.
  - Enregistrement : « Dodo Payments saves each change as you make it. »
  - Groupes :
    - Payments : « Payment Failed », « Payment Received » ;
    - Payouts : Failed, In Progress, Initiated, On Hold, Processed ;
    - Refunds : Completed, Failed ;
    - Subscriptions : Started, Paused, Resumed ;
    - Disputes : Created, Challenged, Won, Lost.
  - Valeurs par défaut documentées : « Subscription Started » Enabled, « Subscription Paused » Disabled, « Subscription Resumed » Disabled. Les autres notifications d'équipe sont activées par défaut.
  - Push : organisé par appareil. Texte : « Enable instant mobile alerts for important updates on payments, payouts, refunds, subscriptions, and disputes. »
  - Carte séparée « Customer Emails » : « Configure which emails are sent to your customers ».
- **Adapty Slack**
  - Doc : https://adapty.io/docs/slack. Captures : `ref/adapty-slack-events.png`, `ref/adapty-slack-config.png`.
  - Bloc « Events » : chaque événement est sur « On » par défaut dans la capture.
  - Les événements sont groupés en Subscriptions / Trials / Issues (liste en 2.3).
- **Superwall Slack**
  - Doc : https://superwall.com/docs/integrations/slack.
  - Deux préréglages : « Revenue Events Only » et « All Subscription Events ».
  - « Revenue Events Only » couvre : « Initial purchases (paid) », « Renewals », « Refunds (negative amounts) », « Trial/intro conversions (when paid) ». Il exclut annulations, expirations et problèmes de paiement.
  - Réglage sandbox : « Production Only » ou « Production & Sandbox ».
- **RevenueCat**
  - Slack : pas de filtre d'événements (« Optional Event Types ❌ »). Événements sandbox : « Toggle on in Settings ».
  - Formulaire webhook : « App » (défaut « All apps ») et « Event type » (défaut « All events »).
  - Mobile, notes de version (https://apps.apple.com/us/app/id6504531798) :
    - 2.1.1 : « Choose which billing and payment-recovery notifications you receive. » ;
    - 2.8.0 : « choose whether each project's purchase alerts include Family Sharing. » ;
    - 2.0.0 : « Fixed notification preferences reverting to 'allow all' ». Le défaut est donc « tout autoriser ».
- **Appfigures** (https://help.appfigures.com/en/article/creating-and-managing-alerts-po19ie/ ; `ref/appfigures-reviews-ratings-alerts.png`)
  - Une règle par alerte, avec des filtres.
  - Texte de l'écran : « Alert options: You can specify additional filters to control which events should trigger this alert, and edit how it should be displayed. »
  - Filtre d'app : « Apps: Only report reviews for specific apps. [All apps] ».

**Gagnant :** Dodo. C'est le seul réglage par destination documenté en entier, avec défauts, actions en bloc et enregistrement immédiat. On y ajoute les groupes d'Adapty et les 2 préréglages de Superwall.
- Une matrice unique (lignes = événements, colonnes = canaux) n'a été vue sur aucune page ouverte. On ne la fait pas tant qu'on n'a pas vu celle de Stripe.

**À reproduire :**
- **Place :** Réglages › Alertes, comme l'onglet « Communication » des Settings chez Dodo.
- **Onglets de canal en haut (Dodo) :** « E-mail » / « Dans Appolyn » / « Slack » / « Discord » / « Webhook ».
- **Dans chaque onglet :** une ligne par destination (une adresse, un salon Slack), qui se déplie (Dodo).
- **Contenu d'une destination dépliée :**
  - « Tout activer » (Enable All), « Tout désactiver » (Disable All) et « Retirer » (Remove email) ;
  - filtre « App : Toutes les apps » (« All apps » chez RevenueCat et Appfigures) ;
  - environnement : « Production seulement » par défaut (Superwall « Production Only »). Avec « Production et sandbox », les événements sandbox portent 🧪 (Superwall) ;
  - préréglage rapide (Superwall) : « Revenus seulement » (Revenue Events Only) ou « Tous les événements » (All Subscription Events) ;
  - les groupes repliables, dans l'ordre d'Adapty, avec un interrupteur par événement : Abonnements, Essais, Problèmes, puis Achats uniques. La liste est en 2.3.
- **Défaut :** tout activé (Adapty : tout sur « On » ; RevenueCat : « allow all », et Slack sans filtre). Chez Dodo, seuls Paused et Resumed sont coupés par défaut. Chez Adapty ce sont des événements « Android only », donc sans objet ici.
- **Enregistrement :** immédiat, sans bouton « Enregistrer » (Dodo).
- **Plafond :** 10 destinations au total (Dodo).

### 2.3 Liste des événements et libellés

**Ce que font les autres :**
- **RevenueCat, Slack et Discord**
  - Docs : https://www.revenuecat.com/docs/integrations/third-party-integrations/slack et .../discord.
  - 9 types : Initial Purchase, Trial Started, Trial Converted, Trial Cancelled, Renewal, Cancellation, Non Subscription Purchase, Billing Issue, Product Change.
- **RevenueCat, Customer History** (https://www.revenuecat.com/docs/dashboard-and-metrics/customer-profile)
  - Des phrases au passé, dans l'ordre de la doc :
    - « Made a purchase », « Started a subscription », « Started a trial », « Converted from a trial » ;
    - « Renewed », « Changed renewal preference », « Opted out of renewal », « Resubscribed » ;
    - « Had a billing issue », « Was issued a refund » ;
    - « Cancelled due to not agreeing to a price increase », « Cancelled due to a billing error », « Cancelled due to unknown reasons ».
- **RevenueCat, webhooks**
  - Docs : https://www.revenuecat.com/docs/integrations/webhooks/event-types-and-fields et .../event-flows.
  - Essai et conversion :
    - l'essai = `INITIAL_PURCHASE` avec `period_type` = `TRIAL` ;
    - la conversion = `RENEWAL` avec `is_trial_conversion` (seulement sur RENEWAL) ;
    - l'annulation d'essai = `CANCELLATION`, puis `EXPIRATION`.
  - `price` vaut 0 pour un essai et devient négatif pour un remboursement.
  - Raisons d'annulation : UNSUBSCRIBE, BILLING_ERROR, DEVELOPER_INITIATED, PRICE_INCREASE, CUSTOMER_SUPPORT (remboursement), UNKNOWN.
- **Adapty Slack** (https://adapty.io/docs/slack ; `ref/adapty-slack-events.png`)
  - Subscriptions :
    - « Subscription started », « Subscription renewed » ;
    - « Subscription renewal cancelled », « Subscription renewal reactivated » ;
    - « Subscription expired (Churned) », « Subscription paused (Android only) », « Subscription deferred (Android only) » ;
    - « Non-subscription purchase ».
  - Trials : « Trial started », « Trial converted », « Trial renewal cancelled », « Trial renewal reactivated », « Trial expired ».
  - Issues : « Entered grace period », « Billing issue detected », « Subscription refunded », « Non-subscription purchase refunded ».
- **Superwall Slack** (https://superwall.com/docs/integrations/slack)
  - Mêmes cycles pour Trial, Intro offer et Subscription : start, conversion, cancelled, expired, uncancelled, refunded.
  - Événements spéciaux : « Product change », « Billing issue », « Subscription paused », « Non-renewing purchase ».
  - « Renewals with `isTrialConversion: true` : Header shows "trial conversion" ».
- **Apple** : la table de la doc `notificationType` (§1).

**Gagnant :**
- Les phrases de RevenueCat Customer History pour le ton.
- Les groupes et les libellés d'Adapty pour séparer essai et abonnement.
- La règle de RevenueCat pour la conversion.
- C'est le seul trio qui distingue nettement essai commencé, essai converti et renouvellement.

**À reproduire :** la liste d'Appolyn, avec la notification Apple correspondante. Un essai se reconnaît à `offerDiscountType = FREE_TRIAL` sur la transaction.

| Groupe | Libellé Appolyn | Libellés exacts chez les autres | Notification Apple (type / sous-type, condition) | Emoji (Superwall) |
|---|---|---|---|---|
| Essais | Essai commencé | RC « Trial Started », « Started a trial » · Adapty « Trial started » · SW « Trial start » | `SUBSCRIBED` / `INITIAL_BUY`, transaction `FREE_TRIAL` | 🤩 |
| Essais | Essai converti | RC « Trial Converted », « Converted from a trial » · Adapty « Trial converted » · SW « trial conversion » | `DID_RENEW`, et la transaction précédente du même `originalTransactionId` était `FREE_TRIAL`. Règle RC : « Entered a paid subscription period after previously starting a trial. » | 💰 |
| Essais | Essai annulé | RC « Trial Cancelled » · Adapty « Trial renewal cancelled » · SW « Trial cancelled » | `DID_CHANGE_RENEWAL_STATUS` / `AUTO_RENEW_DISABLED` pendant l'essai | 😞 |
| Essais | Essai réactivé | Adapty « Trial renewal reactivated » · SW « Trial uncancelled » | `DID_CHANGE_RENEWAL_STATUS` / `AUTO_RENEW_ENABLED` pendant l'essai | 🤩 |
| Essais | Essai expiré | Adapty « Trial expired » · SW « Trial expired » | `EXPIRED` sans conversion | 😞 |
| Abonnements | Nouvel abonnement | RC « Initial Purchase », « Started a subscription » · Adapty « Subscription started » · SW « New subscriber » | `SUBSCRIBED` / `INITIAL_BUY` sans `FREE_TRIAL` | 💰 |
| Abonnements | Renouvellement | RC « Renewal », « Renewed » · Adapty « Subscription renewed » · SW « Renewal » | `DID_RENEW` sans sous-type, période précédente payée | 💰 |
| Abonnements | Réabonnement après expiration | RC range ce cas dans « Renewal » : « or a lapsed user has resubscribed ». Libellé tiré d'Apple : « Customer resubscribes ... as their expired subscription » | `SUBSCRIBED` / `RESUBSCRIBE` | 💰 |
| Abonnements | Renouvellement annulé | RC « Cancellation », « Opted out of renewal » · Adapty « Subscription renewal cancelled » · SW « Subscription cancelled » | `DID_CHANGE_RENEWAL_STATUS` / `AUTO_RENEW_DISABLED` | 😞 |
| Abonnements | Renouvellement réactivé | RC « Resubscribed » (UNCANCELLATION) · Adapty « Subscription renewal reactivated » · SW « Subscription uncancelled » | `DID_CHANGE_RENEWAL_STATUS` / `AUTO_RENEW_ENABLED` | 🤩 |
| Abonnements | Abonnement expiré | Adapty « Subscription expired (Churned) » · SW « Subscription expired ». Raison, dans les mots de RC : « Cancelled due to a billing error » (`BILLING_RETRY`), « Cancelled due to not agreeing to a price increase » (`PRICE_INCREASE`) | `EXPIRED` / `VOLUNTARY`, `BILLING_RETRY`, `PRICE_INCREASE` ou `PRODUCT_NOT_FOR_SALE` | 😞 |
| Abonnements | Changement de formule | RC « Product Change », « Changed renewal preference » · SW « Product change » | `DID_CHANGE_RENEWAL_PREF` / `UPGRADE` ou `DOWNGRADE` | 😵‍💫 |
| Problèmes | Problème de paiement | RC « Billing Issue », « Had a billing issue » · Adapty « Billing issue detected » · SW « Billing issue » | `DID_FAIL_TO_RENEW` sans sous-type | 🫠 |
| Problèmes | Période de grâce commencée | Adapty « Entered grace period » | `DID_FAIL_TO_RENEW` / `GRACE_PERIOD` | 🫠 |
| Problèmes | Paiement récupéré | RevenueCat Mobile 2.1.1 « payment-recovery notifications » · Apple « The billing retry successfully recovers the subscription. » | `DID_RENEW` / `BILLING_RECOVERY` | 💰 |
| Problèmes | Remboursement | RC « Was issued a refund » · Adapty « Subscription refunded », « Non-subscription purchase refunded » · SW « Subscription refunded » | `REFUND` | 🤬 |
| Problèmes | Remboursement annulé | RC `REFUND_REVERSED` | `REFUND_REVERSED` | 💰 |
| Achats uniques | Achat unique | RC « Non Subscription Purchase », « Made a purchase » · Adapty « Non-subscription purchase » · SW « Non-renewing purchase » | `ONE_TIME_CHARGE` | 💸 |
| Autres | Offre utilisée | Apple « Customer redeems a promotional offer or offer code for an active subscription. » | `OFFER_REDEEMED` | non trouvé |
| Autres | Notification de test | RC event `TEST` | `TEST` | non trouvé |

Notes :
- **Offre de lancement payante :** si l'offre intro est payante (`PAY_AS_YOU_GO`, `PAY_UP_FRONT`), Superwall a les mêmes cycles sous « Intro offer » (start 💰/🤩, conversion 💰, cancelled 😞...). Libellés Appolyn : « Offre de lancement commencée » et « Offre de lancement convertie ».
- **Code d'offre :** un code utilisé pour un premier abonnement arrive en `SUBSCRIBED` / `INITIAL_BUY` avec `offerType` 3. On affiche « Code d'offre » et `offerIdentifier` dans le détail.
- **Pas d'alerte pour ces notifications :** `CONSUMPTION_REQUEST`, `RENEWAL_EXTENDED`, `RENEWAL_EXTENSION`, `PRICE_INCREASE`, `REFUND_DECLINED`, `REVOKE` et les notifications de sièges. Aucun des 9 types Slack de RevenueCat ne les envoie.
- **Préréglage « Revenus seulement » (liste Superwall) :** Nouvel abonnement, Réabonnement, Renouvellement, Essai converti, Offre de lancement convertie, Remboursement (montant négatif).

### 2.4 Canaux et leur mise en place

**Ce que font les autres :**
- **RevenueCat Slack** (doc citée en 2.3)
  - Captures : `ref/revenuecat-slack-1-app-creation.png`, `-2-enable-webhooks.png`, `-3-authorize-channel.png`, `ref/revenuecat-slack-message.png`, `ref/revenuecat-integrations-menu.png`.
  - Étapes :
    1. Sur api.slack.com/apps, créer une app (« Give it a name like "RevenueCat" and select your workspace ») puis « Create App ».
    2. « Incoming Webhooks » : activer l'interrupteur, puis « Add New Webhook to Workspace ».
    3. « Pick a channel that the app will post to, then click Authorize ».
    4. Dans RevenueCat, choisir « Slack » dans le menu Integrations et entrer les infos.
  - Message de réussite : « You're all set! RevenueCat will start sending events into Slack! »
  - Page Integrations : groupes « RevenueCat core tools: Integrate RevenueCat with your backend systems. » et « Analytics: Understand your customer purchase behavior. ». Chaque carte affiche « <Nom> / Configure integration ».
- **Superwall Slack** (doc citée en 2.2 ; `ref/superwall-integrations-communication.jpeg`, `ref/superwall-slack-config.jpeg`)
  - Place : Integrations, section « Communication ».
  - Champs : « Webhook Url », « Include Sandbox », « Event Type ». Bouton « Enable Slack » en bas à droite.
  - Conseils : « Keep this URL secure ». « Slack incoming webhooks have a rate limit of 1 message per second. »
- **Adapty Slack** (`ref/adapty-slack-config.png`)
  - Page « Integrations / Slack » avec un interrupteur On.
  - Champs :
    - « SLack bot token » Required, exemple « For example: xoxb-not-a-real-token-this-will-not-work » ;
    - « Channel » Required, exemple « For example: adapty-integration » ;
    - « Sandbox Channel » ;
    - « How the revenue data should be send » (Gross revenue) ;
    - « Events names ».
  - Boutons « Discard » / « Save ». Le dev doit créer une app Slack avec un scope OAuth : c'est plus lourd.
- **RevenueCat Discord** (https://www.revenuecat.com/docs/integrations/third-party-integrations/discord)
  - Mêmes 9 événements, envoyés par un webhook Discord. La doc renvoie à l'article Discord « Intro to Webhooks » (non ouvert ici).
- **RevenueCat webhook générique** (https://www.revenuecat.com/docs/integrations/webhooks ; `ref/revenuecat-webhook-integration.png`, `ref/revenuecat-webhook-form.png`, `ref/revenuecat-webhook-test-event.png`)
  - Chemin : Integrations → Webhooks → « Add new configuration ».
  - Champs :
    - « Webhook name » (« Name this webhook. ») ;
    - « Webhook URL » (exemple « e.g. https://api.yourdomain.com/endpoint », aide « The https URL of the server endpoint that will receive the webhook POST requests. ») ;
    - « Authorization header value » (exemple « e.g. Bearer Xz3aHxYNQFcdgRvb », aide « Optional. RevenueCat will send an HTTP Authorization header with this value in each POST request sent to your webhook server URL. ») ;
    - « Environment to send events for » (défaut « Both Production and Sandbox ») ;
    - « Events filter » : « Choose if you only need to pass events of a specific event type or an app. », puis « App » (défaut « All apps ») et « Event type » (défaut « All events »).
  - Envoi : retries jusqu'à 5 fois, vers 2,5, 5, 10, 20 et 40 min. Un webhook peut être « Active » ou « Disabled ».
- **Appfigures** (https://help.appfigures.com/en/article/creating-and-managing-alerts-po19ie/, https://appfigures.com/products/reviews-ratings ; `ref/appfigures-reviews-ratings-alerts.png`)
  - « we'll send you an email or Slack message ». Page produit : « Real-Time Alerts: Get notified the moment something changes in your data with alerts sent by email, Slack, or push. »
  - Parcours : « Alerts Hub » → « +Add alert » → filtres → « Create alert ».
  - Slack : « Link Slack account », « Authorize », choix d'un salon public ou privé.
  - Fréquence des alertes d'avis : « As soon as possible » ou Daily (vers 20 h, heure de New York).
  - Un lien en pied de chaque e-mail coupe toutes les alertes.
  - Microsoft Teams : non trouvé.
- **AppFollow**
  - Pages : https://support.appfollow.io/hc/en-us/articles/4409544263569, .../4405253038353, .../360020832397-Discord-Integration.
  - Captures : `ref/appfollow-agent-create-1-sources.png`, `ref/appfollow-agent-rules-threshold.png`, `ref/appfollow-agent-3-send-to-email.png`, `ref/appfollow-agent-edit-send-to-slack-frame1.png`, `ref/appfollow-monitoring-agents-library-frame1.png`, `ref/appfollow-discord-edit-integration.png`.
  - Parcours en étapes « 1. Topic / 2. Rules / 3. Send to / 4. Summary (Preview) ».
  - État vide des règles : « If you leave rules blank, workspace settings will be applied to the agent. »
  - Canaux : e-mail, Slack, Telegram, Google Chat.
  - Choix Slack :
    - « Basic » : « Basic one-way functionality without replying to reviews. Does not require additional configuration. » ;
    - « Advanced » : « Provides advanced functionality such as replying to reviews. Requires additional permissions. » ;
    - chacun avec « Add to Slack », plus « Enter custom webhook URL ».
  - E-mail : « Enter email address », « Use comma to separate multiple emails ».
  - Case « Send alert daily » : envoi groupé une fois par jour. Sinon temps réel, avec un délai possible jusqu'à 1 h.
  - Telegram : ajouter le bot @appfollow_reply_bot, taper /start pour obtenir le Chat ID.
  - Actions sur un agent : interrupteur On/Off, modifier, dupliquer, supprimer. Onglets « Agents list » / « Delivery log ».
- **Dodo, canal « In-App »** : « click the bell icon in the dashboard header. Each notification gives a short summary of a recent event. Click a notification to mark it as read. »

**Gagnant par canal :**
- **Slack :**
  - D'abord le formulaire Superwall (3 champs, aucun compte Slack à relier côté Appolyn), avec les 3 étapes illustrées de RevenueCat en aide.
  - Plus tard, le bouton « Add to Slack » d'Appfigures ou d'AppFollow. Il demande qu'Appolyn publie sa propre app Slack.
- **Discord :** RevenueCat (une URL de webhook, mêmes messages).
- **E-mail :** Dodo (une liste d'adresses, chacune avec ses préférences) et la virgule d'AppFollow.
- **Webhook générique :** le formulaire RevenueCat.
- **Dans Appolyn :** la cloche de Dodo.
- **Telegram :** AppFollow. Pour plus tard : il faut un bot Appolyn.
- **Push mobile :** Stripe, RevenueCat, Dodo et Shopify le font depuis leur app. Appolyn n'a pas d'app : l'alerte arrive sur le téléphone par Slack, Discord ou Telegram.

**À reproduire :**
- **Slack (formulaire Superwall traduit) :**
  - Champs : « URL du webhook Slack » (Webhook Url), « Inclure la sandbox » (Include Sandbox : « Production seulement » / « Production et sandbox »), « Événements » (Event Type : « Revenus seulement » / « Tous les événements »).
  - Bouton : « Activer Slack » (Enable Slack).
  - Aide repliable, étapes RevenueCat traduites avec ses 3 captures :
    1. Va sur api.slack.com/apps et crée une app. Appelle-la « Appolyn » et choisis ton espace de travail. Clique sur « Create App ».
    2. Dans la barre latérale, ouvre « Incoming Webhooks » et active l'interrupteur. Clique ensuite sur « Add New Webhook to Workspace ».
    3. Choisis le salon où poster, puis clique sur « Authorize ».
    4. Copie l'URL (format `https://hooks.slack.com/services/T.../B.../...`) et colle-la ici. Garde-la secrète (Superwall).
  - Réussite (RevenueCat) : « C'est prêt ! Appolyn va envoyer tes événements dans Slack. »
- **Discord :** même formulaire. Champ « URL du webhook Discord » et lien vers l'article Discord « Intro to Webhooks ».
- **E-mail (Dodo) :**
  - Section « Tes adresses ». Texte : « Ajoute une ou plusieurs adresses pour recevoir les événements. Chaque adresse a ses propres préférences. »
  - Bouton « Ajouter une adresse ». La fenêtre contient le champ « Adresse e-mail ».
  - L'adresse du compte est ajoutée d'office (Shopify : le propriétaire reçoit toutes les nouvelles commandes par défaut).
  - Pied de chaque e-mail (Appfigures, RevenueCat) : « Pour gérer tes alertes, clique ici » et un lien qui coupe tout.
- **Webhook générique (formulaire RevenueCat traduit) :**
  - « Nom du webhook » (Webhook name) ;
  - « URL du webhook » (exemple « https://api.tondomaine.com/endpoint ») ;
  - « Valeur de l'en-tête Authorization » (optionnel) ;
  - « Environnement » (défaut « Production et sandbox », comme RevenueCat) ;
  - « App » (défaut « Toutes les apps ») et « Type d'événement » (défaut « Tous les événements ») ;
  - statut « Actif » / « Désactivé » ;
  - retries comme RevenueCat.
- **Dans Appolyn :** une cloche dans l'en-tête. Chaque alerte = une ligne courte ; un clic la marque comme lue (Dodo).
- **Rythme par destination :** temps réel par défaut. Case « Envoyer une fois par jour » (AppFollow « Send alert daily », Appfigures « Daily »), qui renvoie au résumé 2.6.

### 2.5 Texte exact des alertes de paiement

**Ce que font les autres :**
- **Stripe, app mobile**
  - Source : capture App Store `ref/stripe-mobile-appstore-07-notifs.jpg` (https://apps.apple.com/us/app/stripe-dashboard/id978516833).
  - Les trois seuls textes de push exacts trouvés :
    - « **New payment** / You received a payment of $12 from Jenny Rosen. » ;
    - « **Account status** / There are required actions for your account. Tap here to review and resolve. » ;
    - « **Daily summary** / Roastery (July 15) / Yesterday's revenue: $3,672 / Customers created: 120 ».
  - Docs :
    - https://docs.stripe.com/dashboard/mobile liste les types « Daily summary, New payments, New customers, Disputed payments, Deposited transfers » ;
    - https://support.stripe.com/questions/enabling-notifications-on-the-stripe-dashboard-mobile-app donne le chemin : icône du compte → « Account and Settings » → « Global settings » → « Notification settings », avec un interrupteur par compte.
  - Fiche App Store : « Get instant notifications about new payments and customers ».
- **RevenueCat, Slack** (`ref/revenuecat-slack-message.png`)
  - Texte de repli de chaque événement :
    - « Customer <id> just started a subscription of <product> » ;
    - « ... just started a free trial of ... » ;
    - « ... just converted from a free trial of ... » ;
    - « ... just cancelled their free trial of ... » ;
    - « ... just renewed their subscription of ... » ;
    - « ... just cancelled their subscription of ... » ;
    - « ... just purchased ... » ;
    - « ... got a billing issue on ... » ;
    - « ... got a product change from <old> to <new> ».
  - Corps : une phrase avec emoji, le client en lien vers sa fiche (« :smiley_cat: Customer 12345 just started a subscription. », « :pouting_cat: ... just cancelled their free trial. », « :crying_cat_face: ... just cancelled their subscription. », « :scream_cat: ... got a billing issue. »).
  - Ensuite les champs « Product » et « Revenue » (« $5.99 »). Barre verte pour le positif, rouge pour le négatif. Expéditeur « RevenueCat ».
- **Superwall, Slack** : structure du message, copiée telle quelle de sa doc.
  ```
  [Emoji] [Event Description]
  ━━━━━━━━━━━━━━━━━━━━━
  💵 $9.99 USD (Proceeds: $6.99)
  📦 com.example.premium.monthly
  🌍 United States
  👤 User123
  🏪 APP_STORE
  🔗 Transaction: 700001234567890
  ```
  - En-tête du type « 💰 renewal ». Remboursement : « Header changes to "refunded [type]" », emoji 🤬, montant négatif.
  - Couleurs : vert pour le positif, rouge pour le négatif, gris pour le neutre. Sandbox : « Sent to Slack with 🧪 indicator ».
- **RevenueCat Mobile** (https://apps.apple.com/us/app/id6504531798, version 2.8.0 du 07/12/2026 ; blog https://www.revenuecat.com/blog/company/new-revenuecat-ios-ap)
  - Captures : `ref/revenuecat-mobile-blog-notifs.png`, `ref/revenuecat-mobile-appstore-01_Hero.jpg`, `ref/revenuecat-mobile-appstore-05_Widget.jpg`.
  - Promesse : « Notifications: Be the first to know when a purchase is made. »
  - Notes de version :
    - 1.12.8 et 1.13.0 : « Transaction notifications now include the subscriber's country flag » ;
    - 1.11 : « Custom alert sounds! » ;
    - 2.6.0 : « each kind of event has its own alert sound, so a billing issue no longer sounds like a cancellation. »
  - Widget : « ios.annual.6999 [CONVERSION] 69,99 US$ 5m ago ».
  - **Texte exact du push : non trouvé.**
- **Shopify**
  - Pages : https://help.shopify.com/en/manual/fulfillment/setup/notifications/staff-notifications, https://help.shopify.com/en/manual/shopify-admin/shopify-app/troubleshooting-shopify-app, https://community.shopify.com/t/you-have-a-sale-voice-now-on-push-notification/159308.
  - Notifications d'équipe : « Add recipient », puis **« Send test notification »** (données de commande fictives). Le propriétaire reçoit toutes les nouvelles commandes par défaut.
  - App : interrupteurs « New Orders », « Timeline Mentions ». Son « Cha-Ching ». Sur Android : « Missing Sounds like the Shopify Cha-Ching? » avec « Install Shopify Sounds ». « iOS devices don't support individual app sound settings. »
  - **Texte exact du push : non trouvé.**
- **Dodo**, e-mail « Subscription Started » : « When the subscription starts with a trial, the notification says that a trial started. The email shows the price and billing interval, the trial end date, and the trial charge: Free ».
- **Appfigures**, e-mail d'avis (`ref/appfigures-reviews-ratings-alerts.png`) :
  - en-tête « appfigures alerts » ;
  - « Hi Oz, There are 4 new reviews for 7 Minute Workout:Home Exercise (iOS) » ;
  - des cartes avec la ligne « By Nooshi6754 · v6.3.1 · United States ».

**Gagnant :**
- Stripe pour l'alerte courte : titre + une phrase, les seuls textes exacts.
- Superwall pour le message Slack ou Discord : prix, produit, pays, store, transaction.
- RevenueCat Mobile pour le drapeau du pays.
- Dodo pour l'e-mail d'essai, qui donne la date de fin d'essai.

**À reproduire.** Apple ne donne pas le nom du client : le pays prend sa place.

**A. Alerte courte** (cloche Appolyn, aperçu Slack ou Discord, Telegram), sur le modèle Stripe « New payment / You received a payment of $12 from Jenny Rosen. » :
- Titre = libellé de l'événement (2.3). Corps = une phrase, montant, puis drapeau et pays.
- Exemples :
  - « Nouveau paiement » / « Tu as reçu un paiement de 29,99 € · 🇫🇷 France. » Ce titre sert pour Nouvel abonnement, Renouvellement, Essai converti et Achat unique.
  - « Essai commencé » / « Un client vient de commencer un essai gratuit de <produit> · 🇫🇷 France. »
- Phrases par événement, traduites des textes de repli de RevenueCat :
  - « Un client vient de commencer un abonnement à <produit> » (just started a subscription of) ;
  - « Un client vient de commencer un essai gratuit de <produit> » (just started a free trial of) ;
  - « Un client vient de passer de l'essai gratuit à l'abonnement payant pour <produit> » (just converted from a free trial of) ;
  - « Un client vient d'annuler son essai gratuit de <produit> » (just cancelled their free trial of) ;
  - « Un client vient de renouveler son abonnement à <produit> » (just renewed their subscription of) ;
  - « Un client vient d'annuler son abonnement à <produit> » (just cancelled their subscription of) ;
  - « Un client vient d'acheter <produit> » (just purchased) ;
  - « Un client a un problème de paiement sur <produit> » (got a billing issue on) ;
  - « Un client est passé de <ancien produit> à <nouveau produit> » (got a product change from ... to ...).

**B. Message Slack ou Discord** (structure Superwall, champs RevenueCat) :
```
💰 Essai converti
━━━━━━━━━━━━━━━━━━━━━
💵 29,99 €
📦 vision.pro.yearly
🌍 France
🏪 App Store
🔗 Transaction : 2000000123456789
```
- Emoji = colonne de 2.3. Pendant un essai, le prix s'affiche « Gratuit » (RevenueCat Mobile affiche « Free »). Un remboursement montre un montant négatif et 🤬. En sandbox, 🧪 devant l'en-tête.
- Barre de couleur : positif, négatif ou neutre (logique Superwall et RevenueCat), avec les teintes d'Appolyn.
- Pas de ligne 👤. Apple ne donne pas d'identifiant lisible, et la ligne 🔗 suffit pour retrouver la transaction.
- Le numéro de transaction pointe vers sa fiche dans Appolyn (RevenueCat lie le client à sa fiche).
- « Proceeds » (le net) : Apple ne le donne pas dans la notification. Superwall l'affiche, mais son calcul n'est pas documenté (non trouvé). On ne l'affiche que le jour où Appolyn le tire du rapport financier.

**C. E-mail par événement :**
- Ouverture sur le modèle d'Appfigures : « Salut <prénom>, ».
- Contenu pour un essai (Dodo) : produit, prix et période (« 29,99 € par an »), « Fin de l'essai : 19/12/2026 », « Payé aujourd'hui : Gratuit ». La date vient de `expiresDate`.
- Pied : « Pour gérer tes alertes, clique ici » (RevenueCat « To manage your delivery settings, click here »).

**D. Test :** bouton « Envoyer une alerte de test » sur chaque destination (Shopify « Send test notification » avec données fictives, RevenueCat « Send test event »). L'alerte de test porte 🧪.

**E. Sons** (Shopify Cha-Ching, un son par événement chez RevenueCat) : sans objet tant qu'Appolyn n'a pas d'app.

### 2.6 Résumé quotidien et hebdomadaire

**Ce que font les autres :**
- **Stripe :** push « Daily summary / Roastery (July 15) / Yesterday's revenue: $3,672 / Customers created: 120 ». Fiche App Store : « Opt in to receive daily business summaries via push notification ».
- **RevenueCat, Weekly Performance Summary**
  - Doc : https://www.revenuecat.com/docs/dashboard-and-metrics/performance-summaries. Capture : `ref/revenuecat-weekly-summary-email.png`.
  - Réglage : Account → Notifications → « Performance Summaries », choix des projets, « Update ». L'e-mail doit être vérifié.
  - Envoi le lundi à 8 h (heure de New York). La semaine va du dimanche au samedi.
  - Titre « Weekly Performance Summary / for the week of Dec 03 to Dec 09 ».
  - Cartes, dans cet ordre :
    1. « Revenue » : « $15,680 (+1.2%) Generated last week » ;
    2. « MRR » : « As of Dec 09 » ;
    3. « New Trials » : « Created last week » ;
    4. « Active Subscriptions » : « As of Dec 09 » ;
    5. « Initial CVR » : « Conversion of last week's new customers to any product within their first seen day » ;
    6. « Trial CVR » : « Conversion of last week's ended trials to payers within their trial end day ».
  - Une donnée vide s'affiche « - ».
- **RevenueCat, alertes d'anomalie**
  - Pages : https://www.revenuecat.com/docs/dashboard-and-metrics/anomaly-detection-notifications et https://www.revenuecat.com/feature/alerts-app-health.
  - Captures : `ref/revenuecat-anomaly-threshold.png`, `ref/revenuecat-anomaly-autodetect.png`, `ref/revenuecat-feature-alerts-app-health.png`.
  - Deux modes : « Custom Threshold Alerts » (en %) ou « Auto Detection Alerts ». Vérification deux fois par jour.
  - E-mail : « Revenue decrease detected in MeowMeow / Your revenue in project MeowMeow has changed significantly in the last 24 hours: / Change Detected: Revenue decreased by 45% / Last 24h Revenue: $560.00 / Previous 24h Revenue: $812.00 / GO TO CHARTS ». Expéditeur « RevenueCat Alerts ».
- **Adapty, rapports** (https://adapty.io/docs/reports)
  - Quotidien, hebdomadaire ou mensuel, à 9 h heure locale. L'hebdo part le lundi, le mensuel le 1er.
  - Un résumé de toutes les apps ou un rapport par app.
  - Métriques et ordre : ceux de la vue Overview. Chaque chiffre est comparé à la période précédente.
  - Chemin : Account → « Email reports » → Edit → « Save changes ».
- **Appfigures, rapports par e-mail**
  - Pages : https://help.appfigures.com/en/article/setting-up-email-reports-17ig5ti/ et https://slack.com/apps/A0789LKLZ.
  - Chemin : Profil → Email Reports → « Create Email Report » → fréquence, apps, destinataires (n'importe quelle adresse) → « Save ».
  - Un nouveau compte a 3 rapports d'office : quotidien, hebdomadaire, mensuel.
  - Le quotidien part quand tous les stores ont publié leurs données, au plus tard vers 16 h (heure de New York).
  - Contenu : « summary of downloads and revenue, ranks, reviews, and featured placements ».
  - Slack « Sales Summary » : « Get a daily summary of downloads, revenue, and subscription analytics ». Options Apps « All Apps or Custom », Interval « Once a day or once a week ».

**Gagnant :**
- Adapty pour le rythme : quotidien à 9 h locale, comparaison à la période précédente, par app ou toutes apps.
- RevenueCat pour le contenu, l'ordre des cartes et le « - ».
- Stripe pour la version courte.
- Appfigures pour les blocs avis et classements, qu'Appolyn a déjà (voir A9 de `avis-concurrents.md`).

**À reproduire :**
- **Réglage** (dans Réglages › Alertes) :
  - « Résumé » : Quotidien / Hebdomadaire / Mensuel (Adapty). Défaut : les 3, comme les 3 rapports d'office d'Appfigures.
  - Envoi à 9 h heure locale. Hebdo le lundi, mensuel le 1er (Adapty).
  - « Toutes les apps » ou une seule app (Adapty, Appfigures).
- **Version courte** (cloche, Slack, Discord), sur le modèle Stripe :
  - « Résumé du jour » / « <App> (11 déc.) » / « Revenus d'hier : 59,98 € » / « Nouveaux clients : 2 ».
  - « Nouveaux clients » traduit « Customers created ».
- **E-mail**
  - Titre sur le modèle RevenueCat : « Résumé du 11/12/2026 » ; en hebdo « Résumé de la semaine du 07/12 au 13/12 ».
  - Cartes dans l'ordre RevenueCat, chacune avec sa variation en % par rapport à la période précédente :
    1. « Revenus » (générés hier) ;
    2. « MRR » (au 11/12) ;
    3. « Nouveaux essais » (créés hier) ;
    4. « Abonnements actifs » (au 11/12) ;
    5. « Conversion des essais » : essais terminés hier, devenus payants le jour de leur fin.
  - Donnée manquante : « - ».
  - Puis les blocs Appfigures : téléchargements, classements, avis, mises en avant. Leur ordre exact chez Appfigures : non trouvé.
- **D'où viennent les chiffres :**
  - Revenus, essais et conversions : notifications Apple, donc disponibles à 9 h.
  - Téléchargements : rapports de ventes. Ils arrivent plus tard ; Appfigures attend que les stores aient publié.
- **Plus tard :** alerte de baisse de revenus façon RevenueCat (seuil en % ou détection automatique, deux fois par jour). Texte traduit : « Baisse de revenus détectée sur <app> / Revenus des dernières 24 h : 12,00 € / 24 h précédentes : 59,98 € ».

### 2.7 Fil des événements

**Ce que font les autres :**
- **RevenueCat, Overview** (https://www.revenuecat.com/docs/dashboard-and-metrics/overview)
  - « a table of the most recent transactions shown in real time. Transactions include trial starts, trial conversions, purchases, and renewals. » Dates en UTC. Interrupteur « Sandbox data ».
  - **Noms exacts des colonnes de « Recent transactions » : non trouvés.**
- **RevenueCat, Customer History** (doc citée en 2.3)
  - Captures : `ref/revenuecat-customer-history.png`, `ref/revenuecat-customer-event-details.png`, `ref/revenuecat-customer-details.png`.
  - Une ligne = icône + phrase + date + lien. Exemple : « Renewed their subscription of [icône Apple] Weekly - Standard (sc.plus.weekly) for CNY 22 », « 2025-06-11 at 03:21 AM UTC », « View Detail ».
  - Tri par `purchase_at_ms`.
  - État vide : « If the Customer History is empty, it means we haven't received a purchase receipt for the user. »
  - Le détail d'un événement contient un tableau « Integrations », colonnes « Destination | Status | Delivered ». Lignes « Developer push notifications ✓ Sent », « Slack ✓ Sent ».
- **RevenueCat Mobile**, liste Transactions (`ref/revenuecat-mobile-appstore-04_Customer_History.jpg`, `ref/revenuecat-mobile-blog-hero.png`)
  - Une ligne = identifiant produit + prix (« Free », « $2.90 ») + « 3m ago · Stripe » + pastille TRIAL / NEW SUB / RENEWAL / CONVERSION.
  - Le détail montre Product, Revenue, Date, Country, Store, Type.
  - 2.6.0 : « Transactions: status badges now match the web dashboard. »
- **RevenueCat, journal d'un webhook** (`ref/revenuecat-webhook-test-event.png`)
  - Bloc « Webhook Events » avec « Send test event », « Refresh » et le filtre « Show all Events ».
  - Une ligne en échec a « Retry ».
- **Adapty**
  - « Last sent events » (`ref/adapty-slack-config.png`) : colonnes « Event name | Status | Environment | Date time ». État vide : **« No Data »**.
  - « Event feed » (https://adapty.io/docs/event-feed) : montre le statut d'envoi aux intégrations et un bouton « View Profile ». Les événements sont gardés 2 semaines.
- **Appfigures** : flux de transactions non trouvé sur les pages ouvertes.

**Gagnant :**
- RevenueCat Mobile pour la ligne : pastille, produit, prix, temps relatif, store.
- RevenueCat Customer History pour les phrases et le détail avec le statut de livraison.
- Adapty pour le journal d'envoi et son état vide.

**À reproduire :**
- **Place :**
  - Bloc « Transactions récentes » sur l'accueil de l'app (place de RevenueCat Overview), en temps réel, le plus récent en haut.
  - Page complète « Alertes », onglet « Fil ».
- **Ligne (RevenueCat Mobile) :**
  - pastille du type : « ESSAI », « NOUVEL ABO », « RENOUVELLEMENT », « CONVERSION », puis les autres types de 2.3 ;
  - produit, prix (« Gratuit » ou « 29,99 € ») et drapeau ;
  - « il y a 3 min · App Store ».
- **Phrase au survol ou en version longue (RevenueCat Customer History) :** « A renouvelé son abonnement Annuel (vision.pro.yearly) pour 29,99 € », « 11/12/2026 à 03:21 », « Voir le détail ». L'heure est affichée avec son fuseau (RevenueCat affiche « UTC »).
- **Détail (RevenueCat Mobile et Event Details) :**
  - Produit, Revenu, Date, Pays, Store, Type, plus Environnement et Transaction ;
  - tableau « Intégrations » : « Destination | Statut | Envoyé », par exemple « Slack ✓ Envoyé ».
- **Interrupteur « Données sandbox »** (RevenueCat), éteint par défaut.
- **États vides :**
  - Fil vide, ligne d'état RevenueCat : « Aucune notification reçue ».
  - Explication traduite de RevenueCat : « Si le fil est vide, c'est qu'Apple ne nous a encore envoyé aucune notification. » Lien « Configurer les notifications serveur » vers 2.1.
  - Journal d'une destination vide (Adapty) : « Aucune donnée ».
- **Journal par destination**, sous son réglage (Adapty « Last sent events », RevenueCat « Webhook Events ») :
  - colonnes « Événement | Statut | Environnement | Date et heure » ;
  - boutons « Envoyer un événement de test » et « Rafraîchir », filtre « Tous les événements » ;
  - « Réessayer » sur une ligne en échec.

### 2.8 Adapty et Superwall : là où ils font mieux

- **Superwall, page de connexion (2.1).** Il lit l'état réel chez Apple avec 8 pastilles et configure prod et sandbox en un clic. Il demande avant d'écraser une autre URL et transfère vers l'ancien serveur. Il propose 3 chemins en onglets, puis replie le bloc une fois réglé. C'est mieux que RevenueCat, qui ne montre que « No notifications received ».
- **Superwall, message Slack (2.5).** Prix, net, produit, pays, store et transaction, un emoji par événement et 🧪 en sandbox. C'est plus complet que RevenueCat (Product et Revenue seulement).
- **Superwall, filtre (2.2).** Deux préréglages, « Revenue Events Only » et « All Subscription Events », avec leur liste exacte.
- **Adapty, libellés (2.3).** Essais et abonnements séparés, avec « Trial renewal cancelled » face à « Subscription renewal cancelled ». Groupes « Issues » avec « Entered grace period ».
- **Adapty, journal (2.7).** « Last sent events » avec Environment et l'état vide « No Data ».
- **Adapty, rapports (2.6).** 9 h heure locale, quotidien, hebdomadaire ou mensuel, comparaison à la période précédente.
- **Adapty, Slack (2.4) : moins bien.** Un jeton de bot et une app Slack avec un scope OAuth, contre une simple URL chez Superwall et RevenueCat.

---

## 3. Non trouvé

- La mise en page du tableau « Communication preferences » de Stripe (derrière la connexion, lecture refusée).
- Le texte exact du push de RevenueCat Mobile et celui du push Shopify.
- Les colonnes de « Recent transactions » de RevenueCat.
- L'ordre des sections de l'e-mail quotidien d'Appfigures.
- Un flux de transactions chez Appfigures.
- Microsoft Teams chez Appfigures.
- La méthode de calcul du « Proceeds » de Superwall.
- Le rôle minimum de la clé API App Store Connect pour `PATCH /v1/apps/{id}`.
- Les noms français de l'interface d'App Store Connect.
- L'envoi ou non d'un résumé les jours sans activité (RevenueCat, Adapty, Appfigures).
- Le texte de l'article Discord « Intro to Webhooks », non ouvert.

---

## 4. Ordre de construction

1. **Réception et connexion (2.1).**
   - Route V2 qui vérifie la signature et répond 200 tout de suite.
   - URL par app avec un jeton.
   - Bloc dans Réglages › App Store Connect : pastilles, « Configurer l'URL pour moi » (PATCH), transfert vers l'ancienne URL, étapes manuelles, « Vérifier à nouveau ».
2. **Traduction des notifications en événements (2.3).** Table de 2.3, détection d'essai par `FREE_TRIAL`, conversion par la règle RevenueCat.
3. **Fil (2.7).** « Transactions récentes » sur l'accueil, page Alertes, détail, état vide.
4. **Slack et Discord (2.4, 2.5).** Formulaire Superwall et message Superwall. Pas de service d'envoi à ajouter : c'est le plus rapide pour avoir l'alerte sur le téléphone.
5. **Réglages par destination (2.2).** Onglets de canal Dodo, groupes Adapty, préréglages Superwall, défaut « tout activé », « Production seulement ».
6. **E-mail (2.4, 2.5).** Il faut d'abord un service d'envoi : il n'y en a aucun dans le code.
7. **Résumé quotidien (2.6),** avec les blocs avis et classements (A9 de `avis-concurrents.md`).
8. **Plus tard :**
   - webhook générique ;
   - Telegram ;
   - « Add to Slack » ;
   - champ « clé In-App Purchase », pour la notification de test et l'historique des notifications manquées ;
   - alerte de baisse de revenus.

---

## 5. Élément d'Appolyn → pris chez qui → adresse

| Élément d'Appolyn | Pris chez | Adresse |
|---|---|---|
| Place du bloc (sous la clé API, dans les réglages) | Superwall | https://superwall.com/docs/dashboard/dashboard-settings/app-store-server-notifications |
| Phrase d'intro du bloc | Superwall | idem |
| Pastilles d'état (Configurée, Reçues, Autre serveur, Non configurée, Clé API requise, Impossible de vérifier) | Superwall | idem |
| « Aucune notification reçue » | RevenueCat | https://www.revenuecat.com/docs/platform-resources/server-notifications/apple-server-notifications |
| « Dernière notification il y a N jours » (dès 7 jours) | Superwall | https://superwall.com/docs/dashboard/dashboard-settings/app-store-server-notifications |
| « Configurer l'URL pour moi » (prod + sandbox) | Superwall, RevenueCat (« Apply in App Store Connect ») | idem et https://www.revenuecat.com/docs/platform-resources/server-notifications/apple-server-notifications |
| PATCH `subscriptionStatusUrl*` | Apple | https://developer.apple.com/documentation/technotes/tn3180-reverting-app-store-server-notifications-v1 |
| Demande avant d'écraser une autre URL, puis transfert | Superwall (`forward_replaced`), RevenueCat (« Forwarding URL ») | les deux adresses ci-dessus |
| Onglets Apple / RevenueCat / ton serveur | Superwall | https://superwall.com/docs/dashboard/dashboard-settings/app-store-server-notifications |
| « Garde cette URL secrète » | Superwall | idem |
| « Afficher l'URL de cette app » (bloc replié) | Superwall | idem |
| Étapes manuelles dans App Store Connect | Apple | https://developer.apple.com/help/app-store-connect/configure-in-app-purchase-settings/enter-server-urls-for-app-store-server-notifications |
| Conseil de test TestFlight sandbox | Superwall | https://superwall.com/docs/integrations/slack |
| Notification de test (avec clé In-App Purchase) | Apple | https://developer.apple.com/documentation/appstoreserverapi/request-a-test-notification |
| Onglets de canal, liste d'adresses, Tout activer / Tout désactiver, enregistrement immédiat, plafond de 10 | Dodo Payments | https://docs.dodopayments.com/features/communication-preferences |
| Groupes Essais / Abonnements / Problèmes | Adapty | https://adapty.io/docs/slack |
| Préréglages « Revenus seulement » / « Tous les événements » | Superwall | https://superwall.com/docs/integrations/slack |
| Défaut « tout activé » | Adapty, RevenueCat Mobile 2.0.0 | https://adapty.io/docs/slack, https://apps.apple.com/us/app/id6504531798 |
| Défaut « Production seulement », marque 🧪 | Superwall | https://superwall.com/docs/integrations/slack |
| Filtre « Toutes les apps » | RevenueCat, Appfigures | https://www.revenuecat.com/docs/integrations/webhooks, https://help.appfigures.com/en/article/creating-and-managing-alerts-po19ie/ |
| Libellés des événements | RevenueCat, Adapty, Superwall | https://www.revenuecat.com/docs/dashboard-and-metrics/customer-profile, https://adapty.io/docs/slack, https://superwall.com/docs/integrations/slack |
| Règle « Essai converti » | RevenueCat | https://www.revenuecat.com/docs/integrations/webhooks/event-types-and-fields |
| Correspondance notifications Apple → événements | Apple | https://developer.apple.com/documentation/appstoreservernotifications/notificationtype |
| Formulaire Slack (URL, sandbox, événements, « Activer Slack ») | Superwall | https://superwall.com/docs/integrations/slack |
| Aide Slack en 3 étapes avec captures, message de réussite | RevenueCat | https://www.revenuecat.com/docs/integrations/third-party-integrations/slack |
| « Add to Slack » (plus tard) | Appfigures, AppFollow | https://help.appfigures.com/en/article/creating-and-managing-alerts-po19ie/, https://support.appfollow.io/hc/en-us/articles/4405253038353 |
| Discord par URL de webhook | RevenueCat | https://www.revenuecat.com/docs/integrations/third-party-integrations/discord |
| Formulaire webhook générique, retries, Actif / Désactivé | RevenueCat | https://www.revenuecat.com/docs/integrations/webhooks |
| Adresses e-mail séparées par des virgules | AppFollow | https://support.appfollow.io/hc/en-us/articles/4409544263569 |
| Lien en pied d'e-mail qui coupe tout | Appfigures, RevenueCat | https://help.appfigures.com/en/article/creating-and-managing-alerts-po19ie/, https://www.revenuecat.com/docs/dashboard-and-metrics/anomaly-detection-notifications |
| Cloche « Dans Appolyn » | Dodo Payments | https://docs.dodopayments.com/features/communication-preferences |
| Temps réel ou « une fois par jour » | AppFollow, Appfigures | https://support.appfollow.io/hc/en-us/articles/4409544263569, https://help.appfigures.com/en/article/creating-and-managing-alerts-po19ie/ |
| Telegram (plus tard) | AppFollow | https://support.appfollow.io/hc/en-us/articles/4409544263569 |
| Alerte courte « Nouveau paiement / Tu as reçu un paiement de… » | Stripe | https://apps.apple.com/us/app/stripe-dashboard/id978516833 (capture 7), https://docs.stripe.com/dashboard/mobile |
| Drapeau du pays dans l'alerte | RevenueCat Mobile | https://apps.apple.com/us/app/id6504531798 |
| Phrases par événement | RevenueCat (textes de repli Slack) | https://www.revenuecat.com/docs/integrations/third-party-integrations/slack |
| Message Slack ou Discord (emoji, prix, produit, pays, store, transaction) | Superwall | https://superwall.com/docs/integrations/slack |
| Champs Produit / Revenu, lien vers la fiche | RevenueCat | https://www.revenuecat.com/docs/integrations/third-party-integrations/slack |
| E-mail d'essai (prix, période, fin d'essai, « Gratuit ») | Dodo Payments | https://docs.dodopayments.com/features/communication-preferences |
| « Envoyer une alerte de test » | Shopify, RevenueCat | https://help.shopify.com/en/manual/fulfillment/setup/notifications/staff-notifications, https://www.revenuecat.com/docs/integrations/webhooks |
| Résumé court (Revenus d'hier, Nouveaux clients) | Stripe | https://apps.apple.com/us/app/stripe-dashboard/id978516833 |
| Rythme du résumé (9 h locale, lundi, le 1er, par app ou toutes) | Adapty | https://adapty.io/docs/reports |
| Cartes du résumé et leur ordre, « - » si vide | RevenueCat | https://www.revenuecat.com/docs/dashboard-and-metrics/performance-summaries |
| 3 rapports d'office, blocs téléchargements, classements, avis, mises en avant | Appfigures | https://help.appfigures.com/en/article/setting-up-email-reports-17ig5ti/ |
| Alerte de baisse de revenus (plus tard) | RevenueCat | https://www.revenuecat.com/docs/dashboard-and-metrics/anomaly-detection-notifications |
| « Transactions récentes » sur l'accueil, en temps réel | RevenueCat | https://www.revenuecat.com/docs/dashboard-and-metrics/overview |
| Ligne du fil (pastille, prix, « il y a 3 min · App Store ») | RevenueCat Mobile | https://apps.apple.com/us/app/id6504531798 |
| Phrase de ligne, « Voir le détail », état vide | RevenueCat | https://www.revenuecat.com/docs/dashboard-and-metrics/customer-profile |
| Tableau « Intégrations » dans le détail | RevenueCat | idem |
| Interrupteur « Données sandbox » | RevenueCat | https://www.revenuecat.com/docs/dashboard-and-metrics/overview |
| Journal par destination, « Aucune donnée » | Adapty | https://adapty.io/docs/slack |
| Envoyer un test, Rafraîchir, Réessayer | RevenueCat | https://www.revenuecat.com/docs/integrations/webhooks |
| Nom « Alertes » | Appfigures (« Alerts Hub »), RevenueCat (« RevenueCat Alerts ») | https://help.appfigures.com/en/article/creating-and-managing-alerts-po19ie/, https://www.revenuecat.com/docs/dashboard-and-metrics/anomaly-detection-notifications |
