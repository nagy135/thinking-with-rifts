// One pooled, stateless GPU particle system: the CPU writes a spawn record, the vertex shader does the rest. One draw call per view.
import {
  BufferAttribute, Color, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector3, type Scene,
} from 'three';
import { FOG, shared } from './glsl';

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
      mv = viewMatrix * vec4(aPos.xyz + n * 0.03 + (u * position.x + w * position.y) * aCol.w * (1.0 - (1.0 - k) * (1.0 - k) * (1.0 - k)), 1.0);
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
  varying vec2 vQ; varying vec4 vC; varying float vKind, vDist;
  void main() {
    float r = length(vQ), f = 1.0 - fogK(vDist) * 0.8; vec4 o;
    if (vKind < 0.5) { float g = exp(-r * r * 5.0) - 0.0067; o = vec4(vC.rgb * max(g, 0.0) * vC.a, 0.0); }
    else if (vKind < 1.5) { float g = exp(-vQ.y * vQ.y * 5.0) * (1.0 - vQ.x * vQ.x); o = vec4(vC.rgb * g * vC.a * smoothstep(1.0, 0.7, abs(vQ.y)), 0.0); }
    else if (vKind < 2.5) { float g = smoothstep(1.0, 0.0, r) * vC.a * 0.17; o = vec4(vC.rgb * g, g); }
    else if (vKind < 3.5) { float g = step(max(abs(vQ.x), abs(vQ.y)), 0.92); o = vec4(vC.rgb * g * (0.35 + vC.a), 0.0) * smoothstep(0.0, 0.2, vC.a); }
    else if (vKind < 4.5) { float g = exp(-vQ.y * vQ.y * 6.0) * smoothstep(-1.0, 0.4, vQ.x) * vC.a; o = vec4(vC.rgb * g * 0.45 + vec3(0.8) * exp(-vQ.y * vQ.y * 60.0) * g, g * 0.75); }
    else { float g = exp(-pow((r - 0.86) * 11.0, 2.0)); o = vec4(vC.rgb * g * vC.a, 0.0); }
    if (max(o.r, max(o.g, max(o.b, o.a))) < 0.0008) discard;
    gl_FragColor = o * f;
  }`;

const moteVert = /* glsl */`
  attribute vec4 aSeed; uniform float uTime; uniform vec3 uBox; varying vec2 vQ; varying float vA;
  void main() {
    // a periodic lattice fixed in the world, drawn around whichever eye is looking: the same motes on both sides of a crossing
    vec3 w = aSeed.xyz * uBox + vec3(sin(uTime * 0.13 + aSeed.w * 40.0), uTime * -0.02 + sin(uTime * 0.09 + aSeed.w * 70.0) * 0.4, cos(uTime * 0.11 + aSeed.w * 90.0)) * 0.7;
    vec3 p = w + uBox * floor((cameraPosition - w) / uBox + 0.5);
    vec4 mv = viewMatrix * vec4(p, 1.0); float d = length(mv.xyz);
    vQ = position.xy; vA = smoothstep(0.35, 1.4, d) * (1.0 - smoothstep(6.0, uBox.x * 0.5, d)) * (0.4 + 0.6 * sin(uTime * (0.3 + aSeed.w) + aSeed.w * 80.0) * sin(uTime * 0.21 + aSeed.w * 33.0));
    mv.xy += position.xy * (0.0035 + 0.006 * aSeed.w * aSeed.w + d * 0.0006); gl_Position = vA > 0.004 ? projectionMatrix * mv : vec4(0.0, 0.0, 2.0, 1.0);
  }`;
const moteFrag = /* glsl */`
  uniform vec3 uTint; varying vec2 vQ; varying float vA;
  void main() { float g = max(exp(-dot(vQ, vQ) * 4.0) - 0.018, 0.0); gl_FragColor = vec4(uTint * g * vA, 0.0); }`;

function quad(): InstancedBufferGeometry { const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; }

export interface Spawn {
  kind: number; pos: Vector3; vel?: Vector3; life: number; color: Color; size: number;
  /** HDR multiplier of the colour */
  power?: number; drag?: number; acc?: Vector3; grow?: number; delay?: number;
}
const ZERO = new Vector3();

export class Particles {
  readonly mesh: Mesh; readonly motes: Mesh;
  private g: InstancedBufferGeometry; private at: InstancedBufferAttribute[]; private head = 0; private until = 0; private lo = Infinity; private hi = -1; private wrapped = false;
  constructor(private scene: Scene, private cap = 3072, motes = 420) {
    this.g = quad(); this.g.instanceCount = cap;
    this.at = ['aPos', 'aVel', 'aCol', 'aMisc', 'aAcc'].map((n) => { const a = new InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(DynamicDrawUsage); this.g.setAttribute(n, a); return a; });
    for (let i = 0; i < cap; i++) { this.at[0].setW(i, -100); this.at[1].setW(i, 1); }
    const m = new ShaderMaterial({ vertexShader: vert, fragmentShader: frag, transparent: true, premultipliedAlpha: true, depthWrite: false, side: DoubleSide, forceSinglePass: true, toneMapped: false });
    m.uniforms = { uTime: shared.uTime, uFogColor: shared.uFogColor, uFogDensity: shared.uFogDensity };
    this.mesh = new Mesh(this.g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 50; this.mesh.visible = false; this.mesh.matrixAutoUpdate = false;
    const q = quad(), s = new Float32Array(motes * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); q.setAttribute('aSeed', new InstancedBufferAttribute(s, 4)); q.instanceCount = motes;
    const mm = new ShaderMaterial({ vertexShader: moteVert, fragmentShader: moteFrag, transparent: true, premultipliedAlpha: true, depthWrite: false, toneMapped: false });
    mm.uniforms = { uTime: shared.uTime, uBox: { value: new Vector3(18, 18, 18) }, uTint: { value: new Color(0.5, 0.5, 0.5) } };
    this.motes = new Mesh(q, mm); this.motes.frustumCulled = false; this.motes.renderOrder = 51; this.motes.matrixAutoUpdate = false; this.motes.visible = motes > 0;
    scene.add(this.mesh, this.motes);
  }
  setMoteTint(c: Color, power: number) { ((this.motes.material as ShaderMaterial).uniforms.uTint.value as Color).copy(c).multiplyScalar(power); }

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
  dispose() { this.scene.remove(this.mesh, this.motes); for (const m of [this.mesh, this.motes]) { m.geometry.dispose(); (m.material as ShaderMaterial).dispose(); } }
}
