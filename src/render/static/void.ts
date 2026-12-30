// Openings: `void` faces are windows, big `glow` faces on ceilings are skylights. The face hides everything behind it and draws the sky
// along the view ray, behind bars that stand on the world grid (the same bars shade the sunlight on the floor, see looks/openings.ts).
import { BufferAttribute, BufferGeometry, ShaderMaterial } from 'three';
import type { LevelDef } from '../../level/types';
import { windowsOf } from './looks/openings';
import { domeShader } from '../view/sky';
import { levelUniforms } from './materials';
import { BACK, isOpening, type StaticMesh } from './mesher';
import { BACK_STEP, FOG_PARS } from './probe';
import { SURFACE_PARS } from './surface.glsl';

export function openingGeometry(m: StaticMesh): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], tan: number[] = [], rect: number[] = [], sky: number[] = [], idx: number[] = [];
  const { of } = windowsOf(m.quads, isOpening);
  for (const [i0, q] of m.quads.entries()) if (isOpening(q)) {
    const b = pos.length / 3; idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { for (let k = 0; k < 3; k++) pos.push(q.o[k] + q.u[k] * q.w * i + q.v[k] * q.h * j); nor.push(...q.n); tan.push(...q.u); rect.push(q.w * i, q.h * j, q.w, q.h); sky.push(q.sky ? 1 : 0, of[i0]); }
  }
  const g = new BufferGeometry(), a = (n: string, v: number[], s: number) => g.setAttribute(n, new BufferAttribute(new Float32Array(v), s));
  a('position', pos, 3); a('normal', nor, 3); a('aTan', tan, 3); a('aRect', rect, 4); a('aSky', sky, 2); g.setIndex(idx); return g;
}

export function openingMaterial(def: LevelDef): ShaderMaterial {
  const dome = domeShader(def), ink = def.theme.look === 'ink', station = def.theme.look === 'meridian';
  // the sky shader becomes a function here: its varying turns into a global, uniforms that SURFACE_PARS declares too are dropped
  const frag = dome.fragmentShader.replace(/varying\s+vec3\s+vDir\s*;/, 'vec3 vDir;').replace(/void\s+main\s*\(\s*\)/, 'void skyMain()')
    .replace(/uniform\s+float\s+([^;]*)\buTime\b\s*,?([^;]*);/g, (_, x: string, y: string) => { const l = (x + y).replace(/,\s*$/, '').trim(); return l ? `uniform float ${l};` : ''; });
  return new ShaderMaterial({
    name: 'static-void', uniforms: { ...levelUniforms, ...dome.uniforms }, defines: ink ? { INK: '' } : station ? { STATION: '' } : {}, vertexShader: /* glsl */`
    attribute vec3 aTan; attribute vec4 aRect; attribute vec2 aSky; varying vec3 vW; varying vec3 vN; varying vec3 vT; varying vec4 vR; flat varying vec2 vSky;
    void main() { vW = (modelMatrix * vec4(position, 1.0)).xyz; vN = normal; vT = aTan; vR = aRect; vSky = aSky; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); gl_Position.z += ${BACK.grid.toFixed(1)} * ${BACK_STEP} * gl_Position.w; }`,
    fragmentShader: /* glsl */`${SURFACE_PARS}${FOG_PARS}${frag}${station ? '\n    uniform vec3 uSkyT, uSkyB;' : ''}
    varying vec3 vW; varying vec3 vN; varying vec3 vT; varying vec4 vR; flat varying vec2 vSky;
    void main() {
      vec3 V = normalize(vW - cameraPosition), N = normalize(vN), T = normalize(vT), B = cross(N, T); vec2 p = vR.xy, e = min(p, vR.zw - p), fw = fwidth(vR.xy) + 1e-4; float d = min(e.x, e.y), f = max(fw.x, fw.y);
      vec3 w3 = fwidth(vW) + 1e-4, an = abs(N); vec2 s = vec2(dot(V, T), dot(V, B)) / max(-dot(V, N), 0.06);
    #ifdef INK
      if (vSky.x > 0.5) {
        // skylight as printed paper: flat cream, black bars
        vec2 g = abs(mod(vW.xz + 1.0, 2.0) - 1.0); float bar = max(max(band(g.x, 0.045, w3.x), band(g.y, 0.045, w3.z)), 1.0 - above(d - 0.10, f)); gl_FragColor = vec4(applyFog(mix(vec3(0.98, 0.82, 0.60), vec3(0.012), bar), vW), 1.0);
      } else {
        vDir = V; skyMain(); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.010), 1.0 - above(d - 0.07, f));
      }
    #elif defined(STATION)
      // nothing lies between the eye and space: no fog, no veil. Few black ribs with brass beads, 22 cm deep, in a frame 60 cm deep
      vDir = V; skyMain(); vec3 sky = gl_FragColor.rgb, deep = vW + (T * s.x + B * s.y) * 0.22; vec2 w = an.x > 0.5 ? w3.zy : an.y > 0.5 ? w3.xz : w3.xy; int id = int(vSky.y + 0.5);
      vec2 q0 = an.x > 0.5 ? vW.zy : an.y > 0.5 ? vW.xz : vW.xy, q1 = an.x > 0.5 ? deep.zy : an.y > 0.5 ? deep.xz : deep.xy, r0 = winRib(q0, w, id);
      float front = band(r0.x, 0.15, r0.y), flank = 1.0 - winPass(q1, w, id) * winPass((q0 + q1) * 0.5, w, id), e0 = winEdge(q0, id), frame = 1.0 - above(e0 - 0.14, f), wall = 1.0 - above(winEdge(q0 + (q1 - q0) * 2.7, id) - 0.14, f);
      float bead = max(band(r0.x - 0.115, 0.014, r0.y), band(r0.x, 0.028, r0.y)); bead = mix(bead, max(band(e0 - 0.10, 0.018, f), band(e0 - 0.03, 0.007, f)), frame);
      vec3 edge = uSkyT * 0.5 + uSkyB * 0.5, steel = vec3(0.020, 0.018, 0.020), brass = vec3(0.60, 0.375, 0.145);
      vec3 c = mix(sky, steel * 0.9 + edge * 0.30 + brass * 0.03, wall); c = mix(c, steel * 0.8 + edge * 0.22 + brass * 0.02, flank * (1.0 - wall)); front = max(front, frame); c = mix(c, mix(steel, brass * 0.62 + edge * 0.10, bead), front);
      gl_FragColor = vec4(c, 0.0); // alpha 0 keeps the sunbeams off the view, see shafts.ts
    #else
      vDir = V; skyMain(); vec3 sky = gl_FragColor.rgb; if (vSky.x > 0.5) sky = sky * 1.35 + 0.10;
      // bars 16 cm deep: the front edge, and the flank that shows when seen from the side
      vec3 deep = vW + (T * s.x + B * s.y) * 0.16; vec2 q0 = an.x > 0.5 ? vW.zy : an.y > 0.5 ? vW.xz : vW.xy, q1 = an.x > 0.5 ? deep.zy : an.y > 0.5 ? deep.xz : deep.xy, w = an.x > 0.5 ? w3.zy : an.y > 0.5 ? w3.xz : w3.xy;
      vec3 mid = mix(vW, deep, 0.5); vec2 qm = an.x > 0.5 ? mid.zy : an.y > 0.5 ? mid.xz : mid.xy;
      float front = 1.0 - panes(q0, w), flank = 1.0 - panes(q1, w) * panes(qm, w), frame = 1.0 - above(d - 0.10, f);
      vec2 o = max(vec2(0.10) - (p + s * 0.45), p + s * 0.45 - (vR.zw - 0.10)); float wall = clamp(max(o.x, o.y) / f + 0.5, 0.0, 1.0);
      vec3 lit = (uTop + uBottom) * 0.5, steel = uLook > 0.5 ? vec3(0.016, 0.024, 0.048) : vec3(0.055, 0.050, 0.046);
      vec3 c = mix(sky, steel * 0.7 + lit * vec3(0.16, 0.15, 0.13), wall); c = mix(c, steel + lit * 0.14, flank * (1.0 - wall)); c = mix(c, steel, max(front, frame));
      gl_FragColor = vec4(applyFog(c, vW), 1.0);
    #endif
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
}
