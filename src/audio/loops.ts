// Everything that keeps sounding: lasers, bridges, funnels, acid, fields, sentries, wind, room tone, timers.
import { Vector3 } from 'three';
import type { CubeDef, FieldDef, HazardDef, Outside, PlumbDef } from '../level/types';
import type { BeamSeg, EntityState, WorldView } from '../sim/state';
import type { Core, Emitter } from './core';
import { clamp, smooth } from './dsp';

interface Spec { name: string; vol: number; ref: number; max: number; send: number }
const SPEC: Record<string, Spec> = {
  laser: { name: 'loop.laser', vol: 0.45, ref: 2.2, max: 28, send: 0.25 },
  bridge: { name: 'loop.bridge', vol: 0.34, ref: 2.4, max: 26, send: 0.4 },
  funnel: { name: 'loop.funnel', vol: 0.42, ref: 2.4, max: 36, send: 0.4 },
  hazard: { name: 'loop.acid', vol: 0.5, ref: 2, max: 30, send: 0.4 },
  field: { name: 'loop.field', vol: 0.2, ref: 1.5, max: 16, send: 0.2 },
  plumb: { name: 'loop.plumb', vol: 0.4, ref: 2.2, max: 26, send: 0.6 },
  mover: { name: 'loop.mover', vol: 0.45, ref: 2.2, max: 34, send: 0.4 },
  exit: { name: 'loop.exit', vol: 0.4, ref: 2, max: 34, send: 0.5 },
  sentry: { name: 'loop.sentry', vol: 0.14, ref: 1.8, max: 16, send: 0.2 },
};
const PER_TYPE = 3;
/** under the room tone of the station: what hangs outside, how loud, how fast it is played */
const OUT: Partial<Record<Outside, [string, number, number]>> = {
  pulsar: ['pulsar', 0.085, 1], storm: ['storm', 0.15, 1], ice: ['ice', 0.035, 1], dyson: ['dyson', 0.09, 1], hole: ['hole', 0.17, 1],
  protostar: ['dyson', 0.06, 0.84], binary: ['dyson', 0.045, 1.12], aurora: ['ice', 0.022, 0.84], comet: ['ice', 0.018, 1.12], saturn: ['ice', 0.014, 0.75], nebula: ['storm', 0.05, 0.75],
  collision: ['storm', 0.06, 0.8], galaxy: ['hole', 0.08, 1.12], remnant: ['hole', 0.09, 1.26], edge: ['hole', 0.1, 0.9],
};

const seg = new Vector3();
/** closest point on any piece of a beam. Beams are already cut at rifts, so this finds the near half by itself. */
function nearBeam(beams: BeamSeg[], ear: Vector3, out: Vector3): number {
  let best = 1e9;
  for (const b of beams) {
    seg.subVectors(b.to, b.from); const t = clamp(((ear.x - b.from.x) * seg.x + (ear.y - b.from.y) * seg.y + (ear.z - b.from.z) * seg.z) / Math.max(1e-6, seg.lengthSq()));
    seg.multiplyScalar(t).add(b.from); const d = seg.distanceTo(ear);
    if (d < best) { best = d; out.copy(seg); }
  }
  return best;
}
const nearBox = (min: readonly number[], max: readonly number[], ear: Vector3, out: Vector3) => out.set(clamp(ear.x, min[0], max[0]), clamp(ear.y, min[1], max[1]), clamp(ear.z, min[2], max[2])).distanceTo(ear);

interface Live { e: EntityState; s: Spec; pos: Vector3; em: Emitter | null; d: number; on: boolean; rate: number; gain: number }

export class Loops {
  private live: Live[] = []; private wind: Emitter | null = null; private gale: Emitter | null = null; private room: Emitter | null = null; private uneasy: Emitter | null = null;
  private timers = new Map<string, { next: number; odd: boolean }>(); private watch = new Map<string, number>();
  /** 0..1: how much a sentry has the player in its sights */
  tension = 0;
  /** 0..1: flying fast */
  fling = 0;
  /** playback rate that brings the hum of the station into the key of the score */
  tune = 1;
  /** somebody speaks: nothing stirs far away */
  hush = false;
  private sight: Emitter | null = null; private settle = 0; private relay = 0;
  constructor(private c: Core) {}

  start(w: WorldView) { this.stop(); this.collect(w); this.settle = 14 + 26 * Math.random(); this.relay = 8 + 16 * Math.random(); }
  private known = 0;
  private collect(w: WorldView) {
    this.known = w.entities.size; const have = new Set(this.live.map((l) => l.e));
    for (const e of w.entities.values()) {
      const s = e.type === 'cube' && (e.def as CubeDef).kind === 'lens' ? SPEC.laser : SPEC[e.type]; if (!s || have.has(e) || (e.type === 'hazard' && (e.def as HazardDef).kind !== 'acid')) continue;
      this.live.push({ e, s, pos: new Vector3().copy(e.pos), em: null, d: 0, on: false, rate: 1, gain: 1 });
    }
  }
  stop() {
    for (const l of this.live) l.em?.stop(0.3);
    this.wind?.stop(0.3); this.gale?.stop(0.3); this.room?.stop(0.8); this.sight?.stop(0.8); this.uneasy?.stop(0.3);
    this.live = []; this.wind = this.gale = this.room = this.sight = this.uneasy = null; this.timers.clear(); this.watch.clear(); this.tension = this.fling = 0;
  }

  /** the station itself: its view, and small things far down the ring */
  private station(dt: number, w: WorldView) {
    const { c } = this, o = w.def.theme.outside, out = o && OUT[o], wild = (a: number, b: number) => a + (b - a) * Math.random();
    if (out) this.sight = this.head(this.sight, `st.out.${out[0]}`, out[1], 4, this.tune * out[2]);
    if (this.hush) return;
    if ((this.settle -= dt) < 0) { this.settle = wild(45, 110); c.play('st.far.settle', { vol: wild(0.16, 0.3), pan: wild(-0.8, 0.8), rate: wild(0.85, 1.1), send: 0.4, prio: 0 }); }
    if ((this.relay -= dt) < 0) { this.relay = (o === 'shipyard' ? 0.5 : 1) * wild(18, 55); c.play('st.far.relay', { vol: wild(0.12, 0.24), pan: wild(-0.9, 0.9), rate: wild(0.85, 1.15), send: 0.4, prio: 0 }); }
  }
  private head(cur: Emitter | null, name: string, vol: number, fade: number, rate = 1): Emitter | null {
    if (cur && !cur.dead) return cur;
    return vol > 0.002 ? this.c.play(name, { loop: true, vol, send: 0, fadeIn: fade, prio: 3, rate }) : null;
  }

  update(dt: number, w: WorldView) {
    const { c } = this, ear = c.space.ear, p = w.player, t = w.time;
    if (w.entities.size !== this.known) this.collect(w);
    // ---- in the player's head
    this.room = this.head(this.room, `tone.${w.def.theme.act}`, 0.2, 2, c.station ? this.tune : 1); if (c.station) this.station(dt, w);
    const speed = p.vel.length(), air = p.onGround || p.inFunnel || p.dead ? 0 : 1, want = air * smooth((speed - 9) / 17);
    this.fling += (want - this.fling) * Math.min(1, dt * (want > this.fling ? 6 : 3.2));
    const low = 0.75 * this.fling, high = 0.5 * air * smooth((speed - 16) / 20) * this.fling;
    this.wind = this.head(this.wind, 'loop.wind', low, 0.15); this.gale = this.head(this.gale, 'loop.gale', high, 0.15);
    this.wind?.setVol(low); this.wind?.setRate(0.75 + speed / 45); this.gale?.setVol(high); this.gale?.setRate(0.8 + speed / 70);
    if (this.wind && low < 0.002) { this.wind.stop(0.3); this.wind = null; } if (this.gale && high < 0.002) { this.gale.stop(0.3); this.gale = null; }

    // ---- entity loops: the nearest few of each kind
    for (const l of this.live) {
      const e = l.e; l.rate = 1; l.gain = 1;
      switch (e.type) {
        case 'laser': case 'bridge': case 'funnel':
          l.on = e.beams.length > 0 && (e.on || !('when' in e.def && e.def.when)); if (l.on) l.d = nearBeam(e.beams, ear, l.pos);
          if (e.type === 'funnel') { l.rate = e.value < 0 ? 0.749 : 1; if (p.inFunnel && l.d < 1.5) l.gain = 1.35; }
          break;
        case 'cube': l.on = e.alive && e.beams.length > 0; if (l.on) l.d = nearBeam(e.beams, ear, l.pos); break; // a lens passing a laser on
        case 'hazard': { const b = (e.def as HazardDef).box; l.on = true; l.d = nearBox([b.min[0], b.max[1], b.min[2]], [b.max[0], b.max[1] + 0.05, b.max[2]], ear, l.pos); break; }
        case 'field': case 'plumb': { const f = e.def as FieldDef | PlumbDef; l.on = !f.when || e.on; l.d = nearBox(f.box.min, f.box.max, ear, l.pos); break; }
        case 'mover': l.on = e.vel.lengthSq() > 0.002; l.pos.copy(e.pos); l.d = l.pos.distanceTo(ear); l.rate = 0.8 + 0.1 * Math.min(4, e.vel.length()); break;
        case 'exit': l.on = e.on; l.pos.copy(e.pos); l.pos.y += 1.4; l.d = l.pos.distanceTo(ear); break;
        case 'sentry': l.on = e.alive; l.pos.copy(e.pos); l.d = l.pos.distanceTo(ear); l.gain = 1 + 1.6 * clamp(e.value); l.rate = 1 + 0.35 * clamp(e.value); break;
      }
    }
    const count: Record<string, number> = {};
    for (const l of [...this.live].sort((x, y) => x.d - y.d)) {
      const n = (count[l.s.name] ??= 0), both = w.rifts.a.open && w.rifts.b.open, use = l.on && n < PER_TYPE && (l.d < l.s.max || both);
      if (use) count[l.s.name]++;
      if (use && (!l.em || l.em.dead)) l.em = c.play(l.s.name, { loop: true, follow: l.pos, vol: l.s.vol * l.gain, ref: l.s.ref, max: l.s.max, send: l.s.send, rate: l.rate, fadeIn: 0.35, prio: 2 });
      else if (!use && l.em) { l.em.stop(l.on ? 0.5 : 0.18); l.em = null; }
      if (l.em) { l.em.setVol(l.s.vol * l.gain); if (l.e.type === 'funnel' || l.e.type === 'mover' || l.e.type === 'sentry') l.em.setRate(l.rate, l.e.type === 'funnel' ? 0.28 : 0.1); }
    }

    // ---- timers and sentries
    let danger = 0;
    for (const e of w.entities.values()) {
      if (e.type === 'pedestal') {
        const k = this.timers.get(e.id);
        if (!e.on || !(e.value > 0)) { if (k) this.timers.delete(e.id); continue; }
        const gap = e.value > 5 ? 1 : e.value > 2.5 ? 0.5 : e.value > 1 ? 0.25 : 0.125;
        if (!k) this.timers.set(e.id, { next: t + 0.5, odd: false });
        else if (t >= k.next) {
          k.next = t + Math.min(gap, Math.max(0.06, e.value)); k.odd = !k.odd;
          c.play(k.odd ? 'tick' : 'tock', { pos: e.pos, vol: 0.34 + 0.2 * clamp((4 - e.value) / 4), ref: 7, max: 90, send: 0.35, prio: 2, rate: e.value < 1 ? 1.12 : 1 });
        }
      } else if (e.type === 'sentry') {
        const old = this.watch.get(e.id) ?? 0, v = e.alive ? e.value : 0; this.watch.set(e.id, v);
        if (e.alive) danger = Math.max(danger, v);
        const say = (n: string, vol: number) => c.play(n, { follow: e.pos, vol, ref: 5, max: 60, send: 0.45, prio: 2, gap: 0.35 });
        if (old <= 0.03 && v > 0.03) say('sentry.notice', 0.5); else if (old < 0.95 && v >= 0.95) say('sentry.lock', 0.6); else if (e.alive && old > 0.03 && v <= 0.03) say('sentry.lost', 0.4);
      }
    }
    const target = Math.max(danger > 0.02 ? 0.35 + 0.65 * danger : 0, clamp((0.75 - p.health) * 1.2));
    this.tension += (target - this.tension) * Math.min(1, dt * (target > this.tension ? 5 : 0.7));
    const u = 0.55 * smooth(this.tension);
    this.uneasy = this.head(this.uneasy, 'loop.tension', u, 0.2); this.uneasy?.setVol(u, 0.12);
    if (this.uneasy && u < 0.002) { this.uneasy.stop(0.4); this.uneasy = null; }
  }
}
