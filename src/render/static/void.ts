// Openings: `void` faces are windows, big `glow` faces on ceilings are skylights. The face hides everything behind it and draws the sky
// along the view ray, behind bars that stand on the world grid (the same bars shade the sunlight on the floor, see looks/openings.ts).
import { BufferAttribute, BufferGeometry, ShaderMaterial } from 'three';
import type { LevelDef } from '../../level/types';
import { domeShader } from '../view/sky';
import { levelUniforms } from './materials';
import { isOpening, type StaticMesh } from './mesher';
import { FOG_PARS } from './probe';
import { SURFACE_PARS } from './surface.glsl';

export function openingGeometry(m: StaticMesh): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], tan: number[] = [], rect: number[] = [], sky: number[] = [], idx: number[] = [];
  for (const q of m.quads) if (isOpening(q)) {
    const b = pos.length / 3; idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { for (let k = 0; k < 3; k++) pos.push(q.o[k] + q.u[k] * q.w * i + q.v[k] * q.h * j); nor.push(...q.n); tan.push(...q.u); rect.push(q.w * i, q.h * j, q.w, q.h); sky.push(q.sky ? 1 : 0); }
  }
  const g = new BufferGeometry(), a = (n: string, v: number[], s: number) => g.setAttribute(n, new BufferAttribute(new Float32Array(v), s));
  a('position', pos, 3); a('normal', nor, 3); a('aTan', tan, 3); a('aRect', rect, 4); a('aSky', sky, 1); g.setIndex(idx); return g;
}

export function openingMaterial(def: LevelDef): ShaderMaterial {
  const dome = domeShader(def), ink = def.theme.look === 'ink', frag = dome.fragmentShader.replace('varying vec3 vDir;', 'vec3 vDir;').replace('uniform float uTime, uLook, uOpenAir;', 'uniform float uLook, uOpenAir;').replace(/void\s+main\s*\(\s*\)/, 'void skyMain()');
  return new ShaderMaterial({
    name: 'static-void', uniforms: { ...levelUniforms, ...dome.uniforms }, defines: ink ? { INK: '' } : {}, vertexShader: /* glsl */`
    attribute vec3 aTan; attribute vec4 aRect; attribute float aSky; varying vec3 vW; varying vec3 vN; varying vec3 vT; varying vec4 vR; flat varying float vSky;
    void main() { vW = (modelMatrix * vec4(position, 1.0)).xyz; vN = normal; vT = aTan; vR = aRect; vSky = aSky; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
    fragmentShader: /* glsl */`${SURFACE_PARS}${FOG_PARS}${frag}
    varying vec3 vW; varying vec3 vN; varying vec3 vT; varying vec4 vR; flat varying float vSky;
    void main() {
      vec3 V = normalize(vW - cameraPosition), N = normalize(vN), T = normalize(vT), B = cross(N, T); vec2 p = vR.xy, e = min(p, vR.zw - p), fw = fwidth(vR.xy) + 1e-4; float d = min(e.x, e.y), f = max(fw.x, fw.y);
      vec3 w3 = fwidth(vW) + 1e-4, an = abs(N); vec2 s = vec2(dot(V, T), dot(V, B)) / max(-dot(V, N), 0.06);
    #ifdef INK
      if (vSky > 0.5) {
        // skylight as printed paper: flat cream, black bars
        vec2 g = abs(mod(vW.xz + 1.0, 2.0) - 1.0); float bar = max(max(band(g.x, 0.045, w3.x), band(g.y, 0.045, w3.z)), 1.0 - above(d - 0.10, f)); gl_FragColor = vec4(applyFog(mix(vec3(0.98, 0.82, 0.60), vec3(0.012), bar), vW), 1.0);
      } else {
        vDir = V; skyMain(); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.010), 1.0 - above(d - 0.07, f));
      }
    #else
      vDir = V; skyMain(); vec3 sky = gl_FragColor.rgb; if (vSky > 0.5) sky = sky * 1.35 + 0.10;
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
