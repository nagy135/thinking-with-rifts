import { coopLevel, type Vec3 } from '../types';
import { ACT1 } from '../themes';
import { frame, gate } from '../parts';

// Two halls, mirrored about x = 32. Over each hall hangs a balcony with one white face, and that face looks at the OTHER hall:
// whoever stands below it sees it only through glass. So nobody can open their own way up.
const W = 64, SIDES = [0, 1] as const;
/** x of the west half, mirrored for the east one */
const X = (s: 0 | 1, x: number) => (s ? W - x : x);
const D = (s: 0 | 1) => (s ? '-x' : '+x') as '+x' | '-x';

export default coopLevel({
  id: 'm01', index: 1, title: 'Handshake', tagline: 'Half a door each. It saves on doors.',
  theme: ACT1, size: [W, 34, 62], par: { time: 90, rifts: 5 },
  hints: [
    'Neither of you holds a door. Each of you holds half of one. {mark} or the middle mouse button points at things, and the other one sees where. Show them what you can see over their head.',
    'The white face above your own hall is behind glass, for you. For the other one it is not. So mint makes the way out above coral\'s hall, and coral makes the way in, on the low white wall beside them. Then you change roles.',
    'Mint shoots the white face on the balcony over coral\'s hall. Coral shoots the low white wall in their own hall and walks in. From up there coral shoots the white face over mint\'s hall. Mint shoots the low white wall in their own hall and walks in. Mint stands on the plate up there: that puts out coral\'s bridge. Coral crosses it and presses the pedestal at the lift, and mint has a bridge too.',
  ],
  build(b) {
    const box = (s: 0 | 1, a: Vec3, c: Vec3, m: Parameters<typeof b.box>[2]) => b.box([Math.min(X(s, a[0]), X(s, c[0])), a[1], a[2]], [Math.max(X(s, a[0]), X(s, c[0])), c[1], c[2]], m);
    const glass = (s: 0 | 1, a: Vec3, c: Vec3) => b.glass([Math.min(X(s, a[0]), X(s, c[0])), a[1], a[2]], [Math.max(X(s, a[0]), X(s, c[0])), c[1], c[2]]);
    const cells = (s: 0 | 1, a: Vec3, c: Vec3): [Vec3, Vec3] => [[Math.min(X(s, a[0]), X(s, c[0])), a[1], a[2]], [Math.max(X(s, a[0]), X(s, c[0])), c[1], c[2]]];
    b.carve([4, 4, 4], [60, 26, 56], { floor: 'graphite', walls: 'graphite', ceil: 'graphite' });
    // the raised roof over the middle, glazed: the sun falls through it into the west hall
    // white only far from the island, or somebody would drop onto it from up there
    b.carve([20, 26, 18], [44, 31, 52], { walls: 'graphite', ceil: 'void' }).paint('+x', [20, 26, 31], [21, 30, 52], 'ceramic').paint('-x', [43, 26, 31], [44, 30, 52], 'ceramic').paint('-z', [20, 26, 51], [44, 30, 52], 'ceramic');
    for (const z of [18, 26.3, 34.7, 43, 51.7]) b.box([20, 29.6, z], [44, 31, z + 0.3], 'brass');
    // the pit between the halls: the station's machinery runs along under the glass
    b.carve([30, 2, 18], [34, 4, 54], { floor: 'graphite', walls: 'graphite' }).paint('+x', [30, 2, 18], [31, 3, 54], 'glow').paint('-x', [33, 2, 18], [34, 3, 54], 'glow');
    // the lift's island
    b.fill([28, 4, 4], [36, 9, 14], 'graphite'); frame(b, '+z', 14, [28.6, 35.4], [4.4, 8.6], { cut: 1, low: true, bar: 0.12, deep: 0.1, corner: 'free' });
    b.box([28, 8.7, 13.9], [36, 9.02, 14.08], 'brass').glass([28, 9.02, 13.85], [36, 11.8, 14]).box([28, 11.8, 13.82], [36, 11.92, 14.03], 'brass'); for (const x of [28, 30.4, 33.48, 35.88]) b.box([x, 9, 13.82], [x + 0.12, 11.8, 14.03], 'brass');
    b.box([31.95, 9, 9.6], [32.05, 9.02, 12.6], 'brass');
    // the window: the whole end of the hall between the two towers
    b.paint('+z', [16, 6, 4], [28, 24, 5], 'void').paint('+z', [36, 6, 4], [48, 24, 5], 'void').paint('+z', [28, 9, 4], [36, 24, 5], 'void');
    frame(b, '+z', 4, [16, 48], [6, 24], { cut: 5, bar: 0.3, deep: 0.45 }); for (const x of [27.85, 35.85]) b.box([x, 6, 4], [x + 0.3, 24, 4.35], 'brass');
    b.paint('+z', [21, 4, 4], [28, 5, 5], 'glow').paint('+z', [36, 4, 4], [43, 5, 5], 'glow');

    // a lid of glass: a jump from the bridge must not end in the pit
    b.glass([29.15, 6.42, 14.05], [34.85, 6.5, 56]); for (const z of [24.5, 35, 45.5]) b.box([29.2, 6.38, z], [34.8, 6.52, z + 0.15], 'brass');

    for (const s of SIDES) {
      // tower with the white face, balcony in front of it, glass towards the hall below
      b.fill(...cells(s, [4, 4, 4], [16, 26, 14]), 'graphite').fill(...cells(s, [16, 4, 4], [21, 9, 14]), 'graphite');
      b.paint(D(s), ...cells(s, [16, 9, 5], [17, 12, 13]), 'ceramic');
      box(s, [16, 12, 4.6], [16.3, 12.25, 13.4], 'brass'); box(s, [16, 9, 4.6], [16.3, 12, 5], 'brass'); box(s, [16, 9, 13], [16.3, 12, 13.4], 'brass'); box(s, [16, 12.6, 5], [16.06, 12.75, 13], 'glow');
      glass(s, [16, 9.02, 13.8], [21, 13.6, 13.95]); box(s, [16, 8.7, 13.75], [21, 9.02, 14.05], 'brass'); box(s, [16, 13.6, 13.75], [21, 13.75, 14], 'brass'); box(s, [20.85, 9, 13.75], [21, 13.6, 14], 'brass');
      // parapet towards the gap, with a mouth for the bridge
      for (const [z0, z1] of [[4, 11.1], [12.9, 13.75]]) { box(s, [20.7, 9, z0], [21, 9.62, z1], 'graphite'); box(s, [20.66, 9.62, z0], [21.04, 9.7, z1], 'brass'); }
      box(s, [20.7, 9, 11.1], [21, 9.45, 12.9], 'brass'); box(s, [28.2, 9, 11.2], [28.4, 9.32, 12.8], 'brass');
      box(s, [21, 8.2, 4.2], [21.06, 8.35, 13.8], 'glow'); box(s, [27.94, 8.2, 4.2], [28, 8.35, 13.8], 'glow');
      // tower front: number, two tall lamps
      frame(b, '+z', 14, s ? [49, 59] : [5, 15], [5, 24], { cut: 2, low: true, bar: 0.2, deep: 0.25, corner: 'free' });
      for (const x of [6.4, 13.4]) box(s, [x, 7.4, 14], [x + 0.2, 21.6, 14.1], 'glow');
      // the outer wall: low white bays between ribs, lamps above
      b.paint(D(s), ...cells(s, [4, 4, 19], [5, 7, 52]), 'ceramic').paint(D(s), ...cells(s, [4, 13, 28], [5, 24, 52]), 'ceramic');
      box(s, [4, 7, 18.7], [4.2, 7.3, 52.3], 'brass'); box(s, [4, 12.7, 27.7], [4.2, 13, 52.3], 'brass'); box(s, [4, 7.9, 19], [4.06, 8.1, 52], 'glow');
      for (const z of [18.2, 26.4, 34.6, 42.8, 51]) box(s, [4, 4, z], [4.7, 26, z + 0.8], 'graphite'), box(s, [4.7, 5, z + 0.34], [4.75, 24.5, z + 0.46], 'glow');
      // wall of glass towards the pit: too high to climb, low enough to shoot over
      glass(s, [29, 4, 14.05], [29.15, 6.5, 56]); box(s, [28.95, 6.5, 14.05], [29.2, 6.62, 56], 'brass'); box(s, [28.95, 4, 14.05], [29.2, 4.15, 56], 'brass');
      for (const z of [14.1, 24.5, 35, 45.5, 55.85]) box(s, [28.95, 4.15, z], [29.2, 6.5, z + 0.15], 'brass');
      // where to stand for the shot over the glass: a line from the start, a lit square, a hand that points at the white face over the other hall. Flat, nobody trips over it
      box(s, [17.95, 4, 34.9], [18.05, 4.02, 41], 'brass');
      for (const [x0, x1, z0, z1] of [[17.1, 18.9, 33.1, 33.18], [17.1, 18.9, 34.82, 34.9], [17.1, 17.18, 33.18, 34.82], [18.82, 18.9, 33.18, 34.82]]) box(s, [x0, 4, z0], [x1, 4.02, z1], 'glow');
      const to = Math.atan2(30, 26), ray = (r0: number, r1: number, w: number, m: 'brass' | 'glow') => { const q = (r0 + r1) / 2; b.panel([X(s, 18 + Math.sin(to) * q), 4.02, 34 - Math.cos(to) * q], (s ? 1 : -1) * to * 180 / Math.PI, 90, w, r1 - r0, m, 0.02); };
      ray(1.45, 3.6, 0.1, 'brass'); ray(3.7, 4.1, 0.34, 'glow');
      // light
      b.paint('-y', ...cells(s, [8, 25, 20], [11, 26, 52]), 'glow'); box(s, [7.8, 25.7, 19.8], [8, 26, 52.2], 'brass'); box(s, [11, 25.7, 19.8], [11.2, 26, 52.2], 'brass');
      b.light({ kind: 'spot', pos: [X(s, 28), 22, 12], dir: [s ? 0.75 : -0.75, -0.72, -0.18], angle: 20, color: '#fff3dd', intensity: 330 });
      b.light({ kind: 'spot', pos: [X(s, 17), 25, 36], dir: [s ? 0.5 : -0.5, -1, 0], angle: 38, color: '#fff3dd', intensity: 170 });
      b.add(
        { type: 'button', id: s ? 'plateE' : 'plateW', pos: [X(s, 18.4), 9, 7.4], dir: '+y', accepts: 'player' },
        { type: 'bridge', id: s ? 'bridgeE' : 'bridgeW', pos: [X(s, 21), 9.12, 12], dir: D(s), side: 'z', when: s ? 'plateW | hand' : 'plateE | hand' },
        { type: 'sign', id: `num${s}`, pos: [X(s, 10), 16, 14], dir: '+z', icon: 'number', size: 5 },
        { type: 'sign', id: `s_face${s}`, pos: [X(s, 16), 13.9, 9], dir: D(s), icon: 'rift', size: 1.8 },
        { type: 'sign', id: `s_low${s}`, pos: [X(s, 4), 9.6, 31], dir: D(s), icon: 'rift', size: 1.8 },
        { type: 'sign', id: `s_plate${s}`, pos: [X(s, 18.4), 9.02, 9.6], dir: '+y', icon: 'bridge', text: 'theirs, not yours', size: 1.6 },
        { type: 'prop', id: `bench${s}`, model: 'bench', pos: [X(s, 9), 4, 54.6], yaw: 180 }, { type: 'prop', id: `plant${s}`, model: 'planter', pos: [X(s, 13), 4, 55], yaw: 180 },
        { type: 'prop', id: `term${s}`, model: 'terminal', pos: [X(s, 24.6), 4, 54.8], yaw: 180 },
      );
    }
    // the back wall, white above the spawns
    b.paint('-z', [4, 12, 55], [60, 24, 56], 'ceramic'); b.box([4, 11.7, 55.8], [60, 12, 56], 'brass').box([4, 10.9, 55.94], [60, 11.1, 56], 'glow');
    for (const x of [4, 17.6, 31.6, 45.6, 59.2]) b.box([x, 4, 55.3], [x + 0.8, 26, 56], 'graphite');
    gate(b, '+z', 6.9, 32, 9, 1.2, 3.25, 0.9);
    b.light({ kind: 'spot', pos: [32, 24, 15], dir: [0, -1, -0.45], angle: 24, color: '#fff3dd', intensity: 230 });
    b.add(
      { type: 'pedestal', id: 'hand', pos: [34.4, 9, 9.2], dir: '+y' },
      { type: 'sign', id: 's_hand', pos: [34.4, 9.02, 11], dir: '+y', icon: 'bridge', text: 'both', size: 1.5 },
      { type: 'exit', id: 'exit', pos: [32, 9, 6], dir: '+z' },
      { type: 'sign', id: 's_exit', pos: [32, 6.5, 14], dir: '+z', icon: 'exit', size: 2.6 },
      ...[22.5, 30, 37.5, 45].map((z, i) => ({ type: 'prop' as const, id: `drive${i}`, model: 'ringdrive', pos: [32, 2, z + 1.5] as Vec3, scale: 0.62 })),
    );
  },
  coop: {
    spawns: [{ pos: [18, 4, 42], yaw: -13, pitch: 8 }, { pos: [46, 4, 42], yaw: 13, pitch: 8 }],
    guns: ['a', 'b'],
    solutions: [
      function* (b) {
        yield* b.walk([19, 4, 34]); yield* b.shoot('a', [48, 10.6, 8]); yield* b.until(() => b.mateAt([45.6, 9, 8], 6), 'the other one on their balcony', 30);
        yield* b.until(() => b.riftOpen('b', [16, 10.6, 9], 4), 'the way out up here', 30); yield* b.walk([8, 4, 31]); yield* b.shoot('a', [4, 5.4, 31]); yield* b.enter('a');
        yield* b.land(); yield* b.walk([18.4, 9, 7.4]); yield* b.until(() => b.on('hand'), 'the hand', 30); yield* b.walk([18.4, 9, 12]); yield* b.walk([30, 9, 12]); yield* b.walk([32, 9, 11]); yield* b.exit();
      },
      function* (b) {
        yield* b.walk([56, 4, 31]); yield* b.until(() => b.riftOpen('a', [48, 10.6, 8], 4), 'the way out up here', 30); yield* b.shoot('b', [60, 5.4, 31]); yield* b.enter('b');
        yield* b.land(); yield* b.walk([44.6, 9, 10]); yield* b.shoot('b', [16, 10.6, 9]); yield* b.until(() => b.on('plateW'), 'my bridge', 30);
        yield* b.walk([45, 9, 12]); yield* b.walk([34, 9, 12]); yield* b.walk([33.6, 9, 10.6]); yield* b.use('hand'); yield* b.walk([32, 9, 11]); yield* b.exit();
      },
    ],
  },
});
