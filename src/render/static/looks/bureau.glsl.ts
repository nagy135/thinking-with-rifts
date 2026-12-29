// The Gravity Bureau, 1965: cream travertine and terrazzo, walnut slats, deep blue linoleum, vermilion enamel, chrome.
import { SHARED } from './shared.glsl';

export const BUREAU: Record<string, string> = {
  ...SHARED,
  // big calm slabs, 4 x 2 m; travertine bands on walls, terrazzo chips on floors
  ceramic: /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s = mk(vec3(0.0), 0.4); float flr = step(0.5, N.y); vec2 sz = mix(vec2(4.0, 2.0), vec2(2.0), flr), c = floor(uv / sz), p = uv - c * sz, g, r = h22(c + seed * 1.7);
  float d = panelEdge(p, sz, 0.012, g), fe = dot(abs(g), fw), seam = gap(d, 0.004, fe), bev = clamp((0.014 - d) / 0.010, 0.0, 1.0) * (1.0 - seam) * clamp(0.010 / fe, 0.0, 1.0), near = clamp(0.02 / f, 0.0, 1.0);
  vec4 n = texture2D(uDetail, uv * vec2(0.11, mix(0.55, 0.11, flr)) + r * 7.0), m = texture2D(uDetail, uv * vec2(0.45, mix(3.1, 0.45, flr)) + r.yx * 3.0);
  s.alb = mix(vec3(0.83, 0.755, 0.635), vec3(0.75, 0.665, 0.535), smoothstep(0.25, 0.85, n.r * 0.6 + m.a * 0.4)) * (0.965 + 0.065 * r.y);
  // travertine pores follow the bands; terrazzo has stone chips
  float pore = smoothstep(0.62, 0.80, m.r) * smoothstep(0.60, 0.85, m.g) * near * (1.0 - flr); s.alb *= 1.0 - 0.32 * pore;
  vec2 k = chips(uv * 13.0 + seed, f * 13.0), k2 = chips(uv * 31.0 + 7.0, f * 31.0); vec3 chip = k.y < 0.35 ? vec3(0.42, 0.30, 0.20) : k.y < 0.7 ? vec3(0.90, 0.84, 0.72) : vec3(0.50, 0.46, 0.40);
  float amt = mix(0.16, 0.75, flr); s.alb = mix(s.alb, chip, k.x * amt * 0.8); s.alb = mix(s.alb, k2.y < 0.5 ? vec3(0.50, 0.36, 0.25) : vec3(0.88, 0.80, 0.68), k2.x * amt * 0.6);
  s.alb *= mix(vec3(1.0), vec3(0.87, 0.82, 0.74), (1.0 - smoothstep(0.35, 0.8, ao)) * 0.7);
  s.alb = mix(s.alb, vec3(0.20, 0.155, 0.11), seam * 0.85);
  s.rough = mix(0.46, 0.26, flr) + 0.04 * n.a + 0.3 * pore + 0.3 * seam; s.tilt = -g * bev * 0.5 + (r - 0.5) * 0.002; return s;
}`,
  tile: /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s = mk(vec3(0.0), 0.24); vec2 c = floor(uv), p = uv - c, g, r = h22(c + seed * 3.1); float d = panelEdge(p, vec2(1.0), 0.006, g), fe = dot(abs(g), fw), seam = gap(d, 0.004, fe), near = clamp(0.12 / f, 0.0, 1.0);
  vec4 n = texture2D(uDetail, uv * 0.13 + r * near); vec2 k = chips(uv * 11.0 + seed, f * 11.0), k2 = chips(uv * 27.0 + 3.0, f * 27.0);
  s.alb = mix(vec3(0.80, 0.735, 0.615), vec3(0.74, 0.67, 0.55), n.r) * (0.97 + 0.06 * (r.y - 0.5) * near);
  s.alb = mix(s.alb, k.y < 0.4 ? vec3(0.36, 0.25, 0.17) : k.y < 0.75 ? vec3(0.90, 0.85, 0.75) : vec3(0.46, 0.42, 0.38), k.x * 0.7); s.alb = mix(s.alb, k2.y < 0.5 ? vec3(0.40, 0.30, 0.22) : vec3(0.88, 0.80, 0.68), k2.x * 0.5);
  s.alb *= mix(vec3(1.0), vec3(0.87, 0.82, 0.74), (1.0 - smoothstep(0.35, 0.8, ao)) * 0.7); s.alb = mix(s.alb, vec3(0.42, 0.30, 0.15), seam * 0.8);
  s.rough = 0.20 + 0.06 * n.a + 0.3 * seam; s.tilt = (r - 0.5) * 0.002 * near; return s;
}`,
  // walls and ceilings: vertical walnut slats on black felt. floors: blue linoleum with an inlaid cream line
  graphite: /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s = mk(vec3(0.0), 0.4);
  if (N.y > 0.5) {
    vec4 n = texture2D(uDetail, uv * 0.16), m = texture2D(uDetail, uv * 1.25 + n.ra * 0.12); float near = clamp(0.02 / f, 0.0, 1.0);
    s.alb = mix(vec3(0.017, 0.045, 0.094), vec3(0.030, 0.071, 0.134), n.r * 0.55 + 0.45 * m.a) * (0.93 + 0.14 * m.g * near);
    vec2 k = chips(uv * 24.0, f * 24.0); s.alb = mix(s.alb, k.y < 0.5 ? vec3(0.055, 0.115, 0.19) : vec3(0.010, 0.026, 0.060), k.x * 0.55);
    vec2 j = abs(mod(uv + 1.0, 2.0) - 1.0), e = abs(mod(uv, 8.0) - 4.0); float weld = max(band(j.x, 0.0022, fw.x), band(j.y, 0.0022, fw.y));
    vec2 l = abs(e - 3.5); float in1 = max(band(l.x, 0.014, fw.x) * above(3.514 - e.y, fw.y), band(l.y, 0.014, fw.y) * above(3.514 - e.x, fw.x));
    s.alb = mix(s.alb, vec3(0.012, 0.028, 0.055), weld * 0.7); s.alb = mix(s.alb, vec3(0.60, 0.50, 0.37), in1 * 0.85);
    s.alb *= mix(vec3(1.0), vec3(0.75), 1.0 - smoothstep(0.3, 0.8, ao));
    s.rough = 0.215 + 0.02 * n.a; s.tilt = (m.ra - 0.5) * 0.0022 * clamp(0.02 / f, 0.0, 1.0); return s;
  }
  float pitch = 0.125, x = uv.x / pitch, id = floor(x), q = abs(fract(x) - 0.5), fr = fw.x / pitch, vis = clamp(1.4 - fr * 2.2, 0.0, 1.0), r = h12(vec2(id, seed + 3.0)), blk = floor(uv.y / 4.0 + 0.001);
  float slat = mix(0.76, 1.0 - smoothstep(0.38 - fr * 0.5, 0.38 + fr * 0.5 + 0.01, q), vis), edge = smoothstep(0.25, 0.37, q) * slat * vis;
  vec4 g = texture2D(uDetail, vec2(uv.x * 1.9 + r * 9.0, uv.y * 0.085 + r * 5.0)), h = texture2D(uDetail, vec2(uv.x * 6.0 + r * 3.0, uv.y * 0.42));
  float grain = g.r * 0.65 + (h.a - 0.5) * 0.5 * clamp(0.02 / f, 0.0, 1.0) + 0.15;
  vec3 wood = mix(vec3(0.090, 0.036, 0.016), vec3(0.235, 0.108, 0.048), clamp(grain, 0.0, 1.0)) * (0.80 + 0.40 * mix(0.5, r, vis));
  // a shadow gap every 4 m, where the boards end
  float j = abs(mod(uv.y + 2.0, 4.0) - 2.0), cut = band(j, 0.010, fw.y);
  s.alb = mix(vec3(0.012, 0.009, 0.008), wood * (1.0 - 0.25 * edge), slat) * (1.0 - 0.85 * cut);
  s.rough = mix(0.8, 0.45 + 0.08 * g.a, slat); s.tilt = vec2(sign(fract(x) - 0.5) * edge * 0.55, 0.0) * clamp(1.3 - fr * 3.0, 0.0, 1.0); return s;
}`,
  concrete: /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s = mk(vec3(0.0), 0.3); vec2 c = floor(uv * 0.5), p = uv - c * 2.0, g, r = h22(c + seed * 5.3); float d = panelEdge(p, vec2(2.0), 0.004, g), seam = band(d, 0.004, dot(abs(g), fw)), flr = step(0.5, N.y);
  vec4 n = texture2D(uDetail, uv * 0.12 + r); vec2 k = chips(uv * 12.0 + seed, f * 12.0), k2 = chips(uv * 29.0, f * 29.0);
  s.alb = vec3(0.205, 0.195, 0.182) * (0.86 + 0.28 * n.r) * (0.95 + 0.1 * r.x);
  s.alb = mix(s.alb, k.y < 0.45 ? vec3(0.055, 0.052, 0.050) : k.y < 0.8 ? vec3(0.40, 0.37, 0.32) : vec3(0.30, 0.13, 0.08), k.x * 0.8); s.alb = mix(s.alb, k2.y < 0.5 ? vec3(0.08) : vec3(0.36, 0.34, 0.31), k2.x * 0.6);
  s.alb = mix(s.alb, vec3(0.34, 0.24, 0.11), seam * 0.6); s.alb *= mix(1.0, 0.72, 1.0 - smoothstep(0.3, 0.8, ao));
  s.rough = mix(0.45, 0.23, flr) + 0.03 * n.a; s.tilt = (r - 0.5) * 0.002; return s;
}`,
  // enamelled steel plates with a soft orange-peel sheen
  brass: /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s = mk(vec3(0.0), 0.28); vec2 c = floor(uv * 0.25), p = uv - c * 4.0, g, r = h22(c + seed); float d = panelEdge(p, vec2(4.0), 0.02, g), fe = dot(abs(g), fw), seam = gap(d, 0.003, fe), bev = clamp((0.016 - d) / 0.013, 0.0, 1.0) * (1.0 - seam) * clamp(0.013 / fe, 0.0, 1.0);
  vec4 n = texture2D(uDetail, uv * 0.23 + r), m = texture2D(uDetail, uv * 1.6); float near = clamp(0.02 / f, 0.0, 1.0);
  s.alb = mix(vec3(0.62, 0.105, 0.030), vec3(0.52, 0.078, 0.024), n.r); s.alb *= mix(vec3(1.0), vec3(0.62, 0.50, 0.46), (1.0 - smoothstep(0.25, 0.8, ao)) * 0.8); s.alb *= 1.0 - 0.8 * seam;
  s.rough = 0.29 + 0.04 * n.a; s.tilt = -g * bev * 0.5 + (m.ra - 0.5) * 0.004 * near; return s;
}`,
  hull: /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s = mk(vec3(0.0), 0.4); vec2 c = floor(uv * 0.5), p = uv - c * 2.0, g, r = h22(c + seed * 1.9); float d = panelEdge(p, vec2(2.0), 0.01, g), fe = dot(abs(g), fw), seam = gap(d, 0.006, fe), bev = clamp((0.02 - d) / 0.014, 0.0, 1.0) * (1.0 - seam) * clamp(0.014 / fe, 0.0, 1.0);
  vec4 n = texture2D(uDetail, uv * 0.2 + r); s.alb = vec3(0.036, 0.034, 0.034) * (0.8 + 0.4 * n.r) * (1.0 - 0.7 * seam); s.rough = 0.42 + 0.1 * n.a; s.tilt = -g * bev * 0.5 + (r - 0.5) * 0.01; return s;
}`,
  trim: /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s = mk(vec3(0.62, 0.60, 0.57), 0.2); float a = texture2D(uDetail, vec2(uv.x * 0.3, uv.y * 14.0)).r, j = abs(mod(uv.x + 1.0, 2.0) - 1.0);
  s.alb *= (0.92 + 0.16 * a) * (1.0 - 0.8 * band(j, 0.002, fw.x)); s.rough = 0.17 + 0.1 * a; s.metal = 0.9; return s;
}`,
  // opal glass behind walnut bars, four panes to the metre
  glow: /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s = mk(vec3(0.030, 0.018, 0.011), 0.45); vec2 c = floor(uv), p = uv - c, e = min(p, 1.0 - p); float r = h12(c + seed), d = min(e.x, e.y), frame = 1.0 - above(d - 0.055, f), bar = bars1(p.x - 0.055, 0.2225, 0.011, fw.x), open = (1.0 - frame) * (1.0 - bar);
  float k = texture2D(uDetail, uv * 0.35 + r).r, fall = smoothstep(0.0, 0.32, d); vec3 t = uGlowShow / max(max(uGlowShow.r, uGlowShow.g), max(uGlowShow.b, 1e-4));
  s.emit = uGlowShow * mix(t * t * t * 0.42, t * 0.95, fall) * (0.86 + 0.2 * k) * (0.94 + 0.12 * r) * open; return s;
}`,
};
