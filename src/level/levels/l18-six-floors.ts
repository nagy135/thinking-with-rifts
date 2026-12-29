import type { Dir, EntityDef, LevelDef, Mat, Vec3 } from '../types';
import { ACT4 } from '../themes';
import { greatWindow } from '../window';

// The room is a die seen from inside. Every side is a floor and carries its number in light: ground 1 (its one pip is the white patch),
// north 2, west 3, east 4, south 5, top 6. A plumb bob, forty metres of it, hangs in the middle over the one white patch in the ground, with a door in its tip.
const all = 'be & bs & bw';
const def: LevelDef = {
  id: 'l18', index: 18, title: 'Six Floors', tagline: 'Down is down. Down is down. Down is... where are you going?',
  theme: ACT4, size: [68, 68, 79], riftGravity: true, spawn: { pos: [34, 4, 73], yaw: 0, pitch: 30 }, par: { time: 150, rifts: 8 },
  hints: [
    'Three buttons, three weights, and one of the buttons takes a way away from you. Which weight has to wait until the end, and where should you be standing by then?',
    'The button on the side with three lights shuts the gate, and the recess behind it is your only way off the ground. Be off the ground before you press it.',
    'With two buttons down, fire at the patch in the ground from the side with two lights, then walk into the recess behind the gate: you fall to that side, and the third cube is there. Drop it through the framed patch in that side and out of the one in the side with four lights. Then move that second rift to the patch in the ground, right under the tip of the weight, and follow through the same hole.',
  ],
  hintsLater: { when: 'hatch', hints: [
    'The weight has opened its tip, and the tip looks straight down at the lit patch in the ground. Which way would you have to fall to get in?',
    'You have to fall up, out of the patch in the ground. Whoever stands on the side with two lights can do that: step into a patch there and come out down here. Whoever stands on the ground has pressed the last button too early.',
    'On the side with two lights, one rift belongs in the framed patch there and the other one in the lit patch in the ground, right under the tip. Drop into the near one and you fall up into the weight. If you are on the ground, the third weight has shut the gate too early: fetch it back through the rift that brought it there, or start the chamber again, and press that button last.',
  ] },
  build(b) {
    b.carve([4, 4, 4], [64, 64, 64], { floor: 'graphite', ceil: 'hull', '+z': 'concrete', '-z': 'void', '+x': 'hull', '-x': 'graphite' });
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2) b.paint('-x', [63, 4 + i * 10, 4 + j * 10], [64, 14 + i * 10, 14 + j * 10], 'concrete');
    // white only where no wall-walker can reach it: a white ceiling next to a wall would be a way back off the ground
    b.paint('-y', [13, 63, 13], [55, 64, 55], 'ceramic');
    // the twelve edges of the die
    for (const [d, lo, hi] of [['+x', [4, 9, 4], [5, 63, 5]], ['-x', [63, 4, 4], [64, 63, 5]], ['+x', [4, 4, 63], [5, 63, 64]], ['-x', [63, 4, 63], [64, 63, 64]],
      ['+z', [5, 63, 4], [63, 64, 5]], ['-z', [5, 63, 63], [63, 64, 64]], ['+x', [4, 63, 5], [5, 64, 63]], ['-x', [63, 63, 5], [64, 64, 63]],
      ['+y', [5, 4, 4], [63, 5, 5]], ['+y', [4, 4, 5], [5, 5, 50]], ['+y', [63, 4, 5], [64, 5, 63]], ['+y', [5, 4, 63], [28, 5, 64]], ['+y', [40, 4, 63], [63, 5, 64]]] as [Dir, Vec3, Vec3][]) b.paint(d, lo, hi, 'glow');
    // entrance canyon, cut into the south side
    b.carve([28, 4, 64], [40, 42, 77], { floor: 'graphite', ceil: 'glow', walls: 'hull', '-z': 'void' });
    for (const y of [10, 20, 30]) for (const [x0, x1] of [[28, 28.3], [39.7, 40]]) b.box([x0, y, 64], [x1, y + 0.35, 77], 'brass');
    b.paint('+x', [28, 4, 64], [29, 42, 65], 'glow').paint('-x', [39, 4, 64], [40, 42, 65], 'glow');

    // the bob: sixteen facets round a hollow brass weight. Profile from the tip to the cap as [radius, height]
    const seg = 16, half = Math.tan(Math.PI / seg), S = [15, 0, 1], W3 = [11, 12, 13]; // facet 0 looks south (+z), 4 east, 8 north, 12 west
    const course = (r0: number, y0: number, r1: number, y1: number, mat: Mat = 'brass', thick = 0.3, only?: number[], skip: number[] = []) => {
      const dr = r1 - r0, dy = y1 - y0, L = Math.hypot(dr, dy), r = (r0 + r1) / 2;
      for (let k = 0; k < seg; k++) { if (only ? !only.includes(k) : skip.includes(k)) continue; const a = k * 2 * Math.PI / seg; b.panel([34 + r * Math.sin(a), (y0 + y1) / 2, 34 + r * Math.cos(a)], a * 180 / Math.PI, -Math.asin(dr / L) * 180 / Math.PI, 2 * Math.max(r0, r1) * half, L, mat, thick); }
    };
    const run = (p: [number, number][]) => { for (let i = 0; i + 1 < p.length; i++) course(...p[i], ...p[i + 1]); };
    run([[3.2, 12], [4.9, 14.8], [7.4, 19], [11, 25]]);                                     // cone
    course(11, 25, 11, 41, 'brass', 0.3, undefined, S); course(11, 25, 11, 31, 'brass', 0.3, S); course(11, 39, 11, 41, 'brass', 0.3, S); // body, open for the window
    run([[11, 41], [10.2, 44], [8, 46.6], [4.6, 48.3], [1.6, 49]]);                             // shoulders
    course(1.6, 49, 1.6, 51.2, 'graphite'); b.box([33, 51.2, 33], [35, 51.5, 35], 'brass').box([33.75, 51.5, 33.75], [34.25, 64, 34.25], 'brass'); // collar and line
    course(11.09, 24.8, 11.09, 25.3, 'graphite', 0.12); course(11.09, 40.7, 11.09, 41.2, 'graphite', 0.12);
    course(11.06, 28, 11.06, 40, 'ceramic', 0.08, W3); course(11.06, 25.6, 11.06, 29.4, 'ceramic', 0.08, S);
    // the rim that holds the square hatch in the round tip
    for (const s of [-1, 1]) for (const [u0, u1, h] of [[2.2, 2.6, 2.2], [2.6, 3.05, 1.6]]) {
      const lo = Math.min(s * u0, s * u1), hi = Math.max(s * u0, s * u1); b.box([34 + lo, 12.4, 34 - h], [34 + hi, 13, 34 + h], 'glow').box([34 - h, 12.4, 34 + lo], [34 + h, 13, 34 + hi], 'glow');
    }
    // shaft, with rings of light, and the last room with its window over everything
    b.fill([27, 25, 27], [41, 41, 41], 'graphite');
    b.carve([31, 25, 31], [37, 40, 37], { walls: 'hull', floor: 'hull', ceil: 'brass' });
    for (const y of [26, 30, 34, 38]) for (const d of ['+x', '-x', '+z', '-z'] as const) b.paint(d, [31, y, 31], [37, y + 1, 37], 'glow');
    b.carve([28, 30, 37], [40, 40, 41], { floor: 'graphite', ceil: 'brass', walls: 'concrete' }).paint('-y', [29, 39, 38], [39, 40, 39], 'glow');
    b.box([27.7, 29.7, 41], [40.3, 30, 43.2], 'graphite').box([27.7, 40, 41], [40.3, 40.3, 43.2], 'brass').box([27.7, 30, 41], [28, 40, 43.2], 'brass').box([40, 30, 41], [40.3, 40, 43.2], 'brass');
    b.box([28, 30, 43], [40, 31, 43.2], 'brass').box([28, 39, 43], [40, 40, 43.2], 'brass').glass([28, 31, 43.02], [40, 39, 43.17]);

    // one great window behind the weight. The floor lines cross it, so it is a floor as well
    greatWindow(b, '+z', 4, [18, 62], [6, 62], { corner: 9 });

    // pips
    const N = [16, 34, 52], pip = (d: '+x' | '-x' | '-y' | '+z' | '-z', u: number, v: number, m: Mat = 'glow') => {
      const c = { '+x': [4, u, v], '-x': [63, u, v], '-y': [u, 63, v], '+z': [u, v, 4], '-z': [u, v, 63] }[d] as Vec3, k = 'xyz'.indexOf(d[1]);
      const lo = c.map((q, i) => i === k ? q : q - 2) as Vec3, hi = c.map((q, i) => i === k ? q + 1 : q + 2) as Vec3; b.paint(d, lo, hi, m);
    };
    pip('+z', N[0], N[2]); pip('+z', N[2], N[0]);
    for (const n of N) pip('+x', n, n);
    for (const u of [N[0], N[2]]) for (const v of [N[0], N[2]]) { pip('-x', u, v); pip('-z', u, v); }
    b.paint('-z', [32, 32, 76], [36, 36, 77], 'glow');
    for (const u of [N[0], N[2]]) for (const v of N) pip('-y', u, v, 'brass');
    // the one on the ground
    // a broad dark apron with a slim line of light round it, so that the patch is the one white thing down there, from sixty metres too
    for (const [x0, z0, x1, z1] of [[30, 30, 38, 30.25], [30, 37.75, 38, 38], [30, 30.25, 30.25, 37.75], [37.75, 30.25, 38, 37.75]]) b.box([x0, 4, z0], [x1, 4.04, z1], 'glow');

    // patches. Each takes exactly one rift; the L shape takes it standing or lying
    const bar = (lo: Vec3, hi: Vec3) => b.box(lo, hi, 'brass');
    // the one on the ground is a plain square of 2.7 m, in the middle under the hatch: a rift fits at any roll, a second one (2.8 m side by side) does not
    b.paint('+y', [32, 4, 32], [36, 5, 36], 'ceramic');
    for (const [x0, z0, x1, z1] of [[31.2, 31.2, 36.8, 32.65], [31.2, 35.35, 36.8, 36.8], [31.2, 32.65, 32.65, 35.35], [35.35, 32.65, 36.8, 35.35]]) bar([x0, 4, z0], [x1, 4.05, z1]);
    b.carve([2, 4, 55], [4, 8, 59], { walls: 'graphite', ceil: 'glow' }).carve([1, 4, 56], [2, 7, 58], { walls: 'graphite' });
    bar([2, 4, 56], [2.2, 6.75, 56.25]); bar([2, 4, 57.75], [2.2, 6.75, 58]); bar([2, 6.5, 56.25], [2.2, 6.75, 57.75]);
    b.paint('-x', [63, 30, 12], [64, 33, 15], 'ceramic').paint('-x', [63, 32, 12], [64, 33, 13], 'graphite');
    bar([63.8, 29.8, 12.3], [64, 30, 15.2]); bar([63.8, 30, 15], [64, 32.7, 15.2]); bar([63.8, 32.5, 13.3], [64, 32.7, 15]); bar([63.8, 31.5, 13.3], [64, 32.5, 13.5]); bar([63.8, 31.5, 12.3], [64, 31.7, 13.3]); bar([63.8, 30, 12.3], [64, 31.5, 12.5]);
    b.paint('+z', [12, 20, 4], [14, 23, 5], 'ceramic');
    bar([12, 20, 4], [14, 20.25, 4.04]); bar([12, 22.75, 4], [14, 23, 4.04]); bar([12, 20.25, 4], [12.25, 22.75, 4.04]); bar([13.75, 20.25, 4], [14, 22.75, 4.04]);
    // the approach: Z is only as wide as a rift, so it has to be fired at from its short end
    for (const x of [11.8, 14]) b.box([x, 23, 4], [x + 0.2, 31, 4.06], 'brass').box([x, 12, 4], [x + 0.2, 20, 4.06], 'brass');
    b.fill([4, 4, 50], [20, 10, 52], { top: 'brass', sides: 'graphite' });
    // sockets facing the patches
    b.paint('-x', [63, 4, 55], [64, 8, 59], 'glow').paint('+x', [4, 29, 11], [5, 34, 16], 'glow').paint('-z', [10, 19, 63], [16, 24, 64], 'glow');

    // Mesh chutes from each patch to its socket. Shots pass, weights do not: a careless drop still arrives, sixty metres later.
    // Wide all the way, then a brass funnel, then a throat. Its first metres are closed to calm the weight down, the last ones open so that whoever flies along can climb out.
    const W = 2.6, N1 = 1.35, g = 0.1;
    const chute = (axis: 'x' | 'z', s: 1 | -1, end: number, y: number, v: number, from: { top: number; low: number | null; side: number; view?: number }, gap?: [number, number]) => {
      const B = (kind: 'grate' | 'brass', a0: number, a1: number, y0: number, y1: number, v0: number, v1: number) => {
        const lo = Math.min(a0, a1), hi = Math.max(a0, a1); const mn: Vec3 = axis === 'x' ? [lo, y0, v0] : [v0, y0, lo], mx: Vec3 = axis === 'x' ? [hi, y1, v1] : [v1, y1, hi];
        if (kind === 'grate') b.grate(mn, mx); else b.box(mn, mx, 'brass');
      };
      const floor = from.low === null, lowW = floor ? N1 : W, k = end - s * 9, t = end - s * 7.75;
      const run = (a0: number, f: (a: number, c: number) => void) => { if (gap && (gap[0] - a0) * s > 0) { f(a0, gap[0]); f(gap[1], k); } else f(a0, k); };
      run(from.top, (a, c) => B('grate', a, c, y + W, y + W + g, v - W, v + W)); if (!floor) run(from.low!, (a, c) => B('grate', a, c, y - W - g, y - W, v - W, v + W));
      for (const q of [-1, 1]) run(q > 0 ? from.view ?? from.side : from.side, (a, c) => B('grate', a, c, y - lowW, y + W, q < 0 ? v - W - g : v + W, q < 0 ? v - W : v + W + g));
      // funnel
      const m = (W + N1) / 2, mid = (k + t) / 2, at = (yy: number, vv: number): Vec3 => axis === 'x' ? [mid, yy, vv] : [vv, yy, mid], yaw = (na: number, nv: number) => (axis === 'x' ? Math.atan2(na, nv) : Math.atan2(nv, na)) * 180 / Math.PI;
      b.panel(at(y + m, v), yaw(-s, 0), -45, 2 * W, 1.85, 'brass', 0.1); if (!floor) b.panel(at(y - m, v), yaw(-s, 0), 45, 2 * W, 1.85, 'brass', 0.1);
      for (const q of [-1, 1]) b.panel(at(floor ? y + (W - N1) / 2 : y, v + q * m), yaw(-s, -q), 0, 1.85, floor ? W + N1 : 2 * W, 'brass', 0.1);
      // throat; the high side is open above a sill
      B('grate', t, end, y + N1, y + N1 + g, v - N1, v + N1); if (!floor) B('grate', t, end, y - N1 - g, y - N1, v - N1, v + N1);
      B('grate', t, end, y - N1, y + N1, v - N1 - g, v - N1); for (const [a, c] of [[t, end - s * 2.9], [end - s * 0.9, end]]) B('grate', a, c, y - N1, y + N1, v + N1, v + N1 + g);
      // rings
      const r = W + 0.12, r2 = r + 0.2, low = floor ? y - N1 : y - r2;
      for (let a = from.side; (k - a) * s > -0.3; a += s * 8.4) { if (gap && (a - gap[0]) * s > -0.3 && (a - gap[1]) * s < 0) continue; const c = a + s * 0.25; B('brass', a, c, y + r, y + r2, v - r2, v + r2); if (!floor) B('brass', a, c, y - r2, y - r, v - r2, v + r2); B('brass', a, c, low, y + r, v - r2, v - r); B('brass', a, c, low, y + r, v + r, v + r2); }
    };
    chute('x', 1, 64, 5.35, 57, { top: 4, low: null, side: 7.4 }, [30, 37]); // J to the east, with a passage in front of the entrance
    chute('x', -1, 4, 31.25, 13.7, { top: 63.8, low: 63.8, side: 63.8 });      // X to the west
    chute('z', 1, 64, 21.5, 13, { top: 6.4, low: 6.4, side: 4, view: 10 });              // Z to the south; its gateway shows from which side the patch takes a shot. The side toward the weight starts later (view), so that whoever stands here sees the patch in the ground without mesh
    // floor lines on every side (not in the corner fields, where they would catch somebody falling): the same grid for whoever stands on it
    for (const q of [25, 43]) {
      b.box([4, q, 4], [59.5, q + 0.2, 4.08], 'brass').box([q, 4, 4], [q + 0.2, 64, 4.08], 'brass');
      b.box([4, 4, q], [4.08, 64, q + 0.2], 'brass').box([4, q, 4], [4.08, q + 0.2, 59.5], 'brass');
      b.box([63.92, 4, q], [64, 64, q + 0.2], 'graphite').box([63.92, q, 8.5], [64, q + 0.2, 64], 'graphite');
      b.box([4, 63.92, q], [64, 64, q + 0.2], 'brass').box([q, 63.92, 4], [q + 0.2, 64, 64], 'brass');
    }
    for (const x of [14, 54]) for (const z of [14, 54]) for (const y of [15, 53]) b.light({ kind: 'point', pos: [x, y, z], color: '#e8ecff', intensity: 160, radius: 1 });
    // the weight is the star of the room: light from the entrance and from high on the left, nothing on the walls behind it
    b.light({ kind: 'spot', pos: [34, 9, 70], dir: [0, 0.52, -0.85], angle: 20, color: '#fff0d4', intensity: 1900 }).light({ kind: 'spot', pos: [8, 54, 60], dir: [0.66, -0.4, -0.64], angle: 22, color: '#dfe8ff', intensity: 1300 });
    b.light({ kind: 'spot', pos: [34, 11.8, 34], dir: [0, -1, 0], angle: 20, color: '#ffffff', intensity: 420 });

    b.add(
      { type: 'cube', id: 'c1', kind: 'weighted', pos: [31, 4.4, 52] }, { type: 'cube', id: 'c2', kind: 'weighted', pos: [37, 4.4, 52] },
      { type: 'cube', id: 'c3', kind: 'weighted', pos: [44, 20, 4.4], down: '-z' },
      { type: 'button', id: 'be', pos: [64, 5.35, 57], dir: '-x', accepts: 'cube' }, { type: 'button', id: 'bs', pos: [13, 21.5, 64], dir: '-z', accepts: 'cube' }, { type: 'button', id: 'bw', pos: [4, 31.25, 13.7], dir: '+x', accepts: 'cube' },
      { type: 'door', id: 'hatch', box: { min: [31.8, 12.5, 31.8], max: [36.2, 12.9, 36.2] }, through: 'y', when: all },
      { type: 'door', id: 'gate', box: { min: [3.6, 4, 55], max: [4, 8, 59] }, through: 'x', when: '!bw' },
      // the patch behind the gate is a plate that shifts when the gate shuts, so no rift can stay open in there and trap anyone
      { type: 'mover', id: 'plate', size: [1, 3, 2], from: [1, 4, 56], to: [1.2, 4, 56], speed: 1, mat: 'ceramic', when: 'bw' },
      { type: 'plumb', id: 'plNE', box: { min: [60, 4, 4], max: [64, 64, 8] }, down: '-y' }, { type: 'plumb', id: 'plSW', box: { min: [4, 4, 60], max: [8, 64, 64] }, down: '-y' },
      { type: 'plumb', id: 'plS', box: { min: [28, 4, 74], max: [40, 42, 77] }, down: '-y' },
      { type: 'plumb', id: 'plX', box: { min: [27, 30, 38.5], max: [41, 40, 43] }, down: '-y' },
      // when the third weight lands the bob lights up: dust falls upwards in the shaft, four beams reach for the four walls
      { type: 'plumb', id: 'rise', box: { min: [31, 26, 31], max: [37, 39, 37] }, down: '+y', when: all },
      { type: 'bridge', id: 'rayW', pos: [22.94, 39, 34], dir: '-x', side: 'z', when: all }, { type: 'bridge', id: 'rayE', pos: [45, 39, 34], dir: '+x', side: 'z', when: all },
      { type: 'bridge', id: 'rayN', pos: [34, 39, 23], dir: '-z', side: 'x', when: all }, { type: 'bridge', id: 'rayS', pos: [34, 27.5, 45.06], dir: '+z', side: 'x', when: all },
      // and four lamps rise out of the ground round the patch under it
      ...[[30, 30], [37.6, 30], [30, 37.6], [37.6, 37.6]].map(([x, z], i): EntityDef => ({ type: 'mover', id: `lamp${i}`, size: [0.4, 5, 0.4], from: [x, -1.05, z], to: [x, 4, z], speed: 4, mat: 'glow', when: all })),
      { type: 'exit', id: 'exit', pos: [29.2, 30, 40.4], dir: '+x' },
      // on the ground with the gate shut: say so at once (away from the patch, where somebody falling up passes)
      { type: 'trigger', id: 'shut1', box: { min: [8, 4, 8], max: [28, 6.5, 60] }, when: 'bw & !shut2', toast: 'The gate stays shut now. No way off the ground left? {restart} starts the chamber again.' },
      { type: 'trigger', id: 'shut2', box: { min: [40, 4, 8], max: [60, 6.5, 60] }, when: 'bw & !shut1', toast: 'The gate stays shut now. No way off the ground left? {restart} starts the chamber again.' },
      { type: 'trigger', id: 'say1', when: 'bs & be', say: 'l18_mid2' }, { type: 'trigger', id: 'say2', box: { min: [4, 8, 4], max: [60, 60, 6] }, say: 'l18_mid' },
      { type: 'trigger', id: 'say3', when: all, say: 'l18_open' }, { type: 'trigger', id: 'say4', box: { min: [27, 30, 37], max: [41, 33, 43] }, say: 'l18_top' },
      { type: 'sign', id: 'num', pos: [28, 7.5, 71], dir: '+x', icon: 'number', size: 3 },
      { type: 'sign', id: 's_c', pos: [40, 7, 70], dir: '-x', icon: 'cube', size: 1.6 }, { type: 'sign', id: 's_b', pos: [40, 7, 67.6], dir: '-x', icon: 'button', size: 1.6 },
      { type: 'sign', id: 's_j', pos: [4, 9.4, 57], dir: '+x', icon: 'gravity', size: 1.8 }, { type: 'sign', id: 's_ne', pos: [64, 6.5, 10], dir: '-x', icon: 'plumb', size: 1.8 }, { type: 'sign', id: 's_sw', pos: [4, 14, 62], dir: '+x', icon: 'plumb', size: 1.8 },
      { type: 'sign', id: 's_w', pos: [4, 35.4, 13.7], dir: '+x', icon: 'button', size: 1.6 }, { type: 'sign', id: 's_e', pos: [64, 9, 57], dir: '-x', icon: 'button', size: 1.6 }, { type: 'sign', id: 's_s', pos: [17, 21.5, 64], dir: '-z', icon: 'button', size: 1.6 },
      { type: 'sign', id: 's_z', pos: [16, 21.5, 4], dir: '+z', icon: 'gravity', size: 1.6 },
      // each floor is lived in
      { type: 'prop', id: 'p1', model: 'bench', pos: [46, 4, 40], yaw: -90 }, { type: 'prop', id: 'p2', model: 'planter', pos: [46, 4, 37], yaw: -90 },
      { type: 'prop', id: 'p3', model: 'arch', pos: [34, 14, 4], dir: '+z' }, { type: 'prop', id: 'p4', model: 'bench', pos: [40, 32, 4], dir: '+z' }, { type: 'prop', id: 'p5', model: 'plant', pos: [24, 30, 4], dir: '+z' },
      { type: 'prop', id: 'p6', model: 'arch', pos: [4, 34, 24], dir: '+x' }, { type: 'prop', id: 'p7', model: 'desk', pos: [4, 40, 40], dir: '+x' }, { type: 'prop', id: 'p8', model: 'planter', pos: [4, 26, 48], dir: '+x' },
      { type: 'prop', id: 'p9', model: 'arch', pos: [64, 34, 40], dir: '-x' }, { type: 'prop', id: 'p10', model: 'bench', pos: [64, 28, 30], dir: '-x' }, { type: 'prop', id: 'p11', model: 'planter', pos: [64, 44, 30], dir: '-x' },
      { type: 'prop', id: 'p12', model: 'arch', pos: [22, 40, 64], dir: '-z' }, { type: 'prop', id: 'p13', model: 'bench', pos: [48, 34, 64], dir: '-z' },
      { type: 'prop', id: 'p14', model: 'arch', pos: [46, 64, 26], dir: '-y' }, { type: 'prop', id: 'p15', model: 'bench', pos: [22, 64, 26], dir: '-y' },
      { type: 'prop', id: 'bob', model: 'plumbbob', pos: [38, 40, 41.4], dir: '-y' }, { type: 'prop', id: 'chair', model: 'chair', pos: [38.8, 30, 40], yaw: -30 },
    );
  },
  *solution(b) {
    const Y: Vec3 = [34.1, 4, 34], J: Vec3 = [2, 5.2, 57], X: Vec3 = [64, 30.8, 14], Z: Vec3 = [13, 21.5, 4];
    // two weights from the ground: one south, one east
    yield* b.walk([32.2, 4, 53.6]); yield* b.grab('c1'); yield* b.walk([34.2, 4, 40]);
    yield* b.shoot('a', Y, 0.6); yield* b.shoot('b', Z, 0.4);
    yield* b.walk([34.1, 4, 35.85]); yield* b.look([34.1, 4, 34]); yield* b.wait(0.4); yield* b.drop(); yield* b.until(() => b.on('bs'), 'south button', 8);
    yield* b.walk([37, 4, 50.4]); yield* b.grab('c2'); yield* b.walk([34, 4, 58]); yield* b.shoot('b', J, 0.5);
    yield* b.walk([34.1, 4, 35.85]); yield* b.look([34.1, 4, 34]); yield* b.wait(0.4); yield* b.drop(); yield* b.until(() => b.on('be'), 'east button', 8);
    // north floor
    yield* b.walk([37.5, 4, 34]); yield* b.walk([34.1, 4, 28]); yield* b.shoot('a', Y, 0.6);
    yield* b.walk([28, 4, 36]); yield* b.walk([23, 4, 50]); yield* b.walk([21, 4, 53.2]); yield* b.walk([5.8, 4, 53.4]); yield* b.walk([5.8, 4, 57]); yield* b.enter('b'); yield* b.land();
    yield* b.walk([42, 20, 4]); yield* b.grab('c3'); yield* b.walk([20, 27, 4]); yield* b.walk([13, 27, 4]);
    yield* b.shoot('a', Z, 0.4); yield* b.shoot('b', X, 0.6);
    yield* b.walk([13, 23, 4]); yield* b.look([13, 21.5, 4]); yield* b.wait(0.4); yield* b.drop(); yield* b.until(() => b.on('bw'), 'west button', 8); yield* b.wait(1.5);
    yield* b.shoot('b', Y, 0.8); yield* b.enter('a'); yield* b.land();
    yield* b.walk([34, 40, 40], { run: true }); yield* b.land(); yield* b.exit();
  },
};
export default def;
