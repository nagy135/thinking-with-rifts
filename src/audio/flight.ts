// Score for the station seen from outside (render/view/arrival.ts). Each flight has a short cue, played on the instruments of
// music.ts and timed backwards from the light it ends in; the way behind the credits is timed forwards from its first picture.
import type { Core } from './core';
import { smooth } from './dsp';
import { type Music, PIECES, Program } from './music';

/** what the cue has to know of an Arrival; `light` = how much of the light ahead covers the picture */
export interface Flying { readonly name: string; readonly t: number; readonly length: number; readonly light: number }
type Play = (inst: string, midi: number, vel: number, o?: { at?: number; pan?: number; bend?: [number, number]; dur?: number }) => void;
interface Cue {
  /** key of the first chamber behind the light, in semitones above D */
  key: number;
  /** while it is still dark */
  dark(n: Play): void;
  /** [seconds before the light opens, what sounds]. Pads and breath swell for about 3 s, so they start early */
  way: [number, (n: Play) => void][];
  open(n: Play): void;
}
const chord = (n: Play, inst: string, v: number[], vel: number, lag: number, wide = 0.5) => v.forEach((m, k) => n(inst, m, vel * (1 - 0.06 * k), { at: k * lag, pan: v.length > 1 ? wide * ((2 * k) / (v.length - 1) - 1) : 0 }));
/** a run that gathers: times before the light, one note each, louder and louder */
const gather = (inst: string, notes: number[], from: number, to: number, lo: number, hi: number): Cue['way'] => notes.map((m, k) => {
  const x = k / (notes.length - 1); return [to + (from - to) * (1 - x) ** 1.25, (n) => n(inst, m, lo + (hi - lo) * x * x, { pan: k % 2 ? 0.45 : -0.45 })];
});

const CUES: Record<string, Cue> = {
  // from far away to one window among hundreds. The plumb line falls, once, high up; then everything rises
  arrival: {
    key: PIECES.act1.keys[1],
    dark(n) { n('bow', 38, 0.2); n('breath', 57, 0.2, { pan: 0.3 }); },
    way: [
      [16.6, (n) => { n('sub', 38, 0.22); n('breath', 50, 0.22, { pan: -0.4 }); }], [14.4, (n) => chord(n, 'glass', [81, 78, 76], 0.13, 1.0, 0.3)],
      [12.6, (n) => { n('bow', 43, 0.2); n('pad', 59, 0.15, { pan: -0.5 }); n('pad', 66, 0.13, { pan: 0.5 }); }], [10.4, (n) => chord(n, 'glass', [74, 69], 0.12, 1.1, 0.3)],
      [8.4, (n) => { n('bow', 47, 0.17); n('sub', 35, 0.2); n('pad', 57, 0.15, { pan: 0.4 }); n('pad', 62, 0.14, { pan: -0.4 }); }], [6.4, (n) => chord(n, 'ep', [54, 61, 66], 0.1, 0.5)],
      [4.8, (n) => { n('sub', 33, 0.26); n('bow', 45, 0.2); n('pad', 55, 0.17, { pan: -0.5 }); n('pad', 62, 0.17, { pan: 0.5 }); }], [3.4, (n) => { n('breath', 69, 0.24, { pan: 0.3 }); n('breath', 64, 0.2, { pan: -0.3 }); n('pad', 66, 0.16); }],
      ...gather('pluck', [57, 62, 64, 69, 74, 76, 81, 86], 3.0, 0.25, 0.06, 0.2),
    ],
    open(n) { n('sub', 38, 0.34); chord(n, 'ep', [50, 57, 62, 66, 69], 0.25, 0.05); chord(n, 'glass', [78, 81, 86], 0.17, 0.09); n('pad', 62, 0.18, { pan: -0.4 }); n('pad', 66, 0.18, { pan: 0.4 }); },
  },
  // the machine: threads that find each other
  act2: {
    key: PIECES.act2.keys[0],
    dark(n) { n('sub', 33, 0.2); n('pad', 57, 0.13); },
    way: [
      [6.2, (n) => { n('bow', 45, 0.18); n('sub', 33, 0.2); }], [3.6, (n) => { n('pad', 55, 0.17, { pan: -0.5 }); n('pad', 62, 0.17, { pan: 0.5 }); n('breath', 64, 0.2); }],
      ...[0, 2, 4, 1, 3, 5, 4, 6, 3, 5, 7, 6, 8, 7, 9, 10].map((d, k): [number, (n: Play) => void] => [5.9 - k * 0.344, (n) => n('pluck', [57, 60, 62, 65][d % 4] + 12 * Math.floor(d / 4), 0.07 + 0.012 * k, { pan: k % 2 ? 0.5 : -0.5 })]),
      [2.4, (n) => n('sub', 33, 0.24)],
    ],
    open(n) { n('sub', 38, 0.34); chord(n, 'pluck', [38, 57, 60, 64, 69], 0.2, 0.03); chord(n, 'ep', [50, 57, 60, 65], 0.2, 0.04); chord(n, 'glass', [77, 81, 88], 0.15, 0.12); n('pad', 57, 0.18, { pan: -0.4 }); n('pad', 65, 0.16, { pan: 0.4 }); },
  },
  // low and wide, along the radiators into the sun
  act3: {
    key: PIECES.act3.keys[0],
    dark(n) { n('bow', 45, 0.2, { bend: [6, -8] }); n('sub', 33, 0.18); },
    way: [
      [6.2, (n) => { n('bow', 48, 0.18, { pan: -0.4, bend: [-8, 4] }); n('bow', 55, 0.13, { pan: 0.4 }); }], [5.0, (n) => chord(n, 'glass', [76, 74, 69], 0.12, 0.9, 0.4)],
      [3.8, (n) => { n('sub', 36, 0.24); n('bow', 60, 0.16, { pan: 0.3 }); n('pad', 55, 0.17, { pan: -0.5 }); n('pad', 64, 0.15, { pan: 0.5 }); }], [3.3, (n) => { n('breath', 67, 0.24, { pan: -0.2 }); n('breath', 60, 0.18, { pan: 0.3 }); }],
      ...gather('ep', [52, 55, 60, 64, 67, 72], 2.4, 0.3, 0.06, 0.17),
    ],
    open(n) { n('sub', 38, 0.34); n('bow', 50, 0.2); chord(n, 'ep', [50, 57, 64, 65], 0.24, 0.07); chord(n, 'glass', [76, 77, 81], 0.14, 0.2); n('pad', 57, 0.18, { pan: 0.4 }); n('breath', 65, 0.16); },
  },
  // head down: nothing agrees on a pitch until the light
  act4: {
    key: PIECES.act4.keys[0],
    dark(n) { n('breath', 50, 0.28, { bend: [28, -20] }); n('sub', 33, 0.16); },
    way: [
      [6.2, (n) => { n('breath', 57, 0.24, { pan: -0.4, bend: [-34, 18] }); n('sub', 40, 0.18, { bend: [0, -30] }); }], [5.2, (n) => [81, 76, 73, 69].forEach((m, k) => n('glass', m, 0.13, { at: k * 0.7, pan: 0.6 - k * 0.4, bend: [24 - 14 * k, 10 - 6 * k] }))],
      [3.6, (n) => { n('breath', 64, 0.28, { pan: 0.4, bend: [30, 0] }); n('breath', 62, 0.2, { pan: -0.3, bend: [-26, 0] }); n('pad', 57, 0.17); n('sub', 33, 0.24); }],
      ...gather('ep', [57, 64, 66, 69, 73, 78], 2.2, 0.3, 0.05, 0.15),
    ],
    open(n) { n('sub', 38, 0.34); chord(n, 'ep', [50, 57, 64, 69], 0.2, 0.08); chord(n, 'glass', [76, 81, 88], 0.15, 0.24, 0.7); n('breath', 64, 0.24, { pan: 0.3 }); n('pad', 57, 0.18, { pan: -0.4 }); n('pad', 66, 0.15, { pan: 0.4 }); },
  },
};
/** seconds after the first picture; the weight is let go at 2.5 (arrival.routes.ts, adrift) */
const AWAY: [number, (n: Play, c: Core, m: Music) => void][] = [
  [2.4, (n, c) => { c.play('st.release', { vol: 0.42, prio: 3, send: 0.2 }); n('bow', 38, 0.16, { bend: [0, -18] }); }],
  [6.5, (n) => { n('breath', 57, 0.2, { pan: -0.4 }); n('breath', 62, 0.16, { pan: 0.4 }); }],
  [205, (_n, _c, m) => m.finish()], // the score has been through all four acts: home, and quiet
];

const LEVEL = 1.5;
export class Flights {
  private name = ''; private prog: Program | null = null; private cue: Cue | null = null; private done = new Set<number>();
  /** when it was last fed, when the light opened; `gone` = it has left the dark, `open` = the light is there */
  private fed = 0; private landed = -99; private gone = false; private open = false; private breath = 0;
  constructor(private c: Core, private music: Music) {}
  /** the light has just opened */
  get landing() { return this.c.now - this.landed < 4; }
  private play(f: (n: Play) => void) {
    const now = this.c.now, key = this.cue?.key ?? 0; if (this.prog) this.music.as(this.prog, () => f((inst, midi, vel, o = {}) => this.music.note(inst, midi + key, now + (o.at ?? 0), vel, o)));
  }
  feed(f: Flying) {
    const { c, music } = this; this.fed = c.now;
    if (f.name !== this.name) {
      this.prog?.end(0.6); this.name = f.name; this.cue = CUES[f.name] ?? null; this.prog = new Program(c, 'flight', LEVEL); this.done.clear(); this.gone = this.open = false; this.breath = 232;
      if (this.cue) { music.hold(true); this.prog.to(0.72, 0.01); this.play(this.cue.dark); }
    }
    if (this.open) return;
    if (this.cue && f.light > 0.35) { this.open = true; this.landed = c.now; this.prog!.to(1, 0.05); this.play(this.cue.open); return; } // at the end of the way, or when somebody skips it
    if (f.t < 0) return;
    const first = !this.gone, cue = this.cue; this.gone = true;
    if (!cue) { // behind the credits
      AWAY.forEach(([at, go], k) => { if (f.t >= at && !this.done.has(k)) { this.done.add(k); this.play((n) => go(n, c, music)); } });
      if (f.t > this.breath) { this.breath = f.t + 9.5 + 4 * Math.random(); this.play((n) => { n('breath', 50, 0.13, { pan: -0.3 }); n('breath', Math.random() < 0.5 ? 57 : 62, 0.1, { pan: 0.4, at: 3 }); }); }
      return;
    }
    const left = f.length - f.t - 0.5; // it opens half a second before the end
    cue.way.forEach(([at, go], k) => { if (at < left || this.done.has(k)) return; this.done.add(k); if (!first || at < left + 0.3) this.play(go); }); // a short flight starts in the middle of the cue
    this.prog!.to(0.72 + 0.28 * smooth(1 - left / 9), 0.15);
  }
  /** steady clock: lets the last chord ring, then gives the stage back */
  tick() {
    if (!this.name) return; const now = this.c.now;
    if (this.open ? now - this.landed > 2.4 : now - this.fed > (this.gone ? 1.5 : 8)) { this.prog?.end(this.open ? 1.8 : 0.6); this.prog = null; this.name = ''; this.cue = null; this.music.hold(false); }
  }
}
