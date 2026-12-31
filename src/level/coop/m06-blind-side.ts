import { coopLevel, type Echo, type Vec3 } from '../types';
import type { LevelBuilder } from '../builder';
import type { Bot } from '../../sim/bot';
import { ACT3 } from '../themes';
import { cutCorners, liftFrame } from '../frames';
import { greatWindow } from '../window';

/** six pale plates in the blind room, six sockets opposite, and behind them the board: which line belongs to lock 1, 2, 3 */
const ROW = [10, 14, 18, 22, 26, 30], LOCK = [3, 5, 0], BAD = [1, 2, 4], Y = 13.5, FEED: Vec3 = [26, Y, 38];
const VAULT: Vec3 = [33, 9.25, 60.5], INNER: Vec3 = [28, 9.25, 66.5];
/** the board's lines, corner by corner (z, y). They cross at right angles only; the ones listed first are cut where another passes */
const LINES: [number, number][][] = [
  [[10, Y], [10, 18], [28, 18], [28, 20.2]], [[22, Y], [22, 15], [12, 15], [12, 20.2]], [[30, Y], [30, 16.5], [20, 16.5], [20, 20.2]],
  [[14, Y], [14, 10.6], [20, 10.6]], [[18, Y], [18, 10.6]], [[26, Y], [26, 19], [31.6, 19], [31.6, 10.6], [20, 10.6], [20, 10.1]],
];
const GAPS: [number, number][] = [[12, 18], [20, 18], [26, 16.5], [26, 18], [28, 19]];

/** a line of light on the board */
function trace(b: LevelBuilder, pts: [number, number][]) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [z0, y0] = pts[i], [z1, y1] = pts[i + 1], flat = y0 === y1, a = flat ? Math.min(z0, z1) - 0.07 : Math.min(y0, y1), e = flat ? Math.max(z0, z1) + 0.07 : Math.max(y0, y1);
    const cuts = flat ? GAPS.filter(([z, y]) => y === y0 && z > a + 0.2 && z < e - 0.2).map(([z]) => z).sort((p, q) => p - q) : []; let from = a;
    for (const c of [...cuts, Infinity]) { const to = c === Infinity ? e : c - 0.35; if (flat) b.box([26.08, y0 - 0.07, from], [26.14, y0 + 0.07, to], 'glow'); else b.box([26.08, a, z0 - 0.07], [26.14, e, z0 + 0.07], 'glow'); from = c + 0.35; }
  }
}
/** the maze: 6 x 6 cells of 3 m with walls of 1 m, column 0 below the gallery. Cells, then the openings between them */
const cx = (i: number) => 28 + 4 * i, cz = (j: number) => 49 + 4 * j;
const ROOMS: [number, number][] = [[5, 1], [4, 1], [4, 0], [3, 0], [2, 0], [1, 0], [4, 2], [3, 2], [3, 1], [2, 1], [1, 1], [3, 3], [4, 3], [3, 4], [2, 4], [1, 4], [0, 4], [5, 4], [4, 4], [4, 5], [3, 5], [2, 5], [1, 5]];
const WAYS = '51-41 41-40 40-30 30-20 20-10 41-42 42-32 32-31 31-21 21-11 32-33 33-43 33-34 34-24 24-14 14-04 34-35 54-44 44-45 45-35 35-25 25-15'.split(' ');

function* aim(b: Bot, k: number) { yield* b.shoot('a', [6, Y, ROW[k]], 0.3); }

export default coopLevel({
  id: 'm06', index: 6, title: 'Blind Side', tagline: 'Please describe what you see to somebody who does not believe you.',
  theme: ACT3, size: [64, 34, 80], par: { time: 100, rifts: 7 },
  hints: [
    'One of you has six plates that look alike. The other one has a wall that says what they are for. Neither is of any use without the other. No need to talk: whoever sees the wall can point at it, with {mark}.',
    'The light goes in through coral and comes out of whichever plate mint is on. Three lines on the board end at the locks 1, 2 and 3, the others put everything back. When coral points at a socket on the board, the mark also appears on the plate it belongs to. Behind the gates it is mint who sees, from the gallery, and mint who points.',
    'Coral shoots the white plate the beam ends on, then points at the sockets, from the left: the third, the first, the sixth. Mint shoots the plate with the mark, each time. Mint goes up to the gallery, coral into the maze: first opening on the right, then left, right, left, straight on, right to the pale panel at the end. Coral shoots that panel, mint the white wall in the closed cell below. Coral walks through and presses the pedestal.',
  ],
  coop: {
    spawns: [{ pos: [17, 8, 27], yaw: 74, pitch: 8 }, { pos: [47, 8, 27], yaw: 78, pitch: 8 }], guns: ['a', 'b'],
    // a socket on the board is the plate at the same z in the blind room: pointing at the one marks the other. And whoever points into a cell of the maze from above means that cell, not the next one seen through its door
    echoes: [...ROW.map((z) => ({ from: { min: [25.9, Y - 1, z - 1], max: [26.5, Y + 1, z + 1] }, to: { min: [6.1, Y - 0.7, z - 0.7], max: [6.1, Y + 0.7, z + 0.7] }, dir: '+x' })),
      ...ROOMS.map(([i, j]) => ({ from: { min: [cx(i) - 0.5, 10.9, cz(j) - 0.5], max: [cx(i) + 3.5, 11.05, cz(j) + 3.5] }, to: { min: [cx(i) + 0.6, 8, cz(j) + 0.6], max: [cx(i) + 2.4, 8, cz(j) + 2.4] }, dir: '+y', pane: true }))] as Echo[],
    solutions: [
      function* (b) {
        yield* b.land(); yield* b.until(() => b.riftOpen('b', FEED), 'light', 20); yield* b.walk([17, 8, 22]);
        for (const [i, k] of LOCK.entries()) { yield* aim(b, k); yield* b.until(() => b.on(`l${i + 1}`), `lock ${i + 1}`, 6); yield* b.wait(0.5); }
        yield* b.walk([14, 8, 33]); yield* b.until(() => b.ent('gateS').t > 0.9, 'the gate'); yield* b.walk([14, 8, 42]); yield* b.walk([10, 8, 43]); yield* b.walk([10, 20, 60]); yield* b.walk([20, 20, 60]); yield* b.walk([25.5, 20, 60.5]);
        yield* b.shoot('a', VAULT, 1); yield* b.until(() => b.on('open'), 'the seal', 60); yield* b.walk([20, 20, 60]); yield* b.walk([13, 20, 60]); yield* b.walk([13, 8, 55]); yield* b.land(); yield* b.walk([14, 8, 66]); yield* b.exit();
      },
      function* (b) {
        yield* b.land(); yield* b.walk([44, 8, 36]); yield* b.shoot('b', FEED, 0.3); yield* b.walk([53.5, 8, 38]); yield* b.until(() => b.on('l3') && b.ent('gateH').t > 0.9, 'the gate', 40); yield* b.wait(1); yield* b.walk([53.5, 8, 48]);
        yield* b.walk([54.5, 8, 54.5]); for (const [i, j] of [[4, 1], [4, 2], [3, 2], [3, 3], [3, 4], [1, 4]]) yield* b.walk([cx(i) + 1.5, 8, cz(j) + 1.5]);
        yield* b.shoot('b', INNER, 1); yield* b.until(() => b.riftOpen('a', VAULT, 3), 'mint in the cell', 60); yield* b.enter('b'); yield* b.walk([30.8, 8, 63]); yield* b.use('open'); yield* b.until(() => b.ent('gateV').t > 0.9, 'the way out'); yield* b.walk([29.5, 8, 60.5]); yield* b.walk([17, 8, 60.5]); yield* b.walk([14, 8, 66]); yield* b.exit();
      }],
  },
  build(b) {
    b.defaults = { floor: 'concrete', ceil: 'concrete', walls: 'concrete' };
    // the blind room, the hall with the board, the hall with the maze, the stair hall with the lift below
    b.carve([6, 8, 8], [22, 20, 36]).carve([26, 8, 8], [60, 26, 42]).carve([26, 8, 46], [56, 30, 76]).carve([6, 8, 40], [22, 30, 76]);
    b.carve([12, 8, 36], [16, 12, 40]).carve([52, 8, 42], [55, 12, 46]);
    // a slit between the two first rooms: they see each other, not the board
    b.carve([22, 9, 33], [26, 11, 35]).glass([22, 9, 33], [22.15, 11, 35]).glass([25.85, 9, 33], [26, 11, 35]); for (const [x0, x1] of [[21.9, 22], [26, 26.1]]) b.box([x0, 8.8, 32.8], [x1, 9, 35.2], 'brass').box([x0, 11, 32.8], [x1, 11.2, 35.2], 'brass').box([x0, 9, 32.8], [x1, 11, 33], 'brass').box([x0, 9, 35], [x1, 11, 35.2], 'brass');

    // ---- the blind room
    b.box([6, 11.6, 8], [6.25, 11.85, 36], 'brass').box([6, 15.15, 8], [6.25, 15.4, 36], 'brass').box([6, 11.4, 8], [6.06, 11.48, 36], 'glow');
    for (const z of ROW) {
      b.box([6, 12.25, z - 0.75], [6.1, 14.75, z + 0.75], 'ceramic'); for (const o of [-1.1, 0.95]) b.box([6, 11.85, z + o], [6.25, 15.15, z + o + 0.15], 'brass');
      // sockets: the same dark ring round each
      for (const [y0, y1, z0, z1] of [[-1, -0.8, -1, 1], [0.8, 1, -1, 1], [-0.8, 0.8, -1, -0.8], [-0.8, 0.8, 0.8, 1]]) b.box([21.8, Y + y0, z + z0], [22, Y + y1, z + z1], 'brass');
    }
    b.box([21.92, 8, 8], [22, 12.3, 32.6], 'graphite').box([21.88, 12.3, 8], [22, 12.4, 32.6], 'brass');
    b.paint('-y', [9, 19, 10], [11, 20, 34], 'glow').paint('-y', [17, 19, 10], [19, 20, 34], 'glow'); greatWindow(b, '+z', 8, [8, 20], [9, 18], { ribs: [14], corner: 3 });

    // ---- the board
    b.box([26, 8.9, 8.6], [26.08, 22.6, 32.6], 'hull').box([26, 22.6, 8.4], [26.2, 22.8, 32.6], 'brass').box([26, 8.7, 8.4], [26.2, 8.9, 32.6], 'brass').box([26, 8.9, 8.4], [26.2, 22.6, 8.6], 'brass').box([26, 8.7, 32.6], [26.2, 22.8, 32.8], 'brass');
    for (const l of LINES) trace(b, l);
    for (const [i, z] of ROW.entries()) {
      for (const [y0, y1, z0, z1] of [[-0.8, -0.65, -0.8, 0.8], [0.65, 0.8, -0.8, 0.8], [-0.65, 0.65, -0.8, -0.65], [-0.65, 0.65, 0.65, 0.8]]) b.box([26.08, Y + y0, z + z0], [26.3, Y + y1, z + z1], 'brass');
      b.add({ type: 'receiver', id: `r${i}`, pos: [22, Y, z], dir: '-x' }, { type: 'mover', id: `seen${i}`, size: [0.5, 1.2, 1.2], from: [25.45, Y - 0.6, z - 0.6], to: [25.75, Y - 0.6, z - 0.6], speed: 2, mat: 'glow', when: `r${i}` });
    }
    for (const [i, z] of [12, 20, 28].entries()) {
      for (const [y0, y1, z0, z1] of [[20.2, 20.35, -1, 1], [21.95, 22.1, -1, 1], [20.35, 21.95, -1, -0.85], [20.35, 21.95, 0.85, 1]]) b.box([26.08, y0, z + z0], [26.3, y1, z + z1], 'brass');
      b.add({ type: 'sign', id: `n${i + 1}`, pos: [26.08, 21.15, z], dir: '+x', icon: String(i + 1), size: 1.5 }, { type: 'mover', id: `lamp${i + 1}`, size: [0.5, 0.16, 1.7], from: [25.45, 20.36, z - 0.85], to: [25.85, 20.36, z - 0.85], speed: 2, mat: 'glow', when: `l${i + 1}` });
      // three bolts across the gate, one for each lock
      b.add({ type: 'mover', id: `bolt${i + 1}`, size: [4.4, 0.5, 0.3], from: [51.3, 8.6 + i * 1.2, 41.65], to: [55.4, 8.6 + i * 1.2, 41.65], speed: 3, mat: 'brass', when: `l${i + 1}` });
    }
    const bad = BAD.map((k) => `r${k}`).join(' | ');
    b.add({ type: 'latch', id: 'l1', set: `r${LOCK[0]}`, reset: `!l3 & (${bad})` }, { type: 'latch', id: 'l2', set: `l1 & r${LOCK[1]}`, reset: `!l3 & (${bad})` }, { type: 'latch', id: 'l3', set: `l2 & r${LOCK[2]}` });
    b.add({ type: 'laser', id: 'light', pos: [60, Y, 38], dir: '-x' }, { type: 'sign', id: 's_bad', pos: [26.08, 9.55, 20], dir: '+x', icon: 'danger', size: 1.1 }, { type: 'sign', id: 's_feed', pos: [26, 16.4, 38], dir: '+x', icon: 'rift', size: 1.6 }, { type: 'sign', id: 's_light', pos: [60, 15.6, 38], dir: '-x', icon: 'laser', size: 1.4 });
    b.box([26, 12.25, 37.25], [26.1, 14.75, 38.75], 'ceramic'); for (const [y0, y1, z0, z1] of [[11.9, 12.1, 36.9, 39.1], [14.9, 15.1, 36.9, 39.1], [12.1, 14.9, 36.9, 37.1], [12.1, 14.9, 38.9, 39.1]]) b.box([26, y0, z0], [26.25, y1, z1], 'brass');
    b.box([51, 8, 41.6], [51.3, 12.6, 42], 'graphite').box([55.4, 8, 41.6], [60, 12.6, 42], 'graphite').box([51, 12.3, 41.5], [60, 12.6, 41.6], 'brass').box([51, 12.2, 41.55], [60, 12.27, 41.6], 'glow');
    greatWindow(b, '-x', 60, [10, 34], [10, 24], { ribs: [18, 26], corner: 4 });
    b.paint('-y', [30, 25, 11], [32, 26, 39], 'glow').paint('-y', [40, 25, 11], [42, 26, 39], 'glow').paint('-y', [50, 25, 11], [52, 26, 39], 'glow').paint('+z', [30, 12, 8], [58, 22, 9], 'ceramic');
    for (const x of [30, 37, 44, 51, 57.6]) b.box([x, 8, 8], [x + 0.4, 25, 8.4], 'graphite').box([x + 0.16, 8.5, 8.4], [x + 0.24, 24.5, 8.44], 'glow');

    // ---- the maze
    b.fill([26, 8, 46], [52, 11, 76], 'concrete');
    for (const [i, j] of ROOMS) b.carve([cx(i), 8, cz(j)], [cx(i) + 3, 11, cz(j) + 3]);
    for (const w of WAYS) { const [a, c] = w.split('-').map((s) => [Number(s[0]), Number(s[1])]), x = Math.min(a[0], c[0]), z = Math.min(a[1], c[1]); if (a[0] !== c[0]) b.carve([cx(x) + 3, 8, cz(z)], [cx(x) + 4, 11, cz(z) + 3]); else b.carve([cx(x), 8, cz(z) + 3], [cx(x) + 3, 11, cz(z) + 4]); }
    for (const j of [1, 4]) b.carve([51, 8, cz(j)], [52, 11, cz(j) + 3]);
    b.carve([28, 8, 58], [33, 11, 64]).paint('-x', [32, 8, 58], [33, 11, 64], 'ceramic').paint('+x', [28, 8, 65], [29, 11, 68], 'ceramic');
    // a line of light along the tops of the walls: from above the plan reads like a drawing
    const top = (x: number, z: number) => x >= 26 && x < 52 && z >= 46 && z < 76 && b.isSolid(x, 10, z);
    for (let x = 26; x < 52; x++) for (let z = 46; z < 76; z++) if (top(x, z)) {
      if (!top(x, z - 1) && z > 46 && !top(x - 1, z) === !top(x - 1, z) && !(top(x - 1, z) && !top(x - 1, z - 1))) { let e = x; while (top(e, z) && !top(e, z - 1)) e++; b.box([x, 11, z], [e, 11.03, z + 0.05], 'glow'); }
      if (!top(x, z + 1) && z < 75 && !(top(x - 1, z) && !top(x - 1, z + 1))) { let e = x; while (top(e, z) && !top(e, z + 1)) e++; b.box([x, 11, z + 0.95], [e, 11.03, z + 1], 'glow'); }
      if (!top(x - 1, z) && x > 26 && !(top(x, z - 1) && !top(x - 1, z - 1))) { let e = z; while (top(x, e) && !top(x - 1, e)) e++; b.box([x, 11, z], [x + 0.05, 11.03, e], 'glow'); }
      if (!top(x + 1, z) && !(top(x, z - 1) && !top(x + 1, z - 1))) { let e = z; while (top(x, e) && !top(x + 1, e)) e++; b.box([x + 0.95, 11, z], [x + 1, 11.03, e], 'glow'); }
    }
    for (const [i, [c, j]] of ([[1, 0], [1, 1], [1, 5]] as const).entries()) b.add({ type: 'sentry', id: `guard${i}`, pos: [cx(c) + 2.3, 8, cz(j) + 1.5], yaw: 270 }, { type: 'sign', id: `s_guard${i}`, pos: [cx(c) + 4.6, 8.02, cz(j) + 1.5], dir: '+y', icon: 'sentry', size: 2 }).light({ kind: 'spot', pos: [cx(c) + 3, 20, cz(j) + 1.5], dir: [0, -1, 0], angle: 9, color: '#ffd9b0', intensity: 160 });
    // the end wall of the hall is one window; light over the maze
    greatWindow(b, '-x', 56, [48, 74], [12, 28], { ribs: [56.7, 65.3], corner: 5 });
    b.paint('-y', [29, 29, 48], [31, 30, 74], 'glow').paint('-y', [37, 29, 48], [39, 30, 74], 'glow').paint('-y', [45, 29, 48], [47, 30, 74], 'glow').paint('-y', [40, 29, 50], [44, 30, 72], 'void').paint('-y', [32, 29, 50], [36, 30, 72], 'void');
    // ---- gallery, stairs, lift. Its rail is two wires: nobody gets over or between them, every shot and every look does
    for (const z of [50, 55.9, 67.9, 73.88]) b.box([25.86, 20, z], [25.95, 21.25, z + 0.12], 'brass');
    b.carve([22, 20, 50], [26, 27, 74]).fill([6, 18, 58], [22, 20, 76], 'concrete').stairs([8, 8, 43.6], 4, 12, '+z', 'concrete');
    b.grate([25.89, 21.22, 50], [25.92, 21.25, 74]).grate([25.89, 20.6, 50], [25.91, 20.62, 74]).box([22, 20, 50], [22.12, 21.3, 58], 'graphite').box([21.98, 21.3, 50], [22.14, 21.38, 58], 'brass').box([25.92, 19.7, 50], [26, 20.02, 74], 'brass').box([25.96, 19.4, 50], [26, 19.5, 74], 'glow');
    b.carve([22, 8, 59], [28, 11, 62]).paint('-y', [6, 17, 60], [22, 18, 61], 'glow').paint('-y', [6, 17, 72], [22, 18, 73], 'glow').paint('-y', [23, 26, 52], [24, 27, 72], 'glow').paint('-y', [16, 29, 42], [18, 30, 74], 'glow');
    greatWindow(b, '+x', 6, [42, 57], [12, 28], { ribs: [49.5], corner: 4 }); greatWindow(b, '+x', 6, [60, 75], [9, 16], { ribs: [64, 70], corner: 2 }); cutCorners(b, 'x', 25.6, 50, 74, 20, 27, 2, 0.5, 'top'); liftFrame(b, 8.6, 8, 67);
    b.light({ kind: 'spot', pos: [10, 17, 67], dir: [0, -1, 0], angle: 38, color: '#f2fff4', intensity: 90 }).light({ kind: 'spot', pos: [30.5, 20, 61], dir: [0.2, -1, 0], angle: 22, color: '#ffffff', intensity: 90 }).light({ kind: 'spot', pos: [38, 22, 66.5], dir: [-0.5, -1, 0], angle: 14, color: '#ffffff', intensity: 60 })
      .light({ kind: 'spot', pos: [38, 24, 20], dir: [-1, -0.7, 0], angle: 46, color: '#f2fff4', intensity: 160 }).light({ kind: 'spot', pos: [16, 19, 20], dir: [-1, -0.55, 0], angle: 50, color: '#ffffff', intensity: 60 });
    // the gate of the hall stands right behind the bolts: with room between the two, bolts that come back would lock somebody in
    b.add(
      { type: 'door', id: 'gateS', box: { min: [12, 8, 37.8], max: [16, 12, 38.2] }, through: 'z', when: 'l3' }, { type: 'door', id: 'gateH', box: { min: [52, 8, 42], max: [55, 12, 42.4] }, through: 'z', when: 'l3' }, { type: 'door', id: 'gateV', box: { min: [24.8, 8, 59], max: [25.2, 11, 62] }, through: 'x', when: 'open' },
      { type: 'pedestal', id: 'open', pos: [30.8, 8, 62], dir: '+y' }, { type: 'exit', id: 'exit', pos: [9, 8, 67], dir: '+x', when: 'open' },
      { type: 'checkpoint', id: 'cp_maze', box: { min: [52, 8, 46], max: [56, 12, 76] }, pos: [54, 8, 49], yaw: 180, repeat: true }, { type: 'checkpoint', id: 'cp_cell', box: { min: [28, 8, 58], max: [33, 11, 64] }, pos: [29.5, 8, 60.5], yaw: 270 },
      { type: 'sign', id: 'num', pos: [14, 17.6, 36], dir: '-z', icon: 'number', size: 3 }, { type: 'sign', id: 'num2', pos: [40, 18.5, 42], dir: '-z', icon: 'number', size: 7 },
      { type: 'sign', id: 's_g', pos: [58.2, 10.6, 41.6], dir: '-z', icon: 'exit', size: 1.6 }, { type: 'sign', id: 's_v', pos: [24, 24, 74], dir: '-z', icon: 'rift', size: 1.6 }, { type: 'sign', id: 's_end', pos: [33.5, 8.02, 66.5], dir: '+y', icon: 'rift', size: 2 }, { type: 'sign', id: 's_open', pos: [30.8, 9.9, 64], dir: '-z', icon: 'exit', size: 1 },
    );
  },
});
