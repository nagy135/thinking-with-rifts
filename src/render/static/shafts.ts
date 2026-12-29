// Light shafts: thin additive sheets that hang from every opening the sun comes through, along the sun, down to the first solid cell.
// One draw call without textures. The stripes are the panes of the opening.
import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Mesh, ShaderMaterial } from 'three';
import type { LevelBuilder } from '../../level/builder';
import type { LevelDef, Vec3 } from '../../level/types';
import { levelUniforms } from './materials';
import { cross, dot, isOpening, type StaticMesh } from './mesher';
import { FOG_PARS } from './probe';
import { SURFACE_PARS } from './surface.glsl';

const STRENGTH = { bureau: 0.0036, tidal: 0.0110, ink: 0, meridian: 0.0042 }, STRIP = 2;

export function createShafts(m: StaticMesh, L: LevelBuilder, def: LevelDef): Mesh | null {
  const sun = def.theme.sun, k = STRENGTH[def.theme.look]; if (!sun || !k) return null;
  const s = Math.hypot(...sun.dir), d = sun.dir.map((v) => v / s) as Vec3, pos: number[] = [], nor: number[] = [], q4: number[] = [], idx: number[] = [];
  const reach = (p: Vec3) => { for (let t = 0.3; t < 45; t += 0.3) if (L.isSolid(Math.floor(p[0] + d[0] * t), Math.floor(p[1] + d[1] * t), Math.floor(p[2] + d[2] * t))) return t; return 45; };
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
    name: 'static-shafts', transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { ...levelUniforms, uK: { value: k }, /** metres until a shaft is there: windows of the station stay clear */ uFade: { value: def.theme.look === 'meridian' ? 5 : 1 } },
    vertexShader: /* glsl */`attribute vec4 aQ; varying vec3 vW; varying vec3 vN; varying vec4 vQ; void main() { vW = position; vN = normal; vQ = aQ; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`uniform vec3 uSunCol; uniform float uK, uFade; varying vec3 vW; varying vec3 vN; varying vec4 vQ;
    ${SURFACE_PARS}${FOG_PARS}
    void main() {
      vec3 V = vW - cameraPosition; float D = length(V), face = smoothstep(0.12, 0.65, abs(dot(V / D, vN))), P = vQ.w > 0.5 ? uMull.y : uMull.x, x = abs(mod(vQ.x + P * 0.5, P) - P * 0.5), blur = 0.10 + vQ.y * 0.03;
      float panes = mix(0.45, 1.0, smoothstep(0.0, blur + 0.12, x)), a = uK * face * panes * exp(-vQ.y * 0.055) * smoothstep(0.0, uFade, vQ.y) * smoothstep(0.0, 0.5, vQ.z + 0.05) * smoothstep(0.6, 5.0, D) * (1.0 - fogAmount(vW)) * (0.8 + 0.2 * sin(vQ.x * 2.3 + uTime * 0.21) * sin(vQ.x * 0.9 - uTime * 0.13));
      gl_FragColor = vec4(uSunCol * a, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const o = new Mesh(g, mat); o.name = 'static-shafts'; o.renderOrder = 1; o.matrixAutoUpdate = false; return o;
}
