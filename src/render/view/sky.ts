// What lies outside the level: planets and galaxies round the station (space.ts), ministry gardens under a clear sky, mist over the waterworks, or black paper with a red sun.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Euler, Group, InstancedBufferAttribute as InstancedAttr, InstancedMesh, LessEqualDepth, Matrix4, Mesh, Quaternion, ShaderMaterial,
  TorusGeometry, Vector3, type Scene, type WebGLRenderer,
} from 'three';
import type { LevelDef } from '../../level/types';
import { NOISE, shared } from './glsl';
import { SPACE_FRAG, spaceOf, type Space } from './space';

const domeVert = /* glsl */`
  varying vec3 vDir;
  void main() {
    vec3 ray = vec3((position.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (position.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.0);
    vDir = ray * mat3(viewMatrix); gl_Position = vec4(position.xy, 1.0, 1.0);
  }`;
const domeFrag = /* glsl */`
  ${NOISE}
  uniform vec3 uTop, uBottom, uSunAt, uSunTint; uniform float uTime, uLook, uOpenAir; varying vec3 vDir;
  /** a row of ministry blocks: x = inside, y = window, z = random. a = azimuth in blocks, h = height */
  vec3 blocks(float a, float h, float tall, float px) {
    float id = floor(a), r = hash1(id * 7.31 + tall * 91.0), x = fract(a), w = 0.06 + 0.10 * fract(r * 17.0), top = tall * (0.35 + 0.65 * r);
    float in1 = smoothstep(0.0, px, x - w) * smoothstep(0.0, px, 1.0 - w - x) * smoothstep(0.0, 0.002, top - h);
    vec2 g = vec2((x - w) / (1.0 - 2.0 * w) * (6.0 + floor(r * 5.0)), h / 0.017), f = abs(fract(g) - 0.5); float win = smoothstep(0.34, 0.26, f.x) * smoothstep(0.36, 0.26, f.y) * step(g.y, floor(top / 0.017) - 0.6); return vec3(in1, win, r);
  }
  void main() {
    vec3 d = normalize(vDir), c; float az = atan(d.x, d.z), toSun = max(dot(d, uSunAt), 0.0);
    if (uLook > 1.5) {
      // ink: black paper with a few flecks, and the sun: one flat disc
      float fleck = step(0.9965, hash2(floor(vec2(az * 260.0, d.y * 420.0)))); c = vec3(0.0050, 0.0042, 0.0042) + vec3(0.10, 0.085, 0.065) * fleck * 0.5;
      float ang = acos(clamp(dot(d, uSunAt), -1.0, 1.0)), e = fwidth(ang) + 1e-4, disc = clamp((0.50 - ang) / e + 0.5, 0.0, 1.0), grain = step(0.90, hash2(floor(gl_FragCoord.xy * 0.5))) * 0.35;
      c = mix(c, vec3(0.86, 0.052, 0.010) * (1.0 - grain), disc);
      // three rows of printed blocks, far ones small and grey, near ones big; they reach far down, so that windows in floors see them too
      // where the level itself hangs in the open there is only the far row, low on the horizon: what can be walked on must stand out
      for (int i = 0; i < 3; i++) {
        if (uOpenAir > 0.5 && i > 0) break;
        float n = i == 0 ? 6.4 : i == 1 ? 3.5 : 1.9, tall = i == 0 ? 0.20 : i == 1 ? 0.24 : 0.17, a = az * n + float(i) * 2.37, id = floor(a), r = hash1(id * 7.31 + float(i) * 91.0), x = fract(a), w = 0.03 + 0.10 * fract(r * 17.0), top = tall * (0.25 + 1.0 * r), foot = uOpenAir > 0.5 ? -0.16 - 0.10 * fract(r * 5.3) : -0.25 - 0.55 * fract(r * 5.3) - 0.10 * float(i);
        if (x < w || x > 1.0 - w || d.y > top || d.y < foot) continue;
        float shade = step(x, w + (0.5 - w) * (0.5 + 0.7 * fract(r * 29.0))), k = (i == 0 ? 0.26 : i == 1 ? 0.50 : 0.80), unit = (i == 0 ? 0.020 : i == 1 ? 0.034 : 0.056), g = hash2(floor(gl_FragCoord.xy * 0.5) + 7.0);
        vec2 q = vec2((x - w) / n / unit * 0.8, (top - d.y) / unit), f = abs(fract(q) - 0.5); float win = step(f.x, 0.22) * step(f.y, 0.26) * step(0.22, hash2(floor(q) + id * 3.0)), slab = step(0.455, f.y);
        float tone = mix(0.95 - 0.12 * step(0.92, g), 0.10 + 0.18 * step(0.72, g), shade); tone = mix(tone, 0.02, max(win, slab * 0.75)); tone *= mix(1.0, 0.25, smoothstep(-0.05, foot, d.y));
        c = mix(vec3(0.010, 0.009, 0.009), vec3(0.80, 0.66, 0.47), tone * k); if (win > 0.5 && fract(r * 41.0 + floor(q.x) * 0.37 + floor(q.y) * 0.71) > 0.94) c = vec3(0.62, 0.042, 0.010) * k;
      }
    } else {
      bool misty = uLook > 0.5; float h = max(d.y, 0.0);
      c = mix(uBottom, uTop, misty ? smoothstep(0.0, 0.9, h) : pow(h, 0.55));
      if (d.y > 0.0) { vec2 p = d.xz / (d.y + 0.18); float a = fbm(p * 0.8 + uTime * 0.004), b = fbm(p * vec2(2.1, 1.6) + a * 1.6 - uTime * 0.005), k = smoothstep(0.50, 0.86, a * 0.6 + b * 0.5) * smoothstep(0.02, 0.3, d.y); c = mix(c, misty ? uBottom * 1.25 : vec3(1.05, 0.98, 0.88) * (0.75 + 0.35 * b), k * (misty ? 0.7 : 0.8)); }
      c += uSunTint * (0.30 * pow(toSun, 6.0) + 0.8 * pow(toSun, 60.0)) * (misty ? 0.5 : 0.35);
      if (d.y < 0.30) {
        float px = 0.012; vec3 far = blocks(az * 3.9 + 0.4, d.y, 0.17, px), near = blocks(az * 2.1 + 2.3, d.y, 0.115, px);
        vec3 lit = misty ? uBottom * 0.80 : vec3(0.62, 0.50, 0.36), pane = misty ? uBottom * 0.62 : vec3(0.20, 0.23, 0.25);
        c = mix(c, mix(mix(lit * (0.8 + 0.3 * far.z), pane, far.y * 0.7), uBottom, misty ? 0.72 : 0.50), far.x); c = mix(c, mix(mix(lit * (0.85 + 0.3 * near.z), pane, near.y * 0.85), uBottom, misty ? 0.5 : 0.12), near.x);
        // trees: two soft rows of crowns, light on the side of the sun
        for (int i = 0; i < 2; i++) {
          float u = az * (i == 0 ? 9.0 : 5.0) + float(i) * 4.7, t = (i == 0 ? 0.045 : 0.015) + (i == 0 ? 0.095 : 0.150) * vnoise(vec2(u, 1.7)) + 0.030 * vnoise(vec2(u * 6.0, d.y * 60.0)) + 0.006 * vnoise(vec2(u * 23.0, d.y * 240.0));
          float m = smoothstep(0.0, 0.004, t - d.y), leaf = fbm(vec2(az * 62.0 + float(i) * 9.0, d.y * 62.0)); vec3 g = mix(vec3(0.028, 0.062, 0.014), vec3(0.36, 0.38, 0.075), smoothstep(0.34, 0.70, leaf + (d.y - t * 0.5) * 3.0));
          if (misty) g = mix(vec3(0.05, 0.10, 0.09), vec3(0.22, 0.30, 0.26), leaf); c = mix(c, mix(g, uBottom, (misty ? 0.62 : 0.24) * (i == 0 ? 1.0 : 0.35)), m);
        }
        vec3 lawn = misty ? uBottom * 0.55 : mix(vec3(0.16, 0.20, 0.06), vec3(0.42, 0.36, 0.22), smoothstep(-0.05, -0.6, d.y)); c = mix(c, mix(lawn, uBottom, exp(d.y * 14.0) * 0.45), smoothstep(0.0, -0.012, d.y));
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
  uniform vec3 uSunAt; uniform float uTime; varying vec3 vN, vW, vP, vO; varying float vD;
  float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  void main() {
    // printed blocks: cream where the light falls, black elsewhere, rows of windows, dark lines at the storeys
    vec3 n = normalize(vN); float l = dot(n, normalize(vec3(-0.45, 0.75, 0.35))), grain = h2(floor(gl_FragCoord.xy * 0.5)), near = smoothstep(260.0, 90.0, vD);
    vec3 cream = vec3(0.80, 0.66, 0.47), ink = vec3(0.016, 0.014, 0.014); float tone = l > 0.25 ? 1.0 - 0.10 * step(0.93, grain) : l > -0.35 ? 0.30 + 0.25 * step(0.60, grain) : 0.03 + 0.08 * step(0.88, grain);
    vec3 a = abs(vO); vec2 q = a.x > 0.7 ? vP.zy : a.y > 0.7 ? vP.xz : vP.xy; vec2 g = abs(fract(q / vec2(1.5, 1.8)) - 0.5); vec2 id = floor(q / vec2(1.5, 1.8)); float side = step(a.y, 0.7), r = h2(id + 3.0);
    float win = side * step(g.x, 0.24) * step(g.y, 0.28) * step(0.30, r), slab = step(0.46, max(g.y, a.y > 0.7 ? g.x : 0.0));
    tone = mix(tone, 0.02, win * near); tone *= 1.0 - 0.75 * slab * near; vec3 c = mix(ink, cream, tone); c = mix(c, vec3(0.66, 0.045, 0.012), win * near * step(0.955, r));
    gl_FragColor = vec4(mix(c, vec3(0.006, 0.005, 0.005), 1.0 - 0.62 * exp(-pow(vD / 170.0, 1.6))), 1.0);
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
    float f = exp(-vD / 170.0); vec3 c = vec3(0.80, 0.66, 0.47) * 0.16 * (0.2 + vY * vY) * f;
    if (vQ.x < 5.0) { float r = length(vQ); c = vec3(0.80, 0.055, 0.012) * f * smoothstep(0.62, 0.56, r); }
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

/** where the red disc of the ink look hangs */
const INK_SUN = new Vector3(-0.62, 0.34, -0.71).normalize();
/** the sky as a shader that needs only vDir; windows and skylights draw the same one */
export function domeShader(def: LevelDef): { fragmentShader: string; uniforms: Record<string, { value: unknown }> } {
  if (def.theme.look === 'meridian') return { fragmentShader: SPACE_FRAG, uniforms: { ...spaceOf(def).uniforms } };
  const t = def.theme, k = t.sky.intensity, sun = t.sun ? new Vector3(...t.sun.dir).normalize().negate() : INK_SUN;
  return { fragmentShader: domeFrag, uniforms: { uTime: shared.uTime, uTop: { value: new Color(t.sky.top).multiplyScalar(k) }, uBottom: { value: new Color(t.sky.bottom).multiplyScalar(k) },
    uSunAt: { value: sun }, uSunTint: { value: new Color(t.sun?.color ?? '#000') }, uOpenAir: { value: def.openWorld ? 1 : 0 }, uLook: { value: t.look === 'ink' ? 2 : t.look === 'tidal' ? 1 : 0 } } };
}

export class Sky {
  readonly group = new Group();
  private junk: { dispose(): void }[] = [];
  private space: Space | null = null;
  constructor(private scene: Scene, def: LevelDef, centre: Vector3, radius: number) {
    const isVoid = def.theme.look === 'ink', { uniforms: u, fragmentShader } = domeShader(def);
    if (def.theme.look === 'meridian') { const space = this.space = spaceOf(def); space.shown = true; this.junk.push(space); scene.onBeforeRender = (gl) => space.ready(gl); }
    const tri = new BufferGeometry(); tri.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const mk = (vertexShader: string, fragmentShader: string, o: object = {}) => { const m = new ShaderMaterial({ vertexShader, fragmentShader, toneMapped: false, ...o }); m.uniforms = u; this.junk.push(m); return m; };
    const dome = new Mesh(tri, mk(domeVert, fragmentShader, { depthWrite: false, depthFunc: LessEqualDepth, side: DoubleSide }));
    dome.frustumCulled = false; dome.renderOrder = 1e6; this.group.add(dome); this.junk.push(tri);
    if (isVoid) this.buildVoid(mk, centre, radius);
    scene.add(this.group);
  }
  /** once per frame, before anything is drawn */
  live(gl: WebGLRenderer) { this.space?.live(gl); }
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
  dispose() { if (this.space) this.scene.onBeforeRender = () => {}; this.scene.remove(this.group); for (const j of this.junk) j.dispose(); }
}
