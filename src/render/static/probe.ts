// Light for everything that is not a wall: SH probe grid lookup, fog shared by all materials, and a patch that lights props with them.
// SH coefficients are RADIANCE in three's SphericalHarmonics3 basis/order; irradiance = getIrradianceAt / SH_IRR.
import { Color, Vector3, type MeshStandardMaterial, type SphericalHarmonics3, type WebGLProgramParametersWithUniforms } from 'three';

/** one instance shared by every static and prop material; createStatic() fills it per level */
export const fogUniforms = {
  uFogColor: { value: new Color(0x8899aa) },
  uFogDensity: { value: 0 },
  /** height the extra ground fog starts from, its falloff per metre, its extra strength */
  uFogHeight: { value: new Vector3(0, 0.12, 0.6) },
  /** mean irradiance of the level: reflections are scaled by local light / this */
  uMeanLight: { value: 1 },
  /** ending: everything inside the box swings about the pivot. xy = angles about x and z, z = on */
  uSwing: { value: new Vector3() }, uSwingMin: { value: new Vector3() }, uSwingMax: { value: new Vector3() }, uSwingPivot: { value: new Vector3() },
};

/** one step back in depth, see BACK in mesher.ts: about six of the smallest steps the depth buffer knows */
export const BACK_STEP = '7.0e-7';

/** vertex shader: where a world point is drawn while the weight swings. Lighting keeps using the point at rest */
export const SWING_PARS = /* glsl */`
uniform vec3 uSwing, uSwingMin, uSwingMax, uSwingPivot;
vec3 swung(vec3 p) {
  if (uSwing.z == 0.0 || any(lessThan(p, uSwingMin)) || any(greaterThan(p, uSwingMax))) return p;
  vec3 q = p - uSwingPivot; float a = cos(uSwing.x), b = sin(uSwing.x), c = cos(uSwing.y), d = sin(uSwing.y);
  q.yz = vec2(a * q.y - b * q.z, b * q.y + a * q.z); q.xy = vec2(c * q.x - d * q.y, d * q.x + c * q.y); return q + uSwingPivot;
}
`;

/** call `vec3 c = applyFog(colour, worldPos)` before tone mapping. cameraPosition = the (virtual) camera, so fog adds up through rifts */
export const FOG_PARS = /* glsl */`
uniform vec3 uFogColor; uniform float uFogDensity; uniform vec3 uFogHeight; uniform float uMeanLight;
float fogAmount(vec3 wp) {
  vec3 d = wp - cameraPosition; float len = length(d);
  // analytic integral of 1 + k * exp(-(y - y0) * f) along the ray
  float a = exp(-clamp((cameraPosition.y - uFogHeight.x) * uFogHeight.y, -2.0, 12.0)), b = exp(-clamp((wp.y - uFogHeight.x) * uFogHeight.y, -2.0, 12.0));
  float dy = (wp.y - cameraPosition.y) * uFogHeight.y;
  float m = abs(dy) < 1e-2 ? 0.5 * (a + b) : (a - b) / dy;
  float od = uFogDensity * len * (1.0 + uFogHeight.z * m);
  return 1.0 - exp(-od * od * 0.5 - od * 0.25);
}
vec3 applyFog(vec3 c, vec3 wp) { return mix(c, uFogColor, fogAmount(wp)); }
float lum3(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`;

/** SH coefficients on a regular grid. data = 27 floats per probe, x fastest, then z, then y (like LevelBuilder.idx) */
export class ProbeGrid {
  constructor(readonly nx: number, readonly ny: number, readonly nz: number, readonly spacing: number, readonly origin: [number, number, number],
    readonly data: Float32Array, readonly valid: Uint8Array) {}

  sample(p: { x: number; y: number; z: number }, out: SphericalHarmonics3): void {
    const { nx, ny, nz, spacing, origin, data, valid } = this, C = out.coefficients;
    const gx = Math.min(nx - 1, Math.max(0, (p.x - origin[0]) / spacing)), gy = Math.min(ny - 1, Math.max(0, (p.y - origin[1]) / spacing)), gz = Math.min(nz - 1, Math.max(0, (p.z - origin[2]) / spacing));
    const x0 = Math.min(nx - 1, Math.floor(gx)), y0 = Math.min(ny - 1, Math.floor(gy)), z0 = Math.min(nz - 1, Math.floor(gz));
    for (let i = 0; i < 9; i++) C[i].set(0, 0, 0);
    let W = 0;
    // probes in rock hold values dilated from their neighbours: they only count when nothing better is near
    for (let pass = 0; pass < 2 && W < 1e-4; pass++) for (let k = 0; k < 8; k++) {
      const a = k & 1, b = k >> 1 & 1, c = k >> 2, x = Math.min(nx - 1, x0 + a), y = Math.min(ny - 1, y0 + b), z = Math.min(nz - 1, z0 + c);
      const i = x + nx * (z + nz * y); if (!pass && !valid[i]) continue;
      const w = (a ? gx - x0 : 1 - gx + x0) * (b ? gy - y0 : 1 - gy + y0) * (c ? gz - z0 : 1 - gz + z0) + 1e-5; W += w;
      for (let s = 0, o = i * 27; s < 9; s++, o += 3) { C[s].x += data[o] * w; C[s].y += data[o + 1] * w; C[s].z += data[o + 2] * w; }
    }
    for (let i = 0; i < 9; i++) C[i].multiplyScalar(1 / W);
  }
}

/** GLSL twin of SphericalHarmonics3.getIrradianceAt */
export const SH_IRR = /* glsl */`
vec3 shIrradiance(vec3 n, vec3 c[9]) {
  vec3 r = c[0] * 0.886227 + 1.023328 * (c[1] * n.y + c[2] * n.z + c[3] * n.x)
    + 0.858086 * (c[4] * n.x * n.y + c[5] * n.y * n.z + c[7] * n.x * n.z) + c[6] * (0.743125 * n.z * n.z - 0.247708) + c[8] * 0.429043 * (n.x * n.x - n.y * n.y);
  return max(r, vec3(0.0));
}
`;

/** GLSL: broad highlight from the dominant baked light direction, `sh` = radiance SH (needs L0/L1) */
export const SH_SPEC = /* glsl */`
vec3 shSpecular(vec3 c0, vec3 c1, vec3 c2, vec3 c3, vec3 n, vec3 v, float rough, vec3 f0) {
  vec3 d = vec3(lum3(c3), lum3(c1), lum3(c2)); float len = length(d); float l0 = lum3(c0);
  if (len < 1e-5 || l0 < 1e-5) return vec3(0.0);
  vec3 L = d / len; float focus = clamp(len / (l0 * 1.1), 0.0, 1.0);
  float r = clamp(mix(1.0, rough, focus * 0.75), 0.12, 1.0), a = r * r, a2 = a * a;
  vec3 h = normalize(L + v); float nh = max(dot(n, h), 0.0), nl = max(dot(n, L), 0.0), vh = max(dot(v, h), 0.0);
  float dd = nh * nh * (a2 - 1.0) + 1.0, D = a2 / (3.14159 * dd * dd);
  vec3 F = f0 + (1.0 - f0) * pow(1.0 - vh, 5.0);
  return F * (D * 0.25 / max(0.15, mix(vh * vh, 1.0, a))) * nl * (c0 / max(l0, 1e-4)) * len * 2.2 * focus;
}
`;

/**
 * Lights a MeshStandardMaterial with per-object SH (probe()) instead of ambient light and environment diffuse, scales environment
 * reflections by the local brightness and applies the level fog. Real three.js lights in the scene, if any, still add on top.
 *
 *   const sh = { value: Array.from({ length: 9 }, () => new Vector3()) };   // one per object (clone the material per object or set it in onBeforeRender)
 *   patchPropMaterial(mat, sh);   // per frame: stat.probe(pos, tmp); tmp.coefficients.forEach((c, i) => sh.value[i].copy(c))
 */
export function patchPropMaterial<M extends MeshStandardMaterial>(material: M, shUniform: { value: Vector3[] }): M {
  material.fog = false;
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (s: WebGLProgramParametersWithUniforms, r) => {
    prev?.call(material, s, r);
    Object.assign(s.uniforms, fogUniforms, { uSH: shUniform });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPropWorld;')
      .replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 pw = vec4(transformed, 1.0);
      #ifdef USE_BATCHING
        pw = batchingMatrix * pw;
      #endif
      #ifdef USE_INSTANCING
        pw = instanceMatrix * pw;
      #endif
      vPropWorld = (modelMatrix * pw).xyz; }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>\nvarying vec3 vPropWorld; uniform vec3 uSH[9];\n${FOG_PARS}${SH_IRR}${SH_SPEC}`)
      .replace('#include <lights_fragment_maps>', PROP_LIGHT)
      .replace('#include <opaque_fragment>', 'outgoingLight = applyFog(outgoingLight, vPropWorld);\n#include <opaque_fragment>');
  };
  const key = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => 'twr-prop3|' + (key ? key() : '');
  return material;
}

const PROP_LIGHT = /* glsl */`
{
  vec3 wn = normalize((vec4(geometryNormal, 0.0) * viewMatrix).xyz), wv = normalize((vec4(geometryViewDir, 0.0) * viewMatrix).xyz);
  irradiance = shIrradiance(wn, uSH);
  float localLight = clamp(lum3(shIrradiance(reflect(-wv, wn), uSH)) / max(uMeanLight, 1e-3), 0.0, 1.6);
  #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
    radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness) * localLight;
  #else
    radiance += shIrradiance(reflect(-wv, wn), uSH) * 0.3183;
  #endif
  reflectedLight.indirectSpecular += shSpecular(uSH[0], uSH[1], uSH[2], uSH[3], wn, wv, material.roughness, mix(vec3(0.04), diffuseColor.rgb, metalnessFactor));
}
`;
