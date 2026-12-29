import { LINES } from './lines';
export { ACTS, LINES } from './lines';
export type { ScriptLine } from './lines';
export { NOTES, ENDING_NOTE } from './notes';
export type { StoryNote } from './notes';

/** Play order of the final scene. ending_14 belongs after the credits. */
export const ENDING: string[] = Object.keys(LINES).filter(id => /^ending_\d+$/.test(id)).sort();

const pools = new Map<string, string[]>();
const bags = new Map<string, string[]>();
const last = new Map<string, string>();

/** All ids of a pool: 'death' -> death_01, death_02, ... */
export function poolIds(pool: string): string[] {
  let ids = pools.get(pool);
  if (!ids) {
    const prefix = pool + '_';
    ids = Object.keys(LINES).filter(id => id.startsWith(prefix) && /^\d+$/.test(id.slice(prefix.length)));
    pools.set(pool, ids);
  }
  return ids;
}

/**
 * Next line id of a pool. Works through the whole pool in random order before anything repeats, and never plays the
 * same line twice in a row. Unknown pools return '' (nothing to say).
 */
export function pick(pool: string): string {
  const ids = poolIds(pool);
  if (ids.length < 2) return ids[0] ?? '';
  let bag = bags.get(pool);
  if (!bag?.length) {
    bag = [...ids];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j]!, bag[i]!];
    }
    // the bag is popped from the end
    if (bag[bag.length - 1] === last.get(pool)) bag.unshift(bag.pop()!);
    bags.set(pool, bag);
  }
  const id = bag.pop()!;
  last.set(pool, id);
  return id;
}
