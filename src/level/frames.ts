// Clean, long-lined framing for the station: slanted beams, cut window corners and a faceted frame round a lift, each with a seam of light.
import type { LevelBuilder } from './builder';
import type { Mat } from './types';

type P = readonly [u: number, y: number];
const r2 = (v: number) => Math.round(v * 100) / 100 || 0; // rounded: the lightmap is keyed by geometry
/** Beam in an upright plane. `axis` = the axis the plane is square to ('x': u runs along z, 'z': u runs along x), `p` = middle of the beam on that axis. Its inner face lies on the line a -> c, open space to the left. */
export function beam(b: LevelBuilder, axis: 'x' | 'z', p: number, a: P, c: P, depth: number, thick: number, mat: Mat, inset = 0, extra = 0): void {
  const du = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(du, dy), nu = -dy / L, ny = du / L, u = r2((a[0] + c[0]) / 2 + nu * inset), y = r2((a[1] + c[1]) / 2 + ny * inset), flip = nu < -1e-6;
  b.panel(axis === 'x' ? [r2(p), y, u] : [u, y, r2(p)], axis === 'x' ? (flip ? 180 : 0) : flip ? 270 : 90, r2(Math.atan2(ny, Math.abs(nu)) * 180 / Math.PI), depth, r2(L + extra), mat, thick);
}
/** the same with a seam of light along its inner face */
export function litBeam(b: LevelBuilder, axis: 'x' | 'z', p: number, a: P, c: P, depth: number, thick: number, extra = 0): void {
  beam(b, axis, p, a, c, depth, thick, 'graphite', 0, extra); beam(b, axis, p, a, c, 0.1, 0.05, 'glow', 0.03, -0.3);
}
/** cut the corners of a window u0..u1, y0..y1 by `c` metres */
export function cutCorners(b: LevelBuilder, axis: 'x' | 'z', p: number, u0: number, u1: number, y0: number, y1: number, c: number, depth = 0.4, which: 'top' | 'all' = 'all'): void {
  const t = r2(c * 0.7), go = (a: P, e: P) => litBeam(b, axis, p, a, e, depth, t);
  go([u1, y1 - c], [u1 - c, y1]); go([u0 + c, y1], [u0, y1 - c]);
  if (which === 'all') { go([u0, y0 + c], [u0 + c, y0]); go([u1 - c, y0], [u1, y0 + c]); }
}
/** faceted frame round a lift that faces along x, standing on height y */
export function liftFrame(b: LevelBuilder, x: number, y: number, z: number): void {
  const pts: P[] = [[z + 2, y], [z + 2, y + 3.3], [z + 1, y + 4.5], [z - 1, y + 4.5], [z - 2, y + 3.3], [z - 2, y]];
  for (let i = 0; i < 5; i++) litBeam(b, 'x', x, pts[i], pts[i + 1], 0.9, 0.4, i > 0 && i < 4 ? 0.3 : 0);
}
/**
 * One great window in a grid wall: straight sides, slanted shoulders rising 1:1 from height `ys` to `y1`. The glass is one plain rectangle, painted flush
 * (stepped glass would fall apart into strips); dark slabs in front of it cut the shoulders. (y1 - ys) must be even.
 */
export function greatWindow(b: LevelBuilder, dir: '+x' | '-x', x: number, z0: number, z1: number, y0: number, ys: number, y1: number): void {
  b.paint(dir, [x, y0, z0], [x + 1, y1, z1], 'void');
  const w = dir === '+x' ? x : x + 1, k = dir === '+x' ? 1 : -1, s = y1 - ys, p = w + k * 0.3, lo = Math.min(w, w + k * 0.3), hi = Math.max(w, w + k * 0.3);
  for (let i = 2; i < s; i += 2) b.box([lo, ys + i, z0], [hi, ys + i + 2, z0 + i], 'graphite').box([lo, ys + i, z1 - i], [hi, ys + i + 2, z1], 'graphite');
  litBeam(b, 'x', p, [z1, ys], [z1 - s, y1], 0.6, 1.5); litBeam(b, 'x', p, [z0 + s, y1], [z0, ys], 0.6, 1.5);
}
