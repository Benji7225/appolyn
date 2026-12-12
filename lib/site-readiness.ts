// « Prêt pour l'App Store » : à partir du site publié, calcule les 3 URLs à coller dans
// App Store Connect (site web, support, confidentialité) et les vérifications qui évitent
// un rejet pour page manquante. Fonction pure : aucune donnée inventée, tout vient de la
// ligne published_sites. Apple exige une URL de support et une URL de politique de
// confidentialité par app (guideline 1.5 et 5.1.1) ; l'URL marketing est facultative.

import type { SiteLegal } from '@/lib/site-legal';
import { effectivePage, cleanPublicBody, type SitePages } from '@/lib/site-pages';

export type ReadinessRow = {
  slug: string;
  active?: boolean;
  pages?: SitePages | null;
  content?: { title?: string; sellerName?: string; description?: string; screenshots?: string[] } | null;
  overrides?: { contactEmail?: string; domain?: string; legal?: SiteLegal } | null;
};

export type ReadinessCheck = {
  id: string;
  label: string;
  ok: boolean;
  /** true = bloquant pour Apple ; false = conseil. */
  required: boolean;
  detail: string;
  /** Page du dashboard où corriger. */
  fixHref?: string;
};

export type AscUrl = { id: 'marketing' | 'support' | 'privacy'; label: string; url: string; ascField: string; required: boolean; usable: boolean };

export type Readiness = { urls: AscUrl[]; checks: ReadinessCheck[]; blocking: number; advice: number };

export function siteBase(row: ReadinessRow): string {
  const d = row.overrides?.domain?.trim();
  return d ? `https://${d}` : `https://appolyn.io/site/${row.slug}`;
}

export function computeReadiness(row: ReadinessRow, accountEmail?: string): Readiness {
  const base = siteBase(row);
  const email = row.overrides?.contactEmail?.trim() || accountEmail || '';
  const ctx = { name: row.content?.title || 'ton app', seller: row.content?.sellerName, description: row.content?.description, email: email || undefined, legal: row.overrides?.legal ?? null };
  const live = row.active !== false;

  const privacy = effectivePage('privacy', row.pages, ctx)!;
  const contact = effectivePage('contact', row.pages, ctx)!;
  const privacyEdited = !!row.pages?.privacy?.body?.trim() || (!!row.overrides?.legal && row.pages?.privacy?.auto !== false);
  // Une page publiée sans e-mail perd sa ligne « Email » (cleanPublicBody) : inutile comme support.
  const contactBody = cleanPublicBody(contact.body, { email, seller: ctx.seller });
  const contactHasEmail = !!email && contactBody.includes(email);
  const privacyBody = cleanPublicBody(privacy.body, { email, seller: ctx.seller });
  const shots = row.content?.screenshots?.length ?? 0;

  const urls: AscUrl[] = [
    { id: 'marketing', label: 'URL marketing', url: base, ascField: 'URL marketing', required: false, usable: live },
    { id: 'support', label: 'URL d\'assistance', url: `${base}/contact`, ascField: 'URL d\'assistance', required: true, usable: live && contact.active },
    { id: 'privacy', label: 'URL de la politique de confidentialité', url: `${base}/privacy`, ascField: 'URL de la politique de confidentialité', required: true, usable: live && privacy.active },
  ];

  const checks: ReadinessCheck[] = [
    { id: 'live', label: 'Le site est en ligne', ok: live, required: true,
      detail: live ? 'Les trois adresses répondent au public.' : 'Le site est masqué : les adresses renvoient une erreur 404, Apple verrait un lien mort. Réactive-le plus haut.' },
    { id: 'contact-active', label: 'La page Contact est active', ok: contact.active, required: true,
      detail: contact.active ? 'Elle sert d\'URL d\'assistance.' : 'Sans page de support publique, Apple peut refuser la version. Active-la dans « Pages annexes ».', fixHref: '/app/site/pages' },
    { id: 'contact-email', label: 'Un e-mail de contact est renseigné', ok: contactHasEmail, required: true,
      detail: contactHasEmail ? `Les utilisateurs peuvent écrire à ${email}.` : 'Aucun e-mail sur la page de contact : une URL de support sans moyen de te joindre est un motif de rejet fréquent. Renseigne-le dans « Personnaliser ».', fixHref: '/app/site/settings' },
    { id: 'privacy-active', label: 'La page Confidentialité est active', ok: privacy.active, required: true,
      detail: privacy.active ? 'Elle sert d\'URL de politique de confidentialité.' : 'Apple demande une politique de confidentialité pour chaque app. Active-la dans « Pages annexes ».', fixHref: '/app/site/pages' },
    { id: 'privacy-edited', label: 'Tu as relu et adapté la politique de confidentialité', ok: privacyEdited && privacyBody.length > 200, required: false,
      detail: privacyEdited ? 'Texte personnalisé enregistré.' : 'C\'est encore le modèle de départ, très court. Il doit décrire ce que ton app collecte vraiment et rester cohérent avec les « étiquettes de confidentialité » déclarées dans App Store Connect. Relis-le, Appolyn ne fournit pas de conseil juridique.', fixHref: '/app/site/pages' },
    { id: 'screens', label: 'Le site affiche des captures de l\'app', ok: shots > 0, required: false,
      detail: shots > 0 ? `${shots} capture${shots > 1 ? 's' : ''} sur la page d'accueil.` : 'Aucune capture dans la dernière relève : clique sur « Rafraîchir » une fois tes screenshots envoyés à Apple.' },
    { id: 'domain', label: 'Domaine personnalisé branché', ok: !!row.overrides?.domain?.trim(), required: false,
      detail: row.overrides?.domain?.trim() ? `Le site répond sur ${row.overrides.domain.trim()}.` : 'Facultatif : tes adresses fonctionnent sur appolyn.io/site. Un domaine à toi est plus pérenne si tu changes d\'outil un jour.', fixHref: '/app/site/settings' },
  ];

  return {
    urls, checks,
    blocking: checks.filter((c) => c.required && !c.ok).length,
    advice: checks.filter((c) => !c.required && !c.ok).length,
  };
}
