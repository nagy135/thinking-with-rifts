// Movement, fling, cube, laser, bridge, funnel and gravity checks used by scripts/test-sim.ts
import type { LevelDef, ThemeDef } from '../../level/types';
const theme: ThemeDef = { act: 1, look: 'bureau', fog: { color: '#cfd8dc', density: 0.01 }, sky: { top: '#fff', bottom: '#fff', intensity: 1 }, glow: { color: '#fff', intensity: 3 } };
const base = { index: 0, tagline: '', theme, hints: [], par: { time: 60, rifts: 4 } };
export const TESTS: LevelDef[] = [
  { ...base, id: 't_walls', title: 'wall to wall, step, jump, exit', size: [30, 14, 30], spawn: { pos: [5, 2, 25], yaw: 0 },
    build(b) { b.carve([2, 2, 2], [28, 10, 28], { walls: 'ceramic', floor: 'ceramic', ceil: 'ceramic' }); b.fill([2, 2, 14], [28, 6, 16]); b.fill([20, 2, 24], [22, 3, 26]); b.stairs([24, 2, 20], 2, 2, '-z'); b.add({ type: 'exit', id: 'exit', pos: [15, 2, 4], dir: '+z' }); },
    *solution(b) { yield* b.walk([18, 2, 25]); yield* b.jumpTo([21, 3, 25], 0.6); if (b.feet.y < 2.9) b.fail('no step'); yield* b.walk([5, 2, 26]); yield* b.shoot('a', [2, 4, 25]); yield* b.shoot('b', [15, 9.8, 2], 2); yield* b.walk([4, 2, 25]); yield* b.enter('a'); yield* b.land(); yield* b.exit(); } },
  { ...base, id: 't_fling', title: 'floor to wall fling', size: [60, 40, 20], spawn: { pos: [6, 22, 10], yaw: 270 },
    build(b) { b.carve([2, 2, 2], [58, 38, 18], { walls: 'ceramic', floor: 'ceramic' }); b.fill([2, 2, 2], [9, 22, 18]); b.fill([40, 2, 2], [58, 8, 18]); b.add({ type: 'exit', id: 'exit', pos: [50, 8, 4], dir: '+z' }); },
    // drop 20 m: v = 25; exit from the low wall at x=2? use the block face x=9, aim across
    *solution(b) { yield* b.walk([9.1, 22, 10]); yield* b.shoot('a', [17.6, 2, 10]); yield* b.shoot('b', [2, 34, 10]); yield* b.face(270); yield* b.push(0, 0.35); yield* b.pass(); yield* b.land(); if (b.feet.x < 40) b.fail('fling too short'); yield* b.walk([50, 8, 10]); yield* b.exit(); } },
  { ...base, id: 't_cube', title: 'cube through rift onto button, door, laser lens receiver', size: [40, 14, 30], spawn: { pos: [5, 2, 15], yaw: 270 },
    build(b) { b.carve([2, 2, 2], [20, 10, 28], { walls: 'ceramic', floor: 'ceramic' }); b.carve([22, 2, 2], [38, 10, 28], { walls: 'ceramic', floor: 'ceramic' }); b.carve([20, 2, 14], [22, 5, 16]);
      b.add({ type: 'cube', id: 'c1', kind: 'weighted', pos: [8, 2.4, 15] }, { type: 'button', id: 'b1', pos: [15, 2, 22], dir: '+y' }, { type: 'door', id: 'd1', box: { min: [20.8, 2, 14], max: [21.2, 5, 16] }, through: 'x', when: 'b1' },
        { type: 'cube', id: 'l1', kind: 'lens', pos: [26, 2.4, 20] }, { type: 'laser', id: 'z1', pos: [22, 2.5, 8.5], dir: '+x' }, { type: 'receiver', id: 'r1', pos: [30.5, 2.4, 2], dir: '+z' }, { type: 'exit', id: 'exit', pos: [35, 2, 25], dir: '-x', when: 'r1' }); },
    *solution(b) {
      yield* b.shoot('a', [10, 3.2, 2]); yield* b.shoot('b', [15, 3.2, 28]);
      yield* b.walk([6.5, 2, 15]); yield* b.grab('c1'); yield* b.enter('a'); if (!b.p.holding) b.fail('lost the cube'); yield* b.walk([15, 2, 24]); yield* b.look([15, 2.6, 22]); yield* b.drop(); yield* b.wait(0.8); if (!b.on('b1')) b.fail('button ' + b.ent('c1').pos.toArray());
      yield* b.walk([17, 2, 24]); yield* b.walk([18, 2, 15]); yield* b.walk([24.5, 2, 15]); yield* b.walk([26, 2, 18.6]); yield* b.grab('l1'); yield* b.walk([30.5, 2, 12]); yield* b.walk([30.5, 2, 10.0], { strafe: true }); yield* b.look([30.5, 3.4, 2]); yield* b.wait(0.5); yield* b.drop(); yield* b.wait(1); if (!b.on('r1')) b.fail('receiver dark; lens ' + b.ent('l1').pos.toArray().map((x) => x.toFixed(2)) + ' lit ' + b.on('l1') + ' beams ' + JSON.stringify(b.ent('l1').beams.map((s) => [s.to.toArray(), s.end]))); 
      yield* b.walk([30.5, 2, 14]); yield* b.walk([31, 2, 25]); yield* b.exit(); } },
  { ...base, id: 't_bridge', title: 'bridge and funnel through rifts, pad', size: [50, 24, 30], spawn: { pos: [5, 12, 15], yaw: 270 },
    build(b) { b.carve([2, 2, 2], [48, 22, 28], { walls: 'ceramic' }); b.fill([2, 2, 2], [8, 12, 28]); b.fill([40, 2, 2], [48, 12, 28]);
      b.add({ type: 'bridge', id: 'br', pos: [24, 16, 2], dir: '+z', side: 'x' }, { type: 'funnel', id: 'fu', pos: [20, 2, 5], dir: '+y' }, { type: 'pad', id: 'pad', pos: [46, 12, 20], dir: '+y', target: [44, 12, 8], apex: 3 }, { type: 'hazard', id: 'acid', box: { min: [8, 1, 2], max: [40, 3, 28] }, kind: 'acid' }, { type: 'exit', id: 'exit', pos: [44, 12, 5], dir: '+z' }); },
    *solution(b) { yield* b.walk([7, 12, 15]); yield* b.shoot('a', [24, 16.7, 28]); yield* b.shoot('b', [48, 12.2, 15], 3); yield* b.wait(1.5); void b; yield* b.shoot('b', [2, 13.2, 20], 2); yield* b.wait(1); yield* b.walk([5, 12, 20]); yield* b.walk([41, 12, 20], { timeout: 20 }); if (b.feet.y < 11.9) b.fail('fell'); yield* b.walk([46, 12, 20]); yield* b.wait(0.2); yield* b.land(); yield* b.exit(); } },
  { ...base, id: 't_grav', title: 'gravity through floor and ceiling rifts', size: [30, 30, 30], riftGravity: true, spawn: { pos: [15, 2, 20], yaw: 0 },
    build(b) { b.carve([2, 2, 2], [28, 28, 28], { walls: 'ceramic', floor: 'ceramic', ceil: 'ceramic' }); b.add({ type: 'cube', id: 'c', kind: 'weighted', pos: [15, 2.4, 14] }, { type: 'button', id: 'bw', pos: [15, 15, 28], dir: '-z' }, { type: 'exit', id: 'exit', pos: [22, 2, 4], dir: '+z', when: 'bw' }); },
    *solution(b) {
      const d = () => b.p.down.toArray().map(Math.round).join();
      yield* b.shoot('a', [15, 3.2, 2]); yield* b.look([15, 28, 12]); yield* b.shoot('b', [15, 28, 12], 2); yield* b.walk([15, 2, 15.8]); yield* b.grab('c'); yield* b.enter('a'); yield* b.land(); b.log.push('down ' + d()); if (d() === '0,-1,0') b.fail('gravity did not turn');
      yield* b.walk([15, 13, 26]); yield* b.look([15, 15, 27.8]); yield* b.drop(); yield* b.wait(1); const c = b.ent('c'); if (!b.on('bw')) b.fail('wall button; cube ' + c.pos.toArray().map((x) => x.toFixed(2)) + ' down ' + c.down.toArray());
      yield* b.walk([13, 10, 28]); yield* b.shoot('a', [13, 16, 2], 2); yield* b.walk([13, 25, 28]); yield* b.shoot('b', [13, 28, 26.6]); yield* b.enter('b', { timeout: 15 }); yield* b.land(); if (d() !== '0,-1,0') b.fail('not upright ' + d()); yield* b.exit(); } },
  { ...base, id: 't_carry', title: 'carry a cube diagonally through a rift, turn at once, step back', size: [30, 14, 30], spawn: { pos: [15, 2, 15], yaw: 0 },
    build(b) { b.carve([2, 2, 2], [28, 10, 28], { walls: 'ceramic' }); b.add({ type: 'cube', id: 'c', kind: 'weighted', pos: [15, 2.4, 12] }, { type: 'exit', id: 'exit', pos: [5, 2, 25], dir: '-z' }); },
    *solution(b) {
      yield* b.shoot('a', [15, 3.2, 2]); yield* b.shoot('b', [2, 3.2, 15]); yield* b.walk([15, 2, 13.5]); yield* b.grab('c');
      const has = (w: string) => { const c = b.ent('c'), W = b.world; if (b.p.holding !== 'c' || Math.min(c.pos.distanceTo(b.p.pos), W.mapPoint('a', c.pos).distanceTo(b.p.pos), W.mapPoint('b', c.pos).distanceTo(b.p.pos)) > 2.6) b.fail(w + ': cube left behind at ' + c.pos.toArray().map((x) => x.toFixed(1))); };
      yield* b.walk([19.5, 2, 6]); yield* b.enter('a', { approach: false }); yield* b.push(0, 0.1); yield* b.face(b.p.yaw * 57.2958 + 120); yield* b.wait(0.5); has('sharp turn');
      yield* b.walk([5, 2, 19]); yield* b.enter('b', { approach: false }); yield* b.wait(0.6); has('back'); yield* b.enter('a'); yield* b.push(0, 0.3); yield* b.push(180, 0.12); yield* b.wait(0.5); has('hesitation');
      yield* b.walk([5, 2, 20]); has('walked on'); yield* b.drop(); yield* b.exit(); } },
];
