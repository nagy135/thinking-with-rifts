import type { LevelDef } from '../types';
import { ACT4 } from '../themes';
import { greatWindow } from '../window';

// Three shrines on three different floors: west wall, ceiling, and the lift door in the east wall. At the end two cubes and you each
// stand upright on one of them. Every patch faces the shrine a fall out of it should reach.
const def: LevelDef = {
  id: 'l14', index: 14, title: 'Let Go', tagline: 'The cube is not lost. It has simply formed an opinion.',
  theme: ACT4, size: [70, 42, 44], riftGravity: true, spawn: { pos: [9, 2, 18], yaw: -90 }, par: { time: 70, rifts: 5 },
  hints: [
    'Count who needs to be where. Do you all need the same floor?',
    'A cube falling through a rift takes its own new down. You can stay behind.',
    'Link the framed patch in the floor with the one at the open end of the long lying cage and drop a cube into the floor: it falls along the cage onto the plates. Then link the floor with the framed patch on the wall with the number, and fall through with the other cube. You now stand on the wall with the lift door. Link the patch beside you there with the floor again and drop the cube in: it falls to the ceiling.',
  ],
  build(b) {
    b.defaults = { floor: 'hull', ceil: 'hull', walls: 'hull' };
    b.carve([6, 2, 2], [54, 36, 40]);
    b.carve([5, 19, 27], [6, 23, 31], { walls: 'brass', floor: 'brass', ceil: 'brass' });   // west shrine, faces P3
    b.carve([26, 36, 17], [30, 37, 21], { walls: 'brass', ceil: 'brass' });                  // ceiling shrine, above P1
    b.carve([54, 27, 9], [64, 31, 13], { walls: 'graphite', floor: 'brass', ceil: 'graphite' }); // goal mouth
    b.carve([58, 27, 13], [64, 31, 24], { walls: 'graphite', floor: 'brass', ceil: 'graphite' });
    b.paint('-y', [55, 30, 10], [62, 31, 12], 'glow').paint('-y', [60, 30, 15], [61, 31, 23], 'glow').paint('-x', [63, 27, 9], [64, 31, 24], 'brass');

    // one great window along the whole left side, and a glazed roof round the ceiling shrine
    greatWindow(b, '+z', 2, [13, 53], [5, 27], { ribs: [26, 40], corner: 5 });
    b.paint('-y', [7, 35, 3], [19, 36, 39], 'void').paint('-y', [37, 35, 13], [53, 36, 39], 'void');

    // patches: one rift each, any roll (3x3 with one brass corner)
    b.paint('+y', [26, 2, 18], [29, 3, 21], 'ceramic').paint('+y', [26, 2, 20], [27, 3, 21], 'brass');
    b.paint('+x', [6, 8, 8], [7, 11, 11], 'ceramic').paint('+x', [6, 10, 10], [7, 11, 11], 'brass');
    b.paint('-x', [53, 20, 28], [54, 23, 31], 'ceramic').paint('-x', [53, 22, 30], [54, 23, 31], 'brass');

    // signal lines from the lift door: over the ceiling to one shrine, round the north side to the other
    b.paint('-x', [53, 31, 11], [54, 36, 12], 'brass').paint('-y', [31, 35, 11], [54, 36, 12], 'brass').paint('-y', [30, 35, 11], [31, 36, 20], 'brass');
    b.paint('-x', [53, 28, 2], [54, 29, 8], 'brass').paint('+z', [6, 28, 2], [54, 29, 3], 'brass').paint('+x', [6, 28, 2], [7, 29, 30], 'brass').paint('+x', [6, 24, 29], [7, 28, 30], 'brass');

    // Light frames round each shrine's floor
    const ringX = (dir: '+x' | '-x', at: number, y0: number, y1: number, z0: number, z1: number) => b.paint(dir, [at, y0, z0], [at + 1, y0 + 1, z1], 'glow').paint(dir, [at, y1 - 1, z0], [at + 1, y1, z1], 'glow').paint(dir, [at, y0, z0], [at + 1, y1, z0 + 1], 'glow').paint(dir, [at, y0, z1 - 1], [at + 1, y1, z1], 'glow');
    const ringY = (dir: '+y' | '-y', at: number, x0: number, x1: number, z0: number, z1: number) => b.paint(dir, [x0, at, z0], [x1, at + 1, z0 + 1], 'glow').paint(dir, [x0, at, z1 - 1], [x1, at + 1, z1], 'glow').paint(dir, [x0, at, z0], [x0 + 1, at + 1, z1], 'glow').paint(dir, [x1 - 1, at, z0], [x1, at + 1, z1], 'glow');
    ringX('+x', 6, 16, 26, 24, 34); ringY('-y', 35, 23, 33, 14, 24); ringX('-x', 53, 24, 34, 6, 16);
    for (const [d, z] of [['+z', 2], ['-z', 39]] as const) b.paint(d, [6, 2, z], [54, 3, z + 1], 'brass').paint(d, [6, 3, z], [54, 4, z + 1], 'glow'); // low on the walls: strips in the floor bleached it
    for (const y of [2, 13]) b.paint('+x', [6, y, 36], [7, y + 9, 37], 'glow');
    for (const z of [22, 36]) b.paint('-x', [53, 4, z], [54, 18, z + 1], 'glow');

    // horizon marks on the dark walls: a line of light with a thin line right BELOW it, every three metres, so that at arm's length something still says which way is up. Every second one is lit
    const mark = (axis: 'x' | 'z', at: number, side: 1 | -1, y: number, ...spans: [number, number][]) => { const lit = y % 6 === 1.5; for (const [u0, u1] of spans) for (const [h, w, m] of [[y, 0.05, lit ? 'glow' : 'brass'], [y - 0.24, 0.03, 'brass']] as const) { const p0 = Math.min(at, at + side * 0.03), p1 = Math.max(at, at + side * 0.03); if (axis === 'x') b.box([p0, h, u0], [p1, h + w, u1], m); else b.box([u0, h, p0], [u1, h + w, p1], m); } };
    for (const y of [7.5, 10.5, 13.5, 16.5, 19.5, 22.5, 25.5, 28.5, 31.5, 34.5]) {
      mark('z', 40, -1, y, [6.1, 53.9]);
      mark('x', 54, -1, y, ...(y < 19 ? [[2.4, 39.9]] : y < 24 ? [[2.4, 26.6], [31.3, 39.9]] : y < 34 ? [[18.6, 39.9]] : [[16.4, 39.9]]) as [number, number][]);
      mark('x', 6, 1, y, ...(y < 8 ? [[17, 39.9]] : y < 12 ? [[2.4, 7.6], [11.4, 39.9]] : y < 14 ? [[2.4, 27.5], [30.5, 39.9]] : y < 26 ? [[2.4, 23.8], [34.2, 39.9]] : [[2.4, 39.9]]) as [number, number][]);
    }
    // Four blades of light stand on each shrine floor, whichever way that floor points
    for (const s of [-3.2, 3.2]) for (const t of [-3.2, 3.2]) {
      const post = (o: [number, number, number], ax: 0 | 1, d: 1 | -1) => {
        // a slim fin with a blade of light on the edge that looks at the plates
        const seg = (z0: number, z1: number, r: number, e: number, m: 'brass' | 'glow') => { const lo: [number, number, number] = [o[0] - r, o[1] - r, o[2] + z0], hi: [number, number, number] = [o[0] + r, o[1] + r, o[2] + z1]; lo[ax] = Math.min(o[ax], o[ax] + d * e); hi[ax] = Math.max(o[ax], o[ax] + d * e); b.box(lo, hi, m); };
        const k = t > 0 ? 1 : -1; seg(-0.35, 0.35, 0.08, 5.6, 'brass'); seg(Math.min(-k * 0.35, -k * 0.43), Math.max(-k * 0.35, -k * 0.43), 0.05, 5.4, 'glow');
      };
      post([6, 21 + s, 29 + t], 0, 1); post([28 + s, 36, 19 + t], 1, -1); post([54, 29 + s, 11 + t], 0, -1);
    }
    // Each shrine floor is paved with four plates, so any spot of it counts.
    let n = 0; for (const s of [-0.8, 0.8]) for (const t of [-0.8, 0.8]) { n++; b.add({ type: 'button', id: `w${n}`, pos: [5, 21 + s, 29 + t], dir: '+x', accepts: 'cube' }, { type: 'button', id: `c${n}c`, pos: [28 + s, 37, 19 + t], dir: '-y', accepts: 'cube' }); }
    // Cages from each patch to the shrine it faces. A dropped cube always clips the rift's rim and wanders; the cage brings it home anyway.
    // Lattice, so you can shoot through, with room to walk under both ends.
    // Each end has a doorway, two at the floor: the north side at the east patch, the south side at the west shrine, south on the ceiling.
    const g = 0.1, OPEN = 45; // the lying cage stops short of the far patch, below and at the side: from the start you see the patch bare
    b.grate([6, 23, 27 - g], [54, 23 + g, 31 + g]).grate([6, 19 - g, 27 - g], [OPEN, 19, 31 + g]).grate([6, 19, 27 - g], [OPEN, 23, 27]).grate([8.3, 19, 31], [54, 23, 31 + g]);
    b.grate([26 - g, 4.1, 17 - g], [26, 36, 21 + g]).grate([30, 2, 17 - g], [30 + g, 36, 21 + g]).grate([26, 4.1, 17 - g], [30, 36, 17]).grate([26, 2, 21], [30, 33.7, 21 + g]);
    // the shrine doorways are narrow, so that people get out and cubes rarely do
    b.grate([6, 19, 31], [8.3, 20.2, 31 + g]).grate([6, 21.8, 31], [8.3, 23, 31 + g]);
    b.grate([26, 33.7, 21], [27.2, 36, 21 + g]).grate([28.8, 33.7, 21], [30, 36, 21 + g]);
    for (const x of [8.05, 20.4, 32.7, OPEN - 0.25]) for (const [y0, y1, z0, z1] of [[18.65, 18.9, 26.65, 31.35], [23.1, 23.35, 26.65, 31.35], [18.9, 23.1, 26.65, 26.9], [18.9, 23.1, 31.1, 31.35]]) b.box([x, y0, z0], [x + 0.25, y1, z1], 'brass');
    for (const y of [4.1, 13.8, 23.6, 33.45]) for (const [x0, x1, z0, z1] of [[25.65, 25.9, 16.65, 21.35], [30.1, 30.35, 16.65, 21.35], [25.9, 30.1, 16.65, 16.9], [25.9, 30.1, 21.1, 21.35]]) b.box([x0, y, z0], [x1, y + 0.25, z1], 'brass');
    // the way into the standing cage: open on two sides up to the first ring. Posts, a lit lintel and a lit threshold say so
    for (const [x, z] of [[25.65, 16.65], [25.65, 21.1], [30.1, 16.65]]) b.box([x, 2, z], [x + 0.25, 4.1, z + 0.25], 'brass');
    b.box([25.57, 4.12, 16.9], [25.65, 4.33, 21.1], 'glow').box([25.9, 4.12, 16.57], [30.1, 4.33, 16.65], 'glow').box([25.7, 2, 16.9], [25.85, 2.03, 21.1], 'glow').box([25.9, 2, 16.7], [30.1, 2.03, 16.85], 'glow');
    // brass frames round the patches
    b.box([25.85, 2, 17.85], [29.15, 2.06, 18], 'brass').box([25.85, 2, 21], [29.15, 2.06, 21.15], 'brass').box([25.85, 2, 18], [26, 2.06, 21], 'brass').box([29, 2, 18], [29.15, 2.06, 21], 'brass');
    b.box([53.9, 19.6, 27.6], [54, 20, 31], 'brass').box([53.9, 20, 27.6], [54, 23, 28], 'brass').box([53.9, 23, 27.6], [54, 23.15, 31.15], 'brass').box([53.9, 19.6, 31], [54, 23, 31.15], 'brass');
    b.box([6, 7.85, 7.85], [6.1, 8, 11.15], 'brass').box([6, 11, 7.85], [6.1, 11.15, 11.15], 'brass').box([6, 8, 7.85], [6.1, 11, 8], 'brass').box([6, 8, 11], [6.1, 11, 11.15], 'brass');
    // the floor is glass over a sunken orrery; the framed patch and its cage stand where the sun would be. Glass and bars are flush with the floor: nothing to trip a cube
    for (const [x0, x1, z0, z1] of [[14, 42, 5, 16], [14, 42, 22, 33], [14, 25, 16, 22], [31, 42, 16, 22]]) b.carve([x0, 1, z0], [x1, 2, z1], { floor: 'graphite', walls: 'graphite' });
    for (const [x0, x1, z0, z1] of [[14, 25, 5, 16], [14, 25, 16, 22], [14, 25, 22, 33], [31, 42, 5, 16], [31, 42, 16, 22], [31, 42, 22, 33], [25, 31, 5, 16], [25, 31, 22, 33]]) b.glass([x0 + 0.1, 1.9, z0 + 0.1], [x1 - 0.1, 2, z1 - 0.1]);
    for (const [z, w] of [[5, 0], [16, 1], [22, 1], [33, 0]] as const) for (const [x0, x1] of w ? [[14, 25], [31, 42]] : [[14, 42]]) b.box([x0, 1.8, z === 5 ? 5 : z - 0.1], [x1, 2, z === 33 ? 33 : z + 0.1], 'brass');
    for (const [x, w] of [[14, 0], [25, 1], [31, 1], [42, 0]] as const) for (const [z0, z1] of w ? [[5.1, 15.9], [22.1, 32.9]] : [[5.1, 32.9]]) b.box([x === 14 ? 14 : x - 0.1, 1.8, z0], [x === 42 ? 42 : x + 0.1, 2, z1], 'brass');
    const flat = (r: number, deg: number, w: number, h: number, y: number, m: 'brass' | 'glow' | 'hull', turn = 0) => b.panel([28 + r * Math.sin(deg * Math.PI / 180), y, 19 + r * Math.cos(deg * Math.PI / 180)], deg + turn, 90, w, h, m, 0.08);
    for (const [r, n, w, m] of [[6, 16, 0.16, 'glow'], [9, 16, 0.3, 'brass'], [12.6, 24, 0.2, 'glow']] as const) for (let i = 0; i < n; i++) flat(r, i * 360 / n, 2 * (r + w / 2) * Math.tan(Math.PI / n), w, 1.6, m);
    for (const [r, deg, s] of [[6, 215, 1.1], [9, 305, 2], [9, 80, 1.4], [12.6, 40, 2.6], [12.6, 245, 1.7], [12.6, 140, 2.1]]) {
      flat((r + 4) / 2, deg, 0.12, r - 4, 1.5, 'brass');
      for (const t of [0, 45, 90, 135]) { flat(r, deg, s, s * 0.414, 1.7 + t / 3e4, 'brass', t); flat(r, deg, s * 0.6, s * 0.248, 1.76 + t / 3e4, 'glow', t); } // four bars make an octagon
    }
    // plinth for the two cubes
    b.box([15.6, 2, 12.4], [18.4, 2.2, 17.6], 'brass');

    b.light({ kind: 'spot', pos: [27.5, 34, 19.5], dir: [0, -1, 0], angle: 9, color: '#ffffff', intensity: 2400 });
    b.light({ kind: 'spot', pos: [30, 21.5, 29.5], dir: [1, 0, 0], angle: 9, color: '#ffffff', intensity: 2600 });
    b.light({ kind: 'spot', pos: [28, 9.5, 9.5], dir: [-1, 0, 0], angle: 13, color: '#ffffff', intensity: 800 });
    b.light({ kind: 'spot', pos: [17, 20, 15], dir: [0, -1, 0], angle: 16, color: '#ffe6bf', intensity: 420 });
    b.light({ kind: 'spot', pos: [36, 27, 11], dir: [1, 0.08, 0], angle: 20, color: '#ffe6bf', intensity: 360 });

    b.add(
      { type: 'cube', id: 'c1', kind: 'weighted', pos: [17, 2.6, 13.6] }, { type: 'cube', id: 'c2', kind: 'weighted', pos: [17, 2.6, 16.4] },
      // signal relays, buried in the rock: true while any plate of a shrine is pressed
      { type: 'plumb', id: 'bw', box: { min: [3, 21, 29], max: [3.1, 21.1, 29.1] }, down: '-y', when: 'w1 | w2 | w3 | w4' }, { type: 'plumb', id: 'bc', box: { min: [28, 39, 19], max: [28.1, 39.1, 19.1] }, down: '-y', when: 'c1c | c2c | c3c | c4c' },
      { type: 'door', id: 'door', box: { min: [54.2, 27, 9], max: [54.6, 31, 13] }, through: 'x', when: 'bw & bc' },
      { type: 'plumb', id: 'plE', box: { min: [51, 2, 36], max: [54, 10, 40] }, down: '-y' },
      { type: 'plumb', id: 'plW', box: { min: [6, 2, 2], max: [9, 20, 6] }, down: '-y', when: '!bw' },
      { type: 'plumb', id: 'plC', box: { min: [10, 33, 32], max: [18, 36, 40] }, down: '-y', when: '!bc' },
      { type: 'plumb', id: 'plX', box: { min: [58, 27, 16], max: [64, 31, 24] }, down: '-y' },
      { type: 'exit', id: 'exit', pos: [61, 27, 22], dir: '-z', when: 'bw & bc' },
      { type: 'trigger', id: 'say_lift', when: 'say_ceiling & !bc', say: 'l14_lift' }, { type: 'trigger', id: 'say_west', when: 'bw', say: 'l14_mid' }, { type: 'trigger', id: 'say_ceiling', when: 'bc', say: 'l14_mid2' },
      { type: 'sign', id: 'num', pos: [6, 5.4, 15], dir: '+x', icon: 'number', size: 3.4 },
      { type: 'sign', id: 's_exit', pos: [54, 29, 17.4], dir: '-x', icon: 'exit', size: 1.8 },
      { type: 'sign', id: 's_cw', pos: [6, 14.6, 29], dir: '+x', icon: 'cube', size: 1.8 }, { type: 'sign', id: 's_cc', pos: [21.6, 36, 19], dir: '-y', icon: 'cube', size: 1.8 },
      { type: 'sign', id: 's_down', pos: [54, 6, 34.5], dir: '-x', icon: 'plumb', size: 1.6 },
      { type: 'prop', id: 'bob', model: 'plumbbob', pos: [42, 36, 33] },
    );
  },
  *solution(b) {
    yield* b.walk([14, 2, 19], { run: true }); yield* b.walk([22, 2, 19]);
    yield* b.shoot('a', [27.6, 2, 19.4], 0.9); yield* b.shoot('b', [54, 21.4, 29.4], 0.9);
    yield* b.walk([19, 2, 13.6]); yield* b.grab('c1'); yield* b.walk([20, 2, 18.5], { run: true }); const a = b.world.rifts.a.pos.clone(); yield* b.walk([a.x - 2.3, 2, a.z]); yield* b.look([a.x, 3, a.z]); yield* b.push(0, 0.12); yield* b.wait(0.2); yield* b.drop();
    yield* b.until(() => b.on('bw'), 'the west plate');
    yield* b.shoot('b', [6, 9.4, 9.4], 0.9);
    yield* b.walk([19, 2, 16.4]); yield* b.grab('c2'); yield* b.walk([20, 2, 18.5], { run: true }); yield* b.enter('a'); yield* b.land();
    yield* b.walk([54, 16.5, 20], { run: true }); yield* b.walk([54, 21.4, 25.6]); const s = b.world.rifts;
    yield* b.shoot('b', [54, 21.4, 29.4], 0.9); const q = s.b.pos.clone(); yield* b.walk([54, q.y, q.z - 2.3]); yield* b.look([53, q.y, q.z]); yield* b.push(0, 0.12); yield* b.wait(0.2); yield* b.drop();
    yield* b.until(() => b.on('bc'), 'the ceiling plate');
    yield* b.walk([54, 24.5, 20], { run: true }); yield* b.walk([54, 29, 16.4], { run: true }); yield* b.walk([54, 29, 11.5], { run: true }); yield* b.land();
    yield* b.walk([64, 29, 16.8], { run: true }); yield* b.land(); yield* b.exit();
  },
};
export default def;
