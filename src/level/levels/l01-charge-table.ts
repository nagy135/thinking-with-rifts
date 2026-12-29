import type { Bot } from '../../sim/bot';
import type { LevelDef, Vec3 } from '../types';
import { ACT1 } from '../themes';
import { frame, gate } from '../parts';

/** walk onto a pad and wait for the landing */
function* pad(b: Bot, p: Vec3) { const w = b.walk(p, { timeout: 8 }); while (b.p.vel.y < 5) { if (w.next().done) break; yield; } b.stop(); yield* b.until(() => b.p.vel.y > 5, 'the pad'); yield* b.land(); }
const def: LevelDef = {
  id: 'l01', index: 1, title: 'Charge Table', tagline: 'Please select a height appropriate to your ambitions.',
  theme: ACT1, size: [80, 33, 44], spawn: { pos: [6, 10, 21.5], yaw: 270 }, par: { time: 90, rifts: 4 },
  hints: ['A fall is speed, and speed can turn a corner. The barred shaft ends on a white floor. The tilted white plate beside it faces the way you want to go.', 'One rift on the white floor of the shaft, one on the tilted white plate. The box and you need different heights: 5 carries as far as the tray, 15 carries through the shutter.', 'With both rifts open: carry the box to the gap in the rail marked 5 and let go of it over the shaft. When the shutter opens, the pad on the deck wakes up: it takes you to 15. Step off there.'],
  hintsLater: { when: 'done', hints: ['The tray keeps the box, and the big shutter is open. Your turn. The rifts are where they should be.', 'From 5 you would land in the tray, like the box. The opening is further away, so begin higher.', 'Leave both rifts where they are. The pad at the end of the deck is awake now and takes you up to 15. Step off into the shaft. Any step will do.'] },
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
    b.carve([22, 10, 13], [25, 20, 28]); b.glass([22.1, 10, 13], [22.3, 20, 28]).glass([24.75, 10, 26], [24.9, 20, 28]).box([24.7, 10, 25.9], [24.95, 20, 26], 'brass').box([24.7, 11.05, 26], [24.95, 11.13, 28], 'brass').box([24.7, 10, 26], [24.95, 10.1, 28], 'glow'); // the pier beside it is wide enough to swallow the leaf of the door. The pane stands flush with the wall, and a second one closes the bay towards the deck: no niche on either side
    b.paint('+y', [22, 10, 13], [25, 11, 28], 'brass');
    for (const z of [13, 16.1, 25.7, 27.8]) b.box([22, 10, z], [22.4, 20, z + 0.2], 'brass');
    b.box([22, 15.9, 13], [22.4, 16.1, 28], 'brass');
    b.carve([22, 10, 30], [25, 13, 33], { walls: 'graphite', ceil: 'graphite' }).box([22.9, 12.9, 31.2], [25, 13, 31.8], 'glow').box([24.7, 10, 30], [25, 13, 30.2], 'brass').box([24.7, 10, 32.8], [25, 13, 33], 'brass').box([24.7, 12.8, 30.2], [25, 13, 32.8], 'brass');

    // ---- the range. One deck at the height of the door; everything is flown at eye level, along +x:
    //   net (white floor, 5 m down) -> tilted plate -> from 5: the tray, 13 m off; from 15: the shutter, 26 m off, and the lift behind it
    const L = 15, PX = 28, PY = 11; // axis of flight, centre of the tilted plate
    b.carve([25, 5, 9], [74, 27, 33], { floor: 'graphite' });
    b.fill([25, 5, 26], [40, 10, 33], { top: 'concrete', sides: 'graphite' }).fill([27, 19, 26], [35, 20, 33], { top: 'concrete', bottom: 'graphite', sides: 'brass' });
    for (const z of [27, 29, 31.6]) b.box([27.6, 18.94, z], [34.4, 19, z + 0.4], 'glow');
    b.paint('+z', [25, 5, 9], [54, 6, 10], 'glow').paint('-z', [25, 5, 25], [40, 6, 26], 'glow').paint('-z', [40, 5, 32], [54, 6, 33], 'glow');
    // every edge: a strip of light and a glass parapet, open only over the net
    const edge = (y: number, x0: number, z0: number, x1: number, z1: number) => { const X = z0 === z1;
      if (X) b.box([x0, y - 0.1, z0 - 0.06], [x1, y + 0.05, z0 + 0.1], 'glow').glass([x0, y + 0.05, z0 + 0.12], [x1, y + 1, z0 + 0.2]).box([x0, y + 1, z0 + 0.1], [x1, y + 1.08, z0 + 0.22], 'brass');
      else b.box([x0 - 0.1, y - 0.1, z0], [x0 + 0.06, y + 0.05, z1], 'glow').glass([x0 - 0.2, y + 0.05, z0], [x0 - 0.12, y + 1, z1]).box([x0 - 0.22, y + 1, z0], [x0 - 0.1, y + 1.08, z1], 'brass'); };
    edge(10, 25, 26, 29, 26); edge(10, 31, 26, 40, 26); edge(10, 40, 26, 40, 33);
    edge(20, 27, 26, 29, 26); edge(20, 31, 26, 35, 26); edge(20, 35, 26, 35, 33);
    b.box([26.94, 19.9, 26], [27.1, 20.05, 33], 'glow').glass([27.12, 20.05, 26], [27.2, 21, 33]).box([27.1, 21, 26], [27.22, 21.08, 33], 'brass');
    // the two ways into the net, each a gate with its number
    for (const y of [10, 20]) b.box([29, y - 0.1, 25.94], [31, y + 0.02, 26.02], 'glow').box([28.8, y, 26], [29, y + 4.4, 26.24], 'brass').box([31, y, 26], [31.2, y + 4.4, 26.24], 'brass').box([29, y + 3, 26], [31, y + 4.4, 26.2], 'graphite').box([29, y + 2.92, 26], [31, y + 3, 26.22], 'glow');
    // the net: whoever steps, runs or jumps in slides down it onto the same piece of white floor, no larger than a rift. Shots pass; it is open at the foot
    b.paint('+y', [29, 5, 23], [31, 6, 26], 'ceramic').box([28.9, 5, 23], [31.1, 5.4, 23.5], 'brass').grate([28.9, 5.4, 23.38], [31.1, 24.4, 23.5]).grate([28.9, 7.6, 23.5], [29, 24.4, 26]).grate([31, 7.6, 23.5], [31.1, 24.4, 26]);
    for (const x of [28.85, 31.05]) b.box([x, 5.4, 23.3], [x + 0.1, 24.5, 23.5], 'brass');
    for (const y of [7.5, 13, 18.4, 24.4]) b.box([28.8, y, 23.26], [31.2, y + 0.12, 23.38], 'brass').box([28.9, y + 0.03, 23.23], [31.1, y + 0.09, 23.26], 'glow').box([28.8, y, 23.38], [28.9, y + 0.12, 26], 'brass').box([31.1, y, 23.38], [31.2, y + 0.12, 26], 'brass');
    // the tilted plate on its podium, in an upright housing that nobody takes for a ramp
    b.fill([26, 5, 13], [30, 10, 17], 'brass').panel([PX, PY, L], 90, 45, 3, 3, 'ceramic', 1.5)
      .box([26, 10, L - 1.8], [26.95, 12.4, L + 1.8], 'graphite').box([25.9, 9, L - 2], [26, 12.5, L + 2], 'brass').box([26, 12.4, L - 1.8], [26.95, 12.5, L + 1.8], 'brass').box([26, 10, L - 2], [26.95, 12.5, L - 1.8], 'brass').box([26, 10, L + 1.8], [26.95, 12.5, L + 2], 'brass').box([26.95, 12.35, L - 1.8], [27, 12.45, L + 1.8], 'glow');
    // the tray: a chute that slides everything into the well at its end, where the plate is
    b.panel([37.5, 7.4, L], 90, 62.9, 2.7, 10.55, 'brass', 0.7).box([32.7, 5, 13], [32.9, 9.8, 17], 'brass').fill([44, 5, 13], [45, 14, 17], 'graphite').box([42, 5, 13.66], [44, 5.02, 16.34], 'brass');
    b.box([32.8, 5, 13], [44, 10.6, 13.66], 'graphite').box([32.8, 10.6, 13], [44, 10.7, 13.7], 'brass').box([32.8, 5, 16.34], [42, 5.6, 17], 'brass').glass([32.8, 5.6, 16.34], [42, 10.6, 16.44]).glass([42, 8.4, 16.34], [44, 10.6, 16.44]).box([32.8, 10.6, 16.3], [44, 10.7, 16.5], 'brass').box([32.8, 10.6, 16.5], [44, 10.68, 16.54], 'glow');
    // the pane has posts, rails and a lit foot, and a way out at the bottom: over a low sill, straight to a pad
    b.box([42, 5, 16.34], [44, 5.4, 17], 'brass').box([42, 5.4, 16.84], [44, 5.43, 16.94], 'glow').box([42, 8.2, 16.34], [44, 8.4, 16.54], 'brass').box([42, 8.14, 16.36], [44, 8.2, 16.5], 'glow').box([41.8, 5.6, 16.44], [42, 10.6, 16.56], 'brass').box([42, 5.4, 16.36], [42.05, 8.14, 16.5], 'glow').box([42.95, 5, 17], [43.05, 5.03, 18.6], 'glow');
    for (const x of [32.8, 35.8, 38.8]) b.box([x, 5.6, 16.44], [x + 0.12, 10.6, 16.54], 'brass');
    for (const y of [7, 8.8]) b.box([32.8, y, 16.44], [41.8, y + 0.1, 16.52], 'brass');
    b.box([32.8, 5.6, 16.44], [41.8, 5.68, 16.5], 'glow');
    b.box([32.66, 9.8, 13], [32.9, 9.88, 17], 'glow').box([43.96, 5, 13.7], [44, 13.9, 13.8], 'glow').box([43.96, 5, 16.2], [44, 13.9, 16.3], 'glow');

    // the far wall: the shutter, and beside it a pane that shows the lift from the first step on
    b.fill([54, 5, 9], [56, 27, 33]).carve([54, 10, 11], [56, 20, 19], { walls: 'brass', floor: 'brass', ceil: 'glow' });
    b.paint('-x', [53, 5, 9], [54, 6, 33], 'glow');
    b.carve([54, 10, 24], [56, 19, 31], { walls: 'brass', floor: 'brass', ceil: 'glow' }).glass([54.8, 10, 24], [55.2, 19, 31]);
    gate(b, '-x', 54, L, 10, 4, 10, 0.7);
    for (const [y0, y1, z0, z1] of [[10, 20, 10.86, 10.94], [10, 20, 19.06, 19.14], [20.06, 20.14, 11, 19]]) b.box([53.2, y0, z0], [53.3, y1, z1], 'glow');
    b.fill([56, 5, 9], [74, 10, 33], { top: 'concrete', sides: 'graphite' }).box([55.94, 9.98, 11], [56.1, 10.03, 19], 'glow');
    gate(b, '-x', 72.2, 25, 10, 1.75, 3.7, 2);
    // from the tray to the shutter: a line of light, because one works the other
    b.box([45, 5, 13.4], [54, 5.03, 13.6], 'glow').box([53.96, 5, 13.4], [54, 10, 13.6], 'glow');

    // ---- the charge table: both flights, full size, in points of light hung beside the path itself. Each ends where it lands
    for (const [h, end] of [[6.3, 7], [15.9, 10]]) for (let x = 2.4; x < 45;) {
      const y = PY + x - x * x / 2 / h; if (x > h && y < end + 0.6) break;
      const X = PX + x; if (X < 53.5 || X > 56.4) b.box([X - 0.1, y - 0.1, L - 2.5], [X + 0.1, y + 0.1, L - 2.3], 'glow');
      x += 0.9 / Math.hypot(1, 1 - x / h);
    }
    // where the long one comes down: a landing mark on the floor behind the shutter
    for (const [x0, x1, z0, z1] of [[58, 65, 12, 12.2], [58, 65, 17.8, 18], [58, 58.2, 12.2, 17.8], [64.8, 65, 12.2, 17.8]]) b.box([x0, 10, z0], [x1, 10.03, z1], 'glow');

    // one glazed roof over the flight, one over the lift, light along the edges
    for (const [x0, x1] of [[37, 53], [58, 72]]) b.carve([x0, 27, 12], [x1, 28, 27], { ceil: 'void', walls: 'graphite' });
    for (const z of [10, 30]) for (const [x0, x1] of [[27, 53], [58, 72]]) b.paint('-y', [x0, 26, z], [x1, 27, z + 1], 'glow');
    // the one great window: above the far wall, over the whole width of the range, and behind the lift down to the floor
    b.paint('-x', [53, 21, 10], [54, 27, 32], 'void'); frame(b, '-x', 54, [10, 32], [21, 27], { cut: 2, low: true });
    b.paint('-x', [73, 11, 10], [74, 26, 32], 'void'); frame(b, '-x', 74, [10, 32], [11, 26], { cut: 4 }); b.box([73.6, 10.8, 10], [74, 11, 32], 'brass');
    b.carve([40, 12, 2], [54, 24, 8], { walls: 'graphite', ceil: 'glow', floor: 'graphite' }).carve([40, 12, 8], [54, 24, 9], { walls: 'brass', floor: 'brass', ceil: 'brass' }).glass([40, 12, 8.4], [54, 24, 8.6]);
    b.fill([40, 16, 2], [54, 18, 7], { top: 'graphite', bottom: 'glow', sides: 'brass' });
    for (const x of [40, 44.6, 49.2, 53.8]) b.box([x, 12, 8.3], [x + 0.2, 24, 8.7], 'brass');
    b.carve([58, 10, 3], [72, 22, 8], { walls: 'graphite', ceil: 'glow', floor: 'graphite' }).carve([58, 10, 8], [72, 22, 9], { walls: 'brass', floor: 'brass', ceil: 'brass' }).glass([58, 10, 8.4], [72, 22, 8.6]);

    // light says it before anything else: where a fall ends, where it goes on, the tray, the way out
    b.light({ kind: 'spot', pos: [30, 18, 21], dir: [0, -0.97, 0.25], angle: 14, color: '#f4f8ff', intensity: 420 });
    b.light({ kind: 'spot', pos: [36, 22, L], dir: [-0.59, -0.81, 0], angle: 16, color: '#f4f8ff', intensity: 420 });
    b.light({ kind: 'spot', pos: [41, 26, L], dir: [0, -1, 0], angle: 14, color: '#fff2dc', intensity: 460 });
    b.light({ kind: 'spot', pos: [66, 25, 25], dir: [0.3, -0.95, 0], angle: 24, color: '#f4f8ff', intensity: 460 });
    b.light({ kind: 'spot', pos: [61.5, 26, L], dir: [0, -1, 0], angle: 18, color: '#fff2dc', intensity: 300 });
    b.light({ kind: 'spot', pos: [37, 25, 30], dir: [0, -1, 0], angle: 24, color: '#fff2dc', intensity: 260 });

    for (const [i, [x, z, k]] of ([[14.2, 15.5, 1.7], [12.6, 18.4, 1.4], [14, 21.4, 1.9], [12.2, 24, 1.3], [14.3, 27, 1.7], [12.4, 30.2, 1.6]] as const).entries()) b.add({ type: 'prop', id: `bush${i}`, model: 'bush', pos: [x, 7, z], yaw: i * 73, scale: k });
    for (const [i, [x, z]] of ([[11.2, 16.6], [14.6, 18.6], [11, 21.6], [14.6, 24.4], [11, 27.4], [14.4, 30.6]] as const).entries()) b.add({ type: 'prop', id: `fern${i}`, model: 'fern', pos: [x, 7, z], yaw: i * 51, scale: 1.7 });
    b.add(
      { type: 'prop', id: 'bench', model: 'bench', pos: [4, 10, 21.5], yaw: 90 }, { type: 'prop', id: 'pl1', model: 'plant', pos: [3.8, 10, 11] }, { type: 'prop', id: 'pl2', model: 'plant', pos: [21.3, 10, 29] }, { type: 'prop', id: 'clock', model: 'clock', pos: [3, 14.5, 21.5], dir: '+x' },
      { type: 'prop', id: 'of1', model: 'desk', pos: [44, 12, 5.5] }, { type: 'prop', id: 'of2', model: 'chair', pos: [44, 12, 4.3] }, { type: 'prop', id: 'of3', model: 'bookshelf', pos: [49, 12, 2.4] }, { type: 'prop', id: 'of4', model: 'plant', pos: [52, 12, 6] }, { type: 'prop', id: 'of5', model: 'bookshelf', pos: [44, 18, 2.4] }, { type: 'prop', id: 'of6', model: 'plant', pos: [48, 18, 5] },
      { type: 'prop', id: 'bob', model: 'plumbbob', pos: [65, 22, 5.5], scale: 1.6 }, { type: 'prop', id: 'is1', model: 'planter', pos: [62, 10, 5.5] }, { type: 'prop', id: 'is2', model: 'planter', pos: [68, 10, 5.5] },
    );
    b.add(
      { type: 'cube', id: 'c0', kind: 'weighted', pos: [6.5, 10.4, 27.5] },
      { type: 'button', id: 'b0', pos: [19.2, 10, 26.5], dir: '+y', accepts: 'cube' },
      { type: 'door', id: 'gate', box: { min: [22.2, 10, 30], max: [22.8, 13, 33] }, through: 'x', when: 'b0' },
      { type: 'pad', id: 'up', pos: [38.6, 10, 31], dir: '+y', target: [33.4, 20, 30.6], apex: 2, when: 'done' }, // wakes with the shutter: before that, 15 is of no use, and nobody should be carried past 5
      // ways back up: one at the foot of the net, one before the tray, one at the way out of the tray
      { type: 'pad', id: 'back1', pos: [36, 5, 21.5], dir: '+y', target: [36.6, 10, 29], apex: 3 },
      { type: 'pad', id: 'back2', pos: [31.3, 5, 15], dir: '+y', target: [37.4, 10, 29], apex: 3 },
      { type: 'pad', id: 'back3', pos: [43, 5, 19.6], dir: '+y', target: [37.4, 10, 29.4], apex: 3 },
      { type: 'dropper', id: 'dr1', pos: [33.4, 19, 29.4], dir: '-y', kind: 'weighted', cube: 'c1' },
      { type: 'button', id: 'btn', pos: [42.8, 5, 15], dir: '+y', accepts: 'cube' },
      { type: 'latch', id: 'done', set: 'btn' },
      { type: 'door', id: 'shut', box: { min: [54, 10, 11], max: [54.6, 20, 19] }, through: 'x', when: 'done' },
      { type: 'exit', id: 'exit', pos: [71, 10, 25], dir: '-x' },
      { type: 'checkpoint', id: 'cp', box: { min: [25, 10, 26], max: [40, 13, 33] }, pos: [27, 10, 30.5], yaw: 290 },
      { type: 'trigger', id: 't_move', box: { min: [3, 10, 10], max: [9, 13, 33] }, toast: '{forward}{left}{back}{right} to walk, mouse to look.' },
      { type: 'trigger', id: 't_cube', box: { min: [17, 10, 10], max: [22, 13, 33] }, toast: 'The door would like a weight on the plate. {use} picks things up.' },
      { type: 'trigger', id: 'say_cube', when: 'b0', say: 'l01_mid' },
      { type: 'trigger', id: 'say_range', box: { min: [25.5, 10, 26], max: [40, 13, 33] }, say: 'l01_mid2' },
      { type: 'sign', id: 'num', pos: [22, 17.4, 11.5], dir: '-x', icon: 'number', size: 2.6 },
      { type: 'sign', id: 's_rift', pos: [22, 14.6, 11.5], dir: '-x', icon: 'rift', size: 1.6 },
      { type: 'sign', id: 's_b0', pos: [22, 14.4, 31.5], dir: '-x', icon: 'button', size: 1.4 },
      { type: 'sign', id: 'n5', pos: [29.6, 13.72, 26.2], dir: '+z', icon: 'number', text: '5', size: 1.2 },
      { type: 'sign', id: 'down', pos: [30.55, 13.72, 26.2], dir: '+z', icon: 'arrow_down', size: 0.8 },
      { type: 'sign', id: 'down2', pos: [30.62, 23.72, 26.2], dir: '+z', icon: 'arrow_down', size: 0.8 },
      { type: 'sign', id: 'n15', pos: [29.6, 23.72, 26.2], dir: '+z', icon: 'number', text: '15', size: 1.2 },
      { type: 'sign', id: 'w5', pos: [32.6, 13.4, 33], dir: '-z', icon: 'number', text: '5', size: 2.6 },
      { type: 'sign', id: 'w15', pos: [32.6, 23.4, 33], dir: '-z', icon: 'number', text: '15', size: 2.6 },
      { type: 'sign', id: 'e5', pos: [44, 11.9, 15], dir: '-x', icon: 'number', text: '5', size: 2.3 },
      { type: 'sign', id: 's_tray', pos: [44, 9, 15], dir: '-x', icon: 'button', size: 1.1 },
      { type: 'sign', id: 'e15', pos: [54, 16.4, 21.6], dir: '-x', icon: 'number', text: '15', size: 3 },
      { type: 'sign', id: 's_exit', pos: [54, 12.8, 21.6], dir: '-x', icon: 'exit', size: 1.8 },
      { type: 'sign', id: 's_pad', pos: [38.2, 13.2, 33], dir: '-z', icon: 'arrow_up', text: '15', size: 2 },
    );
  },
  *solution(b) {
    // reception: over the garden, back for the cube, through the door
    yield* b.walk([7.5, 10, 21.5]); yield* b.shoot('b', [22, 11.5, 11.5]); yield* b.shoot('a', [3, 11.5, 16]);
    yield* b.enter('a'); yield* b.walk([18.5, 10, 14]); yield* b.enter('b'); yield* b.walk([6.5, 10, 16]); yield* b.walk([6.5, 10, 25.6]); yield* b.grab('c0'); yield* b.walk([6, 10, 16]); yield* b.face(90, -5); yield* b.wait(0.4); yield* b.enter('a'); yield* b.walk([18, 10, 13]);
    yield* b.walk([19.2, 10, 24.7]); yield* b.look([19.2, 10.4, 26.5]); yield* b.wait(0.3); yield* b.drop(); yield* b.until(() => b.on('b0'), 'the plate'); yield* b.wait(1);
    yield* b.walk([17.8, 10, 26]); yield* b.walk([18.5, 10, 31.5]); yield* b.walk([28, 10, 31.5]); yield* b.walk([36.5, 10, 27.4]);
    // both rifts, then the box from 5
    yield* b.shoot('b', [28, 11, 15]); yield* b.walk([30, 10, 27.5]); yield* b.walk([30, 10, 26.2], { tol: 0.1 }); yield* b.shoot('a', [30, 5, 24.6]);
    yield* b.walk([30, 10, 29.4]); yield* b.walk([31.6, 10, 29.4]); yield* b.grab('c1'); yield* b.walk([30, 10, 28.4]); yield* b.face(0, 0); yield* b.wait(0.4); yield* b.walk([30, 10, 26.2], { tol: 0.1 }); yield* b.wait(0.3); yield* b.drop();
    yield* b.until(() => b.on('done'), 'the box in the tray');
    // and oneself from 15, at a run
    yield* b.walk([30, 10, 28]); yield* b.walk([37, 10, 30.6]); yield* pad(b, [38.6, 10, 31]); yield* b.walk([30, 20, 28.5]); yield* b.face(0, 0);
    b.input.forward = 1; yield* b.until(() => b.p.pos.y < 19, 'the net'); b.stop(); yield* b.pass(); yield* b.land(); yield* b.exit();
  },
};
export default def;
