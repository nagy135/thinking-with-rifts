// ASCII maps of a level. npx tsx scripts/show-level.ts l03 y=2,5 z=10 x=4
// '#' rock, '.' open, lower-case = brush (b box, g glass, r grate, p panel), upper-case first letter of an entity at that cell.
import { buildLevel } from '../src/level/builder';
import { loadLevels } from '../src/level/load-node';
const [id, ...cuts] = process.argv.slice(2); const [def] = await loadLevels([id]); const b = buildLevel(def), N = def.size;
const T: Record<string, string> = { cube: 'C', dropper: 'D', button: 'B', pedestal: 'P', laser: 'L', receiver: 'R', relay: 'Y', bridge: 'H', funnel: 'F', pad: 'J', field: 'N', plumb: 'G', door: 'O', mover: 'M', hazard: '~', sentry: 'S', exit: 'E', checkpoint: 'K', trigger: ' ', prop: '', sign: '', latch: '' };
const at = (x: number, y: number, z: number) => {
  let c = b.isSolid(x, y, z) ? '#' : '.'; const hit = (mn: number[], mx: number[]) => mn[0] < x + 1 && mx[0] > x && mn[1] < y + 1 && mx[1] > y && mn[2] < z + 1 && mx[2] > z;
  for (const q of b.brushes) if (q.kind !== 'panel') { if (hit(q.min, q.max)) c = { box: 'b', glass: 'g', grate: 'r' }[q.kind]; } else if (Math.hypot(q.pos[0] - x - .5, q.pos[1] - y - .5, q.pos[2] - z - .5) < Math.min(q.w, q.h) / 2) c = 'p';
  for (const e of b.entities) { const t = T[e.type]; if (!t?.trim()) continue; if ('box' in e && e.box ? hit(e.box.min, e.box.max) : 'pos' in e ? Math.floor(e.pos[0]) === x && Math.floor(e.pos[1]) === y && Math.floor(e.pos[2]) === z : e.type === 'mover' && hit(e.from, e.from.map((v, i) => v + e.size[i]))) c = t; }
  if (Math.floor(def.spawn.pos[0]) === x && Math.floor(def.spawn.pos[1]) === y && Math.floor(def.spawn.pos[2]) === z) c = '@'; return c;
};
for (const cut of cuts.length ? cuts : ['y=2']) { const [a, v] = cut.split('='); for (const k of v.split(',').map(Number)) {
  const [w, h, get] = a === 'y' ? [N[0], N[2], (i: number, j: number) => at(i, k, j)] as const : a === 'z' ? [N[0], N[1], (i: number, j: number) => at(i, N[1] - 1 - j, k)] as const : [N[2], N[1], (i: number, j: number) => at(k, N[1] - 1 - j, i)] as const;
  console.log(`\n${a}=${k}  (${a === 'y' ? 'right +x, down +z' : a === 'z' ? 'right +x, up +y' : 'right +z, up +y'})`); console.log('    ' + Array.from({ length: w }, (_, i) => i % 10 === 0 ? String(i / 10 % 10) : ' ').join('') + '\n    ' + Array.from({ length: w }, (_, i) => i % 10).join(''));
  for (let j = 0; j < h; j++) console.log(String(a === 'y' ? j : N[1] - 1 - j).padStart(3) + ' ' + Array.from({ length: w }, (_, i) => get(i, j)).join(''));
} }
