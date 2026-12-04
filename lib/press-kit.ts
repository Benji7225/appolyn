// Kit presse : à partir des données PUBLIQUES de la fiche App Store (iTunes Lookup), calcule
// la fiche technique, la phrase d'accroche, le paragraphe « à propos » et le modèle de mail
// de pitch. Fonctions pures, aucune donnée inventée : un champ absent est omis, jamais deviné.
// Les textes existent en français et en anglais (la presse indé est souvent anglophone).

import { frCategory, isBoilerplate } from '@/lib/site-pages';

export type PressLang = 'fr' | 'en';

export type PressData = {
  name: string;
  seller?: string;
  genre?: string;
  price?: string;
  rating?: number | null;
  ratingCount?: number | null;
  version?: string;
  releaseDate?: string | null;
  updatedDate?: string | null;
  fileSizeBytes?: number | null;
  minOs?: string;
  contentRating?: string;
  languages?: string[];
  url?: string;
  description?: string;
};

export type PressFact = { label: string; value: string };

const L = {
  fr: {
    developer: 'Éditeur', category: 'Catégorie', platform: 'Plateforme', price: 'Prix', free: 'Gratuit',
    rating: 'Note App Store', ratings: 'avis', version: 'Version', released: 'Sortie', updated: 'Dernière mise à jour',
    size: 'Taille', minOs: 'iOS minimum', age: 'Âge', languages: 'Langues', store: 'App Store', contact: 'Contact presse',
    iphone: 'iPhone', mb: 'Mo', locale: 'fr-FR',
  },
  en: {
    developer: 'Developer', category: 'Category', platform: 'Platform', price: 'Price', free: 'Free',
    rating: 'App Store rating', ratings: 'ratings', version: 'Version', released: 'Release date', updated: 'Last update',
    size: 'Size', minOs: 'Minimum iOS', age: 'Age rating', languages: 'Languages', store: 'App Store', contact: 'Press contact',
    iphone: 'iPhone', mb: 'MB', locale: 'en-US',
  },
} as const;

const fmtDate = (d: string | null | undefined, lang: PressLang) =>
  d && !Number.isNaN(Date.parse(d)) ? new Date(d).toLocaleDateString(L[lang].locale, { day: 'numeric', month: 'long', year: 'numeric' }) : '';

/** Première phrase « de contenu » de la description (saute le boilerplate d'abonnement). */
export function oneLiner(description: string | undefined, max = 180): string {
  if (!description) return '';
  const lines = description.split('\n').map((l) => l.trim()).filter((l) => l.length > 25);
  const flat = lines.find((l) => !isBoilerplate(l)) ?? '';
  if (!flat) return '';
  const m = flat.match(/^(.{25,}?[.!?])(\s|$)/);
  const s = (m ? m[1] : flat).trim();
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}

/** Fiche technique : uniquement les champs réellement connus, dans un ordre stable. */
export function factSheet(d: PressData, lang: PressLang = 'fr'): PressFact[] {
  const t = L[lang];
  const rows: PressFact[] = [];
  if (d.seller) rows.push({ label: t.developer, value: d.seller });
  if (d.genre) rows.push({ label: t.category, value: lang === 'fr' ? frCategory(d.genre) : d.genre });
  rows.push({ label: t.platform, value: t.iphone });
  rows.push({ label: t.price, value: d.price && d.price.trim() ? d.price : t.free });
  if (d.rating != null && d.ratingCount) rows.push({ label: t.rating, value: `${d.rating.toFixed(1)}/5 (${d.ratingCount.toLocaleString(t.locale)} ${t.ratings})` });
  const rel = fmtDate(d.releaseDate, lang);
  if (rel) rows.push({ label: t.released, value: rel });
  const upd = fmtDate(d.updatedDate, lang);
  if (upd) rows.push({ label: t.updated, value: upd });
  if (d.version) rows.push({ label: t.version, value: d.version });
  if (d.fileSizeBytes) rows.push({ label: t.size, value: `${Math.round(d.fileSizeBytes / 1_048_576)} ${t.mb}` });
  if (d.minOs) rows.push({ label: t.minOs, value: d.minOs });
  if (d.contentRating) rows.push({ label: t.age, value: d.contentRating });
  if (d.languages?.length) rows.push({ label: t.languages, value: String(d.languages.length) });
  if (d.url) rows.push({ label: t.store, value: d.url });
  return rows;
}

/** Paragraphe « à propos » à coller en bas d'un communiqué : seulement des faits connus. */
export function boilerplate(d: PressData, lang: PressLang = 'fr'): string {
  const hook = oneLiner(d.description, 200);
  const who = d.seller?.trim();
  const cat = d.genre ? (lang === 'fr' ? frCategory(d.genre) : d.genre).toLowerCase() : '';
  const first = lang === 'fr'
    ? `${d.name} est une application iPhone${cat ? ` de la catégorie « ${frCategory(d.genre)} »` : ''}${who ? `, éditée par ${who}` : ''}.`
    : `${d.name} is an iPhone app${cat ? ` in the ${d.genre} category` : ''}${who ? `, published by ${who}` : ''}.`;
  const store = d.url ? (lang === 'fr' ? ` Disponible sur l'App Store : ${d.url}` : ` Available on the App Store: ${d.url}`) : '';
  return [first, hook, store.trim()].filter(Boolean).join(' ');
}

/** Modèle de mail de pitch. Les crochets sont à remplir : rien n'est envoyé par Appolyn. */
export function pitchEmail(d: PressData, opts: { lang: PressLang; pressUrl?: string; email?: string }): { subject: string; body: string } {
  const { lang } = opts;
  const hook = oneLiner(d.description, 160);
  const link = opts.pressUrl || d.url || '';
  if (lang === 'fr') {
    return {
      subject: `${d.name} : ${hook ? hook.replace(/[.!?]+$/, '') : 'une nouvelle app iPhone'}`.slice(0, 120),
      body: [
        'Bonjour [Prénom],',
        '',
        `Je suis ${d.seller || '[ton nom]'}, développeur indépendant. Je lance ${d.name}${hook ? ` : ${hook}` : '.'}`,
        '',
        '[Une phrase sur POURQUOI cela intéresse tes lecteurs : un angle, un chiffre vrai, une histoire.]',
        '',
        link ? `Tout est là (visuels, fiche technique, liens) : ${link}` : '',
        d.url ? `App Store : ${d.url}` : '',
        '',
        "Je peux t'envoyer un code promo ou répondre à tes questions quand tu veux.",
        '',
        'Merci pour ton temps,',
        d.seller || '[ton nom]',
        opts.email || '',
      ].filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n').trim(),
    };
  }
  return {
    subject: `${d.name}: ${hook ? hook.replace(/[.!?]+$/, '') : 'a new iPhone app'}`.slice(0, 120),
    body: [
      'Hi [First name],',
      '',
      `I'm ${d.seller || '[your name]'}, an indie developer. I'm launching ${d.name}${hook ? `: ${hook}` : '.'}`,
      '',
      '[One sentence on WHY your readers would care: an angle, a true number, a story.]',
      '',
      link ? `Everything is here (assets, fact sheet, links): ${link}` : '',
      d.url ? `App Store: ${d.url}` : '',
      '',
      "Happy to send a promo code or answer any question.",
      '',
      'Thanks for your time,',
      d.seller || '[your name]',
      opts.email || '',
    ].filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n').trim(),
  };
}

export type PressCheck = { id: string; label: string; ok: boolean; detail: string };

/** Ce qui manque pour qu'un journaliste n'abandonne pas : visuels, contact, accroche. */
export function pressChecks(d: PressData & { screenshotCount: number; hasIcon: boolean; contactEmail?: string; sitePublished: boolean }): PressCheck[] {
  const hook = oneLiner(d.description);
  return [
    { id: 'page', label: 'Une page presse publique existe', ok: d.sitePublished, detail: d.sitePublished ? 'Une seule adresse à envoyer aux journalistes.' : 'Publie ton site (page Site) : la page presse en dépend.' },
    { id: 'contact', label: 'Un e-mail de contact est affiché', ok: !!d.contactEmail, detail: d.contactEmail ? `Les journalistes écrivent à ${d.contactEmail}.` : 'Sans e-mail, un journaliste ne peut pas te joindre. Renseigne-le dans Site > Personnaliser.' },
    { id: 'hook', label: 'Ta description commence par une vraie phrase d\'accroche', ok: hook.length >= 40, detail: hook.length >= 40 ? 'On la réutilise comme accroche.' : 'La première phrase de ta fiche est trop courte ou ressemble à une mention légale. Réécris-la dans l\'éditeur de fiche.' },
    { id: 'icon', label: 'Icône haute résolution disponible', ok: d.hasIcon, detail: d.hasIcon ? 'Téléchargeable en 1 clic.' : 'Aucune icône récupérée depuis l\'App Store.' },
    { id: 'shots', label: 'Au moins 3 captures téléchargeables', ok: d.screenshotCount >= 3, detail: d.screenshotCount >= 3 ? `${d.screenshotCount} captures.` : 'Un kit sans visuels est souvent ignoré. Envoie tes captures à Apple puis rafraîchis.' },
    { id: 'rating', label: 'Des avis publics rassurent', ok: (d.ratingCount ?? 0) >= 5, detail: (d.ratingCount ?? 0) >= 5 ? `${d.ratingCount} avis.` : 'Pas assez d\'avis pour afficher une note : on ne la montre pas.' },
  ];
}
