import type { LevelBuilder } from './builder';
import type { Dir, Vec3 } from './types';

/**
 * One great window: a `void` face with a slim frame, struts across its upper corners (a clipped frame) and ribs at the given places.
 * `at` = coordinate of the wall's surface, u = the wall's horizontal axis, v = height. Frame and ribs stand 0.25 m proud, so one can step over them.
 * Never struts at the bottom: they are ramps, and somebody would climb them.
 */
export function greatWindow(b: LevelBuilder, dir: Exclude<Dir, '+y' | '-y'>, at: number, [u0, u1]: [number, number], [v0, v1]: [number, number], o: { ribs?: number[]; corner?: number } = {}) {
  const xWall = dir[1] === 'x', s = dir[0] === '+' ? 1 : -1, cell = s > 0 ? at : at - 1, D = 0.25, W = 0.3, c = o.corner ?? 0;
  const p = (u: number, v: number, d: number): Vec3 => (xWall ? [d, v, u] : [u, v, d]);
  b.paint(dir, p(u0, v0, cell), p(u1, v1, cell + 1), 'void');
  const bar = (a0: number, a1: number, h0: number, h1: number) => b.box(p(a0, h0, Math.min(at, at + s * D)), p(a1, h1, Math.max(at, at + s * D)), 'brass');
  bar(u0 - W, u1 + W, v0 - W, v0); bar(u0 - W, u1 + W, v1, v1 + W); bar(u0 - W, u0, v0, v1); bar(u1, u1 + W, v0, v1);
  for (const r of o.ribs ?? []) bar(r - W / 2, r + W / 2, v0, v1);
  // struts: slabs whose face looks at the middle of the window
  if (c) for (const i of [1, -1]) {
    const k = c / 2, u = i > 0 ? u0 + k : u1 - k, v = v1 - k, yaw = xWall ? (i > 0 ? 0 : 180) : i * 90;
    b.panel(p(u, v, at + s * D / 2), yaw, -45, D, c * Math.SQRT2, 'brass', W);
  }
}
