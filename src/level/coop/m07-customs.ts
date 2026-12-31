import { coopLevel, type Vec3 } from '../types';
import type { LevelBuilder } from '../builder';
import type { Bot } from '../../sim/bot';
import { ACT2 } from '../themes';
import { beam, liftFrame } from '../frames';
import { greatWindow } from '../window';

/** counter in the first hall, high shelf in the second, floor of the shaft, plate over the far loft */
const COUNTER: Vec3 = [4, 9.2, 26], SHELF: Vec3 = [49, 16, 4], SHAFT: Vec3 = [43, 5, 38], LOFT: Vec3 = [80, 18.5, 26];

/** a border: a wall of glass from side to side with one wide gate in it. The curtain in the gate takes cubes, and the rift of whoever walks through */
function border(b: LevelBuilder, id: string, x: number, z0: number, z1: number) {
  b.carve([x, 8, 21], [x + 2, 14, 31]);
  for (const [a, e] of [[z0, 19], [33, z1]]) {
    b.carve([x, 9, a], [x + 2, 14, e]).glass([x + 0.9, 9, a], [x + 1.1, 14, e]);
    for (const X of [x - 0.12, x + 2]) b.box([X, 8.8, a - 0.2], [X + 0.12, 9, e + 0.2], 'brass').box([X, 14, a - 0.2], [X + 0.12, 14.2, e + 0.2], 'brass').box([X, 9, a - 0.2], [X + 0.12, 14, a], 'brass').box([X, 9, e], [X + 0.12, 14, e + 0.2], 'brass');
    b.box([x + 0.85, 9, (a + e) / 2 - 0.08], [x + 1.15, 14, (a + e) / 2 + 0.08], 'brass');
  }
  for (const z of [20.4, 31]) b.box([x - 0.3, 8, z], [x + 2.3, 14.6, z + 0.6], 'graphite').box([x - 0.34, 8, z + 0.26], [x - 0.3, 14.6, z + 0.34], 'glow').box([x + 2.3, 8, z + 0.26], [x + 2.34, 14.6, z + 0.34], 'glow');
  b.box([x - 0.3, 14, 21], [x + 2.3, 14.6, 31], 'graphite').box([x - 0.36, 14.6, 20.4], [x + 2.36, 14.8, 31.6], 'brass').box([x + 0.7, 8, 21], [x + 1.3, 8.02, 31], 'brass');
  b.add({ type: 'field', id, box: { min: [x + 0.9, 8, 21], max: [x + 1.1, 14, 31] }, rifts: true, cubes: true }, { type: 'sign', id: `${id}_c`, pos: [x - 0.3, 11.6, 20.7], dir: '-x', icon: 'nocube', size: 0.6 }, { type: 'sign', id: `${id}_r`, pos: [x - 0.3, 10.8, 20.7], dir: '-x', icon: 'norift', size: 0.6 }, { type: 'sign', id: `${id}_x`, pos: [x, 15.45, 26], dir: '-x', icon: 'exit', size: 1 });
}
/** carry the cube to a place in front of a plate and set it down on it */
function* put(b: Bot, from: Vec3, plate: Vec3, id: string) { yield* b.walk(from); yield* b.look([plate[0], plate[1] + 0.6, plate[2]]); yield* b.wait(0.4); yield* b.drop(); yield* b.until(() => b.on(id), `the plate ${id}`, 5); }

export default coopLevel({
  id: 'm07', index: 7, title: 'Customs', tagline: 'Anything to declare must be declared by somebody else.',
  theme: ACT2, size: [84, 34, 52], par: { time: 110, rifts: 5 },
  hints: [
    'The curtains in the gates take every cube, and of the rifts only the one that belongs to whoever walks through. The other one never notices.',
    'First: one goes ahead with empty hands and opens the way for the one with the cube. Later the plate over the far loft can only be seen from the gallery, and the lid of the shaft closes your own rift, not that of the other one.',
    'Coral walks through the gate with empty hands and shoots the high white wall above the plate. Mint shoots the white wall behind the start, takes the cube, walks in and puts it on the plate: a new cube falls. Mint climbs to the gallery, shoots the plate over the far loft, through the slot above the gate, and stays there. Coral jumps into the shaft with the new cube and only then shoots the floor underfoot. Set the cube on the plate up there, then both walk to the lift.',
  ],
  coop: {
    spawns: [{ pos: [9, 8, 24.4], yaw: 270, pitch: 3 }, { pos: [9, 8, 27.6], yaw: 270, pitch: 3 }], guns: ['a', 'b'],
    solutions: [
      function* (b) {
        yield* b.land(); yield* b.until(() => b.ent('parcel').alive && b.ent('parcel').pos.y < 8.5, 'the cube'); yield* b.walk([11, 8, 22]); yield* b.shoot('a', COUNTER, 1); yield* b.walk([14, 8, 15.8]); yield* b.grab('parcel');
        yield* b.walk([9, 8, 26]); yield* b.until(() => b.riftOpen('b', SHELF, 4), 'coral beyond the border', 40); yield* b.enter('a'); yield* b.land(); if (b.p.holding !== 'parcel') b.fail('the cube is gone');
        yield* put(b, [47, 8, 12], [49.4, 8, 12], 'stamp'); yield* b.walk([39, 8, 24]); yield* b.walk([38, 8, 42]); yield* b.walk([45.6, 8, 45.5]); yield* b.walk([34, 16, 45.5]); yield* b.walk([33, 16, 28]); yield* b.until(() => !b.on('hold2'), 'the seal', 5);
        yield* b.shoot('a', LOFT, 0.3); yield* b.until(() => b.mate.pos.x > 64, 'the other one in the loft', 60); yield* b.walk([40, 8, 26]); yield* b.land(); yield* b.walk([62, 8, 26]); yield* b.exit();
      },
      function* (b) {
        yield* b.land(); yield* b.walk([36, 8, 26]); yield* b.shoot('b', SHELF, 1); yield* b.until(() => b.on('stamp'), 'the stamp', 60); yield* b.until(() => b.ent('goods').alive && b.ent('goods').pos.y < 8.5, 'a new cube'); yield* b.wait(0.5);
        yield* b.walk([38.5, 8, 30]); yield* b.grab('goods'); yield* b.walk([38.6, 8, 36]); yield* b.walk([39.6, 8, 38]); yield* b.until(() => b.riftOpen('a', LOFT, 1), 'mint over the loft', 60); yield* b.wait(0.3);
        yield* b.walk([42.2, 5, 38]); yield* b.land(); yield* b.shoot('b', [43.4, 5, 38], 1.4); yield* b.enter('b'); yield* b.land(); if (b.p.holding !== 'goods') b.fail('the cube is gone');
        yield* put(b, [73.8, 16, 26], [72, 16, 26], 'far'); yield* b.walk([70, 16, 22]); yield* b.walk([68, 16, 17.2]); yield* b.walk([63.5, 8, 17.2]); yield* b.land(); yield* b.walk([63, 8, 26]); yield* b.exit();
      }],
  },
  build(b) {
    b.defaults = { floor: 'concrete', ceil: 'concrete', walls: 'concrete' };
    // three halls on one axis: from the first step one looks through both gates at the lift
    b.carve([4, 8, 8], [28, 22, 44]).carve([30, 8, 4], [56, 28, 48]).carve([58, 8, 8], [80, 26, 44]);
    border(b, 'gate1', 28, 10, 42); border(b, 'gate2', 56, 10, 42);

    // ---- first hall: the counter, a pale wall at the back
    b.paint('+x', [4, 8, 17], [5, 12, 35], 'ceramic'); b.box([4, 12, 16.7], [4.25, 12.25, 35.3], 'brass').box([4, 8, 16.7], [4.25, 12, 17], 'brass').box([4, 8, 35], [4.25, 12, 35.3], 'brass').box([4, 12.4, 17], [4.06, 12.48, 35], 'glow');
    b.box([14 - 0.4, 15, 14 - 0.4], [14.4, 22, 14.4], 'brass'); greatWindow(b, '+z', 8, [7, 26], [10, 20], { ribs: [13.3, 19.7], corner: 3 }); greatWindow(b, '-z', 44, [7, 26], [10, 20], { ribs: [13.3, 19.7], corner: 3 });
    b.paint('-y', [8, 21, 12], [10, 22, 40], 'glow').paint('-y', [16, 21, 12], [18, 22, 40], 'glow').paint('-y', [24, 21, 12], [26, 22, 40], 'glow').paint('+x', [4, 14, 17], [5, 20, 35], 'ceramic');

    // ---- second hall: the high shelf, the plate under it, the gallery, the shaft and its way out
    b.paint('+z', [44, 13, 4], [54, 20, 5], 'ceramic'); b.box([43.7, 12.75, 4], [54.3, 13, 4.3], 'brass').box([43.7, 20, 4], [54.3, 20.25, 4.3], 'brass').box([43.7, 13, 4], [44, 20, 4.3], 'brass').box([54, 13, 4], [54.3, 20, 4.3], 'brass').box([44, 12.5, 4], [54, 12.58, 4.06], 'glow');
    b.fill([30, 15, 4], [35, 16, 48], 'concrete').stairs([44.6, 8, 44], 3, 8, '-x', 'concrete'); b.box([34.9, 15.7, 4], [35.06, 16.02, 44], 'brass').box([35, 15.2, 4], [35.05, 15.32, 48], 'glow').paint('-y', [32, 14, 6], [33, 15, 46], 'glow');
    b.carve([41, 5, 36], [45, 8, 40], { walls: 'concrete', floor: 'ceramic' }).carve([46, 2, 31], [49, 8, 40]).carve([45, 5, 37], [46, 7, 39]).box([45, 5, 37], [45.25, 5.1, 39], 'graphite').box([44.97, 5.1, 37], [45.28, 5.15, 39], 'brass').stairs([46, 2, 38.2], 3, 6, '-z', 'concrete');
    for (const [x0, x1, z0, z1] of [[40.6, 45.4, 35.6, 36], [40.6, 45.4, 40, 40.4], [40.6, 41, 36, 40], [45, 45.4, 36, 40]]) b.box([x0, 8, z0], [x1, 8.03, z1], 'brass'); for (const [x0, x1, z0, z1] of [[40.3, 45.7, 35.4, 35.46], [40.3, 45.7, 40.54, 40.6], [40.3, 40.36, 35.4, 40.6], [45.64, 45.7, 35.4, 40.6]]) b.box([x0, 8, z0], [x1, 8.03, z1], 'glow');
    for (const [x0, x1, z0, z1] of [[45.9, 46, 31, 40.1], [49, 49.12, 31, 40.1], [46, 49, 40, 40.1]]) b.box([x0, 8, z0], [x1, 8.03, z1], 'brass'); b.box([48.95, 3.5, 32], [49, 3.6, 39.8], 'glow'); for (const x of [41, 44.8]) for (const z of [36, 39.95]) b.box([x, 5, z], [x + 0.2, 8, z + 0.05], 'glow'); // upright: a strip along the wall would catch whoever falls
    b.box([38.1, 19, 31.6], [38.9, 28, 32.4], 'brass'); greatWindow(b, '-z', 48, [37, 54], [15, 27], { ribs: [42.7, 48.3], corner: 4 });
    b.paint('-y', [38, 27, 6], [40, 28, 46], 'glow').paint('-y', [51, 27, 6], [53, 28, 46], 'glow').paint('-y', [42, 27, 16], [49, 28, 36], 'void');
    // from the stamp a line of light runs to the tube that hands out the next cube
    b.box([49.35, 8, 13.2], [49.45, 8.03, 19], 'glow').box([38.45, 8, 19], [49.45, 8.03, 19.1], 'glow').box([38.45, 8, 19.1], [38.55, 8.03, 30.8], 'glow');

    // ---- the slot over the second gate, and the loft behind it
    b.carve([56, 17, 17], [58, 22, 35]); for (const X of [55.88, 58]) b.box([X, 16.8, 16.8], [X + 0.12, 17, 35.2], 'brass').box([X, 22, 16.8], [X + 0.12, 22.2, 35.2], 'brass').box([X, 17, 16.8], [X + 0.12, 22, 17], 'brass').box([X, 17, 35], [X + 0.12, 22, 35.2], 'brass');
    b.fill([66, 15, 16], [80, 16, 36], 'concrete').box([66, 16, 18.6], [66.25, 16.9, 36], 'graphite').box([65.95, 16.9, 18.6], [66.3, 16.96, 36], 'brass').box([65.94, 15.3, 16], [66, 15.42, 36], 'glow').box([66, 16, 35.75], [80, 16.9, 36], 'graphite').box([68.6, 16, 16], [80, 16.9, 16.25], 'graphite');
    b.box([79.9, 17.25, 25.25], [80, 19.75, 26.75], 'ceramic'); for (const [y0, y1, z0, z1] of [[16.8, 17.05, 24.8, 27.2], [19.95, 20.2, 24.8, 27.2], [17.05, 19.95, 24.8, 25.05], [17.05, 19.95, 26.95, 27.2]]) b.box([79.7, y0, z0], [80, y1, z1], 'brass'); for (const z of [24.4, 27.5]) b.box([79.9, 16.6, z], [80, 20.4, z + 0.1], 'glow');
    b.paint('-y', [60, 25, 12], [62, 26, 40], 'glow').paint('-y', [70, 25, 12], [72, 26, 40], 'glow').paint('-y', [68, 14, 18], [70, 15, 34], 'glow').paint('-y', [76, 14, 18], [77, 15, 34], 'glow');
    greatWindow(b, '+z', 8, [60, 78], [9, 24], { ribs: [66, 72], corner: 4 }); greatWindow(b, '-z', 44, [60, 78], [9, 24], { ribs: [66, 72], corner: 4 }); liftFrame(b, 76.4, 8, 26);
    // ribs along the long walls, each with a seam of light
    for (const x of [36, 42.9, 55]) { beam(b, 'z', 4.4, [x + 0.3, 8], [x + 0.3, 28], 0.8, 0.6, 'graphite'); if (x !== 42.9) b.box([x + 0.02 - 0.36, 8.5, 4.8], [x + 0.08 - 0.36, 27, 4.84], 'glow'); }
    // the axis: two thin lines from the first step to the lift
    for (const z of [23.5, 28.5]) for (const [x0, x1] of [[6, 27.7], [30.3, 55.7], [58.3, 74]]) b.box([x0, 8, z - 0.04], [x1, 8.02, z + 0.04], 'brass');
    b.light({ kind: 'spot', pos: [12, 20, 26], dir: [-1, -0.9, 0], angle: 40, color: '#fff0d8', intensity: 160 }).light({ kind: 'spot', pos: [49, 24, 16], dir: [0, -0.7, -1], angle: 34, color: '#ffffff', intensity: 200 }).light({ kind: 'spot', pos: [43, 20, 38], dir: [0, -1, 0], angle: 14, color: '#fff0d8', intensity: 260 })
      .light({ kind: 'spot', pos: [72, 24, 26], dir: [0.55, -0.6, 0], angle: 30, color: '#ffffff', intensity: 160 }).light({ kind: 'spot', pos: [49.4, 20, 12], dir: [0, -1, 0], angle: 14, color: '#fff0d8', intensity: 160 }).light({ kind: 'spot', pos: [68, 13.8, 26], dir: [1, -0.5, 0], angle: 40, color: '#fff0d8', intensity: 80 });
    b.add(
      { type: 'pedestal', id: 'again1', pos: [18, 8, 14], dir: '+y', hold: 1 }, { type: 'dropper', id: 'tube1', pos: [14, 15, 14], dir: '-y', kind: 'weighted', cube: 'parcel', when: '!again1' },
      { type: 'button', id: 'stamp', pos: [49.4, 8, 12], dir: '+y', accepts: 'cube' }, { type: 'latch', id: 'stamped', set: 'stamp' },
      // the stamp closes the counter and opens the far plate
      { type: 'field', id: 'hold1', box: { min: [4, 8, 17], max: [4.3, 12, 35] }, rifts: true, cubes: true, when: 'stamped' }, { type: 'field', id: 'hold2', box: { min: [79.55, 17.05, 25.05], max: [79.75, 19.95, 26.95] }, rifts: true, cubes: true, when: '!stamped' },
      { type: 'pedestal', id: 'again2', pos: [36.6, 8, 32], dir: '+y', hold: 1 }, { type: 'dropper', id: 'tube2', pos: [38.5, 19, 32], dir: '-y', kind: 'weighted', cube: 'goods', when: 'stamped & !again2' },
      // the lid lets cubes through, and people without their rift. The way out of the shaft is a step down that nobody gets back up
      { type: 'field', id: 'lid', box: { min: [41, 7.7, 36], max: [45, 7.9, 40] }, rifts: true }, { type: 'field', id: 'flap', box: { min: [45.5, 5, 37], max: [45.7, 7, 39] }, rifts: true },
      { type: 'button', id: 'far', pos: [72, 16, 26], dir: '+y', accepts: 'cube' }, { type: 'latch', id: 'cleared', set: 'far' }, { type: 'exit', id: 'exit', pos: [76, 8, 26], dir: '-x', when: 'cleared' },
      { type: 'trigger', id: 'told', when: 'stamped', toast: 'Declared. The counter is closed, the far plate is open.' },
      { type: 'sign', id: 'num', pos: [28, 20, 26], dir: '-x', icon: 'number', size: 3.2 }, { type: 'sign', id: 's_in', pos: [4, 13.2, 26], dir: '+x', icon: 'rift', size: 1.2 }, { type: 'sign', id: 's_c1', pos: [18, 8.02, 16], dir: '+y', icon: 'cube', size: 1.4 },
      { type: 'sign', id: 's_stamp', pos: [49.4, 10.6, 4], dir: '+z', icon: 'button', size: 2.4 }, { type: 'sign', id: 's_c2', pos: [36.6, 8.02, 34], dir: '+y', icon: 'cube', size: 1.4 },
      { type: 'sign', id: 's_lid', pos: [39.2, 8.02, 38], dir: '+y', icon: 'norift', size: 1.6 }, { type: 'sign', id: 's_fall', pos: [43, 8.02, 34.4], dir: '+y', icon: 'fall', size: 1.5 }, { type: 'sign', id: 's_see', pos: [33.6, 16.02, 26], dir: '+y', icon: 'rift', size: 1.8 }, { type: 'sign', id: 's_far', pos: [80, 21.4, 26], dir: '-x', icon: 'rift', size: 1.4 },
      ...([[6, 9.4, 'bush'], [6, 42.6, 'fern'], [26.4, 42.4, 'bush'], [31.4, 46.6, 'fern'], [54.6, 46.4, 'bush'], [59.4, 42.6, 'bush'], [59.4, 9.4, 'fern'], [78.6, 42.6, 'bush']] as const).map(([x, z, model], i) => ({ type: 'prop' as const, id: `p${i}`, model, pos: [x, 8, z] as Vec3, yaw: i * 67, scale: 1.3 })),
    );
  },
});
