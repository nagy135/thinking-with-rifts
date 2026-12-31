// Mixer graph, room reverb and the pool of positioned sounds.
import type { Vector3 } from 'three';
import { VARIANTS } from './bank';
import type { Library } from './library';
import { type Path, Space } from './space';

export interface Volumes { master: number; music: number; sfx: number; voice: number }

/** ramp without zipper noise or clicks */
export const glide = (p: AudioParam, v: number, now: number, tc = 0.03) => { p.setTargetAtTime(v, now, tc); };

/** filter whose coefficients follow automation once per block instead of once per sample: a large saving, inaudible here */
export const lowpass = (ctx: BaseAudioContext, f: number, q: number) => {
  const b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.Q.value = q;
  for (const p of [b.frequency, b.Q, b.gain, b.detune]) try { p.automationRate = 'k-rate'; } catch { /* not supported: just costs more */ }
  b.frequency.value = Math.min(f, ctx.sampleRate * 0.46); return b;
};

/** gain + tone + pan for one path from a source to the ear */
class Leg {
  readonly gain: GainNode; readonly lp: BiquadFilterNode; readonly pan: StereoPannerNode;
  private g = -1; private f = -1; private x = -9;
  constructor(c: Core, src: AudioNode, dst: AudioNode) {
    this.gain = c.ctx.createGain(); this.gain.gain.value = 0; this.lp = lowpass(c.ctx, 8000, 0.4); this.pan = c.ctx.createStereoPanner();
    src.connect(this.lp).connect(this.gain).connect(this.pan).connect(dst);
  }
  set(g: number, f: number, pan: number, now: number, first: boolean) {
    if (first) { this.gain.gain.value = g; this.lp.frequency.value = f; this.pan.pan.value = pan; this.g = g; this.f = f; this.x = pan; return; }
    if (Math.abs(g - this.g) > 0.004 * (1 + this.g)) glide(this.gain.gain, (this.g = g), now, 0.035);
    if (Math.abs(f - this.f) > 0.03 * this.f) glide(this.lp.frequency, (this.f = f), now, 0.05);
    if (Math.abs(pan - this.x) > 0.015) glide(this.pan.pan, (this.x = pan), now, 0.035);
  }
  drop() { this.gain.disconnect(); this.lp.disconnect(); this.pan.disconnect(); }
}

export interface PlayOpts {
  vol?: number; rate?: number; /** absent = in the player's head */ pos?: Vector3; pan?: number;
  /** distance at which it is at full level */ ref?: number; max?: number; /** reverb amount */ send?: number;
  /** 0..3, low ones get stolen first */ prio?: number; delay?: number; loop?: boolean; /** skip if the same sound started less than this many seconds ago */ gap?: number;
  /** follow a moving source */ follow?: Vector3; fadeIn?: number;
  /** whose sound it is: `gap` counts for each on their own */ who?: string;
}

/** A sounding thing with a place in the world. */
export class Emitter {
  readonly src: AudioBufferSourceNode; readonly out: GainNode; private send: GainNode; private legs: Leg[] = [];
  readonly pos: Vector3 | null; private ref: number; private max: number; private sendAmt: number; readonly prio: number;
  vol: number; dead = false; readonly started: number; loud = 1; private first = true;
  constructor(private c: Core, readonly name: string, buf: AudioBuffer, o: PlayOpts) {
    const { ctx } = c, now = ctx.currentTime, at = now + (o.delay ?? 0);
    this.started = at; this.vol = o.vol ?? 1; this.pos = o.follow ?? (o.pos ? o.pos.clone() : null); this.ref = o.ref ?? 2.5; this.max = o.max ?? 45; this.sendAmt = o.send ?? 0.5; this.prio = o.prio ?? 1;
    this.src = ctx.createBufferSource(); this.src.buffer = buf; this.src.playbackRate.value = o.rate ?? 1; this.src.loop = !!o.loop;
    this.out = ctx.createGain(); this.send = ctx.createGain(); this.send.gain.value = 0;
    this.src.connect(this.out); this.out.connect(this.send).connect(c.verbIn);
    const f = o.fadeIn ?? 0; this.out.gain.setValueAtTime(f ? 0 : this.vol, now); if (f) this.out.gain.setTargetAtTime(this.vol, at, f / 3);
    if (this.pos) { this.legs.push(new Leg(c, this.out, c.world)); this.update(); }
    else {
      this.send.gain.value = this.sendAmt;
      if (o.pan) { const p = ctx.createStereoPanner(); p.pan.value = o.pan; this.out.connect(p).connect(c.world); } else this.out.connect(c.world);
    }
    this.src.onended = () => this.free();
    this.src.start(at, o.loop ? Math.random() * buf.duration : 0);
  }
  private tone(p: Path): number {
    // walls and distance take the top off; behind the head slightly duller
    return Math.max(260, 19000 * Math.exp(-p.dist / 38) * (1 - 0.94 * p.block ** 0.7) * (1 - 0.35 * p.behind));
  }
  private att(p: Path): number {
    const d = Math.max(this.ref, p.dist), roll = this.ref / (this.ref + 0.9 * (d - this.ref)), edge = Math.min(1, Math.max(0, (this.max - d) / (this.max * 0.25)));
    return roll * edge * (1 - 0.62 * p.block);
  }
  update() {
    if (!this.pos || this.dead) return;
    const s = this.c.space, now = this.c.ctx.currentTime, first = this.first; this.first = false;
    if (!s.world) return;
    s.solve(this.pos);
    const a = this.att(s.direct), m = s.mix, gd = a * Math.cos((m * Math.PI) / 2);
    let gv = 0;
    this.legs[0].set(gd, this.tone(s.direct), s.direct.pan, now, first);
    if (m > 0 || this.legs[1]) {
      const fresh = !this.legs[1]; if (fresh) this.legs.push(new Leg(this.c, this.out, this.c.world));
      gv = m > 0 ? this.att(s.via) * Math.sin((m * Math.PI) / 2) : 0;
      if (fresh && !first) this.legs[1].set(0, this.tone(s.via), s.via.pan, now, true); // appears mid-sound: fade up
      this.legs[1].set(gv, m > 0 ? this.tone(s.via) : 2000, m > 0 ? s.via.pan : 0, now, fresh && first);
    }
    const g = Math.hypot(gd, gv); this.loud = g * this.vol;
    const w = this.sendAmt * Math.sqrt(g) * (g > 0 ? Math.min(1, 0.35 + g) : 0);
    if (first) this.send.gain.value = w; else glide(this.send.gain, w, now, 0.06);
  }
  setVol(v: number, tc = 0.08) { if (Math.abs(v - this.vol) > 0.003) { this.vol = v; glide(this.out.gain, v, this.c.ctx.currentTime, tc); } }
  setRate(r: number, tc = 0.1) { glide(this.src.playbackRate, r, this.c.ctx.currentTime, tc); }
  stop(fade = 0.05) {
    if (this.dead) return;
    const now = this.c.ctx.currentTime; this.out.gain.cancelScheduledValues(now); glide(this.out.gain, 0, now, fade / 4);
    try { this.src.stop(now + fade * 1.6); } catch { /* already stopped */ }
  }
  private free() { this.dead = true; this.src.disconnect(); this.out.disconnect(); this.send.disconnect(); for (const l of this.legs) l.drop(); }
}

export class Core {
  readonly space = new Space();
  /** positioned sounds and everything in the player's head */
  readonly world: GainNode; readonly verbIn: GainNode; readonly sfx: GainNode; readonly music: GainNode; readonly voice: GainNode;
  /** music passes: duck (voice, big moments) -> tone (opens in flings) */
  readonly musicIn: GainNode; readonly musicVerb: GainNode; readonly duck: GainNode; readonly tone: BiquadFilterNode;
  private sfxTone: BiquadFilterNode; private sfxDuck: GainNode; private master: GainNode; private fade: GainNode;
  private rooms: { in: GainNode; conv: ConvolverNode; name: string; on: boolean; quiet: number }[] = [];
  private verbTone: BiquadFilterNode; private pool: Emitter[] = []; private last = new Map<string, number>(); private pick = new Map<string, number>();
  /** the world is the space station: its own sounds stand in where there are any, see station.ts */
  station = false;
  file(name: string) { return this.station && VARIANTS.has(`st.${name}`) ? `st.${name}` : name; }
  constructor(readonly ctx: BaseAudioContext, readonly lib: Library) {
    const G = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; }, LP = (f: number) => lowpass(ctx, f, 0.3);
    // ---- output: volume -> glue compressor -> soft ceiling
    this.master = G(0.8); this.fade = G(1);
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.knee.value = 8; comp.ratio.value = 6; comp.attack.value = 0.004; comp.release.value = 0.22;
    // 0.25 = range of the curve below, 0.75 = takes back most of the make-up gain browsers build into the compressor
    const pre = G(0.25 * 0.75), ceil = ctx.createWaveShaper(), n = 4097, curve = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 8 - 4, m = Math.abs(x); curve[i] = Math.sign(x) * (m < 0.7 ? m : 0.7 + 0.25 * Math.tanh((m - 0.7) / 0.25)); }
    ceil.curve = curve;
    this.master.connect(comp).connect(pre).connect(ceil).connect(this.fade).connect(ctx.destination);
    // ---- effects
    this.sfx = G(1); this.sfxDuck = G(1); this.sfxTone = LP(20000); this.world = G(1);
    this.world.connect(this.sfxTone).connect(this.sfxDuck).connect(this.sfx).connect(this.master);
    this.verbIn = G(1); this.verbTone = LP(7000); this.verbTone.connect(this.sfxTone);
    for (const name of ['ir.closet', 'ir.chamber', 'ir.hall', 'ir.void']) {
      const conv = ctx.createConvolver(), g = G(0); 
      g.connect(conv).connect(this.verbTone); this.rooms.push({ in: g, conv, name, on: false, quiet: 0 });
    }
    // ---- music
    this.music = G(1); this.duck = G(1); this.tone = LP(5200); this.musicIn = G(1); this.musicVerb = G(1);
    const mv = ctx.createConvolver(); this.rooms.push({ in: this.musicVerb, conv: mv, name: 'ir.music', on: true, quiet: 0 });
    this.musicIn.connect(this.tone); this.musicVerb.connect(mv).connect(this.tone); this.tone.connect(this.duck).connect(this.music).connect(this.master);
    this.voice = G(1); this.voice.connect(this.master);
    const ir = (name: string) => { const r = this.rooms.find((x) => x.name === name); if (r && !r.conv.buffer) r.conv.buffer = lib.get(name); };
    lib.attach(ctx); for (const r of this.rooms) ir(r.name); lib.onReady(ir);
  }
  get now() { return this.ctx.currentTime; }
  volumes(v: Volumes) {
    const t = this.now, c = (x: number) => Math.max(0, Math.min(1, x)) ** 1.6; // perceptual taper
    glide(this.master.gain, c(v.master), t); glide(this.music.gain, c(v.music), t); glide(this.sfx.gain, c(v.sfx), t); glide(this.voice.gain, c(v.voice), t);
  }
  /** fade everything (tab hidden) */
  curtain(open: boolean) { glide(this.fade.gain, open ? 1 : 0, this.now, open ? 0.12 : 0.012); }
  /** world under a pillow: pause menu, near death */
  muffle(amount: number) { glide(this.sfxTone.frequency, 20000 * (0.02 ** amount), this.now, 0.08); }
  duckSfx(v: number, tc = 0.12) { glide(this.sfxDuck.gain, v, this.now, tc); }

  /** seconds since a sound last started */
  since(name: string) { return this.now - (this.last.get(name) ?? -1e9); }
  play(name: string, o: PlayOpts = {}): Emitter | null {
    const now = this.now, key = o.who ? name + o.who : name;
    if (o.gap && now - (this.last.get(key) ?? -9) < o.gap) return null;
    let file = this.file(name); const v = VARIANTS.get(file) ?? 1;
    if (v > 1) { let k = Math.floor(Math.random() * (v - 1)); if (k >= (this.pick.get(name) ?? v)) k++; this.pick.set(name, k); file += `.${k}`; } // never the same variant twice
    const buf = this.lib.get(file); if (!buf) return null;
    this.last.set(key, now);
    const e = new Emitter(this, name, buf, o);
    if (e.pos && !o.loop && e.loud < 0.004) { e.stop(0.01); return null; }
    this.pool.push(e);
    const shots = this.pool.filter((x) => !x.src.loop && !x.dead);
    if (shots.length > 28) { let worst = shots[0]; for (const x of shots) if (x !== e && (x.prio < worst.prio || (x.prio === worst.prio && x.started < worst.started))) worst = x; worst.stop(0.03); this.pool.splice(this.pool.indexOf(worst), 1); }
    return e;
  }
  update(dt: number, act: number) {
    this.space.listen(dt);
    this.pool = this.pool.filter((e) => !e.dead);
    for (const e of this.pool) e.update();
    // one room at a time (convolution is the one expensive thing here), crossfaded when the typical wall distance says so
    const s = Math.log2(Math.max(1, this.space.size)), t = this.now, want = s < 1.35 ? 0 : s < 2.15 ? 1 : s < 3.1 ? 2 : 3;
    if (want !== this.inRoom && Math.abs(s - [1.35, 2.15, 3.1][Math.min(want, this.inRoom)]) > 0.12) this.inRoom = want;
    [0.55, 0.6, 0.62, 0.7].forEach((g, q) => this.room(q, q === this.inRoom ? g : 0, t));
    glide(this.verbTone.frequency, this.station ? 6200 : [7000, 7500, 6500, 3600, 5200][act] ?? 7000, t, 0.5);
  }
  private inRoom = 1;
  /** rooms that are not heard are unplugged. Only inputs are faded, so their tails still ring out. */
  private room(k: number, g: number, t: number) {
    const r = this.rooms[k];
    if (g > 0.02) { r.quiet = 0; if (!r.on) { r.on = true; this.verbIn.connect(r.in); } } else { g = 0; if (r.on && ++r.quiet > 90) { r.on = false; this.verbIn.disconnect(r.in); } }
    glide(r.in.gain, g, t, 0.2);
  }
  clear(fade = 0.25) { for (const e of this.pool) e.stop(fade); this.pool = []; }
  get voices() { return this.pool.length; }
}
