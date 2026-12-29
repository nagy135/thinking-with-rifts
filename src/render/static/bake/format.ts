// Version 2 adds sunlight: coverage and the opening it comes through.
// bake.bin = 'TWRB' + u32 header length + JSON header + deflate(planes). Lightmap: log2 luminance (12 bit) + chroma + AO, delta coded.
import type { BakeResult } from './core';

const SCALE = 144, MIN = -12; // luminance steps per stop, darkest stop
export const BAKE_VERSION = 2;
export interface BakeHeader { version: typeof BAKE_VERSION; id: string; hash: string; quality: string; W: number; H: number; density: number; mean: number; pn: [number, number, number]; spacing: number; porigin: [number, number, number]; raw: number }

const zig = (d: number) => (d << 1) ^ (d >> 31), zag = (z: number) => (z >>> 1) ^ -(z & 1);

export function encodePlanes(r: BakeResult): Uint8Array {
  const { W, H } = r, n = W * H, np = r.pvalid.length, out = new Uint8Array(n * 8 + np * (1 + 6 + 24));
  const L = new Int32Array(n), cr = new Uint8Array(n), cb = new Uint8Array(n), ao = new Uint8Array(n);
  let pr = 85, pb = 85;
  for (let i = 0; i < n; i++) {
    const a = r.rgb[i * 3], b = r.rgb[i * 3 + 1], c = r.rgb[i * 3 + 2], s = a + b + c;
    if (s <= 0) { L[i] = i % W ? L[i - 1] : 0; cr[i] = pr; cb[i] = pb; ao[i] = i % W ? ao[i - 1] : 127; continue; }
    L[i] = Math.min(4095, Math.max(0, Math.round((Math.log2(s) - MIN) * SCALE)));
    // very dark texels carry no visible hue, keep the previous one (compresses better)
    if (s > 0.004) { pr = Math.round(a / s * 255); pb = Math.round(c / s * 255); } cr[i] = pr; cb[i] = pb; ao[i] = Math.round(Math.min(1, r.ao[i]) * 127);
  }
  let o = 0; const pred = (A: ArrayLike<number>, i: number) => { const x = i % W; if (i < W) return x ? A[i - 1] : 0; if (!x) return A[i - W]; const a = A[i - 1], b = A[i - W], c = A[i - W - 1]; return c >= Math.max(a, b) ? Math.min(a, b) : c <= Math.min(a, b) ? Math.max(a, b) : a + b - c; };
  for (let i = 0; i < n; i++) { const z = zig(L[i] - pred(L, i)); out[i] = z & 255; out[n + i] = z >> 8; } o = 2 * n;
  const sun = [0, 1, 2].map((k) => { const p = new Uint8Array(n); for (let i = 0; i < n; i++) p[i] = r.sun[i * 4 + k]; return p; });
  for (const P of [cr, cb, ao, ...sun]) { for (let i = 0; i < n; i++) out[o + i] = (P[i] - pred(P, i)) & 255; o += n; }
  // probes: L0 as log per channel (16 bit), the other bands relative to L0 (8 bit)
  out.set(r.pvalid, o); o += np;
  for (let c = 0; c < 3; c++) { let last = 0; for (let i = 0; i < np; i++) { const v = Math.max(0, Math.round((Math.log2(Math.max(1e-4, r.probe[i * 27 + c])) + 14) * 1024)), z = zig(v - last) & 0xffff; last = v; out[o + i] = z & 255; out[o + np + i] = z >> 8; } o += 2 * np; }
  for (let k = 3; k < 27; k++) { let last = 0; for (let i = 0; i < np; i++) { const v = Math.max(-127, Math.min(127, Math.round(r.probe[i * 27 + k] / Math.max(1e-4, r.probe[i * 27 + k % 3]) / 2 * 127))); out[o + i] = (v - last) & 255; last = v; } o += np; }
  return out;
}

export function decodePlanes(h: BakeHeader, src: Uint8Array): BakeResult {
  const { W, H } = h, n = W * H, np = h.pn[0] * h.pn[1] * h.pn[2], L = new Int16Array(n), P = Array.from({ length: 6 }, () => new Uint8Array(n));
  const un = (A: Int16Array | Uint8Array, get: (i: number) => number, mask: number) => {
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      let p = 0; if (!y) p = x ? A[i - 1] : 0; else if (!x) p = A[i - W]; else { const a = A[i - 1], b = A[i - W], c = A[i - W - 1], lo = a < b ? a : b, hi = a < b ? b : a; p = c >= hi ? lo : c <= lo ? hi : a + b - c; }
      A[i] = (p + get(i)) & mask;
    }
  };
  un(L, (i) => zag(src[i] | src[n + i] << 8), 0x7fff); let o = 2 * n; for (const A of P) { const b = o; un(A, (i) => src[b + i], 255); o += n; }
  const rgb = new Float32Array(n * 3), ao = new Float32Array(n), lut = new Float32Array(4096); for (let i = 1; i < 4096; i++) lut[i] = 2 ** (i / SCALE + MIN);
  for (let i = 0; i < n; i++) { const s = lut[L[i]], r = P[0][i] / 255, b = P[1][i] / 255; rgb[i * 3] = s * r; rgb[i * 3 + 1] = s * Math.max(0, 1 - r - b); rgb[i * 3 + 2] = s * b; ao[i] = P[2][i] / 127; }
  const sun = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { sun[i * 4] = P[3][i]; sun[i * 4 + 1] = P[4][i]; sun[i * 4 + 2] = P[5][i]; }
  const pvalid = src.slice(o, o + np), probe = new Float32Array(np * 27); o += np;
  for (let c = 0; c < 3; c++) { let last = 0; for (let i = 0; i < np; i++) { last = (last + zag(src[o + i] | src[o + np + i] << 8)) & 0xffff; probe[i * 27 + c] = 2 ** (last / 1024 - 14); } o += 2 * np; }
  for (let k = 3; k < 27; k++) { let last = 0; for (let i = 0; i < np; i++) { last = ((last + src[o + i]) << 24) >> 24; probe[i * 27 + k] = last / 127 * 2 * probe[i * 27 + k % 3]; } o += np; }
  return { hash: h.hash, W, H, density: h.density, rgb, ao, sun, mean: h.mean, pn: h.pn, spacing: h.spacing, porigin: h.porigin, probe, pvalid };
}
export function frame(h: BakeHeader, deflated: Uint8Array): Uint8Array {
  const j = new TextEncoder().encode(JSON.stringify(h)), out = new Uint8Array(8 + j.length + deflated.length); out.set([84, 87, 82, 66]); new DataView(out.buffer).setUint32(4, j.length, true); out.set(j, 8); out.set(deflated, 8 + j.length); return out;
}
/** null when the bytes are not a bake file (e.g. an SPA fallback page) */
export function readHeader(b: Uint8Array): { header: BakeHeader; body: Uint8Array } | null {
  if (b.length < 8 || b[0] !== 84 || b[1] !== 87 || b[2] !== 82 || b[3] !== 66) return null;
  const n = new DataView(b.buffer, b.byteOffset).getUint32(4, true), header = JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + n))) as BakeHeader; return header.version === BAKE_VERSION ? { header, body: b.subarray(8 + n) } : null;
}
