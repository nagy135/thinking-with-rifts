// Where the camera goes outside the station (arrival.ts): the opening, a passage before each further act, and the ending.
// Metres; the axis of the station is y, the planet hangs below, the sun stands low at +x (angle 0 in the ring's plane).
import { Matrix4, Quaternion, Vector3 } from 'three';
import { GOAL, polar, RIM, WALL } from './arrival.mesh';

const rad = Math.PI / 180, { sin, cos, exp, log } = Math, clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), GOAL_DEG = GOAL.angle / rad;
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export type RouteName = 'arrival' | 'act2' | 'act3' | 'act4' | 'ending';
export interface Shot { pos: Vector3; /** direction of view */ dir: Vector3; roll: number; fov: number; near: number; /** which way is up, where it is not the station's axis */ up?: Vector3; /** 0..1 while going through a rift */ pass?: number }
export interface Route {
  length: number; /** the moment a still picture shows */ still: number; /** seconds of fading in, and of light at the end */ rise: number; glare: number;
  /** angles of the ring that get their small parts */ fine: [number, number]; /** middle and radius of the finer shadows */ sharp: [Vector3, number] | null;
  /** a wider glow round the sun */ haze: number;
  /** what the light at the end looks like: the lit lock, or the dark between two rooms */ ends: 'light' | 'dark';
  shot(t: number, s: Shot): void;
}

/** monotone where the keys are, smooth in between; column 0 of a key is its time */
function spline(keys: number[][], k: number, t: number, map = (x: number) => x): number {
  const n = keys.length; let i = 0; while (i < n - 2 && t > keys[i + 1][0]) i++;
  const T = (j: number) => keys[j][0], Y = (j: number) => map(keys[j][k]), s = (j: number) => (Y(j + 1) - Y(j)) / (T(j + 1) - T(j)), slope = (j: number) => { if (j === 0) return s(0) * 0.8; if (j === n - 1) return s(n - 2) * 0.7; const a = s(j - 1), b = s(j), ha = T(j) - T(j - 1), hb = T(j + 1) - T(j); return a * b <= 0 ? 0 : (a * hb + b * ha) / (ha + hb); };
  const h = T(i + 1) - T(i), u = clamp((t - T(i)) / h), a = slope(i) * h, b = slope(i + 1) * h, y0 = Y(i), y1 = Y(i + 1), u2 = u * u, u3 = u2 * u; return y0 * (2 * u3 - 3 * u2 + 1) + a * (u3 - 2 * u2 + u) + y1 * (3 * u2 - 2 * u3) + b * (u3 - u2);
}
const compass = (yaw: number, pitch: number, v: Vector3) => v.set(cos(yaw) * cos(pitch), sin(pitch), sin(yaw) * cos(pitch));

/** time, angle round the axis (relative to the window), metres before the rim, metres above the ring, then where it looks: compass and height in degrees, roll, field of view */
const ARRIVAL = [
  [0, 37, 6100, -1060, 343, -4, 2, 46],
  [3.5, 36.5, 4500, -900, 327, -2, 1.5, 46],
  [6.1, 32, 2300, -600, 323, 1, -1, 48],
  [8.5, 20, 620, -170, 336, 3, -4, 52],
  [10.6, 9, 200, -38, 340, 1, -3, 54],
  [12.2, 2.2, 92, -10, GOAL_DEG + 198, 0, -1, 56],
  [13.4, 0, 20, -6, GOAL_DEG + 180, 0, 0, 60],
  [18, 0, 6, -6, GOAL_DEG + 180, 0, 0, 66],
];
/** through the ring into the lock (arrival.lock.ts): time, metres above the middle of the window, metres inside it. Inside, down is where the camera was going */
const LOCK_WAY = [[11, -4, -130], [12.3, -4, -62], [13.6, -5, 0], [14.6, -10, 25], [15.5, -13, 37.5], [16.3, -8, 41.6], [18, 14, 42]], THROUGH = 13.6;
/** time, place (angle in degrees, radius, height), point looked at (the same), roll, field of view, near plane */
const passage = (keys: number[][], more: Pick<Route, 'sharp'> & Partial<Route>): Route => ({
  length: keys[keys.length - 1][0], still: keys[keys.length - 1][0] * 0.45, rise: 1.0, glare: 0.8, fine: [0, 0], haze: 0, ends: 'dark', ...more,
  shot(t, s) { const v = (k: number) => spline(keys, k, t); s.pos.copy(polar(v(1) * rad, v(2), v(3))); s.dir.copy(polar(v(4) * rad, v(5), v(6))).sub(s.pos).normalize(); s.roll = v(7); s.fov = v(8); s.near = v(9); },
});

export const ROUTES: Record<RouteName, Route> = {
  arrival: {
    length: 18, still: 3, rise: 2.3, glare: 0.9, fine: [GOAL.angle - 24 * rad, GOAL.angle + 36 * rad], sharp: [polar(GOAL.angle + 7 * rad, RIM - 60, 0), 560], haze: 0, ends: 'light',
    shot(t, s) { const v = (k: number) => spline(ARRIVAL, k, t), d = exp(spline(ARRIVAL, 2, t, log)); s.pos.copy(polar(GOAL.angle + v(1) * rad, WALL + d, v(3))); compass(v(4) * rad, v(5) * rad, s.dir); s.roll = v(6); s.fov = v(7); s.near = clamp(d * 0.02, 0.3, 12);
      const k = smooth(11.4, 13.3, t), into = compass(GOAL.angle + Math.PI, 0, new Vector3()); s.pos.lerp(polar(GOAL.angle, WALL, GOAL.y + spline(LOCK_WAY, 1, t)).addScaledVector(into, spline(LOCK_WAY, 2, t)), k); if (t > 13) s.near = 0.3;
      const a = smooth(13.7, 16.2, t) * Math.PI / 2, Y = new Vector3(0, 1, 0); if (a > 0) s.dir.copy(into).multiplyScalar(cos(a)).addScaledVector(Y, sin(a)); s.up = a > 0 ? Y.multiplyScalar(cos(a)).addScaledVector(into, -sin(a)) : Y; s.pass = exp(-(((t - THROUGH) / 0.22) ** 2)); },
  },
  // under the inner ring and beneath a spoke, looking up at the hub and the halo
  act2: passage([
    [0, 92, 2050, -660, 60, 260, -60, -8, 52, 6],
    [2.4, 85, 1620, -600, 60, 160, -70, -4, 53, 6],
    [4.8, 74, 1190, -560, 62, 90, -60, 2, 54, 5],
    [6.8, 66, 930, -545, 66, 60, -30, 6, 54, 4],
  ], { sharp: [new Vector3(120, -60, 260), 1150] }),
  // along the halo of radiators, then out between two of its blades into the sun
  act3: passage([
    [0, 78, 800, 940, 8, 1500, 730, 5, 52, 5],
    [2.4, 60, 700, 890, 1, 1900, 735, 3, 50, 5],
    [4.8, 26, 680, 838, 0, 3000, 640, 0, 46, 4],
    [6.8, 3, 800, 812, 0, 4000, 540, -2, 40, 3],
  ], { sharp: [new Vector3(900, 740, 200), 1000], haze: 0.35 }),
  // head down: past the weight to its tip, which points up at the planet
  act4: passage([
    [0, 120, 830, -1880, 80, 60, -2200, 152, 54, 5],
    [2.4, 112, 640, -2380, 70, 40, -2640, 166, 54, 4],
    [4.8, 100, 420, -2850, 60, 10, -3010, 176, 52, 3],
    [6.8, 92, 235, -3130, 60, 0, -3120, 180, 46, 2],
  ], { sharp: [new Vector3(0, -2350, 0), 900] }),
  // away from the station, for as long as anybody watches
  ending: {
    length: Infinity, still: 70, rise: 2.6, glare: 0, fine: [0, 0], sharp: null, haze: 0, ends: 'dark',
    shot(t, s) {
      const k = 1 - exp(-Math.max(0, t - 3) / 30) * (1 + Math.max(0, t - 3) / 30), far = exp(log(6000) + (log(25000) - log(6000)) * k), az = (126 + 47 * k + 1.2 * sin(t * 0.021) * k) * rad, el = (-8 + 1.5 * k + 0.5 * sin(t * 0.016)) * rad, mid = new Vector3(0, -1180 + 780 * k, 0);
      s.pos.set(cos(az) * cos(el), sin(el), sin(az) * cos(el)).multiplyScalar(far).add(mid); s.dir.copy(mid).sub(s.pos).normalize(); s.dir.y -= 0.075 * k; s.dir.normalize(); s.roll = -3 + 3 * k + 0.7 * sin(t * 0.013); s.fov = 46; s.near = Math.max(5, far * 0.02);
    },
  },
};

const HANG = new Vector3(0, -1158, 0), LEAVE = new Vector3(0.62, -0.30, 0.72).normalize();
/** the weight after it was let go: a first slow swing, then it floats beside the station and turns without an end */
export function adrift(t: number, m: Matrix4, q = new Quaternion()) {
  const u = Math.max(0, t - 2.5), go = 1 - exp(-u / 26) * (1 + u / 26), lean = 0.62 * go + 0.10 * sin(u * 0.19) * smooth(0, 12, u) + u * 0.0045 * go; q.setFromAxisAngle(new Vector3(0.75, 0, -0.66).normalize(), -lean).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), u * 0.012));
  const at = HANG.clone().addScaledVector(LEAVE, 1500 * go).add(new Vector3(0, 40 * sin(u * 0.05) * go, 0)); return m.makeRotationFromQuaternion(q).setPosition(at.sub(HANG.clone().applyQuaternion(q)));
}
