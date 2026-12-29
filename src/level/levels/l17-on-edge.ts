import type { LevelDef, Vec3 } from '../types';
import { ACT4 } from '../themes';
import { greatWindow } from '../window';

// A promenade on the station's hull runs up the east wall and is broken by a crack that goes round the whole room. Six sides, six coats:
// ground = ribbed graphite, east = promenade with a great window, west = lamps, north = window, south = glazed gallery, top = skylights.
// Only two things take a rift: the framed slot in the loft and the framed slot where the road ends. Each fits a rift only from the ground on which it stands upright.
const def: LevelDef = {
  id: 'l17', index: 17, title: 'On Edge', tagline: 'The bridge is perfectly level. You are the one with the problem.',
  theme: ACT4, size: [72, 46, 72], riftGravity: true, spawn: { pos: [9, 2, 50], yaw: -72 }, par: { time: 90, rifts: 2 },
  hints: [
    'There is a switch in the loft, up the wall with the great window. Press it, and then do look up. I hang from the ceiling, and even I forget to.',
    'The field on the ground beside the great window lays you down on that wall. Walk up the wall and through the opening into the loft. The switch there throws a bridge over your head, and it opens the gate below.',
    'Lie down on the wall, walk up into the loft and press the switch. Fire at the framed patch where the bridge ends. Go back down to the ground, through the gate, and fire at the framed patch beyond the crack. Then take the wall again: the bridge now lies across the crack.',
  ],
  hintsLater: { when: 'key', hints: [
    'The bridge is on. It hangs in the loft and ends at a framed patch. If it came out where the road ends, which way would it have to lie for you to walk on it?',
    'A rift remembers which way was down for you when you fired it, and it turns whatever comes through. Both framed patches are narrow: fire at each one from the ground on which it stands upright.',
    'In the loft, standing on the wall, fire at the framed patch where the bridge ends. Go back down the wall to the field in the corner, which puts you on the ground. Walk through the gate and fire at the framed patch beyond the crack, next to the sign with the weight. Then take the wall again and cross on the bridge.',
  ] },
  build(b) {
    b.carve([2, 2, 2], [50, 20, 60], { floor: 'graphite', ceil: 'hull', walls: 'hull' });
    b.carve([50, 2, 24], [62, 20, 34], { walls: 'hull', floor: 'graphite', ceil: 'hull' });
    b.carve([26, 22, 36], [50, 40, 60], { walls: 'hull', floor: 'graphite', ceil: 'hull' });
    b.carve([42, 20, 50], [50, 22, 58], { walls: 'brass' });
    // screen between the courts: solid base, glass above
    b.fill([2, 2, 20], [47, 9, 22], 'graphite').glass([2, 9, 20.8], [47, 20, 21.2]).fill([47, 2, 20], [50, 9, 22], 'graphite');
    b.carve([36, 2, 20], [40, 7, 22], { walls: 'brass', ceil: 'graphite' });
    for (let x = 2; x <= 47; x += 9) b.box([x, 9, 20.7], [x + 0.25, 20, 21.3], 'brass');
    b.box([2, 9, 20.6], [47, 9.2, 21.4], 'brass');
    // goal
    b.carve([50, 13, 8], [64, 17, 12], { walls: 'graphite', floor: 'brass', ceil: 'graphite' });
    b.carve([53, 13, 12], [64, 20, 21], { walls: 'graphite', floor: 'graphite', ceil: 'hull' }).paint('+x', [53, 14, 13], [54, 19, 20], 'void');
    // light is slim everywhere: a lit tile reads as a surface for a rift
    const line = (min: Vec3, max: Vec3) => b.box(min, max, 'glow');
    line([57, 19.92, 13], [57.2, 20, 20.5]); line([36, 6.92, 20.4], [40, 7, 20.6]);
    for (const x of [50.1, 51.5, 52.8]) { line([x, 13, 8], [x + 0.12, 17, 8.08]); line([x, 13, 11.92], [x + 0.12, 17, 12]); line([x, 16.92, 8.08], [x + 0.12, 17, 11.92]); }
    for (const [y0, y1, z0, z1] of [[12.6, 13, 7.6, 12.4], [17, 17.4, 7.6, 12.4], [13, 17, 7.6, 8], [13, 17, 12, 12.4]]) b.box([49.8, y0, z0], [50, y1, z1], 'brass');

    // the promenade
    const E = (y0: number, y1: number, z0: number, z1: number, m: 'graphite') => b.paint('-x', [49, y0, z0], [50, y1, z1], m);
    for (const [z0, z1] of [[2, 20], [34, 60]]) { E(2, 5, z0, z1, 'graphite'); E(17, 20, z0, z1, 'graphite'); b.box([49.85, 5, z0], [50, 5.25, z1], 'brass').box([49.85, 16.75, z0], [50, 17, z1], 'brass'); }
    for (const [z0, z1] of [[3, 9], [16, 24], [34, 38.7]]) for (const y of [9.1, 11.8]) line([49.94, y, z0], [50, y + 0.12, z1]); // the lane
    for (const z of [51.6, 56.4]) line([49.94, 16.3, z - 0.06], [50, 35, z + 0.06]); // and its branch up into the loft
    // the walkway is one great window, seen from the start and walked on later. Flush, and nothing on it
    b.paint('-x', [49, 6, 39], [50, 16, 59], 'void');
    for (const [y0, y1, z0, z1] of [[5.8, 6, 38.8, 59.2], [16, 16.2, 38.8, 59.2], [6, 16, 38.8, 39], [6, 16, 59, 59.2]]) b.box([49.94, y0, z0], [50, y1, z1], 'brass');
    // the crack: lit lips, nothing below, and it goes on round the room
    line([50, 2, 33.92], [50.2, 20, 34]); line([50, 2, 24], [50.2, 20, 24.08]); b.paint('-x', [61, 2, 24], [62, 20, 34], 'void');
    b.paint('+y', [2, 2, 24], [32, 3, 34], 'void');
    b.carve([2, 20, 25], [40, 33, 33], { walls: 'hull', ceil: 'void' });
    line([2, 20, 32.92], [40, 20.2, 33]); line([2, 20, 25], [40, 20.2, 25.08]);
    b.box([2, 2, 23.8], [32.2, 2.12, 24], 'brass').box([2, 2, 34], [32.2, 2.12, 34.2], 'brass').box([32, 2, 24], [32.2, 2.12, 34], 'brass');
    for (const z of [10, 19.5, 35, 43, 51]) b.box([2, 2, z], [2.35, 20, z + 0.35], 'brass');
    // height limit over the crack. It also keeps acrobats off the upper edge of a bridge that lies the wrong way
    b.box([43, 2, 27], [47.05, 20, 29], 'graphite').box([46.95, 2, 26.9], [47.1, 20, 27.2], 'brass').box([46.95, 2, 28.8], [47.1, 20, 29.1], 'brass');

    // the north window, dark coffers and the loft
    greatWindow(b, '+z', 2, [6, 42], [8, 19], { ribs: [18, 30], corner: 3 });
    b.carve([6, 20, 4], [42, 26, 19], { walls: 'hull', ceil: 'hull' });
    for (let x = 9; x < 40; x += 8) line([x + 1.9, 25.92, 5], [x + 2.1, 26, 18]);
    b.carve([6, 20, 37], [22, 27, 57], { walls: 'hull', ceil: 'hull' });
    for (let z = 40; z < 56; z += 6) line([7, 26.92, z + 1.4], [21, 27, z + 1.6]);
    b.paint('-y', [24, 19, 35], [41, 20, 60], 'void');
    for (let z = 37; z < 59; z += 7) line([24, 19.9, z + 0.9], [41, 20, z + 1.1]);
    for (const [z0, z1] of [[5, 7], [12, 14], [36, 38], [43, 45]]) line([42, 19.9, (z0 + z1) / 2 - 0.1], [49, 20, (z0 + z1) / 2 + 0.1]);
    greatWindow(b, '+x', 26, [38, 58], [24, 38], { ribs: [48], corner: 4 }); // overhead for whoever stands on the wall
    // the wall you walk towards in the loft, with the bridge in front of it: one line of light on each side of its sign
    for (const z of [38, 58]) line([42, 39.92, z - 0.1], [49.9, 40, z + 0.1]);
    line([49.94, 35, 36.3], [50, 35.08, 59.9]); line([49.94, 36.92, 36.3], [50, 37, 59.9]); // the bridge's path, drawn on the ground below it
    // south gallery behind glass
    b.carve([6, 4, 60], [44, 17, 68], { walls: 'graphite', floor: 'graphite', ceil: 'void', '-z': 'void' }).paint('+y', [6, 4, 66], [44, 5, 68], 'graphite').glass([6, 4, 60], [44, 17, 60.2]);
    for (let x = 6; x <= 44; x += 9.4) b.box([x, 4, 59.9], [x + 0.25, 17, 60.3], 'brass');

    // S0: takes exactly one rift, standing for whoever stands on the wall. Low enough to be in view from the loft's entrance, like the bridge that ends in it
    b.box([39.7, 35.2, 36], [42.3, 36.8, 36.1], 'ceramic');
    for (const [x0, y0, x1, y1] of [[39.3, 34.8, 42.7, 35.2], [39.3, 36.8, 42.7, 37.2], [39.3, 35.2, 39.7, 36.8], [42.3, 35.2, 42.7, 36.8]]) b.box([x0, y0, 36], [x1, y1, 36.25], 'brass');
    // K: the same slot, standing for whoever stands on the ground. A shot from the wall does not fit
    b.box([48.4, 9.2, 2], [50, 11.8, 2.1], 'ceramic');
    for (const [x0, y0, x1, y1] of [[48, 8.8, 50, 9.2], [48, 11.8, 50, 12.2], [48, 9.2, 48.4, 11.8]]) b.box([x0, y0, 2], [x1, y1, 2.25], 'brass');

    // lines on the ground: from the start to the field that turns you, and through the gate
    for (const z of [51.4, 54.6]) line([12, 2, z - 0.06], [39.8, 2.03, z + 0.06]);
    for (const x of [36.2, 39.8]) line([x - 0.06, 2, 22.2], [x + 0.06, 2.03, 49]);
    for (const [y, x1] of [[2.3, 35.8], [8.6, 47]] as const) line([2.4, y, 22], [x1, y + 0.12, 22.06]);
    line([2, 2.3, 34.2], [2.06, 2.42, 60]); line([2, 19.6, 34.2], [2.06, 19.72, 60]);
    // the machine in the crack hangs from two beams
    for (const x of [15.5, 20.5]) b.box([x - 0.2, 32.4, 25], [x + 0.2, 32.8, 33], 'brass').box([x - 0.12, 17, 28.88], [x + 0.12, 32.4, 29.12], 'brass');

    b.light({ kind: 'spot', pos: [38, 18, 14], dir: [0.98, -0.2, -0.3], angle: 26, color: '#fff2dc', intensity: 260 });
    b.light({ kind: 'spot', pos: [44, 17, 14], dir: [0.34, -0.45, -0.83], angle: 16, color: '#ffffff', intensity: 700 });
    b.light({ kind: 'spot', pos: [44, 30, 48], dir: [-0.22, 0.44, -0.87], angle: 16, color: '#ffffff', intensity: 600 });

    for (const z of [40, 47, 54]) b.light({ kind: 'spot', pos: [41.5, 36, z], dir: [1, 0, 0], angle: 32, color: '#6ff0cf', intensity: 90 }); // the bridge's glow on the ground
    for (const [x, z] of [[12, 44], [30, 44], [12, 12], [30, 12]]) b.light({ kind: 'point', pos: [x, 15, z], color: '#dfe8ff', intensity: 170, radius: 0.8 }); // cool, against the warm lamps

    b.add(
      // the switch throws it across the loft, right in front of whoever pressed it
      { type: 'bridge', id: 'br', pos: [41, 36, 60], dir: '-z', side: 'x', when: 'key' },
      { type: 'plumb', id: 'plTurn', box: { min: [40, 2, 50], max: [44, 6, 56] }, down: '+x' },
      { type: 'plumb', id: 'plBack', box: { min: [46, 2, 57], max: [50, 6, 60] }, down: '-y' },
      { type: 'plumb', id: 'plTrench', box: { min: [58, 2, 24], max: [62, 20, 34] }, down: '-y' },
      { type: 'plumb', id: 'plLoft', box: { min: [26, 38, 36], max: [50, 40, 60] }, down: '+x' },
      { type: 'plumb', id: 'plX', box: { min: [53, 13, 15], max: [64, 20, 21] }, down: '-y' },
      { type: 'pedestal', id: 'key', pos: [50, 26, 54], dir: '-x' },
      { type: 'door', id: 'court', box: { min: [36, 2, 20.7], max: [40, 7, 21.3] }, through: 'z', when: 'key' },
      { type: 'exit', id: 'exit', pos: [58.5, 13, 18.5], dir: '-z' },
      { type: 'trigger', id: 'say1', box: { min: [42, 21, 50], max: [50, 25, 58] }, say: 'l17_mid' },
      { type: 'trigger', id: 'say2', box: { min: [46, 9, 24], max: [49.2, 12, 27] }, say: 'l17_mid2' },
      { type: 'sign', id: 'num', pos: [9, 6.5, 22], dir: '+z', icon: 'number', size: 3 },
      { type: 'sign', id: 's_turn', pos: [42, 2.02, 48.6], dir: '+y', icon: 'gravity', size: 1.6 },
      { type: 'sign', id: 's_back', pos: [48, 7.2, 60], dir: '-z', icon: 'plumb', size: 1.4 },
      { type: 'sign', id: 's_door', pos: [34.4, 4.5, 22], dir: '+z', icon: 'bodkin', size: 1.4 },
      { type: 'sign', id: 's_key', pos: [45.4, 40, 48], dir: '-y', icon: 'bridge', size: 2.6 },
      { type: 'sign', id: 's_down', pos: [46.4, 11, 2], dir: '+z', icon: 'plumb', size: 2 }, { type: 'sign', id: 's_down2', pos: [46.4, 9.2, 2], dir: '+z', icon: 'arrow_down', size: 1.1 },
      { type: 'sign', id: 's_lane', pos: [50, 14.2, 37], dir: '-x', icon: 'bridge', size: 2 },
      { type: 'sign', id: 's_exit', pos: [50, 15, 14], dir: '-x', icon: 'exit', size: 1.6 },
      // a promenade, with everything a promenade needs except a down
      { type: 'prop', id: 'l1', model: 'arch', pos: [50, 10.5, 35.5], dir: '-x' },
      { type: 'prop', id: 'b1', model: 'bench', pos: [50, 3.6, 46], dir: '-x' }, { type: 'prop', id: 'b2', model: 'bench', pos: [50, 18.6, 40], dir: '-x' },
      { type: 'prop', id: 'p1', model: 'planter', pos: [50, 18.6, 44], dir: '-x' }, { type: 'prop', id: 'p2', model: 'planter', pos: [50, 18.6, 18], dir: '-x' }, { type: 'prop', id: 'p3', model: 'plant', pos: [50, 3.4, 48.5], dir: '-x' },
      { type: 'prop', id: 'g1', model: 'arch', pos: [14, 4, 64.5] }, { type: 'prop', id: 'g2', model: 'stairs_fragment', pos: [25, 8, 65], yaw: 40 }, { type: 'prop', id: 'g3', model: 'protractor', pos: [34, 10, 68], dir: '-z' },
      { type: 'prop', id: 'drive', model: 'ringdrive', pos: [18, 8.5, 29], yaw: 90, scale: 1.8 },
      ...[40, 47, 54].map((z) => ({ type: 'prop' as const, id: `lb${z}`, model: 'lightbar', pos: [2, 10, z] as Vec3, dir: '+x' as const, scale: 2 })), ...[16, 25].map((x) => ({ type: 'prop' as const, id: `ls${x}`, model: 'lightbar', pos: [x, 5.6, 22] as Vec3, dir: '+z' as const, scale: 1.4 })),
      { type: 'prop', id: 'c1', model: 'bench', pos: [6, 2, 40], yaw: 90 },
    );
  },
  *solution(b) {
    // up the wall
    yield* b.walk([38, 2, 53]); yield* b.walk([42.5, 2, 53], { run: true }); yield* b.land();
    yield* b.walk([50, 22.5, 54]); yield* b.walk([50, 24.4, 54]); yield* b.use('key'); yield* b.look([43, 36, 49]); yield* b.wait(1.4); // watch it cross
    yield* b.shoot('a', [41, 36, 36.1], 0.3);
    yield* b.walk([50, 12, 54]); yield* b.walk([50, 9, 56]); yield* b.walk([50, 5.2, 58.5], { run: true }); yield* b.land();
    // the other shot, from the ground
    yield* b.walk([46, 2, 46]); yield* b.walk([42, 2, 34]); yield* b.walk([38, 2, 24]); yield* b.walk([38, 2, 17]);
    yield* b.shoot('b', [49.2, 10.5, 2], 0.3);
    yield* b.walk([38, 2, 24]); yield* b.walk([39, 2, 53]); yield* b.walk([42.5, 2, 53], { run: true }); yield* b.land();
    yield* b.walk([50, 6.4, 46]); yield* b.jumpTo([49, 10.5, 44], 1.6);
    yield* b.walk([49, 10.5, 18.5]); yield* b.walk([50, 13, 16]); yield* b.walk([50, 15, 14]); yield* b.walk([50, 15, 10.5], { run: true }); yield* b.land();
    yield* b.walk([64, 15, 16], { run: true }); yield* b.land(); yield* b.exit();
  },
};
export default def;
