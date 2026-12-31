// Co-op: finding each other. A small mark over the other player's head, and what the two point at. Both also show through walls, only fainter.
import { BufferAttribute, Color, DynamicDrawUsage, DoubleSide, GreaterDepth, InstancedBufferAttribute, InstancedBufferGeometry, LessEqualDepth, Mesh, ShaderMaterial, Vector3, type PerspectiveCamera, type Scene } from 'three';
import type { Slot } from '../../level/types';
import { PLAYER_H, type MateState, type WorldView } from '../../sim/state';
import { shared } from './glsl';
import { RIFT_COLOR } from './rifts';

/** seen by the player's own eye only, not in views through rifts */
export const LAYER_EYE = 2;
export const slotColor = (s: Slot): Color => RIFT_COLOR[s ? 'b' : 'a'];
/** seconds a mark stays */
export const MARK_T = 6;

const p = new Vector3(), v = new Vector3(), n = new Vector3();
/** a little above the head */
const over = (w: WorldView, m: MateState, out: Vector3) => { out.copy(m.prevPos).lerp(m.pos, w.alpha); if (m.prevPos.distanceToSquared(m.pos) > 4) out.copy(m.pos); return out.addScaledVector(m.down, -((m.h || PLAYER_H) / 2 + 0.14)); };

export interface MateSpot { /** screen, -1..1; also outside of that, and behind the eye it still says which way to turn */ x: number; y: number; behind: boolean; /** metres */ dist: number }
/** Where the other player is on the screen; null = nobody there. Dead ones count: they are back in a moment */
export function mateOnScreen(camera: PerspectiveCamera, world: WorldView): MateSpot | null {
  const m = world.mate; if (!m || !m.here) return null;
  return over(world, m, p), onScreen(camera, p);
}
/** changes `p` */
function onScreen(camera: PerspectiveCamera, p: Vector3): MateSpot {
  const dist = p.distanceTo(v.setFromMatrixPosition(camera.matrixWorld)); p.applyMatrix4(camera.matrixWorldInverse); const w = Math.max(Math.abs(p.z), 1e-3), e = camera.projectionMatrix.elements;
  return { x: p.x * e[0] / w, y: p.y * e[5] / w, behind: p.z >= 0, dist };
}

// kinds: 0 ring on a surface, 1 tick and beam standing on it, 2 / 3 lozenge over the head of slot 0 / 1, 4 chevron over a mark
const vert = /* glsl */`
  attribute vec4 aPos, aDir, aCol; uniform float uFar, uSeen; varying vec2 vQ; varying vec4 vC; varying float vKind, vPx;
  void main() {
    vec3 at = aPos.xyz, d = aDir.xyz; float s = aDir.w, far = distance(cameraPosition, at), a = aCol.a; vKind = aPos.w; vQ = position.xy; vec3 q; vec4 mv;
    if (vKind < 0.5) { // lies on the surface, a little towards the eye; far away it grows, so that it stays a ring
      vec3 u = normalize(cross(d, abs(d.y) < 0.9 ? vec3(0, 1, 0) : vec3(1, 0, 0))), w = cross(d, u); vPx = max(s, far * 0.024) * 1.3; q = at + (u * position.x + w * position.y) * vPx; q += normalize(cameraPosition - q) * min(0.06, 0.015 + far * 0.003); mv = viewMatrix * vec4(q, 1.0);
    } else if (vKind < 1.5) {
      float k = position.y * 0.5 + 0.5; q = at + d * k * s; vec3 side = normalize(cross(d, cameraPosition - q) + 1e-6); vPx = s; mv = viewMatrix * vec4(q + side * position.x * max(0.045, far * 0.0045), 1.0);
    } else { // same size on the screen however far
      float r = max(far, 1.6) * s; vPx = 1.0; q = at + d * (r * 0.95 + 0.04); mv = viewMatrix * vec4(q, 1.0); vec2 ax = vec2(0.0, 1.0);
      if (vKind > 3.5) { vec2 t = (mat3(viewMatrix) * d).xy; float l = length(t); ax = l > 0.25 ? t / l : ax; }
      mv.xy += (vec2(ax.y, -ax.x) * position.x + ax * position.y) * r;
      if (vKind < 3.5) { float off = smoothstep(4.5, 11.0, far); a *= uFar > 0.5 ? mix(1.0, off, uSeen) : off; } // near and in plain sight nobody needs it
    }
    vC = vec4(aCol.rgb, a); gl_Position = a > 0.004 ? projectionMatrix * mv : vec4(0.0, 0.0, 2.0, 1.0);
  }`;
const frag = /* glsl */`
  uniform float uFar; varying vec2 vQ; varying vec4 vC; varying float vKind, vPx;
  float ln(float d, float w) { float px = max(fwidth(d), 1e-5); w = max(w, px * 0.7); return smoothstep(w + px, w - px * 0.4, abs(d)); }
  void main() {
    float line = 0.0, glow = 0.0;
    if (vKind < 0.5) { float r = length(vQ) * 1.3, d = (r - 1.0) * vPx / 1.3; line = max(ln(d, 0.024), smoothstep(0.10, 0.06, r)); vec2 k = abs(vQ) * 1.3; float t = min(k.x, k.y), o = max(k.x, k.y); line = max(line, ln(t * vPx / 1.3, 0.015) * step(0.72, o) * step(o, 1.0)); glow = exp(-abs(d) * 14.0) * smoothstep(1.3, 1.05, r) + 0.35 * smoothstep(1.0, 0.0, r); }
    else if (vKind < 1.5) { float y = (vQ.y * 0.5 + 0.5) * vPx, x = abs(vQ.x), px = fwidth(vQ.x), body = smoothstep(0.42, 0.40, y), up = pow(max(0.0, 1.0 - y / vPx), 1.6); line = smoothstep(0.24 + px, 0.24, x) * body + smoothstep(0.10 + px, 0.10, x) * up * 0.7; glow = exp(-x * x * 9.0) * (body * 0.8 + up * 0.6) * (1.0 - x); }
    else if (vKind < 3.5) { vec2 q = abs(vQ); float d = q.x * 1.55 + q.y - 0.62; line = ln(d, 0.05); float bar = vKind < 2.5 ? q.y : abs(q.y - 0.11); line = max(line, smoothstep(0.05 + fwidth(bar), 0.05, bar) * smoothstep(0.13, 0.10, q.x)); glow = exp(-max(d, 0.0) * 6.5) * smoothstep(1.0, 0.6, length(vQ)); }
    else { float x = abs(vQ.x), d = vQ.y + 0.42 - x * 0.75; line = ln(d * 0.8, 0.075) * smoothstep(0.52, 0.48, x); glow = exp(-abs(d) * 5.0) * smoothstep(0.9, 0.3, length(vQ + vec2(0.0, 0.2))) * 0.8; }
    float a = vC.a * (uFar > 0.5 ? 0.6 : 1.0); line = clamp(line, 0.0, 1.0);
    // covers what is behind as well as adding light, so it reads on pale marble too
    vec4 o = vec4(vC.rgb * (line * 1.05 + glow * 0.10), clamp(line * 0.98 + glow * 0.5, 0.0, 1.0)) * a; if (o.a < 0.003) discard; gl_FragColor = o;
  }`;

interface Mark { pos: Vector3; normal: Vector3; born: number }
const MAX = 13;
export class MateSigns {
  private g = new InstancedBufferGeometry(); private at: InstancedBufferAttribute[]; private near: Mesh; private far: Mesh; /** of slot 0 and 1, then the echo of each */ private marks: (Mark | null)[] = [null, null, null, null]; private n = 0; private seen = 0; private clear = false; private tick = 0; private shown = 0;
  constructor(private scene: Scene) {
    this.g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); this.g.setIndex([0, 1, 2, 0, 2, 3]);
    this.at = ['aPos', 'aDir', 'aCol'].map((k) => { const a = new InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(DynamicDrawUsage); this.g.setAttribute(k, a); return a; });
    const uSeen = { value: 0 }, make = (far: boolean) => { const m = new ShaderMaterial({ vertexShader: vert, fragmentShader: frag, transparent: true, premultipliedAlpha: true, depthWrite: false, depthFunc: far ? GreaterDepth : LessEqualDepth, side: DoubleSide, forceSinglePass: true, toneMapped: false }); m.uniforms = { uFar: { value: far ? 1 : 0 }, uSeen }; const o = new Mesh(this.g, m); o.name = 'mate-signs'; o.frustumCulled = false; o.matrixAutoUpdate = false; o.visible = false; o.renderOrder = far ? 60 : 61; if (far) o.layers.set(LAYER_EYE); scene.add(o); return o; };
    this.uSeen = uSeen; this.far = make(true); this.near = make(false);
  }
  private uSeen: { value: number };
  /** a new mark takes the place of the last one and of its echo */
  mark(by: Slot, pos: Vector3, normal: Vector3, echo = false) { if (!echo) this.marks[by + 2] = null; this.marks[by + (echo ? 2 : 0)] = { pos: pos.clone(), normal: normal.clone().normalize(), born: shared.uTime.value }; }
  /** what the other one points at right now: the place meant, not its picture on a board */
  spot(w: WorldView, camera: PerspectiveCamera): MateSpot | null { const s = w.mate?.slot, k = s === undefined ? null : this.marks[s + 2] ?? this.marks[s]; return k ? onScreen(camera, p.copy(k.pos)) : null; }
  private put(kind: number, at: Vector3, d: Vector3, size: number, c: Color, a: number) { const i = this.n++, [P, D, C] = this.at; P.setXYZW(i, at.x, at.y, at.z, kind); D.setXYZW(i, d.x, d.y, d.z, size); C.setXYZW(i, c.r, c.g, c.b, a); }
  private flush() { this.near.visible = this.far.visible = this.n > 0; this.g.instanceCount = this.n; if (this.n) for (const a of this.at) a.needsUpdate = true; }
  update(dt: number, w: WorldView, camera: PerspectiveCamera) {
    this.n = 0; const m = w.mate, t = shared.uTime.value; this.shown += ((m?.here && !m.dead ? 1 : 0) - this.shown) * (1 - Math.exp(-dt * 7));
    if (m && this.shown > 0.01) { over(w, m, p); if (--this.tick < 0) { this.tick = 7; this.clear = this.sight(w, v.setFromMatrixPosition(camera.matrixWorld), p); } this.seen += ((this.clear ? 1 : 0) - this.seen) * (1 - Math.exp(-dt * 6)); this.uSeen.value = this.seen; this.put(2 + m.slot, p, n.copy(m.down).negate(), 0.026, slotColor(m.slot), 0.85 * this.shown); }
    for (const [i, k] of this.marks.entries()) { if (!k) continue; const age = t - k.born; if (age < 0 || age >= MARK_T) { this.marks[i] = null; continue; }
      const c = slotColor((i % 2) as Slot), a = Math.min(1, age / 0.12) * Math.min(1, (MARK_T - age) / 0.8) * (i > 1 && m?.slot !== i % 2 ? 0.35 : 1), /* one's own echo is a hint only: through the wall it would pass for a second mark on the board */ beat = Math.exp(-age * 0.9) * Math.sin(age * 7.5), rise = 1 - Math.exp(-age * 9);
      this.put(0, k.pos, k.normal, 0.36 * (1 + 0.13 * beat) * (1.5 - 0.5 * rise), c, a * (0.9 + 0.1 * beat)); this.put(1, k.pos, k.normal, 0.2 + 2.6 * rise, c, a); this.put(4, p.copy(k.pos).addScaledVector(k.normal, 0.42 * rise + 0.03 * beat), k.normal, 0.0165, c, a); }
    this.flush();
  }
  /** nothing solid between two points */
  private sight(w: WorldView, a: Vector3, b: Vector3) { const L = a.distanceTo(b), N = Math.min(120, Math.ceil(L / 0.4)); for (let i = 1; i < N; i++) { n.lerpVectors(a, b, i / N); if (w.level.isSolid(Math.floor(n.x), Math.floor(n.y), Math.floor(n.z))) return false; } return true; }
  /** every kind once in front of the eye, for the pictures that are drawn behind the loading screen */
  warm(camera: PerspectiveCamera) { this.n = 0; p.set(0, 0, -3).applyMatrix4(camera.matrixWorld); n.set(0, 1, 0); for (const k of [0, 1, 2, 3, 4]) this.put(k, p, n, 0.03, slotColor(0), 1); this.flush(); }
  dispose() { this.scene.remove(this.near, this.far); this.g.dispose(); for (const o of [this.near, this.far]) (o.material as ShaderMaterial).dispose(); }
}
