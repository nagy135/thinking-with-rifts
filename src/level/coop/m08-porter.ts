import type { Bot } from '../../sim/bot';
import { coopLevel, type Vec3 } from '../types';
import { ACT2 } from '../themes';
import { greatWindow } from '../window';

// A cab hangs in the middle of a tall hall. In it, behind bars, somebody with both rifts and no way out; outside, somebody with two legs and nothing else.
// All the flying happens in one upright plane, z = 14: out of the tilted plate in the west, over to the east. Sixteen metres of fall reach the lower dock,
// a fall without end reaches the upper one. The fall runs down a glass tube from the roof through a hole in the ledge to the ground.
const FP: Vec3 = [9.5, 4, 33.5], LC: Vec3 = [9.5, 44, 33.5], SP: Vec3 = [8, 12, 14];
const def = coopLevel({
  id: 'm08', index: 8, title: 'Porter', tagline: 'One of you has the tool. The other one has the legs. This is called an organisation.',
  theme: { ...ACT2, sun: { ...ACT2.sun!, dir: [-0.2, -0.38, -0.9] } }, size: [62, 48, 48], par: { time: 90, rifts: 11 },
  hints: [
    'The one in the cab opens every door, the one outside does all the walking. Say where you want to go before you ask how. What stands on the lower dock across the hall, and what lies next to where the porter started?',
    'A tilted plate throws whoever falls into the patch below it. From the ledge the fall is good for the lower dock. The cube there belongs on the plate at the start, and that opens the roof: a fall that never ends gets faster and faster.',
    'The operator has both rifts, left button mint, right button coral, the porter none. Mint on the white wall at the start, coral above the ledge: the porter walks up. Mint on the ground under the hole, coral on the tilted plate: the porter drops in and finds the cube. Coral to the wall at the start: the cube comes back through the ground patch, onto the plate. Coral to the roof above the hole: the porter falls round and round. Then coral to the tilted plate. The lever up there frees the operator: mint on the white wall near it, coral in the cab.',
  ],
  coop: {
    guns: ['both', 'none'], spawns: [{ pos: [28.6, 27, 28.8], yaw: 24, pitch: -30 }, { pos: [18, 8, 9], yaw: 206, pitch: 16 }],
    solutions: [
      function* (b) {
        const go = function* (id: 'a' | 'b', from: Vec3, at: Vec3) { yield* b.walk(from); yield* b.shoot(id, at, 1.2); };
        // to the ledge
        yield* go('a', [28.5, 27, 28.6], [21, 9.4, 4]); yield* go('b', [26.6, 27, 31.5], [4, 21.4, 37.5]);
        yield* b.until(() => b.mate.pos.y > 20 && b.mate.pos.x < 14, 'the porter on the ledge');
        // down the hole and across
        yield* go('a', [26.6, 27, 31], FP); yield* go('b', [26.6, 27, 28.8], SP);
        yield* b.until(() => b.mate.holding === 'c1', 'the porter with the cube', 30);
        yield* go('b', [28.5, 27, 28.6], [21, 9.4, 4]);
        yield* b.until(() => b.on('open'), 'the cube on its plate', 40);
        // round and round
        yield* go('b', [26.6, 27, 31], LC);
        yield* b.walk([26.6, 27, 28.8]); yield* b.look(SP); yield* b.until(() => b.mate.vel.length() > 36, 'a fast porter', 30); yield* b.wait(1.2);
        yield* b.shoot('b', SP, 0.8);
        yield* b.until(() => b.on('free'), 'the lever', 30); yield* b.wait(1);
        yield* go('a', [32, 27, 30], [58, 29, 23.5]); yield* b.walk([30, 27, 30]); yield* b.shoot('b', [30, 28.4, 34]);
        yield* b.enter('b'); yield* b.walk([54, 27, 21]); yield* b.walk([47, 27, 19]); yield* b.exit();
      },
      function* (b) {
        yield* b.until(() => b.riftOpen('a') && b.riftOpen('b', [4, 21.2, 37.5], 2.5), 'the way up', 30); yield* b.walk([21, 8, 7.5]); yield* b.enter('a'); yield* b.land();
        yield* b.walk([9.5, 20, 37.5]); yield* b.until(() => b.riftOpen('a', FP) && b.riftOpen('b', SP), 'the plate', 30);
        yield* hole(b); yield* b.pass(); yield* b.land(); if (b.feet.y < 11.5 || b.feet.x < 33) b.fail('not on the lower dock');
        yield* b.walk([46, 12, 14.5]); yield* b.grab('c1'); yield* b.walk([36, 12, 18]); yield* b.walk([36, 12, 21.5], { run: true }); yield* b.land();
        yield* b.walk([16, 4, 33.5]); yield* b.until(() => b.riftOpen('b', [21, 9.2, 4]), 'the way back', 20); yield* b.enter('a'); yield* b.land();
        yield* b.walk([18, 8, 8.2]); yield* b.look([15.5, 8.4, 8.2]); yield* b.push(0, 0.15); yield* b.drop(); yield* b.until(() => b.on('open'), 'the plate', 6);
        yield* b.walk([20, 8, 12], { run: true }); yield* b.land(); yield* b.walk([16, 4, 33.5]); yield* b.until(() => b.riftOpen('b', LC), 'the roof', 20); yield* b.enter('a');
        yield* b.until(() => b.p.pos.x > 30, 'the way over', 30); yield* b.land(); if (b.feet.y < 26) b.fail('not on the upper dock');
        yield* b.walk([53, 27, 16]); yield* b.use('free'); yield* b.walk([47, 27, 19]); yield* b.exit();
      },
    ],
  },
  build(b) {
    const line = (min: Vec3, max: Vec3) => b.box(min, max, 'glow');
    b.carve([4, 4, 4], [58, 44, 44], { floor: 'concrete', walls: 'graphite', ceil: 'graphite' });
    // ---- dock at the start
    b.fill([12, 4, 4], [25, 8, 12], { top: 'graphite', sides: 'brass' }).paint('+z', [20, 8, 4], [23, 12, 5], 'ceramic');
    // ---- ledge with the hole, and the glass tube through it. White from the ledge to high above it, so that it can be hit from the far ground too
    b.fill([4, 19, 29], [14, 20, 41], { top: 'graphite', bottom: 'graphite', sides: 'brass' }).carve([8, 19, 32], [11, 20, 35], { walls: 'brass' });
    b.paint('+x', [4, 20, 36], [5, 30, 39], 'ceramic');
    b.paint('+y', [8, 4, 32], [11, 5, 35], 'ceramic').paint('-y', [8, 43, 32], [11, 44, 35], 'ceramic');
    // ---- docks in the east
    b.fill([33, 11, 8], [58, 12, 21], { top: 'graphite', bottom: 'graphite', sides: 'brass' });
    b.fill([40, 26, 8], [58, 27, 27], { top: 'graphite', bottom: 'graphite', sides: 'brass' });
    b.paint('-x', [57, 27, 22], [58, 35, 25], 'ceramic');
    // ---- the cab: floor, roof and a deep back; bars on three sides, close enough to stand behind and wide enough to shoot through
    b.fill([26, 26, 28], [34, 27, 37], 'graphite').fill([26, 32, 28], [34, 33, 37], 'graphite').fill([26, 27, 34], [34, 32, 37], 'graphite').paint('-z', [29, 27, 33], [31, 30, 34], 'ceramic');
    for (let x = 26.5; x < 34; x += 0.5) b.grate([x - 0.018, 27, 28.02], [x + 0.018, 32, 28.06]);
    for (let z = 28.5; z < 34; z += 0.5) for (const x of [26.02, 33.93]) b.grate([x, 27, z - 0.018], [x + 0.036, 32, z + 0.018]);
    // ---- the tilted plate on its pylon
    b.fill([5, 4, 12], [8, 10, 16], 'graphite'); b.panel([SP[0], SP[1], SP[2]], 90, 45, 3, 3.4, 'ceramic', 1.8);

    b.add(
      { type: 'button', id: 'bt', pos: [15.5, 8, 8.2], dir: '+y', accepts: 'cube' }, { type: 'latch', id: 'open', set: 'bt' },
      { type: 'door', id: 'roof', box: { min: [8, 43.6, 32], max: [11, 43.9, 35] }, through: 'y', when: 'open' },
      { type: 'pedestal', id: 'again', pos: [50, 12, 18.5], dir: '+y', hold: 1.5 }, { type: 'dropper', id: 'tube', pos: [47.5, 26, 14.5], dir: '-y', kind: 'weighted', cube: 'c1', when: '!again' },
      { type: 'pedestal', id: 'free', pos: [52.5, 27, 14], dir: '+y' },
      { type: 'door', id: 'hatch', box: { min: [29, 27, 33.75], max: [31, 30, 33.95] }, through: 'z', when: 'free' },
      { type: 'door', id: 'dock', box: { min: [57.7, 27, 22], max: [57.9, 35, 25] }, through: 'x', when: 'free' },
      { type: 'exit', id: 'exit', pos: [44, 27, 23.5], dir: '-z', when: 'free' },
    );

    // ---- the glass tube: open above the ledge, where one steps in, and at the ground, where one can walk to the patch
    for (const [y0, y1, rings] of [[7, 19, [7, 11, 15]], [23.5, 41.5, [23.5, 28, 32.5, 37, 41.2]]] as [number, number, number[]][]) {
      b.glass([7.9, y0, 31.9], [8, y1, 35.1]).glass([11, y0, 31.9], [11.1, y1, 35.1]).glass([8, y0, 31.9], [11, y1, 32]).glass([8, y0, 35], [11, y1, 35.1]);
      for (const y of rings) for (const [x0, x1, z0, z1] of [[7.6, 11.4, 31.6, 31.9], [7.6, 11.4, 35.1, 35.4], [7.6, 7.9, 31.9, 35.1], [11.1, 11.4, 31.9, 35.1]]) b.box([x0, y, z0], [x1, y + 0.3, z1], 'brass');
    }
    for (const [x0, x1, z0, z1] of [[7.7, 11.3, 31.7, 32], [7.7, 11.3, 35, 35.3], [7.7, 8, 32, 35], [11, 11.3, 32, 35]]) b.box([x0, 20, z0], [x1, 20.03, z1], 'glow').box([x0, 4, z0], [x1, 4.03, z1], 'glow');
    // ---- light lines: from the plate at the start up the wall and along the roof to its shutter, and over the ground to the patch
    line([15.4, 8, 4], [15.6, 44, 4.06]); line([15.4, 43.94, 4.06], [15.6, 44, 33.6]); line([11.4, 43.94, 33.4], [15.4, 44, 33.6]); line([15.4, 8, 4.06], [15.6, 8.03, 7.2]);
    line([11.4, 4, 33.4], [38, 4.03, 33.6]); line([37.8, 4, 21.2], [38, 4.03, 33.4]);
    line([52.4, 27, 14.8], [52.6, 27.03, 23.4]); line([46, 27, 23.4], [57.6, 27.03, 23.6]);
    // ---- the whole south side is a window behind the cab; the ground is pale all along its foot: whoever stands down there finds a wall that takes a rift
    greatWindow(b, '-z', 44, [14, 50], [12, 40], { ribs: [26, 38], corner: 6 }); b.paint('-z', [14, 4, 43], [54, 8, 44], 'ceramic');
    b.box([13.8, 8, 43.8], [54.2, 8.2, 44], 'brass').box([13.8, 4, 43.8], [14, 8, 44], 'brass').box([54, 4, 43.8], [54.2, 8, 44], 'brass');
    // ribs of the hall, and light between them
    for (const x of [12, 28, 36, 44, 52]) b.box([x - 0.3, x === 12 ? 12 : x > 38 ? 27 : 4, 4], [x + 0.3, 44, 4.5], 'brass');
    for (const x of [32, 40, 48]) b.paint('+z', [x, x === 32 ? 6 : 29, 4], [x + 1, 41, 5], 'glow');
    for (const z of [24, 30, 42]) b.box([57.5, z === 24 ? 36 : 4, z - 0.3], [58, 44, z + 0.3], 'brass'); for (const z of [33, 38]) b.paint('-x', [57, 6, z], [58, 41, z + 1], 'glow');
    for (const z of [8, 20, 28]) b.box([4, 4, z - 0.3], [4.5, 44, z + 0.3], 'brass'); for (const z of [10, 17, 24]) b.paint('+x', [4, z === 17 ? 6 : 16, z], [5, 41, z + 1], 'glow');
    for (const z of [9, 21, 39]) b.paint('-y', [20, 43, z], [54, 44, z + 2], 'glow'); for (const x of [18, 27, 36, 45, 54]) b.box([x - 0.25, 43.5, 4.5], [x + 0.25, 44, 44], 'brass');
    // under the upper dock, for the lower one
    for (const z of [10, 18]) b.paint('-y', [42, 25, z], [56, 26, z + 1], 'glow');
    // ---- the cab: rods, a rim, a lamp, a line round its foot
    for (const x of [26.3, 33.4]) for (const z of [28.3, 36.4]) b.box([x, 33, z], [x + 0.3, 44, z + 0.3], 'brass');
    for (const y of [26, 32.8]) b.box([25.8, y, 27.8], [34.2, y + 0.2, 28], 'brass').box([25.8, y, 28], [26, y + 0.2, 37], 'brass').box([34, y, 28], [34.2, y + 0.2, 37], 'brass');
    for (const y of [26.5]) { line([26, y, 27.94], [34, y + 0.12, 28]); line([25.94, y, 28], [26, y + 0.12, 37]); line([34, y, 28], [34.06, y + 0.12, 37]); }
    b.paint('-y', [27, 31, 32], [33, 32, 33], 'glow').box([28.7, 27, 33.8], [29, 30.3, 34], 'brass').box([31, 27, 33.8], [31.3, 30.3, 34], 'brass').box([29, 30, 33.8], [31, 30.3, 34], 'brass');
    // ---- frames round everything pale
    b.box([19.7, 8, 4], [20, 12.3, 4.25], 'brass').box([23, 8, 4], [23.3, 12.3, 4.25], 'brass').box([20, 12, 4], [23, 12.3, 4.25], 'brass');
    b.box([4, 20, 35.7], [4.25, 30.3, 36], 'brass').box([4, 20, 39], [4.25, 30.3, 39.3], 'brass').box([4, 30, 36], [4.25, 30.3, 39], 'brass');
    b.box([57.65, 27, 21.7], [58, 35.3, 22], 'brass').box([57.65, 27, 25], [58, 35.3, 25.3], 'brass').box([57.65, 35, 22], [58, 35.3, 25], 'brass');
    b.panel([SP[0] - 0.06, SP[1] - 0.06, SP[2]], 90, 45, 3.6, 4, 'brass', 1.7);
    // carriers under the docks
    for (const z of [10, 18]) b.box([34, 10.4, z], [57, 11, z + 0.4], 'brass').box([41, 25.4, z + 1.4], [57, 26, z + 1.8], 'brass');
    for (const z of [30, 40]) b.box([4, 18.4, z], [13.5, 19, z + 0.4], 'brass');

    b.light({ kind: 'spot', pos: [21.5, 22, 16], dir: [0, -0.75, -0.75], angle: 20, color: '#fff2dc', intensity: 420 }).light({ kind: 'spot', pos: [16, 34, 37.5], dir: [-0.85, -0.7, 0], angle: 22, color: '#fff2dc', intensity: 420 });
    b.light({ kind: 'spot', pos: [20, 26, 14], dir: [-0.7, -0.75, 0], angle: 18, color: '#fff2dc', intensity: 700 }).light({ kind: 'spot', pos: [46, 40, 18], dir: [0.75, -0.65, 0.3], angle: 30, color: '#fff2dc', intensity: 700 });
    b.light({ kind: 'spot', pos: [14, 13, 33.5], dir: [-0.42, -0.9, 0], angle: 20, color: '#ffffff', intensity: 260 }).light({ kind: 'spot', pos: [14, 36, 33.5], dir: [-0.5, 0.85, 0], angle: 24, color: '#ffffff', intensity: 220 });
    b.light({ kind: 'point', pos: [46, 20, 15], color: '#ffe6bf', intensity: 160, radius: 0.5 }).light({ kind: 'point', pos: [30, 31, 30.5], color: '#ffe6bf', intensity: 40, radius: 0.3 }).light({ kind: 'point', pos: [16, 14, 24], color: '#ffe2b8', intensity: 200, radius: 0.8 }).light({ kind: 'point', pos: [30, 14, 26], color: '#ffe2b8', intensity: 160, radius: 0.8 }).light({ kind: 'point', pos: [22, 10, 38], color: '#ffe2b8', intensity: 120, radius: 0.8 });

    b.add(
      { type: 'sign', id: 'num', pos: [21.5, 17, 4], dir: '+z', icon: 'number', size: 5 },
      { type: 'sign', id: 's_plate', pos: [13.6, 10, 4], dir: '+z', icon: 'cube', size: 1.5 }, { type: 'sign', id: 's_plate2', pos: [17.4, 10, 4], dir: '+z', icon: 'button', size: 1.5 },
      { type: 'sign', id: 's_cube', pos: [58, 15.5, 14.5], dir: '-x', icon: 'cube', size: 2.2 }, { type: 'sign', id: 's_again', pos: [58, 15.5, 18.5], dir: '-x', icon: 'arrow_down', size: 1.4 },
      { type: 'sign', id: 's_fling', pos: [4, 14, 14], dir: '+x', icon: 'fling', size: 3 }, { type: 'sign', id: 's_hole', pos: [4, 23, 33.5], dir: '+x', icon: 'fall', size: 2 },
      { type: 'sign', id: 's_exit', pos: [58, 31, 18.5], dir: '-x', icon: 'exit', size: 2.6 }, { type: 'sign', id: 's_tool', pos: [30, 26.5, 28], dir: '-z', icon: 'bodkin', size: 0.8 },
      { type: 'prop', id: 'd1', model: 'ringdrive', pos: [47, 4, 34], yaw: 90, scale: 1.7 },
      ...[34.5, 36.5, 38.5, 40.5, 42.5, 44.5, 46.5, 48.5, 50.5, 52.5].map((x) => ({ type: 'prop' as const, id: `rl${x}`.replace('.', '_'), model: 'railing', pos: [x, 12, 8.2] as Vec3 })),
      ...[41, 43, 45, 47, 49, 51, 53, 55].map((x) => ({ type: 'prop' as const, id: `rs${x}`, model: 'railing', pos: [x, 27, 26.8] as Vec3 })),
      { type: 'prop', id: 'be', model: 'bench', pos: [33, 27, 31.5], yaw: 270 }, { type: 'prop', id: 'pl', model: 'planter', pos: [56, 27, 26.3], yaw: 180 }, { type: 'prop', id: 'bb', model: 'bobbins', pos: [54, 12, 9] },
    );
  },
});
/** step into the hole in the ledge and let go */
function* hole(b: Bot) { yield* b.walk([9.5, 20, 35.6], { tol: 0.08 }); yield* b.face(0, -10); b.input.forward = 0.5; for (let i = 0; i < 200 && (b.p.onGround || i < 3); i++) yield; b.stop(); }
export default def;
