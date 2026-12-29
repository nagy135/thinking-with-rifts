// The Institute from outside, for the opening flight (arrival.ts). Built in code: one geometry, metres, axis = +y, ring in the plane y = 0.
// The shape is the sign of the house: a plumb line. A mast, a hub, a great ring on six spokes, a halo of radiators, and a weight that hangs towards the planet.
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';

/** outer radius of the great ring, its wall behind the gallery, and one hall (1/288 of the way round) */
export const RIM = 2400, WALL = RIM - 34, HALL = 2 * Math.PI / 288;
/** the great window the flight ends in: its angle, and the middle of its glass above the ring's plane */
export const GOAL = { angle: 69.5 * HALL, y: -2 };
/** what a surface is made of, see arrival.glsl.ts */
export const M = { SHELL: 0, GALLERY: 1, BRASS: 2, LAMP: 3, FRAME: 4, FIN: 5, CITY: 6, COOL: 7, ENGINE: 8 } as const;

type P2 = [number, number];
const { sin, cos, PI } = Math;
export class Mesher {
  private p: number[] = []; private n: number[] = []; private s: number[] = []; private i: number[] = [];
  count = 0;
  /** four corners, counter-clockwise seen from outside; s = (metres along, metres across) per corner, k = material, g = lamplight that falls on it */
  quad(a: Vector3, b: Vector3, c: Vector3, d: Vector3, s: P2[], k: number, g: number | number[] = 0, n?: Vector3[]) {
    const f = n ? null : new Vector3().subVectors(c, a).cross(new Vector3().subVectors(d, b)).normalize(), o = this.count;
    [a, b, c, d].forEach((v, j) => { const m = n ? n[j] : f!; this.p.push(v.x, v.y, v.z); this.n.push(m.x, m.y, m.z); this.s.push(s[j][0], s[j][1], k, typeof g === 'number' ? g : g[j]); });
    this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); this.count += 4;
  }
  /** box: centre, three half axes */
  box(c: Vector3, x: Vector3, y: Vector3, z: Vector3, k: number, g = 0, off = 0, skip = 0) {
    const A = [x, y, new Vector3().crossVectors(x, y).dot(z) < 0 ? z.clone().negate() : z], L = A.map((v) => v.length());
    for (let a = 0; a < 3; a++) for (const e of [1, -1]) {
      if (skip & (1 << (a * 2 + (e > 0 ? 0 : 1)))) continue;
      const w = A[a], u = A[(a + 1) % 3], v = A[(a + 2) % 3], m = c.clone().addScaledVector(w, e), U = L[(a + 1) % 3], V = L[(a + 2) % 3], at = (i: number, j: number) => m.clone().addScaledVector(u, i * e).addScaledVector(v, j);
      const h: P2[] = [[-U, -V], [U, -V], [U, V], [-U, V]]; this.quad(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), h.map(([p, q]) => [p + off, q + off * 0.7] as P2), k, g);
    }
  }
  build() {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.n), 3)); g.setAttribute('aSurf', new BufferAttribute(new Float32Array(this.s), 4));
    g.setIndex(new BufferAttribute(new Uint32Array(this.i), 1)); return g;
  }
}

/** (radius, height) at angle t */
export const polar = (t: number, r: number, y: number) => new Vector3(cos(t) * r, y, sin(t) * r);
const out = (t: number) => new Vector3(cos(t), 0, sin(t)), along = (t: number) => new Vector3(-sin(t), 0, cos(t)), UP = new Vector3(0, 1, 0);

interface Edge { a: P2; b: P2; k: number; g?: number }
/** a closed or open outline (radius, height) carried round the axis; edges run so that their outside lies to the right of a -> b seen with radius to the right and y up */
function sweep(m: Mesher, edges: Edge[], t0: number, t1: number, n: number, unit = RIM) {
  let v = 0;
  for (const e of edges) {
    const len = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]), nr = (e.b[1] - e.a[1]) / len, ny = -(e.b[0] - e.a[0]) / len;
    for (let i = 0; i < n; i++) {
      const u = t0 + (t1 - t0) * i / n, w = t0 + (t1 - t0) * (i + 1) / n, nu = out(u).multiplyScalar(nr).setY(ny), nw = out(w).multiplyScalar(nr).setY(ny);
      m.quad(polar(w, ...e.a), polar(u, ...e.a), polar(u, ...e.b), polar(w, ...e.b), [[w * unit, v], [u * unit, v], [u * unit, v + len], [w * unit, v + len]], e.k, e.g ?? 0, [nw, nu, nu, nw]);
    }
    v += len;
  }
}
const loop = (pts: [number, number, number, number?][], close = true): Edge[] => pts.slice(0, close ? undefined : -1).map((p, i) => { const q = pts[(i + 1) % pts.length]; return { a: [p[0], p[1]], b: [q[0], q[1]], k: p[2], g: p[3] ?? 0 }; });

/** the great ring in section: two armoured shells, and between them the recessed gallery with the windows. Third number: material of the edge that starts there */
const RING: [number, number, number, number?][] = [
  [WALL, -58, M.GALLERY, 0], [WALL, 58, M.FRAME, 1], [RIM - 12, 58, M.LAMP], [RIM - 11.4, 59, M.FRAME, 0.5], [RIM, 64, M.BRASS], [RIM + 1.5, 67, M.BRASS], [RIM, 70, M.SHELL], [RIM, 112, M.SHELL], [RIM - 6, 120, M.SHELL], [RIM - 46, 166, M.BRASS], [RIM - 50, 169, M.SHELL], [RIM - 150, 188, M.SHELL], [RIM - 214, 160, M.SHELL], [RIM - 240, 110, M.FIN], [RIM - 240, -110, M.SHELL],
  [RIM - 214, -160, M.SHELL], [RIM - 150, -188, M.SHELL], [RIM - 50, -169, M.BRASS], [RIM - 46, -166, M.SHELL], [RIM - 6, -120, M.SHELL], [RIM, -112, M.SHELL], [RIM, -70, M.BRASS], [RIM + 1.5, -67, M.BRASS], [RIM, -64, M.FRAME, 0.5], [RIM - 11.4, -59, M.LAMP], [RIM - 12, -58, M.FRAME, 1],
];
const grow = (p: P2, d: number): P2 => { const x = p[0] - (RIM - 120), y = p[1], l = Math.hypot(x, y); return [p[0] + x / l * d, p[1] + y / l * d]; };
/** a band round the section, `d` proud of it, from angle t0 to t1 */
function band(m: Mesher, t0: number, t1: number, d: number, k: number, whole: boolean) {
  const pts: P2[] = [[RIM, 70], [RIM, 112], [RIM - 6, 120], [RIM - 48, 168], [RIM - 150, 188], [RIM - 214, 160], [RIM - 240, 110], [RIM - 240, -110], [RIM - 214, -160], [RIM - 150, -188], [RIM - 48, -168], [RIM - 6, -120], [RIM, -112], [RIM, -70]];
  const o = pts.map((p) => grow(p, d)), n = whole ? pts.length : pts.length - 1; let v = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % pts.length, len = Math.hypot(o[j][0] - o[i][0], o[j][1] - o[i][1]), kind = k;
    m.quad(polar(t1, ...o[i]), polar(t0, ...o[i]), polar(t0, ...o[j]), polar(t1, ...o[j]), [[t1 * RIM, v], [t0 * RIM, v], [t0 * RIM, v + len], [t1 * RIM, v + len]], kind);
    const inner = (q: P2, e: number) => grow(q, -e); const deep = whole && j === 0 ? 20 : 3;
    for (const [t, s] of [[t0, -1], [t1, 1]] as const) { const a = polar(t, ...inner(pts[i], deep)), b = polar(t, ...o[i]), c = polar(t, ...o[j]), e = polar(t, ...inner(pts[j], deep)), S: P2[] = [[0, v], [d, v], [d, v + len], [0, v + len]]; if (s > 0) m.quad(a, e, c, b, [S[0], S[3], S[2], S[1]], M.FRAME); else m.quad(a, b, c, e, S, M.FRAME); }
    v += len;
  }
}

function random(seed: number) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }

/** everything that does not move, without the weight. `fine` angles (from, to) get the small parts the camera comes close to */
export function buildStation(fine: [number, number]): BufferGeometry {
  const m = new Mesher(), rnd = random(7), T = 2 * PI, near = (t: number, pad = 0) => t > fine[0] - pad && t < fine[1] + pad;
  sweep(m, loop(RING), 0, T, 576);

  // collars: 48 heavy ones that also close the gallery, with a brass line on each shoulder; slim ribs between them
  const C = T / 48;
  for (let i = 0; i < 48; i++) {
    const t = i * C, w = 8 / RIM; band(m, t - w, t + w, 7, M.SHELL, true); band(m, t - w * 1.28, t - w * 1.0, 4, M.BRASS, false); band(m, t + w * 1.0, t + w * 1.28, 4, M.BRASS, false);
    // a lamp line down the face of the collar
    const R = out(t), A = along(t); m.box(polar(t, RIM + 7.2, 0), R.clone().multiplyScalar(0.5), UP.clone().multiplyScalar(46), A.clone().multiplyScalar(-0.28), i % 2 ? M.LAMP : M.FRAME);
    for (const e of [-1, 1]) m.box(polar(t, RIM - 13, 0).addScaledVector(A, e * 9.5), R.clone().multiplyScalar(20), UP.clone().multiplyScalar(62), A.clone().multiplyScalar(-2.4), M.FRAME, 0.75);
    for (let j = 1; j < 6; j++) band(m, t + C * j / 6 - 1.6 / RIM, t + C * j / 6 + 1.6 / RIM, 2.2, M.FRAME, false);
  }
  // the gallery: every third sector holds six great windows, six-sided, in thin brass; between them slim piers
  const hexagon = (t: number, w: number, h: number, cut: number, lift: number, thick: number, deep: number, k: number, g: number) => {
    const R = out(t), A = along(t), at = polar(t, WALL + lift, -2), P: P2[] = [[w, h - cut], [w - cut, h], [cut - w, h], [-w, h - cut], [-w, cut - h], [cut - w, -h], [w - cut, -h], [w, cut - h]], v = P.map(([x, y]) => at.clone().addScaledVector(A, x).addScaledVector(UP, y));
    v.forEach((a, i) => { const b = v[(i + 1) % 8], d = b.clone().sub(a), l = d.length() / 2; d.normalize(); m.box(a.clone().add(b).multiplyScalar(0.5), d.clone().multiplyScalar(l + thick * 0.4), R.clone().multiplyScalar(deep), new Vector3().crossVectors(d, R).multiplyScalar(thick), k, g); });
  };
  for (let i = 0; i < 288; i++) {
    const t = i * HALL, R = out(t), A = along(t), V = (v: Vector3, k: number) => v.clone().multiplyScalar(k), great = Math.floor(i / 6) % 3 === 2, c = t + HALL / 2, r = out(c), a = along(c), goal = Math.abs(c - GOAL.angle) < 1e-4;
    if (i % 6) { m.box(polar(t, WALL + 4, 0), V(R, great ? 7 : 3), V(UP, 58), V(A, great ? 0.6 : 0.4), M.FRAME, 1); if (great) m.box(polar(t, WALL + 11.2, 0), V(R, 0.2), V(UP, 58), V(A, 0.16), M.BRASS, 0.6); }
    if (!great) { if (near(t, 0.1)) for (let y = -48; y <= 48; y += 16) m.box(polar(c, WALL + 0.9, y), V(r, 0.9), V(UP, 0.22), V(a, 25.4), y % 48 ? M.FRAME : M.BRASS, 0.6); continue; }
    hexagon(c, 23.2, 38.2, 13.2, 0.8, 0.22, 0.7, M.BRASS, 0.7); if (!near(t, 0.12) || goal) { if (goal) { hexagon(c, 24.4, 39.6, 13.8, 1.6, 0.22, 0.25, M.LAMP, 0); hexagon(c, 25.0, 40.4, 14.1, 1.6, 0.16, 1.4, M.BRASS, 1); } continue; } // the goal is open, see arrival.lock.ts
    for (const f of [-7.7, 7.7]) m.box(polar(c, WALL + 0.5, -2).addScaledVector(a, f), V(r, 0.45), V(UP, 38), V(a, 0.11), M.BRASS, 0.3);
    for (const y of [-14, 14]) m.box(polar(c, WALL + 0.4, y - 2), V(r, 0.35), V(UP, 0.10), V(a, 23), M.BRASS, 0.3);
  }
  // hatches, radiators, housings on the shells: sparse all round, dense where we pass
  const plate = (t: number, lower: boolean, f: number, w: number, h: number, d: number, k: number) => {
    const s = lower ? -1 : 1, a: P2 = [RIM - 8, 122 * s], b: P2 = [RIM - 44, 164 * s], onFace = f < 0, p: P2 = onFace ? [RIM, (72 + 38 * -f) * s] : [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    const R = out(t), A = along(t), nn = onFace ? R.clone() : new Vector3().addScaledVector(R, 0.744).addScaledVector(UP, 0.668 * s), up = new Vector3().crossVectors(nn, A).multiplyScalar(-1); // tangent of the slope
    m.box(polar(t, p[0], p[1]).addScaledVector(nn, d * 0.5), nn.clone().multiplyScalar(d), up.multiplyScalar(h), new Vector3().crossVectors(nn, up).normalize().multiplyScalar(w), k, 0, rnd() * 400, 2);
  };
  for (let i = 0; i < 2600; i++) { const t = rnd() * T, f = (t / C) % 1; if (f < 0.06 || f > 0.94) continue; const k = rnd(); plate(t, rnd() < 0.5, rnd() < 0.35 ? -(0.15 + 0.7 * rnd()) : 0.12 + 0.76 * rnd(), 3 + 9 * rnd() * rnd(), 1 + 4 * rnd(), 0.6 + 1.6 * rnd(), k < 0.22 ? M.FIN : k < 0.27 ? M.BRASS : M.FRAME); }
  if (fine[1] > fine[0]) for (let i = 0; i < 2600; i++) { const t = fine[0] + (fine[1] - fine[0]) * rnd(), f = (t / C) % 1; if (f < 0.05 || f > 0.95) continue; const k = rnd(), z = rnd() * rnd(); plate(t, rnd() < 0.62, rnd() < 0.5 ? -(0.05 + 0.9 * rnd()) : 0.05 + 0.9 * rnd(), 0.5 + 6 * z, 0.3 + 1.6 * rnd() * rnd(), 0.25 + 0.9 * rnd(), k < 0.12 ? M.FIN : k < 0.2 ? M.BRASS : M.FRAME); }

  // six spokes: hexagonal, tapering, with a tram line of light on each flank
  for (let i = 0; i < 6; i++) {
    const t = (i + 0.5) * T / 6 + 0.13, R = out(t), A = along(t), r0 = 380, r1 = RIM - 236, seg = 26, shape = (r: number) => { const q = (r - r0) / (r1 - r0), w = 62 - 22 * sin(PI * q), h = 46 - 14 * sin(PI * q); return [[w, 0], [w * 0.55, h], [-w * 0.55, h], [-w, 0], [-w * 0.55, -h], [w * 0.55, -h]].map(([a, y]) => polar(t, r, y).addScaledVector(A, a)); };
    for (let j = 0; j < seg; j++) {
      const a = r0 + (r1 - r0) * j / seg, b = r0 + (r1 - r0) * (j + 1) / seg, P = shape(a), Q = shape(b); for (let k = 0; k < 6; k++) { const l = (k + 1) % 6; m.quad(P[k], P[l], Q[l], Q[k], [[a, k * 70], [a, k * 70 + 60], [b, k * 70 + 60], [b, k * 70]], k === 1 || k === 4 ? M.SHELL : M.CITY); }
      const c = polar(t, a, 0), s = 66 - 22 * sin(PI * j / seg); m.box(c, R.clone().multiplyScalar(3.4), UP.clone().multiplyScalar(s * 0.82), A.clone().multiplyScalar(-s * 0.72), M.FRAME); m.box(c, R.clone().multiplyScalar(3), UP.clone().multiplyScalar(s * 0.3), A.clone().multiplyScalar(-s * 1.06), M.BRASS);
    }
  }
  // a slim inner ring that ties the spokes, and the halo above: radiators round a second ring, carried by struts
  const tube = (r: number, y: number, w: number, h: number, k: number): [number, number, number, number?][] => [[r + w, y - h * 0.5, k], [r + w, y - 2, M.LAMP], [r + w, y + 2, k], [r + w, y + h * 0.5, M.SHELL], [r + w * 0.5, y + h, M.SHELL], [r - w * 0.5, y + h, M.SHELL], [r - w, y + h * 0.5, k], [r - w, y - h * 0.5, M.SHELL], [r - w * 0.5, y - h, M.SHELL], [r + w * 0.5, y - h, M.SHELL]];
  sweep(m, loop(tube(1330, 0, 34, 40, M.CITY)), 0, T, 288); sweep(m, loop(tube(960, 700, 26, 30, M.CITY)), 0, T, 240);
  for (let i = 0; i < 96; i++) {
    const t = i * T / 96, R = out(t), A = along(t), tilt = 0.20, D = R.clone().multiplyScalar(cos(tilt)).addScaledVector(UP, sin(tilt)), N = new Vector3().crossVectors(A, D).normalize(), L = i % 4 ? 250 : 330;
    m.box(polar(t, 990, 706).addScaledVector(D, L), D.clone().multiplyScalar(L), N.clone().multiplyScalar(1.6), A.clone().multiplyScalar(-(i % 4 ? 21 : 6)), i % 4 ? M.FIN : M.FRAME, 0, i * 31);
    if (i % 4 === 0) m.box(polar(t, 990, 706).addScaledVector(D, L * 2), D.clone().multiplyScalar(5), N.clone().multiplyScalar(5), A.clone().multiplyScalar(-9), M.BRASS);
  }
  for (let i = 0; i < 12; i++) { const t = (i + 0.5) * T / 12 + 0.13, a = polar(t, 250, 420), b = polar(t, 940, 694), d = b.clone().sub(a), c = a.clone().add(b).multiplyScalar(0.5), A = along(t); m.box(c, d.clone().multiplyScalar(0.5), new Vector3().crossVectors(A, d).normalize().multiplyScalar(9), A.clone().multiplyScalar(-7), M.FRAME); }

  // mast and hub
  const axis: [number, number, number, number?][] = [
    [0.5, -1150, M.FRAME], [72, -1150, M.LAMP], [72, -1144, M.SHELL], [72, -700, M.BRASS], [96, -690, M.SHELL], [110, -560, M.CITY], [230, -420, M.SHELL], [330, -350, M.BRASS], [338, -344, M.CITY], [430, -200, M.SHELL], [440, -80, M.LAMP], [440, -74, M.CITY], [440, 74, M.LAMP], [440, 80, M.SHELL], [430, 200, M.CITY], [330, 344, M.BRASS], [322, 350, M.SHELL], [240, 400, M.CITY],
    [240, 560, M.BRASS], [234, 566, M.SHELL], [130, 640, M.CITY], [104, 900, M.BRASS], [100, 906, M.SHELL], [58, 960, M.SHELL], [44, 1500, M.LAMP], [44, 1506, M.SHELL], [20, 1540, M.FRAME], [9, 2050, M.BRASS], [0.5, 2110, M.BRASS],
  ];
  sweep(m, loop(axis, false), 0, T, 192, 330);
  // flanges round the shaft
  for (const [r, y, h, k] of [[86, -900, 6, M.BRASS], [86, -1000, 6, M.BRASS], [62, 1100, 5, M.BRASS], [58, 1250, 5, M.BRASS], [54, 1400, 5, M.BRASS]] as const) sweep(m, loop([[r, y - h, k], [r, y + h, M.FRAME], [r - 30, y + h, M.FRAME], [r - 30, y - h, M.FRAME]]), 0, T, 64, 330);
  for (let i = 0; i < 24; i++) { const t = i * T / 24, R = out(t), A = along(t); m.box(polar(t, 440, 0), R.clone().multiplyScalar(14), UP.clone().multiplyScalar(190), A.clone().multiplyScalar(-7), M.FRAME); m.box(polar(t, 455, 0), R.clone().multiplyScalar(1.5), UP.clone().multiplyScalar(170), A.clone().multiplyScalar(-1.6), M.BRASS); }

  // piers for ships, away from the stretch we fly along
  for (const deg of DOCKS) {
    const t = deg * PI / 180, R = out(t), A = along(t); m.box(polar(t, RIM + 90, -132), R.clone().multiplyScalar(130), UP.clone().multiplyScalar(9), A.clone().multiplyScalar(-14), M.CITY); m.box(polar(t, RIM + 224, -132), R.clone().multiplyScalar(6), UP.clone().multiplyScalar(26), A.clone().multiplyScalar(-34), M.FRAME);
    for (const e of [-1, 1]) m.box(polar(t, RIM + 100, -120).addScaledVector(A, e * 15), R.clone().multiplyScalar(118), UP.clone().multiplyScalar(1), A.clone().multiplyScalar(-1), M.LAMP);
  }
  return m.build();
}
/** the weight at the lower end, turned like a plumb bob, hanging where it always hung */
export function buildWeight(): BufferGeometry {
  const m = new Mesher(), T = 2 * PI, rnd = random(3), axis: [number, number, number, number?][] = [
    [0.5, -3160, M.BRASS], [16, -3080, M.BRASS], [40, -2960, M.SHELL], [150, -2560, M.BRASS], [153, -2548, M.SHELL], [262, -2150, M.LAMP], [263, -2144, M.CITY], [300, -1985, M.BRASS], [303, -1975, M.SHELL], [300, -1900, M.CITY], [272, -1800, M.BRASS], [262, -1794, M.SHELL], [150, -1730, M.SHELL], [150, -1640, M.BRASS], [146, -1634, M.SHELL], [72, -1600, M.SHELL], [72, -1172, M.BRASS], [60, -1165, M.FRAME], [0.5, -1165, M.FRAME],
  ];
  sweep(m, loop(axis, false), 0, T, 192, 330); for (const y of [-1300, -1400, -1500]) sweep(m, loop([[86, y - 6, M.BRASS], [86, y + 6, M.FRAME], [56, y + 6, M.FRAME], [56, y - 6, M.FRAME]]), 0, T, 96, 330);
  // ribs down the cone, thinning towards the tip, and housings between them
  const cone = (y: number) => y < -2960 ? 40 : y < -2560 ? 40 + (y + 2960) * 0.275 : 153 + (y + 2548) * 0.2739;
  for (let i = 0; i < 32; i++) {
    const t = i * T / 32, R = out(t), A = along(t), low = i % 4 ? i % 2 ? -2300 : -2540 : -2950, n = 6;
    for (let j = 0; j < n; j++) { const y0 = low + (-2160 - low) * j / n, y1 = low + (-2160 - low) * (j + 1) / n, a = polar(t, cone(y0), y0), b = polar(t, cone(y1), y1), d = b.clone().sub(a).multiplyScalar(0.5); m.box(a.add(b).multiplyScalar(0.5), d, new Vector3().crossVectors(A, d).normalize().multiplyScalar(i % 4 ? 2.4 : 4.5), A.clone().multiplyScalar(i % 4 ? 1.2 : 2.2), i % 4 ? M.FRAME : M.BRASS); }
    m.box(polar(t, 302, -1937), R.clone().multiplyScalar(5), UP.clone().multiplyScalar(34), A.clone().multiplyScalar(3), M.FRAME);
  }
  for (let i = 0; i < 900; i++) { const t = rnd() * T, y = -2900 + 740 * Math.sqrt(rnd()), r = cone(y), R = out(t), A = along(t), d = new Vector3().addScaledVector(R, 0.2645).addScaledVector(UP, 0.9644), k = rnd(), z = 0.35 + 0.65 * r / 260; m.box(polar(t, r, y), d.multiplyScalar((2 + 9 * rnd() * rnd()) * z), new Vector3().crossVectors(A, d).normalize().multiplyScalar(0.8 + 1.6 * rnd()), A.clone().multiplyScalar((1 + 4 * rnd()) * z), k < 0.15 ? M.FIN : k < 0.24 ? M.BRASS : M.FRAME, 0, rnd() * 300); }
  for (const [r, y] of [[70, -2870], [97, -2770], [124, -2670], [181, -2446], [209, -2345], [236, -2245]]) sweep(m, loop([[r + 3, y - 2.2, M.BRASS], [r + 4, y + 2.2, M.BRASS], [r - 6, y + 3, M.BRASS], [r - 6, y - 3, M.BRASS]]), 0, T, 128, 330);
  return m.build();
}
export const DOCKS = [38, 58, 72, 128, 146, 165, 190, 215, 250, 300, 335];

/** a ship of the Institute, length 2, nose to +x: a long black hull, brass collar, two outriggers, a cold drive */
export function buildShip(): BufferGeometry {
  const m = new Mesher(), S = 60, ring = (x: number, w: number, h: number) => { const q: Vector3[] = []; for (const [a, b] of [[1, -0.35], [1, 0.35], [0.45, 1], [-0.45, 1], [-1, 0.35], [-1, -0.35], [-0.45, -1], [0.45, -1]]) q.push(new Vector3(x, b * h, a * w)); return q; };
  const cut: [number, number, number, number][] = [[1, 0.012, 0.010, M.SHELL], [0.72, 0.062, 0.040, M.SHELL], [0.30, 0.105, 0.070, M.BRASS], [0.27, 0.108, 0.073, M.CITY], [-0.20, 0.112, 0.082, M.BRASS], [-0.23, 0.110, 0.080, M.SHELL], [-0.62, 0.085, 0.066, M.FRAME], [-0.80, 0.10, 0.075, M.FRAME], [-0.84, 0.10, 0.075, M.ENGINE], [-0.841, 0.001, 0.001, 0]];
  for (let i = 0; i < cut.length - 1; i++) { const [x, w, h, k] = cut[i], [X, W, H] = cut[i + 1], a = ring(x, w, h), b = ring(X, W, H); for (let j = 0; j < 8; j++) { const l = (j + 1) % 8; m.quad(b[j], a[j], a[l], b[l], [[X * S, j * 8], [x * S, j * 8], [x * S, j * 8 + 7], [X * S, j * 8 + 7]], k); } }
  const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), v = (a: Vector3, k: number) => a.clone().multiplyScalar(k);
  for (const e of [-1, 1]) { m.box(new Vector3(-0.42, 0, e * 0.24), v(X, 0.30), v(Y, 0.026), v(Z, 0.030), M.FRAME); m.box(new Vector3(-0.735, 0, e * 0.24), v(X, 0.015), v(Y, 0.02), v(Z, 0.022), M.ENGINE); m.box(new Vector3(-0.45, 0, e * 0.16), v(X, 0.09), v(Y, 0.008), v(Z, 0.08), M.FRAME); }
  m.box(new Vector3(-0.05, 0.10, 0), v(X, 0.14), v(Y, 0.02), v(Z, 0.03), M.CITY); return m.build();
}
