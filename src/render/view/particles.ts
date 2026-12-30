// One pooled, stateless GPU particle system: the CPU writes a spawn record, the vertex shader does the rest. One draw call per view.
import {
  BufferAttribute, Color, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector3, type Scene,
} from 'three';
import type { LevelBuilder } from '../../level/builder';
import type { ThemeDef } from '../../level/types';
import { FOG, NOISE, shared } from './glsl';
import { EDGE_CODE } from './ink';

/** Looks: glow = soft dot, streak = stretched along its speed, dust = matte puff, shard = tumbling square, beam = tracer from pos along vel, ring = expanding circle in the plane of `down` */
export const KIND = { glow: 0, streak: 1, dust: 2, shard: 3, beam: 4, ring: 5 } as const;

const vert = /* glsl */`
  attribute vec4 aPos, aVel, aCol, aMisc, aAcc;    // pos+birth, vel+life, colour+size, kind drag seed grow, acceleration
  uniform float uTime; varying vec2 vQ; varying vec4 vC; varying float vKind, vDist;
  void main() {
    float t = uTime - aPos.w, k = t / aVel.w; vKind = aMisc.x; vQ = position.xy;
    if (k < 0.0 || k >= 1.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); vC = vec4(0.0); vDist = 0.0; return; }
    float drag = max(aMisc.y, 0.001), e = (1.0 - exp(-drag * t)) / drag;
    vec3 p = aPos.xyz + aVel.xyz * e + 0.5 * aAcc.xyz * t * t, v = aVel.xyz * exp(-drag * t) + aAcc.xyz * t;
    float size = aCol.w * (1.0 + aMisc.w * k), fade = (1.0 - k) * (1.0 - k) * (3.0 - 2.0 * (1.0 - k)) + 0.0;
    vec4 mv;
    if (vKind > 4.5) { // ring lying in the plane perpendicular to aAcc
      vec3 n = normalize(aAcc.xyz), u = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0, 1, 0) : vec3(1, 0, 0))), w = cross(n, u);
      float R = aCol.w * (1.0 - (1.0 - k) * (1.0 - k) * (1.0 - k)); vKind = 5.0 + R; // the fragment shader measures in metres
      mv = viewMatrix * vec4(aPos.xyz + n * 0.03 + (u * position.x + w * position.y) * R, 1.0);
    } else if (vKind > 3.5) { // tracer: a thread shoots out, hangs taut for a moment and is reeled in
      float head = min(t * aMisc.w, 1.0), tail = k * k * 0.9;
      vec3 a = (viewMatrix * vec4(aPos.xyz + aVel.xyz * min(tail, head), 1.0)).xyz, b = (viewMatrix * vec4(aPos.xyz + aVel.xyz * head, 1.0)).xyz;
      a.z = min(a.z, -0.02); b.z = min(b.z, -0.02);
      float s = position.x * 0.5 + 0.5; vec3 c = mix(a, b, s); vec2 d = b.xy / -b.z - a.xy / -a.z; d = length(d) > 1e-5 ? normalize(d) : vec2(1.0, 0.0);
      mv = vec4(c, 1.0); mv.xy += vec2(-d.y, d.x) * position.y * (aCol.w + -c.z * 0.0012);
    } else {
      mv = viewMatrix * vec4(p, 1.0); float pd = -mv.z * 0.0006;
      if (vKind > 0.5 && vKind < 1.5) {
        vec3 vv = mat3(viewMatrix) * v; float l = length(vv.xy); vec2 d = l > 1e-4 ? vv.xy / l : vec2(1.0, 0.0);
        mv.xy += d * position.x * (size + l * 0.022) + vec2(-d.y, d.x) * position.y * (size * 0.45 + pd);
      } else {
        float a = vKind > 2.5 ? aMisc.z * 6.3 + t * (aMisc.z - 0.5) * 14.0 : aMisc.z * 6.3; vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy;
        if (vKind > 2.5) q.y *= cos(t * (4.0 + aMisc.z * 9.0));
        mv.xy += q * (size + pd);
      }
    }
    vDist = length(mv.xyz); vC = vec4(aCol.rgb, fade); gl_Position = projectionMatrix * mv;
  }`;
const frag = /* glsl */`
  ${FOG}
  uniform float uInk; varying vec2 vQ; varying vec4 vC; varying float vKind, vDist;
  void main() {
    float r = length(vQ), f = 1.0 - fogK(vDist) * 0.8; vec4 o;
    if (vKind < 0.5) { float g = exp(-r * r * 5.0) - 0.0067; o = vec4(vC.rgb * max(g, 0.0) * vC.a, 0.0); }
    else if (vKind < 1.5) { float g = exp(-vQ.y * vQ.y * 5.0) * (1.0 - vQ.x * vQ.x); o = vec4(vC.rgb * g * vC.a * smoothstep(1.0, 0.7, abs(vQ.y)), 0.0); }
    else if (vKind < 2.5) { float g = smoothstep(1.0, 0.0, r) * vC.a * 0.17; o = vec4(vC.rgb * g, g); }
    else if (vKind < 3.5) { float g = step(max(abs(vQ.x), abs(vQ.y)), 0.92); o = vec4(vC.rgb * g * (0.35 + vC.a), 0.0) * smoothstep(0.0, 0.2, vC.a); }
    else if (vKind < 4.5) { float g = exp(-vQ.y * vQ.y * 6.0) * smoothstep(-1.0, 0.4, vQ.x) * vC.a; o = vec4(vC.rgb * g * 0.45 + vec3(0.8) * exp(-vQ.y * vQ.y * 60.0) * g, g * 0.75); }
    else { // a drawn circle, 3 cm wide whatever its size, in six arcs with fine ticks on the inside, and a little glow
      float R = vKind - 5.0, d = (r - 0.86) * R, px = max(fwidth(d), 1e-4), w = max(0.015, px * 0.6), a = atan(vQ.y, vQ.x) / 6.2831853 + 0.5, arc = r * R * 6.2831853;
      float gap = smoothstep(0.03, 0.05, (0.5 - abs(fract(a * 6.0) - 0.5)) / 6.0 * arc), line = smoothstep(w + px, w - px * 0.5, abs(d)) * gap * min(1.0, 0.015 / w + 0.35);
      float tk = (0.5 - abs(fract(a * 72.0) - 0.5)) / 72.0 * arc, tick = smoothstep(0.012 + px, 0.012, tk) * step(-0.13, d) * step(d, -0.05) * smoothstep(0.05, 0.015, px) * smoothstep(0.4, 1.0, R);
      o = vec4(vC.rgb * (line + tick * 0.45 + exp(-abs(d) * 16.0) * 0.10 * smoothstep(1.0, 0.93, r)) * vC.a, 0.0); }
    // light cannot be added to paper: in a print sparks and tracers are spots of colour
    if (uInk > 0.5 && (vKind < 1.5 || vKind > 2.5)) { float k = max(o.r, max(o.g, o.b)), a = smoothstep(0.12, 0.45, k); o = vec4(o.rgb / max(k, 1e-3) * 0.85 * a, a); }
    if (max(o.r, max(o.g, max(o.b, o.a))) < 0.0008) discard;
    gl_FragColor = o * f;
  }`;

const moteVert = /* glsl */`
  ${NOISE}
  attribute vec4 aSeed; uniform float uTime; uniform vec3 uBox, uSun; uniform float uShafts; varying vec2 vQ; varying float vA;
  void main() {
    // a periodic lattice fixed in the world, drawn around whichever eye is looking: the same motes on both sides of a crossing
    vec3 w = aSeed.xyz * uBox + vec3(sin(uTime * 0.13 + aSeed.w * 40.0), uTime * -0.02 + sin(uTime * 0.09 + aSeed.w * 70.0) * 0.4, cos(uTime * 0.11 + aSeed.w * 90.0)) * 0.7;
    vec3 p = w + uBox * floor((cameraPosition - w) / uBox + 0.5);
    vec4 mv = viewMatrix * vec4(p, 1.0); float d = length(mv.xyz);
    vQ = position.xy; vA = smoothstep(0.35, 1.4, d) * (1.0 - smoothstep(6.0, uBox.x * 0.5, d)) * (0.4 + 0.6 * sin(uTime * (0.3 + aSeed.w) + aSeed.w * 80.0) * sin(uTime * 0.21 + aSeed.w * 33.0));
    // dust shows where the sun comes in: bright lanes along its direction, little between them
    vec3 a = normalize(cross(uSun, vec3(0.31, 0.2, 0.93))), b = cross(uSun, a); vA *= mix(1.0, 0.18 + 1.9 * smoothstep(0.45, 0.72, vnoise(vec2(dot(p, a), dot(p, b)) * 0.42)), uShafts);
    mv.xy += position.xy * (0.0035 + 0.006 * aSeed.w * aSeed.w + d * 0.0006); gl_Position = vA > 0.004 ? projectionMatrix * mv : vec4(0.0, 0.0, 2.0, 1.0);
  }`;
const moteFrag = /* glsl */`
  uniform vec3 uTint; varying vec2 vQ; varying float vA;
  void main() { float g = max(exp(-dot(vQ, vQ) * 4.0) - 0.018, 0.0); gl_FragColor = vec4(uTint * g * vA, 0.0); }`;

// tidal: a few wide, very thin banks of mist that drift past the lamps
const mistVert = /* glsl */`
  attribute vec4 aSeed; uniform float uTime; uniform vec3 uBox; varying vec2 vQ; varying float vA, vS;
  void main() {
    vec3 w = aSeed.xyz * uBox + vec3(uTime * 0.11, sin(uTime * 0.07 + aSeed.w * 40.0) * 0.5, uTime * 0.05), p = w + uBox * floor((cameraPosition - w) / uBox + 0.5);
    vec4 mv = viewMatrix * vec4(p, 1.0); float d = length(mv.xyz), a = aSeed.w * 6.3 + uTime * 0.02 * (aSeed.w - 0.5);
    vQ = position.xy; vS = aSeed.w; vA = smoothstep(3.5, 8.0, d) * (1.0 - smoothstep(11.0, uBox.x * 0.5, d)); mv.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * vec2(3.4, 2.0) * (0.8 + 0.5 * aSeed.w);
    gl_Position = vA > 0.01 ? projectionMatrix * mv : vec4(0.0, 0.0, 2.0, 1.0);
  }`;
const mistFrag = /* glsl */`
  ${NOISE}
  uniform vec3 uTint; uniform float uTime; varying vec2 vQ; varying float vA, vS;
  void main() { float r = 1.0 - dot(vQ, vQ); if (r <= 0.0) discard; float g = r * r * smoothstep(0.2, 0.8, vnoise(vQ * 1.6 + vS * 50.0 + uTime * 0.05)) * vA * 0.11; gl_FragColor = vec4(uTint * g, g); }`;

// ink: sheets of paper, solid, so they get outlines like everything else. aAt = centre + seed
const sheetVert = /* glsl */`
  attribute vec4 aAt; uniform float uTime; varying vec3 vN; varying vec2 vQ; varying float vZ, vS;
  mat3 turn(vec3 k, float a) { float c = cos(a), s = sin(a), i = 1.0 - c; return mat3(c + k.x * k.x * i, k.y * k.x * i + k.z * s, k.z * k.x * i - k.y * s, k.x * k.y * i - k.z * s, c + k.y * k.y * i, k.z * k.y * i + k.x * s, k.x * k.z * i + k.y * s, k.y * k.z * i - k.x * s, c + k.z * k.z * i); }
  void main() {
    float s = aAt.w, t = uTime * (0.10 + 0.10 * s) + s * 90.0, curl = 0.10 * sin(t * 1.7);
    mat3 m = turn(normalize(vec3(sin(s * 91.0), cos(s * 57.0), sin(s * 23.0) + 0.2)), t * 1.3 + 0.8 * sin(t));
    vec3 q = vec3(position.x * 0.23, position.y * 0.33, 0.0); q.z = curl * (position.x * position.x + 0.5 * position.x * position.y);
    vec3 p = aAt.xyz + vec3(sin(t * 0.9), 0.6 * sin(t * 1.3 + 1.0), cos(t * 0.7)) * 0.75 + m * q;
    vN = m * normalize(vec3(-curl * 6.0 * position.x, 0.0, 1.0)); vQ = position.xy; vS = s; vec4 mv = viewMatrix * vec4(p, 1.0); vZ = length(mv.xyz); gl_Position = projectionMatrix * mv;
  }`;
const sheetFrag = /* glsl */`
  ${EDGE_CODE}
  varying vec3 vN; varying vec2 vQ; varying float vZ, vS;
  void main() {
    float l = 0.5 + 0.5 * dot(normalize(vN), normalize(vec3(0.4, 0.8, 0.3))) * (gl_FrontFacing ? 1.0 : -1.0), row = step(0.55, fract(vQ.y * 6.0)) * step(abs(vQ.x), 0.72) * step(abs(vQ.y), 0.8) * step(fract(vS * 13.0), 0.5) * smoothstep(9.0, 4.0, vZ);
    gl_FragColor = vec4(vec3(1.0, 0.93, 0.80) * (0.78 + 0.35 * smoothstep(0.2, 0.6, l)) * (1.0 - 0.55 * row), edgeCode(-3.0 - vS, vZ));
  }`;

/** Places in the open air of a level where a drifting sheet can never touch a wall. */
export function sheetSpots(level: LevelBuilder, n: number): Float32Array {
  const out: number[] = []; let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let k = 0; k < 6000 && out.length < n * 4; k++) {
    const x = 2 + rnd() * (level.nx - 4), y = 2 + rnd() * (level.ny - 4), z = 2 + rnd() * (level.nz - 4); let free = true;
    for (let i = -1; i <= 1 && free; i++) for (let j = -1; j <= 1 && free; j++) for (let l = -1; l <= 1 && free; l++) free = !level.isSolid(Math.floor(x + i * 1.2), Math.floor(y + j * 1.2), Math.floor(z + l * 1.2));
    if (free) out.push(x, y, z, rnd());
  }
  return new Float32Array(out);
}

function quad(): InstancedBufferGeometry { const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; }

export interface Spawn {
  kind: number; pos: Vector3; vel?: Vector3; life: number; color: Color; size: number;
  /** HDR multiplier of the colour */
  power?: number; drag?: number; acc?: Vector3; grow?: number; delay?: number;
}
const ZERO = new Vector3(), MIST = 24;

export class Particles {
  readonly mesh: Mesh; readonly motes: Mesh;
  private g: InstancedBufferGeometry; private at: InstancedBufferAttribute[]; private head = 0; private until = 0; private lo = Infinity; private hi = -1; private wrapped = false;
  constructor(private scene: Scene, private cap = 3072, motes = 420, theme?: ThemeDef) {
    this.g = quad(); this.g.instanceCount = cap;
    this.at = ['aPos', 'aVel', 'aCol', 'aMisc', 'aAcc'].map((n) => { const a = new InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(DynamicDrawUsage); this.g.setAttribute(n, a); return a; });
    for (let i = 0; i < cap; i++) { this.at[0].setW(i, -100); this.at[1].setW(i, 1); }
    const m = new ShaderMaterial({ vertexShader: vert, fragmentShader: frag, transparent: true, premultipliedAlpha: true, depthWrite: false, side: DoubleSide, forceSinglePass: true, toneMapped: false });
    m.uniforms = { uTime: shared.uTime, uFogColor: shared.uFogColor, uFogDensity: shared.uFogDensity, uInk: { value: theme?.look === 'ink' ? 1 : 0 } };
    this.mesh = new Mesh(this.g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 50; this.mesh.visible = false; this.mesh.matrixAutoUpdate = false;
    const q = quad(), s = new Float32Array(motes * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); q.setAttribute('aSeed', new InstancedBufferAttribute(s, 4)); q.instanceCount = motes;
    const mm = new ShaderMaterial({ vertexShader: moteVert, fragmentShader: moteFrag, transparent: true, premultipliedAlpha: true, depthWrite: false, toneMapped: false });
    mm.uniforms = { uTime: shared.uTime, uBox: { value: new Vector3(18, 18, 18) }, uTint: { value: new Color(0.5, 0.5, 0.5) }, uSun: { value: new Vector3(0, -1, 0) }, uShafts: { value: 0 } };
    const tint = mm.uniforms.uTint.value as Color;
    if (theme?.look === 'bureau') { tint.set(theme.sun?.color ?? '#ffd9a0').multiplyScalar(1.35); if (theme.sun) { (mm.uniforms.uSun.value as Vector3).set(...theme.sun.dir).normalize(); mm.uniforms.uShafts.value = 1; } }
    else if (theme?.look === 'meridian') { tint.set('#ffc673').multiplyScalar(1.1); if (theme.sun) { (mm.uniforms.uSun.value as Vector3).set(...theme.sun.dir).normalize(); mm.uniforms.uShafts.value = 0.7; } } // gold dust, more of it where the beams are
    else if (theme?.look === 'tidal') tint.set('#bfe6e0').multiplyScalar(0.45); else if (theme) q.instanceCount = 0; // no dust in a print
    this.motes = new Mesh(q, mm); this.motes.frustumCulled = false; this.motes.renderOrder = 51; this.motes.matrixAutoUpdate = false; this.motes.visible = motes > 0;
    scene.add(this.mesh, this.motes);
    if (theme?.look === 'tidal' && motes > 0) {
      const g = quad(), a = new Float32Array(MIST * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('aSeed', new InstancedBufferAttribute(a, 4)); g.instanceCount = MIST;
      const m = new ShaderMaterial({ vertexShader: mistVert, fragmentShader: mistFrag, transparent: true, premultipliedAlpha: true, depthWrite: false, toneMapped: false });
      m.uniforms = { uTime: shared.uTime, uBox: { value: new Vector3(28, 14, 28) }, uTint: { value: new Color(theme.fog.color).lerp(new Color('#b9d6d2'), 0.5) } }; this.extra(g, m).renderOrder = 49;
    }
  }
  private more: Mesh[] = [];
  private extra(g: InstancedBufferGeometry, m: ShaderMaterial): Mesh { const o = new Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; this.more.push(o); this.motes.add(o); return o; }
  addSheets(at: Float32Array) {
    const N = 4, pos: number[] = [], idx: number[] = [], g = new InstancedBufferGeometry();
    for (let j = 0; j <= 1; j++) for (let i = 0; i <= N; i++) pos.push(i / N * 2 - 1, j * 2 - 1, 0);
    for (let i = 0; i < N; i++) idx.push(i, i + 1, i + N + 2, i, i + N + 2, i + N + 1);
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.setAttribute('aAt', new InstancedBufferAttribute(at, 4)); g.instanceCount = at.length / 4;
    const m = new ShaderMaterial({ vertexShader: sheetVert, fragmentShader: sheetFrag, side: DoubleSide, toneMapped: false }); m.uniforms = { uTime: shared.uTime }; this.extra(g, m);
  }

  emit(s: Spawn) {
    const i = this.head, v = s.vel ?? ZERO, a = s.acc ?? ZERO, p = s.power ?? 1, t = shared.uTime.value + (s.delay ?? 0), [A, B, C, D, E] = this.at;
    A.setXYZW(i, s.pos.x, s.pos.y, s.pos.z, t); B.setXYZW(i, v.x, v.y, v.z, s.life); C.setXYZW(i, s.color.r * p, s.color.g * p, s.color.b * p, s.size);
    D.setXYZW(i, s.kind, s.drag ?? 0, Math.random(), s.grow ?? 0); E.setXYZW(i, a.x, a.y, a.z, 0);
    this.lo = Math.min(this.lo, i); this.hi = Math.max(this.hi, i); this.until = Math.max(this.until, t + s.life);
    this.head = (i + 1) % this.cap; if (this.head === 0) this.wrapped = true;
  }
  update() {
    this.mesh.visible = shared.uTime.value < this.until;
    if (this.hi < 0) return;
    for (const a of this.at) { a.clearUpdateRanges(); a.addUpdateRange(this.lo * 4, (this.hi - this.lo + 1) * 4); a.needsUpdate = true; }
    this.g.instanceCount = this.wrapped ? this.cap : this.head; this.lo = Infinity; this.hi = -1;
  }
  dispose() { this.scene.remove(this.mesh, this.motes); for (const m of [this.mesh, this.motes, ...this.more]) { m.geometry.dispose(); (m.material as ShaderMaterial).dispose(); } }
}
