import { coopLevel, type Vec3 } from '../types';
import type { LevelBuilder } from '../builder';
import type { Bot } from '../../sim/bot';
import { ACT3 } from '../themes';
import { beam, liftFrame } from '../frames';
import { greatWindow } from '../window';

/** the four plates: end of the tube, beside the quay, over the far quay */
const T: Vec3 = [80, 16, 6], P1: Vec3 = [4, 11.5, 40], P2: Vec3 = [70, 11.5, 4], C: Vec3 = [22, 24, 44];

/** a plate just as high as a rift, 2w wide, in a brass frame; `d` = the way it faces, u runs along the wall */
function plate(b: LevelBuilder, d: '+x' | '-x' | '+z' | '-z', [x, y, z]: Vec3, w = 0.75) {
  const s = d[0] === '+' ? 1 : -1, wx = d[1] === 'x', at = wx ? x : z, u = wx ? z : x;
  const bx = (u0: number, u1: number, y0: number, y1: number, deep: number, m: 'ceramic' | 'brass' | 'glow') => { const lo = Math.min(at, at + s * deep), hi = Math.max(at, at + s * deep); b.box(wx ? [lo, y0, u0] : [u0, y0, lo], wx ? [hi, y1, u1] : [u1, y1, hi], m); };
  bx(u - w, u + w, y - 1.25, y + 1.25, 0.1, 'ceramic');
  for (const k of [-w - 0.4, w + 0.2]) bx(u + k, u + k + 0.2, y - 1.65, y + 1.65, 0.25, 'brass');
  for (const k of [-1.65, 1.45]) bx(u - w - 0.2, u + w + 0.2, y + k, y + k + 0.2, 0.25, 'brass');
  for (const k of [-w - 0.75, w + 0.67]) bx(u + k, u + k + 0.08, y - 1.65, y + 1.65, 0.12, 'glow');
}
/** a plate on the floor that turns the stream while somebody stands on it: outline and sign */
function helm(b: LevelBuilder, id: string, [x, y, z]: Vec3) {
  for (const [x0, x1, z0, z1] of [[-1.4, 1.4, -1.4, -1.28], [-1.4, 1.4, 1.28, 1.4], [-1.4, -1.28, -1.28, 1.28], [1.28, 1.4, -1.28, 1.28]]) b.box([x + x0, y, z + z0], [x + x1, y + 0.03, z + z1], 'brass');
  b.add({ type: 'button', id, pos: [x, y, z], dir: '+y', accepts: 'player' });
}
const inTube = (q: { x: number; z: number }) => q.z < 9 && q.x < 68;
function* leave(b: Bot, to: Vec3) { yield* b.look([to[0], b.p.eye.y, to[2]]); b.input.forward = 1; yield* b.until(() => !b.p.inFunnel, 'the way out of the stream', 5); b.stop(); yield* b.land(); }

export default coopLevel({
  id: 'm05', index: 5, title: 'Ferry Service', tagline: 'One ferry, two passengers, no captain.',
  theme: ACT3, size: [84, 36, 62], par: { time: 90, rifts: 6 },
  hints: [
    'The stream only passes your quay on its way to nowhere. But a stream has two ends, and one of you can turn it round.',
    'Whoever travels needs the rift at the end of the glass tube, whoever stays needs the other one: that one has to move while the passenger is inside the tube. Later you change places, and colours.',
    'Coral shoots the plate at the end of the glass tube. Mint shoots the plate beside the quay and stands on the floor plate. Coral steps into the stream and is drawn into the tube. Mint moves the rift to the plate that faces the far quay, then steps off. Second trip: mint shoots the end of the tube, coral the plate in the ceiling above the first quay, and stands on the floor plate over there. Mint steps into the stream, coral moves the rift to the plate that faces the far quay and steps off.',
  ],
  coop: {
    spawns: [{ pos: [17, 10, 47], yaw: 292, pitch: 4 }, { pos: [17, 10, 50.5], yaw: 292, pitch: 4 }], guns: ['a', 'b'],
    solutions: [
      function* (b) {
        yield* b.land(); yield* b.walk([26, 10, 43]); yield* b.shoot('a', P1, 0.3); yield* b.walk([30, 10, 50]); yield* b.until(() => b.on('helmA'), 'the helm');
        yield* b.look(P2); yield* b.until(() => inTube(b.mate.pos), 'the passenger in the tube', 40); yield* b.wait(0.4); yield* b.shoot('a', P2, 0.3); yield* b.wait(0.3); yield* b.walk([26, 10, 50]);
        yield* b.until(() => b.riftOpen('b', C, 2.5), 'coral above the quay', 40); yield* b.shoot('a', T, 0.3); yield* b.walk([26, 10, 46]);
        const w = b.walk([b.world.rifts.b.pos.x, 10, b.world.rifts.b.pos.z], { timeout: 8 }); while (b.p.pos.y < 13 && !w.next().done) yield; b.stop();
        yield* b.until(() => b.p.pos.z > 40 && b.p.pos.x > 60, 'the far quay', 60); yield* leave(b, [76, 10, 46]); yield* b.exit();
      },
      function* (b) {
        yield* b.land(); yield* b.walk([24, 10, 46]); yield* b.shoot('b', T, 0.3); yield* b.until(() => b.riftOpen('a', P1) && b.on('helmA'), 'mint and the helm', 30); yield* b.wait(0.5);
        const w = b.walk([20, 10, 40], { timeout: 8 }); while (!b.p.inFunnel && !w.next().done) yield; b.stop();
        yield* b.until(() => b.p.pos.z > 42 && b.p.pos.x > 60, 'the far quay', 60); yield* leave(b, [76, 10, 44]);
        yield* b.walk([70, 10, 50]); yield* b.shoot('b', C, 2.4); yield* b.walk([66, 10, 50]); yield* b.until(() => b.on('helmF'), 'the helm'); yield* b.look(P2);
        yield* b.until(() => inTube(b.mate.pos), 'the passenger in the tube', 40); yield* b.wait(0.4); yield* b.shoot('b', P2, 0.3); yield* b.wait(0.3); yield* b.walk([66, 10, 47]); yield* b.exit();
      }],
  },
  build(b) {
    b.defaults = { floor: 'concrete', ceil: 'concrete', walls: 'concrete' };
    b.carve([4, 2, 4], [80, 30, 58]);
    // two quays that face each other over the water, and the low roof over the near one
    b.fill([12, 2, 36], [34, 10, 58], 'concrete').fill([62, 2, 36], [80, 10, 58], 'concrete').fill([13, 24, 37], [33, 30, 58], 'concrete');
    b.paint('-y', [20, 23, 42], [24, 24, 46], 'ceramic');
    b.add({ type: 'hazard', id: 'water', box: { min: [4, 1.9, 4], max: [80, 4, 58] }, kind: 'acid' });
    // the tube: glass on three sides, the great window on the fourth. Its far end is open, but shots do not get in or out along the way
    greatWindow(b, '+z', 4, [8, 58], [6, 28], { ribs: [18, 28, 38, 48], corner: 5 });
    b.glass([4, 14.35, 4.3], [61, 14.5, 8.15]).glass([4, 14.5, 8], [61, 17.5, 8.15]).glass([4, 17.5, 4.3], [61, 17.65, 8.15]); // the floor is so high that whoever stands in here stands in the stream
    for (const x of [4, 13.3, 22.9, 32.9, 42.9, 52.6, 60.8]) b.box([x, 14.1, 4.3], [x + 0.3, 14.35, 8.4], 'brass').box([x, 14.1, 8.15], [x + 0.3, 17.9, 8.4], 'brass').box([x, 17.65, 4.3], [x + 0.3, 17.9, 8.4], 'brass');
    for (const y of [14.1, 17.72]) b.box([4, y, 8.17], [61, y + 0.14, 8.3], 'brass');
    plate(b, '-x', T); plate(b, '+x', P1, 2.75); plate(b, '+z', P2, 3); // only the end of the tube has to be met exactly
    b.box([79.7, 13.2, 4], [80, 13.4, 8.6], 'brass').box([79.7, 18.6, 4], [80, 18.8, 8.6], 'brass').box([79.7, 13.4, 8.4], [80, 18.6, 8.6], 'brass').box([79.88, 13.4, 8.2], [80, 18.6, 8.32], 'glow');
    b.paint('-z', [14, 15, 57], [32, 23, 58], 'ceramic');
    // frame round the plate in the low roof, and its outline on the quay below
    for (const [x0, x1, z0, z1] of [[19.7, 24.3, 41.7, 42], [19.7, 24.3, 46, 46.3], [19.7, 20, 42, 46], [24, 24.3, 42, 46]]) b.box([x0, 23.75, z0], [x1, 24, z1], 'brass').box([x0, 10, z0], [x1, 10.02, z1], 'brass');
    // a glass screen right across the short way: one sees through it, nothing else gets through
    b.glass([48, 2, 33], [48.3, 14, 54]);
    for (const [y0, y1, z0, z1] of [[2, 14.3, 32.6, 33], [2, 14.3, 54, 54.4], [14, 14.3, 33, 54], [9.2, 9.35, 33, 54]]) b.box([47.8, y0, z0], [48.5, y1, z1], 'brass');
    for (const z of [38.2, 43.5, 48.8]) b.box([47.95, 2, z - 0.06], [48.35, 14, z + 0.06], 'brass');
    helm(b, 'helmA', [30, 10, 50]); helm(b, 'helmF', [66, 10, 50]);
    // the second window, behind the far quay, and light from the roof over the water
    greatWindow(b, '-z', 58, [63, 79], [13, 26], { ribs: [68, 73.5], corner: 3 });
    b.paint('-y', [40, 29, 14], [58, 30, 34], 'void').paint('-y', [64, 29, 38], [78, 30, 54], 'void'); for (const x of [46, 52]) b.box([x - 0.15, 29.6, 14], [x + 0.15, 30, 34], 'brass'); b.box([70.85, 29.6, 38], [71.15, 30, 54], 'brass');
    for (const [x0, x1, z0, z1] of [[8, 36, 12, 14], [8, 36, 24, 26], [62, 78, 12, 14], [62, 78, 28, 30], [40, 58, 46, 48]]) b.paint('-y', [x0, 29, z0], [x1, 30, z1], 'glow');
    b.paint('-y', [14, 23, 38], [32, 24, 39], 'glow').paint('-y', [14, 23, 50], [32, 24, 52], 'glow').paint('-y', [28, 23, 41], [29, 24, 48], 'glow').paint('-y', [15, 23, 41], [16, 24, 48], 'glow');
    // slanted ribs between wall and roof, with a seam of light
    for (const x of [38, 46, 54]) { beam(b, 'z', 57.4, [x, 4], [x, 30], 1.1, 0.8, 'graphite'); b.box([x - 0.04 + 0.44, 4, 56.7], [x + 0.48, 29, 56.8], 'glow'); }
    for (const z of [14, 22, 30]) { b.box([4, 4, z], [4.6, 29, z + 1], 'graphite').box([4.6, 5, z + 0.45], [4.64, 28, z + 0.55], 'glow'); b.box([79.4, 4, z], [80, 29, z + 1], 'graphite').box([79.36, 5, z + 0.45], [79.4, 28, z + 0.55], 'glow'); }
    b.paint('-z', [14, 12, 57], [32, 13, 58], 'glow').paint('+x', [4, 5, 44], [5, 28, 45], 'glow').paint('+x', [4, 5, 52], [5, 28, 53], 'glow').paint('-x', [79, 11, 38], [80, 27, 39], 'glow').paint('-x', [79, 11, 53], [80, 27, 54], 'glow');
    // edges of the quays
    for (const [x0, x1] of [[12, 34], [62, 80]]) b.box([x0, 9.7, 35.92], [x1, 10.02, 36.1], 'brass').box([x0, 9.1, 35.95], [x1, 9.22, 36], 'glow').box([x0, 6.4, 35.95], [x1, 6.46, 36], 'glow');
    b.box([33.9, 9.7, 36.1], [34.08, 10.02, 58], 'brass').box([34, 9.1, 36], [34.05, 9.22, 58], 'glow').box([34, 6.4, 36], [34.05, 6.46, 58], 'glow').box([61.92, 9.7, 36.1], [62.1, 10.02, 58], 'brass').box([61.95, 9.1, 36], [62, 9.22, 58], 'glow').box([61.95, 6.4, 36], [62, 6.46, 58], 'glow').box([11.92, 9.7, 36.1], [12.1, 10.02, 58], 'brass');
    // where the stream crosses a quay: two thin lines on the floor
    for (const z of [37.3, 42.7]) b.box([12.1, 10, z - 0.04], [33.9, 10.02, z + 0.04], 'brass'); for (const x of [67, 73]) b.box([x - 0.04, 10, 36.1], [x + 0.04, 10.02, 58], 'brass');
    // from each floor plate a line of light to the edge that looks at the nozzle
    b.box([12.1, 10, 49.95], [28.6, 10.03, 50.05], 'glow').box([4, 4, 49.95], [4.04, 11, 50.05], 'glow').box([4, 11, 9.95], [4.04, 11.1, 50.05], 'glow').box([4, 8.7, 9.95], [4.04, 15, 10.05], 'glow');
    liftFrame(b, 76.4, 10, 46);
    b.light({ kind: 'spot', pos: [75, 28, 46], dir: [0, -1, 0], angle: 30, color: '#f2fff4', intensity: 300 }).light({ kind: 'spot', pos: [22, 13, 44], dir: [0, 1, 0], angle: 26, color: '#ffffff', intensity: 60 }).light({ kind: 'spot', pos: [12, 20, 40], dir: [-0.8, -0.75, 0], angle: 20, color: '#ffffff', intensity: 120 })
      .light({ kind: 'spot', pos: [70, 20, 12], dir: [0, -0.75, -0.8], angle: 20, color: '#ffffff', intensity: 120 }).light({ kind: 'spot', pos: [71, 24, 7], dir: [0.8, -0.75, -0.08], angle: 20, color: '#ffffff', intensity: 120 }).light({ kind: 'spot', pos: [30, 22, 48], dir: [0, -1, 0.15], angle: 30, color: '#f2fff4', intensity: 120 });
    b.add(
      { type: 'funnel', id: 'stream', pos: [4, 16, 6], dir: '+x', reverse: 'helmA | helmF' },
      { type: 'checkpoint', id: 'cp_far', box: { min: [62, 9.9, 36], max: [80, 14, 58] }, pos: [73, 10, 41], yaw: 60, repeat: true },
      { type: 'checkpoint', id: 'cp_near', box: { min: [12, 9.9, 36], max: [34, 12, 58] }, pos: [17, 10, 47], yaw: 292, repeat: true },
      { type: 'exit', id: 'exit', pos: [76, 10, 46], dir: '-x' },
      { type: 'sign', id: 'num', pos: [34, 7.8, 47], dir: '+x', icon: 'number', size: 2 }, { type: 'sign', id: 'num2', pos: [23, 16.5, 58], dir: '-z', icon: 'number', size: 6 },
      { type: 'sign', id: 's_nozzle', pos: [4, 16, 11], dir: '+x', icon: 'reverse', size: 1.8 }, { type: 'sign', id: 's_stream', pos: [4, 20.4, 6], dir: '+x', icon: 'funnel', size: 2.4 },
      { type: 'sign', id: 's_hA', pos: [30, 10.03, 47.6], dir: '+y', icon: 'reverse', size: 1.5 }, { type: 'sign', id: 's_hF', pos: [66, 10.03, 47.6], dir: '+y', icon: 'reverse', size: 1.5 },
      { type: 'sign', id: 's_up', pos: [22, 10.03, 44], dir: '+y', icon: 'funnel', size: 1.6 }, { type: 'sign', id: 's_board', pos: [15, 10.03, 40], dir: '+y', icon: 'funnel', size: 1.6 },
      ...([[13.2, 57], [32.8, 57], [63.4, 57], [78.8, 37.2], [78.8, 56.6]] as const).map(([x, z], i) => ({ type: 'prop' as const, id: `g${i}`, model: i % 2 ? 'fern' : 'bush', pos: [x, 10, z] as Vec3, yaw: i * 70, scale: 1.3 })),
      ...([[12, 14.5, 58], [34.6, 14.5, 58]] as const).map(([x, y, z], i) => ({ type: 'prop' as const, id: `l${i}`, model: 'lightbar', pos: [x, y, z] as Vec3, dir: '-z' as const })),
    );
  },
});
