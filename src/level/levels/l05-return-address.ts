import type { LevelDef } from '../types';
import { ACT2 } from '../themes';

const def: LevelDef = {
  id: 'l05', index: 5, title: 'Return Address', tagline: 'Both replies are due at once.',
  theme: { ...ACT2, exposure: 1.15, sun: { ...ACT2.sun!, dir: [0.12, -0.75, 0.5] } }, size: [70, 30, 60], spawn: { pos: [8, 6, 27], yaw: 270 }, par: { time: 60, rifts: 2 },
  hints: ['Count the lamps and the sockets beside the loom window.', 'One opening can be an entrance and an exit at once.', 'One rift in each tall pale strip, both centred on the line that runs along that wall. Each beam then goes in at one strip and comes out of the other, level with a socket.'],
  build(b) {
    b.carve([4, 2, 4], [60, 22, 44]);
    // three decks across a dry basin
    const deck = { top: 'graphite', sides: 'graphite' } as const;
    b.fill([4, 2, 18], [14, 6, 36], deck).fill([26, 2, 18], [34, 6, 36], deck).fill([48, 2, 18], [60, 6, 36], deck);
    // Both bridges lie on one line with the spawn and the lift. Low brass sills end them on the middle deck, so it still takes two.
    b.box([26.5, 6, 26], [26.8, 6.3, 28], 'brass').box([33.2, 6, 26], [33.5, 6.3, 28], 'brass').box([48.5, 6, 26.1], [48.9, 6.54, 27.9], 'brass');
    b.stairs([7, 2, 13.2], 4, 4, '+z').stairs([14, 2, 35.4], 2.4, 4, '-z'); // the second one starts where a fall from the first bridge ends
    // engines in the deck fronts, behind glass: the basin is a machine room
    for (const x of [26, 48]) for (const z of [19, 31]) {
      b.carve([x, 2, z], [x + 4, 5, z + 4], { walls: 'graphite', floor: 'graphite', ceil: 'glow' }).glass([x, 2, z], [x + 0.12, 5, z + 4]);
      b.box([x - 0.1, 5, z - 0.15], [x + 0.15, 5.15, z + 4.15], 'brass'); for (const e of [z - 0.15, z + 4]) b.box([x - 0.1, 2, e], [x + 0.15, 5, e + 0.15], 'brass');
    }
    for (const x of [13, 26, 33, 48]) b.paint('+y', [x, 6, 18], [x + 1, 7, 36], 'brass');
    // light under the deck edges, so the basin reads as a floor and not as a hole
    // (a slim lamp between two brass rails: nothing that could pass for a white panel)
    for (const [x, s] of [[14, 1], [26, -1], [34, 1], [48, -1]] as const) for (const [y0, y1, d, m] of [[2.3, 2.45, 0.12, 'brass'], [2.45, 2.7, 0.05, 'glow'], [2.7, 2.85, 0.12, 'brass']] as const) b.box([Math.min(x, x + s * d), y0, 19], [Math.max(x, x + s * d), y1, 35], m);

    // One lantern over each deck. White stays west of x=36: a rift further east would drop you beside the lift.
    b.paint('-y', [4, 21, 4], [36, 22, 44], 'ceramic');
    for (const [x0, x1, m] of [[5, 15, 'ceramic'], [25, 35, 'ceramic'], [47, 59, 'brass']] as const) {
      b.carve([x0, 22, 13], [x1, 27, 39], { walls: m, ceil: m });
      // the lantern over the lift is a real skylight: its sun falls on the goal
      if (m === 'brass') b.paint('-y', [48, 26, 14], [58, 27, 30], 'void');
      for (const z of m === 'brass' ? [35] : [15, 21, 29, 35]) { // framed lamps, set apart from the plain panels
        b.paint('-y', [x0 + 1, 26, z], [x1 - 1, 27, z + 2], 'glow');
        for (const e of [z - 0.3, z + 2]) b.box([x0 + 0.7, 26.75, e], [x1 - 0.7, 27, e + 0.3], 'brass');
        for (const e of [x0 + 0.7, x1 - 1]) b.box([e, 26.75, z], [e + 0.3, 27, z + 2], 'brass');
      }
    }
    // White upper hall, out of jumping reach: rifts here move light, never the player.
    b.paint('+x', [4, 9, 4], [5, 22, 44], 'ceramic');
    b.paint('+z', [4, 16, 4], [60, 22, 5], 'ceramic').paint('-z', [4, 16, 43], [36, 22, 44], 'ceramic');

    // loom gallery between the two laser posts, bright room behind the lift
    b.carve([22, 4, 44], [38, 15, 56], { walls: 'ceramic', ceil: 'ceramic', floor: 'ceramic' }).paint('-y', [24, 14, 46], [36, 15, 47], 'glow').paint('-y', [24, 14, 53], [36, 15, 54], 'glow').glass([22, 4, 44], [38, 15, 44.15]);
    b.carve([60, 11, 8], [66, 20, 40], { walls: 'ceramic', ceil: 'ceramic', floor: 'ceramic' }).paint('-y', [62, 19, 10], [63, 20, 38], 'glow').glass([60, 11, 8], [60.15, 20, 40]);
    for (const x of [22, 27.2, 32.6, 37.8]) b.box([x, 4, 43.85], [x + 0.2, 15, 44.2], 'brass');
    for (const z of [8, 39.8]) b.box([59.85, 11, z], [60.2, 20, z + 0.2], 'brass');
    for (const y of [11, 19.85]) b.box([59.85, y, 8], [60.2, y + 0.15, 40], 'brass'); // one frame round one sheet of glass: nothing stands in front of the planet
    for (const y of [4, 14.85]) b.box([22, y, 43.85], [38, y + 0.15, 44.2], 'brass');

    // Two great windows, dark walls everywhere else: one fills the end of the hall behind the lift, on both floors, one stands between the strips.
    b.paint('-x', [59, 6, 18], [60, 10, 36], 'void').paint('-x', [65, 11, 8], [66, 20, 40], 'void').paint('+z', [22, 2, 4], [38, 16, 5], 'void');
    b.paint('-y', [37, 21, 5], [46, 22, 43], 'void');
    // a hexagonal frame with a seam of light round the lift
    for (const [r, deep, thick, m] of [[2.9, 1.3, 0.5, 'graphite'], [2.84, 0.16, 0.06, 'glow']] as const) for (const a of [0, 60, 120, 180]) {
      const t = a * Math.PI / 180, near = a <= 90; b.panel([56, Math.round((7.6 + r * Math.sin(t)) * 100) / 100, Math.round((27 + r * Math.cos(t)) * 100) / 100], near ? 180 : 0, near ? -a : a - 180, deep, Math.round(r * 115.47) / 100, m, thick);
    }

    // Two tuning forks hold the white strips. The strips are barely wider than a rift, so only the height is left to choose.
    for (const x of [18, 42]) {
      b.box([x - 0.8, 6, 4], [x + 0.8, 15, 4.1], 'ceramic');
      for (const s of [-1.35, 1.0]) b.box([x + s, 4.6, 4], [x + s + 0.35, 15.6, 4.25], 'brass');
      b.box([x - 1.35, 4.2, 4], [x + 1.35, 4.8, 4.25], 'brass').box([x - 0.25, 2, 4], [x + 0.25, 4.2, 4.25], 'brass');
    }
    // the common half-height, one line along the whole wall
    for (const [x0, x1] of [[4, 16.65], [19.35, 40.65], [43.35, 60]]) b.box([x0, 10.95, 4], [x1, 11.05, 4.07], 'brass');
    // ribs on the dark east half
    for (const x of [46.5, 55.5]) b.box([x, 2, 43.4], [x + 0.5, 22, 44], 'brass');
    // posts that carry the emitter and socket pairs
    for (const x of [18, 42]) for (const s of [-1.6, 1.3]) b.box([x + s, 2, 43.6], [x + s + 0.3, 16, 44], 'brass');

    b.light({ kind: 'spot', pos: [54, 20, 27], dir: [0, -1, 0], angle: 38, color: '#fff4e0', intensity: 260 });
    for (const x of [18, 42]) b.light({ kind: 'spot', pos: [x, 19, 14], dir: [0, -0.62, -0.78], angle: 26, color: '#fff4e0', intensity: 160 });

    b.add(
      { type: 'laser', id: 'send', pos: [18, 10.5, 44], dir: '-z' }, { type: 'laser', id: 'reply', pos: [42, 11.5, 44], dir: '-z' },
      { type: 'receiver', id: 'low', pos: [42, 10.5, 44], dir: '-z' }, { type: 'receiver', id: 'high', pos: [18, 11.5, 44], dir: '-z' },
      { type: 'bridge', id: 'out', pos: [4, 6.12, 27], dir: '+x', side: 'z', when: 'low' }, { type: 'bridge', id: 'back', pos: [48.5, 6.12, 27], dir: '-x', side: 'z', when: 'high' },
      { type: 'exit', id: 'exit', pos: [56, 6, 27], dir: '-x', when: 'low & high' },
      { type: 'trigger', id: 'say_floor', box: { min: [14, 6, 25], max: [22, 9, 29] }, when: 'low', say: 'l05_mid' },
      { type: 'trigger', id: 'say_staff', box: { min: [26, 6, 27], max: [34, 9, 36] }, when: 'high', say: 'l05_mid2' },
      { type: 'sign', id: 'num', pos: [26, 4.3, 27], dir: '-x', icon: 'number', size: 2.6 },
      { type: 'sign', id: 's_out', pos: [4, 8.2, 27], dir: '+x', icon: 'bridge', size: 1.2 },
      { type: 'sign', id: 's_back', pos: [48, 4.3, 27], dir: '-x', icon: 'bridge', size: 1.8 },
      { type: 'sign', id: 's_send', pos: [20.4, 10.5, 44], dir: '-z', icon: 'laser', size: 1 }, { type: 'sign', id: 's_high', pos: [20.4, 11.7, 44], dir: '-z', icon: 'receiver', size: 1 },
      { type: 'sign', id: 's_reply', pos: [44.4, 11.7, 44], dir: '-z', icon: 'laser', size: 1 }, { type: 'sign', id: 's_low', pos: [44.4, 10.5, 44], dir: '-z', icon: 'receiver', size: 1 },
      // the way back for whoever falls from the second bridge. It only works while the first one stands, so it is no way round it.
      { type: 'pad', id: 'back_up', pos: [37.5, 2, 32], dir: '+y', target: [31, 6, 32], apex: 2, when: 'low' },
      ...[26, 48].flatMap((x) => [21, 33].map((z) => ({ type: 'prop' as const, id: `drive${x}_${z}`, model: 'ringdrive', pos: [x + 2, 2, z] as [number, number, number], yaw: 90, scale: 0.55 }))),
      { type: 'prop', id: 'loom', model: 'loom', pos: [30, 4, 50.5], yaw: 180 },
      ...[10, 14, 18, 22, 26, 30, 34, 38].map((z) => ({ type: 'prop' as const, id: `rail${z}`, model: 'railing', pos: [60.6, 11, z] as [number, number, number], yaw: 90 })),
      { type: 'prop', id: 'sp1', model: 'spool', pos: [63, 11, 10.5] }, { type: 'prop', id: 'sp2', model: 'spool', pos: [63, 11, 37.5] },
      { type: 'prop', id: 'cab1', model: 'pipes', pos: [15.4, 2, 44], dir: '-z' }, { type: 'prop', id: 'cab2', model: 'pipes', pos: [39.6, 2, 44], dir: '-z' },
    );
  },
  *solution(b) {
    yield* b.walk([12, 6, 22]);
    yield* b.shoot('a', [18, 11, 4.1], 0.25); yield* b.shoot('b', [42, 11, 4.1], 0.25);
    yield* b.until(() => b.on('low') && b.on('high'), 'both sockets'); yield* b.wait(2);
    yield* b.walk([12, 6, 27]); yield* b.walk([51, 6, 27]); yield* b.exit();
  },
};
export default def;
