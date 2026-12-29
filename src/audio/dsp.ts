// Small offline synthesis toolkit. No WebAudio in here, so it runs in a worker and in Node.

export type Fn = number | ((t: number) => number);
export interface Clip { sr: number; ch: Float32Array[]; /** seamless loop */ loop?: boolean }

export function rng(seed: number): () => number {
  let a = (seed * 0x9e3779b1) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const smooth = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); };

/** percussive: attack a, then exponential decay with time constant tau */
export const perc = (a: number, tau: number, amp = 1) => (t: number) => amp * (t < a ? smooth(t / a) : Math.exp(-(t - a) / tau));
/** piecewise linear through [t, v] points, eased */
export const pts = (...p: [number, number][]) => (t: number) => {
  if (t <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) if (t < p[i][0]) return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * smooth((t - p[i - 1][0]) / (p[i][0] - p[i - 1][0]));
  return p[p.length - 1][1];
};
/** exponential slide from a to b, time constant tau */
export const slide = (a: number, b: number, tau: number) => (t: number) => b + (a - b) * Math.exp(-t / tau);
/** sin² hump over dur, peak position 0..1 */
export const hump = (dur: number, peak = 0.5, amp = 1) => (t: number) => {
  const x = clamp(t / dur), y = x < peak ? x / peak : (1 - x) / (1 - peak);
  return amp * smooth(y);
};

const B = 16; // control block
const TAU = Math.PI * 2;
const val = (f: Fn, t: number) => (typeof f === 'number' ? f : f(t));

/** A mono canvas that sounds are painted onto. */
export class Sound {
  readonly d: Float32Array;
  readonly r: () => number;
  constructor(readonly sec: number, seed = 1, readonly sr = 44100) {
    this.d = new Float32Array(Math.ceil(sec * sr)); this.r = rng(seed);
  }
  private span(t0: number, dur: number) {
    const s = Math.max(0, Math.round(t0 * this.sr)), n = Math.min(this.d.length - s, Math.round(dur * this.sr));
    return { s, n, fade: Math.min(n / 2, this.sr * 0.003) };
  }
  /** sine with optional phase modulation: fm = [ratio, index] */
  sine(t0: number, dur: number, f: Fn, a: Fn, fm?: [number, Fn], phase = 0): this {
    const { s, n, fade } = this.span(t0, dur), d = this.d, sr = this.sr;
    let p = phase, m = 0, a0 = val(a, 0);
    for (let i = 0; i < n; i += B) {
      const t = i / sr, w = (TAU * val(f, t)) / sr, a1 = val(a, (i + B) / sr), ix = fm ? val(fm[1], t) : 0, wm = fm ? w * fm[0] : 0;
      for (let k = 0; k < B && i + k < n; k++) {
        const left = n - i - k, e = left < fade ? left / fade : 1;
        d[s + i + k] += Math.sin(p + (ix ? ix * Math.sin(m) : 0)) * (a0 + ((a1 - a0) * k) / B) * e;
        p += w; m += wm;
      }
      a0 = a1;
    }
    return this;
  }
  /** filtered noise (state variable filter) */
  noise(t0: number, dur: number, type: 'lp' | 'bp' | 'hp', f: Fn, q: number, a: Fn, pink = false): this {
    const { s, n, fade } = this.span(t0, dur), d = this.d, sr = this.sr, r = this.r;
    let i1 = 0, i2 = 0, a0 = val(a, 0), b0 = 0, b1 = 0, b2 = 0;
    const kq = 1 / q;
    for (let i = 0; i < n; i += B) {
      const t = i / sr, g = Math.tan(Math.PI * Math.min(0.45, val(f, t) / sr)), c1 = 1 / (1 + g * (g + kq)), a1 = val(a, (i + B) / sr);
      for (let k = 0; k < B && i + k < n; k++) {
        let x = r() * 2 - 1;
        if (pink) { b0 = 0.99765 * b0 + x * 0.099046; b1 = 0.963 * b1 + x * 0.2965164; b2 = 0.57 * b2 + x * 1.0526913; x = (b0 + b1 + b2 + x * 0.1848) * 0.4; }
        const hp = (x - (g + kq) * i1 - i2) * c1, bp = g * hp + i1, lp = g * bp + i2;
        i1 = g * hp + bp; i2 = g * bp + lp;
        const left = n - i - k, e = left < fade ? left / fade : 1;
        d[s + i + k] += (type === 'lp' ? lp : type === 'bp' ? bp * kq : hp) * (a0 + ((a1 - a0) * k) / B) * e;
      }
      a0 = a1;
    }
    return this;
  }
  /** struck object: modes = [frequency ratio, decay time constant, amplitude] */
  modes(t0: number, base: number, list: [number, number, number][], amp = 1, attack = 0.0006): this {
    for (const [ratio, tau, a] of list) {
      const f = base * ratio;
      if (f < this.sr * 0.45) this.sine(t0, Math.min(this.sec - t0, tau * 8 + 0.01), f, perc(attack, tau, a * amp), undefined, this.r() * 0.6);
    }
    return this;
  }
  /** scattered short grains; f(t) picks the frequency, density(t) grains per second */
  grains(t0: number, dur: number, density: Fn, f: (t: number, r: () => number) => number, tau: number, a: Fn): this {
    for (let t = 0; t < dur;) {
      t += -Math.log(1 - this.r() * 0.999) / Math.max(1, val(density, t));
      if (t >= dur) break;
      const fr = f(t, this.r), tt = tau * (0.5 + this.r());
      this.sine(t0 + t, tt * 7, fr, perc(0.001, tt, val(a, t) * (0.3 + 0.7 * this.r())), undefined, this.r() * 6);
    }
    return this;
  }
  add(o: Float32Array, t0 = 0, g = 1): this { const s = Math.round(t0 * this.sr); for (let i = 0; i < o.length && s + i < this.d.length; i++) this.d[s + i] += o[i] * g; return this; }
  /** gentle saturation */
  drive(k: number): this { const n = 1 / Math.tanh(k); for (let i = 0; i < this.d.length; i++) this.d[i] = Math.tanh(this.d[i] * k) * n; return this; }
  /** one-pole filters over the whole canvas */
  lowpass(f: number): this { const a = 1 - Math.exp((-TAU * f) / this.sr); let y = 0; for (let i = 0; i < this.d.length; i++) { y += a * (this.d[i] - y); this.d[i] = y; } return this; }
  highpass(f: number): this { const a = 1 - Math.exp((-TAU * f) / this.sr); let y = 0; for (let i = 0; i < this.d.length; i++) { y += a * (this.d[i] - y); this.d[i] -= y; } return this; }
  reverse(): this { this.d.reverse(); return this; }
  clip(): Clip { return { sr: this.sr, ch: [this.d] }; }
}

/** 8-line feedback delay network. Turns mono or stereo into stereo with a baked tail. */
export function space(c: Clip, t60: number, mix: number, damp = 5000, extra = 0): Clip {
  const sr = c.sr, L = c.ch[0], R = c.ch[1] ?? L, n = L.length + Math.round(extra * sr);
  const len = [1423, 1777, 1949, 2311, 2657, 2953, 3307, 3691].map((x) => Math.round((x * sr) / 44100));
  const line = len.map((l) => new Float32Array(l)), pos = len.map(() => 0), lp = len.map(() => 0);
  const g = len.map((l) => 10 ** ((-3 * l) / sr / t60)), a = 1 - Math.exp((-TAU * damp) / sr);
  const oL = new Float32Array(n), oR = new Float32Array(n), o = new Float64Array(8);
  for (let i = 0; i < n; i++) {
    const xl = i < L.length ? L[i] : 0, xr = i < R.length ? R[i] : 0;
    let sum = 0;
    for (let k = 0; k < 8; k++) { lp[k] += a * (line[k][pos[k]] - lp[k]); o[k] = lp[k] * g[k]; sum += o[k]; }
    sum *= 0.25;
    for (let k = 0; k < 8; k++) { line[k][pos[k]] = o[k] - sum + (k & 1 ? xr : xl); if (++pos[k] >= len[k]) pos[k] = 0; }
    oL[i] = xl + mix * (o[0] - o[2] + o[4] - o[6]) * 0.5; oR[i] = xr + mix * (o[1] - o[3] + o[5] - o[7]) * 0.5;
  }
  const f = Math.round(sr * 0.05);
  for (let i = 0; i < f; i++) { const e = i / f; oL[n - 1 - i] *= e; oR[n - 1 - i] *= e; }
  return { sr, ch: [oL, oR] };
}

/** mix several clips/sounds into stereo with pan -1..1, gain and start time */
export function mixdown(sec: number, parts: { s: Sound; pan?: number; g?: number; t?: number }[], sr = 44100): Clip {
  const L = new Float32Array(Math.ceil(sec * sr)), R = new Float32Array(L.length);
  for (const { s, pan = 0, g = 1, t = 0 } of parts) {
    const o = Math.round(t * sr), a = ((pan + 1) * Math.PI) / 4, gl = Math.cos(a) * g * 1.414, gr = Math.sin(a) * g * 1.414;
    for (let i = 0; i < s.d.length && i + o < L.length; i++) { L[i + o] += s.d[i] * gl; R[i + o] += s.d[i] * gr; }
  }
  return { sr, ch: [L, R] };
}

/**
 * Seamless loop: `paint` draws sec + xf seconds, the overhang is folded into the start.
 * Equal-power fold for noise. Tonal parts belong in `tone`, which must only use loopHz() frequencies.
 */
export function loop(sec: number, seed: number, paint: ((s: Sound) => void) | null, tone?: (s: Sound) => void, sr = 44100, xf = 0.6): Float32Array {
  const n = Math.round(sec * sr), out = new Float32Array(n);
  if (paint) {
    const s = new Sound(sec + xf, seed, sr); paint(s);
    const m = Math.round(xf * sr);
    out.set(s.d.subarray(0, n));
    for (let i = 0; i < m && n + i < s.d.length; i++) { const x = ((i / m) * Math.PI) / 2; out[i] = out[i] * Math.sin(x) + s.d[n + i] * Math.cos(x); }
  }
  if (tone) {
    // two periods, keep the second: removes the edge fades and any start transient
    const s = new Sound(sec * 2 + 0.05, seed + 7, sr); tone(s);
    for (let i = 0; i < n; i++) out[i] += s.d[n + i];
  }
  return out;
}
/** nearest frequency that fits a whole number of cycles into the loop */
export const loopHz = (f: number, sec: number) => Math.max(1, Math.round(f * sec)) / sec;

/** reverb impulse: early taps, then noise whose brightness decays */
export function impulse(t60: number, seed: number, o: { pre?: number; bright: number; dark: number; early: number; spread: number; swell?: number }): Clip {
  const sr = 44100, n = Math.round(sr * t60 * 1.05), ch = [0, 1].map((c) => {
    const r = rng(seed + c * 101), d = new Float32Array(n), pre = Math.round((o.pre ?? 0) * sr);
    let y = 0, z = 0, h = 0;
    for (let i = pre; i < n; i++) {
      const t = (i - pre) / sr, x = t / t60, fc = o.dark + (o.bright - o.dark) * Math.exp(-x * 5), a = 1 - Math.exp((-TAU * fc) / sr);
      y += a * (r() * 2 - 1 - y); z += a * (y - z); h += 0.012 * (z - h); // 2-pole low pass, ~85 Hz high pass
      const att = o.swell ? smooth(t / o.swell) : Math.min(1, t / 0.004);
      d[i] = (z - h) * Math.exp(-6.9 * x) * att * (x > 0.9 ? smooth((1.05 - x) / 0.15) : 1) / Math.sqrt(a);
    }
    for (let k = 0; k < 9; k++) { const i = pre + Math.round((0.15 + r()) * o.spread * sr); if (i < n - 40) for (let j = 0; j < 24; j++) d[i + j] += (r() * 0.6 + 0.4) * (r() < 0.5 ? -1 : 1) * o.early * Math.exp(-j / 7) * Math.exp(-k / 5); }
    return d;
  });
  return { sr, ch };
}

/** Loudness match: loudest 60 ms window (low end de-weighted) to `target` RMS, soft-limited to 0.95 peak. */
export function level(c: Clip, target = 0.16): Clip {
  const w = Math.round(c.sr * 0.06), a = 1 - Math.exp((-TAU * 160) / c.sr);
  let best = 0;
  for (const d of c.ch) {
    let y = 0, e = 0; const sq = new Float32Array(d.length);
    for (let i = 0; i < d.length; i++) { y += a * (d[i] - y); const x = d[i] - y * 0.7; sq[i] = x * x; e += sq[i]; if (i >= w) e -= sq[i - w]; if (e > best) best = e; }
  }
  const g = target / Math.sqrt(best / w + 1e-12);
  for (const d of c.ch) for (let i = 0; i < d.length; i++) { const x = d[i] * g, m = Math.abs(x); d[i] = m < 0.6 ? x : Math.sign(x) * (0.6 + 0.35 * Math.tanh((m - 0.6) / 0.35)); }
  return c;
}
