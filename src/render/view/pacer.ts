/**
 * Frames in even steps. Finds out how fast the screen is; where the machine cannot keep up with a fast one it draws every second refresh instead:
 * a steady 60 is easier on the eyes than 120 with holes in it.
 */
export class Pacer {
  /** seconds between two refreshes of the screen */
  interval = 1 / 60;
  /** draw every n-th refresh */
  every = 1;
  /** share of pictures that came later than planned, smoothed over about a second */
  late = 0;
  private known = false; private ring: number[] = []; private n = 0; private bad = 0; private rest = 0; private since = 0; private patience = 10;
  /** the window may be on another screen now */
  reset() { this.known = false; this.ring = []; this.every = 1; this.late = this.bad = this.rest = this.n = 0; this.patience = 10; }
  /** milliseconds one picture may take */
  get budget() { return this.interval * this.every * 1000; }
  /** once per refresh, `raw` = seconds since the last one. False: leave this one out. `spent`: the picture cannot get cheaper by resolution any more */
  tick(raw: number, playing: boolean, gpuMs: number, spent: boolean): boolean {
    this.n++; this.since += raw; const draw = this.since >= this.interval * (this.every - 0.5), missed = this.since > this.interval * (this.every + 0.5); // by time, not by count: a late picture must not shift the beat
    if (raw > 0.003 && raw < 0.05) {
      this.ring.push(raw); if (this.ring.length > 48) this.ring.shift();
      if (this.ring.length >= 32 && this.n % 16 === 0) { const q = [...this.ring].sort((a, b) => a - b)[this.ring.length >> 2]; this.interval = this.known ? Math.min(this.interval, q) : q; this.known = true; }
    }
    if (this.known && raw < 0.12 && draw) this.late += ((missed ? 1 : 0) - this.late) * (1 - Math.exp(-this.since));
    if (playing && this.known && raw < 0.12) {
      this.rest += raw;
      const helpless = spent || (gpuMs > 0 && gpuMs < this.budget * 0.8); // the processor is the one that is late
      this.bad = this.late > 0.1 && helpless ? this.bad + raw : Math.max(0, this.bad - raw);
      if (this.bad > 2 && this.interval * (this.every + 1) < 1 / 55) { this.every++; this.bad = this.late = this.rest = 0; this.patience = Math.min(600, this.patience * 2); }
      else if (this.every > 1 && this.rest > this.patience && this.late < 0.02) // just try: the time the GPU reports at the slower pace is no guide, see scaler.ts
        { this.every--; this.bad = this.late = this.rest = 0; }
    }
    if (draw) this.since = 0; return draw;
  }
}
