// Cheap static checks on a level: mounts sit on surfaces, spawn is free, riftable walls have rock behind them, ids resolve.
import { buildLevel, DIR_VEC, DIRS } from './builder';
import { RIFTABLE, type LevelDef, type Vec3 } from './types';
export function lint(def: LevelDef): string[] {
  const out: string[] = []; let b; try { b = buildLevel(def); } catch (e) { return [(e as Error).message]; }
  const cell = (p: number[]) => p.map(Math.floor) as Vec3, free = (p: number[]) => { const c = cell(p); return !b.isSolid(...c); };
  const sp = def.spawn.pos; for (const h of [0.05, 0.9, 1.7]) if (!free([sp[0], sp[1] + h, sp[2]])) out.push(`spawn is inside rock at +${h}`);
  if (!b.entities.some((e) => e.type === 'exit')) out.push('no exit');
  const inBrush = (p: number[]) => b.brushes.some((q) => q.kind !== 'panel' && p.every((x, i) => x > q.min[i] - 0.02 && x < q.max[i] + 0.02)) || b.brushes.some((q) => q.kind === 'panel' && Math.hypot(...p.map((x, i) => x - q.pos[i])) < Math.max(q.w, q.h)) || b.entities.some((e) => e.type === 'mover');
  for (const e of b.entities) {
    if ('dir' in e && e.dir && 'pos' in e && !['prop', 'relay'].includes(e.type)) {
      const n = DIR_VEC[e.dir], front = e.pos.map((x, i) => x + n[i] * 0.05), back = e.pos.map((x, i) => x - n[i] * 0.05), under = e.type === 'exit' ? [e.pos[0], e.pos[1] - 0.05, e.pos[2]] : back;
      if (!free(front)) out.push(`${e.id} (${e.type}) opens into rock`); if (free(under) && !inBrush(under)) out.push(`${e.id} (${e.type}) floats: no surface behind ${e.pos}`);
    } else if (e.type === 'cube' && !free(e.pos)) out.push(`${e.id} starts inside rock`);
  }
  if (!def.openWorld) { let thin = 0, eg = ''; for (let y = 0; y < b.ny; y++) for (let z = 0; z < b.nz; z++) for (let x = 0; x < b.nx; x++) { if (b.isSolid(x, y, z)) continue; for (const d of DIRS) { const n = DIR_VEC[d]; if (b.isSolid(x - n[0], y - n[1], z - n[2]) && RIFTABLE[b.matAt(x, y, z, d)] && !b.isSolid(x - 2 * n[0], y - 2 * n[1], z - 2 * n[2])) { thin++; eg ||= `${d} at ${x},${y},${z}`; } } } if (thin) out.push(`${thin} riftable faces have less than 2 m of rock behind them (first: ${eg})`); }
  if (def.hints.length !== 3) out.push('needs three hints');
  if (def.hintsLater && !b.entities.some((e) => e.id === def.hintsLater!.when)) out.push(`hintsLater: no entity ${def.hintsLater.when}`);
  return out;
}
