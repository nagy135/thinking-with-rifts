import type { Bot } from '../../sim/bot';
import type { LevelDef, Vec3 } from '../types';
import { ACT1 } from '../themes';
import { frame, gate } from '../parts';

/** walk onto a pad and wait for the landing */
function* pad(b: Bot, p: Vec3) { const w = b.walk(p, { timeout: 8 }); while (b.p.vel.y < 5) { if (w.next().done) break; yield; } b.stop(); yield* b.until(() => b.p.vel.y > 5, 'the pad'); yield* b.land(); }
/** step off a ledge at just the speed that drops you into rift a */
function* leap(b: Bot, edge: Vec3, yaw: number) {
  yield* b.walk(edge, { tol: 0.06 }); yield* b.face(yaw, 0);
  const a = b.world.rifts.a.pos, d = Math.hypot(a.x - b.p.pos.x, a.z - b.p.pos.z), t = Math.sqrt((b.feet.y - a.y) / 8);
  b.input.forward = Math.min(1, d / t / 5.5); for (let i = 0; i < 200 && (b.p.onGround || i < 3); i++) yield; b.stop(); yield* b.pass();
}

const def: LevelDef = {
  id: 'l01', index: 1, title: 'Charge Table', tagline: 'Please select a height appropriate to your ambitions.',
  theme: ACT1, size: [80, 33, 44], spawn: { pos: [6, 10, 21.5], yaw: 270 }, par: { time: 120, rifts: 4 },
  hints: ['Every flight here begins as a fall: from a numbered balcony, down inside the net, onto the white floor at its foot. The dotted curves on the wall carry the same numbers.', 'One rift on the white floor inside the net, one on the tilted white plate. After that only the height changes.', 'One rift on the white floor inside the net, one on the tilted white plate. Fetch the cube from balcony 10, carry it down to balcony 5 and drop it into the net.'],
  hintsLater: { when: 'btn', hints: ['The shutter in the far wall is open. The cube stays where it is. Your turn.', 'The table on the wall has three curves. Follow each to its end, and see which one arrives at the opening instead of the tray.', 'Leave both rifts where they are. Take the pads up to balcony 15 and step off into the net. Running or walking, you land on the rift.'] },
  build(b) {
    // ---- reception: a dark hall with a garden pit and one very large window. Only two places take a rift: a tall white corner across the pit, and a framed panel on this side
    b.carve([3, 10, 10], [22, 20, 33], { walls: 'graphite', ceil: 'graphite', floor: 'concrete' });
    b.paint('-x', [21, 10, 10], [22, 19, 13], 'ceramic').paint('+z', [17, 10, 10], [22, 19, 11], 'ceramic').box([16.8, 10, 10], [17, 19.2, 10.25], 'brass').box([17, 19, 10], [22, 19.2, 10.25], 'brass').box([21.75, 19, 10.25], [22, 19.2, 13], 'brass');
    b.paint('+x', [3, 10, 14], [4, 16, 19], 'ceramic'); frame(b, '+x', 3, [13.8, 19.2], [10, 16.2], { bar: 0.2 });
    b.carve([9, 7, 10], [16, 10, 33], { walls: 'graphite', floor: 'graphite' });
    b.stairs([12.6, 7, 10], 3, 3, '-x', 'brass');
    b.paint('+x', [9, 7, 13], [10, 8, 33], 'glow').paint('-x', [15, 7, 10], [16, 8, 33], 'glow');
    b.paint('+y', [8, 10, 10], [9, 11, 33], 'brass').paint('+y', [16, 10, 10], [17, 11, 33], 'brass');
    for (const z of [12, 17, 24, 29]) b.paint('-y', [4, 19, z], [21, 20, z + 2], 'glow');
    b.carve([22, 10, 13], [25, 20, 29]); b.glass([23.4, 10, 13], [23.6, 20, 29]);
    b.paint('+y', [22, 10, 13], [25, 11, 29], 'brass');
    for (const z of [13, 16.1, 26.7, 28.8]) b.box([23.3, 10, z], [23.7, 20, z + 0.2], 'brass');
    b.box([23.3, 15.9, 13], [23.7, 16.1, 29], 'brass');
    b.carve([22, 10, 30], [25, 13, 33], { walls: 'brass', ceil: 'glow' });

    // ---- the range
    b.carve([25, 2, 9], [74, 27, 33], { floor: 'concrete' }); // the pit is dry: a miss costs a walk up the stairs, not a life
    b.fill([25, 2, 9], [48, 6, 14]).fill([25, 2, 14], [39, 6, 19]).fill([25, 2, 19], [31, 6, 33]).stairs([31, 2, 23.8], 3, 4, '-z', 'brass');
    b.stairs([45, 6, 9], 3, 5, '-x', 'brass').stairs([29.8, 6, 30], 3, 4, '-x', 'brass');
    const slab = { top: 'graphite', bottom: 'glow', sides: 'brass' } as const;
    b.fill([27, 10, 9], [39, 11, 14], slab).fill([27, 15, 9], [35, 16, 14], slab).fill([31, 20, 9], [34, 21, 14], slab);
    // the breech: a white floor at the foot of a net. Whoever steps, runs or jumps off a balcony here slides down the net and lands on the same three metres. Shots pass; the sides are open at the bottom
    b.paint('+y', [32, 6, 14], [34, 7, 17], 'ceramic').grate([31.9, 6, 17], [34.1, 24, 17.12]).grate([31.9, 8.6, 14], [32, 24, 17]).grate([34, 8.6, 14], [34.1, 24, 17]);
    for (const x of [31.85, 34.05]) b.box([x, 6, 17], [x + 0.1, 24.1, 17.2], 'brass');
    for (const y of [8.4, 13.4, 18.4, 24]) b.box([31.8, y, 17.12], [34.2, y + 0.12, 17.24], 'brass').box([31.9, y + 0.03, 17.24], [34.1, y + 0.09, 17.27], 'glow').box([31.8, y, 14], [31.9, y + 0.12, 17.12], 'brass').box([34.1, y, 14], [34.2, y + 0.12, 17.12], 'brass');
    b.fill([27, 6, 24], [31, 7, 28], 'brass').panel([29, 8, 26], 90, 45, 3, 3, 'ceramic', 1.5) // the barrel, in an upright housing that nobody takes for a ramp
      .box([27, 7, 24.2], [27.95, 9.4, 27.8], 'graphite').box([26.9, 6, 24], [27, 9.5, 28], 'brass').box([27, 9.4, 24.2], [27.95, 9.5, 27.8], 'brass').box([27, 6, 24], [27.95, 9.5, 24.2], 'brass').box([27, 6, 27.8], [27.95, 9.5, 28], 'brass').box([26.86, 8.2, 24.4], [26.9, 8.3, 27.6], 'glow');
    b.fill([54, 2, 9], [56, 27, 33]).carve([54, 7, 22], [56, 17, 30], { walls: 'brass', floor: 'brass', ceil: 'brass' });
    b.carve([54, 7, 10], [56, 18, 20], { walls: 'brass', floor: 'brass', ceil: 'glow' }).glass([54.8, 7, 10], [55.2, 18, 20]);
    b.fill([56, 2, 9], [74, 6, 33]);
    // catch tray with a well at its end
    b.fill([39, 2, 24], [43, 7, 28]).fill([43, 2, 24], [45, 6, 28]).fill([45, 2, 24], [46, 10, 28]);
    b.paint('-x', [53, 2, 9], [54, 3, 33], 'glow').paint('-z', [31, 2, 32], [54, 3, 33], 'glow').paint('+z', [31, 2, 14], [48, 3, 15], 'glow');
    b.box([39, 7, 24], [45, 8.2, 24.7], 'brass').box([39, 7, 27.3], [45, 8.2, 28], 'brass').box([43, 6, 24], [45, 7, 24.7], 'brass').box([43, 6, 27.3], [45, 7, 28], 'brass');
    // skylights, offices behind glass, daylight behind the lift
    for (const [x0, x1] of [[27, 39], [41, 53], [58, 72]]) b.carve([x0, 27, 15], [x1, 28, 27], { ceil: 'void', walls: 'brass' });
    for (const z of [10, 30]) for (const [x0, x1] of [[27, 53], [58, 72]]) b.paint('-y', [x0, 26, z], [x1, 27, z + 1], 'glow');
    b.paint('-z', [25, 25, 32], [54, 26, 33], 'glow');
    // the one great window: above the far wall, over the whole width of the range, and behind the lift down to the floor
    b.paint('-x', [53, 18, 10], [54, 27, 32], 'void'); frame(b, '-x', 54, [10, 32], [18, 27], { cut: 3, low: true });
    b.paint('-x', [73, 7, 10], [74, 26, 32], 'void'); frame(b, '-x', 74, [10, 32], [7, 26], { cut: 4 }); b.box([73.6, 6.8, 10], [74, 7, 32], 'brass');
    b.paint('+z', [27, 25, 9], [54, 26, 10], 'glow');
    b.carve([40, 12, 2], [54, 24, 8], { walls: 'graphite', ceil: 'glow', floor: 'graphite' }).carve([40, 12, 8], [54, 24, 9], { walls: 'brass', floor: 'brass', ceil: 'brass' }).glass([40, 12, 8.4], [54, 24, 8.6]);
    b.fill([40, 16, 2], [54, 18, 7], { top: 'graphite', bottom: 'glow', sides: 'brass' });
    for (const x of [40, 44.6, 49.2, 53.8]) b.box([x, 12, 8.3], [x + 0.2, 24, 8.7], 'brass');
    b.carve([58, 6, 3], [72, 20, 8], { walls: 'graphite', ceil: 'glow', floor: 'graphite' }).carve([58, 6, 8], [72, 20, 9], { walls: 'brass', floor: 'brass', ceil: 'brass' }).glass([58, 6, 8.4], [72, 20, 8.6]);
    // frames round the shutter and the lift
    gate(b, '-x', 54, 26, 7, 4, 10, 0.7); gate(b, '-x', 72.2, 14, 6, 1.75, 3.7, 2);

    // ---- the charge table itself: three arcs, full size, in points of light on the south wall
    for (const [h, end] of [[6.3, 7], [11.3, 4.4], [15.9, 7]]) {
      for (let x = 0.9; x < 45;) {
        const y = 8 + x - x * x / 2 / h; if (x > h && y < end) break;
        const X = 29 + x; if (X < 53.8 || X > 56.2) b.box([X - 0.13, y - 0.13, 32.93], [X + 0.13, y + 0.13, 33], 'glow');
        x += 1.15 / Math.hypot(1, 1 - x / h);
      }
    }
    b.box([31, 5.9, 32.9], [54, 6, 33], 'brass');

    b.paint('+y', [58, 6, 25], [62, 7, 27], 'brass').paint('+y', [62, 6, 13], [64, 7, 27], 'brass').paint('+y', [64, 6, 13], [70, 7, 15], 'brass'); // the way to the lift
    b.box([30.85, 6, 28], [31, 7, 33], 'brass').box([25, 6, 29.8], [29.8, 6.5, 30], 'brass');
    b.light({ kind: 'spot', pos: [66, 24, 14], dir: [0.27, -0.96, 0], angle: 26, color: '#f4f8ff', intensity: 420 });
    b.light({ kind: 'spot', pos: [38, 25, 26], dir: [-0.45, -0.88, 0], angle: 20, color: '#f4f8ff', intensity: 380 });
    b.light({ kind: 'spot', pos: [43, 25, 26], dir: [0, -1, 0], angle: 18, color: '#fff2dc', intensity: 380 });
    b.light({ kind: 'spot', pos: [41, 13, 21], dir: [-0.72, -0.6, -0.42], angle: 28, color: '#f4f8ff', intensity: 200 });

    for (const [i, [x, z, k]] of ([[14.2, 15.5, 1.7], [12.6, 18.4, 1.4], [14, 21.4, 1.9], [12.2, 24, 1.3], [14.3, 27, 1.7], [12.4, 30.2, 1.6]] as const).entries()) b.add({ type: 'prop', id: `bush${i}`, model: 'bush', pos: [x, 7, z], yaw: i * 73, scale: k });
    for (const [i, [x, z]] of ([[11.2, 16.6], [14.6, 18.6], [11, 21.6], [14.6, 24.4], [11, 27.4], [14.4, 30.6]] as const).entries()) b.add({ type: 'prop', id: `fern${i}`, model: 'fern', pos: [x, 7, z], yaw: i * 51, scale: 1.7 });
    b.add(
      { type: 'prop', id: 'bench', model: 'bench', pos: [4, 10, 21.5], yaw: 90 }, { type: 'prop', id: 'pl1', model: 'plant', pos: [3.8, 10, 11] }, { type: 'prop', id: 'pl2', model: 'plant', pos: [21.2, 10, 28.9] }, { type: 'prop', id: 'clock', model: 'clock', pos: [3, 14.5, 21.5], dir: '+x' },
      { type: 'prop', id: 'of1', model: 'desk', pos: [44, 12, 5.5] }, { type: 'prop', id: 'of2', model: 'chair', pos: [44, 12, 4.3] }, { type: 'prop', id: 'of3', model: 'bookshelf', pos: [49, 12, 2.4] }, { type: 'prop', id: 'of4', model: 'plant', pos: [52, 12, 6] }, { type: 'prop', id: 'of5', model: 'bookshelf', pos: [44, 18, 2.4] }, { type: 'prop', id: 'of6', model: 'plant', pos: [48, 18, 5] },
      { type: 'prop', id: 'bob', model: 'plumbbob', pos: [65, 20, 5.5], scale: 1.6 }, { type: 'prop', id: 'is1', model: 'planter', pos: [62, 6, 5.5] }, { type: 'prop', id: 'is2', model: 'planter', pos: [68, 6, 5.5] },
    );
    b.add(
      { type: 'cube', id: 'c0', kind: 'weighted', pos: [6.5, 10.4, 27.5] },
      { type: 'button', id: 'b0', pos: [19.2, 10, 26.5], dir: '+y', accepts: 'cube' },
      { type: 'door', id: 'gate', box: { min: [22.2, 10, 30], max: [22.8, 13, 33] }, through: 'x', when: 'b0' },
      { type: 'pad', id: 'pd2', pos: [38, 11, 10.5], dir: '+y', target: [33.8, 16, 10.5], apex: 2.5 },
      { type: 'pad', id: 'pd3', pos: [27.9, 16, 10.5], dir: '+y', target: [32.5, 21, 10.5], apex: 1.5 },
      { type: 'dropper', id: 'dr1', pos: [33, 20, 11], dir: '-y', kind: 'weighted', cube: 'c1' },
      { type: 'button', id: 'btn', pos: [44, 6, 26], dir: '+y', accepts: 'cube' },
      { type: 'door', id: 'shut', box: { min: [54, 7, 22], max: [54.6, 17, 30] }, through: 'x', when: 'btn' },
      { type: 'exit', id: 'exit', pos: [71, 6, 14], dir: '-x' },
      { type: 'checkpoint', id: 'cp', box: { min: [25, 6, 9], max: [31, 12, 33] }, pos: [28, 6, 21], yaw: 300 },
      { type: 'trigger', id: 't_move', box: { min: [3, 10, 10], max: [9, 13, 33] }, toast: '{forward}{left}{back}{right} to walk, mouse to look.' },
      { type: 'trigger', id: 't_rift', box: { min: [7.4, 10, 10], max: [9, 13, 33] }, toast: 'Left mouse: mint rift. Right mouse: coral rift. Bright walls only.' },
      { type: 'trigger', id: 't_cube', box: { min: [17, 10, 10], max: [22, 13, 33] }, toast: 'The door would like a weight on the plate. {use} picks things up.' },
      { type: 'trigger', id: 'say_cube', when: 'b0', say: 'l01_mid' },
      { type: 'trigger', id: 'say_range', box: { min: [25, 6, 9], max: [31, 9, 30] }, say: 'l01_mid2' },
      { type: 'sign', id: 'num', pos: [22, 17.4, 11.5], dir: '-x', icon: 'number', size: 2.6 },
      { type: 'sign', id: 's_rift', pos: [22, 14.6, 11.5], dir: '-x', icon: 'rift', size: 1.6 },
      { type: 'sign', id: 's_b0', pos: [22, 14.4, 31.5], dir: '-x', icon: 'button', size: 1.4 },
      { type: 'sign', id: 'n5', pos: [32, 13, 9], dir: '+z', icon: 'number', text: '5', size: 2.6 },
      { type: 'sign', id: 'n10', pos: [32, 18, 9], dir: '+z', icon: 'number', text: '10', size: 2.6 },
      { type: 'sign', id: 'n15', pos: [32.5, 23, 9], dir: '+z', icon: 'number', text: '15', size: 2.6 },
      { type: 'sign', id: 'a5', pos: [35, 12.6, 33], dir: '-z', icon: 'number', text: '5', size: 2 },
      { type: 'sign', id: 'a10', pos: [40, 15.2, 33], dir: '-z', icon: 'number', text: '10', size: 2 },
      { type: 'sign', id: 'a15', pos: [45, 17.6, 33], dir: '-z', icon: 'number', text: '15', size: 2 },
      { type: 'sign', id: 's_tray', pos: [45, 9, 26], dir: '-x', icon: 'button', size: 1.8 },
      { type: 'sign', id: 's_fling', pos: [25, 9, 16], dir: '+x', icon: 'fling', size: 2.2 },
    );
  },
  *solution(b) {
    // reception: over the garden, back for the cube, through the door
    yield* b.walk([7.5, 10, 21.5]); yield* b.shoot('b', [22, 11.5, 11.5]); yield* b.shoot('a', [3, 11.5, 16]);
    yield* b.enter('a'); yield* b.walk([18.5, 10, 14]); yield* b.enter('b'); yield* b.walk([6.5, 10, 16]); yield* b.walk([6.5, 10, 25.6]); yield* b.grab('c0'); yield* b.walk([6, 10, 16]); yield* b.face(90, -5); yield* b.wait(0.4); yield* b.enter('a'); yield* b.walk([18, 10, 13]);
    yield* b.walk([19.2, 10, 24.7]); yield* b.look([19.2, 10.4, 26.5]); yield* b.wait(0.3); yield* b.drop(); yield* b.until(() => b.on('b0'), 'the plate'); yield* b.wait(1);
    yield* b.walk([17.8, 10, 26]); yield* b.walk([18.5, 10, 31.5]); yield* b.walk([30.3, 6, 31.5]); yield* b.walk([30.3, 6, 29]); yield* b.walk([26, 6, 29]); yield* b.walk([26, 6, 21]);
    // the cube wants 5
    const up1 = function* () { yield* b.walk([38, 6, 13.2]); yield* b.walk([45.5, 6, 12.9]); yield* b.walk([45.5, 6, 10.5]); yield* b.walk([38, 11, 12.2]); };
    yield* up1(); yield* pad(b, [38, 11, 10.5]); yield* b.wait(1.2); yield* b.walk([33, 16, 12.4]); yield* b.grab('c1');
    yield* b.walk([32.5, 16, 13]); yield* b.walk([32.5, 16, 14.6], { speed: 0.4, tol: 0.2 }); yield* b.land();
    yield* up1(); yield* b.walk([31, 11, 13.2]); yield* b.shoot('b', [29, 8, 26]); yield* b.walk([33, 11, 12.4]); yield* b.face(180, 0); yield* b.wait(0.4); yield* b.walk([33, 11, 14.05], { tol: 0.05 }); yield* b.shoot('a', [33, 6, 15.6]);
    yield* b.face(180, 0); yield* b.wait(0.6); yield* b.drop(); yield* b.until(() => b.on('btn'), 'the cube in the tray');
    // the player wants 15
    yield* b.walk([33, 11, 12]); yield* pad(b, [38, 11, 10.5]); yield* pad(b, [27.9, 16, 10.5]); yield* b.walk([33, 21, 12]);
    yield* leap(b, [33, 21, 14.1], 180); yield* b.land(); yield* b.exit();
  },
};
export default def;
