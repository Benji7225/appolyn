// Générateur de politique de confidentialité d'app (outil gratuit public, 100 % navigateur).
// Logique pure : des réponses à cases à cocher → texte + liste des catégories « App Privacy » d'Apple à déclarer.
// Ce n'est PAS un conseil juridique : la page le dit, et le texte généré aussi.

export type PolicyInput = {
  appName: string;
  developer: string;
  email: string;
  date: string; // AAAA-MM-JJ
  account: boolean; // compte / e-mail
  analytics: boolean;
  crash: boolean;
  ads: boolean;
  purchases: boolean;
  push: boolean;
  location: boolean;
  photos: boolean;
  health: boolean;
  ai: boolean; // texte/données envoyés à un service d'IA tiers
  children: boolean; // l'app s'adresse aux enfants
  thirdParties: string; // noms séparés par des virgules (ex. Firebase, RevenueCat)
};

export const EMPTY_POLICY: PolicyInput = {
  appName: '', developer: '', email: '', date: '',
  account: false, analytics: false, crash: false, ads: false, purchases: false,
  push: false, location: false, photos: false, health: false, ai: false, children: false,
  thirdParties: '',
};

// Catégories de l'étiquette « App Privacy » d'App Store Connect (noms Apple) à déclarer pour chaque case cochée.
const APPLE_LABELS: { key: keyof PolicyInput; label: string }[] = [
  { key: 'account', label: 'Contact Info → Email Address (et Identifiers → User ID si tu as des comptes)' },
  { key: 'analytics', label: 'Usage Data → Product Interaction ; Identifiers → Device ID si l’outil l’utilise' },
  { key: 'crash', label: 'Diagnostics → Crash Data et Performance Data' },
  { key: 'ads', label: 'Identifiers → Device ID ; Usage Data → Advertising Data ; et App Tracking Transparency si tu pistes entre apps' },
  { key: 'purchases', label: 'Purchases → Purchase History (si tu stockes ou transmets l’historique d’achats)' },
  { key: 'push', label: 'Identifiers → Device ID (jeton de notification), selon le service utilisé' },
  { key: 'location', label: 'Location → Precise Location ou Coarse Location' },
  { key: 'photos', label: 'User Content → Photos or Videos' },
  { key: 'health', label: 'Health & Fitness → Health ou Fitness' },
  { key: 'ai', label: 'User Content → ce que tu envoies au service d’IA (texte, photos…), à déclarer si ça quitte l’appareil' },
];

export function appleLabels(i: PolicyInput): string[] {
  return APPLE_LABELS.filter((l) => i[l.key] === true).map((l) => l.label);
}

export function policyIssues(i: PolicyInput): string[] {
  const out: string[] = [];
  if (!i.appName.trim()) out.push('Indique le nom de l’app.');
  if (!i.developer.trim()) out.push('Indique ton nom ou celui de ta société.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(i.email.trim())) out.push('Indique une adresse e-mail de contact valide.');
  return out;
}

function list(items: string[]): string {
  return items.map((x) => `- ${x}`).join('\n');
}

export function generatePolicy(i: PolicyInput): string {
  const app = i.appName.trim() || '[App name]';
  const dev = i.developer.trim() || '[Developer or company name]';
  const mail = i.email.trim() || '[contact email]';
  const date = i.date || '[date]';
  const third = i.thirdParties.split(',').map((s) => s.trim()).filter(Boolean);

  const collected: string[] = [];
  if (i.account) collected.push('Account information: your email address and a user identifier, when you create an account.');
  if (i.purchases) collected.push('Purchase information: which subscription or in-app purchase you have. Payments are handled by Apple; we never see your card number.');
  if (i.analytics) collected.push('Usage data: which features you use and how often, so we can improve the app.');
  if (i.crash) collected.push('Diagnostics: crash reports and performance data, with basic device and system information.');
  if (i.ads) collected.push('Advertising data: an advertising or device identifier used to show and measure ads.');
  if (i.push) collected.push('Notification token: a device token, if you allow notifications.');
  if (i.location) collected.push('Location: your approximate or precise location, only if you grant permission.');
  if (i.photos) collected.push('Photos or videos you choose to add to the app, only if you grant permission.');
  if (i.health) collected.push('Health and fitness data you allow the app to read, only if you grant permission.');
  if (i.ai) collected.push('Content you submit to features powered by an AI service (for example text or images), sent to that service to produce a result.');

  const parts: string[] = [];
  parts.push(`# Privacy Policy for ${app}`);
  parts.push(`Last updated: ${date}`);
  parts.push(`${app} is provided by ${dev} ("we", "us"). This policy explains what information the app handles and the choices you have. Contact: ${mail}.`);

  parts.push('## Information we collect');
  parts.push(collected.length
    ? list(collected)
    : `${app} does not collect personal information. Everything stays on your device.`);
  if (collected.length) parts.push(i.ads ? 'We do not collect anything else.' : 'We do not collect anything else, and we do not sell your personal information.');

  parts.push('## How we use it');
  parts.push(collected.length
    ? 'We use this information to run the app, provide the features you ask for, fix problems and improve the app. We do not use it for anything unrelated.'
    : 'Because nothing is collected, there is nothing to use or share.');

  if (third.length || i.analytics || i.crash || i.ads || i.purchases || i.push || i.ai) {
    parts.push('## Third-party services');
    const kinds: string[] = [];
    if (i.purchases) kinds.push('Apple (payments and subscriptions)');
    if (i.analytics) kinds.push('an analytics provider');
    if (i.crash) kinds.push('a crash-reporting provider');
    if (i.ads) kinds.push('an advertising provider');
    if (i.push) kinds.push('a notification provider');
    if (i.ai) kinds.push('an AI service provider');
    parts.push(`${app} relies on ${kinds.join(', ') || 'third-party services'}, which process data on our behalf under their own privacy policies.${third.length ? ` Services in use: ${third.join(', ')}.` : ''}`);
  }

  if (i.ads) {
    parts.push('## Tracking and advertising');
    parts.push('If the app tracks you across other companies\' apps and websites, it asks for your permission first through Apple\'s App Tracking Transparency prompt. You can change this at any time in Settings → Privacy & Security → Tracking.');
  }

  parts.push('## Data retention and deletion');
  parts.push(i.account
    ? `We keep your information while your account exists. You can ask us to delete your account and data at any time by writing to ${mail}.`
    : collected.length
      ? `We keep this information only as long as needed for the purposes above. To ask for deletion, write to ${mail}.`
      : 'We hold no data about you, so there is nothing to delete.');

  parts.push('## Your rights');
  parts.push(`Depending on where you live (for example under the GDPR or the CCPA), you may have the right to access, correct, delete or export your information, and to object to some processing. To exercise a right, write to ${mail}.`);

  parts.push('## Children');
  parts.push(i.children
    ? `${app} is designed for children. We do not knowingly collect personal information from children beyond what is strictly needed to operate the app, and we do not show behavioral advertising to them. Parents can contact us at ${mail}.`
    : `${app} is not directed to children under 13, and we do not knowingly collect their personal information. If you believe a child has given us information, write to ${mail} and we will delete it.`);

  parts.push('## Changes');
  parts.push('We may update this policy. The date at the top shows the latest version. Significant changes will be announced in the app or on this page.');

  parts.push('## Contact');
  parts.push(`${dev} — ${mail}`);

  return parts.join('\n\n') + '\n';
}
