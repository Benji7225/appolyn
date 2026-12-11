// Checklist de soumission App Store (outil public, anglais). Logique pure.
// Les numéros renvoient aux App Store Review Guidelines d'Apple ; à revérifier
// sur https://developer.apple.com/app-store/review/guidelines/ à chaque passage SEO.

export type Profile = {
  account: boolean;      // création de compte dans l'app
  thirdPartyLogin: boolean; // connexion Google / Facebook / etc.
  purchases: boolean;    // abonnements ou achats intégrés
  ugc: boolean;          // contenu publié par les utilisateurs
  tracking: boolean;     // pubs, suivi entre apps / sites
  permissions: boolean;  // caméra, micro, photos, localisation, contacts…
  ai: boolean;           // contenu utilisateur envoyé à un service d'IA tiers
  encryption: boolean;   // chiffrement propre (au-delà de HTTPS / iOS)
};

export const EMPTY_PROFILE: Profile = {
  account: false, thirdPartyLogin: false, purchases: false, ugc: false,
  tracking: false, permissions: false, ai: false, encryption: false,
};

export type CheckItem = {
  key: string;
  group: 'Listing' | 'Privacy' | 'Review' | 'Payments' | 'Build';
  title: string;
  why: string;
  rule?: string;            // référence aux guidelines
  when?: keyof Profile;     // n'apparaît que si la case est cochée
};

export const ITEMS: CheckItem[] = [
  // Build
  { key: 'release-build', group: 'Build', title: 'Test the exact build you submit, on a real device', why: 'Crashes and broken flows are the most common reason for rejection.', rule: '2.1' },
  { key: 'no-placeholder', group: 'Build', title: 'Remove placeholder text, test data and dead buttons', why: 'Apple expects a complete app with working links and no “lorem ipsum”.', rule: '2.1' },
  { key: 'not-a-wrapper', group: 'Build', title: 'Make sure the app does more than a repackaged website', why: 'Apps with minimal functionality can be rejected.', rule: '4.2' },
  { key: 'privacy-manifest', group: 'Build', title: 'Include a privacy manifest (PrivacyInfo.xcprivacy) for your code and SDKs', why: 'Apple asks for required-reason API declarations in your app and the SDKs it bundles. Check each SDK is up to date.' },
  // Listing
  { key: 'screenshots', group: 'Listing', title: 'Upload screenshots in the required sizes', why: 'Missing or wrong-size screenshots block submission. Use our screenshot size checker.', rule: '2.3' },
  { key: 'honest-metadata', group: 'Listing', title: 'Make title, subtitle and screenshots match what the app really does', why: 'Misleading metadata, other platforms’ names or unrelated keywords can be rejected.', rule: '2.3' },
  { key: 'support-url', group: 'Listing', title: 'Add a support URL that shows a real way to contact you', why: 'Required in App Store Connect; reviewers and users must be able to reach you.', rule: '1.5' },
  { key: 'age-rating', group: 'Listing', title: 'Answer the age rating questionnaire honestly', why: 'A rating that does not match the content can get the app rejected or the rating changed.' },
  // Privacy
  { key: 'privacy-url', group: 'Privacy', title: 'Publish a privacy policy and add its URL in App Store Connect and in the app', why: 'Required for every app. Our privacy policy generator gives you a template.', rule: '5.1.1' },
  { key: 'privacy-labels', group: 'Privacy', title: 'Fill in the App Privacy answers, including data collected by SDKs', why: 'The label must match what the app and its third-party code actually do.', rule: '5.1.1' },
  { key: 'purpose-strings', group: 'Privacy', title: 'Write a clear purpose string for every permission you request', why: 'The prompt text must explain why you need access; a missing or vague one is a classic rejection.', rule: '5.1.1', when: 'permissions' },
  { key: 'att', group: 'Privacy', title: 'Ask for App Tracking Transparency permission before tracking', why: 'If you track users across other companies’ apps or sites, you need the ATT prompt and a usage description.', rule: '5.1.2', when: 'tracking' },
  { key: 'ai-disclosure', group: 'Privacy', title: 'Tell users when their content is sent to a third-party AI service', why: 'Say it in your privacy policy and in the app, and get consent where your policy or the law requires it.', rule: '5.1.2', when: 'ai' },
  // Review
  { key: 'demo-account', group: 'Review', title: 'Give App Review a working demo account and notes', why: 'Reviewers must reach every feature. Without credentials the app is rejected as incomplete.', rule: '2.1', when: 'account' },
  { key: 'account-deletion', group: 'Review', title: 'Let users delete their account from inside the app', why: 'Apps that let people create an account must also let them start its deletion in the app.', rule: '5.1.1(v)', when: 'account' },
  { key: 'equivalent-login', group: 'Review', title: 'Offer an equivalent login that limits data collection, such as Sign in with Apple', why: 'Apps using a third-party or social login must also offer such an option, unless an exception applies.', rule: '4.8', when: 'thirdPartyLogin' },
  { key: 'ugc-controls', group: 'Review', title: 'Add reporting, blocking and a way to filter objectionable content', why: 'Apps with user-generated content need moderation tools and a contact for abuse reports.', rule: '1.2', when: 'ugc' },
  { key: 'export-compliance', group: 'Review', title: 'Answer export compliance, and set ITSAppUsesNonExemptEncryption', why: 'Required at upload. Standard HTTPS usually counts as exempt; custom cryptography may need documents.', when: 'encryption' },
  // Payments
  { key: 'iap-only', group: 'Payments', title: 'Sell digital content and features with in-app purchase', why: 'Unlocking digital features through other payment methods is a common rejection, with exceptions that depend on region.', rule: '3.1.1', when: 'purchases' },
  { key: 'restore', group: 'Payments', title: 'Add a visible “Restore purchases” button', why: 'Users must be able to restore what they bought.', rule: '3.1.1', when: 'purchases' },
  { key: 'paywall-terms', group: 'Payments', title: 'Show price, billing period, renewal terms and links to terms and privacy on the paywall', why: 'Subscription terms must be clear before the user pays.', rule: '3.1.2', when: 'purchases' },
  { key: 'iap-review-info', group: 'Payments', title: 'Submit each in-app purchase with a screenshot and description, and attach it to the version', why: 'A product in “Missing Metadata” will not be reviewed with the app.', rule: '3.1.1', when: 'purchases' },
];

export const GROUPS: CheckItem['group'][] = ['Build', 'Listing', 'Privacy', 'Review', 'Payments'];

export function visibleItems(p: Profile): CheckItem[] {
  return ITEMS.filter((i) => !i.when || p[i.when]);
}

export function progress(items: CheckItem[], done: Record<string, boolean>): { done: number; total: number; pct: number } {
  const total = items.length;
  const d = items.filter((i) => done[i.key]).length;
  return { done: d, total, pct: total ? Math.round((d / total) * 100) : 0 };
}

export function toMarkdown(items: CheckItem[], done: Record<string, boolean>): string {
  const lines: string[] = ['# App Store submission checklist', ''];
  for (const g of GROUPS) {
    const gi = items.filter((i) => i.group === g);
    if (!gi.length) continue;
    lines.push(`## ${g}`);
    for (const i of gi) lines.push(`- [${done[i.key] ? 'x' : ' '}] ${i.title}${i.rule ? ` (guideline ${i.rule})` : ''}`);
    lines.push('');
  }
  return lines.join('\n');
}
