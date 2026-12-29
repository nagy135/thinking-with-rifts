import type { LevelDef, Vec3 } from '../types';
import { ACT4 } from '../themes';
import { greatWindow } from '../window';

// A court with one wall of glass. In its middle stands one white pillar, the compass needle of the room:
// walk into the patch behind the start and you fall off the pillar toward wherever you stood when you fired at it.
const def: LevelDef = {
  id: 'l13', index: 13, title: 'Toward Me', tagline: 'It is not falling after you. It is falling toward where you were.',
  theme: ACT4, size: [50, 42, 62], riftGravity: true, spawn: { pos: [23, 13, 52.5], yaw: -6 }, par: { time: 60, rifts: 3 },
  hints: [
    'Two things here take a rift: the top of the pillar, and the framed patch behind the spot where you started. Link them, walk in, and look which way you fall. Then fire from somewhere else.',
    'A rift on top of the pillar throws you toward the side it was fired from. To fall toward the doorway high in the wall, you have to fire from under that wall. First find a way up to the balcony there.',
    'From the start, take the ledge on the right, fire at the pillar, then fire at the framed patch behind the start and walk in: you fall to the wall above that ledge. Walk along it to the balcony. Fire at the pillar from there, go back to the start and use the same patch again.',
  ],
  build(b) {
    b.defaults = { floor: 'hull', ceil: 'hull', walls: 'hull' };
    b.carve([2, 10, 14], [46, 36, 58]);
    b.carve([2, 4, 14], [46, 10, 39]); // the ledges stop south of the pillar's middle, or a leap from their corners would be 'north' enough
    b.carve([24, 4, 34], [41, 10, 46]);
    b.fill([31, 4, 36], [34, 10, 39], { top: 'ceramic', sides: 'graphite' });
    b.paint('+y', [31, 10, 38], [32, 11, 39], 'brass');
    b.fill([36, 20, 14], [46, 21, 20], { top: 'brass', bottom: 'graphite', sides: 'brass' });
    b.stairs([2, 4, 31.8], 3, 6, '+z', 'graphite');
    b.carve([16, 4, 41], [24, 10, 44]).stairs([23.8, 4, 41], 3, 6, '-x', 'graphite'); // second way out, from the foot of the pillar
    // goal mouth and exit room
    b.carve([8, 24, 2], [14, 30, 14], { floor: 'brass', walls: 'graphite', ceil: 'graphite' });
    b.carve([14, 24, 2], [26, 30, 10], { floor: 'brass', walls: 'graphite', ceil: 'graphite' }).paint('-y', [15, 29, 5], [25, 30, 7], 'glow');
    b.paint('+z', [8, 24, 2], [14, 30, 3], 'brass');
    // the second surface has a stage of its own: right behind the start, on the raised block, so the ledges look straight at it. As high as one rift
    b.paint('-z', [22, 13, 57], [25, 16, 58], 'ceramic');

    // one great window from the pit floor to the ceiling, right ahead from the start, and a glazed roof over the pillar. The other walls are calm
    greatWindow(b, '+z', 14, [17, 45], [5, 35], { corner: 5 });
    for (const [x0, x1] of [[4, 32], [33, 45]]) b.paint('-y', [x0, 35, 17], [x1, 36, 36], 'void').paint('-y', [x0, 35, 39], [x1, 36, 55], 'void');

    // structural ribs: portal frames that carry the panes (never white: they take no rift; low enough to step over)
    for (const z of [25.5, 47.5]) b.box([2, 10, z - 0.25], [2.3, 36, z + 0.25], 'brass').box([2.3, 35.7, z - 0.25], [45.7, 36, z + 0.25], 'brass');
    for (const z of [31.5, 42.5]) b.box([45.7, 10, z - 0.25], [46, 36, z + 0.25], 'brass');
    for (const x of [15.5, 25.5, 35.5]) b.box([x - 0.25, 10, 14], [x + 0.25, 35.7, 14.3], 'brass');
    for (const x of [16.5, 26.5, 36.5]) b.box([x - 0.25, 10, 57.7], [x + 0.25, 35.7, 58], 'brass');
    // raised start: from up here the pillar, the balcony and the mouth fit into one view
    b.fill([19, 10, 50], [27, 13, 58], { top: 'brass', sides: 'graphite' }).stairs([15.4, 10, 51.5], 3, 3, '+x', 'graphite');
    // glow lines: the four compass axes run out from the pillar over floor, walls and ceiling. Slim, and never a whole tile: a lit tile reads as a surface for a rift
    const line = (min: Vec3, max: Vec3) => b.box(min, max, 'glow');
    line([6, 4, 37.4], [31, 4.04, 37.6]); line([34, 4, 37.4], [45.9, 4.04, 37.6]); line([32.4, 10, 46.3], [32.6, 10.04, 57.9]); line([32.4, 4, 14.3], [32.6, 4.04, 36]);
    line([45.9, 4, 37.4], [46, 35.9, 37.6]); line([2, 10, 37.4], [2.1, 35.9, 37.6]); line([2, 35.9, 37.4], [46, 36, 37.6]); line([32.4, 35.9, 14], [32.6, 36, 58]);
    line([32.4, 10, 57.9], [32.6, 35.9, 58]);
    // the goal mouth glows from inside, so it can be seen from everywhere
    line([8, 24, 13.85], [8.12, 30, 14]); line([13.88, 24, 13.85], [14, 30, 14]); line([8.12, 29.88, 13.85], [13.88, 30, 14]); for (const z of [5, 8, 11]) line([8, 25, z], [8.06, 29, z + 0.2]);
    // light at the foot of the pit and round the pillar
    line([45.9, 5, 15], [46, 5.15, 34]); line([24, 4.4, 39.2], [24.08, 4.55, 41]); line([24, 4.4, 44], [24.08, 4.55, 46]); line([40.92, 4.4, 39.2], [41, 4.55, 46]); line([24, 4.4, 45.92], [41, 4.55, 46]);
    for (const [x0, z0, x1, z1] of [[34, 37.4, 34.06, 37.6], [30.94, 37.4, 31, 37.6], [32.4, 39, 32.6, 39.06], [32.4, 35.94, 32.6, 36]]) line([x0, 5, z0], [x1, 9, z1]);
    // brass lip on every edge you could walk over
    b.paint('+y', [23, 10, 39], [24, 11, 46], 'brass').paint('+y', [41, 10, 39], [42, 11, 46], 'brass').paint('+y', [42, 10, 39], [46, 11, 40], 'brass').paint('+y', [23, 10, 46], [32, 11, 47], 'brass').paint('+y', [33, 10, 46], [42, 11, 47], 'brass').paint('+y', [5, 10, 39], [24, 11, 40], 'brass');
    // frames: goal mouth (proud of the wall, so it reads as a doorway from both sides) and the patch behind the start
    b.box([7.6, 23.6, 14], [14.4, 24, 14.3], 'brass').box([7.6, 30, 14], [14.4, 30.4, 14.3], 'brass').box([7.6, 24, 14], [8, 30, 14.3], 'brass').box([14, 24, 14], [14.4, 30, 14.3], 'brass');
    b.box([21.6, 13, 57.7], [22, 16.2, 58], 'brass').box([25, 13, 57.7], [25.4, 16.2, 58], 'brass').box([21.6, 15.8, 57.7], [25.4, 16.2, 58], 'brass').box([22, 13, 57.7], [25, 13.25, 58], 'brass'); // with a sill: framed all round it is a panel, not a door
    b.box([31, 9.8, 35.85], [34, 10, 36], 'brass').box([31, 9.8, 39], [34, 10, 39.15], 'brass').box([30.85, 9.8, 35.85], [31, 10, 39.15], 'brass').box([34, 9.8, 35.85], [34.15, 10, 39.15], 'brass');

    b.light({ kind: 'spot', pos: [32.5, 34, 37.5], dir: [0, -1, 0], angle: 9, color: '#ffffff', intensity: 2600 });
    b.light({ kind: 'spot', pos: [23.5, 24, 48], dir: [0, -0.7, 0.72], angle: 13, color: '#ffffff', intensity: 1500 });
    b.light({ kind: 'spot', pos: [41, 34, 24], dir: [0, -0.9, -0.42], angle: 24, color: '#ffe6bf', intensity: 420 });
    b.light({ kind: 'point', pos: [20, 28.5, 6], color: '#ffffff', intensity: 40, radius: 0.3 }).light({ kind: 'point', pos: [11, 28.5, 8], color: '#ffe6bf', intensity: 220, radius: 0.3 });
    // the slim lines give little light, so lamps in the pit help out
    for (const [x, z] of [[12, 24], [38, 24], [28, 42]]) b.light({ kind: 'point', pos: [x, 8, z], color: '#ffe6bf', intensity: 60, radius: 0.5 });

    b.add(
      { type: 'plumb', id: 'plW', box: { min: [2, 4, 14], max: [5, 36, 58] }, down: '-y' },
      { type: 'plumb', id: 'plS', box: { min: [2, 10, 55], max: [46, 36, 58] }, down: '-y' },
      { type: 'plumb', id: 'plB', box: { min: [40, 21, 14], max: [46, 26, 20] }, down: '-y' },
      { type: 'plumb', id: 'plX', box: { min: [17, 24, 2], max: [26, 30, 10] }, down: '-y' },
      { type: 'exit', id: 'exit', pos: [24, 24, 6], dir: '-x' },
      { type: 'trigger', id: 'say_east', box: { min: [36, 21, 14], max: [46, 24, 20] }, say: 'l13_mid' },
      { type: 'trigger', id: 'say_goal', box: { min: [8, 24, 2], max: [14, 30, 14] }, say: 'l13_mid2' },
      { type: 'sign', id: 'num', pos: [9, 14, 58], dir: '-z', icon: 'number', size: 3 },
      { type: 'sign', id: 's_grav', pos: [6, 14, 58], dir: '-z', icon: 'gravity', size: 1.4 },
      { type: 'sign', id: 's_exit', pos: [11, 31.4, 14], dir: '+z', icon: 'exit', size: 1.6 },
      { type: 'sign', id: 's_plumb', pos: [43, 27, 14], dir: '+z', icon: 'plumb', size: 1.4 },
      { type: 'prop', id: 'arc', model: 'protractor', pos: [22, 24, 14], dir: '+z' },
      { type: 'prop', id: 'bob', model: 'plumbbob', pos: [21, 36, 24] },
    );
  },
  *solution(b) {
    yield* b.walk([43.5, 10, 48.5], { run: true }); yield* b.walk([43.5, 10, 40.2]);
    yield* b.shoot('a', [32.6, 10, 37.5], 0.9); yield* b.shoot('b', [23.5, 14.4, 58], 0.9); yield* b.walk([43.5, 10, 48.5], { run: true });
    yield* b.walk([14, 10, 48.5], { run: true, timeout: 14 }); yield* b.walk([14, 10, 53]); yield* b.walk([23.5, 13, 53]);
    yield* b.enter('b'); yield* b.land();
    yield* b.walk([46, 23.5, 38]); yield* b.walk([46, 23.5, 19], { run: true }); yield* b.land();
    yield* b.walk([37.2, 21, 19.4]); yield* b.shoot('a', [32.5, 10, 37.5], 0.9);
    yield* b.walk([33.5, 4, 22], { run: true }); yield* b.land(); yield* b.walk([12, 4, 24], { run: true }); yield* b.walk([3.5, 4, 30], { run: true }); yield* b.walk([3.5, 10, 41], { run: true });
    yield* b.walk([14, 10, 53], { run: true }); yield* b.walk([23.5, 13, 53]); yield* b.enter('b'); yield* b.land();
    yield* b.walk([11, 18, 14]); yield* b.walk([11, 24.8, 14], { run: true }); yield* b.land();
    yield* b.walk([17.6, 27, 2], { run: true }); yield* b.land(); yield* b.exit();
  },
};
export default def;
