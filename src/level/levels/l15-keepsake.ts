import type { LevelBuilder } from '../builder';
import type { LevelDef, Mat, Vec3 } from '../types';
import { ACT4 } from '../themes';
import { greatWindow } from '../window';

/** The same sitting room twice: once on the floor of the west hall, once on the wall that has to become a floor in the east hall. */
function sittingRoom(b: LevelBuilder, at: (h: number, a: number, d: number) => Vec3) {
  const f = (h0: number, h1: number, a0: number, a1: number, d0: number, d1: number, m: Mat = 'graphite') => {
    const p = at(h0, a0, d0), q = at(h1, a1, d1), lo = p.map((v, i) => Math.min(v, q[i])) as Vec3, hi = p.map((v, i) => Math.max(v, q[i])) as Vec3; b.box(lo, hi, m);
  };
  f(0, 0.04, 0, 8, 0, 9, 'brass');                                                   // rug
  f(0.8, 0.92, 2.5, 5.5, 3, 6); for (const a of [2.8, 5]) for (const d of [3.3, 5.5]) f(0, 0.8, a, a + 0.2, d, d + 0.2, 'brass'); // table
  for (const [a, s] of [[1.4, 1], [6, -1]] as const) { f(0.4, 0.5, a, a + 0.6, 4.2, 4.8); f(0.5, 1.3, s > 0 ? a : a + 0.52, s > 0 ? a + 0.08 : a + 0.6, 4.2, 4.8); f(0, 0.4, a + 0.22, a + 0.38, 4.42, 4.58, 'brass'); }
  f(0, 3.2, 0.2, 0.35, 0.2, 0.9, 'brass'); f(0, 3.2, 3.85, 4, 0.2, 0.9, 'brass'); for (const h of [0.2, 1, 1.8, 2.6, 3.1]) f(h, h + 0.1, 0.3, 3.9, 0.2, 0.9); // shelves
  f(1.1, 1.6, 0.6, 2, 0.3, 0.8, 'brass'); f(1.9, 2.4, 1.8, 3.6, 0.3, 0.8);
  f(0, 0.1, 6.6, 7.4, 7.6, 8.4); f(0.1, 2.4, 6.95, 7.05, 7.95, 8.05, 'brass'); f(2.4, 3, 6.6, 7.4, 7.6, 8.4, 'glow');  // lamp
}

const def: LevelDef = {
  id: 'l15', index: 15, title: 'Keepsake', tagline: 'Rifts do not have feelings. They do, regrettably, have memories.',
  theme: ACT4, size: [96, 42, 46], riftGravity: true, spawn: { pos: [4.5, 16, 14.5], yaw: 257 }, par: { time: 100, rifts: 4 },
  hints: [
    'Put a rift on the same framed patch twice, once standing on the ground and once standing on a wall. Compare what it does to you.',
    'A rift on a wall gives you back the Down you had when you fired it. The exit is over the sitting room that hangs on the far wall. Which Down makes that wall a floor, and where can you stand to have it?',
    'Go in through the framed patch in the floor and out of the small one in the wall next to it. You land on the wall with the number. Stand on the barred window there, fire through it at the framed patch beyond. Cross the marked line where the motes fall to get your old Down back. Keep that rift, and walk into one of the big white walls.',
  ],
  build(b) {
    b.defaults = { floor: 'graphite', ceil: 'graphite', walls: 'hull' };
    b.carve([2, 10, 10], [42, 38, 40]);                                          // west hall
    b.carve([44, 10, 10], [82, 38, 40]);                                         // east hall
    b.carve([42, 22, 16], [44, 30, 24], { walls: 'graphite', floor: 'graphite', ceil: 'graphite' }); // the barred window: a dark reveal, so that the eye goes through it
    // single bars half a metre apart: enough to stand on, little enough to see and aim through
    for (let z = 16.5; z < 24; z += 0.5) b.grate([42.02, 22, z - 0.025], [42.1, 30, z + 0.025]);
    for (const y of [24, 26, 28]) b.grate([42.1, y - 0.025, 16], [42.15, y + 0.025, 24]);
    b.fill([2, 10, 10], [8, 16, 18]); b.stairs([15.2, 10, 10], 4, 6, '-x');      // balcony, first view
    b.carve([6, 4, 35], [14, 10, 39]); b.stairs([13.2, 4, 35], 4, 6, '-x');
    b.carve([14, 4, 35], [52, 8, 39], { floor: 'graphite', ceil: 'glow' });
    b.carve([52, 4, 35], [60, 10, 39]); b.stairs([52.8, 4, 35], 4, 6, '+x');
    b.carve([82, 26, 20], [92, 32, 26], { walls: 'brass', floor: 'brass', ceil: 'glow', '-x': 'graphite' }); // goal mouth
    b.carve([86, 26, 26], [92, 32, 36], { walls: 'hull', floor: 'graphite', ceil: 'graphite', '-x': 'graphite' });

    // whatever becomes a floor in the turned gravity is made like one
    b.paint('-x', [81, 10, 10], [82, 38, 40], 'graphite').paint('-x', [41, 10, 10], [42, 38, 40], 'graphite');
    b.paint('+x', [86, 31, 26], [87, 32, 36], 'glow').paint('-x', [91, 31, 26], [92, 32, 36], 'glow').paint('-y', [88, 31, 27], [90, 32, 35], 'glow').paint('-z', [86, 26, 35], [92, 32, 36], 'brass').paint('-x', [91, 26, 20], [92, 27, 26], 'glow').paint('-x', [91, 31, 20], [92, 32, 26], 'glow');

    // rifts: one patch in the floor, one in each wall. The white south walls stand behind the plumb curtains and are ordinary doors.
    // the one in the floor is a square of 2.7 m: a rift fits from every side, a second one next to it (2.8 m) does not
    // (laid flush into the floor: a raised frame is a ledge to stand on for whoever comes out of it sideways)
    b.carve([2, 9, 21], [8, 10, 26]); b.box([3.65, 9, 22.15], [6.35, 10, 24.85], 'ceramic');
    for (const [x0, z0, x1, z1] of [[2.5, 21, 7.5, 22.15], [2.5, 24.85, 7.5, 26], [2.5, 22.15, 3.65, 24.85], [6.35, 22.15, 7.5, 24.85]]) b.box([x0, 9, z0], [x1, 10, z1], 'brass');
    for (const x of [2, 7.5]) b.box([x, 9, 21], [x + 0.5, 10, 26], 'graphite');
    b.paint('+x', [2, 10, 28], [3, 14, 32], 'brass').paint('+x', [2, 10, 29], [3, 13, 31], 'ceramic');
    b.paint('+z', [51, 22, 10], [56, 27, 11], 'brass').paint('+z', [52, 23, 10], [55, 26, 11], 'ceramic').paint('+z', [52, 25, 10], [53, 26, 11], 'brass');
    // framed like every other patch here, and no taller than a wall in a room
    for (const [x0, x1] of [[4, 11], [20, 27], [54, 61]]) {
      b.paint('-z', [x0, 10, 39], [x1, 20, 40], 'brass').paint('-z', [x0 + 1, 10, 39], [x1 - 1, 19, 40], 'ceramic');
    }
    // between them the archive: stacks of keepsakes behind glass, up to the roof. Flush with the wall, nothing to stand on, and glass takes no rift
    for (const [x0, x1, top, seed] of [[12, 19, 34, 1], [28, 35, 34, 4], [36, 41, 27, 2], [46, 53, 27, 5], [62, 69, 34, 3]]) {
      b.carve([x0, 11, 40], [x1, top, 42], { walls: 'graphite', floor: 'graphite', ceil: 'graphite' }).glass([x0, 11, 40.02], [x1, top, 40.1]);
      for (let y = 11, i = seed; y < top - 1; y += 3.3, i++) {
        if (y > 11) b.box([x0, y - 0.12, 40.3], [x1, y, 42], 'brass');
        b.box([x0 + 0.15, y, 40.3], [x1 - 0.15, y + 0.07, 40.37], 'glow');
        const u = x0 + 0.7 + (i * 1.7) % 2, h = 0.8 + (i * 0.7) % 1.3, v = x1 - 1.9 - (i * 1.1) % 1.2; // two things somebody could not throw away
        b.box([u, y, 40.9], [u + 1.1, y + h, 41.7], i % 3 ? 'graphite' : 'brass').box([v, y, 40.8], [v + 0.5 + (i % 2) * 0.7, y + 2.3 - h, 41.6], i % 3 ? 'brass' : 'graphite');
      }
      for (const x of [x0 - 0.12, x1]) b.box([x, 11, 39.94], [x + 0.12, top, 40], 'brass');
    }
    // the edge of the plumb curtains, all the way round: a line on the floor, on both end walls and overhead, whichever of them is your floor
    for (const [x0, x1] of [[2, 42], [44, 82]]) {
      b.paint('+x', [x0, 10, 36], [x0 + 1, 38, 37], 'brass').paint('-x', [x1 - 1, 10, 36], [x1, 38, 37], 'brass').paint('-y', [x0, 37, 36], [x1, 38, 37], 'brass');
      b.box([x0, 10, 36.94], [x0 + 0.05, 38, 37.06], 'glow').box([x1 - 0.05, 10, 36.94], [x1, 38, 37.06], 'glow').box([x0, 37.95, 36.94], [x1, 38, 37.06], 'glow');
    }

    // the void on the north side and overhead, light in the ribs
    greatWindow(b, '+z', 10, [11, 41], [17, 36], { ribs: [26], corner: 4 }); b.paint('-y', [10, 37, 14], [41, 38, 34], 'void');
    greatWindow(b, '+z', 10, [58, 80], [12, 36], { corner: 4 }); b.paint('-y', [46, 37, 14], [80, 38, 34], 'void');
    b.paint('+z', [9, 16, 10], [10, 38, 11], 'glow'); for (const x of [9, 25, 41]) b.paint('-y', [x, 37, 10], [x + 1, 38, 40], 'glow');
    for (const x of [45, 61, 77]) b.paint('-y', [x, 37, 10], [x + 1, 38, 40], 'glow');
    b.paint('+z', [56, 10, 10], [57, 38, 11], 'glow');
    b.paint('+x', [2, 10, 33], [3, 38, 34], 'glow').paint('+x', [2, 10, 27], [3, 38, 28], 'glow');
    // partition: glow frame around the window, so it reads as a window from below; brass on the side where you stand on it and look through
    for (const [d, x] of [['-x', 41], ['+x', 44]] as const) {
      const m: Mat = d === '-x' ? 'brass' : 'glow';
      b.paint(d, [x, 21, 15], [x + 1, 22, 25], m).paint(d, [x, 30, 15], [x + 1, 31, 25], m).paint(d, [x, 22, 15], [x + 1, 30, 16], m).paint(d, [x, 22, 24], [x + 1, 30, 25], m);
    }
    b.paint('-x', [41, 10, 26], [42, 36, 27], 'brass').paint('-x', [41, 10, 33], [42, 36, 34], 'brass');
    // the east wall is laid out like a floor
    b.paint('-x', [81, 25, 19], [82, 26, 27], 'brass').paint('-x', [81, 32, 19], [82, 33, 27], 'brass').paint('-x', [81, 26, 19], [82, 32, 20], 'brass').paint('-x', [81, 26, 26], [82, 32, 27], 'brass');
    for (const z of [12, 34]) b.paint('-x', [81, 10, z], [82, 38, z + 1], 'glow');
    for (const [x0, x1] of [[2, 42], [44, 82]] as const) b.paint('+y', [x0, 10, 36], [x1, 11, 37], 'brass');

    sittingRoom(b, (h, a, d) => [20 + d, 10 + h, 25 - a]);
    sittingRoom(b, (h, a, d) => [82 - h, 12 + d, 26 - a]);

    b.light({ kind: 'spot', pos: [5, 28, 23.5], dir: [0, -1, 0], angle: 20, color: '#ffffff', intensity: 260 }).light({ kind: 'spot', pos: [12, 20, 30], dir: [-0.8, -0.6, 0], angle: 26, color: '#ffffff', intensity: 160 });
    b.light({ kind: 'spot', pos: [53.5, 32, 20], dir: [0, -0.6, -0.8], angle: 26, color: '#ffffff', intensity: 220 });
    b.light({ kind: 'spot', pos: [66, 25, 22], dir: [1, 0, 0], angle: 34, color: '#fff0dc', intensity: 1100 }).light({ kind: 'point', pos: [76, 17, 22], color: '#ffe2bd', intensity: 120 }).light({ kind: 'spot', pos: [24, 26, 21], dir: [0, -1, 0], angle: 34, color: '#fff0dc', intensity: 260 });

    b.add(
      { type: 'plumb', id: 'plS1', box: { min: [2, 10, 37], max: [42, 38, 40] }, down: '-y' }, { type: 'plumb', id: 'plS2', box: { min: [44, 10, 37], max: [82, 38, 40] }, down: '-y' },
      { type: 'plumb', id: 'plN', box: { min: [2, 16, 10], max: [8, 24, 13] }, down: '-y' },
      { type: 'plumb', id: 'plT', box: { min: [20, 4, 35], max: [46, 8, 39] }, down: '-y' },
      { type: 'plumb', id: 'plG', box: { min: [43, 22, 16], max: [44, 30, 24] }, down: '-y' },
      { type: 'plumb', id: 'plX', box: { min: [86, 26, 28], max: [92, 32, 36] }, down: '-y' },
      { type: 'exit', id: 'exit', pos: [89, 26, 34], dir: '-z' },
      { type: 'trigger', id: 'say_bars', box: { min: [39, 21, 15], max: [42, 31, 25] }, say: 'l15_mid' },
      { type: 'trigger', id: 'say_east', box: { min: [72, 14, 10], max: [82, 38, 34] }, when: 'say_bars', say: 'l15_mid2' },
      { type: 'sign', id: 'num', pos: [42, 16, 29.8], dir: '-x', icon: 'number', size: 5 },
      { type: 'sign', id: 'num2', pos: [82, 34.8, 23], dir: '-x', icon: 'exit', size: 2.6 },
      { type: 'sign', id: 's_exit', pos: [92, 29, 23], dir: '-x', icon: 'exit', size: 3 },
      { type: 'sign', id: 's_plumb', pos: [2, 14, 38.5], dir: '+x', icon: 'plumb', size: 2 }, { type: 'sign', id: 's_plumb2', pos: [82, 14, 38.5], dir: '-x', icon: 'plumb', size: 2 }, { type: 'sign', id: 's_plumb3', pos: [42, 14, 38.5], dir: '-x', icon: 'plumb', size: 2 }, { type: 'sign', id: 's_plumb5', pos: [42, 24, 38.5], dir: '-x', icon: 'plumb', size: 2 }, { type: 'sign', id: 's_plumb6', pos: [82, 26, 38.5], dir: '-x', icon: 'plumb', size: 2 },
      { type: 'sign', id: 's_plumb4', pos: [9.5, 20, 10], dir: '+z', icon: 'plumb', size: 2 },
      { type: 'sign', id: 's_k', pos: [50, 24.5, 10], dir: '+z', icon: 'gravity', size: 1.8 },
      { type: 'prop', id: 'bob1', model: 'plumbbob', pos: [25, 38, 30], dir: '-y' }, { type: 'prop', id: 'bob2', model: 'plumbbob', pos: [49, 38, 32], dir: '-y' },
    );
  },
  *solution(b) {
    yield* b.walk([5, 16, 17.2]); yield* b.shoot('a', [5, 10, 23.5], 0.4); yield* b.shoot('b', [2, 11.5, 30], 0.4);
    yield* b.walk([7.4, 16, 14]); yield* b.walk([7.4, 16, 12]); yield* b.walk([16.5, 10, 12]); yield* b.walk([14, 10, 23.5]); yield* b.enter('a'); yield* b.land();
    yield* b.walk([42, 20, 30]); yield* b.walk([42, 26, 20.5]); yield* b.shoot('b', [53.8, 24.3, 10], 0.8); yield* b.wait(1);
    yield* b.walk([42, 20, 30]); yield* b.walk([42, 16, 36.5]); yield* b.push(0, 0.6); yield* b.land();
    yield* b.walk([30, 10, 34]); yield* b.walk([28, 10, 33]); yield* b.shoot('a', [23.5, 11.5, 40], 0.8); yield* b.walk([23.5, 10, 34]); yield* b.enter('a'); yield* b.land();
    yield* b.walk([82, 29, 18.5]); yield* b.walk([82, 29, 22], { timeout: 3, tol: 0.5 }); yield* b.land(); yield* b.walk([92, 29, 30], { tol: 2 }); yield* b.land(); yield* b.exit();
  },
};
export default def;
