import { runSolution } from '../src/sim/bot';
import { TESTS } from '../src/sim/dev/basic';
let bad = 0;
for (const t of TESTS) { const t0 = performance.now(); try { const r = await runSolution(t, { maxTime: 120 }); console.log('ok  ', t.id, t.title, `${r.time.toFixed(1)}s sim in ${(performance.now() - t0).toFixed(0)}ms`); } catch (e) { bad++; console.log('FAIL', t.id, (e as Error).message, process.env.STACK ? (e as Error).stack : ''); } }
process.exit(bad ? 1 : 0);
