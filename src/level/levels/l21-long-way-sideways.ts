import type { LevelDef, Vec3 } from '../types';
import type { Bot } from '../../sim/bot';
import { ACT4 } from '../themes';

// A promenade on the hull, hung on a wall of nothing: walkway, lamps, benches, dark pavilions, all of it a quarter turn off. Only the lift stands the way you do.
// The gate between the deck and the tower turns a fall into an arc that lies on its side, and the arc ends where the street is a floor.
const def: LevelDef = {
  id: 'l21', index: 19, title: 'The Long Way Down Is Sideways', tagline: 'There is one down. I had it here a moment ago.',
  theme: { ...ACT4, exposure: 1.1 }, size: [92, 54, 48], openWorld: true, riftGravity: true, spawn: { pos: [20.5, 18, 16], yaw: 238 }, par: { time: 75, rifts: 2 },
  hints: [
    'Send something ahead that does not mind staying there.',
    'The curtain does not undo your fall. It bends it. How far along the street you come down depends on how fast you were going when it caught you.',
    'One rift in the white floor, the other in the framed socket high on the wall behind it. Drop the cube through first. Then take the pad up to the balcony and step off into the same rift.',
  ],
  hintsLater: { when: 'q', hints: [
    'The doorway in front of the high patch has changed: it has a down of its own now. What would it do to somebody who falls through it?',
    'It bends a fall, so that the street becomes your floor. The faster you come in, the farther along the street you land, and you have to get past the garden wall. Where up here could you pick up more speed?',
    'Leave one rift in the high patch and one in the white floor. Take the pad up to the balcony and step off the edge into the rift in the floor. You shoot out of the high patch, the doorway bends your flight, and you land on the street beyond the garden wall. Walk to the lift from there.',
  ] },
  build(b) {
    // ---- home: west monolith, deck, balcony
    b.fill([2, 6, 4], [8, 42, 20], 'hull').fill([8, 14, 4], [24, 18, 20], { top: 'graphite', bottom: 'hull', sides: 'hull' }).fill([8, 9, 6], [15, 14, 18], 'hull');
    b.fill([8, 27, 4], [13, 32, 10], { top: 'graphite', bottom: 'glow', sides: 'hull' });
    b.paint('+y', [14, 18, 5], [22, 19, 11], 'ceramic');                     // floor patch. Stepping off the balcony lands on its near end, running off lands at the brass ticks
    for (const z of [4.7, 11]) b.box([19.3, 18, z], [20.7, 18.04, z + 0.3], 'brass');
    b.paint('+x', [8, 25, 13], [9, 28, 15], 'ceramic');                      // the socket: exactly one rift
    for (const [y0, y1, z0, z1] of [[24.7, 25, 12.7, 15.3], [28, 28.3, 12.7, 15.3], [25, 28, 12.7, 13], [25, 28, 15, 15.3]]) b.box([8, y0, z0], [8.25, y1, z1], 'brass');
    b.paint('+y', [23, 18, 4], [24, 19, 20], 'brass').paint('+y', [8, 18, 19], [23, 19, 20], 'brass').paint('+y', [12, 32, 4], [13, 33, 10], 'brass');
    b.paint('+x', [8, 19, 18], [9, 40, 19], 'glow').paint('+x', [8, 33, 5], [9, 40, 6], 'glow').paint('+x', [24, 16, 5], [25, 17, 19], 'glow').paint('+z', [9, 16, 20], [23, 17, 21], 'glow');
    // the gate: a hoop on four arms right in front of the socket. So close that there is no time to steer before the curtain takes you
    // (open at the bottom, or it would block the shot at the socket from the deck)
    for (const [y0, y1, z0, z1] of [[30, 30.4, 10.6, 17.4], [22.6, 30, 10.6, 11], [22.6, 30, 17, 17.4]]) b.box([12, y0, z0], [14, y1, z1], 'brass');
    for (const y of [22.6, 30.1]) for (const z of [10.6, 17.1]) b.box([8, y, z], [12, y + 0.3, z + 0.3], 'brass');

    // its sign stands on top of it, clear of every beam, and faces the deck
    b.fill([13, 31, 12], [14, 34, 16], 'graphite').box([13, 30.4, 12], [14, 31, 16], 'brass').box([13.8, 34, 11.8], [14.1, 34.2, 16.2], 'brass').box([13.8, 31, 11.8], [14.1, 34, 12], 'brass').box([13.8, 31, 16], [14.1, 34, 16.2], 'brass');

    // ---- east tower with the bell. Its ribs are never white: too slim for a rift
    b.fill([55, 8, 10], [66, 44, 18], 'hull').fill([57, 44, 11], [64, 49, 17], 'hull');
    b.carve([55, 23, 11], [60, 30, 17], { walls: 'hull', floor: 'hull', ceil: 'hull' }).carve([60, 25, 12], [63, 28, 16], { walls: 'hull', floor: 'hull', ceil: 'hull' });
    b.panel([57.5, 24.1, 14], 270, 66.3, 6, 5.46, 'brass', 0.2).panel([57.5, 28.9, 14], 270, -66.3, 6, 5.46, 'brass', 0.2);
    b.panel([57.5, 26.5, 11.85], 341.2, 0, 5.28, 7, 'brass', 0.2).panel([57.5, 26.5, 16.15], 198.8, 0, 5.28, 7, 'brass', 0.2);
    b.box([60, 25, 12.7], [63, 25.2, 15.3], 'ceramic').box([60, 27.8, 12.7], [63, 28, 15.3], 'glow').box([60, 25, 12], [63, 28, 12.7], 'hull').box([60, 25, 15.3], [63, 28, 16], 'hull');
    for (const [y0, y1, z0, z1] of [[22.6, 23, 10.6, 17.4], [30, 30.4, 10.6, 17.4], [23, 30, 10.6, 11], [23, 30, 17, 17.4]]) b.box([54.7, y0, z0], [55, y1, z1], 'brass');
    for (let z = 10; z < 18; z += 1.48) b.box([54.75, 31, z], [55, 44, z + 0.6], 'brass').box([54.75, 8, z], [55, 22, z + 0.6], 'brass');
    for (const x of [57, 60, 63]) b.paint('+z', [x, 12, 18], [x + 1, 42, 19], 'glow');  // the tower is the sun of the street

    // ---- the promenade. Its floor is the plane z = 36, its pavilions grow toward -z: calm, with one long seam of light each.
    // The first pavilion is low on purpose: a deck jump can land on its roof, and from there the wall must stay out of reach
    b.fill([24, 20, 36], [70, 40, 40], 'hull').paint('-z', [24, 22, 35], [70, 30, 36], 'graphite');
    for (const [x0, x1, z0] of [[24, 33, 28], [33, 42, 19], [42, 51, 26], [51, 60, 22], [60, 70, 25]]) {
      b.fill([x0, 34, z0], [x1, 40, 36], 'hull').box([x0, 33.6, z0 - 0.3], [x1, 34.4, z0], 'brass');
      for (const x of [x0, x1 - 0.6]) b.box([x, 33.8, z0], [x + 0.6, 34, 33], 'brass');
      b.paint('-y', [x0 + 1, 33, z0 + 2], [x1 - 1, 34, z0 + 3], 'glow');
      b.box([x0, 33.9, 32.8], [x1, 34, 33], 'brass');
    }
    // White doors: walk in here to get home. Two cells wide, so they only take a rift that stands upright on the street: one lying along the road
    // would drop you on the garden wall from the side. No white higher up, it would lead over the wall
    for (const x of [28, 37]) { b.paint('-y', [x, 33, 33], [x + 2, 34, 36], 'ceramic'); b.box([x - 0.15, 33.85, 33], [x, 34, 36], 'brass').box([x + 2, 33.85, 33], [x + 2.15, 34, 36], 'brass'); }
    for (const x of [26, 31, 35, 40]) b.paint('-y', [x, 33, 33], [x + 1, 34, 36], 'glow'); // tall lamps beside the doors
    for (const y of [22, 30]) b.box([24, y - 0.1, 35.9], [42, y + 0.1, 36], 'brass').box([43, y - 0.1, 35.9], [69, y + 0.1, 36], 'brass');
    for (const x of [26, 31, 36, 45, 50, 55, 60]) b.paint('-z', [x, 26, 35], [x + 3, 27, 36], 'glow');
    // An awning over the doors hides them from the deck, where they looked like the way on. It is too steep to stand on: somebody up there could walk over the garden wall
    b.panel([32.3, 32.95, 32.85], 180, -47.7, 14, 3.11, 'brass', 0.12); for (const x of [25.6, 33.4, 39]) b.box([x - 0.1, 32, 33.85], [x + 0.1, 34, 33.95], 'brass');
    // the houses: rows of windows on the roofs' side and on the bare flanks, for whoever looks down from the balcony
    for (const [x0, x1, z0] of [[24, 33, 28], [33, 42, 19], [42, 51, 26], [51, 60, 22], [60, 70, 25]]) for (const y of [35.6, 38.2]) b.box([x0 + 1, y, z0 - 0.04], [x1 - (y > 38 ? 1 : 3.6), y + 0.3, z0], 'glow');
    for (const [x, z0, z1] of [[33, 20.5, 27], [51, 23.2, 25.4], [24, 29.2, 35]]) for (const y of [35.6, 38.2]) b.box([x - 0.04, y, z0], [x, y + 0.3, z1], 'glow');
    // garden wall across the road. It hangs over the edge so that nobody jumps round its end
    b.fill([42, 15, 33], [43, 34, 36], 'hull').fill([42, 15, 36], [43, 20, 40], 'hull').box([41.9, 15, 32.9], [43.1, 34, 33], 'brass');
    b.fill([69, 20, 30], [70, 34, 36], 'hull').paint('-x', [68, 21, 31], [69, 33, 32], 'glow');
    for (const y of [20.7, 31.3]) for (const x of [28.5, 38.5, 48.5, 57.5, 65.5]) {
      b.box([x - 0.1, y - 0.1, 30.4], [x + 0.1, y + 0.1, 36], 'brass').box([x - 0.35, y - 0.35, 29.8], [x + 0.35, y + 0.35, 30.4], 'glow');
    }
    b.box([64.8, 20.8, 33.9], [67.2, 21, 36], 'brass');                       // the shelf that carries the lift

    // ---- far pieces
    b.fill([44, 50, 26], [74, 52, 36], 'hull').paint('-y', [46, 49, 30], [72, 50, 31], 'glow');
    b.fill([82, 12, 8], [86, 46, 14], 'hull').paint('-x', [81, 14, 10], [82, 44, 11], 'glow');

    b.light({ kind: 'spot', pos: [30, 40, 4], dir: [0.9, -0.25, 0.28], angle: 28, color: '#eef2ff', intensity: 800 });
    b.light({ kind: 'spot', pos: [22, 36, 13], dir: [-0.62, -0.78, 0], angle: 38, color: '#fff4e4', intensity: 190 });
    b.light({ kind: 'spot', pos: [34, 14, 14], dir: [0, 0.62, 0.78], angle: 42, color: '#fff0dc', intensity: 700 });
    b.light({ kind: 'spot', pos: [51, 15, 21], dir: [0.3, 0.55, 0.78], angle: 42, color: '#ffe6bf', intensity: 900 });

    const s = def.size, K = (id: string, min: Vec3, max: Vec3) => b.add({ type: 'hazard', id, kind: 'void', box: { min, max } });
    K('v0', [-9, -9, -9], [s[0] + 9, 1, s[2] + 9]); K('v1', [-9, s[1] - 1, -9], [s[0] + 9, s[1] + 9, s[2] + 9]); K('v2', [-9, -9, -9], [s[0] + 9, s[1] + 9, 1]);
    K('v3', [-9, -9, s[2] - 1], [s[0] + 9, s[1] + 9, s[2] + 9]); K('v4', [-9, -9, -9], [1, s[1] + 9, s[2] + 9]); K('v5', [s[0] - 1, -9, -9], [s[0] + 9, s[1] + 9, s[2] + 9]);
    b.add(
      // when the bell rings, the hoop lights up: three bars of light come out of its front, a sheet of light hangs in it, and a line on the deck points at it
      ...([[[0.34, 7.6, 0.34], [13.64, 22.7, 10.63]], [[0.34, 7.6, 0.34], [13.64, 22.7, 17.03]], [[0.34, 0.34, 6.02], [13.64, 30.03, 10.99]]] as [Vec3, Vec3][]).map(([size, from], i) => ({ type: 'mover' as const, id: `hoop${i}`, size, from, to: [from[0] + 0.3, from[1], from[2]] as Vec3, speed: 0.4, mat: 'glow' as const, when: 'q' })),
      { type: 'field', id: 'sheet', box: { min: [13.9, 23, 11], max: [14, 30, 17] }, when: 'q' },
      { type: 'mover', id: 'lane', size: [4.6, 0.2, 0.2], from: [14.2, 17.7, 13.9], to: [14.2, 17.83, 13.9], speed: 0.4, mat: 'glow', when: 'q' },
      { type: 'plumb', id: 'canopy', box: { min: [8, 18, 4], max: [24, 22.5, 20] }, down: '-y' },
      { type: 'pad', id: 'pdUp', pos: [22, 18, 13], dir: '+y', target: [10.5, 32, 7], apex: 3 },
      { type: 'pedestal', id: 'recall', pos: [9.5, 18, 17], dir: '+y', hold: 1 },
      { type: 'dropper', id: 'dr1', pos: [10.5, 27, 7], dir: '-y', kind: 'weighted', cube: 'c1', when: '!recall' },
      { type: 'button', id: 'q', pos: [63, 26.5, 14], dir: '-x', accepts: 'cube' },
      { type: 'plumb', id: 'curtain', box: { min: [12, 23, 11], max: [14, 30, 17] }, down: '+z', when: 'q' },
      { type: 'exit', id: 'exit', pos: [66, 21, 35], dir: '-x' },
      { type: 'trigger', id: 'say1', box: { min: [8, 18, 4], max: [24, 24, 20] }, when: 'q', say: 'l21_mid' },
      { type: 'trigger', id: 'say_short', box: { min: [24, 20, 33.5], max: [41, 34, 36] }, when: 'q', say: 'l21_short' },
      { type: 'trigger', id: 'say2', box: { min: [24, 20, 33.5], max: [69, 34, 36] }, say: 'l21_mid2' },
      { type: 'sign', id: 'num', pos: [8, 35.5, 12], dir: '+x', icon: 'number', size: 5 },
      { type: 'sign', id: 's_bell', pos: [55, 30.75, 12], dir: '-x', icon: 'button', size: 0.7 },
      { type: 'sign', id: 's_gate', pos: [14, 32.5, 14], dir: '+x', icon: 'gravity', size: 2.8 },
      { type: 'sign', id: 's_pad', pos: [13, 29.5, 7], dir: '+x', icon: 'pad', size: 1.6 },
      { type: 'sign', id: 's_cube', pos: [8, 20.2, 17], dir: '+x', icon: 'cube', size: 1.2 },
      { type: 'prop', id: 'bob', model: 'plumbbob', pos: [48, 50, 31], scale: 1.5 },
      // dir '-z' on the plane z = 36: their up points out of it, so they stand the way the street does, and look across the walkway at the pavilions
      { type: 'prop', id: 'b1', model: 'bench', pos: [32, 20.9, 36], dir: '-z' }, { type: 'prop', id: 'b2', model: 'bench', pos: [51, 20.9, 36], dir: '-z' },
      { type: 'prop', id: 'p1', model: 'planter', pos: [35, 20.8, 36], dir: '-z' }, { type: 'prop', id: 'p2', model: 'planter', pos: [53.6, 20.8, 36], dir: '-z' }, { type: 'prop', id: 'p3', model: 'planter', pos: [62, 33.3, 36], dir: '-z' },
      { type: 'prop', id: 'n1', model: 'plant', pos: [36.2, 33.2, 36], dir: '-z' }, { type: 'prop', id: 'n2', model: 'plant', pos: [49.2, 33.2, 36], dir: '-z' },
      { type: 'prop', id: 'sf1', model: 'stairs_fragment', pos: [34, 13, 8], yaw: 30 }, { type: 'prop', id: 'sf2', model: 'stairs_fragment', pos: [74, 40, 14], yaw: 200 },
    );
  },
  *solution(b) {
    yield* b.wait(1); yield* b.walk([10.5, 18, 8.8]); yield* b.grab('c1'); yield* b.walk([15.5, 18, 14]);
    yield* b.shoot('b', [8, 26.5, 14]); yield* b.shoot('a', [19.8, 18, 8]);
    yield* b.walk([19.8, 18, 10.4]); yield* b.look([19.8, 18.4, 8]); yield* b.wait(0.3); yield* b.drop(); yield* b.until(() => b.on('q'), 'the cube on the far plate'); yield* b.look([14, 27.5, 14]); yield* b.wait(1.2);
    yield* b.walk([17, 18, 13]); yield* pad(b, [22, 18, 13]);
    yield* leap(b, [12.8, 32, 8], 270); yield* b.land();
    yield* b.until(() => b.p.vel.length() < 1, 'the end of the skid'); yield* b.walk([63, 25, 36]); yield* b.walk([63, 22.5, 36]); yield* b.walk([66, 22.5, 36]);
  },
};
/** walk onto a pad and wait for the landing */
function* pad(b: Bot, p: Vec3) { const w = b.walk(p, { timeout: 8 }); while (b.p.vel.y < 5) { if (w.next().done) break; yield; } b.stop(); yield* b.until(() => b.p.vel.y > 5, 'the pad'); yield* b.land(); }
/** step off a ledge at just the speed that drops you into rift a */
function* leap(b: Bot, edge: Vec3, yaw: number) {
  yield* b.walk(edge, { tol: 0.06 }); yield* b.face(yaw, 0);
  const a = b.world.rifts.a.pos, d = Math.hypot(a.x - b.p.pos.x, a.z - b.p.pos.z), t = Math.sqrt((b.feet.y - a.y) / 8);
  b.input.forward = Math.min(1, d / t / 5.5); for (let i = 0; i < 200 && (b.p.onGround || i < 3); i++) yield; b.stop(); yield* b.pass();
}
export default def;
