// Random play: looks for escapes from the level, NaNs and hulls stuck in rock. npx tsx scripts/fuzz.ts [l05 ...] [seeds=20] [secs=60]
import { Vector3 } from 'three';
import { loadLevels } from '../src/level/load-node';
import { TESTS } from '../src/sim/dev/basic';
import { noInput, World } from '../src/sim/world';
const args = process.argv.slice(2), num = (k: string, d: number) => Number(args.find((a) => a.startsWith(k + '='))?.split('=')[1] ?? d); const ids = args.filter((a) => !a.includes('='));
const levels = [...(ids.length ? [] : TESTS), ...(await loadLevels(ids))]; await World.init(); let bad = 0;
for (const def of levels) for (let seed = 1; seed <= num('seeds', 12); seed++) {
  let s = seed * 7919; const R = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const w = new World(def), i = noInput(); let stuck = 0, issue = '', lastAir = 0; const p = w.player; let still = 0; const lp = new Vector3();
  for (let t = 0; t < num('secs', 40) * 120 && !issue; t++) {
    if (t % 40 === 0) { i.forward = R() < 0.8 ? 1 : -1; i.right = R() < 0.6 ? 0 : R() * 2 - 1; i.dyaw = (R() - 0.5) * 0.12; i.dpitch = (R() - 0.5) * 0.1; } if (t % 40 === 20) { i.dyaw = i.dpitch = 0; }
    i.sprint = t % 480 < 240; i.jump = R() < 0.02; i.fireA = R() < 0.01; i.fireB = R() < 0.01; i.use = R() < 0.008;
    w.step(i); w.drain(); if (w.complete) break; if (p.dead) continue;
    if (!Number.isFinite(p.pos.x + p.pos.y + p.pos.z + p.vel.x + p.view.x)) issue = 'NaN';
    const c = [p.pos.x, p.pos.y, p.pos.z].map(Math.floor) as [number, number, number]; const inRock = w.level.isSolid(...c); stuck = inRock ? stuck + 1 : 0; if (stuck > 60) issue = 'centre in rock';
    if (!def.openWorld && p.pos.toArray().some((v, k) => v < -0.5 || v > def.size[k] + 0.5)) issue = 'left the grid';
    if (!p.onGround && !p.inFunnel) { lastAir++; if (p.vel.length() < 0.05) still++; else still = 0; if (still > 200) issue = 'hanging in the air'; } else still = lastAir = 0; lp.copy(p.pos);
  }
  if (issue) { bad++; console.log(`${def.id} seed ${seed} t=${w.time.toFixed(2)}: ${issue} pos ${p.pos.toArray().map((x) => x.toFixed(2))} vel ${p.vel.toArray().map((x) => x.toFixed(2))} down ${p.down.toArray()} rifts ${JSON.stringify([w.rifts.a, w.rifts.b].map((r) => [r.open, r.pos.toArray().map((x) => +x.toFixed(2)), r.normal.toArray(), r.up.toArray()]))}`); }
  w.dispose();
}
console.log(bad ? `${bad} problems` : 'no problems'); process.exit(bad ? 1 : 0);
