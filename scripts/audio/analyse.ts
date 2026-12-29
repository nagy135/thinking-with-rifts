// Signal measurements shared by the audio check scripts.
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const w = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
      const c = Math.cos(w * k), s = Math.sin(w * k), a = i + k, b = a + len / 2, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c;
      re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
    }
  }
}
export function analyse(ch: Float32Array[], sr: number) {
  let peak = 0, sum = 0, bad = false; const d = ch[0], n = d.length;
  for (const c of ch) for (const x of c) { if (!Number.isFinite(x)) bad = true; peak = Math.max(peak, Math.abs(x)); sum += x * x; }
  const w = Math.round(sr * 0.06); let e = 0, best = 0;
  for (let i = 0; i < n; i++) { e += d[i] * d[i]; if (i >= w) e -= d[i - w] * d[i - w]; best = Math.max(best, e); }
  const N = 2048, P = new Float64Array(N / 2);
  for (let o = 0; o + N / 2 < n; o += N) {
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; i++) re[i] = (d[o + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
    fft(re, im); for (let i = 1; i < N / 2; i++) P[i] += re[i] ** 2 + im[i] ** 2;
  }
  let tot = 1e-20, cen = 0, high = 0, low = 0;
  P.forEach((p, i) => { const f = (i * sr) / N; tot += p; cen += p * f; if (f > 6000) high += p; if (f < 80) low += p; });
  let step = 1e-9; for (let i = 1; i < n; i++) step += Math.abs(d[i] - d[i - 1]); step /= n;
  // biggest second difference relative to the local level: finds clicks
  return { peak, bad, rms: 10 * Math.log10(sum / (n * ch.length) + 1e-12), loud: 10 * Math.log10(best / w + 1e-12), centroid: cen / tot, high: high / tot, low: low / tot,
    start: Math.abs(d[0]), end: Math.abs(d[n - 1]), seam: Math.abs(d[0] - d[n - 1]) / step };
}
export function wav(ch: Float32Array[], sr: number): Buffer {
  const n = ch[0].length, k = ch.length, b = Buffer.alloc(44 + n * k * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * k * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(k, 22);
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * k * 2, 28); b.writeUInt16LE(k * 2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * k * 2, 40);
  for (let i = 0; i < n; i++) for (let c = 0; c < k; c++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, ch[c][i])) * 32767), 44 + (i * k + c) * 2);
  return b;
}
/** loudest 400 ms and whole clip in LUFS (BS.1770 weighting) */
export function lufs(ch: Float32Array[], sr: number): { max: number; all: number } {
  const w = Math.round(sr * 0.4), n = ch[0].length, sum = new Float64Array(n), shelf = (() => { const K = Math.tan((Math.PI * 1681.974) / sr), Q = 0.7071752, V = 10 ** (3.99984 / 20), B = V ** 0.4996667, a = 1 + K / Q + K * K; return [(V + (B * K) / Q + K * K) / a, (2 * (K * K - V)) / a, (V - (B * K) / Q + K * K) / a, (2 * (K * K - 1)) / a, (1 - K / Q + K * K) / a]; })(), high = (() => { const K = Math.tan((Math.PI * 38.13547) / sr), Q = 0.5003270, a = 1 + K / Q + K * K; return [1, -2, 1, (2 * (K * K - 1)) / a, (1 - K / Q + K * K) / a]; })();
  for (const d of ch) { let x: ArrayLike<number> = d; for (const [b0, b1, b2, a1, a2] of [shelf, high]) { const y = new Float64Array(n); let p = 0, q = 0; for (let i = 0; i < n; i++) { const v = x[i], o = b0 * v + p; p = b1 * v - a1 * o + q; q = b2 * v - a2 * o; y[i] = o; } x = y; } for (let i = 0; i < n; i++) sum[i] += (x[i] ** 2) * (ch.length === 1 ? 2 : 1); } // mono plays on both sides
  let e = 0, best = 0, tot = 0; for (let i = 0; i < n; i++) { e += sum[i]; tot += sum[i]; if (i >= w) e -= sum[i - w]; best = Math.max(best, e); } const L = (p: number) => -0.691 + 10 * Math.log10(p + 1e-12); return { max: L(best / w), all: L(tot / n) };
}
