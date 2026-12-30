import type { LevelDef } from '../types';
import { ACT3 } from '../themes';
import { cutCorners } from '../frames';

const def: LevelDef = {
  id: 'l10', index: 10, title: 'Selvedge', tagline: 'The floor has been filed on edge.',
  theme: ACT3, size: [80, 30, 48], spawn: { pos: [9.6, 8, 19.4], yaw: 282 }, par: { time: 80, rifts: 3 },
  hints: [
    'You need the ribbon twice on this walk, and not for the same thing. What does it have to be the first time, and what the second time?',
    'Two places take a rift: the square panel in the ceiling, and the framed plate low in the corner behind the start. The rift overhead lies the way you stand when you fire. The two lines on the floor end in places to stand. Try both.',
    'One rift on the framed plate in the corner, for good. From the end of the short line, shoot the panel overhead: the ribbon is a wall. Walk behind it and press the far pedestal. Go back to the end of the long line and shoot the panel again: now it is a floor. Walk it until you are between the two posts at the lift.',
  ],
  build(b) {
    b.carve([4, 2, 4], [76, 26, 44], { floor: 'concrete', walls: 'concrete', ceil: 'concrete' });
    b.fill([8, 2, 8], [22, 8, 22], 'concrete').fill([22, 2, 17], [50, 8, 22], 'concrete').fill([68, 2, 17], [76, 8, 27], 'concrete');
    b.fill([8, 2, 22], [24, 8, 23], 'concrete'); // the deck reaches the wall: a slot here swallowed people who looked up at the ribbon
    b.fill([4, 2, 23], [24, 26, 25], 'concrete');
    // the great wall over the maintenance gallery
    b.fill([22, 8, 16], [46, 26, 17], 'concrete').fill([22, 11, 17], [46, 26, 23], 'concrete').box([22, 10.15, 17], [46, 11, 23], 'graphite').box([21.9, 10.15, 17], [22, 10.3, 23], 'brass');
    // sentry balconies at two heights: one flat sheet can never cover both
    b.fill([26, 2, 30], [35, 10, 35], 'concrete').fill([35, 2, 30], [45, 8, 35], 'concrete');
    b.box([47, 8, 19.4], [50, 8.5, 22], 'graphite').box([47, 8.5, 20.4], [50, 9, 22], 'graphite').box([47, 8.42, 19.37], [50, 8.5, 19.4], 'brass').box([47, 8.92, 20.37], [50, 9, 20.4], 'brass');
    b.box([55, 11.3, 17], [60, 26, 27], 'concrete').box([54.9, 11.2, 16.9], [60.1, 11.3, 27.1], 'graphite').box([54.85, 11.2, 16.9], [54.9, 11.3, 27.1], 'glow');
    b.stairs([29.2, 2, 9], 4, 6, '-x', 'concrete');
    // the two plaster faces. The ceiling one is a loose panel, so that nothing snaps
    b.panel([13.5, 25.9, 13.5], 0, -90, 2.6, 2.6, 'plaster', 0.1).box([4, 7.95, 21], [4.1, 10.45, 23], 'plaster');
    b.box([11.9, 25.75, 11.9], [15.1, 26, 12.15], 'brass').box([11.9, 25.75, 14.85], [15.1, 26, 15.1], 'brass').box([11.9, 25.75, 12.15], [12.15, 26, 14.85], 'brass').box([14.85, 25.75, 12.15], [15.1, 26, 14.85], 'brass');
    b.box([4, 7.7, 20.7], [4.2, 7.9, 23], 'brass').box([4, 10.5, 20.7], [4.2, 10.7, 23], 'brass').box([4, 7.9, 20.7], [4.2, 10.5, 20.95], 'brass');
    // sight lines on the starting deck
    b.box([8.6, 8, 13.4], [12.6, 8.02, 13.6], 'brass').box([8.6, 8, 12.9], [9.2, 8.02, 14.1], 'brass').box([13.4, 8, 14.4], [13.6, 8.02, 20.6], 'brass').box([12.9, 8, 20], [14.1, 8.02, 20.6], 'brass');
    // the long line runs on through the gallery, so the way back from the far pedestal ends in the right place. Under the panel: its own outline
    b.box([14.1, 8, 20.2], [47, 8.02, 20.4], 'brass');
    for (const [x0, z0, x1, z1] of [[11.9, 11.9, 15.1, 12.15], [11.9, 14.85, 15.1, 15.1], [11.9, 12.15, 12.15, 14.85], [14.85, 12.15, 15.1, 14.85]]) b.box([x0, 8, z0], [x1, 8.02, z1], 'brass');
    // broad edging, so that no edge drowns in the reflections below
    b.box([24.1, 7.6, 21.88], [50.1, 8.02, 22.1], 'brass').box([23.9, 7.6, 21.88], [24.1, 8.02, 23], 'brass').box([49.7, 7.6, 17], [50.1, 8.02, 21.7], 'brass');
    b.box([7.9, 7.6, 7.9], [22.1, 8.02, 8.12], 'brass').box([21.7, 7.6, 8.3], [22.1, 8.02, 16], 'brass').box([7.9, 7.6, 8.3], [8.3, 8.02, 23], 'brass').box([7.86, 7.3, 8.3], [7.9, 7.4, 23], 'glow');
    // a step up to the ribbon where it leaves the wall
    b.box([16.6, 8, 19.7], [19.4, 8.42, 20.3], 'graphite').box([16.6, 8, 20.3], [19.4, 8.8, 20.95], 'graphite').box([16.6, 8.36, 19.66], [19.4, 8.42, 19.7], 'brass').box([16.6, 8.74, 20.26], [19.4, 8.8, 20.3], 'brass');
    // the pad below belongs to this deck: a line runs from it to the foot of the deck and up
    b.box([50, 2, 18.94], [52.9, 2.02, 19.06], 'glow').box([50, 2.02, 18.94], [50.03, 3.9, 19.06], 'glow').box([50, 6.1, 18.94], [50.03, 7.6, 19.06], 'glow');
    // the far side: a painted sill, a lit face under it, and two posts where the walkway comes in. Between them it is safe to step off
    b.box([68.1, 8, 17], [68.25, 8.02, 27], 'brass').box([67.88, 7.6, 17], [68, 8.02, 27], 'brass').box([67.9, 6.9, 17.2], [68, 7.4, 26.8], 'glow');
    for (const z of [20.85, 22.95]) b.box([68.1, 8, z], [68.35, 10.8, z + 0.25], 'brass');
    // a dark frame behind the lift, so that it stands out from the bright glazing
    b.box([74.3, 8, 17.3], [75.2, 13.8, 21.2], 'graphite').box([74.2, 8, 17.05], [75.2, 14.05, 17.3], 'brass').box([74.2, 8, 21.2], [75.2, 14.05, 21.27], 'brass').box([74.2, 13.8, 17.3], [75.2, 14.05, 21.2], 'brass');
    // conservatories behind glass, north and south
    const mull = (z: number, x0: number, x1: number) => { for (let x = x0; x <= x1; x += 7) b.box([x, 2, z - 0.1], [x + 0.25, 26, z + 0.3], 'brass'); b.box([x0, 13, z - 0.1], [x1, 13.25, z + 0.3], 'brass'); };
    b.glass([32, 2, 7.8], [76, 26, 8]).fill([31, 2, 4], [32, 26, 8], 'concrete'); mull(7.8, 32, 75);
    b.glass([24, 2, 39], [76, 26, 39.2]).fill([23, 2, 39], [24, 26, 44], 'concrete'); mull(39, 24, 75);
    b.paint('+z', [32, 3, 4], [76, 26, 5], 'void').paint('-z', [24, 2, 43], [76, 26, 44], 'concrete').paint('+y', [32, 2, 4], [76, 3, 7], 'tile').paint('+y', [24, 2, 40], [76, 3, 44], 'tile');
    b.paint('-y', [32, 25, 4], [76, 26, 8], 'void').paint('-y', [24, 25, 40], [76, 26, 44], 'glow');
    cutCorners(b, 'z', 4.3, 32, 76, 3, 25, 6, 0.4, 'top'); cutCorners(b, 'x', 75.4, 8, 39, 8, 25, 6, 0.3, 'top');
    // the view of the chamber: one great window beside the starting deck. No white here that is not meant for a rift
    b.paint('+z', [7, 8, 4], [31, 24, 5], 'void'); cutCorners(b, 'z', 4.3, 7, 31, 8, 24, 4);
    // the end wall behind the lift is glazed too: bright, but no rift gets through the glass
    b.paint('-x', [75, 8, 8], [76, 26, 39], 'void').glass([75.7, 8, 8], [75.8, 26, 39]); for (const z of [8, 15, 23, 31, 38.7]) b.box([75.6, 8, z], [75.9, 26, z + 0.25], 'brass');
    // skylights and slots
    b.paint('-y', [5, 25, 6], [21, 26, 9], 'glow').paint('-y', [5, 25, 17], [21, 26, 20], 'glow').paint('-y', [24, 25, 9], [74, 26, 15], 'void').paint('-y', [48, 25, 18], [54, 26, 26], 'glow').paint('-y', [62, 25, 17], [74, 26, 19], 'glow').paint('-y', [62, 25, 24], [74, 26, 26], 'glow').paint('-y', [25, 25, 24], [48, 26, 27], 'glow').paint('-y', [6, 25, 28], [22, 26, 34], 'glow');
    b.paint('+x', [4, 3, 9], [5, 22, 10], 'glow').paint('+x', [4, 3, 17], [5, 22, 18], 'glow');
    b.paint('-y', [28, 25, 35], [74, 26, 37], 'glow');
    for (const x of [23, 27, 31, 35, 39, 43]) b.box([x, 10.1, 17.8], [x + 2, 10.15, 21], 'glow');
    for (const x of [26, 32, 38, 43]) b.paint('-z', [x, 9, 15], [x + 1, 24, 16], 'glow');
    for (const z of [28, 36]) b.paint('+x', [4, 4, z], [5, 22, z + 1], 'glow');
    // tall lamps behind the second garden
    for (const x of [29, 43, 57, 71]) b.paint('-z', [x, 4, 43], [x + 1, 24, 44], 'glow');
    b.light({ kind: 'spot', pos: [72, 24, 21], dir: [0, -1, 0], angle: 30, color: '#f2ffe9', intensity: 160 }).light({ kind: 'spot', pos: [10, 24, 19], dir: [0.2, -1, -0.3], angle: 34, color: '#f2ffe9', intensity: 160 });
    b.light({ kind: 'spot', pos: [12, 14, 21], dir: [-1, -0.6, 0.05], angle: 24, color: '#ffffff', intensity: 70 }).light({ kind: 'spot', pos: [13.5, 16, 13.5], dir: [0, 1, 0], angle: 24, color: '#ffffff', intensity: 90 });
    for (const x of [30, 40]) b.light({ kind: 'spot', pos: [x, 16.5, 26.6], dir: [0, -1, 0.75], angle: 28, color: '#ffe9c4', intensity: 90 });
    b.add(
      { type: 'bridge', id: 'ribbon', pos: [13.5, 8, 13.5], dir: '+y', side: 'x' },
      { type: 'sentry', id: 'first', pos: [30, 10, 32], yaw: 0 }, { type: 'sentry', id: 'second', pos: [40, 8, 32], yaw: 0 },
      { type: 'pedestal', id: 'blind', pos: [48.4, 8, 18], dir: '+y' },
      { type: 'mover', id: 'shutter', size: [33, 9, 0.3], from: [20, 16.8, 28], to: [20, 7, 28], speed: 4.5, mat: 'brass', when: 'blind' },
      { type: 'pad', id: 'again', pos: [54, 2, 19], dir: '+y', target: [48.4, 8, 19], apex: 1.6, when: 'blind' }, // for those who step off early
      { type: 'sign', id: 's_again', pos: [50, 5, 19], dir: '+x', icon: 'arrow_up', size: 1.8 }, { type: 'sign', id: 's_exit', pos: [74.3, 12.5, 19.4], dir: '-x', icon: 'exit', size: 1.7 },
      { type: 'exit', id: 'lift', pos: [73, 8, 19.4], dir: '-x', when: 'blind' },
      { type: 'trigger', id: 'v_mid', box: { min: [23, 8, 17], max: [27, 10, 22] }, say: 'l10_mid' }, { type: 'trigger', id: 'v_mid2', when: 'blind', say: 'l10_mid2' }, { type: 'trigger', id: 'shut', when: 'shutter', toast: 'Sentries shuttered.' },
      // where you stand decides what the ribbon becomes: one place for each
      { type: 'sign', id: 's_wall', pos: [9.5, 8.03, 11.9], dir: '+y', icon: 'cover', size: 1.6 }, { type: 'sign', id: 's_floor', pos: [11.9, 8.03, 20], dir: '+y', icon: 'bridge', size: 1.6 },
      { type: 'sign', id: 's_num', pos: [15, 13, 23], dir: '-z', icon: 'number', size: 5 },
      { type: 'sign', id: 's_sentry', pos: [21, 10.4, 23], dir: '-z', icon: 'sentry', size: 1.5 }, { type: 'sign', id: 's_bridge', pos: [22, 12.6, 19.5], dir: '-x', icon: 'bridge', size: 1.6 },
      { type: 'prop', id: 'p_v1', model: 'vine', pos: [36, 14, 4], dir: '+z', scale: 2.2 }, { type: 'prop', id: 'p_v2', model: 'vine', pos: [47, 20, 4], dir: '+z', scale: 2.2 }, { type: 'prop', id: 'p_v3', model: 'vine', pos: [60, 12, 4], dir: '+z', scale: 2.2 }, { type: 'prop', id: 'p_v4', model: 'vine', pos: [34, 18, 44], dir: '-z', scale: 2.2 }, { type: 'prop', id: 'p_v5', model: 'vine', pos: [52, 13, 44], dir: '-z', scale: 2.2 },
      { type: 'prop', id: 'p_b1', model: 'bush', pos: [40, 2, 6], scale: 1.7 }, { type: 'prop', id: 'p_b2', model: 'bush', pos: [53, 2, 5.8], scale: 1.7 }, { type: 'prop', id: 'p_b3', model: 'bush', pos: [67, 2, 6], scale: 1.7 }, { type: 'prop', id: 'p_b4', model: 'bush', pos: [30, 2, 41.5], scale: 1.7 }, { type: 'prop', id: 'p_b5', model: 'bush', pos: [57, 2, 41.5], scale: 1.7 },
      { type: 'prop', id: 'p_f1', model: 'fern', pos: [45, 2, 5.6], scale: 1.6 }, { type: 'prop', id: 'p_f2', model: 'fern', pos: [62, 2, 6], scale: 1.6 }, { type: 'prop', id: 'p_f3', model: 'fern', pos: [21, 8, 9] }, { type: 'prop', id: 'p_f4', model: 'fern', pos: [75, 8, 26], scale: 1.6 }, { type: 'prop', id: 'p_f5', model: 'fern', pos: [48, 2, 12], scale: 1.6 },
      { type: 'prop', id: 'p_h1', model: 'vines', pos: [64, 26, 14], dir: '-y', scale: 1.8 }, { type: 'prop', id: 'p_h2', model: 'vines', pos: [19, 26, 10], dir: '-y', scale: 1.8 }, { type: 'prop', id: 'p_h3', model: 'vines', pos: [51, 26, 24], dir: '-y', scale: 1.8 },
      ...([[8, 13.4, 23, '-z'], [19.3, 13.4, 23, '-z'], [74.3, 11, 22.2, '-x'], [55, 14, 19, '-x'], [55, 14, 25, '-x']] as const).map(([x, y, z, dir], i) => ({ type: 'prop' as const, id: `p_l${i}`, model: 'lightbar', pos: [i === 2 ? 76 : x, y, z] as [number, number, number], dir })),
      { type: 'prop', id: 'p_m1', model: 'ringdrive', pos: [55, 2, 34], yaw: 90, scale: 1.3 }, { type: 'prop', id: 'p_m2', model: 'ringdrive', pos: [63.5, 2, 34], yaw: 90, scale: 1.3 },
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
