// Seamless rifts drawn in one pass per view into one target, with the stencil buffer as the nesting counter.
//
// view n:  opaque scene (stencil == n)
//          for each visible rift:  mark  (stencil n -> n+1 where the opening passes the depth test)
//                                  clear depth inside, draw view n+1 (recursive)
//                                  close (stencil n+1 -> n, depth = the rift plane)
//          transparent scene (stencil == n), so glass, fields and particles in front of a rift stay correct
//
// The rift step runs from a hook object that sorts first in three's transparent list (nested renderer.render calls are supported).
// Every nested view uses a projection cropped to the rift's pixel rectangle, which also gives a tight culling frustum for free.
import {
  AlwaysDepth, BufferAttribute, BufferGeometry, DoubleSide, LessEqualDepth, Matrix4, Mesh, PerspectiveCamera, ShaderMaterial, Vector3, Vector4,
  Scene, type WebGLRenderer,
} from 'three';
import type { LevelBuilder } from '../../level/builder';
import type { RiftId } from '../../level/types';
import { RIFT_H, RIFT_W, type RiftState } from '../../sim/state';
import { LAYER_AVATAR } from '../contracts';
import { writeCode } from './ink';

export const NEAR = 0.07, FAR = 600; // the hull keeps walls 0.3 m away; closer than needed costs depth precision far away
const RX = RIFT_W / 2, RY = RIFT_H / 2, MAX_LEVELS = 9, SEG = 72;

/** Pixel rectangle, origin bottom left. */
interface Rect { x: number; y: number; w: number; h: number }
interface Level {
  cam: PerspectiveCamera; eye: Vector3; rect: Rect; viewport: Vector4;
  /** rift this view looks out of */
  exit: RiftState | null;
}

/** Orthonormal frame of a rift: x = right, y = up, z = normal. */
export function riftFrame(r: RiftState, out: Matrix4): Matrix4 { return out.makeBasis(r.right, r.up, r.normal).setPosition(r.pos); }

const FLIP = new Matrix4().makeRotationY(Math.PI);
const mA = new Matrix4(), mB = new Matrix4();
/** Maps the space in front of `from` to the space behind `to`. */
export function riftTransform(from: RiftState, to: RiftState, out: Matrix4): Matrix4 {
  riftFrame(from, mA).invert(); riftFrame(to, mB);
  return out.multiplyMatrices(mB, FLIP).multiply(mA);
}

const markVert = /* glsl */`
  void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// Close to the plane the opening is intersected per pixel instead of rasterised: nothing to clip, no near-plane gap.
const nearVert = /* glsl */`
  varying vec2 vRay;
  void main() {
    vRay = vec2((position.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (position.y + projectionMatrix[2][1]) / projectionMatrix[1][1]);
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`;
const nearFrag = /* glsl */`
  uniform vec3 uN, uR, uU, uC; uniform vec2 uSize; uniform mat4 uProj;
  varying vec2 vRay;
  void main() {
    vec3 ray = vec3(vRay, -1.0);
    float den = dot(uN, ray);
    if (den > -1e-7) discard;
    float t = dot(uN, uC) / den;
    vec3 p = ray * max(t, 0.0);
    vec2 q = vec2(dot(p - uC, uR), dot(p - uC, uU)) / uSize;
    if (dot(q, q) > 1.0) discard;
    float z = uProj[0][2] * p.x + uProj[1][2] * p.y + uProj[2][2] * p.z + uProj[3][2];
    float w = max(-p.z, 1e-6);
    gl_FragDepth = clamp(z / w * 0.5 + 0.5 - 2e-6, 0.0, 1.0);
    gl_FragColor = vec4(0.0);
  }`;

const v0 = new Vector3(), v1 = new Vector3(), v2 = new Vector3(), v3 = new Vector3(), xf = new Matrix4(), tmpRect: Rect = { x: 0, y: 0, w: 0, h: 0 };

export class RiftRecursion {
  /** recursion depth: number of nested views */
  maxDepth = 5;
  /** openings smaller than this many pixels show the membrane */
  minPixels = 40;
  /** draws the membrane of a rift that is not entered (recursion limit); set by the view */
  drawLimit: ((rift: RiftState, cam: PerspectiveCamera) => void) | null = null;
  /** statistics of the last frame */
  views = 0; deepest = 0;
  /** false while the environment map is captured */
  enabled = true;
  private levels: Level[] = [];
  private rifts!: Record<RiftId, RiftState>;
  private grid: LevelBuilder | null = null;
  private hook: Mesh;
  private quad = new BufferGeometry(); private disc = new BufferGeometry();
  private discObj: Mesh; private quadObj: Mesh;
  private mark: ShaderMaterial; private close: ShaderMaterial; private clear: ShaderMaterial;
  private nMark: ShaderMaterial; private nClose: ShaderMaterial;
  private cur = 0; private W = 1; private H = 1; private base = new Matrix4();
  private samples: Vector3[] = [];

  constructor(private gl: WebGLRenderer, private scene: Scene) {
    for (let i = 0; i < MAX_LEVELS; i++) {
      const cam = new PerspectiveCamera(); cam.matrixAutoUpdate = false; cam.matrixWorldAutoUpdate = false; cam.near = NEAR; cam.far = FAR;
      if (i > 0) cam.layers.enable(LAYER_AVATAR);
      this.levels.push({ cam, eye: new Vector3(), rect: { x: 0, y: 0, w: 1, h: 1 }, viewport: new Vector4(), exit: null });
    }
    this.quad.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const p = [0, 0, 0], idx: number[] = [], k = 1.0015 / Math.cos(Math.PI / SEG);
    for (let i = 0; i < SEG; i++) { const a = i / SEG * Math.PI * 2; p.push(Math.cos(a) * RX * k, Math.sin(a) * RY * k, 0); idx.push(0, i + 1, (i + 1) % SEG + 1); }
    this.disc.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); this.disc.setIndex(idx);
    const common = { vertexShader: markVert, fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }', colorWrite: false, side: DoubleSide, toneMapped: false, fog: false } as const;
    const off = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -6 } as const;
    this.mark = new ShaderMaterial({ ...common, ...off, depthWrite: false, depthFunc: LessEqualDepth });
    this.close = new ShaderMaterial({ ...common, ...off, depthWrite: true, depthFunc: AlwaysDepth });
    this.clear = new ShaderMaterial({ ...common, vertexShader: 'void main() { gl_Position = vec4(position.xy, 1.0, 1.0); }', depthWrite: true, depthFunc: AlwaysDepth });
    const near = {
      ...common, vertexShader: nearVert, fragmentShader: nearFrag,
      uniforms: { uN: { value: new Vector3() }, uR: { value: new Vector3() }, uU: { value: new Vector3() }, uC: { value: new Vector3() }, uSize: { value: [RX, RY] }, uProj: { value: new Matrix4() } },
    };
    this.nMark = new ShaderMaterial({ ...near, depthWrite: false, depthFunc: LessEqualDepth });
    this.nClose = new ShaderMaterial({ ...near, depthWrite: true, depthFunc: AlwaysDepth }); this.nClose.uniforms = this.nMark.uniforms;
    this.discObj = new Mesh(this.disc, this.mark); this.quadObj = new Mesh(this.quad, this.clear);
    this.discObj.matrixAutoUpdate = this.discObj.matrixWorldAutoUpdate = false;
    // The hook: sorts before every transparent object and draws nothing itself.
    const empty = new BufferGeometry(); empty.setAttribute('position', new BufferAttribute(new Float32Array(9), 3)); empty.setDrawRange(0, 0);
    this.hook = new Mesh(empty, new ShaderMaterial({ ...common, colorWrite: true, transparent: true, depthWrite: false }));
    this.hook.name = 'rift-hook'; this.hook.frustumCulled = false; this.hook.renderOrder = -1e9;
    this.hook.onBeforeRender = () => { this.openRifts(this.cur); writeCode(this.gl, false); }; // from here on only transparent things: they leave the edge code alone
    scene.add(this.hook);
    for (const s of [1.0, 0.94, 0.55]) for (let i = 0, n = s === 0.55 ? 6 : 14; i < n; i++) { const a = (i + (s === 0.94 ? 0.5 : 0)) / n * Math.PI * 2; this.samples.push(new Vector3(Math.cos(a) * RX * s, Math.sin(a) * RY * s, 0.02)); }
    this.samples.unshift(new Vector3(0, 0, 0.02));
  }

  /** renderBufferDirect skips the buffer upload that renderer.render does, so draw the helper shapes once (again after a context loss). */
  prime(...extra: Mesh[]) {
    const s = new Scene(), cam = new PerspectiveCamera(); s.matrixWorldAutoUpdate = false;
    for (const m of [this.discObj, this.quadObj, ...extra]) { const c = new Mesh(m.geometry, this.mark); c.frustumCulled = false; s.add(c); }
    this.gl.render(s, cam); s.clear();
  }

  /** a scene holding every helper material, for compiling ahead of time */
  helpers(...extra: ShaderMaterial[]): Scene { const s = new Scene(); for (const m of [this.mark, this.close, this.clear, this.nMark, this.nClose, ...extra]) s.add(new Mesh(this.quad, m)); return s; }

  setWorld(rifts: Record<RiftId, RiftState>, grid: LevelBuilder | null) { this.rifts = rifts; this.grid = grid; }

  /** Renders the scene as seen by `main` into the bound target. W, H: size of the drawn area in pixels. */
  render(main: PerspectiveCamera, W: number, H: number) {
    const L = this.levels[0], s = this.gl.state.buffers.stencil;
    this.W = W; this.H = H; this.base.copy(main.projectionMatrix);
    L.cam.matrixWorld.copy(main.matrixWorld); L.cam.matrixWorldInverse.copy(main.matrixWorldInverse); L.cam.layers.mask = main.layers.mask;
    L.eye.setFromMatrixPosition(main.matrixWorld); L.exit = null;
    L.rect.x = L.rect.y = 0; L.rect.w = W; L.rect.h = H;
    this.crop(L);
    this.views = 0; this.deepest = 0;
    this.gl.state.enable(this.gl.getContext().STENCIL_TEST);
    this.draw(0);
    s.setLocked(false); s.setTest(false);
    this.gl.state.buffers.color.setMask(true); this.gl.state.buffers.depth.setMask(true);
  }

  private draw(n: number) {
    const L = this.levels[n];
    this.cur = n; this.views++; if (n > this.deepest) this.deepest = n;
    this.gl.state.viewport(L.viewport.set(L.rect.x, L.rect.y, L.rect.w, L.rect.h));
    this.stencil(n, 0);
    this.gl.render(this.scene, L.cam);
  }

  /** Stencil: draw only where the counter equals n; on pass keep (0), increment (1) or decrement (-1). Then lock it against materials. */
  private stencil(n: number, op: -1 | 0 | 1) {
    const s = this.gl.state.buffers.stencil, g = this.gl.getContext();
    s.setLocked(false); s.setTest(true); s.setMask(op ? 0xff : 0); s.setFunc(g.EQUAL as never, n, 0xff);
    s.setOp(g.KEEP as never, g.KEEP as never, (op === 0 ? g.KEEP : op > 0 ? g.INCR : g.DECR) as never);
    s.setLocked(true);
  }

  private openRifts(n: number) {
    if (!this.enabled) return;
    const { a, b } = this.rifts;
    if (!a.open || !b.open) return;
    const L = this.levels[n];
    let touched = this.tryRift(n, L, a, b);
    touched = this.tryRift(n, L, b, a) || touched;
    if (touched) { this.stencil(n, 0); this.gl.state.buffers.color.setMask(true); }
  }

  private tryRift(n: number, L: Level, r: RiftState, other: RiftState): boolean {
    if (L.exit === r) return false;
    const d = v0.copy(L.eye).sub(r.pos).dot(r.normal);
    if (d < (n === 0 ? -0.02 : 0)) return false;
    if (L.exit) { // completely behind the plane this view looks out of
      const e = L.exit, c = v1.copy(r.pos).sub(e.pos).dot(e.normal);
      if (c + Math.abs(r.right.dot(e.normal)) * RX + Math.abs(r.up.dot(e.normal)) * RY <= 0.001) return false;
    }
    const near0 = v1.copy(L.eye).sub(r.pos).lengthSq() < 2.6, near = d < 0.45 && near0;
    if (!this.bounds(L, r, tmpRect)) return false;
    if (!near && !this.sees(L, r)) return false;
    if (n + 1 > this.maxDepth || n + 1 >= MAX_LEVELS || tmpRect.w * tmpRect.h < this.minPixels) {
      this.stencil(n, 0); this.drawLimit?.(r, L.cam); return true;
    }
    const N = this.levels[n + 1];
    N.rect.x = tmpRect.x; N.rect.y = tmpRect.y; N.rect.w = tmpRect.w; N.rect.h = tmpRect.h;
    this.stencil(n, 1); this.opening(L.cam, r, near ? this.nMark : this.mark);
    this.stencil(n + 1, 0); this.gl.renderBufferDirect(L.cam, this.scene as never, this.quad, this.clear, this.quadObj, null as never);
    this.gl.state.buffers.color.setMask(true);
    // the eye on the other side
    riftTransform(r, other, xf);
    N.exit = other; N.eye.copy(L.eye).applyMatrix4(xf);
    N.cam.matrixWorld.multiplyMatrices(xf, L.cam.matrixWorld); N.cam.matrixWorldInverse.copy(N.cam.matrixWorld).invert();
    this.crop(N); this.oblique(N);
    // the head is inside the opening: the copy of our own body on the far side would fill the view
    if (n === 0 && d < 0.8 && near0) N.cam.layers.disable(LAYER_AVATAR); else N.cam.layers.enable(LAYER_AVATAR);
    this.draw(n + 1);
    this.cur = n;
    this.gl.state.viewport(L.viewport.set(L.rect.x, L.rect.y, L.rect.w, L.rect.h));
    this.stencil(n + 1, -1); this.opening(L.cam, r, near ? this.nClose : this.close);
    return true;
  }

  private opening(cam: PerspectiveCamera, r: RiftState, m: ShaderMaterial) {
    if (m === this.nMark || m === this.nClose) {
      const u = this.nMark.uniforms, V = cam.matrixWorldInverse;
      (u.uN.value as Vector3).copy(r.normal).transformDirection(V); (u.uR.value as Vector3).copy(r.right).transformDirection(V);
      (u.uU.value as Vector3).copy(r.up).transformDirection(V); (u.uC.value as Vector3).copy(r.pos).applyMatrix4(V);
      // never let the eye sit exactly on (or a hair behind) the plane
      const n = u.uN.value as Vector3, c = u.uC.value as Vector3, k = n.dot(c); if (k > -2e-4) c.addScaledVector(n, -2e-4 - k);
      (u.uProj.value as Matrix4).copy(cam.projectionMatrix); m.uniformsNeedUpdate = true;
      this.gl.renderBufferDirect(cam, this.scene as never, this.quad, m, this.quadObj, null as never);
    } else {
      const o = this.discObj; riftFrame(r, o.matrixWorld); o.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, o.matrixWorld);
      this.gl.renderBufferDirect(cam, this.scene as never, this.disc, m, o, null as never);
    }
  }

  /** Projection of the full image cropped to the level's pixel rectangle. */
  private crop(L: Level) {
    const p = L.cam.projectionMatrix.copy(this.base).elements, { x, y, w, h } = L.rect;
    const sx = this.W / w, sy = this.H / h, tx = (this.W - 2 * x - w) / w, ty = (this.H - 2 * y - h) / h;
    p[0] *= sx; p[8] = p[8] * sx - tx; p[5] *= sy; p[9] = p[9] * sy - ty;
    L.cam.projectionMatrixInverse.copy(L.cam.projectionMatrix).invert();
  }

  /** Lengyel's oblique near plane: clips everything behind the exit rift without extra shader work. */
  private oblique(L: Level) {
    const e = L.exit!, dist = v0.copy(L.eye).sub(e.pos).dot(e.normal);
    if (dist > -0.06) return; // the eye is practically on the plane; only solid rock lies between
    const nrm = v1.copy(e.normal).transformDirection(L.cam.matrixWorldInverse), pt = v2.copy(e.pos).applyMatrix4(L.cam.matrixWorldInverse);
    const w = -nrm.dot(pt), p = L.cam.projectionMatrix.elements;
    const qx = (Math.sign(nrm.x) + p[8]) / p[0], qy = (Math.sign(nrm.y) + p[9]) / p[5], qw = (1 + p[10]) / p[14];
    const dot = nrm.x * qx + nrm.y * qy - nrm.z + w * qw;
    if (dot < 1e-5) return;
    const k = 2 / dot; p[2] = nrm.x * k; p[6] = nrm.y * k; p[10] = nrm.z * k + 1; p[14] = w * k;
    L.cam.projectionMatrixInverse.copy(L.cam.projectionMatrix).invert();
  }

  /** Pixel rectangle of the opening inside the level's rectangle; false when off screen. */
  private bounds(L: Level, r: RiftState, out: Rect): boolean {
    const N = 16, k = 1.01 / Math.cos(Math.PI / N), V = L.cam.matrixWorldInverse, P = this.base.elements, eps = 1e-4, R = L.rect;
    // the eye is in the opening: it may cover anything
    const e = v1.copy(L.eye).sub(r.pos), ex = e.dot(r.right) / RX, ey = e.dot(r.up) / RY;
    if (e.dot(r.normal) < 0.1 && ex * ex + ey * ey < 1.1) { out.x = R.x; out.y = R.y; out.w = R.w; out.h = R.h; return true; }
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    const put = (p: Vector3) => {
      const w = -p.z, x = (P[0] * p.x + P[8] * p.z) / w, y = (P[5] * p.y + P[9] * p.z) / w;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    };
    const at = (i: number, p: Vector3) => { const a = i / N * Math.PI * 2; return p.copy(r.pos).addScaledVector(r.right, Math.cos(a) * RX * k).addScaledVector(r.up, Math.sin(a) * RY * k).applyMatrix4(V); };
    const p = at(0, v1), q = v2;
    for (let i = 1; i <= N; i++) {
      at(i, q);
      const inP = p.z < -eps, inQ = q.z < -eps;
      if (inP) put(p);
      if (inP !== inQ) { put(v3.copy(p).lerp(q, (-eps - p.z) / (q.z - p.z))); }
      p.copy(q);
    }
    if (x0 > x1) return false;
    const ax = Math.max(R.x, Math.floor((x0 * 0.5 + 0.5) * this.W) - 1), bx = Math.min(R.x + R.w, Math.ceil((x1 * 0.5 + 0.5) * this.W) + 1);
    const ay = Math.max(R.y, Math.floor((y0 * 0.5 + 0.5) * this.H) - 1), by = Math.min(R.y + R.h, Math.ceil((y1 * 0.5 + 0.5) * this.H) + 1);
    if (bx <= ax || by <= ay) return false;
    out.x = ax; out.y = ay; out.w = bx - ax; out.h = by - ay;
    return true;
  }

  /** Is any sample point of the opening in line of sight through the level grid? Movable things are ignored (they only cost, never pop). */
  private sees(L: Level, r: RiftState): boolean {
    const g = this.grid; if (!g) return true;
    for (const s of this.samples) {
      const to = v0.copy(r.pos).addScaledVector(r.right, s.x).addScaledVector(r.up, s.y).addScaledVector(r.normal, s.z), from = v1.copy(L.eye);
      if (L.exit) { // start where the ray leaves the exit rift
        const e = L.exit, a = v2.copy(from).sub(e.pos).dot(e.normal), b = v2.copy(to).sub(e.pos).dot(e.normal);
        if (b <= 0.002) continue;
        if (a < 0.002) from.lerp(to, (0.002 - a) / (b - a));
      }
      if (this.clearLine(g, from, to)) return true;
    }
    return false;
  }

  private clearLine(g: LevelBuilder, a: Vector3, b: Vector3): boolean {
    let x = Math.floor(a.x), y = Math.floor(a.y), z = Math.floor(a.z);
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, sx = Math.sign(dx), sy = Math.sign(dy), sz = Math.sign(dz);
    const ix = sx ? Math.abs(1 / dx) : Infinity, iy = sy ? Math.abs(1 / dy) : Infinity, iz = sz ? Math.abs(1 / dz) : Infinity;
    let tx = sx ? (sx > 0 ? x + 1 - a.x : a.x - x) * ix : Infinity, ty = sy ? (sy > 0 ? y + 1 - a.y : a.y - y) * iy : Infinity, tz = sz ? (sz > 0 ? z + 1 - a.z : a.z - z) * iz : Infinity;
    for (let i = 0; i < 400; i++) {
      if (i > 0 && g.isSolid(x, y, z)) return false; // the first cell may be solid: eye inside a tilted panel's cell or on a boundary
      if (tx <= ty && tx <= tz) { if (tx >= 1) return true; x += sx; tx += ix; } else if (ty <= tz) { if (ty >= 1) return true; y += sy; ty += iy; } else { if (tz >= 1) return true; z += sz; tz += iz; }
    }
    return true;
  }

  dispose() {
    this.scene.remove(this.hook); this.hook.geometry.dispose(); (this.hook.material as ShaderMaterial).dispose();
    for (const m of [this.mark, this.close, this.clear, this.nMark, this.nClose]) m.dispose();
    this.quad.dispose(); this.disc.dispose();
  }
}
