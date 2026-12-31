// Two worlds of one chamber for two, joined by a line as slow as asked for. For tests and for level authors; no DOM.
import type { CoopDef } from '../level/types';
import type { Frame } from '../net/protocol';
import { Bot } from './bot';
import { TICK } from './state';
import { World } from './world';

export interface PairOpts { /** one way, milliseconds */ lag?: number; /** extra, random, never out of order */ jitter?: number; maxTime?: number; /** ticks slot 1 starts later */ late?: number; onTick?: (w: World, b: Bot, slot: 0 | 1) => void; solutions?: CoopDef['coop']['solutions'] }
export class Pair {
  readonly worlds: [World, World]; readonly bots: [Bot, Bot]; private wire: { at: number; f: string }[][] = [[], []]; private last = [0, 0]; now = 0; bytes = 0; private k = 7;
  constructor(readonly def: CoopDef, readonly o: PairOpts = {}) { this.worlds = [new World(def, 0), new World(def, 1)]; this.bots = [new Bot(this.worlds[0]), new Bot(this.worlds[1])]; }
  private rnd() { this.k = this.k * 16807 % 2147483647; return this.k / 2147483647; }
  /** one tick of both */
  step() {
    this.now += TICK; for (const s of [0, 1] as const) {
      const w = this.worlds[s], b = this.bots[s]; while (this.wire[s].length && this.wire[s][0].at <= this.now) w.coop!.receive(JSON.parse(this.wire[s].shift()!.f) as Frame);
      if (s === 1 && this.now < (this.o.late ?? 0) * TICK) continue; w.step(b.input); this.o.onTick?.(w, b, s);
      if (w.tickNo % 2 === 0) { const f = w.coop!.send(); if (f) { const t = JSON.stringify(f); this.bytes += t.length; this.last[s] = Math.max(this.last[s], this.now + ((this.o.lag ?? 0) + this.rnd() * (this.o.jitter ?? 0)) / 1000); this.wire[1 - s].push({ at: this.last[s], f: t }); } }
    }
  }
  /** whatever is on its way gets lost */
  cut() { this.wire[0].length = this.wire[1].length = 0; }
  dispose() { for (const w of this.worlds) w.dispose(); }
}
/** both scripted playthroughs at once; throws with who and where when one fails */
export async function runPair(def: CoopDef, o: PairOpts = {}) {
  await World.init(); const p = new Pair(def, o), its = (o.solutions ?? def.coop.solutions).map((f, i) => f(p.bots[i])), done = [false, false], max = o.maxTime ?? 400;
  try {
    for (;;) {
      for (const s of [0, 1] as const) { const b = p.bots[s]; b.input.dyaw = b.input.dpitch = 0; if (!done[s] && !p.worlds[s].complete) try { if (its[s].next().done) done[s] = true; } catch (e) { throw new Error(`slot ${s}: ${(e as Error).message}`); } }
      p.step(); const [a, b] = p.worlds; if (a.complete && b.complete) break; for (const w of p.worlds) w.events.length = 0;
      if (p.now > max) throw new Error('chamber took too long'); if (done[0] && done[1] && !a.complete && p.now > 5 && !(done as any).t) (done as any).t = p.now; if ((done as any).t && p.now - (done as any).t > 5) throw new Error('both solutions ended but the chamber is not finished');
    }
    return { time: p.now, rifts: p.worlds[0].stats.rifts, deaths: p.worlds[0].stats.deaths, kbps: p.bytes / 2 / p.now / 1024 * 8 };
  } finally { p.dispose(); }
}
