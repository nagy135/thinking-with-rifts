// The two things that belong to the player: the suited figure seen through rifts, and the tool in the hand (one per look).
import { Color, Euler, Matrix3, Matrix4, Object3D, Quaternion, SphericalHarmonics3, Vector3, type IUniform, type PerspectiveCamera } from 'three';
import { LAYER_AVATAR, type StaticWorld } from '../contracts';
import type { Look, RiftId } from '../../level/types';
import type { SimEvent, WorldView } from '../../sim/state';
import { type Part, PartSet, probe } from './batch';
import { COL, type Fx } from './fx';
import type { Straddle } from './index';
import { hasPart, currentLook } from './kit';

const v = new Vector3(), v2 = new Vector3(), q = new Quaternion(), e = new Euler(), one = new Vector3(1, 1, 1), X = new Vector3(), Y = new Vector3(), Z = new Vector3();
const damp = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);
const joint = (out: Matrix4, parent: Matrix4, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => out.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one).premultiply(parent);

const LIMBS = ['pelvis', 'chest', 'head', 'uparm', 'uparm', 'forearm', 'forearm', 'thigh', 'thigh', 'shin', 'shin', 'boot', 'boot'] as const;

/** asks the library without `part()`, which would register a stand-in and make every later question say yes */
const toolLook = (): Look => hasPart(`tool.${currentLook()}.body`) ? currentLook() : 'bureau';

export class Avatar {
  readonly set = new PartSet(); private parts: Part[][] = []; private m = LIMBS.map(() => new Matrix4()).concat(new Matrix4()); private root = new Matrix4(); private tmp = new Matrix4();
  private phase = 0; private air = 0; private run = 0; private heading = new Vector3(0, 0, -1); private stride = 0; private lean = 0; private t = 0;
  constructor(parent: Object3D, private world: WorldView, private stat: StaticWorld) {
    for (let c = 0; c < 2; c++) this.parts.push([...LIMBS.map((n) => this.set.add(`avatar.${n}`)), this.set.add(`tool.${toolLook()}.body`)]);
    this.set.build(parent, LAYER_AVATAR);
  }
  update(dt: number, fx: Fx, straddle: Straddle, ground: (p: Vector3, d: Vector3) => number) {
    const w = this.world, p = w.player, m = this.m; this.t += dt;
    const up = Y.copy(p.down).negate(); v2.set(0, 0, -1).applyQuaternion(p.view); const pitch = Math.asin(Math.max(-1, Math.min(1, v2.dot(up)))); v2.addScaledVector(up, -v2.dot(up));
    if (v2.lengthSq() > .02) this.heading.copy(v2.normalize()); else { this.heading.addScaledVector(up, -this.heading.dot(up)); if (this.heading.lengthSq() < 1e-3) this.heading.set(up.y, up.z, up.x); this.heading.normalize(); }
    Z.copy(this.heading).negate(); X.crossVectors(up, Z);
    v2.copy(p.prevPos).lerp(p.pos, w.alpha).addScaledVector(p.down, .875);
    this.root.makeBasis(X, up, Z).setPosition(v2);
    const vx = p.vel.dot(X), vz = p.vel.dot(Z), sp = Math.hypot(vx, vz), vy = p.vel.dot(up);
    this.air = damp(this.air, p.onGround ? 0 : 1, 10, dt); this.run = damp(this.run, p.onGround ? Math.min(1, sp / 5.5) : 0, 9, dt); this.phase += dt * (3.2 + sp * 1.55) * (vz > .5 ? -1 : 1) * (sp > .2 ? 1 : 0); this.stride = damp(this.stride, Math.max(-1, Math.min(1, -vz / 5)), 8, dt); this.lean = damp(this.lean, Math.max(-1, Math.min(1, vx / 6)), 8, dt);
    const r = this.run, a = this.air, s = Math.sin(this.phase), c = Math.cos(this.phase), br = Math.sin(this.t * 1.8) * .012 * (1 - r), bounce = Math.abs(c) * .05 * r;
    // body: faces -z
    joint(m[0], this.root, 0, .93 - .06 * r + bounce - .02 * a, 0, -.08 * r * this.stride, s * .16 * r, -.08 * this.lean);
    joint(m[1], m[0], 0, .1, 0, -.12 * r * this.stride + br - .15 * a * Math.max(0, -vy / 12), -s * .24 * r, 0);
    joint(m[2], m[1], 0, .47, -.01, Math.max(-.7, Math.min(.7, pitch * .7)), s * .08 * r, 0);
    // left arm swings, right arm carries the Bodkin along the view pitch
    joint(m[3], m[1], -.215, .4, 0, -s * .75 * r - .5 * a, 0, -.14 - .9 * a); joint(m[5], m[3], 0, -.29, 0, .35 + .7 * r + .4 * a, 0, 0);
    const hold = p.holding ? .25 : 0;
    joint(m[4], m[1], .215, .4, 0, .75 + pitch * .75 + hold, 0, .1); joint(m[6], m[4], 0, -.29, 0, .85 + pitch * .25 - hold, -.15, 0);
    joint(m[13], m[6], -.01, -.3, -.03, -Math.PI / 2, 0, 0);
    for (const k of [0, 1]) { const g = k ? -1 : 1, sw = s * g, lift = Math.max(0, c * g);
      joint(m[7 + k], m[0], g * -.1, .02, 0, sw * .85 * r * this.stride + lift * .35 * r + a * (k ? .75 : .2), 0, g * -.03 - a * g * .06 + sw * .3 * r * this.lean);
      joint(m[9 + k], m[7 + k], 0, -.43, 0, -(.12 + lift * 1.35) * r - a * (k ? 1.2 : .5), 0, 0);
      joint(m[11 + k], m[9 + k], 0, -.43, 0, .12 * r + sw * -.2 * r - a * .35, 0, 0); }
    const clip = straddle(v.copy(v2).addScaledVector(up, .9), 1.05), sh = probe(this.stat, v2.addScaledVector(up, 1));
    for (let k = 0; k < 2; k++) for (let i = 0; i < 14; i++) {
      const part = this.parts[k][i], on = !p.dead && (k === 0 || !!clip) && (i < 13 || w.def.gun !== 'none'); part.show(on); if (!on) continue;
      part.set(k ? this.tmp.multiplyMatrices(clip!.map, m[i]) : m[i]).clip(clip ? (k ? clip.out : clip.in) : null).sh(sh).glow(COL.mint, 2.2);
    }
    const d = ground(v2, p.down); if (d < 5) fx.shadow(v.copy(v2).addScaledVector(p.down, d), up, .42 + d * .1, .55 * (1 - (d - 1) / 4));
  }
  dispose() { this.set.dispose(); }
}

const CREAM = new Color('#ffe2b4');
type V3 = [number, number, number];
/** frame whose +z looks along n */
function facing(at: V3, n: V3) { const z = new Vector3(...n).normalize(), x = new Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x); return new Matrix4().makeBasis(x, y, z).setPosition(...at); }
/** Rest pose in camera space and where the moving pieces sit in tool space (see scripts/blender/tools.py). `side` turns the tool a little further so that its instruments can be read. */
export const TOOLS: Record<Look, { pos: V3; rot: V3; scale: number; muzzle: V3; turn: Matrix4; move: Matrix4 }> = {
  meridian: { pos: [.245, -.122, -.53], rot: [.085, .27, -.02], scale: 1.08, muzzle: [0, 0, -.229], turn: new Matrix4().makeTranslation(0, 0, -.229), move: new Matrix4().makeTranslation(.0065, .0010, .1192) },
  bureau: { pos: [.258, -.118, -.56], rot: [.07, .24, -.03], scale: 1.05, muzzle: [0, 0, -.312], turn: new Matrix4().makeTranslation(.026, -.001, .0965), move: new Matrix4().makeTranslation(.004, .0605, .066) },
  tidal: { pos: [.268, -.122, -.56], rot: [.07, .30, -.02], scale: 1.14, muzzle: [0, 0, -.255], turn: new Matrix4().makeTranslation(.025, -.013, .110), move: facing([-.020, .035, .064], [-.5, .46, .8]) },
  ink: { pos: [.265, -.128, -.55], rot: [.06, .46, -.02], scale: 1.12, muzzle: [0, .009, -.252], turn: new Matrix4().makeTranslation(0, .004, .116), move: facing([-.019, -.0245, .034], [-1, 0, 0]) },
};

/** Camera-space hero model. Root holds one solid and one glass batch; root.userData.muzzle is the tip in camera space. */
export class Viewmodel {
  readonly root = new Object3D(); private rot: IUniform<Matrix3> = { value: new Matrix3() }; readonly set = new PartSet(this.rot); readonly look: Look = toolLook(); private cfg = TOOLS[this.look];
  private body = this.set.add(`tool.${this.look}.body`); private hand = this.set.add(`tool.${this.look}.hand`); private front = this.set.add(`tool.${this.look}.front`); private wheel = this.set.add(`tool.${this.look}.turn`); private dial = this.set.add(`tool.${this.look}.move`);
  private wells = { a: this.set.add(`tool.${this.look}.a`), b: this.set.add(`tool.${this.look}.b`) }; private spark = this.set.add('tool.flash');
  /** meridian only: armour plates, lower prong, core, light under the plates, charge segments */
  private more = this.look === 'meridian' ? (Object.fromEntries(['l', 'r', 'low', 'core', 'glow', 's0', 's1', 's2', 's3', 's4'].map(n => [n, this.set.add(`tool.meridian.${n}`)])) as Record<string, ReturnType<PartSet['add']>>) : null;
  private open = 0; private openV = 0; private whirl = .9;
  private flash = { a: 0, b: 0 }; private level = { a: 1, b: 1 }; private last: RiftId = 'a'; private kick = 0; private kickV = 0; private spin = 0; private spinTo = 0; private lastQ = new Quaternion(); private sway = new Vector3(); private bob = 0; private bobK = 0; private low = 0; private fail = 0; private fall = 0; private t = 0;
  private hang = new Vector3(0, -1, 0); private hangV = new Vector3(); private lastVel = new Vector3(); private read = 0; private readV = 0; private pull = new Vector3();
  private light = new SphericalHarmonics3(); private fresh = new SphericalHarmonics3(); private first = true;
  private base = new Matrix4(); private m = new Matrix4(); private r = new Matrix4(); private scale = new Vector3(); private muzzle = new Vector3();
  constructor(private world: WorldView, private stat: StaticWorld) { this.set.build(this.root); this.root.userData.muzzle = this.muzzle; }
  onEvents(ev: SimEvent[]) { for (const x of ev) {
    if (x.t === 'shoot') { this.last = x.rift; this.flash[x.rift] = 1; this.level[x.rift] = .22; this.kickV += 3.2; this.spinTo += (x.rift === 'a' ? 1 : -1) * Math.PI * (this.look === 'tidal' ? 2 / 3 : .5); this.readV += this.look === 'tidal' ? 9 : 0; this.fail = x.ok ? 0 : 1; this.openV += 26; this.whirl += 34; }
    else if (x.t === 'land') this.kickV -= Math.min(4, x.speed * .12 + Math.max(0, x.speed - 10) * .16); else if (x.t === 'grab') this.kickV += .6; else if (x.t === 'useFail') this.fail = 1;
    else if (x.t === 'riftPass' && x.who === 'player') this.readV += 4;
  } }
  update(dt: number, camera: PerspectiveCamera) {
    const p = this.world.player, gun = this.world.def.gun !== 'none', c = this.cfg; this.root.visible = gun && !p.dead; this.t += dt; if (!this.root.visible) return;
    camera.updateMatrixWorld(); this.rot.value.setFromMatrix4(camera.matrixWorld); const h1 = Math.min(dt, .033);
    // spring recoil, view sway, step bob
    this.kickV += (-this.kick * 190 - this.kickV * 17) * h1; this.kick += this.kickV * h1;
    q.copy(this.lastQ).invert().multiply(p.view); this.lastQ.copy(p.view); const jump = Math.abs(q.w) < .97; const k = jump ? 0 : 2 / Math.max(dt, .004) * Math.sign(q.w || 1);
    this.sway.x = damp(this.sway.x, Math.max(-1, Math.min(1, q.y * k * .16)), 9, dt); this.sway.y = damp(this.sway.y, Math.max(-1, Math.min(1, q.x * k * .16)), 9, dt);
    const h = v.copy(p.vel).addScaledVector(p.down, -p.vel.dot(p.down)).length(); this.bobK = damp(this.bobK, p.onGround ? Math.min(1, h / 5.5) : 0, 8, dt); this.bob += dt * (4 + h * 1.3);
    this.fall = damp(this.fall, Math.max(-1, Math.min(1, p.vel.dot(p.down) / 14)), 6, dt); this.low = damp(this.low, p.holding ? 1 : 0, 8, dt); this.fail = damp(this.fail, 0, 4, dt);
    for (const id of ['a', 'b'] as const) { this.flash[id] = damp(this.flash[id], 0, 9, dt); this.level[id] = damp(this.level[id], id === 'b' && this.world.def.gun === 'a' ? .05 : 1, 2.4, dt); }
    const by = Math.sin(this.bob * 2) * .005 * this.bobK, bx = Math.sin(this.bob) * .007 * this.bobK, br = Math.sin(this.t * 1.5) * .002;
    this.base.compose(v.set(c.pos[0] + bx + this.sway.x * .03, c.pos[1] + by + br - this.sway.y * .026 + this.fall * .022 - this.low * .07, c.pos[2] + this.kick * .42), q.setFromEuler(e.set(c.rot[0] + this.kick * 1.4 - this.sway.y * .1 - this.low * .25, c.rot[1] + this.sway.x * .12 + this.low * .1, c.rot[2] + bx * 1.5 - this.sway.x * .1)), this.scale.setScalar(c.scale));
    // instruments: a heavy needle or bubble that answers to the player's own Down
    this.pull.copy(p.down).applyQuaternion(q.setFromRotationMatrix(camera.matrixWorld).invert()); let to = 0;
    if (this.look === 'bureau') to = Math.max(-1, Math.min(1, -this.pull.x * 1.5 + this.pull.z * .8 - this.sway.x * .7 + bx * 14));
    else if (this.look === 'tidal') to = 1 - Math.exp(-p.vel.length() / 13);
    else { v2.copy(this.pull).negate().applyQuaternion(q.setFromEuler(e.set(...c.rot)).invert()); to = Math.atan2(-v2.z, v2.y) + this.sway.y * .3; to = this.read + Math.atan2(Math.sin(to - this.read), Math.cos(to - this.read)); }
    const stiff = this.look === 'tidal' ? 130 : 70; this.readV += ((to - this.read) * stiff - this.readV * (this.look === 'tidal' ? 14 : 7)) * h1; this.read += this.readV * h1; if (this.look !== 'ink') this.read = Math.max(this.look === 'bureau' ? -1 : 0, Math.min(1, this.read));
    if (this.more) { this.whirl = damp(this.whirl, .9, 1.7, dt); this.spin += this.whirl * dt; } else this.spin = damp(this.spin, this.spinTo, 7, dt);
    const flick = this.fail > .05 ? .35 + .65 * Math.abs(Math.sin(this.t * 40)) : 1;
    const sh = this.light; probe(this.stat, camera.position, this.fresh); if (this.first) { this.first = false; sh.copy(this.fresh); } else sh.lerp(this.fresh, 1 - Math.exp(-dt / .055)); // rift crossings change the light at once, the hands follow over ~150 ms
    this.body.set(this.base); this.hand.set(this.base); this.front.set(this.m.copy(this.base).multiply(this.r.makeTranslation(0, 0, this.kick * .55)));
    this.wheel.set(this.m.copy(this.base).multiply(c.turn).multiply(this.r.makeRotationZ(-this.spin)));
    this.m.copy(this.base).multiply(c.move);
    if (this.more) { // a real pendulum: lags when the player speeds up; drawn flat on the display at full length, so it stays readable when Down points away from the eye
      v.copy(p.vel).sub(this.lastVel); this.lastVel.copy(p.vel); if (v.lengthSq() > 9) v.setLength(3); v.applyQuaternion(q.setFromRotationMatrix(camera.matrixWorld).invert());
      const to3 = v2.copy(this.pull); to3.x -= this.sway.x * .5; to3.applyQuaternion(q.setFromEuler(e.set(...c.rot)).invert()); v.applyQuaternion(q);
      this.hangV.addScaledVector(to3.sub(this.hang), 110 * h1).addScaledVector(v, -.5).multiplyScalar(Math.exp(-6 * h1)); this.hang.addScaledVector(this.hangV, h1).normalize();
      v.copy(this.hang); v.z = 0; if (v.lengthSq() < .002) v.y = -.1; v.normalize(); this.m.multiply(this.r.makeRotationFromQuaternion(q.setFromUnitVectors(v2.set(0, -1, 0), v)));
      const at = (n: string, x: number, y: number, z: number) => this.more![n].set(this.r.makeTranslation(x, y, z).premultiply(this.base)), hot = this.last === 'a' ? COL.mint : COL.coral, fl = this.flash[this.last], lv = this.level[this.last];
      this.openV += (-this.open * 150 - this.openV * 15) * h1; this.open = Math.max(-.1, this.open + this.openV * h1); const o = this.open;
      at('l', -.0052 * o, .0010 * o, .0030 * o); at('r', .0052 * o, .0010 * o, .0030 * o); this.front.set(this.r.makeTranslation(0, .0050 * o, this.kick * .35).premultiply(this.base)); at('low', 0, -.0050 * o, this.kick * .35);
      at('glow', 0, 0, 0).glow(hot, (.55 + .1 * Math.sin(this.t * 2.1)) * flick + Math.max(0, o) * 5 + fl * 3);
      const big = (.35 + .65 * lv) * (1 + .05 * Math.sin(this.t * 5.3)) + fl * .5; this.more.core.set(this.r.makeScale(big, big, big).setPosition(0, .0012 * Math.sin(this.t * 1.7), -.229).premultiply(this.base)).glow(hot, (3.2 + .4 * Math.sin(this.t * 3.1)) * flick + fl * 12);
      for (let i = 0; i < 5; i++) at(`s${i}`, 0, 0, 0).glow(COL.amber, lv > .24 + i * .17 ? 2.4 * flick : .05);
      this.dial.glow(CREAM, 2.6);
    } else if (this.look === 'bureau') this.m.multiply(this.r.makeTranslation(this.read * .0215, -Math.abs(this.read) * .0006, 0)); else this.m.multiply(this.r.makeRotationZ(this.look === 'tidal' ? (135 - 270 * this.read) * Math.PI / 180 : this.read)); this.dial.set(this.m);
    for (const id of ['a', 'b'] as const) { const col = id === 'a' ? COL.mint : COL.coral, dead = id === 'b' && this.world.def.gun === 'a';
      if (this.look === 'ink') this.m.copy(this.base).multiply(this.r.makeTranslation(0, .0374, id === 'a' ? -.0170 : .0190)).multiply(this.r.makeScale(1, .1 + .86 * this.level[id], 1)); else this.m.copy(this.base);
      this.wells[id].set(this.m).glow(col, dead ? .05 : (this.look === 'ink' ? 3.6 : 1.9 + .15 * Math.sin(this.t * 2.1 + +(id === 'b'))) * flick + this.flash[id] * 7); }
    const f = this.flash[this.last]; this.muzzle.set(...c.muzzle).applyMatrix4(this.base); this.spark.show(f > .04); if (f > .04) this.spark.set(this.m.makeRotationZ(this.t * 9).scale(this.scale.setScalar(.35 + f * 1.1)).setPosition(this.muzzle)).glow(this.last === 'a' ? COL.mint : COL.coral, 4 + f * 14);
    for (const x of [this.body, this.hand, this.front, this.wheel, this.dial, this.wells.a, this.wells.b]) x.sh(sh);
    if (this.more) for (const n in this.more) this.more[n].sh(sh);
  }
  dispose() { this.set.dispose(); this.root.removeFromParent(); }
}
