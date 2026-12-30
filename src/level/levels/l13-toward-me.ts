import type { LevelDef, Mat, Vec3 } from '../types';
import { ACT4 } from '../themes';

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
    // the second surface has a stage of its own: right behind the start, on the raised block, so the ledges look straight at it. It is exactly one rift wide, stands on the
    // floor without a sill, and its frame is a funnel: whoever walks in anywhere between the jambs slides to the middle and through
    b.box([22.75, 13, 57.9], [24.25, 15.5, 58], 'ceramic');

    // one great window from the pit floor to the ceiling, right ahead from the start, and a glazed roof over the pillar. The other walls are calm
    // The window is an iris: a ring of 20 brass plates round the sight with a hoop of light on its inner edge. No higher than the other frames, so one can step over it
    b.paint('+z', [17, 5, 14], [45, 35, 15], 'void'); // one pane, so that its bars stay regular; thin plates cut the corners off, their steps lie under the ring
    for (const x of [17, 44]) b.box([x, 5, 14], [x + 1, 35, 14.1], 'hull'); for (const y of [5, 33]) b.box([26, y, 14], [36, y + 2, 14.1], 'hull');
    for (const [u0, u1] of [[5, 7], [7, 9], [9, 10.5], [10.5, 12], [12, 13]]) for (const s of [-1, 1]) for (const v of [-1, 1]) {
      const h = Math.sqrt(169 - u0 * u0), y = [20 + v * h, 20 + v * 15].sort((p, q) => p - q), x = [31 + s * u0, 31 + s * u1].sort((p, q) => p - q); b.box([x[0], y[0], 14], [x[1], y[1], 14.1], 'hull');
    }
    for (let i = 0; i < 20; i++) {
      const t = (i + 0.5) * Math.PI / 10, hoop = (r: number, thick: number, depth: number, m: Mat) => b.panel([31 + r * Math.cos(t), 20 + r * Math.sin(t), 14 + depth / 2], 90, i * 18 + 189, depth, 2 * (r + thick / 2) * Math.tan(Math.PI / 20), m, thick);
      hoop(13.75, 1.7, 0.25, 'brass'); hoop(12.82, 0.12, 0.3, 'glow');
    }
    for (const [x0, x1] of [[4, 32], [33, 45]]) b.paint('-y', [x0, 35, 17], [x1, 36, 36], 'void').paint('-y', [x0, 35, 39], [x1, 36, 55], 'void');

    // structural ribs: portal frames that carry the panes (never white: they take no rift; low enough to step over)
    for (const z of [25.5, 47.5]) b.box([2, 10, z - 0.25], [2.3, 36, z + 0.25], 'brass').box([2.3, 35.7, z - 0.25], [45.7, 36, z + 0.25], 'brass');
    for (const z of [31.5, 42.5]) b.box([45.7, 10, z - 0.25], [46, 36, z + 0.25], 'brass');
    for (const x of [15.5]) b.box([x - 0.25, 10, 14], [x + 0.25, 35.7, 14.3], 'brass');
    for (const x of [16.5, 26.5, 36.5]) b.box([x - 0.25, 10, 57.7], [x + 0.25, 35.7, 58], 'brass');
    // raised start: from up here the pillar, the balcony and the mouth fit into one view
    b.fill([19, 10, 50], [27, 13, 58], { top: 'brass', sides: 'graphite' }).stairs([15.4, 10, 51.5], 6.5, 3, '+x', 'graphite'); // the steps reach the wall: a gap there was a trap
    // horizon marks on the dark walls: a line of light with a thin line right BELOW it, every three metres, so that at arm's length something still says which way is up. Every second one is lit; on the wall behind the curtain all of them are
    const mark = (axis: 'x' | 'z', at: number, side: 1 | -1, y: number, ...spans: [number, number][]) => { const lit = at === 2 || y % 6 === 0.5; for (const [u0, u1] of spans) for (const [h, w, m] of [[y, 0.05, lit ? 'glow' : 'brass'], [y - 0.24, 0.03, 'brass']] as const) { const p0 = Math.min(at, at + side * 0.03), p1 = Math.max(at, at + side * 0.03); if (axis === 'x') b.box([p0, h, u0], [p1, h + w, u1], m); else b.box([u0, h, p0], [u1, h + w, p1], m); } };
    for (const y of [12.5, 15.5, 18.5, 21.5, 24.5, 27.5, 30.5, 33.5]) {
      mark('x', 46, -1, y, [y === 21.5 ? 20.2 : 14.4, 57.9]);
      if (y > 13 && y < 22) mark('x', 2, 1, y, [14.4, 26.7], [33.3, 40.7], [47.3, 57.9]); else mark('x', 2, 1, y, [14.4, 57.9]);
      if (y > 18) mark('z', 58, -1, y, [2.1, 45.9]); else mark('z', 58, -1, y, [11, y < 15 ? 15.3 : 21], [y < 15 ? 27.1 : 26, 45.9]);
      if (y < 23) mark('z', 14, 1, y, [2.1, 16.6]);
    }
    mark('x', 46, -1, 7.5, [14.4, 38.9]); mark('x', 2, 1, 7.5, [14.4, 31]); mark('z', 39, -1, 7.5, [5, 23.9]);
    // glow lines: the four compass axes run out from the pillar over floor, walls and ceiling. Slim, and never a whole tile: a lit tile reads as a surface for a rift
    const line = (min: Vec3, max: Vec3) => b.box(min, max, 'glow');
    line([6, 4, 37.4], [31, 4.04, 37.6]); line([34, 4, 37.4], [45.9, 4.04, 37.6]); line([32.4, 10, 46.3], [32.6, 10.04, 57.9]); line([32.4, 4, 14.3], [32.6, 4.04, 36]);
    line([45.9, 4, 37.4], [46, 35.9, 37.6]); line([2, 10, 37.4], [2.1, 35.9, 37.6]); line([2, 35.9, 37.4], [46, 36, 37.6]); line([32.4, 35.9, 14], [32.6, 36, 58]);
    line([32.4, 10, 57.9], [32.6, 35.9, 58]);
    // the goal mouth glows from inside, so it can be seen from everywhere
    line([8, 24, 13.85], [8.12, 30, 14]); line([13.88, 24, 13.85], [14, 30, 14]); line([8.12, 29.88, 13.85], [13.88, 30, 14]); for (const z of [5, 8, 11]) line([8, 25, z], [8.06, 29, z + 0.2]);
    // the edge of the curtain along the left wall: a broad threshold of light on the ground and under the roof
    line([4.85, 10, 39], [5.05, 10.04, 57.9]); line([4.85, 4, 14.4], [5.05, 4.04, 39]); line([4.85, 35.8, 14.1], [5.05, 36, 57.9]);
    // light at the foot of the pit and round the pillar
    line([45.9, 5, 15], [46, 5.15, 34]); line([24, 4.4, 39.2], [24.08, 4.55, 41]); line([24, 4.4, 44], [24.08, 4.55, 46]); line([40.92, 4.4, 39.2], [41, 4.55, 46]); line([24, 4.4, 45.92], [41, 4.55, 46]);
    for (const [x0, z0, x1, z1] of [[34, 37.4, 34.06, 37.6], [30.94, 37.4, 31, 37.6], [32.4, 39, 32.6, 39.06], [32.4, 35.94, 32.6, 36]]) line([x0, 5, z0], [x1, 9, z1]);
    // brass lip on every edge you could walk over
    b.paint('+y', [23, 10, 39], [24, 11, 46], 'brass').paint('+y', [41, 10, 39], [42, 11, 46], 'brass').paint('+y', [42, 10, 39], [46, 11, 40], 'brass').paint('+y', [23, 10, 46], [32, 11, 47], 'brass').paint('+y', [33, 10, 46], [42, 11, 47], 'brass').paint('+y', [5, 10, 39], [24, 11, 40], 'brass');
    // frames: goal mouth (proud of the wall, so it reads as a doorway from both sides) and the patch behind the start
    b.box([7.6, 23.6, 14], [14.4, 24, 14.3], 'brass').box([7.6, 30, 14], [14.4, 30.4, 14.3], 'brass').box([7.6, 24, 14], [8, 30, 14.3], 'brass').box([14, 24, 14], [14.4, 30, 14.3], 'brass');
    // a frame round the patch, and two rails that lead in. The rails are narrowest 0.45 m in front of the wall, a little less than a rift, so that nobody gets caught
    // on the rift's edge. 30 degrees off the way in: flatter, and people stop on them instead of sliding (tested with straight walks at seven offsets). Waist-high, so that the ledges still see the patch
    b.box([22, 15.5, 57.6], [25, 15.9, 58], 'brass');
    for (const k of [-1, 1]) {
      const x = (u: number) => 23.5 + k * u, bar = (u0: number, u1: number, z0: number, z1: number, y0: number, y1: number, m: 'brass' | 'glow') => b.box([Math.min(x(u0), x(u1)), y0, z0], [Math.max(x(u0), x(u1)), y1, z1], m);
      bar(0.76, 1.5, 57.6, 58, 13, 15.9, 'brass');
      b.panel([x(1.16), 13.55, 56.615], k < 0 ? 120 : 240, 0, 2.164, 1.1, 'brass', 0.12);
      bar(1.7, 1.85, 55.65, 58, 13, 14.1, 'brass'); bar(1.72, 1.83, 55.60, 55.65, 13, 14.1, 'glow');
    }
    b.box([31, 9.8, 35.85], [34, 10, 36], 'brass').box([31, 9.8, 39], [34, 10, 39.15], 'brass').box([30.85, 9.8, 35.85], [31, 10, 39.15], 'brass').box([34, 9.8, 35.85], [34.15, 10, 39.15], 'brass');

    b.light({ kind: 'spot', pos: [32.5, 34, 37.5], dir: [0, -1, 0], angle: 9, color: '#ffffff', intensity: 2600 });
    b.light({ kind: 'spot', pos: [23.5, 24, 48], dir: [0, -0.7, 0.72], angle: 13, color: '#ffffff', intensity: 1500 });
    b.light({ kind: 'spot', pos: [41, 34, 24], dir: [0, -0.9, -0.42], angle: 24, color: '#ffe6bf', intensity: 420 });
    b.light({ kind: 'point', pos: [20, 28.5, 6], color: '#ffffff', intensity: 40, radius: 0.3 }).light({ kind: 'point', pos: [11, 28.5, 8], color: '#ffe6bf', intensity: 220, radius: 0.3 });
    // the slim lines give little light, so lamps in the pit help out
    for (const [x, z] of [[12, 24], [38, 24], [28, 42]]) b.light({ kind: 'point', pos: [x, 8, z], color: '#ffe6bf', intensity: 60, radius: 0.5 });

    b.add(
      // the curtain along the left wall undoes a fall toward it. In four sections: each has its own motes and a lit edge, so it is seen from the start and in flight
      ...[14, 25, 36, 47].map((z) => ({ type: 'plumb' as const, id: `plW${z}`, box: { min: [2, 4, z] as Vec3, max: [5, 36, z + 11] as Vec3 }, down: '-y' as const })),
      ...[30, 44].map((z) => ({ type: 'sign' as const, id: `s_w${z}`, pos: [2, 18, z] as Vec3, dir: '+x' as const, icon: 'plumb', size: 6 })),
      { type: 'plumb', id: 'plS', box: { min: [2, 10, 55], max: [46, 36, 58] }, down: '-y' },
      { type: 'plumb', id: 'plB', box: { min: [40, 21, 14], max: [46, 26, 20] }, down: '-y' },
      { type: 'plumb', id: 'plX', box: { min: [17, 24, 2], max: [26, 30, 10] }, down: '-y' },
      { type: 'exit', id: 'exit', pos: [24, 24, 6], dir: '-x' },
      { type: 'trigger', id: 'say_east', box: { min: [36, 21, 14], max: [46, 24, 20] }, say: 'l13_mid' },
      { type: 'trigger', id: 'say_goal', box: { min: [8, 24, 2], max: [14, 30, 14] }, say: 'l13_mid2' },
      { type: 'sign', id: 'num', pos: [9, 14, 58], dir: '-z', icon: 'number', size: 3 },
      { type: 'sign', id: 's_grav', pos: [5.6, 14, 58], dir: '-z', icon: 'plumb', size: 2.2 },
      { type: 'sign', id: 's_rift', pos: [23.5, 17.1, 58], dir: '-z', icon: 'rift', size: 1.8 },
      { type: 'sign', id: 's_exit', pos: [11, 31.4, 14], dir: '+z', icon: 'exit', size: 1.6 },
      { type: 'sign', id: 's_plumb', pos: [45.1, 28, 14], dir: '+z', icon: 'plumb', size: 1.4 },
      { type: 'prop', id: 'arc', model: 'protractor', pos: [22, 24, 14], dir: '+z' },
      { type: 'prop', id: 'bob', model: 'plumbbob', pos: [21, 36, 24] },
    );
  },
  *solution(b) {
    yield* b.walk([43.5, 10, 48.5], { run: true }); yield* b.walk([43.5, 10, 40.2]);
    yield* b.shoot('a', [32.6, 10, 37.5], 0.9); yield* b.shoot('b', [23.5, 14.3, 57.9], 0.9); yield* b.walk([43.5, 10, 48.5], { run: true });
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
