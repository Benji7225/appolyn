// Vérification des données signées d'Apple (JWS) : App Store Server Notifications V2,
// transactions (`signedTransactionInfo`) et renouvellements (`signedRenewalInfo`).
//
// Même contrôle que la bibliothèque officielle d'Apple (app-store-server-library,
// SignedDataVerifier) et que la doc « Responding to App Store Server Notifications » :
// 1. en-tête ES256 avec une chaîne x5c de 3 certificats (feuille, intermédiaire, racine) ;
// 2. la racine de la chaîne est EXACTEMENT l'Apple Root CA - G3 embarquée (apple-root-ca.ts) ;
// 3. l'intermédiaire est signé par la racine et est une autorité (CA), la feuille est signée
//    par l'intermédiaire ;
// 4. marqueurs d'Apple : OID 1.2.840.113635.100.6.2.1 sur l'intermédiaire (Apple Worldwide
//    Developer Relations), OID 1.2.840.113635.100.6.11.1 sur la feuille (signature App Store) ;
// 5. chaque certificat est valide à la date de signature (`signedDate`), comme la bibliothèque
//    d'Apple sans vérification en ligne ;
// 6. signature ES256 de « en-tête.charge » avec la clé publique de la feuille.
// Aucune dépendance : node:crypto seulement.
import { X509Certificate, createHash, verify as verifySig } from 'node:crypto';
import { APPLE_ROOT_CA_G3_PEM } from './apple-root-ca';

export class AppleJwsError extends Error {
  code: string;
  constructor(code: string, message: string) { super(message); this.code = code; }
}

// OID encodés en DER (06 = OBJECT IDENTIFIER, 0A = 10 octets).
const LEAF_OID = Buffer.from('060a2a864886f76364060b01', 'hex');         // 1.2.840.113635.100.6.11.1
const INTERMEDIATE_OID = Buffer.from('060a2a864886f76364060201', 'hex'); // 1.2.840.113635.100.6.2.1

const b64url = (s: string) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');

export function decodeUnverified<T = Record<string, unknown>>(jws: string): { header: Record<string, unknown>; payload: T } {
  const parts = (jws || '').split('.');
  if (parts.length !== 3) throw new AppleJwsError('format', 'JWS mal formé (3 parties attendues).');
  try {
    return { header: JSON.parse(b64url(parts[0]).toString('utf8')), payload: JSON.parse(b64url(parts[1]).toString('utf8')) as T };
  } catch {
    throw new AppleJwsError('format', 'JWS illisible.');
  }
}

function fingerprint(c: X509Certificate): string {
  return createHash('sha256').update(c.raw).digest('hex');
}

// Chaîne seule (exportée pour les tests sur de vrais certificats d'Apple).
export function verifyChain(x5c: string[], roots: string[], at: Date): X509Certificate {
  if (!Array.isArray(x5c) || x5c.length !== 3) throw new AppleJwsError('chain', 'Chaîne x5c incomplète (3 certificats attendus).');
  let certs: X509Certificate[];
  try { certs = x5c.map((c) => new X509Certificate(Buffer.from(c, 'base64'))); } catch {
    throw new AppleJwsError('chain', 'Certificat illisible dans la chaîne x5c.');
  }
  const [leaf, intermediate, root] = certs;
  const trusted = roots.map((p) => new X509Certificate(p)).find((r) => fingerprint(r) === fingerprint(root));
  if (!trusted) throw new AppleJwsError('root', 'La chaîne ne remonte pas à l\'Apple Root CA - G3.');
  if (!intermediate.checkIssued(trusted) || !intermediate.verify(trusted.publicKey)) {
    throw new AppleJwsError('intermediate', 'Le certificat intermédiaire n\'est pas signé par la racine d\'Apple.');
  }
  if (!intermediate.ca) throw new AppleJwsError('intermediate', 'Le certificat intermédiaire n\'est pas une autorité.');
  if (!leaf.checkIssued(intermediate) || !leaf.verify(intermediate.publicKey)) {
    throw new AppleJwsError('leaf', 'Le certificat de signature n\'est pas signé par l\'intermédiaire.');
  }
  if (!intermediate.raw.includes(INTERMEDIATE_OID)) throw new AppleJwsError('oid', 'Marqueur Apple absent du certificat intermédiaire.');
  if (!leaf.raw.includes(LEAF_OID)) throw new AppleJwsError('oid', 'Marqueur App Store absent du certificat de signature.');
  for (const c of [leaf, intermediate, trusted]) {
    const from = Date.parse(c.validFrom), to = Date.parse(c.validTo);
    if (!(from <= at.getTime() && at.getTime() <= to)) throw new AppleJwsError('expired', 'Un certificat de la chaîne n\'était pas valide à la date de signature.');
  }
  return leaf;
}

export type VerifyOptions = { roots?: string[]; now?: Date };

export function verifyAppleJws<T = Record<string, unknown>>(jws: string, opts: VerifyOptions = {}): T {
  const { header, payload } = decodeUnverified<T & { signedDate?: number }>(jws);
  if (header.alg !== 'ES256') throw new AppleJwsError('alg', 'Algorithme inattendu (ES256 attendu).');
  const signedDate = typeof payload.signedDate === 'number' ? new Date(payload.signedDate) : (opts.now ?? new Date());
  const leaf = verifyChain(header.x5c as string[], opts.roots ?? [APPLE_ROOT_CA_G3_PEM], signedDate);
  const [h, p, s] = jws.split('.');
  const ok = verifySig('sha256', Buffer.from(`${h}.${p}`), { key: leaf.publicKey, dsaEncoding: 'ieee-p1363' }, b64url(s));
  if (!ok) throw new AppleJwsError('signature', 'Signature invalide.');
  return payload;
}

// Notification V2 complète : la charge, puis la transaction et le renouvellement qu'elle contient,
// chacun vérifié de la même façon.
export type NotificationV2 = {
  notificationType: string;
  subtype?: string;
  notificationUUID: string;
  version?: string;
  signedDate?: number;
  data?: {
    appAppleId?: number; bundleId?: string; bundleVersion?: string; environment?: string;
    signedTransactionInfo?: string; signedRenewalInfo?: string; status?: number;
  };
  summary?: Record<string, unknown>;
};

export function verifyNotification(signedPayload: string, opts: VerifyOptions = {}) {
  const notification = verifyAppleJws<NotificationV2>(signedPayload, opts);
  const tx = notification.data?.signedTransactionInfo ? verifyAppleJws<Record<string, unknown>>(notification.data.signedTransactionInfo, opts) : null;
  const renewal = notification.data?.signedRenewalInfo ? verifyAppleJws<Record<string, unknown>>(notification.data.signedRenewalInfo, opts) : null;
  return { notification, tx, renewal };
}
