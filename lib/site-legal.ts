// Pages légales du site d'app générées par questionnaire (spec site.md §A6 points 2, 3, 5, 6).
// Source : Storepage et Storestand (questionnaire à cases → texte, aperçu en direct), AppLander
// (page « Suppression de compte »). Logique pure, textes en français. Pas un conseil juridique.

export type SiteLegal = {
  account: boolean;     // comptes utilisateurs
  purchases: boolean;
  analytics: boolean;
  crash: boolean;
  ads: boolean;
  push: boolean;
  location: boolean;
  photos: boolean;
  health: boolean;
  ai: boolean;
  children: boolean;
  thirdParties: string; // noms séparés par des virgules
  termsMode: 'apple' | 'generated'; // contrat de licence standard d'Apple (lien) ou texte généré
  deletionSteps: string; // étapes saisies par le dev (une par ligne) pour supprimer son compte
};

export const EMPTY_LEGAL: SiteLegal = {
  account: false, purchases: false, analytics: false, crash: false, ads: false, push: false,
  location: false, photos: false, health: false, ai: false, children: false,
  thirdParties: '', termsMode: 'apple', deletionSteps: '',
};

export const LEGAL_CHOICES: { key: keyof SiteLegal & string; label: string; hint: string }[] = [
  { key: 'account', label: 'Les utilisateurs créent un compte', hint: 'E-mail, connexion avec Apple, identifiant utilisateur.' },
  { key: 'purchases', label: 'Abonnements ou achats intégrés', hint: 'StoreKit, RevenueCat, Adapty…' },
  { key: 'analytics', label: 'Mesure d\'audience', hint: 'Firebase, Mixpanel, PostHog, TelemetryDeck…' },
  { key: 'crash', label: 'Rapports de plantage', hint: 'Crashlytics, Sentry…' },
  { key: 'ads', label: 'Publicité ou suivi entre apps', hint: 'AdMob, Meta, outils d\'attribution.' },
  { key: 'push', label: 'Notifications push', hint: 'APNs, OneSignal…' },
  { key: 'location', label: 'Localisation', hint: 'Approximative ou précise.' },
  { key: 'photos', label: 'Photos ou caméra', hint: 'Seulement si le contenu quitte l\'appareil ou que tu le stockes.' },
  { key: 'health', label: 'Données de santé ou de forme', hint: 'HealthKit.' },
  { key: 'ai', label: 'Envoie du contenu à un service d\'IA', hint: 'OpenAI, Anthropic, Gemini…' },
  { key: 'children', label: 'App conçue pour les enfants', hint: 'Catégorie Enfants : règles plus strictes, prends un avis juridique.' },
];

export const APPLE_STD_EULA = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';

export type LegalCtx = { name: string; seller?: string; email?: string; date?: string };

const ph = (v: string | undefined, fallback: string) => (v && v.trim() ? v.trim() : fallback);
const bullets = (items: string[]) => items.map((x) => `- ${x}`).join('\n');
const frDate = (iso?: string) => {
  const d = iso ? new Date(iso) : new Date();
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
};

export function generatePrivacyFr(l: SiteLegal, c: LegalCtx): string {
  const app = c.name;
  const dev = ph(c.seller, '[TON NOM / TA SOCIÉTÉ]');
  const mail = ph(c.email, '[TON EMAIL]');
  const third = l.thirdParties.split(',').map((s) => s.trim()).filter(Boolean);

  const collected: string[] = [];
  if (l.account) collected.push('Compte : ton adresse e-mail et un identifiant utilisateur, quand tu crées un compte.');
  if (l.purchases) collected.push('Achats : l\'abonnement ou l\'achat que tu possèdes. Le paiement est géré par Apple ; nous ne voyons jamais ton numéro de carte.');
  if (l.analytics) collected.push('Usage : les fonctions que tu utilises et leur fréquence, pour améliorer l\'app.');
  if (l.crash) collected.push('Diagnostics : rapports de plantage et de performance, avec des informations de base sur l\'appareil et le système.');
  if (l.ads) collected.push('Publicité : un identifiant publicitaire ou d\'appareil servant à afficher et mesurer des publicités.');
  if (l.push) collected.push('Notifications : un jeton d\'appareil, si tu autorises les notifications.');
  if (l.location) collected.push('Localisation : ta position approximative ou précise, seulement si tu en donnes l\'autorisation.');
  if (l.photos) collected.push('Photos ou vidéos que tu choisis d\'ajouter dans l\'app, seulement si tu en donnes l\'autorisation.');
  if (l.health) collected.push('Santé et forme : les données que tu autorises l\'app à lire, seulement si tu en donnes l\'autorisation.');
  if (l.ai) collected.push('Contenu envoyé à un service d\'IA (par exemple du texte ou des images), transmis à ce service pour produire un résultat.');

  const p: string[] = [];
  p.push(`Dernière mise à jour : ${frDate(c.date)}`);
  p.push(`${app} est fournie par ${dev} (« nous »). Cette politique explique quelles informations l'app traite et les choix dont tu disposes. Contact : ${mail}.`);

  p.push('Informations collectées');
  p.push(collected.length ? bullets(collected) : `${app} ne collecte aucune information personnelle. Tout reste sur ton appareil.`);
  if (collected.length) p.push(l.ads ? 'Nous ne collectons rien d\'autre.' : 'Nous ne collectons rien d\'autre et nous ne vendons pas tes informations personnelles.');

  p.push('Utilisation');
  p.push(collected.length
    ? 'Nous utilisons ces informations pour faire fonctionner l\'app, fournir les fonctions que tu demandes, corriger les problèmes et améliorer l\'app. Rien d\'étranger à ces usages.'
    : 'Rien n\'étant collecté, il n\'y a rien à utiliser ni à partager.');

  if (third.length || l.analytics || l.crash || l.ads || l.purchases || l.push || l.ai) {
    const kinds: string[] = [];
    if (l.purchases) kinds.push('Apple (paiements et abonnements)');
    if (l.analytics) kinds.push('un service de mesure d\'audience');
    if (l.crash) kinds.push('un service de rapports de plantage');
    if (l.ads) kinds.push('un service publicitaire');
    if (l.push) kinds.push('un service de notifications');
    if (l.ai) kinds.push('un service d\'IA');
    p.push('Services tiers');
    p.push(`${app} s'appuie sur ${kinds.join(', ') || 'des services tiers'}, qui traitent des données pour notre compte selon leur propre politique de confidentialité.${third.length ? ` Services utilisés : ${third.join(', ')}.` : ''}`);
  }

  if (l.ads) {
    p.push('Suivi et publicité');
    p.push('Si l\'app te suit entre les apps et sites d\'autres entreprises, elle te demande d\'abord ton accord via la fenêtre App Tracking Transparency d\'Apple. Tu peux changer d\'avis à tout moment dans Réglages > Confidentialité et sécurité > Suivi.');
  }

  p.push('Conservation et suppression');
  p.push(l.account
    ? `Nous gardons tes informations tant que ton compte existe. Tu peux supprimer ton compte et tes données à tout moment depuis la page « Suppression de compte » de ce site, ou en écrivant à ${mail}.`
    : collected.length
      ? `Nous gardons ces informations le temps nécessaire aux usages ci-dessus. Pour demander leur suppression, écris à ${mail}.`
      : 'Nous ne détenons aucune donnée te concernant : il n\'y a rien à supprimer.');

  p.push('Tes droits');
  p.push(`Selon ton lieu de résidence (par exemple avec le RGPD ou le CCPA), tu peux demander l'accès, la rectification, la suppression ou l'export de tes informations, et t'opposer à certains traitements. Pour exercer un droit, écris à ${mail}.`);

  p.push('Enfants');
  p.push(l.children
    ? `${app} est conçue pour les enfants. Nous ne collectons aucune information personnelle d'un enfant au-delà du strict nécessaire au fonctionnement de l'app, et nous n'affichons pas de publicité comportementale. Les parents peuvent nous écrire à ${mail}.`
    : `${app} ne s'adresse pas aux enfants de moins de 13 ans et nous ne collectons pas sciemment leurs informations. Si tu penses qu'un enfant nous en a transmis, écris à ${mail} : nous les supprimerons.`);

  p.push('Modifications');
  p.push('Nous pouvons mettre à jour cette politique. La date en haut indique la dernière version. Les changements importants seront annoncés dans l\'app ou sur cette page.');

  p.push('Contact');
  p.push(`${dev} · ${mail}`);
  return p.join('\n\n');
}

export function generateTermsFr(l: SiteLegal, c: LegalCtx): string {
  const app = c.name;
  const dev = ph(c.seller, '[TON NOM / TA SOCIÉTÉ]');
  const mail = ph(c.email, '[TON EMAIL]');
  if (l.termsMode === 'apple') {
    return [
      `${app} est distribuée sur l'App Store par ${dev}. Son utilisation est régie par le contrat de licence standard d'Apple pour les apps sous licence (Apple Standard EULA) :`,
      APPLE_STD_EULA,
      `Pour toute question sur ces conditions : ${mail}.`,
    ].join('\n\n');
  }
  const p: string[] = [];
  p.push(`Dernière mise à jour : ${frDate(c.date)}`);
  p.push(`En utilisant ${app}, fournie par ${dev}, tu acceptes les présentes conditions. Si tu n'es pas d'accord, n'utilise pas l'app.`);
  p.push('Licence');
  p.push(`Nous t'accordons une licence personnelle, non exclusive et non transférable pour utiliser ${app} sur tes appareils Apple, selon les règles d'utilisation de l'App Store.`);
  if (l.account) { p.push('Compte'); p.push('Tu es responsable de la confidentialité de tes identifiants et de l\'activité de ton compte. Tu peux supprimer ton compte à tout moment.'); }
  if (l.purchases) { p.push('Abonnements et achats'); p.push('Les paiements sont gérés par Apple. Les abonnements se renouvellent automatiquement sauf annulation au moins 24 heures avant la fin de la période en cours. Tu les gères dans Réglages > ton compte > Abonnements. Les remboursements relèvent d\'Apple.'); }
  p.push('Usage acceptable');
  p.push('Tu t\'engages à ne pas détourner l\'app, tenter d\'en extraire le code, ni l\'utiliser d\'une manière contraire à la loi.');
  p.push('Garantie et responsabilité');
  p.push(`${app} est fournie « telle quelle ». Dans la limite permise par la loi, nous ne sommes pas responsables des dommages indirects liés à son utilisation.`);
  p.push('Contact');
  p.push(`${dev} · ${mail}`);
  return p.join('\n\n');
}

export function generateDeletionFr(l: SiteLegal, c: LegalCtx): string {
  const app = c.name;
  const mail = ph(c.email, '[TON EMAIL]');
  const steps = l.deletionSteps.split('\n').map((s) => s.replace(/^\s*(\d+[.)]|[-•*])\s*/, '').trim()).filter(Boolean);
  const p: string[] = [];
  p.push(`Tu peux supprimer ton compte ${app} et les données qui y sont liées à tout moment.`);
  if (steps.length) {
    p.push('Dans l\'app :');
    p.push(steps.map((s, i) => `${i + 1}. ${s}`).join('\n'));
  }
  p.push(`${steps.length ? 'Tu ne peux pas ouvrir l\'app ? Écris' : 'Pour supprimer ton compte, écris'} à ${mail} depuis l'adresse liée à ton compte : nous le supprimons ainsi que tes données personnelles dans un délai raisonnable.`);
  p.push('Ce qui est supprimé : ton compte, ton adresse e-mail et les données associées à ton compte. Ton abonnement n\'est pas annulé automatiquement : annule-le dans Réglages iOS > ton compte > Abonnements.');
  return p.join('\n\n');
}

/** app-ads.txt : contenu collé par le dev, nettoyé (une ligne = un enregistrement ou un commentaire). */
export function cleanAppAds(raw: string | undefined): string {
  return (raw ?? '').split('\n').map((l) => l.replace(/\s+$/, '').replace(/^\s+/, '')).filter(Boolean).join('\n');
}

/** Une ligne valide d'app-ads.txt : « domaine, identifiant, DIRECT|RESELLER[, id d'autorité] », commentaire ou variable. */
export function appAdsIssues(raw: string | undefined): string[] {
  const out: string[] = [];
  cleanAppAds(raw).split('\n').forEach((line, i) => {
    const s = line.split('#')[0].trim();
    if (!s) return;
    if (/^(contact|subdomain|inventorypartnerdomain|ownerdomain|managerdomain)\s*=/i.test(s)) return;
    const f = s.split(',').map((x) => x.trim());
    if (f.length < 3 || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(f[0]) || !f[1] || !/^(direct|reseller)$/i.test(f[2])) out.push(`Ligne ${i + 1} : format attendu « domaine, identifiant, DIRECT ou RESELLER ».`);
  });
  return out;
}

/** llms.txt d'un site d'app (format llmstxt.org), généré à partir du contenu du site. */
export function buildAppLlmsTxt(o: { name: string; description: string; canonical: string; pages: { label: string; url: string }[]; faq: { q: string; a: string }[]; appStoreUrl: string; seller?: string }): string {
  const L: string[] = [];
  L.push(`# ${o.name}`, '', `> ${o.description.replace(/\s+/g, ' ').trim()}`, '');
  L.push('## Liens', '', `- [Accueil](${o.canonical}) : présentation de l'app.`, `- [App Store](${o.appStoreUrl}) : télécharger l'app.`);
  for (const p of o.pages) L.push(`- [${p.label}](${p.url})`);
  if (o.faq.length) {
    L.push('', '## Questions fréquentes', '');
    for (const f of o.faq.slice(0, 10)) L.push(`- ${f.q.trim()} ${f.a.replace(/\s+/g, ' ').trim()}`);
  }
  if (o.seller) L.push('', '## Éditeur', '', `- ${o.seller}`);
  return L.join('\n') + '\n';
}
