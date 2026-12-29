import type { LevelDef } from '../types';
import { ACT3 } from '../themes';

/** Undercroft daylight: brighter and less green than the shared act theme (proposed for ACT3) */
const THEME = { ...ACT3, fog: { color: '#aebdb6', density: 0.005 }, sky: { top: '#dbe6df', bottom: '#8f9f97', intensity: 0.8 }, glow: { color: '#fff4de', intensity: 22 }, exposure: 1.3 };
const TOP = 32;
const def: LevelDef = {
  id: 'l12', index: 12, title: 'Load Bearing', tagline: 'The instrument table is included in the instrument.',
  theme: THEME, size: [84, 40, 62], spawn: { pos: [12.5, 8, 17], yaw: 262 }, par: { time: 120, rifts: 3 },
  hints: [
    'Fire a trial pulse with nothing in the way. Two strands leave the wall together. Compare their spacing before and after the rifts.',
    'The crosshair marks a place with no stone under it. The lens needs something beneath it. It need not be stone.',
    'Stamp the lens on the middle tower. Upstairs, move the west rift to the high mouth. Set the lens on the light at the etched arrow, facing the glass. Then board the strip east of it and stand on the far plate.',
  ],
  build(b) {
    b.defaults = { floor: 'concrete', ceil: 'concrete', walls: 'concrete' };
    b.carve([4, 2, 4], [76, TOP, 56]);
    b.paint('+z', [4, 20, 4], [76, TOP, 5], 'plaster').paint('-z', [4, 20, 55], [76, TOP, 56], 'plaster').paint('+x', [4, 18, 4], [5, TOP, 56], 'plaster').paint('-x', [75, 18, 4], [76, TOP, 56], 'plaster');
    // great ribs, half ellipses that carry the roof
    for (const [x0, x1] of [[21, 24], [49, 52], [61, 64]]) for (let z = 4; z < 56; z++) { const y = 19 + Math.round(10 * Math.sqrt(1 - ((z + 0.5 - 30) / 26) ** 2)); b.fill([x0, y, z], [x1, TOP, z + 1], 'concrete'); }
    // roof lights
    for (const [x0, x1, z0, z1] of [[7, 19, 9, 27], [26, 47, 9, 27], [26, 47, 37, 47], [66, 75, 24, 46]]) b.carve([x0, TOP, z0], [x1, TOP + 4, z1], { walls: 'plaster', ceil: 'glow' });
    // the great east window: graded lancets behind the lift
    for (const [i, h] of [4, 8, 11, 12, 11, 8, 4].entries()) { const z = 21 + i * 4; b.carve([76, 16, z], [78, 16 + h, z + 3], { '-x': 'glow', walls: 'concrete', ceil: 'concrete' }); }
    // west window over the high mouth, clerestories north and south
    for (const [i, h] of [6, 9, 11, 11, 9, 6].entries()) { const z = 16 + i * 5; b.carve([2, 18, z], [4, 18 + h, z + 3], { '+x': 'glow', walls: 'concrete', ceil: 'concrete' }); }
    for (const x of [7, 12, 17, 27, 32, 37, 42, 54, 67, 71]) b.carve([x, 22, 2], [x + 3, 29, 4], { '+z': 'glow', walls: 'concrete', ceil: 'concrete' }).carve([x, 22, 56], [x + 3, 29, 58], { '-z': 'glow', walls: 'concrete', ceil: 'concrete' });
    // blind bays and light under the water line
    for (const x of [6, 13, 20, 33, 40, 47, 54, 61, 68]) { b.carve([x, 4, 3], [x + 5, 14, 4], { walls: 'concrete' }).carve([x, 4, 56], [x + 5, 14, 57], { walls: 'concrete' }); b.carve([x, 2, 3], [x + 5, 3, 4], { '+z': 'glow' }).carve([x, 2, 56], [x + 5, 3, 57], { '-z': 'glow' }); }
    // start deck, middle tower (two storeys), far deck, needle
    b.fill([10, 2, 10], [20, 8, 24], 'concrete').stairs([27.2, 2, 11], 4, 6, '-x', 'concrete');
    b.fill([34, 2, 10], [48, 8, 28], 'concrete').fill([34, 2, 28], [48, 12, 33], 'concrete').stairs([43, 8, 23.2], 4, 4, '+z', 'concrete');
    b.fill([66, 2, 26], [76, 12, 44], 'concrete').fill([38, 2, 42], [42, TOP, 45], 'graphite');
    b.glass([36, 2, 35.2], [44, 28, 35.4]);
    b.carve([38, 2, 10], [44, 6, 33], { ceil: 'concrete' }).carve([66, 2, 31], [72, 8, 39], { ceil: 'concrete', '-x': 'glow' });
    // white openings
    // fitted plates: a rift fills them exactly, so sheet and beam always leave at the intended height
    b.box([27.25, 14.95, 4], [28.75, 17.45, 4.1], 'plaster').box([4, 7.25, 24.25], [4.1, 9.75, 25.75], 'plaster').box([4, 11.25, 33.25], [4.1, 13.75, 34.75], 'plaster');
    b.box([16.6, 14, 19.6], [17.4, TOP + 4, 20.4], 'brass');
    // the crosshair hangs from the roof; brass index marks on stone
    b.box([35.95, 13.1, 33.95], [36.05, TOP, 34.05], 'brass').box([39.95, 13.1, 37.95], [40.05, TOP + 4, 38.05], 'brass');
    b.box([39.95, 12, 29.5], [40.05, 12.03, 33], 'brass').box([39.6, 12, 32.6], [40.4, 12.03, 32.7], 'brass').box([39.75, 12, 32.8], [40.25, 12.03, 32.9], 'brass');
    // the shuttle's frame on the south wall
    b.box([26.6, 14.6, 55.6], [27.0, 18, 56], 'brass').box([29.0, 14.6, 55.6], [29.4, 18, 56], 'brass').box([26.6, 18, 55.6], [29.4, 18.4, 56], 'brass').box([26.6, 14.2, 55.6], [29.4, 14.6, 56], 'brass');
    for (const [y0, y1, z0, z1] of [[9.85, 10.4, 24.96, 25.04], [6.6, 7.15, 24.96, 25.04], [13.85, 14.4, 33.96, 34.04], [10.6, 11.15, 33.96, 34.04]]) b.box([4, y0, z0], [4.06, y1, z1], 'brass');
    b.light({ kind: 'spot', pos: [40, 30, 20], dir: [0, -1, 0.25], angle: 35, color: '#fff1d2', intensity: 500, radius: 0.6 }).light({ kind: 'spot', pos: [71, 30, 34], dir: [0, -1, 0], angle: 30, color: '#fff1d2', intensity: 400, radius: 0.6 }).light({ kind: 'spot', pos: [14, 30, 17], dir: [0, -1, 0], angle: 32, color: '#fff1d2', intensity: 400, radius: 0.6 })
      .light({ kind: 'spot', pos: [20, 18, 29], dir: [-1, -0.45, 0], angle: 40, color: '#fff4e0', intensity: 250, radius: 0.5 });
    // brass nosings on the edges you board from
    b.box([20, 7.85, 15], [20.05, 8, 24], 'brass').box([10, 7.85, 24], [20, 8, 24.05], 'brass').box([33.95, 7.85, 10], [34, 8, 28], 'brass').box([34, 11.85, 33], [48, 12, 33.05], 'brass').box([48, 11.85, 28], [48.05, 12, 33], 'brass').box([65.95, 11.85, 26], [66, 12, 44], 'brass');
    // after the stamp a launch pad in the water leads back up to the tower, so a fall never costs the work done upstairs
    b.add({ type: 'pad', id: 'service', pos: [52, 2, 16], dir: '+y', target: [45.5, 8, 16], apex: 1.6, when: 'stamped' }, { type: 'sign', id: 's_pad', pos: [48, 5.4, 16], dir: '+x', icon: 'pad', size: 1.6 });
    b.add(
      { type: 'sign', id: 'num', pos: [34, 10, 30.5], dir: '-x', icon: 'number', size: 3 },
      { type: 'sign', id: 's_lens', pos: [40, 15.2, 42], dir: '-z', icon: 'lens', size: 1.8 },
      { type: 'sign', id: 's_fire', pos: [76, 14.8, 34], dir: '-x', icon: 'laser', size: 1.6 },
      { type: 'sign', id: 's_seal', pos: [4, 15.6, 34], dir: '+x', icon: 'field', size: 1.4 },
      { type: 'checkpoint', id: 'cp_mid', box: { min: [34, 8, 10], max: [48, 11, 28] }, pos: [36, 8, 13], yaw: 180 },
      { type: 'checkpoint', id: 'cp_top', box: { min: [34, 12, 28], max: [48, 14, 33] }, pos: [46, 12, 30.5], yaw: 90 },
      { type: 'trigger', id: 't_mid', when: 'stamped', say: 'l12_mid' },
      { type: 'trigger', id: 't_mid2', when: 'straight & turn & read', say: 'l12_mid2' },
    );
    let n = 0; const prop = (model: string, pos: [number, number, number], yaw = 0, dir?: '+x' | '-x' | '+z' | '-z' | '-y', scale = 1) => b.add({ type: 'prop', id: `d${n++}`, model, pos, yaw, scale, ...(dir ? { dir } : {}) });
    const rib = (z: number) => 19 + Math.round(10 * Math.sqrt(1 - ((z + 0.5 - 30) / 26) ** 2));
    for (const [x, z] of [[22.5, 9], [22.5, 15], [22.5, 45], [50.5, 8], [50.5, 13], [50.5, 46], [62.5, 12], [62.5, 48]]) prop('vines', [x, rib(z), z + 0.5], z * 40, '-y');
    for (const [x, y, z] of [[11, 8, 11.2], [18.8, 8, 10.8], [35, 8, 11], [47, 8, 11.2], [47.2, 12, 28.8], [67, 12, 42.8], [30, 2, 22], [53, 2, 30], [24, 2, 40], [58, 2, 14]]) prop('fern', [x, y, z], x * 70);
    for (const [x, y, z] of [[74, 12, 42], [74.4, 12, 27.2], [30, 2, 12]]) prop('bush', [x, y, z], x * 50);
    for (const [x, z] of [[32, 30], [55, 24], [50.5, 40]]) prop('rubble', [x, 2, z], x * 30);
    prop('roots', [34, 7.8, 14], 0, '-x'); prop('roots', [48, 7.8, 24], 0, '+x'); prop('roots', [66, 11.6, 41], 0, '-x'); prop('roots', [66, 11.6, 28.5], 0, '-x'); prop('vine', [76, 16, 47], 0, '-x', 1.4);
    b.add(
      { type: 'bridge', id: 'warp', pos: [28, 15.8, 56], dir: '-z', side: 'x' },
      { type: 'pedestal', id: 'recall', pos: [12, 8, 21], dir: '+y', hold: 1 },
      { type: 'dropper', id: 'rack', pos: [17, 14, 20], dir: '-y', kind: 'lens', cube: 'prism', when: '!recall' },
      { type: 'button', id: 'weigh', pos: [38, 8, 19], dir: '+y', accepts: 'cube' },
      { type: 'latch', id: 'stamped', set: 'weigh' },
      { type: 'field', id: 'seal', box: { min: [4, 10.5, 32], max: [4.3, 14.5, 36] }, rifts: true, when: '!stamped' },
      { type: 'pedestal', id: 'proof', pos: [36, 12, 30], dir: '+y', hold: 5 },
      { type: 'button', id: 'fire', pos: [68, 12, 30], dir: '+y', accepts: 'player' },
      { type: 'laser', id: 'weft', pos: [28, 16.2, 56], dir: '-z', when: 'stamped & (proof | fire)' },
      { type: 'relay', id: 'straight', pos: [36, 12.5, 34] },
      { type: 'relay', id: 'turn', pos: [40, 12.5, 38] },
      { type: 'receiver', id: 'read', pos: [40, 12.5, 42], dir: '-z' },
      { type: 'latch', id: 'signed', set: 'stamped & fire & straight & turn & read' },
      { type: 'exit', id: 'exit', pos: [72, 12, 30], dir: '-x', when: 'signed' },
    );
  },
  *solution(b) {
    yield* b.land(); yield* b.until(() => b.ent('prism').alive && b.ent('prism').pos.y < 8.5, 'the lens');
    yield* b.walk([14, 8, 17]); yield* b.shoot('a', [28, 16.2, 4], 0.25); yield* b.shoot('b', [4, 8.5, 25], 0.25);
    yield* b.walk([17, 8, 18.5]); yield* b.grab('prism');
    yield* b.walk([19.2, 8, 20]); yield* b.walk([19.2, 8, 25]); yield* b.walk([35.5, 8, 25]); yield* b.walk([38, 8, 22]); yield* b.walk([38, 8, 20.5]);
    yield* b.face(0, -25); yield* b.wait(0.4); yield* b.drop(); yield* b.until(() => b.on('stamped'), 'the stamp'); yield* b.wait(0.6);
    yield* b.grab('prism'); yield* b.walk([41, 8, 22]); yield* b.walk([45, 8, 22]); yield* b.walk([45, 12, 29.5]);
    yield* b.walk([43.5, 12, 31]); yield* b.look([43.5, 12.4, 29.2]); yield* b.wait(0.4); yield* b.drop(); yield* b.wait(0.4);
    yield* b.shoot('b', [4, 12.5, 34], 0.25); yield* b.walk([37.5, 12, 30.4]); yield* b.use('proof'); yield* b.until(() => b.on('straight'), 'the first ring'); yield* b.until(() => !b.on('proof'), 'the pulse to end'); yield* b.wait(0.3);
    yield* b.walk([43.5, 12, 31]); yield* b.grab('prism'); yield* b.walk([40, 12, 31]); yield* b.face(180, -25); yield* b.walk([40, 12, 32.6], { strafe: true }); yield* b.wait(0.6); yield* b.drop(); yield* b.wait(0.8);
    yield* b.walk([37.5, 12, 30.4]); yield* b.use('proof'); yield* b.look([40, 12.5, 36]); yield* b.until(() => b.on('read') && b.on('turn'), 'the bend'); yield* b.until(() => !b.on('proof'), 'the pulse to end');
    yield* b.walk([46, 12, 32]); yield* b.walk([46, 12, 34]); yield* b.walk([67.2, 12, 34], { timeout: 20 }); yield* b.walk([68, 12, 30]); yield* b.look([40, 12.6, 34]); yield* b.until(() => b.on('signed'), 'the signature'); yield* b.wait(1.2);
    yield* b.exit();
  },
};
export default def;
