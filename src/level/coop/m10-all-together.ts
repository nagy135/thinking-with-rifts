import type { Bot } from '../../sim/bot';
import { coopLevel, type Vec3 } from '../types';
import { ACT4 } from '../themes';

// Three platforms in the open: west (start), east (the tower), and the crown in the north with the lift. Only the machine crosses the gaps, and nothing on the far sides takes a rift one could walk out of.
// Every stage moves exactly one rift, by turns: coral feeds the gate in the west with the bridge, then with the stream; mint takes the stream into the shaft; coral turns the shaft into a sling.
const WW: Vec3 = [6.15, 15.2, 64], N1: Vec3 = [16, 15.2, 44.15], SE: Vec3 = [79.85, 17.2, 64], FP: Vec3 = [56.5, 10, 59.5], SP: Vec3 = [56.5, 15, 48];
const def = coopLevel({
  id: 'm10', index: 10, title: 'All Together', tagline: 'Everything at once, and both of you. What could possibly need explaining.',
  theme: ACT4, size: [92, 52, 84], openWorld: true, par: { time: 150, rifts: 5 },
  hints: [
    'The way over is one machine in three steps: a bridge for the one, a stream for the other, a fall for both. Look where each beam ends, and who of you can reach that place with a rift.',
    'The gate behind the start gives back whatever goes in at the other end. First the bridge, while one of you stays on the plate. Then the stream from the tower. In the tower both plates open the shaft, and the same stream comes up through its floor.',
    'Mint stands on the plate and shoots the gate, coral shoots the white wall where the bridge ends and crosses. Over there coral starts the stream at the pedestal and shoots the white wall where it ends: mint steps in and follows. One plate each in the tower, then mint shoots the floor of the shaft, and both ride up. From the prow coral shoots the tilted plate below, then both jump down the shaft. On the crown stand on both plates at the same time, and the lift opens.',
  ],
  coop: {
    guns: ['a', 'b'], spawns: [{ pos: [11, 14, 67.5], yaw: 340, pitch: 2 }, { pos: [14, 14, 68.5], yaw: 336, pitch: 2 }],
    solutions: [
      function* (b) {
        yield* b.walk([10, 14, 60.5]); yield* b.shoot('a', WW, 0.4); yield* b.until(() => b.mateAt([50, 14, 64], 7) && !b.on('br') || b.on('eng'), 'the other one over there', 60);
        yield* b.until(() => b.on('eng') && b.riftOpen('b', SE, 1), 'the stream', 60); yield* b.wait(0.6);
        yield* b.walk([11, 14, 62.4]); { const w = b.walk([11.4, 14, 64], { timeout: 6 }); while (!b.p.inFunnel && !w.next().done) yield; b.stop(); }
        yield* b.until(() => b.p.pos.x > 49, 'the tower', 20); yield* b.push(0, 0.9); yield* b.land();
        yield* b.walk([50, 14, 57]); yield* b.until(() => b.on('lid'), 'both plates', 30); yield* b.wait(0.6);
        yield* b.walk([54.5, 14, 59.5]); yield* b.shoot('a', FP, 0.9); yield* b.wait(0.5); yield* ride(b);
        yield* b.walk([53, 30, 57]); yield* b.until(() => b.riftOpen('b', SP, 1), 'the tilted plate', 40); yield* b.wait(0.4); yield* leap(b);
        yield* b.walk([47, 22, 16]); yield* b.walk([38.5, 22, 16]); yield* b.until(() => b.on('fin'), 'both plates', 40); yield* b.walk([47, 22, 16]); yield* b.walk([62.5, 22, 25]); yield* b.exit();
      },
      function* (b) {
        yield* b.walk([11, 14, 64.5]); yield* b.walk([11, 14, 61]); yield* b.shoot('b', N1, 0.4); yield* b.until(() => b.on('br') && b.ent('br').t > 0.95, 'the bridge', 20); yield* b.wait(0.5);
        yield* b.walk([10, 14, 64]); yield* b.walk([50, 14, 64], { timeout: 20 }); yield* b.walk([51, 14, 57]); yield* b.walk([60.5, 14, 56.6]); yield* b.walk([67.6, 14, 58.6]); yield* b.walk([67.6, 14, 60.4]); yield* b.use('eng'); yield* b.shoot('b', SE, 0.5);
        yield* b.walk([67.4, 14, 57.6]); yield* b.walk([60.5, 14, 56.6]); yield* b.until(() => b.mate.pos.x > 48 && b.mate.onGround, 'the other one', 60); yield* b.walk([61, 14, 57]); yield* b.until(() => b.on('lid'), 'both plates', 30);
        yield* b.until(() => b.riftOpen('a', FP, 1.2), 'the floor of the shaft', 30); yield* b.wait(1); yield* b.walk([59, 14, 57]); yield* b.walk([58.8, 14, 59.5]); yield* ride(b);
        yield* b.walk([53, 30, 56]); yield* b.walk([56.5, 30, 55.4]); yield* b.walk([56.5, 30, 54.4]); yield* b.shoot('b', SP, 0.6); yield* b.walk([56.5, 30, 56]); yield* b.walk([53.4, 30, 56]); yield* b.until(() => b.mate.pos.z < 40, 'the other one gone', 40); yield* leap(b);
        yield* b.walk([66, 22, 16]); yield* b.walk([74.5, 22, 16]); yield* b.until(() => b.on('fin'), 'both plates', 40); yield* b.walk([66, 22, 16]); yield* b.walk([64.5, 22, 25]); yield* b.exit();
      },
    ],
  },
  build(b) {
    const line = (min: Vec3, max: Vec3) => b.box(min, max, 'glow'), trim = (min: Vec3, max: Vec3) => b.box(min, max, 'brass');
    // ---- west: deck, the wall with the gate, the block that throws the bridge, and the slab where it ends
    b.fill([2, 6, 57], [6, 30, 71], 'hull').fill([6, 11, 57], [20, 14, 71], { top: 'graphite', bottom: 'hull', sides: 'hull' });
    b.box([6, 14, 63], [6.15, 16.5, 65], 'ceramic'); b.fill([14, 11, 56], [18, 15, 58], 'hull');
    b.fill([13, 11, 40], [19, 20, 44], 'hull'); b.box([15, 14, 44], [17, 16.5, 44.15], 'ceramic');
    // ---- east: the deck with the shaft beside the stream, the wall that hides the slab behind it, the balcony with the same hole, and a roof the stream ends at
    b.fill([46, 11, 55], [70, 14, 67], { top: 'graphite', bottom: 'hull', sides: 'hull' }).fill([54, 7, 57], [64, 11, 64], 'hull').carve([55, 10, 58], [58, 14, 61], { floor: 'ceramic', walls: 'graphite' });
    // the way back out of the shaft: through a hatch in its south wall and up a stair to the deck. The hatch opens with the lid, so nobody is at the bottom before it is time
    b.carve([56, 10, 61], [58, 13, 63], { floor: 'graphite', walls: 'graphite', ceil: 'graphite' }).carve([58, 10, 61], [63, 14, 63], { floor: 'graphite', walls: 'graphite' }).stairs([58, 10, 61], 2, 4, '+x').box([62.8, 10, 61], [63, 14, 63], 'graphite');
    b.fill([63, 14, 60], [66, 40, 69], 'hull'); b.fill([51, 28, 54], [63, 30, 66], { top: 'graphite', bottom: 'hull', sides: 'hull' });
    b.carve([55, 28, 58], [58, 30, 61], { walls: 'brass' }); b.fill([53, 36, 56], [66, 38, 63], 'hull');
    // the tilted plate on its arm, and the slab in the east where the stream ends
    b.fill([55, 8, 50], [58, 13, 55], 'hull'); b.panel(SP, 180, 45, 3, 3.4, 'ceramic', 1.8);
    b.fill([80, 11, 60], [84, 24, 68], 'hull'); b.box([79.85, 16, 63], [80, 18.5, 65], 'ceramic');
    // ---- north: the crown
    b.fill([46, 19, 10], [67, 22, 34], { top: 'graphite', bottom: 'hull', sides: 'hull' }).fill([36, 19, 10], [46, 22, 22], { top: 'graphite', bottom: 'hull', sides: 'hull' }).fill([67, 19, 10], [77, 22, 22], { top: 'graphite', bottom: 'hull', sides: 'hull' }).fill([53, 19, 5], [60, 22, 10], { top: 'graphite', bottom: 'hull', sides: 'hull' });

    // ---- what carries it all: one spine under the three platforms, deep in the void box so that nobody ever stands on it
    b.fill([4, 2, 61], [84, 5, 67], 'hull').fill([53, 2, 8], [60, 5, 61], 'hull').fill([14, 2, 41], [18, 5, 61], 'hull').fill([14, 5, 41], [18, 11, 43], 'hull').fill([8, 5, 61], [14, 6, 67], 'hull').fill([80, 5, 62], [84, 11, 66], 'hull').fill([52, 5, 14], [61, 19, 24], 'hull').fill([54, 5, 57], [59, 7, 62], 'hull').fill([60, 5, 60], [66, 11, 66], 'hull');
    for (let x = 22; x < 52; x += 6) { trim([x, 1.8, 60.8], [x + 0.6, 5.2, 67.2]); line([x + 1.6, 5, 63.9], [x + 5, 5.04, 64.1]); }
    for (let z = 26; z < 56; z += 6) { trim([52.8, 1.8, z], [60.2, 5.2, z + 0.6]); line([56.4, 5, z + 1.6], [56.6, 5.04, z + 5]); }
    for (const y of [7, 11, 15]) trim([51.8, y, 13.8], [61.2, y + 0.5, 24.2]);
    // a brass lip and a seam of light along every edge
    const rim = (x0: number, z0: number, x1: number, z1: number, y: number) => {
      for (const [a0, c0, a1, c1] of [[x0 - 0.12, z0 - 0.12, x1 + 0.12, z0], [x0 - 0.12, z1, x1 + 0.12, z1 + 0.12], [x0 - 0.12, z0, x0, z1], [x1, z0, x1 + 0.12, z1]]) { trim([a0, y - 0.5, c0], [a1, y, c1]); line([a0, y - 1.5, c0], [a1, y - 1.4, c1]); }
    };
    rim(6, 57, 20, 71, 14); rim(46, 55, 70, 67, 14); rim(51, 54, 63, 66, 30);
    for (const [x0, z0, x1, z1] of [[36, 9.88, 53, 10], [60, 9.88, 77, 10], [35.88, 9.88, 36, 22.12], [77, 9.88, 77.12, 22.12], [36, 22, 45.88, 22.12], [67.12, 22, 77, 22.12], [45.88, 22, 46, 34.12], [67, 22, 67.12, 34.12], [46, 34, 67, 34.12], [52.88, 4.88, 53, 10], [60, 4.88, 60.12, 10], [53, 4.88, 60, 5]]) { trim([x0, 21.5, z0], [x1, 22, z1]); line([x0, 20.5, z0], [x1, 20.6, z1]); }
    // ---- frames round everything that takes a rift
    for (const [y0, y1, z0, z1] of [[16.5, 16.8, 62.7, 65.3], [14, 16.5, 62.7, 63], [14, 16.5, 65, 65.3]]) trim([6, y0, z0], [6.25, y1, z1]);
    for (const [y0, y1, x0, x1] of [[16.5, 16.8, 14.7, 17.3], [13.7, 14, 14.7, 17.3], [14, 16.5, 14.7, 15], [14, 16.5, 17, 17.3]]) trim([x0, y0, 44], [x1, y1, 44.25]);
    for (const [y0, y1, z0, z1] of [[18.5, 18.8, 62.7, 65.3], [15.7, 16, 62.7, 65.3], [16, 18.5, 62.7, 63], [16, 18.5, 65, 65.3]]) trim([79.75, y0, z0], [80, y1, z1]);
    // the walls: brass ribs with light between them
    for (const z of [57, 60.6, 67, 70.6]) trim([6, 14, z], [6.3, 30, z + 0.4]); for (const z of [58.9, 68.9]) line([6, 15, z], [6.04, 29, z + 0.2]); trim([6, 29.6, 57], [6.4, 30, 71]);
    for (const z of [60, 68.6]) trim([62.7, 14, z], [63, 28, z + 0.4]); line([62.96, 15, 67.4], [63, 27.4, 67.6]); line([62.96, 30.4, 66.6], [63, 35.6, 66.8]); for (const z of [60, 68.6]) trim([66, 14, z], [66.3, 40, z + 0.4]); line([66, 20, 66.9], [66.04, 39, 67.1]); line([66, 20, 60.9], [66.04, 39, 61.1]);
    for (const x of [13, 18.6]) trim([x, 11, 44], [x + 0.4, 20, 44.3]); trim([13, 19.6, 44], [19, 20, 44.4]); for (const z of [60, 67.6]) trim([79.7, 11, z], [80, 24, z + 0.4]); trim([79.6, 23.6, 60], [80, 24, 68]); for (const z of [61.4, 66.4]) line([79.96, 12, z], [80, 23, z + 0.2]);
    trim([52.7, 36, 55.7], [66, 36.4, 56]); trim([52.7, 36, 63], [63, 36.4, 63.3]); trim([52.7, 36, 56], [53, 36.4, 63]); for (const [x0, z0, x1, z1] of [[54.8, 57.8, 58.2, 58], [54.8, 61, 58.2, 61.2], [54.8, 58, 55, 61], [58, 58, 58.2, 61]]) line([x0, 35.96, z0], [x1, 36, z1]);
    // the hatch and the stair: a slim frame flush with the shaft (a strip on its wall would catch whoever falls), a lip round the opening in the deck, a seam of light in the corridor
    trim([56, 10, 61], [56.12, 13, 61.2]); trim([57.88, 10, 61], [58, 13, 61.2]); trim([56.12, 12.88, 61], [57.88, 13, 61.2]); line([56.95, 12.97, 61.7], [57.05, 13, 62.9]);
    trim([58.2, 14, 60.85], [63, 14.03, 61]); trim([57.85, 14, 63], [63, 14.03, 63.15]); trim([57.85, 14, 61.2], [58, 14.03, 63]); line([58, 12.4, 62.95], [62.6, 12.5, 63]);
    // ---- light in the floor: the lane of the gate runs on in the tower, and every plate is wired to what it does
    for (const z of [62.6, 65.4]) { line([6.4, 14, z - 0.05], [20, 14.03, z + 0.05]); line([46, 14, z - 0.05], [z < 64 ? 57.75 : 62.7, 14.03, z + 0.05]); }
    line([57.65, 14, 62.65], [57.75, 14.03, 63.25]); line([57.65, 14, 63.25], [62.7, 14.03, 63.35]); // round the stair
    line([11.1, 14, 60.45], [16.05, 14.03, 60.55]); line([15.95, 14, 58], [16.05, 14.03, 60.45]);
    line([51.1, 14, 56.95], [59.9, 14.03, 57.05]); line([56.45, 14, 57.05], [56.55, 14.03, 57.8]); line([66.3, 14, 60.95], [67.8, 14.03, 61.05]);
    for (const y of [14, 30]) for (const [x0, z0, x1, z1] of [[54.8, 57.8, 58.2, 57.95], [54.8, 61.05, y === 14 ? 58 : 58.2, 61.2], [54.8, 57.95, 54.95, 61.05], [58.05, 57.95, 58.2, 61.05]]) line([x0, y, z0], [x1, y + 0.03, z1]);
    for (const x of [53.4, 59.5]) for (let z = 13; z < 33; z += 4) line([x, 22, z], [x + 0.1, 22.03, z + 2.6]);
    line([39.6, 22, 15.95], [73.4, 22.03, 16.05]); line([63.45, 22, 16.05], [63.55, 22.03, 28.6]);
    for (const x of [38.5, 74.5]) for (const [a0, a1, c0, c1] of [[-1.9, 1.9, -1.9, -1.8], [-1.9, 1.9, 1.8, 1.9], [-1.9, -1.8, -1.8, 1.8], [1.8, 1.9, -1.8, 1.8]]) line([x + a0, 22, 16 + c0], [x + a1, 22.03, 16 + c1]);
    // a lamp on each end of the crown, and the rail of the lookout, which also ends a long flight
    for (const x of [36.6, 75.8]) { trim([x, 22, 10.6], [x + 0.6, 29, 11.2]); b.box([x - 0.1, 29, 10.5], [x + 0.7, 32, 11.3], 'glow'); trim([x - 0.2, 32, 10.4], [x + 0.8, 32.3, 11.4]); }
    trim([53, 22.95, 5], [60, 23.1, 5.2]); for (const x of [53, 54.7, 56.4, 58.1, 59.8]) trim([x, 22, 5], [x + 0.2, 22.95, 5.2]);

    const P = (pos: Vec3, intensity: number, color = '#ffe9cf') => b.light({ kind: 'point', pos, color, intensity, radius: 0.7 }), S = (pos: Vec3, dir: Vec3, angle: number, intensity: number, color = '#ffffff') => b.light({ kind: 'spot', pos, dir, angle, color, intensity });
    P([13, 21, 63], 240); P([51, 21, 58], 220); P([68.5, 20, 63], 90); P([54, 33.6, 61], 70); P([56.5, 13, 58.7], 16); P([57, 12.2, 62.2], 7); P([60.4, 13.6, 62], 12); P([44, 28, 17], 190); P([69, 28, 17], 190); P([56.5, 30, 25], 240);
    S([15, 20, 64], [-0.9, -0.48, 0], 15, 380); S([16, 21, 56], [0, -0.42, -0.9], 14, 420); S([70, 22, 64], [0.9, -0.42, 0], 14, 380); S([56.5, 27.5, 45], [0, -0.97, 0.22], 14, 480); S([11, 25, 64], [-0.98, -0.1, 0], 34, 200);

    const s = def.size, V = (id: string, min: Vec3, max: Vec3) => b.add({ type: 'hazard', id, kind: 'void', box: { min, max } });
    V('v1', [-9, s[1] - 1, -9], [s[0] + 9, s[1] + 9, s[2] + 9]); V('v2', [-9, -9, -9], [s[0] + 9, s[1] + 9, 1]); V('v3', [-9, -9, s[2] - 1], [s[0] + 9, s[1] + 9, s[2] + 9]); V('v4', [-9, -9, -9], [1, s[1] + 9, s[2] + 9]); V('v5', [s[0] - 1, -9, -9], [s[0] + 9, s[1] + 9, s[2] + 9]);
    b.add(
      { type: 'hazard', id: 'v0', kind: 'void', box: { min: [-9, -9, -9], max: [s[0] + 9, 5.9, s[2] + 9] } },
      { type: 'button', id: 'hold', pos: [10, 14, 60.5], dir: '+y', accepts: 'player' }, { type: 'bridge', id: 'br', pos: [16, 14.12, 56], dir: '-z', side: 'x', when: 'hold' },
      { type: 'pedestal', id: 'eng', pos: [68.6, 14, 61], dir: '+y' }, { type: 'funnel', id: 'fu', pos: [66, 17.2, 64], dir: '+x', when: 'eng' },
      { type: 'button', id: 'e1', pos: [50, 14, 57], dir: '+y', accepts: 'player' }, { type: 'button', id: 'e2', pos: [61, 14, 57], dir: '+y', accepts: 'player' }, { type: 'latch', id: 'lid', set: 'e1 & e2' },
      { type: 'door', id: 'shaft', box: { min: [55, 13.6, 58], max: [58, 13.95, 61] }, through: 'y', when: 'lid' }, { type: 'door', id: 'hatch', box: { min: [56, 10, 61.25], max: [58, 13, 61.5] }, through: 'z', when: 'lid' }, { type: 'sign', id: 's_back', pos: [57, 13.3, 61], dir: '-z', icon: 'arrow_up', size: 0.5 },
      { type: 'trigger', id: 't1', box: { min: [51, 30, 54], max: [63, 36, 66] } }, { type: 'trigger', id: 't2', box: { min: [36, 22, 5], max: [77, 34, 34] } }, { type: 'latch', id: 'top', set: 't1 | t2' }, { type: 'pad', id: 'up', pos: [48, 14, 60.5], dir: '+y', target: [52.4, 30, 59], apex: 3, when: 'top' },
      { type: 'button', id: 'pl', pos: [38.5, 22, 16], dir: '+y', accepts: 'player' }, { type: 'button', id: 'pr', pos: [74.5, 22, 16], dir: '+y', accepts: 'player' }, { type: 'latch', id: 'fin', set: 'pl & pr' },
      { type: 'exit', id: 'exit', pos: [63.5, 22, 31], dir: '-z', when: 'fin' },
      { type: 'sign', id: 'num', pos: [6, 23.5, 64], dir: '+x', icon: 'number', size: 6 }, { type: 'sign', id: 's_w', pos: [6, 16.4, 59.6], dir: '+x', icon: 'bridge', size: 1.3 }, { type: 'sign', id: 's_r', pos: [6, 18, 64], dir: '+x', icon: 'rift', size: 1.5 },
      { type: 'sign', id: 's_n', pos: [16, 18.2, 44], dir: '+z', icon: 'bridge', size: 1.8 }, { type: 'sign', id: 's_s', pos: [80, 20.8, 64], dir: '-x', icon: 'funnel', size: 2.4 }, { type: 'sign', id: 's_e', pos: [66, 15.8, 62.2], dir: '+x', icon: 'funnel', size: 1.2 },
      { type: 'sign', id: 's_u', pos: [63, 20.5, 62], dir: '-x', icon: 'arrow_up', size: 1.8 }, { type: 'sign', id: 's_u2', pos: [63, 18, 62], dir: '-x', icon: 'funnel', size: 1.8 }, { type: 'sign', id: 's_f', pos: [56.5, 30.02, 56.2], dir: '+y', icon: 'fling', size: 1.8 }, { type: 'sign', id: 's_f2', pos: [63, 32.6, 62], dir: '-x', icon: 'fall', size: 1.6 },
      { type: 'sign', id: 's_p', pos: [48, 14.02, 62], dir: '+y', icon: 'pad', size: 1 }, { type: 'sign', id: 's_x', pos: [63.5, 22.02, 26.6], dir: '+y', icon: 'exit', size: 1.6 },
      { type: 'prop', id: 'b1', model: 'bench', pos: [56.5, 22, 7.4], yaw: 0 }, { type: 'prop', id: 'p1', model: 'planter', pos: [54, 22, 7.4] }, { type: 'prop', id: 'p2', model: 'planter', pos: [59, 22, 7.4] }, { type: 'prop', id: 'p3', model: 'planter', pos: [47.6, 22, 32.4] }, { type: 'prop', id: 'p4', model: 'bench', pos: [50.4, 22, 32.4], yaw: 0 },
      { type: 'prop', id: 'p5', model: 'planter', pos: [7.6, 14, 69.6] }, { type: 'prop', id: 'p6', model: 'bench', pos: [10.6, 14, 69.8], yaw: 0 }, { type: 'prop', id: 'p7', model: 'terminal', pos: [7.2, 14, 67.6], yaw: 270 },
      ...[7, 9, 11, 13, 15, 17, 19].map((x) => ({ type: 'prop' as const, id: `rw${x}`, model: 'railing', pos: [x, 14, 70.8] as Vec3 })), ...[37, 39, 41, 43, 45, 47, 49, 51, 62, 64, 66, 68, 70, 72, 74, 76].map((x) => ({ type: 'prop' as const, id: `rk${x}`, model: 'railing', pos: [x, 22, 10.2] as Vec3 })),
      ...[12, 14, 16, 18, 20].flatMap((z) => [36.2, 76.8].map((x) => ({ type: 'prop' as const, id: `rh${x > 50 ? 'r' : 'l'}${z}`, model: 'railing', pos: [x, 22, z] as Vec3, yaw: 90 }))),
      { type: 'checkpoint', id: 'cE', box: { min: [46, 14, 55], max: [70, 20, 67] }, pos: [52, 14, 61.5], yaw: 270 }, { type: 'checkpoint', id: 'cB', box: { min: [51, 30, 54], max: [63, 36, 66] }, pos: [53, 30, 55.4], yaw: 340 },
      { type: 'checkpoint', id: 'cK', box: { min: [36, 22, 5], max: [77, 30, 34] }, pos: [56.5, 22, 20], yaw: 0 },
    );
  },
});
/** into the stream that comes up the shaft, and off at the top */
function* ride(b: Bot) {
  const w = b.walk([56.5, 14, 59.5], { timeout: 8 }); while (!b.p.inFunnel && !w.next().done) yield; b.stop();
  yield* b.until(() => b.p.pos.y > 33, 'the top of the shaft', 20); yield* b.face(90); b.input.forward = 1; yield* b.until(() => b.p.onGround, 'the balcony', 6); b.stop(); yield; if (b.feet.y < 29.5) b.fail('fell back');
}
/** step into the hole in the balcony and fly */
function* leap(b: Bot) {
  yield* b.walk([53, 30, 59.5]); yield* b.walk([54.6, 30, 59.5], { tol: 0.08 }); yield* b.face(270, -10); b.input.forward = 0.45; for (let i = 0; i < 200 && (b.p.onGround || i < 3); i++) yield; b.stop();
  yield* b.pass(); yield* b.land(); if (b.feet.y < 21.5) b.fail('missed the crown');
}
export default def;
