// Plays every level's scripted solution headlessly. Usage: npx tsx scripts/test-levels.ts [l03 l04 ...] [--trace]
import { runSolution } from '../src/sim/bot';
import { lint } from '../src/level/lint';
import { loadLevels } from '../src/level/load-node';
const args = process.argv.slice(2), trace = args.includes('--trace');
const levels = await loadLevels(args.filter((a) => !a.startsWith('-'))); let bad = 0;
const fmt = (_: string, v: unknown) => typeof v === 'number' ? +v.toFixed(2) : v;
for (const l of levels) {
  const t0 = performance.now(), problems = lint(l); for (const p of problems) console.log(`  ${l.id} lint: ${p}`);
  try {
    const r = await runSolution(l, { maxTime: 600, onTick: (w) => { if (trace) for (const e of w.events) if (!['step', 'shot', 'hurt'].includes(e.t)) console.log(`   ${w.time.toFixed(2)} ${JSON.stringify(e, fmt)}`); } });
    console.log(`ok   ${l.id} ${l.title}: ${r.time.toFixed(1)} s, ${r.rifts} rifts, ${r.deaths} deaths (${(performance.now() - t0).toFixed(0)} ms)`);
  } catch (e) { bad++; console.log(`FAIL ${l.id} ${l.title}: ${(e as Error).message}${args.includes('--stack') ? '\n' + (e as Error).stack : ''}`); }
}
console.log(`${levels.length - bad}/${levels.length} levels solved`); process.exit(bad ? 1 : 0);
