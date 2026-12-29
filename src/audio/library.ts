import type { Clip } from './dsp';
import { RECIPES } from './bank';
import './station';

/** Holds rendered sounds and hands them out as AudioBuffers. Works before everything is rendered: missing sounds are just silent. */
export class Library {
  private clips = new Map<string, Clip>();
  private buffers = new Map<string, AudioBuffer>();
  private ctx: BaseAudioContext | null = null;
  private listeners: ((name: string) => void)[] = [];
  private workers: Worker[] = [];
  readonly ready: Promise<void>;

  constructor(inline = false) {
    // rooms and short effects first, long instrument samples last
    const weight = (n: string) => (/^(ir|(st\.)?(step|shoot|charge|rift|ui|jump|land|pass))/.test(n) ? 0 : /^(st\.)?(ep|glass|pad|bow|breath|pluck|sub|drip)\./.test(n) ? 2 : 1);
    const names = [...RECIPES.keys()].sort((a, b) => weight(a) - weight(b));
    this.ready = inline || typeof Worker === 'undefined' ? this.renderHere(names) : this.renderAway(names).catch(() => this.renderHere(names.filter((n) => !this.has(n))));
  }
  private async renderHere(names: string[]): Promise<void> {
    let t = performance.now();
    for (const n of names) { this.put(n, RECIPES.get(n)!()); if (performance.now() - t > 8) { await new Promise((r) => setTimeout(r)); t = performance.now(); } }
  }
  private renderAway(names: string[]): Promise<void> {
    const N = 2;
    return Promise.all(Array.from({ length: N }, (_, k) => new Promise<void>((ok, fail) => {
      const w = new Worker(new URL('./bank.worker.ts', import.meta.url), { type: 'module' });
      this.workers.push(w);
      w.onmessage = (e: MessageEvent<{ name?: string; clip?: Clip; done?: boolean }>) => { if (e.data.done) { w.terminate(); ok(); } else this.put(e.data.name!, e.data.clip!); };
      w.onerror = (e) => { w.terminate(); fail(e); };
      w.postMessage(names.filter((_, i) => i % N === k));
    }))).then(() => undefined);
  }
  private has(n: string) { return this.clips.has(n) || this.buffers.has(n); }
  private put(name: string, clip: Clip) { this.clips.set(name, clip); if (this.ctx) this.get(name); for (const f of this.listeners) f(name); }
  onReady(f: (name: string) => void) { this.listeners.push(f); }
  attach(ctx: BaseAudioContext) { this.ctx = ctx; for (const n of [...this.clips.keys()]) this.get(n); }
  get(name: string): AudioBuffer | null {
    const have = this.buffers.get(name); if (have) return have;
    const c = this.clips.get(name); if (!c || !this.ctx) return null;
    if (name.startsWith('ir.') && c.sr !== this.ctx.sampleRate) { // convolvers refuse foreign sample rates
      const k = c.sr / this.ctx.sampleRate;
      c.ch = c.ch.map((d) => Float32Array.from({ length: Math.floor((d.length - 1) / k) }, (_, i) => { const x = i * k, j = Math.floor(x); return d[j] + (d[j + 1] - d[j]) * (x - j); })); c.sr = this.ctx.sampleRate;
    }
    const b = this.ctx.createBuffer(c.ch.length, c.ch[0].length, c.sr);
    c.ch.forEach((d, i) => b.copyToChannel(d as Float32Array<ArrayBuffer>, i));
    this.buffers.set(name, b); this.clips.delete(name); // the copy lives in the AudioBuffer now
    return b;
  }
}
