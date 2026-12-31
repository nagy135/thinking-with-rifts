import { coopLevel, type Vec3 } from '../types';
import type { Bot } from '../../sim/bot';
import { ACT2 } from '../themes';
import { gate } from '../parts';
import { greatWindow, liftFrame } from '../frames';

// West: a deck with a well in it, a white plate at the bottom of the well and one in the roof straight above. East: the hall, thirty metres of nothing, the far deck.
// The white wall that faces the far deck cannot be seen by anybody who is falling in the west. One fall from the deck carries 23 m, one from the roof 32 and more.
const D = 14, B = 12, WELL: Vec3 = [13, 2, 27.5], ROOF: Vec3 = [13, 38, 27.5], WALL: Vec3 = [25, 21.5, 27.5];

/** step into the well without a run-up */
function* dropIn(b: Bot) { const it = b.walk([WELL[0], D, WELL[2]], { speed: 0.35, timeout: 60 }); while (b.p.vel.y > -4) { if (it.next().done) break; yield; } b.stop(); yield; }
const looping = (b: Bot) => b.mate.pos.y > 26 && b.mate.vel.y < -12;

export default coopLevel({
  id: 'm04', index: 4, title: 'Trapeze', tagline: 'There is a net. It is also the ceiling.',
  theme: { ...ACT2, sun: { ...ACT2.sun!, dir: [-0.86, -0.46, 0.16] } }, size: [76, 44, 56], par: { time: 150, rifts: 6 },
  hints: [
    'A fall from the deck does not carry anybody across this hall. You would need a longer fall than the room has to offer.',
    'One rift at the bottom of the well, one in the roof straight above it: whoever drops in falls for as long as they like, faster every time, and is quite safe. That gives the other one all the time in the world to decide where the fall ends.',
    'Mint shoots the white plate at the bottom of the well. Coral, on the gallery, shoots the white plate in the roof. Mint drops in and falls three or four rounds. Then coral moves the roof rift to the white wall that faces the far deck.',
  ],
  hintsLater: { when: 'over', hints: [
    'One of you is across. The other one has the same fall in front of them, and somebody new to catch them.',
    'The way out has to be moved while somebody falls, so it must belong to the one who is not falling. Whose rift is at the bottom of the well at the moment?',
    'Mint, on the far deck, shoots the plate in the roof, over the top of the wall. That leaves the bottom plate free: coral walks round to the well, shoots it, drops in and falls a few rounds. Then mint moves the rift from the roof to the white wall across. The lift is on the far deck.',
  ] },
  build(b) {
    b.carve([4, 2, 4], [72, 38, 52], { floor: 'concrete', walls: 'graphite', ceil: 'graphite' });
    // the wall between, open above. Its east face is the white one
    b.fill([22, 2, 4], [25, 25, 52], 'graphite').paint('+x', [25, 18, 19], [26, 23, 37], 'ceramic'); // so high and so wide that every place on it reaches the far deck, and no higher: a metre more, and one fall with a jump at the right moment does
    for (const [y0, y1, z0, z1, m] of [[17.75, 18, 18.7, 37.3, 'brass'], [23, 23.3, 18.7, 37.3, 'brass'], [18, 23, 18.7, 19, 'brass'], [18, 23, 37, 37.3, 'brass'], [17.42, 17.57, 19, 37, 'glow']] as const) b.box([25, y0, z0], [m === 'glow' ? 25.08 : 25.25, y1, z1], m);
    b.box([21.9, 25, 4], [25.1, 25.2, 52], 'brass');
    // west: the deck and its well
    b.fill([4, 13, 4], [22, D, 52], 'graphite').carve([11, 13, 25], [15, D, 30], { walls: 'graphite' });
    b.paint('+y', [12, 2, 26], [14, 3, 29], 'ceramic').paint('-y', [12, 37, 25], [14, 38, 30], 'ceramic');
    for (const [y0, y1, z0, z1, d] of [[2, 2.04, 26, 29, 0.35], [37.75, 38, 25, 30, 0.3]] as const) b.box([12 - d, y0, z0 - d], [14 + d, y1, z0], 'brass').box([12 - d, y0, z1], [14 + d, y1, z1 + d], 'brass').box([12 - d, y0, z0], [12, y1, z1], 'brass').box([14, y0, z0], [14 + d, y1, z1], 'brass');
    // and a band of light round the one in the roof: it has to be found from fifty metres away
    b.box([11.2, 37.6, 24.2], [14.8, 38, 24.7], 'glow').box([11.2, 37.6, 30.3], [14.8, 38, 30.8], 'glow').box([11.2, 37.6, 24.7], [11.7, 38, 30.3], 'glow').box([14.3, 37.6, 24.7], [14.8, 38, 30.3], 'glow');
    const ring = (y: number, h: number, w: number, m: 'brass' | 'glow') => b.box([11 - w, y, 25 - w], [15 + w, y + h, 25], m).box([11 - w, y, 30], [15 + w, y + h, 30 + w], m).box([11 - w, y, 25], [11, y + h, 30], m).box([15, y, 25], [15 + w, y + h, 30], m);
    b.glass([10.88, 5, 24.88], [15.12, 13, 25]).glass([10.88, 5, 30], [15.12, 13, 30.12]).glass([10.88, 5, 25], [11, 13, 30]).glass([15, 5, 25], [15.12, 13, 30]);
    ring(4.8, 0.2, 0.2, 'brass'); ring(8.9, 0.14, 0.2, 'brass'); ring(12.4, 0.08, 0.16, 'glow'); ring(D, 0.06, 0.3, 'brass');
    // three open frames on rods: the column one falls through
    for (const y of [19.5, 25, 30.5]) { ring(y, 0.25, 0.25, 'brass'); ring(y - 0.08, 0.08, 0.14, 'glow'); } for (const z of [24.76, 30.12]) b.box([10.76, 19.5, z], [10.88, 38, z + 0.12], 'brass');

    // the gallery of the one who catches, and the door to the deck
    b.fill([25, 2, 4], [44, D, 12], 'graphite').carve([22, D, 6], [25, D + 3, 9]); gate(b, '-x', 22, 7.5, D, 1.5, 3, 0.6); gate(b, '+x', 25, 7.5, D, 1.5, 3, 0.6);
    b.box([25, D - 0.3, 11.8], [44, D + 0.02, 12.04], 'brass').box([43.8, D - 0.3, 4], [44.04, D + 0.02, 11.8], 'brass').box([25.4, D - 1.3, 12], [43.6, D - 1, 12.05], 'glow').box([44, D - 1.3, 4.4], [44.05, D - 1, 11.6], 'glow');
    b.box([25.3, D + 1, 11.86], [43.9, D + 1.1, 11.98], 'brass').box([43.78, D + 1, 4], [43.9, D + 1.1, 11.86], 'brass'); for (let x = 25.3; x < 44; x += 3.08) b.box([x, D, 11.88], [x + 0.08, D + 1, 11.96], 'brass'); for (const z of [4.1, 7.9]) b.box([43.8, D, z], [43.88, D + 1, z + 0.08], 'brass');
    // windows in the wall between: from the deck one sees gallery, hall and far deck
    for (const [z0, z1] of [[14, 41], [44, 50]]) { b.carve([22, D, z0], [25, 17, z1], { walls: 'graphite', floor: 'graphite', ceil: 'graphite' }).glass([22, D, z0], [22.12, 17, z1]).glass([24.88, D, z0], [25, 17, z1]).box([23.4, 16.95, z0 + 0.4], [23.6, 17, z1 - 0.4], 'glow'); for (const x of [21.9, 24.9]) { b.box([x, D, z0 - 0.15], [x + 0.2, 17.15, z0], 'brass').box([x, D, z1], [x + 0.2, 17.15, z1 + 0.15], 'brass').box([x, 17, z0], [x + 0.2, 17.15, z1], 'brass'); if (z1 < 44) for (const z of [20.7, 34.2]) b.box([x, D, z], [x + 0.2, 17, z + 0.12], 'brass'); } }

    // the far deck
    b.fill([55, 2, 18], [72, B, 38], 'graphite').box([54.96, B - 0.3, 18], [55.2, B + 0.02, 38], 'brass');
    // its light lies in coves, too low to stand in: a strip on the face would be a step for whoever fell short
    for (const [x0, z0, x1, z1] of [[55, 19, 56, 37], [57, 18, 72, 19], [57, 37, 72, 38]] as const) b.carve([x0, B - 2, z0], [x1, B - 1, z1], { walls: 'graphite', floor: 'graphite', ceil: 'graphite' });
    b.box([55.6, B - 1.65, 19], [56, B - 1.25, 37], 'glow').box([57, B - 1.65, 18.6], [72, B - 1.25, 19], 'glow').box([57, B - 1.65, 37], [72, B - 1.25, 37.4], 'glow');
    for (const [z0, z1] of [[17.96, 18.2], [37.8, 38.04]]) b.box([55.2, B - 0.3, z0], [72, B + 0.02, z1], 'brass');
    for (const [x0, x1] of [[57, 57.15], [69.8, 69.95]]) b.box([x0, B, 24], [x1, B + 0.025, 31], 'glow'); for (const [z0, z1] of [[24, 24.15], [30.85, 31]]) b.box([57.15, B, z0], [69.8, B + 0.025, z1], 'glow');
    b.carve([55, 4, 22], [61, 9, 34], { walls: 'graphite', floor: 'graphite', ceil: 'glow' }).glass([55, 4, 22], [55.15, 9, 34]).box([54.9, 9, 21.8], [55.2, 9.2, 34.2], 'brass').box([54.9, 3.8, 21.8], [55.2, 4, 34.2], 'brass');
    liftFrame(b, 69.4, B, 34.5); greatWindow(b, '-x', 71, 6, 50, 4, 24, 36);

    // the way back: under the wall into the hall, and a pad up to the gallery
    b.carve([22, 2, 44], [25, 6, 49], { walls: 'graphite', floor: 'concrete', ceil: 'glow' }); gate(b, '-x', 22, 46.5, 2, 2.5, 4, 0.5); gate(b, '+x', 25, 46.5, 2, 2.5, 4, 0.5);
    b.paint('+x', [4, 3, 6], [5, 4, 50], 'glow').paint('-x', [21, 3, 6], [22, 4, 42], 'glow').paint('+z', [5, 9, 4], [21, 10, 5], 'glow').paint('-z', [5, 9, 51], [21, 10, 52], 'glow');
    b.box([34, 2, 16.6], [34.12, 2.03, 44], 'glow').box([25.6, 2, 43.88], [34, 2.03, 44], 'glow').box([25.6, 2, 44], [25.72, 2.03, 46.5], 'glow');
    // ribs and lamps
    for (const x of [28, 36, 44, 52, 60, 67]) for (const [z, k] of [[4, 1], [52, -1]] as const) { const y0 = k > 0 && x < 44 ? D : 2, at = (x0: number, a: number, x1: number, c: number, p: number, q: number, m: 'graphite' | 'glow') => b.box([x0, a, k > 0 ? z + p : z - q], [x1, c, k > 0 ? z + q : z - p], m); at(x, y0, x + 0.9, 38, 0, 0.7, 'graphite'); at(x + 0.39, y0 + 1, x + 0.51, 36.5, 0.7, 0.76, 'glow'); }
    for (const z of [6, 13, 20, 34, 41, 48]) b.box([4, D, z], [4.6, 38, z + 0.8], 'graphite').box([4.6, D + 1, z + 0.34], [4.66, 36.5, z + 0.46], 'glow');
    // roof: a glazed field over the hall, trays of light over deck and gallery
    b.carve([32, 38, 16], [66, 41, 40], { walls: 'graphite', ceil: 'void' }); for (const x of [32, 40.4, 48.8, 57.2, 65.6]) b.box([x, 38.6, 16], [x + 0.4, 41, 40], 'brass'); for (const z of [24, 31.6]) b.box([32, 39.4, z], [66, 41, z + 0.4], 'brass');
    for (const [x0, x1, z0, z1] of [[7, 19, 9, 11], [7, 19, 44, 46], [27, 42, 7, 9], [27, 66, 45, 47]]) { b.paint('-y', [x0, 37, z0], [x1, 38, z1], 'glow'); b.box([x0 - 0.2, 37.7, z0 - 0.2], [x1 + 0.2, 38, z0], 'brass').box([x0 - 0.2, 37.7, z1], [x1 + 0.2, 38, z1 + 0.2], 'brass').box([x0 - 0.2, 37.7, z0], [x0, 38, z1], 'brass').box([x1, 37.7, z0], [x1 + 0.2, 38, z1], 'brass'); }
    b.light({ kind: 'spot', pos: [13, 21, 27.5], dir: [0.01, 1, 0], angle: 14, color: '#ffffff', intensity: 330 }).light({ kind: 'spot', pos: [13, 18, 27.5], dir: [0.01, -1, 0], angle: 12, color: '#ffffff', intensity: 240 });
    for (const z of [21, 35]) b.light({ kind: 'spot', pos: [42, 30, z], dir: [-0.88, -0.5, 0], angle: 26, color: '#ffe9c4', intensity: 420 });
    b.light({ kind: 'spot', pos: [64, 34, 28], dir: [0, -1, 0], angle: 28, color: '#ffe9c4', intensity: 420 }).light({ kind: 'spot', pos: [35, 28, 8], dir: [0, -1, 0], angle: 38, color: '#ffe9c4', intensity: 150 }).light({ kind: 'spot', pos: [34, 26, 17], dir: [0, -1, 0], angle: 20, color: '#ffe9c4', intensity: 260 });
    for (const z of [16, 40]) b.light({ kind: 'spot', pos: [13, 32, z], dir: [0, -1, 0], angle: 34, color: '#ffe9c4', intensity: 240 });

    b.add(
      { type: 'trigger', id: 'over', box: { min: [55.5, B, 18], max: [71.6, B + 8, 38] }, stay: { min: [53, B - 2, 4], max: [72, 38, 52] } },
      { type: 'pad', id: 'back', pos: [34, 2, 16], dir: '+y', target: [34, D, 8.4], apex: 3 },
      { type: 'exit', id: 'exit', pos: [69, B, 34.5], dir: '-x' },
      { type: 'sign', id: 'num', pos: [4, 26, 27.5], dir: '+x', icon: 'number', size: 6 },
      { type: 'sign', id: 's_well', pos: [9.2, D + 0.02, 27.5], dir: '+y', icon: 'fall', size: 2 },
      { type: 'sign', id: 's_fling', pos: [25, 11.6, 28], dir: '+x', icon: 'fling', size: 3 }, { type: 'sign', id: 's_catch', pos: [59.6, B + 0.02, 27.5], dir: '+y', icon: 'fling', size: 2.4 },
      { type: 'sign', id: 's_back', pos: [34, 6, 12], dir: '+z', icon: 'pad', text: 'back up', size: 2 }, { type: 'sign', id: 's_out', pos: [21.98, 8, 46.5], dir: '-x', icon: 'arrow', text: 'back up', size: 1.8 },
      { type: 'prop', id: 'd1', model: 'ringdrive', pos: [58.2, 4, 28], yaw: 90, scale: 0.9 },
      { type: 'prop', id: 'd2', model: 'ringdrive', pos: [46, 2, 45], yaw: 90, scale: 1.5 }, { type: 'prop', id: 'd3', model: 'ringdrive', pos: [58, 2, 45], yaw: 90, scale: 1.5 },
      { type: 'prop', id: 'be1', model: 'bench', pos: [6, D, 15.5], yaw: 90 }, { type: 'prop', id: 'be2', model: 'bench', pos: [6, D, 38], yaw: 90 }, { type: 'prop', id: 'pl1', model: 'planter', pos: [5.6, D, 23], yaw: 90 }, { type: 'prop', id: 'pl2', model: 'planter', pos: [5.6, D, 32.2], yaw: 90 },
      { type: 'prop', id: 't1', model: 'terminal', pos: [31.4, D, 5.4] },
    );
  },
  coop: {
    spawns: [{ pos: [7.6, D, 27.5], yaw: 270, pitch: -3 }, { pos: [39, D, 8.4], yaw: 152, pitch: 4 }],
    guns: ['a', 'b'],
    solutions: [
      function* (b) {
        yield* b.walk([10.9, D, 27.5], { tol: 0.05 }); yield* b.shoot('a', WELL, 0.8); yield* b.until(() => b.riftOpen('b', ROOF, 2), 'the roof', 30); yield* b.wait(0.4); yield* dropIn(b);
        yield* b.until(() => b.p.pos.x > 40, 'the flight', 40); yield* b.land(); if (b.feet.y < B - 0.1) b.fail('fell short');
        yield* b.walk([59, B, 28]); yield* b.shoot('a', ROOF, 2); // frees the bottom plate for the other one
        yield* b.until(() => looping(b), 'the other one falling', 30); yield* b.wait(2.5); yield* b.shoot('a', WALL);
        yield* b.until(() => b.mate.pos.x > 55 && b.mate.onGround, 'the other one across', 20); yield* b.walk([62, B, 34.5]); yield* b.exit();
      },
      function* (b) {
        yield* b.walk([41, D, 11]); yield* b.until(() => b.riftOpen('a', WELL, 1), 'the bottom of the well', 30); yield* b.shoot('b', ROOF, 2); yield* b.until(() => looping(b), 'the other one falling', 30); yield* b.wait(2.5); yield* b.shoot('b', WALL);
        yield* b.until(() => b.mate.pos.x > 55 && b.mate.onGround, 'the other one across', 20); yield* b.walk([28, D, 7.5]); yield* b.walk([18.5, D, 7.5]); yield* b.walk([18.5, D, 27.5]); yield* b.walk([15.1, D, 27.5], { tol: 0.05 });
        yield* b.until(() => b.riftOpen('a', ROOF, 2), 'the roof', 30); yield* b.shoot('b', WELL, 0.8); yield* b.wait(0.4); yield* dropIn(b); yield* b.until(() => b.p.pos.x > 40, 'the flight', 40); yield* b.land(); if (b.feet.y < B - 0.1) b.fail('fell short'); yield* b.walk([62, B, 34.5]); yield* b.exit();
      },
    ],
  },
});
