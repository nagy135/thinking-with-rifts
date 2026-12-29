// Windows and skylights: the bars drawn on them and the shadow these bars throw into the sunlight come from the same numbers.
import type { Look } from '../../../level/types';

/** pane width and height in metres (bars sit on the world grid), half width of a bar, half width of the rib that stands on every second upright (0 = none) */
export const MULLION: Record<Look, [number, number, number, number]> = { bureau: [1, 2, 0.055, 0], tidal: [1, 1, 0.04, 0], ink: [4, 4, 0.05, 0], meridian: [4, 4, 0.045, 0.15] };
/** station: tall windows have corners cut at 45 degrees. Size of the cut for an opening of w x h, 0 = square */
export const cornerOf = (w: number, h: number, wall: boolean) => (wall && w >= 3 && h >= 3 ? Math.min(w * 0.25, h * 0.25, 1.5) : 0);
/** mean share of light that gets past the bars, for bounces and props */
export const passOf = (look: Look) => (look === 'meridian' ? 0.95 : 0.84);

/** needs band() and `uniform vec4 uMull`. Share of the light that passes at q (metres on the opening), box filtered over w */
export const BARS = /* glsl */`
float bars1(float x, float p, float h, float w) { return mix(band(abs(mod(x + p * 0.5, p) - p * 0.5), h, w), 2.0 * h / p, smoothstep(0.35, 0.9, w / p)); }
float panes(vec2 q, vec2 w) { return (1.0 - bars1(q.x, uMull.x, uMull.z, w.x)) * (1.0 - bars1(q.y, uMull.y, uMull.z, w.y)) * (1.0 - bars1(q.x, uMull.x * 2.0, uMull.w, w.x)); }
`;

// Station: every window has a frame of its own instead of bars on the world grid: panes of 8 m and more, few ribs that lean towards each
// other, a diagonal rib across each corner. Openings that touch are one window; a stepped outline gets one diagonal frame over its steps.
type Opening = { o: number[]; u: number[]; v: number[]; n: number[]; w: number; h: number };
/** a = axis of the plane, c / h = centre and half size in (z,y), (x,z) or (x,y), cut = corner cut, brace = corner rib (both as u + v), bay = rib distance, ribs = how many, lean = narrower at the top, swap = ribs lie across the second axis */
export interface Win { a: number; c: [number, number]; h: [number, number]; cut: number; brace: number; bay: number; ribs: number; lean: number; swap: boolean }
export const MAX_WIN = 48;
const AX: [number, number][] = [[2, 1], [0, 2], [0, 1]];

function layout(a: number, x0: number, y0: number, x1: number, y1: number, cut: number): Win {
  const W = x1 - x0, H = y1 - y0, wall = a !== 1, swap = wall ? H > W * 1.3 && H > 14 : H > W, l = swap ? H : W, s = Math.min(W, H);
  const [bay, ribs] = l < 15 ? [1, 0] : l < 24 ? [l * 0.56, 2] : l < 40 ? [l * 0.4, 2] : l < 64 ? [l / 5, 4] : [l / 7, 6];
  return { a, c: [(x0 + x1) / 2, (y0 + y1) / 2], h: [W / 2, H / 2], cut, brace: s >= 11 && cut < s * 0.3 ? Math.max(cut + 1.8, s * 0.3) : 0, bay, ribs, lean: wall && !swap && H >= 8 ? 0.14 : 0, swap };
}

/** the windows of a level and, per opening, which one it belongs to (-1 for everything that is no opening) */
export function windowsOf(quads: Opening[], isOpening: (q: never) => boolean): { wins: Win[]; of: Int16Array } {
  const of = new Int16Array(quads.length).fill(-1), wins: Win[] = [], left: { i: number; a: number; at: number; r: [number, number, number, number] }[] = [];
  quads.forEach((q, i) => { if (!isOpening(q as never)) return; const a = q.n.findIndex((v) => Math.abs(v) > 0.5), e = q.o.map((v, k) => v + q.u[k] * q.w + q.v[k] * q.h), [p, s] = AX[a]; left.push({ i, a, at: q.o[a] * Math.sign(q.n[a]) + (q.n[a] > 0 ? 0 : 1e4), r: [Math.min(q.o[p], e[p]), Math.min(q.o[s], e[s]), Math.max(q.o[p], e[p]), Math.max(q.o[s], e[s])] }); });
  while (left.length) {
    const g = [left.pop()!]; for (let k = 0; k < g.length; k++) for (let j = left.length - 1; j >= 0; j--) { const A = g[k], B = left[j], ox = Math.min(A.r[2], B.r[2]) - Math.max(A.r[0], B.r[0]), oy = Math.min(A.r[3], B.r[3]) - Math.max(A.r[1], B.r[1]); if (A.a === B.a && Math.abs(A.at - B.at) < 0.01 && ox > -0.01 && oy > -0.01 && ox + oy > 0.5) g.push(...left.splice(j, 1)); }
    const x0 = Math.min(...g.map((q) => q.r[0])), y0 = Math.min(...g.map((q) => q.r[1])), x1 = Math.max(...g.map((q) => q.r[2])), y1 = Math.max(...g.map((q) => q.r[3])), W = x1 - x0, H = y1 - y0; let cut = 0;
    if (g.length > 1) for (let y = y0 + 0.5; y < y1; y++) for (let x = x0 + 0.5; x < x1; x++) if (!g.some(({ r }) => x > r[0] && x < r[2] && y > r[1] && y < r[3])) cut = Math.max(cut, Math.min(x - x0, x1 - x) + Math.min(y - y0, y1 - y) + 1);
    if (cut <= Math.min(W, H) * 0.5 + 0.5) { for (const q of g) of[q.i] = wins.length; wins.push(layout(g[0].a, x0, y0, x1, y1, cut || cornerOf(W, H, g[0].a !== 1))); }
    else for (const q of g) { of[q.i] = wins.length; const [a, b, c, d] = q.r; wins.push(layout(q.a, a, b, c, d, cornerOf(c - a, d - b, q.a !== 1))); }
  }
  return { wins, of };
}
/** distance from a point of the plane (level metres) to the outline of the window, positive inside */
export function edgeOf(w: Win, p: number[]): number { const [i, j] = AX[w.a], x = w.h[0] - Math.abs(p[i] - w.c[0]), y = w.h[1] - Math.abs(p[j] - w.c[1]); return Math.min(x, y, w.cut ? (x + y - w.cut) * Math.SQRT1_2 : 1e3); }
/** A: centre, half size. B: cut, brace, bay, ribs + lean (negative = swapped) */
export const packWin = (w: Win): [number[], number[]] => [[...w.c, ...w.h], [w.cut, w.brace, w.bay, (w.ribs + w.lean) * (w.swap ? -1 : 1)]];

export const WINDOWS = /* glsl */`
#ifdef STATION
uniform highp sampler3D uWinVox; uniform vec4 uWinA[${MAX_WIN}]; uniform vec4 uWinB[${MAX_WIN}];
/** window in front of which cell c lies, looking along axis a; -1 = none */
int winAt(ivec3 c, int a) { return int(texelFetch(uWinVox, c, 0)[a] * 255.0 + 0.5) - 1; }
float winEdge(vec2 q, int i) { vec2 e = uWinA[i].zw - abs(q - uWinA[i].xy); float d = min(e.x, e.y); return uWinB[i].x > 0.0 ? min(d, (e.x + e.y - uWinB[i].x) * 0.70711) : d; }
/** x = distance to the middle of the nearest rib, y = pixel width across it */
vec2 winRib(vec2 q, vec2 w, int i) {
  vec4 A = uWinA[i], B = uWinB[i]; vec2 p = q - A.xy, e = A.zw - abs(p), r = vec2(1e3, 1.0); float m = abs(B.w), n = floor(m + 0.001);
  if (B.y > 0.0) r = vec2(abs(e.x + e.y - B.y) * 0.70711, (w.x + w.y) * 0.70711);
  if (n > 0.5) { if (B.w < 0.0) { p = p.yx; w = w.yx; } float s = B.z * (1.0 - (m - n) * p.y / A.w), k = p.x / s, c = floor(k) + 0.5, d = abs(k - c) * s; if (abs(c) < n * 0.5 && d < r.x) r = vec2(d, w.x); }
  return r;
}
/** share of the light that gets past the ribs */
float winPass(vec2 q, vec2 w, int i) { if (i < 0) return 1.0; vec2 r = winRib(q, w, i); return 1.0 - band(r.x, 0.13, r.y); }
#endif
`;
