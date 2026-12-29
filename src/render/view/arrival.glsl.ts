// Surfaces of the station seen from outside (arrival.ts). Everything smaller than about two metres is painted here: plates, seams, windows with rooms behind them.
import { SCENES } from './space.glsl';

/** The sky of the flight: the blue planet of chamber 01 with a low sun, without the painted ring that hangs there. Uses the painter of space.glsl.ts. */
export function skyShader(): string {
  const mark = 'vec3 dirOf(vec2 t)', call = 'scene(dirOf('; if (!SCENES.includes(mark) || !SCENES.includes(call)) return SCENES;
  return SCENES.replace(mark, /* glsl */`uniform vec3 uDownTo, uDay;
  /** the planet at sunrise: low light over the clouds, towns still lit where it is night. D = towards its centre */
  vec3 dawn(vec3 d, vec3 D, vec3 L, vec3 col) {
    const float R = 0.930; vec3 o = -D; vec2 t = ball(o, d, R); float b = length(cross(o, d)), tc = -dot(o, d); vec3 at = normalize(o + d * max(tc, 0.0)); float day = smoothstep(-0.16, 0.26, dot(at, L)), near = pow(max(dot(d, uL), 0.0), 26.0);
    if (t.x > 0.0) {
      vec3 n = (o + d * t.x) / R; float ndl = dot(n, L), ndv = -dot(n, d), lit = smoothstep(-0.03, 0.42, ndl); vec3 p = n * 5.2 + vec3(1.1, 4.7, 2.3);
      float land = fbm(p + 0.4 * fbm(p * 2.0, 5), 10), h = smoothstep(0.495, 0.508, land), rough = ridge(n * 44.0, 7); vec3 sea = mix(vec3(0.004, 0.022, 0.070), vec3(0.012, 0.075, 0.120), smoothstep(0.42, 0.50, land)), soil = mix(vec3(0.040, 0.066, 0.026), vec3(0.20, 0.135, 0.070), smoothstep(0.42, 0.60, fbm(n * 9.0 + 9.0, 6))) * (0.5 + 1.1 * rough), c = mix(sea, soil, h);
      vec3 warp = vec3(fbm(n * 5.0, 4), fbm(n * 5.0 + 7.0, 4), fbm(n * 5.0 + 13.0, 4)), w1 = vec3(9.0, 13.0, 9.0), w2 = vec3(46.0, 64.0, 46.0); vec3 m = n + L * 0.0035;
      float cover = fbm(n * w1 + warp * 2.4, 5), f0 = fbm(n * w2 + warp * 10.0, 8), f1 = fbm(m * w2 + warp * 10.0, 6), cl = cover * 0.60 + f0 * 0.55, cloud = smoothstep(0.50, 0.70, cl) * smoothstep(0.34, 0.52, cover), relief = clamp(0.75 + (f0 - f1) * 5.0, 0.25, 1.7);
      c *= 1.0 - 0.6 * smoothstep(0.48, 0.66, cover * 0.60 + f1 * 0.55); c = mix(c, vec3(0.78, 0.82, 0.88) * relief, cloud * 0.96);
      vec3 sun = uSunC * mix(vec3(1.0, 0.34, 0.12), vec3(1.0, 0.93, 0.84), smoothstep(0.0, 0.32, ndl)); c *= sun * lit * 1.75; c += (1.0 - h) * (1.0 - cloud) * uSunC * vec3(1.0, 0.72, 0.42) * pow(max(dot(n, normalize(uL - d)), 0.0), 60.0) * 0.9 * lit;
      float town = smoothstep(0.44, 0.66, fbm(n * 17.0 + 3.0, 6)) * h, web = pow(ridge(n * 38.0, 5), 3.0), spark = 0.0; for (int i = 0; i < 3; i++) { vec3 u = n * (i == 0 ? 420.0 : i == 1 ? 760.0 : 1300.0), k = h33(floor(u) + float(i) * 9.0), v = fract(u) - 0.5 - (k - 0.5) * 0.5; spark += exp(-dot(v, v) * 26.0) * step(0.35, k.x) * (0.4 + 2.2 * k.y * k.y); } c += vec3(1.0, 0.56, 0.20) * town * spark * (0.10 + 3.0 * web * web) * (1.0 - smoothstep(-0.06, 0.09, ndl)) * (1.0 - 0.8 * cloud) * 1.9; c += vec3(0.010, 0.017, 0.034) * (0.35 + cloud * relief);
      float air = pow(1.0 - ndv, 4.0); c = mix(c, vec3(0.09, 0.24, 0.60) * day * (0.8 + near), sat(air * 0.42 + 0.01)); c += vec3(0.32, 0.64, 1.25) * pow(1.0 - ndv, 14.0) * day * 1.1; col = c;
    } else if (tc > 0.0) { float h = b - R; col *= 1.0 - 0.85 * exp(-h / 0.006) * day; col += (vec3(0.26, 0.58, 1.30) * exp(-h / 0.0034) * 2.0 + vec3(0.08, 0.22, 0.80) * exp(-h / 0.010) * 0.34) * day + uSunC * (vec3(1.0, 0.52, 0.22) * exp(-h / 0.0035) * 2.2 + vec3(1.0, 0.45, 0.20) * exp(-h / 0.012) * 0.25) * near; col += vec3(0.05, 0.12, 0.08) * exp(-pow((h - 0.011) / 0.0022, 2.0)) * 0.35; }
    return col;
  }
  vec3 sight(vec3 d) {
    vec3 col = deep(d, vec3(0.45, 0.62, 1.0), 0.9);
    // a small moon, half lit
    { vec3 P = aim(-44.0, 15.0) * 9.0; vec2 t = ball(-P, d, 0.17); if (t.x > 0.0) { vec3 n = normalize(d * t.x - P), g = vec3(0.0); float h = 0.0, r = 0.0; craters(n * 0.8, h, g, r); g -= n * dot(g, n); n = normalize(n - g * 0.5); col = vec3(0.30, 0.29, 0.28) * (0.6 + 0.8 * fbm(n * 3.0, 5)) * (uSunC * max(dot(n, uL), 0.0) * 1.6 + vec3(0.004, 0.006, 0.012)); } }
    return dawn(d, uDownTo, uDay, col);
  }
  ${mark}`).replaceAll(call, 'sight(dirOf(');
}

export const STATION_VERT = /* glsl */`
  attribute vec4 aSurf; varying vec3 vP, vN; varying vec4 vS; varying float vSeed;
  #ifdef USE_INSTANCING
    attribute float aSeed;
  #endif
  void main() {
    vec4 p = vec4(position, 1.0); vec3 n = normal; vSeed = 0.0;
    #ifdef USE_INSTANCING
      p = instanceMatrix * p; n = normalize(mat3(instanceMatrix) * n); vSeed = aSeed;
    #endif
    p = modelMatrix * p; n = mat3(modelMatrix) * n; vP = p.xyz; vN = n; vS = aSurf; gl_Position = projectionMatrix * viewMatrix * p;
  }`;
export const DEPTH_FRAG = /* glsl */`void main() { gl_FragColor = vec4(1.0); }`;

export const STATION_FRAG = /* glsl */`
  precision highp sampler2DShadow;
  varying vec3 vP, vN; varying vec4 vS; uniform samplerCube uSpace; uniform vec3 uSunDir, uSunC, uEye; uniform mat4 uShA, uShB; uniform sampler2DShadow tShA, tShB; uniform float uTime, uGoal, uGoalLit, uWake, uOpen; varying float vSeed;
  const float PI = 3.14159265, HALL = 52.35988;
  float sat(float x) { return clamp(x, 0.0, 1.0); }
  float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
  float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  /** how much of the pixel a line of half width w covers that lies d metres away */
  float line(float d, float w, float px) { return sat((w - d) / px + 0.5) * min(1.0, 2.0 * w / px + 0.02); }

  float shadow(vec3 p, vec3 n) {
    vec4 b = uShB * vec4(p + n * 0.9, 1.0); vec3 q = b.xyz * 0.5 + 0.5; float s = 0.0;
    if (all(lessThan(abs(q - 0.5), vec3(0.495)))) { for (int i = 0; i < 4; i++) s += texture(tShB, q + vec3(vec2(i & 1, i >> 1) - 0.5, 0.0) * vec3(1.6 / 4096.0, 1.6 / 4096.0, 0.0)); return s * 0.25; }
    b = uShA * vec4(p + n * 3.5, 1.0); q = b.xyz * 0.5 + 0.5; if (any(greaterThan(abs(q - 0.5), vec3(0.499)))) return 1.0;
    for (int i = 0; i < 9; i++) s += texture(tShA, q + vec3(vec2(i % 3, i / 3) - 1.0, 0.0) * vec3(1.5 / 4096.0, 1.5 / 4096.0, 0.0)); return s / 9.0; // wide: the sun grazes most of the ring
  }

  /** plates of size s in rows; adds seams, gives the plate its own number and a tiny tilt */
  void plates(vec2 q, vec2 s, float w, vec2 px, inout float seam, out float id) {
    vec2 g = q / s; float row = floor(g.y); g.x += h1(row + s.x) * 7.0; vec2 c = floor(g); float wide = 1.0 + floor(h2(c.yy + s) * 2.0); g.x /= wide; c.x = floor(g.x);
    vec2 f = (0.5 - abs(fract(g) - 0.5)) * vec2(s.x * wide, s.y); id = h2(c + s * 3.1); seam = max(seam, max(line(f.x, w, px.x), line(f.y, w, px.y)));
  }
  /** decks of 4 metres with long low windows, round at both ends, and the rooms behind them; far away they turn into stable sparks */
  vec3 decks(vec2 q, vec2 px, float seed, float busy, vec3 e, out float glass) {
    float deck = floor(q.y / 4.0), len = 13.09 * (1.0 + floor(h1(deck * 3.7 + seed) * 3.0)), u = q.x + h1(deck + seed) * 60.0, room = floor(u / len), r = h2(vec2(room, deck) + seed), on = step(1.0 - busy, r), p = max(px.x, px.y); vec2 f = vec2((fract(u / len) - 0.5) * len, (fract(q.y / 4.0) - 0.5) * 4.0);
    float d = length(vec2(max(abs(f.x) - len * 0.5 + 1.9, 0.0), f.y)) - 0.80; glass = sat(-d / p + 0.5);
    // a room behind the glass: a lamp along the ceiling, floor, back wall
    vec2 a = vec2(u, f.y + 1.1); float t = min(7.0 / max(e.z, 0.05), min((e.y > 0.0 ? 2.5 - a.y : -0.3 - a.y) / (abs(e.y) < 1e-3 ? 1e-3 : e.y), 40.0)); vec3 at = vec3(a, 0.0) + e * t;
    float shade = at.y > 2.4 ? 0.35 + 2.6 * step(abs(at.z - 3.0), 0.5) : at.y < -0.2 ? 0.16 : 0.42 + 0.5 * exp(-abs(fract(at.x / 6.5) - 0.5) * 9.0); vec3 tint = mix(vec3(1.0, 0.56, 0.23), vec3(1.0, 0.76, 0.48), h1(r * 91.0)); if (r > 0.985) tint = vec3(0.55, 0.85, 1.0);
    vec3 sharp = tint * on * glass * shade * (0.45 + 1.0 * h1(r * 37.0));
    // far: sparks on a grid that grows with the size of a pixel
    float l = max(log2(p / 1.5), 0.0), l0 = floor(l), v = 0.0; for (int i = 0; i < 2; i++) { float k = l0 + float(i), z = exp2(k); vec2 g = floor(q / (vec2(5.0, 4.0) * z)); vec2 w = (fract(q / (vec2(5.0, 4.0) * z)) - 0.5 + 0.3 * (vec2(h2(g + 3.3), 0.5) - 0.5)) * vec2(5.0, 4.0) * z / px; float s = pow(h2(g + seed + k * 7.0), 4.0 / (0.4 + busy)) * exp(-dot(w, w) * 1.1) * 3.4; v += s * (i == 0 ? 1.0 - fract(l) : fract(l)); }
    float block = h2(floor(q / vec2(80.0, 25.0)) + seed); vec3 far = vec3(1.0, 0.62, 0.29) * v * 1.25 * smoothstep(0.75 - busy, 1.0 - busy * 0.4, block);
    return mix(sharp, far, smoothstep(0.45, 1.5, p / 1.2));
  }
  /** a hall behind a window 46 by 76 metres: marble, brass, tall lamps, a polished floor. o = place on the glass, e = view ray (x along, y up, z in) */
  vec3 hallLight(vec2 o, vec3 e, float seed, float px, bool goal) {
    const float W = 50.0, H = 76.0, D = 110.0; vec3 p = vec3(o, 0.0), g = vec3(((e.x > 0.0 ? W : 0.0) - p.x) / (abs(e.x) < 1e-4 ? 1e-4 : e.x), ((e.y > 0.0 ? H : 0.0) - p.y) / (abs(e.y) < 1e-4 ? 1e-4 : e.y), D / max(e.z, 1e-3)); float t = min(g.x, min(g.y, g.z)); vec3 a = p + e * t, c; float k = px * (1.0 + t * 0.012), mirror = 1.0;
    if (g.y <= t && e.y < 0.0) { // the floor mirrors what stands on it
      float r = min(((e.x > 0.0 ? W : 0.0) - a.x) / (abs(e.x) < 1e-4 ? 1e-4 : e.x), (D - a.z) / max(e.z, 1e-3)); float in1 = max(line(abs(a.x - 12.0), 0.22, k), max(line(abs(a.x - 38.0), 0.22, k), line(abs(fract(a.z / 14.0) - 0.5) * 14.0, 0.16, k * 2.0))); c = vec3(0.035, 0.028, 0.024) + vec3(0.85, 0.50, 0.18) * in1 * 0.55; vec3 b = a + vec3(e.x, -e.y, e.z) * r; mirror = 0.22 + 0.5 * pow(1.0 - abs(e.y), 4.0); c += vec3(0.10, 0.075, 0.05) * exp(-abs(a.z - 40.0) / 40.0); if (b.y > H) return c; vec3 q = b; float z = q.z > D - 0.5 ? q.x : q.z; float lamp = exp(-pow((abs(fract(z / 25.0) - 0.5) * 25.0) / 0.7, 2.0)) * smoothstep(2.0, 6.0, q.y) * smoothstep(60.0, 50.0, q.y); return c + (vec3(0.11, 0.075, 0.042) + vec3(1.0, 0.62, 0.29) * lamp * 4.0) * mirror * (goal ? 1.0 : 0.6); }
    if (g.y <= t) { // ceiling: long rows of light
      float s = abs(fract(a.x / 12.5) - 0.5) * 12.5; c = vec3(0.030, 0.021, 0.013) + vec3(1.0, 0.63, 0.30) * (line(s, 0.35, k) * 6.0 + 0.16 * exp(-s / 1.3)) * step(4.0, a.z); c *= 1.0 - 0.6 * line(abs(fract(a.z / 14.0) - 0.5) * 14.0, 0.8, k); return c * (goal ? 1.0 : 0.6); }
    bool back = g.z <= t; float u = back ? a.x : a.z, bay = abs(fract(u / 25.0 + (back ? 0.5 : 0.0)) - 0.5) * 25.0; vec2 st = vec2(u / 12.5, a.y / 15.2); float slab = 0.86 + 0.18 * h2(floor(st) + seed + (back ? 3.0 : 0.0)) - 0.10 * vn(vec2(u, a.y) * 0.7 + seed); vec2 sf = (0.5 - abs(fract(st) - 0.5)) * vec2(12.5, 15.2);
    float up = a.y / H; c = vec3(0.62, 0.42, 0.245) * slab * (0.055 + 0.95 * exp(-bay / 2.7) + 0.07 * up * up + 0.08 * exp(-a.y / 5.0)); { float fin = abs(fract(u / 5.0) - 0.5) * 5.0; c *= 0.55 + 0.45 * smoothstep(1.75, 1.95, fin) + 0.25 * line(abs(fin - 1.9), 0.12, k); }; c = mix(c, vec3(0.40, 0.21, 0.06), max(line(sf.x, 0.09, k), line(sf.y, 0.09, k)) * 0.9);
    float tall = smoothstep(2.0, 2.6, a.y) * smoothstep(60.0, 59.4, a.y); c = mix(c, vec3(0.02), line(bay, 0.95, k) * tall); c += vec3(1.0, 0.62, 0.29) * (line(bay, 0.36, k) * 7.0) * tall;
    // a gallery half way up, and a dark door with a bright frame at the end
    float rail = line(abs(a.y - 24.0), 0.9, k); c = mix(c, vec3(0.05, 0.035, 0.02), rail); c += vec3(1.0, 0.66, 0.34) * line(abs(a.y - 22.6), 0.22, k) * 2.2;
    if (back) { float d = length(a.xy - vec2(25.0, 30.0)); c = mix(c, vec3(0.012, 0.010, 0.012), sat((17.5 - d) / k + 0.5)); c += vec3(1.0, 0.64, 0.32) * (line(abs(d - 15.0), 0.55, k) * 7.0 + 0.7 * exp(-abs(d - 15.0) / 1.4) + 0.10 * exp(-abs(d - 15.0) / 7.0)) + vec3(1.0, 0.60, 0.27) * line(abs(d - 17.5), 0.18, k) * 1.2;
      float cone = max(abs(a.x - 25.0) - 2.1 * sat((a.y - 21.0) / 9.0), max(a.y - 33.0, 21.0 - a.y)), cord = max(abs(a.x - 25.0) - 0.12, 33.0 - a.y); c = mix(c, vec3(0.95, 0.56, 0.20) * (0.35 + 0.5 * sat((a.x - 23.0) / 4.0)), max(sat(-cone / k + 0.5), line(abs(a.x - 25.0), 0.14, k) * step(33.0, a.y) * step(a.y, 60.0))); } // the sign of the house
    return c * (back ? 0.95 : 0.8) * (goal ? 1.0 : 0.6);
  }

  void main() {
    int kind = int(vS.z + 0.5); vec2 q = vS.xy, px = max(vec2(length(vec2(dFdx(q.x), dFdy(q.x))), length(vec2(dFdx(q.y), dFdy(q.y)))), 1e-4); float p1 = max(px.x, px.y);
    vec3 V = normalize(uEye - vP), N = normalize(vN); if (dot(N, V) < 0.0) N = -N; vec3 n = N; float dist = length(uEye - vP), glow = vS.w, seed = vSeed, on = 1.0;
    if (uWake < 2.0 && seed == 0.0) { // the lights go on one sector of the ring after another, both ways round, then spokes, hub and halo
      float r = length(vP.xz), sector = floor(abs(fract(atan(vP.z, vP.x) / (2.0 * PI) - 0.34 + 0.5) - 0.5) * 48.0 + 0.5) / 24.0, w = r > 1800.0 ? 0.74 * sector : 1.02 - 0.24 * r / 1800.0 + 0.0001 * max(vP.y, 0.0), d = uWake - w; on = smoothstep(0.0, 0.010, d) * (1.0 + 1.1 * exp(-max(d, 0.0) * 45.0)); }
    glow *= on;
    // surface: base colour of the metal (reflection), of what is painted (diffuse), roughness, own light
    vec3 F0 = vec3(0.17, 0.175, 0.19), diff = vec3(0.020, 0.021, 0.024), own = vec3(0.0); float rough = 0.42, seam = 0.0, a = 0.5, b = 0.5, c = 0.5;
    vec3 t0 = normalize(abs(N.y) < 0.98 ? vec3(-N.z, 0.0, N.x) : vec3(1.0, 0.0, 0.0)), t1 = cross(N, t0);
    vec3 ray = vec3(0.0, 0.0, 1.0); { vec3 I = -V, T = normalize(vec3(-N.z, 0.0, N.x) + 1e-5); ray = vec3(dot(I, T), I.y, -dot(I, N)); } // along, up, in
    if (kind == 0 || kind == 6 || kind == 1) {
      float s = 0.0; plates(q, vec2(26.18, 15.0), 0.22, px, seam, a); plates(q + 3.0, vec2(6.5, 3.75), 0.07, px, s, b); if (dist < 700.0) { float z = 0.0; plates(q + 1.7, vec2(1.6, 1.25), 0.025, px, z, c); s = max(s, z * 0.6 * step(0.55, b)); }
      if (seed == 0.0 && vP.y > -1160.0 && dot(vP.xz, vP.xz) < 180000.0) { // mast and hub: large even panels with upright joints, no courses
        a = 0.42 + 0.22 * h1(floor(q.x / 52.36) + floor(q.y / 60.0) * 7.0); b = 0.5 + 0.35 * (b - 0.5); seam = 0.0; plates(q.yx + 5.0, vec2(30.0, 26.18), 0.22, px.yx, seam, c); s *= 0.4; }
      seam = max(seam, s * 0.55); float fade = smoothstep(9.0, 2.0, p1);
      F0 *= 0.66 + 0.55 * a + (b - 0.5) * 0.36 * fade; diff *= 0.6 + 0.9 * a; rough = 0.30 + 0.24 * a + 0.12 * (b - 0.5) + 0.05 * vn(q * 0.6);
      n = normalize(N + t0 * ((a - 0.5) * 0.014 + (b - 0.5) * 0.020 * fade + (c - 0.5) * 0.02) + t1 * ((h1(a * 77.0) - 0.5) * 0.014 + (h1(b * 55.0) - 0.5) * 0.020 * fade));
      if (a > 0.86) { F0 *= 0.45; rough = 0.25; } // dark glassy fields
      // inlaid brass: one line in some of the plates' rows
      float lane = h1(floor(q.y / 15.0) + 3.0), in1 = line(abs(fract(q.y / 15.0) - 0.5) * 15.0, 0.16, px.y) * step(0.62, lane) * (kind == 1 ? 0.0 : 1.0); F0 = mix(F0, vec3(0.92, 0.62, 0.27), in1); diff *= 1.0 - in1;
      F0 *= 1.0 - 0.85 * seam; diff *= 1.0 - 0.8 * seam;
    }
    if (kind == 0 || kind == 6) {
      float g, busy = kind == 6 ? 0.46 : 0.07; float strip = kind == 6 ? 1.0 : step(0.80, h1(floor(q.y / 15.0) * 1.7 + floor(q.x / 105.0) * 3.3)); vec3 w = decks(q, px, 2.0 + seed, busy, ray, g); own += w * strip * (kind == 6 ? 1.35 : 1.0) * (1.0 - seam);
      float gl = g * strip * smoothstep(3.0, 1.0, p1) * step(0.35, h2(floor(q / vec2(16.0, 5.0)))); F0 = mix(F0, vec3(0.05), gl); rough = mix(rough, 0.08, gl); diff *= 1.0 - gl;
    } else if (kind == 1) {
      // the gallery: in every third sector tall six-sided windows of great halls, elsewhere decks from top to bottom
      float h = q.y - 56.0, hall = floor(q.x / HALL), x = q.x - (hall + 0.5) * HALL; bool goal = abs(hall - uGoal) < 0.5; float r = h1(hall * 1.37 + 5.0), lit = goal ? uGoalLit : abs(hall - uGoal) < 5.5 ? 0.035 + 0.03 * r : r > 0.36 ? 0.26 + 0.55 * h1(hall + 9.0) : 0.03;
      float shape = max(max(abs(x) - 23.0, abs(h) - 38.0), (abs(x) + abs(h) - 48.0) * 0.7071), open = mod(floor(hall / 6.0), 3.0) == 2.0 ? sat(-shape / p1 + 0.5) : 0.0;
      if (goal && uOpen > 0.5 && open > 0.5) discard; // a real hall stands behind it
      if (open > 0.0) {
        vec3 in1 = hallLight(vec2(x + 25.0, h + 38.0), ray, hall, p1, goal), far = vec3(0.42, 0.25, 0.115); F0 = mix(F0, vec3(0.045), open); diff *= 1.0 - open; rough = mix(rough, 0.04, open); n = normalize(mix(n, normalize(N + t0 * (h1(floor((x + 23.0) / 11.5) + hall) - 0.5) * 0.008), open));
        own = mix(in1, far, smoothstep(2.5, 9.0, p1)) * lit * open;
      } else if (mod(floor(hall / 6.0), 3.0) != 2.0) { float g; vec3 w = decks(q, px, 11.0, 0.40, ray, g); own += w * 1.05; float gl = g * smoothstep(3.0, 1.0, p1); F0 = mix(F0, vec3(0.05), gl); rough = mix(rough, 0.08, gl); }
    } else if (kind == 2) { F0 = vec3(0.93, 0.62, 0.27); diff = vec3(0.012, 0.007, 0.002); rough = 0.30 + 0.10 * vn(q * vec2(0.4, 3.0)); }
    else if (kind == 3) { own = vec3(1.0, 0.63, 0.30) * 3.0 * mix(step(0.012, fract(q.x / 26.18)), 0.99, smoothstep(0.3, 2.0, px.x)); }
    else if (kind == 4) { // ribbed dark metal
      vec2 g = q / vec2(1.3, 13.0); float f = fract(g.x) - 0.5, fine = smoothstep(0.55, 0.2, px.x), joint = line((0.5 - abs(fract(g.y) - 0.5)) * 13.0, 0.10, px.y); a = h2(floor(q / vec2(10.4, 13.0))); n = normalize(N + t0 * f * 0.55 * fine); F0 = vec3(0.13, 0.135, 0.15) * (0.90 + 0.16 * a) * (1.0 - 0.75 * joint) * (1.0 - 0.6 * fine * smoothstep(0.36, 0.48, abs(f))); rough = 0.34 + 0.10 * a; }
    else if (kind == 5) { // radiators: fine blades
      float fine = smoothstep(0.9, 0.3, px.y); F0 = vec3(0.20, 0.20, 0.215) * mix(0.75, 0.45 + 0.6 * step(0.5, fract(q.y / 1.1)), fine); float s = 0.0; plates(q, vec2(40.0, 11.0), 0.25, px, s, a); F0 *= (0.75 + 0.5 * a) * (1.0 - 0.8 * s); rough = 0.34; F0 = mix(F0, vec3(0.9, 0.6, 0.26), line(abs(fract(q.x / 40.0) - 0.5) * 40.0, 0.3, px.x) * 0.7); }
    else if (kind == 7) own = vec3(0.5, 0.85, 1.0) * 3.0;
    else if (kind == 8) { F0 = vec3(0.02); own = vec3(0.45, 0.78, 1.30) * (seed < 0.0 ? 0.04 : 1.15 + 0.1 * sin(uTime * 31.0 + seed)); }

    // sun with its shadows
    float nl = dot(n, uSunDir), nv = max(dot(n, V), 0.02), sh = dot(N, uSunDir) > 0.0 && nl > 0.0 ? shadow(vP, N) : 0.0; if (kind == 2) sh *= 1.0 - 0.95 * min(glow * 3.0, 1.0); // bars seen edge-on would sparkle
    vec3 H = normalize(uSunDir + V); float nh = max(dot(n, H), 0.0), al = max(rough * rough, 0.004), a2 = al * al, d = nh * nh * (a2 - 1.0) + 1.0, k = al * 0.5, D = a2 / (PI * d * d), G = 0.25 / ((nv * (1.0 - k) + k) * (max(nl, 0.0) * (1.0 - k) + k)); vec3 F = F0 + (1.0 - F0) * pow(1.0 - max(dot(V, H), 0.0), 5.0);
    vec3 col = uSunC * max(nl, 0.0) * sh * (diff * 1.6 + F0 * 0.26 + min(D * G, 9.0) * F * 0.60);
    if (seed != 0.0) col *= 0.45; // ships are painted darker than the hull they pass
    // planet and sky, mirrored in the metal; the disc of the sun itself is left out
    vec3 R = reflect(-V, n); float fr = pow(1.0 - nv, 5.0); vec3 E = min(textureLod(uSpace, R, 1.0 + rough * 11.0).rgb, vec3(kind == 2 && glow > 0.0 ? 0.35 : 2.0)), amb = min(textureLod(uSpace, n, 9.0).rgb, vec3(1.2)), Fe = F0 + (max(vec3(1.0 - rough), F0) - F0) * fr;
    float occ = kind == 1 ? 0.55 : 1.0 - 0.45 * sat(glow); col += (E * Fe * 1.5 + amb * (diff * 5.0 + F0 * 0.12)) * occ + F0 * vec3(0.010, 0.014, 0.024);
    // lamps of the gallery on its own soffit and sill
    if (glow > 0.0) { float e = 58.0 - abs(vP.y), w = (length(vP.xz) - 2366.0) / 24.0; col += vec3(1.0, 0.72, 0.46) * glow * (F0 * 0.55 + diff * 2.0) * (kind == 2 ? 0.55 : 1.0) * (0.012 + 3.0 / (1.0 + max(e, 0.0) * 0.55 + max(e, 0.0) * max(e, 0.0) * 0.012 + (1.0 - sat(w)) * 7.0)) * (0.55 + 0.45 * sat(1.0 - abs(N.y))); }
    gl_FragColor = vec4(col + own * on, 1.0);
  }`;

export const SKY_VERT = /* glsl */`varying vec3 vDir; uniform mat4 uInv; void main() { vec4 p = uInv * vec4(position.xy, 1.0, 1.0); vDir = p.xyz / p.w; gl_Position = vec4(position.xy, 1.0, 1.0); }`;
export const SKY_FRAG = /* glsl */`uniform samplerCube uSpace; uniform vec3 uSunDir, uDownTo; uniform float uFlare; varying vec3 vDir;
  void main() { // the star is drawn here and not in the cube: a sharp disc and an even glow
    vec3 d = normalize(vDir), c = textureLod(uSpace, d, 0.0).rgb; float a = length(d - uSunDir), clear = smoothstep(0.928, 0.934, length(cross(uDownTo, d))), px = fwidth(a);
    c += vec3(1.0, 0.86, 0.66) * (26.0 * clamp((0.0105 - a) / px + 0.5, 0.0, 1.0) * clear + ((0.62 + uFlare * 4.0) * exp(-a / (0.022 + 0.006 * uFlare)) + 0.105 * exp(-a / 0.10)) * mix(0.35, 1.0, clear)); gl_FragColor = vec4(c, 1.0);
  }`;

/** navigation lights: points of light with a fixed size on the screen that shrink no further than a pixel */
export const LIGHT_VERT = /* glsl */`
  attribute vec4 aLight; attribute vec3 color; varying vec3 vC; uniform float uTime, uPx;
  void main() { // aLight: size in metres, rhythm, phase, brightness
    vec4 p = viewMatrix * vec4(position, 1.0); float s = aLight.x * uPx / max(-p.z, 1.0), beat = aLight.y > 0.0 ? smoothstep(0.90, 0.96, sin(uTime * aLight.y + aLight.z) * 0.5 + 0.5) : 1.0;
    vC = color * aLight.w * beat * min(1.0, s * s / 9.0 + 0.10); gl_PointSize = clamp(s, 3.0, 80.0); gl_Position = projectionMatrix * p; if (beat < 0.01) gl_Position.z = 2.0 * gl_Position.w;
  }`;
export const LIGHT_FRAG = /* glsl */`varying vec3 vC; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vC * (exp(-r * r * 26.0) * 3.0 + 0.22 * exp(-r * 5.0) * smoothstep(1.0, 0.6, r)), 0.0); }`;
