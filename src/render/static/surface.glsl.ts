// Procedural surfaces. Coordinates are metres on the face (u right, v up), aligned with the 1 m grid. All lines are box filtered with
// the pixel footprint, so they fade to their mean instead of shimmering.
export const SURFACE_PARS = /* glsl */`
uniform sampler2D uDetail; uniform float uTime; uniform vec3 uGlow; uniform vec3 uGlowShow;
struct Surf { vec3 alb; float rough; float metal; vec2 tilt; vec3 emit; };
float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
/** share of the pixel footprint f around d that lies inside [-w, w] */
float band(float d, float w, float f) { f = max(f, 1e-4); return clamp((min(d + 0.5 * f, w) - max(d - 0.5 * f, -w)) / f, 0.0, 1.0); }
/** filtered step: 1 for d > 0 */
float above(float d, float f) { return clamp(d / max(f, 1e-4) + 0.5, 0.0, 1.0); }
/** groove at a panel edge: like band, and solid in the gap left by rounded corners */
float gap(float d, float w, float f) { return max(band(d, w, f), above(-d - w, f) * step(d, -w)); }
/** distance to the edge of a rounded rectangle [0,s], positive inside; g = inward direction */
float panelEdge(vec2 p, vec2 s, float r, out vec2 g) {
  vec2 q = min(p, s - p), sg = vec2(p.x < s.x * 0.5 ? 1.0 : -1.0, p.y < s.y * 0.5 ? 1.0 : -1.0);
  if (q.x < r && q.y < r) { vec2 e = vec2(r) - q; float l = max(length(e), 1e-4); g = e / l * sg; return r - l; }
  if (q.x < q.y) { g = vec2(sg.x, 0.0); return q.x; } g = vec2(0.0, sg.y); return q.y;
}
`;

export const SURFACES: Record<string, string> = {
  ceramic: /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s; vec2 c = floor(uv * 0.5), p = uv - c * 2.0, sz = vec2(2.0); float k = h12(c + seed);
  if (k < 0.13) { sz.y = 1.0; c.y += step(1.0, p.y) * 0.5; p.y = mod(p.y, 1.0); } else if (k < 0.22) { sz.x = 1.0; c.x += step(1.0, p.x) * 0.5; p.x = mod(p.x, 1.0); }
  vec2 g, r = h22(c * 2.0 + seed * 1.7); float d = panelEdge(p, sz, 0.05, g), fe = dot(abs(g), fw);
  float seam = gap(d, 0.0065, fe), bev = clamp((0.03 - d) / 0.0235, 0.0, 1.0) * (1.0 - seam) * clamp(0.022 / fe, 0.0, 1.0);
  vec4 n = texture2D(uDetail, uv * 0.21 + r * 7.0), m = texture2D(uDetail, uv * 1.35 + r.yx * 3.0);
  // screws in the corners of some panels
  vec2 q = min(p, sz - p) - 0.11; float sd = length(q), screw = r.x > 0.45 ? 1.0 - above(sd - 0.011, f) : 0.0, ring = r.x > 0.45 ? band(sd - 0.0125, 0.003, f) : 0.0;
  float smudge = smoothstep(0.35, 1.0, n.r) * 0.8 + smoothstep(0.62, 0.9, m.a) * 0.35, speck = smoothstep(0.80, 0.90, m.g) * 0.10 * clamp(0.02 / f, 0.0, 1.0);
  float tone = 0.955 + 0.055 * r.y;
  s.alb = vec3(0.815, 0.825, 0.83) * tone; s.alb *= mix(vec3(1.0), vec3(1.0, 0.985, 0.955), step(0.86, r.x) * 0.8);
  s.alb *= 1.0 - 0.045 * smudge - speck; s.alb *= mix(vec3(1.0), vec3(0.90, 0.875, 0.83), (1.0 - smoothstep(0.35, 0.8, ao)) * (0.45 + 0.8 * n.a));
  s.alb = mix(s.alb, vec3(0.10, 0.105, 0.115), seam * 0.92); s.alb *= 1.0 - 0.12 * bev; s.alb = mix(s.alb, vec3(0.42), screw * 0.75); s.alb *= 1.0 - 0.6 * ring;
  s.rough = 0.25 + 0.10 * r.y + 0.07 * smudge + 0.5 * seam; s.metal = 0.0; s.emit = vec3(0.0);
  s.tilt = -g * bev * 0.62 + (r - 0.5) * 0.010 + (m.ra - 0.5) * 0.006 * clamp(0.02 / f, 0.0, 1.0);
  return s;
}`,
  tile: /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s; vec2 c = floor(uv * 2.0), p = uv - c * 0.5, g, r = h22(c + seed * 3.1); float d = panelEdge(p, vec2(0.5), 0.02, g), fe = dot(abs(g), fw);
  float grout = gap(d, 0.0055, fe), bev = clamp((0.026 - d) / 0.02, 0.0, 1.0) * (1.0 - grout) * clamp(0.014 / fe, 0.0, 1.0);
  vec4 n = texture2D(uDetail, uv * 0.17), m = texture2D(uDetail, uv * 0.9 + r * 5.0);
  float near = clamp(0.12 / f, 0.0, 1.0), grime = (1.0 - smoothstep(0.35, 0.85, ao)) * (0.4 + n.r);
  s.alb = mix(vec3(0.775, 0.805, 0.80), vec3(0.72, 0.77, 0.765), r.x * near) * (0.98 + 0.05 * (r.y - 0.5) * near); if (r.x > 0.965) s.alb *= vec3(0.90, 0.955, 0.945);
  s.alb *= 1.0 - 0.05 * smoothstep(0.5, 0.9, n.r); s.alb *= mix(vec3(1.0), vec3(0.86, 0.84, 0.76), grime);
  s.alb = mix(s.alb, vec3(0.30, 0.315, 0.31) * (1.0 - 0.4 * grime), grout * 0.9);
  s.rough = 0.13 + 0.10 * r.y + 0.04 * m.r + 0.6 * grout; s.metal = 0.0; s.emit = vec3(0.0);
  s.tilt = -g * bev * 0.5 + (r - 0.5) * 0.022 * near + (m.ra - 0.5) * 0.004 * near; return s;
}`,
  plaster: /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s; vec4 n = texture2D(uDetail, uv * 0.085 + seed * 0.13), m = texture2D(uDetail, uv * 0.31 + n.ra * 0.05), t = texture2D(uDetail, uv * 1.7);
  float wall = 1.0 - abs(N.y), near = clamp(0.03 / f, 0.0, 1.0);
  float cw = mix(0.012, 0.05, smoothstep(0.35, 0.8, n.a)), crack = (1.0 - smoothstep(cw * 0.35, cw + f * 0.8, m.b)) * smoothstep(0.42, 0.66, n.a);
  float drip = texture2D(uDetail, vec2(uv.x * 0.42, uv.y * 0.018 + seed)).r * texture2D(uDetail, vec2(uv.x * 1.3, uv.y * 0.05)).a; float stain = smoothstep(0.26, 0.62, drip) * wall;
  float peelH = n.r * 0.75 + m.a * 0.25, peel = smoothstep(0.700, 0.722 + f * 0.3, peelH), lip = band(peelH - 0.706, 0.010, f * 0.4) * near;
  // expansion joints every 4 m keep the metre readable
  vec2 j = abs(mod(uv + 2.0, 4.0) - 2.0); float joint = max(band(j.x, 0.008, fw.x), band(j.y, 0.008, fw.y));
  s.alb = mix(vec3(0.79, 0.77, 0.715), vec3(0.70, 0.685, 0.64), smoothstep(0.3, 0.8, m.r)); s.alb *= 0.96 + 0.08 * (t.r - 0.5) + 0.06 * (t.g - 0.5) * near;
  s.alb = mix(s.alb, s.alb * vec3(0.80, 0.70, 0.54), stain * 0.55); s.alb = mix(s.alb, vec3(0.60, 0.575, 0.525) * (0.92 + 0.16 * t.g), peel * 0.75);
  float low = (1.0 - smoothstep(0.30, 0.85, ao)); s.alb *= mix(vec3(1.0), vec3(0.62, 0.64, 0.50), low * smoothstep(0.25, 0.75, m.r + 0.2 * t.r));
  s.alb *= 1.0 - 0.62 * crack - 0.15 * lip; s.alb = mix(s.alb, vec3(0.25, 0.24, 0.22), joint * 0.7);
  s.rough = 0.82 + 0.12 * t.r - 0.22 * stain; s.metal = 0.0; s.emit = vec3(0.0);
  vec2 dt = vec2(dFdx(t.r), dFdy(t.r)); s.tilt = (vec2(t.r, t.a) - 0.5) * 0.10 * near + (vec2(m.r, m.a) - 0.5) * 0.05 + (n.ga - 0.5) * lip * 0.8; return s;
}`,
  graphite: /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s; vec2 c = floor(uv * 0.5), p = uv - c * 2.0, g, r = h22(c + seed * 2.3); float d = panelEdge(p, vec2(2.0), 0.03, g), fe = dot(abs(g), fw);
  float seam = gap(d, 0.007, fe), bev = clamp((0.024 - d) / 0.017, 0.0, 1.0) * (1.0 - seam) * clamp(0.017 / fe, 0.0, 1.0);
  // ribbed inset inside a smooth frame
  vec2 ig; float id = panelEdge(p - 0.14, vec2(1.72), 0.05, ig); bool inside = all(greaterThan(p, vec2(0.14))) && all(lessThan(p, vec2(1.86))); if (!inside) id = -1.0;
  float inset = above(id - 0.01, dot(abs(ig), fw)), flr = step(0.5, abs(N.y)), pitch = mix(0.1075, 0.05375, flr), x = fract((p.x - 0.14) / pitch) - 0.5, fr = fw.x / pitch;
  float rib = clamp(1.35 - fr * 4.5, 0.0, 1.0) * inset, ax = abs(x), side = smoothstep(0.16 - fr * 0.6, 0.24 + fr * 0.6, ax) * (1.0 - smoothstep(0.36 - fr * 0.6, 0.44 + fr * 0.6, ax));
  float groove = smoothstep(0.24 - fr * 0.5, 0.42 + fr * 0.5, ax); groove = mix(0.42, groove, clamp(1.3 - fr * 2.4, 0.0, 1.0)) * inset;
  vec2 bq = min(p, 2.0 - p) - 0.07; float bd = length(bq), bolt = 1.0 - above(bd - 0.018, f), bring = band(bd - 0.021, 0.004, f), fb = clamp(0.03 / f, 0.0, 1.0);
  vec4 n = texture2D(uDetail, uv * 0.19 + r * 3.0), m = texture2D(uDetail, uv * vec2(2.3, 0.7) + r.yx); float wear = smoothstep(0.62, 0.9, n.r) * 0.6 + smoothstep(0.7, 0.95, m.a) * 0.4;
  s.alb = vec3(0.040, 0.054, 0.079) * (0.85 + 0.3 * r.x) * (0.85 + 0.35 * n.a); s.alb *= 1.0 - 0.62 * groove; s.alb += vec3(0.018, 0.020, 0.024) * wear * (1.0 - groove);
  s.alb = mix(s.alb, vec3(0.008, 0.009, 0.012), max(seam, bring * 0.8)); s.alb = mix(s.alb, vec3(0.085, 0.092, 0.105), bolt);
  s.rough = 0.40 + 0.08 * n.r + 0.10 * wear + 0.10 * r.y + 0.2 * groove + 0.3 * seam; s.metal = 0.35; s.emit = vec3(0.0);
  s.tilt = -g * bev * 0.55 + vec2(sign(x) * side * rib * mix(0.55, 0.3, flr), 0.0) + bq / 0.018 * bolt * 0.5 * fb + (r - 0.5) * 0.014 + ig * band(id - 0.008, 0.008, dot(abs(ig), fw)) * 0.5 * clamp(0.02 / f, 0.0, 1.0);
  return s;
}`,
  concrete: /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s; vec2 c = floor(uv * 0.5), p = uv - c * 2.0, g, r = h22(c + seed * 5.3); float d = panelEdge(p, vec2(2.0), 0.004, g), seam = band(d, 0.005, dot(abs(g), fw)), wall = 1.0 - abs(N.y), up = max(N.y, 0.0), near = clamp(0.03 / f, 0.0, 1.0);
  vec4 n = texture2D(uDetail, uv * 0.07 + seed * 0.21), m = texture2D(uDetail, uv * 0.43), t = texture2D(uDetail, uv * 1.9);
  vec2 q = abs(p - 1.0) - 0.5; float hd = length(q), hole = (1.0 - above(hd - 0.024, f)) * wall, dish = band(hd - 0.032, 0.009, f) * wall;
  float pit = smoothstep(0.80, 0.9, t.g) * near, drip = smoothstep(0.24, 0.58, texture2D(uDetail, vec2(uv.x * 0.36 + seed, uv.y * 0.014)).a * texture2D(uDetail, vec2(uv.x * 1.1, uv.y * 0.04)).r) * wall;
  float lime = smoothstep(0.62, 0.8, texture2D(uDetail, vec2(uv.x * 0.7, uv.y * 0.03 + 0.4)).r) * wall;
  float wet = smoothstep(0.47, 0.60, n.r * 0.8 + m.a * 0.12 + (1.0 - ao) * 0.35) * up, pool = step(0.55, wet);
  s.alb = vec3(0.128, 0.127, 0.124) * (0.72 + 0.62 * m.r) * (0.9 + 0.2 * r.x) * (0.9 + 0.2 * t.r); s.alb *= 1.0 - 0.45 * drip; s.alb += vec3(0.040, 0.042, 0.038) * lime * m.a;
  s.alb *= 1.0 - 0.45 * wet; s.alb *= mix(vec3(1.0), vec3(0.62, 0.72, 0.50), (1.0 - smoothstep(0.3, 0.8, ao)) * m.a * 1.2);
  s.alb *= (1.0 - 0.6 * seam) * (1.0 - 0.85 * hole) * (1.0 - 0.3 * dish) * (1.0 - 0.35 * pit);
  s.rough = mix(0.86 - 0.28 * drip + 0.08 * t.r, 0.05 + 0.04 * m.r, pool); s.metal = 0.0; s.emit = vec3(0.0);
  s.tilt = ((vec2(t.r, t.a) - 0.5) * 0.14 * near + (m.ra - 0.5) * 0.06) * (1.0 - 0.97 * smoothstep(0.1, 0.5, wet)) + normalize(q + 1e-4) * dish * 0.6 * near; return s;
}`,
  brass: /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s; vec2 c = floor(uv * 0.5), p = uv - c * 2.0, g, r = h22(c + seed); float d = panelEdge(p, vec2(2.0), 0.02, g), fe = dot(abs(g), fw), seam = gap(d, 0.003, fe), bev = clamp((0.014 - d) / 0.011, 0.0, 1.0) * (1.0 - seam) * clamp(0.011 / fe, 0.0, 1.0);
  float a = texture2D(uDetail, vec2(uv.x * 0.25 + r.x, uv.y * 9.0)).r, b = texture2D(uDetail, vec2(uv.x * 0.9, uv.y * 21.0)).g; vec4 n = texture2D(uDetail, uv * 0.3); float near = clamp(0.01 / f, 0.0, 1.0);
  float tarn = smoothstep(0.45, 0.95, n.r) * 0.55 + (1.0 - smoothstep(0.3, 0.8, ao)) * 0.5;
  s.alb = mix(vec3(0.70, 0.475, 0.205), vec3(0.60, 0.375, 0.165), r.y * 0.35) * (0.96 + 0.08 * mix(0.5, a, near)); s.alb = mix(s.alb, vec3(0.30, 0.205, 0.11), tarn * 0.5); s.alb *= 1.0 - 0.85 * seam;
  s.rough = 0.34 + 0.05 * a + 0.12 * tarn; s.metal = 0.62; s.emit = vec3(0.0); s.tilt = -g * bev * 0.5 + vec2(0.0, (a - 0.5) * 0.03 * near) + (r - 0.5) * 0.02; return s;
}`,
  trim: /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s; float a = texture2D(uDetail, vec2(uv.x * 0.3, uv.y * 14.0)).r, j = abs(mod(uv.x + 1.0, 2.0) - 1.0), seam = band(j, 0.002, fw.x);
  s.alb = vec3(0.66, 0.445, 0.19) * (0.9 + 0.2 * a) * (1.0 - 0.8 * seam); s.rough = 0.28 + 0.1 * a; s.metal = 0.65; s.emit = vec3(0.0); s.tilt = vec2(0.0); return s;
}`,
  hull: /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s; vec2 c = floor(uv * 0.25), p = uv - c * 4.0, g, r = h22(c + seed * 1.9); float d = panelEdge(p, vec2(4.0), 0.4, g), fe = dot(abs(g), fw);
  float seam = gap(d, 0.012, fe), bev = clamp((0.05 - d) / 0.04, 0.0, 1.0) * (1.0 - seam) * clamp(0.04 / fe, 0.0, 1.0), line = band(d - 0.16, 0.0055, fe);
  // light runs along part of each outline
  float along = abs(g.x) > abs(g.y) ? p.y : p.x, side = abs(g.x) > abs(g.y) ? (g.x > 0.0 ? 1.0 : 2.0) : (g.y > 0.0 ? 3.0 : 4.0), one = g.x + g.y > 0.0 ? 1.0 : 0.0, h = h12(c * 5.0 + side + seed);
  float on = one * step(0.5, h) * smoothstep(0.0, 0.5, along - 0.45) * smoothstep(0.0, 0.5, 3.55 - along), halo = exp(-abs(d - 0.16) * 26.0) * 0.10;
  vec4 n = texture2D(uDetail, uv * 0.13 + r); vec2 mq = abs(fract(uv * 2.0) - 0.5); float micro = band(min(mq.x, mq.y) * 0.5, 0.0015, f) * clamp(0.01 / f, 0.0, 1.0);
  s.alb = vec3(0.021, 0.022, 0.031) * (0.8 + 0.5 * n.r) * (1.0 - 0.6 * seam); s.alb *= 1.0 - 0.3 * micro;
  s.rough = 0.24 + 0.07 * n.r + 0.12 * r.x; s.metal = 0.2; s.tilt = -g * bev * 0.6 + (r - 0.5) * 0.018;
  s.emit = vec3(0.42, 0.58, 1.0) * on * (line * 0.8 + halo * 0.22) * (0.8 + 0.2 * sin(uTime * 0.6 + h * 40.0)); return s;
}`,
  spring: /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s; vec2 q = uv * 5.0, k = vec2(1.0, 1.7320508), a = mod(q, k) - k * 0.5, b = mod(q + k * 0.5, k) - k * 0.5, e = dot(a, a) < dot(b, b) ? a : b; vec2 id = q - e;
  vec2 ab = abs(e); float hx = 0.5 - max(ab.x, dot(ab, k * 0.5)); float edge = band(hx, 0.045, f * 5.0);
  float dc = length(id / 5.0 - floor(uv) - 0.5), wave = 0.5 + 0.5 * sin(dc * 9.0 - uTime * 3.2), n = texture2D(uDetail, uv * 0.2 + uTime * 0.01).r;
  vec2 fp = min(fract(uv), 1.0 - fract(uv)); float frame = 0.0;
  s.alb = vec3(0.24, 0.12, 0.03); s.rough = 0.22; s.metal = 0.0; s.tilt = e * 0.55 * clamp(0.08 / f, 0.0, 1.0);
  s.emit = vec3(1.0, 0.42, 0.065) * (0.30 + 1.0 * edge + 0.95 * wave * wave * smoothstep(0.0, 0.35, hx) + 0.35 * n) * 0.62; return s;
}`,
  // a lamp, not a tile: rounded lens in a dark tray, louvre slats across it, colour deepening towards the rim
  glow: /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s; vec2 c = floor(uv), p = uv - c - 0.5, g; float r = h12(c + seed); vec2 q = abs(p) - 0.27; float d = 0.15 - (length(max(q, 0.0)) + min(max(q.x, q.y), 0.0)), lens = clamp(d / f + 0.5, 0.0, 1.0), rim = band(d + 0.012, 0.012, f);
  g = -normalize(p + 1e-5) * step(d, 0.05); float sl = abs(fract(uv.y * 6.0) - 0.5) / 6.0, slat = band(sl, 0.0085, max(fw.y, 1e-4)), fall = smoothstep(0.0, 0.26, d); vec3 tint = uGlowShow / max(max(uGlowShow.r, uGlowShow.g), max(uGlowShow.b, 1e-4));
  s.alb = mix(vec3(0.045, 0.05, 0.062), vec3(0.62, 0.42, 0.18), rim); s.rough = 0.38; s.metal = 0.5 * rim; s.tilt = -g * rim * 0.5;
  s.emit = uGlowShow * mix(tint * tint * tint * 0.55, vec3(1.0), fall) * lens * (1.0 - 0.72 * slat) * (0.95 + 0.1 * r) * 1.12 + uGlowShow * 0.012 * (1.0 - lens); return s;
}`,
};
