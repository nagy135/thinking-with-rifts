import { Vector3 } from 'three';
import { coopLevel, type Vec3 } from '../types';
import type { Bot } from '../../sim/bot';
import { ACT2 } from '../themes';
import { frame, gate } from '../parts';

// West and east room, a thick wall between them with a walk on top: from the gallery in the south to the lift in the north.
// The one beam burns in the west along z = 30. Nothing but a pair of rifts brings it east.
const F = 4, G = 10, Y = F + 0.4;
/** onto a pad, hands off the keys while it throws */
function* thrown(b: Bot, pad: Vec3) { const it = b.walk(pad); while (b.p.onGround && !it.next().done) yield; b.stop(); yield* b.land(); if (b.feet.y < G - 0.1) b.fail('not up'); }

export default coopLevel({
  id: 'm03', index: 3, title: 'Party Line', tagline: 'One line, two extensions. Please do not hang up.',
  theme: ACT2, size: [74, 30, 60], par: { time: 170, rifts: 5 },
  hints: [
    'There is one beam in this chamber and it lives in the west. Everything that wants it in the east has to be asked for by both of you.',
    'A lens in the east turns the beam onto the first socket, and that earns the west a lens of its own. The lift wants the ring in the west and the second socket in the east at the same moment, from the same beam. So the beam has to go through the ring first and through the door afterwards.',
    'Mint shoots the white face the beam ends on, coral the one on the other side of that wall. Coral sets the lens into the beam and turns it south, to socket I. That drops a lens for mint: into the beam with it, turned north, through the ring. Mint moves the rift to the north wall, where the beam ends now, coral to the white face of the north wall in the east. Coral sets the lens where the beam comes down, north of the machine house, and turns it west, to socket II. Then a pad in each room throws you up to the lift.',
  ],
  build(b) {
    b.carve([4, F, 4], [70, 24, 56], { floor: 'graphite', walls: 'graphite', ceil: 'graphite' });
    b.fill([4, F, 44], [70, G, 56], { top: 'graphite', sides: 'graphite' }).fill([34, F, 4], [40, G, 44], { top: 'graphite', sides: 'graphite' });
    b.stairs([4, F, 36.8], 5, 6, '+z').stairs([65, F, 36.8], 5, 6, '+z'); // right up to the wall: a slot beside them would hold whoever falls in
    // slots of glass in the wall between: the two see each other work
    for (const [z0, z1] of [[15, 25], [35, 43]]) {
      b.carve([34, 5, z0], [40, 9, z1], { floor: 'graphite', walls: 'graphite', ceil: 'graphite' }).box([34, 5, z0], [40, 5.4, z1], 'graphite');
      for (const [x, k] of [[34, 0.12], [40, -0.12]]) { b.glass([Math.min(x, x + k), 5.4, z0], [Math.max(x, x + k), 9, z1]); const lo = Math.min(x - Math.sign(k) * 0.1, x + k), hi = Math.max(x - Math.sign(k) * 0.1, x + k); b.box([lo, 5.28, z0 - 0.15], [hi, 5.42, z1 + 0.15], 'brass').box([lo, 9, z0 - 0.15], [hi, 9.14, z1 + 0.15], 'brass'); for (const z of [z0 - 0.15, (z0 + z1) / 2 - 0.07, z1]) b.box([lo, 5.42, z], [hi, 9, z + 0.15], 'brass'); }
      b.box([36.9, 8.9, z0 + 0.4], [37.1, 9, z1 - 0.4], 'glow');
    }
    // white faces. In the west: where the beam ends now, and where it could end. In the east: opposite nothing that wants light
    const white = (dir: '+x' | '-x' | '+z', p: number, u0: number, u1: number) => {
      const s = dir[0] === '+' ? 1 : -1, z = dir === '+z', c = s > 0 ? p : p - 1; b.paint(dir, z ? [u0, F, c] : [c, F, u0], z ? [u1, F + 3, c + 1] : [c + 1, F + 3, u1], 'ceramic');
      const bar = (a: number, d: number, y0: number, y1: number, t: number, m: 'brass' | 'glow') => { const q0 = Math.min(p, p + s * t), q1 = Math.max(p, p + s * t); b.box(z ? [a, y0, q0] : [q0, y0, a], z ? [d, y1, q1] : [q1, y1, d], m); };
      bar(u0 - 0.25, u0, F, F + 3.25, 0.2, 'brass'); bar(u1, u1 + 0.25, F, F + 3.25, 0.2, 'brass'); bar(u0, u1, F + 3, F + 3.25, 0.2, 'brass');
    };
    white('-x', 34, 26, 34); white('+z', 4, 11, 27); white('+x', 40, 26, 34); white('+z', 4, 57, 67); white('-x', 70, 30, 36); white('+x', 4, 12, 20);
    // high white in the south halves: bright, and good for nothing but a fall
    b.paint('+x', [4, 14, 28], [5, 23, 54], 'ceramic').paint('-x', [69, 14, 28], [70, 23, 54], 'ceramic').paint('-z', [6, 13, 55], [68, 23, 56], 'ceramic');
    // the machine house in the east: behind it, in the corner, the second socket
    b.fill([40, F, 18], [55, 9, 21], 'graphite').box([54.9, F, 17.9], [55.1, 9.1, 21.1], 'brass').box([40, 9, 17.9], [55.1, 9.1, 18.05], 'brass').box([40, 9, 20.95], [55.1, 9.1, 21.1], 'brass');
    for (const x of [42, 46.4, 50.8]) b.box([x, 5, 20.99], [x + 2.6, 8, 21.05], 'brass').box([x + 0.12, 5.12, 21.02], [x + 2.48, 7.88, 21.07], 'graphite').box([x + 1.24, 5.3, 21.05], [x + 1.36, 7.7, 21.1], 'glow');

    // the window: the whole north wall over both rooms
    b.paint('+z', [6, 9, 4], [68, 22, 5], 'void'); frame(b, '+z', 4, [6, 68], [9, 22], { cut: 5, bar: 0.3, deep: 0.45 }); for (const x of [18.2, 30.6, 43.1, 55.5]) b.box([x, 9, 4], [x + 0.3, 22, 4.35], 'brass');
    // rails of light along walk and gallery
    for (const [x, k] of [[34, 1], [40, -1]]) b.box([Math.min(x, x + k * 0.2), G - 0.3, 4], [Math.max(x, x + k * 0.2), G + 0.02, 44], 'brass').box([Math.min(x, x - k * 0.05), G - 0.75, 4.5], [Math.max(x, x - k * 0.05), G - 0.6, 43.8], 'glow');
    for (const [x0, x1] of [[4, 34], [40, 70]]) b.box([x0, G - 0.3, 43.96], [x1, G + 0.02, 44.2], 'brass').box([x0 + 0.3, G - 0.75, 43.95], [x1 - 0.3, G - 0.6, 44], 'glow');
    for (const [x0, x1] of [[9.2, 34], [40, 64.8]]) { b.box([x0, G + 1, 44.05], [x1, G + 1.1, 44.17], 'brass'); for (let x = x0; x < x1; x += 3.1) b.box([x, G, 44.06], [x + 0.08, G + 1, 44.16], 'brass'); }
    // ribs with lamps on the long walls
    for (const z of [8, 21.5, 25, 37.5, 47, 53.4]) for (const x of [4, 70]) { const y0 = z > 43 ? G : F; b.box([x === 4 ? 4 : 69.4, y0, z], [x === 4 ? 4.6 : 70, 24, z + 0.8], 'graphite').box([x === 4 ? 4.6 : 69.34, y0 + 0.8, z + 0.34], [x === 4 ? 4.66 : 69.4, 23, z + 0.46], 'glow'); }
    for (const x of [6, 21, 36.6, 52.2, 67.2]) b.box([x, G, 55.4], [x + 0.8, 24, 56], 'graphite').box([x + 0.34, G + 1, 55.34], [x + 0.46, 23, 55.4], 'glow');
    // roof: two trays of light, a glazed slot over the walk
    for (const [x0, x1] of [[12, 15], [59, 62], [24, 26], [48, 50]]) { b.paint('-y', [x0, 23, 9], [x1, 24, 42], 'glow'); b.box([x0 - 0.2, 23.7, 8.8], [x0, 24, 42.2], 'brass').box([x1, 23.7, 8.8], [x1 + 0.2, 24, 42.2], 'brass'); }
    b.carve([33, 24, 12], [41, 27, 52], { walls: 'graphite', ceil: 'void' }); for (const z of [12, 22, 32, 42, 51.7]) b.box([33, 26, z], [41, 27, z + 0.3], 'brass');
    b.paint('-y', [8, 23, 47], [30, 24, 50], 'glow').paint('-y', [44, 23, 47], [66, 24, 50], 'glow');

    // the beam's house, a line on the floor under it, a line under the ring
    b.box([4, F, 29.3], [4.35, 5.4, 30.7], 'brass').box([4, 5.4, 29.7], [4.2, 23, 30.3], 'graphite').box([4.2, 5.6, 29.94], [4.25, 22, 30.06], 'glow');
    b.box([4.4, F, 29.95], [34, F + 0.02, 30.05], 'brass').box([17.95, F, 4], [18.05, F + 0.02, 29.95], 'brass').box([17.4, F, 29.4], [18.6, F + 0.025, 29.5], 'brass').box([17.4, F, 30.5], [18.6, F + 0.025, 30.6], 'brass').box([17.4, F, 29.5], [17.5, F + 0.025, 30.5], 'brass').box([18.5, F, 29.5], [18.6, F + 0.025, 30.5], 'brass');
    // a gate round the ring, so that it is found from across the room. Near the beam: a lens put down lands a degree or two off
    for (const x of [16.85, 19]) b.box([x, F, 22.92], [x + 0.15, 5.6, 23.08], 'brass'); b.box([16.85, 5.6, 22.9], [19.15, 5.75, 23.1], 'brass').box([17, 5.54, 22.95], [19, 5.6, 23.05], 'glow');
    gate(b, '+z', 7.1, 37, G, 1.2, 3.25, 0.9);
    // the short way up, once the lift is open: a pad in each room, set into a square of brass
    for (const [x, z] of [[26, 19], [52, 14.5]]) for (const [a0, a1, c0, c1] of [[-1.3, 1.3, -1.3, -1.18], [-1.3, 1.3, 1.18, 1.3], [-1.3, -1.18, -1.18, 1.18], [1.18, 1.3, -1.18, 1.18]]) b.box([x + a0, F, z + c0], [x + a1, F + 0.02, z + c1], 'brass');
    for (const [x, z, dx] of [[18, 22, 0], [12, 34, 0], [60, 34, 0]] as const) b.light({ kind: 'spot', pos: [x, 22, z], dir: [dx, -1, 0], angle: 34, color: '#ffe9c4', intensity: 210 });
    b.light({ kind: 'spot', pos: [47, 20, 11], dir: [-0.5, -1, 0], angle: 34, color: '#ffe9c4', intensity: 230 }).light({ kind: 'spot', pos: [62, 20, 12], dir: [0, -0.9, -0.6], angle: 26, color: '#ffe9c4', intensity: 230 }).light({ kind: 'spot', pos: [19, 20, 12], dir: [0, -0.9, -0.6], angle: 30, color: '#ffe9c4', intensity: 230 });
    b.light({ kind: 'spot', pos: [37, 23, 14], dir: [0, -1, -0.4], angle: 22, color: '#ffe9c4', intensity: 200 });
    for (const [x, k] of [[27, 1], [47, -1]]) b.light({ kind: 'spot', pos: [x, 16, 30], dir: [k * 0.6, -0.9, 0], angle: 26, color: '#ffe9c4', intensity: 170 });

    b.add(
      { type: 'laser', id: 'line', pos: [4.35, F + 0.5, 30], dir: '+x' },
      { type: 'relay', id: 'ring', pos: [18, Y, 23] },
      { type: 'receiver', id: 'first', pos: [52, Y, 44], dir: '-z' }, { type: 'receiver', id: 'second', pos: [40, Y, 11], dir: '+x' },
      { type: 'latch', id: 'heard', set: 'first' }, { type: 'latch', id: 'joined', set: 'ring & second' },
      { type: 'dropper', id: 'tubeE', pos: [60, 24, 26], dir: '-y', kind: 'lens', cube: 'lensE', when: '!againE' }, { type: 'pedestal', id: 'againE', pos: [66, F, 25], dir: '+y', hold: 1 },
      { type: 'dropper', id: 'tubeW', pos: [12, 24, 35], dir: '-y', kind: 'lens', cube: 'lensW', when: 'heard & !againW' }, { type: 'pedestal', id: 'againW', pos: [7, F, 24], dir: '+y', hold: 1 },
      { type: 'exit', id: 'exit', pos: [37, G, 6.2], dir: '+z', when: 'joined' },
      { type: 'pad', id: 'upW', pos: [26, F, 19], dir: '+y', target: [36, G, 13.5], apex: 2.5, when: 'joined' }, { type: 'pad', id: 'upE', pos: [52, F, 14.5], dir: '+y', target: [38, G, 13.5], apex: 2.5, when: 'joined' },
      { type: 'sign', id: 's_upW', pos: [34, 6.9, 13.2], dir: '-x', icon: 'pad', text: 'up to the lift', size: 1.8 }, { type: 'sign', id: 's_upE', pos: [40, 6.9, 13.8], dir: '+x', icon: 'pad', text: 'up to the lift', size: 1.5 },
      { type: 'sign', id: 'num', pos: [37, 15.6, 56], dir: '-z', icon: 'number', size: 5 },
      { type: 'sign', id: 's_line', pos: [4, 6.6, 28.2], dir: '+x', icon: 'laser', size: 1.5 },
      { type: 'sign', id: 's_first', pos: [54, 6.3, 44], dir: '-z', icon: 'receiver', text: 'I: a lens for the west', size: 2.2 }, { type: 'sign', id: 's_second', pos: [40, 6.6, 11], dir: '+x', icon: 'receiver', text: 'II: lift, with the ring', size: 2.2 },
      { type: 'sign', id: 's_ring', pos: [18, F + 0.02, 25.2], dir: '+y', icon: 'relay', text: 'lift, with socket II', size: 1.8 },
      { type: 'sign', id: 's_nE', pos: [66, F + 0.02, 27], dir: '+y', icon: 'lens', text: 'new lens', size: 1.4 }, { type: 'sign', id: 's_nW', pos: [7, F + 0.02, 26], dir: '+y', icon: 'lens', text: 'new lens', size: 1.4 },
      { type: 'sign', id: 's_exit', pos: [37, G + 0.02, 12], dir: '+y', icon: 'exit', size: 1.8 },
      { type: 'trigger', id: 'told1', when: 'heard', toast: 'The west has a lens now.' }, { type: 'trigger', id: 'told2', when: 'joined', toast: 'The lift is open and stays open. The pads throw you up to it.' },
      { type: 'prop', id: 'd1', model: 'ringdrive', pos: [47.5, 9.1, 19.5], yaw: 90, scale: 0.55 },
      { type: 'prop', id: 'be1', model: 'bench', pos: [14, G, 54.4], yaw: 180 }, { type: 'prop', id: 'be2', model: 'bench', pos: [60, G, 54.4], yaw: 180 }, { type: 'prop', id: 'pl1', model: 'planter', pos: [18, G, 54.7], yaw: 180 }, { type: 'prop', id: 'pl2', model: 'planter', pos: [56, G, 54.7], yaw: 180 },
      { type: 'prop', id: 't1', model: 'terminal', pos: [31, G, 54.4], yaw: 180 }, { type: 'prop', id: 't2', model: 'terminal', pos: [43, G, 54.4], yaw: 180 },
    );
  },
  coop: {
    spawns: [{ pos: [33, G, 48.5], yaw: 14, pitch: -6 }, { pos: [41, G, 48.5], yaw: -14, pitch: -6 }],
    guns: ['a', 'b'],
    solutions: [
      function* (b) {
        yield* b.walk([7, G, 47]); yield* b.walk([7, G, 44.4]); yield* b.walk([7, F, 35.5]); yield* b.walk([16, F, 34]); yield* b.shoot('a', [34, F + 1.2, 30], 0.4);
        yield* b.until(() => b.on('heard'), 'the first socket', 60); yield* b.until(() => b.ent('lensW').alive && b.ent('lensW').pos.y < F + 0.6, 'my lens'); const c = b.ent('lensW').pos; yield* b.walk([c.x + 1.6, F, c.z]); yield* b.grab('lensW');
        yield* b.walk([18, F, 34]); yield* b.face(0, -25); yield* b.walk([18, F, 31.45], { strafe: true, tol: 0.03 }); yield* b.wait(0.7); yield* b.drop(); yield* b.until(() => b.on('ring'), 'the ring');
        yield* b.shoot('a', [18, F + 1.2, 4], 0.5); yield* b.until(() => b.on('joined'), 'both ends', 60);
        yield* b.walk([20.5, F, 31]); yield* thrown(b, [26, F, 19]); yield* b.exit();
      },
      function* (b) {
        yield* b.walk([67, G, 47]); yield* b.walk([67, G, 44.4]); yield* b.walk([67, F, 35.5]); yield* b.until(() => b.ent('lensE').pos.y < F + 0.6, 'the lens'); let c = b.ent('lensE').pos;
        yield* b.walk([c.x + 1.6, F, c.z]); yield* b.shoot('b', [40, F + 1.2, 30], 0.4); yield* b.grab('lensE'); yield* b.until(() => b.riftOpen('a'), 'the west half', 30); yield* b.wait(0.3);
        // the beam as it comes out here
        const seg = () => { const s = b.ent('line').beams; return s.length > 1 ? s[s.length - 1] : null; }; yield* b.until(() => !!seg(), 'the beam', 10); const z = seg()!.from.z;
        yield* b.walk([52, F, z - 4]); yield* b.face(180, -25); yield* b.walk([52, F, z - 1.45], { strafe: true, tol: 0.03 }); yield* b.wait(0.7); yield* b.drop(); yield* b.until(() => b.on('heard'), 'the first socket'); yield* b.wait(1);
        yield* b.grab('lensE'); yield* b.walk([57.5, F, 24]); yield* b.walk([57.5, F, 14]); yield* b.shoot('b', [62, F + 1.2, 4], 0.8);
        yield* b.until(() => b.on('ring') && b.riftOpen('a', [18, F + 1.2, 4], 1), 'the west to send it round', 60); yield* b.until(() => !!b.ent('lensW').beams.length && b.ent('lensW').beams.length > 1, 'the beam', 10); const x = b.ent('lensW').beams.at(-1)!.from.x;
        yield* b.walk([x + 3.5, F, 13]); yield* b.walk([x + 3.5, F, 11]); yield* b.look(new Vector3(40, Y, 11)); yield* b.face(90, -25); yield* b.walk([x + 1.45, F, 11], { strafe: true, tol: 0.03 }); yield* b.wait(0.7); yield* b.drop(); yield* b.until(() => b.on('joined'), 'both ends', 20);
        yield* b.walk([x + 1.6, F, 13.6]); yield* thrown(b, [52, F, 14.5]); yield* b.exit();
      },
    ],
  },
});
