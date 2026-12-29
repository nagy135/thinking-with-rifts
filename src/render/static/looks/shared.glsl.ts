// Surfaces that several looks use as they are.
export const SHARED: Record<string, string> = {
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
  spring: /* glsl */`
Surf surface(vec2 uv, vec2 fw, float f, vec3 N, float ao, float seed) {
  Surf s; vec2 q = uv * 5.0, k = vec2(1.0, 1.7320508), a = mod(q, k) - k * 0.5, b = mod(q + k * 0.5, k) - k * 0.5, e = dot(a, a) < dot(b, b) ? a : b; vec2 id = q - e;
  vec2 ab = abs(e); float hx = 0.5 - max(ab.x, dot(ab, k * 0.5)); float edge = band(hx, 0.045, f * 5.0);
  float dc = length(id / 5.0 - floor(uv) - 0.5), wave = 0.5 + 0.5 * sin(dc * 9.0 - uTime * 3.2), n = texture2D(uDetail, uv * 0.2 + uTime * 0.01).r;
  vec2 fp = min(fract(uv), 1.0 - fract(uv)); float frame = 0.0;
  s.alb = vec3(0.24, 0.12, 0.03); s.rough = 0.22; s.metal = 0.0; s.tilt = e * 0.55 * clamp(0.08 / f, 0.0, 1.0);
  s.emit = vec3(1.0, 0.42, 0.065) * (0.30 + 1.0 * edge + 0.95 * wave * wave * smoothstep(0.0, 0.35, hx) + 0.35 * n) * 0.62; return s;
}`,
};
