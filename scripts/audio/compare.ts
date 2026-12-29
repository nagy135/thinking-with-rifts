// The station's sounds next to the ones they stand in for: loudness, peak, brightness, seams. npx tsx scripts/audio/compare.ts [filter]
import { RECIPES } from '../../src/audio/bank';
import '../../src/audio/station';
import { analyse, lufs } from './analyse';

const PAIR: Record<string, string> = { 'step.stone': 'step.ceramic', 'step.slate': 'step.graphite', 'step.steel': 'step.hull', 'st.lift.open': 'door.open', 'st.lift.close': 'door.close', 'st.bridge.on': 'power.on', 'st.bridge.off': 'power.off' };
const row = (n: string) => { const f = RECIPES.get(n); if (!f) return null; const c = f(), a = analyse(c.ch, c.sr), l = lufs(c.ch, c.sr); return { max: l.max, all: l.all, a, loop: c.loop }; };
let ms = 0, bad = 0;
for (const name of RECIPES.keys()) {
  const [base, v] = [name.replace(/\.\d$/, ''), name.match(/\.\d$/)?.[0] ?? '']; if (!(name.startsWith('st.') || base in PAIR) || !name.includes(process.argv[2] ?? '')) continue;
  const t = performance.now(), n = row(name)!; ms += performance.now() - t; const o = row(PAIR[base] ? PAIR[base] + v : name.slice(3)), fault = n.a.bad || n.a.peak > 0.96 || n.a.end > 0.002 && !n.loop || (n.loop && n.a.seam > 7); if (fault) bad++;
  const s = (x: NonNullable<typeof o>) => `${x.max.toFixed(1).padStart(6)} LUFS peak ${x.a.peak.toFixed(2)} ${x.a.centroid.toFixed(0).padStart(5)} Hz`;
  console.log(name.padEnd(17), s(n), n.loop ? `seam ${n.a.seam.toFixed(1)}` : '', o ? `| old ${s(o)} | ${(n.max - o.max >= 0 ? '+' : '') + (n.max - o.max).toFixed(1)} dB` : '', fault ? 'CHECK' : '');
}
console.log(`${ms.toFixed(0)} ms with measuring, ${bad} to check`); process.exit(bad ? 1 : 0);
