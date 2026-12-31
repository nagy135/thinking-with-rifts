// The rules of playing together, one scene each, over a good and a bad line. npx tsx scripts/test-pair.ts [scene ...] [--trace]
import { Vector3 } from 'three';
import { ACT1 } from '../src/level/themes';
import { coopLevel, type CoopDef, type Echo } from '../src/level/types';
import type { Bot } from '../src/sim/bot';
import { Pair, runPair } from '../src/sim/pair';
import { overlap } from '../src/sim/rift';
import type { SimEvent } from '../src/sim/state';
import { World } from '../src/sim/world';

type G = Generator<void, void, void>; type Two = [(b: Bot) => G, (b: Bot) => G];
/** two rooms, 4..16 and 20..32 along x, with a glass wall between; pale walls at both ends */
const room = (id: string, extra: (b: Parameters<CoopDef['build']>[0]) => void, solutions: Two, o: Partial<CoopDef['coop']> & Partial<CoopDef> = {}) => coopLevel({
  id, index: 1, title: id, tagline: '', theme: ACT1, size: [36, 20, 24], hints: ['', '', ''], par: { time: 1, rifts: 1 }, riftGravity: o.riftGravity,
  coop: { spawns: o.spawns ?? [{ pos: [8, 2, 12], yaw: 0 }, { pos: [28, 2, 12], yaw: 0 }], guns: o.guns ?? ['a', 'b'], solutions, echoes: o.echoes },
  build(b) { b.carve([4, 2, 4], [16, 12, 20]).carve([20, 2, 4], [32, 12, 20]).paint('+z', [4, 2, 4], [16, 10, 5], 'ceramic').paint('+z', [20, 2, 4], [32, 10, 5], 'ceramic').paint('-z', [20, 2, 19], [32, 10, 20], 'ceramic').paint('+y', [4, 2, 4], [16, 3, 10], 'ceramic'); extra(b); if (!b.entities.some((e) => e.type === 'exit')) b.add({ type: 'exit', id: 'exit', pos: [28, 2, 17], dir: '-z' }); },
});
const ok = (b: Bot, x: boolean, what: string) => { if (!x) b.fail(what); }, near = (a: Vector3, p: number[], r: number) => a.distanceTo(new Vector3(...p)) < r;
/** both worlds of the running scene, the first one's clock (the second one starts late), and how many of their shots fizzled */
let both: World[] = [], now = 0, fizz = [0, 0];
/** what was pointed at, as each of the two worlds tells it */
let marks: Extract<SimEvent, { t: 'mark' }>[][] = [[], []];
const at = (t: number) => () => now >= t;
/** the two worlds show the same rifts, and no two on one spot */
const agree = (b: Bot, what: string) => {
  const [p, q] = both.map((w) => w.rifts); for (const id of ['a', 'b'] as const) ok(b, p[id].open === q[id].open && (!p[id].open || p[id].pos.distanceTo(q[id].pos) < 0.002 && p[id].up.dot(q[id].up) > 0.99), `${what}: the same ${id} in both worlds, not ${[p, q].map((r) => r[id].open ? r[id].pos.toArray().map((x) => x.toFixed(2)) : 'closed').join(' and ')}`);
  ok(b, !(p.a.open && p.b.open && overlap(p.a, p.b)), `${what}: two rifts on one spot`);
};
const heading = (w: World, id: string) => { const f = new Vector3(0, 0, -1).applyQuaternion(w.ent(id).quat); return Math.atan2(-f.x, -f.z) * 180 / Math.PI; }, turn = (a: number, b: number) => Math.abs(((a - b) % 360 + 540) % 360 - 180);
/** both shoot at the same moment. The second player fires again, elsewhere, before a slow line brings the news */
const duel = (x: number[], again?: number[]) => function* (b: Bot): G {
  const s = b.world.slot; let t = 3;
  for (const [i, off] of x.entries()) {
    yield* b.look([off, 3.2, 4]); yield* b.until(at(t), 'the moment'); const was = [...fizz]; yield* b.snapShot('a'); if (again) { yield* b.look([again[i], 3.2, 4]); yield* b.snapShot('a'); }
    yield* b.until(at(t + 1.5), 'the news'); agree(b, `round ${i}`); if (s === 0) ok(b, b.riftOpen('a'), `round ${i}: mint stays`); else if (!again) ok(b, !b.riftOpen('b') && fizz[1] === was[1] + 1 && fizz[0] === was[0], `round ${i}: coral fizzles, for its own player only (${fizz})`); else ok(b, b.riftOpen('b'), `round ${i}: coral stands`);
    t += 2.5;
  }
  yield* b.exit();
};
const pair = { spawns: [{ pos: [24, 2, 12], yaw: 0 }, { pos: [28, 2, 12], yaw: 0 }] } as Partial<CoopDef['coop']>;
/** shots without rhyme or reason, both at a wall with room for four rifts */
const wild = (seed: number) => function* (b: Bot): G {
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, s = b.world.slot;
  for (let round = 1; round <= 5; round++) { while (now < round * 5) { yield* b.look([23.5 + rnd() * 5, 3.2 + rnd() * 2, 4]); yield* b.snapShot('a'); if (rnd() < 0.15) { b.input.closeRifts = true; yield; b.input.closeRifts = false; } if (rnd() < 0.1) b.world.coop!.resync(); yield* b.wait(rnd() * 0.3); } yield* b.wait(1.5); if (s === 0) agree(b, `after ${round * 5} s`); yield* b.until(at(round * 5 + 2), 'the next round'); }
  yield* b.exit();
};
const scenes: CoopDef[] = [
  room('door', () => {}, [
    function* (b) { yield* b.shoot('a', [10, 3.2, 4]); ok(b, b.riftOpen('a') && !b.riftOpen('b', [10, 3, 4]), 'own colour'); yield* b.until(() => b.riftOpen('b'), 'coral'); yield* b.enter('a'); ok(b, b.feet.x > 20, 'came out on the other side'); yield* b.exit(); },
    function* (b) { yield* b.until(() => b.riftOpen('a'), 'mint'); yield* b.shoot('a', [26, 3.2, 4]); ok(b, b.riftOpen('b', [26, 3.2, 4]), 'either button fires the own colour'); yield* b.until(() => b.mateAt([26, 2, 6], 4), 'the other one'); yield* b.exit(); }]),
  room('plate', (b) => b.add({ type: 'button', id: 'p0', pos: [8, 2, 16], dir: '+y' }, { type: 'button', id: 'p1', pos: [24, 2, 16], dir: '+y' }, { type: 'latch', id: 'l0', set: 'p1 & p0' }, { type: 'exit', id: 'exit', pos: [28, 2, 17], dir: '-z', when: 'l0' }), [
    function* (b) { yield* b.walk([8, 2, 16]); ok(b, b.on('p0'), 'own plate at once'); yield* b.until(() => b.on('p1'), 'their plate'); yield* b.until(() => b.on('l0'), 'latch'); yield* b.shoot('a', [10, 3.2, 4]); yield* b.until(() => b.riftOpen('b'), 'coral'); yield* b.enter('a'); yield* b.exit(); },
    function* (b) { yield* b.walk([24, 2, 16]); ok(b, b.on('p1'), 'own plate at once'); yield* b.until(() => b.on('p0'), 'their plate'); yield* b.until(() => b.on('l0'), 'latch'); yield* b.walk([26, 2, 12]); yield* b.until(() => !b.on('p1'), 'plate let go'); yield* b.shoot('b', [26, 3.2, 4]); yield* b.exit(); }]),
  room('cube', (b) => b.add({ type: 'cube', id: 'c', kind: 'weighted', pos: [11, 2.4, 12] }, { type: 'button', id: 'p', pos: [24, 2, 16], dir: '+y', accepts: 'cube' }, { type: 'exit', id: 'exit', pos: [28, 2, 17], dir: '-z', when: 'p' }), [
    function* (b) { yield* b.shoot('a', [10, 3.2, 4]); yield* b.until(() => b.riftOpen('b'), 'coral'); yield* b.walk([10, 2, 12.5]); yield* b.grab('c'); yield* b.walk([10, 2, 7]); yield* b.enter('a'); yield* b.walk([26, 2, 8]); yield* b.drop(); yield* b.until(() => b.mate.holding === 'c', 'they take it'); ok(b, b.ent('c').held, 'held'); yield* b.wait(0.5); ok(b, b.ent('c').pos.distanceTo(b.mate.pos) < 2.6, 'it moves with them'); yield* b.until(() => b.on('p'), 'plate'); yield* b.exit(); },
    function* (b) { yield* b.shoot('b', [26, 3.2, 4]); yield* b.until(() => b.mate.holding === 'c', 'they hold it'); b.input.use = true; yield; b.input.use = false; ok(b, !b.p.holding, 'nothing taken from a hand'); yield* b.until(() => !b.ent('c').held && b.ent('c').pos.x > 20, 'the cube here'); yield* b.wait(0.6); yield* b.walk([26, 2, 9.4]); yield* b.grab('c'); yield* b.walk([24, 2, 14.4]); yield* b.look([24, 2, 16]); yield* b.drop(); yield* b.until(() => b.on('p'), 'plate'); yield* b.exit(); }]),
  room('push', (b) => b.add({ type: 'cube', id: 'c', kind: 'weighted', pos: [24, 2.4, 12] }), [
    function* (b) { yield* b.shoot('a', [10, 3.2, 4]); yield* b.until(() => b.riftOpen('b'), 'coral'); yield* b.until(() => b.ent('c').pos.z < 9.5, 'pushed by the other one'); yield* b.enter('a'); yield* b.exit(); },
    function* (b) { yield* b.walk([24, 2, 14]); yield* b.face(0); yield* b.push(0, 1.6); yield* b.shoot('b', [28, 3.2, 4]); yield* b.exit(); }]),
  room('dropper', (b) => b.add({ type: 'pedestal', id: 'ped', pos: [24, 2, 8], dir: '+y', hold: 2 }, { type: 'dropper', id: 'd', pos: [10, 12, 12], dir: '-y', kind: 'weighted', cube: 'c', when: 'ped' }, { type: 'hazard', id: 'pit', box: { min: [4, 2, 16], max: [8, 2.4, 20] }, kind: 'acid' }), [
    function* (b) { yield* b.until(() => b.ent('c').alive && b.ent('c').pos.y < 2.6, 'a cube falls'); yield* b.walk([10, 2, 10]); yield* b.grab('c'); yield* b.walk([6.6, 2, 13.8]); yield* b.look([6, 2, 18]); yield* b.push(0, 0.2); yield* b.drop(); b.input.forward = 1; yield* b.until(() => b.p.dead || !b.ent('c').alive, 'one of us in the acid', 6); b.stop(); yield* b.until(() => !b.p.dead && b.p.onGround, 'alive'); yield* b.until(() => b.ent('c').alive && b.ent('c').pos.y < 2.6, 'a new cube'); yield* b.shoot('a', [10, 3.2, 4]); yield* b.until(() => b.riftOpen('b'), 'coral'); yield* b.enter('a'); yield* b.exit(); },
    function* (b) { yield* b.walk([24, 2, 9.4]); yield* b.use('ped'); ok(b, b.on('ped'), 'pressed at once'); yield* b.until(() => !b.on('ped'), 'runs out'); yield* b.until(() => b.ent('c').alive, 'their cube'); yield* b.until(() => b.mate.holding === 'c' || !b.ent('c').alive, 'carried', 20); yield* b.wait(6); if (!b.ent('c').alive) yield* b.use('ped'); yield* b.shoot('b', [28, 3.2, 4]); yield* b.exit(); }]),
  room('lift', (b) => b.add({ type: 'mover', id: 'm', size: [3, 0.5, 3], from: [6, 2, 6], to: [6, 8, 6], speed: 2, mat: 'brass', when: 'ped' }, { type: 'pedestal', id: 'ped', pos: [24, 2, 8], dir: '+y' }, { type: 'latch', id: 'up', set: 'm' }, { type: 'exit', id: 'exit', pos: [28, 2, 17], dir: '-z', when: 'up' }), [
    function* (b) { yield* b.walk([7.5, 2, 7.5], { jump: true }); yield* b.until(() => b.feet.y > 8, 'up'); ok(b, b.p.onGround, 'stands on it'); yield* b.until(() => b.on('up'), 'latch'); yield* b.walk([10.5, 2, 8]); yield* b.land(); yield* b.shoot('a', [11, 3.2, 4]); yield* b.until(() => b.riftOpen('b'), 'coral'); yield* b.enter('a'); yield* b.exit(); },
    function* (b) { yield* b.walk([24, 2, 9.4]); yield* b.until(() => b.mateAt([7.5, 2.5, 7.5], 1), 'on the plate'); yield* b.use('ped'); yield* b.until(() => b.ent('m').t > 0.5, 'half way'); ok(b, Math.abs(b.mate.pos.y - 0.875 - (b.ent('m').pos.y + 0.25)) < 0.12, `the other one stands on the moving floor: ${b.mate.pos.y - 0.875} on ${b.ent('m').pos.y + 0.25}`); yield* b.until(() => b.on('up'), 'latch'); yield* b.shoot('b', [28, 3.2, 4]); yield* b.exit(); }]),
  room('fields', (b) => b.add({ type: 'field', id: 'f', box: { min: [20, 2, 11.9], max: [32, 12, 12.1] }, rifts: true, cubes: true }), [
    function* (b) { yield* b.shoot('a', [10, 3.2, 4]); yield* b.until(() => b.riftOpen('b'), 'coral'); yield* b.until(() => !b.riftOpen('b'), 'coral gone', 20); ok(b, b.riftOpen('a'), 'mint stays when coral crosses'); yield* b.until(() => b.riftOpen('b'), 'coral again'); yield* b.enter('a'); yield* b.exit(); },
    function* (b) { yield* b.shoot('b', [26, 3.2, 4]); yield* b.until(() => b.riftOpen('a'), 'mint'); yield* b.wait(1); yield* b.walk([28, 2, 14]); ok(b, !b.riftOpen('b') && b.riftOpen('a'), 'only the own one closes'); yield* b.walk([28, 2, 10]); yield* b.shoot('b', [26, 3.2, 4]); yield* b.until(() => b.mateAt([26, 2, 6], 4), 'the other one'); yield* b.exit(); }], { spawns: [{ pos: [8, 2, 12], yaw: 0 }, { pos: [28, 2, 9], yaw: 0 }] }),
  room('both guns', (b) => b.add({ type: 'cube', id: 'c', kind: 'weighted', pos: [11, 2.4, 12] }), [
    function* (b) { yield* b.shoot('a', [10, 3.2, 4]); ok(b, !b.riftOpen('b'), 'one only'); yield* b.shoot('b', [14, 3.2, 4]); yield* b.enter('a'); ok(b, b.feet.x > 12, 'passed alone'); },
    function* (b) { b.input.fireA = b.input.fireB = true; yield* b.wait(0.2); b.input.fireA = b.input.fireB = false; yield* b.until(() => b.riftOpen('a') && b.riftOpen('b'), 'theirs'); ok(b, b.world.stats.rifts === 0, 'no gun, no rift'); }], { guns: ['both', 'none'] }),
  room('same spot', () => {}, [duel([22, 30, 26]), duel([22, 29.4, 26.9])], pair),
  room('third shot', () => {}, [duel([26, 23]), duel([26, 23.5], [28.6, 21])], pair),
  room('wild shots', () => {}, [wild(11), wild(77)], pair),
  room('lens', (b) => b.add({ type: 'cube', id: 'c', kind: 'lens', pos: [24, 2.4, 10] }, { type: 'cube', id: 'd', kind: 'weighted', pos: [30, 2.4, 8] }), [
    function* (b) {
      for (const [i, [yaw, pitch]] of [[33, 0], [20, -12], [-58, 8], [101, 0]].entries()) {
        yield* b.walk([24, 2, 12]); yield* b.grab('c'); yield* b.face(yaw, pitch); yield* b.wait(0.7); const held = heading(b.world, 'c'); yield* b.drop(); yield* b.wait(1); const p = b.ent('c').pos.clone(), off = turn(heading(b.world, 'c'), held);
        ok(b, off < 0.1, `put down ${i}: ${off.toFixed(2)} degrees off`); yield* b.wait(3); const crept = b.ent('c').pos.distanceTo(p); ok(b, crept < 0.002 && turn(heading(b.world, 'c'), held) < 0.1, `put down ${i}: crept ${(crept * 1000).toFixed(1)} mm`);
        ok(b, turn(heading(both[1], 'c'), held) < 0.3, `put down ${i}: the other one sees it the same way`); yield* b.walk([24, 2, 12]); yield* b.walk(p.clone().add(new Vector3(0, 0, 1.6)), { tol: 0.2 }); yield* b.look(p);
      }
      // it is still a cube: it gives way to whoever walks into it
      const p = b.ent('c').pos.clone(); yield* b.walk(p.clone().add(new Vector3(0, 0, 1.6))); yield* b.face(0); yield* b.push(0, 1.2); ok(b, b.ent('c').pos.distanceTo(p) > 0.5, `pushed ${b.ent('c').pos.distanceTo(p).toFixed(2)} m`); yield* b.exit();
    },
    function* (b) { yield* b.exit(); }], pair),
  // the sill: the first one stands with the feet on it, 5 cm inside the door's plane; before that in the doorway, where nobody is inside yet
  room('sill', () => {}, [
    function* (b) { yield* b.until(() => b.ent('exit').t > 0.75, 'open'); yield* b.walk([28, 2, 14.5]); yield* b.walk([28, 2, 15.8], { tol: 0.03 }); yield* b.until(() => b.world.inLift('mate'), 'the other one inside'); ok(b, !b.world.inLift('me'), 'a doorway is not a lift'); yield* b.wait(1); ok(b, !b.world.complete, 'not yet'); yield* b.walk([28, 2, 16.05], { tol: 0.02 }); ok(b, b.world.inLift('me'), 'on the sill counts'); yield* b.until(() => b.world.complete, 'the end', 2); },
    function* (b) { yield* b.until(() => b.ent('exit').t > 0.75, 'open'); yield* b.walk([28.4, 2, 14.5]); yield* b.walk([28.4, 2, 17]); ok(b, b.world.inLift('me') && !b.world.inLift('mate'), 'waiting for the other one'); yield* b.until(() => b.world.complete, 'the end'); }], pair),
  // a board in each room for a wall in the other one: whoever points at it marks both places, in both worlds. The first box is twice as wide and as high as what it stands for
  room('echo', () => {}, [0, 1].map((s) => function* (b: Bot): G {
    const [on, off, there, face] = s ? [[32, 4, 11], [32, 4, 15], [4, 3.5, 6.5], 1] as const : [[4, 5, 17], [4, 5, 12], [32, 5, 7], -1] as const, tell = () => JSON.stringify(marks.map((m) => m.map((e) => [e.by, !!e.echo, ...e.pos.toArray().map((x) => +x.toFixed(3))])));
    const mine = (w: number) => marks[w].filter((e) => e.by === s), point = function* (at: readonly number[]): G { yield* b.look([...at] as [number, number, number]); b.input.mark = true; yield; b.input.mark = false; yield* b.wait(1); };
    yield* b.until(() => b.world.coop!.mate.here && now > 1, 'both here'); yield* b.wait(s * 0.4); yield* point(on);
    for (const w of [0, 1]) { const [m, e] = mine(w); ok(b, mine(w).length === 2 && !m.echo && near(m.pos, [...on], 0.03) && !!e.echo && near(e.pos, [...there], 0.03) && e.normal.x === face, `world ${w}: the mark and its echo, not ${tell()}`); }
    for (const i of [0, 1]) ok(b, mine(0)[i].pos.distanceTo(mine(1)[i].pos) < 0.002, `one place in both worlds, not ${tell()}`);
    yield* point(off); for (const w of [0, 1]) ok(b, mine(w).length === 3 && !mine(w)[2].echo, `world ${w}: beside the board no echo, not ${tell()}`);
    // a pane right in front of the eye: marked is what it stands for, and nothing else. The first one in the list faces the other way
    const [glance, below] = s ? [[28, 3.6, 4], [7, 2, 14]] as const : [[8, 3.6, 4], [27, 2, 14]] as const; yield* point(glance); for (const w of [0, 1]) ok(b, mine(w).length === 4 && !mine(w)[3].echo && near(mine(w)[3].pos, [...below], 0.03) && mine(w)[3].normal.z === 1, `world ${w}: through the pane, not ${tell()}`);
    if (s) yield* b.shoot('b', [26, 3.2, 4]); else { yield* b.shoot('a', [10, 3.2, 4]); yield* b.until(() => b.riftOpen('b'), 'coral'); yield* b.enter('a'); } yield* b.exit();
  }) as Two, { ...pair, spawns: [{ pos: [8, 2, 12], yaw: 0 }, { pos: [28, 2, 12], yaw: 0 }], echoes: [{ from: { min: [31.9, 3, 10], max: [32.1, 5, 14] }, to: { min: [4, 3, 6], max: [4, 4, 8] }, dir: '+x' }, { from: { min: [3.9, 4, 16], max: [4.1, 6, 18] }, to: { min: [32, 4, 6], max: [32, 6, 8] }, dir: '-x' }, ...[[26, 6], [6, 26]].flatMap(([x, to]) => (['-z', '+z'] as const).map((d) => ({ from: { min: [x, 2, 6], max: [x + 4, 6, 6.1] }, to: { min: [to, 2, d === '+z' ? 14 : 8], max: [to + 2, 2, d === '+z' ? 14 : 8] }, dir: d, pane: true }) as Echo))] }),
  // the news of a toppled sentry is lost with the line: the second player says it again once the line is back
  room('guard', (b) => b.add({ type: 'sentry', id: 'g', pos: [28, 2, 6], yaw: 0 }), [
    function* (b) { yield* b.until(() => !b.ent('g').alive, 'toppled here too', 4); yield* b.exit(); },
    function* (b) { yield* b.wait(0.5); const w = b.world, c = w.coop!; w.topple(w.entities.get('g') as Parameters<World['topple']>[0]); (c as unknown as { used: string[] }).used.length = 0; yield* b.wait(0.6); ok(b, both[0].ent('g').alive, 'the news was lost'); c.resync(); yield* b.exit(); }], pair),
];
const args = process.argv.slice(2), trace = args.includes('--trace'), want = args.filter((a) => !a.startsWith('-')); let bad = 0;
for (const s of scenes) if (!want.length || want.includes(s.id)) for (const [lag, jitter, late] of [[0, 0, 0], [40, 20, 30], [120, 80, 200]]) {
  let worst = 0, seen: World | null = null; const t0 = performance.now(); both = []; now = 0; fizz = [0, 0]; marks = [[], []];
  try { const r = await runPair(s, { lag, jitter, late, maxTime: 90, onTick: (w, _, i) => { both[i] = w; if (i === 0) now = w.time; for (const e of w.events) if (e.t === 'shoot' && !e.ok) fizz[i]++; else if (e.t === 'mark') marks[i].push(e); if (i === 0) seen = w; else if (seen && w.coop!.mate.here && !seen.player.dead) { const m = w.coop!.mate, v = seen.player.vel.length(); worst = Math.max(worst, m.pos.distanceTo(seen.player.pos) - v * 0.45 - 0.5 > 8 ? 0 : m.pos.distanceTo(seen.player.pos)); } if (trace) for (const e of w.events) if (!['step', 'mate'].includes(e.t)) console.log(`   ${i} ${w.time.toFixed(2)} ${JSON.stringify(e, (_, v) => typeof v === 'number' ? +v.toFixed(2) : v)}`); } }); console.log(`ok   ${s.id} (${lag}+${jitter} ms) ${r.time.toFixed(1)} s, ${r.kbps.toFixed(0)} kbit/s, partner off by at most ${worst.toFixed(1)} m (${(performance.now() - t0).toFixed(0)} ms)`); }
  catch (e) { if (s.id === 'both guns' && /both solutions ended/.test((e as Error).message)) { console.log(`ok   ${s.id} (${lag}+${jitter} ms)`); continue; } bad++; console.log(`FAIL ${s.id} (${lag}+${jitter} ms): ${(e as Error).message}`); }
}
// the chamber is finished with one of them on the sill: the door does not close on anybody
if (!want.length || want.includes('sill')) {
  const p = new Pair(scenes.find((s) => s.id === 'sill')!, { lag: 60, jitter: 20 }), front = (w: World) => 17 - w.player.pos.z; for (let i = 0; i < 240; i++) p.step(); /* the door is open now */ for (const [i, w] of p.worlds.entries()) w.home = { pos: [28 + i * 0.45, 2, 16.05], yaw: 40 - i * 90 };
  for (let i = 0; i < 240; i++) p.step(); const z = p.worlds.map(front), good = p.worlds.every((w) => w.complete) && z.every((x) => x < 0.66 && x > -0.7); if (!good) bad++; console.log(`${good ? 'ok  ' : 'FAIL'} sill, after the end: ${z.map((x) => x.toFixed(2))} m from the middle of the lift`); p.dispose();
}
console.log(bad ? `${bad} problems` : 'no problems'); process.exit(bad ? 1 : 0);
