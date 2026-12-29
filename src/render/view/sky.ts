// What lies outside the level: a soft gradient for sealed levels, and the void of act 4.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Euler, Group, InstancedBufferAttribute as InstancedAttr, InstancedMesh, LessEqualDepth, Matrix4, Mesh, Quaternion, ShaderMaterial,
  TorusGeometry, Vector3, type Scene,
} from 'three';
import type { LevelDef } from '../../level/types';
import { NOISE, shared } from './glsl';

const domeVert = /* glsl */`
  varying vec3 vDir;
  void main() {
    vec3 ray = vec3((position.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (position.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.0);
    vDir = ray * mat3(viewMatrix); gl_Position = vec4(position.xy, 1.0, 1.0);
  }`;
const domeFrag = /* glsl */`
  ${NOISE}
  uniform vec3 uTop, uBottom; uniform float uTime, uVoid; varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir); float h = d.y * 0.5 + 0.5;
    vec3 c = mix(uBottom, uTop, smoothstep(0.05, 0.95, h));
    if (uVoid > 0.5) {
      // two slow curtains of haze and a scatter of far lamps
      // folded over the horizon without a seam; the tilt keeps above and below from mirroring
      vec2 p = vec2(dot(d, vec3(0.92, 0.38, 0.1)), dot(d, vec3(-0.1, 0.45, 0.89))) * 2.3 / (1.0 + 0.5 * d.y * d.y) + vec2(d.y * 1.9, d.y * -1.3);
      float a = fbm(p + uTime * 0.006), b = fbm(p * 1.7 + a * 2.2 - uTime * 0.004);
      vec3 mint = vec3(0.028, 0.90, 0.53), coral = vec3(1.0, 0.047, 0.22);
      float band = exp(-pow((d.y - 0.18 * sin(d.x * 2.0 + 1.0)) * 2.6, 2.0));
      c += mix(vec3(0.05, 0.10, 0.30), mix(coral, mint, smoothstep(-0.7, 0.7, d.x)) * 0.32, 0.55) * pow(b, 2.6) * (0.10 + 0.55 * band);
      c *= 0.75 + 0.5 * a;
      vec3 g = d * 46.0, i = floor(g), f = fract(g) - 0.5; float r = hash1(dot(i, vec3(1.0, 57.0, 113.0)));
      c += vec3(0.75, 0.85, 1.0) * smoothstep(0.16, 0.0, length(f)) * step(0.985, r) * (0.35 + 0.35 * sin(uTime * (0.4 + r * 40.0 - 39.0) + r * 900.0));
    }
    else {
      // high thin cloud on a plane overhead, and the rest of the Institute standing in the haze: two rows of blocks, further than anybody walked
      if (d.y > 0.015) {
        vec2 p = d.xz / (d.y + 0.16); float a = fbm(p * 0.9 + uTime * 0.004), b = fbm(p * vec2(2.4, 1.7) + a * 1.6 - uTime * 0.006), k = smoothstep(0.42, 0.78, a * 0.6 + b * 0.5) * smoothstep(0.015, 0.22, d.y);
        c = mix(c * vec3(0.86, 0.94, 1.02), c * 1.32 + 0.02, k); c *= 1.0 - 0.10 * smoothstep(0.7, 0.95, b) * k;
      }
      float az = atan(d.x, d.z);
      for (int i = 0; i < 2; i++) {
        float n = i == 0 ? 41.0 : 23.0, u = az * n / 6.2831853 + float(i) * 3.3, id = floor(u), r = hash1(id * 7.31 + float(i) * 91.0), x = fract(u), top = (i == 0 ? 0.05 : 0.02) + r * r * (i == 0 ? 0.20 : 0.26), w = 0.12 + 0.2 * fract(r * 17.0);
        float in1 = smoothstep(0.0, 0.01, x - w) * smoothstep(0.0, 0.01, 1.0 - w - x) * smoothstep(0.0, 0.0015, top - d.y), in2 = smoothstep(0.0, 0.01, x - 0.44) * smoothstep(0.0, 0.01, 0.56 - x) * smoothstep(0.0, 0.0015, top * 1.18 - d.y) * step(0.5, r);
        float s = max(in1, in2), fl = 1.0 - 0.10 * smoothstep(0.42, 0.5, abs(fract(d.y * 95.0) - 0.5));
        vec3 wall = mix(c, uBottom * vec3(0.62, 0.68, 0.76), i == 0 ? 0.20 : 0.38) * fl; c = mix(c, wall, s * smoothstep(-0.32, 0.02, d.y));
      }
    }
    gl_FragColor = vec4(c, 1.0);
  }`;

const farVert = /* glsl */`
  attribute vec4 aDrift; uniform float uTime; varying vec3 vN, vW, vP, vO; varying float vD;
  void main() {
    vP = position; vO = normal; float a = uTime * aDrift.w; vec3 k = normalize(aDrift.xyz);
    vec3 lp = position; float c = cos(a), s = sin(a);
    vec4 w = instanceMatrix * vec4(lp, 1.0); vec3 o = instanceMatrix[3].xyz, q = w.xyz - o;
    q = q * c + cross(k, q) * s + k * dot(k, q) * (1.0 - c);
    vec3 n = mat3(instanceMatrix) * normal; n = n * c + cross(k, n) * s + k * dot(k, n) * (1.0 - c);
    vW = o + q + k * sin(uTime * 0.05 + aDrift.w * 900.0) * 3.0; vN = normalize(n);
    vec4 mv = viewMatrix * vec4(vW, 1.0); vD = length(mv.xyz); gl_Position = projectionMatrix * mv;
  }`;
const farFrag = /* glsl */`
  uniform vec3 uTop, uBottom, uHaze; uniform float uTime; varying vec3 vN, vW, vP, vO; varying float vD;
  void main() {
    vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
    float rim = pow(1.0 - abs(dot(n, v)), 3.0);
    vec3 key = mix(vec3(1.0, 0.30, 0.42), vec3(0.32, 1.0, 0.80), smoothstep(-0.6, 0.6, n.x)) ;
    vec3 L1 = normalize(vec3(0.5, 0.6, -0.4)), L2 = normalize(vec3(-0.7, -0.35, 0.5));
    vec3 c = uBottom * 0.5 + vec3(0.016, 0.019, 0.036) * (0.6 + 0.4 * n.y);
    c += vec3(0.30, 0.85, 0.80) * 0.085 * max(dot(n, L1), 0.0) + vec3(1.0, 0.30, 0.55) * 0.055 * max(dot(n, L2), 0.0) + key * 0.16 * rim;
    // panel joints, and here and there a lamp someone forgot to turn off
    vec3 o = vP / 0.9, g = abs(fract(o) - 0.5); float near = smoothstep(190.0, 60.0, vD);
    c *= 1.0 - 0.30 * near * smoothstep(0.46, 0.49, max(g.x * step(abs(vO.x), 0.7), max(g.y * step(abs(vO.y), 0.7), g.z * step(abs(vO.z), 0.7))));
    vec3 id = floor(o + vO * 0.01); float r = fract(sin(dot(id, vec3(12.99, 78.23, 37.7))) * 43758.5);
    c += vec3(1.0, 0.62, 0.28) * step(0.990, r) * 1.1 * near * step(max(g.x * (1.0 - abs(vO.x)), max(g.y * (1.0 - abs(vO.y)), g.z * (1.0 - abs(vO.z)))), 0.30);
    float f = 1.0 - exp(-pow(vD / 200.0, 1.5));
    gl_FragColor = vec4(mix(c, uHaze * 1.3, f), 1.0);
  }`;
const lineVert = /* glsl */`
  uniform float uTime; varying float vY, vD; varying vec2 vQ; attribute vec4 aDrift;
  void main() {
    // a hanging line as a camera-facing ribbon that never gets thinner than a pixel, with its bob at the end
    vec3 o = instanceMatrix[3].xyz, dir = instanceMatrix[1].xyz; float len = length(dir); dir /= len;
    vec3 sw = normalize(cross(dir, dir.yzx + 0.3)) * sin(uTime * (0.25 + aDrift.w) + aDrift.x * 6.0) * 0.03 * len;
    float bob = step(1.5, position.y), y = min(position.y, 1.0);
    vec3 p = o + dir * len * y + sw * y * y;
    vec4 mv = viewMatrix * vec4(p, 1.0); float d = length(mv.xyz);
    vec3 t = mat3(viewMatrix) * dir; vec2 side = normalize(vec2(-t.y, t.x) + 1e-5);
    if (bob > 0.5) { mv.xy += position.xz * vec2(1.0) * (0.55 + d * 0.004); vQ = position.xz; } else { mv.xy += side * position.x * (0.012 + d * 0.0011); vQ = vec2(9.0); }
    vY = y; vD = d; gl_Position = projectionMatrix * mv;
  }`;
const lineFrag = /* glsl */`
  varying float vY, vD; varying vec2 vQ;
  void main() {
    float f = exp(-vD / 170.0); vec3 c = vec3(0.55, 0.75, 1.0) * 0.26 * (0.2 + vY * vY) * f;
    if (vQ.x < 5.0) { float r = length(vQ); c = vec3(1.0, 0.72, 0.35) * (exp(-r * r * 14.0) * 1.6 + exp(-r * r * 3.0) * 0.10) * f * smoothstep(1.0, 0.7, r); }
    gl_FragColor = vec4(c, 0.0);
  }`;

/** seeded so every visit looks the same */
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function merge(parts: { g: BufferGeometry; m: Matrix4 }[]): BufferGeometry {
  const P: number[] = [], N: number[] = [], v = new Vector3();
  for (const { g, m } of parts) {
    const s = g.index ? g.toNonIndexed() : g, p = s.getAttribute('position'), n = s.getAttribute('normal');
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).transformDirection(m); N.push(v.x, v.y, v.z); }
    g.dispose(); if (s !== g) s.dispose();
  }
  const o = new BufferGeometry(); o.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); o.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3)); return o;
}
const box = (x: number, y: number, z: number, w: number, h: number, d: number) => ({ g: new BoxGeometry(w, h, d) as BufferGeometry, m: new Matrix4().makeTranslation(x, y, z) });

/** stairs that turn on themselves, a hall of arches, a frame cube with a tower through it */
function architecture(): BufferGeometry[] {
  const stairs: { g: BufferGeometry; m: Matrix4 }[] = [];
  for (let side = 0; side < 4; side++) {
    const r = new Matrix4().makeRotationY(side * Math.PI / 2);
    for (let i = 0; i < 9; i++) { const b = box(-8 + i * 1.8, -7 + side * 4.5 + i * 0.5 - 1.2, 9, 1.8, 2.4, 3.2); b.m.premultiply(r); stairs.push(b); }
    const c = box(9.2, -2.6 + side * 4.5 - 4, 9.2, 3.4, 12, 3.4); c.m.premultiply(r); stairs.push(c);
  }
  const hall: { g: BufferGeometry; m: Matrix4 }[] = [box(0, -7, 0, 34, 1.4, 9), box(0, 8.6, 0, 34, 1.2, 9)];
  for (let i = -2; i <= 2; i++) for (const z of [-3.6, 3.6]) {
    hall.push(box(i * 7.6, 0.6, z, 1.5, 15, 1.5));
    if (i < 2) hall.push({ g: new TorusGeometry(3.1, 0.55, 5, 14, Math.PI), m: new Matrix4().makeTranslation(i * 7.6 + 3.8, 4, z) });
  }
  const frame: { g: BufferGeometry; m: Matrix4 }[] = [];
  for (const a of [-8, 8]) for (const b of [-8, 8]) { frame.push(box(a, b, 0, 1.6, 1.6, 17.6), box(a, 0, b, 1.6, 17.6, 1.6), box(0, a, b, 17.6, 1.6, 1.6)); }
  frame.push(box(0, 6, 0, 4, 40, 4), box(0, 27, 0, 6, 2, 6), box(0, -14, 0, 6, 2, 6));
  frame.push({ g: new CylinderGeometry(1.2, 1.2, 30, 10), m: new Matrix4().makeRotationZ(Math.PI / 2) });
  return [merge(stairs), merge(hall), merge(frame)];
}

export class Sky {
  readonly group = new Group();
  private junk: { dispose(): void }[] = [];
  constructor(private scene: Scene, def: LevelDef, centre: Vector3, radius: number) {
    const t = def.theme, isVoid = t.act === 4, top = new Color(t.sky.top).multiplyScalar(t.sky.intensity), bottom = new Color(t.sky.bottom).multiplyScalar(t.sky.intensity);
    const tri = new BufferGeometry(); tri.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const u = { uTime: shared.uTime, uTop: { value: top }, uBottom: { value: bottom }, uHaze: { value: top.clone().lerp(bottom, 0.45).multiplyScalar(1.15) }, uVoid: { value: isVoid ? 1 : 0 } };
    const mk = (vertexShader: string, fragmentShader: string, o: object = {}) => { const m = new ShaderMaterial({ vertexShader, fragmentShader, toneMapped: false, ...o }); m.uniforms = u; this.junk.push(m); return m; };
    const dome = new Mesh(tri, mk(domeVert, domeFrag, { depthWrite: false, depthFunc: LessEqualDepth, side: DoubleSide }));
    dome.frustumCulled = false; dome.renderOrder = 1e6; this.group.add(dome); this.junk.push(tri);
    if (isVoid) this.buildVoid(mk, centre, radius);
    scene.add(this.group);
  }
  private buildVoid(mk: (v: string, f: string, o?: object) => ShaderMaterial, c: Vector3, R: number) {
    const rnd = rng(7), stone = mk(farVert, farFrag), m = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3(), e = new Euler();
    const spot = (near: number, far: number) => { const y = rnd() * 2 - 1, a = rnd() * Math.PI * 2, k = Math.sqrt(1 - y * y), r = R + near + (far - near) * rnd() ** 0.8; return p.set(c.x + Math.cos(a) * k * r, c.y + y * r * 0.85, c.z + Math.sin(a) * k * r); };
    const put = (g: BufferGeometry, mat: ShaderMaterial, n: number, f: (i: number) => void) => {
      const im = new InstancedMesh(g, mat, n), d = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { f(i); im.setMatrixAt(i, m); d.set([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5, (rnd() - 0.5) * 0.02], i * 4); }
      g.setAttribute('aDrift', new InstancedAttr(d, 4)); im.frustumCulled = false; im.matrixAutoUpdate = false; this.group.add(im); this.junk.push(g, im); return im;
    };
    architecture().forEach((g, k) => put(g, stone, [11, 11, 10][k], () => {
      const far = rnd(); spot(55 + far * 80, 110 + far * 240); q.setFromEuler(e.set(Math.floor(rnd() * 4) * Math.PI / 2 + (rnd() - 0.5) * 0.3, rnd() * 6.28, Math.floor(rnd() * 4) * Math.PI / 2 + (rnd() - 0.5) * 0.3));
      m.compose(p, q, s.setScalar((0.6 + rnd() * rnd() * 1.5) * (1 + far * 2.2)));
    }));
    // plumb lines: each hangs along its own idea of down
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 0.5, 0, 1, 0.5, 0, -1, 1, 0, 1, 1, 0, -1, 2, -1, 1, 2, -1, 1, 2, 1, -1, 2, 1]), 3));
    g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 6, 7, 8, 6, 8, 9]);
    const axes = [[0, -1, 0], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]];
    const lines = put(g, mk(lineVert, lineFrag, { transparent: true, premultipliedAlpha: true, depthWrite: false, side: DoubleSide }), 90, () => {
      spot(14, 150); const a = axes[Math.floor(rnd() * 6)], d = new Vector3(a[0], a[1], a[2]); q.setFromUnitVectors(new Vector3(0, 1, 0), d); m.compose(p, q, s.set(1, 18 + rnd() * 60, 1));
    });
    lines.renderOrder = -10;
  }
  dispose() { this.scene.remove(this.group); for (const j of this.junk) j.dispose(); }
}
