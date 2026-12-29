// The lock the opening flight ends in: a hall behind the goal window whose far wall is a garden. Behind the rift ring at its mouth down points
// into the house, so that wall is the floor we land on. Built in code, in the hall's own metres: x along the ring, y up, z into the station.
import { Matrix4, Vector3, type BufferGeometry } from 'three';
import { GOAL, Mesher, polar, WALL } from './arrival.mesh';

/** half width, half height, depth of the hall; the garden lies at z = D */
export const LOCK = { A: 25, H: 40, D: 46 } as const;
const K = { WALL: 0, FLOOR: 1, BRASS: 2, GLOW: 3, LEAF: 4, SEAT: 5, DARK: 6, MINT: 7, CORAL: 8, DOOR: 9, BARK: 10 } as const;
const V = (x: number, y: number, z: number) => new Vector3(x, y, z), { sin, cos, PI } = Math;
/** lamp posts and trees: x, y */
const LAMPS: [number, number][] = [[-8, -30], [8, -17], [-8, -3], [8, 11], [-8, 25]], TREES: [number, number, number][] = [[14, -27, 7], [-15, -17, 8], [15, -4, 8.5], [-15, 9, 7.5], [15, 22, 8], [-15.5, 32, 6.5], [-14, -33, 6]];
const f1 = (x: number) => x.toFixed(2);

/** turns the hall's metres into the station's */
export const lockFrame = () => { const t = GOAL.angle, R = V(cos(t), 0, sin(t)); return new Matrix4().makeBasis(V(-sin(t), 0, cos(t)), V(0, 1, 0), R.clone().negate()).setPosition(polar(t, WALL, GOAL.y)); };

export function buildLock(): BufferGeometry {
  const m = new Mesher(), { A, H, D } = LOCK; let seed = 5; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, k: number) => m.box(V((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), V((x1 - x0) / 2, 0, 0), V(0, (y1 - y0) / 2, 0), V(0, 0, (z1 - z0) / 2), k);
  const quad = (a: Vector3, b: Vector3, c: Vector3, d: Vector3, k: number, n?: Vector3) => m.quad(a, b, c, d, [[0, 0], [1, 0], [1, 1], [0, 1]], k, 0, n && [n, n, n, n]);
  // the box itself, seen from inside
  quad(V(-A, -H, D), V(A, -H, D), V(A, H, D), V(-A, H, D), K.FLOOR, V(0, 0, -1));
  for (const s of [-1, 1]) { quad(V(s * A, -H, 0.4), V(s * A, H, 0.4), V(s * A, H, D), V(s * A, -H, D), K.WALL, V(-s, 0, 0)); quad(V(-A, s * H, 0.4), V(A, s * H, 0.4), V(A, s * H, D), V(-A, s * H, D), K.WALL, V(0, -s, 0)); }
  // rift ring: mint towards space, coral towards the garden, in a housing of brass
  const ring = (r: number, z: number, w: number, k: number, n = 96) => { for (let i = 0; i < n; i++) { const t = (i + 0.5) * 2 * PI / n, R = V(cos(t), sin(t), 0), T = V(-sin(t), cos(t), 0); m.box(R.clone().multiplyScalar(r).setZ(z), R.clone().multiplyScalar(w), T.clone().multiplyScalar(r * PI / n * 1.02), V(0, 0, w), k); } };
  ring(20.4, -1.5, 0.42, K.MINT); ring(21.4, -0.4, 0.7, K.BRASS); ring(20.4, 1.3, 0.42, K.CORAL);
  for (let i = 0; i < 12; i++) { const t = (i + 0.5) * PI / 6, R = V(cos(t), sin(t), 0), T = V(-sin(t), cos(t), 0); m.box(R.clone().multiplyScalar(22.4).setZ(-0.3), R.clone().multiplyScalar(1.3), T.clone().multiplyScalar(2), V(0, 0, 1.7), K.DARK); m.box(R.clone().multiplyScalar(22.4).setZ(-2.1), R.clone().multiplyScalar(0.9), T.clone().multiplyScalar(0.2), V(0, 0, 0.12), K.GLOW); }
  // door of the lift at the end of the path, with light behind it
  quad(V(-4.6, H - 0.3, D), V(4.6, H - 0.3, D), V(4.6, H - 0.3, D - 12), V(-4.6, H - 0.3, D - 12), K.DOOR, V(0, -1, 0));
  for (const s of [-1, 1]) { box(s * 5.2 - 0.6, s * 5.2 + 0.6, H - 2, H, D - 13, D, K.BRASS); box(s * 7.4 - 0.2, s * 7.4 + 0.2, H - 0.5, H, D - 17, D, K.GLOW); } box(-5.8, 5.8, H - 2, H, D - 13.4, D - 12, K.BRASS);
  // the way there, planters, trees, benches, lamps
  for (const s of [-1, 1]) box(s * 4.6 - 0.12, s * 4.6 + 0.12, -H, H, D - 0.12, D, K.BRASS);
  const prism = (x: number, y: number, r: number, z0: number, z1: number, k: number, top: number, n = 6) => { for (let i = 0; i < n; i++) { const a = i * 2 * PI / n, b = (i + 1) * 2 * PI / n, P = (t: number, z: number) => V(x + r * cos(t), y + r * sin(t), z), c = (a + b) / 2; quad(P(a, z1), P(b, z1), P(b, z0), P(a, z0), k, V(cos(c), sin(c), 0)); quad(V(x, y, z0), P(a, z0), P((a + b) / 2, z0), P(b, z0), top, V(0, 0, -1)); } };
  for (const [x, y, h] of TREES) {
    prism(x, y, 3.4, D - 1.3, D, K.DARK, K.DARK); prism(x, y, 3.6, D - 1.5, D - 1.25, K.BRASS, K.BARK); box(x - 0.22, x + 0.22, y - 0.22, y + 0.22, D - h, D - 1.4, K.BARK);
    for (let i = 0; i < 950; i++) { // leaves in three or four clouds round the stem
      const c = i % 4, cx = x + 1.7 * cos(c * 2.1 + x), cy = y + 1.7 * sin(c * 2.1 + x), cz = D - h * (0.72 + 0.11 * c), R = 2.3 - 0.25 * c, u = rnd() * 2 * PI, w = rnd() * 2 - 1, q = Math.sqrt(1 - w * w), n = V(q * cos(u), q * sin(u), w), p = V(cx, cy, cz).addScaledVector(n, R * (0.75 + 0.3 * rnd())), s = 0.18 + 0.26 * rnd(), e = V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(n).normalize(), g = V(0, 0, 0).crossVectors(n, e).addScaledVector(n, 0.5 * (rnd() - 0.5));
      quad(p.clone().addScaledVector(e, -s), p.clone().addScaledVector(g, -s * 0.45), p.clone().addScaledVector(e, s), p.clone().addScaledVector(g, s * 0.45), K.LEAF, n); }
    for (let i = 0; i < 60; i++) { const u = rnd() * 2 * PI, r = 2.9 * Math.sqrt(rnd()), p = V(x + r * cos(u), y + r * sin(u), D - 1.55), e = V(cos(u * 3), sin(u * 3), 0).multiplyScalar(0.2), up = V(0.5 * (rnd() - 0.5), 0.5 * (rnd() - 0.5), -0.6 - 0.8 * rnd()); quad(p.clone().sub(e), p.clone().add(e), p.clone().add(up).addScaledVector(e, 0.1), p.clone().add(up).addScaledVector(e, -0.1), K.LEAF, V(cos(u), sin(u), -0.6).normalize()); }
  }
  for (const [x, y] of [[8.4, -28], [-8.4, -11], [8.4, 3], [-8.4, 17]]) { box(x - 0.8, x + 0.8, y - 3.2, y + 3.2, D - 1.15, D - 0.9, K.SEAT); box(x + Math.sign(x) * 0.75 - 0.1, x + Math.sign(x) * 0.75 + 0.1, y - 3.2, y + 3.2, D - 2.2, D - 1.1, K.SEAT); for (const e of [-2.6, 2.6]) box(x - 0.7, x + 0.7, y + e - 0.12, y + e + 0.12, D - 0.9, D, K.BRASS); }
  for (const [x, y] of LAMPS) { box(x - 0.1, x + 0.1, y - 0.1, y + 0.1, D - 6, D, K.BRASS); prism(x, y, 0.55, D - 6.9, D - 6, K.GLOW, K.GLOW); prism(x, y, 0.75, D - 7.05, D - 6.9, K.BRASS, K.BRASS); prism(x, y, 0.5, D - 0.4, D, K.BRASS, K.BRASS); }
  // a plumb line from the edge of the window: it hangs straight at the garden
  box(-17.05, -16.95, 3.95, 4.05, 0.4, 27, K.BRASS); prism(-17, 4, 0.9, 27, 28.2, K.BRASS, K.BRASS, 10); for (let i = 0; i < 10; i++) { const a = i * PI / 5, b = (i + 1) * PI / 5; quad(V(-17 + 0.9 * cos(a), 4 + 0.9 * sin(a), 28.2), V(-17 + 0.9 * cos(b), 4 + 0.9 * sin(b), 28.2), V(-17, 4, 32), V(-17, 4, 32), K.BRASS, V(cos((a + b) / 2), sin((a + b) / 2), 0.25).normalize()); }
  return m.build();
}

export const LOCK_VERT = /* glsl */`attribute vec4 aSurf; varying vec3 vL, vN; varying float vK; void main() { vL = position; vN = normal; vK = aSurf.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
export const LOCK_FRAG = /* glsl */`
  varying vec3 vL, vN; varying float vK; uniform vec3 uFrom; uniform float uTime;
  const float A = ${f1(LOCK.A)}, H = ${f1(LOCK.H)}, D = ${f1(LOCK.D)};
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float line(float d, float w, float px) { return clamp((w - d) / px + 0.5, 0.0, 1.0) * min(1.0, 2.0 * w / px); }
  vec2 lamp(int i) { ${LAMPS.map(([x, y], i) => `if (i == ${i}) return vec2(${f1(x)}, ${f1(y)});`).join(' ')} return vec2(0.0); }
  vec3 tree(int i) { ${TREES.map(([x, y, h], i) => `if (i == ${i}) return vec3(${f1(x)}, ${f1(y)}, ${f1(h)});`).join(' ')} return vec3(0.0); }
  /** upright bands of light on the long walls, and a line along the foot of every wall */
  float strips(vec3 p, bool side, float px) { float u = side ? p.y : p.x, s = side ? line(abs(abs(fract(u / 16.0) - 0.5) * 16.0 - 0.9), 0.26, px) * step(5.0, p.z) * step(p.z, D - 4.0) : 0.0; return s + line(abs(p.z - D + 1.1), 0.12, px); }
  vec3 lightAt(vec3 p, vec3 n, bool leaf) {
    vec3 c = vec3(0.105, 0.115, 0.14) * (0.65 - 0.35 * n.z) + vec3(0.30, 0.26, 0.21) * (max(n.x, 0.0) + max(-n.x, 0.0)) * 0.25; vec3 WARM = vec3(1.0, 0.72, 0.44);
    for (int i = 0; i < ${LAMPS.length}; i++) { vec3 l = vec3(lamp(i), D - 6.4) - p; float d2 = dot(l, l), k = dot(n, l) / sqrt(d2); c += WARM * 13.0 * (leaf ? 0.45 + 0.55 * abs(k) : max(k, 0.0)) / (d2 + 3.0); }
    { vec3 l = vec3(0.0, H - 0.5, D - 6.0) - p; float d2 = dot(l, l); c += vec3(1.0, 0.92, 0.80) * 90.0 * max(dot(n, l) / sqrt(d2), leaf ? 0.3 : 0.0) * clamp(l.y / sqrt(d2), 0.0, 1.0) / (d2 + 20.0); }
    { float r = max(length(p.xy), 0.01); vec3 l = vec3(p.xy / r * 20.4, 1.3) - p; float d2 = dot(l, l); c += vec3(1.0, 0.16, 0.36) * 16.0 * max(dot(n, l) / sqrt(d2), 0.0) / (d2 + 6.0); }
    float up = clamp(-n.z, 0.0, 1.0); c += vec3(0.42, 0.40, 0.38) * up * (0.30 + 0.35 * smoothstep(D, 0.0, p.z)); return c;
  }
  vec3 hall(vec3 p, vec3 n, float px, out vec3 glow) { // the walls, also what the floor mirrors
    bool side = abs(n.x) > 0.5; vec2 q = side ? p.yz : p.xz; vec2 g = q / vec2(8.0, 5.0); g.x += 0.5 * mod(floor(g.y), 2.0); float id = hash(floor(g) + (side ? sign(p.x) * 9.0 : 40.0)); vec2 f = (0.5 - abs(fract(g) - 0.5)) * vec2(8.0, 5.0); float seam = max(line(f.x, 0.06, px), line(f.y, 0.06, px));
    glow = vec3(1.0, 0.90, 0.76) * strips(p, side, px) * 3.2; vec3 c = mix(vec3(0.075, 0.078, 0.088) * (0.75 + 0.5 * id), vec3(0.50, 0.33, 0.14), seam * step(0.45, hash(floor(g) + 7.0))); return c * (1.0 - 0.6 * seam * step(hash(floor(g) + 7.0), 0.45)); }
  void main() {
    int k = int(vK + 0.5); vec3 n = normalize(vN), e = normalize(vL - uFrom); if (dot(n, e) > 0.0 && k != 4) n = -n; float px = max(length(fwidth(vL)) * 0.7, 1e-3); vec3 c, glow = vec3(0.0);
    if (k == 3) c = vec3(1.0, 0.86, 0.66) * 4.5; else if (k == 7) c = vec3(0.03, 0.95, 0.55) * 1.9; else if (k == 8) c = vec3(1.0, 0.07, 0.27) * 1.9;
    else if (k == 9) c = vec3(1.0, 0.93, 0.82) * (2.4 + 1.2 * smoothstep(5.0, 0.0, abs(vL.x)));
    else if (k == 4) { float r = hash(floor(vL.xy * 2.3) + floor(vL.z * 2.0)); vec3 leaf = mix(vec3(0.035, 0.115, 0.030), vec3(0.13, 0.25, 0.055), r); c = leaf * lightAt(vL, n, true) * 2.6; }
    else {
      vec3 base = k == 2 ? vec3(0.80, 0.52, 0.21) : k == 5 ? vec3(0.42, 0.030, 0.030) : k == 6 ? vec3(0.05, 0.052, 0.06) : vec3(0.09, 0.065, 0.045); float mirror = k == 2 ? 0.55 : 0.05;
      if (k == 0) base = hall(vL, n, px, glow);
      if (k == 1) { // polished graphite with a path to the door
        vec2 g = vL.xy / 5.0, f = (0.5 - abs(fract(g) - 0.5)) * 5.0; float id = hash(floor(g)), seam = max(line(f.x, 0.035, px), line(f.y, 0.035, px)), path = clamp((4.6 - abs(vL.x)) / px + 0.5, 0.0, 1.0); base = vec3(0.055, 0.057, 0.064) * (0.8 + 0.4 * id); base = mix(base, vec3(0.42, 0.40, 0.37) * (0.9 + 0.2 * hash(floor(vL.xy / vec2(3.07, 2.5)))), path); base *= 1.0 - 0.6 * seam;
        float r = length(vL.xy - vec2(0.0, -8.0)), in1 = max(line(abs(r - 8.4), 0.16, px), line(abs(r - 9.3), 0.07, px)) + line(abs(fract(vL.y / 10.0) - 0.5) * 10.0, 0.07, px) * path; base = mix(base, vec3(0.80, 0.52, 0.21), min(in1, 1.0)); mirror = 0.10 + 0.55 * pow(1.0 - abs(dot(n, e)), 4.0);
        for (int i = 0; i < ${TREES.length}; i++) { float s = length(vL.xy - tree(i).xy); base *= 1.0 - 0.72 * smoothstep(5.4, 3.3, s); mirror *= 1.0 - 0.6 * smoothstep(5.0, 3.4, s); }
      }
      c = base * lightAt(vL, n, false) * 1.9 + glow;
      vec3 r = reflect(e, n), w = vec3(((r.x > 0.0 ? A : -A) - vL.x) / (abs(r.x) < 1e-4 ? 1e-4 : r.x), ((r.y > 0.0 ? H : -H) - vL.y) / (abs(r.y) < 1e-4 ? 1e-4 : r.y), ((r.z > 0.0 ? D : 0.0) - vL.z) / (abs(r.z) < 1e-4 ? 1e-4 : r.z)); w = mix(w, vec3(1e4), lessThan(w, vec3(0.01))); float t = min(w.x, min(w.y, w.z)); vec3 h = vL + r * t, hn = t == w.x ? vec3(-sign(r.x), 0.0, 0.0) : vec3(0.0, -sign(r.y), 0.0), got = vec3(0.02), hg; float soft = px + t * 0.05;
      if (t < w.z) { vec3 b = hall(h, hn, soft, hg); got = b * 0.35 + hg; if (r.y > 0.0 && t == w.y) got += vec3(1.0, 0.93, 0.82) * 2.6 * smoothstep(5.4, 4.0, abs(h.x)) * smoothstep(D - 13.5, D - 11.5, h.z); } else if (r.z < 0.0) got += vec3(1.0, 0.17, 0.40) * 3.0 * line(abs(length(h.xy) - 20.4), 0.6, soft);
      c += got * mirror * (k == 0 ? 0.45 : 1.0) * (k == 2 ? vec3(1.0, 0.66, 0.28) : vec3(1.0));
    }
    gl_FragColor = vec4(c, 1.0);
  }`;
