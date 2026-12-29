import type { LevelDef } from './types';
/** Campaign order. Ids are stable (voice lines, lightmaps, saves); the index shown to players comes from here. */
export const ORDER = ['l01', 'l02', 'l03', 'l04', 'l05', 'l06', 'l07', 'l08', 'l19', 'l09', 'l10', 'l20', 'l11', 'l12', 'l13', 'l14', 'l15', 'l16', 'l21', 'l17', 'l18'];
export function inOrder(defs: LevelDef[]): LevelDef[] {
  const rank = (d: LevelDef) => { const i = ORDER.indexOf(d.id); return i < 0 ? 999 : i; };
  return [...defs].sort((a, b) => rank(a) - rank(b)).map((d, i) => { d.index = i + 1; return d; });
}
