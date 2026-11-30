// Source unique de la checklist de lancement (utilisée par la page Lancement ET
// le score de santé). Contenu réel et actionnable pour un indie hacker mobile.

export type LaunchLink = { label: string; url: string };
export type LaunchItem = {
  key: string; title: string; desc: string; href?: string;
  /** Étapes concrètes (affichées dans « Comment faire »). */
  how?: string[];
  /** Liens externes officiels ou utiles. */
  links?: LaunchLink[];
};
export type LaunchPhase = { phase: string; subtitle: string; items: LaunchItem[] };

export const LAUNCH_PHASES: LaunchPhase[] = [
  {
    phase: "Avant le lancement",
    subtitle: "Tout préparer pour partir fort",
    items: [
      { key: "aso_metadata", title: "Optimise ta fiche App Store", desc: "Titre, sous-titre, mots-clés et description travaillés par langue, avec un bon score ASO.", href: "/app/localization" },
      { key: "screenshots", title: "Soigne tes captures et ton aperçu", desc: "Des visuels qui montrent la valeur de l'app en 3 secondes.", href: "/app/localization" },
      { key: "localization", title: "Localise tes marchés clés", desc: "Chaque langue ajoutée ouvre un nouveau marché.", href: "/app/localization" },
      { key: "keywords", title: "Valide tes mots-clés cibles", desc: "Vise des mots-clés recherchés où ton app peut vraiment ranker.", href: "/app/keywords" },
      { key: "pricing", title: "Configure prix et abonnements", desc: "Prix, essai gratuit et offres prêts dans App Store Connect." },
      { key: "legal", title: "Confidentialité et conditions", desc: "URLs en ligne et liées dans ta fiche (obligatoire Apple).",
        how: ["Publie ta politique de confidentialité sur une URL qui s'ouvre sans compte.", "Ajoute la même URL dans App Store Connect (Informations sur l'app) et dans l'app.", "Ouvre-la depuis ton téléphone : une page morte est un motif de refus."],
        links: [{ label: "Guidelines Apple (section 5.1, confidentialité)", url: "https://developer.apple.com/app-store/review/guidelines/#privacy" }] },
      { key: "support_url", title: "URL d'assistance qui répond", desc: "Une page avec un moyen de te contacter : l'équipe de review peut l'ouvrir.",
        how: ["Renseigne l'URL d'assistance dans App Store Connect.", "Vérifie qu'elle affiche un e-mail ou un formulaire, pas seulement un profil de réseau social.", "Ton site public Appolyn peut servir de page d'assistance."],
        href: "/app/site" },
      { key: "privacy_labels", title: "Étiquettes de confidentialité (App Privacy)", desc: "Déclare ce que ton app et tes SDK collectent, et qu'elle corresponde à la réalité.",
        how: ["Liste chaque SDK et chaque donnée collectée (identifiants, analytics, achats).", "Remplis « Confidentialité de l'app » dans App Store Connect.", "Compare avec ta politique de confidentialité : les trois doivent dire la même chose."],
        links: [{ label: "Apple : avant de soumettre pour review", url: "https://developer.apple.com/help/app-review/before-submitting-for-review/complete-review" }] },
      { key: "review_notes", title: "Notes et compte de démo pour la review", desc: "Identifiants de test fonctionnels, et un compte avec abonnement expiré si tu vends un abonnement.",
        how: ["Dans « Informations pour la review », saisis un compte de démo qui marche (ou un mode démo complet).", "Explique dans les notes tout ce qui n'est pas évident (matériel, région, fonction cachée).", "Vérifie que ton backend est en ligne pendant la review : un écran vide = refus 2.1."],
        links: [{ label: "Apple : compléter les informations de review", url: "https://developer.apple.com/help/app-review/before-submitting-for-review/complete-review" }] },
      { key: "account_deletion", title: "Suppression de compte dans l'app", desc: "Si on peut créer un compte, on doit pouvoir le supprimer depuis l'app (pas seulement le désactiver).",
        how: ["Ajoute une action « Supprimer mon compte » accessible dans les réglages de l'app.", "Si la suppression passe par ton site, le lien doit être direct, sans e-mail à envoyer.", "Si ton app n'a pas de compte, coche cette étape."] },
      { key: "landing", title: "Une page pour ton app", desc: "Une URL à partager le jour J, avec le lien App Store, des captures et ta promesse.", href: "/app/site",
        how: ["Active ton site public Appolyn : une page par app, sans rien coder.", "Mets le lien dans ta bio, ton e-mail et ta page Product Hunt.", "Avant la sortie, tu peux y recueillir des adresses pour prévenir ta liste."] },
      { key: "sdk", title: "Branche le SDK Appolyn", desc: "Une ligne pour capter installs, sources et revenus automatiquement.", href: "/app/settings/connections" },
      { key: "presskit", title: "Prépare ton press-kit", desc: "Dossier de presse prêt à envoyer (Product Hunt, journalistes).", href: "/app/press-kit" },
      { key: "beta", title: "Teste en bêta (TestFlight)", desc: "Quelques testeurs réels pour corriger avant le grand jour.",
        how: ["Envoie un build à des testeurs externes via TestFlight (lien public possible).", "Teste sur un vrai appareil, pas seulement le simulateur.", "Corrige les plantages avant de soumettre : 2.1 (complétude) est le refus le plus courant."],
        links: [{ label: "Apple : TestFlight", url: "https://developer.apple.com/testflight/" }] },
    ],
  },
  {
    phase: "Le jour du lancement",
    subtitle: "Maximiser le pic du jour J",
    items: [
      { key: "publish", title: "Publie la version", desc: "Mets ton app en vente sur l'App Store." },
      { key: "producthunt", title: "Lance sur Product Hunt", desc: "Prépare la veille, publie à 00:01 PST, mobilise ton réseau tôt.",
        how: ["Prépare visuels, tagline et premier commentaire la veille.", "Les guides conseillent un lancement à 00:01 heure du Pacifique et d'être présent toute la journée pour répondre.", "Prévois un lien direct vers l'App Store ; ne demande pas de votes en masse, ça se voit."],
        links: [{ label: "Product Hunt", url: "https://www.producthunt.com" }] },
      { key: "crosspost", title: "Annonce sur tes réseaux", desc: "Poste partout en un coup (TikTok, Insta, X, YouTube).", href: "/app/marketing/organic" },
      { key: "communities", title: "Poste dans les communautés", desc: "Reddit, Indie Hackers, Discord pertinents, sans spammer.",
        how: ["Lis les règles de chaque communauté avant de poster : beaucoup interdisent l'auto-promo.", "Raconte ce que tu as construit et appris (« Show HN », Indie Hackers) plutôt qu'une pub.", "Réponds à chaque commentaire."],
        links: [{ label: "Indie Hackers", url: "https://www.indiehackers.com" }, { label: "Hacker News (Show HN)", url: "https://news.ycombinator.com/showhn.html" }] },
      { key: "directories", title: "Inscris l'app dans des annuaires de lancement", desc: "Uneed, Fazier, Peerlist, BetaList : certains sont payants, vérifie les conditions avant.",
        how: ["Choisis 2 ou 3 annuaires, pas tous : un bon dossier vaut mieux que dix soumissions bâclées.", "Réutilise ton kit presse (description, logo, captures).", "Lis les tarifs et règles sur chaque site : ils changent."],
        href: "/app/press-kit",
        links: [{ label: "Uneed", url: "https://www.uneed.best" }, { label: "Fazier", url: "https://fazier.com" }, { label: "Peerlist", url: "https://peerlist.io" }, { label: "BetaList", url: "https://betalist.com" }] },
    ],
  },
  {
    phase: "Après le lancement",
    subtitle: "Transformer le lancement en croissance",
    items: [
      { key: "track", title: "Suis tes installs et revenus", desc: "Sources d'acquisition, conversion et revenu réel.", href: "/app/analytics" },
      { key: "reviews", title: "Réponds aux avis", desc: "Des réponses rapides = meilleure note et plus de confiance.", href: "/app/reviews" },
      { key: "iterate_aso", title: "Itère ton ASO", desc: "Ajuste tes mots-clés et ta fiche selon ce qui ranke vraiment.", href: "/app/keywords" },
      { key: "competitors", title: "Surveille tes concurrents", desc: "Repère leurs mouvements et leurs mots-clés.", href: "/app/competitors" },
      { key: "content", title: "Publie du contenu régulier", desc: "Le cross-post organique entretient la croissance.", href: "/app/marketing/organic" },
      { key: "ask_reviews", title: "Demande des avis au bon moment", desc: "Sollicite les utilisateurs satisfaits, pas au hasard." },
      { key: "optimize_paywall", title: "Optimise ton paywall et tes prix", desc: "Teste des variantes pour améliorer la conversion." },
    ],
  },
];

export const LAUNCH_KEYS = LAUNCH_PHASES.flatMap((p) => p.items.map((i) => i.key));
