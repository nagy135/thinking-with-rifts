import type { LevelBuilder } from '../builder';
import type { LevelDef, Mat } from '../types';
import { ACT4 } from '../themes';
import { greatWindow } from '../window';

/** A flat of the fallen tower. Its floor is the wall at high x, so it is only upright for someone who falls along +x. */
function flat(b: LevelBuilder, x0: number, y0: number, north: boolean, kind: number) {
  const x1 = x0 + 6, y1 = y0 + 7, z0 = north ? 4 : 24, z1 = north ? 10 : 30, g = north ? 9.85 : 24;
  b.carve([x0, y0, z0], [x1, y1, z1], { '-x': 'brass', '+x': 'ceramic', floor: 'ceramic', ceil: 'ceramic', '+z': 'ceramic', '-z': 'ceramic' });
  b.paint('+x', [x0, y0 + 1, z0 + 2], [x0 + 1, y1 - 1, z0 + 4], 'glow');
  b.glass([x0, y0, g], [x1, y1, g + 0.15]);
  // furniture in the tower's own frame: h = height above its floor, a = along y, d = distance from the back wall
  const f = (h0: number, h1: number, a0: number, a1: number, d0: number, d1: number, m: Mat = 'graphite') => {
    const c0 = north ? z0 + d0 : z1 - d1, c1 = north ? z0 + d1 : z1 - d0; b.box([x1 - h1, y0 + a0, c0], [x1 - h0, y0 + a1, c1], m);
  };
  if (kind === 0) { // table, two chairs, pendant
    f(0.8, 0.92, 2, 5, 2, 3.6); f(0, 0.8, 2.3, 2.5, 2.7, 2.9, 'brass'); f(0, 0.8, 4.5, 4.7, 2.7, 2.9, 'brass');
    for (const [a, s] of [[1.2, 1], [5.3, -1]]) { f(0.4, 0.5, a, a + 0.5, 2.5, 3.1); f(0.5, 1.2, s > 0 ? a : a + 0.42, s > 0 ? a + 0.08 : a + 0.5, 2.5, 3.1); f(0, 0.4, a + 0.2, a + 0.3, 2.7, 2.9, 'brass'); }
    f(2.6, 2.9, 3.1, 3.9, 2.4, 3.2, 'brass'); f(2.9, 6, 3.48, 3.52, 2.78, 2.82, 'brass');
  } else if (kind === 1) { // shelves and an armchair
    f(0, 3.4, 0.6, 0.75, 0, 0.6, 'brass'); f(0, 3.4, 4.25, 4.4, 0, 0.6, 'brass');
    for (const h of [0.2, 1, 1.8, 2.6, 3.3]) f(h, h + 0.1, 0.7, 4.3, 0, 0.6); f(1.1, 1.6, 1, 2.6, 0.05, 0.4, 'brass'); f(1.9, 2.4, 2.2, 4, 0.05, 0.4); f(0.3, 0.8, 0.9, 1.9, 0.05, 0.4);
    f(0, 0.5, 4.8, 6, 2.6, 3.8); f(0.5, 1.2, 5.8, 6, 2.6, 3.8);
  } else { // bed and a door that nobody can use from here
    f(0.3, 0.6, 0.8, 3.8, 0.4, 2.2); f(0.6, 0.75, 0.8, 1.6, 0.6, 2, 'ceramic'); f(0, 1.3, 0.6, 0.8, 0.4, 2.2, 'brass');
    f(0, 2.6, 4.7, 4.85, 0, 0.15, 'brass'); f(0, 2.6, 6.05, 6.2, 0, 0.15, 'brass'); f(2.5, 2.65, 4.7, 6.2, 0, 0.15, 'brass'); f(0, 2.5, 4.85, 6.05, 0, 0.08); f(1.1, 1.2, 5.8, 5.95, 0.08, 0.25, 'brass');
  }
}

const def: LevelDef = {
  id: 'l16', index: 16, title: 'The Tower Is Lying Down', tagline: 'This facility has no tall shafts. I checked. I checked in one direction.',
  theme: ACT4, size: [70, 42, 82], riftGravity: true, spawn: { pos: [45.5, 16, 20], yaw: 178 }, par: { time: 60, rifts: 4 },
  hints: [
    'You need a longer drop. What is the longest distance in this building? Do not confuse it with the tallest.',
    'Two small white patches face each other from the ends of the hall. Link them and you never stop falling. The big framed square above the start faces the chasm: that is where you want to come out.',
    'Link the white floor at one end with the small patch above it and fall along the hall. At the far end, move the rift from the white floor to the small patch there and drop in: now you fall the whole length again. While you fall past the start, put the other rift on the big framed square opposite the chasm.',
  ],
  build(b) {
    b.defaults = { floor: 'graphite', ceil: 'graphite', walls: 'hull' };
    b.carve([2, 16, 10], [66, 38, 24]);
    b.carve([34, 4, 24], [54, 38, 78]);
    b.fill([34, 4, 62], [54, 18, 78], { top: 'graphite', sides: 'hull' });
    // the back wall stands over the lift, in the line of flight: whoever flies in with too much speed drops down in front of the lift's door, not behind it
    b.fill([34, 18, 76], [54, 38, 78], 'hull').carve([44, 18, 76], [48, 22, 78], { walls: 'graphite', floor: 'graphite', ceil: 'graphite' });
    // foot of the tower: a recess that leads up to the patch from one side only, so the loop never comes back upside down
    b.fill([62, 16, 10], [66, 38, 15]).fill([62, 16, 19], [66, 38, 24]).fill([62, 27, 15], [66, 38, 19]);
    b.paint('-x', [61, 16, 14], [62, 28, 15], 'brass').paint('-x', [61, 16, 19], [62, 28, 20], 'brass').paint('-x', [61, 27, 15], [62, 28, 19], 'brass');
    b.paint('+z', [62, 16, 15], [63, 27, 16], 'glow').paint('-z', [62, 16, 18], [63, 27, 19], 'glow').paint('+z', [63, 16, 15], [66, 27, 16], 'graphite').paint('-z', [63, 16, 18], [66, 27, 19], 'graphite');

    // storeys: a lit ring every 8 m, white flats between them, a skylight of nothing overhead
    for (let x = 10; x < 62; x += 8) {
      b.paint('-y', [x, 37, 10], [x + 1, 38, 24], 'glow').paint('+z', [x, 16, 10], [x + 1, 38, 11], 'glow');
      if (x < 33 || x > 54) b.paint('-z', [x, 16, 23], [x + 1, 38, 24], 'glow');
      b.paint('+y', [x, 16, 10], [x + 1, 17, 24], 'brass');
    }
    for (let x = 3; x < 60; x += 8) b.paint('-y', [x === 3 ? 2 : x, 37, 13], [Math.min(x + 7, 62), 38, 21], 'void');
    for (const [x, y, k] of [[11, 18, 0], [19, 18, 1], [27, 18, 2], [35, 18, 1], [51, 18, 2], ] as const) flat(b, x + 0, y, true, k);
    for (const [x, y, k] of [[3, 18, 1], [11, 18, 2], [19, 18, 0], ] as const) flat(b, x, y, false, k);

    // the lying tower is ribbed like a hull: every storey ring and every ring of the chasm has its upper corners cut by a strut with a blade of light. High above every line of flight
    const strut = (o: (u: number) => [number, number, number], yaw: number, leg: number) => { b.panel(o(leg / 2), yaw, -45, 0.9, leg * Math.SQRT2, 'brass', 0.4); b.panel(o(leg / 2 + 0.17), yaw, -45, 0.3, leg * Math.SQRT2 - 0.7, 'glow', 0.1); };
    for (let x = 10; x < 62; x += 8) { if (x !== 42) strut((u) => [x + 0.5, 38 - u, 10 + u], 0, 4); if (x < 33 || x > 54) strut((u) => [x + 0.5, 38 - u, 24 - u], 180, 4); }
    for (const z of [30.5, 35.5, 44.5, 53.5, 61.5]) { strut((u) => [34 + u, 38 - u, z], 90, 6); strut((u) => [54 - u, 38 - u, z], 270, 6); }

    // rifts: a white foyer, the two patches that face each other over 64 m, and the big square opposite the chasm
    b.paint('+y', [4, 16, 12], [10, 17, 22], 'ceramic').paint('+y', [11, 16, 12], [18, 17, 22], 'ceramic');
    b.paint('+x', [2, 24, 16], [3, 27, 18], 'ceramic');
    b.box([2, 23.8, 15.8], [2.05, 24, 18.2], 'brass').box([2, 27, 15.8], [2.05, 27.2, 18.2], 'brass').box([2, 24, 15.8], [2.05, 27, 16], 'brass').box([2, 24, 18], [2.05, 27, 18.2], 'brass');
    b.paint('-x', [65, 16, 15], [66, 27, 19], 'brass').paint('-x', [65, 17, 16], [66, 23, 18], 'graphite').paint('-x', [65, 24, 16], [66, 27, 18], 'ceramic');
    b.paint('+x', [2, 16, 10], [3, 38, 11], 'glow').paint('+x', [2, 16, 23], [3, 38, 24], 'glow').paint('+x', [2, 37, 11], [3, 38, 23], 'glow');
    b.paint('+z', [43, 27, 10], [50, 34, 11], 'brass').paint('+z', [44, 28, 10], [49, 33, 11], 'ceramic');
    // from the lip of the chasm a line runs back over the ledge and up the bare wall to the big square
    b.paint('+y', [46, 16, 10], [47, 17, 24], 'brass').paint('+z', [46, 16, 10], [47, 27, 11], 'brass');

    // the chasm: a cross-shaft with one glazed side, a glazed roof and a great window behind the lift
    greatWindow(b, '-x', 54, [28, 60], [6, 36], { ribs: [44], corner: 6 }); greatWindow(b, '-z', 76, [36, 52], [23, 36], { corner: 4 });
    for (const x of [43.8, 48]) b.box([x, 18, 75.9], [x + 0.2, 22.2, 76], 'glow');
    b.box([44, 22, 75.9], [48, 22.2, 76], 'glow'); for (const x of [44.6, 47.3]) b.box([x, 18, 63], [x + 0.1, 18.03, 75], 'glow'); // and a lane that leads up to it
    for (const [z0, z1] of [[27, 35], [36, 44], [45, 53], [54, 61]] as const) {
      b.paint('-y', [36, 37, z0], [52, 38, z1], 'void');
    }
    for (const z of [35, 44, 53]) b.paint('+x', [34, 4, z], [35, 38, z + 1], 'glow').paint('-y', [34, 37, z], [54, 38, z + 1], 'glow').paint('+y', [34, 4, z], [54, 5, z + 1], 'brass');
    b.paint('+y', [42, 4, 46], [46, 5, 50], 'graphite');
    b.paint('+y', [34, 16, 23], [54, 17, 24], 'brass').paint('+y', [34, 18, 62], [54, 19, 63], 'brass');
    for (const x of [34, 53]) b.paint('-z', [x, 4, 61], [x + 1, 18, 62], 'glow').paint('-z', [x, 18, 75], [x + 1, 38, 76], 'glow');
    b.paint('-z', [34, 16, 61], [54, 18, 62], 'glow').paint('-z', [34, 37, 75], [54, 38, 76], 'glow');
    for (const x0 of [34, 53]) b.paint(x0 === 34 ? '+x' : '-x', [x0, 18, 62], [x0 + 1, 19, 78], 'glow');
    // the gravity curtain hangs in a portal: jambs, lintel and sill, seen from the hall and from inside the shaft
    b.paint('-z', [33, 16, 23], [34, 38, 24], 'brass').paint('-z', [54, 16, 23], [55, 38, 24], 'brass').paint('-y', [33, 37, 22], [55, 38, 24], 'brass').paint('-y', [34, 37, 24], [54, 38, 26], 'brass');
    b.paint('+x', [34, 4, 24], [35, 38, 26], 'brass').paint('-x', [53, 4, 24], [54, 38, 26], 'brass').paint('+y', [34, 4, 24], [54, 5, 26], 'brass');
    for (const z of [24.02, 25.9]) b.box([34, 4, z], [34.06, 38, z + 0.08], 'glow').box([53.94, 4, z], [54, 38, z + 0.08], 'glow').box([34, 37.94, z], [54, 38, z + 0.08], 'glow');

    b.light({ kind: 'spot', pos: [44, 36, 70], dir: [0, -1, 0.1], angle: 40, color: '#ffffff', intensity: 700 });
    b.light({ kind: 'spot', pos: [45.5, 35, 20], dir: [0.1, -0.45, -0.9], angle: 26, color: '#ffffff', intensity: 480 });
    b.light({ kind: 'spot', pos: [11, 30, 17], dir: [-1, -0.5, 0], angle: 26, color: '#ffffff', intensity: 220 }).light({ kind: 'spot', pos: [54, 27, 17], dir: [1, -0.15, 0], angle: 22, color: '#ffffff', intensity: 300 });
    b.light({ kind: 'point', pos: [44, 8, 48], color: '#ffd9a0', intensity: 60 });

    b.add(
      { type: 'plumb', id: 'curtain', box: { min: [34, 4, 24], max: [54, 38, 26] }, down: '-y' },
      { type: 'plumb', id: 'plE', box: { min: [62, 16, 15], max: [66, 19, 19] }, down: '-y' },
      { type: 'plumb', id: 'plW', box: { min: [2, 16, 20], max: [5, 20, 24] }, down: '-y' },
      { type: 'plumb', id: 'plN', box: { min: [2, 16, 10], max: [5, 20, 13] }, down: '-y' },
      { type: 'pad', id: 'pad', pos: [44, 4, 48], dir: '+y', target: [44, 16, 17], apex: 4 },
      { type: 'exit', id: 'exit', pos: [46, 18, 77], dir: '-z' },
      { type: 'trigger', id: 'at_foot', box: { min: [64, 20, 15], max: [66, 27, 19] } },
      { type: 'trigger', id: 'say_loop', box: { min: [4, 22, 14], max: [12, 29, 20] }, when: 'at_foot', say: 'l16_mid' },
      { type: 'trigger', id: 'say_pit', box: { min: [34, 4, 40], max: [54, 6, 78] }, say: 'l16_pit' }, { type: 'trigger', id: 'short', box: { min: [34, 4, 28], max: [54, 6, 62] }, when: 'say_flight', toast: 'One length of the hall carries you this far. The ledge is further.' },
      { type: 'trigger', id: 'say_flight', box: { min: [34, 20, 40], max: [54, 38, 62] }, say: 'l16_mid2' },
      { type: 'sign', id: 'num', pos: [44, 11, 62], dir: '-z', icon: 'number', size: 7 },
      { type: 'sign', id: 's_fling', pos: [44.4, 23.6, 10], dir: '+z', icon: 'fling', size: 2.4 },
      { type: 'sign', id: 's_curt1', pos: [32.2, 19, 24], dir: '-z', icon: 'plumb', size: 2 }, { type: 'sign', id: 's_curt2', pos: [55.8, 19, 24], dir: '-z', icon: 'plumb', size: 2 },
      { type: 'sign', id: 's_foot', pos: [66, 21.5, 17], dir: '-x', icon: 'arrow_up', size: 1.4 },
      { type: 'sign', id: 's_plumb', pos: [62, 20, 13], dir: '-x', icon: 'plumb', size: 1.6 }, { type: 'sign', id: 's_plumbw', pos: [2, 21, 21.5], dir: '+x', icon: 'plumb', size: 1.6 },
      { type: 'sign', id: 's_pad', pos: [44, 4, 51.4], dir: '+y', icon: 'pad', size: 1.8 },
      { type: 'prop', id: 'bob1', model: 'plumbbob', pos: [50, 38, 44.5], dir: '-y' }, { type: 'prop', id: 'bob2', model: 'plumbbob', pos: [38, 38, 53.5], dir: '-y' },
      { type: 'prop', id: 'arc', model: 'protractor', pos: [31, 24, 24], dir: '-z' },
    );
  },
  *solution(b) {
    yield* b.walk([30, 16, 14]); yield* b.walk([9, 16, 14]); yield* b.walk([9, 16, 17]);
    yield* b.shoot('a', [13.5, 16, 17], 0.3); yield* b.shoot('b', [2, 25.5, 17], 0.3);
    yield* b.enter('a'); yield* b.land();
    yield* b.walk([66, 22, 17]); yield* b.shoot('a', [66, 25.5, 17], 0.3);
    yield* b.enter('a'); yield* b.look([46, 30.5, 10]);
    yield* b.until(() => b.p.pos.x > 12 && b.p.pos.x < 20, 'the top of the shaft');
    yield* b.shoot('b', [46, 30.5, 10], 1.4);
    yield* b.pass(); yield* b.land(); yield* b.exit();
  },
};
export default def;
