// Entity visuals. Every solid piece is an instance in one batched mesh (see batch.ts), every effect an instance in fx.ts,
// so a level's props cost about ten draw calls per view however many entities it has.
import { Group, type Mesh, type MeshStandardMaterial, SphericalHarmonics3, type BufferGeometry, Matrix4, Euler, Object3D, Plane, Quaternion, Vector3, type Color, type PerspectiveCamera, type Texture } from 'three';
import type { DefOf, EntityType, RiftId, SignDef } from '../../level/types';
import { compile } from '../../sim/logic';
import { CUBE, RIFT_H, RIFT_W, type EntityState, type SimEvent, type WorldView } from '../../sim/state';
import type { CreateProps, PropsWorld, Quality, StaticWorld } from '../contracts';
import { createSurfaceBox } from '../static';
import { dropEdgeCode } from '../view/ink';
import { Avatar, Viewmodel } from './actors';
import { type Part, PartSet } from './batch';
import { COL, Fx } from './fx';
import { clock, heldAt, peek } from './material';
import { currentLook, define, variant, has, loadKit, part, setLook } from './kit';
import { doorLeaf, moverTrim, GLYPHS, glyph } from './built';
import { PROP_MODELS, resolveModel } from './models';
import { buildSigns } from './signs';

export { PROP_MODELS, resolveModel } from './models';
export { SIGN_ICONS } from './signs';

/** Set when something pokes through an open rift: clip planes for both halves and the transform for the far one. */
export interface Crossing { in: Plane; out: Plane; map: Matrix4 }
export type Straddle = (p: Vector3, radius: number) => Crossing | null;
type Upd = (dt: number, t: number) => void;

const v = new Vector3(), w3 = new Vector3(), q = new Quaternion(), q2 = new Quaternion(), one = new Vector3(1, 1, 1), M = new Matrix4(), M2 = new Matrix4(), L = new Matrix4(), UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0), ZP = new Vector3(0, 0, 1);
const tr = (x: number, y: number, z: number) => L.makeTranslation(x, y, z);
const damp = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);
const ease = (t: number) => t * t * (3 - 2 * t);
/** idle amber (vermilion in ink) -> active mint */
const RUN = COL.amber.clone(), sigC = COL.amber.clone(), IDLE = COL.amber.clone(), EMBER = COL.amber.clone().set('#ffa01c'), CREAM = COL.amber.clone().set('#ffe2b4');
const signal = (t: number): Color => sigC.copy(IDLE).lerp(COL.mint, t);
const vec = (a: readonly number[]) => new Vector3(a[0], a[1], a[2]);

export function preloadProps(): Promise<void> { return loadKit(); }

export const createProps: CreateProps = (world, stat, quality): PropsWorld => { setLook(world.def.theme.look ?? 'bureau'); IDLE.set(currentLook() === 'ink' ? '#ff4a1a' : '#ffb347'); return new Props(world, stat, quality); };

/** furniture that is not fixed to anything */
const LOOSE = new Set(['chair', 'desk', 'terminal', 'planter', 'plant', 'stool', 'crate', 'bench', 'fern', 'bush', 'stairs_fragment']);
/** main axis of a slow drift */
const qa = new Vector3(), qq2v = (d: Vector3) => { const x = Math.abs(d.x), y = Math.abs(d.y), z = Math.abs(d.z); return x > y && x > z ? qa.set(Math.sign(d.x), 0, 0) : y > z ? qa.set(0, Math.sign(d.y), 0) : qa.set(0, 0, Math.sign(d.z)); };

class Props implements PropsWorld {
  readonly group = new Group(); readonly viewmodel: Object3D;
  private set = new PartSet(); private fx = new Fx(); private upd: Upd[] = []; private avatar: Avatar; private vm: Viewmodel; private time = 0;
  private burns: { p: Part[]; m: Matrix4; t: number }[] = []; private ghosts = new Map<string, Matrix4>(); private tracers: { a: Vector3; b: Vector3; t: number }[] = [];
  private launches = new Map<string, number>(); private crossing: Crossing = { in: new Plane(), out: new Plane(), map: new Matrix4() }; private plumbKey = ''; private signs: Object3D | null = null;
  private blocks: { min: readonly number[]; max: readonly number[] }[];

  constructor(private world: WorldView, private stat: StaticWorld, private quality: Quality) {
    this.blocks = world.level.brushes.flatMap((b) => b.kind === 'panel' ? [] : [b]);
    const es = [...world.entities.values()];
    for (const e of es) (this as unknown as Record<string, ((e: EntityState) => Upd | void) | undefined>)[e.type]?.call(this, e);
    // level.entities may know cubes that a dropper has not spawned yet; the sim lists them with alive=false
    this.links(es);
    this.set.build(this.group); this.group.add(this.fx.group);
    this.signs = buildSigns(es.filter((e): e is EntityState<SignDef> => e.type === 'sign'), world, stat); if (this.signs) this.group.add(this.signs);
    this.avatar = new Avatar(this.group, world, stat); this.vm = new Viewmodel(world, stat); this.viewmodel = this.vm.root; if (world.mate) this.meet();
  }
  /** co-op: the other player's figure, and lights on the own one. Normally at load, so that its first step costs nothing */
  private mate: Avatar | null = null; private env: Texture | null = null;
  private meet() { const w = this.world; this.avatar.dispose(); this.avatar = new Avatar(this.group, w, this.stat, { slot: w.slot, mate: false }); this.mate = new Avatar(this.group, w, this.stat, { slot: w.mate!.slot, mate: true }); }

  // ---- helpers
  private add(name: string, e: { pos: Vector3; quat: Quaternion }, out = .4): Part { const p = this.set.add(name); v.set(0, 0, out).applyQuaternion(e.quat).add(e.pos); return p.set(M.compose(e.pos, e.quat, one)).light(this.stat, v.x, v.y, v.z); }
  private on(f: Upd) { this.upd.push(f); }
  private pose(e: EntityState, out: Matrix4, quat = q) { const a = this.world.alpha; return out.compose(v.copy(e.prevPos).lerp(e.pos, a), quat.copy(e.prevQuat).slerp(e.quat, a), one); }
  private mount(e: EntityState) { return new Matrix4().compose(e.pos, e.quat, one); }
  private hl(e: EntityState) { return this.world.player.useTarget === e.id ? .55 + .25 * Math.sin(this.time * 5) : 0; }

  /** free distance from p along an axis direction */
  private ground = (p: Vector3, d: Vector3, far = 9): number => {
    const l = this.world.level, s = d.x + d.y + d.z > 0 ? 1 : -1, ax = Math.abs(d.x) > .5 ? 0 : Math.abs(d.y) > .5 ? 1 : 2, c = [p.x, p.y, p.z]; let best = far; const cell = c.map(Math.floor);
    for (let i = 0; i < far; i++) { if (l.isSolid(cell[0], cell[1], cell[2])) { best = i === 0 ? far : s > 0 ? cell[ax] - c[ax] : c[ax] - cell[ax] - 1; break; } cell[ax] += s; }
    const b1 = (ax + 1) % 3, b2 = (ax + 2) % 3, test = (mn: readonly number[], mx: readonly number[]) => { if (c[b1] < mn[b1] || c[b1] > mx[b1] || c[b2] < mn[b2] || c[b2] > mx[b2]) return; const t = s > 0 ? mn[ax] - c[ax] : c[ax] - mx[ax]; if (t > -.25 && t < best) best = Math.max(0, t); };
    for (const b of this.blocks) test(b.min, b.max);
    for (const b of this.movers) test(b.min, b.max);
    return best;
  };
  private bodies: Mesh<BufferGeometry, MeshStandardMaterial>[] = []; private tmpSh = new SphericalHarmonics3();
  private movers: { min: number[]; max: number[] }[] = [];

  private straddle: Straddle = (p, r) => {
    const R = this.world.rifts; if (!R.a.open || !R.b.open) return null;
    for (const id of ['a', 'b'] as RiftId[]) {
      const f = R[id], g = R[id === 'a' ? 'b' : 'a']; v.copy(p).sub(f.pos); const n = v.dot(f.normal);
      if (Math.abs(n) > r || Math.abs(v.dot(f.right)) > RIFT_W / 2 + .1 || Math.abs(v.dot(f.up)) > RIFT_H / 2 + .1) continue;
      const c = this.crossing; c.in.setFromNormalAndCoplanarPoint(f.normal, f.pos); c.out.setFromNormalAndCoplanarPoint(g.normal, g.pos);
      M2.makeBasis(f.right, f.up, f.normal).setPosition(f.pos).invert(); c.map.makeBasis(g.right, g.up, g.normal).setPosition(g.pos).multiply(L.makeRotationY(Math.PI)).multiply(M2); return c;
    }
    return null;
  };

  /** follow beams: calls f(seg, visible length, offset); returns total */
  private follow(e: EntityState, f: (i: number, len: number, off: number, tip: number, total: number) => void) {
    let total = 0; for (const b of e.beams) total += b.from.distanceTo(b.to);
    const tip = e.t > .999 ? total + 9 : total * ease(e.t); let off = 0;
    for (let i = 0; i < e.beams.length; i++) { const len = e.beams[i].from.distanceTo(e.beams[i].to); if (off < tip && len > .01) f(i, len, off, tip, total); off += len; }
  }

  // ---- entities (method name = entity type)
  protected cube(e: EntityState<DefOf<'cube'>>) { this.anyCube(e, e.def.kind); }
  private anyCube(e: EntityState, kind: 'weighted' | 'lens') {
    const lens = kind === 'lens', names = lens ? ['lens.body', 'lens.prism'] : ['cube.body', 'cube.bob'];
    const sets = [0, 1].map(() => names.map((n) => this.set.add(n)));
    const hang = new Vector3(0, -1, 0), hv = new Vector3(), last = e.pos.clone(), lv = new Vector3(), m = new Matrix4(), mb = new Matrix4(), cp = new Vector3(), qc = new Quaternion(); let press = 0, tick = 9, twist = 0; const lit = currentLook() === 'meridian' ? 1.7 : 1; // the station's cubes carry a core of light
    this.on((dt) => {
      const vis = e.alive; for (const p of sets[0]) p.show(vis); if (!vis) { for (const p of sets[1]) p.show(false); this.ghosts.delete(e.id); return; }
      this.pose(e, m, qc); cp.setFromMatrixPosition(m);
      let g = this.ghosts.get(e.id); if (!g) this.ghosts.set(e.id, g = new Matrix4()); g.copy(m);
      // the bob is a damped pendulum driven by the cube's acceleration, so it swings when carried and settles along the cube's own down
      const h = Math.min(dt, .033); w3.copy(e.vel).sub(lv); lv.copy(e.vel); if (last.distanceToSquared(cp) > 4) w3.set(0, 0, 0); last.copy(cp);
      hv.addScaledVector(v.copy(e.down).sub(hang), 90 * h).addScaledVector(w3, -.55).multiplyScalar(Math.exp(-5 * h)); hang.addScaledVector(hv, h).normalize();
      press = damp(press, this.pressing(e, cp) ? 1 : 0, 10, dt); const turned = e.down.y > -.9 ? 1 : 0;
      const x = this.straddle(cp, .72), c = signal(lens ? e.t : press), k = (lens ? 1.2 + 2.6 * e.t : 1 + press * 2.6) * lit, caged = lit > 1 && this.world.player.holding === e.id, hl = this.hl(e);
      if (++tick > 5) { tick = 0; for (const s of sets) for (const p of s) p.light(this.stat, cp.x, cp.y, cp.z); }
      if (lens) mb.copy(m); else { twist += dt * .2; if (turned) this.fx.glow(cp, COL.amber, .55, 0, .5); mb.compose(w3.copy(cp).addScaledVector(hang, -.05), q.setFromUnitVectors(DOWN, hang).multiply(q2.setFromAxisAngle(UP, twist)), one); }
      for (let i = 0; i < 2; i++) { const show = i === 0 || !!x; for (let j = 0; j < 2; j++) { const p = sets[i][j]; p.show(show); if (!show) continue; const mm = j ? mb : m;
        p.set(i ? M.multiplyMatrices(x!.map, mm) : mm).clip(x ? (i ? x.out : x.in) : null).param(hl).glow(c, j && !lens ? (k * lit * 1.4 + turned * 3.2) * (caged ? .3 : 1) : k); } }
      if (lens) this.beam(e, cp);
      const d = this.ground(cp, e.down) - CUBE / 2; if (d < 3.5) this.fx.shadow(v.copy(cp).addScaledVector(e.down, d + CUBE / 2), w3.copy(e.down).negate(), .62 + d * .18, .8 * (1 - d / 3.5));
    });
  }
  private pressing(e: EntityState, p: Vector3) { for (const b of this.buttons) if (b.on) { v.copy(p).sub(b.pos); w3.set(0, 0, 1).applyQuaternion(b.quat); const n = v.dot(w3); if (n > 0 && n < .75 && v.addScaledVector(w3, -n).length() < 1.05 && e.down.dot(w3) < -.5) return true; } return false; }
  private buttons: EntityState[] = [];

  protected dropper(e: EntityState<DefOf<'dropper'>>) {
    const base = this.add('dropper.tube', e, .8), leaves = [0, 1, 2, 3, 4, 5].map(() => this.add('dropper.leaf', e, .8)), m = this.mount(e); let open = 0;
    this.dropAt.set(e.def.cube, () => { open = 1.6; });
    if (!this.world.entities.has(e.def.cube)) console.warn(`props: dropper ${e.id} has no cube entity`);
    this.on((dt) => { open = Math.max(0, open - dt * 1.3); const k = ease(Math.min(1, open)); base.glow(signal(k), 1.6 + k * 2);
      leaves.forEach((p, i) => p.set(M.copy(m).multiply(L.makeRotationZ(i * Math.PI / 3)).multiply(tr(.56, 0, .52)).multiply(L.makeRotationZ(k * 1.25))).glow(signal(k), 1)); });
  }
  private dropAt = new Map<string, () => void>();

  protected button(e: EntityState) {
    this.buttons.push(e); const base = this.add('button.base', e), plate = this.add('button.plate', e), m = this.mount(e);
    this.on(() => { const c = signal(e.t); base.glow(c, 1.5 + 2 * e.t); plate.set(M.copy(m).multiply(tr(0, 0, -.055 * e.t))).glow(c, 1 + 2 * e.t); });
  }
  protected pedestal(e: EntityState<DefOf<'pedestal'>>) {
    const base = this.add('pedestal.base', e, 1.1), cap = this.add('pedestal.cap', e, 1.1), ring = this.add('pedestal.ring', e, 1.1), m = this.mount(e); let push = 0, was = false;
    this.on((dt) => { if (e.on !== was) { was = e.on; if (was) push = 1; } push = damp(push, 0, 7, dt); const c = signal(e.on ? 1 : 0), h = e.def.hold ?? 0, f = e.on ? (h ? Math.max(0, Math.min(.999, e.value / h)) : 1) : 1;
      base.param(this.hl(e)).glow(c, 1.4); cap.set(M.copy(m).multiply(tr(0, 0, -.03 * push))).param(this.hl(e)).glow(c, e.on ? 3.4 : 1.6); ring.param(0, 0, f).glow(c, e.on ? 3.6 : 1); });
  }
  protected laser(e: EntityState) {
    const base = this.add('laser.base', e); let t = 0;
    this.on((dt) => { const on = e.beams.length > 0 && e.on; t = damp(t, on ? 1 : 0, 12, dt); base.glow(on ? COL.laser : IDLE, on ? 4 : .5); this.beam(e); });
  }
  /** `at`: drawn (interpolated) position of a moving source, so the beam leaves a carried lens cube and not where the last tick had it */
  private beam(e: EntityState, at?: Vector3) {
    for (let i = 0; i < e.beams.length; i++) { const b = e.beams[i]; if (b.from.distanceToSquared(b.to) < 1e-4) continue; const from = i === 0 && at ? at : b.from; this.fx.laser(from, b.to, COL.laser);
      if (i === 0) this.fx.glow(from, COL.laser, .22, 0, .7);
      if (b.end === 'rift' || b.end === 'range') continue; w3.copy(b.dir).negate(); v.copy(b.to).addScaledVector(b.dir, -.02);
      this.fx.glow(v, COL.laser, b.end === 'receiver' ? .3 : .42, b.end === 'solid' || b.end === 'player' ? 2.2 : .8); if (b.end === 'solid' || b.end === 'player' || b.end === 'field') this.fx.spray(v, w3, COL.laser, 12); else if (b.end === 'receiver') this.fx.spray(v, w3, COL.mint, 4); }
  }
  protected receiver(e: EntityState) {
    const base = this.add('receiver.base', e), core = this.add('receiver.core', e), m = this.mount(e); let a = 0, s = 0;
    this.on((dt) => { s = damp(s, e.on ? 5 : .15, 3, dt); a += s * dt; const c = signal(e.t); base.glow(c, 1.4 + 2.4 * e.t); core.set(M.copy(m).multiply(L.makeRotationZ(a)).multiply(tr(0, 0, .05 * e.t))).glow(c, 1 + 4 * e.t); });
  }
  protected relay(e: EntityState) {
    const floor = Math.min(this.ground(e.pos, DOWN), 6), base = this.add('relay.base', e), core = this.add('relay.core', e), stem = floor < 4 ? this.add('relay.stem', e) : null, foot = floor < 4 ? this.add('relay.foot', e) : null; let a = 0;
    stem?.set(M.compose(v.copy(e.pos).addScaledVector(DOWN, .36), q.identity(), w3.set(1, Math.max(.05, floor - .36), 1))); foot?.set(M.makeTranslation(e.pos.x, e.pos.y - floor, e.pos.z));
    this.on((dt) => { a += dt * (.3 + 5 * e.t); const c = signal(e.t), y = Math.sin(a * .7) * .3; base.set(M.compose(e.pos, q.setFromAxisAngle(UP, a * .5), one)).glow(c, 1.4 + 2 * e.t); core.set(M.compose(e.pos, q.setFromAxisAngle(UP, -a).multiply(q2.setFromAxisAngle(ZP, y)), one)).glow(c, 1.4 + 3.4 * e.t); });
  }
  protected bridge(e: EntityState) {
    // the emitter's long side follows the bridge width
    const s = (e.def as DefOf<'bridge'>).side, m = new Matrix4(), z = v.set(0, 0, 1).applyQuaternion(e.quat).clone(), x = new Vector3(+(s === 'x'), +(s === 'y'), +(s === 'z')), base = this.add('bridge.base', e).set(m.makeBasis(x, z.clone().cross(x), z).setPosition(e.pos));
    this.on(() => { base.glow(e.on ? COL.mint : IDLE, e.on ? 3 : 1.2); this.follow(e, (i, len, off, tip, total) => this.fx.bridge(e.beams[i], len, off, tip, total)); });
  }
  protected funnel(e: EntityState) {
    const base = this.add('funnel.base', e), rotor = this.add('funnel.rotor', e), inner = has(variant('funnel.inner')) ? this.add('funnel.inner', e) : null, m = this.mount(e); let a = 0, s = 0, flow = 1;
    this.on((dt) => { const dir = e.value < 0 ? -1 : 1; flow = damp(flow, dir, 5, dt); s = damp(s, e.on ? 3.2 * dir : 0, 3, dt); a += s * dt; const c = e.on ? (dir > 0 ? COL.flow : COL.back) : IDLE;
      base.glow(c, e.on ? 3 : 1.2); rotor.set(M.copy(m).multiply(L.makeRotationZ(a))).glow(c, e.on ? 2.4 : .5); inner?.set(M.copy(m).multiply(L.makeRotationZ(-a * .7)).multiply(tr(0, 0, .03 * Math.sin(this.time * .9)))).glow(c, e.on ? 2.6 : .5); this.follow(e, (i, len, off, tip) => this.fx.funnel(e.beams[i], len, off, tip, dir)); });
  }
  protected pad(e: EntityState<DefOf<'pad'>>) {
    // the tongue points at the target
    const m = this.mount(e), n = v.set(0, 0, 1).applyQuaternion(e.quat).clone(), to = vec(e.def.target).sub(e.pos); to.addScaledVector(n, -to.dot(n)); if (to.lengthSq() > .01) { to.normalize(); m.makeBasis(new Vector3().crossVectors(to, n), to, n).setPosition(e.pos); }
    const base = this.add('pad.base', e).set(m), tongue = this.add('pad.tongue', e);
    this.on((dt) => { let k = this.launches.get(e.id) ?? 0; if (k > 0) this.launches.set(e.id, Math.max(0, k - dt * 1.7)); k = k > .82 ? (1 - k) / .18 : k / .82; const on = e.def.when ? e.on : true, c = on ? COL.mint : IDLE;
      base.glow(c, on ? 2.2 : 1); tongue.set(M.copy(m).multiply(tr(0, .62, .09)).multiply(L.makeRotationX(-ease(Math.max(0, k)) * .62))).glow(c, (on ? 1.5 + 1.2 * Math.max(0, Math.sin(this.time * 4)) : .8) + k * 5); });
  }
  private bar(a: Vector3, b: Vector3, face: Vector3, name: string, scale = 1) { // unit bar along y stretched between two points
    const y = b.clone().sub(a), len = y.length(); y.normalize(); const z = face.clone(), x = new Vector3().crossVectors(y, z), p = this.set.add(name), c = a.clone().add(b).multiplyScalar(.5);
    p.set(M.makeBasis(x.multiplyScalar(scale), y.multiplyScalar(len), z.multiplyScalar(scale)).setPosition(c)).light(this.stat, c.x + face.x * .3, c.y + face.y * .3, c.z + face.z * .3); return p;
  }
  protected field(e: EntityState<DefOf<'field'>>) {
    const f = e.def, mn = vec(f.box.min), mx = vec(f.box.max), c = mn.clone().add(mx).multiplyScalar(.5), s = mx.clone().sub(mn), thin = s.x <= s.y && s.x <= s.z ? 0 : s.z <= s.y ? 2 : 1;
    const ax = [new Vector3(1, 0, 0), UP.clone(), ZP.clone()], U = ax[thin === 0 ? 2 : 0], V = ax[thin === 1 ? 2 : 1], N = ax[thin], hu = s.dot(U) / 2, hv = s.dot(V) / 2, u = U.clone().multiplyScalar(hu), w = V.clone().multiplyScalar(hv), posts: Part[] = [];
    for (const k of [-1, 1]) { const at = c.clone().addScaledVector(U, k * (hu - .07)); posts.push(this.bar(at.clone().addScaledVector(V, -hv), at.clone().addScaledVector(V, hv), N, 'post.mid'));
      for (const j of [-1, 1]) { const p = this.set.add('post.cap'), o = at.clone().addScaledVector(V, j * hv); const y = V.clone().multiplyScalar(-j); p.set(M.makeBasis(new Vector3().crossVectors(y, N), y, N).setPosition(o)).light(this.stat, c.x, c.y, c.z); posts.push(p); } }
    this.on(() => { const k = f.when ? e.t : 1, col = f.rifts ? COL.amber : COL.white; for (const p of posts) p.glow(col, .3 + 1.6 * k); if (k > .01) this.fx.field(c, u, w, !!f.rifts, !!f.cubes, !!f.solid, k); });
  }
  private solidAt(p: Vector3) { return this.world.level.isSolid(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)) || this.blocks.some((b) => p.x > b.min[0] && p.x < b.max[0] && p.y > b.min[1] && p.y < b.max[1] && p.z > b.min[2] && p.z < b.max[2]); }
  private plumbs: { e: EntityState; min: Vector3; size: Vector3; down: Vector3; n: number }[] = [];
  protected plumb(e: EntityState<DefOf<'plumb'>>) {
    const min = vec(e.def.box.min), size = vec(e.def.box.max).sub(min), d = e.def.down, down = new Vector3(+(d[1] === 'x'), +(d[1] === 'y'), +(d[1] === 'z')).multiplyScalar(d[0] === '+' ? 1 : -1), vol = size.x * size.y * size.z;
    this.plumbs.push({ e, min, size, down, n: Math.round(Math.max(20, Math.min(260, vol * 1.1))) });
    // emitters sit in the corners of the face the motes come from
    const c = min.clone().addScaledVector(size, .5), len = Math.abs(size.dot(down)), top = c.clone().addScaledVector(down, -len / 2), a = Math.abs(down.y) > .5 ? new Vector3(1, 0, 0) : UP.clone(), b = new Vector3().crossVectors(a, down).set(Math.abs(a.y * down.z - a.z * down.y), Math.abs(a.z * down.x - a.x * down.z), Math.abs(a.x * down.y - a.y * down.x)), ha = size.dot(a) / 2 - .25, hb = size.dot(b) / 2 - .25, ps: Part[] = [];
    q.setFromUnitVectors(ZP, down); for (const i of [-1, 1]) for (const j of [-1, 1]) { const o = top.clone().addScaledVector(a, i * ha).addScaledVector(b, j * hb); ps.push(this.set.add('plumb.emitter').set(M.compose(o, q, one)).light(this.stat, o.x + down.x * .4, o.y + down.y * .4, o.z + down.z * .4)); }
    // the faces one can walk through (open space right outside) get a lit edge and a thin falling sheet, so nobody turns over by surprise
    const faces: { p: Vector3; u: Vector3; v: Vector3; along: boolean }[] = []; let k = 0;
    if (Math.min(size.x, size.y, size.z) > .5) for (const n of [new Vector3(1, 0, 0), new Vector3(-1, 0, 0), UP.clone(), DOWN.clone(), ZP.clone(), new Vector3(0, 0, -1)]) {
      const along = Math.abs(n.dot(down)) < .5, vv = along ? down.clone() : a.clone(), uu = new Vector3().crossVectors(vv, n), hu = Math.abs(size.dot(uu)) / 2, hv = Math.abs(size.dot(vv)) / 2, p = c.clone().addScaledVector(n, Math.abs(size.dot(n)) / 2 - .015); let free = 0;
      for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { v.copy(p).addScaledVector(n, .3).addScaledVector(uu, ((i + .5) / 3 - 1) * hu).addScaledVector(vv, ((j + .5) / 3 - 1) * hv); if (!this.solidAt(v)) free++; }
      if (free > 3) faces.push({ p, u: uu.multiplyScalar(hu), v: vv.multiplyScalar(hv), along });
    }
    this.on((dt) => { const on = e.def.when ? e.on : true; for (const p of ps) p.glow(COL.amber, on ? 2.6 : .3); k = damp(k, on ? 1 : 0, 6, dt); if (k > .01) for (const f of faces) this.fx.skin(f.p, f.u, f.v, f.along, k); });
  }
  protected door(e: EntityState<DefOf<'door'>>) {
    const b = e.def.box, mn = vec(b.min), mx = vec(b.max), c = mn.clone().add(mx).multiplyScalar(.5), s = mx.clone().sub(mn), th = e.def.through, N = th === 'x' ? new Vector3(1, 0, 0) : th === 'z' ? ZP.clone() : UP.clone(), U = th === 'z' || th === 'y' ? new Vector3(1, 0, 0) : ZP.clone(), V = th === 'y' ? ZP.clone() : UP.clone(), W = s.dot(U), H = s.dot(V), D = Math.min(.24, s.dot(N) * .8);
    const name = define(`door.${currentLook() === 'meridian' ? 'm.' : ''}${W.toFixed(2)}x${H.toFixed(2)}x${D.toFixed(2)}`, () => doorLeaf(W / 2, H, D)), leaves = [-1, 1].map((k) => ({ k, p: this.set.add(name) }));
    for (const { p } of leaves) p.light(this.stat, c.x + N.x * .8, c.y + N.y * .8, c.z + N.z * .8);
    this.on(() => { const t = ease(e.t), col = signal(e.on ? 1 : 0); for (const { k, p } of leaves) { const y = V, z = w3.copy(N).multiplyScalar(k), x = v.crossVectors(y, z); // leaf geometry spans x 0..W/2 away from the meeting edge
        const out = Math.sign(x.dot(U)); M.makeBasis(x, y, z).setPosition(c.x + U.x * out * t * (W / 2 - .05), c.y + U.y * out * t * (W / 2 - .05), c.z + U.z * out * t * (W / 2 - .05)); p.set(M).glow(col, 2.2); } });
  }
  protected mover(e: EntityState<DefOf<'mover'>>) {
    // the body wears the level's own wall material, which also cuts rift openings; brass corners and signal lines are props
    const s = e.def.size, name = define(`mover.${s.join('x')}`, () => moverTrim(s)), p = this.set.add(name), m = new Matrix4(), box = { min: [0, 0, 0], max: [0, 0, 0] }; this.movers.push(box); let tick = 9;
    const light = { value: Array.from({ length: 9 }, () => new Vector3()) }, body = createSurfaceBox(s, e.def.mat === 'void' ? 'graphite' : e.def.mat, light, this.quality); body.name = 'mover'; body.matrixAutoUpdate = false; this.group.add(body); this.bodies.push(body);
    this.on(() => { this.pose(e, m); v.setFromMatrixPosition(m); for (let k = 0; k < 3; k++) { const c = m.elements[12 + k]; box.min[k] = c - s[k] / 2; box.max[k] = c + s[k] / 2; } p.set(m).glow(signal(e.on ? 1 : 0), 2); body.matrix.copy(m); body.matrixWorldNeedsUpdate = true;
      if (++tick > 7) { tick = 0; v.y += s[1] / 2 + .4; p.light(this.stat, v.x, v.y, v.z); this.stat.probe(v, this.tmpSh); for (let k = 0; k < 9; k++) light.value[k].copy(this.tmpSh.coefficients[k]); } });
  }
  protected hazard(e: EntityState<DefOf<'hazard'>>) { if (e.def.kind === 'acid') this.fx.pool(this.world.level, e.def.box.min, e.def.box.max); }
  protected sentry(e: EntityState) {
    const parts = ['sentry.tripod', 'sentry.head', 'sentry.scope'].map((n) => this.set.add(n)), m = new Matrix4(), cp = new Vector3(), aim = new Vector3(), qi = new Quaternion(); let yaw = 0, pitch = 0, tick = 9, dead = 0, fallV = 0; const base = new Matrix4(), H = .93, S = 1.32;
    this.on((dt) => {
      this.pose(e, m); cp.setFromMatrixPosition(m); const lock = e.alive ? e.value : 0;
      // toppling: an inverted pendulum with one small bounce
      if (e.alive) { dead = fallV = 0; } else if (dead < 1.48) { fallV += (2 + 9 * Math.sin(dead + .15)) * dt; dead += fallV * dt; if (dead >= 1.48) { dead = 1.48; if (fallV > 1.4) { fallV *= -.28; dead -= .001; } } }
      // polite nod while idle, dead steady once it has measured you
      let ty = Math.sin(this.time * .7 + e.pos.x) * .6, tp = Math.sin(this.time * 1.1) * .06;
      if (lock > .02) { qi.copy(e.quat).invert(); aim.copy(this.world.player.eye).sub(cp).applyQuaternion(qi); aim.y -= 1.25; ty = Math.atan2(-aim.x, -aim.z); tp = Math.atan2(aim.y, Math.hypot(aim.x, aim.z)); }
      if (!e.alive) { ty = yaw; tp = -.7; } let dy = ty - yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); yaw += dy * (1 - Math.exp(-(lock > .02 ? 14 : 3) * dt)); pitch = damp(pitch, tp, 8, dt);
      const c = lock > .02 ? COL.red : COL.amber, g = e.alive ? 1.6 + lock * 5 : .05;
      base.copy(m).multiply(L.makeRotationX(dead)); parts[0].set(M.copy(base).multiply(L.makeScale(1.15, 1.5, 1.15)).multiply(tr(0, .5, 0))).glow(c, g); M.copy(base).multiply(tr(0, H, 0)).multiply(L.makeRotationY(yaw)).multiply(L.makeScale(S, S, S)); parts[1].set(M).glow(c, g); M.multiply(tr(0, .16, 0)).multiply(L.makeRotationX(pitch)); parts[2].set(M).glow(c, g * 1.3);
      for (const p of parts) p.param(this.hl(e)); if (++tick > 6) { tick = 0; for (const p of parts) p.light(this.stat, cp.x, cp.y + .8, cp.z); }
      if (lock > .02) { v.set(0, 0, -.32).applyMatrix4(M); aim.copy(this.world.player.eye); aim.y -= .25; this.fx.laser(v, aim, COL.red, .02 + .05 * lock); this.fx.glow(v, COL.red, .15 + .3 * lock, 0, lock); }
      this.fx.shadow(v.set(0, 0, .55 * dead).applyQuaternion(e.quat).add(cp), UP, .75, .6);
    });
  }
  protected exit(e: EntityState) {
    const m = this.mount(e), sh = this.add('exit.shell', e, 1.2), halo = this.add('exit.halo', e, 1.2), l = this.add('exit.door', e, 1.2), r = this.add('exit.door', e, 1.2); let a = 0, rode = 0, burst = 0, was = e.on; for (const p of [sh, l, r]) p.boost(.3);
    // a column of light over the roof makes the goal readable across the biggest rooms
    const up = new Vector3(0, 1, 0).applyQuaternion(e.quat), z = new Vector3(0, 0, 1).applyQuaternion(e.quat), roof = e.pos.clone().addScaledVector(up, 3.45).addScaledVector(z, .5), free = this.ground(roof, up, 40), h = free > 39 ? 0 : free, open = this.world.level.isSolid(Math.floor(roof.x), Math.floor(roof.y), Math.floor(roof.z)), base = open ? e.pos.clone().addScaledVector(up, 3.3).addScaledVector(z, 1.6) : roof;
    const high = open ? this.ground(base, up, 40) : h, top = base.clone().addScaledVector(up, Math.min(high || 16, 22)), lamp = base.clone().addScaledVector(up, .15), sill = e.pos.clone().addScaledVector(z, 2.1);
    const nd = has(variant('exit.needle')) ? this.add('exit.needle', e, 1.2) : null; nd?.boost(.3); // the station's gauge
    const ring = [[-.93, -.95], [.93, -.95], [.93, .9], [-.93, .9]].map(() => new Vector3()), at = [[-.93, -.95], [.93, -.95], [.93, .9], [-.93, .9]];
    this.on((dt) => {
      // unlocked: the column flares up and calms down again. In the lift: the drawn doors close (the solid one stays open), the halo brightens and light runs up the cabin
      if (e.on && !was && this.world.time > .3) burst = 1; was = e.on; burst = Math.max(0, burst - dt / 1.2); const b = burst * burst * (3 - 2 * burst);
      if (this.world.complete && e.on && e.pos.distanceToSquared(this.world.player.pos) < 12) rode += dt; const shut = ease(Math.min(1, rode / .6)), up1 = Math.min(1, rode / .8);
      const lit = ease(e.t), t = lit * (1 - shut), c = signal(lit); a += dt * (.15 + e.t * .8 + shut * 5); sh.glow(c, 2.4 + 1.6 * lit + 2.5 * b + 2 * up1); halo.set(M.copy(m).multiply(tr(0, 3.02, 0)).multiply(L.makeRotationY(a))).glow(c, 2 + 2 * lit + 5 * b + 5 * up1);
      if (rode > 0) for (let i = 0; i < 3; i++) { const h = (rode - i * .16) / .6; if (h <= 0 || h >= 1) continue; const f = Math.sin(h * Math.PI); at.forEach(([x, z1], j) => ring[j].set(x, .1 + 2.75 * h, z1).applyMatrix4(m)); w3.set(0, 0, 0); for (let j = 0; j < 4; j++) this.fx.laser(ring[j], ring[(j + 1) % 4], RUN.copy(c).multiplyScalar(.9 * f), .07); }
      nd?.set(M.copy(m).multiply(tr(0, 1.62, -1.035)).multiply(L.makeRotationZ(.022 * Math.sin(this.time * .9) + .16 * Math.sin(rode * 9) * Math.exp(-2.2 * rode)))).glow(c, 3);
      const k = 1 - .74 * t; l.set(M.copy(m).multiply(tr(t * 1.01, 0, 1.0)).multiply(L.makeScale(k, 1, 1))).glow(c, 3); r.set(M.copy(m).multiply(tr(-t * 1.01, 0, 1.0)).multiply(L.makeRotationY(Math.PI)).multiply(L.makeScale(k, 1, 1))).glow(c, 3);
      const pulse = .85 + .15 * Math.sin(this.time * 1.7); if (b > 0) signal(1); /* the flare is mint from its first frame */ this.fx.column(base, top, c, .9 * (1 + 2 * b), (.32 + .75 * lit) * pulse * (1 + 2 * b)); this.fx.glow(lamp, c, .9 + .5 * lit + 2.6 * b, 0, .35 + .5 * lit + b);
      if (t > .02) this.fx.spill(sill, up, 1.9 + 1.4 * b, (.16 + .2 * b) * t); });
  }
  protected prop(e: EntityState<DefOf<'prop'>>) {
    const n = resolveModel(e.def.model); // things that stand on a floor stand on any side: `dir` is their up
    if (e.def.dir && /^(floor|floating)/.test(PROP_MODELS[n])) { const d = e.def.dir, k = d[0] === '-' ? -1 : 1; e.quat.setFromUnitVectors(UP, w3.set(d[1] === 'x' ? k : 0, d[1] === 'y' ? k : 0, d[1] === 'z' ? k : 0)).multiply(q.setFromAxisAngle(UP, (e.def.yaw ?? 0) * Math.PI / 180)); }
    if (n === 'papers') { this.papers(e, e.def.scale ?? 1); return; }
    const s = e.def.scale ?? 1, m = new Matrix4().compose(e.pos, e.quat, new Vector3(s, s, s)), g = part(`prop.${n}`); g.computeBoundingBox(); g.boundingBox!.getCenter(v).applyMatrix4(m); const at = v.clone();
    const mk = (k: string) => this.set.add(k).set(m).light(this.stat, at.x, at.y, at.z).glow(IDLE, 2), body = mk(`prop.${n}`); if (this.world.def.riftGravity && LOOSE.has(n)) this.drift(e, m, body, g);
    // moving pieces: prop.<name>.spin turns about its local z, .sway swings about the origin, .slide moves along y
    const at2 = (k: string) => (part(k).boundingBox ?? (part(k).computeBoundingBox(), part(k).boundingBox))!.getCenter(new Vector3());
    if (has(`prop.${n}.spin`)) { const p = mk(`prop.${n}.spin`), c = at2(`prop.${n}.spin`), sp = n === 'fan' ? 2.4 : .25; this.on((_, t) => { p.set(M.copy(m).multiply(tr(c.x, c.y, c.z)).multiply(L.makeRotationZ(t * sp)).multiply(L.makeTranslation(-c.x, -c.y, -c.z))); }); }
    if (has(`prop.${n}.sway`)) { const p = mk(`prop.${n}.sway`), ph = e.pos.x * 1.7 + e.pos.z, k = n === 'plumbbob' ? .07 : .025; this.on((_, t) => { p.set(M.copy(m).multiply(L.makeRotationX(Math.sin(t * .8 + ph) * k)).multiply(M2.makeRotationZ(Math.sin(t * .63 + ph * 2) * k))); }); }
    for (const i of [0, 1]) if (has(`prop.${n}.slide${i}`)) { const p = mk(`prop.${n}.slide${i}`); this.on((_, t) => { p.set(M.copy(m).multiply(tr(0, Math.sin(t * .9 + i * Math.PI) * .45, 0))); }); }
    // life of the station, slow and small: .pulse breathes, .blink is a status light, .plumb a line that swings from the top of its display
    const own = (k: string) => has(variant(`prop.${n}.${k}`)), ph = (e.pos.x * 1.3 + e.pos.y * .7 + e.pos.z * 2.1) % 6.28;
    for (const [i, k] of ['pulse', 'pulse0', 'pulse1', 'pulse2'].entries()) if (own(k)) { const p = mk(`prop.${n}.${k}`); this.on((_, t) => { p.glow(EMBER, 2.2 + .75 * Math.sin(t * .55 + ph - i * 1.4)); }); }
    for (const i of [0, 1, 2]) if (own(`blink${i}`)) { const p = mk(`prop.${n}.blink${i}`), T = 3.5 + i * 1.7 + ph * .3, c = i === 1 ? CREAM : EMBER; this.on((_, t) => { const f = (t / T + ph + i * .37) % 1; p.glow(c, .35 + 2 * Math.min(1, Math.max(0, Math.min(f, .62 - f) * 9))); }); }
    if (own('plumb')) { const k = variant(`prop.${n}.plumb`), p = mk(k), b = at2(k) && part(k).boundingBox!, x = (b.min.x + b.max.x) / 2, y = b.max.y; this.on((_, t) => { p.set(M.copy(m).multiply(tr(x, y, 0)).multiply(L.makeRotationZ(Math.sin(t * .7 + ph) * .16 * (.6 + .4 * Math.sin(t * .11 + ph)))).multiply(M2.makeTranslation(-x, -y, 0))); }); }
    if (n === 'clockhand') this.clockhand(e, mk(`prop.${n}.hand`), m);
    if (has(`prop.${n}.hour`)) { const h = mk(`prop.${n}.hour`), mi = mk(`prop.${n}.minute`); this.on((_, t) => { h.set(M.copy(m).multiply(L.makeRotationZ(-(1.1 + t / 600)))); mi.set(M.copy(m).multiply(L.makeRotationZ(-Math.floor(t) * .105))); }); }
  }

  /** loose sheets carried round by a slow draught; they vanish where the level is solid */
  private papers(e: EntityState, spread: number) {
    const W = 8 * spread, H = 5 * spread, h = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7 + e.pos.x * 7.3 + e.pos.z * 3.1) * 43758.5; return x - Math.floor(x); }, wrap = (x: number, w: number) => x - Math.floor(x / w + .5) * w, eu = new Euler();
    for (let i = 0; i < 14; i++) { const p = this.set.add('prop.paper.sheet'), sp = .25 + .5 * h(i, 1), ph = h(i, 2) * 6.28, m = new Matrix4(), at = new Vector3(), sc = new Vector3().setScalar(.7 + h(i, 6) * .8), qq = new Quaternion(); let tick = i;
      this.on((_, t) => {
        const x = wrap(h(i, 3) * W + t * sp, W), z = wrap(h(i, 4) * W + t * sp * .35 + Math.sin(t * .3 + ph) * .8, W), y = wrap(h(i, 5) * H - t * .06 + Math.sin(t * .9 * sp + ph) * .5, H);
        at.set(e.pos.x + x, e.pos.y + y, e.pos.z + z); const edge = Math.min(W / 2 - Math.abs(x), W / 2 - Math.abs(z), H / 2 - Math.abs(y)), inside = this.world.level.isSolid(Math.floor(at.x), Math.floor(at.y), Math.floor(at.z)); p.show(!inside); if (inside) return;
        qq.setFromEuler(eu.set(Math.sin(t * .8 * sp + ph) * .9 + .3, t * .35 * (h(i, 7) - .5) + ph, Math.cos(t * .65 * sp + ph * 2) * .8)); p.set(m.compose(at, qq, w3.copy(sc).multiplyScalar(Math.min(1, Math.max(.001, edge * 2.5))))); if (++tick % 16 === 0) p.light(this.stat, at.x, at.y, at.z);
      }); p.light(this.stat, e.pos.x, e.pos.y, e.pos.z); }
  }

  /** ending: furniture that nobody holds down any more, and later falls wherever the player says */
  private drift(e: EntityState, live: Matrix4, p: Part, g: BufferGeometry) {
    const m = live.clone(), h = (k: number) => { const x = Math.sin((e.pos.x * 12.9 + e.pos.y * 78.2 + e.pos.z * 37.7) * (k + 1)) * 43758.5; return x - Math.floor(x) - .5; };
    const c = new Vector3(), off = new Vector3(), vel = new Vector3(), ax = new Vector3(h(1), h(2), h(3)).normalize(), rot = new Quaternion(), end = new Quaternion(), qq = new Quaternion(), size = new Vector3(), half = { v: .5 }; let first = true, land = false, spin = .1 + Math.abs(h(4)) * .25, tick = 0;
    this.on((dt) => {
      const a = this.world.adrift; if (!a || dt <= 0) return;
      if (first) { first = false; g.boundingBox!.getCenter(c); g.boundingBox!.getSize(size); half.v = size.y / 2; vel.set(0, 1, 0).applyQuaternion(e.quat).multiplyScalar(.22 + Math.abs(h(5)) * .5).add(w3.set(h(6), h(7), h(8)).multiplyScalar(.22)); }
      const at = v.copy(c).applyMatrix4(m).add(off).clone();
      if (a === 2) { const d = this.world.player.down; if (!land) { land = true; w3.set(0, -1, 0).applyQuaternion(qq.copy(rot).multiply(e.quat)); end.setFromUnitVectors(w3, d).multiply(rot); }
        vel.addScaledVector(d, 18 * dt); const free = this.ground(at, d, 70) - half.v, fall = vel.dot(d) * dt; rot.slerp(end, 1 - Math.exp(-dt * (free < 6 ? 7 : 1.5)));
        if (fall >= free) { off.addScaledVector(d, Math.max(0, free)); const vn = vel.dot(d); vel.addScaledVector(d, -vn * 1.22).multiplyScalar(vn > 2 ? .6 : 0); } else off.addScaledVector(vel, dt); }
      else { vel.multiplyScalar(Math.exp(-.02 * dt)); off.addScaledVector(vel, dt); rot.premultiply(qq.setFromAxisAngle(ax, spin * dt)); if (this.ground(at, qq2v(vel), 3) < half.v + .2) vel.multiplyScalar(-.5); }
      // turn about the middle, not about the feet
      const w0 = v.copy(c).applyMatrix4(m); live.makeTranslation(w0.x + off.x, w0.y + off.y, w0.z + off.z).multiply(M.makeRotationFromQuaternion(rot)).multiply(M2.makeTranslation(-w0.x, -w0.y, -w0.z)).multiply(m); p.set(live); if (++tick % 8 === 0) p.light(this.stat, at.x, at.y, at.z);
    });
  }

  // ---- pairing marks: a producer and everything that listens to it carry the same small glyph
  private links(es: EntityState[]) {
    const by = new Map(es.map((e) => [e.id, e])), makers = es.filter((e) => ['button', 'pedestal', 'receiver', 'relay'].includes(e.type)), used = new Set<string>();
    const ids = (x: string | undefined, seen = new Set<string>()): string[] => !x ? [] : [...new Set((x.match(/[A-Za-z_]\w*/g) ?? []).flatMap((id) => { if (seen.has(id)) return []; seen.add(id); const e = by.get(id); if (!e) return []; if (e.type === 'latch') return ids((e.def as DefOf<'latch'>).set, seen); return makers.includes(e) ? [id] : []; }))];
    const users = es.flatMap((e) => { const k = ids((e.def as { when?: string }).when); return k.length && ['door', 'laser', 'bridge', 'funnel', 'pad', 'dropper', 'exit'].includes(e.type) ? [{ e, k }] : []; }); users.forEach((u) => u.k.forEach((i) => used.add(i)));
    for (const e of es) { // a switch sends a light to what it works (see runs)
      if (!['door', 'laser', 'bridge', 'funnel', 'pad', 'dropper', 'exit', 'mover', 'field', 'plumb'].includes(e.type)) continue; const d = e.def as { when?: string; box?: { min: [number, number, number]; max: [number, number, number] } };
      const to = d.box ? vec(d.box.min).add(vec(d.box.max)).multiplyScalar(.5) : e.type === 'exit' ? new Vector3(0, 3.1, .9).applyMatrix4(this.mount(e)) : e.pos;
      for (const id of ids(d.when)) { const l = this.works.get(id) ?? []; if (l.length < 4 && by.get(id)!.type !== 'relay') l.push(to); this.works.set(id, l); } }
    if (used.size < 2) return; // one producer needs no telling apart
    const index = new Map(makers.filter((m) => used.has(m.id)).map((m, i) => [m.id, i % GLYPHS]));
    const mark = (src: EntityState, m: Matrix4) => { const i = index.get(src.id)!, p = this.set.add(define(`glyph.${i}`, () => glyph(i))); v.set(0, 0, .3).applyMatrix4(m); p.set(m).light(this.stat, v.x, v.y, v.z); this.on(() => { p.glow(signal(src.on ? 1 : 0), src.on ? 3.2 : 1.5); }); };
    const LOCAL: Partial<Record<EntityType, [number, number, number]>> = { button: [0, -.98, .0], pedestal: [0, -.42, 0], receiver: [0, .68, 0], laser: [0, .58, 0], bridge: [0, .42, 0], funnel: [0, 1.45, 0], pad: [0, -1.02, 0], dropper: [0, .95, 0], exit: [0, 0, 0] };
    for (const m of makers) if (index.has(m.id)) { const o = LOCAL[m.type]; if (!o) continue; mark(m, this.mount(m).multiply(tr(...o))); }
    for (const { e, k } of users) k.slice(0, 5).forEach((id, i) => { const src = by.get(id)!, dx = (i - (Math.min(k.length, 5) - 1) / 2) * .34;
      if (e.type === 'door') { const d = e.def as DefOf<'door'>; if (d.through === 'y') return; const mn = vec(d.box.min), mx = vec(d.box.max), c = mn.clone().add(mx).multiplyScalar(.5), N = d.through === 'x' ? new Vector3(1, 0, 0) : ZP.clone(), half = mx.clone().sub(mn).dot(N) / 2;
        for (const s of [-1, 1]) { const n = N.clone().multiplyScalar(s), x = new Vector3().crossVectors(UP, n), at = new Vector3(c.x, mx.y + .3, c.z).addScaledVector(x, dx); // walk out until the wall ends
          let k2 = half; const solid = (t: number) => { const p = at.clone().addScaledVector(n, t); return this.world.level.isSolid(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)); }; while (k2 < half + 2 && solid(k2 + .05)) k2 += .25; mark(src, new Matrix4().makeBasis(x, UP, n).setPosition(at.addScaledVector(n, Math.round(k2 * 4) / 4))); } return; }
      if (e.type === 'exit') { mark(src, this.mount(e).multiply(tr(dx, 3.5, 1.2))); return; }
      const o = LOCAL[e.type]!; mark(src, this.mount(e).multiply(tr(o[0] + dx, o[1], o[2]))); });
  }

  /** a great hand of light: one step of six degrees per second of game time, with a tiny bounce; holds still while its `when` is false */
  private clockhand(e: EntityState<DefOf<'prop'>>, p: Part, m: Matrix4) {
    const runs = compile(e.def.when), on = (id: string) => !!this.world.entities.get(id)?.on; let last = this.world.time, run = 0, n = 0, since = 9;
    this.on(() => {
      const t = this.world.time, dt = Math.max(0, t - last); last = t; since += dt; if (runs(on)) run += dt; if (run >= 1) { run %= 1; n = (n + 1) % 60; since = 0; }
      p.set(M.copy(m).multiply(L.makeRotationZ(-(n - Math.exp(-11 * since) * Math.cos(24 * since)) * Math.PI / 30))).glow(CREAM, 2.6);
    });
  }

  private works = new Map<string, Vector3[]>(); private runs: { a: Vector3; b: Vector3; len: number; t: number; T: number }[] = [];
  /** light that runs from a switch to the things it works: a bright head, a thread behind it, a flash where it arrives */
  private run(dt: number) {
    const c = signal(1);
    for (let i = this.runs.length - 1; i >= 0; i--) { const r = this.runs[i]; r.t += dt; const k = r.t / r.T, out = Math.max(0, (r.t - r.T) / .45); if (out >= 1) { this.runs.splice(i, 1); continue; }
      const h = Math.min(1, k * k * (1.6 - .6 * k)), tail = Math.max(0, h - 9 / r.len) * (1 - out) + out; v.lerpVectors(r.a, r.b, h); w3.lerpVectors(r.a, r.b, Math.min(tail, h)); const f = 1 - out;
      if (h - tail > .001) this.fx.laser(w3, v, RUN.copy(c).multiplyScalar(1.3 * f), .11); this.fx.glow(v, c, k < 1 ? .55 : .8 + 1.8 * out, 0, (k < 1 ? 1.2 : 1.6) * f * f); }
  }

  // ---- frame
  /** where the carried cube sits in the player's own eye, also when it is held through a rift: only that sight of it turns see-through */
  private carried(camera: PerspectiveCamera) {
    const id = this.world.player.holding, g = id && currentLook() === 'meridian' && this.world.entities.get(id)?.type === 'cube' ? this.ghosts.get(id) : null; if (!g) { if (peek.value === 0) heldAt.value.w = 0; return; }
    let best = Infinity; const at = v.setFromMatrixPosition(g), eye = camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    for (const r of ['', 'a', 'b'] as const) { if (r && !(this.world.rifts.a.open && this.world.rifts.b.open)) break;
      w3.copy(r ? this.world.mapPoint(r, at) : at).applyMatrix4(eye); const off = w3.z < 0 ? Math.hypot(w3.x, w3.y) + Math.max(0, -w3.z - 2.6) * 9 : Infinity; if (off < best) { best = off; heldAt.value.set(w3.x, w3.y, w3.z, 1); } }
  }
  update(dt: number, camera: PerspectiveCamera) {
    this.time += dt; clock.value = this.time; peek.value = damp(peek.value, this.world.player.holding ? 1 : 0, 8, dt); if (peek.value < .01) peek.value = 0; this.fx.begin();
    for (const f of this.upd) f(dt, this.time);
    for (let i = this.burns.length - 1; i >= 0; i--) { const b = this.burns[i]; b.t += dt * 1.25; if (b.t >= 1) { for (const p of b.p) p.show(false); this.burns.splice(i, 1); this.free.push(b.p); } else { M.copy(b.m); M.elements[13] += b.t * b.t * .5; for (const p of b.p) p.set(M).param(0, .01 + b.t); } }
    for (let i = this.tracers.length - 1; i >= 0; i--) { const s = this.tracers[i]; s.t -= dt; if (s.t <= 0) { this.tracers.splice(i, 1); continue; } this.fx.laser(s.a, s.b, COL.amber, .07 * s.t / .08); this.fx.glow(s.b, COL.amber, .25, 2); this.fx.glow(s.a, COL.amber, .35, 1); }
    let key = ''; for (const p of this.plumbs) key += (p.e.def as DefOf<'plumb'>).when && !p.e.on ? '0' : '1';
    if (key !== this.plumbKey) { this.plumbKey = key; this.fx.setPlumbs(() => this.plumbs.forEach((p, i) => { if (key[i] === '1') this.fx.plumb(p.min, p.size, p.down, p.n, i); })); }
    this.run(dt); this.carried(camera); if (this.world.mate && !this.mate) { this.meet(); if (currentLook() === 'meridian') dropEdgeCode(this.group); this.setEnvironment(this.env); }
    this.avatar.update(dt, this.fx, this.straddle, this.ground); if (this.mate) { this.mate.update(dt, this.fx, this.straddle, this.ground); this.group.userData.mateTip = this.mate.gone === 0 ? this.mate.tip : null; } this.fx.end(); this.vm.update(dt, camera);
  }
  private free: Part[][] = [];
  onEvents(ev: SimEvent[]) {
    this.vm.onEvents(ev);
    for (const x of ev) {
      if (x.t === 'launch') this.launches.set(x.pad, 1); else if (x.t === 'mate') { if (x.e.t === 'launch') this.launches.set(x.e.pad, 1); else if (x.e.t === 'shoot') this.mate?.shot(); }
      else if (x.t === 'spawn') this.dropAt.get(x.id)?.();
      else if (x.t === 'shot') this.tracers.push({ a: x.from.clone(), b: x.to.clone(), t: .08 });
      else if (x.t === 'dissolve') this.burn(x.id, x.pos);
      else if (x.t === 'signal' && x.on && this.world.time > .3) for (const b of this.works.get(x.id) ?? []) { const a = new Vector3(0, 0, x.type === 'pedestal' ? 1.1 : .25).applyQuaternion(this.world.entities.get(x.id)!.quat).add(x.pos), len = Math.max(.5, a.distanceTo(b)); if (this.runs.length < 12) this.runs.push({ a, b, len, t: 0, T: Math.min(.9, .3 + len / 70) }); }
    }
  }
  private burnPool = new PartSet(); private burnReady = false;
  private burn(id: string, pos: Vector3) {
    if (!this.burnReady) { this.burnReady = true; for (let i = 0; i < 4; i++) { const p = [this.burnPool.add('cube.body')]; p[0].show(false).rim(COL.amber); this.free.push(p); } this.burnPool.build(this.group); }
    const p = this.free.pop(); if (!p) return; const m = (this.ghosts.get(id) ?? new Matrix4()).clone().setPosition(pos); for (const x of p) x.show(true).light(this.stat, pos.x, pos.y, pos.z).glow(COL.amber, 2); this.burns.push({ p, m, t: 0 });
  }
  setEnvironment(env: Texture | null) { this.env = env; for (const s of [this.set, this.avatar.set, this.vm.set]) s.env(env); this.mate?.set.env(env); for (const b of this.bodies) if (b.material.envMap !== env) { b.material.envMap = env; b.material.needsUpdate = true; } }
  dispose() { for (const b of this.bodies) { b.geometry.dispose(); b.material.dispose(); } this.set.dispose(); this.burnPool.dispose(); this.fx.dispose(); this.avatar.dispose(); this.mate?.dispose(); this.vm.dispose(); if (this.signs) { const s = this.signs as import('three').Mesh; s.geometry.dispose(); const m = s.material as import('three').MeshBasicMaterial; m.map?.dispose(); m.dispose(); } this.group.removeFromParent(); }
}
