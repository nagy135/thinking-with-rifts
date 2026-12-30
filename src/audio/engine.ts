// The whole sound system on top of any AudioContext (a live one, or an offline one in tests).
import type { SimEvent, WorldView } from '../sim/state';
import type { AudioApi } from '../render/contracts';
import { Core, type Volumes, glide } from './core';
import { clamp } from './dsp';
import { Flights, type Flying } from './flight';
import type { Library } from './library';
import { Loops } from './loops';
import { Music, type PieceName } from './music';
import { Sfx } from './sfx';
import { Voice } from './voice';

const COUNTS = new Set(['button', 'receiver', 'relay', 'pedestal', 'latch']);

export class Engine {
  readonly core: Core; readonly music: Music; readonly loops: Loops; readonly sfx: Sfx; readonly voice: Voice; readonly flights: Flights;
  private world: WorldView | null = null; private idle = 0; private paused = false; private duckNow = 1; private last = 0;
  constructor(ctx: BaseAudioContext, lib: Library) {
    this.core = new Core(ctx, lib); this.music = new Music(this.core); this.loops = new Loops(this.core); this.sfx = new Sfx(this.core, this.music, this.loops); this.voice = new Voice(this.core); this.flights = new Flights(this.core, this.music);
  }
  volumes(v: Volumes) { this.core.volumes(v); }
  startLevel(w: WorldView) {
    this.core.clear(); this.core.station = w.def.theme.look === 'meridian'; this.world = w; this.idle = 0; this.core.space.setWorld(w); this.loops.start(w);
    this.music.start(`act${w.def.theme.act}` as PieceName, w.def.index); this.loops.tune = 2 ** (this.music.key / 12); this.pause(false); this.core.muffle(0);
  }
  stopLevel() { this.loops.stop(); this.core.clear(0.35); this.core.space.setWorld(null); this.world = null; this.voice.stop(); this.music.start(null); this.pause(false); this.core.muffle(0); }
  piece(name: PieceName | null) { this.music.start(name); }
  /** once per frame while the station is seen from outside */
  flight(f: Flying) { this.flights.feed(f); }

  /** once per rendered frame */
  update(dt: number) {
    const w = this.world; if (!w) return;
    dt = Math.min(dt, 0.1); this.idle = 0; if (this.paused) this.pause(false);
    this.core.update(dt, w.def.theme.act); this.loops.hush = this.voice.speaking; this.loops.update(dt, w); this.sfx.update(dt);
    let on = 0, all = 0, exit = false, exits = false;
    for (const e of w.entities.values()) { if (COUNTS.has(e.type)) { all++; if (e.on) on++; } else if (e.type === 'exit' && 'when' in e.def && e.def.when) { exits = true; exit ||= e.on; } }
    this.music.solved = w.complete || (exits && exit) ? 1 : all ? 0.9 * (on / all) : 0;
    this.music.tension = this.loops.tension; this.music.fling = this.loops.fling;
    if (!w.player.dead) this.core.muffle(0.4 * clamp((0.55 - w.player.health) / 0.55)); else this.core.muffle(0.5);
  }
  events(ev: SimEvent[]) { if (this.world && ev.length) this.sfx.handle(ev, this.world); }

  /** steady clock, runs also while the game is paused */
  tick() {
    const now = this.core.now, dt = Math.min(0.25, Math.max(0, now - this.last)); this.last = now;
    if (this.world && (this.idle += dt) > 0.3 && !this.paused) this.pause(true); // frames stopped coming: pause menu
    this.flights.tick(); this.music.tick(dt);
    const d = (this.voice.speaking ? 0.36 : 1) * this.sfx.duck(now) * (this.paused ? 0.6 : 1);
    if (Math.abs(d - this.duckNow) > 0.01) { glide(this.core.duck.gain, d, now, d < this.duckNow ? 0.09 : 0.7); this.duckNow = d; }
    this.core.duckSfx(this.paused ? (this.world?.complete ? 0.6 : 0.25) : this.voice.speaking ? 0.72 : 1, this.paused ? 0.1 : 0.2);
  }
  private pause(on: boolean) { this.paused = on; }
  ui(s: Parameters<AudioApi['ui']>[0]) {
    if (s === 'results' && this.core.since('complete') < 4) return; // the level just played its own flourish
    if (s === 'intro' && this.flights.landing) return; // the light just opened with a chord of its own
    this.core.play(`ui.${s}`, { vol: s === 'hover' ? 0.5 : 0.7, send: 0.05, prio: 3, gap: s === 'hover' ? 0.04 : 0.02 }); }
}
