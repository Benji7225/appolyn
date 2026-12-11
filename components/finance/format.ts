// Formats de la Trésorerie (dates en UTC, montants avec 2 décimales comme le relevé d'Apple).

const at = (d: string) => new Date(`${d}T00:00:00Z`);

export const eur = (n: number) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

export const money = (n: number, currency: string) => {
  try {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  } catch {
    return `${n.toFixed(2).replace('.', ',')} ${currency}`;
  }
};

// « 4 févr. 2027 »
export const dayMedium = (d: string) =>
  at(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
// « 29 nov. »
export const dayShort = (d: string) =>
  at(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
// « 4 février 2027 »
export const dayLong = (d: string) =>
  at(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export const capitalize = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export function relativeDays(n: number): string {
  if (n === 0) return "aujourd'hui";
  if (n === 1) return 'demain';
  if (n > 1) return `dans ${n} jours`;
  if (n === -1) return 'hier';
  return `il y a ${-n} jours`;
}

let regionNames: Intl.DisplayNames | null = null;
let currencyNames: Intl.DisplayNames | null = null;
export function regionName(code: string): string {
  try {
    regionNames ??= new Intl.DisplayNames('fr', { type: 'region' });
    return regionNames.of(code.toUpperCase()) ?? code;
  } catch { return code; }
}
export function currencyName(code: string): string {
  try {
    currencyNames ??= new Intl.DisplayNames('fr', { type: 'currency' });
    return capitalize(currencyNames.of(code.toUpperCase()) ?? code);
  } catch { return code; }
}

// Types de produit des rapports d'Apple (« Product Type Identifier »).
export function productTypeLabel(type: string): string {
  if (type === 'IAY') return 'Abonnement';
  if (/^IA/.test(type) || type === 'FI1') return 'Achat intégré';
  if (['1', '1F', '1T', 'F1', '1E', '1EP', '1EU'].includes(type)) return 'App';
  return type;
}
