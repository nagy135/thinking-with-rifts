// What belongs to a player: the suited figure (the own one seen through rifts, the other one's everywhere), and the tool in the hand (one per look).
import { Color, Euler, Matrix3, Matrix4, Object3D, Quaternion, SphericalHarmonics3, TorusGeometry, Vector3, type IUniform, type PerspectiveCamera } from 'three';
import { LAYER_AVATAR, LAYER_WORLD, type StaticWorld } from '../contracts';
import type { CoopDef, Gun, Look, RiftId, Slot } from '../../level/types';
import { PLAYER_H, type PlayerState, type SimEvent, type WorldView } from '../../sim/state';
import { type Part, PartSet, probe } from './batch';
import { COL, type Fx } from './fx';
import type { Straddle } from './index';
import { currentLook, define, hasPart, Shape } from './kit';

const v = new Vector3(), v2 = new Vector3(), q = new Quaternion(), e = new Euler(), one = new Vector3(1, 1, 1), X = new Vector3(), Y = new Vector3(), Z = new Vector3();
const damp = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);
const joint = (out: Matrix4, parent: Matrix4, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => out.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one).premultiply(parent);

const LIMBS = ['pelvis', 'chest', 'head', 'uparm', 'uparm', 'forearm', 'forearm', 'thigh', 'thigh', 'shin', 'shin', 'boot', 'boot'] as const;

/** asks the library without `part()`, which would register a stand-in and make every later question say yes */
const toolLook = (): Look => hasPart(`tool.${currentLook()}.body`) ? currentLook() : 'bureau';

/** the colour of each of the two; slot 0 wears one bar, slot 1 two, as the rifts have one notch and two */
export const SLOT_COL = [COL.mint, COL.coral] as const;
export const gunOf = (w: WorldView, slot: Slot): Gun => slot === w.slot ? w.gun : (w.def as Partial<CoopDef>).coop?.guns[slot] ?? w.def.gun ?? 'both';
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a: number, b: number, k: number) => a + (b - a) * k, ease = (x: number) => x * x * (3 - 2 * x);
/** lights on the suit that tell the two apart, on top of the kit's figure */
const lights = (slot: Slot) => {
  const bars = (s: Shape, y: number, z: number, w: number) => { for (let i = 0; i <= slot; i++) s.slat(w, .013, .012, 'signal', [0, y - i * .027, z]); return s; };
  const visor = () => new TorusGeometry(.1, .0045, 8, 56).scale(1, .79, 1);
  return ([
    ['chest', 1, () => { const s = new Shape(); for (const x of [-1, 1]) s.ring(.0785, .0062, 'signal', [x * .2, .385, 0], [0, Math.PI / 2, 0]).slat(.013, .23, .01, 'signal', [x * .112, .25, .2065]); return bars(bars(s, .205, -.134, .1), .385, .2065, .12).done(); }],
    ['head', 2, () => { const g = visor(); g.deleteAttribute('uv'); return bars(new Shape().put(g, 'signal', [0, .135, -.092]).slat(.011, .012, .17, 'signal', [0, .2815, .012]), .17, .14, .07).done(); }],
    ['arm', 5, () => new Shape().ring(.0445, .006, 'signal', [0, -.185, 0], [Math.PI / 2, 0, 0]).done()], ['arm', 6, null],
    ['boot', 11, () => { const s = new Shape().slat(.06, .013, .01, 'signal', [0, -.03, .081]); for (const x of [-1, 1]) s.slat(.006, .009, .17, 'signal', [x * .0555, -.043, -.04]); return s.done(); }], ['boot', 12, null],
  ] as [string, number, (() => ReturnType<Shape['done']>) | null][]).map(([n, joint, make]) => ({ joint, name: make ? define(`avatar.light${slot}.${n}`, make) : `avatar.light${slot}.${n}` }));
};
/** pieces of the tool in the figure's hand; a and b are lit only if it can fire that rift */
const toolParts = () => ['body', 'front', 'l', 'r', 'low', 'turn', 'glow', 'core', 'a', 'b'].map((n) => ({ n, name: `tool.${toolLook()}.${n}` })).filter((x) => hasPart(x.name));
const GRIP = new Vector3(0, -.105, .02), HAND = 1.12, HULL = PLAYER_H / 2;
const S0 = new Vector3(), S1 = new Vector3(), HN = new Vector3(), FT = new Vector3(), D = new Vector3(), N = new Vector3(), T1 = new Vector3(), T2 = new Vector3(), K = new Vector3(), PX = new Vector3(), PY = new Vector3(), PZ = new Vector3(), POLE = new Vector3(), O = new Vector3(), lean = new Euler(0, 0, 0, 'XZY'), qt = new Quaternion();

/** `co`: null = alone, exactly the figure of the single player game. Otherwise the own figure of slot `co.slot`, or the other player's (`co.mate`), which stands in the world for everybody to see */
export class Avatar {
  readonly set = new PartSet(); private parts: Part[][] = []; private m = LIMBS.map(() => new Matrix4()).concat(new Matrix4()); private root = new Matrix4(); private tmp = new Matrix4();
  private phase = 0; private air = 0; private run = 0; private heading = new Vector3(0, 0, -1); private stride = 0; private lean = 0; private t = 0;
  private joints: number[] = []; private kinds: string[] = [];
  /** where the shots of the other player leave, in the world */
  readonly tip = new Vector3(); /** 0 = there, 1 = dissolved */ gone = 1;
  constructor(parent: Object3D, private world: WorldView, private stat: StaticWorld, private co: { slot: Slot; mate: boolean } | null = null) {
    const extra = co ? [...lights(co.slot), ...toolParts().map((x) => ({ joint: 13, name: x.name }))] : [];
    this.joints = [...LIMBS.map((_, i) => i), ...(co ? extra.map((x) => x.joint) : [13])]; this.kinds = [...LIMBS, ...(co ? extra.map((x) => x.name.slice(x.name.lastIndexOf('.') + 1)) : ['tool'])];
    for (let c = 0; c < 2; c++) this.parts.push([...LIMBS.map((n) => this.set.add(`avatar.${n}`)), ...(co ? extra.map((x) => this.set.add(x.name)) : [this.set.add(`tool.${toolLook()}.body`)])]);
    this.set.build(parent, co?.mate ? LAYER_WORLD : LAYER_AVATAR); if (co) for (const c of this.parts) for (const p of c) p.rim(SLOT_COL[co.slot]);
  }
  update(dt: number, fx: Fx, straddle: Straddle, ground: (p: Vector3, d: Vector3) => number) { if (this.co) this.act(dt, fx, straddle, ground, this.co); else this.solo(dt, fx, straddle, ground); }
  private solo(dt: number, fx: Fx, straddle: Straddle, ground: (p: Vector3, d: Vector3) => number) {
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

  // ---- co-op: feet that stand where they are put, legs and arms that follow
  private up = new Vector3(0, 1, 0); private at = new Vector3(1e9, 0, 0); private go = 0; private fast = 0; private dx = 0; private dz = -1; private back = false; private hip = 0; private lag = 0; private step = false; private stepK = 0; private squat = 0; private squatV = 0; private fell = 0; private stood = true; private duck = 0; private gap = 0;
  private sx = 0; private sz = 0; private hold = 0; private kick = 0; private kickV = 0; private flash = 0; private pitch = 0; private look = new Vector3();
  shot() { this.kickV += 4; this.flash = 1; }
  private limb(upper: Matrix4, lower: Matrix4, a: Vector3, b: Vector3, pole: Vector3, l1: number, l2: number, side: number) {
    let L = D.subVectors(b, a).length(); D.multiplyScalar(1 / Math.max(L, 1e-4)); L = clamp(L, .12, (l1 + l2) * .997); b.copy(a).addScaledVector(D, L);
    PX.crossVectors(D, pole).normalize(); N.crossVectors(PX, D); const c = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), s = Math.sqrt(1 - c * c);
    T1.copy(D).multiplyScalar(c).addScaledVector(N, s); K.copy(a).addScaledVector(T1, l1); T2.subVectors(b, K).normalize(); PX.multiplyScalar(side);
    PY.copy(T1).negate(); upper.makeBasis(PX, PY, PZ.crossVectors(PX, PY)).setPosition(a); PY.copy(T2).negate(); lower.makeBasis(PX, PY, PZ.crossVectors(PX, PY)).setPosition(K);
  }
  /** limbs in the figure's own space: feet at 0, facing -z. Velocities along right, up and back */
  private pose(dt: number, p: PlayerState, h: number, vx: number, vy: number, vz: number) {
    const m = this.m, sp = Math.hypot(vx, vz), h1 = Math.min(dt, .033), on = p.onGround;
    if (on && !this.stood) this.squatV -= Math.min(6, this.fell * .42); this.stood = on; this.fell = on ? 0 : Math.max(0, -vy);
    this.squatV += (-this.squat * 170 - this.squatV * 17) * h1; this.squat = clamp(this.squat + this.squatV * h1, -.36, .05);
    this.air = damp(this.air, on ? 0 : 1, on ? 16 : 9, dt); this.go = damp(this.go, on ? clamp(sp / 1.2) : 0, 11, dt); this.fast = damp(this.fast, clamp((sp - 1.5) / 4.5), 8, dt); this.duck = damp(this.duck, PLAYER_H - h, 12, dt); this.hold = damp(this.hold, p.holding ? 1 : 0, 9, dt);
    this.kickV += (-this.kick * 210 - this.kickV * 18) * h1; this.kick += this.kickV * h1; this.flash = damp(this.flash, 0, 8, dt);
    if (sp > .3) { this.dx = damp(this.dx, vx / sp, 11, dt); this.dz = damp(this.dz, vz / sp, 11, dt); }
    const { go, fast, air, duck } = this, dl = Math.max(.2, Math.hypot(this.dx, this.dz)), dx = this.dx / dl, dz = this.dz / dl, way = Math.atan2(dx, -dz); this.back = Math.abs(way) > (this.back ? 1.85 : 2.1); // hips turn towards the way they go, or away from it when going backwards
    this.hip = damp(this.hip, -clamp(this.back ? way - Math.sign(way) * Math.PI : way, -1, 1) * go, 9, dt);
    // turning on the spot: the feet stay until the hips are far behind, then step round
    if (Math.abs(this.lag) > .55) this.step = true; else if (Math.abs(this.lag) < .06) this.step = false; const stepping = this.step && go < .3 && on; this.lag = damp(this.lag, 0, go > .3 || !on ? 10 : stepping ? 6 : 0, dt); this.stepK = damp(this.stepK, stepping ? 1 : 0, 12, dt);
    const reach = mix(.36, .56, fast) * (1 - .3 * Math.abs(dx)), duty = mix(.6, .38, fast); this.phase = (this.phase + dt * (sp > .25 && on ? sp * duty / (2 * reach) : stepping ? 1.7 : 0)) % 1; const ph = this.phase, w = ph * Math.PI * 2;
    this.sx = damp(this.sx, vx, 5, dt); this.sz = damp(this.sz, vz, 5, dt); const ax = clamp((vx - this.sx) * .03, -.16, .16) * (1 - air), az = clamp((vz - this.sz) * .03, -.16, .16) * (1 - air), br = Math.sin(this.t * 1.7) * (1 - go);
    const bob = Math.cos(4 * Math.PI * (ph - duty / 2)) * mix(.016, -.04, fast) * go, H = .925 - .035 * go - .035 * fast * go - duck * .62 + this.squat + bob + br * .004 - .012 * this.stepK, yaw = this.hip + this.lag, bend = duck * 1.15 - this.squat * .9, fall = clamp(-vy / 11), pitch = this.pitch;
    const put = (out: Matrix4, at: Vector3, rx: number, ry: number, rz: number) => out.makeRotationFromQuaternion(qt.setFromEuler(lean.set(rx, ry, rz))).setPosition(at);
    const fwd = -.13 * fast * go * -dz + az, roll = -dx * .09 * fast * go - ax;
    put(m[0], S0.set(Math.sin(w) * .014 * go, H, bend * .12), fwd * .7 - bend * .25, yaw, roll + Math.sin(w) * .035 * go);
    put(m[1], S0.set(0, .1, 0).applyMatrix4(m[0]), fwd - .05 - bend * .85 + pitch * (pitch > 0 ? .28 : .36) + br * .012 + .12 * air * (1 - fall) - .1 * air * fall, this.lag * .25 + this.hip * .18 + Math.cos(w) * .1 * go * (1 - this.hold), roll * .8 - Math.sin(w) * .03 * go);
    put(m[2], S0.set(0, .47, -.01).applyMatrix4(m[1]), clamp(pitch * .92, -.95, .9) - bend * .1, Math.sin(this.t * .43) * Math.sin(this.t * .29) * .1 * (1 - go), roll * .3);
    // legs
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    for (const k of [0, 1]) {
      const s = k ? 1 : -1, c = (ph + k * .5) % 1, stance = c < duty, u = stance ? c / duty : (c - duty) / (1 - duty), o = (stance ? 1 - 2 * u : -1 + 2 * ease(u)) * reach * go;
      const lift = stance ? 0 : Math.sin(Math.PI * Math.pow(u, .8)) * Math.max((.07 + .19 * fast) * go, .055 * this.stepK), toe = (stance ? -.75 * clamp((u - .65) / .35) : mix(-.95, .22, ease(u))) * go * (this.back ? -.35 : 1), wide = mix(.125, .095, go) + duck * .1, st = (1 - go) * (k ? -.05 : .06) - (bend * .18) * (k ? 1 : -.7);
      FT.set(cy * s * wide + sy * st + dx * o, .072 + lift + (stance ? .11 * Math.sin(Math.abs(toe)) : 0), -sy * s * wide + cy * st + dz * o); let tw = yaw - s * mix(.2, .04, go), tp = toe;
      if (air > .002) { const tuck = clamp(this.gap / 1.1) * (1 - .35 * fall), sw = Math.sin(this.t * 4.2 + k * 2.6) * .07 * fall; O.set(cy * s * (.11 + .05 * fall), H - (k ? .86 - .16 * tuck : .86 - .3 * tuck), -sy * s * .12 + (k ? .22 : -.2) * tuck + sw); FT.lerp(O, air); tw = mix(tw, yaw - s * .1, air); tp = mix(tp, k ? -.75 : -.35, air * tuck); }
      S0.set(s * .1, .02, 0).applyMatrix4(m[0]); POLE.set(-Math.sin(tw + s * -.05), .06, -Math.cos(tw)); this.limb(m[7 + k], m[9 + k], S0, FT, POLE, .43, .43, 1); put(m[11 + k], FT, tp, tw, 0);
    }
    // right arm: the Bodkin always points where its owner looks
    const aim = clamp(pitch, -1.25, 1.2), lo = .05 * fast * go * (1 - this.hold), ca = Math.cos(aim), sa = Math.sin(aim); S1.set(.215, .4, 0).applyMatrix4(m[1]);
    HN.set(S1.x - .075 + Math.sin(w) * .012 * go, S1.y - .125 - lo + bob * .5, S1.z).addScaledVector(D.set(0, sa, -ca), .33 + .1 * this.hold - this.kick * .75 - .04 * air); this.limb(m[4], m[6], S1, HN, POLE.set(.55, -.75, .5), .29, .3, -1);
    qt.setFromEuler(lean.set(aim + this.kick * 2.2 - lo * 1.5, .03, Math.sin(w) * .03 * go)); m[13].compose(S0.copy(GRIP).multiplyScalar(-HAND).applyQuaternion(qt).add(HN), qt, one.setScalar(HAND)); one.setScalar(1);
    // left arm: hangs, swings against the leg on its side, spreads in the air, reaches for what is carried
    S1.set(-.215, .4, 0).applyMatrix4(m[1]); const sw = -Math.cos(w) * go, q1 = this.hold;
    HN.set(S1.x + mix(-.05, .05, fast * go), S1.y - mix(.525, .36, fast * go), S1.z - .05 - sw * mix(.2, .3, fast) - .06 * fast * go); HN.lerp(O.set(S1.x - .33, S1.y - .12 + .22 * fall + Math.sin(this.t * 5) * .03 * fall, S1.z - .16 + Math.cos(this.t * 4.1) * .04), air * .85); HN.lerp(O.set(S1.x + .05, S1.y - .09 + sa * .46, S1.z - ca * .46), q1); HN.lerp(O.set(S1.x + .02, S1.y - .42, S1.z - .22), clamp(bend * 1.4) * (1 - q1) * (1 - air));
    this.limb(m[3], m[5], S1, HN, POLE.set(-.45, -.35, .8), .29, .3, -1);
  }
  private act(dt: number, fx: Fx, straddle: Straddle, ground: (p: Vector3, d: Vector3) => number, co: { slot: Slot; mate: boolean }) {
    const w = this.world, mate = co.mate ? w.mate : null, p: PlayerState | null = co.mate ? mate : w.player; this.t += dt; if (!p) { this.hide(); return; }
    const here = (!mate || mate.here) && !p.dead, h = mate ? clamp(mate.h || PLAYER_H, .6, PLAYER_H) : PLAYER_H, half = mate ? h / 2 : HULL;
    if (!mate) this.gone = here ? 0 : 1; else if (here) { this.gone = this.gone > 0 && this.gone < 1 && this.at.distanceToSquared(p.pos) > 4 ? 1 : this.gone; this.gone = Math.max(0, Math.min(this.gone, .98) - dt / .6); } else this.gone = Math.min(1, this.gone + dt / .75);
    if (this.gone >= 1) { this.at.set(1e9, 0, 0); this.hide(); return; }
    if (here) {
      const c = v2.copy(p.prevPos).lerp(p.pos, w.alpha), U = Y.copy(p.down).negate(), far = c.distanceToSquared(this.at); if (p.prevPos.distanceToSquared(p.pos) > 4) c.copy(p.pos);
      if (!mate) this.up.copy(U); else { // the body turns over with its down; through a rift it keeps the stance it went in with
        if (far > 1.2) { const R = w.rifts; let id: RiftId | null = null; if (R.a.open && R.b.open) for (const r of ['a', 'b'] as const) if (this.at.distanceTo(R[r].pos) < 2.2 && c.distanceTo(R[r === 'a' ? 'b' : 'a'].pos) < 2.2) id = r; if (id) { this.up.copy(w.mapDir(id, this.up)).normalize(); this.look.copy(w.mapDir(id, this.look)); } else { this.up.copy(U); this.look.set(0, 0, 0); } }
        const dot = clamp(this.up.dot(U), -1, 1); if (dot < .99999) { N.crossVectors(this.up, U); if (N.lengthSq() < 1e-4) N.crossVectors(this.heading, U); this.up.applyAxisAngle(N.normalize(), Math.acos(dot) * (1 - Math.exp(-9 * dt))).normalize(); } }
      this.at.copy(c); const up = Y.copy(this.up);
      S0.set(0, 0, -1).applyQuaternion(p.view); this.pitch = Math.asin(clamp(S0.dot(up), -1, 1)); S0.addScaledVector(up, -S0.dot(up)); if (S0.lengthSq() > .02) this.heading.copy(S0.normalize()); else { this.heading.addScaledVector(up, -this.heading.dot(up)); if (this.heading.lengthSq() < 1e-3) this.heading.set(up.y, up.z, up.x); this.heading.normalize(); }
      if (this.look.lengthSq() > .5) { const a = Math.atan2(S1.crossVectors(this.look, this.heading).dot(up), this.look.dot(this.heading)); if (Math.abs(a) < 1) this.lag = clamp(this.lag - a, -.95, .95); } this.look.copy(this.heading);
      Z.copy(this.heading).negate(); X.crossVectors(up, Z).normalize(); this.root.makeBasis(X, up, Z).setPosition(v2.copy(c).addScaledVector(up, -half));
      this.pose(dt, p, h, p.vel.dot(X), p.vel.dot(up), p.vel.dot(Z)); for (const x of this.m) x.premultiply(this.root);
    }
    const m = this.m, up = Y.copy(this.up), col = SLOT_COL[co.slot], c = v.copy(v2.copy(this.at).addScaledVector(up, -half + .9)), clip = straddle(c, 1.05), sh = probe(this.stat, v2), gun = gunOf(w, co.slot), burn = this.gone > 0 ? .01 + this.gone : 0, hl = mate ? .012 : .012;
    for (let k = 0; k < 2; k++) for (let i = 0; i < this.joints.length; i++) {
      const part = this.parts[k][i], j = this.joints[i], n = this.kinds[i], show = (k === 0 || !!clip) && (j < 13 || gun !== 'none'); part.show(show); if (!show) continue;
      const g = j < 13 ? (i < LIMBS.length ? (j === 1 ? .7 : 2.2) : 4.6) : n === 'a' || n === 'b' ? (gun === 'both' || gun === n ? 4 : .05) : n === 'core' ? 7 + this.flash * 16 : 3.4 + this.flash * 8;
      part.set(k ? this.tmp.multiplyMatrices(clip!.map, m[j]) : m[j]).clip(clip ? (k ? clip.out : clip.in) : null).sh(sh).glow(j === 13 && (n === 'a' || n === 'b') ? COL[n === 'a' ? 'mint' : 'coral'] : col, g).param(hl, burn);
    }
    if (mate) { this.tip.set(0, 0, -.27).applyMatrix4(m[13]); if (clip && clip.in.distanceToPoint(this.tip) < 0) this.tip.applyMatrix4(clip.map); if (gun !== 'none' && this.gone === 0) fx.glow(this.tip, col, .14 + .08 * this.flash, 0, .5 + .7 * this.flash); }
    v2.copy(this.at).addScaledVector(up, -half + 1); const d = this.gap = ground(v2, p.down); this.gap = Math.max(0, d - 1); if (d < 5) fx.shadow(v.copy(v2).addScaledVector(p.down, d), S0.copy(p.down).negate(), .42 + d * .1, .55 * (1 - (d - 1) / 4) * (1 - this.gone));
  }
  private hide() { for (const c of this.parts) for (const p of c) p.show(false); }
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
    const p = this.world.player, may = this.world.gun, c = this.cfg; this.root.visible = may !== 'none' && !p.dead; this.t += dt; if (!this.root.visible) return; if (may === 'b') this.last = 'b';
    camera.updateMatrixWorld(); this.rot.value.setFromMatrix4(camera.matrixWorld); const h1 = Math.min(dt, .033);
    // spring recoil, view sway, step bob
    this.kickV += (-this.kick * 190 - this.kickV * 17) * h1; this.kick += this.kickV * h1;
    q.copy(this.lastQ).invert().multiply(p.view); this.lastQ.copy(p.view); const jump = Math.abs(q.w) < .97; const k = jump ? 0 : 2 / Math.max(dt, .004) * Math.sign(q.w || 1);
    this.sway.x = damp(this.sway.x, Math.max(-1, Math.min(1, q.y * k * .16)), 9, dt); this.sway.y = damp(this.sway.y, Math.max(-1, Math.min(1, q.x * k * .16)), 9, dt);
    const h = v.copy(p.vel).addScaledVector(p.down, -p.vel.dot(p.down)).length(); this.bobK = damp(this.bobK, p.onGround ? Math.min(1, h / 5.5) : 0, 8, dt); this.bob += dt * (4 + h * 1.3);
    this.fall = damp(this.fall, Math.max(-1, Math.min(1, p.vel.dot(p.down) / 14)), 6, dt); this.low = damp(this.low, p.holding ? 1 : 0, 8, dt); this.fail = damp(this.fail, 0, 4, dt);
    for (const id of ['a', 'b'] as const) { this.flash[id] = damp(this.flash[id], 0, 9, dt); this.level[id] = damp(this.level[id], may !== 'both' && may !== id ? .05 : 1, 2.4, dt); }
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
      for (let i = 0; i < 5; i++) at(`s${i}`, 0, 0, 0).glow(this.world.mate && may !== 'both' ? hot : COL.amber, lv > .24 + i * .17 ? 2.4 * flick : .05);
      this.dial.glow(CREAM, 2.6);
    } else if (this.look === 'bureau') this.m.multiply(this.r.makeTranslation(this.read * .0215, -Math.abs(this.read) * .0006, 0)); else this.m.multiply(this.r.makeRotationZ(this.look === 'tidal' ? (135 - 270 * this.read) * Math.PI / 180 : this.read)); this.dial.set(this.m);
    for (const id of ['a', 'b'] as const) { const col = id === 'a' ? COL.mint : COL.coral, dead = may !== 'both' && may !== id;
      if (this.look === 'ink') this.m.copy(this.base).multiply(this.r.makeTranslation(0, .0374, id === 'a' ? -.0170 : .0190)).multiply(this.r.makeScale(1, .1 + .86 * this.level[id], 1)); else this.m.copy(this.base);
      this.wells[id].set(this.m).glow(col, dead ? .05 : (this.look === 'ink' ? 3.6 : 1.9 + .15 * Math.sin(this.t * 2.1 + +(id === 'b'))) * flick + this.flash[id] * 7); }
    const f = this.flash[this.last]; this.muzzle.set(...c.muzzle).applyMatrix4(this.base); this.spark.show(f > .04); if (f > .04) this.spark.set(this.m.makeRotationZ(this.t * 9).scale(this.scale.setScalar(.35 + f * 1.1)).setPosition(this.muzzle)).glow(this.last === 'a' ? COL.mint : COL.coral, 4 + f * 14);
    for (const x of [this.body, this.hand, this.front, this.wheel, this.dial, this.wells.a, this.wells.b]) x.sh(sh);
    if (this.more) for (const n in this.more) this.more[n].sh(sh);
  }
  dispose() { this.set.dispose(); this.root.removeFromParent(); }
}
