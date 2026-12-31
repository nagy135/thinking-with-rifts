import { coopLevel, type Vec3 } from '../types';
import { ACT1 } from '../themes';
import { gate } from '../parts';
import { greatWindow, liftFrame } from '../frames';

// Two lanes along a gorge, north z 4-18, south z 40-54. What one stands on opens the way of the other one across.
// The bridge runs down the whole north lane in one line: second deck, terrace, lift. It burns only while the last southern plate is loaded.
const F = 10;
export default coopLevel({
  id: 'm02', index: 2, title: 'Right of Way', tagline: 'After you. No, really. After you.',
  theme: { ...ACT1, sun: { ...ACT1.sun!, dir: [-0.8, -0.52, 0.2] } }, size: [84, 36, 58], par: { time: 120, rifts: 3 },
  hints: [
    'No plate here does anything for the one who stands on it. Follow the lines on the floor, and stop where the other one needs you.',
    'The last plate wants a weight for as long as the bridge is used, and you both want to use it. Something on the terrace weighs exactly as much as a person, as far as plates are concerned.',
    'Mint stands on the first southern plate, coral goes through the north gate and stands on the plate behind it, mint goes on to the second southern plate: there is the bridge. Coral crosses to the terrace and takes the cube. Mint shoots the white wall behind the plate, coral the white wall of the terrace. Coral brings the cube through and leaves it on the plate. Then back through the same door together, and over the bridge.',
  ],
  build(b) {
    b.carve([4, 2, 4], [80, 30, 54], { floor: 'concrete', walls: 'graphite', ceil: 'graphite' });
    const deck = { top: 'graphite', sides: 'graphite' } as const;
    b.fill([4, 2, 4], [20, F, 18], deck).fill([22, 2, 4], [38, F, 18], deck).fill([48, 2, 4], [62, F, 18], deck).fill([70, 2, 4], [80, F, 14], deck);
    b.fill([4, 2, 40], [20, F, 54], deck).fill([22, 2, 40], [40, F, 54], deck);
    // two buttresses, floor to roof, with a gate in each. They stand far enough out over the gorge that nobody jumps round them
    b.fill([20, 2, 4], [22, 30, 21], 'graphite').fill([20, 2, 37], [22, 30, 54], 'graphite');
    b.carve([20, F, 12], [22, F + 3, 15]).carve([20, F, 43], [22, F + 3, 46]);
    for (const z of [13.5, 44.5]) { gate(b, '-x', 20, z, F, 1.5, 3, 0.7); gate(b, '+x', 22, z, F, 1.5, 3, 0.7); }
    for (const [z, k] of [[21, 1], [37, -1]] as const) for (const x of [19.94, 22]) b.box([x, 4, Math.min(z - k * 0.5, z - k * 0.7)], [x + 0.06, 28, Math.max(z - k * 0.5, z - k * 0.7)], 'glow');
    for (const [z0, z1] of [[21, 21.08], [36.92, 37]]) b.box([20.9, 3, z0], [21.1, 29, z1], 'brass');

    // white: behind the last southern plate, on the terrace; high up only in the west, where it leads nowhere
    b.paint('-z', [27, F, 53], [37, F + 4, 54], 'ceramic').paint('+z', [50, F, 4], [60, F + 4, 5], 'ceramic');
    b.paint('+x', [4, 14, 5], [5, 28, 17], 'ceramic').paint('+x', [4, 14, 41], [5, 28, 53], 'ceramic').paint('+x', [4, 11, 19], [5, 28, 39], 'ceramic');
    b.paint('+z', [5, 16, 4], [19, 28, 5], 'ceramic').paint('-z', [5, 16, 53], [19, 28, 54], 'ceramic').paint('+z', [23, 18, 4], [36, 28, 5], 'ceramic').paint('-z', [23, 18, 53], [36, 28, 54], 'ceramic');
    for (const [z, k, x0, x1] of [[54, -1, 27, 37], [4, 1, 50, 60]] as const) {
      const at = (x: number, y: number, X: number, Y: number, t: number, m: 'brass' | 'glow') => b.box([x, y, k > 0 ? z : z - t], [X, Y, k > 0 ? z + t : z], m);
      at(x0 - 0.3, F, x0, F + 4.3, 0.25, 'brass'); at(x1, F, x1 + 0.3, F + 4.3, 0.25, 'brass'); at(x0, F + 4, x1, F + 4.3, 0.25, 'brass'); at(x0, F + 4.6, x1, F + 4.75, 0.08, 'glow');
    }
    // ribs and tall lamps along both walls
    for (const x of [22, 29.6, 37.2, 46, 53.6, 61.2, 69]) for (const [z, k] of [[4, 1], [54, -1]] as const) if (!(k > 0 && x > 50 && x < 60) && !(k < 0 && x > 27 && x < 37)) {
      b.box([x, F, k > 0 ? z : z - 0.6], [x + 0.8, 30, k > 0 ? z + 0.6 : z], 'graphite').box([x + 0.34, F + 1, k > 0 ? z + 0.6 : z - 0.66], [x + 0.46, 28.5, k > 0 ? z + 0.66 : z - 0.6], 'glow');
    } else b.box([x, F + 5, k > 0 ? z : z - 0.6], [x + 0.8, 30, k > 0 ? z + 0.6 : z], 'graphite').box([x + 0.34, F + 5.6, k > 0 ? z + 0.6 : z - 0.66], [x + 0.46, 28.5, k > 0 ? z + 0.66 : z - 0.6], 'glow');
    for (const x of [44, 52, 60, 68, 76]) b.box([x, 4, 53.4], [x + 0.8, 30, 54], 'graphite').box([x + 0.34, 5, 53.34], [x + 0.46, 28.5, 53.4], 'glow');

    // edges: brass nosing, a seam of light below
    const edge = (x0: number, z0: number, x1: number, z1: number) => { b.box([x0, F - 0.3, z0], [x1, F + 0.02, z1], 'brass'); };
    const seam = (x0: number, z0: number, x1: number, z1: number) => { b.box([x0, F - 1.5, z0], [x1, F - 1.2, z1], 'glow'); };
    for (const [x0, x1] of [[4, 20], [22, 38], [48, 62]]) { edge(x0, 17.8, x1, 18.04); seam(x0 + 0.5, 18, x1 - 0.5, 18.05); }
    for (const [x0, x1] of [[4, 20], [22, 40]]) { edge(x0, 39.96, x1, 40.2); seam(x0 + 0.5, 39.95, x1 - 0.5, 40); }
    for (const [x, z0, z1] of [[38, 4, 17.8], [62, 4, 17.8], [40, 40.2, 54]]) { edge(x - 0.2, z0, x + 0.04, z1); seam(x, z0 + 0.5, x + 0.05, z1 - 0.5); }
    for (const [x, z1] of [[48, 17.8], [70, 13.8]]) { edge(x - 0.04, 4, x + 0.2, z1); seam(x - 0.05, 4.5, x, z1 - 0.5); }
    edge(70, 13.8, 80, 14.04); seam(70.5, 14, 79.5, 14.05);

    // the way back up from the gorge: one stair to each first deck
    b.stairs([17, 2, 18], 3, 8, '-x').stairs([17, 2, 37], 3, 8, '-x').box([4, F - 0.5, 18.04], [7.4, F, 21], 'graphite').box([4, F - 0.5, 37], [7.4, F, 39.96], 'graphite');
    // under the decks, behind glass: machines
    for (const x of [25, 50]) b.carve([x, 3, 12], [x + 9, 8, 18], { walls: 'graphite', floor: 'graphite', ceil: 'glow' }).glass([x, 3, 17.85], [x + 9, 8, 18]).box([x - 0.2, 8, 17.9], [x + 9.2, 8.2, 18.15], 'brass').box([x - 0.2, 2.8, 17.9], [x + 9.2, 3, 18.15], 'brass');
    b.carve([26, 3, 40], [36, 8, 46], { walls: 'graphite', floor: 'graphite', ceil: 'glow' }).glass([26, 3, 40], [36, 8, 40.15]).box([25.8, 8, 39.85], [36.2, 8.2, 40.1], 'brass').box([25.8, 2.8, 39.85], [36.2, 3, 40.1], 'brass');

    // lines of light: from each plate to what it moves
    const run = (...p: Vec3[]) => { for (let i = 1; i < p.length; i++) { const a = p[i - 1], c = p[i], lo = a.map((v, k) => Math.min(v, c[k]) - 0.06) as Vec3, hi = a.map((v, k) => Math.max(v, c[k]) + 0.06) as Vec3; if (a[1] === c[1]) { lo[1] = a[1]; hi[1] = a[1] + 0.03; } b.box(lo, hi, 'glow'); } };
    run([13, F, 46], [16, F, 46]); run([16, F, 46], [16, F, 40.2]); run([16, F - 0.4, 39.94], [16, 2.1, 39.94]); run([16, 2, 40], [16, 2, 18]); // under the stair, across, up
    run([18.4, 2.1, 18.06], [18.4, F - 0.4, 18.06]); run([18.4, F, 17.8], [18.4, F, 15.6]);
    run([30, F, 14.2], [30, F, 17.8]); run([24, F - 0.4, 18.06], [24, 2.1, 18.06]); run([24, 2, 18], [24, 2, 40]); run([24, 2.1, 39.94], [24, F - 0.4, 39.94]); run([24, F, 40.2], [24, F, 42.8]); run([24, F, 17.7], [30, F, 17.7]);
    run([32, F, 43.8], [32, F, 40.2]); run([38, 2.1, 39.94], [38, F - 0.4, 39.94]); run([32, F, 40.3], [38, F, 40.3]); run([38, 2, 40], [38, 2, 18.2]); run([38.06, 2.1, 17], [38.06, F - 0.4, 17]); run([38, 2, 17], [38.1, 2, 18.2]); run([37.7, F, 17], [37.7, F, 8]);

    // the bridge's nozzle, and the sill at the lift where it ends
    b.box([22, F, 7], [22.5, F + 0.5, 9], 'brass').box([70.5, F, 7.1], [70.7, F + 0.3, 8.9], 'brass');
    liftFrame(b, 76, F, 8);
    // the window: the end of the gorge
    greatWindow(b, '-x', 79, 5, 53, 3, 18, 28);
    // roof: a long glazed slot over the gorge, lamps over the lanes
    b.carve([24, 30, 23], [72, 33, 35], { walls: 'graphite', ceil: 'void' }); for (const x of [24, 36, 48, 60, 71.6]) b.box([x, 30, 23], [x + 0.4, 33, 35], 'brass');
    for (const [z0, z1] of [[9, 12], [46, 49]]) { b.paint('-y', [6, 29, z0], [18, 30, z1], 'glow').paint('-y', [24, 29, z0], [38, 30, z1], 'glow').paint('-y', [47, 29, z0], [63, 30, z1], 'glow'); b.box([5, 29.7, z0 - 0.2], [64, 30, z0], 'brass').box([5, 29.7, z1], [64, 30, z1 + 0.2], 'brass'); }
    b.paint('+x', [4, 2, 22], [5, 3, 36], 'glow');
    b.light({ kind: 'spot', pos: [32, 24, 44], dir: [0, -1, 0.45], angle: 26, color: '#fff3dd', intensity: 260 }).light({ kind: 'spot', pos: [55, 24, 14], dir: [0, -1, -0.45], angle: 26, color: '#fff3dd', intensity: 260 });
    b.light({ kind: 'spot', pos: [72, 26, 9], dir: [0.1, -1, 0], angle: 24, color: '#fff3dd', intensity: 230 }).light({ kind: 'spot', pos: [12, 27, 46], dir: [0, -1, 0], angle: 34, color: '#fff3dd', intensity: 150 }).light({ kind: 'spot', pos: [12, 27, 12], dir: [0, -1, 0], angle: 34, color: '#fff3dd', intensity: 150 }).light({ kind: 'spot', pos: [29, 27, 12], dir: [0, -1, 0], angle: 30, color: '#fff3dd', intensity: 150 });

    b.add(
      { type: 'button', id: 'south1', pos: [12, F, 46], dir: '+y', accepts: 'player' }, { type: 'button', id: 'north2', pos: [30, F, 13.4], dir: '+y', accepts: 'player' }, { type: 'button', id: 'south2', pos: [32, F, 45], dir: '+y' },
      { type: 'latch', id: 'known', set: 'south2' }, // whoever falls after this walks back through open gates
      { type: 'door', id: 'gateN', box: { min: [20.8, F, 12], max: [21.2, F + 3, 15] }, through: 'x', when: 'south1 | known' },
      { type: 'door', id: 'gateS', box: { min: [20.8, F, 43], max: [21.2, F + 3, 46] }, through: 'x', when: 'north2 | known' },
      { type: 'bridge', id: 'way', pos: [22.5, F + 0.12, 8], dir: '+x', side: 'z', when: 'south2' },
      { type: 'dropper', id: 'tube', pos: [58, 30, 13], dir: '-y', kind: 'weighted', cube: 'load', when: '!again' },
      { type: 'pedestal', id: 'again', pos: [60.6, F, 15.6], dir: '+y', hold: 1 },
      { type: 'field', id: 'mist', box: { min: [4, 2, 21], max: [80, 2.5, 37] }, cubes: true }, { type: 'field', id: 'veil', box: { min: [20.9, 2.5, 21], max: [21.1, 9.6, 37] }, cubes: true }, // a cube held high would clear the mist
      { type: 'exit', id: 'exit', pos: [75.6, F, 8], dir: '-x' },
      { type: 'sign', id: 'numN', pos: [20, 18.5, 12.5], dir: '-x', icon: 'number', size: 6 }, { type: 'sign', id: 'numS', pos: [20, 18.5, 45.5], dir: '-x', icon: 'number', size: 6 },
      { type: 'sign', id: 's_s1', pos: [12, F + 0.02, 48.2], dir: '+y', icon: 'button', text: 'north gate', size: 1.7 }, { type: 'sign', id: 's_n2', pos: [30, F + 0.02, 11.2], dir: '+y', icon: 'button', text: 'south gate', size: 1.7 }, { type: 'sign', id: 's_s2', pos: [32, F + 0.02, 47.4], dir: '+y', icon: 'bridge', text: 'as long as it is loaded', size: 1.8 },
      { type: 'sign', id: 's_way', pos: [22, F + 1.9, 8], dir: '+x', icon: 'bridge', size: 1.8 },
      { type: 'sign', id: 's_new', pos: [60.6, F + 0.02, 14], dir: '+y', icon: 'cube', text: 'new cube', size: 1.3 },
      { type: 'sign', id: 's_ms', pos: [38.3, F + 2, 54], dir: '-z', icon: 'rift', size: 1.7 }, { type: 'sign', id: 's_mt', pos: [48.9, F + 2, 4], dir: '+z', icon: 'rift', size: 1.2 },
      { type: 'sign', id: 's_mist', pos: [18.6, 5.4, 40], dir: '-z', icon: 'nocube', size: 1.6 },
      { type: 'prop', id: 'ring1', model: 'ringdrive', pos: [52, 2, 29], yaw: 90, scale: 1.5 }, { type: 'prop', id: 'ring2', model: 'ringdrive', pos: [64, 2, 29], yaw: 90, scale: 1.5 },
      ...[29.5, 54.5].map((x) => ({ type: 'prop' as const, id: `drive${x | 0}`, model: 'ringdrive', pos: [x, 3, 15] as Vec3, yaw: 90, scale: 0.9 })), { type: 'prop', id: 'driveS', model: 'ringdrive', pos: [31, 3, 43], yaw: 90, scale: 0.9 },
      { type: 'prop', id: 'be1', model: 'bench', pos: [8, F, 52.6], yaw: 180 }, { type: 'prop', id: 'pl1', model: 'planter', pos: [12, F, 53], yaw: 180 }, { type: 'prop', id: 'be2', model: 'bench', pos: [8, F, 5.4] }, { type: 'prop', id: 'pl2', model: 'planter', pos: [12, F, 5] },
    );
  },
  coop: {
    spawns: [{ pos: [6.6, F, 42.2], yaw: -120, pitch: -6 }, { pos: [6.6, F, 15.8], yaw: -80, pitch: -4 }], // each looks at their first task, plate and gate, and walking straight on does not end in the gorge
    guns: ['a', 'b'],
    solutions: [
      function* (b) {
        yield* b.walk([12, F, 46]); yield* b.until(() => b.ent('gateS').t > 0.7, 'the south gate', 30);
        yield* b.walk([18, F, 44.5]); yield* b.walk([26, F, 44.5]); yield* b.walk([32, F, 45]); yield* b.until(() => b.mateAt([57, F, 10], 5), 'the other one on the terrace', 40);
        yield* b.shoot('a', [30, F + 1.3, 54]); yield* b.until(() => b.mateAt([31, F, 50], 3.5), 'the cube to come through', 40); yield* b.walk([35, F, 46.5]);
        yield* b.until(() => b.ent('load').pos.y < F + 0.7 && b.on('south2') && !b.ent('load').held, 'the cube on the plate', 40); yield* b.walk([30, F, 51]); yield* b.enter('a'); yield* b.land();
        yield* b.walk([53, F, 8]); yield* b.walk([72, F, 8]); yield* b.exit();
      },
      function* (b) {
        yield* b.walk([18, F, 13.5]); yield* b.until(() => b.ent('gateN').t > 0.7, 'the north gate', 30); yield* b.walk([25, F, 13.5]); yield* b.walk([30, F, 13.4]);
        yield* b.until(() => b.on('south2'), 'the last plate', 40); yield* b.walk([30, F, 8]); yield* b.wait(1); yield* b.walk([51, F, 8]); yield* b.walk([58, F, 11]); yield* b.grab('load');
        yield* b.until(() => b.riftOpen('a', [30, F + 1.3, 54], 3), 'the other half', 30); yield* b.walk([55, F, 9]); yield* b.shoot('b', [55, F + 1.3, 4]); yield* b.enter('b'); yield* b.land();
        yield* b.walk([32, F, 49.5]); yield* b.until(() => !b.mateAt([32, F, 45], 1.4), 'a free plate'); yield* b.walk([32, F, 47]); yield* b.face(0, -28); yield* b.wait(0.4); yield* b.drop(); yield* b.until(() => b.on('south2'), 'the cube on the plate');
        yield* b.until(() => b.mateAt([55, F, 8], 6), 'the other one to go first', 30); yield* b.walk([30, F, 50.5]); yield* b.enter('a'); yield* b.land(); yield* b.walk([53, F, 8]); yield* b.walk([72, F, 8]); yield* b.exit();
      },
    ],
  },
});
