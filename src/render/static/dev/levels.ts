// Test levels for the light and material work. Not part of the game.
import type { LevelDef } from '../../../level/types';
const base = { index: 0, tagline: '', hints: [], par: { time: 1, rifts: 1 }, *solution() {} };

export const gallery: LevelDef = {
  ...base, id: 'dev-gallery', title: 'Gallery', size: [64, 26, 48],
  theme: { act: 1, look: 'bureau', fog: { color: '#9fb4c4', density: 0.006 }, sky: { top: '#bcd4e8', bottom: '#5a6470', intensity: 1 }, glow: { color: '#eaf4ff', intensity: 7 } },
  spawn: { pos: [10, 2, 40], yaw: 0 },
  build(b) {
    // big hall
    b.carve([2, 2, 14], [30, 14, 46], { walls: 'ceramic', floor: 'graphite', ceil: 'graphite' });
    b.paint('+x', [2, 2, 14], [3, 5, 46], 'graphite').paint('-z', [2, 2, 45], [30, 14, 46], 'graphite').paint('-x', [29, 8, 14], [30, 14, 46], 'graphite');
    b.paint('+y', [10, 2, 20], [22, 3, 34], 'ceramic');
    for (const z of [18, 26, 34, 42]) b.paint('-y', [8, 13, z], [24, 14, z + 1], 'glow');
    b.paint('-x', [29, 3, 20], [30, 4, 40], 'glow');
    b.fill([4, 2, 16], [9, 6, 22], { top: 'ceramic', sides: 'graphite', bottom: 'graphite' });
    b.fill([20, 2, 38], [22, 14, 40], 'concrete'); b.fill([26, 2, 30], [28, 4, 32], 'ceramic');
    b.stairs([9, 2, 17], 3, 4, '-x'); b.stairs([14, 2, 41], 3, 3, '+x', 'brass');
    b.box([4, 9, 24], [8, 9.3, 36], 'brass'); b.glass([10, 2, 36], [10.2, 6, 42]); b.grate([9, 6, 16], [16, 6.1, 22]);
    b.panel([16, 4, 17], 0, 45, 4, 4, 'ceramic', 0.4); b.panel([24, 3, 24], -90, 30, 3, 4, 'ceramic');
    b.paint('-z', [8, 6, 45], [18, 11, 46], 'void');
    // corridor and undercroft room: plaster, concrete, tile
    b.carve([30, 2, 22], [36, 6, 26], { walls: 'tile', floor: 'concrete', ceil: 'graphite' });
    b.paint('-y', [32, 5, 23], [34, 6, 25], 'glow');
    b.carve([36, 2, 14], [62, 12, 46], { walls: 'plaster', floor: 'concrete', ceil: 'concrete' });
    b.paint('+x', [36, 2, 14], [37, 12, 30], 'concrete').paint('-z', [36, 2, 45], [62, 12, 46], 'tile').paint('+y', [40, 2, 34], [48, 3, 44], 'tile');
    b.paint('-y', [44, 11, 20], [46, 12, 30], 'glow').paint('+y', [52, 2, 36], [56, 3, 40], 'spring');
    b.fill([50, 2, 22], [52, 12, 24], 'concrete'); b.fill([56, 2, 16], [61, 5, 22], { top: 'plaster', sides: 'plaster' });
    b.light({ kind: 'spot', pos: [58, 11.5, 36], dir: [-0.3, -1, 0], color: '#ffc890', intensity: 160, angle: 32 });
    b.light({ kind: 'point', pos: [40, 6, 42], color: '#ffb070', intensity: 14, radius: 0.2 });
    // hull closet behind the hall
    b.carve([4, 2, 2], [28, 12, 11], { walls: 'hull', floor: 'hull', ceil: 'hull' }); b.carve([14, 2, 11], [17, 5, 14], { walls: 'brass' });
    b.paint('+z', [8, 3, 2], [14, 9, 3], 'ceramic').paint('-y', [18, 11, 5], [24, 12, 7], 'glow').paint('+y', [16, 2, 4], [24, 3, 9], 'brass');
  },
};
export const drift: LevelDef = {
  ...base, id: 'dev-void', title: 'Void', size: [60, 40, 60], openWorld: true,
  theme: { act: 4, look: 'ink', fog: { color: '#0b0a1a', density: 0.008 }, sky: { top: '#2a2350', bottom: '#0a1a2a', intensity: 1 }, glow: { color: '#cfe0ff', intensity: 9 } },
  spawn: { pos: [30, 12, 40], yaw: 0 },
  build(b) {
    b.fill([20, 8, 34], [40, 11, 46], { top: 'hull', sides: 'hull', bottom: 'hull' }); b.fill([24, 14, 14], [36, 24, 17], { sides: 'ceramic', top: 'hull', bottom: 'hull' });
    b.fill([22, 28, 24], [38, 30, 40], { bottom: 'ceramic', sides: 'hull', top: 'hull' }); b.fill([44, 10, 20], [47, 22, 40], { sides: 'ceramic', top: 'hull', bottom: 'glow' });
    b.paint('-y', [28, 27, 30], [32, 28, 34], 'glow'); b.paint('+y', [26, 11, 36], [34, 12, 44], 'ceramic'); b.fill([10, 12, 20], [13, 24, 30], 'graphite'); b.paint('+z', [26, 16, 17], [34, 22, 18], 'void');
  },
};
/** size and time test: about the largest level the game may have */
export const big: LevelDef = {
  ...base, id: 'dev-big', title: 'Big', size: [90, 50, 90], theme: gallery.theme, spawn: { pos: [10, 2, 40], yaw: 0 },
  build(b) {
    for (const [i, x] of [2, 32, 62].entries()) for (const [j, z] of [2, 32, 62].entries()) {
      const h = 14 + ((i * 2 + j) % 3) * 12; b.carve([x, 2, z], [x + 26, 2 + h, z + 26], { walls: (i + j) % 2 ? 'ceramic' : 'plaster', floor: 'concrete', ceil: 'graphite' });
      for (const k of [5, 13, 20]) b.paint('-y', [x + 4, 1 + h, z + k], [x + 22, 2 + h, z + k + 1], 'glow');
      b.fill([x + 6, 2, z + 6], [x + 10, 8, z + 12], 'ceramic').fill([x + 16, 2, z + 14], [x + 18, 2 + h, z + 16], 'concrete'); b.panel([x + 20, 4, z + 8], 45, 45, 4, 4);
      if (i < 2) b.carve([x + 26, 2, z + 10], [x + 30, 7, z + 15], { walls: 'tile' }); if (j < 2) b.carve([x + 10, 2, z + 26], [x + 15, 7, z + 30], { walls: 'tile' });
    }
  },
};
export const devLevels = [gallery, drift, big];
