// Tileable detail noise, generated once at load. R = soft clouds, G = fine grain, B = crack distance, A = second clouds.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, RepeatWrapping, UnsignedByteType } from 'three';

const hash = (x: number, y: number, s: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function cloud(N: number, base: number, oct: number, seed: number, gain = 0.55): Float32Array {
  const out = new Float32Array(N * N); let amp = 1, lo = 1e9, hi = -1e9;
  for (let o = 0, f = base; o < oct; o++, f *= 2, amp *= gain) {
    const g = new Float32Array(f * f); for (let i = 0; i < g.length; i++) g[i] = hash(i % f, (i / f) | 0, seed + o);
    for (let y = 0; y < N; y++) {
      const v = y / N * f, y0 = Math.floor(v), b = v - y0, sb = b * b * b * (b * (b * 6 - 15) + 10), r0 = (y0 % f) * f, r1 = ((y0 + 1) % f) * f;
      for (let x = 0; x < N; x++) { const u = x / N * f, x0 = Math.floor(u), a = u - x0, sa = a * a * a * (a * (a * 6 - 15) + 10), c0 = x0 % f, c1 = (x0 + 1) % f; const p = g[r0 + c0] + (g[r0 + c1] - g[r0 + c0]) * sa, q = g[r1 + c0] + (g[r1 + c1] - g[r1 + c0]) * sa; out[y * N + x] += amp * (p + (q - p) * sb); }
    }
  }
  for (const v of out) { if (v < lo) lo = v; if (v > hi) hi = v; } for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo); return out;
}
function cracks(N: number, cells: number, seed: number, warp: Float32Array, w2: Float32Array): Float32Array {
  const out = new Float32Array(N * N), px = new Float32Array(cells * cells), py = new Float32Array(cells * cells); for (let i = 0; i < px.length; i++) { px[i] = hash(i, 1, seed); py[i] = hash(i, 2, seed); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, u = (x / N + (warp[i] - 0.5) * 0.16) * cells, v = (y / N + (w2[i] - 0.5) * 0.16) * cells, cx = Math.floor(u), cy = Math.floor(v); let a = 9, b = 9;
    for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { const X = ((cx + dx) % cells + cells) % cells, Y = ((cy + dy) % cells + cells) % cells, k = Y * cells + X, d = Math.hypot(cx + dx + px[k] - u, cy + dy + py[k] - v); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    out[i] = Math.min(1, (b - a) * 3);
  }
  return out;
}
let cached: DataTexture | null = null;
export function detailTexture(): DataTexture {
  if (cached) return cached; const N = 512, a = cloud(N, 4, 6, 11), b = cloud(N, 5, 6, 77), g = cloud(N, 128, 2, 5), c = cracks(N, 5, 3, a, b), d = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = g[i] * 255; d[i * 4 + 2] = c[i] * 255; d[i * 4 + 3] = b[i] * 255; }
  const t = new DataTexture(d, N, N, RGBAFormat, UnsignedByteType); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return cached = t;
}
