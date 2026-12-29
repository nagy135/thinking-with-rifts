// The same chambers in two styles. `station`: the Institute as a gigantic space station (look `meridian`), every act with its own outside.
// `acts`: a look of its own for each act (bureau, tidal, ink), as the levels' themes say.
import type { LevelDef, Outside, ThemeDef } from './types';

export type Style = 'station' | 'acts';

/** what hangs outside the windows of each chamber */
export const OUTSIDE: Record<string, Outside> = {
  l01: 'earth', l02: 'earth', l03: 'moon', l04: 'ring',
  l05: 'saturn', l06: 'saturn', l07: 'nebula', l08: 'dyson', l19: 'dyson',
  l09: 'aurora', l10: 'aurora', l20: 'moon', l11: 'dyson', l12: 'ring',
  l13: 'galaxy', l14: 'saturn', l15: 'nebula', l16: 'galaxy', l21: 'ring', l17: 'hole', l18: 'hole',
};
/** light that falls in from outside: colour of the key light, of the ambient dome (top, bottom) and of the air */
export const LIGHT: Record<Outside, Pick<ThemeDef, 'sun' | 'sky' | 'fog'>> = {
  earth: { sun: { dir: [-0.54, -0.75, 0.25], color: '#fff1dc', intensity: 26 }, sky: { top: '#16264a', bottom: '#5f8fd6', intensity: 0.35 }, fog: { color: '#141a2a', density: 0.0016 } },
  moon: { sun: { dir: [-0.54, -0.75, 0.25], color: '#eef3ff', intensity: 26 }, sky: { top: '#141a2c', bottom: '#8d9bbd', intensity: 0.35 }, fog: { color: '#12151f', density: 0.0016 } },
  ring: { sun: { dir: [-0.54, -0.75, 0.25], color: '#ffe9c8', intensity: 24 }, sky: { top: '#0f2630', bottom: '#3f8f86', intensity: 0.35 }, fog: { color: '#0d1a1e', density: 0.0018 } },
  saturn: { sun: { dir: [-0.56, -0.75, -0.21], color: '#ffd9a6', intensity: 26 }, sky: { top: '#1c1526', bottom: '#b98a5a', intensity: 0.35 }, fog: { color: '#1b1518', density: 0.0018 } },
  dyson: { sun: { dir: [-0.56, -0.75, -0.21], color: '#ffb45e', intensity: 34 }, sky: { top: '#2a1408', bottom: '#d9822e', intensity: 0.4 }, fog: { color: '#24140b', density: 0.0022 } },
  nebula: { sun: { dir: [-0.56, -0.75, -0.21], color: '#ffc3a8', intensity: 18 }, sky: { top: '#1d1032', bottom: '#a03c50', intensity: 0.4 }, fog: { color: '#1a1020', density: 0.0018 } },
  aurora: { sun: { dir: [0.35, -0.85, -0.4], color: '#d5fff0', intensity: 20 }, sky: { top: '#0c2030', bottom: '#2f9c84', intensity: 0.4 }, fog: { color: '#0d1c20', density: 0.0024 } },
  galaxy: { sun: { dir: [0.35, -0.85, -0.4], color: '#dcd2ff', intensity: 14 }, sky: { top: '#140f30', bottom: '#6b4fb0', intensity: 0.4 }, fog: { color: '#120f20', density: 0.0018 } },
  hole: { sun: { dir: [0.35, -0.85, -0.4], color: '#ffd7a8', intensity: 14 }, sky: { top: '#0b0c16', bottom: '#8a6a48', intensity: 0.35 }, fog: { color: '#0d0c12', density: 0.0018 } },
};

const cache = new Map<string, LevelDef>();
/** the level as it is drawn and lit in a style. Geometry, puzzle and simulation are the same object */
export function styled(def: LevelDef, style: Style): LevelDef {
  if (style === 'acts') return def; const have = cache.get(def.id); if (have) return have;
  const outside = OUTSIDE[def.id] ?? 'earth', L = LIGHT[outside], sun = L.sun && { ...L.sun, dir: def.theme.sun?.dir ?? L.sun.dir };
  const out: LevelDef = { ...def, theme: { act: def.theme.act, look: 'meridian', outside, sun, sky: L.sky, fog: L.fog, glow: { color: '#ffc98a', intensity: 10 }, exposure: 1 } };
  cache.set(def.id, out); return out;
}
/** file of the baked light under public/lightmaps/<id>/ */
export const bakeFile = (t: ThemeDef) => (t.look === 'meridian' ? 'station.bin' : 'bake.bin');
