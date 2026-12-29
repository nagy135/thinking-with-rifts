import type { ThemeDef } from './types';
/** I Intake: the Bureau in the morning, cream stone and a clear sky. */
export const ACT1: ThemeDef = { act: 1, look: 'bureau', sun: { dir: [-0.54, -0.75, 0.25], color: '#ffd29a', intensity: 34 }, fog: { color: '#e2d3bb', density: 0.0022 }, sky: { top: '#3f8fdb', bottom: '#cfe4f0', intensity: 0.9 }, glow: { color: '#fff0da', intensity: 9 }, exposure: 1 };
/** II The Loom: the same house late in the afternoon. */
export const ACT2: ThemeDef = { act: 2, look: 'bureau', sun: { dir: [-0.56, -0.75, -0.21], color: '#ffb868', intensity: 34 }, fog: { color: '#dcbf98', density: 0.0026 }, sky: { top: '#5f9bd0', bottom: '#f4dcb4', intensity: 0.85 }, glow: { color: '#ffe2b8', intensity: 11 }, exposure: 1 };
/** III Undercroft: the Tidal Works, cool misty daylight over wet stone. */
export const ACT3: ThemeDef = { act: 3, look: 'tidal', sun: { dir: [0.35, -0.85, -0.4], color: '#dcefff', intensity: 34 }, fog: { color: '#7fa3a8', density: 0.0042 }, sky: { top: '#9fc6d8', bottom: '#dcebec', intensity: 0.95 }, glow: { color: '#e2f1f0', intensity: 12 }, exposure: 1 };
/** IV Unplumbed: printed in black and vermilion on cream paper, no sun but the painted one. */
export const ACT4: ThemeDef = { act: 4, look: 'ink', fog: { color: '#0d0b0b', density: 0.0022 }, sky: { top: '#a8937a', bottom: '#2c2623', intensity: 0.7 }, glow: { color: '#ffeccf', intensity: 10 }, exposure: 1 };
