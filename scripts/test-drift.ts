// Do the two worlds stay one? Both players follow the solution up to a random moment, then do anything for 20 seconds, over lines good and bad, unbroken and breaking.
// Once they stop, both worlds must tell the same story. npx tsx scripts/test-drift.ts [m01 ...] [--runs=6] [--seed=1]
import { loadCoop } from '../src/level/load-node';
import { Pair } from '../src/sim/pair';
import { World } from '../src/sim/world';

const args = process.argv.slice(2), num = (k: string, d: number) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? Number(a.split('=')[1]) : d; };
await World.init(); const levels = await loadCoop(args.filter((a) => !a.startsWith('-'))), runs = num('runs', 6); let bad = 0;
const at = (v: { x: number; y: number; z: number }) => [v.x, v.y, v.z].map((x) => x.toFixed(2)).join(' '), still = { forward: 0, right: 0, jump: false, sprint: false, use: false, fireA: false, fireB: false, closeRifts: false, mark: false, dyaw: 0, dpitch: 0 };
/** a checkpoint counts for whoever passed it, the others change nothing */
const OWN = new Set(['checkpoint', 'trigger', 'sign', 'prop']);

function compare(p: Pair) {
  const [a, b] = p.worlds, out: string[] = [];
  for (const id of ['a', 'b'] as const) { const x = a.rifts[id], y = b.rifts[id]; if (x.open !== y.open || x.open && x.pos.distanceTo(y.pos) > 0.05) out.push(`rift ${id}: ${x.open ? at(x.pos) : 'closed'} | ${y.open ? at(y.pos) : 'closed'}`); }
  if (a.complete !== b.complete) out.push(`complete ${a.complete} | ${b.complete}`);
  for (const [x, y, n] of [[a.player, b.coop!.mate, 'host'], [b.player, a.coop!.mate, 'guest']] as const) if (!Number.isFinite(x.pos.length()) || !x.dead && x.pos.distanceTo(y.pos) > 0.15 + x.vel.length() * 0.5) out.push(`${n} is at ${at(x.pos)}, seen at ${at(y.pos)}`);
  for (const e of a.entities.values()) {
    const o = b.entities.get(e.id)!;
    if (e.type === 'cube') { if (e.alive !== o.alive || !!e.held !== !!o.held) out.push(`${e.id} alive ${e.alive} held ${e.held} | ${o.alive} ${o.held}`); else if (e.alive && e.pos.distanceTo(o.pos) > 0.15 + e.vel.length() * 0.5) out.push(`${e.id} ${at(e.pos)} | ${at(o.pos)}`); }
    else if (e.type === 'mover') { if (e.pos.distanceTo(o.pos) > 0.4) out.push(`${e.id} ${at(e.pos)} | ${at(o.pos)}`); }
    else if (e.on !== o.on && !OWN.has(e.type)) out.push(`${e.type} ${e.id} ${e.on} | ${o.on}`);
  }
  return out;
}

for (const def of levels) for (let run = 0; run < runs; run++) {
  let seed = (num('seed', 1) + run) * 7919 + def.index * 104729; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 5; i++) rnd();
  const [lag, jitter] = [[0, 0], [60, 40], [140, 90]][run % 3], breaks = run % 2 === 1, p = new Pair(def, { lag, jitter, late: Math.floor(rnd() * 200) }), its = def.coop.solutions.map((f, i) => f(p.bots[i])), from = 2 + rnd() * 34; let halt = Infinity, down = 0, up = 0, notes: string[];
  const tick = () => {
    p.step(); for (const w of p.worlds) w.events.length = 0; if (!breaks) return; if (!down && p.now > up && p.now < halt) { down = p.now + 3 + rnd() * 6; up = down + 1 + rnd() * 5; }
    if (down && p.now > down) { p.cut(); if (p.now > up || p.now > halt) { down = 0; for (const w of p.worlds) w.coop!.resync(); } }
  };
  try {
    while (p.now < from && !p.worlds[0].complete) { for (const s of [0, 1] as const) { const { input } = p.bots[s]; input.dyaw = input.dpitch = 0; if (!p.worlds[s].complete) try { its[s].next(); } catch { /* a broken line can spoil the plan; what comes now has none */ } } tick(); }
    const plan = [0, 1].map(() => ({ until: 0, dyaw: 0, dpitch: 0 })); halt = p.now + 20;
    while (p.now < halt) {
      for (const s of [0, 1] as const) {
        const i = p.bots[s].input, q = plan[s];
        if (p.now > q.until) { q.until = p.now + 0.1 + rnd() * 1.1; i.forward = rnd() < 0.7 ? 1 : rnd() < 0.5 ? 0 : -1; i.right = rnd() < 0.6 ? 0 : rnd() < 0.5 ? 1 : -1; i.sprint = rnd() < 0.4; q.dyaw = (rnd() - 0.5) * 0.06; q.dpitch = (rnd() - 0.5) * 0.02 - p.worlds[s].player.pitch * 0.004; }
        i.dyaw = q.dyaw; i.dpitch = q.dpitch; i.jump = rnd() < 0.006; i.use = rnd() < 0.02; i.fireA = rnd() < 0.012; i.fireB = rnd() < 0.012; i.closeRifts = rnd() < 0.0008;
      }
      tick();
    }
    for (const b of p.bots) Object.assign(b.input, still); for (let i = 0; i < 600; i++) tick(); notes = compare(p);
  } catch (e) { notes = [(e as Error).stack!.split('\n').slice(0, 3).join(' ')]; }
  if (notes.length) { bad++; console.log(`FAIL ${def.id} run ${run} (${lag}+${jitter} ms${breaks ? ', breaking' : ''}, chaos from ${from.toFixed(1)} s): ${notes.join('; ')}`); } p.dispose();
}
console.log(bad ? `${bad} runs drifted` : `no drift in ${levels.length * runs} runs`); process.exit(bad || !levels.length ? 1 : 0);
