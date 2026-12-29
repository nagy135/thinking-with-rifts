import type { Bot } from '../../sim/bot';
import type { LevelDef, MoverDef, Vec3 } from '../types';
import { ACT1 } from '../themes';
import { frame } from '../parts';

/** step off a ledge at just the speed that drops you into rift a */
function* leap(b: Bot, edge: Vec3, yaw: number) {
  yield* b.walk(edge, { tol: 0.06 }); yield* b.face(yaw, 0);
  const a = b.world.rifts.a.pos, d = Math.hypot(a.x - b.p.pos.x, a.z - b.p.pos.z), t = Math.sqrt((b.feet.y - a.y) / 8);
  b.input.forward = Math.min(1, d / t / 5.5); for (let i = 0; i < 200 && (b.p.onGround || i < 3); i++) yield; b.stop(); yield* b.pass();
}

const def: LevelDef = {
  id: 'l02', index: 2, title: 'Backstop', tagline: 'The barrier is for your protection. You will want it removed.',
  theme: ACT1, size: [68, 34, 40], spawn: { pos: [4, 18, 15.9], yaw: 257 }, par: { time: 110, rifts: 4 },
  hints: ['The barrier goes down when the plate is pressed. The lift stays shut. Look at what else the barrier was hiding.', 'The shelf at the far end has a pedestal and a large white panel in a wide frame. A rift reaches it, however far away it is.', 'Leave the cube on its plate. One rift on the framed white panel at the end of the lane, one on a white wall of your deck. Walk through and press the pedestal: it opens the lift.'],
  hintsLater: { when: 'pw', hints: ['The lift is open. Its island is on the way of every throw from the tilted slab. You will notice that you do not stop there.', 'What in this room could stop you? It has been in your way since you arrived.', 'Go home by rift and take the cube off its plate, so that the striped barrier stands again. One rift on the tilted slab, one on the white patch below the lip of the deck, inside the net. Step off the lip. The barrier drops you at the lift.'] },
  build(b) {
    // hall and lane; the lane beyond the slab is the brightest place in the chamber, and nobody sees it before the slab moves
    b.carve([3, 3, 9], [17, 30, 29]).carve([17, 3, 17], [63, 30, 29]);
    b.fill([9, 3, 9], [17, 18, 17]).fill([3, 3, 9], [9, 18, 17]);                               // deck
    b.fill([3, 3, 17], [24, 4, 29]).fill([9, 4, 17], [12, 18, 20], { top: 'graphite', bottom: 'graphite', sides: 'brass' }); // dry pit, pulpit
    b.fill([3, 4, 20], [5, 16, 26]).panel([6, 17, 23], 90, 45, 3, 3, 'ceramic', 2.2);           // the thrower
    b.paint('+y', [12, 4, 17], [16, 5, 20], 'ceramic');                                         // landing patch, 14 m under the lip
    // the same net as in the first chamber: every fall off the lip ends on the patch. Its lit rim is what can be seen of it from the deck
    b.grate([12, 4, 20], [16, 17.2, 20.12]).grate([16, 6.6, 17], [16.12, 17.2, 20]);
    for (const y of [6.4, 11.8, 17.1]) b.box([12, y, 20.12], [16.3, y + 0.2, 20.3], 'brass').box([16.12, y, 17], [16.3, y + 0.2, 20.12], 'brass');
    b.box([12, 17.3, 20.02], [16.3, 17.4, 20.3], 'glow').box([16.02, 17.3, 17], [16.3, 17.4, 20.02], 'glow').box([16.12, 4, 20.12], [16.3, 17.3, 20.3], 'brass');
    b.paint('+z', [3, 18, 9], [17, 23, 10], 'ceramic').paint('+x', [3, 18, 9], [4, 22, 12], 'ceramic'); // the white corner of the deck
    b.fill([24, 3, 17], [29, 15, 29]).fill([30, 3, 17], [31, 12, 29]);                          // exit island and the far half of its dam
    b.fill([56, 3, 17], [63, 15, 29]);                                                          // shelf
    b.paint('-x', [62, 20, 17], [63, 30, 29], 'void').paint('-x', [62, 15, 19], [63, 20, 27], 'ceramic');
    frame(b, '-x', 63, [17, 29], [20, 30], { cut: 2.5 });
    for (const z of [18.5, 27]) b.box([62.7, 15, z], [63, 20.4, z + 0.5], 'brass'); b.box([62.7, 19.9, 19], [63, 20.4, 27], 'brass'); // the panel's frame, to be read from 50 m
    for (const z of [19.02, 26.88]) b.box([62.6, 15.2, z - 0.1], [62.7, 19.9, z + 0.1], 'glow'); b.box([62.6, 19.92, 19], [62.7, 20.12, 27], 'glow');
    // the lift stands behind a shutter until the pedestal has been pressed
    b.box([24.3, 15, 25.6], [24.7, 18.4, 26], 'brass').box([27.3, 15, 25.6], [27.7, 18.4, 26], 'brass').box([24.3, 18.4, 25.6], [27.7, 18.8, 26], 'brass').box([24.3, 15, 26], [24.5, 18.8, 29], 'graphite').box([27.5, 15, 26], [27.7, 18.4, 29], 'brass');

    // the gate that carries the slab
    b.box([28.4, 15, 17], [29, 28.6, 17.5]).box([28.4, 15, 28.5], [29, 28.6, 29]).box([28.4, 27.1, 17], [30.6, 30, 29]);
    // the slot it sinks into: a bright line in a painted sill, and light in the shaft below
    b.paint('+y', [27, 15, 17], [29, 16, 29], 'brass').box([28.7, 15, 17.5], [28.96, 15.04, 28.5], 'glow').paint('+x', [29, 11, 17], [30, 15, 29], 'glow').paint('-x', [29, 9, 17], [30, 12, 29], 'glow');
    b.box([28.34, 15.1, 17.18], [28.4, 27.9, 17.34], 'glow').box([28.34, 15.1, 28.66], [28.4, 27.9, 28.82], 'glow').box([28.34, 27.74, 17.34], [28.4, 27.9, 28.66], 'glow');
    for (const x of [24, 56]) b.paint('+y', [x, 15, 17], [x + 1, 16, 29], 'brass');
    b.paint('+y', [16, 18, 9], [17, 19, 17], 'brass').paint('+y', [12, 18, 16], [17, 19, 17], 'brass').paint('+y', [3, 18, 16], [9, 19, 17], 'brass');

    // two great windows: beside the deck from floor to roof, and at the far end of the lane, behind the barrier
    b.paint('-x', [16, 18, 9], [17, 29, 17], 'void'); frame(b, '-x', 17, [9, 17], [18, 29], { cut: 2 });
    b.paint('+z', [3, 26, 9], [17, 29, 10], 'glow').paint('-z', [3, 28, 28], [29, 30, 29], 'glow').paint('+z', [17, 28, 17], [29, 30, 18], 'glow');
    b.paint('+x', [3, 5, 17], [4, 15, 19], 'glow').paint('+x', [3, 5, 27], [4, 15, 29], 'glow').paint('+z', [16, 5, 17], [17, 17, 18], 'glow');
    // skylights
    for (const z of [18, 22, 26]) { b.carve([19, 30, z], [29, 31, z + 2], { ceil: 'glow', walls: 'brass' }); }
    b.carve([33, 30, 19], [61, 31, 27], { ceil: 'void', walls: 'brass' }); // a glazed roof over the flight
    for (const x of [35, 43, 51]) b.paint('-y', [x, 29, 17], [x + 1, 30, 19], 'glow').paint('-y', [x, 29, 27], [x + 1, 30, 29], 'glow');
    for (const z of [10, 14, 18, 22, 26]) b.carve([4, 30, z], [16, 31, z + 2], { ceil: 'glow', walls: 'brass' });
    // glazed galleries along the lane and beside the pit
    const room = { walls: 'graphite', ceil: 'glow', floor: 'graphite' } as const, reveal = { walls: 'brass', floor: 'brass', ceil: 'brass' } as const;
    b.carve([34, 17, 9], [56, 27, 15], room).carve([34, 17, 15], [56, 27, 17], reveal).glass([34, 17, 16.2], [56, 27, 16.4]);
    b.carve([34, 17, 31], [56, 27, 37], room).carve([34, 17, 29], [56, 27, 31], reveal).glass([34, 17, 29.6], [56, 27, 29.8]);
    b.carve([5, 12, 31], [23, 27, 37], room).carve([5, 12, 29], [23, 27, 31], reveal).glass([5, 12, 29.6], [23, 27, 29.8]);
    b.fill([5, 18, 32], [23, 20, 37], { top: 'graphite', bottom: 'glow', sides: 'brass' });
    for (const x of [34, 39.4, 44.9, 50.4, 55.8]) b.box([x, 17, 16.1], [x + 0.2, 27, 16.5], 'brass').box([x, 17, 29.5], [x + 0.2, 27, 29.9], 'brass');
    for (const x of [5, 10.9, 16.9, 22.8]) b.box([x, 12, 29.5], [x + 0.2, 27, 29.9], 'brass');
    // light at the foot of things
    b.paint('-x', [23, 4, 17], [24, 5, 29], 'glow').paint('-z', [3, 4, 28], [23, 5, 29], 'glow').paint('+x', [31, 10, 17], [32, 11, 29], 'glow').paint('-x', [55, 13, 17], [56, 14, 29], 'glow');

    b.light({ kind: 'spot', pos: [26.5, 28, 26], dir: [0, -1, 0.05], angle: 22, color: '#f4f8ff', intensity: 420 });
    b.light({ kind: 'spot', pos: [15, 26, 23], dir: [-0.05, -1, -0.17], angle: 16, color: '#f4f8ff', intensity: 420 });
    b.light({ kind: 'spot', pos: [14, 28, 23], dir: [-0.6, -0.8, 0], angle: 18, color: '#fff2dc', intensity: 300 });
    b.light({ kind: 'spot', pos: [11, 28, 14], dir: [0, -1, 0], angle: 16, color: '#fff2dc', intensity: 240 });
    b.light({ kind: 'spot', pos: [54, 27, 23], dir: [0.63, -0.77, 0], angle: 20, color: '#f4f8ff', intensity: 420 });

    b.add(
      // the slab: six striped courses that travel as one, a hand's breadth above the floor
      ...[0, 1, 2, 3, 4, 5].map((i): MoverDef => ({ type: 'mover', id: `slab${i}`, size: [0.9, 1.95, 12], from: [29.05, 15.3 + i * 1.95, 17], to: [29.05, 1.3 + i * 1.95, 17], speed: 6, mat: i % 2 ? 'hull' : 'brass', when: 'b1' })),
      // a hood over the tilted slab: a throw can only fall short until the key has been pressed, so it is not on offer before
      { type: 'mover', id: 'hood', size: [4.3, 4, 4], from: [3.05, 15, 21], to: [3.05, 25.5, 21], speed: 3, mat: 'hull', when: 'pw' },
      // whoever dies comes back where they stood: death is no way home from the shelf. The shelf counts only on the first visit: later the barrier may be up, and then a death must lead home
      { type: 'checkpoint', id: 'cpDeck', box: { min: [3, 18, 9], max: [17, 22, 20] }, pos: [4, 18, 15.9], yaw: 257, repeat: true },
      { type: 'checkpoint', id: 'cpShelf', box: { min: [56, 15, 17], max: [63, 19, 29] }, pos: [59.5, 15, 23], yaw: 90 },
      { type: 'cube', id: 'c1', kind: 'weighted', pos: [15, 18.4, 12] },
      { type: 'button', id: 'b1', pos: [11, 18, 14], dir: '+y', accepts: 'cube' },
      { type: 'pedestal', id: 'pw', pos: [59, 15, 19], dir: '+y' },
      { type: 'door', id: 'lock', box: { min: [24.7, 15, 25.7], max: [27.3, 18.4, 25.9] }, through: 'z', when: 'pw' },
      { type: 'field', id: 'noCubes', box: { min: [56.2, 15.04, 17.1], max: [62.6, 15.3, 28.9] }, cubes: true }, // lies on the shelf like a mat: upright it veiled the white panel
      { type: 'pad', id: 'pdUp', pos: [15, 4, 26], dir: '+y', target: [14.5, 18, 13.5], apex: 3 },
      { type: 'hazard', id: 'acid', box: { min: [31, 2, 17], max: [56, 5, 29] }, kind: 'acid' },
      { type: 'exit', id: 'exit', pos: [26, 15, 27.4], dir: '-z', when: 'pw' },
      { type: 'trigger', id: 'say_sink', when: 'b1', say: 'l02_sink' }, { type: 'trigger', id: 'say_back', when: 'say_sink & !b1', say: 'l02_back' },
      { type: 'trigger', id: 'say_flight', box: { min: [13, 18, 20], max: [22, 30, 29] }, say: 'l02_mid' },
      { type: 'trigger', id: 'say_past', box: { min: [32, 6, 17], max: [54, 28, 29] }, say: 'l02_mid2' },
      { type: 'sign', id: 'num', pos: [24, 10.6, 23], dir: '-x', icon: 'number', size: 5 },
      { type: 'sign', id: 's_btn', pos: [11, 20.4, 9], dir: '+z', icon: 'button', text: 'barrier', size: 2 },
      { type: 'sign', id: 's_slab', pos: [28.4, 28.95, 23], dir: '-x', icon: 'danger', text: 'barrier', size: 1.9 },
      { type: 'sign', id: 's_fling', pos: [21, 20.6, 17], dir: '+z', icon: 'fling', size: 2.6 },
      { type: 'sign', id: 's_nocube', pos: [63, 17.4, 17.8], dir: '-x', icon: 'nocube', size: 1.1 },
      { type: 'sign', id: 's_exit', pos: [24.3, 17, 27.5], dir: '-x', icon: 'exit', text: 'key: far shelf', size: 2.4 },
      { type: 'sign', id: 's_pad', pos: [15, 8, 17], dir: '+z', icon: 'pad', size: 1.3 },
    );
    const props: [string, Vec3, number?, number?][] = [
      ['desk', [9, 12, 34], 180], ['chair', [9, 12, 35.4], 180], ['plant', [13, 12, 35.5]], ['bookshelf', [17, 12, 36.6], 180], ['terminal', [20, 12, 33.5], 180], ['bookshelf', [9, 20, 36.6], 180], ['bench', [15, 20, 34], 180], ['plant', [19, 20, 34]],
      ['bush', [38, 17, 12.5], 40, 1.5], ['bush', [45, 17, 12], 160, 1.9], ['bush', [52, 17, 12.7], 250, 1.4], ['fern', [41.6, 17, 13.2], 20, 1.6], ['fern', [48.6, 17, 13], 90, 1.6],
      ['bush', [37.5, 17, 34], 70, 1.7], ['bush', [44, 17, 34.6], 210, 1.4], ['bush', [51.5, 17, 34], 300, 1.9], ['fern', [41, 17, 33], 20, 1.6], ['fern', [48, 17, 33.2], 90, 1.6],
      ['bench', [4, 18, 12.6], 90], ['plant', [4, 18, 10]],
    ];
    props.forEach(([model, pos, yaw, scale], i) => b.add({ type: 'prop', id: `p${i}`, model, pos, yaw, scale }));
  },
  *solution(b) {
    yield* b.walk([14, 18, 13.5]); yield* b.grab('c1'); yield* b.walk([13, 18, 14]); yield* b.look([11, 18.4, 14]); yield* b.drop(); yield* b.wait(3.2);
    yield* b.walk([13, 18, 15.8]); yield* b.walk([11, 18, 19]); yield* b.shoot('b', [63, 16.8, 22.5]); yield* b.walk([13, 18, 15.5]); yield* b.shoot('a', [15, 19.3, 9]);
    yield* b.enter('a'); yield* b.land(); yield* b.walk([59, 15, 20.3]); yield* b.use('pw'); yield* b.enter('b'); yield* b.land();
    yield* b.walk([13, 18, 14]); yield* b.grab('c1'); yield* b.walk([15, 18, 12]); yield* b.drop(); yield* b.wait(2.8); // the slab comes back up
    yield* b.walk([14, 18, 16]); yield* b.shoot('b', [6, 17, 23]); yield* b.walk([14, 18, 17.05], { tol: 0.05 }); yield* b.shoot('a', [14, 4, 18.6]);
    yield* leap(b, [14, 18, 17.1], 180); yield* b.land(); yield* b.exit();
  },
};
export default def;
