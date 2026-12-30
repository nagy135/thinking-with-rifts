// The station: cream marble with brass joints; large chamfered plates of dark satin metal and stone with fine seams and seams of light;
// black polished floors with long brass curves; hexagonal hull plates; burnished bronze; milky tube lamps. All on the world grid.
import { SHARED } from './shared.glsl';

const PARTS = /* glsl */`
const vec3 GOLD = vec3(0.80, 0.52, 0.215);
/** lays brass into a surface, k = coverage */
void inlay(inout Surf s, float k) { s.alb = mix(s.alb, GOLD, k); s.metal = mix(s.metal, 0.55, k); s.rough = mix(s.rough, 0.30, k); s.tilt *= 1.0 - k; }
/** distance to the nearest line of a grid with period p */
float grid1(float x, float p) { return abs(mod(x + p * 0.5, p) - p * 0.5); }
/** distance to the edge of a plate [0,s] with corners cut at 45 degrees by c, positive inside; g = inward direction */
float plate(vec2 p, vec2 s, float c, out vec2 g) {
  vec2 q = min(p, s - p), sg = vec2(p.x < s.x * 0.5 ? 1.0 : -1.0, p.y < s.y * 0.5 ? 1.0 : -1.0); float k = (q.x + q.y - c) * 0.70711;
  if (k < min(q.x, q.y)) { g = sg * 0.70711; return k; } if (q.x < q.y) { g = vec2(sg.x, 0.0); return q.x; } g = vec2(0.0, sg.y); return q.y;
}
/** the same with at most one cut corner, the one that w (-1 or 1 each) points at */
float plate1(vec2 p, vec2 s, float c, vec2 w, out vec2 g) { return plate(p, s, dot(vec2(p.x < s.x * 0.5 ? -1.0 : 1.0, p.y < s.y * 0.5 ? -1.0 : 1.0), w) > 1.5 ? c : 0.0, g); }
/** 1 on faces that lie on the grid; tilted facets stay plain */
float straight(vec3 N) { return step(0.995, max(abs(N.x), max(abs(N.y), abs(N.z)))); }
/** hexagons of width w: x = distance to the edge, yz = id */
vec3 hexes(vec2 p, float w) { vec2 q = p / w, k = vec2(1.0, 1.7320508), a = mod(q, k) - k * 0.5, b = mod(q + k * 0.5, k) - k * 0.5, e = dot(a, a) < dot(b, b) ? a : b, h = abs(e); return vec3((0.5 - max(h.x, dot(h, k * 0.5))) * w, q - e); }
/** cream marble: long grey veins and a few finer golden ones. sz = slab */
Surf marble(vec2 uv, vec2 fw, float f, vec2 sz, float ao, float seed, float line) {
  Surf s = mk(vec3(0.0), 0.3); vec2 c = floor(uv / sz), p = uv - c * sz, e = min(p, sz - p), r = h22(c + seed * 1.7); float near = clamp(0.05 / f, 0.0, 1.0);
  vec2 q = uv * mat2(0.86, 0.5, -0.5, 0.86) + r * 3.0; vec4 n = texture2D(uDetail, q * vec2(0.060, 0.105)), m = texture2D(uDetail, q * 0.33 + n.ar * 0.10);
  float a = abs(n.r - 0.5 + 0.10 * (m.r - 0.5)), b = abs(n.a - 0.47 + 0.16 * (m.a - 0.5)), v1 = (1.0 - smoothstep(0.0, 0.016 + f * 0.25, a)) * smoothstep(0.30, 0.62, m.a), v2 = (1.0 - smoothstep(0.0, 0.010 + f * 0.25, b)) * smoothstep(0.35, 0.65, m.r), soft = 1.0 - smoothstep(0.0, 0.11, a);
  s.alb = mix(vec3(0.800, 0.805, 0.810), vec3(0.735, 0.742, 0.755), smoothstep(0.3, 0.8, m.r * 0.5 + n.a * 0.5)) * (0.975 + 0.05 * r.y);
  s.alb *= mix(vec3(1.0), vec3(0.91, 0.91, 0.92), soft * 0.7); s.alb = mix(s.alb, vec3(0.44, 0.44, 0.45), v1 * 0.42); s.alb = mix(s.alb, vec3(0.66, 0.49, 0.27), v2 * 0.40);
  s.alb *= mix(vec3(1.0), vec3(0.80, 0.81, 0.84), (1.0 - smoothstep(0.35, 0.8, ao)) * 0.6);
  float d1 = max(band(e.x, line, fw.x), band(e.y, line, fw.y)), d2 = max(band(e.x, line * 2.2, fw.x), band(e.y, line * 2.2, fw.y));
  s.alb *= 1.0 - 0.25 * d2 * near; s.alb = mix(s.alb, vec3(0.42, 0.32, 0.20), d1 * 0.75); s.rough = 0.36 + 0.05 * n.a; s.tilt = (r - 0.5) * 0.002;
  // long brass curves: pieces of big circles, two lines that part
  vec2 k = floor(uv / 27.0 + 0.5), v = uv - k * 27.0; float h = h12(k + 5.0), l = length(v - (h22(k + 2.0) - 0.5) * 5.0), l2 = length(v - (h22(k + 2.0) - 0.5) * 5.0 + vec2(0.50, 0.32)); if (h > 0.25) inlay(s, max(band(l - 10.8, 0.024, f), band(l2 - 10.8, 0.012, f)) * 0.95); return s;
}
/** black polished slabs with brass laid in: three lines side by side that sweep in long curves from cell to cell, a survey mark here and there */
Surf blackFloor(vec2 uv, vec2 fw, float f, float ao, vec3 lo, vec3 hi) {
  Surf s = mk(vec3(0.0), 0.2); vec4 n = texture2D(uDetail, uv * 0.14), m = texture2D(uDetail, uv * 0.9 + n.ra * 0.1); float near = clamp(0.03 / f, 0.0, 1.0);
  vec2 o = vec2(uv.x, uv.y + 2.0 * mod(floor(uv.x * 0.5), 2.0)), ci = floor(o / vec2(2.0, 4.0)), q = o - ci * vec2(2.0, 4.0), g, r = h22(ci + 3.0); float d = plate1(q, vec2(2.0, 4.0), 0.0, vec2(1.0), g), seam = gap(d, 0.004, dot(abs(g), fw));
  s.alb = mix(lo, hi, clamp(n.r * 0.55 + m.a * 0.45, 0.0, 1.0)) * (0.85 + 0.30 * r.x) * (1.0 - 0.7 * seam); s.alb += vec3(0.10, 0.09, 0.08) * smoothstep(0.80, 0.95, m.g) * near * 0.4; s.alb *= mix(1.0, 0.70, 1.0 - smoothstep(0.3, 0.8, ao));
  s.rough = 0.185 + 0.03 * n.a + 0.2 * seam * near; s.tilt = (r - 0.5) * 0.003 * near;
  // quarter circles round two opposite corners of every 12 m cell
  vec2 c = floor(uv / 12.0), p = uv - c * 12.0; float h = h12(c + 11.0); vec2 k = h > 0.5 ? p : vec2(12.0 - p.x, p.y), a = p - 6.0; float l0 = length(k), l1 = length(k - 12.0), x = min(l0, l1) - 6.0, line = max(band(x, 0.022, f), max(band(x - 0.32, 0.012, f), band(x + 0.32, 0.012, f)));
  float R = length(a); if (fract(h * 37.0) > 0.5 && R < 1.4) line = max(line, max(max(band(R - 1.05, 0.014, f), 1.0 - above(R - 0.09, f)), band(min(abs(a.x), abs(a.y)), 0.010, f) * above(R - 0.80, f) * above(1.30 - R, f)));
  inlay(s, line * 0.95); return s;
}
/** a slim tube set into a joint: d = distance across, a = distance past its end (negative inside), id = which one: some are the second colour, some are off */
void lightSeam(inout Surf s, float d, float a, float f, vec2 id) {
  float r = h12(id * 1.37 + 3.1); vec3 c = fract(r * 13.0) > 0.62 ? uLine2 : uLine.rgb; if (r > uLine.w) { inlay(s, band(d, 0.012, f) * 0.9); return; }
  float on = above(-a, f), core = band(d, 0.022, f) * on, rim = max(band(d - 0.050, 0.010, f) * above(0.05 - a, f), band(a - 0.03, 0.022, f) * above(0.06 - d, f)), halo = exp(-max(d, 0.0) * 5.0 - max(a, 0.0) * 5.0);
  inlay(s, rim); s.emit += c * (core * 0.85 + halo * 0.030 * (1.0 - core)); s.alb *= 1.0 - core;
}
`;

export const MERIDIAN: Record<string, string> = {
  ...SHARED,
  ceramic: /* glsl */`${PARTS}
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) { bool flat1 = abs(N.y) > 0.5; Surf s = marble(uv, fw, f, flat1 ? vec2(4.0) : vec2(4.0, 8.0), ao, seed, 0.004); if (N.y > 0.5) s.rough -= 0.12; return s; }`,
  tile: /* glsl */`${PARTS}
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) { return marble(uv, fw, f, vec2(2.0, 4.0), ao, seed, 0.004); }`,
  plaster: /* glsl */`${PARTS}
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) { return marble(uv, fw, f, vec2(8.0, 4.0), ao, seed, 0.004); }`,
  // walls: 4 x 4 m plates of dark satin metal with cut corners, some with a ribbed field, a tube of light in every second upright joint
  graphite: /* glsl */`${PARTS}
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  if (N.y > 0.5) return blackFloor(uv, fw, f, ao, vec3(0.018, 0.018, 0.020), vec3(0.036, 0.037, 0.041));
  Surf s = mk(vec3(0.0), 0.4); vec2 c = floor(uv * 0.25), p = uv - c * 4.0, g, r = h22(c + seed * 1.3); float st = straight(N), d = plate1(p, vec2(4.0), r.y > 0.55 ? 0.60 * st : 0.0, vec2(1.0, r.x > 0.7 ? -1.0 : 1.0), g), fe = dot(abs(g), fw), in1 = above(d - 0.045, fe), bev = in1 * (1.0 - above(d - 0.075, fe));
  vec4 n = texture2D(uDetail, uv * 0.17 + r), m = texture2D(uDetail, uv * vec2(2.4, 0.12)); vec3 metal = mix(vec3(0.050, 0.051, 0.056), vec3(0.042, 0.044, 0.050), r.x) * (0.82 + 0.36 * (n.r * 0.5 + m.a * 0.5)) * (0.90 + 0.20 * r.y);
  s.metal = 0.25; s.rough = 0.37 + 0.08 * n.a; s.tilt = -g * bev * 0.6 + (r - 0.5) * 0.010;
  if (st > 0.5 && abs(N.y) < 0.5 && r.x > 0.55) { // ribs in a field with cut corners
    vec2 g2; float e = plate(p - 0.45, vec2(3.1), 0.42, g2), fld = above(e, f), pitch = 0.155, q = fract(p.x / pitch) - 0.5, fr = fw.x / pitch, vis = clamp(1.3 - fr * 4.5, 0.0, 1.0), edge = smoothstep(0.26, 0.40, abs(q));
    metal *= mix(1.0, mix(0.80, 1.12 - 0.72 * edge, vis), fld); s.tilt.x += -q * 1.1 * vis * fld; metal *= 1.0 - 0.7 * band(e, 0.008, f);
  }
  s.alb = mix(vec3(0.010, 0.009, 0.010), metal * (1.0 + 0.5 * bev), max(in1, above(-d - 0.030, fe) * 0.85)) * mix(1.0, 0.75, 1.0 - smoothstep(0.3, 0.8, ao));
  inlay(s, band(d - 0.045, 0.007, fe) * 0.9);
  if (abs(N.y) < 0.5) { float up = mod(floor(uv.x * 0.25 + 0.5), 2.0); if (up < 0.5) lightSeam(s, grid1(uv.x, 4.0), abs(p.y - 2.0) - 1.15, f, vec2(floor(uv.x * 0.25 + 0.5), c.y) + seed); else inlay(s, band(grid1(uv.x, 4.0), 0.012, fw.x) * 0.9); }
  return s;
}`,
  // walls: long honed slabs, violet to blue black; a brass line every 4 m
  concrete: /* glsl */`${PARTS}
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  if (N.y > 0.5) return blackFloor(uv, fw, f, ao, vec3(0.018, 0.018, 0.022), vec3(0.037, 0.038, 0.045));
  Surf s = mk(vec3(0.0), 0.34); vec2 sz = vec2(4.0, 2.0), o = vec2(uv.x + 2.0 * mod(floor(uv.y * 0.5), 2.0), uv.y), c = floor(o / sz), p = o - c * sz, g, r = h22(c + seed); float d = plate1(p, sz, 0.0, vec2(1.0), g), fe = dot(abs(g), fw), seam = gap(d, 0.007, fe), bev = clamp((0.030 - d) / 0.018, 0.0, 1.0) * (1.0 - seam) * clamp(0.018 / fe, 0.0, 1.0);
  vec4 n = texture2D(uDetail, uv * 0.13 + r * 4.0), m = texture2D(uDetail, uv * 0.45 + n.ra * 0.08); float vein = (1.0 - smoothstep(0.0, 0.010 + f * 0.25, abs(n.r - 0.5 + 0.1 * (m.r - 0.5)))) * smoothstep(0.45, 0.75, m.a);
  s.alb = mix(vec3(0.056, 0.056, 0.065), vec3(0.047, 0.049, 0.059), r.x) * (0.82 + 0.36 * (n.a * 0.5 + m.r * 0.5)) * (0.88 + 0.24 * r.y); s.alb = mix(s.alb, vec3(0.15, 0.135, 0.15), vein * 0.4); s.alb *= (1.0 - 0.85 * seam) * (1.0 + 0.6 * bev) * mix(1.0, 0.75, 1.0 - smoothstep(0.3, 0.8, ao));
  s.rough = 0.36 + 0.07 * n.a; s.tilt = -g * bev * 0.5 + (r - 0.5) * 0.006;
  if (abs(N.y) < 0.5) { float w = uv.x - 8.0 * floor(uv.x / 8.0) - 4.0; inlay(s, band(grid1(uv.y, 8.0), 0.014, fw.y) * 0.92); if (h12(vec2(floor(uv.x / 8.0), floor(uv.y / 4.0)) + seed) > 0.84) lightSeam(s, grid1(uv.y - 2.0, 4.0), abs(w) - 1.4, f, vec2(floor(uv.x / 8.0), floor(uv.y * 0.25)) + seed); }
  return s;
}`,
  // burnished bronze plates with bright brass edges
  brass: /* glsl */`${PARTS}
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s = mk(vec3(0.0), 0.3); vec2 c = floor(uv * 0.25), p = uv - c * 4.0, e = min(p, 4.0 - p), r = h22(c + seed); float d = min(e.x, e.y), seam = band(d, 0.006, f), n = texture2D(uDetail, uv * 0.11 + r).a, m = texture2D(uDetail, uv * 0.6).r;
  s.alb = mix(vec3(0.66, 0.415, 0.165), vec3(0.47, 0.285, 0.105), n) * (0.92 + 0.16 * r.x); s.metal = 0.95; s.rough = 0.25 + 0.07 * n + 0.04 * m; s.tilt = (r - 0.5) * 0.012;
  s.alb *= mix(vec3(1.0), vec3(0.55, 0.45, 0.38), (1.0 - smoothstep(0.25, 0.8, ao)) * 0.7); inlay(s, band(d - 0.022, 0.009, f) * 0.8); s.alb *= 1.0 - 0.9 * seam; return s;
}`,
  // what is brass by name on a big face: calm plates of satin black steel about 5 m wide, dark joints, two thin brass lines along the edges. uv = 0..1 per plate
  plate: /* glsl */`${PARTS}
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s = mk(vec3(0.0), 0.34); vec2 z = plateSize(uv), c = floor(uv), p = (uv - c) * z, e = min(p, z - p), r = h22(c + seed); fw *= z; f = max(fw.x, fw.y); float lean = step(0.02, abs(N.y)) * step(abs(N.y), 0.98), d = mix(min(e.x, e.y), abs(normalize(vTw).y) < 0.01 ? e.y : e.x, lean), small = step(min(z.x, z.y), 2.0); /* leaning plates overlap: only their level edges get lines */ vec4 n = texture2D(uDetail, p * 0.13 + r), m = texture2D(uDetail, p * vec2(1.9, 0.06) + r);
  s.alb = mix(vec3(0.074, 0.072, 0.073), vec3(0.060, 0.060, 0.064), r.x) * (0.88 + 0.16 * n.r + 0.12 * m.a) * mix(1.0, 0.75, 1.0 - smoothstep(0.3, 0.8, ao)); s.metal = 0.45; s.rough = 0.32 + 0.06 * n.a; s.tilt = (r - 0.5) * 0.008; if (lean > 0.5) { s.alb = vec3(0.066) * (0.88 + 0.28 * n.r) * mix(1.0, 0.75, 1.0 - smoothstep(0.3, 0.8, ao)); s.tilt = vec2(0.0); }
  s.alb *= 1.0 - 0.75 * band(d, 0.010, f); inlay(s, max(band(d - mix(0.20, 0.09, small), 0.011, f), band(d - 0.27, 0.004, f) * (1.0 - small)) * 0.95); return s;
}`,
  // PLUMB's weight (l18): sixteen facets of old burnished bronze round the axis x = z = 34, turned on a lathe, engraved like an instrument, lines of light in the seams, a tip that glows.
  // Drawn from the place in the world, which stays at rest while the weight swings
  bob: /* glsl */`${PARTS}
/** light on metal brushed round the axis: a tall streak that walks round the weight with whoever looks. T = along the brushing */
float streak(vec3 V, vec3 L, vec3 T, vec3 N, float n) { vec3 h = normalize(V + L); float t = dot(h, T); return pow(max(1.0 - t * t, 0.0), n) * smoothstep(-0.15, 0.45, dot(N, L)) * smoothstep(0.0, 0.25, dot(N, V)); }
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s = mk(vec3(0.0), 0.36); vec2 q = vW.xz - 34.0; float R = max(length(q), 0.01), y = vW.y, fy = max(fwidth(y), 1e-4), fa = length(vec2(length(dFdx(q)), length(dFdy(q)))), a = atan(q.x, q.y) * 2.5464791; // a = facets, 0 in the middle of the southern one
  vec3 T = vec3(q.y, 0.0, -q.x) / R; bool shell = dot(N, vec3(q.x, 0.0, q.y)) / R > 0.05;
  float m = abs(fract(a) - 0.5) * R * 0.3927, near = clamp(0.03 / f, 0.0, 1.0); // metres to the ridge between two facets
  // lathe marks: fine and coarse rings, drawn out round the axis; darker where hands and centuries left it alone
  float fine = texture2D(uDetail, vec2(a * 0.045, y * 3.1)).r, ring = texture2D(uDetail, vec2(a * 0.020 + 0.3, y * 0.43)).a, old = texture2D(uDetail, vec2(a * 0.13, y * 0.050 + 0.2)).r;
  s.alb = mix(vec3(0.300, 0.162, 0.066), vec3(0.440, 0.262, 0.112), clamp(0.55 * ring + 0.45 * old, 0.0, 1.0)) * (1.0 + (fine - 0.5) * 0.30 * near); s.metal = 0.62; s.rough = 0.36 + 0.10 * old;
  // engraved bands: x = middle, y = half height
  float dark = 0.0, edge = 0.0, tick = 0.0, seam = 1e3; 
  { vec2 B[5]; B[0] = vec2(13.75, 0.26); B[1] = vec2(17.0, 0.42); B[2] = vec2(22.2, 0.80); B[3] = vec2(42.6, 0.46); B[4] = vec2(45.4, 0.34);
    for (int i = 0; i < 5; i++) { float d = B[i].y - abs(y - B[i].x), n = i == 2 ? 12.0 : i == 0 ? 4.0 : 6.0; dark = max(dark, above(d, fy)); edge = max(edge, max(band(d, 0.022, fy), band(d + 0.11, 0.009, fy)));
      float k = floor(a * n + 0.5), x = abs(a * n - k) / n * R * 0.3927, h = mod(k + n * 0.5, n) < 0.5 ? 0.80 : mod(k + n * 0.5, n * 0.5) < 0.5 ? 0.58 : 0.34; tick = max(tick, band(x, h > 0.7 ? 0.022 : 0.012, fa) * above(d - B[i].y * 0.22, fy) * step(0.0, B[i].y * (1.6 * h - 0.6) - (y - B[i].x) + 0.0)); } }
  // seams between the rings, and the joints of the body
  { float S[7]; S[0] = 14.8; S[1] = 19.0; S[2] = 25.05; S[3] = 40.95; S[4] = 44.0; S[5] = 46.6; S[6] = 48.3; for (int i = 0; i < 7; i++) seam = min(seam, abs(y - S[i])); }
  s.alb = mix(s.alb, vec3(0.030, 0.019, 0.012) * (0.8 + 0.4 * ring), dark * 0.94); s.metal = mix(s.metal, 0.35, dark); inlay(s, max(edge, tick * dark) * 0.95);
  s.alb *= 1.0 - 0.55 * band(m, 0.012, fa); s.alb *= 1.0 - 0.6 * band(seam - 0.10, 0.03, fy);
  s.alb *= mix(1.0, 0.72, 1.0 - smoothstep(0.3, 0.8, ao));
  if (shell) {
    // the facets are softly rounded, so the sheen turns instead of jumping
    vec3 V = normalize(cameraPosition - vW), Nr = normalize(vec3(q.x / R, 0.0, q.y / R) * length(N.xz) + vec3(0.0, N.y, 0.0)), Ns = normalize(mix(N, Nr, 0.6)); vec3 Tw = normalize(vTw), Bw = cross(N, Tw); vec3 b = Ns / max(dot(Ns, N), 0.3); s.tilt = vec2(dot(b, Tw), dot(b, Bw)) + vec2(0.0, (fine - 0.5) * 0.05 * near);
    float w = (0.62 + 0.76 * fine * near + 0.38 * (1.0 - near)) * (0.75 + 0.5 * ring) * (1.0 - 0.80 * dark) * mix(0.5, 1.0, smoothstep(0.2, 0.8, ao));
    vec3 sheen = vec3(1.0, 0.78, 0.50) * streak(V, normalize(vec3(8.0, 54.0, 60.0) - vW), T, Ns, 38.0) * 0.55 + vec3(1.0, 0.66, 0.34) * streak(V, normalize(vec3(38.0, 9.0, 72.0) - vW), T, Ns, 14.0) * 0.30 + vec3(1.0, 0.72, 0.48) * streak(V, normalize(vec3(34.0, 30.0, -8.0) - vW), T, Ns, 22.0) * 0.45;
    s.emit += sheen * vec3(1.0, 0.66, 0.34) * w * 0.55;
    // light in the seams, and running down every second ridge towards the tip
    float lit = band(seam, 0.022, fy), halo = exp(-seam * 5.0), run = mod(floor(a), 2.0) < 0.5 ? smoothstep(25.0, 13.0, y) * step(y, 25.0) : 0.0;
    vec3 warm = vec3(3.0, 1.95, 0.92); s.emit += warm * (lit * 0.80 + halo * 0.035) + warm * run * (band(m, 0.014, fa) * 0.55 + exp(-m * 7.0) * 0.018); s.alb *= 1.0 - lit;
  }
  // the tip is warm from within
  { float g = exp(-max(y - 12.0, 0.0) * 0.95); s.emit += vec3(1.25, 0.66, 0.26) * g * (0.55 + 0.45 * ring) * (1.0 - 0.6 * dark) * 0.55; }
  return s;
}`,
  // the hull: hexagonal plates 2 m wide, one in seven rimmed with brass
  hull: /* glsl */`${PARTS}
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  if (N.y > 0.5) return blackFloor(uv, fw, f, ao, vec3(0.018, 0.018, 0.021), vec3(0.035, 0.036, 0.042));
  Surf s = mk(vec3(0.0), 0.36); vec3 h = hexes(uv, 2.0); vec2 r = h22(floor(h.yz * 4.0 + 0.5) + seed); float d = h.x, seam = band(d, 0.012, f), bev = above(d - 0.012, f) * (1.0 - above(d - 0.045, f)); vec4 n = texture2D(uDetail, uv * 0.2 + r), m = texture2D(uDetail, uv * vec2(3.0, 0.2));
  s.alb = mix(vec3(0.052, 0.053, 0.059), vec3(0.043, 0.045, 0.053), r.x) * (0.80 + 0.40 * (n.r * 0.6 + m.a * 0.4)) * (0.80 + 0.40 * r.y) * (1.0 + 0.7 * bev) * (1.0 - 0.85 * seam) * mix(1.0, 0.72, 1.0 - smoothstep(0.3, 0.8, ao));
  s.rough = 0.35 + 0.08 * n.a; s.metal = 0.3; s.tilt = (r - 0.5) * 0.030; if (r.x > 0.86) inlay(s, band(d - 0.10, 0.009, f) * 0.92); return s;
}`,
  trim: /* glsl */`${PARTS}
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s = mk(GOLD, 0.26); float a = texture2D(uDetail, vec2(uv.x * 0.3, uv.y * 14.0)).r, j = grid1(uv.x, 2.0);
  s.alb *= (0.92 + 0.16 * a) * (1.0 - 0.8 * band(j, 0.002, fw.x)); s.rough = 0.24 + 0.1 * a; s.metal = 0.6; return s;
}`,
  // milky glass tubes in a dark holder with brass edges. lampRect() gives metres on the lamp and its size
  glow: /* glsl */`${PARTS}
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s = mk(vec3(0.05, 0.038, 0.030), 0.4); vec4 L = lampRect(); vec2 p = L.xy, z = L.zw; vec3 t = uGlowShow / max(max(uGlowShow.r, uGlowShow.g), max(uGlowShow.b, 1e-4)); s.metal = 0.5;
  bool up = z.y > z.x || (abs(N.y) < 0.5 && z.y > 1.9); if (!up) { p = p.yx; z = z.yx; } float px = max(fwidth(p.x), fwidth(p.y)); // along = long side; tall panels of any width stand upright
  if (z.x < 0.66) { // a single slim tube: glass from edge to edge, brass caps
    float x = abs(p.x / z.x - 0.5) * 2.0, cap = z.y > 0.6 ? 1.0 - above(min(p.y, z.y - p.y) - min(0.08, z.x), px) : 0.0;
    s.emit = uLine.rgb * mix(vec3(1.0, 1.15, 1.45), vec3(1.0), 0.45 + 0.55 * x * x) * (0.95 - 0.25 * x * x) * (1.0 - cap) + GOLD * 0.2 * cap; s.alb = mix(vec3(0.5), GOLD, cap); return s;
  }
  // a light box: brass frame, dark reveal, panes of frosted glass, upright bars of light behind them that fade a little towards the foot
  float n = max(1.0, floor(z.x / 1.5 + 0.35)), W = z.x / n, m = max(1.0, floor(z.y / max(W * 1.9, 2.2) + 0.35)), H = z.y / m, ex = min(p.x, z.x - p.x), ey = min(p.y, z.y - p.y), e = min(ex, ey), cx = mod(p.x, W), cy = mod(p.y, H), gx = min(cx, W - cx), gy = min(cy, H - cy);
  float out1 = e - 0.13, bar = min(ex < W * 0.5 && gx > ex - 1e-3 ? 1e3 : gx, ey < H * 0.5 && gy > ey - 1e-3 ? 1e3 : gy) - 0.028, d = min(out1, bar), pane = above(d, px), frame = max(1.0 - above(e - 0.035, px), band(d + 0.006, 0.008, px));
  float k = max(2.0, floor(W / 0.34 + 0.5)), q = abs(fract(cx / W * k) - 0.5) / k * W, ends = smoothstep(0.02, 0.30, gy - 0.05), core = exp(-q * q / 0.0022) * ends, soft = exp(-q * q / 0.016) * ends, fall = mix(0.62, 1.0, smoothstep(0.0, 1.0, p.y / z.y)), rim = 1.0 - 0.45 * exp(-max(d, 0.0) * 14.0), mist = 0.94 + 0.12 * texture2D(uDetail, p * 0.7).r;
  s.alb = mix(mix(s.alb, vec3(0.30), pane), GOLD, frame); s.rough = mix(0.42, 0.28, max(frame, pane * 0.6)); s.metal *= 1.0 - pane;
  s.emit = uGlowShow * (pane * fall * rim * mist * (0.12 + soft * 0.28 + core * mix(1.0 / t, vec3(1.0), 0.35) * 0.66) + (1.0 - pane) * t * mix(vec3(0.030), GOLD * 0.09, frame)); return s;
}`,
};
