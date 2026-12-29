// The look of a rift: cloth pierced by a needle and stitched open.
// rim      braided light filaments, thread stitches over the lip, and the notch pins (A one, B two)
// halo     puckered weave and dark hem on the wall around it, so the rim reads on white ceramic
// membrane swirling cloth of light: closed rifts, the opening animation, and the recursion limit
// outline  faint silhouette through walls
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, GreaterDepth, Group, Matrix4, Mesh, ShaderMaterial, Sphere, Vector2, Vector3,
  type PerspectiveCamera, type Scene, type WebGLRenderer,
} from 'three';
import type { RiftId } from '../../level/types';
import { RIFT_H, RIFT_W, type RiftState } from '../../sim/state';
import { FOG, NOISE, shared } from './glsl';
import { riftFrame } from './recursion';

export const RIFT_COLOR: Record<RiftId, Color> = { a: new Color('#2ff3c0'), b: new Color('#ff3d81') };
const RX = RIFT_W / 2, RY = RIFT_H / 2;

const ELLIPSE = /* glsl */`
  uniform vec2 uOpen; uniform float uTime;
  const vec2 R = vec2(${RX.toFixed(3)}, ${RY.toFixed(3)});
  void ellipse(float a, out vec2 p, out vec2 n) {
    vec2 r = max(R * uOpen, vec2(0.004)); p = r * vec2(cos(a), sin(a)); n = normalize(vec2(r.y * cos(a), r.x * sin(a)));
  }`;

// position = (theta, tube angle, strand index) for strands; for stitches (theta, tube angle, 3) with aux = (t 0..1, seed, -); for pins aux = (tangent m, s m, h m), z = 4
const rimVert = /* glsl */`
  ${ELLIPSE}
  attribute vec3 aux;
  varying vec3 vN, vV; varying vec4 vP; varying float vDist;
  const float TAU = 6.2831853;
  vec3 strand(float a, float k, float w) {
    vec2 p, n; ellipse(a, p, n);
    float ph = a * 17.0 + k * TAU / 3.0 + uTime * 0.7;
    float wob = 0.006 * sin(a * 5.0 - uTime * 1.3 + k) ;
    float s = 0.016 * w + (0.021 * w) * cos(ph) + wob, h = 0.026 + 0.021 * w * sin(ph);
    return vec3(p + n * s, h);
  }
  vec3 stitch(float t, float a, float seed, float w) {
    vec2 p, n; ellipse(a + (t - 0.5) * 0.085 * (fract(seed * 7.0) > 0.5 ? 1.0 : -1.0), p, n);
    float s = mix(0.078 + 0.022 * seed, -0.012, t) * mix(1.0, w, 0.5), h = 0.002 + pow(sin(t * 3.14159), 0.6) * 0.056 * w;
    return vec3(p + n * s, h);
  }
  void main() {
    float a = position.x, tube = position.y, kind = position.z;
    vec3 c0 = (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    float w = 1.0 + max(length(c0) - 1.5, 0.0) * 0.055;
    float grow = clamp(uOpen.y, 0.0, 1.0);
    vec3 c, t; float r;
    if (kind < 2.5) { c = strand(a, kind, w); t = normalize(strand(a + 0.01, kind, w) - c); r = 0.0125 * w * (0.8 + 0.35 * sin(a * 3.0 + kind * 2.0 + uTime)); }
    else if (kind < 3.5) { c = stitch(aux.x, a, aux.y, w); t = normalize(stitch(aux.x + 0.05, a, aux.y, w) - c); r = 0.0062 * w; }
    vec3 pos, nrm;
    if (kind < 3.5) {
      vec3 u = normalize(cross(t, vec3(0.0, 0.0, 1.0) + t.yzx * 0.01)), v = cross(u, t);
      nrm = u * cos(tube) + v * sin(tube); pos = c + nrm * r * grow;
    } else {
      vec2 p, n; ellipse(a, p, n); vec2 tg = vec2(-n.y, n.x); float ww = 0.6 + w * 0.4;
      pos = vec3(p + n * (aux.y * ww) + tg * aux.x * ww, aux.z * ww); nrm = normalize(vec3(tg * aux.x * 30.0 + n * (aux.y - 0.13) * 3.0, aux.z * 20.0));
      pos = mix(vec3(p, 0.0), pos, grow);
    }
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    vN = normalize(mat3(modelViewMatrix) * nrm); vV = -normalize(mv.xyz); vP = vec4(a, kind, aux.x, aux.y); vDist = length(mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;
const rimFrag = /* glsl */`
  ${FOG}
  uniform vec3 uColor; uniform float uTime, uGlow;
  varying vec3 vN, vV; varying vec4 vP; varying float vDist;
  void main() {
    float ndv = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0);
    vec3 c;
    if (vP.y < 2.5) {
      float a = vP.x, k = vP.y;
      float run = pow(0.5 + 0.5 * sin(a * (3.0 + k) - uTime * (2.2 + k * 0.7) + k * 2.1), 14.0) + 0.7 * pow(0.5 + 0.5 * sin(-a * 7.0 - uTime * 3.1 + k * 4.0), 30.0);
      float fibre = 0.82 + 0.18 * sin(a * 260.0 + dot(vN, vec3(9.0, 7.0, 0.0)));
      c = uColor * (0.55 + 1.9 * ndv * ndv) * fibre;
      c += mix(uColor, vec3(1.0), 0.55) * run * (1.5 + 5.0 * ndv);
    } else if (vP.y < 3.5) {
      float twist = 0.8 + 0.2 * sin(vP.z * 60.0 + vN.x * 4.0);
      float spark = pow(0.5 + 0.5 * sin(vP.x * 2.0 - uTime * 2.4), 24.0);
      c = mix(uColor, vec3(1.0), 0.6) * (0.45 + 0.75 * ndv) * twist * (1.0 + 5.0 * spark);
    } else c = mix(uColor, vec3(1.0), 0.75 * smoothstep(0.2, 0.05, vP.w)) * (1.5 + 2.6 * ndv);
    c *= uGlow;
    gl_FragColor = vec4(mix(c, uFogColor, fogK(vDist) * 0.8), 1.0);
  }`;

const haloVert = /* glsl */`
  ${ELLIPSE}
  varying vec2 vQ; varying float vS, vA, vDist;
  void main() {
    vec2 p, n; ellipse(position.x, p, n);
    vec4 c0 = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    float w = 1.0 + max(length(c0.xyz) - 6.0, 0.0) * 0.02;
    vS = position.y; vA = position.x; vQ = p + n * position.y * mix(1.0, w, step(0.0, position.y));
    vec4 mv = modelViewMatrix * vec4(vQ, 0.0, 1.0); vDist = length(mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;
const haloFrag = /* glsl */`
  ${FOG} ${NOISE}
  uniform vec3 uColor; uniform float uTime, uGlow, uNotch;
  varying vec2 vQ; varying float vS, vA, vDist;
  void main() {
    float s = max(vS, 0.0), edge = 1.0 - smoothstep(0.17, 0.29, s);
    // the wall as cloth: warp and weft pulled towards the stitches
    float arc = vA * 0.95, st = sin(vA * 40.0);
    float pull = exp(-s * 13.0);
    vec2 g = vec2(vA * 132.0 / 6.2831853 * 6.0 + st * pull * 2.0, (vS + 0.022 * st * pull) * 150.0);
    float fade = 1.0 - smoothstep(2.0, 9.0, vDist);
    float warp = 0.5 + 0.5 * sin(g.x), weft = 0.5 + 0.5 * sin(g.y);
    float weave = mix(0.5, mix(warp, weft, step(0.0, sin(g.x * 0.5) * sin(g.y * 0.5))), fade);
    float pucker = 0.5 + 0.5 * st;
    float hem = 1.0 - smoothstep(0.045, 0.10 + 0.035 * pucker, s);
    float dark = max(hem * 0.93, edge * exp(-s * 9.0) * (0.35 + 0.3 * pucker));
    // dark cloth under the notch pins so they read on white
    float at = abs(vA - 1.5708), pin = abs(at - (uNotch > 1.5 ? 0.13 : 0.0)) * 0.78;
    dark = max(dark, 0.85 * smoothstep(0.066, 0.05, pin + s * 0.13) * smoothstep(0.29, 0.25, s));
    float breathe = 0.85 + 0.15 * sin(uTime * 1.7 + vA * 2.0);
    vec3 glow = uColor * (exp(-s * 15.0) * 0.55 * (0.35 + 1.0 * weave) + exp(-s * 7.0) * 0.16 * edge) * breathe;
    float a = dark * edge; vec3 c = uColor * 0.018 * a + glow * edge * uGlow;
    float f = fogK(vDist) * 0.8;
    gl_FragColor = vec4(mix(c, uFogColor * a, f), a);
  }`;

const memVert = /* glsl */`
  varying vec2 vQ; varying float vDist; varying vec3 vE;
  void main() {
    vQ = position.xy; vec4 mv = modelViewMatrix * vec4(position.xy * vec2(${RX.toFixed(3)}, ${RY.toFixed(3)}), 0.0, 1.0);
    vDist = length(mv.xyz); vE = normalize(mv.xyz * mat3(modelViewMatrix));
    gl_Position = projectionMatrix * mv;
  }`;
const memFrag = /* glsl */`
  ${FOG} ${NOISE}
  uniform vec3 uColor, uOther; uniform float uTime, uGlow, uAperture, uFlash;
  varying vec2 vQ; varying float vDist; varying vec3 vE;
  float layer(vec2 q, float t, float tw) {
    float r = length(q), a = atan(q.y, q.x) + tw * (1.0 - r) + t;
    vec2 d = vec2(cos(a), sin(a)) * r;
    return fbm(d * 2.6 + vec2(0.0, t * 0.6));
  }
  void main() {
    float r = length(vQ), ang = atan(vQ.y, vQ.x);
    vec2 rd = vec2(cos(ang), sin(ang));
    float rag = 0.34 * (vnoise(rd * 4.0 + uTime * 0.6) - 0.5) + 0.14 * (vnoise(rd * 15.0) - 0.5);
    float ap = uAperture * 1.12, cut = ap <= 0.0 ? 1.0 : smoothstep(-0.02, 0.02, r - ap - rag * (1.0 - uAperture) * step(0.001, ap));
    if (cut <= 0.003 || r > 1.02) discard;
    // three sheets at different depths, sliding against each other with the view angle
    vec2 par = vE.xy / max(abs(vE.z), 0.35);
    float n1 = layer(vQ, uTime * 0.12, 2.6), n2 = layer(vQ + par * 0.12, -uTime * 0.09, 3.4), n3 = layer(vQ + par * 0.3, uTime * 0.06, 4.4);
    float folds = pow(1.0 - abs(n1 * 2.0 - 0.95), 9.0), deep = pow(1.0 - abs(n2 * 2.0 - 0.95), 6.0), far = smoothstep(0.35, 0.7, n3);
    float thread = pow(0.5 + 0.5 * sin(ang * 5.0 + 13.0 * r - uTime * 1.6 + n1 * 5.0), 18.0) * (1.0 - r);
    vec3 c = uColor * (0.045 + 0.10 * far) + mix(uColor, uOther, 0.35) * deep * 0.22 + uColor * folds * 0.75 + mix(uColor, vec3(1.0), 0.5) * thread * 0.8;
    c *= mix(0.55, 1.0, smoothstep(0.0, 0.5, r)) * (1.0 + 0.8 * smoothstep(0.75, 1.0, r));
    float lip = ap > 0.0 ? exp(-max(r - ap - rag * (1.0 - uAperture), 0.0) * 14.0) : 0.0;
    c += mix(uColor, vec3(1.0), 0.5) * (lip * 3.0 + uFlash * 2.5);
    gl_FragColor = vec4(mix(c * uGlow, uFogColor, fogK(vDist) * 0.8), cut);
  }`;

const outVert = /* glsl */`
  ${ELLIPSE}
  varying float vA, vDist;
  void main() {
    vec2 p, n; ellipse(position.x, p, n); vA = position.x;
    float d = length((modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz);
    vec4 mv = modelViewMatrix * vec4(p + n * position.y * (0.03 + d * 0.0032), 0.02, 1.0); vDist = d;
    gl_Position = projectionMatrix * mv;
  }`;
const outFrag = /* glsl */`
  uniform vec3 uColor; uniform float uTime;
  varying float vA, vDist;
  void main() {
    float dash = 0.55 + 0.45 * smoothstep(-0.2, 0.2, sin(vA * 24.0 - uTime * 1.5));
    gl_FragColor = vec4(uColor * 0.42 * dash * smoothstep(0.8, 2.5, vDist), 1.0);
  }`;

function rimGeometry(id: RiftId): BufferGeometry {
  const pos: number[] = [], aux: number[] = [], idx: number[] = [], TAU = Math.PI * 2;
  const grid = (n: number, m: number, f: (i: number, j: number) => void) => {
    const o = pos.length / 3;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) f(i, j);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = o + i * (m + 1) + j, b = a + m + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  };
  for (let k = 0; k < 3; k++) grid(190, 5, (i, j) => { pos.push(i / 190 * TAU, j / 5 * TAU, k); aux.push(0, 0, 0); });
  const pins = id === 'a' ? [Math.PI / 2] : [Math.PI / 2 - 0.13, Math.PI / 2 + 0.13];
  for (let s = 0; s < 40; s++) {
    const th = (s + 0.5) / 40 * TAU, seed = Math.abs(Math.sin(s * 91.7) * 437.5) % 1;
    grid(7, 4, (i, j) => { pos.push(th, j / 4 * TAU, 3); aux.push(i / 7, seed, 0); });
  }
  for (const th of pins) { // slim faceted needle pointing outward
    const o = pos.length / 3, v = (t: number, s: number, h: number) => { pos.push(th, 0, 4); aux.push(t, s, h); };
    v(0, 0.05, 0.035); v(0.044, 0.115, 0.006); v(0, 0.115, 0.055); v(-0.044, 0.115, 0.006); v(0, 0.285, 0.012);
    idx.push(o, o + 2, o + 1, o, o + 3, o + 2, o + 4, o + 1, o + 2, o + 4, o + 2, o + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('aux', new BufferAttribute(new Float32Array(aux), 3)); g.setIndex(idx);
  g.boundingSphere = new Sphere(new Vector3(), 1.6);
  return g;
}
function ringGeometry(s: number[], n = 96): BufferGeometry {
  const pos: number[] = [], idx: number[] = [], m = s.length;
  for (let i = 0; i <= n; i++) for (const q of s) pos.push(i / n * Math.PI * 2, q, 0);
  for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.boundingSphere = new Sphere(new Vector3(), 1.6);
  return g;
}
function discGeometry(n = 72): BufferGeometry {
  const pos = [0, 0, 0], idx: number[] = [], k = 1.004 / Math.cos(Math.PI / n);
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; pos.push(Math.cos(a) * k, Math.sin(a) * k, 0); idx.push(0, i + 1, (i + 1) % n + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.boundingSphere = new Sphere(new Vector3(), 1.6);
  return g;
}

interface Geo { rim: BufferGeometry; halo: BufferGeometry; mem: BufferGeometry; out: BufferGeometry }

/** All meshes of one rift (or of one that is just closing). */
class RiftSet {
  group = new Group(); rim: Mesh; halo: Mesh; mem: Mesh; out: Mesh;
  uOpen = { value: new Vector2(1, 1) }; uGlow = { value: 1 }; uAperture = { value: 0 }; uFlash = { value: 0 };
  private mats: ShaderMaterial[];
  constructor(id: RiftId, g: Geo) {
    const { uTime, uFogColor, uFogDensity } = shared, uColor = { value: RIFT_COLOR[id] }, uOther = { value: RIFT_COLOR[id === 'a' ? 'b' : 'a'] };
    const uniforms = { uTime, uFogColor, uFogDensity, uColor, uOther, uNotch: { value: id === 'a' ? 1 : 2 }, uOpen: this.uOpen, uGlow: this.uGlow, uAperture: this.uAperture, uFlash: this.uFlash };
    const mk = (vertexShader: string, fragmentShader: string, o: object) => { const m = new ShaderMaterial({ vertexShader, fragmentShader, toneMapped: false, ...o }); m.uniforms = uniforms; return m; };
    const po = { polygonOffset: true, polygonOffsetFactor: -2 };
    const rim = mk(rimVert, rimFrag, {});
    const halo = mk(haloVert, haloFrag, { transparent: true, premultipliedAlpha: true, depthWrite: false, ...po, polygonOffsetUnits: -8 });
    const mem = mk(memVert, memFrag, { transparent: true, depthWrite: false, ...po, polygonOffsetUnits: -14 });
    const out = mk(outVert, outFrag, { transparent: true, depthWrite: false, depthFunc: GreaterDepth, blending: AdditiveBlending, side: DoubleSide, ...po, polygonOffsetFactor: -4, polygonOffsetUnits: -40 });
    this.mats = [rim, halo, mem, out];
    this.rim = new Mesh(g.rim, rim); this.halo = new Mesh(g.halo, halo); this.mem = new Mesh(g.mem, mem); this.out = new Mesh(g.out, out);
    this.out.renderOrder = -2e9; this.mem.renderOrder = -3; this.halo.renderOrder = -2;
    this.group.matrixAutoUpdate = false; this.group.visible = false;
    for (const m of [this.out, this.mem, this.halo, this.rim]) { m.matrixAutoUpdate = false; this.group.add(m); }
  }
  place(r: RiftState) { riftFrame(r, this.group.matrix); this.group.matrixWorldNeedsUpdate = true; }
  dispose() { for (const m of this.mats) m.dispose(); }
}

const v = new Vector3();
const clamp01 = (x: number) => x < 0 ? 0 : x > 1 ? 1 : x;
const outCubic = (x: number) => 1 - (1 - x) ** 3;
const outBack = (x: number) => { const c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };

export class RiftVisuals {
  readonly group = new Group();
  private geo: Record<RiftId, Geo>;
  private live: Record<RiftId, RiftSet>; private ghost: Record<RiftId, RiftSet>;
  private ghostT: Record<RiftId, number> = { a: 9, b: 9 };
  private last: Record<RiftId, { open: boolean; born: number; m: Matrix4 }> = { a: { open: false, born: -1, m: new Matrix4() }, b: { open: false, born: -1, m: new Matrix4() } };
  private limit: Record<RiftId, ShaderMaterial>; readonly limitObj: Mesh;

  constructor(private gl: WebGLRenderer, private scene: Scene) {
    const halo = ringGeometry([-0.03, 0, 0.05, 0.11, 0.19, 0.29]), mem = discGeometry(), out = ringGeometry([0, 1]);
    this.geo = { a: { rim: rimGeometry('a'), halo, mem, out }, b: { rim: rimGeometry('b'), halo, mem, out } };
    const pair = <T>(f: (id: RiftId) => T): Record<RiftId, T> => ({ a: f('a'), b: f('b') });
    this.live = pair((id) => new RiftSet(id, this.geo[id])); this.ghost = pair((id) => new RiftSet(id, this.geo[id]));
    this.limit = pair((id) => {
      const m = new ShaderMaterial({ vertexShader: memVert, fragmentShader: memFrag, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -8 });
      const u = (this.live[id].mem.material as ShaderMaterial).uniforms; m.uniforms = { ...u, uAperture: { value: 0 }, uFlash: { value: 0 } }; return m;
    });
    this.limitObj = new Mesh(mem, this.limit.a); this.limitObj.matrixWorldAutoUpdate = false;
    for (const s of [this.live, this.ghost]) for (const id of ['a', 'b'] as const) this.group.add(s[id].group);
    for (const id of ['a', 'b'] as const) { this.ghost[id].out.visible = false; }
    scene.add(this.group);
  }

  get limitMaterial() { return this.limit.a; }
  /** the membrane where recursion stops; called by RiftRecursion in the middle of a view */
  drawLimit = (r: RiftState, cam: PerspectiveCamera) => {
    const o = this.limitObj; riftFrame(r, o.matrixWorld); o.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, o.matrixWorld);
    this.gl.renderBufferDirect(cam, this.scene as never, o.geometry, this.limit[r.id], o, null as never);
  };

  update(dt: number, time: number, rifts: Record<RiftId, RiftState>) {
    const both = rifts.a.open && rifts.b.open, pairBorn = Math.max(rifts.a.bornAt, rifts.b.bornAt);
    for (const id of ['a', 'b'] as const) {
      const r = rifts[id], s = this.live[id], g = this.ghost[id], L = this.last[id];
      if (L.open && (!r.open || (r.bornAt !== L.born && v.setFromMatrixPosition(L.m).distanceToSquared(r.pos) > 1))) { g.group.matrix.copy(L.m); g.group.matrixWorldNeedsUpdate = true; this.ghostT[id] = 0; }
      if (r.open) s.place(r);
      L.open = r.open; L.born = r.bornAt; if (r.open) L.m.copy(s.group.matrix);
      s.group.visible = r.open;
      if (r.open) {
        const k = Math.max(0, time - r.bornAt);
        s.uOpen.value.set(k > 0.5 ? 1 : 0.35 + 0.65 * outBack(clamp01(k / 0.38)), k > 0.5 ? 1 : 0.6 + 0.4 * outCubic(clamp01(k / 0.16)));
        s.uGlow.value = 1 + 2.2 * Math.exp(-k * 7);
        const ap = both ? clamp01((time - pairBorn - 0.03) / 0.28) : 0;
        s.uAperture.value = ap * ap * (3 - 2 * ap); s.uFlash.value = Math.exp(-k * 9);
        s.mem.visible = s.uAperture.value < 1;
      }
      this.ghostT[id] += dt;
      const q = this.ghostT[id] / 0.24; g.group.visible = q < 1;
      if (q < 1) { g.uOpen.value.set(Math.max(0.01, 1 - outCubic(q)), Math.max(0.01, 1 - q ** 2.2)); g.uGlow.value = 1 + q * 1.5; g.mem.matrix.makeScale(g.uOpen.value.x, g.uOpen.value.y, 1); g.mem.matrixWorldNeedsUpdate = true; }
    }
  }

  dispose() {
    this.scene.remove(this.group);
    for (const id of ['a', 'b'] as const) { this.live[id].dispose(); this.ghost[id].dispose(); this.limit[id].dispose(); for (const g of Object.values(this.geo[id])) g.dispose(); }
  }
}
