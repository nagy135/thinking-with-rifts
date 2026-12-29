// `void` faces: a window into the act's endless sky. The face hides everything behind it and draws VIEW's sky dome along the view ray.
import { BufferAttribute, BufferGeometry, Scene, ShaderMaterial, Vector3, type Mesh } from 'three';
import type { LevelDef } from '../../level/types';
import { Sky } from '../view/sky';
import type { StaticMesh } from './mesher';

export function voidGeometry(m: StaticMesh): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], tan: number[] = [], rect: number[] = [], idx: number[] = [];
  for (const q of m.quads) if (q.mat === 'void') {
    const b = pos.length / 3; idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { for (let k = 0; k < 3; k++) pos.push(q.o[k] + q.u[k] * q.w * i + q.v[k] * q.h * j); nor.push(...q.n); tan.push(...q.u); rect.push(q.w * i, q.h * j, q.w, q.h); }
  }
  const g = new BufferGeometry(), a = (n: string, v: number[], s: number) => g.setAttribute(n, new BufferAttribute(new Float32Array(v), s));
  a('position', pos, 3); a('normal', nor, 3); a('aTan', tan, 3); a('aRect', rect, 4); g.setIndex(idx); return g;
}

export function voidMaterial(def: LevelDef): ShaderMaterial {
  // Borrow the dome shader and uniforms from VIEW so that window and sky can never drift apart. A sealed-act Sky is just the dome.
  const sky = new Sky(new Scene(), { ...def, theme: { ...def.theme, act: 1 } }, new Vector3(), 1), dome = (sky.group.children[0] as Mesh).material as ShaderMaterial;
  const uniforms = { ...dome.uniforms, uVoid: { value: def.theme.act === 4 ? 1 : 0 } }, frag = dome.fragmentShader.replace('varying vec3 vDir;', 'vec3 vDir;').replace(/void\s+main\s*\(\s*\)/, 'void skyMain()'); sky.dispose();
  return new ShaderMaterial({
    name: 'static-void', uniforms, vertexShader: /* glsl */`
    attribute vec3 aTan; attribute vec4 aRect; varying vec3 vW; varying vec3 vN; varying vec3 vT; varying vec4 vR;
    void main() { vW = (modelMatrix * vec4(position, 1.0)).xyz; vN = normal; vT = aTan; vR = aRect; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
    fragmentShader: /* glsl */`${frag}
    varying vec3 vW; varying vec3 vN; varying vec3 vT; varying vec4 vR;
    void main() {
      vec3 V = normalize(vW - cameraPosition), N = normalize(vN), T = normalize(vT), B = cross(N, T); vDir = V; skyMain(); vec3 sky = gl_FragColor.rgb;
      // a dark frame, and a 40 cm deep reveal behind it that slides with the view
      vec2 p = vR.xy, e = min(p, vR.zw - p); float d = min(e.x, e.y), f = max(fwidth(vR.x), fwidth(vR.y)) + 1e-4, frame = 1.0 - clamp((d - 0.07) / f + 0.5, 0.0, 1.0), lip = clamp(1.0 - abs(d - 0.075) / (0.008 + f), 0.0, 1.0) * clamp(0.02 / f, 0.0, 1.0);
      vec2 s = vec2(dot(V, T), dot(V, B)) / max(-dot(V, N), 0.02), q = p + s * 0.4, o = max(vec2(0.07) - q, q - (vR.zw - 0.07)); float wall = clamp(max(o.x, o.y) / f + 0.5, 0.0, 1.0), depth = clamp(1.0 - max(o.x / max(abs(s.x), 1e-3), o.y / max(abs(s.y), 1e-3)) / 0.4, 0.0, 1.0);
      vec3 lit = mix(uBottom, uTop, 0.5), c = mix(sky, vec3(0.010, 0.013, 0.020) + lit * vec3(0.05, 0.06, 0.08) * depth * depth * 2.0, wall); c = mix(c, vec3(0.012, 0.016, 0.025) + lit * 0.02, frame); c += lit * 0.12 * lip;
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
}
