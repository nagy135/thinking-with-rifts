// Renders the whole bank in Node and prints level, brightness, click and timing figures. `npx tsx scripts/audio/bank-stats.ts [filter] [--wav]`
import { mkdirSync, writeFileSync } from 'node:fs';
import { RECIPES } from '../../src/audio/bank';
import '../../src/audio/station';
import { analyse, wav } from './analyse';

const filter = process.argv[2]?.startsWith('--') ? '' : process.argv[2] ?? '', out = '.shots/audio/bank';
mkdirSync(out, { recursive: true });
let total = 0, bytes = 0;
for (const [name, make] of RECIPES) {
  if (!name.includes(filter)) continue;
  const t = performance.now(), c = make(), ms = performance.now() - t; total += ms;
  for (const d of c.ch) bytes += d.byteLength;
  const a = analyse(c.ch, c.sr);
  console.log(name.padEnd(18), `${(c.ch[0].length / c.sr).toFixed(2)}s x${c.ch.length}`, `peak ${a.peak.toFixed(2)} loud ${a.loud.toFixed(1)}dB centroid ${a.centroid.toFixed(0)}Hz >6k ${(a.high * 100).toFixed(1)}% <80 ${(a.low * 100).toFixed(0)}% start ${a.start.toFixed(3)} end ${a.end.toFixed(3)} seam ${c.loop ? a.seam.toFixed(2) : '-'} ${ms.toFixed(0)}ms`, a.bad ? 'NaN!' : '');
  if (process.argv.includes('--wav')) writeFileSync(`${out}/${name}.wav`, wav(c.ch, c.sr));
}
console.log(`total ${total.toFixed(0)} ms, ${(bytes / 1e6).toFixed(1)} MB`);
