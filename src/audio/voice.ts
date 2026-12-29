// PLUMB speaks through the building's old speakers: slightly narrow, close, with a touch of the room.
import type { StoryLine } from '../render/contracts';
import type { Core } from './core';
import { glide } from './core';

const story = import.meta.glob<{ LINES?: Record<string, StoryLine> }>('../story/index.ts');
let lines: Promise<Record<string, StoryLine>> | null = null;
const getLines = (): Promise<Record<string, StoryLine>> => (lines ??= (Object.values(story)[0]?.() ?? Promise.resolve({ LINES: undefined })).then((m) => m.LINES ?? {}, () => ({})));
/** reading time for lines without a recording */
export const reading = async (line: string) => estimate((await getLines())[line]?.text);
const estimate = (text: string | undefined) => (text ? Math.max(1.4, 0.7 + text.length / 15) : 2.5);

export class Voice {
  /** true while a line is heard, for ducking */
  speaking = false;
  private chain: AudioNode; private cache = new Map<string, Promise<AudioBuffer | null>>();
  private tail: Promise<void> = Promise.resolve(); private waiting = 0; private gen = 0; private cut: (() => void) | null = null;
  constructor(private c: Core) {
    const { ctx } = c, f = (type: BiquadFilterType, freq: number, gain = 0, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = freq; b.gain.value = gain; b.Q.value = q; return b; };
    const hp = f('highpass', 130), body = f('peaking', 420, -2), pres = f('peaking', 2700, 3), lp = f('lowpass', 9500), comp = ctx.createDynamicsCompressor(), room = ctx.createGain(), out = ctx.createGain();
    comp.threshold.value = -24; comp.ratio.value = 3; comp.knee.value = 12; comp.attack.value = 0.006; comp.release.value = 0.16; room.gain.value = 0.1; out.gain.value = 0.4; // 0.4 undoes the compressor's built-in make-up gain
    hp.connect(body).connect(pres).connect(lp).connect(comp).connect(out).connect(c.voice); out.connect(room).connect(c.verbIn);
    this.chain = hp;
  }
  private load(line: string): Promise<AudioBuffer | null> {
    let p = this.cache.get(line);
    if (!p) {
      p = fetch(`${import.meta.env.BASE_URL}voice/${encodeURIComponent(line)}.mp3`).then(async (r) => {
        if (!r.ok || /html/.test(r.headers.get('content-type') ?? '')) return null; // dev servers answer missing files with the index page
        return this.c.ctx.decodeAudioData(await r.arrayBuffer());
      }).catch(() => null);
      this.cache.set(line, p); if (this.cache.size > 12) this.cache.delete(this.cache.keys().next().value!);
    }
    return p;
  }
  /** Lines queue behind each other. More than two waiting: the newest is dropped. */
  say(line: string, onStart?: (s: number) => void): Promise<void> {
    if (this.waiting > 2) return Promise.resolve();
    const gen = this.gen; this.waiting++; void this.load(line);
    const run = this.tail.then(async () => { if (gen === this.gen) await this.speak(line, gen, onStart); }).finally(() => { if (gen === this.gen) this.waiting--; });
    this.tail = run.catch(() => undefined);
    return this.tail;
  }
  private async speak(line: string, gen: number, onStart?: (s: number) => void): Promise<void> {
    const [buf, L] = await Promise.all([this.load(line), getLines()]);
    if (gen !== this.gen) return;
    if (!buf) { const s = estimate(L[line]?.text); onStart?.(s); await new Promise<void>((ok) => { const t = setTimeout(ok, s * 1000); this.cut = () => { clearTimeout(t); ok(); }; }); this.cut = null; return; }
    const { ctx } = this.c, src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = buf; src.connect(g).connect(this.chain);
    this.speaking = true; onStart?.(buf.duration);
    await new Promise<void>((ok) => {
      let guard = 0;
      const end = () => { clearTimeout(guard); src.disconnect(); g.disconnect(); ok(); };
      // a stalled audio device never reports the end: do not keep the story waiting. A suspended context (hidden tab) is fine.
      const watch = (s: number) => { guard = window.setTimeout(() => (ctx.state === 'suspended' ? watch(1) : end()), s * 1000); }; watch(buf.duration + 4);
      src.onended = end; src.start(ctx.currentTime + 0.12);
      this.cut = () => { const t = ctx.currentTime; glide(g.gain, 0, t, 0.02); try { src.stop(t + 0.12); } catch { end(); } clearTimeout(guard); ok(); };
    });
    if (gen === this.gen) { this.speaking = false; this.cut = null; }
  }
  stop() { this.gen++; this.waiting = 0; this.speaking = false; this.cut?.(); this.cut = null; this.tail = Promise.resolve(); }
}
