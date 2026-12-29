// What props are made of, per look. The kits only name materials; changing the look repaints the same geometry (see kit.ts setLook).
import type { Look } from '../../level/types';

/** surface patterns drawn by the prop shader */
export const PAT = { none: 0, grainY: 1, grainX: 2, leather: 3, wool: 4, worn: 5, aged: 6, brushed: 7, marble: 8 } as const;
/** colour, roughness, metalness, signal (per-part glow colour), own emission, pattern */
export type M = [string, number, number, number?, number?, number?];

/** same in every look: signals, lamps, and the tools, which have materials of their own */
const FIXED: Record<string, M> = {
  signal: ['#5b554a', .35, 0, 1], signaldim: ['#6b655a', .4, 0, .3], spring: ['#2f7fd0', .4, 0, .6], glow: ['#ffffff', .5, 0, 0, .9], globe: ['#ffe9c4', .25, 0, 0, .34],
  t_line: ['#0e0f11', .6, 0], t_bubble: ['#fbffe6', .1, 0, 0, .27], t_vial: ['#86b806', .12, 0, 0, .07], glassgreen: ['#d8f56a', .05, 0], glassclear: ['#f3faf6', .04, 0],
  t_orange: ['#f0640f', .28, 0], t_dark: ['#26282b', .42, .55], t_dark2: ['#17181a', .6, .3], t_chrome: ['#d2d4d6', .16, 1], t_steel: ['#c4c5c6', .3, 1, 0, 0, PAT.brushed], t_cream: ['#efe3c6', .55, 0], t_walnut: ['#5c2f17', .38, 0, 0, 0, PAT.grainY], t_leather: ['#e2cfa8', .7, 0, 0, 0, PAT.leather], t_seam: ['#a98a5c', .8, 0], t_wool: ['#5a3420', .95, 0, 0, 0, PAT.wool],
  t_navy: ['#14264a', .3, .15, 0, 0, PAT.worn], t_brass: ['#b0823f', .27, 1, 0, 0, PAT.aged], t_copper: ['#c26a42', .28, 1, 0, 0, PAT.aged], t_red: ['#b01d16', .26, 0], t_dial: ['#f3ead2', .5, 0], t_rubber: ['#191b1f', .44, 0, 0, 0, PAT.leather],
  glowband: ['#ffa01c', .4, 0, 0, .2],
  m_black: ['#141418', .34, .35], m_ink: ['#060607', .5, .1], m_fin: ['#1c1c21', .3, .6], m_ceramic: ['#e4dccb', .3, 0], m_brass: ['#b38a50', .3, 1, 0, 0, PAT.brushed], m_seam: ['#8f6a35', .4, 1], m_screen: ['#0a0c10', .06, 0], m_holo: ['#ffd9a0', .5, 0, 0, .5], m_leather: ['#19181b', .46, 0, 0, 0, PAT.leather], m_sleeve: ['#121116', .8, 0, 0, 0, PAT.wool],
  t_black: ['#0d0d0f', .3, .1], t_black2: ['#2a2a2d', .5, 0], t_paper: ['#f0e0c2', .6, 0], t_nib: ['#f2e4c8', .3, .35], t_verm: ['#dc3212', .6, 0], t_verm2: ['#a82409', .7, 0], t_cloth: ['#4a474c', .8, 0, 0, 0, PAT.leather], t_cloth2: ['#29272b', .9, 0, 0, 0, PAT.wool],
};

const BUREAU: Record<string, M> = {
  enamel: ['#e9dcbd', .3, 0], enamel2: ['#d3c09a', .4, 0], graphite: ['#2b2a2b', .42, .45], graphite2: ['#63391f', .42, 0, 0, 0, PAT.grainX], rubber: ['#161514', .85, 0],
  brass: ['#d3d5d6', .16, 1], brassdark: ['#8d8f91', .3, 1], steel: ['#c6c9cb', .22, 1],
  lamp: ['#ffe2b0', .4, 0, 0, .9], lampcool: ['#fff0d8', .4, 0, 0, .9], screen: ['#2ba98c', .3, 0, 0, .25], glass: ['#e3efe2', .06, 0], glassmint: ['#a8f5dc', .06, 0, .12],
  wood: ['#74431f', .42, 0, 0, 0, PAT.grainX], wooddark: ['#4c2a16', .45, 0, 0, 0, PAT.grainX], fabric: ['#d53d12', .85, 0, 0, 0, PAT.wool], fabric2: ['#1f4163', .85, 0, 0, 0, PAT.wool], suit: ['#d9c9a2', .75, 0], suit2: ['#c63c14', .7, 0],
  leaf: ['#4d8a35', .55, 0], leaf2: ['#8fb648', .55, 0], leaf3: ['#2c6238', .6, 0], stem: ['#6a5430', .8, 0], soil: ['#33241a', .95, 0], terracotta: ['#d9cbab', .7, 0], flower: ['#f3d9c4', .7, 0],
  paper: ['#efe4c8', .85, 0], book1: ['#b8381a', .7, 0], book2: ['#1f4163', .7, 0], book3: ['#c99a3f', .7, 0], book4: ['#5d6b3c', .7, 0],
  ceramic: ['#e5d9bd', .4, 0], tile: ['#e2d8c0', .3, 0], plaster: ['#d9ccae', .8, 0], concrete: ['#6c665c', .85, 0], hull: ['#24262a', .45, .4],
};
const TIDAL: Record<string, M> = {
  enamel: ['#1f3966', .34, .1, 0, 0, PAT.worn], enamel2: ['#3f8474', .42, .1, 0, 0, PAT.worn], graphite: ['#141c2e', .42, .4], graphite2: ['#8e2018', .38, 0, 0, 0, PAT.worn], rubber: ['#101215', .7, 0],
  brass: ['#ab7e3c', .3, 1, 0, 0, PAT.aged], brassdark: ['#4d8a78', .5, .5, 0, 0, PAT.aged], steel: ['#8b949b', .32, 1, 0, 0, PAT.aged],
  lamp: ['#ffd9a0', .4, 0, 0, .9], lampcool: ['#ffe6bd', .4, 0, 0, .9], screen: ['#2ba98c', .3, 0, 0, .25], glass: ['#cfeee6', .06, 0], glassmint: ['#a8f5dc', .06, 0, .12],
  wood: ['#4d2f1c', .42, 0, 0, 0, PAT.grainX], wooddark: ['#33201a', .45, 0, 0, 0, PAT.grainX], fabric: ['#8c2a1e', .8, 0, 0, 0, PAT.leather], fabric2: ['#1e4a50', .8, 0, 0, 0, PAT.leather], suit: ['#23303c', .5, 0], suit2: ['#b98436', .45, .4],
  leaf: ['#3f8046', .5, 0], leaf2: ['#74a14b', .5, 0], leaf3: ['#23573f', .55, 0], stem: ['#4f5230', .8, 0], soil: ['#241c18', .95, 0], terracotta: ['#2f6d66', .4, 0], flower: ['#e6d3b4', .7, 0],
  paper: ['#e2d8bd', .85, 0], book1: ['#8c2a1e', .7, 0], book2: ['#1e3a5a', .7, 0], book3: ['#a97c33', .7, 0], book4: ['#3c6a58', .7, 0],
  ceramic: ['#cdcbb8', .3, 0], tile: ['#1d6a64', .16, 0], plaster: ['#a8a898', .8, 0], concrete: ['#5b605e', .7, 0], hull: ['#141f38', .4, .4],
};
const BLK = '#17161a', GOLD = '#c8923f', MARBLE: M = ['#ddccad', .3, 0, 0, 0, PAT.marble], CERAMIC: M = ['#e2d8c4', .3, 0];
const MERIDIAN: Record<string, M> = {
  enamel: [BLK, .26, .1], enamel2: CERAMIC, graphite: ['#0c0c0f', .3, .3], graphite2: ['#7c5727', .36, 1], rubber: ['#0d0d10', .8, 0],
  brass: [GOLD, .24, 1], brassdark: ['#8a6029', .36, 1], steel: ['#9b9da2', .26, 1, 0, 0, PAT.brushed],
  lamp: ['#ffcf8c', .4, 0, 0, .9], lampcool: ['#ffd9a0', .4, 0, 0, .8], screen: ['#ffb45a', .3, 0, 0, .25], glass: ['#ffe9c8', .06, 0], glassmint: ['#ffdfae', .06, 0, .12],
  wood: ['#4a2716', .24, 0, 0, 0, PAT.grainX], wooddark: ['#24140f', .26, 0, 0, 0, PAT.grainX], fabric: ['#6a1a24', .8, 0, 0, 0, PAT.leather], fabric2: ['#1c2b4c', .8, 0, 0, 0, PAT.leather], suit: ['#1d1c22', .5, 0], suit2: [GOLD, .3, 1],
  leaf: ['#3f8040', .5, 0], leaf2: ['#7fae4c', .5, 0], leaf3: ['#23573a', .55, 0], stem: ['#5a4a2c', .8, 0], soil: ['#1c1512', .95, 0], terracotta: [BLK, .26, .1], flower: ['#f0dcc0', .7, 0],
  paper: ['#ecdfc4', .85, 0], book1: ['#6a1a24', .6, 0], book2: ['#1c2b4c', .6, 0], book3: [GOLD, .4, .8], book4: ['#2c4a3a', .6, 0],
  ceramic: MARBLE, tile: MARBLE, plaster: MARBLE, concrete: ['#26252d', .5, 0], hull: ['#0f0f13', .35, .4],
};
const CREAM = '#efdfc0', BLACK = '#121113', VERM = '#dc3212';
const INK: Record<string, M> = {
  enamel: [CREAM, .75, 0], enamel2: ['#e2cfaa', .75, 0], graphite: [BLACK, .7, 0], graphite2: [VERM, .7, 0], rubber: ['#0b0b0c', .85, 0],
  brass: [VERM, .6, 0], brassdark: ['#a02209', .7, 0], steel: ['#1b1a1c', .5, .2],
  lamp: ['#fff0d0', .4, 0, 0, .9], lampcool: ['#fff0d0', .4, 0, 0, .9], screen: ['#efdfc0', .3, 0, 0, .25], glass: ['#f4ead2', .06, 0], glassmint: ['#a8f5dc', .06, 0, .12],
  wood: ['#4a2114', .7, 0, 0, 0, PAT.grainX], wooddark: ['#1c1412', .7, 0], fabric: [VERM, .85, 0], fabric2: ['#19181a', .85, 0], suit: ['#1a191b', .8, 0], suit2: [VERM, .75, 0],
  leaf: ['#151416', .8, 0], leaf2: ['#c42c0f', .8, 0], leaf3: ['#0c0c0d', .85, 0], stem: ['#1b1614', .85, 0], soil: ['#0d0c0c', .95, 0], terracotta: [CREAM, .8, 0], flower: [VERM, .7, 0],
  paper: ['#f4e7cb', .85, 0], book1: [VERM, .75, 0], book2: [BLACK, .75, 0], book3: [CREAM, .75, 0], book4: ['#3a2a24', .75, 0],
  ceramic: [CREAM, .75, 0], tile: [CREAM, .7, 0], plaster: ['#e6d4b0', .85, 0], concrete: ['#38342f', .85, 0], hull: [BLACK, .6, 0],
};
export const PALETTE: Record<Look, Record<string, M>> = { meridian: { ...FIXED, ...MERIDIAN }, bureau: { ...FIXED, ...BUREAU }, tidal: { ...FIXED, ...TIDAL }, ink: { ...FIXED, ...INK } };

/** exceptions for single parts: [name prefix, material, replacement] */
export const EXCEPT: Record<Look, [string, string, M][]> = {
  meridian: [
    ['cube.', 'graphite2', [GOLD, .26, 1]], ['cube.', 'enamel', CERAMIC], ['lens.', 'enamel2', [BLK, .24, .1]], ['lens.', 'graphite2', [GOLD, .26, 1]], ['button.', 'graphite2', [GOLD, .28, 1]], ['button.plate', 'enamel', CERAMIC], ['pedestal.', 'enamel', CERAMIC],
    ['sentry.', 'enamel2', CERAMIC], ['sentry.', 'graphite2', [GOLD, .26, 1]], ['relay.base', 'enamel', [GOLD, .24, 1]], ['exit.door', 'enamel', CERAMIC], ['exit.shell', 'enamel2', CERAMIC], ['exit.shell', 'graphite2', [GOLD, .26, 1]], ['pad.tongue', 'graphite2', ['#0c0c0f', .3, .3]], ['avatar.head', 'enamel', CERAMIC], ['prop.chair', 'enamel', [GOLD, .26, 1]], ['prop.clock', 'enamel', CERAMIC],
  ],
  bureau: [
    ['cube.', 'graphite2', ['#cf4316', .3, 0]], ['lens.', 'graphite2', ['#cf4316', .3, 0]], ['lens.', 'enamel2', ['#2a2b2e', .4, .4]], ['sentry.', 'enamel', ['#cf4316', .28, 0]], ['button.', 'graphite2', ['#3a3532', .5, .2]], ['prop.plant', 'brass', ['#cf4316', .4, 0]],
  ],
  tidal: [['prop.loom_wheel', 'brass', ['#8e2018', .38, 0, 0, 0, PAT.worn]], ['button.plate', 'enamel', ['#8e2018', .36, 0, 0, 0, PAT.worn]], ['cube.', 'enamel', ['#4f9282', .36, .1, 0, 0, PAT.worn]], ['cube.', 'graphite2', ['#ab7e3c', .3, 1, 0, 0, PAT.aged]], ['lens.', 'enamel2', ['#1f3966', .34, .1, 0, 0, PAT.worn]], ['exit.', 'enamel', ['#3b2a22', .4, 0, 0, 0, PAT.grainY]]],
  ink: [['lens.', 'enamel2', [BLACK, .6, 0]], ['exit.', 'enamel2', [VERM, .7, 0]], ['door', 'enamel', [VERM, .7, 0]], ['door', 'brass', [CREAM, .7, 0]], ['sentry.', 'enamel', [BLACK, .6, 0]]],
};
