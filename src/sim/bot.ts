// Scripted player that uses only legitimate inputs. Level solutions are written with it; tests and the ghost demo replay them.
import { Quaternion, Vector3 } from 'three';
import type { LevelDef, RiftId, Vec3 } from '../level/types';
import { local, other } from './rift';
import { TICK, type EntityState, type PlayerInput } from './state';
import { noInput, World } from './world';

export type Step = Generator<void, any, void>;
export interface WalkOpts {
  /** how close is close enough, metres (default 0.12) */ tol?: number;
  /** seconds before it counts as stuck (default 12) */ timeout?: number;
  /** keep looking where we look now instead of turning into the walk */ strafe?: boolean;
  /** hold jump at the start */ jump?: boolean;
  /** pass through without slowing down */ run?: boolean;
  /** 0..1 speed */ speed?: number;
}
export interface GhostTrack { dt: number; frames: number[][]; shots: { t: number; rift: RiftId; pos: Vec3; normal: Vec3; up: Vec3 }[]; uses: { t: number }[]; duration: number }

export class Bot {
  input: PlayerInput = noInput();
  turnSpeed = 7;
  log: string[] = [];
  constructor(readonly world: World) {}
  get p() { return this.world.player; }
  /** signal of an entity */
  on(id: string) { return this.world.ent(id).on; }
  ent(id: string): EntityState { return this.world.ent(id); }
  /** co-op: the other player as this world knows them */
  get mate() { const m = this.world.mate; if (!m) this.fail('there is no second player here'); return m; }
  /** co-op: is the rift there (and, if given, within r metres of a place) */
  riftOpen(id: RiftId, near?: Vec3, r = 1.5) { const q = this.world.rifts[id]; return q.open && (!near || q.pos.distanceTo(new Vector3(...near)) < r); }
  /** co-op: the other one stands within r metres of a place (feet) */
  mateAt(at: Vec3, r = 1.5) { const m = this.mate; return m.here && !m.dead && m.pos.clone().addScaledVector(m.down, m.h / 2).distanceTo(new Vector3(...at)) < r; }
  get feet() { return this.p.pos.clone().addScaledVector(this.p.down, this.p.down.lengthSq() ? 0.875 : 0); }

  private where() { const f = this.feet, v = this.p.vel, d = this.p.down; return `t=${this.world.time.toFixed(2)} feet=(${f.x.toFixed(2)}, ${f.y.toFixed(2)}, ${f.z.toFixed(2)}) vel=(${v.x.toFixed(1)}, ${v.y.toFixed(1)}, ${v.z.toFixed(1)}) down=(${d.x},${d.y},${d.z}) ground=${this.p.onGround}${this.p.dead ? ' DEAD' : ''}`; }
  fail(msg: string): never { throw new Error(`${msg} [${this.where()}]`); }
  /** one simulation tick */
  *tick(): Step { yield; }
  *wait(seconds: number): Step { const end = this.world.time + seconds - 1e-6; while (this.world.time < end) yield; }
  *until(cond: () => boolean, what = 'condition', timeout = 15): Step { const end = this.world.time + timeout; while (!cond()) { if (this.world.time > end) this.fail(`timed out waiting for ${what}`); yield; } }
  /** wait until standing on something */
  *land(timeout = 12): Step { yield; yield; yield* this.until(() => this.p.onGround, 'landing', timeout); }

  private frame(): Quaternion { const u = this.p.down.clone().negate(); if (u.y > 0.99) return new Quaternion(); if (u.y < -0.99) return new Quaternion(0, 0, 1, 0); return new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), u); }
  private anglesTo(point: Vector3): [number, number] { const d = point.clone().sub(this.p.eye).applyQuaternion(this.frame().invert()).normalize(); return [Math.hypot(d.x, d.z) < 1e-3 ? this.p.yaw : Math.atan2(-d.x, -d.z), Math.asin(Math.max(-1, Math.min(1, d.y)))]; }
  private turn(yaw: number, pitch: number, speed = this.turnSpeed): number {
    let dy = yaw - this.p.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const dp = pitch - this.p.pitch, m = speed * TICK, L = Math.hypot(dy, dp), k = L > m ? m / L : 1;
    this.input.dyaw = dy * k; this.input.dpitch = dp * k; return L;
  }
  /** turn the view to a world point */
  *look(at: Vec3 | Vector3, timeout = 4): Step {
    const v = at instanceof Vector3 ? at : new Vector3(...at), end = this.world.time + timeout;
    for (;;) { const [y, p] = this.anglesTo(v); const e = this.turn(y, p); yield; this.input.dyaw = this.input.dpitch = 0; if (e < 0.0015) return; if (this.world.time > end) { if (e < 0.03) return; this.fail(`cannot look at ${v.toArray()}`); } }
  }
  /** set the view directly, degrees in the player's gravity frame (yaw 0 = -z when upright) */
  *face(yawDeg: number, pitchDeg = 0): Step { for (;;) { const e = this.turn(yawDeg * Math.PI / 180, pitchDeg * Math.PI / 180); yield; this.input.dyaw = this.input.dpitch = 0; if (e < 0.001) return; } }

  /**
   * Walk in a straight line to a world point (height along gravity is ignored). No path finding: give waypoints.
   */
  *walk(to: Vec3 | Vector3, o: WalkOpts = {}): Step {
    const target = to instanceof Vector3 ? to : new Vector3(...to), tol = o.tol ?? 0.12, end = this.world.time + (o.timeout ?? 12); let first = true;
    for (;;) {
      const d = target.clone().sub(this.p.pos); d.addScaledVector(this.p.down, -d.dot(this.p.down)); const L = d.length();
      if (L < tol || (o.run && L < 0.35)) break; if (this.world.time > end) this.fail(`walk to ${target.toArray().map((x) => +x.toFixed(2))} is stuck, ${L.toFixed(2)} m left`);
      const l = d.clone().divideScalar(L).applyQuaternion(this.frame().invert());
      if (!o.strafe) this.turn(Math.atan2(-l.x, -l.z), this.p.holding ? -0.1 : 0);
      const c = Math.cos(this.p.yaw + this.input.dyaw), s = Math.sin(this.p.yaw + this.input.dyaw), k = Math.min(o.speed ?? 1, o.run ? 1 : Math.max(0.12, L * 1.6));
      this.input.forward = (-l.x * s - l.z * c) * k; this.input.right = (l.x * c - l.z * s) * k; this.input.jump = !!o.jump && first; first = false; yield; this.input.dyaw = this.input.dpitch = 0;
      if (this.p.dead) this.fail('died while walking');
    }
    this.stop(); yield;
  }
  /** Run towards a point and jump when `at` metres past the start (default: immediately). Ends on landing. */
  *jumpTo(to: Vec3 | Vector3, at = 0): Step {
    const target = to instanceof Vector3 ? to : new Vector3(...to), s0 = this.p.pos.clone(); let jumped = false; const end = this.world.time + 6;
    for (;;) {
      const d = target.clone().sub(this.p.pos); d.addScaledVector(this.p.down, -d.dot(this.p.down)); const L = d.length(), l = d.divideScalar(L || 1).applyQuaternion(this.frame().invert());
      this.turn(Math.atan2(-l.x, -l.z), 0); const c = Math.cos(this.p.yaw + this.input.dyaw), s = Math.sin(this.p.yaw + this.input.dyaw), k = L < 0.1 ? 0 : Math.min(1, L * 2);
      this.input.forward = (-l.x * s - l.z * c) * k; this.input.right = (l.x * c - l.z * s) * k; this.input.jump = false;
      if (!jumped && this.p.pos.distanceTo(s0) >= at) { this.input.jump = true; jumped = true; yield; yield; yield; continue; }
      yield; this.input.dyaw = this.input.dpitch = 0; if (jumped && this.p.onGround) break; if (this.world.time > end) this.fail('jump never landed'); if (this.p.dead) this.fail('died while jumping');
    }
    this.stop(); yield;
  }
  /** hold a direction in degrees relative to the view for some seconds (0 forward, 90 left) */
  *push(deg: number, seconds: number): Step { const a = deg * Math.PI / 180; this.input.forward = Math.cos(a); this.input.right = -Math.sin(a); yield* this.wait(seconds); this.stop(); yield; }
  stop() { this.input.forward = this.input.right = 0; this.input.jump = false; }

  /** aim at a world point and fire; fails unless the rift opens within `tol` metres of it */
  *shoot(id: RiftId, at: Vec3 | Vector3, tol = 1.3): Step {
    const g = this.world.gun; if (this.world.coop && (g === 'a' || g === 'b')) id = g; // one colour in the hand
    const v = at instanceof Vector3 ? at : new Vector3(...at); yield* this.look(v); this.fire(id); yield; this.input.fireA = this.input.fireB = false; yield;
    const r = this.world.rifts[id]; if (!r.open || r.bornAt < this.world.time - 0.05) this.fail(`rift ${id} did not open at ${v.toArray()}`);
    if (r.pos.distanceTo(v) > tol) this.fail(`rift ${id} opened at (${r.pos.toArray().map((x) => x.toFixed(2))}), wanted ${v.toArray()}`);
  }
  /** fire along the current view without checks (mid-air shots) */
  *snapShot(id: RiftId): Step { this.fire(id); yield; this.input.fireA = this.input.fireB = false; yield; }
  private fire(id: RiftId) { if (id === 'a') this.input.fireA = true; else this.input.fireB = true; }

  /** walk into a rift (wall: straight in from in front; floor: step onto it). Ends right after the passage. */
  *enter(id: RiftId, o: { timeout?: number; approach?: boolean } = {}): Step {
    const r = this.world.rifts[id]; if (!r.open || !this.world.rifts[other(id)].open) this.fail(`rift ${id} is not linked`); let passed = false; const orig = (this.world as any).emit; const w = this.world as any;
    w.emit = function (e: any) { if (e.t === 'riftPass' && e.who === 'player') passed = true; orig.call(this, e); };
    try {
      const flat = Math.abs(r.normal.dot(this.p.down)) > 0.5; const end = this.world.time + (o.timeout ?? 10);
      if (!flat && o.approach !== false) { const l = local(r, this.p.pos); if (Math.abs(l.x) > 0.15 && Math.abs(l.y) < 5) yield* this.walk(r.pos.clone().addScaledVector(r.normal, 1.1), { run: false, tol: 0.2 }); }
      const goal = r.pos.clone().addScaledVector(r.normal, -0.6);
      while (!passed) {
        if (this.world.time > end) this.fail(`could not enter rift ${id}`); if (this.p.dead) this.fail('died entering a rift');
        const d = goal.clone().sub(this.p.pos); d.addScaledVector(this.p.down, -d.dot(this.p.down)); const L = d.length(), l = d.divideScalar(L || 1).applyQuaternion(this.frame().invert());
        if (L > 0.3) this.turn(Math.atan2(-l.x, -l.z), flat ? -0.9 : 0); const c = Math.cos(this.p.yaw + this.input.dyaw), s = Math.sin(this.p.yaw + this.input.dyaw), k = Math.min(1, flat ? L * 2 : 1);
        this.input.forward = (-l.x * s - l.z * c) * k; this.input.right = (l.x * c - l.z * s) * k; yield; this.input.dyaw = this.input.dpitch = 0;
      }
    } finally { w.emit = orig; this.stop(); }
  }
  /** wait until the player has passed a rift (falling into it) */
  *pass(timeout = 8): Step { let n = 0; const w = this.world as any, orig = w.emit; w.emit = function (e: any) { if (e.t === 'riftPass' && e.who === 'player') n++; orig.call(this, e); }; try { yield* this.until(() => n > 0, 'a rift pass', timeout); } finally { w.emit = orig; } }

  private *press(): Step { this.input.use = true; yield; yield; this.input.use = false; yield; }
  /** pick up a cube in reach */
  *grab(id: string): Step { yield* this.look(this.world.ent(id).pos); yield* this.press(); if (this.p.holding !== id) this.fail(`could not grab ${id} at (${this.world.ent(id).pos.toArray().map((x) => x.toFixed(2))})`); yield* this.wait(0.3); }
  *drop(): Step { if (!this.p.holding) this.fail('not holding anything'); yield* this.press(); if (this.p.holding) this.fail('could not drop'); }
  /** press a pedestal (or topple a sentry) in reach */
  *use(id: string): Step { const e = this.world.ent(id); const at = e.pos.clone(); if (e.type === 'pedestal') at.add(new Vector3(0, 0, 1).applyQuaternion(e.quat)); else at.y += 0.8; yield* this.look(at); this.input.use = true; yield; yield; this.input.use = false; yield; if (e.type === 'pedestal' && !e.on) this.fail(`pedestal ${id} did not react`); }
  /** stand in the exit lift */
  *exit(id = 'exit'): Step { const e = this.world.ent(id), n = new Vector3(0, 0, 1).applyQuaternion(e.quat); yield* this.until(() => e.t > 0.75, 'the exit to open', 20); yield* this.walk(e.pos.clone().addScaledVector(n, 1.8), { run: true }); const g = e.pos.clone().addScaledVector(n, -0.1); if (this.world.coop) { g.addScaledVector(new Vector3(1, 0, 0).applyQuaternion(e.quat), this.world.slot ? 0.45 : -0.45); } const end = this.world.time + (this.world.coop ? 90 : 6); const it = this.walk(g, { tol: 0.2 }); while (!this.world.complete) { if (this.world.time > end) this.fail('stood in the exit but the level did not end'); if (it.next().done) yield; else yield; } }
}

/** Runs a level's own solution. Returns statistics; throws with position info when it fails. */
export async function runSolution(def: LevelDef, opts: { record?: boolean; maxTime?: number; onTick?: (w: World, b: Bot) => void } = {}) {
  await World.init(); const w = new World(def), b = new Bot(w), it = def.solution(b), max = opts.maxTime ?? 600;
  const track: GhostTrack = { dt: 1 / 30, frames: [], shots: [], uses: [], duration: 0 }; const r3 = (x: number) => Math.round(x * 1000) / 1000, vv = (v: Vector3): Vec3 => [r3(v.x), r3(v.y), r3(v.z)];
  let done = false;
  try {
    for (;;) {
      b.input.dyaw = b.input.dpitch = 0; if (!done && it.next().done) done = true; if (done && !w.complete && !w.player.dead) { if (w.time > max) break; if (!w.complete) throw new Error('solution ended but the level is not complete ' + (b as any).where()); }
      w.step(b.input); opts.onTick?.(w, b);
      for (const e of w.drain()) { if (e.t === 'riftOpen') { const r = w.rifts[e.rift]; track.shots.push({ t: r3(w.time), rift: e.rift, pos: vv(r.pos), normal: vv(r.normal), up: vv(r.up) }); } else if (e.t === 'grab' || e.t === 'drop') track.uses.push({ t: r3(w.time) }); }
      if (opts.record && w.tickNo % 4 === 0) { const q = w.player.view; track.frames.push([...vv(w.player.pos), ...vv(w.player.down), r3(q.x), r3(q.y), r3(q.z), r3(q.w)]); }
      if (w.complete) break; if (w.time > max) throw new Error('level took too long');
    }
    track.duration = w.time; return { time: w.time, rifts: w.stats.rifts, deaths: w.stats.deaths, track };
  } finally { w.dispose(); }
}
