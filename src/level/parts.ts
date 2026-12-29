// Building parts shared by chambers: the station's window frames and gates. Long clean lines and cut corners.
import type { LevelBuilder } from './builder';
import type { Mat, Vec3 } from './types';

export interface FrameOpts {
  /** length of the cut corner, metres (0 = square) */ cut?: number;
  /** cut the lower corners too */ low?: boolean;
  /** width of the bar and how far it stands out from the wall */ bar?: number; deep?: number;
  mat?: Mat;
  /** what fills the cut corners */ plate?: Mat;
  /** 'paint': the opening is a painted face, corner cells get the plate's material. number: it is a bay that many cells deep, corner cells become solid. 'free': nothing but slabs, for frames off the grid */
  corner?: 'paint' | 'free' | number;
}
type WallDir = '+x' | '-x' | '+z' | '-z';
const r = (v: number) => Math.round(v * 1000) / 1000;

/** A frame with cut corners on a wall facing `dir` whose surface is at `plane`; u runs along the wall (x or z), y is up. */
export function frame(b: LevelBuilder, dir: WallDir, plane: number, [u0, u1]: [number, number], [y0, y1]: [number, number], o: FrameOpts = {}) {
  const { cut = 0, low = false, bar = 0.2, deep = 0.3, mat = 'brass', plate = 'graphite', corner = 'paint' } = o, s = dir[0] === '+' ? 1 : -1, alongX = dir[1] === 'z', c0 = low ? cut : 0;
  const box = (a0: number, a1: number, h0: number, h1: number) => { const [p0, p1] = s > 0 ? [plane, plane + deep] : [plane - deep, plane]; if (alongX) b.box([r(a0), r(h0), r(p0)], [r(a1), r(h1), r(p1)], mat); else b.box([r(p0), r(h0), r(a0)], [r(p1), r(h1), r(a1)], mat); };
  box(u0 + cut, u1 - cut, y1 - bar, y1); if (low) box(u0 + cut, u1 - cut, y0, y0 + bar); box(u0, u0 + bar, y0 + c0, y1 - cut); box(u1 - bar, u1, y0 + c0, y1 - cut);
  if (!cut) return;
  const slab = (u: number, y: number, ku: number, ky: number, back: number, len: number, thick: number, d: number, m: Mat) => {
    // a slab across the corner; its normal points into the opening
    const U = r(u - ku * back * Math.SQRT1_2), Y = r(y - ky * back * Math.SQRT1_2), P = r(plane + s * d / 2);
    b.panel(alongX ? [U, Y, P] : [P, Y, U], alongX ? ku * 90 : ku > 0 ? 0 : 180, ky * 45, d, r(len), m, r(thick));
  };
  for (const ku of [1, -1]) for (const ky of low ? [1, -1] : [-1]) {
    const u = ku > 0 ? u0 + cut / 2 : u1 - cut / 2, y = ky > 0 ? y0 + cut / 2 : y1 - cut / 2, L = cut * Math.SQRT2, H = cut / Math.SQRT2;
    slab(u, y, ku, ky, 0, L, bar, deep, mat);
    if (corner === 'free') { slab(u, y, ku, ky, bar, L, H / 2 - bar / 2, deep - 0.06, plate); slab(u, y, ku, ky, bar / 2 + H / 2, L / 2 + bar, H / 2, deep - 0.06, plate); continue; }
    slab(u, y, ku, ky, bar, L - 2 * bar, Math.SQRT1_2 - bar, deep - 0.1, plate); // covers the half cells along the cut; whole cells beyond it belong to the wall
    for (let i = 0; i < cut - 1; i++) for (let j = 0; j < cut - 1 - i; j++) {
      const U = ku > 0 ? u0 + i : u1 - 1 - i, Y = ky > 0 ? y0 + j : y1 - 1 - j, n = corner === 'paint' ? 1 : corner, lo = corner === 'paint' ? (s > 0 ? plane : plane - 1) : (s > 0 ? plane - n : plane);
      const min: Vec3 = alongX ? [U, Y, lo] : [lo, Y, U], max: Vec3 = alongX ? [U + 1, Y + 1, lo + n] : [lo + n, Y + 1, U + 1]; if (corner === 'paint') b.paint(dir, min, max, plate); else b.fill(min, max, plate);
    }
  }
}

/** A gate round a lift or a door: a slim frame with cut corners set into a dark one. Origin on the floor in the middle of the doorway. */
export function gate(b: LevelBuilder, dir: WallDir, plane: number, u: number, y: number, half: number, high: number, deep = 1.2) {
  frame(b, dir, plane, [u - half - 0.25, u + half + 0.25], [y, y + high + 0.25], { cut: 1, bar: 0.25, deep: deep - 0.15, corner: 'free' });
  frame(b, dir, plane, [u - half - 0.95, u + half + 0.95], [y, y + high + 0.95], { bar: 0.7, deep, mat: 'graphite' });
}
