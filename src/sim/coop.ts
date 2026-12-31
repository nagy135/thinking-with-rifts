// Two worlds that play the same chamber (docs/COOP.md). Each simulates its own player; this file says what the other one must know, and applies what the other one says.
// No transport here: `send()` gives a frame now and then, `receive()` takes one. scripts/test-coop.ts joins two worlds by a slow line, src/net by the relay.
import RAPIER from '@dimforge/rapier3d-compat';
import { Quaternion, Vector3 } from 'three';
import type { Frame } from '../net/protocol';
import type { Gun, RiftId, Slot, Vec3 } from '../level/types';
import { PLAYER_H, PLAYER_R, TICK, type MateState, type SimEvent } from './state';
import type { Ent, World } from './world';

const RATE = 1 / 30, HISTORY = 24, r3 = (x: number) => Math.round(x * 1000) / 1000, r4 = (x: number) => Math.round(x * 10000) / 10000, vv = (v: Vector3): Vec3 => [r3(v.x), r3(v.y), r3(v.z)], v3 = (a: ArrayLike<number>) => new Vector3(a[0], a[1], a[2]);
const AXES = [[0, -1, 0], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]].map(v3), axis = (d: Vector3) => AXES.reduce((b, a, i) => a.dot(d) > AXES[b].dot(d) ? i : b, 0);
const fine = (...a: unknown[]) => a.every((x) => typeof x === 'number' && Number.isFinite(x)), lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** what slot 0 alone decides: slot 1 only shows it */
const SENSORS = new Set(['button', 'pedestal', 'receiver', 'relay', 'latch', 'trigger', 'checkpoint', 'dropper', 'sentry']);
/** the player's own deeds the other one should see and hear at the player's place; and things that happen to cubes */
const DEEDS = new Set(['shoot', 'jump', 'land', 'step', 'grab', 'drop', 'launch', 'bounce', 'riftPass', 'gravity', 'death', 'respawn']), CUBES = new Set(['impact', 'launch', 'bounce', 'riftPass']);

interface Pose { t: number; pos: Vector3; vel: Vector3; q: Quaternion; hops: number; on?: string; down: number; yaw: number; pitch: number; flags: number; h: number; hold: string | null }
interface Track { poses: Pose[]; seq: number; hops: number; sent: string; seenHops: number }

export class Coop {
  readonly mate: MateState; private track: Track = { poses: [], seq: 0, hops: 0, sent: '', seenHops: -1 }; private cubes: { e: Ent; k: Track }[] = []; private sensors: Ent[] = []; private movers: Ent[] = [];
  /** rifts: running number and who said it. The higher number wins, then the higher slot */
  readonly rift: Record<RiftId, { seq: number; by: Slot; told: number }> = { a: { seq: 0, by: 0, told: -1 }, b: { seq: 0, by: 0, told: -1 } };
  private outE: unknown[] = []; private used: string[] = []; private due: { t: number; e: SimEvent }[] = []; private last = -1; private lastAll = -1; private urgent = true; private lastSig = ''; private sigAt = -1;
  /** how far behind the other one's clock is shown, seconds; and the latest offsets of incoming frames */
  private lag = NaN; private offs: number[] = []; private hops = 0; private heard = -1;
  /** the end has been told: afterwards the clock stands still, so it must not wait for the next frame */
  private over = false;
  /** what the other one has counted in the world it plays now, and in those it played before its page was loaded again */
  private theirs = [0, 0]; private past = [0, 0];
  /** slot 0, once the chamber is finished: the one result, see `sum` */
  private result: number[] | null = null;

  constructor(private w: World, readonly slot: Slot) {
    this.over = slot === 1; w.stats.hints = [0, 0];
    const s = w.def.coop!.spawns[1 - slot], pos = v3(s.pos); pos.y += PLAYER_H / 2 + 0.01; const view = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), s.yaw * Math.PI / 180);
    this.mate = { slot: (1 - slot) as Slot, here: false, h: PLAYER_H, pos, prevPos: pos.clone(), vel: new Vector3(), down: new Vector3(0, -1, 0), yaw: s.yaw * Math.PI / 180, pitch: 0, view, eye: pos.clone(), onGround: true, health: 1, dead: false, holding: null, useTarget: null, inFunnel: false, aimOk: false, aim: { a: 'wall', b: 'wall' } };
  }
  /** once, when the world has made its entities */
  adopt(ents: Ent[]) { for (const e of ents) { if (e.type === 'cube') { this.cubes.push({ e, k: { poses: [], seq: 0, hops: 0, sent: '', seenHops: -1 } }); if (this.slot === 1) this.bind(e, 0); } else if (e.type === 'mover') this.movers.push(e); else if (SENSORS.has(e.type)) this.sensors.push(e); } }

  // ---------------------------------------------------------------- cubes: whoever touched one last answers for it
  mine(e: Ent) { return e.own === this.slot; }
  private bind(e: Ent, own: Slot) { e.own = own; e.body!.setBodyType(own === this.slot ? RAPIER.RigidBodyType.Dynamic : RAPIER.RigidBodyType.KinematicPositionBased, true); }
  claim(e: Ent) {
    const c = this.cubes.find((x) => x.e === e)!; if (!this.mine(e)) { this.bind(e, this.slot); c.k.poses.length = 0; e.held = false; e.aim = null; e.body!.setLinvel(e.vel, true); }
    c.k.seq++; c.k.sent = ''; this.urgent = true;
  }
  hopped(e: Ent | null) { if (e) { const c = this.cubes.find((x) => x.e === e); if (c) { c.k.hops++; c.k.sent = ''; } } else this.hops++; this.urgent = true; }
  /** a cube somebody else moves: to where they say it is */
  follow(e: Ent) {
    const k = this.cubes.find((x) => x.e === e)!.k, p = this.at(k); if (!p) return; const b = e.body!; e.vel.copy(p.vel); e.down.copy(AXES[p.down] ?? AXES[0]);
    if (p.jump) { b.setTranslation(p.pos, true); b.setRotation(p.q, true); e.prevPos.copy(p.pos); e.prevQuat.copy(p.q); } b.setNextKinematicTranslation(p.pos); b.setNextKinematicRotation(p.q);
  }

  // ---------------------------------------------------------------- rifts
  /** Both shot at the same spot within the time a word takes, and each world let its own player. Slot 0's rift stays, slot 1's closes. Whoever sees it says so with the next number, like any other
   *  closing: said by both it is the same word twice, and slot 1's next shot, fired before it heard, has the same number and wins the tie. So both worlds end with the same rifts at any lag */
  private clash() { const { a, b } = this.rift, w = this.w; if (!w.linked || a.by === b.by || !w.crowded) return null; const id: RiftId = a.by === 1 ? 'a' : 'b'; w.closeRift(id); return id; }
  bump(id: RiftId) { const r = this.rift[id]; r.seq++; r.by = this.slot; r.told = -1; this.urgent = true; }

  // ---------------------------------------------------------------- the other player
  /** where a track is now, `lag` behind the sender */
  private at(k: Track): (Pose & { jump: boolean }) | null {
    const P = k.poses; if (!P.length) return null; const t = this.w.time - (Number.isNaN(this.lag) ? 0.1 : this.lag); let i = P.length - 1; while (i > 0 && P[i].t > t) i--;
    const a = P[i], b = P[i + 1], base = (p: Pose, out: Vector3) => { out.copy(p.pos); if (p.on) { const m = this.w.entities.get(p.on); if (m) out.add(m.pos); } return out; }, pos = base(a, new Vector3()), q = a.q.clone(); let from = a;
    if (!b) { const d = Math.min(0.12, Math.max(0, t - a.t)); if (!(a.flags & 1)) pos.addScaledVector(a.vel, d); else if (!a.on) pos.addScaledVector(a.vel, d * 0.7); }
    else {
      const u = Math.min(1, Math.max(0, (t - a.t) / Math.max(1e-6, b.t - a.t)));
      if (a.hops === b.hops) { pos.lerp(base(b, new Vector3()), u); q.slerp(b.q, u); if (u > 0.5) from = b; }
      else if (u < 0.5) pos.addScaledVector(a.vel, Math.min(0.1, t - a.t)); else { from = b; base(b, pos).addScaledVector(b.vel, -Math.min(0.1, b.t - t)); q.copy(b.q); }
    }
    const jump = k.seenHops !== from.hops; k.seenHops = from.hops; return { ...from, pos, q, jump };
  }
  /** newest word about where the other one stands, for plates and doors: not smoothed, not delayed */
  private raw = new Vector3(); private half = new Vector3();
  hull(): { pos: Vector3; half: Vector3; down: Vector3; h: number } | null {
    const P = this.track.poses, p = P[P.length - 1]; if (!p || !this.mate.here || p.flags & 2) return null; this.raw.copy(p.pos); if (p.on) { const m = this.w.entities.get(p.on); if (m) this.raw.add(m.pos); }
    const d = AXES[p.down] ?? AXES[0], k = (a: number) => Math.abs(a) > 0.5 ? p.h / 2 : PLAYER_R; this.half.set(k(d.x), k(d.y), k(d.z)); return { pos: this.raw, half: this.half, down: d, h: p.h };
  }
  /** every tick, before the world's own logic */
  tick() {
    const w = this.w, m = this.mate, p = this.at(this.track); m.prevPos.copy(m.pos);
    if (p) {
      const sudden = p.jump || m.pos.distanceToSquared(p.pos) > 9; m.pos.copy(p.pos); if (sudden) m.prevPos.copy(m.pos); m.vel.copy(p.vel); m.down.copy(AXES[p.down] ?? AXES[0]); m.yaw = p.yaw; m.pitch = p.pitch; m.view.copy(p.q); m.onGround = !!(p.flags & 1); m.dead = !!(p.flags & 2); m.inFunnel = !!(p.flags & 4); m.away = !!(p.flags & 8); m.h = p.h; m.holding = p.hold;
      m.eye.copy(m.pos).addScaledVector(m.down, -(m.h === PLAYER_H ? 1.6 : 1.15) + m.h / 2);
    }
    const now = w.time - (Number.isNaN(this.lag) ? 0 : this.lag); while (this.due.length && this.due[0].t <= now) { const d = this.due.shift()!; w.emit({ t: 'mate', e: d.e, pos: m.pos.clone() }); }
  }

  // ---------------------------------------------------------------- out
  /** the world tells everything that happens here; some of it is for the other one */
  heardHere(e: SimEvent) {
    if (e.t === 'mark') { if (e.by === this.slot) { this.outE.push(pack(e)); this.urgent = true; } return; }
    const who = 'who' in e ? e.who : e.t === 'impact' ? e.id : 'player'; if (e.t === 'gravity' && e.by === undefined) return;
    if (who === 'player' ? DEEDS.has(e.t) : CUBES.has(e.t) && this.mine(this.w.entities.get(who) as Ent)) { if (this.outE.length < 24) this.outE.push(pack(e)); if (e.t === 'shoot' || e.t === 'grab') this.urgent = true; }
  }
  /** slot 1 pressed or toppled something: slot 0 makes it so */
  tell(id: string) { if (this.slot === 1) { this.used.push(id); this.urgent = true; } }
  /** after a broken line: say everything again */
  resync() { this.over = this.slot === 1; this.lastAll = -1; this.urgent = true; this.lastSig = ''; for (const c of this.cubes) c.k.sent = ''; this.rift.a.told = this.rift.b.told = -1; for (const e of this.sensors) if (e.type === 'sentry' && !e.alive) this.tell(e.id); }

  /** the other one's world has been built anew: its clock starts at 0 and it knows nothing. Slot 0 takes over the cubes it answered for */
  renewed() {
    this.past = this.past.map((n, i) => n + this.theirs[i]); this.theirs = [0, 0]; this.heard = -1; this.track.poses.length = 0; this.track.seenHops = -1; this.offs.length = 0; this.lag = NaN; this.due.length = 0; this.mate.here = false; this.mate.holding = null;
    for (const { e, k } of this.cubes) { k.poses.length = 0; k.seenHops = -1; if (this.slot === 0 && !this.mine(e)) this.claim(e); } this.resync();
  }

  /** what has been counted so far, as it goes over the line: rifts, falls, seconds, hints read in each half */
  private count() { const s = this.w.stats; return [s.rifts, s.deaths, r3(s.time), ...s.hints!]; }
  /** One result for two. Slot 0 adds both up when the chamber is finished, and from then on nothing changes it; slot 1 shows what it is told, whenever it hears of it */
  sum() { if (this.slot || this.result) return; const n = this.count(); for (const i of [0, 1]) n[i] = Math.max(0, n[i] + this.past[i] + this.theirs[i]); this.settle(this.result = n); }
  private settle([rifts, deaths, time, ...hints]: number[]) { this.w.stats = { rifts, deaths, time, hints }; }

  /** this player is in the menu or looks at another tab */ away = false; /** slot 1: no word yet about the chamber's sensors */ private young = true;
  /** the next frame for the other one, or null if it is not time yet. Call it once per picture */
  send(): Frame | null {
    const w = this.w, t = w.time; if (t - this.last < (this.urgent ? TICK * 1.5 : RATE) - 1e-6 && !(w.complete && !this.over)) return null; const all = t - this.lastAll > 1; this.last = t; this.urgent = false; if (all) this.lastAll = t;
    const p = w.player, q = p.view, g = p.onGround ? w.ridden() : null, pos = g ? p.pos.clone().sub(g.pos) : p.pos;
    const f: Frame = { t: r4(t), p: [r3(pos.x), r3(pos.y), r3(pos.z), r3(p.vel.x), r3(p.vel.y), r3(p.vel.z), axis(p.down), r4(p.yaw), r4(p.pitch), r4(q.x), r4(q.y), r4(q.z), r4(q.w), (p.onGround ? 1 : 0) | (p.dead ? 2 : 0) | (p.inFunnel ? 4 : 0) | (this.away ? 8 : 0), w.hullHeight, this.hops], n: this.count() };
    if (g) f.on = g.id; if (p.holding) f.hold = p.holding;
    for (const id of ['a', 'b'] as RiftId[]) { const s = this.rift[id], r = w.rifts[id]; if (s.seq && (s.told !== s.seq || all)) { (f.r ??= []).push([id, s.seq, s.by, r.open ? 1 : 0, vv(r.pos), vv(r.normal), vv(r.up), w.host[id]]); s.told = s.seq; } }
    this.cubes.forEach(({ e, k }, i) => {
      if (!this.mine(e) || !k.seq && this.slot === 1) return; const a = [i, k.seq, e.alive ? 1 : 0, e.held ? 1 : 0, r3(e.pos.x), r3(e.pos.y), r3(e.pos.z), r4(e.quat.x), r4(e.quat.y), r4(e.quat.z), r4(e.quat.w), r3(e.vel.x), r3(e.vel.y), r3(e.vel.z), axis(e.down), k.hops], key = a.slice(0, 11).map((x) => typeof x === 'number' ? Math.round(x * 200) : x).join();
      if (key !== k.sent || all) { k.sent = key; (f.c ??= []).push(a); }
    });
    if (this.slot === 0) {
      const sig = this.sensors.map((e) => e.type === 'pedestal' && e.on && e.value > 0 ? 1 + Math.ceil(e.value * 5) / 5 : e.type === 'sentry' ? (e.alive ? 1 : 0) : e.on ? 1 : 0), key = sig.join();
      if (key !== this.lastSig || all || this.movers.length && t - this.sigAt > 0.25) { this.lastSig = key; this.sigAt = t; f.s = [...sig, ...this.movers.flatMap((e) => [r4(e.s), e.dirSign, r3(e.timer)])]; }
      if (w.complete && this.result) { f.done = this.result; this.over = true; }
    }
    if (this.used.length) { f.u = this.used; this.used = []; } if (this.outE.length) { f.v = this.outE; this.outE = []; } return f;
  }

  // ---------------------------------------------------------------- in
  receive(f: Frame) {
    const w = this.w, p = f?.p; if (!Array.isArray(p) || !fine(f.t, ...p) || p.length < 16 || f.t < this.heard) return; this.heard = f.t; this.mate.here = true;
    // clock: the latest arrivals set how far behind we show the other one, so that a late frame is still in time
    const off = w.time - f.t; this.offs.push(off); if (this.offs.length > 45) this.offs.shift(); const want = Math.max(...this.offs) + RATE + 0.008; this.lag = Number.isNaN(this.lag) || Math.abs(want - this.lag) > 0.6 ? want : this.lag + Math.min(0.01, Math.max(-0.0015, want - this.lag));
    const put = (k: Track, x: Pose) => { const P = k.poses; if (P.length && P[P.length - 1].t >= x.t) return; P.push(x); if (P.length > HISTORY) P.shift(); };
    put(this.track, { t: f.t, pos: v3(p), vel: v3(p.slice(3)), down: p[6], yaw: p[7], pitch: p[8], q: new Quaternion(p[9], p[10], p[11], p[12]).normalize(), flags: p[13], h: p[14], hops: p[15], on: typeof f.on === 'string' ? f.on : undefined, hold: typeof f.hold === 'string' && w.entities.has(f.hold) ? f.hold : null });
    // hints: read by either is read by both. The clock is slot 0's: a page loaded again starts at 0 and takes it over
    if (counted(f.n) && !w.complete) { const s = w.stats, [rifts, deaths, time, ...hints] = f.n; this.theirs = [rifts, deaths]; s.hints = s.hints!.map((n, i) => Math.max(n, hints[i])); if (this.slot === 1) s.time = Math.max(s.time, time); }
    if (Array.isArray(f.r)) {
      let gone: RiftId | null = null, moved = false; const gun: Gun = w.def.coop!.guns[this.mate.slot];
      for (const [id, seq, by, open, pos, n, up, host] of f.r) {
        const s = this.rift[id]; if (!s || !fine(seq, ...pos, ...n, ...up) || seq < s.seq || seq === s.seq && by <= s.by) continue;
        if (!open && s.by === this.slot && by !== s.by && w.rifts[id].open) { gone = id; moved = !!w.host[id]; }
        s.seq = seq; s.by = by; s.told = seq; w.setRift(id, open ? { pos: v3(pos), normal: v3(n), up: v3(up), host } : null);
      }
      // or they saw it first: they closed a rift of ours that lies under theirs, or that neither their gun nor a moving surface can close
      const id = this.clash() ?? (gone && (w.rifts[gone === 'a' ? 'b' : 'a'].open && w.crowded || !moved && gun !== 'both' && gun !== gone) ? gone : null); if (id && this.slot === 1) w.fizzle(id);
    }
    if (Array.isArray(f.c)) for (const a of f.c) {
      const c = this.cubes[a[0]]; if (!c || !fine(...a) || a.length < 16) continue; const { e, k } = c, other = this.mate.slot;
      if (a[1] < k.seq || a[1] === k.seq && this.mine(e) && other < this.slot) continue; // both touched it at once: slot 1 has it
      if (this.mine(e)) { if (w.player.holding === e.id) w.letLoose(); this.bind(e, other); k.poses.length = 0; k.seenHops = -1; } k.seq = a[1]; k.hops = a[15];
      const pos = v3(a.slice(4)), q = new Quaternion(a[7], a[8], a[9], a[10]).normalize(); if (!!a[2] !== e.alive) { if (a[2]) { k.poses.length = 0; k.seenHops = -1; w.spawnCube(e, pos, v3(a.slice(11)), AXES[a[14]] ?? AXES[0], q); } else w.killCube(e); }
      e.held = !!a[3]; put(k, { t: f.t, pos, vel: v3(a.slice(11)), q, hops: a[15], down: a[14], yaw: 0, pitch: 0, flags: 0, h: 0, hold: null });
    }
    if (this.slot === 1 && Array.isArray(f.s) && fine(...f.s)) {
      // a page loaded again in the middle: what has been said and shown before is not news
      if (this.young) { this.young = false; if (f.t > 0.5) this.sensors.forEach((e, i) => { if (e.type === 'trigger' && f.s![i] > 0) e.on = e.led = true; }); }
      this.sensors.forEach((e, i) => { const x = f.s![i]; if (x === undefined) return; if (e.type === 'sentry') { if (!x) w.topple(e); return; } e.led = x > 0; if (e.type === 'pedestal') { if (x > 1) e.value = x - 1; } });
      this.movers.forEach((e, i) => { const j = this.sensors.length + i * 3, s = f.s![j]; if (s === undefined) return; const len = w.travel(e), d = s - e.s; if (Math.abs(d) * len.way > len.speed * 0.4 + 0.15) { e.nudge = d * 0.25; e.dirSign = f.s![j + 1]; e.timer = f.s![j + 2]; } });
    }
    if (this.slot === 1 && counted(f.done) && !w.complete) { this.settle(f.done.map((n) => Math.max(0, n))); w.finish(); }
    if (this.slot === 0 && Array.isArray(f.u)) for (const id of f.u) { const e = w.entities.get(id) as Ent | undefined; if (e?.type === 'pedestal') w.pressed(e); else if (e?.type === 'sentry') w.topple(e); }
    if (Array.isArray(f.v)) for (const x of f.v.slice(0, 32)) { const e = unpack(x); if (!e) continue; if (e.t === 'mark') w.emit({ ...e, by: this.mate.slot }); else if (e.t === 'shoot') w.emit({ t: 'mate', e, pos: e.from.clone() }); else if (DEEDS.has(e.t) && (!('who' in e) || e.who === 'player')) this.due.push({ t: f.t, e }); else if (CUBES.has(e.t) && w.entities.has('id' in e ? (e as any).id : (e as any).who)) w.emit(e); }
  }
}
/** a tally somebody else sent. Rifts may be below 0: a world built anew takes back one it never fired */
const counted = (n: unknown): n is number[] => Array.isArray(n) && n.length === 5 && fine(...n) && n.every((x, i) => Math.abs(x) < 1e6 && (i < 1 || x >= 0) && (i === 2 || Number.isInteger(x)));
/** events as plain data: vectors become arrays under a marked name */
function pack(e: SimEvent): unknown { const o: Record<string, unknown> = {}; for (const [k, v] of Object.entries(e)) if (v instanceof Vector3) o['$' + k] = vv(v); else if (v !== undefined) o[k] = typeof v === 'number' ? r3(v) : v; return o; }
function unpack(x: unknown): SimEvent | null {
  if (!x || typeof x !== 'object') return null; const o: Record<string, unknown> = {}; for (const [k, v] of Object.entries(x)) if (k[0] === '$') { if (!Array.isArray(v) || v.length !== 3 || !fine(...v)) return null; o[k.slice(1)] = v3(v as number[]); } else if (['string', 'number', 'boolean'].includes(typeof v)) o[k] = v;
  if (typeof o.t !== 'string') return null; const need: Record<string, string[]> = { shoot: ['from', 'to'], launch: ['pos'], bounce: ['pos'], riftPass: ['pos'], impact: ['pos'], gravity: ['down'], mark: ['pos', 'normal'] }; return (need[o.t] ?? []).every((k) => o[k] instanceof Vector3) ? o as unknown as SimEvent : null;
}
