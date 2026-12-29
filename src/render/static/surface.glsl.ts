// Procedural surfaces. Coordinates are metres on the face (u right, v up), aligned with the 1 m grid. All lines are box filtered with
// the pixel footprint, so they fade to their mean instead of shimmering.
import type { Look } from '../../level/types';
import { BUREAU } from './looks/bureau.glsl';
import { INK } from './looks/ink.glsl';
import { MERIDIAN } from './looks/meridian.glsl';
import { BARS, WINDOWS } from './looks/openings';
import { TIDAL } from './looks/tidal.glsl';

export const SURFACE_PARS = /* glsl */`
uniform sampler2D uDetail; uniform float uTime; uniform vec3 uGlow; uniform vec3 uGlowShow; uniform vec4 uMull; uniform vec4 uLine; uniform vec3 uLine2;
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
Surf mk(vec3 a, float r) { Surf s; s.alb = a; s.rough = r; s.metal = 0.0; s.tilt = vec2(0.0); s.emit = vec3(0.0); return s; }
/** stone chips in unit cells: x = coverage (fades to the mean when a cell gets smaller than a pixel), y = random kind */
vec2 chips(vec2 p, float f) {
  vec2 c = floor(p), r = h22(c), q = p - c - 0.32 - 0.36 * r; float a = r.x * 6.2832, k = h12(c + 17.3); q = vec2(q.x * cos(a) + q.y * sin(a), (q.y * cos(a) - q.x * sin(a)) * (1.2 + r.y)); vec2 e = abs(q);
  float R = 0.10 + 0.20 * k * k, d = R - max(e.x + e.y * 0.45, e.y + e.x * 0.35); return vec2(mix(above(d, max(f, 0.02)), 0.10, smoothstep(0.35, 0.9, f)), fract(k * 7.7));
}
${BARS}${WINDOWS}`;

export const SURFACES: Record<Look, Record<string, string>> = { bureau: BUREAU, tidal: TIDAL, ink: INK, meridian: MERIDIAN };
