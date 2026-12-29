// Lightmap baker core. Platform independent: Node workers run it on shared memory, the browser runs it at low quality as a fallback.
// Method: direct light by next-event estimation on area/bulb lights, bounces by radiosity on 4x4 texel blocks, one final gather per texel.
// Neighbouring texels use interleaved sample sets, so a phase-exact 5x5 filter removes the noise.
import { DIR_VEC, DIRS, LevelBuilder, MATS } from '../../../level/builder';
import type { BrushDef, LightDef, Look, Mat, ThemeDef, Vec3 } from '../../../level/types';
import { edgeOf, passOf, windowsOf } from '../looks/openings';
import { buildMesh, dot, inObb, isOpening, isPlate, lightmapped, type StaticMesh } from '../mesher';

export interface BakeInput {
  id: string; size: Vec3; openWorld: boolean; solid: Uint8Array; faceMat: Uint8Array; brushes: BrushDef[]; lights: LightDef[]; theme: ThemeDef; density: number;
}
export interface BakeQuality { /** shadow rays per texel */ direct: number; /** rays per bulb */ bulb: number; /** gather grid n x n */ gather: number; coarse: number; bounces: number; probe: number; /** sun rays per texel, n x n */ sun: number }
export const QUALITY: Record<'live' | 'draft' | 'final', BakeQuality> = {
  live: { direct: 10, bulb: 2, gather: 5, coarse: 5, bounces: 3, probe: 48, sun: 2 },
  draft: { direct: 16, bulb: 4, gather: 5, coarse: 8, bounces: 3, probe: 96, sun: 3 },
  final: { direct: 80, bulb: 16, gather: 15, coarse: 14, bounces: 5, probe: 384, sun: 5 },
};
/** linear reflectance used for bounces, measured from the surface shaders (ink: after the tone, which darkens the blacks) */
export const ALBEDO: Record<Look, Record<Mat, Vec3> & { /** floors of graphite and concrete */ graphiteFloor: Vec3; concreteFloor: Vec3; /** brass on big faces */ plate?: Vec3 }> = {
  bureau: {
    ceramic: [0.78, 0.70, 0.575], tile: [0.73, 0.665, 0.55], plaster: [0.675, 0.645, 0.58], graphite: [0.123, 0.055, 0.026], graphiteFloor: [0.030, 0.064, 0.119],
    concrete: [0.21, 0.20, 0.185], concreteFloor: [0.21, 0.20, 0.185], brass: [0.57, 0.092, 0.027], hull: [0.035, 0.034, 0.034], spring: [0.3, 0.2, 0.1], glow: [0.5, 0.45, 0.36], void: [0, 0, 0],
  },
  meridian: {
    ceramic: [0.754, 0.758, 0.765], tile: [0.750, 0.754, 0.762], plaster: [0.748, 0.752, 0.760], graphite: [0.052, 0.054, 0.066], graphiteFloor: [0.032, 0.032, 0.037],
    concrete: [0.050, 0.053, 0.077], concreteFloor: [0.034, 0.032, 0.043], brass: [0.50, 0.31, 0.12], hull: [0.046, 0.052, 0.067], spring: [0.3, 0.2, 0.1], plate: [0.072, 0.069, 0.067], glow: [0.40, 0.34, 0.26], void: [0, 0, 0],
  },
  tidal: {
    ceramic: [0.66, 0.65, 0.58], tile: [0.63, 0.64, 0.59], plaster: [0.64, 0.625, 0.55], graphite: [0.016, 0.073, 0.070], graphiteFloor: [0.048, 0.054, 0.058],
    concrete: [0.040, 0.072, 0.069], concreteFloor: [0.066, 0.070, 0.067], brass: [0.30, 0.197, 0.090], hull: [0.018, 0.023, 0.042], spring: [0.3, 0.2, 0.1], glow: [0.5, 0.5, 0.45], void: [0, 0, 0],
  },
  ink: {
    ceramic: [0.80, 0.68, 0.51], tile: [0.80, 0.68, 0.51], plaster: [0.80, 0.68, 0.51], graphite: [0.075, 0.064, 0.055], graphiteFloor: [0.075, 0.064, 0.055],
    concrete: [0.11, 0.094, 0.077], concreteFloor: [0.11, 0.094, 0.077], brass: [0.66, 0.050, 0.012], hull: [0.050, 0.043, 0.038], spring: [0.3, 0.2, 0.1], glow: [0.6, 0.55, 0.45], void: [0, 0, 0],
  },
};
export const albedoOf = (look: Look, mat: Mat, ny: number, plate = false): Vec3 => { const a = ALBEDO[look]; return plate && a.plate ? a.plate : ny > 0.5 && mat === 'graphite' ? a.graphiteFloor : ny > 0.5 && mat === 'concrete' ? a.concreteFloor : a[mat]; };
/** light of the sky that a skylight and a window give, as a share of the glow panels */
export function openingGlow(t: ThemeDef, window: boolean): Vec3 {
  if (t.look === 'meridian') { // planet light: a hint of what hangs outside, mostly its star; deep blues are greyed, or black steel turns violet
    const a = srgb(t.sky.bottom), b = srgb(t.sun?.color ?? '#ffffff'), y = (c: Vec3) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], e = t.glow.intensity * y(srgb(t.glow.color)) * (window ? 0.24 : 0.34);
    return a.map((v, i) => ((v / y(a) * 0.5 + 0.5) * 0.36 + b[i] / y(b) * 0.64) * e) as Vec3;
  }
  const g = srgb(t.glow.color), s = srgb(t.sky.top), l = (c: Vec3) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], k = t.glow.intensity * (window ? 0.35 : 1);
  return g.map((v, i) => (v * 0.6 + s[i] * l(g) / l(s) * 0.4) * k) as Vec3;
}
export const SPRING_GLOW: Vec3 = [1.5, 0.62, 0.1];

export function srgb(hex: string): Vec3 {
  const h = hex.replace('#', ''), f = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
  return [0, 2, 4].map((i) => { const c = parseInt(f.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as Vec3;
}
export function levelFrom(i: BakeInput): LevelBuilder {
  const b = new LevelBuilder({ id: i.id, size: i.size, openWorld: i.openWorld });
  b.solid.set(i.solid); b.faceMat.set(i.faceMat); b.brushes.push(...i.brushes); b.lights.push(...i.lights); return b;
}
export const inputOf = (b: LevelBuilder, theme: ThemeDef, density = 0): BakeInput =>
  ({ id: b.def.id, size: b.def.size, openWorld: !!b.def.openWorld, solid: b.solid, faceMat: b.faceMat, brushes: b.brushes, lights: b.lights, theme, density });

export const STAGES = ['valid', 'sun', 'direct', 'spread', 'coarse', 'compose', 'gather', 'filterD', 'filterI', 'probe'] as const;
export type Stage = typeof STAGES[number];
/** 4x4 interleave: phase of texel (i,j) */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const G1 = 0.7548776662466927, G2 = 0.5698402909980532;

export interface BakeBuffers { valid: Uint8Array; D: Float32Array; R: Float32Array; I: Float32Array; AO: Float32Array; C: Float32Array; OUT: Float32Array; OUTI: Float32Array; OAO: Float32Array; /** share of the texel the sun reaches, and the opening it comes through: plane in half metres, axis */ S: Float32Array; SP: Uint8Array; SA: Uint8Array; probe: Float32Array; pvalid: Uint8Array }

export class Baker {
  readonly level: LevelBuilder; readonly mesh: StaticMesh; readonly buf: BakeBuffers;
  readonly pn: Vec3; readonly spacing: number; readonly porigin: Vec3;
  private dist: Uint8Array; private cellStart: Int32Array; private cellList: Int32Array;
  private nx: number; private ny: number; private nz: number; private open: boolean;
  /** area light patches: centre, u half extent, v half extent, normal, area, rgb = 16 floats */
  private patches: Float32Array; private np = 0; private patchBase: Int32Array; private patchNu: Int32Array; private patchNv: Int32Array; private patchS2 = 1;
  private weights: Float32Array;
  private bulbs: { p: Vec3; c: Vec3; r: number; dir: Vec3 | null; cos0: number; cos1: number }[];
  private skyT: Vec3; private skyB: Vec3;
  /** direction towards the sun and its irradiance on a face that looks at it */
  private sun: { d: Vec3; e: Vec3 } | null;
  private items: Partial<Record<Stage, [number, number, number][]>> = {};
  private coarseBase: Int32Array; private coarseW: Int32Array; private coarseN = 0;
  private dirs = new Map<string, Float32Array>();
  rays = 0;
  // trace results
  hitT = 0; hitTexel = -1; hitPatch = -1; trans = 1;

  constructor(readonly input: BakeInput, readonly q: BakeQuality, alloc: (bytes: number) => ArrayBufferLike, buffers?: BakeBuffers) {
    const L = this.level = levelFrom(input), m = this.mesh = buildMesh(L, input.theme, input.density);
    [this.nx, this.ny, this.nz] = input.size; this.open = input.openWorld;
    const n = L.solid.length, W = m.atlasW, H = m.atlasH;
    // cells with opaque or see-through brushes
    const lists = new Map<number, number[]>();
    m.obbs.forEach((o, bi) => {
      const lo = o.aabb[0], hi = o.aabb[1];
      for (let y = Math.max(0, Math.floor(lo[1] - 1e-4)); y <= Math.min(this.ny - 1, Math.floor(hi[1] + 1e-4)); y++) for (let z = Math.max(0, Math.floor(lo[2] - 1e-4)); z <= Math.min(this.nz - 1, Math.floor(hi[2] + 1e-4)); z++)
        for (let x = Math.max(0, Math.floor(lo[0] - 1e-4)); x <= Math.min(this.nx - 1, Math.floor(hi[0] + 1e-4)); x++) { const i = L.idx(x, y, z); const l = lists.get(i); if (l) l.push(bi); else lists.set(i, [bi]); }
    });
    this.cellStart = new Int32Array(n + 1); let tot = 0;
    for (let i = 0; i < n; i++) { this.cellStart[i] = tot; tot += lists.get(i)?.length ?? 0; } this.cellStart[n] = tot;
    this.cellList = new Int32Array(tot); for (const [i, l] of lists) this.cellList.set(l, this.cellStart[i]);
    this.dist = this.chebyshev();
    // lights
    const s = input.theme.sky, k = s.intensity; this.skyT = srgb(s.top).map((c) => c * k) as Vec3; this.skyB = srgb(s.bottom).map((c) => c * k) as Vec3;
    const sn = input.theme.sun, sl = sn ? Math.hypot(...sn.dir) : 1; this.sun = sn ? { d: sn.dir.map((v) => -v / sl) as Vec3, e: srgb(sn.color).map((c) => c * sn.intensity) as Vec3 } : null;
    const glow = srgb(input.theme.glow.color).map((c) => c * input.theme.glow.intensity) as Vec3;
    this.patchBase = new Int32Array(m.quads.length).fill(-1); this.patchNu = new Int32Array(m.quads.length); this.patchNv = new Int32Array(m.quads.length);
    let area = 0; for (const c of m.quads) if (!lightmapped(c.mat)) area += c.w * c.h;
    const S = area > 1600 ? 4 : area > 500 ? 2 : 1, P: number[] = []; this.patchS2 = S * S;
    m.quads.forEach((c, qi) => {
      if (lightmapped(c.mat)) return;
      const nu = Math.max(1, Math.round(c.w / S)), nv = Math.max(1, Math.round(c.h / S)), e = c.sky ? openingGlow(input.theme, false) : c.mat === 'glow' ? glow : c.mat === 'void' ? input.theme.look !== 'ink' ? openingGlow(input.theme, true) : this.skyT.map((v, i) => (v + this.skyB[i]) / 2) : SPRING_GLOW, a = c.w / nu / 2, b = c.h / nv / 2;
      this.patchBase[qi] = this.np; this.patchNu[qi] = nu; this.patchNv[qi] = nv;
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const x = (2 * i + 1) * a, y = (2 * j + 1) * b;
        for (let t = 0; t < 3; t++) P.push(c.o[t] + c.u[t] * x + c.v[t] * y + c.n[t] * 0.004);
        P.push(c.u[0] * a, c.u[1] * a, c.u[2] * a, c.v[0] * b, c.v[1] * b, c.v[2] * b, c.n[0], c.n[1], c.n[2], a * b * 4, e[0], e[1], e[2]); this.np++;
      }
    });
    this.patches = new Float32Array(P); this.weights = new Float32Array(this.np);
    this.bulbs = input.lights.map((l) => {
      const half = (l.angle ?? 35) * Math.PI / 180, d = l.dir ?? [0, -1, 0], len = Math.hypot(...d);
      return { p: l.pos, c: srgb(l.color).map((c) => c * l.intensity) as Vec3, r: l.radius ?? 0.15, dir: l.kind === 'spot' ? d.map((x) => x / len) as Vec3 : null, cos0: Math.cos(half), cos1: Math.cos(half * 0.72) };
    });
    // coarse blocks
    this.coarseBase = new Int32Array(m.quads.length); this.coarseW = new Int32Array(m.quads.length);
    m.quads.forEach((c, i) => { this.coarseBase[i] = this.coarseN; if (!c.lw) return; this.coarseW[i] = Math.ceil(c.lw / 4); this.coarseN += this.coarseW[i] * Math.ceil(c.lh / 4); });
    // probes
    let sp = 2; const dims = () => input.size.map((v) => Math.max(1, Math.ceil(v / sp))) as Vec3;
    while (dims().reduce((a, b) => a * b, 1) > 26000) sp += 0.5;
    this.spacing = sp; this.pn = dims(); this.porigin = [0.5, 0.5, 0.5];
    const np = this.pn[0] * this.pn[1] * this.pn[2], f = (c: number) => new Float32Array(alloc(c * 4)), u8 = (c: number) => new Uint8Array(alloc(c)), N = W * H;
    this.buf = buffers ?? { valid: u8(N), D: f(N * 3), R: f(N * 3), I: f(N * 3), AO: f(N), C: f(this.coarseN * 4), OUT: f(N * 3), OUTI: f(N * 3), OAO: f(N), S: f(N), SP: u8(N), SA: u8(N), probe: f(np * 27), pvalid: u8(np) };
  }

  /** cells until the next rock or brush in any direction (0 = this cell is one) */
  private chebyshev(): Uint8Array {
    const { nx, ny, nz } = this, L = this.level, d = new Uint8Array(nx * ny * nz), sx = 1, sz = nx, sy = nx * nz;
    for (let i = 0; i < d.length; i++) d[i] = L.solid[i] || this.cellStart[i + 1] > this.cellStart[i] ? 0 : 254;
    const edge = this.open ? 254 : 0;
    const pass = (dir: 1 | -1) => {
      for (let yy = 0; yy < ny; yy++) for (let zz = 0; zz < nz; zz++) for (let xx = 0; xx < nx; xx++) {
        const x = dir > 0 ? xx : nx - 1 - xx, y = dir > 0 ? yy : ny - 1 - yy, z = dir > 0 ? zz : nz - 1 - zz, i = x * sx + z * sz + y * sy; let m = d[i]; if (!m) continue;
        for (let k = 0; k < 13; k++) {
          // the 13 neighbours already visited in this sweep
          const a = k < 9 ? (k % 3) - 1 : k < 12 ? k - 10 : -1, c = k < 9 ? ((k / 3) | 0) - 1 : k < 12 ? -1 : 0, b = k < 9 ? -1 : 0;
          const X = x + a * dir, Y = y + b * dir, Z = z + c * dir;
          const v = X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz ? edge : d[X + nx * (Z + nz * Y)]; if (v + 1 < m) m = v + 1;
        }
        d[i] = m;
      }
    };
    pass(1); pass(-1); return d;
  }

  /** returns quad index, -1 = sky, -2 = black, -3 = nothing within tmax. Fills hitT, hitTexel, hitPatch, trans */
  trace(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, tmax: number): number {
    this.rays++;
    if (dx === 0) dx = 1e-9; if (dy === 0) dy = 1e-9; if (dz === 0) dz = 1e-9;
    const { nx, ny, nz, dist, cellStart } = this, solid = this.level.solid, ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
    let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz), t = 0; this.trans = 1; this.hitPatch = -1; this.hitTexel = -1;
    if (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) return this.open ? -1 : -2;
    for (let guard = 0; guard < 400; guard++) {
      const ci = x + nx * (z + nz * y), d = dist[ci], c = d > 1 ? d : 1;
      const tx = ((dx > 0 ? x + c : x - c + 1) - ox) * ix, ty = ((dy > 0 ? y + c : y - c + 1) - oy) * iy, tz = ((dz > 0 ? z + c : z - c + 1) - oz) * iz;
      let ax = 0, te = tx; if (ty < te) { te = ty; ax = 1; } if (tz < te) { te = tz; ax = 2; }
      if (d === 0 && cellStart[ci + 1] > cellStart[ci]) {
        const q = this.brushHit(ci, ox, oy, oz, dx, dy, dz, t, te, tmax); if (q !== -9) return q;
      }
      if (te >= tmax) return -3;
      t = te;
      // step to the cell behind the exit plane
      if (ax === 0) { const lx = dx > 0 ? x + c : x - c; const py = Math.floor(oy + dy * t), pz = Math.floor(oz + dz * t); y = py < y - c + 1 ? y - c + 1 : py > y + c - 1 ? y + c - 1 : py; z = pz < z - c + 1 ? z - c + 1 : pz > z + c - 1 ? z + c - 1 : pz; x = lx; }
      else if (ax === 1) { const ly = dy > 0 ? y + c : y - c; const px = Math.floor(ox + dx * t), pz = Math.floor(oz + dz * t); x = px < x - c + 1 ? x - c + 1 : px > x + c - 1 ? x + c - 1 : px; z = pz < z - c + 1 ? z - c + 1 : pz > z + c - 1 ? z + c - 1 : pz; y = ly; }
      else { const lz = dz > 0 ? z + c : z - c; const px = Math.floor(ox + dx * t), py = Math.floor(oy + dy * t); x = px < x - c + 1 ? x - c + 1 : px > x + c - 1 ? x + c - 1 : px; y = py < y - c + 1 ? y - c + 1 : py > y + c - 1 ? y + c - 1 : py; z = lz; }
      if (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) { this.hitT = t; return this.open ? -1 : -2; }
      if (solid[x + nx * (z + nz * y)]) {
        this.hitT = t;
        const f = ax === 0 ? (dx > 0 ? 1 : 0) : ax === 1 ? (dy > 0 ? 3 : 2) : (dz > 0 ? 5 : 4);
        const px = ax === 0 ? (dx > 0 ? x - 1 : x + 1) : x, py = ax === 1 ? (dy > 0 ? y - 1 : y + 1) : y, pz = ax === 2 ? (dz > 0 ? z - 1 : z + 1) : z;
        if (px < 0 || py < 0 || pz < 0 || px >= nx || py >= ny || pz >= nz) return -2;
        const q = this.mesh.cellQuad[(px + nx * (pz + nz * py)) * 6 + f]; if (q < 0) return -2;
        this.locate(q, ox + dx * t, oy + dy * t, oz + dz * t); return q;
      }
    }
    return -2;
  }
  private locate(q: number, px: number, py: number, pz: number) {
    const c = this.mesh.quads[q], x = px - c.o[0], y = py - c.o[1], z = pz - c.o[2];
    const a = (x * c.u[0] + y * c.u[1] + z * c.u[2]) / c.w, b = (x * c.v[0] + y * c.v[1] + z * c.v[2]) / c.h;
    if (c.lw) {
      let i = (a * c.lw) | 0, j = (b * c.lh) | 0; if (i < 0) i = 0; else if (i >= c.lw) i = c.lw - 1; if (j < 0) j = 0; else if (j >= c.lh) j = c.lh - 1;
      this.hitTexel = c.lx + i + this.mesh.atlasW * (c.ly + j);
    } else {
      const nu = this.patchNu[q], nv = this.patchNv[q]; let i = (a * nu) | 0, j = (b * nv) | 0; if (i < 0) i = 0; else if (i >= nu) i = nu - 1; if (j < 0) j = 0; else if (j >= nv) j = nv - 1;
      this.hitPatch = this.patchBase[q] + i + nu * j;
    }
  }
  private brushHit(ci: number, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, tin: number, tout: number, tmax: number): number {
    let best = Math.min(tout + 1e-5, tmax), bo = -1, bf = 0; const obbs = this.mesh.obbs, lo = tin - 1e-5;
    for (let k = this.cellStart[ci]; k < this.cellStart[ci + 1]; k++) {
      const o = obbs[this.cellList[k]], cx = ox - o.c[0], cy = oy - o.c[1], cz = oz - o.c[2]; let t0 = -1e30, t1 = 1e30, f = 0, miss = false;
      for (let a = 0; a < 3; a++) {
        const v = o.ax[a], p = o.axis ? (a === 0 ? cx : a === 1 ? cy : cz) : cx * v[0] + cy * v[1] + cz * v[2], e = o.axis ? (a === 0 ? dx : a === 1 ? dy : dz) : dx * v[0] + dy * v[1] + dz * v[2], h = o.half[a];
        if (e > -1e-9 && e < 1e-9) { if (p > h || p < -h) { miss = true; break; } continue; }
        const i = 1 / e; let n = (-h - p) * i, x = (h - p) * i, s = a * 2 + 1; if (n > x) { const w = n; n = x; x = w; s = a * 2; }
        if (n > t0) { t0 = n; f = s; } if (x < t1) t1 = x; if (t0 > t1) { miss = true; break; }
      }
      if (miss || t0 < 1e-4 || t0 < lo || t0 >= best) continue;
      if (o.kind === 'glass') { this.trans *= 0.88; continue; }
      if (o.kind === 'grate') { this.trans *= 0.62; continue; }
      best = t0; bo = this.cellList[k]; bf = f;
    }
    if (bo < 0) return -9;
    this.hitT = best; const q = obbs[bo].quads[bf]; if (q < 0) return -2;
    this.locate(q, ox + dx * best, oy + dy * best, oz + dz * best); return q;
  }
  blocked(x: number, y: number, z: number): boolean {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    if (!this.level.inside(X, Y, Z)) return !this.open;
    const i = this.level.idx(X, Y, Z); if (this.level.solid[i]) return true;
    for (let k = this.cellStart[i]; k < this.cellStart[i + 1]; k++) { const o = this.mesh.obbs[this.cellList[k]]; if ((o.kind === 'box' || o.kind === 'panel') && inObb(o, x, y, z, -1e-4)) return true; }
    return false;
  }

  /** cosine-weighted directions: 16 interleaved n x n strata sets, world space for the given quad frame */
  private hemi(q: number, n: number): Float32Array {
    const c = this.mesh.quads[q], key = n + '|' + c.n.join() + '|' + c.u.join(); let t = this.dirs.get(key); if (t) return t;
    t = new Float32Array(16 * n * n * 3); let o = 0;
    for (let k = 0; k < 16; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = (i + ((k & 3) + 0.5) / 4) / n, b = (j + ((k >> 2) + 0.5) / 4) / n;
      // concentric disc mapping keeps strata compact
      const x = 2 * a - 1, y = 2 * b - 1; let r = 0, f = 0;
      if (x !== 0 || y !== 0) { if (Math.abs(x) > Math.abs(y)) { r = x; f = Math.PI / 4 * y / x; } else { r = y; f = Math.PI / 2 - Math.PI / 4 * x / y; } }
      const px = r * Math.cos(f), py = r * Math.sin(f), pz = Math.sqrt(Math.max(1e-5, 1 - r * r));
      for (let e = 0; e < 3; e++) t[o++] = c.u[e] * px + c.v[e] * py + c.n[e] * pz;
    }
    this.dirs.set(key, t); return t;
  }

  /** work items [quad, row0, row1] (probes: [y slice, z, 0]) */
  work(stage: Stage): [number, number, number][] {
    const have = this.items[stage]; if (have) return have; const out: [number, number, number][] = [];
    if (stage === 'probe') { for (let y = 0; y < this.pn[1]; y++) for (let z = 0; z < this.pn[2]; z++) out.push([y, z, 0]); }
    else this.mesh.quads.forEach((q, i) => {
      if (!q.lw) return;
      const coarse = stage === 'coarse', w = coarse ? Math.ceil(q.lw / 4) : q.lw, h = coarse ? Math.ceil(q.lh / 4) : q.lh, rows = stage === 'spread' ? h : Math.max(1, Math.ceil((coarse ? 64 : 1024) / w));
      for (let r = 0; r < h; r += rows) out.push([i, r, Math.min(h, r + rows)]);
    });
    return this.items[stage] = out;
  }
  run(stage: Stage, item: number): void {
    const [a, b, c] = this.work(stage)[item];
    switch (stage) {
      case 'valid': return this.doValid(a, b, c); case 'sun': return this.doSun(a, b, c); case 'direct': return this.doDirect(a, b, c); case 'spread': return this.doSpread(a);
      case 'coarse': return this.doCoarse(a, b, c); case 'compose': return this.doCompose(a, b, c); case 'gather': return this.doGather(a, b, c);
      case 'filterD': return this.doFilter(a, b, c, this.buf.D, this.buf.OUT, 0.09); case 'filterI': return this.doFilter(a, b, c, this.buf.I, this.buf.OUTI, 0.35, this.buf.AO, this.buf.OAO);
      case 'probe': return this.doProbe(a, b);
    }
  }
  /** stage order for a full bake; every stage must finish before the next one starts */
  plan(): Stage[] { const s: Stage[] = ['valid', 'sun', 'direct', 'spread', 'compose']; for (let i = 0; i < this.q.bounces; i++) s.push('coarse', 'compose'); return [...s, 'gather', 'filterD', 'filterI', 'probe']; }

  private doValid(q: number, r0: number, r1: number) {
    const c = this.mesh.quads[q], W = this.mesh.atlasW, su = c.w / c.lw, sv = c.h / c.lh;
    for (let j = r0; j < r1; j++) for (let i = 0; i < c.lw; i++) {
      const a = (i + 0.5) * su, b = (j + 0.5) * sv, p = [0, 1, 2].map((k) => c.o[k] + c.u[k] * a + c.v[k] * b + c.n[k] * 0.012);
      this.buf.valid[c.lx + i + W * (c.ly + j)] = this.blocked(p[0], p[1], p[2]) ? 0 : 1;
    }
  }
  /** what the sun sends through an opening onto this point, 0..1; hitOpening tells which one */
  private hitOpening = -1; private windows?: ReturnType<typeof windowsOf>;
  private sunAt(x: number, y: number, z: number, e: number, f: number): number {
    const d = this.sun!.d, a = 0.0046 * e, b = 0.0046 * f, dx = d[0] + a, dy = d[1] + b, dz = d[2] - a, l = 1 / Math.hypot(dx, dy, dz), h = this.trace(x, y, z, dx * l, dy * l, dz * l, 1e9);
    if (h < 0 || !isOpening(this.mesh.quads[h])) return 0; this.hitOpening = h;
    if (this.input.theme.look === 'meridian') { const t = this.hitT, { wins, of } = this.windows ??= windowsOf(this.mesh.quads, isOpening); if (edgeOf(wins[of[h]], [x + dx * l * t, y + dy * l * t, z + dz * l * t]) < 0.14) return 0; }
    return this.trans;
  }
  private doSun(q: number, r0: number, r1: number) {
    const s = this.sun, c = this.mesh.quads[q]; if (!s || dot(s.d, c.n) <= 0.01) return;
    const W = this.mesh.atlasW, { valid, S, SP, SA } = this.buf, su = c.w / c.lw, sv = c.h / c.lh, n = this.q.sun;
    for (let j = r0; j < r1; j++) for (let i = 0; i < c.lw; i++) {
      const t = c.lx + i + W * (c.ly + j); if (!valid[t]) continue; let v = 0;
      for (let k = 0; k < n * n; k++) {
        const e = ((k % n) + 0.5) / n, f = (((k / n) | 0) + 0.5) / n, a = (i + e) * su, b = (j + f) * sv;
        v += this.sunAt(c.o[0] + c.u[0] * a + c.v[0] * b + c.n[0] * 0.012, c.o[1] + c.u[1] * a + c.v[1] * b + c.n[1] * 0.012, c.o[2] + c.u[2] * a + c.v[2] * b + c.n[2] * 0.012, e * 2 - 1, f * 2 - 1);
      }
      if (v > 0) { const o = this.mesh.quads[this.hitOpening], x = Math.abs(o.n[0]) > 0.5 ? 0 : Math.abs(o.n[1]) > 0.5 ? 1 : 2; S[t] = v / (n * n); SP[t] = Math.round(o.o[x] * 2); SA[t] = x; }
    }
  }
  private isNear(pi: number, r2: number) { return r2 < 2.2 * this.patchS2 && pi >= 0; }

  private doDirect(q: number, r0: number, r1: number) {
    const c = this.mesh.quads[q], W = this.mesh.atlasW, { valid, D } = this.buf, su = c.w / c.lw, sv = c.h / c.lh, P = this.patches, w = this.weights, np = this.np, [nx, ny, nz] = c.n;
    const S = this.q.direct, near = this.q.gather >= 12 ? 12 : 7, hemi = this.hemi(q, near), nb = this.q.bulb;
    for (let j = r0; j < r1; j++) for (let i = 0; i < c.lw; i++) {
      const ti = c.lx + i + W * (c.ly + j); if (!valid[ti]) continue;
      const a = (i + 0.5) * su, b = (j + 0.5) * sv, px = c.o[0] + c.u[0] * a + c.v[0] * b + nx * 0.012, py = c.o[1] + c.u[1] * a + c.v[1] * b + ny * 0.012, pz = c.o[2] + c.u[2] * a + c.v[2] * b + nz * 0.012;
      const wi = c.grid >= 0 ? Math.round(c.pu / su) + i : i, wj = c.grid >= 0 ? Math.round(c.pv / sv) + j : j, phase = BAYER[(wi & 3) + 4 * (wj & 3)];
      let R = 0, G = 0, B = 0, sum = 0, anyNear = false;
      for (let k = 0, o = 0; k < np; k++, o += 16) {
        const dx = P[o] - px, dy = P[o + 1] - py, dz = P[o + 2] - pz, h = -(dx * P[o + 9] + dy * P[o + 10] + dz * P[o + 11]); w[k] = 0; if (h <= 1e-4) continue;
        let cs = dx * nx + dy * ny + dz * nz; const ext = Math.abs(P[o + 3] * nx + P[o + 4] * ny + P[o + 5] * nz) + Math.abs(P[o + 6] * nx + P[o + 7] * ny + P[o + 8] * nz); if (cs + ext <= 0) continue;
        const r2 = dx * dx + dy * dy + dz * dz; if (this.isNear(k, r2)) { anyNear = true; continue; }
        if (cs < ext * 0.5) cs = ext * 0.5 + 0.01;
        const v = cs * h / (r2 * r2) * P[o + 12] * (P[o + 13] + P[o + 14] + P[o + 15]); w[k] = v; sum += v;
      }
      if (sum > 1e-6) {
        // systematic resampling over the patches: noise becomes a regular 4x4 pattern
        const step = sum / S; let acc = 0, u = (phase + 0.5) / 16 * step, m = 0;
        for (let k = 0, o = 0; k < np; k++, o += 16) {
          if (w[k] === 0) continue; acc += w[k];
          while (u < acc && m < S) {
            const idx = m * 16 + phase, e = ((idx * G1) % 1) * 2 - 1, f = ((idx * G2) % 1) * 2 - 1;
            const dx = P[o] + P[o + 3] * e + P[o + 6] * f - px, dy = P[o + 1] + P[o + 4] * e + P[o + 7] * f - py, dz = P[o + 2] + P[o + 5] * e + P[o + 8] * f - pz;
            const cs = dx * nx + dy * ny + dz * nz, h = -(dx * P[o + 9] + dy * P[o + 10] + dz * P[o + 11]);
            if (cs > 0 && h > 0) {
              const r2 = dx * dx + dy * dy + dz * dz, r = Math.sqrt(r2), ir = 1 / r;
              if (this.trace(px, py, pz, dx * ir, dy * ir, dz * ir, r - 0.003) === -3) { const g = cs * h / (r2 * r2) * P[o + 12] * step / w[k] * this.trans; R += P[o + 13] * g; G += P[o + 14] * g; B += P[o + 15] * g; }
            }
            u += step; m++;
          }
        }
      }
      if (anyNear) {
        const n = near * near, o0 = phase * n * 3, g = Math.PI / n;
        for (let k = 0; k < n; k++) {
          const o = o0 + k * 3; this.trace(px, py, pz, hemi[o], hemi[o + 1], hemi[o + 2], 5 * Math.sqrt(this.patchS2)); const pi = this.hitPatch; if (pi < 0) continue;
          const po = pi * 16, dx = P[po] - px, dy = P[po + 1] - py, dz = P[po + 2] - pz; if (!this.isNear(pi, dx * dx + dy * dy + dz * dz)) continue;
          const v = g * this.trans; R += P[po + 13] * v; G += P[po + 14] * v; B += P[po + 15] * v;
        }
      }
      for (const l of this.bulbs) {
        const bx = l.p[0] - px, by = l.p[1] - py, bz = l.p[2] - pz; if (bx * nx + by * ny + bz * nz <= -l.r) continue;
        for (let k = 0; k < nb; k++) {
          const idx = k * 16 + phase, z = ((idx * G1) % 1) * 2 - 1, f = ((idx * G2) % 1) * 6.283185, s = Math.sqrt(1 - z * z) * l.r;
          const dx = bx + s * Math.cos(f), dy = by + s * Math.sin(f), dz = bz + z * l.r, cs = dx * nx + dy * ny + dz * nz; if (cs <= 0) continue;
          const r2 = dx * dx + dy * dy + dz * dz, r = Math.sqrt(r2), ir = 1 / r; let g = cs * ir / Math.max(r2, 0.04) / nb;
          if (l.dir) { const e = -(dx * l.dir[0] + dy * l.dir[1] + dz * l.dir[2]) * ir; const x = Math.min(1, Math.max(0, (e - l.cos0) / (l.cos1 - l.cos0 + 1e-6))); g *= x * x * (3 - 2 * x); if (g <= 0) continue; }
          if (this.trace(px, py, pz, dx * ir, dy * ir, dz * ir, r) === -3) { g *= this.trans; R += l.c[0] * g; G += l.c[1] * g; B += l.c[2] * g; }
        }
      }
      D[ti * 3] = R; D[ti * 3 + 1] = G; D[ti * 3 + 2] = B;
    }
  }
  /** grow valid direct light a few texels into covered ones, so partial texels do not darken */
  private doSpread(q: number) { grow(this.mesh, q, this.buf.valid, [this.buf.D], 3, 3); }

  private doCoarse(q: number, r0: number, r1: number) {
    const c = this.mesh.quads[q], W = this.mesh.atlasW, { valid, C, R } = this.buf, su = c.w / c.lw, sv = c.h / c.lh, n = this.q.coarse, N = n * n, hemi = this.hemi(q, n), cw = this.coarseW[q], [nx, ny, nz] = c.n;
    for (let j = r0; j < r1; j++) for (let i = 0; i < cw; i++) {
      const vi: number[] = []; for (let b = j * 4; b < Math.min(c.lh, j * 4 + 4); b++) for (let a = i * 4; a < Math.min(c.lw, i * 4 + 4); a++) if (valid[c.lx + a + W * (c.ly + b)]) vi.push(a, b);
      const o = (this.coarseBase[q] + i + j * cw) * 4, nv = vi.length / 2; if (!nv) { C[o + 3] = 0; continue; }
      const phase = BAYER[(i & 3) + 4 * (j & 3)]; let r = 0, g = 0, b = 0;
      for (let k = 0; k < N; k++) {
        const e = ((k * 7 + 3) % nv) * 2, x = (vi[e] + 0.5) * su, y = (vi[e + 1] + 0.5) * sv, h = (phase * N + k) * 3, dx = hemi[h], dy = hemi[h + 1], dz = hemi[h + 2];
        const hq = this.trace(c.o[0] + c.u[0] * x + c.v[0] * y + nx * 0.012, c.o[1] + c.u[1] * x + c.v[1] * y + ny * 0.012, c.o[2] + c.u[2] * x + c.v[2] * y + nz * 0.012, dx, dy, dz, 1e9);
        if (hq >= 0) { const t = this.hitTexel * 3; if (t >= 0) { r += R[t] * this.trans; g += R[t + 1] * this.trans; b += R[t + 2] * this.trans; } }
        else if (hq === -1) { const s = dy * 0.5 + 0.5, v = this.trans; r += (this.skyB[0] + (this.skyT[0] - this.skyB[0]) * s) * v; g += (this.skyB[1] + (this.skyT[1] - this.skyB[1]) * s) * v; b += (this.skyB[2] + (this.skyT[2] - this.skyB[2]) * s) * v; }
      }
      const s = Math.PI / N; C[o] = r * s; C[o + 1] = g * s; C[o + 2] = b * s; C[o + 3] = 1;
    }
  }
  /** R = albedo/pi * (direct + bilinear coarse indirect) */
  private doCompose(q: number, r0: number, r1: number) {
    const c = this.mesh.quads[q], W = this.mesh.atlasW, { D, C, R, S } = this.buf, al = albedoOf(this.input.theme.look, c.mat, c.n[1], isPlate(c)), sk = this.sun ? Math.max(0, dot(this.sun.d, c.n)) * passOf(this.input.theme.look) : 0, se = this.sun?.e ?? [0, 0, 0], cw = this.coarseW[q], ch = Math.ceil(c.lh / 4), base = this.coarseBase[q];
    for (let j = r0; j < r1; j++) for (let i = 0; i < c.lw; i++) {
      const fx = (i + 0.5) / 4 - 0.5, fy = (j + 0.5) / 4 - 0.5, x0 = Math.floor(fx), y0 = Math.floor(fy); let r = 0, g = 0, b = 0, w = 1e-9;
      for (let k = 0; k < 4; k++) {
        const x = Math.min(cw - 1, Math.max(0, x0 + (k & 1))), y = Math.min(ch - 1, Math.max(0, y0 + (k >> 1))), o = (base + x + y * cw) * 4, v = (k & 1 ? fx - x0 : 1 - fx + x0) * (k >> 1 ? fy - y0 : 1 - fy + y0) * C[o + 3];
        r += C[o] * v; g += C[o + 1] * v; b += C[o + 2] * v; w += v;
      }
      const ti = c.lx + i + W * (c.ly + j), t = ti * 3, u = S[ti] * sk; R[t] = (D[t] + se[0] * u + r / w) * al[0] / Math.PI; R[t + 1] = (D[t + 1] + se[1] * u + g / w) * al[1] / Math.PI; R[t + 2] = (D[t + 2] + se[2] * u + b / w) * al[2] / Math.PI;
    }
  }
  private doGather(q: number, r0: number, r1: number) {
    const c = this.mesh.quads[q], W = this.mesh.atlasW, { valid, I, AO, R } = this.buf, su = c.w / c.lw, sv = c.h / c.lh, n = this.q.gather, N = n * n, hemi = this.hemi(q, n), [nx, ny, nz] = c.n, sT = this.skyT, sB = this.skyB;
    for (let j = r0; j < r1; j++) for (let i = 0; i < c.lw; i++) {
      const ti = c.lx + i + W * (c.ly + j); if (!valid[ti]) continue;
      const wi = c.grid >= 0 ? Math.round(c.pu / su) + i : i, wj = c.grid >= 0 ? Math.round(c.pv / sv) + j : j, phase = BAYER[(wi & 3) + 4 * (wj & 3)];
      const x = (i + 0.5) * su, y = (j + 0.5) * sv, px = c.o[0] + c.u[0] * x + c.v[0] * y + nx * 0.012, py = c.o[1] + c.u[1] * x + c.v[1] * y + ny * 0.012, pz = c.o[2] + c.u[2] * x + c.v[2] * y + nz * 0.012;
      let r = 0, g = 0, b = 0, ao = 0;
      for (let k = 0, h = phase * N * 3; k < N; k++, h += 3) {
        const dy = hemi[h + 1], hq = this.trace(px, py, pz, hemi[h], dy, hemi[h + 2], 1e9), v = this.trans;
        if (hq === -1) { const s = dy * 0.5 + 0.5; r += (sB[0] + (sT[0] - sB[0]) * s) * v; g += (sB[1] + (sT[1] - sB[1]) * s) * v; b += (sB[2] + (sT[2] - sB[2]) * s) * v; ao++; continue; }
        ao += this.hitT < 1.4 ? this.hitT / 1.4 : 1;
        if (hq >= 0) { const t = this.hitTexel * 3; if (t >= 0) { r += R[t] * v; g += R[t + 1] * v; b += R[t + 2] * v; } }
      }
      const s = Math.PI / N; I[ti * 3] = r * s; I[ti * 3 + 1] = g * s; I[ti * 3 + 2] = b * s; AO[ti] = ao / N;
    }
  }
  /** atlas index of texel (i,j) of chart q, following the same plane into neighbouring charts; -1 = no surface there */
  texelAt(q: number, i: number, j: number): number {
    const c = this.mesh.quads[q], W = this.mesh.atlasW; if (i >= 0 && j >= 0 && i < c.lw && j < c.lh) return c.lx + i + W * (c.ly + j);
    if (c.grid < 0) return -1; const a = (i + 0.5) / this.mesh.density, b = (j + 0.5) / this.mesh.density;
    const x = c.o[0] + c.u[0] * a + c.v[0] * b, y = c.o[1] + c.u[1] * a + c.v[1] * b, z = c.o[2] + c.u[2] * a + c.v[2] * b, X = Math.floor(x + c.n[0] * 0.5), Y = Math.floor(y + c.n[1] * 0.5), Z = Math.floor(z + c.n[2] * 0.5);
    if (!this.level.inside(X, Y, Z)) return -1; const k = this.mesh.cellQuad[this.level.idx(X, Y, Z) * 6 + c.grid]; if (k < 0) return -1; const d = this.mesh.quads[k]; if (!d.lw) return -1;
    const p: Vec3 = [x - d.o[0], y - d.o[1], z - d.o[2]], di = Math.min(d.lw - 1, Math.max(0, Math.floor(dot(p, d.u) * this.mesh.density))), dj = Math.min(d.lh - 1, Math.max(0, Math.floor(dot(p, d.v) * this.mesh.density)));
    return d.lx + di + W * (d.ly + dj);
  }
  private doFilter(q: number, r0: number, r1: number, src: Float32Array, dst: Float32Array, range: number, a?: Float32Array, da?: Float32Array) {
    const c = this.mesh.quads[q], W = this.mesh.atlasW, { valid } = this.buf, K = [0.5, 1, 1, 1, 0.5], wide = this.q.gather < 12 ? 2.5 : 1;
    for (let j = r0; j < r1; j++) for (let i = 0; i < c.lw; i++) {
      const t = c.lx + i + W * (c.ly + j); if (!valid[t]) continue; const inner = i > 1 && j > 1 && i < c.lw - 2 && j < c.lh - 2;
      // the reference is a 3x3 mean, so one noisy texel cannot protect itself
      let m = 0, mw = 0; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const s = inner ? t + x + y * W : this.texelAt(q, i + x, j + y); if (s >= 0 && valid[s]) { m += src[s * 3] + src[s * 3 + 1] + src[s * 3 + 2]; mw++; } } m /= mw || 1;
      let r = 0, g = 0, b = 0, ao = 0, w = 0; const inv = 1 / (range * wide * m + 1e-4);
      for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++) {
        const s = inner ? t + x + y * W : this.texelAt(q, i + x, j + y); if (s < 0 || !valid[s]) continue;
        const d = (src[s * 3] + src[s * 3 + 1] + src[s * 3 + 2] - m) * inv, v = K[x + 2] * K[y + 2] / (1 + d * d * d * d);
        r += src[s * 3] * v; g += src[s * 3 + 1] * v; b += src[s * 3 + 2] * v; if (a) ao += a[s] * v; w += v;
      }
      dst[t * 3] = r / w; dst[t * 3 + 1] = g / w; dst[t * 3 + 2] = b / w; if (a) da![t] = ao / w;
    }
  }
  private doProbe(y: number, z: number) {
    const { probe, pvalid, R } = this.buf, [nx, , nz] = this.pn, sp = this.spacing, o = this.porigin, P = this.patches, N = this.q.probe, acc = new Float64Array(27);
    const add = (dx: number, dy: number, dz: number, r: number, g: number, b: number) => {
      const Y = [0.282095, 0.488603 * dy, 0.488603 * dz, 0.488603 * dx, 1.092548 * dx * dy, 1.092548 * dy * dz, 0.315392 * (3 * dz * dz - 1), 1.092548 * dx * dz, 0.546274 * (dx * dx - dy * dy)];
      for (let k = 0; k < 9; k++) { acc[k * 3] += r * Y[k]; acc[k * 3 + 1] += g * Y[k]; acc[k * 3 + 2] += b * Y[k]; }
    };
    for (let x = 0; x < nx; x++) {
      const id = x + nx * (z + nz * y), px = o[0] + x * sp, py = o[1] + y * sp, pz = o[2] + z * sp; if (this.blocked(px, py, pz)) { pvalid[id] = 0; continue; }
      pvalid[id] = 1; acc.fill(0); const s = 4 * Math.PI / N;
      for (let k = 0; k < N; k++) {
        const cz = 1 - (2 * k + 1) / N, f = k * 2.399963229728653 + id * 1.7, sn = Math.sqrt(1 - cz * cz), dx = sn * Math.cos(f), dy = cz, dz = sn * Math.sin(f), hq = this.trace(px, py, pz, dx, dy, dz, 1e9), v = this.trans * s;
        if (hq === -1) { const h = dy * 0.5 + 0.5; add(dx, dy, dz, (this.skyB[0] + (this.skyT[0] - this.skyB[0]) * h) * v, (this.skyB[1] + (this.skyT[1] - this.skyB[1]) * h) * v, (this.skyB[2] + (this.skyT[2] - this.skyB[2]) * h) * v); }
        else if (this.hitPatch >= 0) { const po = this.hitPatch * 16, a = P[po] - px, b = P[po + 1] - py, c = P[po + 2] - pz; if (this.isNear(this.hitPatch, a * a + b * b + c * c)) add(dx, dy, dz, P[po + 13] * v, P[po + 14] * v, P[po + 15] * v); }
        else if (this.hitTexel >= 0) { const t = this.hitTexel * 3; add(dx, dy, dz, R[t] * v, R[t + 1] * v, R[t + 2] * v); }
      }
      for (let k = 0, po = 0; k < this.np; k++, po += 16) {
        const dx = P[po] - px, dy = P[po + 1] - py, dz = P[po + 2] - pz, h = -(dx * P[po + 9] + dy * P[po + 10] + dz * P[po + 11]); if (h <= 0) continue;
        const r2 = dx * dx + dy * dy + dz * dz; if (this.isNear(k, r2)) continue; const r = Math.sqrt(r2), i = 1 / r, g = P[po + 12] * h * i / r2;
        if (g < 1e-4 || this.trace(px, py, pz, dx * i, dy * i, dz * i, r - 0.003) !== -3) continue; const v = g * this.trans; add(dx * i, dy * i, dz * i, P[po + 13] * v, P[po + 14] * v, P[po + 15] * v);
      }
      for (const l of this.bulbs) {
        const dx = l.p[0] - px, dy = l.p[1] - py, dz = l.p[2] - pz, r2 = dx * dx + dy * dy + dz * dz, r = Math.sqrt(r2), i = 1 / r; let g = 1 / Math.max(r2, 0.25);
        if (l.dir) { const e = -(dx * l.dir[0] + dy * l.dir[1] + dz * l.dir[2]) * i, u = Math.min(1, Math.max(0, (e - l.cos0) / (l.cos1 - l.cos0 + 1e-6))); g *= u * u * (3 - 2 * u); }
        if (g > 0 && this.trace(px, py, pz, dx * i, dy * i, dz * i, r) === -3) { g *= this.trans; add(dx * i, dy * i, dz * i, l.c[0] * g, l.c[1] * g, l.c[2] * g); }
      }
      if (this.sun) {
        // props get the sun from the probes: how much of the neighbourhood is in it
        let v = 0; for (let k = 0; k < 9; k++) { const a = ((k * G1 + 0.5) % 1 - 0.5) * sp * 0.6, b = ((k * G2 + 0.5) % 1 - 0.5) * sp * 0.6, c = (((k + 0.5) / 9) - 0.5) * sp * 0.6; if (!this.blocked(px + a, py + c, pz + b)) v += this.sunAt(px + a, py + c, pz + b, 0, 0) / 9; }
        const { d, e } = this.sun; v *= passOf(this.input.theme.look); if (v > 0) add(d[0], d[1], d[2], e[0] * v, e[1] * v, e[2] * v);
      }
      probe.set(acc, id * 27);
    }
  }

  /** after all stages: final irradiance (rgb) + ao with dilation and padding, and probes filled into rock */
  finish(): BakeResult {
    const m = this.mesh, W = m.atlasW, H = m.atlasH, { OUT, OUTI, OAO, valid, probe, pvalid } = this.buf, rgb = new Float32Array(W * H * 3), ao = new Float32Array(W * H).fill(1);
    for (let i = 0; i < rgb.length; i++) rgb[i] = OUT[i] + OUTI[i]; ao.set(OAO);
    m.quads.forEach((c, q) => { if (c.lw) grow(m, q, valid, [rgb], 3, 4, ao); });
    const src = rgb.slice(), sao = ao.slice();
    m.quads.forEach((c, q) => {
      if (!c.lw) return;
      for (let j = -2; j < c.lh + 2; j++) for (let i = -2; i < c.lw + 2; i++) {
        if (i >= 0 && j >= 0 && i < c.lw && j < c.lh) { i = c.lw - 1; continue; }
        let s = this.texelAt(q, i, j); if (s < 0 || !valid[s]) s = c.lx + Math.min(c.lw - 1, Math.max(0, i)) + W * (c.ly + Math.min(c.lh - 1, Math.max(0, j)));
        const t = c.lx + i + W * (c.ly + j); for (let k = 0; k < 3; k++) rgb[t * 3 + k] = src[s * 3 + k]; ao[t] = sao[s];
      }
    });
    // sunlight: covered texels copy a lit neighbour, unlit ones next to the light learn which opening it came through
    const sun = new Uint8Array(W * H * 4); { const { S, SP, SA } = this.buf; for (let i = 0; i < W * H; i++) { sun[i * 4] = Math.round(Math.min(1, S[i]) * 255); sun[i * 4 + 1] = SP[i]; sun[i * 4 + 2] = SA[i] * 100; } }
    if (this.sun) for (let pass = 0; pass < 3; pass++) {
      const was = sun.slice();
      m.quads.forEach((c, q) => {
        if (!c.lw || dot(this.sun!.d, c.n) <= 0.01) return;
        for (let j = -2; j < c.lh + 2; j++) for (let i = -2; i < c.lw + 2; i++) {
          const t = c.lx + i + W * (c.ly + j), inside = i >= 0 && j >= 0 && i < c.lw && j < c.lh; if (inside && was[t * 4]) continue;
          if (!inside) { let s = this.texelAt(q, i, j); if (s < 0) s = c.lx + Math.min(c.lw - 1, Math.max(0, i)) + W * (c.ly + Math.min(c.lh - 1, Math.max(0, j))); for (let k = 0; k < 3; k++) sun[t * 4 + k] = was[s * 4 + k]; continue; }
          if (was[t * 4 + 1]) { if (valid[t]) continue; }
          for (let y = -1, done = false; y < 2 && !done; y++) for (let x = -1; x < 2; x++) { const a = i + x, b = j + y; if (a < 0 || b < 0 || a >= c.lw || b >= c.lh) continue; const s = (c.lx + a + W * (c.ly + b)) * 4; if (!was[s + 1]) continue; sun[t * 4 + 1] = was[s + 1]; sun[t * 4 + 2] = was[s + 2]; if (!valid[t]) sun[t * 4] = was[s]; done = true; break; }
        }
      });
    }
    // probes in rock take the mean of their valid neighbours
    const [nx, ny, nz] = this.pn, filled = pvalid.slice(); let mean = 0, mc = 0;
    for (let i = 0; i < filled.length; i++) if (filled[i]) { mean += (0.2126 * probe[i * 27] + 0.7152 * probe[i * 27 + 1] + 0.0722 * probe[i * 27 + 2]) * 0.886227; mc++; }
    for (let it = 0; it < 4; it++) {
      const add: number[] = [];
      for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
        const i = x + nx * (z + nz * y); if (filled[i]) continue; const s = new Float64Array(27); let n = 0;
        for (const [a, b, c] of DIRS.map((d) => DIR_VEC[d])) { const X = x + a, Y = y + b, Z = z + c; if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz) continue; const k = X + nx * (Z + nz * Y); if (!filled[k]) continue; n++; for (let e = 0; e < 27; e++) s[e] += probe[k * 27 + e]; }
        if (n) { for (let e = 0; e < 27; e++) probe[i * 27 + e] = s[e] / n; add.push(i); }
      }
      for (const i of add) filled[i] = 1;
    }
    return { hash: m.hash, W, H, density: m.density, rgb, ao, sun, mean: mean / (mc || 1), pn: this.pn, spacing: this.spacing, porigin: this.porigin, probe: new Float32Array(probe), pvalid: new Uint8Array(pvalid) };
  }
}
export interface BakeResult { hash: string; W: number; H: number; density: number; rgb: Float32Array; ao: Float32Array; /** rgba: sun coverage, opening plane in half metres, its axis * 100, unused */ sun: Uint8Array; mean: number; pn: Vec3; spacing: number; porigin: Vec3; probe: Float32Array; pvalid: Uint8Array }

function grow(m: StaticMesh, q: number, valid: Uint8Array, bufs: Float32Array[], ch: number, rings: number, one?: Float32Array) {
  const c = m.quads[q], W = m.atlasW; let todo: number[] = [];
  for (let j = 0; j < c.lh; j++) for (let i = 0; i < c.lw; i++) if (!valid[c.lx + i + W * (c.ly + j)]) todo.push(i, j); if (!todo.length) return;
  const ok = new Uint8Array(c.lw * c.lh); for (let j = 0; j < c.lh; j++) for (let i = 0; i < c.lw; i++) ok[i + j * c.lw] = valid[c.lx + i + W * (c.ly + j)];
  for (let r = 0; r < rings && todo.length; r++) {
    const next: number[] = [], done: number[] = [];
    for (let k = 0; k < todo.length; k += 2) {
      const i = todo[k], j = todo[k + 1], t = c.lx + i + W * (c.ly + j); let n = 0; const s = [0, 0, 0, 0];
      for (let y = Math.max(0, j - 1); y <= Math.min(c.lh - 1, j + 1); y++) for (let x = Math.max(0, i - 1); x <= Math.min(c.lw - 1, i + 1); x++) if (ok[x + y * c.lw]) { const e = c.lx + x + W * (c.ly + y); for (let h = 0; h < ch; h++) s[h] += bufs[0][e * ch + h]; if (one) s[3] += one[e]; n++; }
      if (!n) { next.push(i, j); continue; } for (let h = 0; h < ch; h++) bufs[0][t * ch + h] = s[h] / n; if (one) one[t] = s[3] / n; done.push(i + j * c.lw);
    }
    for (const d of done) ok[d] = 1; todo = next;
  }
}
/** single-threaded bake, yields to the event loop about every `slice` ms */
export async function bakeHere(input: BakeInput, q: BakeQuality, slice = 40): Promise<BakeResult> {
  const b = new Baker(input, q, (n) => new ArrayBuffer(n)); let t = performance.now();
  for (const s of b.plan()) for (let i = 0, n = b.work(s).length; i < n; i++) { b.run(s, i); if (performance.now() - t > slice) { await new Promise((r) => setTimeout(r)); t = performance.now(); } }
  return b.finish();
}
export { MATS };
