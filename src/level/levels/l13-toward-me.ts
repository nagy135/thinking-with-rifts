import type { LevelDef } from '../types';
import { ACT4 } from '../themes';

// A court whose walls are mostly windows into nothing. In its middle stands one white pillar, the compass needle of the room:
// walk into the south wall and you fall off the pillar toward wherever you stood when you fired at it.
const def: LevelDef = {
  id: 'l13', index: 13, title: 'Toward Me', tagline: 'It is not falling after you. It is falling toward where you were.',
  theme: ACT4, size: [50, 42, 62], riftGravity: true, spawn: { pos: [23, 13, 52.5], yaw: -6 }, par: { time: 60, rifts: 3 },
  hints: [
    'You fell past the pillar and landed where you had been standing. What did the rift remember?',
    'A rift on top of the pillar throws you toward the side it was fired from. To fall toward the doorway high in the wall, you have to fire from under that wall. First find a way up to the balcony there.',
    'From the start, take the ledge on the right, fire at the pillar, then fire at the framed white door in the wall behind the start and walk in: you fall to the wall above that ledge. Walk along it to the balcony. Fire at the pillar from there, go back and use the white door again.',
  ],
  build(b) {
    b.defaults = { floor: 'hull', ceil: 'hull', walls: 'hull' };
    b.carve([2, 10, 14], [46, 36, 58]);
    b.carve([2, 4, 14], [46, 10, 39]); // the ledges stop south of the pillar's middle, or a leap from their corners would be 'north' enough
    b.carve([24, 4, 34], [41, 10, 46]);
    b.fill([31, 4, 36], [34, 10, 39], { top: 'ceramic', sides: 'graphite' });
    b.paint('+y', [31, 10, 38], [32, 11, 39], 'brass');
    b.fill([36, 20, 14], [46, 21, 20], { top: 'brass', bottom: 'glow', sides: 'brass' });
    b.stairs([2, 4, 31.8], 3, 6, '+z', 'graphite');
    b.carve([16, 4, 41], [24, 10, 44]).stairs([23.8, 4, 41], 3, 6, '-x', 'graphite'); // second way out, from the foot of the pillar
    // goal mouth and exit room
    b.carve([8, 24, 2], [14, 30, 14], { floor: 'brass', walls: 'graphite', ceil: 'glow' });
    b.carve([14, 24, 2], [26, 30, 10], { floor: 'brass', walls: 'graphite', ceil: 'graphite' }).paint('-y', [15, 29, 5], [25, 30, 7], 'glow');
    b.paint('+z', [8, 24, 2], [14, 30, 3], 'brass').paint('+x', [8, 25, 5], [9, 29, 13], 'glow');
    b.paint('-z', [12, 10, 57], [15, 14, 58], 'ceramic');

    // windows: panes of nothing between hull ribs, so that each wall still reads as a floor with a grid on it
    const panes = (dir: '+x' | '-x' | '+z' | '-z' | '-y', at: number, us: number[], vs: number[]) => {
      for (let i = 0; i + 1 < us.length; i++) for (let j = 0; j + 1 < vs.length; j++) {
        const [u0, u1, v0, v1] = [us[i], us[i + 1] - 1, vs[j], vs[j + 1] - 1];
        if (dir[1] === 'x') b.paint(dir, [at, v0, u0], [at + 1, v1, u1], 'void');
        else if (dir[1] === 'z') b.paint(dir, [u0, v0, at], [u1, v1, at + 1], 'void');
        else b.paint(dir, [u0, at, v0], [u1, at + 1, v1], 'void');
      }
    };
    panes('+z', 14, [16, 26, 36, 46], [5, 13, 22, 31, 36]);
    panes('+x', 2, [15, 26, 37, 48, 58], [12, 20, 28, 36]);
    panes('-x', 45, [21, 32, 43, 54], [12, 20, 28, 36]);
    panes('-z', 57, [17, 27, 37, 46], [12, 20, 28, 36]);
    panes('-y', 35, [3, 14, 25, 36, 46], [15, 26, 37, 48, 58]);

    // structural ribs: portal frames that carry the panes (never white: they take no rift; low enough to step over)
    for (const z of [25.5, 47.5]) b.box([2, 10, z - 0.25], [2.3, 36, z + 0.25], 'brass').box([2.3, 35.7, z - 0.25], [45.7, 36, z + 0.25], 'brass');
    for (const z of [31.5, 42.5]) b.box([45.7, 10, z - 0.25], [46, 36, z + 0.25], 'brass');
    for (const x of [15.5, 25.5, 35.5]) b.box([x - 0.25, 10, 14], [x + 0.25, 35.7, 14.3], 'brass');
    for (const x of [16.5, 26.5, 36.5]) b.box([x - 0.25, 10, 57.7], [x + 0.25, 35.7, 58], 'brass');
    // raised start: from up here the pillar, the balcony and the mouth fit into one view
    b.fill([19, 10, 50], [27, 13, 58], { top: 'brass', sides: 'graphite' }).stairs([15.4, 10, 51.5], 3, 3, '+x', 'graphite'); b.paint('-z', [20, 10, 49], [26, 11, 50], 'glow');
    // glow lines: the four compass axes run out from the pillar over floor, walls and ceiling
    b.paint('+y', [6, 4, 37], [31, 5, 38], 'glow').paint('+y', [34, 4, 37], [46, 5, 38], 'glow').paint('+y', [32, 10, 46], [33, 11, 58], 'glow');
    b.paint('+y', [2, 4, 14], [46, 5, 15], 'glow').paint('+y', [32, 4, 15], [33, 5, 36], 'glow');
    b.paint('-x', [45, 4, 37], [46, 36, 38], 'glow').paint('+x', [2, 4, 37], [3, 36, 38], 'glow').paint('-y', [2, 35, 37], [46, 36, 38], 'glow').paint('-y', [32, 35, 14], [33, 36, 58], 'glow');
    b.paint('+z', [32, 4, 14], [33, 36, 15], 'glow').paint('-z', [32, 10, 57], [33, 36, 58], 'glow');
    // light at the foot of the pit and round the pillar
    for (const z of [18, 22, 26, 30]) b.paint('-x', [45, 5, z], [46, 9, z + 1], 'glow');
    b.paint('+x', [24, 4, 39], [25, 5, 45], 'glow').paint('-x', [40, 4, 39], [41, 5, 45], 'glow').paint('-z', [25, 4, 45], [40, 5, 46], 'glow');
    b.paint('+x', [34, 5, 37], [35, 9, 38], 'glow').paint('-x', [30, 5, 37], [31, 9, 38], 'glow').paint('+z', [32, 5, 39], [33, 9, 40], 'glow').paint('-z', [32, 5, 35], [33, 9, 36], 'glow');
    // brass lip on every edge you could walk over
    b.paint('+y', [23, 10, 39], [24, 11, 46], 'brass').paint('+y', [41, 10, 39], [42, 11, 46], 'brass').paint('+y', [42, 10, 39], [46, 11, 40], 'brass').paint('+y', [23, 10, 46], [32, 11, 47], 'brass').paint('+y', [33, 10, 46], [42, 11, 47], 'brass').paint('+y', [5, 10, 39], [24, 11, 40], 'brass');
    // frames: goal mouth (proud of the wall, so it reads as a doorway from both sides) and the south door
    b.box([7.6, 23.6, 14], [14.4, 24, 14.3], 'brass').box([7.6, 30, 14], [14.4, 30.4, 14.3], 'brass').box([7.6, 24, 14], [8, 30, 14.3], 'brass').box([14, 24, 14], [14.4, 30, 14.3], 'brass');
    b.box([11.7, 10, 57.8], [12, 14.3, 58], 'brass').box([15, 10, 57.8], [15.3, 14.3, 58], 'brass').box([11.7, 14, 57.8], [15.3, 14.3, 58], 'brass');
    b.box([31, 9.8, 35.85], [34, 10, 36], 'brass').box([31, 9.8, 39], [34, 10, 39.15], 'brass').box([30.85, 9.8, 35.85], [31, 10, 39.15], 'brass').box([34, 9.8, 35.85], [34.15, 10, 39.15], 'brass');

    b.light({ kind: 'spot', pos: [32.5, 34, 37.5], dir: [0, -1, 0], angle: 9, color: '#ffffff', intensity: 2600 });
    b.light({ kind: 'spot', pos: [13.5, 22, 48], dir: [0, -0.75, 0.66], angle: 18, color: '#eef2ff', intensity: 420 });
    b.light({ kind: 'spot', pos: [41, 34, 24], dir: [0, -0.9, -0.42], angle: 24, color: '#ffe6bf', intensity: 420 });
    b.light({ kind: 'point', pos: [20, 28.5, 6], color: '#ffffff', intensity: 40, radius: 0.3 });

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
    yield* b.shoot('a', [32.6, 10, 37.5], 0.9); yield* b.walk([43.5, 10, 48.5], { run: true });
    yield* b.walk([14, 10, 48.5], { run: true, timeout: 14 }); yield* b.shoot('b', [13.5, 11.5, 58], 0.9);
    yield* b.enter('b'); yield* b.land();
    yield* b.walk([46, 23.5, 38]); yield* b.walk([46, 23.5, 19], { run: true }); yield* b.land();
    yield* b.walk([37.2, 21, 19.4]); yield* b.shoot('a', [32.5, 10, 37.5], 0.9);
    yield* b.walk([33.5, 4, 22], { run: true }); yield* b.land(); yield* b.walk([12, 4, 24], { run: true }); yield* b.walk([3.5, 4, 30], { run: true }); yield* b.walk([3.5, 10, 41], { run: true });
    yield* b.walk([13.5, 10, 50], { run: true }); yield* b.enter('b'); yield* b.land();
    yield* b.walk([11, 18, 14]); yield* b.walk([11, 24.8, 14], { run: true }); yield* b.land();
    yield* b.walk([17.6, 27, 2], { run: true }); yield* b.land(); yield* b.exit();
  },
};
export default def;
