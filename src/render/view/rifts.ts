// The look of a rift: a calm, thin ring of light with a bright core.
// rim      one luminous tube (flat brushed stroke in `ink`, a slim neon tube in `meridian`) and the notch ticks (A one, B two)
// halo     soft glow on the wall, over a faint contact shade so the ring reads on pale stone
// membrane dark pane with slow rings running inwards: a rift that waits for its partner, the opening iris, and the recursion limit
// outline  faint silhouette through walls
// floor    `meridian`: the tube mirrored in the polished floor in front of it, and a little of its light
import {
  BufferAttribute, BufferGeometry, Color, CustomBlending, DoubleSide, GreaterDepth, Group, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Sphere, Vector2, Vector3,
  ZeroFactor, type PerspectiveCamera, type Scene, type WebGLRenderer,
} from 'three';
import type { LevelBuilder } from '../../level/builder';
import type { Look, RiftId } from '../../level/types';
import { RIFT_H, RIFT_W, type RiftState } from '../../sim/state';
import { FOG, NOISE, shared } from './glsl';
import { riftFrame } from './recursion';

export const RIFT_COLOR: Record<RiftId, Color> = { a: new Color('#2ff3c0'), b: new Color('#ff3d81') };
const RX = RIFT_W / 2, RY = RIFT_H / 2;
/** alpha of everything that belongs to a rift ring: post keeps its colour, lets it bloom in `ink` and draws no line there */
export const SIGNAL = -64;

const ELLIPSE = /* glsl */`
  uniform vec2 uOpen; uniform float uTime;
  const vec2 R = vec2(${RX.toFixed(3)}, ${RY.toFixed(3)});
  void ellipse(float a, out vec2 p, out vec2 n) {
    vec2 r = max(R * uOpen, vec2(0.004)); p = r * vec2(cos(a), sin(a)); n = normalize(vec2(r.y * cos(a), r.x * sin(a)));
  }`;

// position = (theta, tube angle, 0) for the ring; for ticks (theta, -, 1) with aux = (tangent m, s m, h m)
const rimVert = /* glsl */`
  ${ELLIPSE} ${NOISE}
  uniform float uInk, uNeon;
  attribute vec3 aux;
  varying vec3 vN, vV; varying vec4 vP; varying float vDist;
  void main() {
    float a = position.x, tube = position.y;
    float w = 1.0 + max(length((modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz) - 2.0, 0.0) * 0.05, grow = clamp(uOpen.y, 0.0, 1.0);
    vec2 p, n; ellipse(a, p, n); vec3 pos, nrm;
    if (position.z < 0.5) {
      float breath = 1.0 + 0.07 * sin(a * 3.0 - uTime * 0.55) + 0.04 * sin(a * 5.0 + uTime * 0.38);
      // a brush does not press evenly; the seam at the bottom is where it was put down
      float brush = 0.95 + 0.55 * (vnoise(vec2(cos(a), sin(a)) * 2.3 + 4.0) - 0.4) + 0.18 * (vnoise(vec2(a * 9.0, 1.0)) - 0.5);
      float rw = mix(0.0195 * breath, 0.031 * brush, uInk) * w * grow, rh = mix(0.0165, 0.004, uInk) * w * grow;
      if (uNeon > 0.5) rw = rh = 0.0150 * w * grow;
      vec3 N3 = vec3(n, 0.0); pos = vec3(p + n * (rw - 0.006), rh * 0.7 + 0.002) + N3 * cos(tube) * rw + vec3(0.0, 0.0, sin(tube) * rh);
      nrm = normalize(N3 * cos(tube) + vec3(0.0, 0.0, sin(tube)));
    } else {
      vec2 tg = vec2(-n.y, n.x); float ww = w; pos = mix(vec3(p, 0.0), vec3(p + n * (aux.y * ww) + tg * aux.x * ww, aux.z * ww), grow); nrm = vec3(0.0, 0.0, 1.0);
    }
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    vN = normalize(mat3(modelViewMatrix) * nrm); vV = -normalize(mv.xyz); vP = vec4(a, position.z, cos(tube), 0.0); vDist = length(mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;
const rimFrag = /* glsl */`
  ${FOG} ${NOISE}
  uniform vec3 uColor; uniform float uTime, uGlow, uInk, uWait, uNeon;
  varying vec3 vN, vV; varying vec4 vP; varying float vDist;
  void main() {
    float ndv = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0), a = vP.x / 6.2831853;
    float core = smoothstep(0.62, 0.97, ndv);
    if (uInk > 0.5) core = smoothstep(0.78, 0.45, abs(vP.z) + 0.5 * (vnoise(vec2(vP.x * 16.0, vP.z * 4.0)) - 0.5));
    if (uNeon > 0.5) core = smoothstep(0.50, 0.96, ndv);
    if (vP.y > 0.5) core = 0.12;
    // light wanders along the ring, slowly enough that nobody looks at it
    float drift = 1.0 + 0.16 * sin(vP.x * 2.0 - uTime * 0.7) + 0.08 * sin(vP.x * 3.0 + uTime * 0.45);
    // waiting for the other rift: dimmed, with one bright arc going round
    float arc = pow(fract(a - uTime * 0.16), 5.0) * smoothstep(1.0, 0.985, fract(a - uTime * 0.16));
    float bead = 0.0;
    if (uNeon > 0.5) { // an even tube; fine beads of light run round inside it, both ways
      float p1 = pow(0.5 + 0.5 * sin(vP.x * 19.0 - uTime * 2.3), 16.0), p2 = pow(0.5 + 0.5 * sin(vP.x * 11.0 + uTime * 1.5), 24.0), fine = vnoise(vec2(vP.x * 26.0 - uTime * 3.0, 3.0));
      drift = 0.84 + 0.26 * fine; bead = max(p1 * 0.7, p2) * core * (1.0 - 0.8 * uWait);
    }
    drift = mix(drift, 0.42 + 1.5 * arc, uWait);
    vec3 c = mix(mix(uColor, vec3(1.0), 0.05) * 1.05, mix(uColor, vec3(1.0), 0.52) * 2.7, core);
    if (uNeon > 0.5) c = mix(uColor * 1.05, mix(uColor, vec3(1.0), 0.16) * 1.45, core) + mix(uColor, vec3(1.0), 0.6) * 3.4 * bead; // coloured glass, white only where the light passes
    if (uInk > 0.5) c = mix(uColor * vec3(0.95, 0.95, 0.66) + 0.03, mix(uColor, vec3(1.0, 0.97, 0.70), 0.62) * 1.15, core) * mix(1.0, drift, uWait);
    else c *= drift;
    if (vP.y > 0.5) c = uColor * mix(uNeon > 0.5 ? 1.25 : 0.62, 0.8, uInk);
    c *= uGlow;
    gl_FragColor = vec4(mix(c, uFogColor, fogK(vDist) * 0.6), ${SIGNAL}.0);
  }`;

const haloVert = /* glsl */`
  ${ELLIPSE}
  varying float vS, vA, vDist;
  void main() {
    vec2 p, n; ellipse(position.x, p, n);
    vec4 c0 = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    float w = 1.0 + max(length(c0.xyz) - 4.0, 0.0) * 0.03;
    vS = position.y; vA = position.x;
    vec4 mv = modelViewMatrix * vec4(p + n * position.y * mix(1.0, w, step(0.0, position.y)), 0.0, 1.0); vDist = length(mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;
const haloFrag = /* glsl */`
  ${FOG}
  uniform vec3 uColor; uniform float uTime, uGlow, uInk, uWait, uNeon;
  varying float vS, vA, vDist;
  void main() {
    float s = max(vS, 0.0), edge = 1.0 - smoothstep(0.12, 0.46, s);
    float breathe = (0.92 + 0.08 * sin(uTime * 0.8 + vA)) * mix(1.0, 0.5, uWait);
    // the shade takes the white out of a sunlit wall so that the colour has something to sit on
    float a = (0.55 * exp(-s * 15.0) + 0.12 * exp(-s * 5.0)) * edge;
    vec3 glow = uColor * (0.46 * exp(-s * 13.0) + 0.12 * exp(-s * 4.5)) * edge * breathe;
    if (uNeon > 0.5) { a = 0.42 * exp(-s * 11.0) * edge; glow = uColor * (0.28 * exp(-s * 13.0) + 0.095 * exp(-s * 3.4)) * edge * breathe; }
    float f = fogK(vDist) * 0.8;
    gl_FragColor = vec4(mix(glow * min(uGlow, 2.0), uFogColor * a, f), a);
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
  uniform vec3 uColor; uniform float uTime, uGlow, uAperture, uFlash, uWait, uLimit, uInk;
  varying vec2 vQ; varying float vDist; varying vec3 vE;
  void main() {
    float r = length(vQ), ap = uAperture * 1.06, cut = ap <= 0.0 ? 1.0 : smoothstep(-0.012, 0.012, r - ap);
    if (cut <= 0.003 || r > 1.02) discard;
    vec2 par = vE.xy / max(abs(vE.z), 0.35);
    // a dark pane with some depth: the inside of the ring lights its rim, faint veils slide behind it
    float veil = vnoise(vQ * 1.7 + par * 0.35 + uTime * vec2(0.05, -0.07)) * vnoise(vQ * 3.1 - par * 0.2 - uTime * 0.06);
    vec3 c = uColor * (0.030 + 0.16 * veil + 0.34 * pow(r, 7.0));
    // two rings travel inwards and fade: "waiting"
    for (int i = 0; i < 2; i++) { float q = fract(uTime * 0.2 + float(i) * 0.5), d = (r - (1.0 - q * 0.92)) * 26.0; c += uColor * exp(-d * d) * sin(q * 3.14159) * 0.55 * uWait; }
    if (uLimit > 0.5) c = mix(uFogColor * 0.45 + 0.01, uColor * 0.25, 0.25 + 0.5 * pow(r, 5.0));
    c += mix(uColor, vec3(1.0), 0.5) * ((ap > 0.0 ? 2.6 * exp(-max(r - ap, 0.0) * 22.0) : 0.0) + uFlash * 1.6);
    gl_FragColor = vec4(mix(c * uGlow, uFogColor, fogK(vDist) * 0.6 * (1.0 - uInk)), uLimit > 0.5 ? 1.0 : cut * mix(1.0, 0.93, uWait * (1.0 - uInk)));
  }`;

// Lies on the floor cells in front of a rift in a wall. The reflected ray meets the plane of the rift; the nearer that point is to the ring, the brighter.
const floorVert = /* glsl */`
  varying vec3 vW; void main() { vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
const floorFrag = /* glsl */`
  ${FOG}
  uniform vec3 uColor, uAt, uNor, uRig, uUpv; uniform vec2 uOpen; uniform float uGlow, uWait; varying vec3 vW;
  void main() {
    vec3 eye = vW - cameraPosition, P = vW - uAt; float dist = length(eye), away = dot(P, uNor), side = dot(P, uRig); vec3 V = eye / dist;
    vec3 c = vec3(0.10 * exp(-dot(P, P) * 0.42)); // light of the tube itself
    vec3 R = vec3(V.x, -V.y, V.z); float k = dot(R, uNor);
    if (V.y < -0.001 && k < -0.001) {
      float t = -away / k; vec3 H = P + R * t; vec2 r = vec2(${RX.toFixed(3)}, ${RY.toFixed(3)}) * uOpen, q = vec2(dot(H, uRig), dot(H, uUpv));
      float f = length(q / r), d = abs(f * (f - 1.0)) / max(length(q / (r * r)), 1e-3), rough = 0.030 + 0.045 * t, shine = mix(0.16, 1.0, pow(1.0 + V.y, 3.0));
      c += (0.040 / rough * exp(-d * d / (rough * rough)) + 0.10 * exp(-d * 4.0)) * shine;
    }
    c *= uColor * min(uGlow, 2.0) * mix(1.0, 0.55, uWait) * smoothstep(0.0, 0.05, away) * (1.0 - smoothstep(5.0, 7.0, away)) * (1.0 - smoothstep(2.2, 3.4, abs(side))) * (1.0 - fogK(dist) * 0.8);
    gl_FragColor = vec4(c, 0.0);
  }`;

const outVert = /* glsl */`
  ${ELLIPSE}
  varying float vA, vDist;
  void main() {
    vec2 p, n; ellipse(position.x, p, n); vA = position.x;
    float d = length((modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz);
    vec4 mv = modelViewMatrix * vec4(p + n * position.y * (0.022 + d * 0.0026), 0.02, 1.0); vDist = d;
    gl_Position = projectionMatrix * mv;
  }`;
const outFrag = /* glsl */`
  uniform vec3 uColor; uniform float uTime, uInk;
  varying float vA, vDist;
  void main() {
    float dash = 0.55 + 0.45 * smoothstep(-0.2, 0.2, sin(vA * 24.0 - uTime * 1.5));
    gl_FragColor = vec4(uColor * 0.34 * dash * smoothstep(0.8, 2.5, vDist) * mix(1.0, 2.4, uInk), 0.8 * uInk * dash * smoothstep(0.8, 2.5, vDist));
  }`;

function rimGeometry(id: RiftId): BufferGeometry {
  const pos: number[] = [], aux: number[] = [], idx: number[] = [], TAU = Math.PI * 2;
  const grid = (n: number, m: number, f: (i: number, j: number) => void) => {
    const o = pos.length / 3;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) f(i, j);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = o + i * (m + 1) + j, b = a + m + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  };
  grid(160, 10, (i, j) => { pos.push(i / 160 * TAU, j / 10 * TAU, 0); aux.push(0, 0, 0); });
  // one tick for A, two for B: the rifts can be told apart without seeing colours
  for (const th of id === 'a' ? [Math.PI / 2] : [Math.PI / 2 - 0.07, Math.PI / 2 + 0.07]) {
    const o = pos.length / 3; for (const [t, q] of [[-0.015, 0.078], [0.015, 0.078], [0.015, 0.185], [-0.015, 0.185]]) { pos.push(th, 0, 1); aux.push(t, q, 0.006); }
    idx.push(o, o + 2, o + 1, o, o + 3, o + 2);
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
  uOpen = { value: new Vector2(1, 1) }; uGlow = { value: 1 }; uAperture = { value: 0 }; uFlash = { value: 0 }; uWait = { value: 0 };
  private mats: ShaderMaterial[];
  constructor(id: RiftId, g: Geo, look: Look) {
    const ink = look === 'ink';
    const { uTime, uFogColor, uFogDensity } = shared, uColor = { value: RIFT_COLOR[id] };
    const uniforms = { uNeon: { value: look === 'meridian' ? 1 : 0 }, uTime, uFogColor, uFogDensity, uColor, uInk: { value: ink ? 1 : 0 }, uLimit: { value: 0 }, uWait: this.uWait, uOpen: this.uOpen, uGlow: this.uGlow, uAperture: this.uAperture, uFlash: this.uFlash };
    const mk = (vertexShader: string, fragmentShader: string, o: object) => { const m = new ShaderMaterial({ vertexShader, fragmentShader, toneMapped: false, ...o }); m.uniforms = uniforms; return m; };
    const po = { polygonOffset: true, polygonOffsetFactor: -2 };
    const rim = mk(rimVert, rimFrag, { side: DoubleSide });
    const halo = mk(haloVert, haloFrag, { transparent: true, premultipliedAlpha: true, depthWrite: false, ...po, polygonOffsetUnits: -8 });
    const mem = mk(memVert, memFrag, { transparent: true, depthWrite: false, ...po, polygonOffsetUnits: -14 });
    const out = mk(outVert, outFrag, { transparent: true, depthWrite: false, depthFunc: GreaterDepth, premultipliedAlpha: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor, /* drawn before the edge code is closed (ink.ts) */ side: DoubleSide, ...po, polygonOffsetFactor: -4, polygonOffsetUnits: -40 });
    this.mats = [rim, halo, mem, out];
    this.rim = new Mesh(g.rim, rim); this.halo = new Mesh(g.halo, halo); this.mem = new Mesh(g.mem, mem); this.out = new Mesh(g.out, out);
    this.out.renderOrder = -2e9; this.mem.renderOrder = -3; this.halo.renderOrder = -2;
    this.group.matrixAutoUpdate = false; this.group.visible = false;
    for (const m of [this.out, this.mem, this.halo, this.rim]) { m.matrixAutoUpdate = false; this.group.add(m); }
  }
  place(r: RiftState) { riftFrame(r, this.group.matrix); this.group.matrixWorldNeedsUpdate = true; }
  dispose() { for (const m of this.mats) m.dispose(); }
}

/** The mirror image of a rift in the floor in front of it: one square per floor cell, so it never hangs over an edge. */
class FloorShine {
  readonly mesh: Mesh; private born = -1; private at = new Vector3(1e9, 0, 0); private pos = new BufferAttribute(new Float32Array(MAX_CELLS * 12), 3);
  constructor(id: RiftId, s: RiftSet, private grid: LevelBuilder) {
    const g = new BufferGeometry(), idx: number[] = []; for (let i = 0; i < MAX_CELLS; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    g.setAttribute('position', this.pos); g.setIndex(idx); g.setDrawRange(0, 0);
    const m = new ShaderMaterial({ vertexShader: floorVert, fragmentShader: floorFrag, transparent: true, premultipliedAlpha: true, depthWrite: false, toneMapped: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -6 });
    m.uniforms = { uFogColor: shared.uFogColor, uFogDensity: shared.uFogDensity, uColor: { value: RIFT_COLOR[id] }, uOpen: s.uOpen, uGlow: s.uGlow, uWait: s.uWait, uAt: { value: new Vector3() }, uNor: { value: new Vector3() }, uRig: { value: new Vector3() }, uUpv: { value: new Vector3() } };
    this.mesh = new Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = -2; this.mesh.visible = false;
  }
  update(r: RiftState) {
    this.mesh.visible = r.open && Math.abs(r.normal.y) < 0.5; if (!this.mesh.visible) return;
    const u = (this.mesh.material as ShaderMaterial).uniforms; u.uAt.value.copy(r.pos); u.uNor.value.copy(r.normal); u.uRig.value.copy(r.right); u.uUpv.value.copy(r.up);
    if (r.bornAt === this.born && this.at.distanceToSquared(r.pos) < 1e-4) return;
    this.born = r.bornAt; this.at.copy(r.pos); const { grid } = this, x0 = r.pos.x + r.normal.x * 0.5, z0 = r.pos.z + r.normal.z * 0.5; let y = Math.floor(r.pos.y), n = 0;
    for (let i = 0; i < 5 && !grid.isSolid(Math.floor(x0), y - 1, Math.floor(z0)); i++) y--;
    for (let z = Math.floor(z0) - 7; z <= z0 + 7; z++) for (let x = Math.floor(x0) - 7; x <= x0 + 7; x++) {
      const dx = x + 0.5 - r.pos.x, dz = z + 0.5 - r.pos.z, away = dx * r.normal.x + dz * r.normal.z, side = Math.abs(dx * r.right.x + dz * r.right.z);
      if (away < -0.5 || away > 7 || side > 3.6 || n >= MAX_CELLS || grid.isSolid(x, y, z) || !grid.isSolid(x, y - 1, z)) continue;
      const o = n++ * 4, h = y + 0.002; this.pos.setXYZ(o, x, h, z); this.pos.setXYZ(o + 1, x, h, z + 1); this.pos.setXYZ(o + 2, x + 1, h, z + 1); this.pos.setXYZ(o + 3, x + 1, h, z);
    }
    this.pos.needsUpdate = true; this.mesh.geometry.setDrawRange(0, n * 6); this.mesh.visible = n > 0;
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as ShaderMaterial).dispose(); }
}
const MAX_CELLS = 72;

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
  private floor: Record<RiftId, FloorShine> | null = null;
  private limit: Record<RiftId, ShaderMaterial>; readonly limitObj: Mesh;

  constructor(private gl: WebGLRenderer, private scene: Scene, look: Look = 'bureau', grid?: LevelBuilder) {
    const halo = ringGeometry([-0.02, 0, 0.05, 0.11, 0.2, 0.32, 0.46]), mem = discGeometry(), out = ringGeometry([0, 1]);
    this.geo = { a: { rim: rimGeometry('a'), halo, mem, out }, b: { rim: rimGeometry('b'), halo, mem, out } };
    const pair = <T>(f: (id: RiftId) => T): Record<RiftId, T> => ({ a: f('a'), b: f('b') });
    this.live = pair((id) => new RiftSet(id, this.geo[id], look)); this.ghost = pair((id) => new RiftSet(id, this.geo[id], look));
    this.limit = pair((id) => {
      const m = new ShaderMaterial({ vertexShader: memVert, fragmentShader: memFrag, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -8 });
      const u = (this.live[id].mem.material as ShaderMaterial).uniforms; m.uniforms = { ...u, uAperture: { value: 0 }, uFlash: { value: 0 }, uGlow: { value: 1 }, uWait: { value: 0 }, uLimit: { value: 1 } }; return m;
    });
    this.limitObj = new Mesh(mem, this.limit.a); this.limitObj.matrixWorldAutoUpdate = false;
    for (const s of [this.live, this.ghost]) for (const id of ['a', 'b'] as const) this.group.add(s[id].group);
    for (const id of ['a', 'b'] as const) { this.ghost[id].out.visible = false; }
    if (look === 'meridian' && grid) { this.floor = pair((id) => new FloorShine(id, this.live[id], grid)); this.group.add(this.floor.a.mesh, this.floor.b.mesh); }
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
      if (r.open) s.place(r); this.floor?.[id].update(r);
      L.open = r.open; L.born = r.bornAt; if (r.open) L.m.copy(s.group.matrix);
      s.group.visible = r.open;
      if (r.open) {
        const k = Math.max(0, time - r.bornAt);
        s.uOpen.value.set(k > 0.5 ? 1 : 0.35 + 0.65 * outBack(clamp01(k / 0.38)), k > 0.5 ? 1 : 0.6 + 0.4 * outCubic(clamp01(k / 0.16)));
        s.uGlow.value = 1 + 1.6 * Math.exp(-k * 6);
        const ap = both ? clamp01((time - pairBorn - 0.03) / 0.28) : 0;
        s.uAperture.value = ap * ap * (3 - 2 * ap); s.uFlash.value = Math.exp(-k * 9);
        s.uWait.value += ((both ? 0 : 1) - s.uWait.value) * (1 - Math.exp(-dt * (both ? 14 : 4)));
        s.mem.visible = s.uAperture.value < 1;
      }
      this.ghostT[id] += dt;
      const q = this.ghostT[id] / 0.24; g.group.visible = q < 1;
      if (q < 1) { g.uOpen.value.set(Math.max(0.01, 1 - outCubic(q)), Math.max(0.01, 1 - q ** 2.2)); g.uGlow.value = 1 + q * 1.5; g.mem.matrix.makeScale(g.uOpen.value.x, g.uOpen.value.y, 1); g.mem.matrixWorldNeedsUpdate = true; }
    }
  }

  dispose() {
    this.scene.remove(this.group);
    for (const id of ['a', 'b'] as const) { this.live[id].dispose(); this.ghost[id].dispose(); this.limit[id].dispose(); this.floor?.[id].dispose(); for (const g of Object.values(this.geo[id])) g.dispose(); }
  }
}
