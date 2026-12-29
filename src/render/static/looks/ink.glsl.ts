// Ink and Vermilion: the surface only says which ink is printed where. alb = the ink, metal = 1 for paper (dark lines in the shade) and
// 0 for black (light lines in the light). The light itself becomes grain and hatching in inkTone().
import { SHARED } from './shared.glsl';

/** l = irradiance, 1 is ordinary. uv in metres */
export const INK_TONE = /* glsl */`
vec3 inkTone(vec3 ink, float paper, float l, vec2 uv, vec2 fw, vec3 N) {
  vec4 n = texture2D(uDetail, uv * 2.3), m = texture2D(uDetail, uv * 0.37); float f = max(fw.x, fw.y), near = clamp(0.012 / f, 0.0, 1.0), grain = n.g - 0.5; l += grain * mix(0.10, 0.45, near) + (m.r - 0.5) * 0.16;
  // a printed plane has one tone: every direction gets its own
  l *= 0.84 + 0.34 * dot(N, vec3(-0.478, 0.797, 0.371));
  // two sets of strokes: the first one swells as the light falls, the second crosses it in the deep shade
  vec2 q = vec2(uv.x + uv.y, uv.x - uv.y) * 0.7071; float wob = (m.a - 0.5) * 0.05; q += wob; vec2 w = vec2(f * 1.2);
  float s1 = 1.0 - smoothstep(0.50, 1.15, l), s2 = 1.0 - smoothstep(0.14, 0.42, l), P = 0.085, h1 = bars1(q.x, P, P * 0.40 * s1, w.x), h2 = bars1(q.y, P, P * 0.42 * s2, w.y), fleck = smoothstep(0.80, 0.88, n.g) * near;
  vec3 black = vec3(0.0105, 0.0090, 0.0088); float dark = 1.0 - (1.0 - h1 * step(0.02, s1)) * (1.0 - h2 * step(0.02, s2));
  vec3 onPaper = mix(ink * (1.0 - 0.20 * fleck), black, dark * 0.90);
  float b1 = smoothstep(0.20, 1.5, l), g = smoothstep(0.52, 0.66, n.g + 0.16 * b1 - 0.10) * mix(0.35, 1.0, near) ; vec3 onBlack = mix(black, ink, clamp(0.22 + 0.78 * b1 + 0.9 * (g - 0.35) * (0.25 + b1), 0.0, 1.7));
  return mix(onBlack, onPaper, paper);
}`;
const PAPER = /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s = mk(vec3(0.0), 1.0); vec2 sz = vec2(4.0, 4.0), c = floor(uv / sz), p = uv - c * sz, g, r = h22(c + seed * 1.7); float d = panelEdge(p, sz, 0.0, g), line = band(d, 0.011, dot(abs(g), fw)), m = texture2D(uDetail, uv * 0.11 + r).r;
  s.alb = vec3(0.86, 0.70, 0.49) * (0.96 + 0.06 * r.y) * (0.95 + 0.08 * m); s.alb = mix(s.alb, vec3(0.012), line * 0.92); s.metal = 1.0; return s;
}`;
const BLACK = (tone: string, size: string) => /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s = mk(vec3(0.0), 1.0); vec2 sz = vec2(${size}), c = floor(uv / sz), p = uv - c * sz, g, r = h22(c + seed * 2.3); float d = panelEdge(p, sz, 0.0, g), line = band(d, 0.014, dot(abs(g), fw));
  s.alb = ${tone} * (0.80 + 0.40 * r.x); s.alb = mix(s.alb, vec3(0.004), line * 0.95); s.alb += vec3(0.05, 0.042, 0.032) * band(d - 0.024, 0.005, dot(abs(g), fw)); return s;
}`;
export const INK: Record<string, string> = {
  ...SHARED, ceramic: PAPER, tile: PAPER, plaster: PAPER,
  graphite: BLACK('vec3(0.118, 0.101, 0.086)', '4.0, 2.0'), concrete: BLACK('vec3(0.175, 0.149, 0.122)', '2.0, 2.0'), hull: BLACK('vec3(0.080, 0.068, 0.060)', '4.0, 4.0'),
  brass: /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s = mk(vec3(0.70, 0.052, 0.012), 1.0); vec2 j = abs(mod(uv + 2.0, 4.0) - 2.0); s.alb = mix(s.alb, vec3(0.012), max(band(j.x, 0.010, fw.x), band(j.y, 0.010, fw.y)) * 0.9); s.metal = 1.0; return s;
}`,
  trim: /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) { Surf s = mk(vec3(0.010), 1.0); s.metal = 1.0; return s; }`,
  // a lamp in print: every metre its own bright window in a heavy black frame with close bars, so that nobody takes it for paper
  glow: /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s = mk(vec3(0.012), 1.0); float line = max(bars1(uv.x, 1.0, 0.115, fw.x), bars1(uv.y, 1.0, 0.115, fw.y)), thin = bars1(uv.x, 0.25, 0.017, fw.x); s.emit = mix(vec3(1.02, 0.86, 0.63), vec3(0.012), max(line, thin)); return s;
}`,
};
