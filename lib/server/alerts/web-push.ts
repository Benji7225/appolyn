// Notifications push du navigateur (Web Push), sans dépendance : chiffrement RFC 8291
// (aes128gcm) et identification VAPID RFC 8292, avec node:crypto.
// Le canal « Push » de Dodo Payments (« Enable instant mobile alerts ») et les alertes temps réel
// d'Appfigures (« alerts sent by email, Slack, or push ») passent par leur app ; Appolyn n'a pas
// d'app mobile, donc la notification arrive par le navigateur (Chrome, Safari 16+, Firefox).
//
// Clés à fournir par le propriétaire (voir autopilote/CONNECTEURS-A-FOURNIR.md) :
//   VAPID_PUBLIC_KEY  (point public P-256 non compressé, base64url, 65 octets)
//   VAPID_PRIVATE_KEY (scalaire privé P-256, base64url, 32 octets)
//   VAPID_SUBJECT     (mailto:… ou https://…)
// Sans elles, le canal est affiché « clé VAPID à fournir » et rien n'est envoyé.
import { createCipheriv, createECDH, createHmac, createPrivateKey, randomBytes, sign } from 'node:crypto';

const b64u = (b: Buffer) => b.toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const fromB64u = (s: string) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');

function hmac(key: Buffer, data: Buffer): Buffer {
  return createHmac('sha256', key).update(data).digest();
}
// HKDF (RFC 5869) avec une seule itération d'expansion (longueur ≤ 32).
function hkdf(salt: Buffer, ikm: Buffer, info: Buffer, length: number): Buffer {
  const prk = hmac(salt, ikm);
  return hmac(prk, Buffer.concat([info, Buffer.from([1])])).subarray(0, length);
}

// RFC 8291 §3.4 et RFC 8188 : un seul enregistrement, délimiteur 0x02.
// `asPrivate` et `salt` ne servent qu'aux tests (vecteur de l'annexe A de la RFC 8291).
export function encryptPayload(
  plaintext: Buffer, uaPublicB64u: string, authSecretB64u: string,
  test?: { asPrivate: Buffer; salt: Buffer },
): Buffer {
  const uaPublic = fromB64u(uaPublicB64u);
  const authSecret = fromB64u(authSecretB64u);
  const ecdh = createECDH('prime256v1');
  if (test) ecdh.setPrivateKey(test.asPrivate); else ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey();
  const shared = ecdh.computeSecret(uaPublic);
  const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0', 'latin1'), uaPublic, asPublic]);
  const ikm = hkdf(authSecret, shared, keyInfo, 32);
  const salt = test?.salt ?? randomBytes(16);
  const cek = hkdf(salt, ikm, Buffer.from('Content-Encoding: aes128gcm\0', 'latin1'), 16);
  const nonce = hkdf(salt, ikm, Buffer.from('Content-Encoding: nonce\0', 'latin1'), 12);
  const cipher = createCipheriv('aes-128-gcm', cek, nonce);
  const body = Buffer.concat([cipher.update(Buffer.concat([plaintext, Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);
  const rs = Buffer.alloc(4); rs.writeUInt32BE(4096, 0);
  return Buffer.concat([salt, rs, Buffer.from([asPublic.length]), asPublic, body]);
}

export type VapidKeys = { publicKey: string; privateKey: string; subject: string };

export function vapidFromEnv(): VapidKeys | null {
  const publicKey = (process.env.VAPID_PUBLIC_KEY ?? '').trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY ?? '').trim();
  const subject = (process.env.VAPID_SUBJECT ?? '').trim() || 'mailto:contact@appolyn.io';
  if (!publicKey || !privateKey) return null;
  return { publicKey, privateKey, subject };
}

// En-tête « Authorization: vapid t=<JWT>, k=<clé publique> » (RFC 8292 §2 et §3).
export function vapidHeader(endpoint: string, keys: VapidKeys, now = Math.floor(Date.now() / 1000)): string {
  const pub = fromB64u(keys.publicKey);
  const jwk = { kty: 'EC', crv: 'P-256', x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33, 65)), d: keys.privateKey };
  const key = createPrivateKey({ key: jwk, format: 'jwk' });
  const h = b64u(Buffer.from(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const p = b64u(Buffer.from(JSON.stringify({ aud: new URL(endpoint).origin, exp: now + 12 * 3600, sub: keys.subject })));
  const s = sign('sha256', Buffer.from(`${h}.${p}`), { key, dsaEncoding: 'ieee-p1363' });
  return `vapid t=${h}.${p}.${b64u(s)}, k=${keys.publicKey}`;
}

export type PushSubscriptionJSON = { endpoint: string; keys: { p256dh: string; auth: string } };

export async function sendWebPush(sub: PushSubscriptionJSON, payload: Record<string, unknown>, keys: VapidKeys): Promise<{ ok: boolean; status: number; gone: boolean }> {
  const body = encryptPayload(Buffer.from(JSON.stringify(payload)), sub.keys.p256dh, sub.keys.auth);
  const r = await fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      Authorization: vapidHeader(sub.endpoint, keys),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '86400',
      Urgency: 'high',
    },
    body: new Uint8Array(body),
    cache: 'no-store',
  });
  return { ok: r.status >= 200 && r.status < 300, status: r.status, gone: r.status === 404 || r.status === 410 };
}
