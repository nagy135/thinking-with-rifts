import type { LevelBuilder } from '../builder';
import type { LevelDef, Mat } from '../types';
import { ACT2 } from '../themes';

// The dial hangs on the north wall. Its centre is the high rift patch, twelve metres above it hangs the tube.
const CX = 30, CY = 16.95;
const f3 = (x: number) => Math.round(x * 1000) / 1000;
/** a true circle of tilted slabs standing out of the north wall */
function ring(b: LevelBuilder, r: number, n: number, band: number, depth: number, mat: Mat) {
  const seg = 2 * r * Math.tan(Math.PI / n);
  for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 360 - 90, right = a <= 90, t = a * Math.PI / 180; b.panel([f3(CX + r * Math.cos(t)), f3(CY + r * Math.sin(t)), 4 + depth / 2], right ? 90 : -90, right ? a : 180 - a, depth, f3(seg), mat, band); }
}
/** twelve hour marks: bars that point at the centre */
function hours(b: LevelBuilder, r0: number, r1: number) {
  for (let i = 0; i < 12; i++) {
    const a = i * 30, t = a * Math.PI / 180, r = (r0 + r1) / 2, wide = i % 3 ? 0.22 : 0.5;
    let n = a + 90; if (n > 180) n -= 180; const right = n <= 90, k = n * Math.PI / 180;
    b.panel([f3(CX + r * Math.cos(t) + Math.cos(k) * wide / 2), f3(CY + r * Math.sin(t) + Math.sin(k) * wide / 2), 4.12], right ? 90 : -90, right ? n : 180 - n, 0.24, f3(r1 - r0), 'glow', wide);
  }
}

const def: LevelDef = {
  id: 'l08', index: 8, title: 'The Falling Second', tagline: 'A brief interruption has been extended indefinitely.',
  theme: { ...ACT2, sun: { ...ACT2.sun!, dir: [0.1, -0.82, -0.56] } }, size: [76, 36, 60], spawn: { pos: [6, 10, 35], yaw: 284 }, par: { time: 75, rifts: 2 },
  hints: [
    'Press the pedestal and watch the beam, not the plate. Something happens to it on the way down.',
    'The gate wants that shadow to last until you arrive. A falling cube needs something to stand on, and your walkway carries on well past your destination.',
    'Join the framed panel where the walkway ends to the pale panel in the middle of the clock. Call a fresh cube, let it settle in the beam, then go through the gate and round to the curtain.',
  ],
  build(b) {
    // hall, lantern over the clock, white gallery behind the glass
    b.carve([4, 2, 4], [72, 26, 40], { floor: 'tile', walls: 'graphite', ceil: 'graphite' });
    b.carve([20, 26, 4], [40, 32, 20], { walls: 'brass', ceil: 'graphite' });
    b.carve([10, 10, 40], [72, 20, 56], { floor: 'tile', walls: 'ceramic', ceil: 'ceramic' });
    // viaduct piers, and the anvil under the clock
    b.fill([4, 2, 28], [18, 10, 40], { top: 'graphite', sides: 'ceramic' }).fill([38, 2, 25], [54, 10, 40], { top: 'graphite', sides: 'ceramic' });
    b.fill([27, 2, 9], [33, 6, 15], 'graphite');
    // a flat outline round the plate, and brass only on the edges: an anvil, not one more orange cube
    for (const [x0, x1, z0, z1] of [[28.4, 31.6, 10.4, 10.55], [28.4, 31.6, 13.45, 13.6], [28.4, 28.55, 10.55, 13.45], [31.45, 31.6, 10.55, 13.45]]) b.box([x0, 6, z0], [x1, 6.02, z1], 'brass');
    for (const [x0, x1, z0, z1] of [[26.95, 33.05, 8.95, 9.1], [26.95, 33.05, 14.9, 15.05], [26.95, 27.1, 9.1, 14.9], [32.9, 33.05, 9.1, 14.9]]) b.box([x0, 5.85, z0], [x1, 6.02, z1], 'brass');
    // vaults in the piers and in the retaining wall
    const vault = (x0: number, x1: number, z0: number, z1: number, h: number) => { b.carve([x0, 2, z0], [x1, h, z1], { floor: 'tile', walls: 'ceramic', ceil: 'ceramic' }); b.paint('-z', [x0, 3, z1 - 1], [x1, h - 1, z1], 'glow'); };
    vault(13, 16, 28, 33, 7); vault(40, 45, 25, 32, 8); vault(47, 52, 25, 32, 8);
    for (const x of [20, 26, 32, 56, 62]) vault(x, x + 4, 40, 44, 7);
    // north wall: buttresses; a wall of window beyond the dial, light slots beside it
    for (const x of [8, 14, 44, 50, 56, 62, 68]) b.fill([x, 2, 4], [x + 2, 26, 6], 'graphite');
    for (const x of [6, 12, 17, 42, 70]) b.paint('+z', [x, 4, 4], [x + 1, 24, 5], 'glow');
    for (const x of [46, 52, 58, 64]) b.paint('+z', [x, 2, 4], [x + 4, 26, 5], 'void'); // one great window, ribbed by the buttresses
    b.paint('+z', [16, 2, 4], [44, 6, 5], 'ceramic');
    // side walls
    b.paint('+x', [4, 2, 18], [5, 9, 28], 'ceramic').paint('+x', [4, 14, 18], [5, 24, 40], 'ceramic').paint('+x', [4, 17, 24], [5, 21, 38], 'glow');
    b.paint('-x', [71, 3, 18], [72, 4, 39], 'glow');
    // The great window: the whole end of the hall above the white panel, and on across the roof as far as the clock's lantern
    b.paint('-x', [71, 14, 14], [72, 26, 40], 'void').paint('-y', [40, 25, 4], [72, 26, 40], 'void');
    for (const x of [50.9, 61.9]) b.box([x, 25.7, 4], [x + 0.2, 26, 40], 'graphite');
    b.box([39.8, 25.5, 4], [40.1, 26, 40], 'graphite').box([71.7, 13.8, 14], [72, 14, 40], 'graphite').box([71.7, 13.8, 13.8], [72, 26, 14], 'graphite');
    b.paint('-z', [4, 10, 39], [10, 26, 40], 'ceramic').paint('-z', [18, 2, 39], [72, 10, 40], 'ceramic');
    // ceilings
    for (const z of [22, 34]) b.paint('-y', [6, 25, z], [38, 26, z + 2], 'glow');
    for (const x of [22, 36]) b.paint('-y', [x, 31, 6], [x + 2, 32, 18], 'glow');
    b.paint('-y', [25, 31, 5], [35, 32, 19], 'void'); // a skylight that throws the sun across the dial
    b.paint('-y', [12, 19, 46], [70, 20, 48], 'glow').paint('-y', [12, 19, 52], [70, 20, 54], 'glow').paint('-z', [44, 10, 55], [48, 15, 56], 'glow');
    // the clock
    ring(b, 9.2, 32, 0.7, 0.9, 'brass'); ring(b, 8.45, 32, 0.12, 0.5, 'glow'); ring(b, 2.6, 20, 0.25, 0.35, 'brass'); hours(b, 6.2, 7.9);
    b.box([28.6, 25, 10.6], [31.4, 32, 13.4], 'brass').box([28.2, 27, 10.2], [31.8, 27.5, 13.8], 'graphite');
    // dark blocks behind the two free plaques in the white gallery, or their signs would be drawn in dark ink
    b.fill([31, 14, 46], [35, 15, 47], 'graphite').fill([25, 14, 43], [26, 15, 44], 'graphite');
    // the rail of the running second, and the stroke through the socket over the gate
    b.box([21.8, 6.1, 4], [38.2, 6.25, 4.4], 'brass').box([21.8, 7.05, 4], [38.2, 7.15, 4.4], 'brass').panel([44.7, 14.7, 39.57], 90, 45, 0.06, 1.25, 'glow', 0.09);
    // the two white faces that matter: fixed centres, so where exactly you hit them is not the puzzle
    b.box([29, 15.7, 4], [31, 18.2, 4.15], 'ceramic').box([71.85, 9.7, 31], [72, 12.2, 33], 'ceramic');
    for (const [y0, y1, z0, z1] of [[9.45, 9.65, 30.7, 33.3], [12.25, 12.45, 30.7, 33.3], [9.65, 12.25, 30.7, 30.95], [9.65, 12.25, 33.05, 33.3]]) b.box([71.7, y0, z0], [72, y1, z1], 'brass');
    // glass front and gate frame
    b.glass([10, 10, 40], [44, 20, 40.2]).glass([48, 10, 40], [72, 20, 40.2]).glass([44, 14, 40], [48, 20, 40.2]);
    // The way out turns round: along the gallery and back through the curtain, so that you face the clock when the second falls.
    b.glass([26, 10, 40.2], [26.2, 20, 47]).glass([37, 10, 40.2], [37.2, 20, 47.2]).glass([26, 10, 47], [31, 20, 47.2]).glass([35, 10, 47], [37, 20, 47.2]).glass([31, 14, 47], [35, 20, 47.2]);
    b.box([30.6, 10, 46.8], [31, 15.4, 47.4], 'brass').box([35, 10, 46.8], [35.4, 15.4, 47.4], 'brass').box([31, 14, 46.8], [35, 15.4, 47.4], 'brass').paint('+y', [31, 10, 45], [35, 11, 49], 'graphite');
    // plaques that carry the anvil's mark at the lift, one towards the hall and one towards the bay
    b.box([27.2, 13.6, 39.85], [29.2, 15.6, 40], 'graphite').box([26.2, 13.6, 42.5], [26.3, 15.6, 44.5], 'graphite');
    b.paint('+y', [44, 10, 40], [48, 11, 44], 'graphite');
    b.box([43.4, 10, 39.6], [44, 15.4, 40.2], 'brass').box([48, 10, 39.6], [48.6, 15.4, 40.2], 'brass').box([44, 14, 39.6], [48, 15.4, 40.2], 'brass');
    for (const x of [10, 17, 24, 36.9, 55, 63]) b.box([x, 10, 39.9], [x + 0.3, 20, 40.3], 'brass');
    b.box([10, 10, 39.9], [43.4, 10.12, 40.3], 'brass').box([48.6, 10, 39.9], [72, 10.12, 40.3], 'brass').box([10, 19.85, 39.9], [72, 20.05, 40.3], 'brass');
    // deck edges and the way up from the basin
    b.box([4, 9.7, 27.9], [18.1, 10.02, 28], 'brass').box([18, 9.7, 28], [18.1, 10.02, 40], 'brass').box([37.9, 9.7, 24.9], [54.1, 10.02, 25], 'brass').box([37.9, 9.7, 25], [38, 10.02, 40], 'brass').box([54, 9.7, 25], [54.1, 10.02, 40], 'brass');
    b.stairs([8, 2, 18.4], 4, 8, '+z', 'graphite');
    b.light({ kind: 'spot', pos: [30, 24, 20], dir: [0, -0.45, -1], angle: 40, color: '#fff2dc', intensity: 160 });
    b.light({ kind: 'spot', pos: [62, 20, 32], dir: [1, -0.9, 0], angle: 26, color: '#fff2dc', intensity: 90 });
    b.light({ kind: 'point', pos: [32, 14, 45], color: '#e9fff8', intensity: 30 });
    b.add(
      { type: 'bridge', id: 'hand', pos: [4, 10.12, 32], dir: '+x', side: 'z' },
      { type: 'pedestal', id: 'wash', pos: [14, 10, 30], dir: '+y', hold: 2 },
      { type: 'dropper', id: 'tube', pos: [30, 25, 12], dir: '-y', kind: 'weighted', cube: 'bob', when: '!wash' },
      { type: 'laser', id: 'tick', pos: [4, 16.5, 12], dir: '+x' }, { type: 'relay', id: 'supply', pos: [20, 16.5, 12] }, { type: 'receiver', id: 'eye', pos: [72, 16.5, 12], dir: '-x' },
      // the second itself: a light that runs along a rail under the dial, and stands still for as long as the beam is cut
      { type: 'mover', id: 'second', size: [2.2, 0.7, 0.25], from: [22, 6.3, 4.1], to: [35.8, 6.3, 4.1], speed: 13.8, mode: 'loop', pause: 0, mat: 'glow', when: '!(supply & !eye)' },
      // the way back after a fall, on both sides of the second pier
      { type: 'pad', id: 'up_w', pos: [21.5, 2, 36.5], dir: '+y', target: [15, 10, 36.5], apex: 2 }, { type: 'pad', id: 'up_e', pos: [57.5, 2, 36], dir: '+y', target: [51, 10, 36], apex: 2 },
      { type: 'button', id: 'anvil', pos: [30, 6, 12], dir: '+y', accepts: 'cube' },
      { type: 'trigger', id: 'admitted', box: { min: [44, 10, 38], max: [48, 14, 40] }, when: 'supply & !eye & !wash' },
      { type: 'door', id: 'escapement', box: { min: [44, 10, 40], max: [48, 14, 40.2] }, through: 'z', when: 'admitted | (supply & !eye & !wash)' },
      { type: 'field', id: 'cut', box: { min: [31, 10, 47], max: [35, 14, 47.2] }, rifts: true },
      { type: 'exit', id: 'lift', pos: [28.2, 10, 43.5], dir: '+x', when: 'admitted & anvil' },
      { type: 'trigger', id: 'v_land', when: 'anvil', say: 'l08_land' }, { type: 'trigger', id: 'v_mid', when: 'wash', say: 'l08_mid' },
      { type: 'trigger', id: 'v_mid2', when: 'supply & !eye & !wash', say: 'l08_mid2' },
      { type: 'sign', id: 's_num', pos: [37, 15.2, 56], dir: '-z', icon: 'number', size: 6 },
      { type: 'sign', id: 's_call', pos: [15.6, 10.02, 29.7], dir: '+y', icon: 'cube', size: 1.1 },
      // over the gate: a cube in the beam, and the socket goes without
      { type: 'sign', id: 's_gate', pos: [47.4, 14.7, 39.6], dir: '-z', icon: 'laser', size: 1.15 }, { type: 'sign', id: 's_gate2', pos: [46.1, 14.7, 39.6], dir: '-z', icon: 'cube', size: 1.15 }, { type: 'sign', id: 's_gate3', pos: [44.7, 14.7, 39.6], dir: '-z', icon: 'receiver', size: 1.15 },
      { type: 'sign', id: 's_field', pos: [31.6, 14.7, 47.4], dir: '+z', icon: 'norift', size: 1.2 }, { type: 'sign', id: 's_field2', pos: [33.6, 14.7, 47.4], dir: '+z', icon: 'text', text: 'Closes rifts', size: 1.5 },
      { type: 'sign', id: 's_way', pos: [42.4, 12.2, 56], dir: '-z', icon: 'arrow_right', size: 2.4 },
      { type: 'sign', id: 's_anvil', pos: [30, 4, 15], dir: '+z', icon: 'button', size: 3.2 }, { type: 'sign', id: 's_anvil2', pos: [27, 4, 12], dir: '-x', icon: 'button', size: 3.2 },
      { type: 'sign', id: 's_lift', pos: [28.2, 14.6, 39.85], dir: '-z', icon: 'button', size: 1.8 }, { type: 'sign', id: 's_lift2', pos: [26.3, 14.6, 43.5], dir: '+x', icon: 'button', size: 1.8 },
      { type: 'prop', id: 'p_loom', model: 'loom', pos: [60, 2, 14], yaw: 0 },
      { type: 'prop', id: 'p_w1', model: 'loom_wheel', pos: [4, 9, 9], dir: '+x' }, { type: 'prop', id: 'p_w2', model: 'loom_wheel', pos: [72, 9, 24], dir: '-x' },
      { type: 'prop', id: 'p_s1', model: 'spool', pos: [22, 2, 42] }, { type: 'prop', id: 'p_s2', model: 'spool', pos: [34, 2, 42] }, { type: 'prop', id: 'p_s3', model: 'spool', pos: [58, 2, 42] },
      { type: 'prop', id: 'p_b1', model: 'bobbins', pos: [64, 2, 42.6], yaw: 180 }, { type: 'prop', id: 'p_b2', model: 'bobbins', pos: [54, 10, 54.8], yaw: 180 },
      { type: 'prop', id: 'p_be', model: 'bench', pos: [36, 10, 52], yaw: 180 }, { type: 'prop', id: 'p_pl', model: 'planter', pos: [33, 10, 52], yaw: 180 },
    );
  },
  *solution(b) {
    yield* b.wait(1.5); yield* b.walk([16, 10, 34]);
    yield* b.shoot('a', [71.85, 10.95, 32], 0.3); yield* b.shoot('b', [30, 16.95, 4.15], 0.3);
    yield* b.walk([14, 10, 31.4]); yield* b.use('wash'); yield* b.look([30, 16.5, 12]);
    yield* b.wait(2.5); yield* b.until(() => b.on('escapement'), 'the long shadow'); yield* b.wait(0.7);
    yield* b.walk([16, 10, 32]); yield* b.walk([46, 10, 32]); yield* b.walk([46, 10, 39]); yield* b.walk([45, 10, 43]); yield* b.walk([36, 10, 49.5], { run: true }); yield* b.walk([33, 10, 48.6]); yield* b.walk([33, 10, 45]);
    yield* b.look([30, 9, 12]); yield* b.until(() => b.on('anvil'), 'the weight to land'); yield* b.exit('lift');
  },
};
export default def;
