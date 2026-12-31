// The reward for a solved chamber: behind the results the camera stands in front of that chamber's sight, which the card leaves free on the right.
import { Euler, Quaternion, Vector3 } from 'three';
import type { World } from '../../sim/world';
import type { GameView } from './index';

/** a free standpoint per chamber: x, y, z, then yaw and pitch in degrees as in `spawn`. All have at least 1.3 m of air round them */
export const SIGHTS: Record<string, [number, number, number, number, number]> = {
  l01: [59.5, 20.6, 27.5, 294, 0],
  l02: [7.5, 24.6, 15.5, 301, 5.6],
  l03: [47.5, 16.6, 27.5, 304, 7],
  l04: [33.5, 8.6, 35.5, 371, 9.8],
  l05: [55.5, 18.6, 27.5, 315, -11.2],
  l06: [25.5, 16.6, 35.5, 316, 8.4],
  l07: [37.5, 18.6, 59.5, 221, -5.6],
  l08: [43.5, 18.6, 25.5, 302, 2.1],
  l09: [47.5, 50.6, 17.5, 274, 10.1],
  l10: [59.5, 14.6, 19.5, 314, 7],
  l11: [27.5, 12.6, 23.5, 113, 0.7],
  l12: [51.5, 8.6, 19.5, 292, 9.8],
  l13: [27.5, 16.6, 47.5, 29, -4.2],
  l14: [12.5, 12.6, 22.5, 335, 6],
  l15: [11.5, 22.6, 15.5, 318, 1],
  l16: [39.5, 26.6, 63.5, 213, -6.3],
  l17: [37.5, 12.6, 37.5, 262, -2.1],
  l18: [53.5, 16.6, 47.5, 30, 0.7],
  l19: [25.5, 10.6, 21.5, 359, 0],
  l20: [71.5, 14.6, 13.5, 302, -2.1],
  l21: [15.5, 22.6, 17.5, 326, -3.5],
  m01: [27.5, 13.6, 19.5, 20, 9.6],
  m02: [43.5, 13.6, 23.5, 296, 4],
  m03: [47.5, 13.6, 27.5, 20, 3.2],
  m04: [35.5, 16.6, 15.5, 288, 4],
  m05: [15.5, 10.6, 27.5, 4, 4.8],
  m06: [11.5, 10.6, 19.5, 5, 11.2],
  m07: [43.5, 16.6, 35.5, 224, 12],
  m08: [19.5, 13.6, 23.5, 220, 12],
  m09: [15.5, 10.6, 31.5, 20, 12],
  m10: [75.5, 22.6, 27.5, 8, 8.8],
};
const rad = Math.PI / 180, smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, Y = new Vector3(0, 1, 0);

/** The player stands in a closed lift: the picture dips to black, opens at the standpoint, comes to rest within 2.5 seconds and then only drifts. */
export function showSight(w: World, view: GameView, still: boolean) {
  const s = SIGHTS[w.def.id]; if (!s || w.def.theme.look !== 'meridian') return;
  const at = new Vector3(s[0], s[1], s[2]), light = w.def.theme.exposure ?? 1, t0 = performance.now(), own = w.camera, q = new Quaternion(), e = new Euler(0, 0, 0, 'YXZ'), off = new Vector3();
  w.camera = (p, o) => {
    const t = (performance.now() - t0) / 1000 - 0.45; view.post.exposure = light * (still ? 1 : t < 0 ? 1 - smooth(-0.4, -0.05, t) : smooth(0, 0.8, t)); if (t < 0 && !still) { own.call(w, p, o); return; }
    const far = still ? 0 : (1 - smooth(-0.6, 2.5, t)) ** 1.5, k = still ? 0 : smooth(1.5, 9, t); e.set((s[4] - 3 * far + 0.7 * k * Math.sin(t * 0.17)) * rad, (s[3] + 13 * far + 2.2 * k * Math.sin(t * 0.09)) * rad, 0);
    o.copy(q.setFromEuler(e)); off.set(-0.35 * k * Math.sin(t * 0.09), 0.15 * k * Math.sin(t * 0.13), 1.1 * far).applyAxisAngle(Y, s[3] * rad); p.copy(at).add(off);
  };
}
