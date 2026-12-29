import type { LevelBuilder } from '../builder';
import type { LevelDef, Mat, Vec3 } from '../types';
import { ACT1 } from '../themes';
import { frame } from '../parts';

// The cube flies from pad to pad along z = 27, 44 m each way, 10 m high. The hoops mark its path.
const PATH = 27, V = 19.7;
const arc = (x: number) => { const t = (x - 17) / V; return Math.round((12.4 + 17.9 * t - 8 * t * t) * 100) / 100; };
/** a hoop of tilted slabs around an axis along x */
function hoop(b: LevelBuilder, x: number, y: number, z: number, r: number, n: number, deep: number, thick: number, mat: Mat) {
  const f = (v: number) => Math.round(v * 100) / 100, seg = f(2 * r * Math.tan(Math.PI / n) + 0.01); // rounded: node and browsers disagree in the last digit, the lightmap hash would too
  for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 360 - 90, south = a <= 90, t = a * Math.PI / 180; b.panel([x, f(y + r * Math.sin(t)), f(z + r * Math.cos(t))], south ? 0 : 180, south ? a : 180 - a, deep, seg, mat, thick); }
}

/** a tilted white plate in a frame, the same on both sides of the hall: this is what throws. s = +1 throws along +x */
function thrower(b: LevelBuilder, [x, y, z]: Vec3, s: 1 | -1) {
  const yaw = s * 90, c = Math.SQRT1_2, f = (v: number) => Math.round(v * 1000) / 1000;
  b.panel([x, y, z], yaw, 45, 2, 3, 'ceramic', 2.2);
  const at = (up: number, side: number): Vec3 => [f(x + s * c * (0.1 - up)), f(y + c * (0.1 + up)), f(z + side)]; // 0.1 proud of the plate
  for (const k of [-1, 1]) b.panel(at(0, k * 1.2), yaw, 45, 0.4, 3.8, 'brass', 0.9).panel(at(k * 1.7, 0), yaw, 45, 2, 0.4, 'brass', 0.9);
}

const def: LevelDef = {
  id: 'l03', index: 3, title: 'The Juggler', tagline: 'It has been in the air for eleven years. We are all very proud.',
  theme: ACT1, size: [70, 39, 48], spawn: { pos: [7.5, 12, 19], yaw: 262 }, par: { time: 60, rifts: 4 },
  hints: [
    'The cube already has all the speed it needs. It only lacks direction.',
    'You do not have to stop it. The tablet is white, and white takes a rift. Give the cube somewhere else to come out.',
    'One rift on the raised tablet, the other on the tilted plate in the frame on your own deck. The next time the cube meets the tablet, it lands in the tray.',
  ],
  hintsLater: { when: 'tray', hints: [
    'The lift is open, and it does not face you. The cube left a place free in the act.',
    'The pad throws you exactly where it threw the cube: into the tablet. The cube\'s plate would only bring you to the cube. There is a second plate in such a frame, across the hall, and it faces the lift.',
    'Put one rift on the framed plate across the hall. Raise the tablet, put the other rift on it, and step onto the pad before it sinks.',
  ] },
  build(b) {
    // the hall, a tall entrance bay behind the deck, and the visitors' gallery
    b.carve([11, 3, 3], [65, 33, 33], { floor: 'concrete', walls: 'ceramic', ceil: 'graphite' });
    b.carve([3, 12, 11], [11, 26, 27], { floor: 'tile', walls: 'ceramic', ceil: 'ceramic' });
    b.carve([31, 13, 33], [57, 22, 44], { floor: 'graphite', walls: 'graphite', ceil: 'graphite' });
    b.fill([11, 3, 3], [21, 12, 33], { top: 'graphite', sides: 'ceramic' });                       // the deck
    b.paint('+y', [11, 12, 11], [16, 13, 25], 'tile');
    // one window as large as the end of the hall, and a glazed roof. The long sides are dark, with a seam of light on every pier
    b.paint('+z', [23, 11, 3], [65, 33, 4], 'graphite').paint('-z', [21, 11, 32], [65, 33, 33], 'graphite').paint('-x', [64, 11, 4], [65, 32, 32], 'void'); frame(b, '-x', 65, [4, 32], [11, 32], { cut: 5, low: true, bar: 0.3, deep: 0.5 });
    b.paint('-y', [23, 32, 9], [64, 33, 27], 'void');
    for (const x of [22, 30, 38, 46, 54, 62]) { b.box([x, 5, 3], [x + 1, 33, 3.9], 'graphite').box([x + 0.42, 13, 3.9], [x + 0.58, 30, 3.95], 'glow').box([x, 32.3, 3.9], [x + 1, 33, 33], 'graphite'); if (x < 31 || x > 57) b.box([x, 5, 32.1], [x + 1, 33, 33], 'graphite').box([x + 0.42, 13, 32.05], [x + 0.58, 30, 32.1], 'glow'); }
    b.box([21, 12.8, 3], [65, 13, 3.3], 'brass').box([21, 12.8, 32.7], [65, 13, 33], 'brass').box([23, 32, 8.8], [64, 32.35, 9], 'brass').box([23, 32, 27], [64, 32.35, 27.2], 'brass');
    // light
    for (const z of [6, 14, 25]) b.paint('-y', [12, 32, z], [20, 33, z + 3], 'glow');
    b.paint('-y', [5, 25, 13], [9, 26, 25], 'glow').paint('+x', [3, 13, 11], [4, 25, 12], 'glow').paint('+x', [3, 13, 26], [4, 25, 27], 'glow');
    b.paint('-y', [33, 21, 36], [55, 22, 38], 'glow').paint('-y', [33, 21, 40], [55, 22, 42], 'glow');
    b.paint('+z', [24, 6, 3], [64, 7, 4], 'glow').paint('-z', [24, 6, 32], [64, 7, 33], 'glow').paint('-x', [64, 6, 4], [65, 7, 32], 'glow');
    // gallery front
    b.glass([31, 13, 32.8], [57, 22, 33]);
    for (const x of [31, 37.4, 43.8, 50.2, 56.7]) b.box([x, 13, 32.7], [x + 0.3, 22, 33.05], 'brass');
    b.box([31, 21.8, 32.7], [57, 22.1, 33.05], 'brass');

    // pads: pillar and cradle. The cradle lets you on only along the line of flight.
    b.fill([59, 3, 25], [63, 12, 29], { top: 'brass', sides: 'ceramic' });
    for (const [z0, z1] of [[25.2, 26.2], [27.8, 28.8]]) b.box([15.4, 12, z0], [18.4, 12.9, z1], 'brass');
    // plate for the cube, plate on the far pillar
    b.fill([11, 12, 6], [13, 13, 10], 'brass'); thrower(b, [14, 14, 8], 1);
    b.fill([58, 3, 14], [64, 13, 20], { top: 'graphite', sides: 'graphite' }).fill([62, 13, 13], [64, 20, 21], 'graphite'); thrower(b, [59, 14, 17], -1); // a dark board behind it, or it drowns in the daylight
    for (const z of [13, 20.75]) b.box([61.9, 13, z], [62, 20, z + 0.25], 'brass'); b.box([61.9, 19.75, 13.25], [62, 20, 20.75], 'brass');
    // tray
    b.fill([35, 3, 6], [39, 12, 10], 'graphite').fill([39, 3, 6], [41, 11, 10], 'graphite').fill([41, 3, 6], [42, 12, 10], 'brass').grate([41.4, 12, 6], [41.6, 17, 10]); // the end is a net: whoever lands here sees the plate across the hall, and a shot at it passes
    for (const z of [6, 9.8]) b.box([41.3, 12, z], [41.7, 17.2, z + 0.2], 'brass'); b.box([41.3, 17, 6.2], [41.7, 17.2, 9.8], 'brass').box([35, 17, 9.6], [41.3, 17.15, 9.9], 'brass').box([37.4, 17, 6.1], [41.3, 17.15, 6.4], 'brass').box([35, 12.4, 9.55], [35.15, 17, 9.95], 'brass').box([37.4, 13.2, 6.05], [37.55, 17, 6.45], 'brass');
    b.box([37.4, 12, 6], [41, 12.4, 6.7], 'brass').box([35, 12, 6], [37.4, 12.5, 6.4], 'brass').box([35, 12, 9.3], [41, 12.4, 10], 'brass').box([39, 11, 6], [41, 12, 6.7], 'brass').box([39, 11, 9.3], [41, 12, 10], 'brass');
    b.glass([35, 12.4, 9.6], [41.3, 17, 9.9]).glass([37.4, 12.4, 6.1], [41.3, 17, 6.4]);
    // the way out of the tray: over the low sill, onto a wide landing with a rail and a pad of its own
    b.fill([31, 3, 3], [39, 12, 6], { top: 'graphite', sides: 'graphite' }).box([31, 12, 5.8], [34, 13.2, 6], 'brass').box([31, 12, 3], [31.2, 13.2, 5.8], 'brass').box([31.4, 13.1, 5.76], [33.8, 13.18, 5.8], 'glow').box([37.4, 12, 3], [37.6, 13.2, 6], 'brass').box([35, 12, 3], [37.4, 16, 3.2], 'hull');

    // the lantern
    b.fill([28, 10, 13], [39, 12, 21], 'brass');
    b.box([29.5, 9.2, 14.5], [37.5, 10, 19.5], 'brass').box([31, 8.2, 15.5], [36, 9.2, 18.5], 'graphite').box([32.7, 6.6, 16.2], [34.3, 8.2, 17.8], 'brass');
    b.glass([28, 12, 13], [28.3, 21, 21]).glass([28.3, 12, 13], [38, 21, 13.3]).glass([28.3, 12, 20.7], [38, 21, 21]);
    b.box([38, 12, 13], [39, 21, 14], 'brass').box([38, 12, 20], [39, 21, 21], 'brass');
    for (const x of [28, 31.3, 34.6]) for (const z of [12.95, 20.75]) b.box([x, 12, z], [x + 0.3, 21, z + 0.3], 'brass');
    b.box([27.95, 12, 16.85], [28.25, 21, 17.15], 'brass');
    b.box([27.6, 21, 12.6], [42.5, 21.5, 21.4], 'brass').box([38.2, 21.1, 10.8], [42.5, 21.5, 23.2], 'brass').box([29.3, 20.85, 14.3], [37.2, 21, 19.7], 'glow');
    b.box([29.5, 21.5, 14], [37.5, 22.3, 20], 'brass').box([31, 22.3, 15], [36, 23.3, 19], 'graphite').box([32.3, 23.3, 16], [34.7, 24.8, 18], 'brass').box([33.2, 24.8, 16.7], [33.8, 33, 17.3], 'brass');

    // the tablet's frame
    b.box([38, 3, 26], [40, 13.3, 28], 'graphite');
    for (const z of [25.6, 28.05]) b.box([38.7, 3, z], [39.3, 33, z + 0.35], 'brass');
    // hoops on rods. The one before the tablet is wide, so that no shot from the deck meets its rim
    for (const [x, r] of [[32, 4.2], [46, 2.55], [53, 2.55]]) { const y = arc(x); hoop(b, x, y, PATH, r, 36, 0.5, 0.16, 'brass'); b.box([x - 0.06, y + r - 0.05, PATH - 0.06], [x + 0.06, 33, PATH + 0.06], 'brass'); }
    // two pedestals that cannot be taken for one another: the lift on a coloured square at the edge, the new cube in a dark booth at the other end
    b.box([18.2, 12, 29.2], [20.8, 12.05, 32.9], 'brass');
    b.box([17.6, 12, 3], [20.4, 12.08, 5.6], 'hull').box([17.4, 12, 3], [17.6, 15.4, 5], 'hull').box([20.4, 12, 3], [20.6, 15.4, 5], 'hull').box([17.4, 15.4, 3], [20.6, 15.6, 5], 'hull');
    // trims
    b.box([20.8, 11.7, 3], [21.05, 12.03, 33], 'brass').box([10.9, 12, 10.7], [11.2, 26.3, 11], 'brass').box([10.9, 12, 27], [11.2, 26.3, 27.3], 'brass').box([10.9, 26, 11], [11.2, 26.3, 27], 'brass');

    b.light({ kind: 'spot', pos: [48, 31, 17], dir: [-0.75, -0.8, 0], angle: 34, color: '#fff3dd', intensity: 220 });
    b.light({ kind: 'spot', pos: [24, 30, 12], dir: [-0.5, -0.8, -0.2], angle: 28, color: '#f4f8ff', intensity: 160 });
    b.light({ kind: 'spot', pos: [34, 31, 24], dir: [0.25, -0.6, 0.15], angle: 24, color: '#fff3dd', intensity: 150 });
    b.light({ kind: 'spot', pos: [38, 30, 11], dir: [0, -1, -0.15], angle: 22, color: '#f4f8ff', intensity: 160 });
    b.light({ kind: 'point', pos: [32, 18, 17], color: '#fff0d0', intensity: 45 });

    b.add(
      { type: 'pad', id: 'padA', pos: [17, 12, 27], dir: '+y', target: [61, 12, 27], apex: 10 },
      { type: 'pad', id: 'padB', pos: [61, 12, 27], dir: '+y', target: [17, 12, 27], apex: 10 },
      { type: 'dropper', id: 'tube', pos: [17, 33, 27], dir: '-y', kind: 'weighted', cube: 'c1', when: '!again | tray' },
      { type: 'pedestal', id: 'again', pos: [19, 12.08, 4.2], dir: '+y', hold: 1.5 },
      { type: 'pedestal', id: 'raise', pos: [19.4, 12.05, 30.4], dir: '+y', hold: 14 },
      { type: 'pad', id: 'padOut', pos: [36.2, 12, 4.4], dir: '+y', target: [17, 12, 13], apex: 5 },
      { type: 'mover', id: 'tablet', size: [2, 3, 2], from: [38, 13.35, 26], to: [38, 21.35, 26], speed: 5, mat: 'ceramic', when: 'raise' },
      // whoever dies comes back on the side they fell from: death is not the way out of the tray
      { type: 'checkpoint', id: 'cpDeck', box: { min: [3, 12, 3], max: [21, 15, 33] }, pos: [7.5, 12, 19], yaw: 262, repeat: true },
      { type: 'checkpoint', id: 'cpTray', box: { min: [31, 11, 3], max: [41.3, 14, 10] }, pos: [36.4, 12, 8], yaw: 20, repeat: true },
      { type: 'button', id: 'tray', pos: [40, 11, 8], dir: '+y', accepts: 'cube' },
      { type: 'door', id: 'lamp', box: { min: [38.3, 12, 14], max: [38.7, 21, 20] }, through: 'x', when: 'tray' },
      { type: 'hazard', id: 'acid', box: { min: [11, 2, 3], max: [65, 5, 33] }, kind: 'acid' },
      { type: 'exit', id: 'exit', pos: [30.5, 12, 17], dir: '+x' },
      { type: 'trigger', id: 'v_mid', when: 'tray', say: 'l03_mid' },
      { type: 'trigger', id: 'v_mid2', box: { min: [30, 12, 14], max: [38, 20, 20] }, say: 'l03_mid2' },
      { type: 'sign', id: 's_num', pos: [3, 19, 19], dir: '+x', icon: 'number', size: 6 },
      { type: 'sign', id: 's_pad', pos: [11, 14.2, 29.6], dir: '+x', icon: 'pad', size: 1.8 },
      { type: 'sign', id: 's_cube', pos: [19, 14.2, 3], dir: '+z', icon: 'cube', text: 'new cube', size: 1.8 },
      { type: 'sign', id: 's_exit', pos: [28, 11, 17], dir: '-x', icon: 'exit', size: 1.5 },
      { type: 'sign', id: 's_tray', pos: [35, 10.4, 8], dir: '-x', icon: 'button', size: 2 },
      { type: 'sign', id: 's_up', pos: [38, 11, 27], dir: '-x', icon: 'arrow_up', size: 1.4 },
      { type: 'sign', id: 's_raise', pos: [19.4, 14.4, 33], dir: '-z', icon: 'timer', text: 'tablet up: 14 s', size: 1.8 },
      { type: 'sign', id: 's_fling2', pos: [62, 17.6, 17], dir: '-x', icon: 'fling', size: 3.4 },
      { type: 'sign', id: 's_out', pos: [36.2, 14.5, 3.2], dir: '+z', icon: 'pad', text: 'way out', size: 1.9 },
      { type: 'sign', id: 's_fling', pos: [13.6, 17, 3], dir: '+z', icon: 'fling', size: 2.4 },
      { type: 'sign', id: 's_years', pos: [16.5, 16.5, 33], dir: '-z', icon: 'timer', text: '11 years', size: 2.6 },
      { type: 'prop', id: 'p_clock', model: 'clock', pos: [44, 18.6, 44], dir: '-z', scale: 2.2 },
      { type: 'prop', id: 'p_b1', model: 'bench', pos: [36, 13, 36.5], yaw: 180 }, { type: 'prop', id: 'p_b2', model: 'bench', pos: [41, 13, 36.5], yaw: 180 }, { type: 'prop', id: 'p_b3', model: 'bench', pos: [47, 13, 36.5], yaw: 180 },
      { type: 'prop', id: 'p_c1', model: 'chair', pos: [51.5, 13, 35.6], yaw: 165 },
      { type: 'prop', id: 'p_p1', model: 'planter', pos: [38.5, 13, 43], yaw: 180 }, { type: 'prop', id: 'p_p2', model: 'planter', pos: [49.5, 13, 43], yaw: 180 },
      { type: 'prop', id: 'p_p3', model: 'plant', pos: [4.2, 12, 24.8] }, { type: 'prop', id: 'p_be', model: 'bench', pos: [6.5, 12, 26.2], yaw: 180 },
      { type: 'prop', id: 'p_t', model: 'terminal', pos: [12, 12, 22.6], yaw: 90 },
    );
  },
  *solution(b) {
    const raise = function* () { yield* b.walk([18.6, 12, 29.2]); yield* b.use('raise'); yield* b.wait(1.7); yield* b.shoot('a', [38, 22.85, 27]); };
    yield* b.walk([20, 12, 18]); yield* b.shoot('b', [14, 14, 8]); yield* b.walk([19.8, 12, 23]); yield* b.walk([19.8, 12, 29]);
    yield* b.until(() => b.ent('c1').pos.x < 37.5 && b.ent('c1').vel.x < 0, 'the cube to pass on its way back'); yield* raise(); yield* b.until(() => b.on('tray'), 'the cube in the tray');
    yield* b.until(() => !b.on('raise'), 'the tablet to sink'); yield* b.wait(2);
    yield* b.shoot('b', [59, 14, 17]); yield* raise();
    yield* b.walk([14, 12, 29.6]); yield* b.walk([14, 12, 27]); { const w = b.walk([17, 12, 27]); while (b.p.vel.y < 5) { if (w.next().done) break; yield; } b.stop(); }
    yield* b.pass(); yield* b.face(90, -20); yield* b.land(); yield* b.exit();
  },
};
export default def;
