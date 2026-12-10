// Contrôles locaux (sans réseau) des identifiants App Store Connect, et traduction
// des réponses d'Apple en conseils concrets. Fonctions pures.
//
// Formats (sources : guides tiers de février-décembre 2026, ex. wishkit.io, aso.dev,
// documentation Qonversion ; non confirmés sur la page Apple elle-même) :
// - Key ID : 10 caractères alphanumériques majuscules, affiché dans la liste des clés ;
// - Issuer ID : UUID à tirets, un seul par équipe, affiché au-dessus de la liste des clés ;
// - Vendor Number : suite de chiffres (Ventes et tendances) ;
// - clé privée : fichier .p8 au format PEM, nommé AuthKey_<KeyID>.p8, téléchargeable une seule fois.

const KEY_ID_RE = /^[A-Z0-9]{10}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VENDOR_RE = /^\d{6,12}$/;

export type FieldCheck = { ok: boolean; message?: string };

/** Key ID : le nom de fichier d'Apple est « AuthKey_ABCDE12345.p8 » → on en tire le Key ID. */
export function keyIdFromFileName(fileName: string): string | null {
  const m = /^AuthKey_([A-Z0-9]{10})\.p8$/i.exec(fileName.trim());
  return m ? m[1].toUpperCase() : null;
}

export function checkKeyId(value: string): FieldCheck {
  const v = value.trim();
  if (!v) return { ok: false };
  if (UUID_RE.test(v)) {
    return { ok: false, message: 'Ceci ressemble à un Issuer ID (UUID). Le Key ID fait 10 caractères, par exemple ABCDE12345.' };
  }
  if (!KEY_ID_RE.test(v)) {
    return { ok: false, message: 'Le Key ID fait 10 caractères (lettres majuscules et chiffres), sans espace.' };
  }
  return { ok: true };
}

export function checkIssuerId(value: string): FieldCheck {
  const v = value.trim();
  if (!v) return { ok: false };
  if (KEY_ID_RE.test(v)) {
    return { ok: false, message: 'Ceci ressemble à un Key ID. L’Issuer ID est un long identifiant avec des tirets, en haut de la page Intégrations.' };
  }
  if (!UUID_RE.test(v)) {
    return { ok: false, message: 'L’Issuer ID ressemble à xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx (32 caractères hexadécimaux et 4 tirets). Ce n’est pas le Team ID.' };
  }
  return { ok: true };
}

export function checkVendorNumber(value: string): FieldCheck {
  const v = value.trim();
  if (!v) return { ok: true }; // facultatif
  if (!VENDOR_RE.test(v)) {
    return { ok: false, message: 'Le Vendor Number est une suite de chiffres (ex. 12345678), sans lettre ni tiret.' };
  }
  return { ok: true };
}

/** Vérifie le contenu d'un fichier .p8 collé ou importé. */
export function checkPrivateKey(text: string): FieldCheck {
  const t = text.trim();
  if (!t.includes('-----BEGIN')) {
    return { ok: false, message: 'Ce fichier ne ressemble pas à une clé privée .p8 (il doit commencer par « -----BEGIN PRIVATE KEY----- »).' };
  }
  if (t.includes('-----BEGIN CERTIFICATE') || t.includes('PUBLIC KEY')) {
    return { ok: false, message: 'Ceci est un certificat ou une clé publique, pas la clé privée .p8 téléchargée depuis App Store Connect.' };
  }
  if (!t.includes('-----END')) {
    return { ok: false, message: 'La clé semble coupée : la ligne « -----END PRIVATE KEY----- » est absente.' };
  }
  return { ok: true };
}

export type Diagnosis = {
  tone: 'ok' | 'warning' | 'error';
  title: string;
  detail: string;
};

/**
 * Traduit la réponse du test de connexion (statut HTTP d'Apple + nombre d'apps visibles)
 * en un diagnostic lisible. Statuts décrits par les guides tiers : 401 = Key ID, Issuer ID et
 * .p8 ne forment pas un trio cohérent ; 403 = clé valide mais rôle ou accès insuffisant.
 */
export function diagnoseValidation(r: { valid: boolean; status?: number; appCount?: number } | null): Diagnosis {
  if (r && r.valid) {
    if (r.appCount === 0) {
      return {
        tone: 'warning',
        title: 'Connecté, mais aucune app visible',
        detail: 'Les identifiants sont bons, mais cette clé n’a accès à aucune app. Dans App Store Connect › Utilisateurs et accès, donne à la clé (ou à son rôle) l’accès à tes apps, puis reteste.',
      };
    }
    return { tone: 'ok', title: 'Connexion réussie', detail: 'Apple a accepté ta clé.' };
  }
  const status = r?.status;
  if (status === 401) {
    return {
      tone: 'error',
      title: 'Apple refuse cette combinaison (401)',
      detail: 'Le Key ID, l’Issuer ID et le fichier .p8 doivent venir de la même clé. Cause fréquente : Key ID et Issuer ID inversés, ou .p8 d’une autre clé. Vérifie aussi que la clé n’a pas été révoquée.',
    };
  }
  if (status === 403) {
    return {
      tone: 'error',
      title: 'Clé valide, mais droits insuffisants (403)',
      detail: 'Crée une clé d’équipe avec le rôle Admin ou App Manager. Si un contrat Apple est en attente (Développeur › Contrats), accepte-le : il bloque l’accès à l’API.',
    };
  }
  if (status === 429) {
    return { tone: 'warning', title: 'Apple demande de patienter (429)', detail: 'Trop de tentatives. Réessaie dans une minute.' };
  }
  if (status && status >= 500) {
    return { tone: 'warning', title: `Apple ne répond pas (${status})`, detail: 'Ce n’est pas ta clé. Réessaie dans quelques minutes.' };
  }
  return {
    tone: 'error',
    title: 'Impossible de tester la clé',
    detail: 'Le fichier .p8 est peut-être illisible, ou le service est indisponible. Réimporte le .p8 d’origine (AuthKey_XXXXXXXXXX.p8) puis reteste.',
  };
}
