// The two things that belong to the player: the suited figure seen through rifts, and the Bodkin in the hands.
import { Color, Euler, Matrix3, Matrix4, Object3D, Quaternion, SphericalHarmonics3, Vector3, type IUniform, type PerspectiveCamera } from 'three';
import { LAYER_AVATAR, type StaticWorld } from '../contracts';
import type { SimEvent, WorldView } from '../../sim/state';
import { type Part, PartSet, probe } from './batch';
import { COL, type Fx } from './fx';
import type { Straddle } from './index';

const v = new Vector3(), v2 = new Vector3(), q = new Quaternion(), e = new Euler(), one = new Vector3(1, 1, 1), X = new Vector3(), Y = new Vector3(), Z = new Vector3();
const damp = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);
const joint = (out: Matrix4, parent: Matrix4, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => out.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one).premultiply(parent);

const LIMBS = ['pelvis', 'chest', 'head', 'uparm', 'uparm', 'forearm', 'forearm', 'thigh', 'thigh', 'shin', 'shin', 'boot', 'boot'] as const;

export class Avatar {
  readonly set = new PartSet(); private parts: Part[][] = []; private m = LIMBS.map(() => new Matrix4()).concat(new Matrix4()); private root = new Matrix4(); private tmp = new Matrix4();
  private phase = 0; private air = 0; private run = 0; private heading = new Vector3(0, 0, -1); private stride = 0; private lean = 0; private t = 0;
  constructor(parent: Object3D, private world: WorldView, private stat: StaticWorld) {
    for (let c = 0; c < 2; c++) this.parts.push([...LIMBS.map((n) => this.set.add(`avatar.${n}`)), this.set.add('bodkin.body')]);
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

/** rest pose of the hands: low in the right corner, needle aimed at the crosshair's far point */
export const VM = { x: .33, y: -.235, z: -.62, rx: .1, ry: .2, rz: -.12, scale: new Vector3(.7, .7, .7) };

/** Camera-space hero model. Root holds one solid and one glass batch. */
export class Viewmodel {
  readonly root = new Object3D(); private rot: IUniform<Matrix3> = { value: new Matrix3() }; readonly set = new PartSet(this.rot);
  private body = this.set.add('bodkin.body'); private needle = this.set.add('bodkin.needle'); private spool = this.set.add('bodkin.spool'); private hand = this.set.add('bodkin.hand'); private tip = this.set.add('bodkin.tip'); private claws = [0, 1, 2].map(() => this.set.add('bodkin.claw'));
  private color = new Color('#ffb347'); private goal = new Color('#ffb347'); private flash = 0; private kick = 0; private kickV = 0; private spin = 0; private spinV = .6; private lastQ = new Quaternion(); private sway = new Vector3(); private bob = 0; private bobK = 0; private low = 0; private fail = 0; private fall = 0; private open = 0; private t = 0;
  private light = new SphericalHarmonics3(); private fresh = new SphericalHarmonics3(); private first = true;
  private base = new Matrix4(); private m = new Matrix4(); private r = new Matrix4();
  constructor(private world: WorldView, private stat: StaticWorld) { this.set.build(this.root); }
  onEvents(ev: SimEvent[]) { for (const x of ev) {
    if (x.t === 'shoot') { this.goal.copy(x.rift === 'a' ? COL.mint : COL.coral); this.color.copy(this.goal); this.flash = 1; this.kickV += 3.2; this.spinV += (x.rift === 'a' ? 1 : -1) * 34; this.fail = x.ok ? 0 : 1; this.open = 1; }
    else if (x.t === 'land') this.kickV -= Math.min(2, x.speed * .12); else if (x.t === 'grab') this.kickV += .6; else if (x.t === 'useFail') this.fail = 1;
    else if (x.t === 'riftPass' && x.who === 'player') this.spinV += 12;
  } }
  update(dt: number, camera: PerspectiveCamera) {
    const p = this.world.player, gun = this.world.def.gun !== 'none'; this.root.visible = gun && !p.dead; this.t += dt; if (!this.root.visible) return;
    camera.updateMatrixWorld(); this.rot.value.setFromMatrix4(camera.matrixWorld);
    // spring recoil, view sway, step bob
    this.kickV += (-this.kick * 190 - this.kickV * 17) * dt; this.kick += this.kickV * dt;
    q.copy(this.lastQ).invert().multiply(p.view); this.lastQ.copy(p.view); const jump = Math.abs(q.w) < .97; const k = jump ? 0 : 2 / Math.max(dt, .004) * Math.sign(q.w || 1);
    this.sway.x = damp(this.sway.x, Math.max(-1, Math.min(1, q.y * k * .16)), 9, dt); this.sway.y = damp(this.sway.y, Math.max(-1, Math.min(1, q.x * k * .16)), 9, dt);
    const h = v.copy(p.vel).addScaledVector(p.down, -p.vel.dot(p.down)).length(); this.bobK = damp(this.bobK, p.onGround ? Math.min(1, h / 5.5) : 0, 8, dt); this.bob += dt * (4 + h * 1.3);
    this.fall = damp(this.fall, Math.max(-1, Math.min(1, p.vel.dot(p.down) / 14)), 6, dt); this.low = damp(this.low, p.holding ? 1 : 0, 8, dt); this.flash = damp(this.flash, 0, 9, dt); this.fail = damp(this.fail, 0, 4, dt); this.open = damp(this.open, p.holding ? 1 : 0, p.holding ? 9 : 5, dt);
    const by = Math.sin(this.bob * 2) * .006 * this.bobK, bx = Math.sin(this.bob) * .008 * this.bobK, br = Math.sin(this.t * 1.5) * .0025;
    this.base.compose(v.set(VM.x + bx + this.sway.x * .035, VM.y + by + br - this.sway.y * .03 + this.fall * .025 - this.low * .05, VM.z + this.kick * .45), q.setFromEuler(e.set(VM.rx + this.kick * 1.5 - this.sway.y * .1 - this.low * .28, VM.ry + this.sway.x * .12 + this.low * .12, VM.rz + bx * 1.5 - this.sway.x * .1)), VM.scale);
    this.spinV = damp(this.spinV, .7 * Math.sign(this.spinV || 1), 2.2, dt); this.spin += this.spinV * dt;
    const flick = this.fail > .05 ? .35 + .65 * Math.abs(Math.sin(this.t * 40)) : 1, idle = 1.7 + .25 * Math.sin(this.t * 2.1), g = (idle + this.flash * 7) * flick;
    const sh = this.light; probe(this.stat, camera.position, this.fresh); if (this.first) { this.first = false; sh.copy(this.fresh); } else sh.lerp(this.fresh, 1 - Math.exp(-dt / .055)); // rift crossings change the light at once, the hands follow over ~150 ms
    this.body.set(this.base).glow(this.color, g * .7); this.hand.set(this.base);
    this.spool.set(this.m.copy(this.base).multiply(this.r.makeTranslation(0, .022, -.02)).multiply(this.r.makeRotationX(this.spin))).glow(this.color, g);
    this.needle.set(this.m.copy(this.base).multiply(this.r.makeTranslation(0, 0, this.kick * .7))).glow(this.color, g * .6 + this.flash * 5);
    this.tip.set(this.m).glow(this.color, .8 + this.flash * 16);
    this.claws.forEach((c, i) => c.set(this.m.copy(this.base).multiply(this.r.makeRotationZ(i * Math.PI * 2 / 3 + this.spin * .15)).multiply(this.r.makeTranslation(0, .043, -.225)).multiply(this.r.makeRotationX(-.12 + this.open * .42))).glow(this.color, g * .5));
    for (const x of [this.body, this.hand, this.spool, this.needle, this.tip, ...this.claws]) x.sh(sh);
  }
  dispose() { this.set.dispose(); this.root.removeFromParent(); }
}
