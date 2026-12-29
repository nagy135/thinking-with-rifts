import type { LevelDef } from '../types';
import { ACT2 } from '../themes';

const def: LevelDef = {
  id: 'l07', index: 7, title: 'The Return Service', tagline: 'There is no need to change trains. Change the station.',
  theme: { ...ACT2, exposure: 1.15 }, size: [66, 34, 92], spawn: { pos: [23, 11, 38.5], yaw: 218 }, par: { time: 110, rifts: 3 },
  hints: ['Watch which stretch of wind exists with both rifts closed.', 'Ride backwards until you are in that stretch. One of the two colours is now on an empty platform.', 'Keep the east opening. Move the west one from the near station to the far station before you return to the east wall.'],
  build(b) {
    b.carve([4, 2, 4], [60, 26, 74]);
    b.fill([20, 2, 34], [32, 11, 46]).fill([26, 2, 56], [50, 11, 72]).fill([50, 2, 54], [60, 17, 74]);
    b.stairs([29, 2, 23.2], 3, 9, '+z');
    for (const [z0, z1] of [[34, 35], [45, 46]]) b.paint('+y', [20, 11, z0], [32, 12, z1], 'brass');
    b.paint('+y', [26, 11, 56], [50, 12, 57], 'brass').paint('+y', [26, 11, 57], [27, 12, 72], 'brass');
    // basin light
    b.paint('-x', [19, 2, 35], [20, 3, 45], 'glow').paint('+x', [32, 2, 35], [33, 3, 45], 'glow').paint('+z', [21, 2, 46], [31, 3, 47], 'glow').paint('-z', [27, 2, 55], [49, 3, 56], 'glow').paint('-x', [25, 2, 57], [26, 3, 71], 'glow');

    // Nothing white can be walked into: every white face is either high up or behind glass. Only the wind carries you through a rift.
    // The ceiling turns dark south of the near platform, or a rising wind there would lift you over the gap.
    b.paint('-y', [4, 25, 4], [60, 26, 41], 'ceramic');
    for (const z of [45, 53, 65, 71]) b.box([4, 25, z], [60, 26, z + 0.6], 'brass');
    b.paint('+x', [4, 21, 4], [5, 26, 74], 'ceramic').paint('-x', [59, 21, 4], [60, 26, 74], 'ceramic').paint('+z', [4, 21, 4], [60, 26, 5], 'ceramic').paint('-z', [4, 21, 73], [60, 26, 74], 'ceramic');
    // three skylights along the three lanes
    for (const [x0, x1, z, m] of [[7, 57, 9, 'ceramic'], [16, 48, 33, 'ceramic'], [16, 48, 57, 'brass']] as const) {
      b.carve([x0, 26, z], [x1, 30, z + 6], { walls: m, ceil: m }).paint('-y', [x0 + 1, 29, z + 2], [x1 - 1, 30, z + 4], 'glow');
      for (let x = x0 + 4; x < x1; x += 8) b.box([x, 25.4, z], [x + 0.6, 30, z + 6], 'brass');
    }
    b.paint('-y', [6, 25, 22], [58, 26, 24], 'glow').paint('-y', [6, 25, 48], [58, 26, 50], 'glow').paint('-y', [6, 25, 67], [58, 26, 69], 'glow');

    // light boxes: behind the permanent wind lane, and between the two stations
    const box = { walls: 'ceramic', ceil: 'glow', floor: 'ceramic' } as const;
    b.carve([8, 5, 2], [56, 20, 4], box).glass([8, 5, 3.85], [56, 20, 4]);
    for (let x = 8; x <= 56; x += 6) b.box([x - 0.12, 5, 3.8], [x + 0.12, 20, 4.15], 'brass');
    b.carve([2, 5, 41], [4, 20, 55], box).glass([3.85, 5, 41], [4, 20, 55]);
    b.carve([2, 5, 17], [4, 20, 31], box).glass([3.85, 5, 17], [4, 20, 31]);
    for (const z of [17, 23.9, 30.8, 41, 47.9, 54.8]) b.box([3.8, 5, z], [4.15, 20, z + 0.2], 'brass');
    b.carve([60, 5, 18], [62, 20, 50], box).glass([60, 5, 18], [60.15, 20, 50]);
    for (const z of [18, 26, 34, 42, 49.8]) b.box([59.85, 5, z], [60.2, 20, z + 0.2], 'brass');
    // the big loom behind the far end
    b.carve([7, 7, 74], [25, 19, 88], { walls: 'ceramic', ceil: 'ceramic', floor: 'ceramic' }).glass([7, 7, 74], [25, 19, 74.15]).paint('-y', [9, 18, 76], [23, 19, 77], 'glow').paint('-y', [9, 18, 84], [23, 19, 85], 'glow');
    b.paint('-z', [36, 11, 73], [50, 17, 74], 'brass').paint('-x', [49, 11, 56], [50, 17, 72], 'brass');
    for (const x of [7, 12.9, 18.9, 24.8]) b.box([x, 7, 73.85], [x + 0.2, 19, 74.2], 'brass');

    // three mouths, each exactly one rift large, in brass frames with a line that names their lane
    const mouth = (x: number, z: number, s: 1 | -1) => {
      const bx = (d0: number, d1: number, y0: number, y1: number, z0: number, z1: number, m: 'ceramic' | 'brass') => b.box([Math.min(x + s * d0, x + s * d1), y0, z0], [Math.max(x + s * d0, x + s * d1), y1, z1], m);
      bx(0, 0.1, 11.2, 13.8, z - 0.8, z + 0.8, 'ceramic');
      for (const o of [-1.4, 1]) bx(0, 0.3, 10.6, 14.4, z + o, z + o + 0.4, 'brass');
      bx(0, 0.3, 14, 14.4, z - 1.4, z + 1.4, 'brass'); bx(0, 0.3, 10.6, 11, z - 1.4, z + 1.4, 'brass'); bx(0, 0.12, 2, 10.6, z - 0.15, z + 0.15, 'brass');
    };
    mouth(60, 12, -1); mouth(4, 36, 1); mouth(4, 60, 1);

    b.light({ kind: 'spot', pos: [44, 24, 63], dir: [0, -1, 0.05], angle: 34, color: '#fff4e0', intensity: 320 });
    for (const z of [36, 60]) b.light({ kind: 'spot', pos: [12, 21, z], dir: [-0.7, -0.72, 0], angle: 24, color: '#fff4e0', intensity: 160 });
    b.light({ kind: 'spot', pos: [52, 21, 12], dir: [0.7, -0.72, 0], angle: 24, color: '#fff4e0', intensity: 160 });

    b.add(
      { type: 'pedestal', id: 'tide', pos: [24, 11, 38], dir: '+y', hold: 12 },
      { type: 'funnel', id: 'wind', pos: [4, 12.5, 12], dir: '+x', when: '!landed', reverse: 'tide' },
      { type: 'trigger', id: 'landed', box: { min: [35, 11, 58], max: [47, 16, 62] }, say: 'l07_mid2' },
      { type: 'bridge', id: 'gangway', pos: [27, 11.12, 74], dir: '-z', side: 'x', when: 'landed' },
      { type: 'exit', id: 'exit', pos: [44, 11, 65], dir: '-z', when: 'landed' },
      { type: 'trigger', id: 'say_trunk', box: { min: [30, 10, 10], max: [58, 15, 14] }, when: 'tide', say: 'l07_mid' },
      { type: 'sign', id: 'num', pos: [26, 7.5, 64], dir: '-x', icon: 'number', size: 3 },
      { type: 'sign', id: 'num2', pos: [38, 7.4, 56], dir: '-z', icon: 'number', size: 3.4 },
      { type: 'sign', id: 's_wind', pos: [4, 12.5, 14.6], dir: '+x', icon: 'funnel', size: 1.8 },
      { type: 'sign', id: 's_home', pos: [4, 12.5, 38.6], dir: '+x', icon: 'rift', size: 1.6 }, { type: 'sign', id: 's_away', pos: [4, 12.5, 62.6], dir: '+x', icon: 'rift', size: 1.6 },
      { type: 'sign', id: 's_throat', pos: [60, 12.5, 14.8], dir: '-x', icon: 'rift', size: 1.6 },
      { type: 'prop', id: 'loom', model: 'loom', pos: [16, 7, 81], yaw: 180 },
      { type: 'prop', id: 'wheel', model: 'loom_wheel', pos: [31, 16, 74], dir: '-z' },
      { type: 'sign', id: 's_tide', pos: [24, 11, 40], dir: '+y', icon: 'timer', size: 1.4 },
    );
  },
  *solution(b) {
    yield* b.walk([26, 11, 40]);
    yield* b.shoot('b', [59.9, 12.5, 12], 0.25); yield* b.shoot('a', [4.1, 12.5, 36], 0.25); yield* b.wait(2);
    yield* b.walk([25.2, 11, 37.4]); yield* b.use('tide'); yield* b.walk([25.2, 11, 36.3], { tol: 0.4, timeout: 3 });
    yield* b.pass(12); yield* b.until(() => b.p.pos.x < 46, 'the trunk'); yield* b.shoot('a', [4.1, 12.5, 60], 0.25);
    yield* b.until(() => b.on('landed'), 'the far station', 40); yield* b.land();
    yield* b.walk([44, 11, 60.5]); yield* b.exit();
  },
};
export default def;
