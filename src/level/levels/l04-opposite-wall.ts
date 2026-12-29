import type { LevelDef } from '../types';
import { ACT1 } from '../themes';
import { frame, gate } from '../parts';

// The hall is 60 m long when you arrive and 60 m high once you stand on its far wall, so everything along it is drawn for both readings:
// ribbon windows that become tower windows, and a street with kerbs, benches and lamp posts that grows out of the east wall.
const def: LevelDef = {
  id: 'l04', index: 4, title: 'The Opposite Wall', tagline: 'Please remain on the floor. There is only one.',
  theme: ACT1, size: [70, 48, 50], riftGravity: true, spawn: { pos: [5.8, 2, 31.5], yaw: -74, pitch: 13 }, par: { time: 45, rifts: 3 },
  hints: [
    'Notice where you land, not where you come out.',
    'Fall into a rift, and whatever faces the exit becomes your floor. The lift is above the ceiling, so you want to land up there.',
    'One rift on a white floor patch, the other on the tall white strip in its frame, on the wall next to where you started. Drop in. You land on the street with the lamp posts.',
  ],
  hintsLater: { when: 'say_street', hints: [
    'The street is a floor now. The lift is up a shaft in the ceiling, and nobody has asked the ceiling yet.',
    'You land on whatever faces the exit. What faces the ceiling?',
    'One rift on the white patch beside the street, the other on a white floor patch. Drop in, land on the ceiling, and walk to the bright shaft.',
  ] },
  build(b) {
    b.carve([2, 2, 11], [62, 28, 39]);
    // goal: a bright shaft in the ceiling, and the lift room at its top
    b.carve([41, 28, 21], [48, 42, 29], { walls: 'glow', ceil: 'brass' });
    b.paint('+x', [41, 28, 21], [42, 42, 29], 'graphite').paint('-x', [47, 28, 21], [48, 31, 29], 'glow').paint('-x', [47, 28, 23], [48, 31, 27], 'graphite'); // the side that is seen from the start: light, and the sign of the lift between
    b.carve([48, 31, 21], [62, 42, 29], { floor: 'brass', walls: 'graphite', ceil: 'graphite' });
    b.paint('-x', [61, 33, 22], [62, 41, 28], 'void'); frame(b, '-x', 62, [22, 28], [33, 41], { cut: 1.5 }); gate(b, '-x', 61, 25, 31, 1.75, 3.7, 2);
    b.paint('-y', [51, 41, 23], [60, 42, 27], 'glow').paint('+z', [50, 33, 21], [61, 38, 22], 'glow').paint('-z', [50, 33, 28], [61, 38, 29], 'glow');

    // a halo hangs under the shaft, low enough to be seen from the start and high enough for ceiling walkers to pass beneath
    for (const [x0, x1, z0, z1] of [[40, 40.5, 20, 30], [48.5, 49, 20, 30], [40.5, 48.5, 20, 20.5], [40.5, 48.5, 29.5, 30]]) b.box([x0, 25.3, z0], [x1, 25.6, z1], 'glow').box([x0, 25.6, z0], [x1, 25.75, z1], 'brass');
    for (const x of [40.2, 48.7]) for (const z of [20.2, 29.7]) b.box([x, 25.75, z], [x + 0.1, 28, z + 0.1], 'brass');

    // ceiling: dark, between light bands, so that the shaft is the one bright thing up there and nobody tries a rift on it
    b.paint('-y', [2, 27, 11], [62, 28, 39], 'graphite');
    for (const x of [9, 17, 25, 33, 57]) b.paint('-y', [x, 27, 13], [x + 2, 28, 37], 'glow');
    b.paint('-y', [40, 27, 20], [49, 28, 30], 'brass');

    // galleries behind glass. Long panes: ribbons now, tower windows later.
    // Beside the start's first look: one window as long as the hall. Opposite: two decks of dark rooms.
    b.carve([5, 5, 6], [59, 25, 11], { walls: 'graphite', floor: 'graphite', ceil: 'graphite', '+z': 'void' }).glass([5, 5, 10.75], [59, 25, 10.95]); frame(b, '+z', 11, [5, 59], [5, 25], { cut: 4, low: true, bar: 0.3, corner: 5 });
    for (const x of [18.5, 32, 45.5]) b.box([x - 0.25, 5, 10.6], [x + 0.25, 25, 11.15], 'graphite').box([x - 0.05, 6, 11.15], [x + 0.05, 24, 11.2], 'glow');
    for (const s of [1]) {
      const z0 = s ? 39 : 6, z1 = s ? 44 : 11, face = s ? '-z' : '+z', back = s ? 43 : 6, g0 = s ? 39 : 10.8;
      for (const [y0, y1] of [[5, 13], [16, 25]]) {
        b.carve([5, y0, z0], [59, y1, z1], { walls: 'graphite', floor: 'graphite', ceil: 'glow' });
        b.paint(face, [5, y0, back], [59, y1, back + 1], 'concrete');
        b.glass([5, y0, g0], [59, y1, g0 + 0.2]);
        for (let x = 5; x <= 59; x += 9) b.box([x - 0.15, y0, s ? 39 : 10.7], [x + 0.15, y1, s ? 39.3 : 11], 'brass');
        for (let x = 9.5; x < 59; x += 9) b.box([x - 0.12, y0, z0 + (s ? 0.4 : 1)], [x + 0.12, y1, z1 - (s ? 1 : 0.4)], 'graphite');
      }
      b.paint(face, [2, 13, s ? 38 : 11], [62, 14, s ? 39 : 12], 'brass').paint(face, [2, 15, s ? 38 : 11], [62, 16, s ? 39 : 12], 'brass');
    }

    // the three patches that matter
    b.paint('+y', [43, 2, 23], [46, 3, 26], 'ceramic').paint('+y', [43, 2, 23], [44, 3, 24], 'brass');
    b.paint('+x', [2, 6, 13], [3, 25, 17], 'ceramic');
    const kerb = (x0: number, z0: number, x1: number, z1: number, h: number) => {
      b.box([x0 - 0.3, 2, z0 - 0.3], [x1 + 0.3, 2.16, z0], 'brass').box([x0 - 0.3, 2, z1], [x1 + 0.3, 2.16, z1 + 0.3], 'brass').box([x0 - 0.3, 2, z0], [x0, 2.16, z1], 'brass').box([x1, 2, z0], [x1 + 0.3, 2.16, z1], 'brass');
      for (const x of [x0 - 0.3, x1]) for (const z of [z0 - 0.3, z1]) b.box([x, 2, z], [x + 0.3, 2 + h, z + 0.3], 'brass').box([x + 0.03, 2 + h, z + 0.03], [x + 0.27, 2.25 + h, z + 0.27], 'glow');
    };
    kerb(43, 23, 46, 26, 3.4); // posts, because a white patch 40 m away on the floor is a hairline
    // the small stage by the start: a drop through its floor patch ends on the wall behind you, 8 m away, and the plumb line puts you back
    // The grating keeps wall walkers off the strip; shots and looks pass
    b.grate([2, 2, 18.6], [8, 28, 18.75]);
    b.fill([12, 2, 21], [15, 11, 27], 'graphite').paint('-x', [11, 5, 22], [12, 9, 26], 'ceramic').paint('+y', [7, 2, 22], [10, 3, 26], 'ceramic'); kerb(7, 22, 10, 26, 0.5);
    for (const z of [21.7, 26]) b.box([11.85, 4.7, z], [12, 9.3, z + 0.3], 'brass'); for (const y of [4.7, 9]) b.box([11.85, y, 22], [12, y + 0.3, 26], 'brass');
    b.paint('-x', [61, 19, 31], [62, 23, 35], 'ceramic');

    // floor: brass lines lead from the spawn to the patch; light along the walls
    b.paint('+y', [2, 2, 11], [62, 3, 12], 'glow').paint('+y', [2, 2, 38], [62, 3, 39], 'glow');
    b.paint('+y', [16, 2, 24], [41, 3, 26], 'brass');
    b.paint('+y', [41, 2, 21], [48, 3, 22], 'brass').paint('+y', [41, 2, 27], [48, 3, 28], 'brass').paint('+y', [41, 2, 21], [42, 3, 28], 'brass').paint('+y', [47, 2, 21], [48, 3, 28], 'brass');

    // The street on the east wall. "Up" is -x here.
    const E = 62;
    b.paint('-x', [61, 3, 11], [62, 27, 39], 'concrete');
    b.paint('-x', [61, 19, 31], [62, 23, 35], 'ceramic');
    b.paint('-x', [61, 2, 22], [62, 28, 23], 'brass').paint('-x', [61, 2, 27], [62, 28, 28], 'brass');
    for (let y = 4; y < 27; y += 4) b.box([E - 0.04, y, 24.85], [E, y + 2, 25.15], 'glow'); // centre line
    b.box([E - 0.25, 2, 21.7], [E, 28, 22], 'brass').box([E - 0.25, 2, 28], [E, 28, 28.3], 'brass');
    const lamp = (y: number, z: number, s: number) => {
      b.box([E - 5.2, y - 0.1, z - 0.1], [E, y + 0.1, z + 0.1], 'graphite').box([E - 0.5, y - 0.3, z - 0.3], [E, y + 0.3, z + 0.3], 'brass');
      b.box([E - 5.4, y - 0.1, Math.min(z, z + s * 1.5) - 0.1], [E - 5.2, y + 0.1, Math.max(z, z + s * 1.5) + 0.1], 'graphite');
      b.box([E - 5.2, y - 0.25, z + s * 1.3 - 0.45], [E - 5, y + 0.25, z + s * 1.3 + 0.45], 'glow');
      b.light({ kind: 'spot', pos: [E - 4.9, y, z + s * 1.3], dir: [1, 0, 0], angle: 62, color: '#ffe9c4', intensity: 130 });
    };
    for (const z of [30.65, 35]) b.box([E - 0.12, 18.65, z], [E, 23.35, z + 0.35], 'brass'); for (const y of [18.65, 23]) b.box([E - 0.12, y, 31], [E, y + 0.35, 35], 'brass');
    for (const y of [6, 14, 24]) { lamp(y, 21, 1); lamp(y, 29, -1); }
    const bench = (y: number, z: number, s: number) => {
      b.box([E - 0.5, y, z - 0.25], [E - 0.42, y + 2, z + 0.25], 'brass').box([E - 0.95, y, z + s * 0.25 - 0.04], [E - 0.5, y + 2, z + s * 0.25 + 0.04], 'brass');
      for (const k of [0.2, 1.7]) b.box([E - 0.42, y + k, z - 0.2], [E, y + k + 0.1, z + 0.2], 'graphite');
    };
    bench(9, 20, -1); bench(17, 20, -1); // none on the side of the white patch: they stood in the line of fire
    // planters and a kiosk
    for (const [y, z] of [[11.6, 19.6], [19.6, 19.6]]) b.box([E - 0.6, y, z], [E, y + 1.6, z + 0.8], 'brass').box([E - 0.75, y + 0.1, z + 0.1], [E - 0.6, y + 1.5, z + 0.7], 'graphite');
    b.fill([59, 2, 11], [62, 6, 18], 'graphite'); b.paint('-x', [58, 3, 12], [59, 5, 17], 'glow');

    // brass frame round the west strip and the west light wall
    b.box([2, 5.5, 12.5], [2.2, 6, 17.5], 'brass').box([2, 25, 12.5], [2.2, 25.5, 17.5], 'brass').box([2, 6, 12.5], [2.2, 25, 13], 'brass').box([2, 6, 17], [2.2, 25, 17.5], 'brass');
    for (const z of [21, 25, 29, 33]) b.paint('+x', [2, 8, z], [3, 24, z + 1], 'glow');

    b.light({ kind: 'spot', pos: [44.5, 41, 25], dir: [0, -1, 0], angle: 13, color: '#ffffff', intensity: 2600 });
    b.light({ kind: 'spot', pos: [20, 26, 15], dir: [-1, -0.55, 0], angle: 30, color: '#f4f9ff', intensity: 260 });
    b.light({ kind: 'spot', pos: [48, 24, 33], dir: [1, -0.2, 0], angle: 20, color: '#f4f9ff', intensity: 200 });
    b.light({ kind: 'spot', pos: [57, 40, 25], dir: [0, -1, 0], angle: 45, color: '#ffffff', intensity: 160 });

    b.add(
      { type: 'plumb', id: 'plW', box: { min: [2, 2, 27.5], max: [5, 28, 39] }, down: '-y' },
      { type: 'plumb', id: 'plX', box: { min: [51, 31, 21], max: [62, 42, 29] }, down: '-y' },
      { type: 'exit', id: 'exit', pos: [59.8, 31, 25], dir: '-x' },
      { type: 'trigger', id: 'say_street', box: { min: [58, 2, 11], max: [62, 28, 39] }, say: 'l04_mid' },
      { type: 'trigger', id: 'say_ceiling', box: { min: [41, 39, 21], max: [51, 42, 29] }, say: 'l04_mid2' },
      { type: 'sign', id: 'num', pos: [2, 5, 35.5], dir: '+x', icon: 'number', size: 3 },
      { type: 'sign', id: 's_exit', pos: [44.5, 2.02, 20], dir: '+y', icon: 'exit', size: 1.6 },
      { type: 'sign', id: 's_lift', pos: [48, 29.5, 25], dir: '-x', icon: 'exit', size: 2.6 },
      { type: 'sign', id: 's_plumb', pos: [2, 6, 31], dir: '+x', icon: 'plumb', size: 1.6 },
      { type: 'sign', id: 's_grav', pos: [12, 3.5, 24], dir: '-x', icon: 'gravity', size: 1.8 },
      { type: 'prop', id: 'clock', model: 'clock', pos: [62, 10, 36.5], dir: '-x', scale: 2 },
      { type: 'prop', id: 'pl2', model: 'planter', pos: [14, 2, 36], yaw: 180 },
      { type: 'prop', id: 'bn2', model: 'bench', pos: [20, 2, 36], yaw: 180 },
    );
  },
  *solution(b) {
    yield* b.walk([38, 2, 24.5]);
    yield* b.shoot('a', [44.7, 2, 24.8], 1); yield* b.shoot('b', [2, 11, 15], 1);
    yield* b.enter('a'); yield* b.land();
    yield* b.walk([62, 7.6, 17], { run: true }); yield* b.walk([62, 7.6, 24], { run: true }); yield* b.walk([62, 19, 26]); yield* b.walk([62, 21, 29.6]);
    yield* b.shoot('b', [62, 21, 33], 1);
    yield* b.enter('b'); yield* b.land();
    yield* b.walk([51.5, 42, 25], { run: true }); yield* b.land(); yield* b.walk([56, 31, 25]); yield* b.exit();
  },
};
export default def;
