// Surface materials: MeshStandardMaterial with procedural surfaces, baked light, traced reflections and rift openings.
import { MAX_WIN } from './looks/openings';
import { Color, DoubleSide, MeshStandardMaterial, ShaderMaterial, Vector2, Vector3, Vector4, Matrix3, type CubeTexture, type Data3DTexture, type DataTexture, type Texture } from 'three';
import { RIFTABLE, type Look, type Mat } from '../../level/types';
import { RIFT_H, RIFT_W } from '../../sim/state';
import type { Quality } from '../contracts';
import { detailTexture } from './noise';
import { BACK_STEP, FOG_PARS, SH_IRR, SH_SPEC, SWING_PARS, fogUniforms } from './probe';
import { INK_TONE } from './looks/ink.glsl';
import { SURFACES, SURFACE_PARS } from './surface.glsl';

/** set by createStatic before any material is made */
export const current: { look: Look } = { look: 'bureau' };

/** one level is live at a time, so its light data sits in shared uniforms */
export const levelUniforms = {
  ...fogUniforms,
  uDetail: { value: null as DataTexture | null }, uTime: { value: 0 }, uGlow: { value: new Color() }, /** what the panel itself shows: kept below clipping so the diffuser stays visible */ uGlowShow: { value: new Color() },
  uLight: { value: null as Texture | null }, uLightSize: { value: new Vector2(1, 1) },
  /** xyz = luminance L1 (y,z,x order), w = luminance L0 */
  uProbe: { value: null as Data3DTexture | null }, uProbeCol: { value: null as Data3DTexture | null }, uProbeMin: { value: new Vector3() }, uProbeInv: { value: new Vector3(1, 1, 1) },
  uVox: { value: null as Data3DTexture | null }, uGlowVox: { value: null as Data3DTexture | null }, uGrid: { value: new Vector3(1, 1, 1) }, uOpen: { value: 0 },
  /** what reflections see: rift-proof wall, riftable, rift-proof floor, structure */ uRoom: { value: [new Vector3(), new Vector3(), new Vector3(), new Vector3()] },
  /** window panes: width, height, half bar, half rib. Sunlight: map, travel direction, irradiance */ uMull: { value: new Vector4(1, 1, 0.05, 0) }, uSunTex: { value: null as DataTexture | null }, uSunDir: { value: new Vector3(0, -1, 0) }, uSunCol: { value: new Vector3() },
  /** station: the painted outside, for reflections of windows */ uSpace: { value: null as CubeTexture | null }, /** steps a reflection may take: fewer in views through rifts */ uSteps: { value: 32 }, uFrame: { value: new Matrix3() },
  /** station: per cell and axis the window it lies in front of, and the frames of all windows */ uWinVox: { value: null as Data3DTexture | null }, uWinA: { value: Array.from({ length: MAX_WIN }, () => new Vector4()) }, uWinB: { value: Array.from({ length: MAX_WIN }, () => new Vector4()) },
  /** station: colour of the slim tubes in the walls (w: share of them that burns), and of every second one */ uLine: { value: new Vector4(3, 1.95, 0.8, 1) }, uLine2: { value: new Vector3(3, 1.95, 0.8) },
  uSkyT: { value: new Color() }, uSkyB: { value: new Color() },
  uRiftOn: { value: 0 }, uRiftP: { value: [new Vector3(), new Vector3()] }, uRiftN: { value: [new Vector3(0, 0, 1), new Vector3(0, 0, 1)] }, uRiftU: { value: [new Vector3(0, 1, 0), new Vector3(0, 1, 0)] },
  uRiftGlow: { value: [new Vector3(), new Vector3()] },
};

const LIGHT_PARS = /* glsl */`
uniform highp sampler3D uProbe; uniform highp sampler3D uProbeCol; uniform vec3 uProbeMin; uniform vec3 uProbeInv;
vec4 probeL(vec3 p) { return texture(uProbe, (p - uProbeMin) * uProbeInv); }
vec3 probeC(vec3 p) { return texture(uProbeCol, (p - uProbeMin) * uProbeInv).rgb; }
/** scalar irradiance from luminance L0/L1 (order y,z,x) */
float irrL(vec4 l, vec3 n) { return max(0.886227 * l.w + 1.023328 * dot(l.xyz, n.yzx), 0.08 * l.w); }
vec3 probeIrr(vec3 p, vec3 n) { vec4 l = probeL(p); vec3 c = probeC(p); return c * irrL(l, n) / max(l.w, 1e-5); }
#ifdef TRACE
uniform highp sampler3D uVox; uniform highp sampler3D uGlowVox; uniform vec3 uGrid; uniform float uOpen; uniform vec3 uSkyT; uniform vec3 uSkyB; uniform vec3 uRoom[4];
#ifdef STATION
uniform samplerCube uSpace; uniform mat3 uFrame; uniform float uSteps; float traceLeft;
/** space as a mirror shows it: softer and darker than through the window */
vec3 outside(vec3 rd, float spread) { vec3 c = textureLod(uSpace, uFrame * rd, 3.5 + 16.0 * spread).rgb; return c * 1.1 / (1.0 + 0.7 * dot(c, vec3(0.2126, 0.7152, 0.0722))); }
/** only polished floors and glass mirror space, satin walls hardly do */
float keepSky(float spread) { return 1.0 - 0.94 * smoothstep(0.035, 0.115, spread); }
#endif
#ifdef STATION
/** mean over the block of 2 x 2 pixels this one belongs to */
vec3 quad(vec3 c) { vec2 s = mod(floor(gl_FragCoord.xy), 2.0) - 0.5; c -= s.x * dFdx(c); return c - s.y * dFdy(c); }
/** one of four lines inside the cone, by turns in every block of 2 x 2 pixels; quad() takes their mean. What stands in front of a lamp gets a soft edge in the floor, without a dot pattern */
vec3 inCone(vec3 rd, vec3 n, float spread) {
  vec2 q = mod(floor(gl_FragCoord.xy), 2.0); float i = q.x + 2.0 * q.y, a = 0.46 + 1.5708 * (q.y > 0.5 ? 3.0 - q.x : q.x), r = spread * (i == 0.0 || i == 3.0 ? 0.42 : 0.20);
  vec3 x = normalize(cross(rd, abs(rd.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), b = rd + (x * cos(a) + cross(rd, x) * sin(a)) * r; return normalize(b + n * max(0.0, 0.012 - dot(b, n)));
}
#endif
/** walks the level grid (empty-space skipping) and returns what a cone of the given width sees */
vec3 traceRoom(vec3 ro, vec3 rd, float spread) { float bars = 1.0, through = 0.0; vec3 last = vec3(0.0); float glowKeep = mix(1.0, 0.22, smoothstep(0.02, 0.26, spread));
  vec3 inv = 1.0 / (abs(rd) + 1e-6) * mix(vec3(-1.0), vec3(1.0), step(0.0, rd)), sg = mix(vec3(-1.0), vec3(1.0), step(0.0, rd)), up = step(0.0, rd); ivec3 c = ivec3(floor(ro)), N = ivec3(uGrid); float t = 0.0;
  for (int i = 0; i < STEPS; i++) {
  #ifdef STATION
    if (float(i) >= uSteps) break;
  #endif
    if (any(lessThan(c, ivec3(0))) || any(greaterThanEqual(c, N))) break;
    float d = max(1.0, texelFetch(uVox, c, 0).r * 255.0); vec3 b = (vec3(c) + mix(vec3(1.0 - d), vec3(d), up) - ro) * inv;
    int a = b.x < b.y ? (b.x < b.z ? 0 : 2) : (b.y < b.z ? 1 : 2); t = max(b[a], 0.0); vec3 p = ro + rd * t; int D = int(d);
    ivec3 q = clamp(ivec3(floor(p)), c - D + 1, c + D - 1); q[a] = sg[a] > 0.0 ? c[a] + D : c[a] - D;
    if (any(lessThan(q, ivec3(0))) || any(greaterThanEqual(q, N))) { if (uOpen > 0.5) { through = 2.0; break; } return vec3(0.0); }
    vec4 v = texelFetch(uVox, q, 0);
    if (v.a > 0.5) {
      ivec3 e = q; e[a] -= int(sg[a]); vec4 w = texelFetch(uVox, e, 0); int f = a * 2 + (sg[a] > 0.0 ? 1 : 0); if (((int(w.a * 255.0 + 0.5) >> f) & 1) == 1) {
      #ifdef STATION
        through = 1.0; last[a] = sg[a]; int wi = winAt(e, a); if (wi >= 0) { vec2 bw = vec2(0.03 + t * spread * 1.5), wq = a == 0 ? p.zy : a == 1 ? p.xz : p.xy; bars = mix(winPass(wq, bw, wi) * above(winEdge(wq, wi) - 0.14, bw.x), 1.0, smoothstep(2.0, 9.0, t)); }
      #endif
        break; } int bits = f < 4 ? int(w.g * 255.0 + 0.5) >> (f * 2) : int(w.b * 255.0 + 0.5) >> ((f - 4) * 2), k = bits & 3;
      vec3 n = vec3(0.0); n[a] = -sg[a]; float r = t * spread, blur = smoothstep(0.08, 0.6, r), lod = log2(max(2.0 * r, 1.0));
      vec2 near2 = textureLod(uGlowVox, (p + n * 0.5) / uGrid, lod).rg; float gb = min(1.0, near2.r * exp2(lod)), g = mix(k == 2 ? 1.0 : 0.0, gb, blur);
      vec3 al = k == 1 ? uRoom[1] : k == 3 ? uRoom[3] : n.y > 0.5 ? uRoom[2] : uRoom[0]; al = mix(al, (uRoom[0] + uRoom[1]) * 0.42, min(1.0, blur * 0.7));
    #ifndef STATION
      if (n.y < -0.5 && k == 2) g *= mix(panes(p.xz, vec2(0.02 + r * 1.5)), 0.85, blur) * 0.6;
    #endif
    #ifdef STATION
      // levels are built of cubes: far away their steps melt into one slope, a mirror never shows blocks
      float melt = smoothstep(0.0, 7.0, t), ll = max(lod, 0.8); vec3 soft = textureLod(uGlowVox, (p + n * 0.5) / uGrid, ll).rgb * exp2(ll); g = 0.45 * smoothstep(0.05, 1.0, soft.r * 0.8); // a lamp is a soft streak, not the whole cell it sits in
      if (k < 2 && n.y < 0.5) al = mix(uRoom[0], uRoom[1], smoothstep(0.1, 1.1, soft.b)); // marble fades into dark wall over a metre: its edge would lie on the floor as a hard seam
      vec3 pn = normalize(mix(n, -rd, melt * 0.85)); al = mix(al, (uRoom[0] + uRoom[1]) * 0.42, melt * 0.35);
      // windows have soft edges: walls next to one take some of the sky, see below for the other side
      float win = smoothstep(0.0, 0.9, near2.g * exp2(lod)) * keepSky(spread); vec3 c0 = mix(al * 0.3183 * probeIrr(p + mix(n * 0.7, -rd * 1.6, melt), pn), uGlow, g * glowKeep); 
      // fades by distance, never by the number of steps (that jumps from cell to cell): walls first, lamps and windows carry further
      float reach = min(1.0, uSteps / 22.0); traceLeft = 1.0 - mix(mix(0.25, 1.0, smoothstep(0.5, 12.0 * reach, t)), smoothstep(16.0, 60.0, t), max(win, min(1.0, g * 2.2))); return mix(c0, outside(rd, spread), win);
    #else
      return mix(al * 0.3183 * probeIrr(p + n * 0.7, n), uGlow, g * glowKeep);
    #endif
    }
    c = q;
  }
#ifdef STATION
  // out of steps: whatever is there, it is not a window
  vec3 pe = ro + rd * t; if (through < 0.5) { traceLeft = 1.0 - mix(mix(0.25, 1.0, smoothstep(0.5, 12.0 * min(1.0, uSteps / 22.0), t)), 1.0, 0.5); return (uRoom[0] + uRoom[1]) * 0.21 * 0.3183 * probeIrr(pe - rd * 1.6, -rd); } vec3 dim = (uRoom[0] + uRoom[1]) * 0.21 * 0.3183 * probeIrr(pe - rd * 1.6, -rd);
  float cov = through > 1.5 ? 1.0 : smoothstep(0.0, 0.9, textureLod(uGlowVox, (pe - last * 0.5) / uGrid, log2(max(2.0 * t * spread, 1.0))).g * max(2.0 * t * spread, 1.0)) * bars * keepSky(spread);
  // the same weights as on the wall beside it: a window with cut corners is made of cubes, and any jump here draws their stairs on the floor
  traceLeft = 1.0 - mix(mix(0.25, 1.0, smoothstep(0.5, 12.0 * min(1.0, uSteps / 22.0), t)), smoothstep(16.0, 60.0, t), cov); return mix(dim, outside(rd, spread), cov);
#else
  return mix(uSkyB, uSkyT, rd.y * 0.5 + 0.5);
#endif
}
#endif
`;

const RIFT_PARS = /* glsl */`
uniform float uRiftOn; uniform vec3 uRiftP[2]; uniform vec3 uRiftN[2]; uniform vec3 uRiftU[2]; uniform vec3 uRiftGlow[2];
void cutRifts(vec3 p) {
  if (uRiftOn < 0.5) return;
  for (int i = 0; i < 2; i++) { vec3 d = p - uRiftP[i]; if (abs(dot(d, uRiftN[i])) > 0.05) continue; vec2 e = vec2(dot(d, cross(uRiftU[i], uRiftN[i])) / ${(RIFT_W / 2).toFixed(3)}, dot(d, uRiftU[i]) / ${(RIFT_H / 2).toFixed(3)}); if (dot(e, e) < 1.0) discard; }
}
/** soft coloured spill of the rift rims onto everything around them */
vec3 riftSpill(vec3 p, vec3 n) {
  vec3 s = vec3(0.0);
  for (int i = 0; i < 2; i++) {
    if (uRiftGlow[i].x + uRiftGlow[i].y + uRiftGlow[i].z <= 0.0) continue; vec3 d = p - uRiftP[i]; float h = dot(d, uRiftN[i]); if (h < -0.06 || dot(d, d) > 30.0) continue;
    vec3 r = cross(uRiftU[i], uRiftN[i]); vec2 q = vec2(dot(d, r), dot(d, uRiftU[i])), e = q / vec2(${(RIFT_W / 2).toFixed(3)}, ${(RIFT_H / 2).toFixed(3)}); vec2 k = q / max(length(e), 1e-3);
    vec3 l = uRiftP[i] + r * k.x + uRiftU[i] * k.y + uRiftN[i] * 0.10 - p; float d2 = dot(l, l); s += uRiftGlow[i] * max(dot(n, l) / sqrt(d2) * 0.8 + 0.2, 0.0) / (d2 * 6.0 + 0.10) * (1.0 - smoothstep(10.0, 30.0, d2));
  }
  return s;
}
`;

const bicubic = /* glsl */`
#ifdef SUN
uniform sampler2D uSunTex; uniform vec3 uSunDir; uniform vec3 uSunCol;
/** share of the sun that arrives: baked coverage of the opening, times the bars of that opening projected along the sun (x), and without the bars (y) */
vec2 sunAt(vec2 uv, vec3 p, vec3 dx, vec3 dy) {
  #ifdef STATION
  // smooth (quadratic B-spline) coverage, so that edges at an angle to the texels do not climb in steps
  vec2 e = 0.5 / uLightSize; float c = smoothstep(0.24, 0.76, 0.25 * (texture2D(uSunTex, uv + e).r + texture2D(uSunTex, uv - e).r + texture2D(uSunTex, uv + vec2(e.x, -e.y)).r + texture2D(uSunTex, uv + vec2(-e.x, e.y)).r));
#else
  float c = smoothstep(0.22, 0.78, texture2D(uSunTex, uv).r);
#endif
  if (c < 0.004) return vec2(0.0);
  vec4 t = texelFetch(uSunTex, ivec2(uv * uLightSize), 0); int a = int(t.b * 2.55 + 0.5); float k = (p[a] - t.g * 127.5) / uSunDir[a];
  vec3 q = p - uSunDir * k, w = abs(dx - uSunDir * (dx[a] / uSunDir[a])) + abs(dy - uSunDir * (dy[a] / uSunDir[a])) + 0.0045 * abs(k);
  #ifdef STATION
  vec3 s = q; s[a] += uSunDir[a] > 0.0 ? 0.5 : -0.5; return vec2(c * winPass(a == 0 ? q.zy : a == 1 ? q.xz : q.xy, a == 0 ? w.zy : a == 1 ? w.xz : w.xy, winAt(ivec3(floor(s)), a)), c);
#endif
  return vec2(c * (a == 0 ? panes(q.zy, w.zy) : a == 1 ? panes(q.xz, w.xz) : panes(q.xy, w.xy)), c);
}
#endif
vec4 lightAt(vec2 uv) {
#ifdef BICUBIC
  vec2 st = uv * uLightSize - 0.5, f = fract(st); st -= f; vec2 f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0, w3 = f3 / 6.0, w2 = 1.0 - w0 - w1 - w3, g0 = w0 + w1, g1 = w2 + w3, h0 = (st - 0.5 + w1 / g0) / uLightSize, h1 = (st + 1.5 + w3 / g1) / uLightSize;
  return g0.y * (g0.x * texture2D(uLight, vec2(h0.x, h0.y)) + g1.x * texture2D(uLight, vec2(h1.x, h0.y))) + g1.y * (g0.x * texture2D(uLight, vec2(h0.x, h1.y)) + g1.x * texture2D(uLight, vec2(h1.x, h1.y)));
#else
  return texture2D(uLight, uv);
#endif
}`;

/** a lamp has no lightmap, so vLm runs 0..1 over it: metres on the lamp (xy) and its size (zw). Movable lamps have no vLm and count as 1 m squares */
const LAMP_RECT = /* glsl */`
vec4 lampRect() {
  vec3 T = normalize(vTw), B = cross(normalize(vNw), T); vec2 a = vec2(dFdx(vLm.x), dFdy(vLm.x)), b = vec2(dFdx(vLm.y), dFdy(vLm.y)), c = vec2(dot(dFdx(vW), T), dot(dFdy(vW), T)), d = vec2(dot(dFdx(vW), B), dot(dFdy(vW), B)); if (dot(a, a) < 1e-14 || dot(b, b) < 1e-14) return vec4(fract(vPat), 1.0, 1.0);
  vec2 z = floor(vec2(length(c) / length(a), length(d) / length(b)) * 20.0 + 0.5) / 20.0; z = max(z, vec2(0.02)); return vec4(vLm * z, z);
}`;

/** metres per plate, from how fast place and pattern change over the pixel */
const PLATE_SIZE = /* glsl */`
vec2 plateSize(vec2 q) { vec3 T = normalize(vTw), B = cross(normalize(vNw), T); vec2 a = vec2(dFdx(q.x), dFdy(q.x)), b = vec2(dFdx(q.y), dFdy(q.y)), c = vec2(dot(dFdx(vW), T), dot(dFdy(vW), T)), d = vec2(dot(dFdx(vW), B), dot(dFdy(vW), B)); return floor(vec2(length(c) / max(length(a), 1e-7), length(d) / max(length(b), 1e-7)) * 20.0 + 0.5) / 20.0; }`;

export type SurfaceKey = Exclude<Mat, 'void'> | 'trim' | 'plate' | 'bob';
/** sh given = movable object: pattern in object space, lit by per-object SH instead of the lightmap. dull = too rough to mirror anything: leaves the traced reflections out, the most expensive part of a pixel */
export function surfaceMaterial(key: SurfaceKey, quality: Quality, sh?: { value: Vector3[] }, dull = false): MeshStandardMaterial {
  const look = current.look;
  levelUniforms.uDetail.value = detailTexture();
  const m = new MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 }), emissive = key === 'glow' || key === 'spring', trace = quality !== 'low' && look !== 'ink' && !dull;
  m.name = 'static-' + key; m.fog = false;
  m.defines = { ...m.defines, ...(trace ? { TRACE: '', STEPS: quality === 'medium' ? 16 : look === 'meridian' ? 32 : 26 } : {}), ...(dull ? { DULL: '' } : {}), ...(quality !== 'low' ? { BICUBIC: '' } : {}), ...(sh ? { OBJ_SH: '' } : emissive ? { SELF_LIT: '' } : look !== 'ink' ? { SUN: '' } : {}), ...(look === 'ink' ? { INK: '' } : look === 'meridian' ? { STATION: '', ...(key === 'brass' || key === 'trim' ? { METAL: '' } : {}) } : {}), ...(key !== 'trim' && key !== 'plate' && key !== 'bob' && RIFTABLE[key] ? { RIFTABLE_SURFACE: '' } : {}) };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, levelUniforms, sh ? { uSH: sh } : {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      ${SWING_PARS}
      attribute vec3 aTan; attribute vec2 aPat; attribute vec2 aLm; ${sh ? '' : 'attribute float aBack; '}centroid varying vec3 vW; varying vec2 vPat; centroid varying vec2 vLm; varying vec3 vNw; varying vec3 vTw; flat varying float vSeed;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      vW = (modelMatrix * vec4(position, 1.0)).xyz; vPat = aPat; vLm = aLm; vNw = mat3(modelMatrix) * normal; vTw = mat3(modelMatrix) * aTan;
      if (uSwing.z != 0.0) gl_Position = projectionMatrix * viewMatrix * vec4(swung(vW), 1.0);${sh ? '' : `
      gl_Position.z += aBack * ${BACK_STEP} * gl_Position.w;`}
      vSeed = floor(dot(normal, vec3(3.1, 7.3, 11.7)) + dot(position, normal) * 2.0 + 0.5) * 0.37;`);
    s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>
      centroid varying vec3 vW; varying vec2 vPat; centroid varying vec2 vLm; varying vec3 vNw; varying vec3 vTw; flat varying float vSeed;
      uniform sampler2D uLight; uniform vec2 uLightSize;
      #ifdef OBJ_SH
        uniform vec3 uSH[9];
      #endif
      ${SURFACE_PARS}${FOG_PARS}${SH_IRR}${SH_SPEC}${LIGHT_PARS}${RIFT_PARS}${bicubic}${look === 'ink' ? INK_TONE : ''}${look === 'meridian' && key === 'glow' ? LAMP_RECT : ''}${key === 'plate' ? PLATE_SIZE : ''}${SURFACES[look][key]}`)
      .replace('#include <map_fragment>', `
      #ifdef RIFTABLE_SURFACE
        cutRifts(vW);
      #endif
      vec3 Nw = normalize(vNw), Tw = normalize(vTw), Bw = cross(Nw, Tw); vec2 fw = fwidth(vPat);
      #if defined(OBJ_SH) || defined(SELF_LIT)
        vec4 lm = vec4(vec3(0.0), 1.0);
      #else
        vec4 lm = lightAt(vLm);
      #endif
      Surf sf = surface(vPat, fw, max(fw.x, fw.y), Nw, lm.a, vSeed);
      #ifdef INK
        float inkL = 1.0; vec3 inkSpill = vec3(0.0);
      #endif
      vec3 Np = normalize(Nw + Tw * sf.tilt.x + Bw * sf.tilt.y);
      diffuseColor.rgb = sf.alb;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor; { vec3 dn = fwidth(Np); roughnessFactor = sqrt(clamp(sf.rough * sf.rough + min(dot(dn, dn) * 0.3, 0.12), 0.0016, 1.0)); }`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = sf.metal;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(Np, 0.0)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = sf.emit;')
      .replace('#include <lights_fragment_maps>', look === 'ink' ? `
      { vec3 Pp = vW + Nw * 0.7;
      #ifdef OBJ_SH
        inkL = lum3(shIrradiance(Np, uSH));
      #elif defined(SELF_LIT)
        inkL = 1.0;
      #else
        inkL = lum3(lm.rgb);
      #endif
        inkSpill = riftSpill(vW, Np); }` : `
      { vec3 Vw = normalize(cameraPosition - vW), Rw = reflect(-Vw, Np); vec3 Pp = vW + Nw * 0.7; vec4 pl = probeL(Pp); vec3 pc = probeC(Pp);
      #ifdef OBJ_SH
        irradiance = shIrradiance(Np, uSH); vec3 E = irradiance;
      #elif defined(SELF_LIT)
        irradiance = probeIrr(Pp, Np); vec3 E = irradiance;
      #else
        // the lightmap knows the amount, the probes know the direction: bend baked light with the detail normal
        vec3 E = lm.rgb; irradiance = E * clamp(irrL(pl, Np) / max(irrL(pl, Nw), 1e-5), 0.35, 2.2);
      #endif
      #ifdef SUN
        vec3 dX = dFdx(vW), dY = dFdy(vW); vec2 sun = sunAt(vLm, vW, dX, dY); irradiance += uSunCol * sun.x * max(-dot(Np, uSunDir), 0.0); E += uSunCol * sun.y * max(-dot(Nw, uSunDir), 0.0);
      #endif
        irradiance += riftSpill(vW, Np);
        float le = lum3(E), occ = clamp(le / max(irrL(pl, Nw), 1e-4), 0.0, 1.15) * mix(lm.a * lm.a, 1.0, 0.25);
        vec3 far = probeIrr(Pp + Rw * 0.8, Rw) * 0.3183; float rr = material.roughness;${look === 'meridian' ? ' far *= mix(0.17, 1.0, smoothstep(0.20, 0.50, rr)); /* the mean light is mostly lamps, a polished floor mostly mirrors dark walls */' : ''} vec3 mirror = far;
      #ifdef TRACE
        if (rr < ${look === 'meridian' ? '0.34 && dot(Rw, Nw) > 0.020' : '0.44'}) mirror = ${look === 'meridian' ? `mix(far, traceRoom(vW + Nw * 0.01, inCone(dot(Rw, Nw) < 0.02 ? normalize(Rw + Nw * (0.03 - dot(Rw, Nw))) : Rw, Nw, rr * rr * 1.1), rr * rr * 1.1), traceLeft * (1.0 - smoothstep(0.18, 0.34, rr)) * smoothstep(0.020, 0.070, dot(Rw, Nw)))` : `mix(traceRoom(vW + Nw * 0.01, dot(Rw, Nw) < 0.02 ? normalize(Rw + Nw * (0.03 - dot(Rw, Nw))) : Rw, rr * rr * 1.1), far, smoothstep(0.18, 0.44, rr))`};
        ${look === 'meridian' ? 'mirror = max(quad(mirror), 0.0);' : ''}
      #elif defined( USE_ENVMAP ) && defined( RE_IndirectSpecular ) && !defined( DULL )
        mirror = getIBLRadiance(geometryViewDir, geometryNormal, rr) * clamp(le / max(uMeanLight, 1e-3), 0.0, 1.6);
      #endif
      #ifndef RIFTABLE_SURFACE
        // a lamp mirrored in a dark floor must never outshine the stone that takes a rift
        mirror *= ${look === 'meridian' ? '1.7 / (1.7 + lum3(mirror))' : '0.9 / (0.9 + lum3(mirror))'};
      #endif
      #ifdef METAL
        // the probes are too smooth for metal to look like metal: broad light and dark sweeps that slide with the view
        { float w = 0.5 + 0.5 * sin(dot(Rw, vec3(3.7, 5.9, 2.9)) + dot(vW, vec3(0.45, 0.80, 0.38))); mirror *= 0.30 + 1.9 * w * w * w; }
      #endif
      #ifdef STATION
        // satin metal answers to where the light comes from: a broad highlight along the main direction in the probes
        { vec3 dl = pl.zxy; float ll = length(dl); radiance += pc * (pow(max(dot(Rw, dl) / max(ll, 1e-4), 0.0), 9.0) * ll / max(pl.w, 1e-4) * sf.metal * 1.1); }
      #endif
        radiance += mirror * mix(occ, 1.0, (1.0 - rr) * 0.35)${look === 'meridian' && (key === 'graphite' || key === 'concrete' || key === 'hull') ? ' * (Nw.y > 0.5 ? 1.0 + 1.1 * (1.0 - sf.metal) : 1.3)' : ''};
      }`)
      .replace('#include <opaque_fragment>', (look !== 'ink' ? '' : key === 'spring' ? 'outgoingLight = totalEmissiveRadiance;\n' : 'outgoingLight = (inkTone(sf.alb, sf.metal, inkL, vPat, fw, Nw) * (1.0 + inkSpill * 0.8) + inkSpill * 0.05) * 0.80 + totalEmissiveRadiance;\n') + 'outgoingLight = applyFog(outgoingLight, vW);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => `twr-static-${look}-${key}`; return m;
}

const GLASSY_VERT = /* glsl */`
attribute vec4 aRect; varying vec3 vW; varying vec3 vN; varying vec4 vR;
${SWING_PARS}
void main() { vW = (modelMatrix * vec4(position, 1.0)).xyz; vN = mat3(modelMatrix) * normal; vR = aRect; gl_Position = projectionMatrix * viewMatrix * vec4(swung(vW), 1.0); }`;

export function glassMaterial(quality: Quality): ShaderMaterial {
  levelUniforms.uDetail.value = detailTexture();
  return new ShaderMaterial({
    name: 'static-glass', transparent: true, depthWrite: false, uniforms: levelUniforms, defines: { ...(quality !== 'low' ? { TRACE: '', STEPS: current.look === 'meridian' ? 16 : 20 } : {}), ...(current.look === 'meridian' ? { STATION: '' } : {}) }, vertexShader: GLASSY_VERT,
    fragmentShader: /* glsl */`precision highp sampler3D; varying vec3 vW; varying vec3 vN; varying vec4 vR;
    ${SURFACE_PARS}${FOG_PARS}${LIGHT_PARS}
    void main() {
      vec3 N = normalize(vN), V = normalize(cameraPosition - vW); vec2 e = min(vR.xy, vR.zw - vR.xy); float d = min(e.x, e.y), f = max(fwidth(vR.x), fwidth(vR.y)), thin = 1.0 - step(0.35, min(vR.z, vR.w));
      float fr = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0); vec3 E = probeIrr(vW + N * 0.5, N) + probeIrr(vW - N * 0.5, -N) * 0.6, R = reflect(-V, N);
      vec4 n = texture2D(uDetail, vR.xy * 0.23); vec3 mir = probeIrr(vW + N * 0.5, R) * 0.3183;
      #ifdef TRACE
        mir = traceRoom(vW + N * 0.02, R, 0.01 + 0.05 * n.r);
      #endif
      #ifdef STATION
        // the view outside comes first: lamps show only at grazing angles, and faintly
        float graze = pow(1.0 - max(dot(N, V), 0.0), 5.0); fr = 0.012 + 0.50 * graze; mir *= mix(0.25, 0.8, graze) / (1.0 + 0.8 * dot(mir, vec3(0.2126, 0.7152, 0.0722)));
      #endif
      float rim = exp(-d * 34.0) * 0.55 + band(d, 0.012, f) * 0.8, etch = band(d - 0.07, 0.0022, f) * 0.35, dust = smoothstep(0.55, 1.0, n.r) * 0.05 + exp(-vR.y * 2.5) * 0.04;
      #ifdef STATION
        dust *= 0.2;
      #endif
     
      vec3 tint = vec3(0.62, 0.95, 0.88); float a = clamp(${current.look === 'meridian' ? '0.012' : '0.035'} + dust + max(rim, etch) * 0.42 + thin * 0.55, 0.0, 0.85);
      vec3 c = E * 0.3183 * mix(tint * 0.5, tint * 1.5, max(rim, thin)) * a + mir * fr * (1.0 - thin * 0.5); a = clamp(a + fr, 0.0, 1.0); float fg = fogAmount(vW); c = mix(c, uFogColor * a, fg);
      gl_FragColor = vec4(c / max(a, 1e-3), a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
}

export function grateMaterial(): ShaderMaterial {
  levelUniforms.uDetail.value = detailTexture();
  return new ShaderMaterial({
    name: 'static-grate', transparent: true, depthWrite: false, side: DoubleSide, uniforms: levelUniforms, vertexShader: GLASSY_VERT,
    fragmentShader: /* glsl */`precision highp sampler3D; varying vec3 vW; varying vec3 vN; varying vec4 vR;
    ${SURFACE_PARS}${FOG_PARS}${LIGHT_PARS}
    void main() {
      vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0), V = normalize(cameraPosition - vW); vec2 p = vR.xy, fw = fwidth(p), e = min(p, vR.zw - p); float f = max(fw.x, fw.y), thin = 1.0 - step(0.3, min(vR.z, vR.w));
      // bars every 12.5 cm, cross rods every 50 cm, solid frame: exact pixel coverage, so it never flickers
      vec2 q = vec2(abs(mod(p.x, 0.125) - 0.0625), abs(mod(p.y, 0.5) - 0.25)); float bx = band(q.x, 0.013, fw.x), by = band(q.y, 0.011, fw.y), wide = clamp(fw.x / 0.09 - 0.3, 0.0, 1.0); bx = mix(bx, 0.208, wide); float wy = clamp(fw.y / 0.36 - 0.3, 0.0, 1.0); by = mix(by, 0.044, wy);
      float fram = max(band(e.x, 0.035, fw.x), band(e.y, 0.035, fw.y)), a = 1.0 - (1.0 - bx) * (1.0 - by) * (1.0 - fram); a = max(a, thin); if (a < 0.004) discard;
      vec3 E = probeIrr(vW + N * 0.5, N), H = probeIrr(vW + N * 0.5, reflect(-V, N)); float n = texture2D(uDetail, p * 0.8).r, back = gl_FrontFacing ? 1.0 : 0.45;
      vec3 c = (E * 0.3183 * vec3(0.10, 0.115, 0.14) + H * 0.3183 * vec3(0.16, 0.17, 0.18) * (0.7 + 0.6 * n) + vec3(0.62, 0.44, 0.2) * E * 0.05 * fram) * back;
      gl_FragColor = vec4(applyFog(c, vW), a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
}
