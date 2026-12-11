import zlib from 'node:zlib';

// Comparaison visuelle de deux images de l'App Store (icônes, captures).
// Apple change l'adresse de l'icône à chaque build, même quand l'image ne bouge pas :
// comparer les adresses inventait des « icône changée ». On compare donc les pixels
// d'une miniature servie en PNG par le CDN d'Apple (décodage PNG fait main, sans dépendance).

const ALLOWED_HOST = /(^|\.)mzstatic\.com$/;

/** Adresse d'une miniature PNG de l'image (CDN d'Apple uniquement), sinon null. */
export function thumbUrl(url: string, w = 32, h = 32): string | null {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' || !ALLOWED_HOST.test(u.hostname) || !u.pathname.includes('/image/thumb/')) return null;
    const parts = u.pathname.split('/');
    parts[parts.length - 1] = `${w}x${h}bb.png`;
    u.pathname = parts.join('/');
    u.search = '';
    return u.toString();
  } catch { return null; }
}

type Decoded = { w: number; h: number; ch: number; px: Uint8Array };

/** Décode un PNG 8 bits non entrelacé (gris, gris+alpha, RVB, RVBA). null sinon. */
export function decodePng(buf: Buffer): Decoded | null {
  if (buf.length < 8 || buf.readUInt32BE(0) !== 0x89504e47) return null;
  let off = 8, w = 0, h = 0, depth = 0, ctype = 0, inter = 0;
  const idat: Buffer[] = [];
  while (off + 8 <= buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('latin1', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); depth = data[8]; ctype = data[9]; inter = data[12]; }
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    off += 12 + len;
  }
  const ch = ctype === 6 ? 4 : ctype === 2 ? 3 : ctype === 0 ? 1 : ctype === 4 ? 2 : 0;
  if (!ch || depth !== 8 || inter || !w || !h || w * h > 1_000_000) return null;
  let raw: Buffer;
  try { raw = zlib.inflateSync(Buffer.concat(idat)); } catch { return null; }
  const stride = w * ch;
  if (raw.length < h * (stride + 1)) return null;
  const out = new Uint8Array(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    const base = y * (stride + 1) + 1;
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? out[y * stride + x - ch] : 0;
      const b = y ? out[(y - 1) * stride + x] : 0;
      const c = x >= ch && y ? out[(y - 1) * stride + x - ch] : 0;
      let v = raw[base + x];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) {
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      out[y * stride + x] = v & 255;
    }
  }
  return { w, h, ch, px: out };
}

const memo = new Map<string, Promise<Decoded | null>>();

async function loadThumb(url: string, w: number, h: number): Promise<Decoded | null> {
  const t = thumbUrl(url, w, h);
  if (!t) return null;
  const hit = memo.get(t);
  if (hit) return hit;
  const p = (async () => {
    try {
      const r = await fetch(t, { next: { revalidate: 7 * 86400 } } as RequestInit);
      if (!r.ok) return null;
      return decodePng(Buffer.from(await r.arrayBuffer()));
    } catch { return null; }
  })();
  memo.set(t, p);
  if (memo.size > 500) memo.delete(memo.keys().next().value as string);
  const v = await p;
  if (!v) memo.delete(t); // on réessaiera plus tard
  return v;
}

/** Écart moyen par canal (0 à 255) entre deux images décodées, en ignorant l'alpha. */
function meanDiff(a: Decoded, b: Decoded): number {
  const n = a.w * a.h;
  let s = 0;
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) {
      const pa = a.px[i * a.ch + (a.ch >= 3 ? k : 0)];
      const pb = b.px[i * b.ch + (b.ch >= 3 ? k : 0)];
      s += Math.abs(pa - pb);
    }
  }
  return s / (n * 3);
}

/**
 * true = les deux images sont visiblement différentes, false = identiques à l'œil,
 * null = impossible de comparer (adresse hors App Store, réseau, format).
 */
export async function imagesDiffer(a: string, b: string, kind: 'icon' | 'shot' = 'icon'): Promise<boolean | null> {
  if (!a || !b) return null;
  if (a === b) return false;
  const [w, h] = kind === 'icon' ? [32, 32] : [40, 80];
  const [da, db] = await Promise.all([loadThumb(a, w, h), loadThumb(b, w, h)]);
  if (!da || !db) return null;
  if (da.w !== db.w || da.h !== db.h) return true;
  return meanDiff(da, db) > 6;
}
