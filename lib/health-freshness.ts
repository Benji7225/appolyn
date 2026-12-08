// Fraîcheur de l'app : depuis combien de temps la version actuelle est-elle sortie ?
// Source : champ public `currentVersionReleaseDate` de l'API iTunes Lookup d'Apple.
// Les seuils sont un REPÈRE Appolyn (une app non mise à jour depuis longtemps est un signal
// négatif pour les utilisateurs et pour l'équipe de review), pas une règle d'Apple.

export function daysSince(iso: string | null | undefined, now: number = Date.now()): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  return Math.max(0, Math.floor((now - t) / 86_400_000));
}

export function freshnessScore(days: number | null): number | null {
  if (days == null) return null;
  if (days <= 45) return 100;
  if (days <= 90) return 80;
  if (days <= 180) return 55;
  if (days <= 365) return 30;
  return 10;
}

export function formatAge(days: number): string {
  if (days <= 0) return "aujourd'hui";
  if (days === 1) return 'hier';
  if (days < 60) return `il y a ${days} jours`;
  if (days < 730) return `il y a ${Math.round(days / 30)} mois`;
  return `il y a ${Math.round(days / 365)} ans`;
}

export function ratingScore(avg: number | null): number | null {
  return avg == null ? null : Math.round((avg / 5) * 100);
}
