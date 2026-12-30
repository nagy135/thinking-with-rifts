// Sprinting makes the ground shorter, not the gaps: npx tsx scripts/test-sprint.ts
import { TESTS } from '../src/sim/dev/basic';
import { runSolution } from '../src/sim/bot';
import { loadLevels } from '../src/level/load-node';
import { noInput, World } from '../src/sim/world';
await World.init(); let bad = 0;
const check = (name: string, ok: boolean, got: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${got}`); if (!ok) bad++; };
const flat = TESTS.find((t) => t.id === 't_walls')!;
/** runs up, jumps after `up` seconds; top speed on the ground, length of the jump, speed at landing */
function leap(sprint: boolean) {
  const w = new World(flat), i = noInput(), p = w.player; for (let n = 0; n < 60; n++) w.step(i); const at = p.pos.clone(); let from = at.clone(), top = 0;
  for (let n = 0; n < 40; n++) { i.forward = 1; i.sprint = sprint; w.step(i); top = Math.max(top, p.vel.length()); } from = p.pos.clone(); i.jump = true; w.step(i); i.jump = false; let n = 0;
  while (!p.onGround && n++ < 300) w.step(i); return { top, far: Math.hypot(p.pos.x - from.x, p.pos.z - from.z), air: n };
}
const a = leap(false), b = leap(true);
check('walking', Math.abs(a.top - 5.5) < 0.05, `${a.top.toFixed(2)} m/s`); check('sprinting', Math.abs(b.top - 7.5) < 0.05, `${b.top.toFixed(2)} m/s`);
check('a jump gets no longer', b.far - a.far < 0.15 && a.air === b.air, `${a.far.toFixed(2)} m, from a sprint ${b.far.toFixed(2)} m`);
// the scripted solutions with Shift held all the time: nothing in a chamber may depend on walking slowly
for (const l of await loadLevels([])) { try { const r = await runSolution(l, { maxTime: 600, onTick: (_, bot) => { bot.input.sprint = true; } }); console.log(`ok   ${l.id} with Shift held: ${r.time.toFixed(1)} s`); } catch (e) { bad++; console.log(`FAIL ${l.id}: ${(e as Error).message}`); } }
process.exit(bad ? 1 : 0);
