import type { LevelDef } from '../types';
import { ACT2 } from '../themes';

const def: LevelDef = {
  id: 'l07', index: 7, title: 'The Return Service', tagline: 'There is no need to change trains. Change the station.',
  theme: { ...ACT2, exposure: 1.15, sun: { ...ACT2.sun!, dir: [0.16, -0.95, 0.18] } }, size: [66, 34, 92], spawn: { pos: [22.6, 11, 42], yaw: 222 }, par: { time: 110, rifts: 3 },
  hints: ['Watch which stretch of wind exists with both rifts closed.', 'Ride backwards until you are in that stretch. One of the two colours is now on an empty platform.', 'Join the frame opposite the wind nozzle to the narrow frame beside your platform. Reverse the wind and ride in. While you drift along the long window, move that second rift to the wide frame.'],
  build(b) {
    b.carve([4, 2, 4], [60, 26, 74]);
    b.fill([20, 2, 34], [32, 11, 46]).fill([26, 2, 56], [50, 11, 72]).fill([50, 2, 54], [60, 17, 74]);
    b.stairs([9.2, 2, 42], 3, 9, '+x').stairs([32, 2, 34], 3, 9, '+z'); // both well clear of the near lane; the second starts where a jump at the wind ends
    // a rail towards the wind: nobody jumps that far
    b.box([20, 11.92, 34.1], [32, 12.02, 34.2], 'brass').box([20, 11.45, 34.13], [32, 11.5, 34.17], 'brass'); for (const x of [20, 22.95, 25.95, 28.95, 31.9]) b.box([x, 11, 34.1], [x + 0.1, 11.92, 34.2], 'brass');
    // two engines in the front of the far platform, left and right of the number
    for (const x of [28, 42]) {
      b.carve([x, 3, 56], [x + 7, 10, 62], { walls: 'graphite', floor: 'graphite', ceil: 'glow' }).glass([x, 3, 56], [x + 7, 10, 56.15]);
      for (const y of [2.8, 10]) b.box([x - 0.2, y, 55.85], [x + 7.2, y + 0.2, 56.2], 'brass'); for (const e of [x - 0.2, x + 7]) b.box([e, 3, 55.85], [e + 0.2, 10, 56.2], 'brass');
    }
    for (const [z0, z1] of [[34, 35], [45, 46]]) b.paint('+y', [20, 11, z0], [32, 12, z1], 'brass');
    b.paint('+y', [26, 11, 56], [50, 12, 57], 'brass').paint('+y', [26, 11, 57], [27, 12, 72], 'brass');
    // basin light
    b.paint('-x', [19, 2, 35], [20, 3, 41], 'glow').paint('+z', [21, 2, 46], [31, 3, 47], 'glow').paint('-z', [27, 2, 55], [49, 3, 56], 'glow').paint('-x', [25, 2, 57], [26, 3, 71], 'glow');

    // Nothing white can be walked into: every white face is either high up or behind glass. Only the wind carries you through a rift.
    // The ceiling turns dark south of the near platform, or a rising wind there would lift you over the gap.
    b.paint('-y', [4, 25, 4], [60, 26, 41], 'ceramic');
    for (const z of [45, 53, 65, 71]) b.box([4, 25, z], [60, 26, z + 0.6], 'brass');
    b.paint('+x', [4, 21, 4], [5, 26, 74], 'ceramic').paint('-x', [59, 21, 4], [60, 26, 74], 'ceramic').paint('+z', [4, 21, 4], [60, 26, 5], 'ceramic').paint('-z', [4, 21, 73], [60, 26, 74], 'ceramic');
    // three skylights along the three lanes
    for (const [x0, x1, z, m] of [[7, 57, 9, 'ceramic'], [16, 48, 33, 'ceramic'], [16, 48, 57, 'brass']] as const) {
      b.carve([x0, 26, z], [x1, 30, z + 6], { walls: m, ceil: m });
      // the one over the far platform is open to the sky: its sun falls on the arrivals pad and the lift
      if (m === 'brass') b.paint('-y', [x0 + 1, 29, z], [x1 - 1, 30, z + 6], 'void'); else b.paint('-y', [x0 + 1, 29, z + 2], [x1 - 1, 30, z + 4], 'glow');
      for (let x = x0 + 4; x < x1; x += 8) b.box([x, 25.4, z], [x + 0.6, 30, z + 6], 'brass');
    }
    b.paint('-y', [6, 25, 22], [58, 26, 24], 'glow').paint('-y', [6, 25, 48], [58, 26, 50], 'glow').paint('-y', [6, 25, 67], [58, 26, 69], 'glow');

    // light boxes: behind the permanent wind lane, and between the two stations
    const box = { walls: 'graphite', ceil: 'glow', floor: 'graphite' } as const; // dark behind the glass: nothing in there may pass for a rift surface
    b.carve([8, 5, 2], [56, 20, 4], box).glass([8, 5, 3.85], [56, 20, 4]);
    for (let x = 8; x <= 56; x += 6) b.box([x - 0.12, 5, 3.8], [x + 0.12, 20, 4.15], 'brass');
    b.carve([2, 5, 41], [4, 20, 55], box).glass([3.85, 5, 41], [4, 20, 55]);
    b.carve([2, 5, 17], [4, 20, 31], box).glass([3.85, 5, 17], [4, 20, 31]);
    for (const z of [17, 23.9, 30.8, 41, 47.9, 54.8]) b.box([3.8, 5, z], [4.15, 20, z + 0.2], 'brass');
    b.carve([60, 5, 18], [62, 20, 50], box).glass([60, 5, 18], [60.15, 20, 50]);
    for (const z of [18, 26, 34, 42, 49.8]) b.box([59.85, 5, z], [60.2, 20, z + 0.2], 'brass');
    // the big loom behind the far end
    b.carve([7, 7, 74], [25, 19, 88], { walls: 'ceramic', ceil: 'ceramic', floor: 'ceramic' }).glass([7, 7, 74], [25, 19, 74.15]).paint('-y', [9, 18, 76], [23, 19, 77], 'glow').paint('-y', [9, 18, 84], [23, 19, 85], 'glow');
    // two great windows: the whole length of the permanent wind lane, and the wall behind the lift
    b.paint('+z', [8, 5, 2], [56, 20, 3], 'void').paint('-z', [27, 11, 73], [50, 21, 74], 'void');
    b.paint('-x', [49, 11, 56], [50, 17, 72], 'brass');

    for (const [x, z0, z1] of [[3.85, 17, 31], [3.85, 41, 55], [59.85, 18, 50]]) for (const y of [5, 19.85]) b.box([x, y, z0], [x + 0.3, y + 0.15, z1], 'brass');
    // a hexagonal frame with a seam of light round the lift
    for (const [r, deep, thick, m] of [[2.9, 1.3, 0.5, 'graphite'], [2.84, 0.16, 0.06, 'glow']] as const) for (const a of [0, 60, 120, 180]) {
      const t = a * Math.PI / 180, near = a <= 90; b.panel([Math.round((44 + r * Math.cos(t)) * 100) / 100, Math.round((12.6 + r * Math.sin(t)) * 100) / 100, 65], near ? -90 : 90, near ? -a : a - 180, deep, Math.round(r * 115.47) / 100, m, thick);
    }
    for (const x of [7, 12.9, 18.9, 24.8]) b.box([x, 7, 73.85], [x + 0.2, 19, 74.2], 'brass');

    // Three mouths in brass frames with a line that names their lane. Two are exactly one rift large;
    // the far one is wide, because it is shot from sixty metres away and any lane it makes ends on the platform.
    const mouth = (x: number, z: number, s: 1 | -1, w = 0.8, y0 = 11.2, y1 = 13.8) => {
      const bx = (d0: number, d1: number, y0: number, y1: number, z0: number, z1: number, m: 'ceramic' | 'brass') => b.box([Math.min(x + s * d0, x + s * d1), y0, z0], [Math.max(x + s * d0, x + s * d1), y1, z1], m);
      bx(0, 0.1, y0, y1, z - w, z + w, 'ceramic');
      for (const o of [-w - 0.6, w + 0.2]) bx(0, 0.3, y0 - 0.6, y1 + 0.6, z + o, z + o + 0.4, 'brass');
      bx(0, 0.3, y1 + 0.2, y1 + 0.6, z - w - 0.6, z + w + 0.6, 'brass'); bx(0, 0.3, y0 - 0.6, y0 - 0.2, z - w - 0.6, z + w + 0.6, 'brass'); bx(0, 0.12, 2, y0 - 0.6, z - 0.15, z + 0.15, 'brass');
    };
    mouth(60, 12, -1); mouth(4, 36, 1); mouth(4, 62, 1, 5, 11, 16);

    // a plaque beside the pedestal says what it does: for a while, the other way
    b.box([21.9, 11, 37.9], [24, 12.25, 38.05], 'graphite').box([21.9, 12.25, 37.88], [24, 12.31, 38.07], 'brass');
    // a lit line from the pedestal to the nozzle it turns round: over the deck edge, across the basin, up the wall
    // (vertical runs are trim: the lamps only carry it over the floors)
    b.box([24.44, 11, 34], [24.56, 11.03, 37.7], 'glow').box([24.38, 2, 33.95], [24.62, 11.03, 34], 'brass').box([24.44, 2, 12.06], [24.56, 2.03, 34], 'glow').box([4, 2, 11.94], [24.56, 2.03, 12.06], 'glow').box([4, 2, 11.85], [4.06, 11.3, 12.15], 'brass');
    // the arrivals pad: whoever comes down inside this outline opens the lift, and a line says so
    for (const [x0, x1, z0, z1] of [[34.2, 42.8, 57.2, 57.35], [34.2, 42.8, 67.65, 67.8], [34.2, 34.35, 57.2, 67.8], [42.65, 42.8, 57.2, 67.8]]) b.box([x0, 11, z0], [x1, 11.03, z1], 'glow');
    b.box([42.8, 11, 62.44], [44.36, 11.03, 62.56], 'glow').box([44.24, 11, 62.56], [44.36, 11.03, 63.9], 'glow').box([49.9, 12, 56.6], [50, 16.4, 63.8], 'graphite');

    b.light({ kind: 'spot', pos: [44, 24, 63], dir: [0, -1, 0.05], angle: 34, color: '#fff4e0', intensity: 320 });
    for (const [z, angle, intensity] of [[36, 24, 160], [62, 36, 260]] as const) b.light({ kind: 'spot', pos: [12, 21, z], dir: [-0.7, -0.72, 0], angle, color: '#fff4e0', intensity });
    b.light({ kind: 'spot', pos: [52, 21, 12], dir: [0.7, -0.72, 0], angle: 24, color: '#fff4e0', intensity: 160 });

    b.add(
      { type: 'pedestal', id: 'tide', pos: [24.5, 11, 38], dir: '+y', hold: 12 },
      { type: 'funnel', id: 'wind', pos: [4, 12.5, 12], dir: '+x', when: '!landed', reverse: 'tide' },
      { type: 'trigger', id: 'landed', box: { min: [34.5, 11, 57], max: [42.5, 17, 68] }, say: 'l07_mid2' },
      { type: 'bridge', id: 'gangway', pos: [27, 11.12, 74], dir: '-z', side: 'x', when: 'landed' },
      { type: 'exit', id: 'exit', pos: [44, 11, 65], dir: '-z', when: 'landed' },
      { type: 'trigger', id: 'say_trunk', box: { min: [30, 10, 10], max: [58, 15, 14] }, when: 'tide', say: 'l07_mid' },
      { type: 'sign', id: 'num', pos: [26, 7.5, 64], dir: '-x', icon: 'number', size: 3 },
      { type: 'sign', id: 'num2', pos: [38, 7.4, 56], dir: '-z', icon: 'number', size: 3.4 },
      { type: 'sign', id: 's_wind', pos: [4, 12.5, 14.6], dir: '+x', icon: 'funnel', size: 1.8 },
      { type: 'sign', id: 's_home', pos: [4, 12.5, 38.6], dir: '+x', icon: 'rift', size: 1.6 }, { type: 'sign', id: 's_away', pos: [4, 13.5, 69.4], dir: '+x', icon: 'rift', size: 2 },
      { type: 'sign', id: 's_throat', pos: [60, 12.5, 14.8], dir: '-x', icon: 'rift', size: 1.6 },
      { type: 'prop', id: 'loom', model: 'loom', pos: [16, 7, 81], yaw: 180 },
      ...[57, 60, 63, 66, 69].map((z) => ({ type: 'prop' as const, id: `rail${z}`, model: 'railing', pos: [50.5, 17, z] as [number, number, number], yaw: 90 })),
      ...[20.5, 27.4, 44.4, 51.3].map((z, i) => ({ type: 'prop' as const, id: `bw${i}`, model: 'lightbar', pos: [2, 12.5, z] as [number, number, number], dir: '+x' as const, scale: 2 })),
      ...[22, 30, 38, 46].map((z) => ({ type: 'prop' as const, id: `be${z}`, model: 'lightbar', pos: [62, 12.5, z] as [number, number, number], dir: '-x' as const, scale: 2 })),
      ...[28, 42].map((x) => ({ type: 'prop' as const, id: `drive${x}`, model: 'ringdrive', pos: [x + 3.5, 3, 59.2] as [number, number, number], scale: 1.2 })),
      { type: 'sign', id: 's_t1', pos: [22.5, 11.65, 38.05], dir: '+z', icon: 'timer', size: 0.95 }, { type: 'sign', id: 's_t2', pos: [23.4, 11.9, 38.05], dir: '+z', icon: 'arrow_right', size: 0.7 }, { type: 'sign', id: 's_t3', pos: [23.4, 11.42, 38.05], dir: '+z', icon: 'arrow_left', size: 0.7 },
      { type: 'sign', id: 's_n2', pos: [4, 13, 7.4], dir: '+x', icon: 'arrow_right', size: 1.5 }, { type: 'sign', id: 's_n3', pos: [4, 12, 7.4], dir: '+x', icon: 'arrow_left', size: 1.5 },
      { type: 'sign', id: 's_nozzle', pos: [4, 12.5, 9.4], dir: '+x', icon: 'timer', size: 1.8 },
      { type: 'sign', id: 's_pad', pos: [38.5, 11.02, 62.5], dir: '+y', icon: 'funnel', size: 3 },
      { type: 'sign', id: 's_by', pos: [49.9, 14.9, 57.9], dir: '-x', icon: 'funnel', size: 2.3 }, { type: 'sign', id: 's_to', pos: [49.9, 14.9, 60.2], dir: '-x', icon: 'arrow_right', size: 1.9 }, { type: 'sign', id: 's_lift', pos: [49.9, 14.9, 62.5], dir: '-x', icon: 'exit', size: 2.3 },
      { type: 'sign', id: 's_arrive', pos: [49.9, 12.9, 60.2], dir: '-x', icon: 'text', text: 'For arrivals by wind', size: 3.3 },
      { type: 'sign', id: 's_tide', pos: [24.5, 11, 40], dir: '+y', icon: 'timer', size: 1.4 },
    );
  },
  *solution(b) {
    yield* b.walk([26, 11, 40]);
    yield* b.shoot('b', [59.9, 12.5, 12], 0.25); yield* b.shoot('a', [4.1, 12.5, 36], 0.25); yield* b.wait(2);
    yield* b.walk([25.7, 11, 37.4]); yield* b.use('tide'); yield* b.walk([25.7, 11, 36.3], { tol: 0.4, timeout: 3 });
    yield* b.pass(12); yield* b.until(() => b.p.pos.x < 46, 'the trunk'); yield* b.shoot('a', [4.1, 13.5, 61], 1.7);
    yield* b.until(() => b.on('landed'), 'the far station', 40); yield* b.land();
    yield* b.walk([40, 11, 61]); yield* b.walk([44, 11, 61]); yield* b.exit();
  },
};
export default def;
