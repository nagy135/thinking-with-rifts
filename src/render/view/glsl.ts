// Shared shader snippets of the view.
import { Color, Vector2, Vector3 } from 'three';

/** Uniform objects shared by reference between all view materials; updated once per frame. */
export const shared = {
  uTime: { value: 0 },
  uFogColor: { value: new Color(0) }, uFogDensity: { value: 0 },
  uRes: { value: new Vector2(1, 1) },
  uDown: { value: new Vector3(0, -1, 0) },
};

export const FOG = /* glsl */`
  uniform vec3 uFogColor; uniform float uFogDensity;
  float fogK(float d) { float f = d * uFogDensity; return 1.0 - exp(-f * f); }`;

export const NOISE = /* glsl */`
  float hash1(float n) { return fract(sin(n) * 43758.5453123); }
  float hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.1; a *= 0.5; } return s; }`;
