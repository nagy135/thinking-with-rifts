// SimEvent -> sound.
import { Vector3 } from 'three';
import type { EntityType } from '../level/types';
import type { SimEvent, WorldView } from '../sim/state';
import { STEP_MATS } from './bank';
import type { Core, Emitter, PlayOpts } from './core';
import { clamp, smooth } from './dsp';
import type { Loops } from './loops';
import type { Music } from './music';
import { HUM_TOP, RUNS } from './station';

const STEP_ALIAS: Record<string, string> = { glass: 'glow', cube: 'graphite', mover: 'graphite', panel: 'ceramic', metal: 'graphite', light: 'bridge' };
/** what the materials of the station are underfoot */
const STATION_STEP: Record<string, string> = { ceramic: 'stone', tile: 'stone', plaster: 'stone', panel: 'stone', concrete: 'slate', graphite: 'slate', hull: 'steel', mover: 'steel', cube: 'steel', metal: 'steel' };
/** [on, off, volume]. Machines whose signal is only logic make no sound. */
const SIGNAL: Partial<Record<EntityType, [string, string, number]>> = {
  button: ['button.on', 'button.off', 0.62], pedestal: ['pedestal.on', 'pedestal.off', 0.55], receiver: ['receiver.on', 'receiver.off', 0.6], relay: ['relay.on', 'relay.off', 0.45],
  door: ['door.open', 'door.close', 0.6], laser: ['power.on', 'power.off', 0.4], bridge: ['power.on', 'power.off', 0.42], funnel: ['power.on', 'power.off', 0.5],
  field: ['power.on', 'power.off', 0.3], plumb: ['power.on', 'power.off', 0.3], pad: ['power.on', 'power.off', 0.3], exit: ['receiver.on', 'receiver.off', 0.55], mover: ['shuffle', 'shuffle', 0.4],
};
const TONAL = /^(button|pedestal|receiver|relay)/;
/** each "down" has its own pitch: semitones for the bell chord, and the key Act IV moves to */
const turnOf = (d: Vector3): [number, number] => (d.y < -0.5 ? [0, 0] : d.y > 0.5 ? [-5, 5] : d.x > 0.5 ? [4, 4] : d.x < -0.5 ? [-3, -3] : d.z > 0.5 ? [2, 2] : [-1, -5]);

/** what a switch can move, and the seconds light takes to get there (PropSet.runs in render/props) */
const MOVED = new Set<EntityType>(['door', 'laser', 'bridge', 'funnel', 'pad', 'dropper', 'mover', 'field', 'plumb']), runTime = (d: number) => Math.min(0.9, 0.3 + d / 70);
/** seconds between stepping into the lift and the results */
const RIDE = 0.98;

export class Sfx {
  constructor(private c: Core, private music: Music, private loops: Loops) {}
  private duckUntil = 0;
  private core: Emitter | null = null; // the tool filling up again after a shot
  /** music level the big moments ask for, 1 = none */
  duck(now: number) { return now < this.duckUntil ? 0.4 : 1; }
  private tuned() { return 2 ** (this.music.key / 12); }

  // ---- light that runs from a switch to what it moves
  private runs: { from: Vector3; to: Vector3; at: Vector3; t: number; T: number }[] = []; private links = new Map<string, Vector3[]>(); private linked: WorldView | null = null;
  private targets(id: string, w: WorldView): Vector3[] {
    if (this.linked !== w) { this.linked = w; this.links.clear(); this.runs = []; }
    let l = this.links.get(id); if (l) return l;
    const uses = (x: string | undefined, seen: string[] = []): boolean => (x?.match(/[A-Za-z_]\w*/g) ?? []).some((n) => { if (n === id) return true; const e = w.entities.get(n); return e?.def.type === 'latch' && !seen.includes(n) && uses(e.def.set, [...seen, n]); });
    const from = w.entities.get(id)?.pos; l = [...w.entities.values()].filter((e) => MOVED.has(e.type) && uses((e.def as { when?: string }).when)).map((e) => e.pos);
    if (from) l.sort((a, b) => a.distanceTo(from) - b.distanceTo(from)); this.links.set(id, l); return l;
  }
  /** once per frame */
  update(dt: number) {
    for (const r of this.runs) { r.t += dt; r.at.lerpVectors(r.from, r.to, Math.min(1, r.t / r.T)); }
    if (this.runs.length) this.runs = this.runs.filter((r) => r.t < r.T + 0.3);
  }

  handle(ev: SimEvent[], w: WorldView) {
    const c = this.c, early = w.time < 0.3, act = w.def.theme.act;
    const at = (name: string, pos: Vector3, vol: number, o: PlayOpts = {}) => c.play(name, { pos, vol, gap: 0.03, ...o });
    const wob = (x = 0.05) => 1 + (Math.random() * 2 - 1) * x;
    for (const e of ev) switch (e.t) {
      case 'shoot':
        c.play(`shoot.${e.rift}`, { vol: 0.44, rate: wob(0.012), send: 0.4, prio: 3, pan: 0.12 });
        if (c.station) { this.core?.stop(0.04); this.core = c.play(`st.charge.${e.rift}`, { vol: 0.3, send: 0.1, prio: 1, pan: 0.12 }); }
        if (!e.ok) at('fizzle', e.to, 0.55, { ref: 4, delay: Math.min(0.12, e.from.distanceTo(e.to) / 260), rate: wob() });
        break;
      case 'riftOpen': if (!early) at(`riftOpen.${e.rift}`, e.pos, 0.6, { ref: 5, max: 80, send: 0.6, prio: 2, delay: 0.02 }); break;
      case 'riftClose': if (!early) at('riftClose', e.pos, 0.4, { ref: 3.5, gap: 0.08 }); break;
      case 'riftPass': {
        const f = clamp((e.speed - 4) / 22);
        if (e.who === 'player') {
          c.play('pass.soft', { vol: 0.42 * (1 - 0.7 * f), rate: 0.9 + 0.35 * f, send: 0.25, prio: 3, gap: 0.12 });
          if (f > 0.08) c.play('pass.fast', { vol: 0.62 * Math.sqrt(f), rate: 0.85 + 0.45 * f, send: 0.3, prio: 3, gap: 0.12 });
          this.music.pass();
        } else at('pass.soft', e.pos, 0.25 + 0.4 * f, { rate: 1.25 + 0.3 * f, gap: 0.1 });
        break;
      }
      case 'step': {
        c.play(`step.${this.sole(e.mat)}`, { vol: 0.15 * wob(0.2), rate: wob(0.05), send: act === 1 ? 0.35 : 0.5, prio: 0, pan: (this.foot = -this.foot) * 0.1 });
        break;
      }
      case 'jump': c.play('jump', { vol: 0.2, rate: wob(), send: 0.2 }); break;
      case 'land': {
        const f = clamp((e.speed - 3) / 22), far = clamp((e.speed - 12) / 28); if (e.speed < 1.5) break; // f is full at 25 m/s, far at 40
        c.play('land', { vol: 0.16 + 0.42 * f, rate: 1.12 - 0.22 * f - 0.08 * far + (wob() - 1), send: 0.3, gap: 0.08 });
        if (f > 0.35) c.play('land.heavy', { vol: 0.52 * smooth((f - 0.25) / 0.75) + 0.2 * far, rate: 1.08 - 0.2 * f - 0.12 * far, send: 0.5, prio: 2, gap: 0.12 });
        if (far > 0.02 && c.station) c.play('st.land.deep', { vol: 0.85 * far, rate: 1.12 - 0.24 * far, send: 0.35, prio: 2, gap: 0.12 });
        break;
      }
      case 'gravity': this.turn(e.down, act); break;
      case 'grab': c.play('grab', { vol: 0.34, rate: wob(0.02), send: 0.25 }); break;
      case 'drop': c.play('drop', { vol: 0.32, rate: wob(0.02), send: 0.25 }); break;
      case 'useFail': c.play('useFail', { vol: 0.24, send: 0.1, gap: 0.15 }); break;
      case 'signal': {
        const s = SIGNAL[e.type]; if (!s || early) break;
        at(c.station && e.type === 'bridge' ? `st.bridge.${e.on ? 'on' : 'off'}` : s[e.on ? 0 : 1], e.pos, s[2], { ref: 6, max: 95, send: 0.55, prio: 2, rate: TONAL.test(e.type) ? this.tuned() : e.type === 'bridge' ? (c.station ? 1 : 1.3) : e.type === 'laser' ? 1.12 : 1 });
        if (e.type === 'exit' && e.on) c.play('lift.unlock', { vol: 0.5, rate: 2 ** (this.music.pitch / 12), send: 0.15, prio: 3, gap: 6 });
        if (e.on && c.station && (e.type === 'button' || e.type === 'receiver' || e.type === 'pedestal')) for (const to of this.targets(e.id, w).slice(0, 2)) {
          const T = runTime(e.pos.distanceTo(to)), r = { from: e.pos.clone(), to, at: e.pos.clone(), t: 0, T }, len = RUNS.reduce((a, b) => (Math.abs(b - T) < Math.abs(a - T) ? b : a)); if (c.play(`travel.${len}`, { follow: r.at, vol: 0.3, ref: 5, max: 60, send: 0.3, prio: 0, rate: this.tuned() })) this.runs.push(r);
        }
        if (e.type === 'exit') at(`${c.station ? 'st.lift' : 'door'}.${e.on ? 'open' : 'close'}`, e.pos, 0.45, { ref: 5, max: 80, delay: 0.05 });
        if (e.on && /button|receiver|relay|pedestal|exit/.test(e.type)) this.music.news();
        break;
      }
      case 'impact': {
        if (e.speed < 0.8) break;
        const f = clamp((e.speed - 0.8) / 16);
        at('impact', e.pos, 0.12 + 0.72 * Math.sqrt(f), { rate: (1.16 - 0.3 * f) * wob(0.03), gap: 0.05, ref: 3 + 3 * f }); break;
      }
      case 'dissolve': at('dissolve', e.pos, 0.55, { ref: 4 }); break;
      case 'spawn': if (!early) at('dropper', e.pos, 0.55, { ref: 4 }); break;
      case 'launch': e.who === 'player' ? c.play('launch', { vol: 0.58, prio: 2, send: 0.5 }) : at('launch', e.pos, 0.55, { ref: 4 }); break;
      case 'bounce': { const f = clamp(e.speed / 20), o = { rate: 1.15 - 0.35 * f, gap: 0.08 }, v = 0.25 + 0.4 * f; e.who === 'player' ? c.play('bounce', { vol: v, send: 0.45, ...o }) : at('bounce', e.pos, v, o); break; }
      case 'shot': at('shot', e.from, 0.42, { ref: 4, rate: wob(0.04), gap: 0.04 }); break;
      case 'topple': at('topple', e.pos, 0.6, { ref: 4, prio: 2 }); break;
      case 'hurt': c.play('hurt', { vol: 0.4, rate: wob(0.06), send: 0.15, gap: 0.22, prio: 2 }); if (w.entities.get(e.by)?.type === 'laser') c.play('fizzle', { vol: 0.3, rate: 0.8, gap: 0.2 }); break;
      case 'death': c.play('death', { vol: 0.62, prio: 3, send: 0.2, gap: 0.5 }); this.duckUntil = c.now + 1.6; break;
      case 'respawn': c.play('respawn', { vol: 0.42, prio: 3, send: 0.2, rate: this.tuned(), gap: 0.5 }); break;
      case 'checkpoint': c.play('checkpoint', { vol: 0.3, prio: 2, send: 0.3, rate: this.tuned(), gap: 1 }); break;
      case 'complete': c.play('lift.leave', { vol: 0.5, prio: 3, send: 0.2, gap: 3 }); c.play('lift.hum', { vol: 0.34, prio: 3, send: 0.2, gap: 3, rate: this.tuned(), delay: RIDE - HUM_TOP / this.tuned() });
        c.play('complete', { vol: 0.52, prio: 3, send: 0.2, rate: this.tuned(), gap: 3, delay: RIDE }); this.duckUntil = c.now + RIDE + 1.2; this.music.finish(); break;
      case 'mate': this.mate(e.e, e.pos); break;
      case 'mark': if (!e.echo || e.by !== w.slot) this.mark(e.by, e.pos, e.by === w.slot); break; // one's own echo is the same note again
      case 'say': case 'toast': break; // spoken lines come in through AudioApi.say
    }
  }
  private foot = 1;
  private sole(mat: string) { return this.c.station && STATION_STEP[mat] ? STATION_STEP[mat] : STEP_MATS.includes(mat) ? mat : STEP_ALIAS[mat] ?? 'ceramic'; }
  /** what the other player does, heard from where they are: the own sounds, softer */
  private mate(e: SimEvent, pos: Vector3) {
    const wob = (x = 0.05) => 1 + (Math.random() * 2 - 1) * x, at = (name: string, vol: number, o: PlayOpts = {}) => this.c.play(name, { pos, vol, who: '~', ref: 3, max: 45, ...o });
    switch (e.t) {
      case 'shoot': at(`shoot.${e.rift}`, 0.32, { rate: wob(0.012), max: 70, send: 0.5 }); if (!e.ok) at('fizzle', 0.4, { pos: e.to, delay: Math.min(0.12, e.from.distanceTo(e.to) / 260), rate: wob() }); break;
      case 'step': at(`step.${this.sole(e.mat)}`, 0.085 * wob(0.2), { rate: wob(0.06), ref: 2.4, max: 24, prio: 0, send: 0.4, gap: 0.08 }); break;
      case 'jump': at('jump', 0.13, { rate: wob(), ref: 2.4, max: 24, prio: 0, send: 0.3 }); break;
      case 'land': { const f = clamp((e.speed - 3) / 22); if (e.speed < 1.5) break; at('land', 0.11 + 0.32 * f, { rate: 1.12 - 0.22 * f + (wob() - 1), gap: 0.08 }); if (f > 0.35) at('land.heavy', 0.36 * smooth((f - 0.25) / 0.75), { rate: 1.08 - 0.2 * f, gap: 0.12 }); break; }
      case 'grab': at('grab', 0.24, { rate: wob(0.02) }); break;
      case 'drop': at('drop', 0.22, { rate: wob(0.02) }); break;
      case 'launch': at('launch', 0.42, { ref: 4 }); break;
      case 'bounce': { const f = clamp(e.speed / 20); at('bounce', 0.18 + 0.3 * f, { rate: 1.15 - 0.35 * f, gap: 0.08 }); break; }
      case 'riftPass': { const f = clamp((e.speed - 4) / 22); at('pass.soft', 0.24 + 0.26 * f, { rate: 1.1 + 0.3 * f, gap: 0.12 }); break; }
      case 'death': at('dissolve', 0.45, { ref: 4 }); break;
      case 'respawn': at('respawn', 0.22, { rate: this.tuned(), ref: 4, gap: 0.5 }); break;
    }
  }
  /** two soft bells: up a fifth for slot 0, down a fourth for slot 1. Heard across a hall */
  private mark(by: number, pos: Vector3, own: boolean) {
    for (const [i, k] of (by ? [5, 0] : [0, 7]).entries()) this.c.play('relay.off', { pos, vol: (own ? 0.26 : 0.42) * (by ? 0.85 : 1.25) * (i ? 0.85 : 1), rate: this.tuned() * 2 ** (k / 12), delay: i * 0.13, ref: 12, max: 240, send: 0.5, prio: 2 });
  }
  private lastTurn = -9;
  private turn(down: Vector3, act: number) {
    const c = this.c, now = c.now, [bell, key] = turnOf(down), quick = now - this.lastTurn < 1.4; this.lastTurn = now;
    const v = quick ? 0.6 : 1; // spinning through several turns must not pile up
    c.play('gravity.body', { vol: 0.8 * v, prio: 3, send: 0.25, gap: 0.25, rate: 1 + (bell > 0 ? 0.05 : bell < 0 ? -0.05 : 0) });
    c.play('gravity.tone', { vol: 0.75 * v, prio: 3, send: 0.3, gap: 0.25, rate: 2 ** ((bell + (act === 4 ? 0 : this.music.key)) / 12) });
    this.duckUntil = now + 0.9; if (act === 4) this.music.turn(key);
  }
}
