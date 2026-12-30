import type { LevelBuilder } from '../builder';
import type { LevelDef, Mat } from '../types';
import { ACT2 } from '../themes';

// The beam line runs along z = 14, from the white column at x = 62 down into the glass throat at x = 22. The loop stands at (13, 23.5).
const r2 = (v: number) => Math.round(v * 100) / 100; // node and browsers disagree in the last digit of sin(), and the lightmap hash would notice
/** slabs around an axis along x; skips the slabs whose middle lies between gap degrees (0 = south, 90 = up), and the lowest ones: nothing to stand on */
function coil(b: LevelBuilder, x: number, y: number, z: number, r: number, n: number, deep: number, thick: number, mat: Mat, gap: [number, number]) {
  const seg = r2(2 * r * Math.tan(Math.PI / n) + 0.02);
  for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 360 - 90, t = a * Math.PI / 180, south = a <= 90; if (a > gap[0] && a < gap[1] || a < -45 || a > 225) continue; b.panel([x, r2(y + r * Math.sin(t)), r2(z + r * Math.cos(t))], south ? 0 : 180, south ? a : 180 - a, deep, seg, mat, thick); }
}
/** a lying C around the loop, open towards the white column (yaw 101) so it never blocks the shot; half = only the side away from the gallery */
function hoop(b: LevelBuilder, y: number, r: number, h: number, thick: number, mat: Mat, half: boolean) {
  const n = 16, seg = r2(2 * r * Math.tan(Math.PI / n) + 0.02);
  for (let i = 0; i < n; i++) { const yaw = (i + 0.5) / n * 360, t = yaw * Math.PI / 180; if (half && Math.cos(t) > 0 || Math.abs(yaw - 101) < 24) continue; b.panel([r2(13 + r * Math.sin(t)), y, r2(23.5 + r * Math.cos(t))], yaw, 0, seg, h, mat, thick); }
}

const def: LevelDef = {
  id: 'l19', index: 9, title: 'Cyclotron', tagline: 'The chamber is twelve metres tall. The button is forty-four. I look forward to your letter of complaint.',
  theme: { ...ACT2, sun: { ...ACT2.sun!, dir: [-0.42, -0.2, 0.885] } }, size: [66, 75, 52], spawn: { pos: [17, 20, 35.2], yaw: 330 }, par: { time: 50, rifts: 7 },
  hints: [
    'There is no higher ledge. Could you use the same fall twice?',
    'What does a falling cube do if the floor leads to the ceiling? And what does it still have when you change your mind about the ceiling?',
    'Join the white floor socket to the white ceiling socket and drop the cube in from the gallery. Count to three, then move the ceiling\'s rift onto the launch plate under the shaft. Then do the same with yourself and the white column across the hall.',
  ],
  build(b) {
    b.carve([3, 3, 3], [63, 32, 37], { floor: 'concrete', walls: 'graphite', ceil: 'graphite' });
    b.carve([3, 32, 29], [23, 72, 36], { walls: 'graphite', ceil: 'graphite' });                         // the shaft
    b.carve([28, 9, 37], [59, 21, 49], { floor: 'tile', walls: 'ceramic', ceil: 'ceramic' });             // machine hall behind glass
    // deck in an L, terrace, and the bay sunk between them
    b.fill([3, 3, 18], [15, 20, 37], { top: 'graphite', sides: 'ceramic' }).fill([15, 3, 26], [24, 20, 37], { top: 'graphite', sides: 'ceramic' });
    b.fill([3, 3, 3], [15, 20, 10], { top: 'tile', sides: 'brass' }).fill([3, 3, 10], [14, 4, 18], 'graphite').fill([14, 3, 10], [15, 20, 18], 'brass').carve([14, 5, 10], [15, 19, 18], { walls: 'brass', floor: 'brass', ceil: 'brass' });
    b.paint('+y', [3, 20, 30], [18, 21, 37], 'tile');
    b.paint('-z', [3, 4, 17], [14, 20, 18], 'brass').paint('+x', [3, 4, 10], [4, 20, 18], 'brass').paint('+x', [3, 10, 12], [4, 11, 16], 'glow').paint('+x', [3, 15, 12], [4, 16, 16], 'glow');
    for (const y of [7, 12, 17]) b.paint('+z', [4, y, 10], [13, y + 1, 11], 'glow').paint('-z', [4, y, 17], [13, y + 1, 18], 'glow');
    b.glass([3, 20, 10], [14, 20.3, 18]).glass([14.6, 20, 10], [14.9, 23, 18]);
    // glass well over the lift: a fast arrival stops in front of it, not behind it
    b.glass([3, 7.2, 12.4], [6.75, 20, 15.6]).glass([3, 4, 12.6], [3.9, 7.4, 12.9]).glass([3, 4, 15.1], [3.9, 7.4, 15.4]);
    // the throat
    b.glass([15, 3, 9.8], [22, 23, 10]).glass([15, 3, 18], [22, 23, 18.2]).glass([14.6, 23, 9.8], [22, 23.3, 18.2]);
    for (const x of [15, 18.4, 21.6]) { const w = x > 21 ? 0.45 : 0.25; b.box([x, 3, 9.5], [x + w, 23.5, 9.9], 'brass').box([x, 3, 18.1], [x + w, 23.5, 18.5], 'brass').box([x, 23.25, 9.5], [x + w, 23.7, 18.5], 'brass'); }
    b.box([22.05, 4, 9.6], [22.2, 23.6, 9.8], 'glow').box([22.05, 4, 18.2], [22.2, 23.6, 18.4], 'glow').box([22.05, 23.4, 9.8], [22.2, 23.6, 18.2], 'glow');

    // gallery and loop
    b.fill([9, 27, 25], [17, 28, 30], { top: 'graphite', bottom: 'brass', sides: 'brass' });
    for (const z of [25, 29.6]) b.box([3, 27.1, z], [9, 27.9, z + 0.4], 'brass'); // brackets, clear of the pad's arc
    b.grate([11.8, 20, 22], [12, 32, 25]).grate([14, 20, 22], [14.2, 32, 25]).grate([11.8, 20, 21.8], [14.2, 32, 22]);
    b.paint('+y', [12, 20, 22], [14, 21, 25], 'ceramic').paint('-y', [12, 31, 22], [14, 32, 25], 'ceramic');
    for (const [x0, x1, z0, z1] of [[11.7, 12, 21.7, 25.2], [14, 14.3, 21.7, 25.2], [12, 14, 21.7, 22], [12, 14, 25, 25.2]]) b.box([x0, 19.9, z0], [x1, 20.05, z1], 'brass');
    for (const y of [23.6, 25.6]) { hoop(b, y, 3.1, 0.7, 0.35, 'brass', false); hoop(b, y, 2.74, 0.25, 0.08, 'glow', false); }
    for (const y of [28.4, 30.4]) { hoop(b, y, 3.1, 0.7, 0.35, 'brass', true); hoop(b, y, 2.74, 0.25, 0.08, 'glow', true); }

    // the white column
    b.paint('-x', [62, 20, 12], [63, 31, 16], 'ceramic');
    for (const z of [11.6, 16]) b.box([62.5, 4, z], [63, 32, z + 0.4], 'brass');
    b.box([62.5, 31, 12], [63, 31.4, 16], 'brass').box([62.5, 19.6, 12], [63, 20, 16], 'brass');
    // launch plate
    b.panel([20.5, 20.4, 32.5], 270, 83, 2, 3, 'ceramic', 2.2);
    // high tray
    b.fill([5, 61, 29], [8, 64, 36], 'brass').fill([3, 61, 29], [5, 63, 36], 'brass');
    b.box([3, 63, 29], [5, 65.2, 31.2], 'brass').box([3, 63, 33.8], [5, 65.2, 36], 'brass').box([5, 64, 29], [8, 65.2, 31.2], 'brass').box([5, 64, 33.8], [8, 65.2, 36], 'brass');

    // Two C magnets on the far half of the beam line. They are open towards the deck, so the column stays in sight from inside the loop.
    // None stand further west: from the spawn they would cross the star.
    for (const x of [44, 51.5]) {
      const y = r2(25.5 - 8 * ((62 - x) / 40) ** 2);
      coil(b, x, y, 14, 7.3, 18, 1.6, 0.8, 'brass', [-5, 82]); coil(b, x, y, 14, 6.46, 18, 0.5, 0.1, 'glow', [-5, 82]);
for (const z of [8.3, 19.1]) b.box([x - 0.45, 3, z], [x + 0.45, r2(y - 5.1), z + 0.6], 'brass');
      b.box([x - 0.5, r2(y - 1), 3], [x + 0.5, r2(y + 1), 7.1], 'graphite').box([x - 0.9, 3, 7.8], [x + 0.9, 5, 20.2], 'graphite');
    }

    // surfaces. White only where a rift cannot drop you beside the throat.
    b.paint('+z', [42, 4, 3], [63, 32, 4], 'ceramic').paint('-z', [28, 4, 36], [63, 32, 37], 'ceramic').paint('-z', [3, 20, 36], [14, 32, 37], 'ceramic').paint('+z', [3, 20, 3], [13, 32, 4], 'ceramic').paint('+x', [3, 20, 3], [4, 32, 37], 'ceramic').paint('-y', [42, 31, 3], [63, 32, 37], 'ceramic');
    b.paint('-x', [62, 6, 4], [63, 30, 9], 'brass').paint('-x', [62, 6, 19], [63, 30, 36], 'brass');
    for (const z of [6.3, 21.5, 24.5, 27.5, 30.5, 33.5]) b.box([62.6, 4, z], [63, 32, z + 0.5], 'graphite'); // no light and no white here: the column is the only pale thing on this wall
    // light
    for (const x of [38, 44, 50, 56]) b.paint('-y', [x, 31, 5], [x + 2, 32, 35], 'glow');
    b.paint('-y', [4, 31, 5], [10, 32, 7], 'glow').paint('-y', [4, 31, 12], [10, 32, 14], 'glow').paint('-y', [4, 31, 19], [9, 32, 21], 'glow');
    // The showpiece: one sheet of glass from the acid to the roof and on across the ceiling, behind the throat and the first magnets.
    // One rib beside the throat; from there to the magnets the glass is free, and that is where the star hangs from the spawn.
    b.paint('+z', [15, 4, 3], [42, 32, 4], 'void').paint('-y', [15, 31, 4], [42, 32, 27], 'void');
    for (const x of [22]) b.box([x - 0.3, 4, 3], [x + 0.3, 32, 3.6], 'graphite').box([x - 0.3, 31.4, 3.6], [x + 0.3, 32, 27], 'graphite').box([x - 0.05, 4, 3.6], [x + 0.05, 31.4, 3.64], 'glow');
    b.box([15, 31.4, 26.7], [42, 32, 27.2], 'graphite').box([41.7, 4, 3], [42.3, 32, 3.6], 'graphite');
    // up the shaft: a window on the side of the star, with the rings of light as rungs
    for (const [y0, y1] of [[36, 41], [42, 46], [47, 50], [51, 54], [55, 57], [58, 60], [61, 67]]) b.paint('+z', [10, y0, 29], [16, y1, 30], 'void');
    b.paint('+x', [3, 24, 5], [4, 25, 35], 'glow').paint('+x', [24, 5, 27], [25, 6, 36], 'glow').paint('-z', [28, 5, 36], [62, 6, 37], 'glow').paint('+z', [36, 5, 3], [62, 6, 4], 'glow');
    b.paint('-y', [30, 20, 40], [57, 21, 42], 'glow').paint('-y', [30, 20, 45], [57, 21, 47], 'glow');
    // rings of light up the shaft, closer together near the top
    for (const y of [35, 41, 46, 50, 54, 57, 60, 67]) b.paint('+x', [3, y, 29], [4, y + 1, 36], 'glow').paint('-x', [22, y, 29], [23, y + 1, 36], 'glow').paint('+z', [3, y, 29], [23, y + 1, 30], 'glow').paint('-z', [3, y, 35], [23, y + 1, 36], 'glow');
    b.paint('-y', [9, 71, 30], [21, 72, 35], 'glow');
    for (const x of [9, 16]) b.box([x, 32, 29], [x + 0.6, 72, 29.3], 'brass').box([x, 32, 35.7], [x + 0.6, 72, 36], 'brass');
    // glass front of the machine hall, trims
    b.glass([28, 9, 36.8], [59, 21, 37]);
    for (const x of [28, 35.7, 43.4, 51.1, 58.7]) b.box([x, 9, 36.7], [x + 0.3, 21, 37.05], 'brass');
    b.box([28, 20.8, 36.7], [59, 21.2, 37.05], 'brass').box([28, 8.8, 36.7], [59, 9.1, 37.05], 'brass');
    b.box([23.9, 19.7, 25.9], [24.1, 20.03, 37], 'brass').box([15, 19.7, 25.9], [24, 20.03, 26.1], 'brass').box([14.9, 19.7, 18.5], [15.1, 20.03, 26], 'brass');

    // the edge over the acid: a rail beside the cage and a line of light along the rest. The rail ends below the eye, so the shot at the column stays free.
    b.box([14.9, 20.88, 18.5], [15, 20.98, 26], 'brass').box([14.93, 20.45, 18.5], [14.97, 20.5, 26], 'brass'); for (const z of [18.5, 20.95, 23.45, 25.9]) b.box([14.9, 20, z], [15, 20.88, z + 0.1], 'brass');
    b.box([14.66, 20, 18.5], [14.76, 20.03, 26.34], 'glow').box([14.76, 20, 26.24], [23.76, 20.03, 26.34], 'glow').box([23.66, 20, 26.34], [23.76, 20.03, 37], 'glow');

    b.light({ kind: 'spot', pos: [54, 29, 14], dir: [1, -0.4, 0], angle: 34, color: '#fff6e6', intensity: 260 });
    b.light({ kind: 'spot', pos: [18, 30, 31], dir: [0.25, -1, 0.15], angle: 24, color: '#fff2dc', intensity: 150 });
    b.light({ kind: 'spot', pos: [9, 68, 32.5], dir: [-0.7, -1, 0], angle: 34, color: '#fff2dc', intensity: 160 });
    b.light({ kind: 'point', pos: [10, 13, 14], color: '#d8fff2', intensity: 60 });

    b.add(
      { type: 'pad', id: 'lift_pad', pos: [6, 20, 27.5], dir: '+y', target: [10.5, 28, 27.5], apex: 2 },
      { type: 'dropper', id: 'tube', pos: [15.5, 32, 27.5], dir: '-y', kind: 'weighted', cube: 'c1', when: '!again' },
      { type: 'pedestal', id: 'again', pos: [10, 28, 29.2], dir: '+y', hold: 1.5 },
      { type: 'button', id: 'btn', pos: [4, 63, 32.5], dir: '+y', accepts: 'cube' },
      { type: 'door', id: 'shut', box: { min: [14.2, 5, 10], max: [14.8, 19, 18] }, through: 'x', when: 'btn' },
      { type: 'hazard', id: 'acid', box: { min: [15, 2, 3], max: [63, 4, 37] }, kind: 'acid' },
      { type: 'exit', id: 'exit', pos: [5, 4, 14], dir: '+x' },
      { type: 'trigger', id: 'v_mid', when: 'btn', say: 'l19_mid' },
      { type: 'trigger', id: 'v_tray', box: { min: [3, 62.9, 29], max: [8, 67, 36] }, when: '!v_mid', say: 'l19_tray' },
      { type: 'trigger', id: 'v_mid2', box: { min: [30, 6, 6], max: [50, 32, 22] }, when: 'btn', say: 'l19_mid2' },
      { type: 'trigger', id: 'fast', box: { min: [12, 20, 22], max: [14, 32, 25] }, speed: 39, toast: 'Fast enough for the high tray.' },
      { type: 'sign', id: 's_num', pos: [3, 28, 32], dir: '+x', icon: 'number', size: 5 },
      // the way out leads through the gold frames: the arrow points at them, not down through the glass
      { type: 'sign', id: 's_exit', pos: [7.6, 24.6, 3], dir: '+z', icon: 'exit', size: 2.6 }, { type: 'sign', id: 's_way', pos: [10.6, 24.6, 3], dir: '+z', icon: 'arrow_right', size: 2.6 },
      { type: 'sign', id: 's_fling', pos: [63, 25, 18.9], dir: '-x', icon: 'fling', size: 3.6 },
      { type: 'sign', id: 's_btn', pos: [16, 24, 37], dir: '-z', icon: 'button', size: 2 }, { type: 'sign', id: 's_up', pos: [18.6, 24, 37], dir: '-z', icon: 'arrow_up', size: 2 },
      { type: 'sign', id: 's_pad', pos: [3, 22, 27.5], dir: '+x', icon: 'pad', size: 1.4 },
      ...[30, 32, 34, 38, 40, 42, 45, 47, 49, 53, 55, 57].map((x) => ({ type: 'prop' as const, id: `rail${x}`, model: 'railing', pos: [x, 9, 37.5] as [number, number, number] })),
      ...[29, 35.5, 42].map((x, i) => ({ type: 'prop' as const, id: `drive${i}`, model: 'ringdrive', pos: [x, 3, 24] as [number, number, number], yaw: 90, scale: 1.3 })), // the pit is not a hole but an engine
      { type: 'prop', id: 'p_loom', model: 'loom', pos: [43, 9, 43.5], yaw: 180 },
      { type: 'prop', id: 'p_s1', model: 'spool', pos: [31.5, 9, 41] }, { type: 'prop', id: 'p_s2', model: 'spool', pos: [55, 9, 41] }, { type: 'prop', id: 'p_s3', model: 'spool', pos: [31.5, 9, 45.5] },
      { type: 'prop', id: 'p_w1', model: 'loom_wheel', pos: [40.2, 24.5, 37], dir: '-z' }, { type: 'prop', id: 'p_w2', model: 'loom_wheel', pos: [47.8, 24.5, 37], dir: '-z' },
      { type: 'prop', id: 'p_t', model: 'planter', pos: [12.5, 20, 35.8], yaw: 180 }, { type: 'prop', id: 'p_b', model: 'bobbins', pos: [8.5, 20, 4], yaw: 0 }, { type: 'prop', id: 'p_be', model: 'bench', pos: [12.5, 20, 8.6], yaw: 0 },
    );
  },
  *solution(b) {
    const loop = function* () { yield* b.walk([13, 28, 26.5]); yield* b.shoot('b', [13, 32, 23.5]); yield* b.walk([13, 28, 24.95], { tol: 0.05 }); yield* b.shoot('a', [13, 20, 23.5]); };
    { const w = b.walk([6, 20, 27.5], { timeout: 8 }); while (b.p.vel.y < 5) { if (w.next().done) break; yield; } b.stop(); yield* b.land(); }
    yield* b.walk([14, 28, 27.5]); yield* b.grab('c1'); yield* loop(); yield* b.face(0, 0); yield* b.wait(0.3); yield* b.drop(); yield* b.wait(4);
    yield* b.walk([16.5, 28, 28]); yield* b.shoot('b', [20.5, 20.4, 32.5]); yield* b.until(() => b.on('btn'), 'the cube in the high tray');
    yield* loop();
    yield* b.walk([13, 28, 24.9], { tol: 0.06 }); yield* b.face(0, 0); { const a = b.world.rifts.a.pos, d = Math.hypot(a.x - b.p.pos.x, a.z - b.p.pos.z), t = Math.sqrt((b.feet.y - a.y) / 8); b.input.forward = Math.min(1, d / t / 5.5); for (let i = 0; i < 200 && (b.p.onGround || i < 3); i++) yield; b.stop(); } yield* b.pass();
    yield* b.face(Math.atan2(-50, 9.5) * 180 / Math.PI, 0); yield* b.wait(2);
    yield* b.until(() => b.p.eye.y > 21 && b.p.eye.y < 30, 'the bright column level with the eye'); yield* b.snapShot('b');
    yield* b.until(() => b.p.pos.x > 30, 'the column'); yield* b.face(90, -12); yield* b.land(); yield* b.exit();
  },
};
export default def;
