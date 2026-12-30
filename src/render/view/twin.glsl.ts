// Shaders of twin.ts: the hull of the station with decks of windows. vW = place in the station, vP = place seen from the eye (scene frame).
import { TINT } from './twin.mesh';

/** directions the light of the sky comes from, each with its own depth map in a 4 x 4 atlas */
export const DIRS = 16;
export const TWIN_VERT = /* glsl */`attribute vec3 aUv; attribute vec4 aTint; uniform mat4 uTurn; varying vec3 vP, vN, vM, vT, vW, vQ; varying float vSector;
  void main() { vec4 o = uTurn * vec4(position, 1.0), w = modelMatrix * o; vW = o.xyz; vP = w.xyz; vM = mat3(uTurn) * normal; vN = mat3(modelMatrix) * vM; vQ = aUv; vT = aTint.rgb * ${TINT.toFixed(1)}; vSector = atan(position.z, position.x) / 6.2831853 + 0.5; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const TWIN_FRAG = /* glsl */`
  precision highp float; precision highp sampler2DShadow; varying vec3 vP, vN, vM, vT, vW, vQ; varying float vSector;
  uniform vec3 uL, uSunC, uDirs[${DIRS}]; uniform mat4 uSun, uSky[${DIRS}]; uniform sampler2DShadow tSun, tSky; uniform samplerCube uAround; uniform float uLod, uOn, uSoft;
  float sat(float x) { return clamp(x, 0.0, 1.0); }
  float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
  float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  float line(float d, float w, float px) { return sat((w - d) / px + 0.5) * min(1.0, 2.0 * w / px + 0.02); }
  void plates(vec2 q, vec2 s, float w, vec2 px, inout float seam, inout float tone, float k) {
    vec2 g = q / s; float row = floor(g.y); g.x += h1(row + s.x * 91.0) * 7.0; vec2 c = floor(g); float wide = 1.0 + floor(h2(c.yy + s * 77.0) * 2.0); g.x /= wide; c.x = floor(g.x); vec2 f = (0.5 - abs(fract(g) - 0.5)) * vec2(s.x * wide, s.y);
    float far = smoothstep(0.9, 0.3, max(px.x / s.x, px.y / s.y)); tone *= 1.0 + (h2(c + s * 310.0) - 0.5) * k * far; seam = max(seam, max(line(f.x, w, px.x), line(f.y, w, px.y)) * far);
  }
  const vec2 CELL = vec2(0.0021, 0.0037);
  // decks of windows: rows of equal floors, three windows to a flat, lit or dark; from afar an even band of light
  vec3 rooms(vec2 q, vec2 px) {
    vec2 id = floor(q / CELL), f = abs(fract(q / CELL) - 0.5), home = vec2(floor(id.x / 3.0), id.y); float lit = step(0.48, h2(home)) * (0.10 + 0.95 * pow(h2(home + 3.0), 1.6)) * (0.55 + 0.6 * h2(id + 9.0)) * step(0.10, h2(id + 21.0));
    float pane = sat((0.38 - f.x) * CELL.x / px.x + 0.5) * sat((0.27 - f.y) * CELL.y / px.y + 0.5); vec3 c = mix(vec3(1.0, 0.56, 0.25), vec3(1.0, 0.74, 0.46), h2(home + 5.0)); if (h2(home + 14.0) > 0.90) c = vec3(0.62, 0.78, 0.95);
    float row = mix(sat((0.27 - f.y) * CELL.y / px.y + 0.5), 0.54, smoothstep(0.35, 0.8, px.y / CELL.y)), many = 0.166 * row * (0.55 + 0.9 * vn(vec2(q.x * 34.0, id.y * 0.7)));
    return mix(c * pane * lit, vec3(1.0, 0.76, 0.52) * many, smoothstep(0.28, 0.75, px.x / CELL.x * 0.33));
  }
  float sunny(vec3 p) { vec3 q = (uSun * vec4(p, 1.0)).xyz * 0.5 + 0.5; float s = 0.0; for (int i = 0; i < 9; i++) s += texture(tSun, q + vec3((vec2(i % 3, i / 3) - 1.0) * uSoft, -0.0004)); return s / 9.0; }
  void main() {
    int k = int(vQ.z + 0.5); float on = 1.0 - smoothstep(-0.02, 0.02, vSector - uOn); if (k == 5) { gl_FragColor = vec4(vT * on, 1.0); return; }
    vec3 e = normalize(vP), n = normalize(vN), m = normalize(vM); if (dot(n, e) > 0.0) n = -n; vec2 q = vQ.xy, px = vec2(length(vec2(dFdx(q.x), dFdy(q.x))), length(vec2(dFdx(q.y), dFdy(q.y)))) + 1e-7;
    vec3 alb = vec3(0.085, 0.088, 0.098), em = vec3(0.0); float gloss = 24.0, spec = 0.10, tone = 1.0, seam = 0.0;
    if (k < 2) {
      vec2 big = vec2(0.060, 0.030), small = vec2(0.020, 0.010); plates(q, big, 0.00035, px, seam, tone, 0.16); plates(q, small, 0.00014, px, seam, tone, 0.10); alb = k == 1 ? vec3(0.66, 0.655, 0.64) : vec3(0.40, 0.405, 0.415) * mix(1.0, 0.72, step(0.86, h2(floor(q / big) + 5.0)));
      alb *= (0.90 + 0.16 * vn(q * vec2(14.0, 90.0))) * tone * (1.0 - 0.5 * seam); vec2 g = abs(fract(q / small) - 0.5) * small; em = vec3(0.90, 0.77, 0.59) * step(0.965, h2(floor(q / small) + 41.0)) * sat((0.0022 - g.x) / px.x + 0.5) * sat((0.0007 - g.y) / px.y + 0.5);
    } else if (k == 2) { float slab = sat((abs(fract(q.y / CELL.y) - 0.5) - 0.36) * CELL.y / px.y + 0.5) * smoothstep(1.0, 0.4, px.y / CELL.y); alb = mix(vec3(0.10, 0.105, 0.115), vec3(0.34, 0.34, 0.335), max(slab, 0.10)); em = rooms(q, px) * 0.95 + vT * alb; gloss = 70.0; spec = 0.35; }
    else if (k == 3) { plates(q, vec2(0.012, 0.004), 0.0003, px, seam, tone, 0.3); alb *= tone * (1.0 - 0.5 * seam); }
    else { vec2 c = vec2(0.030, 0.0035), f = (0.5 - abs(fract(q / c) - 0.5)) * c; alb = vec3(0.70, 0.71, 0.73) * (1.0 - 0.55 * line(f.y, 0.0004, px.y)) * (1.0 - 0.6 * line(f.x, 0.0006, px.x)); gloss = 40.0; spec = 0.25; }
    // the star with its shadows, then the sky of this very chamber from ${DIRS} sides, as far as the station does not stand in its way
    float sun = max(dot(n, uL), 0.0); if (sun > 0.0) sun *= sunny(vW + m * 0.0016); vec3 amb = vec3(0.0), env = vec3(0.0), r = reflect(e, n);
    for (int i = 0; i < ${DIRS}; i++) { float c = max(dot(n, uDirs[i]), 0.0), g = pow(max(dot(r, uDirs[i]), 0.0), 6.0); if (c + g < 0.01) continue; vec3 t = (uSky[i] * vec4(vW + m * 0.005, 1.0)).xyz * 0.5 + 0.5, light = texture(tSky, vec3((t.xy + vec2(i & 3, i >> 2)) * 0.25, t.z - 0.0015)) * (min(textureLod(uAround, uDirs[i], uLod).rgb, vec3(0.30)) * 0.62 + vec3(0.024, 0.026, 0.034)); amb += light * c; env += light * g; }
    amb *= 4.0 / ${DIRS}.0; env *= 9.0 / ${DIRS}.0; float f = pow(1.0 - max(dot(n, -e), 0.0), 4.0), hl = pow(max(dot(n, normalize(uL - e)), 0.0), gloss) * (gloss + 8.0) / 30.0 * sun;
    gl_FragColor = vec4(alb * (uSunC * sun * 1.35 + amb + 0.010) + spec * (uSunC * hl * 1.1 + env * 0.8) + (env + 0.025) * f * 0.35 + em * on, 1.0);
  }`;
/** lays the finished picture over what is there (premultiplied), dithered like the rest of the outside */
export const LAY_VERT = 'varying vec2 v; void main() { v = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
export const LAY_FRAG = /* glsl */`varying vec2 v; uniform sampler2D t;
#ifdef FRONT
  uniform sampler2D uFront;
#endif
  float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  void main() { vec4 c = min(texture2D(t, v), 24.0);
#ifdef FRONT
    c *= 1.0 - texture2D(uFront, v).r;
#endif
    gl_FragColor = vec4(c.rgb * (1.0 + (h(gl_FragCoord.xy) + h(gl_FragCoord.yx + 91.0) - 1.0) * 0.016), c.a); }`;
