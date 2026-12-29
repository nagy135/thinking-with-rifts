import type { LevelDef } from '../types';
import { ACT3 } from '../themes';

const def: LevelDef = {
  id: 'l10', index: 10, title: 'Selvedge', tagline: 'The floor has been filed on edge.',
  theme: ACT3, size: [80, 30, 48], spawn: { pos: [9.6, 8, 19.4], yaw: 282 }, par: { time: 80, rifts: 3 },
  hints: [
    'The panel above the ribbon is square. The rift you put in it is not. What decides which way it lies?',
    'The two brass lines on the floor are places to stand. Shoot the same panel overhead from each, and compare what the west wall gives back.',
    'Stand west of the projector for a wall and cross behind it. Lower the shutter at the far end, come back, then shoot the ceiling again from the south for a floor. Leave the west wall rift alone.',
  ],
  build(b) {
    b.carve([4, 2, 4], [76, 26, 44], { floor: 'concrete', walls: 'concrete', ceil: 'concrete' });
    b.fill([8, 2, 8], [22, 8, 22], 'concrete').fill([22, 2, 17], [50, 8, 22], 'concrete').fill([68, 2, 17], [76, 8, 27], 'concrete');
    b.fill([4, 2, 23], [24, 26, 25], 'concrete');
    // the great wall over the maintenance gallery
    b.fill([22, 8, 16], [46, 26, 17], 'concrete').fill([22, 11, 17], [46, 26, 23], 'concrete').box([22, 10.15, 17], [46, 11, 23], 'brass');
    // sentry balconies at two heights: one flat sheet can never cover both
    b.fill([26, 2, 30], [35, 10, 35], 'concrete').fill([35, 2, 30], [45, 8, 35], 'concrete');
    b.box([47, 8, 19.4], [50, 8.5, 22], 'brass').box([47, 8.5, 20.4], [50, 9, 22], 'brass');
    b.box([55, 11.3, 17], [60, 26, 27], 'concrete').box([54.9, 11.2, 16.9], [60.1, 11.3, 27.1], 'brass');
    b.stairs([29.2, 2, 9], 4, 6, '-x', 'concrete');
    // the two plaster faces. The ceiling one is a loose panel, so that nothing snaps
    b.panel([13.5, 25.9, 13.5], 0, -90, 2.6, 2.6, 'plaster', 0.1).box([4, 7.95, 21], [4.1, 10.45, 23], 'plaster');
    b.box([11.9, 25.75, 11.9], [15.1, 26, 12.15], 'brass').box([11.9, 25.75, 14.85], [15.1, 26, 15.1], 'brass').box([11.9, 25.75, 12.15], [12.15, 26, 14.85], 'brass').box([14.85, 25.75, 12.15], [15.1, 26, 14.85], 'brass');
    b.box([4, 7.7, 20.7], [4.2, 7.9, 23], 'brass').box([4, 10.5, 20.7], [4.2, 10.7, 23], 'brass').box([4, 7.9, 20.7], [4.2, 10.5, 20.95], 'brass');
    // sight lines on the starting deck
    b.box([8.6, 8, 13.4], [12.6, 8.02, 13.6], 'brass').box([8.6, 8, 12.9], [9.2, 8.02, 14.1], 'brass').box([13.4, 8, 14.4], [13.6, 8.02, 20.6], 'brass').box([12.9, 8, 20], [14.1, 8.02, 20.6], 'brass');
    // edging: gallery lip and the missing span
    b.box([22, 7.7, 22], [50.1, 8.02, 22.1], 'brass').box([50, 7.7, 17], [50.1, 8.02, 22], 'brass').box([67.9, 7.7, 17], [68, 8.02, 27], 'brass');
    // conservatories behind glass, north and south
    const mull = (z: number, x0: number, x1: number) => { for (let x = x0; x <= x1; x += 7) b.box([x, 2, z - 0.1], [x + 0.25, 26, z + 0.3], 'brass'); b.box([x0, 13, z - 0.1], [x1, 13.25, z + 0.3], 'brass'); };
    b.glass([32, 2, 7.8], [76, 26, 8]).fill([31, 2, 4], [32, 26, 8], 'concrete'); mull(7.8, 32, 75);
    b.glass([24, 2, 39], [76, 26, 39.2]).fill([23, 2, 39], [24, 26, 44], 'concrete'); mull(39, 24, 75);
    b.paint('+z', [32, 2, 4], [76, 26, 5], 'plaster').paint('-z', [24, 2, 43], [76, 26, 44], 'plaster').paint('+y', [32, 2, 4], [76, 3, 7], 'tile').paint('+y', [24, 2, 40], [76, 3, 44], 'tile');
    b.paint('-y', [32, 25, 4], [76, 26, 8], 'glow').paint('-y', [24, 25, 40], [76, 26, 44], 'glow');
    // white plaster that lights the starting bay. Nothing that leaves these faces can run east past the sentries
    b.paint('-z', [4, 8, 22], [24, 26, 23], 'plaster').paint('-x', [21, 11, 16], [22, 26, 23], 'plaster').paint('+z', [4, 2, 4], [31, 26, 5], 'plaster');
    // the end wall behind the lift is glazed too: bright, but no rift gets through the glass
    b.paint('-x', [75, 8, 8], [76, 26, 39], 'plaster').glass([75.7, 8, 8], [75.8, 26, 39]); for (const z of [8, 15, 23, 31, 38.7]) b.box([75.6, 8, z], [75.9, 26, z + 0.25], 'brass');
    // skylights and slots
    b.paint('-y', [5, 25, 6], [21, 26, 9], 'glow').paint('-y', [5, 25, 17], [21, 26, 20], 'glow').paint('-y', [24, 25, 10], [74, 26, 14], 'glow').paint('-y', [48, 25, 18], [54, 26, 26], 'glow').paint('-y', [62, 25, 16], [74, 26, 28], 'glow').paint('-y', [25, 25, 24], [48, 26, 27], 'glow').paint('-y', [6, 25, 28], [22, 26, 34], 'glow');
    b.paint('-x', [75, 8, 18], [76, 15, 21], 'glow').paint('+x', [4, 3, 9], [5, 22, 10], 'glow').paint('+x', [4, 3, 17], [5, 22, 18], 'glow').paint('+z', [6, 10, 4], [7, 24, 5], 'glow').paint('+z', [20, 10, 4], [21, 24, 5], 'glow').paint('+z', [26, 10, 4], [27, 24, 5], 'glow');
    b.paint('-y', [28, 25, 35], [74, 26, 38], 'glow');
    for (const x of [23, 27, 31, 35, 39, 43]) b.box([x, 10.1, 17.8], [x + 2, 10.15, 21], 'glow');
    for (const x of [26, 32, 38, 43]) b.paint('-z', [x, 9, 15], [x + 1, 24, 16], 'glow');
    for (const z of [28, 36]) b.paint('+x', [4, 4, z], [5, 22, z + 1], 'glow');
    // light columns in the conservatories
    for (const x of [36, 50, 64]) b.paint('+z', [x, 4, 4], [x + 1, 24, 5], 'glow');
    for (const x of [29, 43, 57, 71]) b.paint('-z', [x, 4, 43], [x + 1, 24, 44], 'glow');
    b.light({ kind: 'spot', pos: [72, 24, 21], dir: [0, -1, 0], angle: 30, color: '#f2ffe9', intensity: 160 }).light({ kind: 'spot', pos: [10, 24, 19], dir: [0.2, -1, -0.3], angle: 34, color: '#f2ffe9', intensity: 160 });
    b.light({ kind: 'spot', pos: [12, 14, 21], dir: [-1, -0.6, 0.05], angle: 24, color: '#ffffff', intensity: 70 }).light({ kind: 'spot', pos: [13.5, 16, 13.5], dir: [0, 1, 0], angle: 24, color: '#ffffff', intensity: 90 });
    for (const x of [30, 40]) b.light({ kind: 'spot', pos: [x, 16.5, 26.6], dir: [0, -1, 0.75], angle: 28, color: '#ffe9c4', intensity: 90 });
    b.add(
      { type: 'bridge', id: 'ribbon', pos: [13.5, 8, 13.5], dir: '+y', side: 'x' },
      { type: 'sentry', id: 'first', pos: [30, 10, 32], yaw: 0 }, { type: 'sentry', id: 'second', pos: [40, 8, 32], yaw: 0 },
      { type: 'pedestal', id: 'blind', pos: [48.4, 8, 18], dir: '+y' },
      { type: 'mover', id: 'shutter', size: [33, 9, 0.3], from: [20, 16.8, 28], to: [20, 7, 28], speed: 4.5, mat: 'brass', when: 'blind' },
      { type: 'exit', id: 'lift', pos: [73, 8, 19.4], dir: '-x', when: 'blind' },
      { type: 'trigger', id: 'v_mid', box: { min: [23, 8, 17], max: [27, 10, 22] }, say: 'l10_mid' }, { type: 'trigger', id: 'v_mid2', when: 'blind', say: 'l10_mid2' },
      { type: 'sign', id: 's_num', pos: [15, 13, 23], dir: '-z', icon: 'number', size: 5 },
      { type: 'sign', id: 's_sentry', pos: [21, 10.4, 23], dir: '-z', icon: 'sentry', size: 1.5 }, { type: 'sign', id: 's_bridge', pos: [22, 12.6, 19.5], dir: '-x', icon: 'bridge', size: 1.6 },
      { type: 'prop', id: 'p_v1', model: 'vine', pos: [36, 14, 4], dir: '+z', scale: 2.2 }, { type: 'prop', id: 'p_v2', model: 'vine', pos: [47, 20, 4], dir: '+z', scale: 2.2 }, { type: 'prop', id: 'p_v3', model: 'vine', pos: [60, 12, 4], dir: '+z', scale: 2.2 }, { type: 'prop', id: 'p_v4', model: 'vine', pos: [34, 18, 44], dir: '-z', scale: 2.2 }, { type: 'prop', id: 'p_v5', model: 'vine', pos: [52, 13, 44], dir: '-z', scale: 2.2 },
      { type: 'prop', id: 'p_b1', model: 'bush', pos: [40, 2, 6], scale: 1.7 }, { type: 'prop', id: 'p_b2', model: 'bush', pos: [53, 2, 5.8], scale: 1.7 }, { type: 'prop', id: 'p_b3', model: 'bush', pos: [67, 2, 6], scale: 1.7 }, { type: 'prop', id: 'p_b4', model: 'bush', pos: [30, 2, 41.5], scale: 1.7 }, { type: 'prop', id: 'p_b5', model: 'bush', pos: [57, 2, 41.5], scale: 1.7 },
      { type: 'prop', id: 'p_f1', model: 'fern', pos: [45, 2, 5.6], scale: 1.6 }, { type: 'prop', id: 'p_f2', model: 'fern', pos: [62, 2, 6], scale: 1.6 }, { type: 'prop', id: 'p_f3', model: 'fern', pos: [21, 8, 9] }, { type: 'prop', id: 'p_f4', model: 'fern', pos: [75, 8, 26], scale: 1.6 }, { type: 'prop', id: 'p_f5', model: 'fern', pos: [48, 2, 12], scale: 1.6 },
      { type: 'prop', id: 'p_h1', model: 'vines', pos: [64, 26, 14], dir: '-y', scale: 1.8 }, { type: 'prop', id: 'p_h2', model: 'vines', pos: [19, 26, 10], dir: '-y', scale: 1.8 }, { type: 'prop', id: 'p_h3', model: 'vines', pos: [51, 26, 24], dir: '-y', scale: 1.8 },
      { type: 'prop', id: 'p_r1', model: 'roots', pos: [76, 6, 34], dir: '-x' }, { type: 'prop', id: 'p_ru', model: 'rubble', pos: [57, 2, 30] }, { type: 'prop', id: 'p_ru2', model: 'rubble', pos: [36, 2, 14] },
    );
  },
  *solution(b) {
    yield* b.shoot('a', [4.1, 9.2, 22], 0.3); yield* b.walk([9, 8, 13.5]); yield* b.shoot('b', [13.5, 25.9, 13.5], 0.3);
    yield* b.wait(0.4); yield* b.walk([12, 8, 19.6], { run: true }); yield* b.walk([46.8, 8, 19.4]); yield* b.walk([47, 8, 18]); yield* b.use('blind'); yield* b.until(() => b.on('shutter'), 'the shutter');
    yield* b.walk([46.5, 8, 19.4]); yield* b.walk([13.5, 8, 19.8]); yield* b.shoot('b', [13.5, 25.9, 13.52], 0.3); yield* b.wait(0.4);
    yield* b.walk([46.6, 8, 19.4]); yield* b.walk([48.5, 8, 20]); yield* b.walk([48.9, 8, 20.8]); yield* b.walk([49.4, 9, 22]); yield* b.walk([69.5, 9, 22]); yield* b.walk([69.8, 8, 19.4]); yield* b.exit('lift');
  },
};
export default def;
