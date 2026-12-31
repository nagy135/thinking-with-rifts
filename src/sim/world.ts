import RAPIER from '@dimforge/rapier3d-compat';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { buildLevel, DIR_VEC, LevelBuilder } from '../level/builder';
import { RIFTABLE, type Box, type CoopDef, type CubeDef, type DefOf, type Dir, type Echo, type EntityDef, type Gun, type LevelDef, type Mat, type RiftId, type Slot, type Vec3 } from '../level/types';
import { Brush, overlaps } from './geom';
import { Coop } from './coop';
import { compile, type Compiled } from './logic';
import { holePlanes, local, makeRift, mapDir, mapPoint, mapQuat, other, overlap, rayRift, snapAxis } from './rift';
import { boxBlocked, depenetrate, groups, G_CUBE, G_HELD, G_PLAYER, G_STATIC, Solids, traceBox, type RayHit, type Solid, type Trace } from './solids';
import { CUBE, EYE, PLAYER_H, PLAYER_R, RIFT_H, RIFT_W, TICK, type Aim, type BeamSeg, type EntityState, type MateState, type PlayerInput, type PlayerState, type RiftState, type SimEvent, type WorldView } from './state';

export const G = 16, RUN = 5.5, SPRINT = 7.5, JUMP_V = Math.sqrt(2 * G * 1.1), VMAX = 40, STEP = 0.55, DUCK_H = 1.3, DUCK_EYE = 1.15;
const HC = CUBE / 2, MAXPITCH = 1.553;
const v3 = (a: ArrayLike<number>) => new Vector3(a[0], a[1], a[2]);
export const dirVec = (d: Dir) => v3(DIR_VEC[d]);
export const noInput = (): PlayerInput => ({ forward: 0, right: 0, jump: false, sprint: false, use: false, fireA: false, fireB: false, closeRifts: false, mark: false, dyaw: 0, dpitch: 0 });
const clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x;

/** orientation of a mounted thing: +z = dir, +y = up-ish */
export function mountQuat(dir: Dir): Quaternion {
  const z = dirVec(dir), y = Math.abs(z.y) > 0.5 ? new Vector3(0, 0, -z.y) : new Vector3(0, 1, 0);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(y.clone().cross(z), y, z));
}
/** canonical orientation of a standing thing whose gravity is `down` */
export function frameQuat(down: Vector3): Quaternion {
  const up = down.clone().negate();
  if (up.y > 0.99) return new Quaternion();
  if (up.y < -0.99) return new Quaternion(0, 0, 1, 0);
  return new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), up);
}

export interface Ent extends EntityState {
  when: Compiled; aux: Compiled | null; prevWhen: boolean; solid: Solid | null; solids: Solid[]; body: RAPIER.RigidBody | null;
  timer: number; s: number; dirSign: number; launched: boolean; lastImpact: number; stuckT: number; host: boolean;
  /** co-op: who answers for this cube; what slot 0 says this sensor reads; until when the own press counts more; correction of a mover */
  own: Slot; led: boolean; grace: number; nudge: number;
  /** a lens: the way it was put down, which it keeps until something moves it; and where it has come to rest since */
  aim: Quaternion | null; rest: Vector3 | null;
}

const t1: Trace = { t: 1, n: new Vector3(), solid: null }, t2: Trace = { t: 1, n: new Vector3(), solid: null };
const A = new Vector3(), B = new Vector3(), C = new Vector3(), D = new Vector3();
const Y = new Vector3(0, 1, 0), X = new Vector3(1, 0, 0);

let ready: Promise<void> | null = null;

/** a wall rift that ends up less than this above a floor slides down to it: a rift you can look through but not step into teaches nobody anything */
const DROP = 1.3;
export class World implements WorldView {
  static init(): Promise<void> { return ready ??= RAPIER.init(); }

  readonly level: LevelBuilder;
  time = 0; alpha = 1; tickNo = 0;
  readonly player: PlayerState;
  readonly rifts: Record<RiftId, RiftState> = { a: makeRift('a'), b: makeRift('b') };
  readonly entities = new Map<string, EntityState>();
  events: SimEvent[] = [];
  complete = false; adrift: 0 | 1 | 2 = 0;
  stats: WorldView['stats'] = { time: 0, rifts: 0, deaths: 0 };
  gun: Gun; readonly slot: Slot; /** two players: what joins this world to the other one */ readonly coop: Coop | null = null;
  get mate(): MateState | null { return this.coop?.mate ?? null; }
  readonly phys: RAPIER.World;
  readonly solids: Solids;
  private ents: Ent[] = [];
  readonly host: Record<RiftId, string | null> = { a: null, b: null };
  // player internals
  private h = PLAYER_H; private half = new Vector3();
  private gq = new Quaternion(); private resid = new Quaternion(); private residT = 0;
  private prevView = new Quaternion(); private eyeOff = new Vector3(0, EYE - PLAYER_H / 2, 0); private prevEyeOff = new Vector3();
  private jumpBuf = 0; private coyote = 0; private stepAcc = 0; private launched = false; private hurtT = 0; private deadT = 0;
  private ground: Solid | null = null; private usePrev = false; private jumpPrev = false; private fallSpeed = 0; private dropT = 0;
  /** sprinting is for the ground alone: `pace` is the speed the player would have without it, and what is left of it in jumps, rifts and thrown cubes. Gaps and flings stay as the chambers were built */
  private pace = RUN; private dash = false;
  private spawn: { pos: Vector3; yaw: number; pitch?: number }; private pBody: RAPIER.RigidBody; private pCol: RAPIER.Collider;
  private near: Solid[] = []; private holdQuat = new Quaternion(); private holdPos = new Vector3(); private holdDown = new Vector3();
  private lastPassTick = -9; private levelT = 0;

  /** slot: which of the two this machine plays in a chamber for two; left out = alone */
  constructor(readonly def: LevelDef & Partial<CoopDef>, slot?: Slot) {
    this.level = buildLevel(def);
    this.phys = new RAPIER.World({ x: 0, y: 0, z: 0 }); this.phys.timestep = TICK;
    this.solids = new Solids(this.phys, this.level);
    const two = def.coop && slot !== undefined ? def.coop : null, at = two ? two.spawns[slot!] : def.spawn; this.slot = two ? slot! : 0;
    this.gun = two ? two.guns[slot!] : def.gun ?? 'both';
    this.spawn = { pos: v3(at.pos), yaw: at.yaw, pitch: at.pitch };
    this.player = {
      pos: v3(at.pos).add(new Vector3(0, PLAYER_H / 2 + 0.01, 0)), prevPos: new Vector3(), vel: new Vector3(), down: new Vector3(0, -1, 0),
      yaw: at.yaw * Math.PI / 180, pitch: (at.pitch ?? 0) * Math.PI / 180, view: new Quaternion(), eye: new Vector3(), onGround: false, health: 1, dead: false,
      holding: null, useTarget: null, inFunnel: false, aimOk: false, aim: { a: 'wall', b: 'wall' },
    };
    this.setHalf();
    this.pBody = this.phys.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(this.player.pos.x, this.player.pos.y, this.player.pos.z));
    this.pCol = this.phys.createCollider(RAPIER.ColliderDesc.cuboid(this.half.x - 0.02, this.half.y - 0.02, this.half.z - 0.02).setCollisionGroups(groups(G_PLAYER, G_CUBE)).setFriction(0.2), this.pBody);
    if (two) this.coop = new Coop(this, this.slot);
    this.createEntities(); this.coop?.adopt(this.ents);
    for (const id of ['a', 'b'] as RiftId[]) {
      const f = def.fixedRifts?.[id]; if (!f) continue;
      const r = this.rifts[id]; r.open = true; r.pos.copy(v3(f.pos)); r.normal.copy(dirVec(f.dir)); r.up.copy(dirVec(f.up)); r.right.crossVectors(r.up, r.normal); r.bornAt = -10;
    }
    this.recarve(); this.updateBeams(); this.updateView(); this.prevView.copy(this.player.view); this.prevEyeOff.copy(this.eyeOff); this.player.prevPos.copy(this.player.pos);
  }

  emit(e: SimEvent) { this.events.push(e); if (this.coop && e.t !== 'mate') this.coop.heardHere(e); }
  /** may this player fire that rift */
  can(id: RiftId) { return this.gun === 'both' || this.gun === id; }
  /** in a chamber alone, or the player who decides what sensors say */
  private get leads() { return this.slot === 0; }
  private mine(e: Ent) { return !this.coop || this.coop.mine(e); }
  sig = (id: string): boolean => this.entities.get(id)?.on ?? false;
  ent(id: string): EntityState { const e = this.entities.get(id); if (!e) throw new Error(`no entity ${id}`); return e; }
  get linked() { return this.rifts.a.open && this.rifts.b.open; }
  mapPoint(from: RiftId, p: Vector3) { return mapPoint(this.rifts[from], this.rifts[other(from)], p); }
  mapDir(from: RiftId, d: Vector3) { return mapDir(this.rifts[from], this.rifts[other(from)], d); }

  // ------------------------------------------------------------------ entities
  private createEntities() {
    const defs: EntityDef[] = [...this.level.entities];
    for (const d of this.level.entities) if (d.type === 'dropper') defs.push({ type: 'cube', id: d.cube, kind: d.kind, pos: d.pos });
    const ids = new Set(defs.map((d) => d.id));
    const dropped = new Set(this.level.entities.filter((d): d is DefOf<'dropper'> => d.type === 'dropper').map((d) => d.cube));
    for (const d of defs) {
      const w = 'when' in d ? d.when : d.type === 'latch' ? d.set : undefined;
      const aux = d.type === 'latch' && d.reset ? compile(d.reset, ids) : d.type === 'funnel' && d.reverse ? compile(d.reverse, ids) : null;
      const pos = 'pos' in d ? v3(d.pos) : 'box' in d && d.box ? new Vector3((d.box.min[0] + d.box.max[0]) / 2, (d.box.min[1] + d.box.max[1]) / 2, (d.box.min[2] + d.box.max[2]) / 2) : new Vector3();
      const quat = 'dir' in d && d.dir ? mountQuat(d.dir) : 'yaw' in d && d.yaw ? new Quaternion().setFromAxisAngle(Y, d.yaw * Math.PI / 180) : new Quaternion();
      const e: Ent = {
        def: d, id: d.id, type: d.type, pos, quat, prevPos: pos.clone(), prevQuat: quat.clone(), vel: new Vector3(), down: new Vector3(0, -1, 0),
        on: false, t: 0, alive: true, held: false, beams: [], value: 0, when: compile(w, ids), aux, prevWhen: false, solid: null, solids: [], body: null,
        timer: 0, s: 0, dirSign: 1, launched: false, lastImpact: -1, stuckT: 0, host: false, own: 0, led: false, grace: 0, nudge: 0, aim: null, rest: null,
      };
      this.ents.push(e); this.entities.set(d.id, e);
      switch (d.type) {
        case 'cube': {
          if (d.down) e.down.copy(dirVec(d.down));
          e.quat.copy(frameQuat(e.down)).multiply(new Quaternion().setFromAxisAngle(Y, (d.yaw ?? 0) * Math.PI / 180)); e.prevQuat.copy(e.quat);
          e.body = this.phys.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setRotation(e.quat).setCcdEnabled(true).setAngularDamping(0.6).setCanSleep(false));
          this.phys.createCollider(RAPIER.ColliderDesc.roundCuboid(HC - 0.03, HC - 0.03, HC - 0.03, 0.03).setDensity(1).setFriction(0.7).setRestitution(0.05).setCollisionGroups(groups(G_CUBE, G_STATIC | G_CUBE | G_PLAYER | G_HELD)), e.body);
          e.solid = this.solids.addDyn(this.solids.make('cube', this.cubeBrush(e), e.id), false);
          if (dropped.has(d.id)) this.killCube(e, true);
          break;
        }
        case 'mover': {
          e.pos.set(d.from[0] + d.size[0] / 2, d.from[1] + d.size[1] / 2, d.from[2] + d.size[2] / 2); e.prevPos.copy(e.pos);
          const s = this.solids.make('mover', this.moverBrush(e), e.id, d.mat);
          s.body = this.phys.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(e.pos.x, e.pos.y, e.pos.z));
          e.solid = this.solids.addDyn(s); break;
        }
        case 'door': e.solid = this.solids.addDyn(this.solids.make('door', Brush.box(d.box.min, d.box.max), e.id)); break;
        case 'field': if (d.solid) { e.solid = this.solids.make('field', Brush.box(d.box.min, d.box.max), e.id); e.solid.enabled = false; this.solids.addDyn(e.solid); } break;
        case 'pedestal': { const u = dirVec(d.dir); const c = e.pos.clone().addScaledVector(u, 0.55), hh = (k: 'x' | 'y' | 'z') => Math.abs(u[k]) > 0.5 ? 0.55 : 0.2; e.solid = this.solids.addDyn(this.solids.make('pedestal', Brush.box([c.x - hh('x'), c.y - hh('y'), c.z - hh('z')], [c.x + hh('x'), c.y + hh('y'), c.z + hh('z')]), e.id)); break; }
        case 'sentry': { const p = e.pos; e.on = true; e.solid = this.solids.addDyn(this.solids.make('sentry', Brush.box([p.x - 0.25, p.y, p.z - 0.25], [p.x + 0.25, p.y + 1.3, p.z + 0.25]), e.id)); break; }
        case 'exit': {
          const z = dirVec(d.dir), y = Math.abs(z.y) > 0.5 ? X.clone() : Y.clone(), x = y.clone().cross(z);
          const wall = (r: number, u: number, n: number, hr: number, hu: number, hn: number) => { const c = e.pos.clone().addScaledVector(x, r).addScaledVector(y, u).addScaledVector(z, n); const s = this.solids.make('lift', Brush.obb(c, x, y, z, hr, hu, hn), e.id); this.solids.addDyn(s); e.solids.push(s); return s; };
          wall(-1.075, 1.5, 0, 0.075, 1.5, 1); wall(1.075, 1.5, 0, 0.075, 1.5, 1); wall(0, 1.5, -1.075, 1.15, 1.5, 0.075); wall(0, 3.075, 0, 1.15, 0.075, 1.15);
          e.solid = wall(0, 1.5, 1, 1, 1.5, 0.05); break;
        }
      }
    }
  }
  private moverBrush(e: Ent) { const s = (e.def as DefOf<'mover'>).size; return Brush.box([e.pos.x - s[0] / 2, e.pos.y - s[1] / 2, e.pos.z - s[2] / 2], [e.pos.x + s[0] / 2, e.pos.y + s[1] / 2, e.pos.z + s[2] / 2]); }
  private cubeBrush(e: Ent) { const x = X.clone().applyQuaternion(e.quat), y = Y.clone().applyQuaternion(e.quat); return Brush.obb(e.pos.clone(), x, y, x.clone().cross(y), HC, HC, HC); }
  private setCubeBrush(e: Ent) { const s = e.solid!; const b = this.cubeBrush(e); s.base = b; s.pieces = [b]; s.enabled = e.alive; }

  killCube(e: Ent, silent = false) {
    if (!e.alive) return;
    if (this.player.holding === e.id) this.release();
    e.alive = false; e.on = false; e.timer = 1; e.body!.setEnabled(false); e.solid!.enabled = false; if (!silent) this.emit({ t: 'dissolve', id: e.id, pos: e.pos.clone() });
  }
  spawnCube(e: Ent, pos: Vector3, vel: Vector3, down: Vector3, quat: Quaternion) {
    e.alive = true; e.launched = false; e.aim = null; e.pos.copy(pos); e.prevPos.copy(pos); e.quat.copy(quat); e.prevQuat.copy(quat); e.vel.copy(vel); e.down.copy(down);
    const b = e.body!; b.setEnabled(true); b.setTranslation(pos, true); b.setRotation(quat, true); b.setLinvel(vel, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.setCubeBrush(e); this.emit({ t: 'spawn', id: e.id, pos: pos.clone() });
  }

  private setOn(e: Ent, on: boolean) { if (e.on !== on) { e.on = on; if (e.type !== 'cube' || (e.def as CubeDef).kind === 'lens') this.emit({ t: 'signal', id: e.id, type: e.type, on, pos: e.pos.clone() }); } }

  private logic() {
    const p = this.player;
    for (const e of this.ents) {
      const d = e.def, w = e.when(this.sig);
      switch (d.type) {
        case 'latch': if (!this.leads) this.setOn(e, e.led); else if (e.aux?.(this.sig)) this.setOn(e, false); else if (w) this.setOn(e, true); break;
        case 'pedestal': if (!this.leads && (e.grace -= TICK) <= 0 && e.on !== e.led) { this.setOn(e, e.led); if (!e.led) e.value = 0; } if (e.on && d.hold) { e.value -= TICK; if (e.value <= 0) { e.value = 0; this.setOn(e, false); } } break;
        case 'laser': case 'bridge': case 'pad': case 'plumb': case 'exit': this.setOn(e, w); break;
        case 'funnel': this.setOn(e, w); e.value = e.aux?.(this.sig) ? -1 : 1; break;
        case 'field': this.setOn(e, w); if (e.solid) this.solids.setEnabled(e.solid, w); break;
        case 'dropper': {
          const c = this.entities.get(d.cube) as Ent; if (!this.leads) { this.setOn(e, e.led); break; }
          this.setOn(e, w);
          const drop = () => { const n = dirVec(d.dir); this.coop?.claim(c); this.coop?.hopped(c); this.spawnCube(c, v3(d.pos).addScaledVector(n, 0.75), n.clone().multiplyScalar(1), new Vector3(0, -1, 0), new Quaternion()); e.timer = 0; e.s = 1; };
          if (w && !e.prevWhen) { if (c.alive) { this.coop?.claim(c); this.killCube(c); } c.timer = 0; e.timer = 0.35; }
          if (e.timer > 0) { e.timer -= TICK; if (e.timer <= 0) drop(); }
          else if (e.s === 1 && !c.alive && (c.timer -= TICK) <= 0) e.timer = 0.05;
          break;
        }
        case 'cube':
          if (!e.alive && this.mine(e) && !this.ents.some((o) => o.def.type === 'dropper' && o.def.cube === e.id) && (e.timer -= TICK) <= 0)
            { const dn = d.down ? dirVec(d.down) : new Vector3(0, -1, 0); this.coop?.hopped(e); this.spawnCube(e, v3(d.pos), new Vector3(), dn, frameQuat(dn).multiply(new Quaternion().setFromAxisAngle(Y, (d.yaw ?? 0) * Math.PI / 180))); }
          break;
        case 'door': {
          let want = w; const m = e.solid!.base;
          if (!want && e.t > 0.35) {
            if (this.anyIn(d.box, 0.05)) want = true;
            for (const c of this.ents) if (c.type === 'cube' && c.alive && c.pos.x > m.min.x - 0.4 && c.pos.x < m.max.x + 0.4 && c.pos.y > m.min.y - 0.4 && c.pos.y < m.max.y + 0.4 && c.pos.z > m.min.z - 0.4 && c.pos.z < m.max.z + 0.4) want = true;
          }
          this.setOn(e, want); this.solids.setEnabled(e.solid!, e.t < 0.6); break;
        }
        case 'mover': this.moveMover(e, d, w); break;
        case 'trigger':
          if (!this.leads) { if (!e.on && e.led) { this.setOn(e, true); if (d.say) this.emit({ t: 'say', line: d.say }); if (d.toast) this.emit({ t: 'toast', text: d.toast }); } else if (e.on && !e.led && d.stay) this.setOn(e, false); break; }
          if (e.on && d.stay && !this.anyIn(d.stay)) this.setOn(e, false);
          if (!e.on && w && (!d.box || (d.speed ? this.rushes(d.box, d.speed) : this.anyIn(d.box)))) { this.setOn(e, true); if (d.say) this.emit({ t: 'say', line: d.say }); if (d.toast) this.emit({ t: 'toast', text: d.toast }); }
          break;
        case 'checkpoint':
          if (this.coop) { // each keeps their own place to come back to
            if (!p.dead && this.hullIn(d.box)) { const at = v3(d.pos); if (!this.spawn.pos.equals(at)) { this.spawn = { pos: at, yaw: d.yaw }; this.emit({ t: 'checkpoint', id: e.id }); } this.setOn(e, true); }
            else if (this.leads ? this.anyIn(d.box) : e.led) this.setOn(e, true); break;
          }
          if ((!e.on || d.repeat) && !p.dead && this.hullIn(d.box)) {
            const at = v3(d.pos), news = !e.on && !this.spawn.pos.equals(at); if (!e.on) this.setOn(e, true);
            if (!this.spawn.pos.equals(at)) this.spawn = { pos: at, yaw: d.yaw }; if (news) this.emit({ t: 'checkpoint', id: e.id });
          } break;
        case 'button': {
          const n = dirVec(d.dir); let on = false; const acc = d.accepts ?? 'any';
          if (acc !== 'cube' && !p.dead && p.down.dot(n) < -0.5) { A.copy(p.pos).sub(e.pos); const hn = A.dot(n) - this.h / 2; A.addScaledVector(n, -A.dot(n)); if (hn < 0.12 && hn > -0.3 && Math.max(Math.abs(A.x), Math.abs(A.y), Math.abs(A.z)) < 0.95) on = true; }
          const m = this.leads && acc !== 'cube' ? this.coop?.hull() : null; if (m && m.down.dot(n) < -0.5) { A.copy(m.pos).sub(e.pos); const hn = A.dot(n) - m.h / 2; A.addScaledVector(n, -A.dot(n)); if (hn < 0.12 && hn > -0.3 && Math.max(Math.abs(A.x), Math.abs(A.y), Math.abs(A.z)) < 0.95) on = true; }
          if (!this.leads) { this.setOn(e, on || e.led); }
          if (acc !== 'player') for (const c of this.ents) if (c.type === 'cube' && c.alive && !c.held && c.down.dot(n) < -0.5) {
            A.copy(c.pos).sub(e.pos); const hn = A.dot(n); A.addScaledVector(n, -hn);
            if (hn < 0.62 && hn > 0 && Math.max(Math.abs(A.x), Math.abs(A.y), Math.abs(A.z)) < 0.95) { on = true; c.on = (c.def as CubeDef).kind === 'weighted' ? true : c.on; }
          }
          // a weight that bounces does not let go at once
          if (!this.leads) break; if (on) e.timer = 0.3; else if (e.on && e.timer > 0) { e.timer -= TICK; on = true; }
          this.setOn(e, on); break;
        }
        case 'sentry': if (e.alive) this.sentry(e); break;
        case 'hazard': {
          if (!p.dead && this.hullIn(d.box, -0.05)) this.kill(d.kind);
          for (const c of this.ents) if (c.type === 'cube' && c.alive && this.mine(c) && inBox(d.box, c.pos, 0.2)) this.killCube(c);
          break;
        }
      }
      e.prevWhen = w;
      const rate = d.type === 'door' ? 2 : d.type === 'bridge' || d.type === 'funnel' ? 2.5 : d.type === 'exit' ? 1.5 : 6;
      e.t = clamp(e.t + (e.on ? 1 : -1) * rate * TICK, 0, 1);
      if (d.type === 'exit') this.solids.setEnabled(e.solid!, e.t < 0.7);
      if (d.type === 'exit' && e.on && !this.complete && !p.dead) {
        if (this.leads && this.liftOf('me') === e && (!this.coop || this.liftOf('mate') === e)) this.finish();
      }
      if (d.type === 'field' && e.on) {
        if (d.rifts && !p.dead && this.hullIn(d.box)) for (const id of ['a', 'b'] as RiftId[]) if (!this.coop || this.can(id)) this.closeRift(id);
        if (d.cubes) for (const c of this.ents) if (c.type === 'cube' && c.alive && this.mine(c) && inBox(d.box, c.pos, 0.35)) this.killCube(c);
      }
      if (d.type === 'plumb' && e.on) {
        const dn = dirVec(d.down);
        if (!p.dead && inBox(d.box, p.pos, 0) && p.down.dot(dn) < 0.99) this.setGravity(dn);
        for (const c of this.ents) if (c.type === 'cube' && c.alive && !c.held && this.mine(c) && inBox(d.box, c.pos, 0)) c.down.copy(dn);
      }
    }
  }
  /** both are in the lift (or the one who plays alone) */
  finish() { this.complete = true; this.coop?.sum(); this.emit({ t: 'complete' }); }
  inLift(who: 'me' | 'mate') { return !!this.liftOf(who); }
  /** the open lift one of the two stands in; of the other one the newest word counts. Two may stand with one of them on the sill (the door's plane is at 1 m): `stepIn` takes them in before it closes */
  private liftOf(who: 'me' | 'mate'): Ent | null {
    const at = who === 'me' ? this.player.dead ? null : this.player.pos : this.coop?.hull()?.pos; if (!at) return null; const front = this.coop ? 1 : 0.85;
    for (const e of this.ents) if (e.def.type === 'exit' && e.on) { const d = this.inCabin(e, at); if (Math.abs(d.x) < 0.9 && d.y > 0 && d.y < 3 && d.z < front && d.z > -1.1) return e; }
    return null;
  }
  /** a place as the lift sees it: across, above its floor, towards its door */
  private inCabin(e: Ent, at: Vector3) { const z = dirVec((e.def as DefOf<'exit'>).dir), y = Math.abs(z.y) > 0.5 ? X : Y, d = C.copy(at).sub(e.pos); return new Vector3(d.dot(B.crossVectors(y, z)), d.dot(y), d.dot(z)); }
  /** co-op: the chamber is finished and the lift's door closes. Whoever is still in the doorway takes half a step in, nobody else moves */
  private stepIn(inp: PlayerInput): PlayerInput {
    const p = this.player; if (p.dead) return inp; for (const e of this.ents) if (e.def.type === 'exit' && e.on) {
      const d = this.inCabin(e, p.pos); if (Math.abs(d.x) > 1 || d.y < 0 || d.y > 3 || d.z < 0.6 || d.z > 2) continue;
      const w = dirVec(e.def.dir).negate().applyQuaternion(this.gq.clone().invert()).applyAxisAngle(Y, -p.yaw); return { ...inp, forward: -w.z * 0.5, right: w.x * 0.5 };
    }
    return inp;
  }
  /** the player or the other one */
  private anyIn(b: Box, grow = 0) { if (!this.player.dead && this.hullIn(b, grow)) return true; const m = this.coop?.hull(); return !!m && m.pos.x + m.half.x > b.min[0] - grow && m.pos.x - m.half.x < b.max[0] + grow && m.pos.y + m.half.y > b.min[1] - grow && m.pos.y - m.half.y < b.max[1] + grow && m.pos.z + m.half.z > b.min[2] - grow && m.pos.z - m.half.z < b.max[2] + grow; }
  private rushes(b: Box, v: number) { return !this.player.dead && this.player.vel.length() >= v && this.hullIn(b) || this.ents.some((c) => c.type === 'cube' && c.alive && !c.held && c.vel.length() >= v && inBox(b, c.pos, 0)); }
  private hullIn(b: Box, grow = 0) { const p = this.player.pos, h = this.half; return p.x + h.x > b.min[0] - grow && p.x - h.x < b.max[0] + grow && p.y + h.y > b.min[1] - grow && p.y - h.y < b.max[1] + grow && p.z + h.z > b.min[2] - grow && p.z - h.z < b.max[2] + grow; }

  /** what the other world needs to know about this one's inside */
  get hullHeight() { return this.h; }
  ridden(): Ent | null { return this.ground?.kind === 'mover' ? this.entities.get(this.ground.owner!) as Ent : null; }
  travel(e: Ent) { const d = e.def as DefOf<'mover'>; return { way: Math.hypot(d.to[0] - d.from[0], d.to[1] - d.from[1], d.to[2] - d.from[2]), speed: d.speed }; }
  private moveMover(e: Ent, d: DefOf<'mover'>, w: boolean) {
    const len = Math.hypot(d.to[0] - d.from[0], d.to[1] - d.from[1], d.to[2] - d.from[2]); if (len < 1e-6) return;
    let s = e.s;
    if (d.mode === 'loop') { if (w) { if (e.timer > 0) e.timer -= TICK; else { s += e.dirSign * d.speed * TICK / len; if (s >= 1) { s = 1; e.dirSign = -1; e.timer = d.pause ?? 1; } else if (s <= 0) { s = 0; e.dirSign = 1; e.timer = d.pause ?? 1; } } } }
    else s = clamp(s + (w ? 1 : -1) * d.speed * TICK / len, 0, 1);
    if (e.nudge) { const k = clamp(e.nudge, -d.speed * TICK / len, d.speed * TICK / len); s = clamp(s + k, 0, 1); e.nudge = Math.abs(e.nudge - k) < 1e-5 ? 0 : e.nudge - k; }
    const moving = s !== e.s;
    if (moving !== (e.vel.lengthSq() > 0) && moving) this.emit({ t: 'signal', id: e.id, type: 'mover', on: w, pos: e.pos.clone() });
    e.on = s >= 1; e.t = s;
    if (!moving) { e.vel.set(0, 0, 0); return; }
    const was = e.s; e.s = s;
    for (const r of ['a', 'b'] as RiftId[]) if (this.host[r] === e.id) this.closeRift(r, true);
    const delta = new Vector3(d.from[0] + (d.to[0] - d.from[0]) * s + d.size[0] / 2, d.from[1] + (d.to[1] - d.from[1]) * s + d.size[1] / 2, d.from[2] + (d.to[2] - d.from[2]) * s + d.size[2] / 2).sub(e.pos);
    const S = e.solid!, p = this.player, old = S.base, oldPieces = S.pieces;
    e.pos.add(delta); S.base = this.moverBrush(e); S.pieces = [S.base];
    const riding = this.ground === S, hits = () => overlaps(S.base, p.pos.x, p.pos.y, p.pos.z, this.half.x, this.half.y, this.half.z, 0.001);
    if ((riding || hits()) && !p.dead) {
      this.gather(delta.length() + 0.1); traceBox(this.near, p.pos, delta, this.half, (o) => o === S || this.skipPlayer(o), t1); const from = A.copy(p.pos).clone(); p.pos.addScaledVector(delta, t1.t);
      // nowhere to go: the machine waits instead of crushing
      if (t1.t < 1 && hits()) { p.pos.copy(from); e.pos.sub(delta); S.base = old; S.pieces = oldPieces; e.s = e.t = was; e.vel.set(0, 0, 0); return; }
    }
    e.vel.copy(delta).divideScalar(TICK); S.body!.setNextKinematicTranslation(e.pos);
  }

  // ------------------------------------------------------------------ rays, beams
  /** ray that continues through linked rifts. Calls seg for each straight piece. */
  private cast(o: Vector3, d: Vector3, max: number, skip: (s: Solid) => boolean, seg: ((from: Vector3, to: Vector3, dir: Vector3, side: Vector3, end: 'solid' | 'rift' | 'range', h: RayHit, rift: RiftId | null) => void) | null, side = Y, maxHops = 10): { end: Vector3; solid: Solid | null; n: Vector3; dist: number; hops: RiftId[] } {
    const from = o.clone(), dir = d.clone(), sd = side.clone(), hops: RiftId[] = []; let left = max;
    for (let i = 0; ; i++) {
      const h = this.solids.ray(from, dir, left, skip); let rid: RiftId | null = null, t = h.t;
      if (this.linked && i < maxHops) for (const id of ['a', 'b'] as RiftId[]) { const q = rayRift(this.rifts[id], from, dir, left); if (q <= t + 0.02 && q < Infinity) { t = q; rid = id; } }
      const to = from.clone().addScaledVector(dir, t);
      seg?.(from.clone(), to.clone(), dir.clone(), sd.clone(), rid ? 'rift' : h.solid ? 'solid' : 'range', h, rid);
      left -= t;
      if (!rid) return { end: to, solid: h.solid, n: h.n.clone(), dist: max - left, hops };
      const a = this.rifts[rid], b = this.rifts[other(rid)];
      mapPoint(a, b, to, from); mapDir(a, b, dir.clone(), dir); mapDir(a, b, sd.clone(), sd); from.addScaledVector(dir, 0.002); hops.push(rid);
    }
  }
  private updateBeams() {
    for (const e of this.ents) if (e.type === 'cube' && (e.def as CubeDef).kind === 'lens') e.beams = [];
    const lit = new Set<string>();
    const receivers = this.ents.filter((e) => e.type === 'receiver'), relays = this.ents.filter((e) => e.type === 'relay');
    const laserSkip = (self: string | null) => (s: Solid) => s.kind === 'glass' || s.kind === 'grate' || s.kind === 'bridge' || (s.owner !== null && s.owner === self) || (s.kind === 'field' && !(this.entities.get(s.owner!)!.def as DefOf<'field'>).rifts);
    const fire = (e: Ent, o: Vector3, d: Vector3, depth: number) => {
      this.cast(o, d, 300, laserSkip(e.id), (from, to, dir, side, end, h, rift) => {
        const seg: BeamSeg = { from, to, dir, side, end: end }; e.beams.push(seg);
        for (const r of relays) if (distSeg(r.pos, from, to) < 0.35) lit.add(r.id);
        if (end !== 'solid') return;
        const s = h.solid!;
        if (s.kind === 'cube') { seg.end = 'cube'; const c = this.entities.get(s.owner!) as Ent; if ((c.def as CubeDef).kind === 'lens' && !lit.has(c.id) && depth < 12) { lit.add(c.id); fire(c, c.pos, new Vector3(0, 0, -1).applyQuaternion(c.quat), depth + 1); } }
        else if (s.kind === 'sentry') this.topple(this.entities.get(s.owner!) as Ent);
        else for (const r of receivers) if (r.pos.distanceTo(to) < 0.5) { lit.add(r.id); seg.end = 'receiver'; }
      });
    };
    for (const e of this.ents) {
      const d = e.def;
      if (d.type === 'laser') { e.beams = []; if (e.on || (this.tickNo === 0 && e.when(this.sig))) fire(e, e.pos.clone().addScaledVector(dirVec(d.dir), 0.12), dirVec(d.dir), 0); }
      else if (d.type === 'bridge' || d.type === 'funnel') {
        const segs: BeamSeg[] = [];
        if (e.on) {
          const reach = Math.max(1, e.t * e.t * 120);
          const side = d.type === 'bridge' ? new Vector3(d.side === 'x' ? 1 : 0, d.side === 'y' ? 1 : 0, d.side === 'z' ? 1 : 0) : Math.abs(dirVec(d.dir).y) > 0.5 ? X : Y;
          this.cast(e.pos.clone().addScaledVector(dirVec(d.dir), 0.02), dirVec(d.dir), reach, (s) => s.kind === 'cube' || s.kind === 'bridge' || s.kind === 'pedestal' || s.kind === 'sentry' || s.owner === e.id, (from, to, dir, sd, end) => segs.push({ from, to, dir, side: sd, end }), side);
        }
        const same = segs.length === e.beams.length && segs.every((s, i) => s.from.distanceToSquared(e.beams[i].from) < 1e-6 && s.to.distanceToSquared(e.beams[i].to) < 1e-6 && s.side.dot(e.beams[i].side) > 0.999);
        if (!same) {
          e.beams = segs;
          if (d.type === 'bridge') {
            for (const s of e.solids) this.solids.removeDyn(s); e.solids = [];
            for (const s of segs) { const L = s.from.distanceTo(s.to); if (L < 0.05) continue; const n = s.dir.clone().cross(s.side).normalize(); e.solids.push(this.solids.addDyn(this.solids.make('bridge', Brush.obb(s.from.clone().add(s.to).multiplyScalar(0.5), s.dir, s.side, n.clone(), L / 2, 0.7, 0.05), e.id))); }
          }
        }
      }
    }
    for (const r of [...receivers, ...relays]) { if (lit.has(r.id)) r.timer = 0.15; }
    for (const e of this.ents) if (e.type === 'cube') { const lens = (e.def as CubeDef).kind === 'lens'; if (lens) this.setOn(e, lit.has(e.id)); }
  }

  // ------------------------------------------------------------------ rifts
  private recarve() { this.solids.carve(this.linked ? [holePlanes(this.rifts.a), holePlanes(this.rifts.b)] : []); }
  /** before an opening closes or moves: push whatever stands in it back out in front of the surface */
  private evict() {
    if (!this.linked) return; const p = this.player;
    for (const id of ['a', 'b'] as RiftId[]) {
      const r = this.rifts[id]; const inHole = (q: Vector3, ext: number) => { const l = local(r, q, D); return l.z < ext && l.z > -1.4 && Math.abs(l.x) < RIFT_W / 2 && Math.abs(l.y) < RIFT_H / 2 ? ext - l.z + 0.01 : 0; };
      const e = Math.abs(r.normal.x) * this.half.x + Math.abs(r.normal.y) * this.half.y + Math.abs(r.normal.z) * this.half.z, k = inHole(p.pos, e);
      if (k > 0) { p.pos.addScaledVector(r.normal, k); this.eyeOff.addScaledVector(r.normal, -k); }
      for (const c of this.ents) if (c.type === 'cube' && c.alive && this.mine(c)) { const kc = inHole(c.pos, HC + 0.12); if (kc > 0) { c.pos.addScaledVector(r.normal, kc); c.body!.setTranslation(c.pos, true); this.setCubeBrush(c); } }
    }
  }
  closeRift(id: RiftId, moved = false, told = false) { const r = this.rifts[id]; if (!r.open || this.def.fixedRifts?.[id]) return; if (!told) this.coop?.bump(id); this.evict(); r.open = false; this.host[id] = null; this.emit({ t: 'riftClose', rift: id, pos: r.pos.clone(), moved }); this.recarve(); }
  closeRifts() { for (const id of ['a', 'b'] as RiftId[]) if (!this.coop || this.can(id)) this.closeRift(id); }
  /** the other player opened or closed a rift */
  setRift(id: RiftId, to: { pos: Vector3; normal: Vector3; up: Vector3; host: string | null } | null) {
    const r = this.rifts[id]; if (!to) { this.closeRift(id, false, true); return; } if (r.open && r.pos.distanceToSquared(to.pos) < 1e-6 && r.normal.dot(to.normal) > 0.999 && r.up.dot(to.up) > 0.999) return;
    this.evict(); if (r.open) this.emit({ t: 'riftClose', rift: id, pos: r.pos.clone() }); r.open = true; r.pos.copy(to.pos); r.normal.copy(to.normal).normalize(); r.up.copy(to.up).normalize(); r.right.crossVectors(r.up, r.normal); r.bornAt = this.time; this.host[id] = to.host;
    this.emit({ t: 'riftOpen', rift: id, pos: r.pos.clone(), normal: r.normal.clone() }); this.recarve();
  }

  /** do the two rifts lie on each other? They cannot be shot like that, but two players can do it at the same moment */
  get crowded() { return overlap(this.rifts.a, this.rifts.b); }
  /** co-op: this player's shot came to nothing after all, the other one's rift is there. For this player's eyes and ears only */
  fizzle(id: RiftId) { const r = this.rifts[id]; if (!this.complete) this.stats.rifts--; this.events.push({ t: 'shoot', rift: id, from: this.player.eye.clone(), to: r.pos.clone(), ok: false, why: 'room' }); }

  private matAt(s: Solid, p: Vector3, n: Vector3): Mat {
    if (s.kind !== 'grid') return s.mat;
    const x = Math.floor(p.x + n.x * 0.02), y = Math.floor(p.y + n.y * 0.02), z = Math.floor(p.z + n.z * 0.02);
    if (!this.level.inside(x, y, z)) return 'graphite';
    const d = (Math.abs(n.x) > 0.5 ? (n.x > 0 ? '+x' : '-x') : Math.abs(n.y) > 0.5 ? (n.y > 0 ? '+y' : '-y') : n.z > 0 ? '+z' : '-z') as Dir;
    return this.level.matAt(x, y, z, d);
  }
  private aimRay(res: RayHit, dir?: Vector3): RayHit {
    const p = this.player; const d = dir ?? A.set(0, 0, -1).applyQuaternion(p.view).clone(), o = p.eye;
    // when the eye is already across a rift, shoot from the mapped side
    this.solids.ray(o, d, 200, (s) => s.kind === 'grate' || s.kind === 'cube' || s.kind === 'bridge' || (s.kind === 'field' && !(this.entities.get(s.owner!)!.def as DefOf<'field'>).rifts), true, res);
    for (const e of this.ents) if (e.def.type === 'field' && e.def.rifts && e.on) { const t = rayBox(o, d, e.def.box); if (t < res.t) { res.t = t; res.solid = null; } }
    return res;
  }
  /** find where a rift would land for a hit; null if it cannot */
  fit(id: RiftId, hit: RayHit, o: Vector3, d: Vector3): { pos: Vector3; normal: Vector3; up: Vector3; host: string | null } | null {
    const s = hit.solid; if (!s || !['grid', 'box', 'panel', 'mover'].includes(s.kind)) return null;
    const n = hit.n.clone(), p = o.clone().addScaledVector(d, hit.t);
    if (!RIFTABLE[this.matAt(s, p, n)]) return null;
    let u: Vector3, v: Vector3, org = new Vector3(); let valid: (a: number, b: number, hu: number, hv: number) => boolean;
    if (s.kind === 'grid' || s.kind === 'box' || s.kind === 'mover') {
      const ax = Math.abs(n.x) > 0.5 ? 0 : Math.abs(n.y) > 0.5 ? 1 : 2;
      u = ax === 0 ? new Vector3(0, 0, 1) : X.clone(); v = ax === 1 ? new Vector3(0, 0, 1) : Y.clone(); org.copy(n).multiplyScalar(p.dot(n));
      if (s.kind === 'grid') {
        const front = new Vector3().copy(n).multiplyScalar(p.dot(n) + 0.5);
        valid = (a, b, hu, hv) => {
          for (let i = Math.floor(a - hu + 0.01); i <= Math.floor(a + hu - 0.01); i++) for (let j = Math.floor(b - hv + 0.01); j <= Math.floor(b + hv - 0.01); j++) {
            const c = front.clone().addScaledVector(u, i + 0.5).addScaledVector(v, j + 0.5), x = Math.floor(c.x), y = Math.floor(c.y), z = Math.floor(c.z);
            if (this.level.isSolid(x, y, z) || !this.level.isSolid(x - n.x, y - n.y, z - n.z)) return false;
            if (!RIFTABLE[this.matAt(s, c, n)]) return false;
          }
          return true;
        };
      } else { const m = s.base.min, M = s.base.max, k = (q: Vector3, w: Vector3) => q.dot(w); valid = (a, b, hu, hv) => a - hu >= k(m, u) - 1e-3 && a + hu <= k(M, u) + 1e-3 && b - hv >= k(m, v) - 1e-3 && b + hv <= k(M, v) + 1e-3; }
    } else {
      const f = s.frame!; if (n.dot(f.n) < 0.99) return null;
      u = f.u.clone(); v = f.v.clone(); org = f.o.clone(); valid = (a, b, hu, hv) => Math.abs(a) + hu <= f.w / 2 + 1e-3 && Math.abs(b) + hv <= f.h / 2 + 1e-3;
    }
    // desired up direction, snapped to the surface axes
    const pd = this.player.down; let want = pd.clone().negate(); want.addScaledVector(n, -want.dot(n)); let flat = false;
    if (want.length() < 0.35) { want = A.set(0, 0, -1).applyQuaternion(this.player.view).clone(); want.addScaledVector(n, -want.dot(n)); flat = true; if (want.length() < 0.05) { want = B.set(0, 1, 0).applyQuaternion(this.player.view).clone().multiplyScalar(-Math.sign(d.dot(pd)) || 1); want.addScaledVector(n, -want.dot(n)); } }
    const wu = want.dot(u), wv = want.dot(v); const alongV = Math.abs(wv) >= Math.abs(wu);
    const rel = p.clone().sub(org), a0 = rel.dot(u), b0 = rel.dot(v);
    const o2 = this.rifts[other(id)];
    const clearFront = (a: number, b: number, hu: number, hv: number): boolean => {
      if (o2.open && o2.normal.dot(n) > 0.99) { C.copy(org).addScaledVector(u, a).addScaledVector(v, b).sub(o2.pos); if (Math.abs(C.dot(n)) < 0.2) { const ou = Math.abs(o2.up.dot(u)) > 0.5 ? RIFT_H / 2 : RIFT_W / 2, ov = Math.abs(o2.up.dot(u)) > 0.5 ? RIFT_W / 2 : RIFT_H / 2; if (Math.abs(C.dot(u)) < hu + ou - 0.01 && Math.abs(C.dot(v)) < hv + ov - 0.01) return false; } }
      C.copy(org).addScaledVector(u, a).addScaledVector(v, b).addScaledVector(n, 0.12); const ext = Math.max(hu, hv);
      const l = this.solids.near(C.x - ext, C.y - ext, C.z - ext, C.x + ext, C.y + ext, C.z + ext, this.near2);
      const big = l.filter((q) => q !== s && q.kind !== 'grid' && q.kind !== 'cube' && q.kind !== 'bridge' && q.kind !== 'field' && q.kind !== 'grate');
      if (big.length) for (let i = -2; i <= 2; i++) for (let j = -3; j <= 3; j++) { D.copy(C).addScaledVector(u, i / 2 * hu * 0.9).addScaledVector(v, j / 3 * hv * 0.9); for (const q of big) if (overlaps(q.base, D.x, D.y, D.z, 0, 0, 0)) return false; }
      return true;
    };
    const tries = [alongV, !alongV];
    for (const av of flat && !this.def.riftGravity ? tries : [alongV]) {
      const hu = av ? RIFT_W / 2 : RIFT_H / 2, hv = av ? RIFT_H / 2 : RIFT_W / 2;
      for (const [da, db] of OFFSETS) {
        let a = a0 + da, b = b0 + db; if (!valid(a, b, hu, hv) || !clearFront(a, b, hu, hv)) continue;
        const up = av ? v.clone().multiplyScalar(Math.sign(wv) || 1) : u.clone().multiplyScalar(Math.sign(wu) || 1);
        // pull edges onto cell borders, and lower wall rifts to the floor
        const snapE = (c: number, h: number, ok: (x: number) => boolean) => { for (const e of [c - h, c + h]) { const q = Math.round(e) - e; if (Math.abs(q) < 0.11 && ok(c + q)) return c + q; } return c; };
        if (s.kind !== 'panel') { a = snapE(a, hu, (x) => valid(x, b, hu, hv) && clearFront(x, b, hu, hv)); b = snapE(b, hv, (x) => valid(a, x, hu, hv) && clearFront(a, x, hu, hv)); }
        if (!flat && Math.abs(n.dot(pd)) < 0.3) {
          const sg = -(av ? Math.sign(wv) : Math.sign(wu)); const at = (k: number) => av ? valid(a, b + sg * k, hu, hv) && clearFront(a, b + sg * k, hu, hv) : valid(a + sg * k, b, hu, hv) && clearFront(a + sg * k, b, hu, hv);
          if (!at(DROP)) { let k = 0; while (k < DROP && at(k + 0.025)) k += 0.025; 
            // only a real floor below counts, not the edge of a painted patch
            const hh = RIFT_H / 2, foot = C.copy(org).addScaledVector(u, av ? a : a + sg * k).addScaledVector(v, av ? b + sg * k : b).addScaledVector(n, 0.25).clone(), dn = (av ? v : u).clone().multiplyScalar(sg);
            if (this.solids.ray(foot, dn, hh + 0.12, (q) => q.kind === 'cube' || q.kind === 'grate' || q.kind === 'field' || q.kind === 'bridge', true, { t: 0, solid: null, n: new Vector3() }).solid) {
            if (av) b += sg * k; else a += sg * k; if (s.kind !== 'panel') { if (av) b = snapE(b, hv, (x) => valid(a, x, hu, hv)); else a = snapE(a, hu, (x) => valid(x, b, hu, hv)); } } }
        }
        return { pos: org.clone().addScaledVector(u, a).addScaledVector(v, b), normal: n, up, host: s.owner };
      }
    }
    return null;
  }
  private near2: Solid[] = [];
  private hitTmp: RayHit = { t: Infinity, solid: null, n: new Vector3() };

  /** far shots that miss a patch by less than the crosshair's width still count */
  private nearMiss(id: RiftId, t: number, o: Vector3, d: Vector3) {
    if (t < 16 && this.hitTmp.solid) return null; const x = new Vector3(1, 0, 0).applyQuaternion(this.player.view), y = new Vector3(0, 1, 0).applyQuaternion(this.player.view), q = new Vector3(), hit: RayHit = { t: Infinity, solid: null, n: new Vector3() };
    for (const r of [0.009, 0.018]) for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; q.copy(d).addScaledVector(x, r * Math.cos(a)).addScaledVector(y, r * Math.sin(a)).normalize(); this.aimRay(hit, q); if (hit.t < 16) continue; const f = this.fit(id, hit, o, q); if (f) return f; }
    return null;
  }
  /** would a shot open this rift, and if not, why */
  private aimFor(id: RiftId, h: RayHit, d: Vector3): Aim {
    const eye = this.player.eye; if (this.fit(id, h, eye, d) ?? this.nearMiss(id, h.t, eye, d)) return 'ok';
    const s = h.solid; if (!s) return h.t < 200 ? 'field' : 'wall'; if (s.kind === 'glass' || s.kind === 'field') return s.kind; if (!['grid', 'box', 'panel', 'mover'].includes(s.kind)) return 'wall';
    const m = this.matAt(s, eye.clone().addScaledVector(d, h.t), h.n.clone()); return RIFTABLE[m] ? 'room' : m === 'void' ? 'glass' : 'wall';
  }
  /** for the crosshair. Of two players each looks along their own barrel only: a miss costs seventeen rays */
  private updateAim() {
    const p = this.player; p.aim.a = p.aim.b = 'wall'; p.aimOk = false; if (this.gun === 'none') return; const h = this.aimRay(this.hitTmp), d = new Vector3(0, 0, -1).applyQuaternion(p.view);
    for (const id of ['a', 'b'] as RiftId[]) if (!this.coop || this.can(id)) { p.aim[id] = this.aimFor(id, h, d); if (p.aim[id] === 'ok' && this.can(id)) p.aimOk = true; }
  }
  shoot(id: RiftId) {
    if (this.coop && (this.gun === 'a' || this.gun === 'b')) id = this.gun; // one colour in the hand: either button
    if (!this.can(id) || this.def.fixedRifts?.[id]) return;
    const p = this.player, d = new Vector3(0, 0, -1).applyQuaternion(p.view), h = this.aimRay(this.hitTmp), to = p.eye.clone().addScaledVector(d, Math.min(h.t, 200));
    const f = this.fit(id, h, p.eye, d) ?? this.nearMiss(id, h.t, p.eye, d);
    this.emit({ t: 'shoot', rift: id, from: p.eye.clone(), to, ok: !!f, why: f ? 'ok' : this.aimFor(id, h, d) }); if (!f) return;
    const r = this.rifts[id]; this.evict(); if (r.open) this.emit({ t: 'riftClose', rift: id, pos: r.pos.clone() });
    r.open = true; r.pos.copy(f.pos); r.normal.copy(f.normal); r.up.copy(f.up); r.right.crossVectors(r.up, r.normal); r.bornAt = this.time;
    // two rifts lying flat: turn this one by half if falling through would turn the player's head round
    const o = this.rifts[other(id)]; if (o.open && !this.def.riftGravity && Math.abs(r.normal.y) > 0.9 && Math.abs(o.normal.y) > 0.9) { A.set(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)); mapDir(r, o, A, B); if (A.dot(B) < 0) { r.up.negate(); r.right.negate(); } }
    // a floor rift and a tilted plate: turn the floor rift so that whoever falls in looking ahead also flies out looking ahead
    if (o.open && !this.def.riftGravity) { const [f, q] = Math.abs(r.normal.y) > 0.9 ? [r, o] : [o, r], ny = q.normal.y; if (Math.abs(f.normal.y) > 0.9 && ny > 0.3 && ny < 0.9 && !this.def.fixedRifts?.[f.id]) { A.set(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)); if (f === o) A.copy(f.up); mapDir(f, q, A, B); if (B.x * q.normal.x + B.z * q.normal.z < 0) { f.up.negate(); f.right.negate(); if (f === o) this.coop?.bump(o.id); } } }
    this.host[id] = f.host; this.stats.rifts++; this.coop?.bump(id);
    this.emit({ t: 'riftOpen', rift: id, pos: r.pos.clone(), normal: r.normal.clone() }); this.recarve();
  }

  // ------------------------------------------------------------------ player
  private setHalf() { const d = this.player.down, r = PLAYER_R, h = this.h / 2; this.half.set(Math.abs(d.x) > 0.5 ? h : r, Math.abs(d.y) > 0.5 ? h : r, Math.abs(d.z) > 0.5 ? h : r); this.pCol?.setHalfExtents({ x: this.half.x - 0.02, y: this.half.y - 0.02, z: this.half.z - 0.02 }); }
  private eyeH() { return (this.h === PLAYER_H ? EYE : DUCK_EYE) - this.h / 2; }
  private baseView(out: Quaternion) { return out.copy(this.gq).multiply(q1.setFromAxisAngle(Y, this.player.yaw)).multiply(q2.setFromAxisAngle(X, this.player.pitch)); }
  private updateView() {
    const p = this.player; this.baseView(p.view); if (this.residT > 0) p.view.premultiply(this.resid); p.view.normalize();
    p.eye.copy(p.pos).add(this.eyeOff);
    // eye across a rift plane?
    this.crossEye(p.eye, p.view);
  }
  /** if the point sits inside an open rift's tunnel, carry it to the other side */
  private crossEye(e: Vector3, q: Quaternion) {
    if (!this.linked) return;
    for (const id of ['a', 'b'] as RiftId[]) { const r = this.rifts[id]; const l = local(r, e, D); if (l.z < 0 && l.z > -1.45 && Math.abs(l.x) < RIFT_W / 2 + 0.3 && Math.abs(l.y) < RIFT_H / 2 + 0.3) { const o = this.rifts[other(id)]; mapPoint(r, o, e.clone(), e); mapQuat(r, o, q, q); return; } }
  }
  camera(outPos: Vector3, outQuat: Quaternion) {
    const p = this.player, k = this.alpha;
    outPos.copy(p.prevPos).lerp(p.pos, k).add(A.copy(this.prevEyeOff).lerp(this.eyeOff, k));
    this.baseView(outQuat); if (this.residT > 0) outQuat.premultiply(this.resid);
    outQuat.normalize(); this.crossEye(outPos, outQuat);
  }
  /** adopt a new gravity direction, keeping the view (given as world orientation) continuous */
  private reframe(view: Quaternion, down: Vector3, level = false) {
    const p = this.player; p.down.copy(down); this.gq.copy(frameQuat(down)); const inv = this.gq.clone().invert();
    const f = new Vector3(0, 0, -1).applyQuaternion(view).applyQuaternion(inv);
    if (Math.abs(f.y) < 0.985) p.yaw = Math.atan2(-f.x, -f.z); else { const u = new Vector3(0, 1, 0).applyQuaternion(view).applyQuaternion(inv).multiplyScalar(-Math.sign(f.y)); p.yaw = Math.atan2(-u.x, -u.z); }
    p.pitch = clamp(Math.asin(clamp(f.y, -1, 1)), -MAXPITCH, MAXPITCH); if (level && Math.abs(p.pitch) > 0.8) p.pitch = 0.2 * Math.sign(p.pitch); // nobody should lie on the floor and take the ceiling for a wall
    this.resid.copy(view).multiply(this.baseView(new Quaternion()).invert()).normalize(); if (this.resid.w < 0) this.resid.set(-this.resid.x, -this.resid.y, -this.resid.z, -this.resid.w); this.residT = this.resid.w > 0.999999 ? 0 : 1;
    this.setHalf();
  }
  private setGravity(down: Vector3) {
    const view = this.baseView(new Quaternion()); if (this.residT > 0) view.premultiply(this.resid);
    this.reframe(view, down, !this.adrift); this.ground = null; this.player.onGround = false; this.launched = false;
    this.gather(1); depenetrate(this.near, this.player.pos, this.half, (s) => this.skipPlayer(s), 1); this.emit({ t: 'gravity', down: down.clone(), by: 'field' });
  }
  /** ending: Down is no longer held. Everything keeps the little motion it has */
  letGo() {
    const p = this.player; this.closeRifts(); if (p.holding) this.release(); this.adrift = 1; p.onGround = false; this.ground = null; p.vel.multiplyScalar(0.4).addScaledVector(p.down, -0.55);
    let k = 1; const rnd = () => { k = (k * 16807) % 2147483647; return k / 2147483647 - 0.5; };
    for (const e of this.ents) { if (e.type === 'cube' && e.alive) { e.body!.setLinvel(new Vector3(rnd(), rnd(), rnd()).multiplyScalar(0.5).addScaledVector(e.down, -0.5), true); e.body!.setAngvel({ x: rnd(), y: rnd(), z: rnd() }, true); } else if (e.type === 'bridge' || e.type === 'laser' || e.type === 'funnel') e.on = false; }
  }
  /** ending: whatever the player looks at becomes the floor. Returns false if there is nothing there */
  chooseDown(): boolean {
    if (this.adrift !== 1) return false; const p = this.player, h = this.aimRay(this.hitTmp), d = new Vector3(0, 0, -1).applyQuaternion(p.view); if (h.solid) d.copy(h.n).negate();
    const down = snapAxis(d, p.down).clone(); this.adrift = 2; if (down.dot(p.down) > 0.9) this.emit({ t: 'gravity', down }); else this.setGravity(down); for (const e of this.ents) if (e.type === 'cube') { e.down.copy(down); e.body?.wakeUp(); } return true;
  }
  private skipPlayer = (s: Solid) => s.kind === 'cube' && (this.player.holding === s.owner || (this.entities.get(s.owner!) as Ent).held || (this.entities.get(s.owner!) as Ent).stuckT > 0);
  private gather(r: number) { const p = this.player.pos, h = this.half; this.solids.near(p.x - h.x - r, p.y - h.y - r, p.z - h.z - r, p.x + h.x + r, p.y + h.y + r, p.z + h.z + r, this.near); }

  private setDuck(duck: boolean) {
    const nh = duck ? DUCK_H : PLAYER_H; if (nh === this.h) return; const p = this.player, up = A.copy(p.down).negate(), dh = (nh - this.h) / 2;
    const np = p.pos.clone().addScaledVector(up, dh);
    if (!duck) { const old = this.h; this.h = nh; this.setHalf(); if (boxBlocked(this.near, np, this.half, (s) => this.skipPlayer(s))) { this.h = old; this.setHalf(); return; } }
    this.h = nh; this.setHalf(); p.pos.copy(np); p.prevPos.addScaledVector(up, dh); this.eyeOff.addScaledVector(up, -dh); this.prevEyeOff.addScaledVector(up, -dh);
  }

  private movePlayer(inp: PlayerInput) {
    const p = this.player, up = new Vector3().copy(p.down).negate();
    this.gather(p.vel.length() * TICK + 0.8);
    if (this.adrift === 1) { // weightless: the keys push gently along the view
      const w = new Vector3(clamp(inp.right, -1, 1), 0, -clamp(inp.forward, -1, 1)).applyQuaternion(p.view).addScaledVector(up, inp.jump ? 1 : 0); if (w.lengthSq() > 1) w.normalize();
      p.vel.addScaledVector(w, 3.2 * TICK); const s = p.vel.length(); if (s > 0.6) p.vel.multiplyScalar(Math.max(0.6, s * Math.exp(-0.55 * TICK)) / s); p.onGround = false; this.ground = null; this.slideOnce(p.pos, p.vel, up); return;
    }
    // cubes overlapping the player are ignored until clear
    for (const s of this.near) if (s.kind === 'cube') { const c = this.entities.get(s.owner!) as Ent; const o = overlaps(s.base, p.pos.x, p.pos.y, p.pos.z, this.half.x, this.half.y, this.half.z, 0.01); if (o) c.stuckT = 0.05; }
    if (this.def.riftGravity && this.linked) {
      let duck = false;
      for (const id of ['a', 'b'] as RiftId[]) { const r = this.rifts[id]; if (Math.abs(r.normal.dot(up)) > 0.3 || Math.abs(r.up.dot(up)) > 0.5) continue; const l = local(r, p.pos, D); if (l.z < 1.3 && l.z > -1 && Math.abs(l.x) < 1.6 && Math.abs(l.y) < 1.5) duck = true; }
      this.setDuck(duck);
    } else if (this.h !== PLAYER_H) this.setDuck(false);
    depenetrate(this.near, p.pos, this.half, (s) => this.skipPlayer(s));

    // wish direction on the plane of gravity
    q1.setFromAxisAngle(Y, p.yaw); const fw = new Vector3(0, 0, -1).applyQuaternion(q1).applyQuaternion(this.gq), rt = new Vector3(1, 0, 0).applyQuaternion(q1).applyQuaternion(this.gq);
    const wish = fw.multiplyScalar(clamp(inp.forward, -1, 1)).addScaledVector(rt, clamp(inp.right, -1, 1)); const wl = wish.length(); if (wl > 1) wish.multiplyScalar(1 / wl);
    let vUp = p.vel.dot(up); const hv = p.vel.clone().addScaledVector(up, -vUp);

    // funnel
    p.inFunnel = false; const fu = this.funnelAt(p.pos);
    if (fu) {
      p.inFunnel = true; this.launched = this.dash = false; p.onGround = false; this.ground = null;
      const target = fu.flow.clone().multiplyScalar(4).addScaledVector(fu.radial, -2.2);
      const look = new Vector3(0, 0, -1).applyQuaternion(p.view).multiplyScalar(inp.forward).addScaledVector(rt, inp.right); look.addScaledVector(fu.flow, -look.dot(fu.flow)); target.addScaledVector(look, 3.2);
      p.vel.lerp(target, 1 - Math.exp(-9 * TICK));
      this.slide(p.pos, p.vel, up, false); this.passRift(); return;
    }

    if (inp.jump && !this.jumpPrev) this.jumpBuf = 0.12; this.jumpPrev = inp.jump; this.jumpBuf -= TICK; this.coyote -= TICK;
    if (p.onGround) {
      this.coyote = 0.1;
      const top = inp.sprint ? SPRINT : RUN, target = wish.multiplyScalar(top), diff = target.clone().sub(hv), sp = hv.length(), acc = sp > top * 1.15 ? 30 : wl > 0.01 ? 55 : 45, m = acc * TICK, L = diff.length();
      if (L <= m) hv.copy(target); else hv.addScaledVector(diff, m / L);
      this.pace = Math.max(RUN, this.pace - 30 * TICK); this.dash = (inp.sprint || this.dash) && hv.length() > this.pace;
    } else {
      const sp = hv.length(); if (this.dash && sp > this.pace) hv.multiplyScalar(Math.max(this.pace, sp - 30 * TICK) / sp); else { this.dash = false; this.pace = Math.max(RUN, sp); }
    }
    if (!p.onGround && wl > 0.01 && !this.launched) {
      const w = wish.clone().normalize(), sp = hv.length(), cur = hv.dot(w), cap = (sp < 6 ? RUN : 2) * Math.min(1, wl);
      let acc = 14; if (sp > 6.5 && cur < 0) acc = 3; else if (sp > 6.5) acc = 7;
      if (cur < cap) hv.addScaledVector(w, Math.min(acc * TICK, cap - cur));
    }
    if (this.jumpBuf > 0 && (p.onGround || this.coyote > 0) && vUp < 2) { vUp = JUMP_V + G * TICK / 2; p.onGround = false; this.ground = null; this.coyote = 0; this.jumpBuf = 0; this.emit({ t: 'jump' }); }
    const wasGround = p.onGround;
    if (!p.onGround) vUp -= G * TICK; else vUp = Math.min(0, vUp);
    p.vel.copy(hv).addScaledVector(up, vUp); if (p.vel.length() > VMAX) p.vel.setLength(VMAX);
    if (!wasGround) { this.fallSpeed = -vUp; this.assist(up); }

    const before = p.pos.clone();
    this.slide(p.pos, p.vel, up, wasGround);
    if (this.passRift()) return;
    // ground check
    const vn = p.vel.dot(up);
    if (vn < 0.5) {
      const reach = wasGround ? STEP : 0.03; traceBox(this.near, p.pos, A.copy(up).multiplyScalar(-reach), this.half, this.skipPlayer, t1);
      // a fast fall onto a spring is not a landing: the next tick bounces
      const spring = !wasGround && vn < -3 && t1.t < 1 && this.matAt(t1.solid!, B.copy(p.pos).addScaledVector(up, -this.h / 2 - reach * t1.t), t1.n) === 'spring';
      if (t1.t < 1 && !spring && t1.n.dot(up) > 0.72) {
        const drop = reach * t1.t; if (drop > 0.002) { p.pos.addScaledVector(up, -drop); if (drop > 0.05) this.eyeOff.addScaledVector(up, drop); }
        this.ground = t1.solid;
        if (!wasGround) { if (this.fallSpeed > 1.5) this.emit({ t: 'land', speed: this.fallSpeed }); this.launched = false; this.fallSpeed = 0; }
        p.onGround = true; p.vel.addScaledVector(up, -p.vel.dot(up));
      } else { p.onGround = false; this.ground = null; }
    } else { p.onGround = false; this.ground = null; }
    if (p.onGround) { this.stepAcc += p.pos.distanceTo(before); if (this.stepAcc > (this.dash ? 2.6 : 2.1)) { this.stepAcc = 0; this.emit({ t: 'step', mat: this.ground ? (this.ground.kind === 'bridge' ? 'bridge' : this.ground.kind === 'grate' ? 'grate' : this.ground.kind === 'glass' ? 'glass' : this.matAt(this.ground, A.copy(p.pos).addScaledVector(up, -this.h / 2), up)) : 'graphite' }); } }
  }
  /** steer a fast faller onto the axis of the rift below: a damped spring, weaker than air control so a held key still wins */
  private assist(up: Vector3, p: { pos: Vector3; vel: Vector3 } = this.player, strength = 1) {
    if (!this.linked) return;
    for (const id of ['a', 'b'] as RiftId[]) {
      const r = this.rifts[id]; if (r.normal.dot(up) < 0.5) continue; const vn = -p.vel.dot(r.normal); if (vn < 5) continue;
      const l = local(r, p.pos, D); if (l.z <= 0.05 || l.z > 90) continue; const t = l.z / vn, vr = p.vel.dot(r.right), vu = p.vel.dot(r.up);
      const near = l.z < 25 && Math.abs(l.x + vr * t) < 1.3 && Math.abs(l.y + vu * t) < 1.8, onAxis = vn > 12 && Math.abs(l.x) < 1.3 && Math.abs(l.y) < 1.8 && Math.abs(vr) < 3 && Math.abs(vu) < 3; if (!near && !onAxis) continue;
      const w = Math.max(5, Math.min(12, 3 / Math.max(t, 0.05))), am = (near ? 24 : 11) * strength, c = (x: number) => clamp(x, -am, am) * TICK;
      p.vel.addScaledVector(r.right, c(-w * w * l.x - 2 * w * vr)).addScaledVector(r.up, c(-w * w * l.y - 2 * w * vu)); return;
    }
  }
  /** move with sliding, step-up, spring bounces and cube pushing */
  private slide(pos: Vector3, vel: Vector3, up: Vector3, ground: boolean) {
    const start = pos.clone(), v0 = vel.clone(); const blocked = this.slideOnce(pos, vel, up);
    if (!blocked || !ground) return;
    // try the same move from one step higher
    const flat = pos.clone().sub(start); const p2 = start.clone(), v2 = v0.clone();
    traceBox(this.near, p2, A.copy(up).multiplyScalar(STEP), this.half, this.skipPlayer, t1); const rise = STEP * t1.t; p2.addScaledVector(up, rise);
    this.slideOnce(p2, v2, up, true); traceBox(this.near, p2, A.copy(up).multiplyScalar(-rise - 0.02), this.half, this.skipPlayer, t1);
    if (t1.t < 1 && t1.n.dot(up) < 0.72) return; p2.addScaledVector(up, -(rise + 0.02) * t1.t);
    const h = (q: Vector3) => { B.copy(q).sub(start); B.addScaledVector(up, -B.dot(up)); return B.length(); };
    if (h(p2) > h(pos) + 0.0005) { const dh = p2.clone().sub(pos).dot(up); pos.copy(p2); vel.copy(v2); if (Math.abs(dh) > 0.03) this.eyeOff.addScaledVector(up, -dh); }
    void flat;
  }
  private slideOnce(pos: Vector3, vel: Vector3, up: Vector3, quiet = false): boolean {
    let left = TICK, blocked = false; const planes: Vector3[] = [];
    for (let i = 0; i < 5 && left > 1e-6; i++) {
      const d = C.copy(vel).multiplyScalar(left); if (d.lengthSq() < 1e-14) break;
      traceBox(this.near, pos, d, this.half, this.skipPlayer, t2); pos.addScaledVector(d, t2.t);
      if (t2.t >= 1) break;
      left *= 1 - t2.t; const n = t2.n.clone(), s = t2.solid!, into = -vel.dot(n);
      if (into > 3 && !quiet) {
        const cp = pos.clone().addScaledVector(n, -(Math.abs(n.x) * this.half.x + Math.abs(n.y) * this.half.y + Math.abs(n.z) * this.half.z));
        if (this.matAt(s, cp, n) === 'spring') { vel.addScaledVector(n, 2 * into); this.launched = false; this.fallSpeed = 0; this.emit({ t: 'bounce', who: 'player', pos: cp, speed: into }); planes.length = 0; continue; }
      }
      if (n.dot(up) < 0.72) {
        blocked = true;
        if (s.kind === 'cube' && !quiet) { const c = this.entities.get(s.owner!) as Ent; if (into > 0.4 && !this.mine(c)) this.coop!.claim(c); const lv = c.body!.linvel(); B.set(lv.x, lv.y, lv.z); const cur = -B.dot(n), want = Math.min(2.2, into); if (cur < want) { c.aim = null; B.addScaledVector(n, -(want - cur)); c.body!.setLinvel(B, true); } }
        else if (s.kind === 'sentry' && into > 7 && !this.dash) this.topple(this.entities.get(s.owner!) as Ent);
      }
      planes.push(n);
      vel.addScaledVector(n, into > 0 ? into : 0);
      for (const q of planes) if (q !== n && vel.dot(q) < -1e-5) { const e = q.clone().cross(n); if (e.lengthSq() < 1e-6) { vel.set(0, 0, 0); break; } e.normalize(); vel.copy(e.multiplyScalar(vel.dot(e))); for (const k of planes) if (vel.dot(k) < -1e-4) { vel.set(0, 0, 0); break; } break; }
    }
    return blocked;
  }

  /** the player's velocity without what sprinting adds to it */
  private unhurried(out: Vector3): Vector3 {
    const p = this.player; out.copy(p.vel); if (!this.dash) return out; const v = out.dot(p.down); out.addScaledVector(p.down, -v); if (out.length() > this.pace) out.setLength(this.pace); return out.addScaledVector(p.down, v);
  }
  /** teleport the player if the centre went through an opening */
  private passRift(): boolean {
    if (!this.linked) return false; const p = this.player;
    for (const id of ['a', 'b'] as RiftId[]) {
      const r = this.rifts[id], l = local(r, p.pos, D); if (l.z > 0 || l.z < -HOLE - 0.4) continue;
      if (Math.abs(l.x) > RIFT_W / 2 || Math.abs(l.y) > RIFT_H / 2) continue;
      this.coop?.hopped(null); p.vel.copy(this.unhurried(C)); this.dash = false; const o = this.rifts[other(id)], speed = p.vel.length();
      // out of a tilted plate one flies looking ahead, wherever the floor rift was shot from: turn it by half at the last moment if need be
      if (!this.def.riftGravity && r.normal.y > 0.9 && o.normal.y > 0.3 && o.normal.y < 0.9 && !this.def.fixedRifts?.[id]) { mapDir(r, o, A.set(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)), B); if (B.x * o.normal.x + B.z * o.normal.z < 0) { r.up.negate(); r.right.negate(); this.coop?.bump(id); local(r, p.pos, D); } }
      const view = this.baseView(new Quaternion()); if (this.residT > 0) view.premultiply(this.resid); mapQuat(r, o, view, view);
      const oldDown = p.down.clone(), nd = this.def.riftGravity ? snapAxis(mapDir(r, o, p.down), p.down) : p.down.clone();
      mapPoint(r, o, p.pos.clone(), p.pos); mapPoint(r, o, p.prevPos.clone(), p.prevPos); mapDir(r, o, p.vel.clone(), p.vel); mapDir(r, o, this.eyeOff.clone(), this.eyeOff); mapDir(r, o, this.prevEyeOff.clone(), this.prevEyeOff);
      this.reframe(view, nd); this.ground = null; p.onGround = false; this.launched = false; this.lastPassTick = this.tickNo; this.fallSpeed = 0;
      // keep the hull inside the exit opening
      const ex = (a: Vector3) => Math.abs(a.x) * this.half.x + Math.abs(a.y) * this.half.y + Math.abs(a.z) * this.half.z;
      const q = local(o, p.pos, new Vector3()), mr = Math.max(0, RIFT_W / 2 - ex(o.right) - 0.01), mu = Math.max(0, RIFT_H / 2 - ex(o.up) - 0.01);
      const sr = clamp(q.x, -mr, mr) - q.x, su = clamp(q.y, -mu, mu) - q.y;
      if (sr || su) { const sh = o.right.clone().multiplyScalar(sr).addScaledVector(o.up, su); p.pos.add(sh); p.prevPos.add(sh); this.eyeOff.sub(sh); this.prevEyeOff.sub(sh); }
      const upN = -o.normal.dot(p.down); const vn = p.vel.dot(o.normal);
      if ((upN > 0.7 || nd.dot(oldDown) < 0.9) && vn < 5) p.vel.addScaledVector(o.normal, 5 - vn); else if (upN > 0.3 && vn < 3.5) p.vel.addScaledVector(o.normal, 3.5 - vn); else if (vn < 0.5) p.vel.addScaledVector(o.normal, 0.5 - vn);
      if (p.holding) { const c = this.entities.get(p.holding) as Ent; if (local(o, c.pos, new Vector3()).z < 0.2 || c.pos.distanceTo(p.pos) > 2.6) this.bringCube(c, o); }
      if (!this.def.riftGravity && speed > 6 && Math.abs(p.pitch) > 0.8) this.levelT = 0.7;
      this.emit({ t: 'riftPass', who: 'player', from: id, speed, pos: p.pos.clone() });
      if (nd.dot(oldDown) < 0.9) this.emit({ t: 'gravity', down: nd.clone() });
      return true;
    }
    return false;
  }

  /** a carried cube that got caught on the wrong side: put it into the opening next to the player */
  private bringCube(c: Ent, r: RiftState) {
    this.coop?.hopped(c);
    c.pos.copy(r.pos).addScaledVector(r.normal, 0.56); c.prevPos.copy(c.pos); c.quat.copy(this.gq); c.prevQuat.copy(c.quat);
    c.body!.setTranslation(c.pos, true); c.body!.setRotation(c.quat, true); c.body!.setLinvel(this.player.vel, true); c.body!.setAngvel({ x: 0, y: 0, z: 0 }, true); this.setCubeBrush(c); this.dropT = 0;
  }
  private funnelAt(pos: Vector3): { flow: Vector3; radial: Vector3 } | null {
    for (const e of this.ents) if (e.type === 'funnel' && e.on) for (const s of e.beams) {
      A.copy(pos).sub(s.from); const L = s.from.distanceTo(s.to), a = A.dot(s.dir); if (a < -0.4 || a > L + 0.4) continue;
      const rad = A.clone().addScaledVector(s.dir, -a); if (rad.lengthSq() > 1) continue; return { flow: s.dir.clone().multiplyScalar(e.value), radial: rad };
    }
    return null;
  }
  private ballistic(from: Vector3, to: Vector3, down: Vector3, apex: number): Vector3 {
    const up = down.clone().negate(), d = to.clone().sub(from), dh = d.dot(up), h1 = Math.max(0.1, apex + Math.max(0, dh)), vu = Math.sqrt(2 * G * h1), T = vu / G + Math.sqrt(2 * (h1 - dh) / G);
    return d.addScaledVector(up, -dh).divideScalar(T).addScaledVector(up, vu + G * TICK / 2);
  }
  private pads() {
    const p = this.player;
    for (const e of this.ents) {
      if (e.def.type !== 'pad') continue; const d = e.def, n = dirVec(d.dir);
      const inPad = (c: Vector3, ext: number) => { A.copy(c).sub(e.pos); const h = A.dot(n); A.addScaledVector(n, -h); return h < ext + 0.12 && h > -0.2 && Math.max(Math.abs(A.x), Math.abs(A.y), Math.abs(A.z)) < 0.9; };
      const ex = Math.abs(n.x) * this.half.x + Math.abs(n.y) * this.half.y + Math.abs(n.z) * this.half.z;
      if (!e.on) { if (p.onGround && inPad(p.pos, ex)) { if (e.lastImpact < 0 || this.time - e.lastImpact > 8) this.emit({ t: 'toast', text: 'No power yet.' }); e.lastImpact = this.time; } continue; }
      if (!p.dead && !this.launched && inPad(p.pos, ex)) { const tgt = v3(d.target).addScaledVector(p.down, -this.h / 2); p.vel.copy(this.ballistic(p.pos, tgt, p.down, d.apex)); p.onGround = this.dash = false; this.ground = null; this.launched = true; this.coyote = 0; e.lastImpact = this.time; this.emit({ t: 'launch', pad: e.id, who: 'player', pos: e.pos.clone() }); }
      for (const c of this.ents) if (c.type === 'cube' && c.alive && !c.held && this.mine(c) && this.time - c.lastImpact > 0.25 && inPad(c.pos, HC)) {
        const v = this.ballistic(c.pos, v3(d.target).addScaledVector(c.down, -HC), c.down, d.apex); c.body!.setLinvel(v, true); c.body!.setAngvel({ x: 0, y: 0, z: 0 }, true); c.vel.copy(v); c.lastImpact = this.time; e.lastImpact = this.time; this.emit({ t: 'launch', pad: e.id, who: c.id, pos: e.pos.clone() });
      }
    }
  }

  // ------------------------------------------------------------------ holding and using
  private findUse(): string | null {
    const p = this.player, f = A.set(0, 0, -1).applyQuaternion(p.view).clone(); let best: string | null = null, bs = 0.82;
    for (const e of this.ents) {
      if (!e.alive || (e.type !== 'cube' && e.type !== 'pedestal' && e.type !== 'sentry') || e.held && !this.mine(e)) continue;
      const c = e.pos.clone(); if (e.type === 'pedestal') c.addScaledVector(dirVec((e.def as DefOf<'pedestal'>).dir), 1.0); else if (e.type === 'sentry') c.y += 0.8;
      const reach = e.type === 'cube' ? 2.9 : 3.1; const opts: Vector3[] = [c]; if (this.linked) for (const id of ['a', 'b'] as RiftId[]) opts.push(this.mapPoint(id, c));
      for (let i = 0; i < opts.length; i++) {
        const d = opts[i].clone().sub(p.eye), L = d.length(); if (L > reach) continue; d.divideScalar(L); const s = d.dot(f) + (L < 1.2 ? 0.08 : 0); if (s <= bs) continue;
        const r = this.cast(p.eye, d, L, (q) => q.owner === e.id || q.kind === 'grate' && false || q.kind === 'bridge' && false, null, Y, 1);
        if (r.solid || (i === 0) === (r.hops.length > 0)) continue; bs = s; best = e.id;
      }
    }
    return best;
  }
  private use() {
    const p = this.player; if (p.holding) { this.release(); return; }
    const id = this.findUse(); if (!id) { this.emit({ t: 'useFail' }); return; }
    const e = this.entities.get(id) as Ent;
    if (e.type === 'pedestal') { this.coop?.tell(id); e.grace = 1; const hold = (e.def as DefOf<'pedestal'>).hold; if (hold) e.value = hold; if (e.on) this.emit({ t: 'signal', id, type: 'pedestal', on: true, pos: e.pos.clone() }); else this.setOn(e, true); }
    else if (e.type === 'sentry') this.topple(e);
    else { this.coop?.claim(e); p.holding = id; e.held = true; e.aim = null; this.dropT = 0; e.body!.collider(0).setCollisionGroups(groups(G_HELD, G_STATIC | G_CUBE)); this.emit({ t: 'grab', id }); }
  }
  /** slot 1 pressed it */
  pressed(e: Ent) { const hold = (e.def as DefOf<'pedestal'>).hold; if (hold) e.value = hold; this.setOn(e, true); }
  /** the other one has the cube now */
  letLoose() { const p = this.player; if (!p.holding) return; const e = this.entities.get(p.holding) as Ent; p.holding = null; e.held = false; e.body!.collider(0).setCollisionGroups(groups(G_CUBE, G_STATIC | G_CUBE | G_PLAYER | G_HELD)); this.emit({ t: 'drop', id: e.id }); }
  /** co-op: show the other one a place. Goes through rifts as the eye does. What the level says about boards and panes (`coop.echoes`) is settled here and said to the other one as it is, so both see the same */
  point() {
    const p = this.player, d = new Vector3(0, 0, -1).applyQuaternion(p.view), all = this.def.coop?.echoes ?? [], panes = all.filter((e) => e.pane), by = this.slot; let seen: [Echo, Vec3] | null = null;
    const fits = ({ from: { min, max } }: Echo, at: Vec3) => at.every((x, i) => x > min[i] - 0.001 && x < max[i] + 0.001), put = ({ from, to, dir }: Echo, at: Vec3, echo?: boolean) => this.emit({ t: 'mark', by, pos: v3(at.map((x, i) => to.min[i] + (to.max[i] - to.min[i]) * (x - from.min[i]) / (from.max[i] - from.min[i] || 1)) as Vec3), normal: dirVec(dir), echo });
    const h = this.cast(p.eye, d, 200, (s) => s.kind === 'glass' || s.kind === 'grate' || s.owner !== null && s.owner === p.holding, panes.length ? (o, to, dir) => {
      for (const e of panes) { if (seen) return; const n = dirVec(e.dir), k = dir.dot(n), s = v3(e.dir[0] === '+' ? e.from.max : e.from.min).sub(o).dot(n) / k; if (k > -1e-4 || s < 0 || s > o.distanceTo(to) + 0.01) continue; const at = o.clone().addScaledVector(dir, s).toArray(); if (fits(e, at)) seen = [e, at]; }
    } : null); if (seen) { put(...(seen as [Echo, Vec3])); return; } if (!h.solid) return;
    this.emit({ t: 'mark', by, pos: h.end.clone(), normal: h.n.clone() }); const at = h.end.toArray(), e = all.find((e) => !e.pane && fits(e, at)); if (e) put(e, at, true);
  }
  private release() {
    const p = this.player; if (!p.holding) return; const e = this.entities.get(p.holding) as Ent; p.holding = null; e.held = false; e.stuckT = 0.05;
    e.body!.collider(0).setCollisionGroups(groups(G_CUBE, G_STATIC | G_CUBE | G_PLAYER | G_HELD)); e.body!.setAngvel({ x: 0, y: 0, z: 0 }, true);
    const v = e.body!.linvel(); B.set(v.x, v.y, v.z).sub(p.vel); if (B.length() > 3) B.setLength(3); B.add(this.unhurried(new Vector3())); e.body!.setLinvel(B, true);
    e.down.copy(this.holdDown.lengthSq() ? this.holdDown : p.down); if ((e.def as CubeDef).kind === 'lens') this.keepAim(e, this.holdQuat); this.emit({ t: 'drop', id: e.id });
  }
  private carry() {
    const p = this.player; if (!p.holding) return; const e = this.entities.get(p.holding) as Ent; const up = B.copy(p.down).negate().clone();
    const f = new Vector3(0, 0, -1).applyQuaternion(q1.copy(this.gq).multiply(q2.setFromAxisAngle(Y, p.yaw)).multiply(q3.setFromAxisAngle(X, clamp(p.pitch, -0.75, 0.9))));
    const start = p.pos.clone().addScaledVector(up, this.eyeH()), goal = f.clone().multiplyScalar(1.55).addScaledVector(up, -0.28), L = goal.length(), dir = goal.clone().divideScalar(L);
    let yaw = p.yaw; if ((e.def as CubeDef).kind === 'lens') yaw = this.lensAssist(e, yaw);
    const q = this.holdQuat.copy(this.gq).multiply(q2.setFromAxisAngle(Y, yaw)); this.holdPos.copy(start).add(goal); this.holdDown.copy(p.down);
    if (this.linked) for (const id of ['a', 'b'] as RiftId[]) {
      const t = rayRift(this.rifts[id], start, dir, L + 0.05); if (t === Infinity) continue; const a = this.rifts[id], b = this.rifts[other(id)];
      mapPoint(a, b, this.holdPos.clone(), this.holdPos); mapQuat(a, b, q, q); if (this.def.riftGravity) this.holdDown.copy(snapAxis(mapDir(a, b, p.down), p.down));
      const n = local(b, this.holdPos, D).z; if (n < 0.45) this.holdPos.addScaledVector(b.normal, 0.45 - n); break;
    }
    const b = e.body!; const d = this.holdPos.clone().sub(e.pos), dist = d.length();
    if (dist > 2.4) {
      this.dropT += TICK;
      // left behind by a rift the player has just been through: straight into the hand
      if (this.dropT > 0.25 && (this.tickNo - this.lastPassTick) * TICK < 2.5) { this.coop?.hopped(e); e.pos.copy(p.pos); e.prevPos.copy(p.pos); b.setTranslation(p.pos, true); b.setLinvel(p.vel, true); this.setCubeBrush(e); this.dropT = 0; d.copy(this.holdPos).sub(e.pos); }
      else if (this.dropT > 0.7) { this.release(); this.emit({ t: 'toast', text: 'The cube stayed behind.' }); return; }
    } else this.dropT = 0;
    if (dist > 2.6 && this.linked) { // the cube is still on the other side of a rift we no longer look through
      for (const id of ['a', 'b'] as RiftId[]) if (this.mapPoint(id, e.pos).distanceTo(this.holdPos) < 3) { this.bringCube(e, this.rifts[other(id)]); d.copy(this.holdPos).sub(e.pos); break; }
    }
    const v = d.multiplyScalar(18); if (v.length() > 16) v.setLength(16); v.addScaledVector(p.vel, 0.6); b.setLinvel(v, true);
    const dq = q.clone().multiply(e.quat.clone().invert()); if (dq.w < 0) dq.set(-dq.x, -dq.y, -dq.z, -dq.w); const ang = 2 * Math.acos(clamp(dq.w, -1, 1)), sn = Math.sqrt(Math.max(1e-9, 1 - dq.w * dq.w));
    if (ang > 0.0005) { const k = ang * 16 / sn; b.setAngvel({ x: dq.x * k, y: dq.y * k, z: dq.z * k }, true); } else b.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }
  /** nudge a held lens onto nearby targets and the four main directions */
  private lensAssist(e: Ent, yaw: number): number {
    const inv = this.gq.clone().invert(); let best = 0.09, out = yaw;
    const tryYaw = (y: number, tol: number) => { let d = y - yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < Math.min(best, tol)) { best = Math.abs(d); out = yaw + d; } };
    for (const r of this.ents) if (r !== e && r.alive && (r.type === 'receiver' || r.type === 'relay' || (r.type === 'cube' && (r.def as CubeDef).kind === 'lens') || r.type === 'sentry')) {
      const pts = [r.pos.clone()]; if (this.linked) for (const id of ['a', 'b'] as RiftId[]) pts.push(this.mapPoint(id, r.pos));
      for (const q of pts) { const d = q.sub(e.pos).applyQuaternion(inv); const L = Math.hypot(d.x, d.z); if (L < 1.5 || Math.abs(d.y) > 1.2) continue; tryYaw(Math.atan2(-d.x, -d.z), 0.075); }
    }
    if (out === yaw) for (let i = 0; i < 4; i++) tryYaw(i * Math.PI / 2, 0.06);
    return out;
  }

  // ------------------------------------------------------------------ cubes
  /** remember the way a lens looks, exactly level: `held` = where the hand was turning it, if it was nearly there */
  private keepAim(e: Ent, held?: Quaternion) {
    const q = (held && held.angleTo(e.quat) < 0.12 ? held : e.quat).clone(), d = new Vector3(); let best = 0.97, to: Vector3 | null = null;
    for (const a of AXES) { d.copy(a).applyQuaternion(q); if (d.dot(e.down) > best) { best = d.dot(e.down); to = d.clone(); } }
    e.rest = null; e.aim = to && q.premultiply(q1.setFromUnitVectors(to, e.down)).normalize();
  }
  /** a lens that was put down keeps its way, and one that rests does not creep: a beam is aimed for good. Whatever moves it makes a cube of it again. v: its speed, already with this tick's gravity */
  private steady(e: Ent, v: Vector3, w: { x: number; y: number; z: number }) {
    const vn = v.dot(e.down), side = B.copy(v).addScaledVector(e.down, -vn).length(), spin = Math.hypot(w.x, w.y, w.z), calm = Math.abs(vn - G * TICK) < 0.05 && side < 0.05 && spin < 0.15;
    if (e.aim && (e.aim.angleTo(e.quat) > (e.rest ? 0.03 : 0.15) || spin > 0.8 || side > (e.rest ? 0.2 : 2) || vn > DROPPED)) e.aim = null;
    if (!e.aim) { if (!calm) return; this.keepAim(e); if (!e.aim) return; }
    // the solver lets a resting cube wander by some millimetres a second
    if (calm) { v.copy(e.down).multiplyScalar(vn); if (!e.rest) e.rest = e.pos.clone(); B.copy(e.rest).sub(e.pos); B.addScaledVector(e.down, -B.dot(e.down)); if (B.lengthSq() > 4e-4) { e.aim = null; return; } e.body!.setTranslation(B.add(e.pos), true); }
    if (e.aim.angleTo(e.quat) > 1e-5) e.body!.setRotation(q3.copy(e.quat).slerp(e.aim, 0.15), true); if (calm) e.body!.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }
  private preCubes() {
    for (const e of this.ents) {
      if (e.stuckT > 0) e.stuckT -= TICK; if (e.type !== 'cube' || !e.alive) continue; if (!this.mine(e)) { this.coop!.follow(e); continue; } const b = e.body!;
      if (e.held || this.adrift === 1) continue;
      const lv = b.linvel(); const v = A.set(lv.x, lv.y, lv.z).clone(); const f = this.funnelAt(e.pos);
      if (f) { v.lerp(f.flow.clone().multiplyScalar(4).addScaledVector(f.radial, -2.5), 1 - Math.exp(-9 * TICK)); const w = b.angvel(); b.setAngvel({ x: w.x * 0.98, y: w.y * 0.98, z: w.z * 0.98 }, true); }
      else { v.addScaledVector(e.down, G * TICK); this.assist(B.copy(e.down).negate().clone(), { pos: e.pos, vel: v }, 0.4); this.seat(e, v); if ((e.def as CubeDef).kind === 'lens') this.steady(e, v, b.angvel()); }
      if (v.length() > VMAX) v.setLength(VMAX);
      // springs
      if (v.length() > 3) {
        const m = v.length() * TICK + 0.7; this.solids.near(e.pos.x - m, e.pos.y - m, e.pos.z - m, e.pos.x + m, e.pos.y + m, e.pos.z + m, this.near2); D.set(HC, HC, HC);
        traceBox(this.near2, e.pos, C.copy(v).multiplyScalar(TICK * 1.6), D, (s) => s.kind === 'cube', t1);
        if (t1.t < 1) { const into = -v.dot(t1.n), cp = e.pos.clone().addScaledVector(t1.n, -HC); if (into > 3 && this.matAt(t1.solid!, cp, t1.n) === 'spring') { v.addScaledVector(t1.n, 2 * into); this.emit({ t: 'bounce', who: e.id, pos: cp, speed: into }); } }
      }
      b.setLinvel(v, true); e.vel.copy(v);
      // settle level when nearly flat and slow
      const w = b.angvel(); if (v.lengthSq() < 0.09 && w.x * w.x + w.y * w.y + w.z * w.z < 0.5) {
        let bx: Vector3 | null = null, bd = 0.97; for (const a of AXES) { const q = B.copy(a).applyQuaternion(e.quat).dot(e.down); if (q > bd) { bd = q; bx = a; } }
        if (bx && bd < 0.99999 && !e.aim) { const cur = B.copy(bx).applyQuaternion(e.quat); q1.setFromUnitVectors(cur, e.down); q2.identity().slerp(q1, 0.15); q3.copy(e.quat).premultiply(q2).normalize(); b.setRotation(q3, true); }
      }
    }
  }
  /** a cube that comes down slowly beside a plate slides onto its middle */
  private seat(e: Ent, v: Vector3) {
    for (const s of this.ents) {
      if (s.type !== 'button' || (s.def as DefOf<'button'>).accepts === 'player') continue; const n = dirVec((s.def as DefOf<'button'>).dir); if (e.down.dot(n) > -0.5) continue;
      const r = B.copy(e.pos).sub(s.pos), h = r.dot(n); if (h < 0 || h > 1.7) continue; r.addScaledVector(n, -h); const L = r.length(); if (L > 1.4 || L < 0.04) continue;
      const vn = v.dot(n), t = C.copy(v).addScaledVector(n, -vn); if (t.length() > 2.5) continue; v.copy(t.lerp(r.multiplyScalar(-4), 1 - Math.exp(-9 * TICK))).addScaledVector(n, vn); return;
    }
  }
  private postCubes() {
    for (const e of this.ents) {
      if (e.type !== 'cube' || !e.alive) continue; const b = e.body!, tr = b.translation(), ro = b.rotation(), lv = b.linvel(); e.pos.set(tr.x, tr.y, tr.z); e.quat.set(ro.x, ro.y, ro.z, ro.w);
      if (!this.mine(e)) { if (!e.held && (e.def as CubeDef).kind === 'weighted') e.on = false; this.setCubeBrush(e); continue; }
      const nv = new Vector3(lv.x, lv.y, lv.z);
      if (!e.held) { const dv = B.copy(nv).sub(e.vel).length(); if (dv > 1.2 && this.time - e.lastImpact > 0.12) { e.lastImpact = this.time; this.emit({ t: 'impact', id: e.id, speed: dv, pos: e.pos.clone() }); for (const s of this.ents) if (s.type === 'sentry' && s.alive && s.pos.distanceTo(e.pos) < 1.35) this.topple(s); } }
      e.vel.copy(nv);
      if (this.linked) for (const id of ['a', 'b'] as RiftId[]) {
        const r = this.rifts[id], l = local(r, e.pos, D); if (l.z > 0 || l.z < -HOLE - 0.4 || Math.abs(l.x) > RIFT_W / 2 || Math.abs(l.y) > RIFT_H / 2) continue;
        this.coop?.hopped(e); const o = this.rifts[other(id)], speed = e.vel.length(); mapPoint(r, o, e.pos.clone(), e.pos); mapPoint(r, o, e.prevPos.clone(), e.prevPos); mapQuat(r, o, e.quat, e.quat); mapQuat(r, o, e.prevQuat, e.prevQuat); mapDir(r, o, e.vel.clone(), e.vel);
        const w = b.angvel(), wv = mapDir(r, o, new Vector3(w.x, w.y, w.z)); if (this.def.riftGravity && !e.held) e.down.copy(snapAxis(mapDir(r, o, e.down), e.down));
        const q = local(o, e.pos, new Vector3()), m = RIFT_W / 2 - 0.5, mu = RIFT_H / 2 - 0.5; const sh = o.right.clone().multiplyScalar(clamp(q.x, -m, m) - q.x).addScaledVector(o.up, clamp(q.y, -mu, mu) - q.y); e.pos.add(sh); e.prevPos.add(sh);
        // a falling cube scrapes the rim and picks up a sideways drift nobody asked for: most of it stays behind
        if (e.vel.dot(o.normal) > 4 && !e.held) { const n = e.vel.dot(o.normal); e.vel.addScaledVector(o.normal, -n).multiplyScalar(0.35).addScaledVector(o.normal, n); }
        const vn = e.vel.dot(o.normal), need = -o.normal.dot(e.down) > 0.7 ? 5 : 1; if (vn < need) e.vel.addScaledVector(o.normal, need - vn);
        b.setTranslation(e.pos, true); b.setRotation(e.quat, true); b.setLinvel(e.vel, true); b.setAngvel(wv, true); this.emit({ t: 'riftPass', who: e.id, from: id, speed, pos: e.pos.clone() }); break;
      }
      if (!e.held && (e.def as CubeDef).kind === 'weighted') e.on = false;
      this.setCubeBrush(e); if (this.outside(e.pos)) this.killCube(e);
    }
  }
  private outside(p: Vector3) { const s = this.def.size, m = 25; return p.x < -m || p.y < -m || p.z < -m || p.x > s[0] + m || p.y > s[1] + m || p.z > s[2] + m || !Number.isFinite(p.x + p.y + p.z); }

  // ------------------------------------------------------------------ danger
  topple(e: Ent) { if (!e.alive) return; this.coop?.tell(e.id); e.alive = false; e.solid!.enabled = false; this.setOn(e, false); this.emit({ t: 'topple', id: e.id, pos: e.pos.clone() }); }
  private sentry(e: Ent) {
    const p = this.player, yaw = (e.def as DefOf<'sentry'>).yaw * Math.PI / 180, head = new Vector3(e.pos.x, e.pos.y + 1.15, e.pos.z), fwd = new Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)); let seen: Vector3 | null = null, via: Vector3 | undefined;
    if (!p.dead && this.tickNo % 2 === 0 || e.s === 1) {
      const pts = [p.pos.clone()]; if (this.linked) for (const id of ['a', 'b'] as RiftId[]) pts.push(this.mapPoint(id, p.pos));
      for (let i = 0; i < pts.length && !p.dead; i++) { const d = pts[i].clone().sub(head), L = d.length(); if (L > 28) continue; d.divideScalar(L); if (d.dot(fwd) < 0.643) continue; const r = this.cast(head, d, L - 0.2, (s) => s.kind === 'glass' || s.kind === 'grate' || s.owner === e.id, null, Y, 1); if (!r.solid && (i === 0) === (r.hops.length === 0)) { seen = head.clone().addScaledVector(d, Math.min(L, 28)); if (i) via = this.mapPoint(i === 1 ? 'b' : 'a', head); break; } }
      if (this.tickNo % 2 === 0) e.s = seen ? 1 : 0;
    }
    if (e.s === 1) { e.value = Math.min(1, e.value + TICK / 0.35); if (e.value >= 1) { this.hurt(TICK / 0.75, e.id); e.timer -= TICK; if (e.timer <= 0) { e.timer = 0.09; this.emit({ t: 'shot', sentry: e.id, from: head, to: seen ?? p.pos.clone(), via }); } } }
    else e.value = Math.max(0, e.value - TICK / 0.8);
  }
  private hurt(a: number, by: string) { const p = this.player; if (p.dead) return; if (this.hurtT <= 0.75) this.emit({ t: 'hurt', by }); this.hurtT = 1; p.health -= a; if (p.health <= 0) this.kill(by); }
  kill(by: string) { const p = this.player; if (p.dead || this.complete) return; p.dead = true; p.health = 0; this.deadT = 1.1; this.coop?.hopped(null); this.stats.deaths++; this.release(); this.emit({ t: 'death', by }); }
  /** turn the player's head towards a point by the fraction k of the way; `aside` looks past it to the left */
  lookTowards(q: Vector3, k: number, aside = 0) {
    const p = this.player, d = q.clone().sub(p.eye).applyQuaternion(this.gq.clone().invert()), yaw = Math.atan2(-d.x, -d.z) + aside, pitch = clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)), -MAXPITCH, MAXPITCH);
    let a = yaw - p.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); p.yaw += a * k; p.pitch += (pitch - p.pitch) * k;
  }
  /** is the player looking out of a window, or into the open? */
  looksOut(): boolean {
    const p = this.player, d = new Vector3(0, 0, -1).applyQuaternion(p.view), h: RayHit = { t: Infinity, solid: null, n: new Vector3() };
    this.solids.ray(p.eye, d, 500, (s) => s.kind === 'glass' || s.kind === 'grate' || s.kind === 'field' || s.kind === 'cube', true, h);
    return h.solid ? this.matAt(h.solid, p.eye.clone().addScaledVector(d, h.t), h.n) === 'void' : !!this.def.openWorld;
  }
  /** in the finished chamber's lift: turn round to its door */
  faceDoor(k: number) {
    const e = this.ents.find((x) => x.def.type === 'exit' && x.on); if (!e || e.def.type !== 'exit') return; const p = this.player;
    this.lookTowards(p.eye.clone().addScaledVector(dirVec(e.def.dir), 5), k); this.updateView(); this.prevView.copy(p.view);
  }
  /** where this player comes back to after a fall; set it to go on from there in a world that has just been built */
  get home(): { pos: [number, number, number]; yaw: number } { return { pos: this.spawn.pos.toArray(), yaw: this.spawn.yaw }; }
  set home(h) { this.spawn = { pos: v3(h.pos), yaw: h.yaw }; this.respawn(); this.updateView(); this.coop?.hopped(null); }
  /** put the player somewhere, standing under the usual Down (ending) */
  place(pos: Vector3, yaw: number) { const keep = this.spawn; this.spawn = { pos: pos.clone(), yaw }; this.respawn(); this.spawn = keep; this.updateView(); }
  private respawn() {
    this.coop?.hopped(null); const p = this.player; p.dead = false; p.health = 1; this.h = PLAYER_H; p.pos.copy(this.spawn.pos).y += PLAYER_H / 2 + 0.01; p.prevPos.copy(p.pos); p.vel.set(0, 0, 0); p.down.set(0, -1, 0); this.gq.identity(); this.residT = 0; this.resid.identity();
    p.yaw = this.spawn.yaw * Math.PI / 180; p.pitch = (this.spawn.pitch ?? 0) * Math.PI / 180; this.eyeOff.set(0, EYE - PLAYER_H / 2, 0); this.prevEyeOff.copy(this.eyeOff); this.setHalf(); this.launched = false; this.ground = null; p.onGround = false; this.pBody.setTranslation(p.pos, true); this.emit({ t: 'respawn' });
  }
  private lasers() {
    const p = this.player; if (p.dead) return; const up = p.down, a = A.copy(p.pos).addScaledVector(up, this.h / 2 - 0.2).clone(), b = B.copy(p.pos).addScaledVector(up, -this.h / 2 + 0.2).clone();
    for (const e of this.ents) if (e.beams.length && (e.type === 'laser' || e.type === 'cube')) for (const s of e.beams) if (segSeg(a, b, s.from, s.to) < 0.3) { this.hurt(TICK / 0.7, e.id); return; }
  }

  // ------------------------------------------------------------------ tick
  /** turn the head. Also called between two ticks: on a fast screen there are pictures without one, and the view must turn in every picture */
  look(dyaw: number, dpitch: number) { const p = this.player; this.levelT = 0; if (!p.dead) { p.yaw += dyaw; p.pitch = clamp(p.pitch + dpitch, -MAXPITCH, MAXPITCH); } }
  step(inp: PlayerInput) {
    const p = this.player; this.tickNo++; this.time += TICK; if (!this.complete) this.stats.time += TICK;
    p.prevPos.copy(p.pos); this.prevEyeOff.copy(this.eyeOff); this.prevView.copy(p.view);
    for (const e of this.ents) { e.prevPos.copy(e.pos); e.prevQuat.copy(e.quat); if ((e.type === 'receiver' || e.type === 'relay')) { e.timer -= TICK; this.setOn(e, this.leads ? e.timer > 0 : e.led); } }
    this.coop?.tick(); if (this.coop && this.complete) inp = this.stepIn(inp);
    if (inp.dyaw || inp.dpitch) this.look(inp.dyaw, inp.dpitch);
    if (this.levelT > 0) { if (p.onGround) this.levelT = 0; else { this.levelT -= TICK; p.pitch *= Math.exp(-6 * TICK); } }
    if (!this.adrift) this.logic();
    if (p.dead) { this.deadT -= TICK; if (this.deadT <= 0) this.respawn(); }
    else {
      this.movePlayer(inp); this.pads(); this.lasers();
      if (this.hurtT > 0) this.hurtT -= TICK; else p.health = Math.min(1, p.health + TICK * 0.6);
      if (this.outside(p.pos)) this.kill('void');
    }
    // eye spring
    const up = A.copy(p.down).multiplyScalar(-this.eyeH()); this.eyeOff.lerp(up, 1 - Math.exp(-11 * TICK)); if (this.eyeOff.distanceToSquared(up) < 1e-8) this.eyeOff.copy(up);
    if (this.residT > 0) { this.resid.slerp(q1.identity(), 1 - Math.exp(-(this.def.riftGravity ? 7.5 : 11) * TICK)); if (this.resid.w > 0.9999995) { this.resid.identity(); this.residT = 0; } }
    this.updateView();
    if (!p.dead) {
      if (inp.fireA && !this.fa) this.shoot('a'); if (inp.fireB && !this.fb) this.shoot('b'); if (inp.mark) this.point(); if (inp.closeRifts) this.closeRifts();
      if (inp.use && !this.usePrev) this.use();
    }
    this.fa = inp.fireA; this.fb = inp.fireB; this.usePrev = inp.use;
    this.carry(); this.preCubes();
    this.pBody.setNextKinematicTranslation(p.pos); if (this.lastPassTick === this.tickNo) this.pBody.setTranslation(p.pos, true); this.pCol.setEnabled(!p.dead);
    this.phys.step(); this.postCubes();
    if (this.tickNo % 2 === 0) this.updateBeams();
    if (this.tickNo % 6 === 0) { p.useTarget = p.holding || p.dead ? null : this.findUse(); this.updateAim(); }
  }
  private fa = false; private fb = false;
  drain(): SimEvent[] { const e = this.events; this.events = []; return e; }
  dispose() { this.phys.free(); }
}

/** a lens that comes down faster than this was dropped, not put down: 1.3 m, from the hands of somebody who looks ahead it is 0.9 */
const DROPPED = 6.5;
const HOLE = 1.2, q1 = new Quaternion(), q2 = new Quaternion(), q3 = new Quaternion();
const AXES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((a) => v3(a));
const OFFSETS: [number, number][] = []; for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) OFFSETS.push([i / 10, j / 10]); OFFSETS.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
const inBox = (b: Box, p: Vector3, g: number) => p.x > b.min[0] - g && p.x < b.max[0] + g && p.y > b.min[1] - g && p.y < b.max[1] + g && p.z > b.min[2] - g && p.z < b.max[2] + g;
function distSeg(p: Vector3, a: Vector3, b: Vector3) { const d = b.clone().sub(a), L = d.lengthSq(), t = L ? clamp(p.clone().sub(a).dot(d) / L, 0, 1) : 0; return a.clone().addScaledVector(d, t).distanceTo(p); }
function segSeg(p1: Vector3, q1: Vector3, p2: Vector3, q2: Vector3) {
  const d1 = q1.clone().sub(p1), d2 = q2.clone().sub(p2), r = p1.clone().sub(p2), a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r); if (e < 1e-9) return distSeg(p2, p1, q1);
  const c = d1.dot(r), b = d1.dot(d2), den = a * e - b * b; let s = den > 1e-9 ? clamp((b * f - c * e) / den, 0, 1) : 0, t = (b * s + f) / e; if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
  return p1.clone().addScaledVector(d1, s).distanceTo(p2.clone().addScaledVector(d2, t));
}
function rayBox(o: Vector3, d: Vector3, b: Box) { let a = 0, z = Infinity; for (const [k, i] of [['x', 0], ['y', 1], ['z', 2]] as const) { const q = d[k]; if (Math.abs(q) < 1e-9) { if (o[k] < b.min[i] || o[k] > b.max[i]) return Infinity; continue; } let l = (b.min[i] - o[k]) / q, h = (b.max[i] - o[k]) / q; if (l > h) [l, h] = [h, l]; a = Math.max(a, l); z = Math.min(z, h); } return a <= z ? a : Infinity; }
