// Pictograms and level numbers, inked onto the walls. One canvas atlas, one draw call.
import { currentLook } from './kit';
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, Quaternion, SphericalHarmonics3, SRGBColorSpace, Vector3 } from 'three';
import { FOG_PARS, fogUniforms } from '../static/probe';
import { RIFTABLE, type SignDef } from '../../level/types';
import type { EntityState, WorldView } from '../../sim/state';
import type { StaticWorld } from '../contracts';
import { probe } from './batch';

type C = CanvasRenderingContext2D;
// Icon grid is 100 x 100, stroke 7, round caps, one gap ("needle eye") per outline as the family trait.
const line = (c: C, ...p: number[]) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const circ = (c: C, x: number, y: number, r: number, a = 0, b = Math.PI * 2) => { c.beginPath(); c.arc(x, y, r, a, b); c.stroke(); };
const dot = (c: C, x: number, y: number, r: number) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
const poly = (c: C, ...p: number[]) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
const arrow = (c: C, x: number, y: number, a: number, s = 9) => { c.save(); c.translate(x, y); c.rotate(a); poly(c, s, 0, -s * .8, -s, -s * .4, 0, -s * .8, s); c.restore(); };
const oval = (c: C, x: number, y: number, w: number, h: number, dash = false) => { if (dash) c.setLineDash([8, 9]); c.beginPath(); c.ellipse(x, y, w, h, 0, -1.2, Math.PI * 2 - 1.5); c.stroke(); c.setLineDash([]); };
const man = (c: C, x: number, y: number, s = 1, a = 0) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); dot(c, 0, -22, 7); c.lineWidth = 7; line(c, 0, -11, 0, 5, -8, 22); line(c, 0, 5, 8, 22); line(c, -11, -2, 0, -9, 11, -2); c.restore(); };
const bob = (c: C, x: number, y: number, s = 1, a = 0) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); c.lineWidth = 4; line(c, 0, -34, 0, -8); poly(c, -11, -8, 11, -8, 11, 2, 0, 24, -11, 2); c.restore(); };
const cube = (c: C, x: number, y: number, r: number) => { c.beginPath(); c.roundRect(x - r, y - r, r * 2, r * 2, r * .28); c.stroke(); };
const ICONS: Record<string, (c: C) => void> = {
  rift: (c) => { oval(c, 28, 50, 16, 32); oval(c, 72, 50, 16, 32, true); arrow(c, 52, 50, 0); },
  rifts: (c) => ICONS.rift(c),
  cube: (c) => { cube(c, 50, 50, 30); circ(c, 50, 50, 15); bob(c, 50, 54, .42); },
  lens: (c) => { cube(c, 50, 50, 26); line(c, 4, 62, 30, 56); line(c, 50, 50, 96, 50); poly(c, 50, 36, 62, 60, 38, 60); },
  button: (c) => { line(c, 12, 78, 88, 78); c.fillRect(26, 62, 48, 9); cube(c, 50, 32, 15); arrow(c, 50, 56, Math.PI / 2, 6); },
  fling: (c) => { line(c, 10, 10, 10, 88, 26, 88); line(c, 74, 58, 92, 58, 92, 88); c.setLineDash([7, 9]); c.beginPath(); c.moveTo(22, 74); c.quadraticCurveTo(48, 2, 78, 44); c.stroke(); c.setLineDash([]); arrow(c, 80, 47, 1.05); man(c, 44, 24, .7, 1.1); },
  fall: (c) => { man(c, 50, 30, .9, .2); line(c, 30, 58, 30, 72); line(c, 70, 52, 70, 66); arrow(c, 50, 72, Math.PI / 2, 10); line(c, 14, 92, 86, 92); },
  acid: (c) => { c.beginPath(); for (let i = 0; i <= 40; i++) c.lineTo(8 + i * 2.1, 64 + Math.sin(i * .75) * 4); c.stroke(); line(c, 10, 84, 90, 84); man(c, 50, 38, .9, .35); circ(c, 78, 44, 4); circ(c, 24, 50, 3); },
  laser: (c) => { c.fillRect(6, 34, 16, 32); line(c, 22, 50, 74, 50); for (let i = 0; i < 6; i++) { const a = i * 1.047; line(c, 78 + Math.cos(a) * 9, 50 + Math.sin(a) * 9, 78 + Math.cos(a) * 17, 50 + Math.sin(a) * 17); } },
  bridge: (c) => { line(c, 8, 64, 92, 64); c.lineWidth = 4; for (let i = 0; i < 7; i++) line(c, 14 + i * 12, 70, 20 + i * 12, 78); man(c, 50, 36, .85); },
  cover: (c) => { man(c, 26, 52, 1); line(c, 8, 88, 92, 88); line(c, 54, 10, 54, 80); c.lineWidth = 4; for (let i = 0; i < 6; i++) line(c, 48, 14 + i * 12, 41, 20 + i * 12); c.lineWidth = 7; c.setLineDash([3, 11]); line(c, 96, 34, 72, 34); line(c, 96, 58, 72, 58); c.setLineDash([]); arrow(c, 68, 34, Math.PI, 7); arrow(c, 68, 58, Math.PI, 7); },
  funnel: (c) => { c.beginPath(); for (let i = 0; i <= 60; i++) c.lineTo(10 + i * 1.3, 50 + Math.sin(i * .5) * 26); c.stroke(); arrow(c, 93, 50, 0, 8); dot(c, 50, 50, 8); },
  pad: (c) => { line(c, 10, 84, 44, 84); line(c, 12, 80, 40, 66); c.setLineDash([7, 9]); c.beginPath(); c.moveTo(30, 60); c.quadraticCurveTo(52, -6, 82, 58); c.stroke(); c.setLineDash([]); arrow(c, 84, 62, 1.2); man(c, 54, 34, .6, .5); },
  spring: (c) => { line(c, 10, 86, 90, 86); c.beginPath(); c.arc(30, 78, 26, -2.4, -.4); c.stroke(); c.beginPath(); c.arc(66, 78, 34, -2.6, -.8); c.stroke(); dot(c, 84, 40, 9); },
  sentry: (c) => { circ(c, 50, 34, 17); dot(c, 50, 34, 6); line(c, 50, 52, 50, 60, 26, 90); line(c, 50, 60, 74, 90); line(c, 50, 60, 50, 86); },
  gravity: (c) => { bob(c, 28, 44, 1); bob(c, 66, 72, 1, -Math.PI / 2); c.beginPath(); c.arc(42, 72, 22, Math.PI * .55, Math.PI * .95); c.stroke(); },
  plumb: (c) => { bob(c, 50, 48, 1.4); c.lineWidth = 4; line(c, 14, 20, 86, 20); circ(c, 50, 48, 40, .5, Math.PI - .5); },
  down: (c) => ICONS.plumb(c),
  field: (c) => { c.lineWidth = 5; for (let i = 0; i < 5; i++) { c.beginPath(); for (let j = 0; j <= 20; j++) c.lineTo(26 + i * 12 + Math.sin(j * .5 + i) * 3, 10 + j * 4); c.stroke(); } line(c, 10, 8, 90, 8); },
  norift: (c) => { oval(c, 50, 50, 20, 36); line(c, 16, 84, 84, 16); },
  nocube: (c) => { cube(c, 50, 50, 24); line(c, 16, 84, 84, 16); },
  exit: (c) => { line(c, 40, 88, 14, 88, 14, 12, 62, 12, 62, 34); line(c, 62, 70, 62, 88); line(c, 34, 52, 80, 52); arrow(c, 86, 52, 0, 11); },
  arrow: (c) => { line(c, 12, 50, 74, 50); arrow(c, 80, 50, 0, 17); },
  arrow_right: (c) => ICONS.arrow(c),
  arrow_left: (c) => { c.translate(100, 100); c.rotate(Math.PI); ICONS.arrow(c); },
  arrow_up: (c) => { c.translate(0, 100); c.rotate(-Math.PI / 2); ICONS.arrow(c); },
  arrow_down: (c) => { c.translate(100, 0); c.rotate(Math.PI / 2); ICONS.arrow(c); },
  jump: (c) => { line(c, 8, 86, 34, 86); line(c, 66, 86, 92, 86); man(c, 50, 42, .9, .15); c.beginPath(); c.arc(50, 90, 34, -2.4, -.75); c.stroke(); },
  timer: (c) => { circ(c, 50, 54, 32, -1.2, 4.6); line(c, 50, 54, 50, 34); line(c, 50, 54, 64, 62); line(c, 42, 10, 58, 10); },
  cutbeam: (c) => { c.fillRect(4, 36, 12, 28); line(c, 16, 50, 34, 50); cube(c, 56, 50, 17); c.setLineDash([2, 11]); c.lineWidth = 4; line(c, 82, 50, 98, 50); },
  reverse: (c) => { line(c, 12, 34, 74, 34); arrow(c, 80, 34, 0, 13); line(c, 26, 68, 88, 68); arrow(c, 20, 68, Math.PI, 13); },
  relay: (c) => { circ(c, 50, 50, 24); line(c, 4, 50, 96, 50); dot(c, 50, 50, 9); },
  receiver: (c) => { circ(c, 72, 50, 22); dot(c, 72, 50, 8); line(c, 6, 50, 44, 50); arrow(c, 44, 50, 0, 7); },
  bodkin: (c) => { line(c, 88, 12, 38, 62); circ(c, 28, 72, 13); line(c, 10, 90, 18, 82); circ(c, 80, 20, 2); },
  danger: (c) => { c.lineJoin = 'round'; line(c, 50, 14, 90, 84, 10, 84, 46, 20); line(c, 50, 40, 50, 60); dot(c, 50, 72, 5); },
  logo: (c) => { circ(c, 50, 50, 38, -1.3, 4.7); line(c, 50, 4, 50, 58); poly(c, 40, 56, 60, 56, 60, 64, 50, 84, 40, 64); line(c, 22, 50, 34, 50); line(c, 66, 50, 78, 50); },
};
const ALIAS: [RegExp, string][] = [[/cut|block.*beam|beam.*block|shade/, 'cutbeam'], [/revers|swap|opposite/, 'reverse'], [/^no.?rift/, 'norift'], [/^no.?cube/, 'nocube'], [/portal|pair|link/, 'rift'], [/weight|box/, 'cube'], [/plate|press/, 'button'], [/momentum|speed|launch/, 'fling'], [/drop/, 'fall'], [/water|goo|toxic/, 'acid'], [/beam/, 'laser'], [/tractor|flow/, 'funnel'], [/bounce/, 'spring'], [/turret|theodolite/, 'sentry'], [/grav|turn|flip/, 'gravity'], [/curtain|null/, 'field'], [/lift|door/, 'exit'], [/clock|time|hold/, 'timer'], [/orthos|crest/, 'logo'], [/gun|tool|needle/, 'bodkin'], [/warn|hazard|caution/, 'danger'], [/up/, 'arrow_up'], [/left/, 'arrow_left'], [/right|forward/, 'arrow_right']];
export const SIGN_ICONS = Object.keys(ICONS);
const resolve = (n: string) => { const k = n.toLowerCase().replace(/[- ]/g, '_'); return ICONS[k] ? k : ALIAS.find(([r]) => r.test(k))?.[1] ?? null; };

export function buildSigns(signs: EntityState<SignDef>[], world: WorldView, stat: StaticWorld): Mesh | null {
  if (!signs.length) return null;
  // atlas rows of 512 px cells; text and level numbers may use wider cells
  const cv = document.createElement('canvas'), W = 2048, CELL = signs.length > 14 ? 256 : 512; cv.width = W; cv.height = W; const c = cv.getContext('2d')!;
  let cx = 0, cy = 0; const seen = new Map<string, { x: number; y: number; w: number; h: number }>();
  const pos: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [], X = new Vector3(), Y = new Vector3(), Z = new Vector3(), n = new Vector3(), tint = new Color(), sh = new SphericalHarmonics3(), q = new Quaternion();
  for (const e of signs) {
    const d = e.def, num = /^(number|level|no|num)$/.test(d.icon) || /^\d+$/.test(d.icon), txt = num ? (d.text ?? (/^\d+$/.test(d.icon) ? d.icon : String(world.def.index).padStart(2, '0'))) : d.text, ic = num ? null : resolve(d.icon);
    const key = `${ic}|${txt}|${num}`; let r = seen.get(key);
    if (!r) {
      const w = !num && txt && txt.length > 10 ? CELL * 2 : CELL; if (cx + w > W) { cx = 0; cy += CELL; } if (cy + CELL > W) { console.warn('props: sign atlas full'); cy = 0; }
      r = { x: cx, y: cy, w, h: CELL }; cx += w; seen.set(key, r);
      c.save(); c.translate(r.x, r.y); c.fillStyle = c.strokeStyle = '#fff'; c.lineCap = 'round'; c.lineJoin = 'round'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      if (num) {
        const s = CELL / 100; c.scale(s, s); c.font = '600 78px "Avenir Next", "Helvetica Neue", Arial, sans-serif'; c.fillText(txt!, 50, 70, 92); c.lineWidth = 1.6; line(c, 5, 80, 95, 80);
        if (Number(txt) === world.def.index) { c.font = '600 8.6px "Avenir Next", "Helvetica Neue", Arial, sans-serif'; if ('letterSpacing' in c) c.letterSpacing = '3.4px'; c.fillText('CHAMBER', 51.7, 91.5); } // a chamber number; a ruler belongs to a height
        else for (let i = 0; i <= 24; i++) line(c, 5 + i * 3.75, 80, 5 + i * 3.75, i % 6 ? (i % 3 ? 82.5 : 84.5) : 88); // ruler under the number
      } else {
        const lines = txt ? (txt.length > 24 ? [txt.slice(0, txt.lastIndexOf(' ', 26)), txt.slice(txt.lastIndexOf(' ', 26) + 1)] : [txt]) : [];
        const k = ic ? (lines.length ? .66 : .84) : 0, s = CELL * k / 100;
        if (ic) { c.save(); c.translate((w - CELL * k) / 2, lines.length ? CELL * .04 : CELL * .08); c.scale(s, s); c.lineWidth = 7; ICONS[ic](c); c.restore(); }
        c.font = `600 ${CELL * (ic ? .105 : .16)}px "Avenir Next", "Helvetica Neue", Arial, sans-serif`; lines.forEach((t, i) => c.fillText(t.toUpperCase(), w / 2, (ic ? CELL * .84 : CELL * .5) + i * CELL * .12, w * .94));
        if (!ic && !lines.length) { c.lineWidth = CELL * .05; cube(c, CELL / 2, CELL / 2, CELL * .3); }
      }
      c.restore();
    }
    q.copy(e.quat); X.set(1, 0, 0).applyQuaternion(q); Y.set(0, 1, 0).applyQuaternion(q); Z.set(0, 0, 1).applyQuaternion(q);
    const S = d.size ?? 1, hw = S * r.w / r.h / 2, b = pos.length / 3, back = n.copy(e.pos).addScaledVector(Z, .5);
    const bright = RIFTABLE[world.level.matAt(Math.floor(back.x), Math.floor(back.y), Math.floor(back.z), d.dir)];
    probe(stat, back, sh); sh.getIrradianceAt(Z, back); const st = currentLook() === 'meridian'; if (st && !bright) back.max(n.set(2.4, 2.2, 1.9)); // brass letters on black stone keep a little light of their own
    tint.set(st ? (bright ? '#2e1f0f' : num ? '#e3b565' : '#f2d9a6') : num ? (bright ? '#27404a' : '#e8eeec') : bright ? '#232c35' : '#dfe8e6'); tint.r *= back.x / Math.PI; tint.g *= back.y / Math.PI; tint.b *= back.z / Math.PI;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { n.copy(e.pos).addScaledVector(Z, .012).addScaledVector(X, i * hw).addScaledVector(Y, j * S / 2); pos.push(n.x, n.y, n.z); uv.push((r.x + (i + 1) / 2 * r.w) / W, 1 - (r.y + (1 - j) / 2 * r.h) / W); col.push(tint.r, tint.g, tint.b); }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.setIndex(idx);
  const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; t.minFilter = LinearMipmapLinearFilter; t.premultiplyAlpha = false;
  const m = new MeshBasicMaterial({ map: t, vertexColors: true, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, fogUniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp;\n${FOG_PARS}`).replace('#include <map_fragment>', 'diffuseColor.a *= texture2D(map, vMapUv).a * .92;').replace('#include <opaque_fragment>', 'outgoingLight = applyFog(outgoingLight, vWp);\n#include <opaque_fragment>'); };
  const mesh = new Mesh(g, m); mesh.renderOrder = 2; mesh.frustumCulled = false; return mesh;
}
