import type { LevelDef, Mat, Vec3 } from '../types';
import type { LevelBuilder } from '../builder';
import type { Bot } from '../../sim/bot';
import { ACT3 } from '../themes';
import { cutCorners, liftFrame } from '../frames';

/** Undercroft daylight, as in l11 */
const THEME = { ...ACT3, exposure: 1.15 };

/** winter garden: one huge window with a planted sill, 20 m wide. The inner glass is flush with the wall of the well, so there is no sill to stand on. */
function garden(b: LevelBuilder, wall: 'e' | 's', y: number, Y: number) {
  const U0 = 10, U1 = 30, sides = { walls: 'graphite', ceil: 'graphite', floor: 'concrete' } as const;
  if (wall === 's') b.carve([U0, y, 32], [U1, Y, 34], { ...sides, '-z': 'void' }).glass([U0 + 0.25, y + 0.25, 32], [U1 - 0.25, Y - 0.25, 32.15]);
  if (wall === 'e') b.carve([32, y, U0], [34, Y, U1], { ...sides, '-x': 'void' }).glass([32, y + 0.25, U0 + 0.25], [32.15, Y - 0.25, U1 - 0.25]);
  if (wall === 's') cutCorners(b, 'z', 33.7, U0, U1, y, Y, 5); else cutCorners(b, 'x', 33.7, U0, U1, y, Y, 5);
  // a rim, flush with the glass (the smallest ledge would catch a falling player): glass that stops a shot should look like glass
  for (const [u0, v0, u1, v1] of [[U0, y, U1, y + 0.25], [U0, Y - 0.25, U1, Y], [U0, y + 0.25, U0 + 0.25, Y - 0.25], [U1 - 0.25, y + 0.25, U1, Y - 0.25]]) if (wall === 's') b.box([u0, v0, 32], [u1, v1, 32.15], 'brass'); else b.box([32, v0, u0], [32.15, v1, u1], 'brass');
  for (const [i, c] of [12, 16.4, 20.6, 24.2, 28].entries()) b.add({ type: 'prop', id: `g${wall}${i}`, model: (i + y) % 2 ? 'bush' : 'fern', pos: wall === 's' ? [c, y, 33] : [33, y, c], yaw: i * 77 + y, scale: (i + y) % 2 ? 1.1 : 1.6 });
}
/** a round hoop of 32 facets about the axis of the great ring (y 51.6, z 20), from x0 to x1, inner and outer radius. Outside corners meet, so it reads as a circle */
function hoop(b: LevelBuilder, x0: number, x1: number, r0: number, r1: number, mat: Mat) {
  const N = 32, f = (v: number) => Math.round(v * 1000) / 1000; // the lightmap is keyed by geometry
  for (let i = 0; i < N; i++) { const a = (i + 0.5) * 2 * Math.PI / N, s = Math.sin(a), c = Math.cos(a), near = c >= 0; b.panel([f((x0 + x1) / 2), f(51.6 - r0 * s), f(20 - r0 * c)], near ? 0 : 180, f(Math.asin(s) * 180 / Math.PI), f(x1 - x0), f(2 * r1 * Math.tan(Math.PI / N)), mat, f(r1 - r0)); }
}
/** one 1 m thick disc of a round room */
function disc(b: LevelBuilder, y0: number, y1: number, r: number, ceil: 'concrete' | 'glow' | 'void' = 'concrete') {
  for (let z = 8; z < 32; z++) { const q = r * r - (z + 0.5 - 20) ** 2; if (q <= 0) continue; const e = Math.min(12, Math.round(Math.sqrt(q))); if (e > 0) b.carve([20 - e, y0, z], [20 + e, y1, z + 1], { walls: 'concrete', ceil }); }
}

/** step off a ledge at just the speed that drops you into rift a, then fall through it */
function* leap(b: Bot, edge: Vec3, yaw: number) {
  yield* b.walk(edge, { tol: 0.06 }); yield* b.face(yaw, 0);
  const a = b.world.rifts.a.pos, d = Math.hypot(a.x - b.p.pos.x, a.z - b.p.pos.z), t = Math.sqrt((b.feet.y - a.y) / 8);
  b.input.forward = Math.min(1, d / t / 5.5); for (let i = 0; i < 200 && (b.p.onGround || i < 3); i++) yield; b.stop(); yield* b.face(yaw, -82); yield* b.pass(); // look down, come out looking ahead
}
/** air-steer onto a ledge while above its height */
function* steer(b: Bot, to: Vec3) {
  while (!b.p.onGround) { const x = to[0] - b.feet.x, z = to[2] - b.feet.z, l = Math.hypot(x, z) || 1, s = Math.sin(b.p.yaw), c = Math.cos(b.p.yaw), k = b.feet.y > to[1] - 0.5 && l > 0.3 ? 1 / l : 0; b.input.forward = (-x * s - z * c) * k; b.input.right = (x * c - z * s) * k; yield; }
  b.stop(); if (Math.abs(b.feet.y - to[1]) > 0.3) b.fail('missed the ledge');
}

/** x, foot and head of the gauges in the wall behind the first ledge */
const GAUGES = [[12, 18, 32], [16, 24, 44], [20, 32, 57]] as const;

const def: LevelDef = {
  id: 'l09', index: 10, title: 'Compound Interest', tagline: 'Deposits are made at the bottom.',
  theme: THEME, size: [66, 82, 40], spawn: { pos: [10, 11, 10], yaw: 226, pitch: 16 }, par: { time: 75, rifts: 8 },
  hints: [
    'Two places take a rift: the white floor of the well, far below, and the white slab that leans beside you on every ledge. Whatever falls into the one is thrown out of the other.',
    'The deepest fall is always available. Where you come out is up to you.',
    'Exit rift on the white plate beside you, entry rift on the floor of the well directly below. Step off, then steer. Repeat on every ledge.',
  ],
  build(b) {
    b.defaults = { floor: 'concrete', ceil: 'concrete', walls: 'concrete' };
    // The well: floor y=3, so world height = engraved height + 3
    b.carve([8, 3, 8], [32, 60, 32], { floor: 'plaster' });
    // corbelled dome and oculus. Out of reach: the highest jet ends at y=55
    for (const [y0, y1, r] of [[60, 62, 15.5], [62, 64, 13.5], [64, 66, 12], [66, 68, 11], [68, 70, 9.5], [70, 72, 7.5]] as const) disc(b, y0, y1, r, r === 13.5 || r === 9.5 ? 'glow' : 'concrete');
    disc(b, 72, 79, 5.3, 'void');

    // four ledges, each twice as dear as the last
    b.fill([8, 8, 8], [28, 11, 12], 'concrete').fill([28, 14, 8], [32, 17, 28], 'concrete');
    b.fill([12, 26, 28], [32, 29, 32], 'concrete').fill([8, 50, 12], [12, 53, 32], 'concrete');
    b.stairs([8, 3, 21.6], 3, 8, '-z', 'concrete');
    b.panel([25.5, 11.4, 10], 90, 80, 2, 3, 'plaster', 2.2).panel([30, 17.4, 25.5], 0, 82, 2, 3, 'plaster', 2.2).panel([17.5, 29.4, 30], 270, 83, 2, 3, 'plaster', 2.2);
    b.paint('+x', [8, 53, 18], [9, 56, 21], 'plaster');
    // a fine line along every edge you step off
    b.box([8, 11, 11.72], [28, 11.02, 11.9], 'brass').box([28.1, 17, 8], [28.28, 17.02, 28], 'brass').box([12, 29, 28.1], [32, 29.02, 28.28], 'brass').box([11.72, 53, 12], [11.9, 53.02, 32], 'brass');

    // the ring, and the exit gallery behind it
    for (let y = 46; y < 58; y++) { const e = Math.min(6, Math.round(Math.sqrt(Math.max(0, 6.4 ** 2 - (y + 0.5 - 51.6) ** 2)))); if (e > 0) b.carve([32, y, 20 - e], [36, y + 1, 20 + e], { walls: 'brass', ceil: 'brass' }); }
    b.carve([36, 46, 9], [61, 60, 31], { ceil: 'concrete' });
    hoop(b, 31.88, 36.1, 5.6, 7.7, 'graphite'); hoop(b, 31.78, 32, 5.95, 6.35, 'brass'); hoop(b, 31.82, 31.9, 6.75, 6.95, 'glow'); hoop(b, 31.78, 32, 7.4, 7.75, 'brass');
    for (const x of [33, 34.5]) hoop(b, x, x + 0.12, 5.56, 5.7, 'glow');
    for (const x of [38, 44, 50, 56]) b.paint('-y', [x, 59, 11], [x + 3, 60, 29], 'glow');
    b.paint('-x', [60, 47, 11], [61, 59, 29], 'void');
    for (const x of [42, 48, 54]) b.fill([x, 46, 9], [x + 1, 60, 11], 'concrete').fill([x, 46, 29], [x + 1, 60, 31], 'concrete').box([x + 0.4, 46, 11], [x + 0.6, 60, 11.1], 'brass').box([x + 0.4, 46, 28.9], [x + 0.6, 60, 29], 'brass');
    cutCorners(b, 'x', 60.8, 11, 29, 47, 59, 4); liftFrame(b, 57.4, 46, 20);

    // two great windows meet across the corner you look into when you arrive. The other two walls stay dark, with long seams of light that climb with the ledges
    garden(b, 'e', 22, 44); garden(b, 's', 35, 58);
    // three tall gauges behind flush glass. Each fills with light, from below, when you stand on the next ledge
    for (const [x, y0, y1] of GAUGES) b.carve([x, y0, 6], [x + 1, y1, 8], { walls: 'graphite', ceil: 'graphite', floor: 'graphite' }).glass([x, y0, 7.85], [x + 1, y1, 8]);
    // straight across from the second ledge: a long low window at eye level
    b.paint('+x', [8, 14, 13], [9, 22, 27], 'void');
    // and one beside the ledge you arrive on: this wall used to be bare
    b.paint('+z', [9, 12, 8], [22, 16, 9], 'void'); for (const y of [11.92, 16]) b.box([8.92, y, 8], [22.08, y + 0.08, 8.03], 'brass'); for (const x of [8.92, 13.3, 17.6, 22]) b.box([x, 12, 8], [x + 0.08, 16, 8.03], 'brass'); b.box([9, 11.84, 8], [22, 11.88, 8.03], 'glow');
    // the count, in bars of light on the front of every ledge
    for (let n = 0; n < 4; n++) { if (n < 1) b.box([20.6 + n, 9, 12], [21.1 + n, 10, 12.03], 'glow'); if (n < 2) b.box([27.97, 15, 20.6 + n], [28, 16, 21.1 + n], 'glow'); if (n < 3) b.box([24.6 + n, 27, 27.97], [25.1 + n, 28, 28], 'glow'); b.box([12, 51, 22.6 + n], [12.03, 52, 23.1 + n], 'glow'); }
    // corner lights run the full height
    for (const [d, x, z] of [['+z', 31, 8], ['-x', 31, 31], ['-z', 8, 31], ['+x', 8, 8]] as const) b.paint(d, [x, 3, z], [x + 1, 60, z + 1], 'glow');
    // light under the ledges
    b.paint('-y', [13, 7, 9], [27, 8, 10], 'glow').paint('-y', [30, 13, 10], [31, 14, 26], 'glow').paint('-y', [14, 25, 30], [30, 26, 31], 'glow').paint('-y', [9, 49, 14], [10, 50, 30], 'glow');

    b.light({ kind: 'spot', pos: [20, 77, 20], dir: [0.02, -1, -0.03], angle: 9, color: '#fff3d6', intensity: 26000 });
    b.light({ kind: 'spot', pos: [22, 74, 18], dir: [-0.2, -1, 0.1], angle: 14, color: '#fff3d6', intensity: 7000 });

    b.add(
      { type: 'exit', id: 'exit', pos: [57, 46, 20], dir: '-x' },
      { type: 'trigger', id: 'say_14', box: { min: [28, 17, 8], max: [32, 20, 28] }, say: 'l09_mid' },
      { type: 'trigger', id: 'say_50', box: { min: [8, 53, 12], max: [12, 56, 32] }, say: 'l09_top' },
      { type: 'trigger', id: 'say_26', box: { min: [12, 29, 28], max: [32, 32, 32] }, say: 'l09_mid2' },
      ...GAUGES.map(([x, y0, y1], i) => ({ type: 'mover' as const, id: `gauge${i}`, size: [0.5, y1 - y0 - 0.5, 0.5] as Vec3, from: [x + 0.25, y0 * 2 - y1 + 0.2, 6.8] as Vec3, to: [x + 0.25, y0 + 0.25, 6.8] as Vec3, speed: 9, mat: 'glow' as const, when: ['say_14', 'say_26', 'say_50'][i] })),
      { type: 'sign', id: 'num', pos: [20, 15, 32], dir: '-z', icon: 'number', size: 8 },
      { type: 'sign', id: 'f8', pos: [25.5, 14.4, 8], dir: '+z', icon: 'fling', size: 4 }, { type: 'sign', id: 'f14', pos: [32, 19.8, 26.6], dir: '-x', icon: 'fling', size: 4 },
      { type: 'sign', id: 'f26', pos: [17.5, 32.6, 32], dir: '-z', icon: 'fling', size: 4 }, { type: 'sign', id: 'f50', pos: [8, 55.1, 24.2], dir: '+x', icon: 'fling', size: 4 },
      { type: 'sign', id: 'm8', pos: [18, 9.5, 12], dir: '+z', icon: '8', size: 2.8 }, { type: 'sign', id: 'm14', pos: [28, 15.5, 18], dir: '-x', icon: '14', size: 2.8 },
      { type: 'sign', id: 'm26', pos: [22, 27.5, 28], dir: '-z', icon: '26', size: 2.8 }, { type: 'sign', id: 'm50', pos: [12, 51.5, 20], dir: '+x', icon: '50', size: 2.8 },
      { type: 'prop', id: 'v1', model: 'vines', pos: [29, 26, 29.2], dir: '-y' }, { type: 'prop', id: 'v2', model: 'vines', pos: [14.5, 26, 29.2], dir: '-y' }, { type: 'prop', id: 'v3', model: 'vines', pos: [30.6, 14, 12], dir: '-y' }, { type: 'prop', id: 'v4', model: 'vines', pos: [9.4, 50, 26], dir: '-y' },
      { type: 'prop', id: 'f1', model: 'fern', pos: [31, 3, 9.2] }, { type: 'prop', id: 'f2', model: 'bush', pos: [30.6, 3, 30.6] }, { type: 'prop', id: 'f3', model: 'rubble', pos: [9.6, 3, 30] }, { type: 'prop', id: 'bench', model: 'bench', pos: [25, 29, 31.4], yaw: 180 },
      { type: 'prop', id: 'x1', model: 'bush', pos: [40, 46, 10.6] }, { type: 'prop', id: 'x2', model: 'bush', pos: [45.6, 46, 29.4] }, { type: 'prop', id: 'x3', model: 'fern', pos: [51.5, 46, 10.6] }, { type: 'prop', id: 'x4', model: 'bush', pos: [57, 46, 29] },
    );
  },
  *solution(b) {
    yield* b.walk([23, 11, 10.8]); yield* b.shoot('b', [25.5, 11.4, 10]); yield* b.walk([21, 11, 12.05], { tol: 0.05 }); yield* b.shoot('a', [21, 3, 13.6]); yield* leap(b, [21, 11, 12.1], 180); yield* steer(b, [30, 17, 13]);
    yield* b.walk([30, 17, 22.5]); yield* b.shoot('b', [30, 17.4, 25.5]); yield* b.walk([27.95, 17, 19], { tol: 0.05 }); yield* b.shoot('a', [26.4, 3, 19]); yield* leap(b, [27.9, 17, 19], 90); yield* steer(b, [30, 29, 30]);
    yield* b.walk([21, 29, 30]); yield* b.shoot('b', [17.5, 29.4, 30]); yield* b.walk([22, 29, 27.95], { tol: 0.05 }); yield* b.shoot('a', [22, 3, 26.4]); yield* leap(b, [22, 29, 27.9], 0); yield* steer(b, [10, 53, 27]);
    yield* b.walk([10, 53, 21]); yield* b.shoot('b', [8, 54.4, 19.5]); yield* b.walk([12.05, 53, 23], { tol: 0.05 }); yield* b.shoot('a', [13.6, 3, 23]); yield* leap(b, [12.1, 53, 23], 270); yield* b.land(); yield* b.exit();
  },
};
export default def;
