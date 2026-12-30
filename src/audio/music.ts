// Generative score. Each act has its own piece: chords, themes and habits are composed, the playing is improvised.
// Everything shares one falling theme (the plumb line). In Act IV it rises instead.
import type { Core } from './core';
import { glide } from './core';
import { NOTES } from './bank';
import { clamp, rng, smooth } from './dsp';

export type PieceName = 'menu' | 'act1' | 'act2' | 'act3' | 'act4' | 'ending';
interface Chord { b: number; v: number[] }
interface Motif { d: number[]; r: number[] }
interface Thread { cells: (number | null)[]; pan: number; vel: number; swell: number; phase: number; from: number }
interface Piece {
  /** seconds per step, steps per bar, bars per chord */
  step: number; bar: number; hold: number;
  scale: number[]; progs: Chord[][]; motifs: Motif[]; keys: number[];
  /** seconds of [playing, thinning out, silence] */
  breath: [number, number, number];
  gain: number;
  play(m: Music, i: number, t: number): void;
}
const ch = (b: number, ...v: number[]): Chord => ({ b, v });
const MAJOR = [0, 2, 4, 5, 7, 9, 11], LYDIAN = [0, 2, 4, 6, 7, 9, 11], DORIAN = [0, 2, 3, 5, 7, 9, 10], AEOLIAN = [0, 2, 3, 5, 7, 8, 10];
// scale steps relative to a centre tone, and lengths in steps. First entry of each list = the plumb line.
const LINE: Motif = { d: [4, 2, 1, 0, -3], r: [3, 1, 2, 2, 6] }, ANSWER: Motif = { d: [0, 1, 4, 2], r: [2, 1, 3, 6] }, SIGH: Motif = { d: [2, 1, -1], r: [2, 2, 6] };
const RISE: Motif = { d: [-3, 0, 1, 2, 4], r: [2, 2, 1, 3, 6] };

interface Note { pan?: number; /** seconds until it is faded out */ dur?: number; attack?: number; /** cents, start and end */ bend?: [number, number] }
const WET: Record<string, number> = { ep: 0.32, glass: 0.7, pluck: 0.3, bow: 0.55, pad: 0.45, breath: 0.75, sub: 0.05, drip: 0.75, perc: 0.35 };

export class Program {
  readonly dry: GainNode; readonly wet: GainNode; private strips = new Map<string, AudioNode>();
  constructor(private c: Core, readonly name: string, readonly level: number) {
    this.dry = c.ctx.createGain(); this.wet = c.ctx.createGain(); this.dry.gain.value = this.wet.gain.value = level;
    this.dry.connect(c.musicIn); this.wet.connect(c.musicVerb);
  }
  strip(inst: string): AudioNode {
    let s = this.strips.get(inst); if (s) return s;
    const g = this.c.ctx.createGain(), send = this.c.ctx.createGain(); send.gain.value = WET[inst] ?? 0.4;
    g.connect(this.dry); g.connect(send).connect(this.wet); this.strips.set(inst, (s = g)); return s;
  }
  /** share of its level */
  to(k: number, tc: number) { const t = this.c.now; glide(this.dry.gain, this.level * k, t, tc); glide(this.wet.gain, this.level * k, t, tc); }
  end(tc: number) { this.to(0, tc); setTimeout(() => { this.dry.disconnect(); this.wet.disconnect(); }, tc * 8000); }
}

export class Music {
  /** semitones above D, so that tonal effects can follow */
  key = 0;
  /** 0..1 share of the level that is solved; sentry unease; flying */
  solved = 0; tension = 0; fling = 0;
  /** the key it plays in at this moment, with what gravity did to it */
  get pitch() { return this.key + this.shift; }
  private level = 0; private prog: Program | null = null; private piece: Piece | null = null;
  private r = rng(1); private next = 0; private i = 0; private bars = 0; private bar0 = 0;
  private list: Chord[] = []; private at = 0; private wantStep = false; private lastStep = -99; private lastAccent = -99; private lastRun = -99;
  private mode: 'play' | 'thin' | 'rest' = 'play'; private until = 0; private lastNews = 0; private flying = false; private finished = false;
  motif: Motif = LINE; threads: Thread[] = []; flags: number[] = [0, 0, 0, 0]; private shift = 0; private wantShift = 0;
  private held = false; private guest: Program | null = null;
  constructor(private c: Core) {}

  // ---- control
  /** a cue takes the stage: the piece fades and waits, or comes back */
  hold(on: boolean) { if (this.held === on) return; this.held = on; this.prog?.to(on ? 0 : 1, on ? 0.7 : 0.05); if (!on && this.piece) { this.next = this.c.now + 0.5; this.section('play'); } }
  /** notes inside `f` go to another program, at the pitch they are written in */
  as(p: Program, f: () => void) { this.guest = p; f(); this.guest = null; }
  start(name: PieceName | null, seed = 1) {
    this.finished = false; this.solved = 0; this.tension = 0; this.level = 0; this.shift = this.wantShift = 0;
    const same = this.prog?.name === name;
    if (!same) { this.prog?.end(0.9); this.prog = null; this.held = false; }
    this.piece = name ? PIECES[name] : null; if (!name || !this.piece) return;
    this.r = rng(seed * 7919 + name.length + Math.floor(Math.random() * 1e6));
    this.key = this.piece.keys[seed % this.piece.keys.length];
    if (!same) this.prog = new Program(this.c, name, this.piece.gain);
    this.next = this.c.now + (same ? 1 : name === 'menu' || name === 'ending' ? 0.3 : 2.2); this.i = 0; this.bars = 0; this.lastNews = this.c.now; this.threads = [];
    this.section('play');
  }
  /** a signal came on: wake up */
  news() { this.lastNews = this.c.now; if (this.mode !== 'play') this.section('play'); }
  /** the player went through a rift: the harmony moves on */
  pass() { const t = this.c.now; if (t - this.lastStep > 1.1) { this.wantStep = true; this.lastStep = t; } }
  /** gravity turned: Act IV changes key with it */
  turn(semitones: number) { this.wantShift = semitones; this.wantStep = true; this.lastStep = this.c.now; }
  /** level solved: settle on the home chord, then let go */
  finish() { if (!this.piece || this.finished) return; this.section('play'); this.finished = true; this.solved = 1; this.level = 1; this.wantShift = 0; this.wantStep = true; this.until = this.c.now + 24; }

  private section(mode: 'play' | 'thin' | 'rest') {
    const p = this.piece!, stuck = clamp((this.c.now - this.lastNews - 150) / 400), [a, b, z] = p.breath;
    this.mode = mode;
    this.until = this.c.now + (mode === 'play' ? a * (1 - 0.4 * stuck) : mode === 'thin' ? b : z * (1 + 1.3 * stuck)) * (0.7 + 0.6 * this.r());
    if (mode !== 'play') return;
    this.list = p.progs[Math.floor(this.r() * p.progs.length)]; this.at = 0;
    const m = p.motifs[Math.floor(this.r() ** 1.4 * p.motifs.length)]; this.motif = { d: [...m.d], r: [...m.r] };
    if (this.r() < 0.6) { const k = 1 + Math.floor(this.r() * (m.d.length - 1)); this.motif.d[k] += this.r() < 0.5 ? 1 : -1; }
    this.flags = this.flags.map(() => this.r());
  }

  // ---- what pieces use
  get chord() { return this.list[this.at]; }
  /** how much is going on, 0..1 */
  get flow() { return this.mode === 'play' ? 1 : this.mode === 'thin' ? 0.4 : 0; }
  get heat() { return this.level; }
  get bar() { return this.bars; }
  get newChord() { return this.bars === this.bar0; }
  /** out-of-tune amount in cents for this piece's floating voices */
  get drift() { return 34 * (1 - smooth(this.level)); }
  rand() { return this.r(); }
  chance(p: number) { return this.r() < p; }
  one<T>(a: T[]): T { return a[Math.floor(this.r() * a.length)]; }
  note(inst: string, midi: number, t: number, vel: number, o: Note = {}) {
    const c = this.c, prog = this.guest ?? this.prog; if (!prog || vel < 0.01) return;
    let name = inst, rate = 1;
    if (NOTES[inst]) { if (!this.guest) midi += this.key + this.shift; const n = NOTES[inst].reduce((x, y) => (Math.abs(y - midi) < Math.abs(x - midi) ? y : x)); name = `${inst}.${n}`; rate = 2 ** ((midi - n) / 12); if (rate > 1.7 || rate < 0.6) return; }
    const buf = c.lib.get(c.file(name)); if (!buf) return;
    const ctx = c.ctx, s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(), at = Math.max(t, c.now + 0.005);
    s.buffer = buf; s.playbackRate.value = rate; p.pan.value = clamp(o.pan ?? 0, -0.9, 0.9);
    if (o.bend) { s.playbackRate.setValueAtTime(rate * 2 ** (o.bend[0] / 1200), at); s.playbackRate.linearRampToValueAtTime(rate * 2 ** (o.bend[1] / 1200), at + buf.duration * 0.8); }
    if (o.attack) { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vel, at + o.attack); } else g.gain.setValueAtTime(vel, at);
    if (o.dur) { g.gain.setTargetAtTime(0, at + o.dur, 0.25); s.stop(at + o.dur + 1.8); }
    s.connect(g).connect(p).connect(prog.strip(inst.split('.')[0])); s.start(at);
    s.onended = () => { s.disconnect(); g.disconnect(); p.disconnect(); };
  }
  /** nth scale tone counted from the one nearest to `centre` */
  tone(centre: number, n: number): number {
    const s = this.piece!.scale, tones: number[] = [];
    for (let o = 2; o < 9; o++) for (const x of s) tones.push(o * 12 + 2 + x); // root D
    let k = 0; tones.forEach((x, j) => { if (Math.abs(x - centre) < Math.abs(tones[k] - centre)) k = j; });
    return tones[clamp(k + n, 0, tones.length - 1)];
  }
  /** nearest chord tone in any octave */
  snap(midi: number): number { let best = midi, d = 99; for (const v of this.chord.v) for (let o = -36; o <= 36; o += 12) if (Math.abs(v + o - midi) < d) { d = Math.abs(v + o - midi); best = v + o; } return best; }
  sing(inst: string, t: number, unit: number, centre: number, vel: number, o: Note = {}, m = this.motif) {
    const root = this.snap(centre);
    m.d.forEach((d, k) => {
      const raw = this.tone(root, d), n = k === m.d.length - 1 || k === 0 ? this.snap(raw) : raw;
      this.note(inst, n, t + this.r() * 0.02, vel * (0.75 + 0.25 * this.r()) * (k === 0 ? 1 : 0.86), o); t += m.r[k] * unit;
    });
  }

  // ---- clockwork
  tick(dt: number) {
    const c = this.c, now = c.now, p = this.piece;
    this.level += (this.solved - this.level) * Math.min(1, dt * 0.5);
    const open = smooth(this.fling);
    glide(c.tone.frequency, 5600 + 1800 * this.level + 9500 * open - 2600 * clamp(this.tension), now, open > 0.3 ? 0.25 : 0.9);
    if (!p || this.held) return;
    if (this.fling > 0.55 && !this.flying && now - this.lastRun > 9 && this.list.length) { // up and away: a run over the chord
      this.lastRun = now; const v = this.chord.v; for (let k = 0; k < 6; k++) this.note('glass', v[k % v.length] + 12 * (1 + Math.floor(k / v.length)), now + 0.06 + k * 0.095, 0.16 + k * 0.018, { pan: -0.6 + k * 0.24 });
    }
    this.flying = this.fling > 0.35;
    if (this.next < now - 0.5) this.next = now + 0.1; // was paused
    while (this.next < now + 0.3) {
      const t = this.next, k = this.i % p.bar;
      if (this.wantStep && k % (p.step > 0.5 ? 1 : p.step > 0.3 ? 2 : 4) === 0) {
        this.wantStep = false; this.advance();
        const calm = clamp((t - this.lastAccent) / 6); this.lastAccent = t; // repeated passes in a rift loop soften
        if (calm > 0.15) { this.note('sub', this.chord.b - (this.chord.b > 43 ? 12 : 0), t, 0.18 * calm); this.chord.v.forEach((x, q) => this.note(p === PIECES.act3 ? 'drip' : 'glass', x + 12, t + q * 0.07, (0.15 - q * 0.02) * calm, { pan: q * 0.35 - 0.5 })); }
      } else if (k === 0) { this.bars++; if (this.bars - this.bar0 >= p.hold) this.advance(); }
      if (now > this.until && k === 0) {
        if (this.finished) this.section('rest'); else this.section(this.mode === 'play' ? 'thin' : this.mode === 'thin' ? 'rest' : 'play');
      }
      if (!this.finished || this.flow > 0) p.play(this, k, t);
      this.i++; this.next += p.step;
    }
  }
  private advance() { this.at = this.finished ? 0 : (this.at + 1) % this.list.length; this.bar0 = this.bars; this.shift = this.wantShift; }
}

// ---- helpers for keyboard-like chords
const roll = (m: Music, inst: string, t: number, vel: number, spread: number, top = 9) => m.chord.v.slice(0, top).forEach((n, k) => m.note(inst, n, t + k * spread * (0.8 + 0.4 * m.rand()), vel * (0.8 + 0.3 * m.rand()) * (k ? 0.85 : 1), { pan: -0.35 + k * 0.22 }));
/** two pad or bow voices of the chord, entering one after the other */
const swell = (m: Music, inst: string, t: number, vel: number, voices: number, lag: number, cents = 0) => {
  const v = [...m.chord.v].sort(() => m.rand() - 0.5).slice(0, voices);
  v.forEach((n, k) => m.note(inst, n, t + k * lag * (0.7 + 0.6 * m.rand()), vel, { pan: k % 2 ? 0.5 : -0.5, bend: cents ? [(m.rand() * 2 - 1) * cents, (m.rand() * 2 - 1) * cents] : undefined }));
};

const LOOM = (m: Music) => { // threads of different lengths, so the cloth never repeats
  const cell = (n: number, fill: number, lo: number, hi: number) => Array.from({ length: n }, () => (m.chance(fill) ? lo + Math.floor(m.rand() * (hi - lo + 1)) : null));
  m.threads = [
    { cells: [0, 2, 4, null, 3, 5, 4, null, 2, 1], pan: -0.45, vel: 0.3, swell: 47, phase: 1.2, from: 0 },
    { cells: [7, null, 5, null, 8, null, null], pan: 0.5, vel: 0.24, swell: 61, phase: 3.6, from: 0 },
    { cells: cell(11, 0.4, 4, 8), pan: 0.15, vel: 0.2, swell: 39, phase: 5, from: 0.3 },
    { cells: cell(13, 0.3, 8, 11), pan: -0.7, vel: 0.15, swell: 53, phase: 0.4, from: 0.6 },
  ];
};

const D1 = ch(38, 57, 61, 64, 66), D2 = ch(35, 57, 61, 62, 66), D3 = ch(43, 54, 59, 61, 66), D4 = ch(33, 55, 59, 62, 66), D5 = ch(40, 55, 59, 62, 66), D6 = ch(42, 57, 61, 64, 69), D7 = ch(38, 55, 59, 61, 66);
export const PIECES: Record<PieceName, Piece> = {
  // Intake: electric piano and glass, daylight, lots of air
  act1: {
    step: 0.46, bar: 8, hold: 2, gain: 1.5, scale: LYDIAN, keys: [0, 2, -2, 5, 0], breath: [62, 26, 20],
    progs: [[D1, D2, D3, D4], [D3, D1, D5, D6], [D2, D7, D1, D5, D3, D4], [D1, D6, D3, D3]],
    motifs: [LINE, SIGH, ANSWER],
    play(m, i, t) {
      const f = m.flow; if (!f) return;
      if (i === 0 && m.newChord) { if (m.chance(0.55 + 0.45 * f)) roll(m, 'ep', t, 0.27, m.flags[0] < 0.4 ? 0.09 : 0.025); if (m.heat > 0.2 && f > 0.5) m.note('sub', m.chord.b < 36 ? m.chord.b + 0 : m.chord.b, t, 0.3); }
      else if (i === 0 && f > 0.5 && m.chance(0.5)) m.note('ep', m.chord.b + 12, t, 0.2);
      if (i === 5 && f > 0.5 && m.chance(0.4)) { m.note('ep', m.chord.v[2], t, 0.15, { pan: 0.2 }); m.note('ep', m.chord.v[3], t + 0.46, 0.13, { pan: 0.3 }); }
      if (i === 2 && m.tension < 0.4 && m.bar % 4 === 1 && m.chance(0.72 * f)) m.sing('glass', t, 0.46, m.flags[1] < 0.5 ? 78 : 73, 0.21, { pan: 0.35 });
      if (i === 6 && m.chance(0.1 * f)) m.note('glass', m.chord.v[3] + 24, t, 0.09, { pan: -0.6 });
      if (m.heat > 0.45 && i === 0 && m.newChord && f > 0.5) swell(m, 'pad', t, 0.2, 2, 1.8);
      if (m.heat > 0.72 && f > 0.5 && m.chance(0.72)) m.note('pluck', m.chord.v[[0, 2, 1, 3, 2, 0, 3, 1][i]] + 12, t, 0.13 + (i % 4 ? 0 : 0.05), { pan: i % 2 ? 0.55 : -0.55 });
    },
  },
  // The Loom: interlocking clockwork threads
  act2: {
    step: 0.172, bar: 16, hold: 4, gain: 1.6, scale: DORIAN, keys: [2, 0, -3, 4, -1], breath: [70, 22, 18],
    progs: [[ch(38, 57, 60, 62, 65), ch(38, 59, 62, 64, 67), ch(41, 57, 60, 64, 67), ch(43, 59, 62, 65, 69)], [ch(38, 57, 60, 64, 65), ch(36, 55, 59, 62, 64), ch(34, 57, 62, 64, 65), ch(33, 55, 60, 62, 64)], [ch(43, 58, 62, 65, 69), ch(38, 57, 60, 64, 65), ch(40, 55, 59, 62, 67), ch(33, 57, 60, 62, 67)]],
    motifs: [SIGH, LINE, ANSWER],
    play(m, i, t) {
      if (!m.threads.length) LOOM(m);
      const f = m.flow; if (!f) return;
      const v = m.chord.v, n = m.bar * 16 + i;
      if (i === 0 && m.bar % 3 === 0) { const w = m.one(m.threads), k = Math.floor(m.rand() * w.cells.length); w.cells[k] = w.cells[k] === null ? 3 + Math.floor(m.rand() * 6) : m.chance(0.4) ? null : w.cells[(k + 2) % w.cells.length]; }
      for (const w of m.threads) {
        const x = w.cells[n % w.cells.length]; if (x === null || (w.from > 0 && m.heat < w.from)) continue;
        const s = smooth((Math.sin((t / w.swell) * 6.283 + w.phase) + 0.75) / 1.5) * f; if (s < 0.08) continue;
        m.note('pluck', v[x % 4] + 12 * Math.floor(x / 4) - (x < 4 ? 0 : 0), t + (i % 2 ? 0.012 : 0), w.vel * s * (0.72 + 0.28 * m.rand()) * (n % 4 === 0 ? 1.15 : 0.9), { pan: w.pan });
      }
      if (i === 0 && m.newChord) { m.note('pluck', m.chord.b, t, 0.34); m.note('sub', m.chord.b, t, 0.22 * f); if (f > 0.5) swell(m, 'pad', t, 0.12 + 0.08 * m.heat, 2, 2); }
      if (i === 10 && f > 0.5 && m.bar % 2 && m.chance(0.6)) m.note('pluck', m.chord.b + 12, t, 0.22);
      if (f > 0.5 && m.heat > 0.15) { // the machine
        const run = smooth(Math.sin(t / 11 + 1) * 1.4) * smooth(Math.sin(t / 4.7) + 0.9); // the shuttle works in bursts and rests
        if ((i === 4 || i === 12) && run > 0.1) m.note('perc.shuttle', 0, t, 0.17 * run, { pan: i === 4 ? -0.75 : 0.75 });
        if (m.heat > 0.4 && (i * 5 + m.bar * 3) % 16 < 5 && i % 2 === 0 && m.chance(0.7)) m.note('perc.tick', 0, t, 0.09 + 0.05 * m.rand(), { pan: 0.3 });
        if (m.heat > 0.6 && (i === 0 || i === 7)) m.note('perc.thock', 0, t, 0.2);
      }
      if (i === 0 && m.bar % 8 === 4 && m.tension < 0.4 && m.chance(0.6 * f)) m.sing('glass', t, 0.344, 74, 0.15, { pan: 0.2 });
    },
  },
  // Undercroft: slow, damp, bowed, a little out of tune with itself
  act3: {
    step: 1.02, bar: 8, hold: 1, gain: 1.15, scale: AEOLIAN, keys: [-2, 0, -4, 1, -5], breath: [75, 30, 26],
    progs: [[ch(38, 53, 57, 64), ch(41, 53, 57, 60), ch(36, 52, 55, 64), ch(43, 50, 58, 62)], [ch(38, 50, 57, 65), ch(34, 50, 58, 65), ch(43, 50, 58, 69), ch(33, 52, 57, 64)], [ch(38, 53, 60, 64), ch(39, 55, 58, 62), ch(38, 53, 57, 62), ch(36, 55, 60, 64)]],
    motifs: [LINE, SIGH],
    play(m, i, t) {
      const f = m.flow; if (!f) return;
      const off = () => (m.rand() * 2 - 1) * 13;
      if (i === 0) { m.note('bow', m.chord.b, t, 0.3 * (0.5 + 0.5 * f), { bend: [off(), off() - 6] }); if (f > 0.5) m.note('sub', m.chord.b, t + 0.3, 0.16); }
      if (i === 2 && m.chance(0.85 * f)) m.note('bow', m.chord.v[0], t + m.rand(), 0.2, { pan: -0.45, bend: [off(), off()] });
      if (i === 4 && m.chance((0.45 + 0.4 * m.heat) * f)) m.note('bow', m.chord.v[1] + (m.flags[0] < 0.3 ? 12 : 0), t + m.rand(), 0.16, { pan: 0.45, bend: [off(), off() - 9] });
      if (m.chance(0.16 * f)) { const n = m.snap(m.one([69, 74, 77, 81])); [0, 0.77, 1.54].forEach((d, k) => m.note('drip', n, t + d, 0.2 * 0.42 ** k, { pan: 0.7 - k * 0.6 })); }
      if (m.heat > 0.25 && i === 1 && m.bar % 3 === 1 && m.tension < 0.4 && m.chance(0.8 * f)) m.sing('ep', t, 0.68, 62, 0.19, { pan: 0.15, bend: [6, -10] });
      if (m.heat > 0.6 && i === 0 && f > 0.5) swell(m, 'pad', t + 1, 0.17, 2, 2);
      if (m.heat > 0.8 && f > 0.5 && i % 2 === 1 && m.chance(0.5)) m.note('drip', m.chord.v[(i >> 1) % m.chord.v.length] + 12, t, 0.13, { pan: m.rand() - 0.5 });
    },
  },
  // Unplumbed: no pulse, no floor. Tuning wanders until the chamber is solved
  act4: {
    step: 0.95, bar: 9, hold: 1, gain: 0.95, scale: LYDIAN, keys: [-1, 3, 0, -4, 2], breath: [80, 26, 22],
    progs: [[ch(38, 52, 57, 64, 69), ch(36, 54, 59, 64, 71), ch(40, 54, 61, 66, 71), ch(35, 52, 59, 66, 69)], [ch(38, 50, 57, 64, 68), ch(42, 52, 57, 61, 68), ch(33, 52, 59, 61, 66), ch(38, 54, 57, 64, 73)]],
    motifs: [RISE, { d: [0, 4, 1, 5], r: [3, 2, 3, 6] }],
    play(m, i, t) {
      const f = m.flow; if (!f) return;
      const c = m.drift, w = (k = 1): [number, number] => [(m.rand() * 2 - 1) * c * k, (m.rand() * 2 - 1) * c * k];
      if (i === 0) { m.note('breath', m.chord.v[0] + (m.flags[1] < 0.6 ? 12 : 0), t, 0.34, { pan: -0.3, bend: w() }); m.note('sub', m.chord.b, t + 0.4, 0.24 * f, { bend: w(0.4) }); }
      if (i === 2 && m.chance(f)) m.note('breath', m.chord.v[1], t, 0.3, { pan: 0.4, bend: w() });
      if (i === 5 && m.chance(0.8 * f)) m.note('breath', m.chord.v[2] + (m.flags[2] < 0.5 ? 12 : 0), t + m.rand(), 0.22, { pan: m.rand() - 0.5, bend: w(1.3) });
      if (i === 3 && f > 0.5 && m.chance(0.35 + 0.65 * m.heat)) swell(m, 'pad', t, 0.12 + 0.12 * m.heat, 2, 2.6, c);
      if (i === 1 && m.bar % 3 === 1 && m.tension < 0.4 && m.chance(0.8 * f)) m.sing('glass', t, 0.57, 74, 0.2, { pan: -0.3, bend: w(0.7) });
      if (m.chance(0.09 * f)) { const n = m.one(m.chord.v) + 24, b = w(0.8); for (let k = 0; k < 4; k++) m.note('glass', n, t + k * (0.5 - 0.07 * k), 0.13 * 0.6 ** k, { pan: -0.8 + 0.5 * k, bend: b }); }
      if (m.heat > 0.5 && f > 0.5 && i % 3 === 0) m.note('ep', m.chord.v[(i / 3 + m.bar) % 4] + (m.chance(0.3) ? 12 : 0), t, 0.17, { pan: 0.4 - i * 0.1, bend: w(0.3) });
    },
  },
  menu: {
    step: 0.5, bar: 8, hold: 2, gain: 1.7, scale: MAJOR, keys: [0], breath: [96, 24, 9],
    progs: [[D1, D2, ch(43, 55, 59, 62, 66), ch(33, 57, 59, 62, 64)], [ch(43, 55, 59, 62, 66), ch(42, 57, 61, 62, 66), D5, ch(33, 55, 59, 62, 64)]],
    motifs: [LINE],
    play(m, i, t) {
      const f = m.flow; if (!f) return;
      if (i === 0 && m.newChord) { roll(m, 'ep', t, 0.26, 0.05); m.note('sub', m.chord.b, t, 0.3 * f); if (f > 0.5) swell(m, 'pad', t, 0.17, 2, 1.6); }
      if (i === 4 && f > 0.5 && m.chance(0.6)) m.note('ep', m.chord.b + 19, t, 0.16);
      if (i === 0 && m.bar % 4 === 2 && f > 0.5) m.sing('glass', t, 0.5, 74, 0.25, { pan: 0.25 }, LINE);
      if (i === 4 && m.bar % 8 === 5 && f > 0.5) m.sing('ep', t, 0.5, 69, 0.2, { pan: -0.25 }, ANSWER);
    },
  },
  // everything the acts brought, in tune at last
  ending: {
    step: 0.42, bar: 8, hold: 2, gain: 1.3, scale: MAJOR, keys: [0], breath: [230, 30, 8],
    progs: [[ch(38, 57, 61, 64, 66), ch(43, 55, 59, 62, 66), ch(35, 57, 61, 62, 66), ch(33, 57, 59, 62, 64), ch(43, 59, 62, 66, 69), ch(42, 57, 61, 64, 66), ch(40, 55, 59, 62, 66), ch(33, 55, 59, 61, 64)]],
    motifs: [LINE],
    play(m, i, t) {
      const f = m.flow, b = m.bar; if (!f) return; const act = b < 16 ? 1 : b < 32 ? 2 : b < 48 ? 3 : 4;
      if (i === 0 && m.newChord) { roll(m, 'ep', t, 0.26, 0.04); m.note('sub', m.chord.b, t, 0.32); swell(m, 'pad', t, act > 1 ? 0.2 : 0.13, act > 2 ? 3 : 2, 1.2); if (act > 2) m.note('bow', m.chord.b + (m.chord.b < 36 ? 12 : 0), t, 0.17); }
      if (act > 1) { const w = [0, 2, 4, 3, 5, 4, 6, 2][(i + b * 3) % 8]; m.note('pluck', m.chord.v[w % 4] + 12 * Math.floor(w / 4), t, 0.15 + (i % 4 ? 0 : 0.05), { pan: i % 2 ? 0.5 : -0.5 }); if (act > 2 && i % 2 === 0) m.note('pluck', m.chord.v[(i / 2 + b) % 4] + 12, t + 0.21, 0.11, { pan: 0.2 }); }
      if (i === 0 && b % 4 === 1) m.sing('glass', t, 0.42, act % 2 ? 74 : 78, 0.26, { pan: 0.3 }, LINE);
      if (i === 0 && b % 4 === 3 && act > 1) m.sing('glass', t, 0.42, 73, 0.2, { pan: -0.3 }, act === 4 ? RISE : ANSWER);
      if (act === 4 && i === 2 && b % 2) m.note('breath', m.chord.v[1] + 12, t, 0.2);
    },
  },
};
