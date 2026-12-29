// Windows and skylights: the bars drawn on them and the shadow these bars throw into the sunlight come from the same numbers.
import type { Look } from '../../../level/types';

/** pane width and height in metres (bars sit on the world grid), half width of a bar */
export const MULLION: Record<Look, [number, number, number]> = { bureau: [1, 2, 0.055], tidal: [1, 1, 0.04], ink: [4, 4, 0.05], meridian: [2, 4, 0.07] };
/** mean share of light that gets past the bars, for bounces and props */
export const MULLION_PASS = 0.84;

/** needs band() and `uniform vec3 uMull`. Share of the light that passes at q (metres on the opening), box filtered over w */
export const BARS = /* glsl */`
float bars1(float x, float p, float h, float w) { return mix(band(abs(mod(x + p * 0.5, p) - p * 0.5), h, w), 2.0 * h / p, smoothstep(0.35, 0.9, w / p)); }
float panes(vec2 q, vec2 w) { return (1.0 - bars1(q.x, uMull.x, uMull.z, w.x)) * (1.0 - bars1(q.y, uMull.y, uMull.z, w.y)); }
`;
