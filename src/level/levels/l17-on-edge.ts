import type { LevelDef } from '../types';
import { ACT4 } from '../themes';

// A promenade on the station's hull runs up the east wall and is broken by a crack that goes round the whole room. Six sides, six coats:
// ground = ribbed graphite, east = dark promenade with light lanes, west = calm, north = white, south = glazed gallery, top = white coffers and skylights.
const def: LevelDef = {
  id: 'l17', index: 17, title: 'On Edge', tagline: 'The bridge is perfectly level. You are the one with the problem.',
  theme: ACT4, size: [72, 46, 72], riftGravity: true, spawn: { pos: [9, 2, 50], yaw: -72 }, par: { time: 90, rifts: 2 },
  hints: [
    'The bridge is there. It is just not lying the way you are.',
    'If both shots are fired with the same down, the bridge stays as it was. Make the downs differ.',
    'Fire at the framed patch in the loft while standing on the wall, and press the switch up there: it opens the gate below. Then fire at the framed patch beyond the crack, where the road ends, while standing on the ground.',
  ],
  build(b) {
    b.carve([2, 2, 2], [50, 20, 60], { floor: 'graphite', ceil: 'hull', walls: 'hull' });
    b.carve([50, 2, 24], [62, 20, 34], { walls: 'hull', floor: 'graphite', ceil: 'hull' });
    b.carve([26, 22, 36], [50, 40, 60], { walls: 'hull', floor: 'graphite', ceil: 'hull' });
    b.carve([42, 20, 50], [50, 22, 58], { walls: 'brass' });
    // screen between the courts: solid base, glass above
    b.fill([2, 2, 20], [47, 9, 22], 'graphite').glass([2, 9, 20.8], [47, 20, 21.2]).fill([47, 2, 20], [50, 9, 22], 'graphite');
    b.carve([36, 2, 20], [40, 7, 22], { walls: 'brass', ceil: 'glow' });
    for (let x = 2; x <= 47; x += 9) b.box([x, 9, 20.7], [x + 0.25, 20, 21.3], 'brass');
    b.box([2, 9, 20.6], [47, 9.2, 21.4], 'brass');
    // goal
    b.carve([50, 13, 8], [64, 17, 12], { walls: 'ceramic', floor: 'ceramic', ceil: 'ceramic' });
    b.carve([53, 13, 12], [64, 20, 21], { walls: 'ceramic', floor: 'graphite', ceil: 'hull', '-x': 'graphite' }).paint('-y', [56, 19, 14], [58, 20, 20], 'glow').paint('+x', [53, 14, 13], [54, 19, 20], 'void');
    b.paint('-y', [50, 16, 8], [53, 17, 12], 'glow').paint('+y', [50, 13, 8], [53, 14, 12], 'glow').paint('+z', [50, 13, 8], [53, 17, 9], 'glow').paint('-z', [50, 13, 11], [53, 17, 12], 'glow');
    for (const [y0, y1, z0, z1] of [[12.6, 13, 7.6, 12.4], [17, 17.4, 7.6, 12.4], [13, 17, 7.6, 8], [13, 17, 12, 12.4]]) b.box([49.8, y0, z0], [50, y1, z1], 'brass');

    // the promenade
    const E = (y0: number, y1: number, z0: number, z1: number, m: 'graphite' | 'glow' | 'hull' | 'brass') => b.paint('-x', [49, y0, z0], [50, y1, z1], m);
    for (const [z0, z1] of [[2, 20], [34, 60]]) { E(2, 5, z0, z1, 'graphite'); E(17, 20, z0, z1, 'graphite'); b.box([49.85, 5, z0], [50, 5.25, z1], 'brass').box([49.85, 16.75, z0], [50, 17, z1], 'brass'); }
    for (const z of [35, 40, 45, 50, 55]) E(10, 11, z, z + 3, 'glow');
    for (const z of [3, 16, 21]) E(10, 11, z, z + 3, 'glow');
    for (const y of [23, 28, 33]) E(y, y + 3, 53, 55, 'glow');
    // the walkway is one great window, seen from the start and walked on later. Flush, with the lights of the lane on it
    b.paint('-x', [49, 6, 39], [50, 16, 59], 'void'); for (const z of [40, 45, 50, 55]) E(10, 11, z, z + 3, 'glow');
    for (const [y0, y1, z0, z1] of [[5.8, 6, 38.8, 59.2], [16, 16.2, 38.8, 59.2], [6, 16, 38.8, 39], [6, 16, 59, 59.2]]) b.box([49.94, y0, z0], [50, y1, z1], 'brass');
    // the crack: lit lips, nothing below, and it goes on round the room
    b.paint('-z', [50, 2, 33], [51, 20, 34], 'glow').paint('+z', [50, 2, 24], [51, 20, 25], 'glow').paint('-x', [61, 2, 24], [62, 20, 34], 'void');
    b.paint('+y', [2, 2, 24], [32, 3, 34], 'void');
    b.carve([2, 20, 25], [40, 33, 33], { walls: 'hull', ceil: 'void' });
    b.paint('-z', [2, 20, 32], [40, 21, 33], 'glow').paint('+z', [2, 20, 25], [40, 21, 26], 'glow');
    b.box([2, 2, 23.8], [32.2, 2.12, 24], 'brass').box([2, 2, 34], [32.2, 2.12, 34.2], 'brass').box([32, 2, 24], [32.2, 2.12, 34], 'brass');
    for (const z of [10, 19.5, 35, 43, 51]) b.box([2, 2, z], [2.35, 20, z + 0.35], 'brass');
    // height limit over the crack. It also keeps acrobats off the upper edge of a bridge that lies the wrong way
    b.box([43, 2, 27], [47.05, 20, 29], 'graphite').box([46.95, 2, 26.9], [47.1, 20, 27.2], 'brass').box([46.95, 2, 28.8], [47.1, 20, 29.1], 'brass');

    // white: north wall, coffers, loft. All of it far from any floor in any gravity
    b.paint('+z', [4, 8, 2], [44, 20, 3], 'ceramic');
    b.carve([6, 20, 4], [42, 26, 19], { walls: 'ceramic', ceil: 'ceramic' });
    for (let x = 9; x < 40; x += 8) b.paint('-y', [x, 25, 5], [x + 4, 26, 18], 'glow');
    b.carve([6, 20, 37], [22, 27, 57], { walls: 'ceramic', ceil: 'ceramic' });
    for (let z = 40; z < 56; z += 6) b.paint('-y', [7, 26, z], [21, 27, z + 3], 'glow');
    b.paint('-y', [24, 19, 35], [41, 20, 60], 'void');
    for (let z = 37; z < 59; z += 7) b.paint('-y', [25, 19, z], [40, 20, z + 2], 'glow');
    for (const [z0, z1] of [[5, 7], [12, 14], [36, 38], [43, 45]]) b.paint('-y', [42, 19, z0], [49, 20, z1], 'glow');
    b.paint('+x', [26, 24, 38], [27, 38, 58], 'ceramic');
    for (let z = 39; z < 59; z += 7) b.paint('-y', [28, 39, z], [47, 40, z + 3], 'glow');
    b.paint('-z', [38, 24, 59], [48, 38, 60], 'void');
    // south gallery behind glass
    b.carve([6, 4, 60], [44, 17, 68], { walls: 'graphite', floor: 'graphite', ceil: 'void', '-z': 'void' }).paint('+y', [6, 4, 66], [44, 5, 68], 'glow').glass([6, 4, 60], [44, 17, 60.2]);
    for (let x = 6; x <= 44; x += 9.4) b.box([x, 4, 59.9], [x + 0.25, 17, 60.3], 'brass');

    // S0: takes exactly one rift, lying along the road
    b.box([30.2, 31.2, 36], [32.8, 32.8, 36.1], 'ceramic');
    for (const [x0, y0, x1, y1] of [[29.9, 30.9, 33.1, 31.2], [29.9, 32.8, 33.1, 33.1], [29.9, 31.2, 30.2, 32.8], [32.8, 31.2, 33.1, 32.8]]) b.box([x0, y0, 36], [x1, y1, 36.25], 'brass');
    // K: an L. One rift, standing or lying
    b.paint('+z', [47, 9, 2], [50, 12, 3], 'ceramic').paint('+z', [47, 11, 2], [48, 12, 3], 'graphite');
    for (const [x0, y0, x1, y1] of [[47, 9, 50, 9.2], [48.5, 11.8, 50, 12], [47.2, 9.2, 47.5, 10.7], [47.2, 10.7, 48.5, 11], [48.2, 11, 48.5, 12]]) b.box([x0, y0, 2], [x1, y1, 2.2], 'brass');

    b.light({ kind: 'spot', pos: [38, 18, 14], dir: [0.98, -0.2, -0.3], angle: 26, color: '#fff2dc', intensity: 260 });
    b.light({ kind: 'spot', pos: [44, 17, 14], dir: [0.25, -0.45, -0.85], angle: 24, color: '#fff2dc', intensity: 160 });
    b.light({ kind: 'spot', pos: [40, 34, 46], dir: [-0.62, -0.16, -0.76], angle: 26, color: '#fff2dc', intensity: 160 });

    b.add(
      { type: 'bridge', id: 'br', pos: [31.5, 32, 60], dir: '-z', side: 'x' },
      { type: 'plumb', id: 'plTurn', box: { min: [40, 2, 50], max: [44, 6, 56] }, down: '+x' },
      { type: 'plumb', id: 'plBack', box: { min: [46, 2, 36], max: [50, 6, 40] }, down: '-y' },
      { type: 'plumb', id: 'plTrench', box: { min: [58, 2, 24], max: [62, 20, 34] }, down: '-y' },
      { type: 'plumb', id: 'plLoft', box: { min: [26, 38, 36], max: [50, 40, 60] }, down: '+x' },
      { type: 'plumb', id: 'plX', box: { min: [53, 13, 15], max: [64, 20, 21] }, down: '-y' },
      { type: 'pedestal', id: 'key', pos: [50, 29, 46], dir: '-x' },
      { type: 'door', id: 'court', box: { min: [36, 2, 20.7], max: [40, 7, 21.3] }, through: 'z', when: 'key' },
      { type: 'exit', id: 'exit', pos: [58.5, 13, 18.5], dir: '-z' },
      { type: 'trigger', id: 'say1', box: { min: [42, 21, 50], max: [50, 25, 58] }, say: 'l17_mid' },
      { type: 'trigger', id: 'say2', box: { min: [46, 9, 24], max: [49.2, 12, 27] }, say: 'l17_mid2' },
      { type: 'sign', id: 'num', pos: [9, 6.5, 22], dir: '+z', icon: 'number', size: 3 },
      { type: 'sign', id: 's_turn', pos: [42, 2.02, 48.6], dir: '+y', icon: 'gravity', size: 1.6 },
      { type: 'sign', id: 's_back', pos: [50, 4, 42], dir: '-x', icon: 'plumb', size: 1.4 },
      { type: 'sign', id: 's_door', pos: [34.4, 4.5, 22], dir: '+z', icon: 'bodkin', size: 1.4 },
      { type: 'sign', id: 's_key', pos: [50, 29, 48.4], dir: '-x', icon: 'bodkin', size: 1.4 },
      { type: 'sign', id: 's_lane', pos: [50, 14.2, 37], dir: '-x', icon: 'bridge', size: 2 },
      { type: 'sign', id: 's_exit', pos: [50, 15, 14], dir: '-x', icon: 'exit', size: 1.6 },
      // a promenade, with everything a promenade needs except a down
      { type: 'prop', id: 'l1', model: 'arch', pos: [50, 10.5, 35.5], dir: '-x' },
      { type: 'prop', id: 'b1', model: 'bench', pos: [50, 3.6, 46], dir: '-x' }, { type: 'prop', id: 'b2', model: 'bench', pos: [50, 18.6, 40], dir: '-x' },
      { type: 'prop', id: 'p1', model: 'planter', pos: [50, 18.6, 44], dir: '-x' }, { type: 'prop', id: 'p2', model: 'planter', pos: [50, 18.6, 18], dir: '-x' }, { type: 'prop', id: 'p3', model: 'plant', pos: [50, 3.4, 58], dir: '-x' },
      { type: 'prop', id: 'g1', model: 'arch', pos: [14, 4, 64.5] }, { type: 'prop', id: 'g2', model: 'stairs_fragment', pos: [25, 8, 65], yaw: 40 }, { type: 'prop', id: 'g3', model: 'protractor', pos: [34, 10, 68], dir: '-z' },
      { type: 'prop', id: 'bob', model: 'plumbbob', pos: [18, 33, 29], dir: '-y', scale: 1.6 },
      { type: 'prop', id: 'c1', model: 'bench', pos: [6, 2, 40], yaw: 90 },
    );
  },
  *solution(b) {
    // up the wall
    yield* b.walk([38, 2, 53]); yield* b.walk([42.5, 2, 53], { run: true }); yield* b.land();
    yield* b.walk([50, 27, 53]);
    yield* b.shoot('a', [31.5, 32, 36.1], 0.3);
    yield* b.walk([50, 29, 47.6]); yield* b.use('key');
    yield* b.walk([50, 27, 53]); yield* b.walk([50, 12, 53]); yield* b.walk([50, 9, 44]); yield* b.walk([50, 5.2, 38.5], { run: true }); yield* b.land();
    // the other shot, from the ground
    yield* b.walk([42, 2, 34]); yield* b.walk([38, 2, 24]); yield* b.walk([38, 2, 17]);
    yield* b.shoot('b', [49.2, 10.5, 2], 0.3);
    yield* b.walk([38, 2, 24]); yield* b.walk([39, 2, 53]); yield* b.walk([42.5, 2, 53], { run: true }); yield* b.land();
    yield* b.walk([50, 6.4, 46]); yield* b.jumpTo([49, 10.5, 44], 1.6);
    yield* b.walk([49, 10.5, 18.5]); yield* b.walk([50, 13, 16]); yield* b.walk([50, 15, 14]); yield* b.walk([50, 15, 10.5], { run: true }); yield* b.land();
    yield* b.walk([64, 15, 16], { run: true }); yield* b.land(); yield* b.exit();
  },
};
export default def;
