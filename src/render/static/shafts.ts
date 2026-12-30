// Light shafts: thin additive sheets that hang from every opening the sun comes through, along the sun, down to the first solid cell.
// One draw call without textures. The stripes are the panes of the opening.
import { AdditiveBlending, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, DstAlphaFactor, Mesh, OneFactor, ShaderMaterial, ZeroFactor } from 'three';
import type { LevelBuilder } from '../../level/builder';
import type { LevelDef, Vec3 } from '../../level/types';
import { levelUniforms } from './materials';
import { cross, dot, isOpening, type Quad, type StaticMesh } from './mesher';
import { FOG_PARS } from './probe';
import { SURFACE_PARS } from './surface.glsl';

const STRENGTH = { bureau: 0.0036, tidal: 0.0110, ink: 0, meridian: 0.0060 }, STRIP = 2;

export function createShafts(m: StaticMesh, L: LevelBuilder, def: LevelDef): Mesh | null {
  const sun = def.theme.sun, k = STRENGTH[def.theme.look]; if (!sun || !k) return null;
  const s = Math.hypot(...sun.dir), d = sun.dir.map((v) => v / s) as Vec3, pos: number[] = [], nor: number[] = [], q4: number[] = [], idx: number[] = [];
  const FAR = 130; // longer than any chamber: a sheet that stops in the air shows as a hard edge across the room
  const reach = (p: Vec3) => { for (let t = 0.3; t < FAR; t += 0.3) if (L.isSolid(Math.floor(p[0] + d[0] * t), Math.floor(p[1] + d[1] * t), Math.floor(p[2] + d[2] * t))) return t; return FAR; };
  if (def.theme.look === 'meridian') return beams(m.quads.filter((q) => isOpening(q) && dot(q.n, d) >= 0.15), d, reach, k);
  for (const q of m.quads) {
    if (!isOpening(q) || dot(q.n, d) < 0.15) continue;
    for (const [a, wa, b, wb, pitch] of [[q.u, q.w, q.v, q.h, 0], [q.v, q.h, q.u, q.w, 1]] as [Vec3, number, Vec3, number, number][]) {
      const c = cross(a, d), l = Math.hypot(...c); if (l < 0.3) continue; const n = Math.min(4, Math.max(1, Math.round(wb / 3.5))), strips = Math.max(1, Math.round(wa / STRIP)), w = wa / strips;
      for (let i = 0; i < n; i++) for (let j = 0; j < strips; j++) {
        const at = (x: number): Vec3 => [0, 1, 2].map((e) => q.o[e] + b[e] * (i + 0.5) / n * wb + a[e] * x) as Vec3, len = reach(at((j + 0.5) * w).map((v, e) => v + q.n[e] * 0.05) as Vec3); if (len < 1.5) continue;
        const o = pos.length / 3; idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
        for (const [x, t] of [[j * w, 0], [(j + 1) * w, 0], [(j + 1) * w, len], [j * w, len]]) { const p = at(x); pos.push(p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t); nor.push(c[0] / l, c[1] / l, c[2] / l); q4.push(x, t, Math.min(wa - x, x), pitch); }
      }
    }
  }
  if (!idx.length) return null;
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('aQ', new BufferAttribute(new Float32Array(q4), 4)); g.setIndex(idx);
  const mat = new ShaderMaterial({
    name: 'static-shafts', transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { ...levelUniforms, uK: { value: k } },
    vertexShader: /* glsl */`attribute vec4 aQ; varying vec3 vW; varying vec3 vN; varying vec4 vQ; void main() { vW = position; vN = normal; vQ = aQ; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`uniform vec3 uSunCol; uniform float uK; varying vec3 vW; varying vec3 vN; varying vec4 vQ;
    ${SURFACE_PARS}${FOG_PARS}
    void main() {
      vec3 V = vW - cameraPosition; float D = length(V), face = smoothstep(0.12, 0.65, abs(dot(V / D, vN))), P = vQ.w > 0.5 ? uMull.y : uMull.x, x = abs(mod(vQ.x + P * 0.5, P) - P * 0.5), blur = 0.10 + vQ.y * 0.03;
      float panes = mix(0.45, 1.0, smoothstep(0.0, blur + 0.12, x)), a = uK * face * panes * exp(-vQ.y * 0.055) * smoothstep(0.0, 1.0, vQ.y) * smoothstep(0.0, 0.5, vQ.z + 0.05) * smoothstep(0.6, 5.0, D) * (1.0 - fogAmount(vW)) * (0.8 + 0.2 * sin(vQ.x * 2.3 + uTime * 0.21) * sin(vQ.x * 0.9 - uTime * 0.13));
      gl_FragColor = vec4(uSunCol * a, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const o = new Mesh(g, mat); o.name = 'static-shafts'; o.renderOrder = 1; o.matrixAutoUpdate = false; return o;
}

// Station: a few broad, soft beams per window instead of one streak per bar. They gather towards the floor and never lie on a window: openings leave alpha 0 in the picture (void.ts), and the beams are scaled by it.
const REST = 0.10, SHEET = 7;
function beams(quads: Quad[], d: Vec3, reach: (p: Vec3) => number, k: number): Mesh | null {
  // panes of one window: openings in the same plane that touch
  const wins: { q: Quad; quads: Quad[]; lo: [number, number]; hi: [number, number] }[] = [];
  const span = (f: Quad, q: Quad): [number, number, number, number] => { const e = q.o.map((v, i) => v - f.o[i]) as Vec3, ends = [e, e.map((v, i) => v + q.u[i] * q.w + q.v[i] * q.h) as Vec3], U = ends.map((p) => dot(p, f.u)), V = ends.map((p) => dot(p, f.v)); return [Math.min(...U), Math.max(...U), Math.min(...V), Math.max(...V)]; };
  const near = (a: (typeof wins)[number], b: (typeof wins)[number]) => { if (dot(a.q.n, b.q.n) < 0.99 || Math.abs(dot(b.q.o.map((v, i) => v - a.q.o[i]) as Vec3, a.q.n)) > 0.05) return false; const s = b.quads.map((q) => span(a.q, q)); return s.some(([x0, x1, y0, y1]) => x0 < a.hi[0] + 0.3 && x1 > a.lo[0] - 0.3 && y0 < a.hi[1] + 0.3 && y1 > a.lo[1] - 0.3); };
  for (const q of quads) {
    let w: (typeof wins)[number] = { q, quads: [q], lo: [0, 0], hi: [q.w, q.h] };
    for (let i = wins.length - 1; i >= 0; i--) if (near(w, wins[i])) { w = { ...w, quads: [...w.quads, ...wins[i].quads] }; wins.splice(i, 1); for (const o of w.quads) { const [x0, x1, y0, y1] = span(w.q, o); w.lo = [Math.min(w.lo[0], x0), Math.min(w.lo[1], y0)]; w.hi = [Math.max(w.hi[0], x1), Math.max(w.hi[1], y1)]; } }
    wins.push(w);
  }
  const pos: number[] = [], nor: number[] = [], aQ: number[] = [], idx: number[] = [];
  for (const { q, quads: panes, lo, hi } of wins) {
    const W = hi[0] - lo[0], H = hi[1] - lo[1], O = q.o.map((v, i) => v + q.u[i] * lo[0] + q.v[i] * lo[1]) as Vec3; if (Math.min(W, H) < 1) continue;
    for (const [a, wa, b, wb] of [[q.u, W, q.v, H], [q.v, H, q.u, W]] as [Vec3, number, Vec3, number][]) {
      const c = cross(a, d), l = Math.hypot(...c); if (l < 0.3) continue; const n = Math.min(2, Math.max(1, Math.round(wb / SHEET))), strips = Math.max(1, Math.round(wa / STRIP)), w = wa / strips;
      for (let i = 0; i < n; i++) for (let j = 0; j < strips; j++) {
        const at = (x: number): Vec3 => O.map((v, e) => v + b[e] * (i + 0.5) / n * wb + a[e] * x) as Vec3, mid = at((j + 0.5) * w);
        if (!panes.some((p) => { const [x0, x1, y0, y1] = span(p, { ...p, o: mid, w: 0, h: 0 }); return x0 > -0.1 && x1 < p.w + 0.1 && y0 > -0.1 && y1 < p.h + 0.1; })) continue;
        const len = reach(mid.map((v, e) => v + q.n[e] * 0.05) as Vec3); if (len < 3) continue;
        const o = pos.length / 3; idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
        for (const [x, t] of [[j * w, 0], [(j + 1) * w, 0], [(j + 1) * w, len], [j * w, len]]) { const p = at(x); pos.push(p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t); nor.push(c[0] / l, c[1] / l, c[2] / l); aQ.push(x + i * 11.3, t / len, Math.min(wa - x, x), len); }
      }
    }
  }
  if (!idx.length) return null;
  const g = new BufferGeometry(); for (const [name, data, size] of [['position', pos, 3], ['normal', nor, 3], ['aQ', aQ, 4]] as [string, number[], number][]) g.setAttribute(name, new BufferAttribute(new Float32Array(data), size)); g.setIndex(idx);
  const mat = new ShaderMaterial({
    name: 'static-shafts', transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: DstAlphaFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor, uniforms: { ...levelUniforms, uK: { value: k } },
    vertexShader: /* glsl */`attribute vec4 aQ; varying vec3 vW, vN; varying vec4 vQ; void main() { vW = position; vN = normal; vQ = aQ; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`uniform vec3 uSunCol; uniform float uK; varying vec3 vW, vN; varying vec4 vQ;
    ${SURFACE_PARS}${FOG_PARS}
    void main() {
      vec3 V = vW - cameraPosition; float D = length(V); V /= D; float face = smoothstep(0.10, 0.70, abs(dot(V, vN)));
      float x = vQ.x + sin(uTime * 0.05) * 0.3, broad = smoothstep(-0.5, 1.5, sin(x * 1.05) + 0.7 * sin(x * 0.47 + 1.3)), low = mix(${REST.toFixed(2)}, 1.0, smoothstep(0.1, 0.85, vQ.y));
      float a = uK * face * (0.15 + 0.85 * broad) * low * smoothstep(0.0, 2.5, (1.0 - vQ.y) * vQ.w) * smoothstep(0.0, 1.6, vQ.z) * smoothstep(0.6, 6.0, D) * (1.0 - fogAmount(vW));
      gl_FragColor = vec4(uSunCol * a, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const o = new Mesh(g, mat); o.name = 'static-shafts'; o.renderOrder = 1; o.matrixAutoUpdate = false; return o;
}
