import type { LevelDef } from '../types';
import { ACT3 } from '../themes';
import { greatWindow, liftFrame } from '../frames';

const THEME = { ...ACT3, exposure: 1.1 };
const TOP = 32;
const def: LevelDef = {
  id: 'l12', index: 12, title: 'Load Bearing', tagline: 'The instrument table is included in the instrument.',
  theme: THEME, size: [84, 40, 62], spawn: { pos: [12.5, 8, 17], yaw: 262 }, par: { time: 120, rifts: 3 },
  hints: [
    'Two things leave the wall side by side here. What does each of them do for you, and what could one of them do for the lens?',
    'Bridge and beam pass a rift together. The lens on the round plate unlocks the upper panel for good. After that the lens is wanted upstairs, between the four posts, where there is no floor. It needs something beneath it. It need not be a floor.',
    'Rifts: far end of the bridge, and the low panel behind the first deck. Cross, put the lens on the round plate, take it back and go upstairs. Move the second rift to the upper panel. Set the lens on the bridge between the four posts, facing the ring behind the glass. Walk on over the bridge and stand on the plate at the lift.',
  ],
  build(b) {
    b.defaults = { floor: 'concrete', ceil: 'concrete', walls: 'concrete' };
    b.carve([4, 2, 4], [76, TOP, 56]);
    // great ribs, half ellipses that carry the roof
    for (const [x0, x1] of [[21, 24], [49, 52], [61, 64]]) for (let z = 4; z < 56; z++) { const y = 19 + Math.round(10 * Math.sqrt(1 - ((z + 0.5 - 30) / 26) ** 2)); b.fill([x0, y, z], [x1, TOP, z + 1], 'concrete'); }
    // roof lights
    for (const [x0, x1, z0, z1] of [[7, 19, 9, 27], [26, 47, 9, 27], [26, 47, 37, 47], [66, 75, 24, 46]]) b.carve([x0, TOP, z0], [x1, TOP + 4, z1], { walls: 'concrete', ceil: z0 === 37 || x0 === 7 ? 'glow' : 'void' });
    // the great window: the whole end of the hall behind the lift
    greatWindow(b, '-x', 75, 14, 55, 3, 18, 28);
    b.box([69.2, 12, 27.2], [69.35, 14.1, 29.2], 'graphite').box([69.19, 14.1, 27.2], [69.36, 14.16, 29.2], 'glow'); // the board stands beside its plate
    // west window over the high mouth, clerestories north and south
    for (const [i, h] of [6, 9, 11, 11, 9, 6].entries()) { const z = 16 + i * 5; b.carve([2, 18, z], [4, 18 + h, z + 3], { '+x': 'glow', walls: 'concrete', ceil: 'concrete' }); }
    for (const x of [7, 12, 17, 27, 32, 37, 42, 54, 67, 71]) b.carve([x, 22, 2], [x + 3, 29, 4], { '+z': 'glow', walls: 'concrete', ceil: 'concrete' }).carve([x, 22, 56], [x + 3, 29, 58], { '-z': 'glow', walls: 'concrete', ceil: 'concrete' });
    // blind bays and light under the water line
    liftFrame(b, 72.4, 12, 30);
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
    b.box([26.8, 14.5, 4], [29.2, 14.85, 4.25], 'brass').box([26.8, 17.55, 4], [29.2, 17.9, 4.25], 'brass').box([26.8, 14.85, 4], [27.15, 17.55, 4.25], 'brass').box([28.85, 14.85, 4], [29.2, 17.55, 4.25], 'brass');
    for (const [y, z] of [[8.5, 25], [12.5, 34]]) b.box([4, y - 1.7, z - 1.2], [4.25, y - 1.35, z + 1.2], 'brass').box([4, y + 1.35, z - 1.2], [4.25, y + 1.7, z + 1.2], 'brass').box([4, y - 1.35, z - 1.2], [4.25, y + 1.35, z - 0.85], 'brass').box([4, y - 1.35, z + 0.85], [4.25, y + 1.35, z + 1.2], 'brass');
    // the lens tube hangs over the middle deck: a lost lens is one flight of stairs away
    b.box([45.1, 14, 13.6], [45.9, TOP + 4, 14.4], 'brass');
    // the beam's way is marked by square gates: first ring, second ring, receiver. The gates hang from the roof
    b.box([35.93, 13.6, 33.93], [36.07, TOP, 34.07], 'brass').box([39.93, 13.5, 37.93], [40.07, TOP + 4, 38.07], 'brass');
    b.box([35.9, 11.6, 33.06], [36.1, 11.78, 34.94], 'brass').box([35.9, 13.42, 33.06], [36.1, 13.6, 34.94], 'brass').box([35.9, 11.78, 33.06], [36.1, 13.42, 33.24], 'brass').box([35.9, 11.78, 34.76], [36.1, 13.42, 34.94], 'brass');
    for (const [z0, z1] of [[37.9, 38.1], [41.8, 42]]) b.box([39, 11.5, z0], [41, 11.7, z1], 'brass').box([39, 13.3, z0], [41, 13.5, z1], 'brass').box([39, 11.7, z0], [39.2, 13.3, z1], 'brass').box([40.8, 11.7, z0], [41, 13.3, z1], 'brass');
    // the lens's place: an empty cradle of four posts, open below. Without the bridge a lens falls straight through
    b.box([39.2, 11.7, 33], [39.35, 11.9, 35], 'brass').box([40.65, 11.7, 33], [40.8, 11.9, 35], 'brass').box([39.35, 11.7, 34.88], [40.65, 11.9, 35], 'brass');
    for (const x of [39.2, 40.65]) for (const z of [33.05, 34.85]) b.box([x, 11.9, z], [x + 0.15, 12.55, z + 0.15], 'brass').box([x - 0.01, 12.55, z - 0.01], [x + 0.16, 12.65, z + 0.16], 'brass');
    b.box([39.85, 12, 29.5], [40.15, 12.03, 33], 'brass').box([39.4, 12, 32.4], [40.6, 12.03, 32.6], 'brass');
    // the glass behind it gets an iron frame: its bare edges used to look like a beam
    b.box([35.85, 2, 35.1], [36.15, 28.2, 35.5], 'graphite').box([43.85, 2, 35.1], [44.15, 28.2, 35.5], 'graphite').box([36.15, 27.9, 35.1], [43.85, 28.2, 35.5], 'graphite').box([36.15, 9.8, 35.1], [43.85, 10.1, 35.5], 'graphite').box([36.15, 17, 35.1], [43.85, 17.3, 35.5], 'graphite');
    // nothing rolls away: a kerb round the plate, a rim round the upper deck, and a low sill above the bridge between the posts
    const kerb = (x0: number, z0: number, x1: number, z1: number, y: number, h: number) => b.box([x0, y, z0], [x1, y + h, z1], 'brass');
    kerb(36.5, 17.5, 39.5, 17.65, 8, 0.2); kerb(36.5, 20.35, 39.5, 20.5, 8, 0.2); kerb(36.5, 17.65, 36.65, 20.35, 8, 0.2); kerb(39.35, 17.65, 39.5, 20.35, 8, 0.2);
    kerb(34, 32.85, 39.2, 33, 12, 0.4); kerb(40.8, 32.85, 48, 33, 12, 0.4); kerb(34, 28, 43, 28.1, 12, 0.4); kerb(47, 28, 48, 28.15, 12, 0.4); kerb(34, 29.75, 34.15, 32.85, 12, 0.4); kerb(47.85, 28.15, 48, 32.85, 12, 0.4);
    kerb(39.35, 34.85, 40.65, 35, 12.16, 0.14); kerb(39.2, 33.2, 39.35, 34.85, 12.16, 0.14); kerb(40.65, 33.2, 40.8, 34.85, 12.16, 0.14);
    // the long walls: a framed field over every bay, with a line of light at its foot
    for (const x of [6, 13, 33, 40, 53.5, 66]) for (const [z, d] of [[4, 1], [56, -1]]) {
      const at = (x0: number, y0: number, x1: number, y1: number, t: number, m: 'graphite' | 'brass' | 'glow') => b.box([x0, y0, d > 0 ? z : z - t], [x1, y1, d > 0 ? z + t : z], m);
      at(x, 15.2, x + 5, 20.4, 0.08, 'graphite'); at(x, 20.4, x + 5, 20.5, 0.14, 'brass'); at(x - 0.1, 15.1, x, 20.5, 0.14, 'brass'); at(x + 5, 15.1, x + 5.1, 20.5, 0.14, 'brass'); at(x, 15.1, x + 5, 15.18, 0.14, 'glow'); at(x + 2.46, 15.8, x + 2.54, 19.8, 0.12, 'glow');
    }
    for (const z of [6, 11, 44.5, 49.5]) b.box([4, 5, z], [4.08, 16, z + 4], 'graphite').box([4, 16, z], [4.14, 16.1, z + 4], 'brass').box([4, 4.9, z], [4.14, 4.98, z + 4], 'glow').box([4, 6, z + 1.96], [4.12, 15, z + 2.04], 'glow');
    // a low board beside the test pedestal
    b.box([34.02, 12, 28.1], [34.2, 13.3, 29.7], 'graphite');
    b.light({ kind: 'spot', pos: [40, 30, 20], dir: [0, -1, 0.25], angle: 35, color: '#fff1d2', intensity: 500, radius: 0.6 }).light({ kind: 'spot', pos: [71, 30, 34], dir: [0, -1, 0], angle: 30, color: '#fff1d2', intensity: 400, radius: 0.6 }).light({ kind: 'spot', pos: [14, 30, 17], dir: [0, -1, 0], angle: 32, color: '#fff1d2', intensity: 400, radius: 0.6 })
      .light({ kind: 'spot', pos: [20, 18, 29], dir: [-1, -0.45, 0], angle: 40, color: '#fff4e0', intensity: 250, radius: 0.5 })
      .light({ kind: 'spot', pos: [28, 22, 14], dir: [0, -0.52, -1], angle: 18, color: '#ffffff', intensity: 160, radius: 0.4 }).light({ kind: 'spot', pos: [37.5, 19, 31], dir: [0.18, -1, 0.75], angle: 26, color: '#ffffff', intensity: 160, radius: 0.4 });
    // brass nosings on the edges you board from
    b.box([20, 7.85, 15], [20.05, 8, 24], 'brass').box([10, 7.85, 24], [20, 8, 24.05], 'brass').box([33.95, 7.85, 10], [34, 8, 28], 'brass').box([34, 11.85, 33], [48, 12, 33.05], 'brass').box([48, 11.85, 28], [48.05, 12, 33], 'brass').box([65.95, 11.85, 26], [66, 12, 44], 'brass');
    // after the stamp a launch pad in the water leads back up to the tower, so a fall never costs the work done upstairs
    b.add({ type: 'pad', id: 'service', pos: [52, 2, 16], dir: '+y', target: [45.5, 8, 16], apex: 1.6, when: 'stamped' }, { type: 'sign', id: 's_pad', pos: [48, 5.4, 16], dir: '+x', icon: 'pad', size: 1.6 });
    b.add(
      { type: 'sign', id: 'num', pos: [34, 10, 30.5], dir: '-x', icon: 'number', size: 3 },
      { type: 'sign', id: 's_read', pos: [40, 14.9, 42], dir: '-z', icon: 'receiver', size: 1.8 },
      { type: 'sign', id: 's_lens', pos: [40, 12.02, 30.6], dir: '+y', icon: 'lens', size: 1.6 },
      { type: 'sign', id: 's_fire', pos: [69.2, 13.1, 28.2], dir: '-x', icon: 'laser', text: 'stand to fire', size: 1.7 },
      { type: 'sign', id: 's_test', pos: [34.2, 12.66, 28.9], dir: '+x', icon: 'laser', text: 'test pulse', size: 1.2 },
      { type: 'sign', id: 's_emit', pos: [28, 18.6, 56], dir: '-z', icon: 'laser', size: 1.8 },
      { type: 'sign', id: 's_low', pos: [4, 11.4, 25], dir: '+x', icon: 'bridge', size: 1.8 },
      { type: 'sign', id: 's_seal', pos: [4, 15.8, 34], dir: '+x', icon: 'button', text: 'unlocks', size: 2.2 },
      { type: 'sign', id: 's_stamp', pos: [38, 10.1, 28], dir: '-z', icon: 'button', text: 'unlocks the upper panel', size: 3 },
      { type: 'sign', id: 's_new', pos: [41.2, 8.02, 21.2], dir: '+y', icon: 'lens', text: 'new lens', size: 1.4 },
      { type: 'checkpoint', id: 'cp_mid', box: { min: [34, 8, 10], max: [48, 11, 28] }, pos: [36, 8, 13], yaw: 180 },
      { type: 'checkpoint', id: 'cp_top', box: { min: [34, 12, 28], max: [48, 14, 33] }, pos: [46, 12, 30.5], yaw: 90 },
      { type: 'trigger', id: 't_mid', when: 'stamped', say: 'l12_mid', toast: 'Upper panel unlocked. It stays unlocked.' },
      { type: 'trigger', id: 't_mid2', when: 'straight & turn & read', say: 'l12_mid2' },
    );
    let n = 0; const prop = (model: string, pos: [number, number, number], yaw = 0, dir?: '+x' | '-x' | '+z' | '-z' | '-y', scale = 1) => b.add({ type: 'prop', id: `d${n++}`, model, pos, yaw, scale, ...(dir ? { dir } : {}) });
    const rib = (z: number) => 19 + Math.round(10 * Math.sqrt(1 - ((z + 0.5 - 30) / 26) ** 2));
    for (const [x, z] of [[22.5, 9], [22.5, 15], [22.5, 45], [50.5, 8], [50.5, 13], [50.5, 46], [62.5, 12], [62.5, 48]]) prop('vines', [x, rib(z), z + 0.5], z * 40, '-y');
    for (const [x, y, z] of [[11, 8, 11.2], [18.8, 8, 10.8], [35, 8, 11], [47, 8, 11.2], [47.2, 12, 28.8], [67, 12, 42.8], [30, 2, 22], [53, 2, 30], [24, 2, 40], [58, 2, 14]]) prop('fern', [x, y, z], x * 70);
    for (const [x, y, z] of [[74, 12, 42], [74.4, 12, 27.2], [30, 2, 12]]) prop('bush', [x, y, z], x * 50);
    for (const [x, z] of [[32, 30], [55, 24], [50.5, 40]]) prop('rubble', [x, 2, z], x * 30);
    prop('ringdrive', [57, 2, 43], 90, undefined, 1.3); prop('ringdrive', [57, 2, 51], 90, undefined, 1.3);
    for (const z of [22, 38]) prop('lightbar', [4, 11, z], 0, '+x'); for (const x of [30, 58]) prop('lightbar', [x, 13, 4], 0, '+z');
    prop('roots', [34, 7.8, 14], 0, '-x'); prop('roots', [48, 7.8, 24], 0, '+x'); prop('roots', [66, 11.6, 41], 0, '-x'); prop('roots', [66, 11.6, 28.5], 0, '-x'); prop('vine', [76, 16, 47], 0, '-x', 1.4);
    b.add(
      { type: 'bridge', id: 'warp', pos: [28, 15.8, 56], dir: '-z', side: 'x' },
      { type: 'pedestal', id: 'recall', pos: [41.2, 8, 22.4], dir: '+y', hold: 1 },
      { type: 'dropper', id: 'rack', pos: [45.5, 14, 14], dir: '-y', kind: 'lens', cube: 'prism', when: '!recall' },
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
    yield* b.walk([18.6, 8, 20]); yield* b.walk([19.2, 8, 25]); yield* b.walk([35.5, 8, 25]); yield* b.walk([43.9, 8, 14]); yield* b.grab('prism'); yield* b.walk([40, 8, 22]); yield* b.walk([38, 8, 22]); yield* b.walk([38, 8, 20.5]);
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
