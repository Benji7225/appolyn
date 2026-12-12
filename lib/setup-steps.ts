// Le guide de configuration d'une app (« Bien démarrer »), un seul modèle pour l'Accueil
// et la liste Mes apps (« 5 sur 7 étapes »). Copié de Shopify (autopilote/specs/creer-app.md
// § 2.4) : sections en capitales (Setup guide Winter '23), étapes cochées SEULEMENT par un vrai
// événement (« discrete steps that are automatically marked as complete », shopify.dev), et
// ordre adapté aux réponses des questions d'accueil (« We'll tailor your setup », Shopify 2026).

export type SetupSignals = {
  /** Clé App Store Connect enregistrée (vaut pour tout le compte). */
  ascKey: boolean;
  /** L'app est reliée à sa fiche App Store (identifiant App Store présent). */
  listing: boolean;
  /** Le SDK a envoyé au moins un événement pour cette app. */
  sdk: boolean;
  keywords: number;
  competitors: number;
  sitePublished: boolean;
  /** Notifications Apple reçues ; 'unavailable' = la table des alertes n'existe pas encore. */
  paymentAlerts: 'on' | 'off' | 'unavailable';
};

export type SetupStepKey = 'asc' | 'fiche' | 'sdk' | 'keywords' | 'competitors' | 'site' | 'alerts';
export type SetupSectionKey = 'relier' | 'trouve' | 'encaisser';

export type SetupStepDef = {
  key: SetupStepKey;
  section: SetupSectionKey;
  done: boolean;
  title: string;
  desc: string;
  cta: { label: string; href?: string; action?: 'sdk' | 'keywords' };
  secondary?: { label: string; href: string };
};

export const SECTION_LABELS: Record<SetupSectionKey, string> = {
  relier: 'Relier ton app',
  trouve: 'Être trouvé',
  encaisser: 'Encaisser',
};

// Questions d'accueil (Shopify 2026 : pastilles « Select all that apply ») : chaque réponse
// pointe vers les étapes qu'elle rend prioritaires.
export const GOALS: { key: string; label: string; steps: SetupStepKey[] }[] = [
  { key: 'aso', label: 'Être trouvé sur l\'App Store', steps: ['keywords', 'competitors'] },
  { key: 'ventes', label: 'Suivre mes ventes et abonnements', steps: ['asc', 'sdk'] },
  { key: 'paiements', label: 'Recevoir mes paiements en direct', steps: ['alerts'] },
  { key: 'avis', label: 'Répondre à mes avis', steps: ['asc'] },
  { key: 'site', label: 'Avoir un site pour mon app', steps: ['site'] },
  { key: 'createurs', label: 'Travailler avec des créateurs', steps: ['site', 'keywords'] },
];

export function buildSetupSteps(s: SetupSignals, opts: { keywordProposals?: number } = {}): SetupStepDef[] {
  const n = opts.keywordProposals ?? 0;
  return [
    {
      key: 'asc', section: 'relier', done: s.ascKey,
      title: 'Connecte App Store Connect',
      desc: 'Ta clé API d\'équipe (.p8), son Key ID et ton Issuer ID : Appolyn lit tes ventes, abonnements, notes et avis. Rien n\'est publié chez Apple sans ton clic.',
      cta: { label: 'Ajouter ma clé', href: '/app/settings/app-store-connect' },
    },
    {
      key: 'fiche', section: 'relier', done: s.listing,
      title: 'Relie ta fiche App Store',
      desc: 'Son identifiant relie Appolyn à tes vrais téléchargements, revenus et notes. Il se remplit tout seul quand tu ajoutes une app déjà en ligne.',
      cta: { label: 'Ouvrir Mes apps', href: '/app/settings/apps' },
    },
    {
      key: 'sdk', section: 'relier', done: s.sdk,
      title: 'Branche le SDK dans ton app',
      desc: 'Une ligne au lancement (Appolyn.start), iOS ou Android : installations, utilisateurs et revenus en direct. L\'étape se coche au premier événement reçu.',
      cta: { label: 'Obtenir ma clé SDK', action: 'sdk' },
    },
    {
      key: 'keywords', section: 'trouve', done: s.keywords > 0,
      title: 'Suis tes premiers mots-clés',
      desc: n > 0
        ? 'Les mots les plus forts de ta fiche App Store, titre d\'abord. Suis-les pour voir ton rang réel dans la recherche, chaque jour.'
        : 'Les mots que tes futurs utilisateurs tapent dans l\'App Store, avec ton rang réel chaque jour.',
      cta: n > 0 ? { label: `Suivre ces ${n} mots-clés`, action: 'keywords' } : { label: 'Choisir mes mots-clés', href: '/app/keywords' },
      secondary: n > 0 ? { label: 'Choisir moi-même', href: '/app/keywords' } : undefined,
    },
    {
      key: 'competitors', section: 'trouve', done: s.competitors > 0,
      title: 'Ajoute tes concurrents',
      desc: 'Leurs mises à jour datées par Apple, leurs changements de fiche et leurs notes, à côté des tiens.',
      cta: { label: 'Choisir mes concurrents', href: '/app/competitors' },
    },
    {
      key: 'site', section: 'trouve', done: s.sitePublished,
      title: 'Mets ton site en ligne',
      desc: 'Il est déjà construit depuis ta fiche, en brouillon : rien n\'est en ligne avant « Publier ». Il donne aussi à Apple tes adresses de support et de confidentialité.',
      cta: { label: 'Voir mon site', href: '/app/site' },
    },
    {
      key: 'alerts', section: 'encaisser', done: s.paymentAlerts === 'on',
      title: 'Reçois tes paiements en direct',
      desc: s.paymentAlerts === 'unavailable'
        ? 'Chaque essai, achat et résiliation, au moment où Apple l\'envoie. Disponible dès que la mise à jour des alertes sera appliquée.'
        : 'Branche les notifications d\'Apple : chaque essai, achat et résiliation arrive dans Appolyn, et sur Slack, Discord ou par e-mail si tu veux.',
      cta: { label: 'Brancher Apple', href: '/app/notifications/apple' },
    },
  ];
}

/** Sections dans l'ordre : « Relier ton app » d'abord (tout en dépend), puis celles que les réponses visent. */
export function orderedSections(goals: string[]): SetupSectionKey[] {
  const wanted = new Set(GOALS.filter((g) => goals.includes(g.key)).flatMap((g) => g.steps));
  const score = (sec: SetupSectionKey) => buildSetupSteps(EMPTY).filter((st) => st.section === sec && wanted.has(st.key)).length;
  const rest: SetupSectionKey[] = ['trouve', 'encaisser'];
  return ['relier', ...rest.slice().sort((a, b) => score(b) - score(a))];
}

/** Étapes faites sur le total, étapes masquées exclues (comme le compteur de Shopify). */
export function setupProgress(steps: SetupStepDef[], skipped: string[] = []) {
  const visible = steps.filter((s) => !skipped.includes(s.key) || s.done);
  return { done: visible.filter((s) => s.done).length, total: visible.length };
}

export const EMPTY: SetupSignals = {
  ascKey: false, listing: false, sdk: false, keywords: 0, competitors: 0, sitePublished: false, paymentAlerts: 'off',
};
