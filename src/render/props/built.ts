// Pieces whose size is chosen by the level, built at load time in the same style as the Blender kit.
import { BufferGeometry, ExtrudeGeometry, Path, Shape as S2 } from 'three';
import { Shape } from './kit';

/** Half a shutter: spans x 0..w from the meeting edge, y centred, front +z. The edge is a zip of brass teeth. */
export function doorLeaf(w: number, h: number, d: number): BufferGeometry {
  const s = new Shape(), e = .13, n = Math.max(1, Math.round((h - .3) / .62)), ph = (h - .24) / n;
  s.box(w - .02, h - .02, d * .5, 'graphite', [w / 2 + .01, 0, 0], undefined, .01);
  for (const f of [1, -1]) {
    for (let i = 0; i < n; i++) s.box(w - e - .1, ph - .035, d * .28, 'enamel', [e + (w - e) / 2 - .02, -h / 2 + .12 + ph * (i + .5), f * d * .3], undefined, .03);
    s.box(.02, h - .3, .02, 'signal', [e - .025, 0, f * d * .27], undefined, .008);
  }
  const teeth = Math.max(4, Math.round(h / .16)); for (let i = 0; i < teeth; i++) s.box(.07, h / teeth * .46, d * .7, 'brass', [.035 + (i % 2 ? .0 : .012), -h / 2 + h / teeth * (i + .5), 0], undefined, .012);
  s.box(w, .09, d * .9, 'graphite2', [w / 2, h / 2 - .045, 0], undefined, .015).box(w, .09, d * .9, 'graphite2', [w / 2, -h / 2 + .045, 0], undefined, .015);
  return s.done();
}

/** Fittings of a moving block (the body itself is a surface box in the level material): brass edges and signal marks, kept to the corners so a rift never touches them. */
export function moverTrim([w, h, d]: readonly [number, number, number]): BufferGeometry {
  const s = new Shape(), e = Math.min(.07, Math.min(w, h, d) * .3), o = .004, l = Math.min(.55, h * .3), t = Math.min(.03, e * .5), thin = Math.min(w, d) < .5;
  for (const x of [1, -1]) for (const z of [1, -1]) {
    s.box(e, h + o * 2, e, 'brass', [x * (w / 2 - e / 2 + o), 0, z * (d / 2 - e / 2 + o)], undefined, .012);
    if (h > .5) for (const y of [1, -1]) {
      if (w > .5) s.box(t, l, .012, 'signal', [x * (w / 2 - e - .06), y * (h / 2 - l / 2 - .08), z * (d / 2 + .002)], undefined, .004);
      if (d > .5) s.box(.012, l, t, 'signal', [x * (w / 2 + .002), y * (h / 2 - l / 2 - .08), z * (d / 2 - e - .06)], undefined, .004);
    } else if (!thin) s.box(Math.min(.5, w * .3), h * .25, .012, 'signal', [x * (w / 2 - .4), 0, z * (d / 2 + .002)], undefined, .004);
  }
  return s.done();
}

export const GLYPHS = 8;
/** Pairing plaque: enamel disc with a lit mark, r = 0.14, faces +z. */
export function glyph(i: number): BufferGeometry {
  const s = new Shape(); s.cyl(.145, .135, .02, 'graphite', [0, 0, .01]).ring(.138, .008, 'brass', [0, 0, .018]);
  const sh = new S2(), reg = (n: number, r: number, rot = Math.PI / 2, inner = 0) => { const m = inner ? n * 2 : n; for (let k = 0; k <= m; k++) { const a = rot + k / m * Math.PI * 2, q = inner && k % 2 ? inner : r; if (k) sh.lineTo(Math.cos(a) * q, Math.sin(a) * q); else sh.moveTo(Math.cos(a) * q, Math.sin(a) * q); } };
  const hole = (r: number) => { const p = new Path(); p.absarc(0, 0, r, 0, Math.PI * 2, true); sh.holes.push(p); };
  if (i === 0) { sh.absarc(0, 0, .085, 0, Math.PI * 2, false); hole(.045); } else if (i === 1) reg(3, .1); else if (i === 2) reg(4, .095, Math.PI / 4); else if (i === 3) reg(4, .095, 0, .036); else if (i === 4) reg(5, .1, Math.PI / 2, .042); else if (i === 5) { sh.moveTo(-.09, -.03); sh.lineTo(.09, -.03); sh.lineTo(.09, .03); sh.lineTo(-.09, .03); } else if (i === 6) { reg(6, .092); hole(.05); } else { sh.moveTo(0, .1); sh.lineTo(.04, .02); sh.lineTo(.0, -.1); sh.lineTo(-.04, .02); }
  const g = new ExtrudeGeometry(sh, { depth: .012, bevelEnabled: false, curveSegments: 24 }); g.deleteAttribute('uv'); return s.put(g, 'signal', [0, 0, .018]).done();
}
