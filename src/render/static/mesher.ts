// Turns a LevelBuilder into quads with packed lightmap charts. Pure data, no three.js: runs the same in Node (baker) and browser.
import { DIRS, DIR_VEC, MATS, type LevelBuilder } from '../../level/builder';
import { RIFTABLE, type BrushDef, type Mat, type ThemeDef, type Vec3 } from '../../level/types';

/** bump to invalidate every bake */
export const MESH_VERSION = 9;
/** the same for the station alone */
const STATION_VERSION = 6;
export const PAD = 2;
/** drawn 1.5 mm.. above coplanar rock so that flush brushes do not z-fight */
const FLUSH = 0.003;

export interface Quad {
  mat: Mat;
  /** corner, unit edge directions (u x v = n), normal */
  o: Vec3; u: Vec3; v: Vec3; n: Vec3;
  w: number; h: number;
  /** pattern coordinates (metres) of the corner; world aligned for axis-aligned faces */
  pu: number; pv: number;
  /** dir index for grid faces, -1 for brush faces */
  grid: number;
  brush: number;
  /** lightmap chart in texels without padding. lw = 0: no chart */
  lx: number; ly: number; lw: number; lh: number;
  /** glow on a ceiling, big enough to be a skylight: shows the outside and lets the sun in */
  sky?: boolean;
}
/** Opaque brush as an oriented box. face order: +u -u +v -v +n -n ; quad = -1 when culled */
export interface Obb { c: Vec3; ax: [Vec3, Vec3, Vec3]; half: Vec3; quads: number[]; kind: BrushDef['kind']; aabb: [Vec3, Vec3]; axis: boolean }
/** decorative strip between riftable and rift-proof surfaces */
export interface Trim { quad: number; a: Vec3; b: Vec3; /** in-plane direction pointing onto the dark side */ side: Vec3; n: Vec3 }
export interface StaticMesh {
  quads: Quad[]; obbs: Obb[]; trims: Trim[];
  density: number; atlasW: number; atlasH: number;
  /** quad index per (cell*6+dir), -1 = none */
  cellQuad: Int32Array;
  hash: string;
}

export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mad = (a: Vec3, b: Vec3, s: number): Vec3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const neg = (a: Vec3): Vec3 => [-a[0] || 0, -a[1] || 0, -a[2] || 0];
const Y: Vec3 = [0, 1, 0];

/** u and v per dir index; walls have v = up */
const FRAME: [Vec3, Vec3][] = [
  [[0, 0, -1], Y], [[0, 0, 1], Y],
  [[1, 0, 0], [0, 0, -1]], [[1, 0, 0], [0, 0, 1]],
  [[1, 0, 0], Y], [[-1, 0, 0], Y],
];
export const lightmapped = (m: Mat) => m !== 'glow' && m !== 'spring' && m !== 'void';

export function panelAxes(yaw: number, pitch: number): { n: Vec3; u: Vec3; v: Vec3 } {
  const y = yaw * Math.PI / 180, p = pitch * Math.PI / 180;
  const n: Vec3 = [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)];
  const u: Vec3 = [Math.cos(y), 0, -Math.sin(y)];
  return { n, u, v: cross(n, u) };
}

export function brushObb(b: BrushDef): Obb {
  let c: Vec3, ax: [Vec3, Vec3, Vec3], half: Vec3;
  if (b.kind === 'panel') {
    const { n, u, v } = panelAxes(b.yaw, b.pitch), t = b.thick ?? 0.3;
    c = mad(b.pos, n, -t / 2); ax = [u, v, n]; half = [b.w / 2, b.h / 2, t / 2];
  } else {
    c = [0, 1, 2].map((i) => (b.min[i] + b.max[i]) / 2) as Vec3;
    half = [0, 1, 2].map((i) => (b.max[i] - b.min[i]) / 2) as Vec3;
    ax = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  }
  const r = [0, 1, 2].map((i) => Math.abs(ax[0][i]) * half[0] + Math.abs(ax[1][i]) * half[1] + Math.abs(ax[2][i]) * half[2]) as Vec3;
  return { c, ax, half, quads: [-1, -1, -1, -1, -1, -1], kind: b.kind, axis: b.kind !== 'panel',
    aabb: [[c[0] - r[0], c[1] - r[1], c[2] - r[2]], [c[0] + r[0], c[1] + r[1], c[2] + r[2]]] };
}
export function inObb(o: Obb, x: number, y: number, z: number, eps = 0): boolean {
  const dx = x - o.c[0], dy = y - o.c[1], dz = z - o.c[2];
  for (let i = 0; i < 3; i++) { const a = o.ax[i]; if (Math.abs(dx * a[0] + dy * a[1] + dz * a[2]) > o.half[i] + eps) return false; }
  return true;
}

function brushQuads(level: LevelBuilder, obbs: Obb[], bi: number, out: Quad[]) {
  const b = level.brushes[bi], o = obbs[bi];
  if (b.kind === 'glass' || b.kind === 'grate') return;
  const near = obbs.filter((q, i) => i !== bi && (q.kind === 'box' || q.kind === 'panel') && [0, 1, 2].every((k) => q.aabb[0][k] < o.aabb[1][k] + 0.05 && q.aabb[1][k] > o.aabb[0][k] - 0.05));
  const covered = (p: Vec3) => level.isSolid(Math.floor(p[0]), Math.floor(p[1]), Math.floor(p[2])) || near.some((q) => inObb(q, p[0], p[1], p[2], -1e-4));
  for (let f = 0; f < 6; f++) {
    const a = f >> 1, s = f & 1 ? -1 : 1, n: Vec3 = s > 0 ? o.ax[a] : neg(o.ax[a]);
    let u: Vec3, v: Vec3, mat: Mat = b.mat;
    if (b.kind === 'box') { [u, v] = FRAME[f]; }
    else if (a === 2) { u = s > 0 ? o.ax[0] : neg(o.ax[0]); v = o.ax[1]; }
    else if (a === 0) { v = o.ax[1]; u = cross(v, n); }
    else { u = o.ax[0]; v = cross(n, u); }
    // the rim and the back of a tilted slab never take a rift, so they are dark
    if (b.kind === 'panel' && f !== 4 && RIFTABLE[mat]) mat = 'graphite';
    const ext = (d: Vec3) => Math.abs(dot(d, o.ax[0])) * o.half[0] + Math.abs(dot(d, o.ax[1])) * o.half[1] + Math.abs(dot(d, o.ax[2])) * o.half[2];
    const hu = ext(u), hv = ext(v), fc = mad(o.c, n, o.half[a]);
    const org = mad(mad(fc, u, -hu), v, -hv), w = hu * 2, h = hv * 2;
    const su = Math.min(24, Math.max(2, Math.ceil(w * 3))), sv = Math.min(24, Math.max(2, Math.ceil(h * 3)));
    let open = false;
    for (let j = 0; j < sv && !open; j++) for (let i = 0; i < su && !open; i++)
      open = !covered(mad(mad(mad(org, u, (i + 0.5) / su * w), v, (j + 0.5) / sv * h), n, 0.01));
    if (!open) continue;
    const plane = dot(org, n);
    const oo = b.kind === 'box' && Math.abs(plane - Math.round(plane)) < 1e-4 ? mad(org, n, FLUSH) : org;
    o.quads[f] = out.length;
    out.push({ mat, o: oo, u, v, n, w, h, pu: b.kind === 'box' ? dot(org, u) : 0, pv: b.kind === 'box' ? dot(org, v) : 0, grid: -1, brush: bi, lx: 0, ly: 0, lw: 0, lh: 0 });
  }
}

function pack(quads: Quad[], density: number): { w: number; h: number } {
  const c = quads.filter((q) => lightmapped(q.mat)); let area = 0, widest = 0;
  for (const q of c) {
    q.lw = Math.max(2, Math.ceil(q.w * density - 1e-6)); q.lh = Math.max(2, Math.ceil(q.h * density - 1e-6));
    area += (q.lw + 2 * PAD) * (q.lh + 2 * PAD); widest = Math.max(widest, q.lw + 2 * PAD);
  }
  let W = 256; while (W < widest || (W < 4096 && W * W < area * 1.1)) W *= 2;
  // skyline bottom-left packing, tallest first
  const order = c.map((q, i) => i).sort((a, b) => c[b].lh - c[a].lh || c[b].lw - c[a].lw || a - b);
  let sky: [number, number, number][] = [[0, 0, W]], H = 0; // x, y, width
  for (const i of order) {
    const q = c[i], w = q.lw + 2 * PAD, h = q.lh + 2 * PAD;
    let by = Infinity, bx = 0;
    for (let s = 0; s < sky.length; s++) {
      const x = sky[s][0]; if (x + w > W) break;
      let y = 0; for (let k = s; k < sky.length && sky[k][0] < x + w; k++) y = Math.max(y, sky[k][1]);
      if (y < by) { by = y; bx = x; }
    }
    q.lx = bx + PAD; q.ly = by + PAD; H = Math.max(H, by + h);
    const next: typeof sky = []; let put = false;
    for (const s of sky) {
      const e = s[0] + s[2];
      if (e <= bx || s[0] >= bx + w) { if (!put && s[0] >= bx + w) { next.push([bx, by + h, w]); put = true; } next.push(s); continue; }
      if (s[0] < bx) next.push([s[0], s[1], bx - s[0]]);
      if (!put) { next.push([bx, by + h, w]); put = true; }
      if (e > bx + w) next.push([bx + w, s[1], e - bx - w]);
    }
    sky = next.filter((s, k) => s[2] > 0 && !(k && next[k - 1] === s));
  }
  return { w: W, h: Math.max(4, Math.ceil(H / 4) * 4) };
}

function buildTrims(level: LevelBuilder, quads: Quad[], cellQuad: Int32Array): Trim[] {
  const out: Trim[] = [], N = level.def.size;
  const at = (c: Vec3, d: number) => level.inside(...c) ? cellQuad[level.idx(...c) * 6 + d] : -1;
  for (let d = 0; d < 6; d++) for (const e of [0, 1, 2, 3, 4, 5]) {
    if (e >> 1 === d >> 1) continue;
    const run = 3 - (d >> 1) - (e >> 1), s = DIR_VEC[DIRS[e]], n = DIR_VEC[DIRS[d]], a = d >> 1, b = e >> 1;
    const c: Vec3 = [0, 0, 0];
    for (c[a] = 0; c[a] < N[a]; c[a]++) for (c[b] = 0; c[b] < N[b]; c[b]++) {
      let start = -1, dark = -1;
      for (c[run] = 0; c[run] <= N[run]; c[run]++) {
        const q = c[run] < N[run] ? at(c, d) : -1;
        let k = -1;
        if (q >= 0 && RIFTABLE[quads[q].mat]) { k = at([c[0] + s[0], c[1] + s[1], c[2] + s[2]], d); if (k >= 0 && (RIFTABLE[quads[k].mat] || !lightmapped(quads[k].mat) || quads[k].mat === 'brass')) k = -1; }
        if (k !== dark) {
          if (dark >= 0) {
            const p: Vec3 = [0, 0, 0]; p[a] = c[a] + (d & 1 ? 1 : 0); p[b] = c[b] + (e & 1 ? 0 : 1);
            const A: Vec3 = [...p], B: Vec3 = [...p]; A[run] = start; B[run] = c[run];
            out.push({ quad: dark, a: A, b: B, side: s, n });
          }
          start = c[run]; dark = k;
        }
      }
    }
  }
  return out;
}

/** a glow cell on a ceiling belongs to a skylight when some 3x3 block of glow covers it */
function markSkylights(level: LevelBuilder, quads: Quad[]) {
  const G = MATS.indexOf('glow') + 1, D = DIRS.indexOf('-y');
  const glow = (x: number, y: number, z: number) => level.inside(x, y, z) && !level.isSolid(x, y, z) && level.isSolid(x, y + 1, z) && level.faceMat[level.idx(x, y, z) * 6 + D] === G;
  const block = (x: number, y: number, z: number) => { for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (!glow(x + a, y, z + b)) return false; return true; };
  for (const q of quads) if (q.mat === 'glow' && q.grid === D) {
    const x0 = Math.round(q.o[0]), y = Math.round(q.o[1]) - 1, z0 = Math.round(Math.min(q.o[2], q.o[2] + q.v[2] * q.h + q.u[2] * q.w)); let n = 0;
    for (let z = z0; z < z0 + q.h; z++) for (let x = x0; x < x0 + q.w; x++) { let hit = false; for (let a = -2; a < 1 && !hit; a++) for (let b = -2; b < 1 && !hit; b++) hit = block(x + a, y, z + b); if (hit) n++; }
    q.sky = n * 2 > q.w * q.h;
  }
}

function hashOf(level: LevelBuilder, t: Pick<ThemeDef, 'look' | 'sun' | 'sky' | 'glow'>, density: number): string {
  const theme = [t.look, t.sun, t.sky, t.glow, ...(t.look === 'meridian' ? [STATION_VERSION] : [])]; // fog and exposure do not touch the bake
  let a = 0x811c9dc5, b = 0x1b873593;
  const mix = (x: number) => { a = Math.imul(a ^ x, 0x01000193); b = Math.imul((b << 5 | b >>> 27) ^ x, 0x5bd1e995); };
  const str = (s: string) => { for (let i = 0; i < s.length; i++) mix(s.charCodeAt(i)); };
  str(JSON.stringify([MESH_VERSION, density, level.def.size, !!level.def.openWorld, level.brushes, level.lights, theme], (_, v) => typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v)); // sin and tan differ in the last digits between engines
  for (let i = 0; i < level.solid.length; i++) if (level.solid[i]) mix(i); else for (let d = 0; d < 6; d++) mix(level.faceMat[i * 6 + d]);
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
}

/** density = texels per metre; 0 picks the best that fits the size budget */
export function buildMesh(level: LevelBuilder, theme: ThemeDef, density = 0): StaticMesh {
  const quads: Quad[] = [], cellQuad = new Int32Array(level.solid.length * 6).fill(-1);
  for (const f of level.faces()) {
    const d = DIRS.indexOf(f.dir), [u, v] = FRAME[d], n = DIR_VEC[f.dir], a = d >> 1;
    const size: Vec3 = [f.max[0] - f.min[0], f.max[1] - f.min[1], f.max[2] - f.min[2]];
    const o: Vec3 = [...f.min];
    for (const e of [u, v]) for (let i = 0; i < 3; i++) if (e[i] < 0) o[i] = f.max[i];
    const w = Math.abs(dot(size, u)), h = Math.abs(dot(size, v)), id = quads.length;
    quads.push({ mat: f.mat, o, u, v, n, w, h, pu: dot(o, u), pv: dot(o, v), grid: d, brush: -1, lx: 0, ly: 0, lw: 0, lh: 0 });
    const lo: Vec3 = [...f.min], hi: Vec3 = [...f.max];
    if (d & 1) { lo[a]--; } else hi[a]++;
    for (let y = lo[1]; y < hi[1]; y++) for (let z = lo[2]; z < hi[2]; z++) for (let x = lo[0]; x < hi[0]; x++) cellQuad[level.idx(x, y, z) * 6 + d] = id;
  }
  markSkylights(level, quads);
  const obbs = level.brushes.map(brushObb);
  for (let i = 0; i < obbs.length; i++) brushQuads(level, obbs, i, quads);
  if (!density) {
    let area = 0; for (const q of quads) if (lightmapped(q.mat)) area += q.w * q.h;
    density = area * 64 < 1.3e6 ? 8 : area * 36 < 2.1e6 ? 6 : area * 25 < 2.4e6 ? 5 : 4;
  }
  const { w, h } = pack(quads, density);
  return { quads, obbs, trims: buildTrims(level, quads, cellQuad), density, atlasW: w, atlasH: h, cellQuad, hash: hashOf(level, theme, density) };
}

export type GroupKey = Mat | 'trim' | 'plate' | 'bob';
/** station: brass on a face as big as this is black steel with brass laid in, full brass is for narrow members */
export const isPlate = (q: Pick<Quad, 'mat' | 'w' | 'h'>) => q.mat === 'brass' && Math.min(q.w, q.h) > 1.25;
/** how many plates of about 5 m a length is divided into */
export const plateFields = (l: number) => Math.max(1, Math.round(l / 5));
/** drawn as an opening to the outside instead of as a surface */
export const isOpening = (q: Quad) => q.mat === 'void' || !!q.sky;
export interface GroupData { pos: number[]; nor: number[]; tan: number[]; uv: number[]; lm: number[]; /** see BACK */ back: number[]; idx: number[] }
const group = (): GroupData => ({ pos: [], nor: [], tan: [], uv: [], lm: [], back: [], idx: [] });
/** Who wins where two surfaces share a plane: each step lies a hair further back in depth (never in place), or they flicker through each other from afar */
export const BACK = { /* things: 0 to 1.5, see props/material.ts */ glow: 2, brass: 3, other: 4, grid: 5 } as const;
const backOf = (q: Quad) => q.brush < 0 ? BACK.grid - (q.mat === 'glow' ? 0.5 : 0) : q.mat === 'glow' ? BACK.glow : q.mat === 'brass' ? BACK.brass : BACK.other;
/** pieces of one kind that overlap in one plane take turns: each lies 2.5 mm and 0.4 of a step in front of the one before */
function turns(quads: Quad[]): Map<Quad, number> {
  const out = new Map<Quad, number>(), rows = new Map<string, { q: Quad; lo: Vec3; hi: Vec3 }[]>();
  for (const q of quads) {
    if (q.brush < 0) continue; const far = mad(mad(q.o, q.u, q.w), q.v, q.h), c = [q.o, far, mad(q.o, q.u, q.w), mad(q.o, q.v, q.h)], lo = [0, 1, 2].map((i) => Math.min(...c.map((p) => p[i]))) as Vec3, hi = [0, 1, 2].map((i) => Math.max(...c.map((p) => p[i]))) as Vec3;
    const plane = Math.round(dot(q.o, q.n) * 200), id = (d: number) => `${backOf(q)} ${q.n.map((x) => Math.round(x * 500)).join()} ${plane + d}`, used = new Set<number>();
    for (const d of [-1, 0, 1]) for (const o of rows.get(id(d)) ?? []) if ([0, 1, 2].every((i) => Math.min(hi[i], o.hi[i]) - Math.max(lo[i], o.lo[i]) > (Math.abs(q.n[i]) > 0.999 ? -0.01 : 0.004))) used.add(out.get(o.q) ?? 0);
    let turn = 0; while (used.has(turn) && turn < 2) turn++; if (turn) out.set(q, turn);
    const k = id(0); let row = rows.get(k); if (!row) rows.set(k, row = []); row.push({ q, lo, hi });
  }
  return out;
}

function pushQuad(g: GroupData, c: Vec3[], n: Vec3, t: Vec3, uv: [number, number][], lm: [number, number][], back: number) {
  const b = g.pos.length / 3;
  for (let i = 0; i < 4; i++) { g.pos.push(...c[i]); g.nor.push(...n); g.tan.push(...t); g.uv.push(...uv[i]); g.lm.push(...lm[i]); g.back.push(back); }
  g.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
}

/** merged vertex data per material. uv = pattern metres, lm = normalised lightmap coordinates */
export function buildGroups(m: StaticMesh, plates = false, bob?: (o: Obb) => boolean): Map<GroupKey, GroupData> {
  const out = new Map<GroupKey, GroupData>();
  const get = (k: GroupKey) => { let g = out.get(k); if (!g) out.set(k, g = group()); return g; };
  // Leaning plates that close a cone overlap at their narrow end. Their edges take the steel of the plate, or every overlap shows as a brass or black triangle
  const leaning = m.obbs.map((o) => plates && !o.axis && o.quads.some((i) => { const q = m.quads[i]; return !!q && isPlate(q) && Math.abs(q.n[1]) > 0.02 && Math.abs(q.n[1]) < 0.98; }));
  // ... and where such a plate meets the next one it is cut along the ridge between them: [x at the foot, x at the head] for the left and the right side
  const cuts = new Map<Quad, { level: 'u' | 'v'; at: [number, number, number, number]; cut: [boolean, boolean] }>(), faces = m.quads.filter((q) => q.brush >= 0 && leaning[q.brush] && isPlate(q));
  for (const q of faces) {
    const level = Math.abs(q.u[1]) < 0.01 ? 'u' : 'v', H = q[level], S = level === 'u' ? q.v : q.u, W = level === 'u' ? q.w : q.h, L = level === 'u' ? q.h : q.w, best = [-1e9, -1e9, -1e9, -1e9], cut: [boolean, boolean] = [false, false]; // best: how far the ridge lies inside each corner (negative: outside, there the plate is made a little wider)
    for (const o of faces) {
      const turn = dot(o.n, q.n); if (o === q || turn < 0.8 || turn > 0.9995 || Math.abs(o.n[1] - q.n[1]) > 0.02) continue; // the neighbours in the same ring
      const side = dot(H, o.n) > 0 ? 1 : 0, mid = mad(mad(q.o, H, W / 2), S, L / 2), far = mad(mad(o.o, o.u, o.w / 2), o.v, o.h / 2), d = [mid[0] - far[0], mid[1] - far[1], mid[2] - far[2]] as Vec3; if (Math.hypot(...d) > W * 1.05 || dot(d, q.n) < 0) continue; // far away, or the hollow inside, where the overlap is hidden
      for (const e of [0, 1]) { const P = mad(mad(q.o, H, side ? W : 0), S, e ? L : 0), x = dot([P[0] - o.o[0], P[1] - o.o[1], P[2] - o.o[2]], o.n) / Math.abs(dot(H, o.n)); best[side * 2 + e] = Math.max(best[side * 2 + e], x); if (x > 0.05) cut[side] = true; }
    }
    const at = best.map((x, i) => { const k = cut[i >> 1] ? Math.min(W / 2, Math.max(-0.15, x)) : 0; return i > 1 ? W - k : k; }) as [number, number, number, number];
    if (cut[0] || cut[1]) cuts.set(q, { level, at, cut });
  }
  // the end faces of a cut plate are as wide as the plate is there
  for (const [f, c] of [...cuts]) for (const q of m.quads) {
    if (q.brush !== f.brush || isPlate(q)) continue; const s = dot(q.n, c.level === 'u' ? f.v : f.u); if (Math.abs(s) < 0.99) continue;
    const H = f[c.level], W = c.level === 'u' ? f.w : f.h, e = s > 0 ? 1 : 0, level = Math.abs(dot(q.u, H)) > 0.99 ? 'u' : 'v', [a, b] = dot(q[level], H) > 0 ? [c.at[e], c.at[2 + e]] : [W - c.at[2 + e], W - c.at[e]]; cuts.set(q, { level, at: [a, a, b, b], cut: [false, false] });
  }
  const turn = turns(m.quads), ofBob = m.obbs.map((o) => !!bob?.(o));
  const hidden = (q: Quad) => faces.some((f) => { const c = f.brush === q.brush && cuts.get(f); if (!c) return false; const s = dot(q.n, f[c.level]); return s > 0.99 ? c.cut[1] : s < -0.99 && c.cut[0]; }); // the side a cut plate turned to its neighbour
  for (const q of m.quads) {
    if (isOpening(q)) continue;
    const edge = q.brush >= 0 && q.mat === 'brass' && leaning[q.brush] && !isPlate(q); if (edge && hidden(q)) continue;
    const cut = cuts.get(q);
    const lamp = q.mat === 'glow' && q.brush >= 0; // strips narrower than a lamp get a spot next to its middle, where no look has a bar
    const E = q.brush >= 0 ? FLUSH + 0.0005 : 0.0008; // tiny overlap hides T-junction cracks
    const plate = plates && isPlate(q), su = plateFields(q.w) / q.w, sv = plateFields(q.h) / q.h; // plates: 0..1 per field, fields start and end at the edges of the face
    const c: Vec3[] = [], uv: [number, number][] = [], lm: [number, number][] = [];
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      let x = a ? q.w + E : -E, y = b ? q.h + E : -E; if (cut) { if (cut.level === 'u') x = cut.at[a * 2 + b] + (a ? E : -E); else y = cut.at[b * 2 + a] + (b ? E : -E); }
      c.push(mad(mad(mad(q.o, q.u, x), q.v, y), q.n, 0.0025 * (turn.get(q) ?? 0))); uv.push(edge ? [0.5, 0.5] : plate ? [x * su, y * sv] : lamp ? [q.w < 0.7 ? 0.6 : q.pu + x, q.h < 0.7 ? 0.6 : q.pv + y] : [q.pu + x, q.pv + y]);
      lm.push(q.mat === 'glow' ? [x / q.w, y / q.h] : [(q.lx + x / q.w * q.lw) / m.atlasW, (q.ly + y / q.h * q.lh) / m.atlasH]);
    }
    pushQuad(get(q.brush >= 0 && ofBob[q.brush] && (q.mat === 'brass' || q.mat === 'graphite') ? 'bob' : plate || edge ? 'plate' : q.mat), c, q.n, q.u, uv, lm, backOf(q) - 0.4 * (turn.get(q) ?? 0));
  }
  const W = 0.055, H = 0.014, S = 0.01;
  for (const t of m.trims) {
    const q = m.quads[t.quad], dir: Vec3 = neg(cross(t.n, t.side)), len = Math.abs(dot(mad(t.b, t.a, -1), dir)), a = dot(mad(t.b, t.a, -1), dir) > 0 ? t.a : t.b;
    // dir x side = n
    const lmAt = (p: Vec3): [number, number] => {
      const d = mad(p, q.o, -1);
      return [(q.lx + Math.min(q.lw, Math.max(0, dot(d, q.u) / q.w * q.lw))) / m.atlasW, (q.ly + Math.min(q.lh, Math.max(0, dot(d, q.v) / q.h * q.lh))) / m.atlasH];
    };
    const strip = (s0: number, h0: number, s1: number, h1: number) => {
      const p = (l: number, s: number, h: number) => mad(mad(mad(a, dir, l), t.side, s), t.n, h);
      const c = [p(0, s0, h0), p(len, s0, h0), p(len, s1, h1), p(0, s1, h1)];
      const l = Math.hypot(s1 - s0, h1 - h0), n = mad([t.n[0] * (s1 - s0) / l, t.n[1] * (s1 - s0) / l, t.n[2] * (s1 - s0) / l], t.side, -(h1 - h0) / l);
      const o = dot(a, dir);
      pushQuad(get('trim'), c, n, dir, [[o, s0], [o + len, s0], [o + len, s1], [o, s1]], c.map((x) => lmAt(mad(x, t.side, 0.06))), BACK.other);
    };
    strip(-0.001, 0, S, H); strip(S, H, W - S, H); strip(W - S, H, W, 0);
  }
  return out;
}
export { MATS };
