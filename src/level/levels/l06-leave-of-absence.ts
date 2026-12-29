import type { LevelDef } from '../types';
import { ACT2 } from '../themes';

const def: LevelDef = {
  id: 'l06', index: 6, title: 'Leave of Absence', tagline: 'Please arrange cover before removing a member of staff.',
  theme: { ...ACT2, exposure: 1.15, sun: { ...ACT2.sun!, dir: [-0.8, -0.5, -0.15] } }, size: [70, 30, 48], spawn: { pos: [18.6, 8, 28], yaw: 274 }, par: { time: 90, rifts: 2 },
  hints: ['What does the walkway actually measure?', 'Two inlaid lines cross under the lens. The light comes in along one and has to leave along the other. Follow both past the lens to the walls.', 'One rift in each small pale panel at the end of an inlaid line. Take the lens from the corner beside the grating, step back, carry it over, and set it on the far plate facing the socket.'],
  build(b) {
    // two low workshops, one tall canal between them
    b.carve([4, 2, 4], [22, 15, 44]).carve([42, 2, 4], [60, 15, 44]).carve([22, 2, 4], [42, 26, 44]);
    b.fill([12, 2, 12], [22, 8, 32]).fill([42, 2, 12], [56, 8, 32]);
    b.fill([45, 8, 10], [51, 15, 12], 'brass').fill([45, 2, 10], [51, 8, 12]);
    b.box([51.85, 11.15, 24.85], [54.15, 15, 27.15], 'brass');
    b.stairs([18, 2, 39.2], 4, 6, '-z');
    b.paint('+y', [21, 8, 12], [22, 9, 32], 'brass').paint('+y', [42, 8, 12], [43, 9, 32], 'brass');
    b.paint('+x', [22, 2, 13], [23, 3, 31], 'glow').paint('-x', [41, 2, 13], [42, 3, 31], 'glow');

    // West workshop: white only above the light and out of jumping reach, so the lens has to use the walkway.
    b.paint('-y', [4, 14, 4], [22, 15, 44], 'ceramic');
    b.paint('+x', [4, 11, 4], [5, 15, 44], 'ceramic').paint('+x', [4, 5, 29], [5, 11, 44], 'ceramic');
    b.paint('-z', [4, 11, 43], [22, 15, 44], 'ceramic').paint('+z', [4, 11, 4], [22, 15, 5], 'ceramic');
    for (const z of [7, 15, 23, 31, 39]) b.paint('-y', [6, 14, z], [20, 15, z + 2], 'glow').paint('-y', [44, 14, z], [58, 15, z + 2], 'glow');

    // One window over the far deck, as wide as the hall, that runs on into the roof. Two slim ribs and nothing else in front of the planet.
    b.paint('-x', [41, 15, 4], [42, 26, 44], 'void');
    for (const z of [14, 34]) b.box([41.7, 15, z - 0.1], [42, 26, z + 0.1], 'graphite');
    // and one tall window at the end of the canal, down to the water line; everything else stays dark
    b.paint('+z', [23, 2, 4], [33, 13, 5], 'void').paint('+z', [33, 2, 4], [41, 26, 5], 'void');
    b.paint('+x', [22, 15, 4], [23, 26, 44], 'ceramic');
    b.paint('+z', [22, 13, 4], [33, 26, 5], 'ceramic').paint('-z', [22, 13, 43], [33, 26, 44], 'ceramic');
    b.paint('-y', [22, 25, 4], [34, 26, 44], 'ceramic').paint('-y', [25, 25, 6], [28, 26, 42], 'glow').paint('-y', [34, 25, 4], [42, 26, 44], 'void');
    for (const z of [14, 34]) b.box([22, 25.7, z - 0.1], [42, 26, z + 0.1], 'graphite');

    // glazed store rooms behind the far deck
    b.carve([60, 5, 6], [66, 14, 42], { walls: 'ceramic', ceil: 'ceramic', floor: 'ceramic' }).paint('-y', [62, 13, 8], [63, 14, 40], 'glow').glass([60, 5, 6], [60.15, 14, 42]);
    // a hexagonal frame with a seam of light round the lift
    for (const [r, deep, thick, m] of [[2.9, 1.3, 0.5, 'graphite'], [2.84, 0.16, 0.06, 'glow']] as const) for (const a of [0, 60, 120, 180]) {
      const t = a * Math.PI / 180, near = a <= 90; b.panel([53, Math.round((9.6 + r * Math.sin(t)) * 100) / 100, Math.round((26 + r * Math.cos(t)) * 100) / 100], near ? 180 : 0, near ? -a : a - 180, deep, Math.round(r * 115.47) / 100, m, thick);
    }
    for (const z of [6, 14.9, 23.9, 32.9, 41.8]) b.box([59.85, 5, z], [60.2, 14, z + 0.2], 'brass');
    for (const y of [5, 13.85]) b.box([59.85, y, 6], [60.2, y + 0.15, 42], 'brass');

    // the two white panels at the backward ends of the right angle, just larger than a rift
    b.box([15.2, 7.2, 43.9], [16.8, 9.8, 44], 'ceramic').box([4, 7.2, 17.2], [4.1, 9.8, 18.8], 'ceramic');
    for (const s of [-1.05, 0.85]) b.box([16 + s, 2, 43.8], [16.2 + s, 10.2, 44], 'brass').box([4, 2, 18 + s], [4.2, 10.2, 18.2 + s], 'brass');
    // Both legs of the light engraved into the deck and carried on: down its face, across the floor and up the wall, through the panel.
    b.box([15.9, 8, 12], [16.1, 8.02, 17.5], 'brass').box([15.9, 8, 18.5], [16.1, 8.02, 32], 'brass');
    b.box([15.9, 2, 32], [16.1, 8.02, 32.03], 'brass').box([15.9, 2, 32], [16.1, 2.02, 44], 'brass').box([15.9, 2, 43.93], [16.1, 7.2, 44], 'brass').box([15.9, 9.8, 43.93], [16.1, 13, 44], 'brass');
    b.box([11.97, 2, 17.9], [12, 8.02, 18.1], 'brass').box([4, 2, 17.9], [12, 2.02, 18.1], 'brass').box([4, 2, 17.9], [4.07, 7.2, 18.1], 'brass').box([4, 9.8, 17.9], [4.07, 13, 18.1], 'brass');
    // a grating over the lane behind the lens: light passes, people take the lens from beside it and not out of the beam
    b.grate([15.3, 8, 19.6], [16.7, 9, 24]);
    b.box([12, 8, 17.9], [15.5, 8.02, 18.1], 'brass').box([16.5, 8, 17.94], [21, 8.02, 18.06], 'brass');
    b.box([43, 8, 17.94], [47.1, 8.02, 18.06], 'brass').box([47.94, 8, 12], [48.06, 8.02, 17.1], 'brass');

    b.light({ kind: 'spot', pos: [48, 14, 20], dir: [0, -1, -0.15], angle: 34, color: '#fff4e0', intensity: 120 });
    b.light({ kind: 'spot', pos: [50.5, 13.5, 26], dir: [0.35, -1, 0], angle: 40, color: '#fff4e0', intensity: 120 });

    b.add(
      { type: 'laser', id: 'feed', pos: [16, 8.5, 4], dir: '+z' }, { type: 'cube', id: 'lens', kind: 'lens', pos: [16, 8.4, 18], yaw: -90 },
      { type: 'relay', id: 'toll', pos: [31, 8.45, 18] }, { type: 'bridge', id: 'span', pos: [4, 8.12, 26], dir: '+x', side: 'z', when: 'toll' },
      { type: 'button', id: 'dock', pos: [48, 8, 18], dir: '+y', accepts: 'cube' }, { type: 'receiver', id: 'finish', pos: [48, 8.4, 12], dir: '+z' },
      { type: 'exit', id: 'exit', pos: [53, 8, 26], dir: '-x', when: 'toll & dock & finish' },
      { type: 'trigger', id: 'say_carry', box: { min: [28, 8, 25], max: [36, 11, 27] }, when: 'toll & !lens', say: 'l06_mid' },
      { type: 'trigger', id: 'say_hold', when: 'dock', say: 'l06_mid2' },
      { type: 'sign', id: 'num', pos: [42, 5.4, 29.6], dir: '-x', icon: 'number', size: 2.8 },
      { type: 'sign', id: 's_lens', pos: [46.2, 9.6, 12], dir: '+z', icon: 'lens', size: 1.1 }, { type: 'sign', id: 's_recv', pos: [49.8, 9.6, 12], dir: '+z', icon: 'receiver', size: 1.1 },
      { type: 'sign', id: 's_relay', pos: [42, 6.4, 18], dir: '-x', icon: 'relay', size: 1.4 }, { type: 'sign', id: 's_span', pos: [4, 9.9, 24.4], dir: '+x', icon: 'bridge', size: 1.2 },
      ...[27, 33, 39, 45].map((x) => ({ type: 'prop' as const, id: `bar${x}`, model: 'lightbar', pos: [x, 9, 44] as [number, number, number], dir: '-z' as const })),
      { type: 'prop', id: 'sp1', model: 'spool', pos: [63, 5, 11] }, { type: 'prop', id: 'sp2', model: 'spool', pos: [63, 5, 37] }, { type: 'prop', id: 'bob1', model: 'bobbins', pos: [64, 5, 20], yaw: -90 }, { type: 'prop', id: 'bob2', model: 'bobbins', pos: [64, 5, 28.5], yaw: -90 },
    );
  },
  *solution(b) {
    yield* b.wait(1);
    yield* b.walk([20, 8, 23]);
    yield* b.shoot('a', [16, 8.5, 43.9], 0.25); yield* b.shoot('b', [4.1, 8.5, 18], 0.25);
    yield* b.walk([17.4, 8, 19.4]); yield* b.grab('lens');
    yield* b.walk([19.5, 8, 23], { strafe: true }); yield* b.until(() => b.on('toll'), 'the folded path'); yield* b.wait(1.5);
    yield* b.walk([19.5, 8, 26]); yield* b.walk([45, 8, 26]); yield* b.walk([48, 8, 22]); yield* b.walk([48, 8, 19.55], { speed: 0.5, tol: 0.04 }); yield* b.face(0); yield* b.wait(0.5); yield* b.drop();
    yield* b.until(() => b.on('dock') && b.on('finish') && b.on('toll'), 'the finish'); yield* b.walk([48, 8, 26]); yield* b.exit();
  },
};
export default def;
