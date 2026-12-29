// Node-side level discovery for tests and baking (Vite's import.meta.glob does not exist there).
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { inOrder } from './order';
import type { LevelDef } from './types';
export async function loadLevels(filter: string[] = []): Promise<LevelDef[]> {
  const dir = fileURLToPath(new URL('./levels/', import.meta.url)); const out: LevelDef[] = [];
  for (const f of readdirSync(dir).filter((f) => /^l\d.*\.ts$/.test(f) && (!filter.length || filter.some((x) => f.startsWith(x))))) out.push((await import(`./levels/${f}`)).default);
  return inOrder(out);
}
