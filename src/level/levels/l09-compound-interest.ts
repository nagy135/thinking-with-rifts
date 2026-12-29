import type { LevelDef, Vec3 } from '../types';
import type { LevelBuilder } from '../builder';
import type { Bot } from '../../sim/bot';
import { ACT3 } from '../themes';

/** Undercroft daylight, as in l11 */
const THEME = { ...ACT3, exposure: 1.15 };

/** glazed garden behind a wall of the well. The glass is flush with the wall, so there is no sill to stand on. */
function garden(b: LevelBuilder, wall: 'n' | 'e' | 's' | 'w', u: number, y: number, w = 4, h = 5) {
  const room = { walls: 'plaster', ceil: 'glow', floor: 'concrete' } as const, Y = y + h, U = u + w;
  if (wall === 'n') b.carve([u, y, 4], [U, Y, 8], room).glass([u, y, 7.85], [U, Y, 8]);
  if (wall === 's') b.carve([u, y, 32], [U, Y, 36], room).glass([u, y, 32], [U, Y, 32.15]);
  if (wall === 'w') b.carve([4, y, u], [8, Y, U], room).glass([7.85, y, u], [8, Y, U]);
  if (wall === 'e') b.carve([32, y, u], [36, Y, U], room).glass([32, y, u], [32.15, Y, U]);
  const c = u + w / 2, at = (d: number, h: number): Vec3 => wall === 'n' ? [c, h, 8 - d] : wall === 's' ? [c, h, 32 + d] : wall === 'w' ? [8 - d, h, c] : [32 + d, h, c], id = `${wall}${u}_${y}`;
  b.add({ type: 'prop', id: `gb_${id}`, model: (u + y) % 3 ? 'bush' : 'fern', pos: at(2, y), yaw: u * 40, scale: (u + y) % 3 ? 1.9 : 2.6 }, { type: 'prop', id: `gv_${id}`, model: 'vines', pos: at(2.4, Y), dir: '-y', yaw: wall === 'n' || wall === 's' ? 0 : 90, scale: 1.1 });
}
/** one 1 m thick disc of a round room */
function disc(b: LevelBuilder, y0: number, y1: number, r: number, ceil: 'concrete' | 'glow' | 'plaster' = 'concrete') {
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

const def: LevelDef = {
  id: 'l09', index: 10, title: 'Compound Interest', tagline: 'Deposits are made at the bottom.',
  theme: THEME, size: [66, 82, 40], spawn: { pos: [10, 11, 10], yaw: 226 }, par: { time: 75, rifts: 8 },
  hints: [
    'Every ledge has a white slab leaning towards the next one. What would have to come out of it?',
    'The deepest fall is always available. Where you come out is up to you.',
    'Exit rift on the white plate beside you, entry rift on the floor of the well directly below. Step off, then steer. Repeat on every ledge.',
  ],
  build(b) {
    b.defaults = { floor: 'concrete', ceil: 'concrete', walls: 'concrete' };
    // The well: floor y=3, so world height = engraved height + 3
    b.carve([8, 3, 8], [32, 60, 32], { floor: 'plaster' });
    // corbelled dome and oculus. Out of reach: the highest jet ends at y=55
    for (const [y0, y1, r] of [[60, 62, 15.5], [62, 64, 13.5], [64, 66, 12], [66, 68, 11], [68, 70, 9.5], [70, 72, 7.5]] as const) disc(b, y0, y1, r, r === 13.5 || r === 9.5 ? 'glow' : 'concrete');
    disc(b, 72, 79, 5.3, 'glow');
    // whitewash below the old water line. A wall rift down here can only throw you flat across the pit
    for (const [d, lo, hi] of [['+x', [8, 3, 8], [9, 7, 32]], ['-x', [31, 3, 8], [32, 7, 32]], ['+z', [8, 3, 8], [32, 7, 9]], ['-z', [8, 3, 31], [32, 7, 32]]] as const) b.paint(d, [...lo], [...hi], 'plaster');

    // four ledges, each twice as dear as the last
    b.fill([8, 8, 8], [28, 11, 12], 'concrete').fill([28, 14, 8], [32, 17, 28], 'concrete');
    b.fill([12, 26, 28], [32, 29, 32], 'concrete').fill([8, 50, 12], [12, 53, 32], 'concrete');
    b.stairs([8, 3, 21.6], 3, 8, '-z', 'concrete');
    b.panel([25.5, 11.4, 10], 90, 80, 2, 3, 'plaster', 2.2).panel([30, 17.4, 25.5], 0, 82, 2, 3, 'plaster', 2.2).panel([17.5, 29.4, 30], 270, 83, 2, 3, 'plaster', 2.2);
    b.paint('+x', [8, 53, 18], [9, 56, 21], 'plaster');
    // brass lips
    b.paint('+y', [8, 11, 11], [28, 12, 12], 'brass').paint('+y', [28, 17, 8], [29, 18, 28], 'brass').paint('+y', [12, 29, 28], [32, 30, 29], 'brass').paint('+y', [11, 53, 12], [12, 54, 32], 'brass');

    // rose window and exit gallery
    for (let y = 46; y < 58; y++) { const e = Math.min(6, Math.round(Math.sqrt(Math.max(0, 6.4 ** 2 - (y + 0.5 - 51.6) ** 2)))); if (e > 0) b.carve([32, y, 20 - e], [36, y + 1, 20 + e], { walls: 'brass', ceil: 'brass' }); }
    b.carve([36, 46, 9], [61, 60, 31], { ceil: 'concrete' });
    for (let y = 44; y < 60; y++) for (let z = 11; z < 29; z++) { const r = Math.hypot(y + 0.5 - 51.6, z + 0.5 - 20); if (r < 8 && !b.isSolid(31, y, z) && b.isSolid(32, y, z)) b.paint('-x', [31, y, z], [32, y + 1, z + 1], 'brass'); }
    for (const x of [38, 44, 50, 56]) b.paint('-y', [x, 59, 11], [x + 3, 60, 29], 'glow');
    for (const z of [11, 14, 24, 27]) b.paint('-x', [60, 48, z], [61, 57, z + 2], 'glow');
    for (const x of [42, 48, 54]) b.fill([x, 46, 9], [x + 1, 60, 11], 'concrete').fill([x, 46, 29], [x + 1, 60, 31], 'concrete');

    // the gardens climb with the ledges, in ever larger steps
    for (const [w, u, y, h] of [['n', 10, 13, 5], ['n', 16, 14, 5], ['n', 22, 15, 5], ['e', 9, 19, 5], ['e', 15, 20, 5], ['e', 21, 22, 5], ['s', 26, 31, 6], ['s', 20, 33, 6], ['s', 14, 36, 6], ['w', 26, 33, 7], ['w', 20, 37, 7], ['w', 14, 41, 7], ['n', 10, 44, 8], ['n', 17, 48, 8], ['n', 24, 52, 7]] as const) garden(b, w, u, y, 4, h);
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
      { type: 'sign', id: 'num', pos: [20, 15, 32], dir: '-z', icon: 'number', size: 8 },
      { type: 'sign', id: 'f8', pos: [25.5, 14.4, 8], dir: '+z', icon: 'fling', size: 2 }, { type: 'sign', id: 'f14', pos: [32, 19.8, 26.6], dir: '-x', icon: 'fling', size: 2 },
      { type: 'sign', id: 'f26', pos: [17.5, 32.6, 32], dir: '-z', icon: 'fling', size: 2 }, { type: 'sign', id: 'f50', pos: [8, 54.8, 23], dir: '+x', icon: 'fling', size: 2 },
      { type: 'sign', id: 'm8', pos: [18, 9.5, 12], dir: '+z', icon: '8', size: 2.8 }, { type: 'sign', id: 'm14', pos: [28, 15.5, 18], dir: '-x', icon: '14', size: 2.8 },
      { type: 'sign', id: 'm26', pos: [22, 27.5, 28], dir: '-z', icon: '26', size: 2.8 }, { type: 'sign', id: 'm50', pos: [12, 51.5, 20], dir: '+x', icon: '50', size: 2.8 },
      { type: 'prop', id: 'v1', model: 'vines', pos: [29, 26, 29.2], dir: '-y' }, { type: 'prop', id: 'v2', model: 'vines', pos: [14.5, 26, 29.2], dir: '-y' }, { type: 'prop', id: 'v3', model: 'vines', pos: [30.6, 14, 12], dir: '-y' }, { type: 'prop', id: 'v4', model: 'vines', pos: [9.4, 50, 26], dir: '-y' },
      { type: 'prop', id: 'c1', model: 'vine', pos: [8, 30, 11], dir: '+x', scale: 2.6 }, { type: 'prop', id: 'c2', model: 'vine', pos: [32, 44, 11.5], dir: '-x', scale: 3 }, { type: 'prop', id: 'c3', model: 'vine', pos: [27, 38, 8], dir: '+z', scale: 3 },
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
