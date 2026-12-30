// The station as seen from outside: two rings of flats on one hub, joined by bridges, four lift shafts to each ring. Unit = radius of the
// rings, about 900 m; a floor is 3.4 m = 0.0037. The axis is y. twin.ts paints it into the outsides of the chambers.
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';

/** kinds of surface, see twin.glsl.ts */
const K = { PLATE: 0, PALE: 1, HAB: 2, DARK: 3, FOIL: 4, GLOW: 5 } as const;
type Tint = readonly [number, number, number]; type Ring = readonly [r: number, y: number, k: number, tint?: Tint];
const NONE: Tint = [0, 0, 0], LAMP: Tint = [1.2, 0.92, 0.6], BAY: Tint = [1.05, 0.8, 0.52], BLUE: Tint = [1.3, 1.9, 2.6], DOCK: Tint = [0.77, 1.12, 1.54], JET: Tint = [1.6, 2.6, 5], NAV: Tint = [6, 0.5, 0.4], DAY: Tint = [0.42, 0.39, 0.33];
/** tints are stored as bytes */
export const TINT = 8;
const { sin, cos, PI, abs, hypot, floor } = Math, TAU = 2 * PI, Y = new Vector3(0, 1, 0);
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), up = (h: number) => V(0, h, 0), out = (t: number) => V(cos(t), 0, sin(t)), along = (t: number) => V(-sin(t), 0, cos(t)), P = (t: number, r: number, y = 0) => V(cos(t) * r, y, sin(t) * r);
const side = (d: Vector3) => V().crossVectors(d, abs(d.y) < 0.9 ? Y : V(1, 0, 0)).normalize();

class Kit {
  private a = new Float32Array(1 << 20); private n = 0; private idx: number[] = []; private seed = 7;
  R() { this.seed = this.seed + 0x6D2B79F5 | 0; const s = this.seed; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  get size() { return this.idx.length; }
  private quad(p: Vector3[], n: Vector3[], uv: number[], k: number, t: Tint) {
    if ((this.n + 4) * 12 > this.a.length) { const b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b; }
    const o = this.n; for (let i = 0; i < 4; i++) this.a.set([p[i].x, p[i].y, p[i].z, n[i].x, n[i].y, n[i].z, uv[i * 2], uv[i * 2 + 1], k, t[0], t[1], t[2]], (o + i) * 12); this.n += 4; this.idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  /** x, y, z = half axes */
  box(c: Vector3, x: Vector3, y: Vector3, z: Vector3, k: number, t: Tint = NONE) {
    const A = [x, y, z], L = A.map((v) => v.length()), s = this.R() * 7;
    for (let i = 0; i < 3; i++) for (const e of [1, -1]) {
      const u = A[(i + 1) % 3], v = A[(i + 2) % 3], U = L[(i + 1) % 3], W = L[(i + 2) % 3], m = c.clone().addScaledVector(A[i], e), at = (p: number, q: number) => m.clone().addScaledVector(u, p * e).addScaledVector(v, q), n = A[i].clone().multiplyScalar(e / (L[i] || 1));
      this.quad([at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], [n, n, n, n], i === 0 ? [s - W, -U, s - W, U, s + W, U, s + W, -U] : [s - U, -W, s + U, -W, s + U, W, s - U, W], k, t);
    }
  }
  beam(p: Vector3, q: Vector3, w: number, h: number, k: number, t: Tint, u0: Vector3) {
    const d = V().subVectors(q, p), L = d.length(); d.divideScalar(L); const s = V().crossVectors(d, u0).normalize(), u = V().crossVectors(s, d); this.box(p.clone().add(q).multiplyScalar(0.5), d.multiplyScalar(L / 2), u.multiplyScalar(h), s.multiplyScalar(w), k, t);
  }
  /** a profile (distance from the axis, way along it) carried round the axis */
  lathe(p: Vector3, axis: Vector3, prof: readonly Ring[], seg: number) {
    const y = axis.clone().normalize(), x = side(y), z = V().crossVectors(x, y), at = (t: number, r: number, h: number) => V().addScaledVector(x, cos(t) * r).addScaledVector(z, sin(t) * r).addScaledVector(y, h); let v = 0;
    for (let i = 0; i + 1 < prof.length; i++) {
      const [ra, ya, k, tint = NONE] = prof[i], [rb, yb] = prof[i + 1], l = hypot(rb - ra, yb - ya); if (l < 1e-7) continue; const nr = (yb - ya) / l, ny = (ra - rb) / l, m = Math.max(ra, rb);
      for (let j = 0; j < seg; j++) { const a = TAU * j / seg, b = TAU * (j + 1) / seg, na = at(a, nr, ny), nb = at(b, nr, ny); this.quad([at(a, ra, ya).add(p), at(b, ra, ya).add(p), at(b, rb, yb).add(p), at(a, rb, yb).add(p)], [na, nb, nb, na], [a * m, v, b * m, v, b * m, v + l, a * m, v + l], k, tint); }
      v += l;
    }
  }
  geometry() {
    const g = new BufferGeometry(), { n, a } = this, pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), uv = new Float32Array(n * 3), tint = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const o = i * 12 + j; pos[i * 3 + j] = a[o]; nor[i * 4 + j] = Math.round(a[o + 3] * 127); uv[i * 3 + j] = a[o + 6]; tint[i * 4 + j] = Math.min(255, Math.round(a[o + 9] / TINT * 255)); }
    g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 4, true)); g.setAttribute('aUv', new BufferAttribute(uv, 3)); g.setAttribute('aTint', new BufferAttribute(tint, 4, true)); g.setIndex(new BufferAttribute(new Uint32Array(this.idx), 1)); return g;
  }
}

const R = 1, DEEP = 0.095, WIDE = 0.050, APART = 0.135;
/** decks of flats on both flanks and in the floor, gardens towards the hub */
function flats(b: Kit, y: number) {
  const a = R - DEEP, c = WIDE * 0.28, w = WIDE, e = 0.0022, at = (f: number) => R - DEEP * f;
  const flank: Ring[] = [[R - c, w, K.PALE], [at(0.30), w, K.DARK], [at(0.30), w - e, K.HAB], [at(0.52), w - e, K.DARK], [at(0.52), w, K.PALE], [at(0.60), w, K.DARK], [at(0.60), w - e, K.HAB], [at(0.82), w - e, K.DARK], [at(0.82), w, K.PALE], [a + c / 2, w, K.PALE]], back = flank.map((p, i): Ring => [p[0], -p[1], i ? flank[i - 1][2] : K.PALE]).reverse();
  const floor2 = [-0.45, 0.09].flatMap((z): Ring[] => [[R, w * z, K.DARK], [R - 0.0025, w * z, K.HAB], [R - 0.0025, w * z + 0.018, K.DARK], [R, w * z + 0.018, K.PLATE]]);
  const prof: Ring[] = [[R, c - w, K.PLATE], ...floor2, [R, w - c, K.PALE], ...flank, [a, w - c / 2, K.PALE], [a, w * 0.55, K.DARK], [a + DEEP * 0.12, w * 0.55, K.HAB, DAY], [a + DEEP * 0.12, -w * 0.55, K.DARK], [a, -w * 0.55, K.PALE], [a, c / 2 - w, K.PALE], ...back, [R, c - w, K.PLATE]];
  b.lathe(up(y), Y, prof, 420);
  for (let i = 0; i < 60; i++) {
    const t = TAU * i / 60, k = i % 5 ? K.PLATE : K.PALE, T = along(t).multiplyScalar(i % 5 ? 0.0012 : 0.004);
    for (const s of [1, -1]) b.box(P(t, (a + R - c) / 2, y + s * (w + 0.0002)), T, up(0.0012), out(t).multiplyScalar((DEEP - c) / 2 - 0.003), k); b.box(P(t, R + 0.0005, y), T, up(w - c), out(t).multiplyScalar(0.0014), k);
  }
  for (let i = 0; i < 200; i++) { const t = b.R() * TAU, z = (b.R() - 0.5) * 1.2 * w, f = b.R(), h = 0.0045 * (0.15 + b.R() ** 3); b.box(P(t, R + h * 0.8, y + z), along(t).multiplyScalar(0.009 * (0.25 + f * f * 1.6)), out(t).multiplyScalar(h), up(0.009 * (0.2 + b.R() * 0.9)), b.R() < 0.5 ? K.PLATE : K.DARK); }
}
/** lift shaft with sky lobbies and a line of light on two sides */
function shaft(b: Kit, p: Vector3, q: Vector3, w: number, lobbies: number) {
  const d = V().subVectors(q, p), L = d.length(), prof: Ring[] = [[w * 1.9, 0, K.PALE], [w * 1.15, L * 0.05, K.PLATE]], h = 0.018;
  for (let i = 1; i <= lobbies; i++) { const m = L * i / (lobbies + 1); prof.push([w, m - h * 2.2, K.PALE], [w * 1.55, m - h, K.DARK], [w * 1.5, m - h, K.HAB], [w * 1.5, m + h, K.DARK], [w * 1.55, m + h, K.PALE], [w, m + h * 2.2, K.PLATE]); }
  prof.push([w * 1.15, L * 0.95, K.PALE], [w * 1.9, L, K.PALE]); b.lathe(p, d, prof, 28); d.normalize();
  for (const s of [1, -1]) { const e = up(s), m = (k: number, x: number, y: number, kind: number, t: Tint) => b.beam(p.clone().addScaledVector(e, w * k), q.clone().addScaledVector(e, w * k), w * x, w * y, kind, t, e); m(1.02, 0.16, 0.10, K.DARK, NONE); m(1.13, 0.035, 0.02, K.GLOW, LAMP); }
  for (let i = 1, n = floor(L / 0.05); i < n; i++) b.lathe(p.clone().addScaledVector(d, L * i / n), d, [[w, -0.0015, K.PLATE], [w * 1.06, -0.0015, K.PLATE], [w * 1.06, 0.0015, K.PLATE], [w, 0.0015, K.PLATE]], 20);
}
/** a lit bay in a collar */
function port(b: Kit, p: Vector3, d: Vector3, r: number, lit: Tint) {
  const u = d.clone().normalize(), s0 = side(u); b.lathe(p, u, [[r * 0.9, -r * 0.8, K.PLATE], [r, 0, K.PALE], [r, r * 0.25, K.DARK], [r * 0.84, r * 0.25, K.PLATE], [r * 0.80, -r * 0.35, K.GLOW, lit], [r * 0.66, -r * 0.36, K.DARK], [0, -r * 0.36, K.DARK]], 40);
  for (let i = 0; i < 8; i++) { const s = s0.clone().applyAxisAngle(u, TAU * i / 8); b.box(p.clone().addScaledVector(s, r * 0.92).addScaledVector(u, r * 0.27), s.clone().multiplyScalar(r * 0.03), u.clone().multiplyScalar(r * 0.02), V().crossVectors(s, u).multiplyScalar(r * 0.09), K.GLOW, BLUE); }
}
function hub(b: Kit, r: number, h: number) {
  for (const s of [1, -1]) {
    b.lathe(V(), up(s), [[r, 0, K.HAB], [r, h * 0.10, K.DARK], [r * 1.03, h * 0.10, K.PALE], [r * 1.03, h * 0.30, K.DARK], [r, h * 0.30, K.HAB], [r, h * 0.42, K.DARK], [r * 1.03, h * 0.42, K.PALE], [r, h * 0.56, K.PALE], [r * 0.80, h * 0.70, K.PLATE], [r * 0.66, h * 0.74, K.DARK], [r * 0.64, h * 0.74, K.HAB], [r * 0.64, h * 0.84, K.DARK], [r * 0.66, h * 0.84, K.PALE], [r * 0.60, h * 0.96, K.PALE], [r * 0.5, h, K.PALE]], 96);
    port(b, up(s * h), up(s), r * 0.5, BAY); for (let i = 0; i < 8; i++) { const t = TAU * (i + 0.5) / 8; port(b, P(t, r * 0.93, s * h * 0.62), out(t).add(up(s * 0.9)), r * 0.10, DOCK); }
    const L = s > 0 ? 0.30 : 0.22; b.lathe(up(s * h), up(s), [[0.006, 0, K.PALE], [0.004, L * 0.5, K.PLATE], [0.0015, L * 0.52, K.PLATE], [0.001, L, K.PALE], [0, L, K.PALE]], 12); b.box(up(s * (h + L)), V(0.0016), up(0.0016), V(0, 0, 0.0016), K.GLOW, NAV);
  }
}
function ship(b: Kit, p: Vector3, d: Vector3, L: number, cargo: boolean) {
  const u = d.clone().normalize(), s = side(u), m = V().crossVectors(s, u), at = (x: number, y = 0, z = 0) => p.clone().addScaledVector(u, x * L).addScaledVector(s, y * L).addScaledVector(m, z * L), box = (c: Vector3, x: number, y: number, z: number, k: number, t?: Tint) => b.box(c, u.clone().multiplyScalar(L * x), m.clone().multiplyScalar(L * y), s.clone().multiplyScalar(L * z), k, t);
  b.lathe(at(-0.5), u, [[0, 0, K.DARK], [L * 0.07, 0, K.DARK], [L * 0.085, L * 0.10, K.PALE], [L * 0.095, L * 0.35, K.DARK], [L * 0.098, L * 0.36, K.HAB], [L * 0.098, L * 0.46, K.DARK], [L * 0.095, L * 0.47, K.PALE], [L * 0.09, L * 0.80, K.PALE], [L * 0.05, L * 0.96, K.PLATE], [0, L, K.PLATE]], 18);
  if (cargo) for (let i = 0; i < 4; i++) box(at(-0.18 + i * 0.13), 0.055, 0.15, 0.15, i % 2 ? K.PLATE : K.PALE); else for (const e of [1, -1]) box(at(-0.28, e * 0.16), 0.13, 0.008, 0.09, K.FOIL);
  for (let i = 0; i < 3; i++) { const t = TAU * i / 3; b.lathe(at(-0.5, cos(t) * 0.04, sin(t) * 0.04), u.clone().negate(), [[L * 0.015, 0, K.DARK], [L * 0.03, L * 0.06, K.GLOW, JET], [0, L * 0.03, K.GLOW, JET]], 12); } box(at(-0.1, 0, 0.1), 0.006, 0.006, 0.006, K.GLOW, NAV);
}

let made: { geo: BufferGeometry; station: number } | null = null;
/** built once; `station` = how many indices belong to the station, the ships around it come after them */
export function twinMesh() {
  if (made) return made; const b = new Kit();
  for (const s of [1, -1]) { const y = s * APART; flats(b, y); for (let i = 0; i < 4; i++) shaft(b, P(TAU * i / 4, 0.11, y), P(TAU * i / 4, 0.92, y), 0.022, 3); }
  for (let i = 0; i < 24; i++) { const t = TAU * (i + 0.5) / 24; b.lathe(P(t, 0.955, -0.09), Y, [[0.009, 0, i % 3 ? K.PLATE : K.HAB], [0.009, 0.18, K.PLATE]], 16); }
  hub(b, 0.13, 0.24); const station = b.size;
  for (let i = 0; i < 16; i++) { const t = b.R() * TAU, r = 0.2 + 0.6 * b.R(), y = (b.R() - 0.5) * 0.6; ship(b, P(t, r, y), along(t).multiplyScalar(b.R() < 0.5 ? 1 : -1).add(out(t).multiplyScalar(b.R() - 0.5)).add(up(b.R() - 0.5)), 0.022 * (0.5 + b.R()), i % 3 === 0); }
  return made = { geo: b.geometry(), station };
}
