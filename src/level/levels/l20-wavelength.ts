import type { LevelDef, Vec3 } from '../types';
import type { LevelBuilder } from '../builder';
import type { Bot } from '../../sim/bot';
import { ACT3 } from '../themes';
import { cutCorners, liftFrame } from '../frames';

/** Undercroft daylight, as in l09 and l11, a little cooler over the water */
const THEME = { ...ACT3, exposure: 1.15 };
/** The hall is built on one wavelength, 31 m: the arches have their crowns at x = 3.5, 34.5, 65.5 and their feet in line with the pools at 19 and 50 */
const arc = (x: number) => 14.6 - 10.6 * (Math.min(...[3.5, 34.5, 65.5].map((c) => Math.abs(x - c))) / 15.5) ** 2;
/** smooth brass rib along the arch between x0 and x1, in the plane between nave and aisle */
function rib(b: LevelBuilder, x0: number, x1: number, n: number, z: number) {
  for (let i = 0; i < n; i++) {
    const a = x0 + (x1 - x0) * i / n, c = x0 + (x1 - x0) * (i + 1) / n, dy = arc(c) - arc(a), dx = c - a, L = Math.hypot(dx, dy);
    const r = (v: number) => Math.round(v * 1000) / 1000; // the lightmap is keyed by geometry: no engine-dependent trig digits
    b.panel([r((a + c) / 2), r((arc(a) + arc(c)) / 2), z], dy >= 0 ? 90 : 270, r(-Math.atan2(dx, Math.abs(dy)) * 180 / Math.PI), 1, r(L + 0.12), 'brass', 1.3);
  }
}


/** number boards: x, underside of the ledge, height of the digits */
const BOARDS = [[4.9, 6, 1.5], [5, 10, 1.9], [8.5, 17, 2.4]] as const;
/** walk onto a pad, then wait for the landing */
function* pad(b: Bot, p: Vec3) { const w = b.walk(p, { timeout: 8 }); while (b.p.vel.y < 5) { if (w.next().done) break; yield; } b.stop(); yield* b.until(() => b.p.vel.y > 5, 'the pad'); yield* b.land(); }
/** step off a ledge at just the speed that drops you into rift a, then fall through it */
function* leap(b: Bot, edge: Vec3, yaw: number) {
  yield* b.walk(edge, { tol: 0.06 }); yield* b.face(yaw, 0);
  const a = b.world.rifts.a.pos, d = Math.hypot(a.x - b.p.pos.x, a.z - b.p.pos.z), t = Math.sqrt((b.feet.y - a.y) / 8);
  b.input.forward = Math.min(1, d / t / 5.5); for (let i = 0; i < 200 && (b.p.onGround || i < 3); i++) yield; b.stop(); yield* b.face(yaw, -82); yield* b.pass(); // look down, come out looking ahead
}

const def: LevelDef = {
  id: 'l20', index: 12, title: 'Wavelength', tagline: 'This floor was discontinued for being encouraging.',
  theme: THEME, size: [86, 30, 26], spawn: { pos: [5, 4, 13.5], yaw: 270 }, par: { time: 45, rifts: 2 },
  hints: [
    'Rifts take on the white floor below the ledges and on the two white plates in the wall, one above the other. The floor of the hall gives back everything you bring to it.',
    'The numbered ledge you step off sets how long your stride is, the plate you come out of sets how high. That makes six ways to cross. Count where each one comes down.',
    'Middle ledge, upper plate. Touch nothing in the air.',
  ],
  build(b) {
    b.defaults = { floor: 'concrete', ceil: 'concrete', walls: 'concrete' };
    // west tower and nave
    b.carve([3, 4, 3], [13, 25, 17]).carve([13, 4, 9], [82, 21, 17]);
    // side aisles under the arches
    for (let x = 14; x < 79; x++) { const y0 = x < 64 ? 4 : 8, y1 = Math.ceil(Math.max(arc(x), arc(x + 1)) + 0.05); if (y1 < y0 + 2) continue; b.carve([x, y0, 4], [x + 1, y1, 9]).carve([x, y0, 17], [x + 1, y1, 22]); }
    // ledges "3", "7", "14"
    b.fill([3, 6, 3], [13, 7, 7], 'concrete').fill([3, 10, 3], [10, 11, 7], 'concrete').fill([7, 17, 3], [10, 18, 7], 'concrete');
    b.stairs([11, 4, 10.6], 2, 3, '-z', 'concrete');
    b.paint('+y', [6, 4, 7], [10, 5, 10], 'plaster');
    b.paint('+x', [3, 11, 12], [4, 14, 14], 'plaster').paint('+x', [3, 7, 12], [4, 10, 14], 'plaster');
    // pools
    b.paint('+y', [14, 4, 9], [23, 5, 17], 'spring').paint('+y', [47, 4, 9], [60, 5, 17], 'spring');
    // the cross wall: glazed below, open at the crown
    b.fill([34, 4, 4], [35, 21, 22], 'concrete').carve([34, 10, 9], [35, 15, 17]);
    b.carve([34, 5, 10], [35, 9, 16]).glass([34, 5.2, 10.2], [34.2, 8.8, 15.8]);
    // loft
    b.fill([64, 4, 4], [82, 8, 22], 'concrete');

    for (const z of [8.6, 17.4]) { rib(b, 13.6, 19, 3, z); rib(b, 19, 50, 14, z); rib(b, 50, 78.5, 13, z); }

    cutCorners(b, 'z', 16.8, 3, 13, 10, 24, 3, 0.4, 'top'); // the window the ledges look out of; it starts low enough to be seen on arrival
    for (const [x0, x1, y0] of [[26, 33, 4], [36, 43, 4], [57, 64, 4], [64, 74, 8]]) b.paint('-z', [x0, y0, 21], [x1, 11, 22], 'void');
    // one side is glass: each arch frames a window that begins at the floor. The other side is dark, with slim lights. Past the cross wall the roof is glazed on both sides of a long lamp
    for (let x = 14; x < 79; x++) { const lo = x < 64 ? 4 : 8, hi = Math.ceil(Math.max(arc(x), arc(x + 1)) + 0.05); if (x === 34 || hi < lo + 2) continue; if (x % 4 === 2 && hi > lo + 3) b.paint('+z', [x, lo + 1, 4], [x + 1, hi - 1, 5], 'glow'); }
    b.paint('-y', [36, 20, 9], [80, 21, 12], 'void').paint('-y', [36, 20, 14], [80, 21, 17], 'void').paint('-y', [36, 20, 12], [80, 21, 14], 'glow').paint('-y', [14, 20, 12], [33, 21, 14], 'glow');
    b.paint('-y', [4, 24, 8], [12, 25, 16], 'glow').paint('-z', [3, 5, 16], [13, 24, 17], 'void').paint('+z', [4, 4, 3], [10, 5, 4], 'glow').paint('-y', [4, 9, 4], [9, 10, 6], 'glow').paint('-x', [12, 11, 4], [13, 22, 6], 'glow');
    b.paint('-x', [81, 9, 9], [82, 21, 17], 'void'); cutCorners(b, 'x', 81.8, 9, 17, 9, 21, 2.5, 0.4, 'top'); liftFrame(b, 80.4, 8, 13);
    // number boards hang under the front of each ledge, so you can read them from the floor where you choose
    for (const [x, y, s] of BOARDS) b.box([x - s * 0.8, y - s - 0.3, 6.85], [x + s * 0.8, y, 6.97], 'graphite').box([x - s * 0.8, y - s - 0.36, 6.85], [x + s * 0.8, y - s - 0.3, 6.97], 'glow');
    // the glass in the cross wall stops shots: a rim shows it. Flush, because the smallest ledge would catch a jump
    for (const [y0, y1, z0, z1] of [[5, 5.2, 10, 16], [8.8, 9, 10, 16], [5.2, 8.8, 10, 10.2], [5.2, 8.8, 15.8, 16]]) b.box([34, y0, z0], [34.2, y1, z1], 'brass');
    b.light({ kind: 'spot', pos: [79, 19, 13], dir: [0, -1, 0], angle: 34, color: '#fff3d6', intensity: 200 });
    b.light({ kind: 'spot', pos: [9, 14, 13], dir: [-1, -0.2, 0], angle: 34, color: '#ffffff', intensity: 60 });

    b.add(
      { type: 'pad', id: 'pd2', pos: [11.9, 7, 4.4], dir: '+y', target: [8.5, 11, 5], apex: 2.5 },
      { type: 'pad', id: 'pd3', pos: [4.2, 11, 5], dir: '+y', target: [8.5, 18, 5], apex: 3 },
      { type: 'pad', id: 'back', pos: [62.5, 4, 15.5], dir: '+y', target: [11, 4, 14.5], apex: 8.5 },
      { type: 'exit', id: 'exit', pos: [80, 8, 13], dir: '-x' },
      { type: 'trigger', id: 'say_floor', box: { min: [24, 4, 9], max: [34, 6, 17] }, say: 'l20_mid' }, { type: 'trigger', id: 'say_window', box: { min: [34, 10, 9], max: [36, 15, 17] }, say: 'l20_mid2' },
      { type: 'sign', id: 'num', pos: [34, 18, 13], dir: '-x', icon: 'number', text: '12', size: 4.4 },
      { type: 'sign', id: 'm3', pos: [7.5, 7.02, 5], dir: '+y', icon: '3', size: 1.3 }, { type: 'sign', id: 'm7', pos: [6, 11.02, 5], dir: '+y', icon: '7', size: 1.3 }, { type: 'sign', id: 'm14', pos: [8.5, 18.02, 4.2], dir: '+y', icon: '14', size: 1.3 },
      ...BOARDS.map(([x, y, s], i) => ({ type: 'sign' as const, id: `front${i}`, pos: [x, y - s / 2 - 0.12, 6.97] as Vec3, dir: '+z' as const, icon: ['3', '7', '14'][i], size: s })),
      { type: 'sign', id: 's_spring', pos: [13, 7, 6], dir: '-x', icon: 'spring', size: 1.4 },
      ...([[16.4, 4, 5.4, 'bush'], [21.6, 4, 7.6, 'fern'], [16.2, 4, 20.6, 'fern'], [22, 4, 19, 'bush'], [32.6, 4, 5.6, 'bush'], [32.4, 4, 20.4, 'bush'], [36.6, 4, 20, 'fern'], [36.8, 4, 6, 'bush'], [46.4, 4, 5.6, 'bush'], [46.6, 4, 20.2, 'fern'], [53, 4, 7.4, 'fern'], [53.2, 4, 19.6, 'bush'], [62.6, 4, 6, 'bush'], [66, 8, 5.6, 'bush'], [66.4, 8, 20.4, 'fern'], [73, 8, 19.4, 'bush'], [73.4, 8, 6, 'fern']] as const).map(([x, y, z, model], i) => ({ type: 'prop' as const, id: `p${i}`, model, pos: [x, y, z] as Vec3, yaw: i * 67, scale: 1.5 })),
      ...([[29.5, 14, 6.5], [38.5, 14, 19.5], [60.5, 14, 6.5], [69.5, 14, 19.5]] as const).map(([x, y, z], i) => ({ type: 'prop' as const, id: `h${i}`, model: 'vines', pos: [x, y, z] as Vec3, dir: '-y' as const, scale: 1.4 })),
    );
  },
  *solution(b) {
    yield* b.walk([12, 4, 13]); yield* b.walk([12, 4, 11.5]); yield* b.walk([12, 7, 6.2]); yield* pad(b, [11.9, 7, 4.4]);
    yield* b.walk([8, 11, 6.4]); yield* b.shoot('b', [3, 12.65, 13]); yield* b.walk([8, 11, 7.05], { tol: 0.05 }); yield* b.shoot('a', [8, 4, 8.5]);
    yield* leap(b, [8, 11, 7.1], 180); yield* b.land(); yield* b.exit();
  },
};
export default def;
