// The same chambers in two styles. `station`: the Institute as a gigantic space station (look `meridian`), every act with its own outside.
// `acts`: a look of its own for each act (bureau, tidal, ink), as the levels' themes say.
import type { LevelDef, Outside, ThemeDef } from './types';

export type Style = 'station' | 'acts';

/** what hangs outside the windows of each chamber */
export const OUTSIDE: Record<string, Outside> = {
  l01: 'earth', l02: 'moon', l03: 'comet', l04: 'ring',
  l05: 'saturn', l06: 'shipyard', l07: 'nebula', l08: 'pulsar', l19: 'dyson',
  l09: 'aurora', l10: 'ice', l20: 'belt', l11: 'protostar', l12: 'storm',
  l13: 'galaxy', l14: 'binary', l15: 'remnant', l16: 'collision', l21: 'wheel', l17: 'edge', l18: 'hole',
  m01: 'ring', m02: 'saturn', m03: 'pulsar', m04: 'nebula', m05: 'aurora', m06: 'belt', m07: 'shipyard', m08: 'dyson', m09: 'galaxy', m10: 'wheel',
};
/** light that falls in from outside: colour of the key light, of the ambient dome (top, bottom) and of the air */
export const LIGHT: Record<Outside, Pick<ThemeDef, 'sun' | 'sky' | 'fog'>> = {
  earth: { sun: { dir: [-0.54, -0.75, 0.25], color: '#fff0da', intensity: 30 }, sky: { top: '#16264a', bottom: '#5f8fd6', intensity: 0.35 }, fog: { color: '#0c121e', density: 0.00064 } },
  moon: { sun: { dir: [-0.54, -0.75, 0.25], color: '#fff5e8', intensity: 30 }, sky: { top: '#141a2c', bottom: '#8d9bbd', intensity: 0.35 }, fog: { color: '#0c101b', density: 0.00064 } },
  ring: { sun: { dir: [-0.54, -0.75, 0.25], color: '#f6fff0', intensity: 30 }, sky: { top: '#0f2630', bottom: '#3f8f86', intensity: 0.35 }, fog: { color: '#0b121b', density: 0.00072 } },
  saturn: { sun: { dir: [-0.56, -0.75, -0.21], color: '#ffdfb4', intensity: 30 }, sky: { top: '#1c1526', bottom: '#b98a5a', intensity: 0.35 }, fog: { color: '#0e101a', density: 0.00072 } },
  dyson: { sun: { dir: [-0.56, -0.75, -0.21], color: '#ffd098', intensity: 30 }, sky: { top: '#2a1408', bottom: '#d9822e', intensity: 0.4 }, fog: { color: '#101016', density: 0.00088 } },
  nebula: { sun: { dir: [-0.56, -0.75, -0.21], color: '#ffcdbe', intensity: 30 }, sky: { top: '#1d1032', bottom: '#a03c50', intensity: 0.4 }, fog: { color: '#0e0f1c', density: 0.00072 } },
  aurora: { sun: { dir: [0.35, -0.85, -0.4], color: '#d8ffe6', intensity: 30 }, sky: { top: '#0c2030', bottom: '#2f9c84', intensity: 0.4 }, fog: { color: '#0b121c', density: 0.00096 } },
  galaxy: { sun: { dir: [0.35, -0.85, -0.4], color: '#e4dcff', intensity: 30 }, sky: { top: '#140f30', bottom: '#6b4fb0', intensity: 0.4 }, fog: { color: '#0c0f1c', density: 0.00072 } },
  hole: { sun: { dir: [0.35, -0.85, -0.4], color: '#ffdcba', intensity: 30 }, sky: { top: '#0b0c16', bottom: '#8a6a48', intensity: 0.35 }, fog: { color: '#0b0e18', density: 0.00072 } },
  comet: { sun: { dir: [-0.54, -0.75, 0.25], color: '#f0f6ff', intensity: 30 }, sky: { top: '#101a30', bottom: '#7fb0d0', intensity: 0.35 }, fog: { color: '#0c111b', density: 0.00064 } },
  shipyard: { sun: { dir: [-0.56, -0.75, -0.21], color: '#ffdcb4', intensity: 30 }, sky: { top: '#141a26', bottom: '#a88a62', intensity: 0.35 }, fog: { color: '#0d111a', density: 0.00064 } },
  pulsar: { sun: { dir: [-0.56, -0.75, -0.21], color: '#e4e8ff', intensity: 30 }, sky: { top: '#0f1430', bottom: '#6d86d8', intensity: 0.4 }, fog: { color: '#0b101c', density: 0.00072 } },
  ice: { sun: { dir: [0.35, -0.85, -0.4], color: '#e6f8ff', intensity: 30 }, sky: { top: '#10222e', bottom: '#9cc8d8', intensity: 0.4 }, fog: { color: '#0c121c', density: 0.0008 } },
  belt: { sun: { dir: [0.35, -0.85, -0.4], color: '#f8f6e4', intensity: 30 }, sky: { top: '#151418', bottom: '#8f7a62', intensity: 0.35 }, fog: { color: '#0c1019', density: 0.00072 } },
  protostar: { sun: { dir: [0.35, -0.85, -0.4], color: '#ffd4b4', intensity: 30 }, sky: { top: '#260f10', bottom: '#c0562c', intensity: 0.4 }, fog: { color: '#0f0f18', density: 0.00088 } },
  storm: { sun: { dir: [0.35, -0.85, -0.4], color: '#ffdcc0', intensity: 30 }, sky: { top: '#1c1418', bottom: '#c08a62', intensity: 0.4 }, fog: { color: '#0e1018', density: 0.00088 } },
  binary: { sun: { dir: [0.35, -0.85, -0.4], color: '#ffdccb', intensity: 30 }, sky: { top: '#141430', bottom: '#c07a4a', intensity: 0.4 }, fog: { color: '#0c101a', density: 0.00072 } },
  remnant: { sun: { dir: [0.35, -0.85, -0.4], color: '#daf0ff', intensity: 30 }, sky: { top: '#141034', bottom: '#3f9c9c', intensity: 0.4 }, fog: { color: '#0c0f1a', density: 0.00072 } },
  collision: { sun: { dir: [0.35, -0.85, -0.4], color: '#ebe0ff', intensity: 30 }, sky: { top: '#120f2c', bottom: '#8a6ab0', intensity: 0.4 }, fog: { color: '#0c0f1a', density: 0.00072 } },
  wheel: { sun: { dir: [0.35, -0.85, -0.4], color: '#ecf2ff', intensity: 30 }, sky: { top: '#10141f', bottom: '#6f7f98', intensity: 0.35 }, fog: { color: '#0c101a', density: 0.00064 } },
  edge: { sun: { dir: [0.35, -0.85, -0.4], color: '#f4ecff', intensity: 30 }, sky: { top: '#100f1c', bottom: '#8f7a70', intensity: 0.35 }, fog: { color: '#0c0f19', density: 0.00072 } },
};

/** chambers whose windows want the sun lower or from another side than the level's own theme says */
const SUN: Record<string, [number, number, number]> = {
  l04: [0.32, -0.4, 0.95], l06: [0.32, -0.4, 0.95], l09: [-0.98, -0.4, -0.2], l11: [0.98, -0.4, 0.2], l14: [0.32, -0.4, 0.95], l16: [-0.95, -0.4, 0.32],
};

/** chambers whose picture needs more light. Not part of the bake */
const EXPOSURE: Record<string, number> = { l01: 1.5, l09: 1.12, l10: 1.25, l11: 1.35, l12: 1.2, l13: 1.15, l15: 1.2, l17: 1.25, l20: 1.12, l21: 1.15, m06: 1.2, m08: 1.2, m09: 1.4, m10: 1.25 };

type RGB = [number, number, number];
/** One station, four kinds of light: I bright and warm white, II rich gold with cool second lines, III greenhouse white, IV ice and violet, sparse.
 *  `glow` (colour of all lamp light) is part of the bake, the rest is not. lamp: what a lamp shows; line, line2: slim tubes in the walls, by turns; lines: share of them that burns;
 *  sun: tint of direct sunlight; key: how bright rooms are on the whole */
export const TONE: Record<ThemeDef['act'], { glow: string; lamp: RGB; line: RGB; line2: RGB; lines: number; sun: RGB; key: number }> = {
  1: { glow: '#ffeed4', lamp: [1, 0.93, 0.80], line: [3.0, 2.40, 1.60], line2: [3.0, 2.40, 1.60], lines: 1, sun: [1, 0.94, 0.80], key: 1.10 },
  2: { glow: '#ffd59e', lamp: [1, 0.83, 0.57], line: [3.0, 1.75, 0.62], line2: [1.60, 1.95, 2.40], lines: 1, sun: [1, 0.88, 0.68], key: 0.72 },
  3: { glow: '#e2f6ea', lamp: [0.95, 1, 0.965], line: [2.10, 2.50, 2.22], line2: [2.8, 2.35, 1.60], lines: 0.8, sun: [0.98, 1, 0.94], key: 0.76 },
  4: { glow: '#dcdfff', lamp: [0.87, 0.90, 1], line: [2.15, 2.22, 2.80], line2: [2.05, 1.55, 2.95], lines: 0.5, sun: [0.95, 0.94, 1], key: 0.60 },
};

const cache = new Map<string, LevelDef>();
/** the level as it is drawn and lit in a style. Geometry, puzzle and simulation are the same object */
export function styled(def: LevelDef, style: Style): LevelDef {
  if (style === 'acts') return def; const have = cache.get(def.id); if (have) return have;
  const outside = OUTSIDE[def.id] ?? 'earth', L = LIGHT[outside], sun = L.sun && { ...L.sun, dir: SUN[def.id] ?? def.theme.sun?.dir ?? L.sun.dir };
  const out: LevelDef = { ...def, theme: { act: def.theme.act, look: 'meridian', outside, sun, sky: L.sky, fog: L.fog, glow: { color: TONE[def.theme.act].glow, intensity: 10 }, exposure: EXPOSURE[def.id] ?? 1 } };
  cache.set(def.id, out); return out;
}
/** file of the baked light under public/lightmaps/<id>/ */
export const bakeFile = (t: ThemeDef) => (t.look === 'meridian' ? 'station.bin' : 'bake.bin');
