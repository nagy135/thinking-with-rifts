// Plays the chambers for two: both scripted players in two worlds joined by a slow line. npx tsx scripts/test-coop.ts [m01 ...] [--trace] [--lag=60] [--jitter=30] [--stack]
// Without --lag every chamber runs over a good, a usual and a bad line.
import { lint } from '../src/level/lint';
import { loadCoop } from '../src/level/load-node';
import { runPair } from '../src/sim/pair';
const args = process.argv.slice(2), num = (k: string) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? Number(a.split('=')[1]) : undefined; }, trace = args.includes('--trace');
const levels = await loadCoop(args.filter((a) => !a.startsWith('-'))), lag = num('lag'), lines = lag !== undefined ? [[lag, num('jitter') ?? 0]] : [[0, 0], [45, 15], [110, 60]]; let bad = 0;
const fmt = (_: string, v: unknown) => typeof v === 'number' ? +v.toFixed(2) : v;
for (const l of levels) {
  for (const p of lint(l)) { console.log(`  ${l.id} lint: ${p}`); bad++; }
  for (const [lag, jitter] of lines) {
    const t0 = performance.now();
    try {
      const r = await runPair(l, { lag, jitter, onTick: (w, _, s) => { if (trace) for (const e of w.events) if (!['step', 'shot', 'hurt', 'mate'].includes(e.t)) console.log(`   ${s} ${w.time.toFixed(2)} ${JSON.stringify(e, fmt)}`); } });
      console.log(`ok   ${l.id} ${l.title} (${lag}+${jitter} ms): ${r.time.toFixed(1)} s, ${r.rifts} rifts, ${r.deaths} deaths, ${r.kbps.toFixed(0)} kbit/s each way (${(performance.now() - t0).toFixed(0)} ms)`);
    } catch (e) { bad++; console.log(`FAIL ${l.id} ${l.title} (${lag}+${jitter} ms): ${(e as Error).message}${args.includes('--stack') ? '\n' + (e as Error).stack : ''}`); }
  }
}
console.log(bad ? `${bad} problems` : `${levels.length} chambers for two solved`); process.exit(bad || !levels.length ? 1 : 0);
