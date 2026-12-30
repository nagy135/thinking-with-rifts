import type { LevelDef } from '../types';
import type { LevelBuilder } from '../builder';
import { ACT3 } from '../themes';
import { greatWindow, liftFrame } from '../frames';

const THEME = { ...ACT3, exposure: 1.1 };
/** ceiling height of the barrel vault above row z (axis along x, springs at 20, crown 30) */
const vault = (z: number) => 20 + Math.round(10 * Math.sqrt(Math.max(0, 1 - ((z + 0.5 - 27) / 23) ** 2)));
const archTop = (z: number, z0: number, z1: number, spring: number) => { const c = (z0 + z1) / 2, r = (z1 - z0) / 2; return spring + Math.round(r * 0.92 * Math.sqrt(1 - ((z + 0.5 - c) / r) ** 2)); };
/** transverse arch: rock between two piers, open below a stepped half circle */
function arch(b: LevelBuilder, x0: number, x1: number, z0: number, z1: number, spring: number) {
  for (let z = z0; z < z1; z++) { const y = archTop(z, z0, z1, spring); if (y < vault(z)) b.fill([x0, y, z], [x1, vault(z), z + 1], 'concrete'); }
}

/** a smooth iron lining under the arch */
function lining(b: LevelBuilder, x0: number, x1: number, z0: number, z1: number, spring: number, n = 26) {
  const f = (v: number) => Math.round(v * 100) / 100, c = (z0 + z1) / 2, r = (z1 - z0) / 2 - 0.35, h = r * 0.92 - 0.35, at = (i: number) => { const a = Math.PI * i / n; return [spring + h * Math.sin(a), c - r * Math.cos(a)]; };
  for (let i = 0; i < n; i++) { const [y, z] = at(i), [v, w] = at(i + 1), L = Math.hypot(v - y, w - z), tilt = Math.asin((w - z) / L) * 180 / Math.PI, near = i < n / 2; b.panel([(x0 + x1) / 2, f((y + v) / 2), f((z + w) / 2)], near ? 0 : 180, f(-tilt), x1 - x0, f(L + 0.05), 'graphite', 0.9); }
}

const def: LevelDef = {
  id: 'l11', index: 11, title: 'The Pilot Light', tagline: 'The starting current must be returned in full.',
  theme: THEME, size: [60, 38, 54], spawn: { pos: [49.5, 8, 34], yaw: 71 }, par: { time: 90, rifts: 3 },
  hints: [
    'The pilot light burns for seven seconds. Who pays for the light in the ring after that?',
    'The dark wall takes a rift in three white places. The ring does not mind which way light goes through it: start it from one side, and let the generator pay from the other.',
    'Lens on the round plate, facing the dark wall. One rift on the small high plate, one on the low plate behind the ring, then press the pedestal. When the pilot dies the generator carries on. Now move only the high rift, to the long white rail, straight across from the socket that hangs in the arch.',
  ],
  build(b) {
    b.defaults = { floor: 'concrete', ceil: 'concrete', walls: 'concrete' };
    // hall: a barrel vault, dark throughout, so that the only white is where a rift belongs
    b.carve([4, 2, 4], [56, 20, 50]);
    for (let z = 4; z < 50; z++) if (vault(z) > 20) b.carve([4, 20, z], [56, vault(z), z + 1]);
    // skylights along the crown. The east one stands right over the cradle (and keeps rifts off the ceiling there).
    for (const [x0, x1] of [[10, 16], [32, 38], [45, 55]] as const) b.carve([x0, 29, 24], [x1, 34, 31], { walls: 'concrete', ceil: x0 === 45 ? 'void' : 'glow' });
    // decks
    b.fill([36, 2, 18], [52, 8, 42], 'concrete').fill([4, 2, 30], [20, 8, 46], 'concrete');
    b.stairs([37, 2, 10.8], 4, 6, '+z', 'concrete');
    // the great arch over the canal, with the socket hanging in it
    b.fill([27, 2, 16], [30, 30, 20], 'concrete').fill([27, 2, 48], [30, 30, 50], 'concrete'); arch(b, 27, 30, 20, 48, 15); lining(b, 26.9, 30.1, 20, 48, 15);
    b.fill([22, 11, 37], [24, 17, 43], 'graphite').fill([22, 17, 39], [24, 30, 41], 'graphite');
    // lancet windows and buttresses
    for (const x of [7, 14, 21, 34, 41, 50]) b.carve([x, 14, 50], [x + 2, 21, 52], { '-z': 'glow' });
    for (const x of [7, 14, 21, 34, 41, 51]) b.carve([x, 14, 2], [x + 2, 21, 4], { '+z': 'glow' });
    for (const x of [10, 17, 37, 45]) b.fill([x, 2, 48], [x + 2, 18, 50], 'concrete');
    for (const x of [10, 17, 24, 53]) b.fill([x, 2, 4], [x + 2, 18, 6], 'concrete');
    // the generator: a wheel 21 m across in the canal, right beside the deck. It hangs on a bearing at the arch and turns in an iron trough
    b.box([27.2, 6.7, 19.9], [30.1, 9.3, 23.4], 'graphite').box([27.1, 9.3, 19.9], [30.2, 9.5, 23.5], 'brass').box([27.1, 6.5, 19.9], [30.2, 6.7, 23.5], 'brass');
    b.fill([31, 2, 13], [33, 4, 31], 'graphite').box([30.9, 3.9, 12.9], [33.1, 4.1, 31.1], 'brass');
    // the whole far end is one window: behind the wheel, behind the lift
    greatWindow(b, '+x', 4, 15, 48, 3, 18, 26);
    liftFrame(b, 7.6, 8, 34);
    // light under the water line
    for (const [x0, x1] of [[5, 10], [12, 17], [19, 27], [30, 37], [39, 45], [47, 55]]) b.carve([x0, 2, 50], [x1, 3, 51], { '-z': 'glow' });
    for (const [x0, x1] of [[5, 10], [12, 17], [19, 24], [27, 36], [42, 51]]) b.carve([x0, 2, 3], [x1, 3, 4], { '+z': 'glow' });
    // the switchboard: a black wall with three white places
    b.paint('-x', [55, 2, 4], [56, 20, 50], 'graphite');
    // fitted plates: a rift fills them exactly, so the heights always agree. The output is a rail, free to slide sideways.
    b.box([55.9, 12.25, 11.25], [56, 14.75, 12.75], 'plaster').box([55.9, 7.25, 27.25], [56, 9.75, 28.75], 'plaster').box([55.9, 12.25, 35.5], [56, 14.75, 44.5], 'plaster');
    b.box([55.92, 12.05, 35.3], [56, 12.25, 44.7], 'brass').box([55.92, 14.75, 35.3], [56, 14.95, 44.7], 'brass');
    b.add(
      { type: 'dropper', id: 'stock', pos: [40, 14, 24], dir: '-y', kind: 'lens', cube: 'optic' },
      { type: 'pedestal', id: 'crank', pos: [43, 8, 38], dir: '+y', hold: 7 },
      { type: 'laser', id: 'pilot', pos: [4, 13.5, 12], dir: '+x', when: 'crank' },
      { type: 'button', id: 'socket', pos: [48, 8, 28], dir: '+y', accepts: 'cube' },
      { type: 'relay', id: 'ring', pos: [51.4, 8.45, 28] },
      { type: 'laser', id: 'main', pos: [48, 8.5, 4], dir: '+z', when: 'ring & socket' },
      { type: 'receiver', id: 'load', pos: [24, 13.4, 40], dir: '+x' },
      { type: 'bridge', id: 'dividend', pos: [56, 8.12, 34], dir: '-x', side: 'z', when: 'ring & socket & load & held' },
      { type: 'exit', id: 'exit', pos: [8, 8, 34], dir: '+x', when: 'ring & socket & load & held' },
      // out of sight in the rock: arrives when the generator has run for a second without the pilot. The ring stays lit for a moment after its light is gone, so "no pilot" alone would be true too early
      { type: 'mover', id: 'held', size: [0.2, 0.2, 0.2], from: [1, 0.5, 1], to: [1.5, 0.5, 1], speed: 0.5, mat: 'graphite', when: 'main & !crank' },
    );
    b.box([39.6, 14, 23.6], [40.4, 30, 24.4], 'brass');
    // brass nosings on the edges you can fall from
    b.box([35.95, 7.85, 18], [36, 8, 42], 'brass').box([20, 7.85, 30], [20.05, 8, 46], 'brass').box([52, 7.85, 18], [52.05, 8, 42], 'brass');
    // lines of light under the edges, and framed fields on the long wall you see first
    b.box([20, 7.2, 30.3], [20.04, 7.28, 45.7], 'glow').box([35.96, 7.2, 18.3], [36, 7.28, 41.7], 'glow');
    for (const x of [26, 33, 40]) b.box([x, 9, 4], [x + 5.5, 13.2, 4.08], 'graphite').box([x, 13.2, 4], [x + 5.5, 13.3, 4.14], 'brass').box([x - 0.1, 8.9, 4], [x, 13.3, 4.14], 'brass').box([x + 5.5, 8.9, 4], [x + 5.6, 13.3, 4.14], 'brass').box([x, 8.9, 4], [x + 5.5, 8.98, 4.14], 'glow').box([x + 2.71, 9.6, 4], [x + 2.79, 12.6, 4.12], 'glow');
    // the conductor: from the ring, over the deck and the water, back to the generator. And a ruler from cradle to ring.
    b.box([51.3, 7.7, 4], [51.5, 7.9, 18], 'brass').box([51.3, 8, 18], [51.5, 8.03, 27.6], 'brass').box([47.9, 7.7, 4], [51.3, 7.9, 4.2], 'brass').box([47.9, 7.9, 4], [48.1, 8.15, 4.2], 'brass').box([47.9, 3.4, 4], [48.1, 7.7, 4.2], 'brass').box([31.9, 3.4, 4], [47.9, 3.6, 4.2], 'brass').box([31.9, 2, 4], [32.1, 3.4, 4.2], 'brass').box([31.9, 2, 4.2], [32.1, 2.1, 13], 'brass').box([49, 8, 27.96], [51.1, 8.03, 28.04], 'brass');
    // index marks: centre ticks of the pilot's opening and the low mouth
    for (const [y0, y1, z0, z1] of [[14.85, 15.6, 11.96, 12.04], [11.4, 12.15, 11.96, 12.04], [13.46, 13.54, 10.4, 11.15], [13.46, 13.54, 12.85, 13.6], [9.85, 10.6, 27.96, 28.04], [6.4, 7.15, 27.96, 28.04], [8.46, 8.54, 26.4, 27.15], [8.46, 8.54, 28.85, 29.6]]) b.box([55.94, y0, z0], [56, y1, z1], 'brass');
    // two small diamonds on the long rail, straight across from the hanging socket
    for (const y of [15.25, 11.75]) b.panel([55.96, y, 40], 0, 45, 0.08, 0.3, 'brass', 0.3);
    b.box([9.12, 11.22, 32.92], [9.2, 11.78, 33.48], 'graphite').panel([9.23, 11.5, 33.2], 0, 45, 0.03, 0.56, 'brass', 0.03).panel([55.97, 8.58, 34.9], 0, 45, 0.03, 0.7, 'glow', 0.025);
    b.light({ kind: 'spot', pos: [49.5, 29, 28], dir: [0, -1, 0], angle: 22, color: '#fff1d2', intensity: 260, radius: 0.5 }).light({ kind: 'spot', pos: [14, 28, 30], dir: [-0.3, -1, 0.2], angle: 26, color: '#fff1d2', intensity: 260, radius: 0.5 })
      .light({ kind: 'spot', pos: [38, 20, 28], dir: [1, -0.5, 0], angle: 40, color: '#fff4e0', intensity: 160, radius: 0.5 });
    b.add(
      { type: 'sign', id: 'num', pos: [30, 20.4, 18], dir: '+x', icon: 'number', size: 3 },
      { type: 'sign', id: 's_load', pos: [24, 15.7, 40], dir: '+x', icon: 'receiver', size: 1.3 },
      { type: 'sign', id: 's_ring', pos: [56, 12, 28], dir: '-x', icon: 'relay', size: 1.4 },
      { type: 'sign', id: 's_time', pos: [46, 11, 48], dir: '-z', icon: 'timer', size: 1.4 },
      // beside the marks of lift and walkway: the clock, struck out. The pilot has to be off
      { type: 'sign', id: 's_off', pos: [9.2, 11.5, 33.2], dir: '+x', icon: 'timer', size: 0.54 }, { type: 'sign', id: 's_off2', pos: [56, 8.58, 34.9], dir: '-x', icon: 'timer', size: 0.68 },
      { type: 'trigger', id: 't_mid', when: 'held', say: 'l11_mid' },
      { type: 'trigger', id: 't_mid2', when: 'load & held', say: 'l11_mid2' },
      { type: 'prop', id: 'wheel', model: 'loom_wheel', pos: [30, 8, 22], dir: '+x', scale: 4.3 },
    );
    let n = 0; const prop = (model: string, pos: [number, number, number], yaw = 0, dir?: '+x' | '-x' | '+z' | '-z' | '-y', scale = 1) => b.add({ type: 'prop', id: `d${n++}`, model, pos, yaw, scale, ...(dir ? { dir } : {}) });
    for (const z of [21, 24, 29, 38, 43, 46]) prop('vines', [28.5, archTop(z, 20, 48, 15) - 0.6, z + 0.5], z * 40, '-y');
    for (const [x, z] of [[6, 43], [16.5, 44.5], [5.5, 31.5]]) prop('bush', [x, 8, z], x * 50);
    for (const [x, y, z] of [[18.6, 8, 31], [10, 8, 44.8], [37, 8, 41], [50.8, 8, 41], [37, 8, 19.2], [31.5, 2, 17], [32, 2, 47], [23, 2, 21], [34, 2, 14]]) prop('fern', [x, y, z], x * 70);
    for (const [x, z] of [[24, 27], [33, 45], [22, 12]]) prop('rubble', [x, 2, z], x * 30);
    prop('roots', [52, 7.6, 34], 0, '+x'); prop('roots', [36, 7.6, 39], 0, '-x'); prop('roots', [20, 7.6, 41], 0, '+x');
  },
  *solution(b) {
    yield* b.land(); yield* b.until(() => b.ent('optic').alive && b.ent('optic').pos.y < 8.5, 'the lens'); yield* b.wait(0.4);
    yield* b.walk([41.5, 8, 26]); yield* b.grab('optic'); yield* b.walk([42.6, 8, 28]); yield* b.walk([46.45, 8, 28]);
    yield* b.face(270, -28); yield* b.wait(0.5); yield* b.drop(); yield* b.until(() => b.on('socket'), 'the cradle');
    yield* b.walk([43, 8, 36.4]);
    yield* b.shoot('a', [56, 13.5, 12], 0.25); yield* b.shoot('b', [56, 8.5, 28], 0.25);
    yield* b.use('crank'); yield* b.look([50, 9, 28]); yield* b.until(() => b.on('ring') && b.on('main'), 'the generator');
    yield* b.until(() => !b.on('crank'), 'the pilot to die'); yield* b.wait(1); if (!b.on('main')) b.fail('the generator died');
    yield* b.shoot('a', [56, 13.5, 40], 0.6); yield* b.until(() => b.on('load'), 'the load'); yield* b.wait(1.2);
    yield* b.walk([40.2, 8, 34]); yield* b.walk([30, 8, 34]); yield* b.exit();
  },
};
export default def;
