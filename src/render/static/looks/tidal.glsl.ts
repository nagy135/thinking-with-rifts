// Tidal Works: pale limestone, teal glazed tile between navy iron ribs, wet dark stone, aged brass.
import { SHARED } from './shared.glsl';

/** helpers shared by the wall materials; uv.y of an upright wall is the height in the world */
const PARTS = /* glsl */`
Surf limestone(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s = mk(vec3(0.0), 0.5); float flr = step(0.5, abs(N.y)), near = clamp(0.03 / f, 0.0, 1.0); vec2 sz = mix(vec2(2.0, 4.0), vec2(2.0), flr), c = floor(uv / sz), p = uv - c * sz, g, r = h22(c + seed * 1.7);
  float d = panelEdge(p, sz, 0.02, g), fe = dot(abs(g), fw), seam = gap(d, 0.005, fe), bev = clamp((0.022 - d) / 0.016, 0.0, 1.0) * (1.0 - seam) * clamp(0.016 / fe, 0.0, 1.0);
  vec4 n = texture2D(uDetail, uv * 0.13 + r * 5.0), m = texture2D(uDetail, uv * vec2(0.62, mix(0.10, 0.62, flr)) + r.yx);
  s.alb = mix(vec3(0.735, 0.715, 0.635), vec3(0.625, 0.615, 0.550), smoothstep(0.25, 0.85, n.r * 0.55 + m.a * 0.45)) * (0.965 + 0.07 * r.y);
  s.alb *= 1.0 - 0.10 * smoothstep(0.55, 0.85, m.r) * (1.0 - flr) - 0.10 * smoothstep(0.72, 0.9, m.g) * near;
  // where the water stood: a greener foot with a pale salt edge
  float y = vW.y - uFogHeight.x - 1.7 - 0.10 * (n.a - 0.5), wall = 1.0 - flr; s.alb *= mix(vec3(1.0), vec3(0.80, 0.88, 0.80), (1.0 - smoothstep(-0.05, 0.03, y)) * wall); s.alb = mix(s.alb, vec3(0.80, 0.80, 0.74), exp(-abs(y) * 38.0) * wall * 0.5);
  s.alb *= mix(vec3(1.0), vec3(0.80, 0.84, 0.76), (1.0 - smoothstep(0.35, 0.8, ao)) * 0.8); s.alb = mix(s.alb, vec3(0.16, 0.17, 0.15), seam * 0.85);
  s.rough = mix(0.62, 0.34, flr) + 0.12 * n.a; s.tilt = -g * bev * 0.5 + (m.ra - 0.5) * 0.02 * near; return s;
}
/** glazed tile, 25 cm */
Surf teal(vec2 uv, vec2 fw, float f, float ao, float seed) {
  Surf s = mk(vec3(0.0), 0.2); vec2 c = floor(uv * 4.0), p = uv - c * 0.25, g, r = h22(c + seed); float d = panelEdge(p, vec2(0.25), 0.012, g), fe = dot(abs(g), fw), vis = clamp(0.07 / f, 0.0, 1.0), grout = mix(0.075, gap(d, 0.0045, fe), clamp(0.16 / f, 0.0, 1.0)), bev = clamp((0.022 - d) / 0.016, 0.0, 1.0) * (1.0 - grout) * clamp(0.010 / fe, 0.0, 1.0);
  vec4 n = texture2D(uDetail, uv * 0.21); s.alb = mix(vec3(0.008, 0.062, 0.058), vec3(0.021, 0.108, 0.098), mix(0.5, r.x, vis) * 0.45 + n.r * 0.55); if (r.y > 0.975) s.alb = mix(s.alb, vec3(0.010, 0.046, 0.054), vis * 0.7);
  s.alb *= mix(vec3(1.0), vec3(0.60, 0.66, 0.60), (1.0 - smoothstep(0.35, 0.8, ao)) * 0.8); s.alb = mix(s.alb, vec3(0.020, 0.032, 0.032), grout); s.rough = 0.17 + 0.08 * n.a + 0.5 * grout; s.tilt = -g * bev * 0.45 + (r - 0.5) * 0.012 * vis; return s;
}
/** painted iron: navy with rust at the edges and a row of rivets on both sides. x = distance from the middle, w = half width, y runs along */
Surf iron(float x, float y, float w, vec2 uv, vec2 fw, float f, float ao) {
  Surf s = mk(vec3(0.0), 0.38); vec4 n = texture2D(uDetail, uv * 0.31), m = texture2D(uDetail, uv * 1.7); float ax = abs(x), near = clamp(0.03 / f, 0.0, 1.0);
  vec2 q = vec2(ax - w + 0.055, abs(fract(y * 4.0) - 0.5) * 0.25); float rd = length(q), rivet = 1.0 - above(rd - 0.020, f), ring = band(rd - 0.024, 0.005, f);
  s.alb = mix(vec3(0.010, 0.016, 0.034), vec3(0.018, 0.027, 0.053), n.r) * (0.9 + 0.2 * m.g); float rust = smoothstep(0.66, 0.86, n.a * 0.7 + m.r * 0.3 + (1.0 - ao) * 0.12); s.alb = mix(s.alb, vec3(0.105, 0.045, 0.018), rust * 0.75);
  s.alb *= 1.0 - 0.6 * ring; s.alb = mix(s.alb, s.alb * 1.7, rivet); s.alb *= 1.0 - 0.8 * band(ax - w, 0.012, f); s.rough = 0.44 + 0.08 * m.r + 0.3 * rust; s.metal = 0.1;
  s.tilt = vec2(sign(x) * q.x, 0.0) / 0.02 * rivet * 0.5 * near + (m.ra - 0.5) * 0.03 * near; return s;
}
/** dark flags with a film of water that gathers in the hollows */
Surf wetstone(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed, vec3 tone) {
  Surf s = mk(vec3(0.0), 0.5); vec2 row = floor(uv), sz = vec2(2.0, 1.0), k = vec2(uv.x + mod(row.y, 2.0), uv.y), c = floor(k / sz), p = k - c * sz, g, r = h22(c + seed * 5.3); float d = panelEdge(p, sz, 0.03, g), seam = gap(d, 0.007, dot(abs(g), fw)), near = clamp(0.03 / f, 0.0, 1.0);
  vec4 n = texture2D(uDetail, uv * 0.07 + seed * 0.21), m = texture2D(uDetail, uv * 0.43 + r); float wet = smoothstep(0.26, 0.80, n.r * 0.85 + m.a * 0.12 + seam * 0.12);
  s.alb = tone * (0.72 + 0.56 * m.r) * (0.88 + 0.24 * r.x) * (0.92 + 0.16 * m.g * near) * (1.0 - 0.42 * wet) * (1.0 - 0.65 * seam); s.alb *= mix(vec3(1.0), vec3(0.62, 0.74, 0.58), 1.0 - smoothstep(0.3, 0.8, ao));
  s.rough = mix(0.56, 0.22, wet); s.tilt = ((m.ra - 0.5) * 0.05 + (r - 0.5) * 0.010) * (1.0 - wet) * near; return s;
}
Surf ashlar(vec2 uv, vec2 fw, float f, float ao, float seed) {
  Surf s = mk(vec3(0.0), 0.75); float row = floor(uv.y), x = uv.x + mod(row, 2.0); vec2 c = vec2(floor(x * 0.5), row), p = vec2(x - c.x * 2.0, uv.y - row), g, r = h22(c + seed * 2.9); float d = panelEdge(p, vec2(2.0, 1.0), 0.03, g), fe = dot(abs(g), fw), seam = gap(d, 0.010, fe), bev = clamp((0.045 - d) / 0.035, 0.0, 1.0) * (1.0 - seam) * clamp(0.035 / fe, 0.0, 1.0), near = clamp(0.03 / f, 0.0, 1.0);
  vec4 n = texture2D(uDetail, uv * vec2(0.33, 0.045) + seed), m = texture2D(uDetail, uv * 0.47 + r); s.alb = vec3(0.078, 0.082, 0.078) * (0.70 + 0.60 * m.r) * (0.85 + 0.3 * r.x) * (1.0 - 0.40 * smoothstep(0.5, 0.8, n.r)); s.alb *= mix(vec3(1.0), vec3(0.60, 0.72, 0.58), (1.0 - smoothstep(0.3, 0.8, ao)));
  s.alb *= 1.0 - 0.7 * seam; s.rough = 0.72 + 0.14 * m.a; s.tilt = -g * bev * 0.6 + (m.ra - 0.5) * 0.10 * near; return s;
}
`;
const LIME = PARTS + /* glsl */`Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) { return limestone(uv, fw, f, N, ao, seed); }`;

export const TIDAL: Record<string, string> = {
  ...SHARED, ceramic: LIME, tile: LIME, plaster: LIME,
  graphite: PARTS + /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  if (N.y > 0.5) return wetstone(uv, fw, f, N, ao, seed, vec3(0.060, 0.068, 0.072));
  float x = mod(uv.x + 2.0, 4.0) - 2.0, y = mod(uv.y + 4.0, 8.0) - 4.0; if (abs(x) < 0.21) return iron(x, uv.y, 0.21, uv, fw, f, ao); if (abs(y) < 0.24) return iron(y, uv.x, 0.24, uv, fw, f, ao);
  return teal(uv, fw, f, ao, seed);
}`,
  // the halls: iron-framed bays, tiled up to head height and a bit, weathered blocks above
  concrete: PARTS + /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  if (N.y > 0.5) return wetstone(uv, fw, f, N, ao, seed, vec3(0.082, 0.087, 0.084));
  float x = mod(uv.x + 2.0, 4.0) - 2.0; if (abs(x) < 0.21) return iron(x, uv.y, 0.21, uv, fw, f, ao);
  if (N.y < -0.5) return ashlar(uv, fw, f, ao, seed);
  float y = mod(uv.y - uFogHeight.x, 8.0); if (y > 7.6) return iron(y - 7.8, uv.x, 0.20, uv, fw, f, ao);
  if (y > 4.25) return ashlar(uv, fw, f, ao, seed);
  if (y > 4.0) { Surf s = mk(vec3(0.17, 0.17, 0.155) * (0.8 + 0.4 * texture2D(uDetail, uv * 0.4).r), 0.6); s.alb *= 1.0 - 0.7 * max(band(y - 4.0, 0.015, fw.y), band(y - 4.25, 0.015, fw.y)); return s; }
  return teal(uv, fw, f, ao, seed);
}`,
  brass: /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s = mk(vec3(0.0), 0.35); vec2 c = floor(uv * 0.5), p = uv - c * 2.0, g, r = h22(c + seed); float d = panelEdge(p, vec2(2.0), 0.02, g), fe = dot(abs(g), fw), seam = gap(d, 0.004, fe), bev = clamp((0.016 - d) / 0.012, 0.0, 1.0) * (1.0 - seam) * clamp(0.012 / fe, 0.0, 1.0);
  vec2 q = min(p, 2.0 - p) - 0.08; float rd = length(q), rivet = 1.0 - above(rd - 0.022, f); vec4 n = texture2D(uDetail, uv * 0.27 + r), m = texture2D(uDetail, uv * vec2(0.8, 2.1)); float tarn = smoothstep(0.30, 0.85, n.r * 0.7 + m.a * 0.3), green = smoothstep(0.62, 0.86, n.a + (1.0 - smoothstep(0.3, 0.8, ao)) * 0.22);
  s.alb = mix(vec3(0.46, 0.285, 0.115), vec3(0.180, 0.098, 0.044), tarn); s.alb = mix(s.alb, vec3(0.085, 0.200, 0.150), green * 0.7); s.alb *= (1.0 - 0.85 * seam) * (1.0 - 0.5 * band(rd - 0.026, 0.005, f));
  s.rough = 0.32 + 0.16 * tarn + 0.3 * green; s.metal = 0.55 * (1.0 - green); s.tilt = -g * bev * 0.5 + q / 0.022 * rivet * 0.4 * clamp(0.03 / f, 0.0, 1.0); return s;
}`,
  hull: PARTS + /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  vec2 p = mod(uv, 2.0) - 1.0; if (abs(p.x) > abs(p.y)) return iron(p.x, uv.y, 1.0, uv, fw, f, ao); return iron(p.y, uv.x, 1.0, uv, fw, f, ao);
}`,
  trim: /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s = mk(vec3(0.52, 0.34, 0.135), 0.3); float a = texture2D(uDetail, vec2(uv.x * 0.3, uv.y * 14.0)).r, j = abs(mod(uv.x + 1.0, 2.0) - 1.0);
  s.alb *= (0.75 + 0.5 * a) * (1.0 - 0.8 * band(j, 0.002, fw.x)); s.rough = 0.28 + 0.12 * a; s.metal = 0.6; return s;
}`,
  // leaded glass with daylight behind it: every pane a little different
  glow: /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s = mk(vec3(0.018, 0.026, 0.048), 0.4); vec2 c = floor(uv * vec2(3.0, 2.0)); float r = h12(c + seed), vis = clamp(0.25 / f, 0.0, 1.0); vec2 e = abs(mod(uv + 0.5, 1.0) - 0.5);
  float lead = bars1(uv.x, 1.0 / 3.0, 0.013, fw.x), leadY = bars1(uv.y, 0.5, 0.013, fw.y), iron = max(band(e.x, 0.040, fw.x), band(abs(mod(uv.y + 1.0, 2.0) - 1.0), 0.040, fw.y)), open = (1.0 - lead) * (1.0 - leadY) * (1.0 - iron);
  vec4 n = texture2D(uDetail, uv * 0.6 + r * vis); s.emit = uGlowShow * 0.62 * (0.62 + 0.34 * mix(0.5, r, vis) + 0.28 * (n.r - 0.5)) * mix(vec3(1.0), vec3(0.80, 1.0, 0.97), step(0.7, r) * vis) * open; return s;
}`,
};
