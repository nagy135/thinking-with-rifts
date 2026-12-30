// Dynamic resolution: moves the render scale in small steps. What counts is whether pictures come late. The time the GPU reports says little by itself:
// a chip with time to spare lowers its clock and then takes 18 ms for a picture it could do in 6. A short time is proof of room, a long one is no proof of load.
export class ResolutionScaler {
  scale = 1; min = 0.55; max = 1; enabled = true;
  /** smoothed GPU milliseconds, 0 when unknown */
  gpuMs = 0;
  /** milliseconds one picture may take, and the share of refreshes that came late (see pacer.ts) */
  budget = 1000 / 60; late = 0;
  private ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null; private q: WebGLQuery[] = []; private free: WebGLQuery[] = []; private live = false;
  private slow = 0; private fast = 0; private hold = 0; private probe = 3; private sinceUp = 99;
  constructor(private g: WebGL2RenderingContext) { this.ext = g.getExtension('EXT_disjoint_timer_query_webgl2'); }
  restore() { this.ext = this.g.getExtension('EXT_disjoint_timer_query_webgl2'); this.q = []; this.free = []; this.live = false; }
  begin() {
    if (!this.ext || this.live || this.q.length > 3) return;
    const q = this.free.pop() ?? this.g.createQuery(); if (!q) return;
    this.g.beginQuery(this.ext.TIME_ELAPSED_EXT, q); this.q.push(q); this.live = true;
  }
  end() { if (this.live && this.ext) { this.g.endQuery(this.ext.TIME_ELAPSED_EXT); this.live = false; } }
  update(dt: number) {
    if (this.ext && this.q.length) {
      const q = this.q[0];
      if (this.g.getQueryParameter(q, this.g.QUERY_RESULT_AVAILABLE)) {
        const ms = this.g.getQueryParameter(q, this.g.QUERY_RESULT) / 1e6; this.q.shift(); this.free.push(q);
        if (!this.g.getParameter(this.ext.GPU_DISJOINT_EXT) && ms > 0 && ms < 500) this.gpuMs = this.gpuMs ? this.gpuMs + (ms - this.gpuMs) * 0.12 : ms;
      }
    }
    if (!this.enabled || dt <= 0 || dt > 0.12) return; // hitches and tab switches say nothing about load
    this.hold -= dt; this.sinceUp += dt;
    const B = this.budget, over = this.gpuMs ? this.gpuMs > B * 0.84 && this.late > 0.05 : dt * 1000 > B * 1.17, quick = this.gpuMs > 0 && this.gpuMs < B * 0.63, under = this.gpuMs ? this.late < 0.02 : dt * 1000 < B * 1.05;
    this.slow = over ? this.slow + dt : Math.max(0, this.slow - dt * 0.5); this.fast = under ? this.fast + dt : 0;
    if (this.hold > 0) return;
    if (over && this.slow > 0.25 && this.scale > this.min) { // `over`: a full counter from before must not act on a time that is good again, the factor would be above 1
      this.scale = Math.max(this.min, this.gpuMs ? this.scale * Math.max(0.8, Math.min(0.93, Math.sqrt(B * 0.72 / this.gpuMs))) : this.scale - 0.08);
      this.slow = 0; this.fast = 0; this.hold = this.gpuMs > B * 1.4 ? 0.5 : 1.5; // time enough to see what the step has done
      if (this.sinceUp < 6) this.probe = Math.min(60, this.probe * 3); // the last step up was too much: wait longer before trying again
    } else if (this.fast > (quick ? 0.8 : this.probe) && this.scale < this.max) { this.scale = Math.min(this.max, this.scale + 0.05);
      if (this.sinceUp > 4) this.probe = Math.max(2, this.probe * 0.85); this.sinceUp = 0; this.fast = 0; this.hold = 0.3;
    }
  }
}
