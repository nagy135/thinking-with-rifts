import type { ThemeDef } from './types';
/** I Intake: clean ceramic, cool daylight. */
export const ACT1: ThemeDef = { act: 1, look: 'bureau', sun: { dir: [0.45, -0.75, 0.5], color: '#ffd9a0', intensity: 22 }, fog: { color: '#c3d0d6', density: 0.006 }, sky: { top: '#dfe9ee', bottom: '#9fb0b8', intensity: 0.6 }, glow: { color: '#f1f7ff', intensity: 9 }, exposure: 1 };
/** II The Loom: warm brass machinery. */
export const ACT2: ThemeDef = { act: 2, look: 'bureau', sun: { dir: [-0.5, -0.7, 0.45], color: '#ffc27a', intensity: 20 }, fog: { color: '#9c958a', density: 0.0035 }, sky: { top: '#ece4d4', bottom: '#77716a', intensity: 0.5 }, glow: { color: '#fff0d8', intensity: 11 }, exposure: 1 };
/** III Undercroft: damp, green-grey, fog. */
export const ACT3: ThemeDef = { act: 3, look: 'tidal', sun: { dir: [0.35, -0.85, -0.4], color: '#dff3ff', intensity: 18 }, fog: { color: '#71857a', density: 0.012 }, sky: { top: '#9fb8a9', bottom: '#33423b', intensity: 0.4 }, glow: { color: '#e3f5dc', intensity: 8 }, exposure: 1 };
/** IV Unplumbed: chambers adrift in the void. */
export const ACT4: ThemeDef = { act: 4, look: 'ink', fog: { color: '#141a33', density: 0.004 }, sky: { top: '#2a3568', bottom: '#090b18', intensity: 0.7 }, glow: { color: '#dfe6ff', intensity: 10 }, exposure: 1 };
