// Node-side level discovery for tests and baking (Vite's import.meta.glob does not exist there).
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { inOrder } from './order';
import type { CoopDef, LevelDef } from './types';
export async function loadLevels(filter: string[] = []): Promise<LevelDef[]> {
  const dir = fileURLToPath(new URL('./levels/', import.meta.url)); const out: LevelDef[] = [];
  for (const f of readdirSync(dir).filter((f) => /^l\d.*\.ts$/.test(f) && (!filter.length || filter.some((x) => f.startsWith(x))))) out.push((await import(`./levels/${f}`)).default);
  return inOrder(out);
}
/** the chambers for two */
export async function loadCoop(filter: string[] = []): Promise<CoopDef[]> {
  const dir = fileURLToPath(new URL('./coop/', import.meta.url)), out: CoopDef[] = [];
  for (const [i, f] of readdirSync(dir).filter((f) => /^m\d.*\.ts$/.test(f)).sort().entries()) if (!filter.length || filter.some((x) => f.startsWith(x))) { const d = (await import(`./coop/${f}`)).default as CoopDef; d.index = i + 1; out.push(d); }
  return out;
}
