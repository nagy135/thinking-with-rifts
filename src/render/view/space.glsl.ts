// The painter behind space.ts: one shader per outside (KIND), drawn once into the faces of a cube map; KIND 99 paints the sprite sheet
// (left half: the turning wheel, right half: a ship). `scene(d)` gives the light that arrives from direction d; the eye is at the origin.
const TOOLS = /* glsl */`
  precision highp float; varying vec2 vUv; uniform float uFace, uSize; uniform vec3 uL, uSunC;
  const float PI = 3.14159265; float TEX; // angle of one texel
  int SUB; vec4 kept; vec4 keptLand; // which sample of the texel this is; soft, costly things are worked out for every other one and kept for its neighbour
  float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
  float h3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  vec3 h33(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
  float n3(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); vec2 e = vec2(0.0, 1.0);
    return mix(mix(mix(h3(i), h3(i + e.yxx), f.x), mix(h3(i + e.xyx), h3(i + e.yyx), f.x), f.y), mix(mix(h3(i + e.xxy), h3(i + e.yxy), f.x), mix(h3(i + e.xyy), h3(i + 1.0), f.x), f.y), f.z);
  }
  const mat3 M3 = mat3(0.00, 1.60, 1.20, -1.60, 0.72, -0.96, -1.20, -0.96, 1.28);
  float fbm(vec3 p, int n) { float s = 0.0, a = 0.5; for (int i = 0; i < n; i++) { s += a * n3(p); p = M3 * p + 3.7; a *= 0.5; } return s; }
  float ridge(vec3 p, int n) { float s = 0.0, a = 0.5, w = 1.0; for (int i = 0; i < n; i++) { float v = 1.0 - abs(n3(p) * 2.0 - 1.0); v *= v * w; w = clamp(v * 1.6, 0.0, 1.0); s += a * v; p = M3 * p + 5.1; a *= 0.5; } return s; }
  float sat(float x) { return clamp(x, 0.0, 1.0); }
  mat3 basis(vec3 y) { vec3 x = normalize(cross(y, abs(y.y) < 0.9 ? vec3(0, 1, 0) : vec3(1, 0, 0))); return mat3(x, y, cross(x, y)); }
  mat3 turn(float ax, float ay, float az) { float a = cos(ax), b = sin(ax), c = cos(ay), d = sin(ay), e = cos(az), f = sin(az); return mat3(c, 0, -d, 0, 1, 0, d, 0, c) * mat3(1, 0, 0, 0, a, b, 0, -b, a) * mat3(e, f, 0, -f, e, 0, 0, 0, 1); }
  /** direction from azimuth (right) and elevation in degrees */
  vec3 aim(float az, float el) { az *= PI / 180.0; el *= PI / 180.0; return vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el)); }

  /** points of light in stable cells on the faces of a cube, about one texel wide */
  vec3 starLayer(vec3 d, float n, float share, float power, float seed) {
    vec3 a = abs(d); float m = max(a.x, max(a.y, a.z)); int k = a.x == m ? 0 : a.y == m ? 1 : 2; float sg = d[k] < 0.0 ? -1.0 : 1.0;
    vec2 uv = (k == 0 ? d.yz : k == 1 ? d.xz : d.xy) / m, g = (uv * 0.5 + 0.5) * n, id = floor(g); vec3 r = h33(vec3(id, float(k) * 7.0 + sg * 3.0 + seed)), q = h33(vec3(id + 31.7, seed * 3.0 + float(k) + sg));
    if (r.z > share) return vec3(0.0); vec2 c = ((id + 0.15 + 0.7 * r.xy) / n) * 2.0 - 1.0; vec3 s = k == 0 ? vec3(sg, c) : k == 1 ? vec3(c.x, sg, c.y) : vec3(c, sg);
    float e = length(normalize(s) - d) / TEX, b = pow(q.x, 5.0) * power + power * 0.05, wide = 0.62 + 0.55 * sat(b * 0.12);
    vec3 tint = q.y < 0.22 ? vec3(1.0, 0.62, 0.36) : q.y < 0.6 ? vec3(1.0, 0.93, 0.82) : vec3(0.62, 0.77, 1.0); return tint * b * (exp(-e * e / (2.0 * wide * wide)) + 0.006 * b / (1.0 + e * e) * exp(-e * 0.12));
  }
  vec3 stars(vec3 d, float dense) { return starLayer(d, 22.0, 0.16 * min(dense, 2.0), 11.0, 1.0) + starLayer(d, 80.0, 0.085 * min(dense, 2.5), 2.4, 5.0) + starLayer(d, 210.0, 0.13 * dense, 0.36, 9.0) + starLayer(d, 330.0, 0.20 * dense, 0.12, 13.0); }
  /** deep sky: stars, and a band of far galaxies with dust */
  vec3 deep(vec3 d, vec3 tint, float dense) {
    vec3 pole = normalize(vec3(0.42, 0.62, 0.40)); float b = dot(d, pole), w = fbm(d * 3.1 + 4.0, 5), band = exp(-pow((b + (w - 0.5) * 0.35) / 0.20, 2.0)), dust = smoothstep(0.46, 0.68, fbm(d * vec3(5.0) + w * 2.0, 6)) * exp(-b * b / 0.012);
    vec3 c = tint * (0.0030 + 0.018 * pow(w, 3.0)) + mix(tint, vec3(0.75, 0.62, 0.52), 0.45) * band * 0.050 * (0.35 + 1.1 * fbm(d * 11.0, 5)) * (1.0 - 0.85 * dust); return c + stars(d, dense * (0.7 + 1.5 * band * (1.0 - dust)));
  }
  vec2 ball(vec3 o, vec3 d, float r) { float b = dot(o, d), c = dot(o, o) - r * r, h = b * b - c; if (h < 0.0) return vec2(-1.0); h = sqrt(h); return vec2(-b - h, -b + h); }

  // ---- our own station: box-shaped rings, spokes, a hub ---------------------------------------------------------------------------
  float line(float x, float w, float px) { return sat((w - abs(x)) / px + 0.5) * min(1.0, 2.0 * w / px + 0.25); }
  /** hull with rows of tiny lit windows. u, v = position on the hull in metres / R, px = size of a texel there */
  vec3 hull(vec2 q, vec3 n, float px, float seed) {
    float lit = max(dot(n, uL), 0.0); vec2 id0 = floor(q / vec2(0.090, 0.0135)), id1 = floor(q / vec2(0.022, 0.0045)); float tone = 0.62 + 0.40 * h2(id0 + seed) + 0.22 * h2(id1 + seed), seam = max(line(abs(fract(q.x / 0.090) - 0.5) * 0.090 - 0.045, 0.0006, px), line(abs(fract(q.y / 0.0135) - 0.5) * 0.0135 - 0.00675, 0.0004, px));
    vec3 c = vec3(0.200, 0.205, 0.215) * tone * (uSunC * lit * 1.45 + vec3(0.030, 0.042, 0.070)); c *= 1.0 - 0.55 * seam; c = mix(c, c * 0.22, step(0.80, h2(id0 + 5.0 + seed))); // dark radiators and glass between pale plates
    float rib = line(abs(fract(q.x / 0.36) - 0.5) * 0.36 - 0.18, 0.0060, px); c = mix(c, c * 0.35, rib);
    vec2 cell = vec2(0.0030, 0.0027), id = floor(q / cell), f = abs(fract(q / cell) - 0.5); float row = step(0.70, h1(id.y + seed)), hall = step(0.50, h2(vec2(floor(id.x / 14.0), id.y) + seed * 3.0)), on = step(0.40, h2(id + seed));
    float sharp = sat((0.30 - f.x) * cell.x / px + 0.5) * sat((0.24 - f.y) * cell.y / px + 0.5), far = smoothstep(0.5, 1.6, px / cell.y), glow = mix(row * hall * on * sharp, 0.030 + 0.05 * h2(vec2(floor(q.x / max(px, 0.02)), floor(q.y / 0.008))), far);
    return c + mix(vec3(1.0, 0.52, 0.17), vec3(0.72, 0.85, 1.0), step(0.86, h2(vec2(floor(id.x / 14.0), id.y) + 4.0))) * glow * (0.7 + 1.0 * h2(id + 9.0));
  }
  /** ring with a rectangular section. frame: y = axis, at = centre, R = outer radius, w = half width, k = thickness, spokes 0 = none. t = distance so far */
  void ring(vec3 d, vec3 at, mat3 frame, float R, float w, float k, float spokes, inout vec3 col, inout float T) {
    vec3 o = (-at) * frame / R, e = d * frame; w /= R; k /= R; float best = T / R, hitT = best; vec3 n = vec3(0.0); vec2 q = vec2(0.0); float a = dot(e.xz, e.xz), b = dot(o.xz, e.xz), oo = dot(o.xz, o.xz); int what = 0;
    for (int i = 0; i < 2; i++) { float r = i == 0 ? 1.0 : 1.0 - k, h = b * b - a * (oo - r * r); if (h < 0.0) continue; h = sqrt(h); for (int s = 0; s < 2; s++) { float t = (-b + (s == 0 ? -h : h)) / a; vec3 p = o + e * t; if (t > 1e-4 && t < hitT && abs(p.y) < w) { hitT = t; n = vec3(p.x, 0.0, p.z) / r; if (dot(n, e) > 0.0) n = -n; q = vec2(atan(p.x, p.z), p.y + float(i) * 3.0); what = 1 + i; } } }
    for (int s = 0; s < 2; s++) { float y = s == 0 ? w : -w, t = (y - o.y) / e.y; vec3 p = o + e * t; float r = length(p.xz); if (t > 1e-4 && t < hitT && r < 1.0 && r > 1.0 - k) { hitT = t; n = vec3(0.0, -sign(e.y), 0.0); q = vec2(atan(p.x, p.z), r); what = 3; } }
    vec3 L = uL; float px = hitT * TEX;
    if (spokes > 0.5) for (float i = 0.0; i < spokes; i++) {
      float g = i / spokes * 2.0 * PI + 0.2; vec3 v = vec3(sin(g), 0.0, cos(g)), m = cross(e, v); float mm = dot(m, m), dist = abs(dot(o, m)) / sqrt(mm), rad = 0.018, t = dot(cross(-o, v), m) / mm, u = dot(o + e * t, v);
      if (dist < rad && t > 0.0 && u > 0.05 && u < 1.0 - k) { t -= sqrt(rad * rad - dist * dist) / sqrt(mm); if (t < hitT) { hitT = t; vec3 p = o + e * t; n = normalize(p - v * dot(p, v)); q = vec2(u, atan(dot(n, vec3(v.z, 0, -v.x)), n.y) * rad); what = 4; } }
    }
    if (spokes > 0.5) { vec3 S = vec3(1.0, 0.55, 1.0); vec2 t = ball(o * S, normalize(e * S), 0.11); float tt = t.x / length(e * S); if (tt > 0.0 && tt < hitT) { hitT = tt; vec3 p = o + e * tt; n = normalize(p * S * S); q = vec2(atan(p.x, p.z) * 0.11, p.y); what = 5; } }
    if (what == 0) return; T = hitT * R; px = max(hitT * TEX / max(abs(dot(n, e)), 0.12), 1e-5); col = hull(q, frame * n, px, float(what));
    // a line of light along the edges
    if (what < 4) { float edge = what == 3 ? min(1.0 - q.y, q.y - 1.0 + k) : w - abs(q.y - float(what - 1) * 3.0); col += vec3(1.0, 0.60, 0.28) * line(edge - 0.004, 0.0005, px) * 0.55 * step(0.25, fract(q.x / 0.045)); }
  }
  /** where the star of a scene hangs that is itself the sight: where the light comes from, unless that is too high for any window */
  vec3 heroStar(vec3 other) { return uL.y > 0.62 || uL.z > 0.2 ? other : uL; }
  /** light for a far body at P: from the star, turned a little towards the eye so that the body is not a mere sickle */
  vec3 fuller(vec3 P, float k) { return normalize(uL - normalize(P) * k); }
  void craters(vec3 p, inout float h, inout vec3 g, inout float ray) {
    float amp = 1.0, f = 5.0; for (int o = 0; o < 11; o++) {
      vec3 q = p * f + float(o) * 11.3, i0 = floor(q - 0.5);
      for (int k = 0; k < 8; k++) { vec3 id = i0 + vec3(k & 1, (k >> 1) & 1, (k >> 2) & 1), r = h33(id + 0.5); if (r.x > (o < 3 ? 0.75 : 0.62)) continue; vec3 c = id + 0.5 + (h33(id + 17.0) - 0.5) * 0.36, v = q - c; float R = 0.14 + 0.24 * r.y * r.y, x = length(v) / R; if (x > 1.9) continue;
        float rim = exp(-pow((x - 1.0) / 0.16, 2.0)), bowl = x < 1.0 ? x * x - 1.0 : 0.0, dh = (x < 1.0 ? 2.0 * x * 0.85 : 0.0) - rim * 2.0 * (x - 1.0) / 0.0256 * 0.16; if (r.y > 0.75 && x < 0.22) dh -= (x < 0.2 ? 2.0 : 0.0) * x / 0.05 * 0.3; 
        g += v / max(length(v), 1e-4) * dh * amp * 0.62; h += (bowl * 0.8 + rim * 0.4) * amp * R / f; ray += r.z > 0.8 && o < 4 ? exp(-x * 1.4) * 0.6 : 0.0; }
      f *= 1.93; amp *= 0.93; }
  }
  /** cloud bands of a gas giant. q = unit normal in the frame of its axis (y), k = how fine */
  vec3 bands(vec3 q, float k, vec3 dark, vec3 mid, vec3 pale, vec3 pole) {
    float lat = asin(clamp(q.y, -1.0, 1.0)), sw = fbm(vec3(q.x, lat, q.z) * vec3(2.0, 9.0, 2.0) * k, 5) - 0.5, tb = fbm(vec3(q.x * 5.0 * k, lat * 26.0 * k + sw * 5.0, q.z * 5.0 * k), 8), y = lat + (sw * 0.055 + (tb - 0.5) * 0.030) / k, v = n3(vec3(y * 9.0, 2.0, 1.0)) * 0.55 + n3(vec3(y * 27.0, 5.0, 1.0)) * 0.30 + n3(vec3(y * 75.0 * k, 8.0, 1.0)) * 0.15;
    vec3 c = mix(dark, mid, smoothstep(0.30, 0.55, v)); c = mix(c, pale, smoothstep(0.52, 0.72, v)); return mix(c, pole, smoothstep(0.7, 1.3, abs(lat))) * (0.72 + 0.60 * tb);
  }
  /** a spiral galaxy: C = centre, F = frame (y = axis), R = radius. Light is added to sum, dust takes from ext */
  void spiral(vec3 d, vec3 C, mat3 F, float R, float wind, float seed, vec3 young, inout vec3 sum, inout float ext) {
    vec3 o = -C * F / R, e = d * F; float side = e.y < 0.0 ? -1.0 : 1.0; vec3 s = vec3(0.0); float x = 1.0;
    for (int i = 0; i < 5; i++) { float y = (float(i) - 2.0) * 0.0045 * side, t = (y - o.y) / e.y; if (t < 0.0) continue; vec3 p = o + e * t; float r = length(p.xz); if (r > 1.05) continue; vec2 z = p.xz; float g = atan(z.y, z.x), w = fbm(vec3(z * 6.0, seed), 6), lr = log(r + 0.02), ph = g - lr * wind; vec3 al = vec3(cos(ph) * 5.0, sin(ph) * 5.0, lr * 2.2 + seed); /* al runs along the arms: what is drawn with it becomes long threads instead of blots */ float th = fbm(al * vec3(2.4, 2.4, 1.6), 7), fw = mix(ridge(vec3(z * 15.0, seed + 4.0), 7), ridge(al * vec3(1.3, 1.3, 1.5), 7), 0.65), lg = lr * wind + (w - 0.5) * 0.55 + (fw - 0.4) * 0.16, arm = pow(0.5 + 0.5 * cos(2.0 * (g - lg)), 3.0), arm2 = pow(0.5 + 0.5 * cos(2.0 * (g - lg) + 2.4 + 1.2 * w), 5.0) * 0.35;
      float dust = pow(0.5 + 0.5 * cos(2.0 * (g - lg) + 0.95), 3.0) * smoothstep(0.20, 0.75, fw + 0.12), disc = exp(-r * 3.1) * smoothstep(1.05, 0.55, r), knots = pow(0.35 * fbm(vec3(z * 60.0, seed + 5.0), 8) + 0.65 * th, 2.0) * 2.7 + pow(n3(vec3(z * 330.0, seed)), 7.0) * 2.4, lane = smoothstep(0.03, 0.12, r);
      vec3 c = mix(young, vec3(0.55, 0.30, 0.95), 0.30 + 0.45 * smoothstep(0.35, 0.65, th)); c = mix(vec3(1.0, 0.70, 0.40), c, smoothstep(0.05, 0.34, r)); c += vec3(1.0, 0.14, 0.36) * smoothstep(0.56, 0.72, 0.5 * fbm(vec3(z * 80.0, 9.0 + seed), 6) + 0.5 * th) * arm * 0.8 * smoothstep(0.12, 0.3, r);
      float I = disc * (0.07 + 1.7 * (arm + arm2) * (0.16 + knots * 0.75) + 0.40 * exp(-r * 9.0)); s += x * c * I * 0.62; x *= exp(-(dust * lane * 1.1 + 0.03) * disc * 1.9); s *= 1.0 - 0.32 * dust * lane * smoothstep(0.9, 0.3, r); }
    float b = length(cross(o * vec3(1.0, 1.5, 1.0), normalize(e * vec3(1.0, 1.5, 1.0)))) * 1.0; if (dot(o, e) < 0.0) s += vec3(1.0, 0.76, 0.50) * (1.5 * exp(-b / 0.016) + 0.22 * exp(-b / 0.070)); sum += s * ext; ext *= x;
  }
  /** a boulder of about radius R at P, lit from L */
  bool rock(vec3 d, vec3 P, float R, float seed, vec3 L, inout vec3 col, inout float T) {
    vec2 t = ball(-P, d, R * 1.35); if (t.y < 0.0 || t.x > T) return false; float s = max(t.x, 0.0); vec3 q = vec3(0.0); vec3 sq = 0.75 + 0.5 * h33(vec3(seed, 3.0, 8.0)); bool hit = false; float h = 0.0;
    for (int i = 0; i < 26; i++) { q = (d * s - P) / R; float l = length(q * sq); h = l - (0.72 + 0.55 * fbm(q / max(l, 1e-3) * 1.6 + seed * 7.0, 3)); if (h < 0.004) { hit = true; break; } s += h * R * 0.62; if (s > t.y) break; } if (!hit) return false; T = s;
    vec3 n = normalize(q * sq), g = vec3(0.0); float hh = 0.0, ray = 0.0, e = 0.03; vec3 b = q / max(length(q * sq), 1e-3) * 1.6 + seed * 7.0; float f0 = fbm(b, 3); vec3 gr = (vec3(fbm(b + vec3(e, 0, 0), 3), fbm(b + vec3(0, e, 0), 3), fbm(b + vec3(0, 0, e), 3)) - f0) / e * 0.85; craters(q * 0.35 + seed, hh, g, ray); float sc = 9.0; for (int i = 0; i < 4; i++) { vec3 u = q * sc; float v = n3(u); g += (vec3(n3(u + vec3(0.05, 0, 0)), n3(u + vec3(0, 0.05, 0)), n3(u + vec3(0, 0, 0.05))) - v) / 0.05 * 0.25; sc *= 2.6; } g += gr; g -= n * dot(g, n); n = normalize(n - g * 0.60);
    float tone = 0.65 + 0.7 * fbm(q * 12.0 + seed, 6); col = mix(vec3(0.27, 0.135, 0.075), vec3(0.30, 0.245, 0.21), n3(q * 2.0 + seed)) * tone * (uSunC * max(dot(n, L), 0.0) * 2.7 + vec3(0.012, 0.015, 0.026)); return true;
  }
  /** nearest approach of the view ray to the line A + s * V: x = s, y = distance, z = distance along the ray */
  vec3 toLine(vec3 d, vec3 A, vec3 V) { float b = dot(d, V), q = 1.0 - b * b, s = (b * dot(d, A) - dot(V, A)) / max(q, 1e-4), t = max(dot(d, A + V * s), 0.0); return vec3(s, length(A + V * s - d * t), t); }
  vec3 sunDisc(vec3 d, float size) { float a = acos(clamp(dot(d, uL), -1.0, 1.0)); return uSunC * (24.0 * smoothstep(size + 0.0015, size - 0.0015, a) + 0.55 * exp(-a / 0.035) + 0.10 * exp(-a / 0.16)); }
`;
const GLOBE = /* glsl */`
  /** the blue planet below us; D = towards its centre, L = its daylight */
  vec3 globe(vec3 d, vec3 D, vec3 L, float seed, vec3 col) {
    // eye 1.0 from the centre of a globe of radius 0.925: its limb crosses the picture a little above the horizon
    const float R = 0.930; vec3 o = -D; vec2 t = ball(o, d, R);
    float b = length(cross(o, d)), tc = -dot(o, d); vec3 at = normalize(o + d * max(tc, 0.0)); float day = smoothstep(-0.22, 0.30, dot(at, L)), towards = pow(max(dot(d, L), 0.0), 5.0);
    if (t.x > 0.0) {
      vec3 n = (o + d * t.x) / R; float ndl = dot(n, L), ndv = -dot(n, d), lit = smoothstep(-0.05, 0.35, ndl); vec3 p = n * 4.6 + vec3(3.1, 0.7, 5.3) + seed; int hi = 10;
      float land = fbm(p + 0.35 * fbm(p * 2.0, 5), hi), h = smoothstep(0.500, 0.512, land), rough = 0.5 * fbm(n * 60.0, 6) + 0.7 * ridge(n * 38.0, 7), dry = fbm(n * 9.0 + 9.0, 6);
      vec3 sea = mix(vec3(0.004, 0.020, 0.075), vec3(0.010, 0.090, 0.150), smoothstep(0.42, 0.505, land)), soil = mix(vec3(0.035, 0.075, 0.022), vec3(0.23, 0.155, 0.075), smoothstep(0.40, 0.60, dry + (rough - 0.5) * 0.5)); soil *= 0.55 + 0.9 * rough; soil = mix(soil, vec3(0.6), smoothstep(0.62, 0.68, land + rough * 0.05));
      vec3 c = mix(sea, soil, h); vec3 hv = normalize(L - d); c += (1.0 - h) * uSunC * pow(max(dot(n, hv), 0.0), 90.0) * 0.55;
      // weather: warped sheets and two cyclones
      vec3 w = n; for (int i = 0; i < 2; i++) { vec3 eye = i == 0 ? normalize(o + aim(-13.0, -9.0) * 0.50) : normalize(o + aim(38.0, -14.0) * 0.40); float r = length(n - eye), s = 2.6 * exp(-r * r / 0.012); vec3 x = cross(eye, w); w = w * cos(s) + x * sin(s) + eye * dot(eye, w) * (1.0 - cos(s)); }
      vec3 warp = vec3(fbm(w * 4.0, 4), fbm(w * 4.0 + 7.0, 4), fbm(w * 4.0 + 13.0, 4)); float cover = fbm(w * vec3(7.0, 11.0, 7.0) + warp * 2.0, 5), cl = cover * 0.62 + 0.52 * fbm(w * vec3(34.0, 52.0, 34.0) + warp * 9.0, 8), cloud = smoothstep(0.53, 0.76, cl) * smoothstep(0.36, 0.54, cover); 
      for (int i = 0; i < 2; i++) { vec3 eye = i == 0 ? normalize(o + aim(-13.0, -9.0) * 0.50) : normalize(o + aim(38.0, -14.0) * 0.40); float r = length(n - eye) / 0.105, g = atan(dot(n, basis(eye)[0]), dot(n, basis(eye)[2])), arm = 0.5 + 0.5 * sin(g * 2.0 + 9.0 * log(r + 0.05) + warp.x * 3.0); cloud = max(cloud, exp(-r * r * 1.4) * smoothstep(0.06, 0.13, r) * (0.35 + 0.75 * arm) * (0.6 + 0.7 * cl)); }
      c *= 1.0 - 0.45 * smoothstep(0.50, 0.68, fbm(w * vec3(7.0, 11.0, 7.0) + warp * 2.0 + L * 0.02, 5) * 0.62 + 0.52 * fbm((w + L * 0.004) * vec3(34.0, 52.0, 34.0) + warp * 9.0, 6)); c = mix(c, vec3(0.80, 0.84, 0.90) * (0.45 + 0.75 * cl), sat(cloud)); c *= uSunC * lit * 0.95;
      // the night side
      vec3 q = n * 760.0; float town = smoothstep(0.47, 0.70, fbm(n * 16.0 + 3.0, 6)) * h, web = pow(ridge(n * 34.0, 5), 3.0), spark = 0.0; for (int i = 0; i < 3; i++) { vec3 u = q * (i == 0 ? 0.55 : i == 1 ? 1.0 : 1.7), k = h33(floor(u) + float(i) * 9.0), v = fract(u) - 0.5 - (k - 0.5) * 0.5; spark += exp(-dot(v, v) * 26.0) * step(0.35, k.x) * (0.4 + 2.2 * k.y * k.y); } spark *= 0.10 + 2.6 * web * web; c += vec3(1.0, 0.56, 0.20) * town * spark * (1.0 - smoothstep(-0.20, 0.0, ndl)) * (1.0 - 0.7 * cloud) * 1.25;
      c *= 0.70 + 0.62 * ridge(n * 95.0, 6) * h + 0.30 * (1.0 - h); float air = pow(1.0 - ndv, 3.0); c = mix(c, vec3(0.08, 0.25, 0.66) * day * 1.0, sat(air * 0.95 + 0.05)); c += vec3(0.30, 0.62, 1.25) * pow(1.0 - ndv, 9.0) * day * 1.5; c += vec3(1.0, 0.42, 0.14) * exp(-pow((ndl - 0.02) / 0.07, 2.0)) * air * 0.35; col = c;
    } else if (tc > 0.0) { float h = b - R; col *= 1.0 - 0.8 * exp(-h / 0.006) * day; col += (vec3(0.26, 0.58, 1.30) * exp(-h / 0.0050) * 1.9 + vec3(0.10, 0.22, 0.75) * exp(-h / 0.016) * 0.40) * (day + 0.02) + uSunC * vec3(1.0, 0.6, 0.35) * towards * exp(-h / 0.006) * 0.8; }
    return col;
  }`;
const EARTH = `${GLOBE}
  vec3 scene(vec3 d) {
    float T = 1e9; vec3 col = globe(d, aim(8.0, -61.0), uL, 0.0, deep(d, vec3(0.45, 0.62, 1.0), 0.8) + sunDisc(d, 0.012));
    // our own ring: we hang under its rim; it climbs over the windows and comes down far away
    ring(d, aim(-50.0, 38.0) * 1.28, turn(1.02, 0.55, 0.0), 1.18, 0.052, 0.050, 6.0, col, T);
    return col;
  }`;
const MOON = /* glsl */`
  vec3 scene(vec3 d) {
    float T = 1e9; vec3 col = deep(d, vec3(0.55, 0.66, 1.0), 0.9) + sunDisc(d, 0.012);
    // a blue crescent planet far away
    { vec3 P = aim(5.0, 1.0) * 6.2, L = normalize(uL * 0.55 + vec3(0.75, 0.35, 0.35)); vec2 t = ball(-P, d, 1.0); float b = length(cross(P, d)); vec3 at = normalize(d * dot(P, d) - P); float day = smoothstep(-0.25, 0.4, dot(at, L));
      if (t.x > 0.0) { vec3 n = d * t.x - P; float l = dot(n, L), v = -dot(n, d), cl = fbm(n * vec3(3.0, 6.0, 3.0) + 2.0 * fbm(n * 3.0, 5), 8); vec3 c = mix(vec3(0.010, 0.055, 0.20), vec3(0.75, 0.82, 0.92), smoothstep(0.44, 0.72, cl)); c = c * smoothstep(-0.06, 0.6, l) * 1.3; c += vec3(0.16, 0.38, 1.0) * pow(1.0 - v, 2.6) * day * 1.4; col = c + vec3(0.001, 0.002, 0.005); }
      else col += vec3(0.16, 0.40, 1.1) * exp(-(b - 1.0) / 0.020) * day * 1.2; }
    ring(d, aim(-48.0, 38.0) * 1.35, turn(1.15, -0.5, 0.15), 1.20, 0.050, 0.050, 6.0, col, T);
    vec3 o = vec3(0.0, 1.017, 0.0); vec2 t = ball(o, d, 1.0);
    if (t.x > 0.0 && t.x < T) {
      vec3 n = o + d * t.x, g = vec3(0.0); float h = 0.0, ray = 0.0, mare = smoothstep(0.44, 0.60, fbm(n * 7.0 + 2.0, 6)); craters(n + 0.004 * vec3(fbm(n * 40.0, 4), fbm(n * 40.0 + 5.0, 4), 0.0), h, g, ray); float s = 60.0;
      for (int i = 0; i < 5; i++) { float e = 0.05; vec3 q = n * s; float v = n3(q); g += (vec3(n3(q + vec3(e, 0, 0)), n3(q + vec3(0, e, 0)), n3(q + vec3(0, 0, e))) - v) / e * 0.24; s *= 2.7; }
      g -= n * dot(g, n); vec3 m = normalize(n - g * 0.62), L = normalize(vec3(uL.x, max(uL.y, 0.05) * 0.42, uL.z)); float l = max(dot(m, L), 0.0) * smoothstep(-0.05, 0.12, dot(n, L)), fine = fbm(n * 900.0, 4);
      vec3 alb = mix(vec3(0.40, 0.41, 0.43), vec3(0.20, 0.205, 0.225), mare) * (0.7 + 0.6 * fine) + ray * 0.10; col = alb * (uSunC * l * 1.15 + vec3(0.012, 0.020, 0.045)); col *= 0.55 + 0.45 * smoothstep(0.0, 0.05, t.x);
    }
    return col;
  }`;
const RING = /* glsl */`
  vec3 scene(vec3 d) {
    // inside a drum: axis along z, radius 1, we stand near its floor. It ends far ahead and behind; there is the open sky.
    vec3 o = vec3(0.0, -0.56, 0.0); const float END = 4.6; float a = dot(d.xy, d.xy), b = dot(o.xy, d.xy), h = b * b - a * (dot(o.xy, o.xy) - 1.0), t = (-b + sqrt(h)) / a; vec3 p = o + d * t, col; float T = 1e9;
    if (abs(p.z) > END) {
      col = deep(d, vec3(0.45, 0.65, 1.0), 1.0) + sunDisc(d, 0.012); vec3 P = aim(3.0, 3.4) * 9.0; const float PR = 0.80; vec2 s = ball(-P, d, PR); float bb = length(cross(P, d)); vec3 L = normalize(vec3(-0.5, 0.8, 0.25));
      if (d.z < 0.0) { if (s.x > 0.0) { vec3 n = (d * s.x - P) / PR; float cl = fbm(n * vec3(3.0, 5.0, 3.0) + fbm(n * 4.0, 4) * 2.0, 7); col = mix(vec3(0.02, 0.10, 0.34), vec3(0.85), smoothstep(0.45, 0.7, cl)) * smoothstep(-0.05, 0.5, dot(n, L)) * 1.5 + vec3(0.2, 0.5, 1.2) * pow(1.0 + dot(n, d), 3.0) * smoothstep(-0.2, 0.4, dot(n, L)); } else col += vec3(0.2, 0.5, 1.2) * exp(-(bb - PR) / 0.020) * smoothstep(-0.3, 0.5, dot(normalize(d * dot(P, d) - P), L)); }
    } else {
      T = t; float ang = atan(p.x, -p.y), z = p.z, px = t * TEX / max(-dot(vec3(p.xy, 0.0), -d) * 1.0, 0.10); px = t * TEX / max(abs(dot(vec3(p.xy, 0.0), d)), 0.10); float u = ang * 1.0;
      float seg = z / 0.62, sid = floor(seg), sf = fract(seg), g1 = smoothstep(0.30, 0.31, sf) * smoothstep(0.52, 0.51, sf), wat = smoothstep(0.535, 0.54, sf) * smoothstep(0.585, 0.58, sf);
      // plating
      vec2 pl = vec2(u / 0.105, z / 0.052), id = floor(pl), f = abs(fract(pl) - 0.5); float r = h2(id), fine = h2(floor(vec2(u, z) / vec2(0.021, 0.013))), seam = max(line((0.5 - f.x) * 0.105, 0.0016, px), line((0.5 - f.y) * 0.052, 0.0013, px));
      vec3 light = vec3(0.60, 0.80, 0.92) * 0.42 + uSunC * 0.30 * pow(max(dot(-vec3(p.xy, 0.0), uL), 0.0), 1.5); vec3 c = mix(vec3(0.030, 0.050, 0.066), vec3(0.075, 0.105, 0.125), r * 0.65 + fine * 0.35) * light * 1.55; c *= 1.0 - 0.6 * seam;
      // girders: along the drum and round it
      float beam = line(abs(fract(u / (PI / 6.0)) - 0.5) * PI / 6.0, 0.012, px), hoop = line((abs(fract(seg + 0.06) - 0.5) - 0.44) * 0.62, 0.010, px); c = mix(c, vec3(0.10, 0.10, 0.105) * light * 1.3, max(beam, hoop)); c += vec3(0.8, 0.50, 0.24) * 0.16 * max(line(abs(abs(fract(u / (PI / 6.0)) - 0.5) * PI / 6.0 - 0.013), 0.0016, px), line(abs(abs(fract(seg + 0.06) - 0.5) - 0.44) * 0.62 - 0.012, 0.0016, px));
      // parks under glass: trees, paths, strips of growing light on both sides
      vec3 q = vec3(p.xy * 30.0, z * 30.0); float tree = fbm(q * 1.3, 6), gap = smoothstep(0.03, 0.05, abs(fract(u / 0.262 + sid * 0.37) - 0.5)); vec3 green = mix(vec3(0.006, 0.030, 0.008), vec3(0.085, 0.19, 0.045), smoothstep(0.32, 0.68, tree)) * (0.40 + 1.0 * n3(q * 0.22)) * (0.6 + 0.9 * fbm(q * 9.0, 4)); green *= 0.75 + 0.5 * line((sf - 0.41) * 0.62, 0.030, 0.03);
      c = mix(c, mix(vec3(0.07, 0.08, 0.075), green * 1.15, gap), g1); vec3 sea = mix(vec3(0.004, 0.050, 0.060), vec3(0.02, 0.20, 0.20), fbm(q * vec3(1.0, 1.0, 3.0), 4)); c = mix(c, sea, wat);
      float strip = max(line((sf - 0.295) * 0.62, 0.0032, px), line((sf - 0.527) * 0.62, 0.0032, px)) * (0.45 + 0.55 * step(0.12, fract(u / 0.0655))); c += vec3(0.25, 0.95, 0.72) * strip * 1.25; c += vec3(0.05, 0.22, 0.16) * exp(-abs(sf - 0.41) * 9.0) * 0.32;
      // lamps and windows: thousands, warm
      float city = 1.0 - max(g1, wat); vec2 cell = vec2(0.0115, 0.0082), wi = floor(vec2(u, z) / cell), wf = abs(fract(vec2(u, z) / cell) - 0.5); float block = smoothstep(0.45, 0.72, n3(vec3(id * 0.55, 3.0))), on = step(0.90, h2(wi) + 0.30 * block), far = smoothstep(0.5, 1.6, px / cell.y);
      c += vec3(1.0, 0.62, 0.28) * city * mix(on * sat((0.20 - wf.x) * cell.x / px + 0.5) * sat((0.17 - wf.y) * cell.y / px + 0.5), 0.008 + 0.055 * block * block, far) * (0.4 + 2.2 * pow(h2(wi + 5.0), 3.0));
      vec2 li = floor(vec2(u, z) / 0.066); vec3 lr = h33(vec3(li, 4.0)); if (lr.z > 0.86) { float e = length(vec2(u, z) - (li + 0.25 + 0.5 * lr.xy) * 0.066), R = 0.0050; c += vec3(1.0, 0.72, 0.42) * (sat((R - e) / px + 0.5) * 2.2 + 0.05 * exp(-e / 0.010)); }
      vec3 haze = vec3(0.022, 0.060, 0.070); col = mix(haze, c, exp(-t * 0.16));
    }
    // two great wheels with spokes and a hub: light and lifts run along the axis
    for (int i = 0; i < 2; i++) { float z = i == 0 ? -4.4 : 2.6, s = (z - o.z) / d.z; if (s < 0.0 || s > T) continue; vec2 q = (o + d * s).xy; float r = length(q), px = s * TEX / max(abs(d.z), 0.1); if (r > 1.0) continue;
      float g = atan(q.y, q.x) / (PI / 3.0), sp = abs(fract(g) - 0.5) * PI / 3.0 * r, k = line(sp, 0.013 + 0.010 * smoothstep(0.55, 0.36, r) , px) * step(0.36, r), hub = line(r - 0.375, 0.030, px), rim = line(r - 0.985, 0.022, px), m = max(max(k, hub), rim); vec3 c = vec3(0.045, 0.055, 0.062) * (0.8 + 0.4 * h2(floor(vec2(r * 90.0, g * 40.0))));
      vec2 w = hub > 0.0 ? vec2(atan(q.y, q.x) * 0.375, r) : vec2(r, sp); vec2 cell = vec2(0.0125, 0.0085); float on = step(0.45, h2(floor(w / cell) + float(i) * 9.0)) * step(abs(fract(w.x / cell.x) - 0.5), 0.27) * step(abs(fract(w.y / cell.y) - 0.5), 0.24); c += vec3(1.0, 0.62, 0.27) * on * 1.3; c += vec3(0.9, 0.55, 0.22) * (line(abs(r - 0.375) - 0.028, 0.002, px) + line(sp - 0.012, 0.0016, px) * k) * 0.6; col = mix(col, mix(vec3(0.022, 0.060, 0.070), c, exp(-s * 0.13)), m); }
    return col;
  }`;
const SATURN = /* glsl */`
  float gaps(float r) { float x = (r - 1.25) / 1.15; if (x < 0.0 || x > 1.0) return 0.0; float v = 0.55 + 0.45 * n3(vec3(r * 34.0, 1.0, 2.0)); v *= 0.55 + 0.75 * n3(vec3(r * 130.0, 7.0, 2.0)); v *= 0.75 + 0.5 * n3(vec3(r * 420.0, 3.0, 9.0)); v *= smoothstep(0.0, 0.10, x) * smoothstep(1.0, 0.985, x); v *= 1.0 - 0.95 * smoothstep(0.012, 0.006, abs(x - 0.60)) * 1.0; v *= 1.0 - 0.9 * smoothstep(0.030, 0.022, abs(x - 0.615)); v *= 1.0 - 0.8 * smoothstep(0.007, 0.003, abs(x - 0.86)); return sat(v * 1.25); }
  vec3 scene(vec3 d) {
    // eye just above the plane of the rings and a little outside their edge: they sweep past below and rise to the planet
    vec3 P = aim(4.0, 11.0) * 3.30; mat3 F = turn(0.30, 0.10, 0.34); vec3 A = F * vec3(0, 1, 0); P -= A * (dot(P, A) + 0.075); vec3 L = normalize(uL - normalize(P) * 0.95 - 0.25 * F[0]); // the planet is lit from the side of the star, a little fuller than true
    vec3 col = deep(d, vec3(0.32, 0.42, 1.0), 0.55) + sunDisc(d, 0.012), o = -P; float T = 1e9;
    for (int i = 0; i < 3; i++) { vec3 M = (i == 0 ? aim(-27.0, 21.0) : i == 1 ? aim(-52.0, 33.0) : aim(52.0, 10.0)) * 10.0; float r = i == 0 ? 0.30 : i == 1 ? 0.13 : 0.17; vec2 t = ball(-M, d, r); if (t.x > 0.0) { vec3 n = (d * t.x - M) / r; col = (i == 1 ? vec3(0.55, 0.38, 0.22) : vec3(0.42, 0.42, 0.44)) * (0.5 + fbm(n * 5.0 + float(i) * 5.0, 7)) * max(dot(n, L), 0.0) * 1.3 + 0.002; } }
    vec2 t = ball(o, d, 1.0); float b = length(cross(o, d));
    if (t.x > 0.0) { T = t.x; vec3 n = o + d * T, q = n * F; vec3 c = bands(q, 1.0, vec3(0.36, 0.105, 0.045), vec3(0.88, 0.46, 0.19), vec3(1.0, 0.80, 0.54), vec3(0.26, 0.34, 0.50));
      { float sl = dot(L, A), k = -(dot(n, A)) / sl; if (k > 0.0) c *= 1.0 - 0.80 * gaps(length(n + L * k)); }
      float l = dot(n, L); c *= uSunC * smoothstep(-0.12, 0.95, l) * 1.0; c += vec3(0.95, 0.62, 0.34) * pow(1.0 + dot(n, d), 4.0) * smoothstep(-0.1, 0.5, l) * 0.40; col = c + vec3(0.003, 0.0025, 0.004); }
    else col += vec3(0.9, 0.58, 0.32) * exp(-(b - 1.0) / 0.010) * smoothstep(-0.2, 0.4, dot(normalize(o + d * dot(-o, d)), L)) * step(0.0, dot(-o, d)) * 0.30;
    // the rings
    float dn = dot(d, A), k = -dot(o, A) / dn; if (k > 0.0 && k < T) { vec3 p = o + d * k; float r = length(p), g = gaps(r), px = k * TEX / max(abs(dn), 0.02); if (g > 0.0) {
      float sh = 1.0; { float bb = dot(p, L), h = bb * bb - dot(p, p) + 1.0; if (h > 0.0 && bb < 0.0) sh = 1.0 - smoothstep(0.0, 0.03, h); }
      vec2 u = vec2(dot(p, F[0]), dot(p, F[2])); float near = smoothstep(0.9, 0.05, k), lump = 0.0, a = 0.0; vec3 stone = vec3(0.0);
      // boulders and ice close to the station
      for (int i = 0; i < 3; i++) { float s = i == 0 ? 34.0 : i == 1 ? 95.0 : 260.0; vec2 id = floor(u * s), f = fract(u * s) - 0.5; vec3 rr = h33(vec3(id, float(i))); if (rr.z < (i == 0 ? 0.05 : 0.045)) { vec2 v = f - (rr.xy - 0.5) * 0.5; float R = 0.05 + 2.4 * rr.z, e = length(v) / R + 0.5 * (n3(vec3(u * s * 5.0, float(i))) - 0.5), w = px * s / R, m = sat((1.0 - e) / max(w, 0.08) + 0.5) * smoothstep(3.0, 1.0, w * 0.6); vec2 ll = normalize(vec2(dot(L, F[0]), dot(L, F[2]))); stone = mix(stone, vec3(0.75, 0.68, 0.60) * (0.30 + 0.9 * sat(0.5 + dot(v / R, ll))), m); lump = max(lump, m); } }
      float grain = mix(1.0, 0.70 + 0.6 * fbm(vec3(u * 60.0, 1.0), 6), near); float hue = n3(vec3(r * 17.0, 4.0, 4.0)); vec3 c = mix(vec3(0.30, 0.145, 0.105), vec3(0.98, 0.72, 0.44), smoothstep(0.25, 0.62, hue)); c = mix(c, vec3(0.42, 0.46, 0.62), smoothstep(0.55, 0.80, n3(vec3(r * 11.0, 9.0, 4.0))) * 0.75); c *= uSunC * mix(0.62, 0.30, near) * grain * (0.55 + 0.75 * g); a = g * mix(0.96, 0.90, near); c = mix(c, stone * uSunC, lump); a = max(a, lump * smoothstep(0.0, 0.3, g)); col = mix(col, c * sh, a); } }
    ring(d, aim(-70.0, 46.0) * 1.35, turn(1.0, -0.85, 0.1), 1.15, 0.048, 0.050, 6.0, col, T);
    return col;
  }`;
const DYSON = /* glsl */`
  /** x = distance to the edge of a hexagon of width 1, yz = its cell */
  vec3 hex(vec2 p) { const vec2 s = vec2(1.0, 1.7320508); vec4 c = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5, h = vec4(p - c.xy * s, p - (c.zw + 0.5) * s); vec2 v = dot(h.xy, h.xy) < dot(h.zw, h.zw) ? h.xy : h.zw, id = dot(h.xy, h.xy) < dot(h.zw, h.zw) ? c.xy : c.zw + 0.5; v = abs(v); return vec3(0.5 - max(dot(v, s * 0.5), v.x), id); }
  vec3 scene(vec3 d) {
    mat3 B = basis(uL); vec3 e = d * B; float ang = acos(clamp(e.y, -1.0, 1.0)), g = atan(e.x, e.z), T = 1e9; const float S = 0.27; // the star fills 15 degrees to each side
    vec3 col = deep(d, vec3(0.20, 0.42, 1.0), 1.0) + vec3(0.0010, 0.0048, 0.0170); float r = ang / S, w = fbm(vec3(cos(g), sin(g), r * 0.30) * 3.0, 6), streak = pow(fbm(vec3(cos(g), sin(g), 2.0) * 9.0, 4), 2.0) * 2.4;
    if (r < 1.0) { float mu = sqrt(1.0 - r * r); vec3 n = vec3(e.xz / sin(S), mu), q = n + 0.10 * vec3(fbm(n * 5.0, 4), fbm(n * 5.0 + 7.0, 4), 0.0); float gran = fbm(q * 34.0, 6), cells = ridge(q * 16.0, 5), fil = ridge(q * 5.5 + 3.0, 7), hot = smoothstep(0.45, 0.80, fbm(q * 4.0 + 1.0, 5) + 0.18 * fil), spot = smoothstep(0.66, 0.76, fbm(q * 3.4 + 8.0, 5));
      col = mix(vec3(0.95, 0.155, 0.010), vec3(1.0, 0.43, 0.055), sat(gran * 1.1 + 0.55 * cells - 0.25)); col = mix(col, vec3(1.35, 0.76, 0.20), hot * 0.70); col *= (0.80 + 0.35 * mu) * (0.34 + 1.05 * cells + 0.60 * fil) * 0.86; col *= 1.0 - 0.80 * spot; col += vec3(1.7, 0.80, 0.22) * pow(1.0 - mu, 3.0) * 1.7; }
    else { float x = r - 1.0; col += vec3(1.0, 0.36, 0.06) * (0.50 * exp(-x / 0.045) + (0.15 + 1.3 * pow(w, 1.8)) * exp(-x / 0.24) * 0.42) + vec3(1.0, 0.44, 0.12) * (0.050 * exp(-x / 0.85) * (0.25 + 1.3 * streak)); float loop1 = ridge(vec3(cos(g) * 7.0, sin(g) * 7.0, r * 6.0), 5); col += vec3(1.0, 0.26, 0.03) * loop1 * exp(-x / 0.040) * 0.9; }
    // chains of collectors in orbit: single files of hexagonal links, glinting; the wide ones pass behind us
    for (int i = 0; i < 11; i++) { float fi = float(i), a0 = fi * 2.399 + 0.6; vec3 X = B[0] * cos(a0) + B[2] * sin(a0), N = normalize(X + uL * (0.34 * sin(fi * 5.1 + 1.0))); mat3 F = basis(N); float R = i < 7 ? 1.32 + 0.16 * fi : 0.70 + 0.075 * (fi - 7.0), w = i < 7 ? 0.0135 : 0.0085; vec3 o = -uL * F, q = d * F; float a = dot(q.xz, q.xz), b = dot(o.xz, q.xz), h = b * b - a * (dot(o.xz, o.xz) - R * R); if (h < 0.0) continue; h = sqrt(h);
      for (int s = 0; s < 2; s++) { float t = (-b + (s == 0 ? h : -h)) / a; vec3 p = o + q * t; if (t < 0.05 || abs(p.y) > w * 4.0 || r < 1.0 && t > 1.0) continue; float th = atan(p.x, p.z) * R, wave = w * (1.5 * sin(th * 3.1 + fi) + 0.6 * sin(th * 8.3 + fi * 2.0)), y = p.y - wave, px = t * TEX / max(0.35, abs(dot(normalize(p.xz), q.xz))); float cell = w, k = th / cell; vec3 hx = hex(vec2(y, th) / cell); float mine = step(abs(hx.y - 0.5) , 0.6), rr = h2(vec2(hx.z, fi)), alive = step(0.13, rr) * mine;
        float in1 = sat((hx.x - 0.05) * cell / px + 0.5), rim = sat((0.15 - hx.x) * cell / px + 0.5) * in1, far = smoothstep(0.25, 0.9, px / cell), glint = pow(h2(vec2(floor(k * 1.3), fi + 3.0)), 9.0); vec3 c = vec3(0.012, 0.014, 0.022) + vec3(1.0, 0.44, 0.12) * rim * (0.30 + 1.5 * rr * rr) + vec3(1.0, 0.60, 0.26) * glint * 2.6 * mix(rim, 0.55, far) + vec3(1.0, 0.44, 0.12) * 0.16 * far; col = mix(col, c, alive * mix(in1, 0.8, far)); } }
    // the shell under construction: hexagonal plates before the star, black against it, edges burning. Whole below, then gaps, then bare frames
    float R = 0.60; vec2 t = ball(-uL, d, R); if (t.x > 0.0) { vec3 p = (d * t.x - uL) * B / R, down = normalize(vec3(-0.30, -1.0, 0.0)); float th = acos(clamp(-p.y, -1.0, 1.0)); const float W = 0.098; vec2 q = p.xz / max(length(p.xz), 1e-4) * th, u = q / W, dn = normalize(vec2(dot(down, B[0]), dot(down, B[2])) + 1e-3); vec3 hx = hex(u); vec2 mid = hx.yz * vec2(1.0, 1.7320508) * W; float along = dot(mid, dn), across = dot(mid, vec2(dn.y, -dn.x)), rr = h2(hx.yz + 2.0), wild = n3(vec3(hx.yz * 0.30 + 5.0, 2.0)) - 0.5;
      float dens = smoothstep(-0.10, 0.20, along + wild * 0.42 - 0.12 * abs(across)) * smoothstep(1.32, 0.75, length(mid) + wild * 0.5), plate = step(rr, dens * 1.15 - 0.06), frame1 = (1.0 - plate) * step(rr, dens * 1.5 + 0.02) * step(0.02, dens);
      float px = t.x * TEX / R / W / max(0.16, abs(dot(d, normalize(d * t.x - uL)))), behind = exp(-max(r - 1.0, 0.0) * 1.25), e1 = sat((hx.x - 0.030) / px + 0.5), rim = sat((0.052 - hx.x) / px + 0.5) * e1, glow = exp(-max(hx.x - 0.05, 0.0) * 26.0), sub = line(hex(u * 5.0).x, 0.030, px * 5.0), tilt = 0.5 + rr; 
      vec3 body = vec3(0.0085, 0.0100, 0.0160) * (0.7 + 0.8 * rr) + vec3(0.020, 0.024, 0.040) * sub * tilt + vec3(1.0, 0.36, 0.07) * glow * 0.16 * (0.15 + behind), burn = vec3(1.25, 0.56, 0.16) * (0.22 + 1.6 * behind) * (0.45 + 0.9 * h2(hx.yz + floor(atan(u.x - mid.x / W, u.y - mid.y / W) * 0.955) + 7.0)); vec2 lc = u * 26.0; body += vec3(1.0, 0.62, 0.30) * step(0.994, h2(floor(lc))) * step(length(fract(lc) - 0.5), 0.26) * step(0.10, hx.x) * 0.6;
      col = mix(col, mix(body, burn, rim), plate * e1); col = mix(col, burn, frame1 * rim * 0.9); }
    return col;
  }`;
const NEBULA = /* glsl */`
  float gas(vec3 p) { vec3 w = vec3(n3(p * 0.9), n3(p * 0.9 + 9.0), n3(p * 0.9 + 17.0)); return fbm(p * 1.15 + w * 1.9, 5) + 0.008; }
  vec3 scene(vec3 d) {
    vec3 col = deep(d, vec3(0.62, 0.42, 0.95), 1.3) * 0.9, sum = vec3(0.0); float T = 1.0, jit = h3(d * 4000.0); vec3 hero = aim(-6.0, 14.0), H = hero * 2.1;
    // light and dust gathered along the ray
    if ((SUB & 1) == 1) { sum = kept.rgb; T = kept.a; } else for (int i = 0; i < 26; i++) { float t = 0.55 + (float(i) + jit) * 0.115; vec3 p = d * t; float g = gas(p * 1.55 + 3.0), near = length(p - H), body = 0.16 + 0.24 * exp(-near * near * 0.55) + 0.06 * dot(d, hero); if (g + body < 0.396) continue; if (T < 0.02) break; float gb = g + body - 0.17 + 0.30 * (ridge(p * 3.4 + g * 2.0, 5) - 0.42), void1 = 0.34 * smoothstep(0.62, 0.30, n3(p * 0.95 + 31.0) + 0.42 * exp(-near * near * 0.5)), den = smoothstep(0.52, 0.74, gb - void1), edge = smoothstep(0.40, 0.55, gb - void1) * (1.0 - 0.92 * den); float hue = n3(p * 1.1 + 21.0), lamp = 0.35 + 2.6 * exp(-near * near * 1.6);
      vec3 e = mix(vec3(0.24, 0.060, 0.55), vec3(0.95, 0.10, 0.11), smoothstep(0.36, 0.60, hue + 0.14 * exp(-near) + 0.10 * d.x)); e = mix(e, vec3(1.0, 0.52, 0.16), smoothstep(0.55, 0.90, lamp * 0.32 + (hue - 0.4) * 0.5)); e = mix(e, vec3(0.10, 0.22, 0.62), smoothstep(0.54, 0.72, 1.0 - hue) * 0.85); sum += T * e * (edge * 0.190 + den * 0.020) * lamp; T *= exp(-den * 0.55 - edge * 0.05); }
    kept = vec4(sum, T);
    float th = ridge(d * 5.0 + 2.0 * fbm(d * 3.0, 4), 7); { float lu = dot(sum, vec3(0.35, 0.45, 0.2)); sum *= 1.35 * lu / (lu + 0.075); } col = col * T + sum * (0.40 + 1.0 * th) * 0.80; col += sunDisc(d, 0.010) * (0.25 + 0.75 * T);
    // young stars inside
    for (int i = 0; i < 7; i++) { vec3 s = normalize(hero + (h33(vec3(float(i) * 3.1, 2.0, 7.0)) - 0.5) * 0.85); float a = length(s - d), k = i == 0 ? 1.6 : 0.5; col += mix(vec3(0.65, 0.78, 1.0), vec3(1.0, 0.8, 0.6), h1(float(i))) * k * (7.0 * exp(-a * a / (TEX * TEX * 4.0)) + 0.10 * exp(-a / 0.018) + 0.025 * exp(-a / 0.07)); }
    float TT = 1e9; ring(d, aim(58.0, 34.0) * 1.35, turn(1.05, 0.7, -0.1), 1.18, 0.050, 0.050, 6.0, col, TT); return col;
  }`;
const AURORA = /* glsl */`
  vec3 scene(vec3 d) {
    const float R = 0.925; vec3 o = -aim(10.0, -59.0); vec2 t = ball(o, d, R); float T = 1e9; float sa = acos(clamp(dot(d, uL), -1.0, 1.0)); vec3 col = deep(d, vec3(0.42, 0.72, 0.95), 1.0) + uSunC * (5.0 * smoothstep(0.0062, 0.0042, sa) + 0.13 * exp(-sa / 0.012) + 0.022 * exp(-sa / 0.09)), L = normalize(uL - 0.75 * normalize(o)); // evening down there, or the curtains would drown
    { vec3 M = aim(26.0, 25.0) * 10.0; vec2 s = ball(-M, d, 0.36); if (s.x > 0.0) { vec3 n = (d * s.x - M) / 0.36; col = vec3(0.50, 0.55, 0.58) * (0.45 + fbm(n * 4.0, 7)) * smoothstep(-0.02, 0.9, dot(n, normalize(uL + vec3(0.4, 0.0, 0.5)))) * 1.2 + 0.002; } }
    float b = length(cross(o, d)), tc = -dot(o, d), far = 9.0; vec3 at = normalize(o + d * max(tc, 0.0)); float day = 0.25 + 0.75 * smoothstep(-0.25, 0.35, dot(at, L));
    if ((SUB & 1) == 0) keptLand = vec4(0.0);
    if (t.x > 0.0 && keptLand.a > 0.0) { far = t.x; col = keptLand.rgb; }
    else if (t.x > 0.0) { far = t.x; vec3 n = (o + d * t.x) / R; float ndv = -dot(n, d), l = smoothstep(-0.25, 0.55, dot(n, L)); vec3 w = n * 5.5 + 2.0; float land = fbm(w + 0.5 * fbm(w * 2.0, 5), 10), h = smoothstep(0.495, 0.510, land), rough = ridge(n * 30.0, 7), cl = smoothstep(0.50, 0.75, 0.5 * fbm(n * vec3(8.0, 12.0, 8.0) + 2.4 * fbm(n * 5.0, 5), 6) + 0.55 * fbm(n * vec3(40.0, 60.0, 40.0) + 5.0 * fbm(n * 9.0, 5), 8));
      vec3 c = mix(mix(vec3(0.002, 0.032, 0.045), vec3(0.010, 0.130, 0.130), smoothstep(0.40, 0.50, land)), mix(vec3(0.030, 0.090, 0.080), vec3(0.62, 0.80, 0.78), smoothstep(0.18, 0.60, rough)), h); c *= mix(0.9, 0.35 + 1.3 * ridge(n * 85.0, 7), h); c = mix(c, vec3(0.55, 0.78, 0.76), cl * 0.75); c *= (0.10 + 0.80 * l) * uSunC; float air = pow(1.0 - ndv, 2.4); c = mix(c, vec3(0.03, 0.30, 0.33) * day, sat(air + 0.06)); c += vec3(0.15, 0.85, 0.80) * pow(1.0 - ndv, 9.0) * day * 1.1; col = c; keptLand = vec4(c, 1.0); }
    else if (tc > 0.0) { float h = b - R; col *= 1.0 - 0.7 * exp(-h / 0.006); col += (vec3(0.14, 0.85, 0.85) * exp(-h / 0.0048) * 1.25 + vec3(0.03, 0.24, 0.34) * exp(-h / 0.020) * 0.40) * day; }
    // curtains: thin winding sheets that stand on a shell above the air
    float R0 = R + 0.008, R1 = R + 0.085; vec2 s0 = ball(o, d, R1); if ((SUB & 1) == 0) kept = vec4(0.0); if ((SUB & 1) == 1) col += kept.rgb; else if (s0.y > 0.0) { float a = max(s0.x, 0.0), z = min(s0.y, far), n = 64.0, dt = (z - a) / n, j = h3(d * 5000.0); vec3 g = vec3(0.0); if (dt > 0.0) for (float i = 0.0; i < n; i++) { vec3 p = o + d * (a + (i + j) * dt); float r = length(p), h = (r - R0) / (R1 - R0); if (h < -0.05) continue; vec3 q = p / r; float some = smoothstep(0.35, 0.60, n3(q * 2.6 + 5.0) + 0.12); if (some == 0.0) continue; float w = n3(q * 5.0) + 0.5 * n3(q * 11.0 + 3.0), f = abs(n3(q * 4.2 + w * 0.9 + 11.0) - 0.5); if (f > 0.10) continue; float sheet = smoothstep(0.030, 0.0, f) + 0.35 * smoothstep(0.10, 0.0, f), rays = 0.35 + 1.3 * pow(n3(q * 120.0), 2.0) + 0.5 * n3(q * 34.0), e = smoothstep(-0.05, 0.05, h) * exp(-max(h, 0.0) * (2.6 + 2.0 * n3(q * 60.0))); e *= some; g += sheet * rays * e * mix(vec3(0.05, 1.0, 0.36), vec3(0.42, 0.18, 0.85), smoothstep(0.25, 0.95, h)); } kept.rgb = g * dt * (t.x > 0.0 ? 7.0 : 13.0); col += kept.rgb; }
    ring(d, aim(-46.0, 40.0) * 1.30, turn(1.05, -0.6, 0.1), 1.16, 0.050, 0.050, 6.0, col, T);
    return col;
  }`;
const GALAXY = /* glsl */`
  vec3 scene(vec3 d) {
    vec3 col = deep(d, vec3(0.52, 0.45, 1.0), 1.25) + sunDisc(d, 0.009) * 0.8; vec3 sum = vec3(0.0); float ext = 1.0; spiral(d, aim(4.0, 16.0), turn(0.90, -0.30, -0.34), 0.76, 3.0, 0.0, vec3(0.20, 0.36, 1.15), sum, ext);
    col = col * mix(1.0, ext, 0.7) + sum; vec3 sp = starLayer(d, 330.0, sat(dot(sum, vec3(0.8))), 0.9, 21.0); col += sp;
    // a violet crescent moon
    { vec3 M = aim(-30.0, 23.0) * 10.0; vec2 t = ball(-M, d, 0.46); if (t.x > 0.0) { vec3 n = (d * t.x - M) / 0.46; col = vec3(0.34, 0.32, 0.55) * (0.4 + fbm(n * 4.0, 7)) * smoothstep(0.0, 0.8, dot(n, normalize(vec3(0.75, 0.25, -0.25)))) * 1.6 + vec3(0.002, 0.002, 0.005); } }
    float T = 1e9; ring(d, aim(62.0, 32.0) * 1.35, turn(1.05, 0.8, 0.0), 1.18, 0.050, 0.050, 6.0, col, T); return col;
  }`;
const HOLE = /* glsl */`
  vec3 far(vec3 d) { float w = fbm(d * 2.6 + 2.0, 5), v = ridge(d * 3.0 + 2.2 * w, 7); return deep(d, vec3(0.45, 0.58, 1.0), 1.0) + vec3(0.045, 0.085, 0.26) * pow(v, 1.5) * smoothstep(0.42, 0.70, w) * 0.9; }
  vec3 scene(vec3 d) {
    // light bends: rays are followed step by step past a hole of radius 1 (Schwarzschild), 15 away
    vec3 C = aim(8.0, 11.0) * 14.5, p = -C, v = d, h = cross(p, v), sum = vec3(0.0); float hh = dot(h, h), T = 1.0, hot = dot(d, C) / 14.5; bool fell = false; mat3 F = turn(0.125, 0.0, 0.10);
    if (hot > 0.45) { for (int i = 0; i < 260; i++) { float r = length(p); if (r < 1.0) { fell = true; break; } if (r > 26.0 && dot(p, v) > 0.0) break; float dt = clamp(r * 0.075, 0.03, 0.6); vec3 a = p, k1 = -1.5 * hh * p / pow(r, 5.0), pm = p + v * dt * 0.5, vm = v + k1 * dt * 0.5, k2 = -1.5 * hh * pm / pow(length(pm), 5.0); p += vm * dt; v += k2 * dt; 
        float ya = dot(a, F[1]), yb = dot(p, F[1]); if (ya * yb < 0.0) { vec3 q = mix(a, p, ya / (ya - yb)); float R = length(q); if (R > 2.5 && R < 10.5) { vec2 u = vec2(dot(q, F[0]), dot(q, F[2])); float g = atan(u.y, u.x), sw = g + 5.5 / sqrt(R) * 2.0, x = (R - 2.5) / 8.0; vec2 s = vec2(cos(sw), sin(sw)); float st = fbm(vec3(s * 2.2, R * 5.5), 6), fine = fbm(vec3(s * 5.0, R * 22.0), 5), den = smoothstep(0.0, 0.05, x) * pow(1.0 - x, 1.6) * smoothstep(0.22, 0.74, st * 0.65 + fine * 0.45);
            vec3 orbit = normalize(cross(F[1], q)); float beam = pow(1.0 / (1.0 - 0.52 / sqrt(R * 0.4) * dot(orbit, -normalize(v))), 2.6), heat = pow(2.7 / R, 1.15); vec3 c = mix(vec3(1.0, 0.30, 0.075), vec3(1.0, 0.86, 0.70), sat(heat * 1.05 * sqrt(beam))); sum += T * c * den * beam * heat * 2.3; T *= 1.0 - sat(den * 1.15) * 0.82; } } } }
    vec3 col = sum + (fell ? vec3(0.0) : far(normalize(v)) * T); col += vec3(1.0, 0.58, 0.28) * 0.030 * exp(-(1.0 - sat(hot)) * 22.0) * (fell ? 0.0 : 1.0); if (!fell) col += sunDisc(d, 0.009) * 0.7;
    float TT = 1e9; ring(d, aim(-52.0, 34.0) * 1.35, turn(1.05, -0.75, 0.05), 1.18, 0.050, 0.050, 6.0, col, TT); return col;
  }`;
const COMET = /* glsl */`
  vec3 scene(vec3 d) {
    float T = 1e9; vec3 col = deep(d, vec3(0.42, 0.62, 1.0), 1.1) + sunDisc(d, 0.012), H = aim(-17.0, 9.0), side = normalize(cross(uL, H)), V = normalize(vec3(0.93, 0.30, 0.20) - 0.25 * uL), V2 = normalize(vec3(0.97, 0.16, 0.12) - 0.12 * uL); // both tails stream away from the star
    // the dust tail: a wide warm fan of fine threads, bent; the gas tail: straight, blue, knotted
    { vec3 q = toLine(d, H, V); float s = q.x, w = 0.010 + 0.20 * pow(max(s, 0.0), 0.86), y = dot(d * q.z - (H + V * s), normalize(cross(V, normalize(H + V * max(s, 0.0))))) + 0.10 * s * s; if (s > -0.02 && q.z > 0.0) { float u = y / w, thr = fbm(vec3(u * 9.0, s * 0.7, 1.0), 6), fine = fbm(vec3(u * 40.0, s * 1.6, 4.0), 5), sy = smoothstep(0.0, 0.02, s + 0.02), I = exp(-u * u * 2.2) * sy * exp(-max(s, 0.0) * 1.15) / (0.35 + 6.0 * w); col += vec3(1.0, 0.80, 0.58) * I * (0.25 + 1.1 * thr * thr + 0.7 * fine * fine) * 0.95; } }
    { vec3 q = toLine(d, H, V2); float s = q.x, w = 0.006 + 0.045 * max(s, 0.0), y = dot(d * q.z - (H + V2 * s), normalize(cross(V2, normalize(H + V2 * max(s, 0.0))))); if (s > -0.02 && q.z > 0.0) { float kn = fbm(vec3(s * 5.0, 2.0, 1.0), 5) - 0.5, u = (y + 0.02 * kn * s * 3.0) / w, thr = fbm(vec3(u * 5.0 + kn * 3.0, s * 3.0, 9.0), 6); col += vec3(0.16, 0.48, 1.25) * exp(-u * u * 1.6) * smoothstep(-0.01, 0.02, s) * exp(-s * 0.70) * (0.25 + 2.2 * thr * thr) * 0.75; } }
    float a = length(d - H), an = atan(dot(d - H, cross(H, vec3(0, 1, 0))), d.y - H.y); col += vec3(0.50, 0.92, 0.85) * (0.85 * exp(-a / 0.020) + 0.16 * exp(-a / 0.070)) * (0.75 + 0.5 * fbm(vec3(cos(an) * 2.0, sin(an) * 2.0, a * 14.0), 5));
    if (rock(d, H * 4.0, 0.085, 3.0, normalize(uL - H * 0.4), col, T)) col = col * 1.6 + vec3(0.05, 0.10, 0.10);
    for (int i = 0; i < 14; i++) { vec3 h = h33(vec3(float(i), 4.0, 2.0)); rock(d, (H + V * (0.10 + 1.3 * h.x) + (h - 0.5) * vec3(0.10, 0.16, 0.2) * (0.4 + h.x)) * 4.0, 0.006 + 0.016 * h.y * h.z, float(i), normalize(uL - H * 0.4), col, T); }
    // a cold blue planet, far off
    { vec3 P = aim(36.0, -13.0) * 5.0, L = fuller(P, 0.35); vec2 t = ball(-P, d, 0.62); if (t.x > 0.0) { vec3 n = (d * t.x - P) / 0.62; col = bands((n * turn(0.3, 0.0, 0.5)), 0.7, vec3(0.05, 0.16, 0.34), vec3(0.10, 0.30, 0.50), vec3(0.42, 0.66, 0.80), vec3(0.2, 0.4, 0.6)) * smoothstep(-0.05, 0.9, dot(n, L)) * 0.9 + vec3(0.10, 0.30, 0.75) * pow(1.0 + dot(n, d), 3.0) * smoothstep(-0.2, 0.5, dot(n, L)); } }
    ring(d, aim(58.0, 38.0) * 1.35, turn(1.05, 0.7, -0.1), 1.18, 0.050, 0.050, 6.0, col, T); return col;
  }`;
const SHIPYARD = /* glsl */`
  float box(vec3 p, vec3 h) { vec3 q = abs(p) - h; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }
  float idOf; float mat;
  /** berths one above the other (y) and one behind the other (x); the ships lie along z, each held by a few open gantries */
  float map(vec3 p) {
    vec2 id = vec2(clamp(floor(p.x / 0.95 + 0.5), -1.0, 0.0), clamp(floor(p.y / 0.62 + 0.5), -1.0, 1.0)); float seed = h2(id * 1.7 + 3.0), kind = h2(id + 11.0); idOf = seed; vec3 q = p - vec3(id.x * 0.95, id.y * 0.62, (seed - 0.5) * 0.7), a = abs(q);
    float rz = q.z - 0.62 * clamp(floor(q.z / 0.62 + 0.5), -1.0, 1.0), oct = max(max(a.x, a.y), (a.x + a.y) * 0.74), rib = max(max(oct - 0.262, 0.236 - oct), abs(rz) - 0.017), arm = box(vec3(a.x - 0.19, q.y, rz), vec3(0.055, 0.010, 0.010)), rail = min(box(vec3(q.x, a.y - 0.250, q.z), vec3(0.020, 0.012, 0.98)), box(vec3(q.x, q.y + 0.31, rz), vec3(0.012, 0.055, 0.012))), fr = min(min(rib, arm), rail);
    float len = 0.72 + 0.38 * seed, u = clamp((q.z + len) / (2.0 * len), 0.0, 1.0), wide = kind < 0.5 ? 0.024 + 0.085 * smoothstep(0.0, 0.50, u) : 0.050 + 0.050 * smoothstep(0.02, 0.16, u) * (1.0 - 0.45 * smoothstep(0.42, 0.50, u) * smoothstep(0.80, 0.72, u)); vec3 e = vec3(q.xy, q.z);
    float hull1 = max(box(e, vec3(wide, wide * 0.66, len)), (abs(e.x) + abs(e.y) * 1.35 - wide * 1.42) * 0.6), eng = length(vec2(length(vec2(a.x - 0.058, a.y - 0.030)) - 0.0, 0.0)) - 0.034; eng = max(eng, abs(q.z - len * 0.99) - 0.085); float top = box(q - vec3(0.0, wide * 0.66 + 0.012, len * 0.42), vec3(0.030, 0.030, 0.15 * len)), wing = box(q - vec3(0.0, 0.0, len * 0.50), vec3(0.150, 0.007, 0.10 + 0.10 * a.x)), sh = min(min(hull1, eng), top); if (kind < 0.5) sh = min(sh, wing); if (kind > 0.88) sh = 1.0;
    float spine = box(p - vec3(-0.45, -0.31, 0.0), vec3(1.60, 0.022, 0.050)), sp2 = box(p - vec3(-0.45, 0.31, 0.0), vec3(1.60, 0.022, 0.050)), tower = box(p - vec3(-0.48, 0.0, 0.0), vec3(0.070, 1.35, 0.110)), disc = max(length(p.xz - vec2(-0.48, 0.0)) - 0.34, abs(abs(p.y) - 1.18) - 0.035); spine = min(min(spine, sp2), min(tower, disc)); mat = sh < min(fr, spine) ? 1.0 : fr < spine ? 2.0 : 3.0; return min(sh, min(fr, spine));
  }
  vec3 scene(vec3 d) {
    float T = 1e9; vec3 col = deep(d, vec3(0.42, 0.56, 1.0), 1.0) + sunDisc(d, 0.012);
    // a sand-coloured planet behind the yard
    { vec3 P = aim(38.0, -12.0) * 1.75, L = fuller(P, 0.95); vec2 t = ball(-P, d, 1.0); float b = length(cross(P, d)); vec3 at = normalize(d * dot(P, d) - P); if (t.x > 0.0) { vec3 n = d * t.x - P; float v = -dot(n, d), l = dot(n, L), f = fbm(n * 5.0 + 2.0 * fbm(n * 3.0, 5), 10), cl = smoothstep(0.52, 0.76, 0.5 * fbm(n * vec3(6.0, 14.0, 6.0) + 2.0, 6) + 0.5 * fbm(n * vec3(24.0, 50.0, 24.0), 7)); vec3 c = mix(vec3(0.20, 0.090, 0.045), vec3(0.56, 0.36, 0.20), smoothstep(0.35, 0.65, f)); c *= 0.6 + 0.9 * ridge(n * 14.0, 7); c = mix(c, vec3(0.80, 0.72, 0.64), cl * 0.8) * smoothstep(-0.06, 0.8, l) * 0.95; c += vec3(0.85, 0.52, 0.30) * pow(1.0 - v, 3.5) * smoothstep(-0.2, 0.5, l) * 0.8; col = c; } else if (dot(P, d) > 0.0) col += vec3(0.80, 0.48, 0.28) * exp(-(b - 1.0) / 0.012) * smoothstep(-0.2, 0.5, dot(at, L)) * 0.8; }
    mat3 F = turn(0.26, 1.22, 0.0); vec3 C = aim(-9.0, 7.0) * 2.95, o = -C * F, e = d * F; vec2 b = ball(o, e, 2.4);
    if (b.y > 0.0) { float t = max(b.x, 0.0); bool hit = false; for (int i = 0; i < 130; i++) { float h = map(o + e * t); if (h < 0.0006 * t) { hit = true; break; } t += h * 0.80; if (t > b.y) break; }
      if (hit) { T = t; vec3 p = o + e * t; map(p); float m = mat, seed = idOf; vec2 k = vec2(0.0012, 0.0); vec3 n = normalize(vec3(map(p + k.xyy) - map(p - k.xyy), map(p + k.yxy) - map(p - k.yxy), map(p + k.yyx) - map(p - k.yyx))), w = F * n; vec3 an = abs(n); vec2 q = an.x > an.y && an.x > an.z ? p.zy : an.y > an.z ? p.zx : p.xy; float px = t * TEX / max(-dot(n, e), 0.15), sh = 1.0, st = 0.02; vec3 l = uL * F; for (int i = 0; i < 24; i++) { float h = map(p + n * 0.004 + l * st); if (h < 0.001) { sh = 0.0; break; } st += max(h, 0.01); if (st > 1.5) break; }
        float zoom = m < 1.5 ? 0.50 : m < 2.5 ? 0.09 : 0.38; vec3 wl = normalize(w + 0.0001); col = hull(q * zoom, wl, px * zoom, seed * 9.0 + m); vec3 dark = hull(q * zoom, -uL, px * zoom, seed * 9.0 + m) + col * 0.10; col = mix(dark, col, sh); if (m < 1.5) col *= seed > 0.62 ? vec3(2.5, 1.35, 0.62) : seed > 0.35 ? vec3(2.5, 2.45, 2.4) : vec3(1.2, 1.7, 2.3); if (m > 1.5 && m < 2.5) col *= vec3(0.95, 0.72, 0.45);
        // floodlights on the ribs shine on the ships; welding here and there
        float rz = 0.5 - abs(fract((p.z - (seed - 0.5) * 0.7) / 0.62) - 0.5), pool = exp(-pow(rz / 0.14, 2.0)); col += m < 1.5 ? vec3(0.95, 0.74, 0.50) * 0.20 * pool * (0.4 + 0.6 * abs(n.y)) : m < 2.5 ? vec3(1.0, 0.70, 0.38) * step(0.93, h2(floor(q * 34.0))) * smoothstep(0.20, 0.10, length(fract(q * 34.0) - 0.5)) * 2.2 : vec3(0.0); if (m < 1.5) { vec3 c = floor(p * 14.0), r = h33(c + 2.0); float z = length(fract(p * 14.0) - 0.3 - 0.4 * r); if (r.x > 0.988) col += vec3(0.6, 0.85, 1.4) * (0.03 / (z * z + 0.012)) * 0.7; } } }
    return col;
  }`;
const PULSAR = /* glsl */`
  vec3 scene(vec3 d) {
    // a dead star that spins, in the glowing wreck it left: rippled rings round its waist, jets along its axis. The sweeping beams are live
    vec3 P = aim(3.0, 13.0), A = normalize(vec3(0.38, 0.88, 0.30)), col = deep(d, vec3(0.42, 0.52, 1.0), 1.15), sum = vec3(0.0); float jit = h3(d * 5000.0), Tr = 1.0;
    for (int i = 0; i < 24; i++) { float t = 0.45 + (float(i) + jit) * 0.047; vec3 p = d * t - P; float r = length(p); if (r > 0.95) continue; float f = ridge(p * 4.2 + 1.1 * vec3(n3(p * 5.0), n3(p * 5.0 + 3.0), n3(p * 5.0 + 6.0)), 7), sh = exp(-pow((r - 0.47 - 0.12 * n3(p * 4.0)) / 0.10, 2.0)); vec3 c = mix(vec3(0.95, 0.24, 0.14), vec3(0.16, 0.50, 0.62), smoothstep(0.35, 0.62, n3(p * 4.5 + 7.0))); sum += Tr * (c * sh * (pow(f, 6.0) * 0.80 + 0.003) + vec3(0.08, 0.14, 0.50) * exp(-r * r / 0.060) * (0.25 + f) * 0.042); Tr *= 1.0 - 0.03 * sh * f; }
    col = col * Tr + sum; mat3 F = basis(A); vec3 o = -P * F, e = d * F; float t = -o.y / e.y; if (t > 0.0) { vec2 q = (o + e * t).xz; float r = length(q), g = atan(q.y, q.x), rip = 0.0; for (int i = 0; i < 5; i++) { float R = 0.055 + 0.043 * float(i) * (1.0 + 0.12 * float(i)); rip += exp(-pow((r - R + 0.004 * n3(vec3(q * 40.0, float(i)))) / (0.0035 + 0.0012 * float(i)), 2.0)) * (0.45 + 0.8 * n3(vec3(cos(g) * 2.0, sin(g) * 2.0, float(i) * 3.0))) / (1.0 + 0.5 * float(i)); } vec3 orb = normalize(F * vec3(-q.y, 0.0, q.x)); float beam = 1.0 + 0.6 * dot(orb, -d); col += vec3(0.42, 0.66, 1.5) * rip * beam * 1.25 + vec3(0.12, 0.22, 0.65) * exp(-r / 0.09) * 0.45; }
    for (int i = 0; i < 2; i++) { vec3 V = i == 0 ? A : -A, q = toLine(d, P, V); if (q.x > 0.0) { float w = 0.004 + 0.05 * q.x, k = fbm(vec3(q.x * 16.0, 3.0, float(i)), 5); col += vec3(0.50, 0.60, 1.35) * exp(-pow(q.y / w, 2.0)) * exp(-q.x * 5.0) * (0.3 + 1.6 * k * k) * 1.3; } }
    float a = length(d - P); col += vec3(0.75, 0.86, 1.25) * (18.0 * exp(-a * a / 0.000012) + 1.1 * exp(-a / 0.008) + 0.16 * exp(-a / 0.045)); col += sunDisc(d, 0.008) * 0.5;
    float T = 1e9; ring(d, aim(-52.0, 40.0) * 1.35, turn(1.05, -0.7, 0.1), 1.18, 0.050, 0.050, 6.0, col, T); return col;
  }`;
const ICE = /* glsl */`
  vec3 scene(vec3 d) {
    float T = 1e9; vec3 col = deep(d, vec3(0.50, 0.70, 1.0), 0.9) + sunDisc(d, 0.012);
    // the gas giant behind, with a thin ring seen from the side
    vec3 P = aim(20.0, 22.0) * 1.75, L = fuller(P, 0.75); mat3 F = turn(0.12, 0.2, 0.42); vec2 t = ball(-P, d, 1.0); float b = length(cross(P, d));
    if (t.x > 0.0) { T = t.x; vec3 n = d * t.x - P; float l = dot(n, L); col = bands(n * F, 0.9, vec3(0.10, 0.20, 0.30), vec3(0.34, 0.47, 0.54), vec3(0.76, 0.78, 0.74), vec3(0.10, 0.24, 0.42)) * smoothstep(-0.08, 0.95, l) * uSunC * 0.85 + vec3(0.25, 0.60, 0.95) * pow(1.0 + dot(n, d), 3.6) * smoothstep(-0.15, 0.5, l) * 0.7; { float k = -dot(n, F[1]) / dot(L, F[1]); vec3 s = n + L * k; float r = length(s); if (k > 0.0 && r > 1.32 && r < 1.75) col *= 0.45; } }
    else if (dot(P, d) > 0.0) col += vec3(0.25, 0.58, 0.95) * exp(-(b - 1.0) / 0.011) * smoothstep(-0.2, 0.5, dot(normalize(d * dot(P, d) - P), L)) * 0.7;
    { float k = dot(P, F[1]) / dot(d, F[1]); vec3 q = d * k - P; float r = length(q); if (k > 0.0 && k < T && r > 1.30 && r < 1.78) col = mix(col, vec3(0.70, 0.74, 0.76) * uSunC * 0.75, 0.75 * n3(vec3(r * 60.0, 1.0, 1.0)) * smoothstep(1.30, 1.34, r) * smoothstep(1.78, 1.75, r)); }
    // the ice moon below: white plains, long blue cracks
    vec3 o = vec3(0.0, 1.030, 0.0); vec2 m = ball(o, d, 1.0); float hor = 9.0; vec3 Li = normalize(vec3(uL.x, uL.y * 0.45, uL.z));
    if (m.x > 0.0) { hor = m.x; T = m.x; vec3 n = o + d * m.x, w = n + 0.05 * vec3(fbm(n * 9.0, 5), fbm(n * 9.0 + 3.0, 5), fbm(n * 9.0 + 8.0, 5)), g = vec3(0.0); float crack = 0.0, hh = 0.0, ray = 0.0;
      for (int i = 0; i < 5; i++) { float f = 5.0 * pow(2.1, float(i)); vec3 q = w * f + float(i) * 9.0; float e = 0.04, v = abs(n3(q) - 0.5), wd = 0.020 + 0.006 * float(i), c = smoothstep(wd, 0.0, v), rim = smoothstep(wd * 3.5, wd, v) * (1.0 - c); vec3 dv = (vec3(abs(n3(q + vec3(e, 0, 0)) - 0.5), abs(n3(q + vec3(0, e, 0)) - 0.5), abs(n3(q + vec3(0, 0, e)) - 0.5)) - v) / e; g += dv * (c * 5.0 - rim * 1.9) * 0.55; crack = max(crack, c * (1.0 - 0.13 * float(i))); }
      float s = 70.0; for (int i = 0; i < 5; i++) { vec3 q = n * s; float v = n3(q); g += (vec3(n3(q + vec3(0.05, 0, 0)), n3(q + vec3(0, 0.05, 0)), n3(q + vec3(0, 0, 0.05))) - v) / 0.05 * 0.22; s *= 2.6; } craters(n * 0.6 + 4.0, hh, g, ray); g -= n * dot(g, n); vec3 mN = normalize(n - g * 0.50); float l = max(dot(mN, Li), 0.0);
      vec3 alb = mix(vec3(0.60, 0.68, 0.74), vec3(0.84, 0.88, 0.90), smoothstep(0.35, 0.65, fbm(n * 14.0, 6))); alb = mix(alb, vec3(0.07, 0.30, 0.44), crack * 0.85); col = alb * (uSunC * l * 0.74 + vec3(0.016, 0.034, 0.064)) + vec3(0.02, 0.16, 0.24) * crack * 0.35; }
    // geysers: fans of ice crystals that stand on the horizon and before it
    for (int i = 0; i < 9; i++) { vec3 h = h33(vec3(float(i), 2.0, 5.0)); float az = -56.0 + 14.5 * float(i) + 9.0 * (h.x - 0.5), dip = 13.2 + 7.0 * h.y * h.y; vec3 a = aim(az, -dip); vec2 k = ball(o, a, 1.0); if (k.x < 0.0) continue; vec3 A = a * k.x, U = normalize(o + A), V = normalize(U + 0.22 * (h33(vec3(float(i), 7.0, 1.0)) - 0.5)); vec3 q = toLine(d, A, V); if (q.x < 0.0 || q.z > hor + 0.03) continue; if (h.x > 0.72) continue; float H = 0.030 + 0.105 * h.z * h.z + 0.02 * h.y, x = q.x / H, w = H * (0.022 + 0.27 * pow(x, 1.25)), u = dot(d * q.z - A - V * q.x, normalize(cross(V, d))) / w, thr = fbm(vec3(u * 3.5 + float(i) * 7.0, x * 1.6, 1.0), 6); col += vec3(0.66, 0.88, 1.10) * exp(-u * u) * exp(-x * 1.55) * (0.15 + 1.7 * thr * thr) * 0.85; }
    ring(d, aim(-48.0, 42.0) * 1.35, turn(1.05, -0.6, 0.1), 1.16, 0.050, 0.050, 6.0, col, T); return col;
  }`;
const BELT = /* glsl */`
  vec3 scene(vec3 d) {
    float T = 1e9; vec3 A = normalize(vec3(-0.30, 0.93, 0.16)), col = deep(d, vec3(0.30, 0.42, 1.0), 0.55) + sunDisc(d, 0.012); float lat = dot(d, A) + 0.02;
    // dust and countless far stones along the plane of the belt
    { float f = fbm(d * vec3(5.0, 16.0, 5.0), 7), g = exp(-pow(lat / 0.16, 2.0)); col = col * (1.0 - 0.6 * g * f) + vec3(0.50, 0.215, 0.085) * uSunC * g * f * f * (0.45 + 0.9 * pow(max(dot(d, uL), 0.0), 2.0)) * 2.2; for (int i = 0; i < 1; i++) { vec3 s = starLayer(d, 90.0, 0.30 * exp(-pow(lat / 0.10, 2.0)), 0.9, 40.0); col += dot(s, vec3(0.33)) * vec3(0.85, 0.66, 0.48); } }
    vec3 L = normalize(uL + vec3(-0.50, 0.0, 0.75)); // a little from the side and from us, for relief
    // stones: near ones in reach of the mines, more and smaller behind
    for (int i = 0; i < 26; i++) { vec3 h = h33(vec3(float(i), 3.0, 1.0)), k = h33(vec3(float(i), 9.0, 4.0)); float az = (h.x - 0.5) * 360.0, dist = 2.2 + 7.0 * k.x; if (i < 11) az *= 0.36; vec3 p = aim(az, 0.0); p = normalize(p - A * dot(p, A) + A * ((h.y - 0.5) * 0.36 - 0.02)) * dist; if (dot(p, aim(6.0, 6.0)) / dist > 0.90 && dist < 6.0) continue; rock(d, p, 0.05 + 0.20 * pow(k.y, 3.0), float(i) + 2.0, L, col, T); }
    // the great one: hollowed, lit from inside its shafts, a ring of works round its waist
    vec3 P = aim(8.0, 7.0) * 3.8; if (rock(d, P, 0.80, 11.0, L, col, T)) { vec3 q = (d * T - P) / 0.80; float px = T * TEX; for (int i = 0; i < 9; i++) { vec3 c = normalize(h33(vec3(float(i), 6.0, 2.0)) - vec3(0.5, 0.5, 0.15)); c = normalize(c - normalize(P) * 0.7); float a = length(normalize(q) - c), R = 0.055 + 0.075 * h1(float(i) + 2.0), x = a / R; if (x < 1.0) { float st = floor(x * 5.0) / 5.0; col = mix(col * 0.35, vec3(1.0, 0.46, 0.13) * (0.10 + 1.5 * pow(1.0 - st, 3.0)), 0.75); col += vec3(1.0, 0.62, 0.28) * step(0.80, h2(floor(vec2(atan(q.y - c.y, q.x - c.x) * 14.0, x * 10.0)) + float(i))) * step(0.3, x) * 0.7; } else col += vec3(1.0, 0.50, 0.18) * exp(-(x - 1.0) * 5.0) * 0.10; } vec2 g = q.xy * 26.0; col += vec3(1.0, 0.72, 0.42) * step(0.93, h2(floor(g))) * smoothstep(0.16, 0.10, length(fract(g) - 0.5)) * 1.4 * step(0.45, n3(q * 3.0)); }
    ring(d, P, turn(0.42, 0.2, 0.30), 1.16, 0.050, 0.045, 0.0, col, T);
    for (int i = 0; i < 3; i++) { vec3 Q = i == 0 ? aim(-30.0, -4.0) * 3.4 : i == 1 ? aim(36.0, 17.0) * 4.6 : aim(-13.0, 21.0) * 5.4; float R = i == 0 ? 0.36 : 0.30; rock(d, Q, R, 21.0 + float(i) * 3.0, L, col, T); ring(d, Q, turn(1.1 - float(i) * 0.5, 0.5 * float(i), 0.2), R * 1.42, 0.020, 0.022, 0.0, col, T); }
    return col;
  }`;
const PROTOSTAR = /* glsl */`
  vec3 scene(vec3 d) {
    // a star being born where the light comes from: a thick turning disc with gaps where planets gather, jets along the axis, the cloud it fell out of
    vec3 P = heroStar(aim(2.0, 9.0)), A = normalize(vec3(-0.34, 0.80, 0.0) - P * 0.40), col = deep(d, vec3(0.34, 0.40, 1.0), 0.9), sum = vec3(0.0); if (A.y < 0.0) A = -A; mat3 F = basis(A); vec3 o = -P * F / 0.60, e = d * F; float jit = h3(d * 5000.0), Tr = 1.0;
    { float c = fbm(d * 2.6 + 1.6 * vec3(n3(d * 3.0), n3(d * 3.0 + 5.0), n3(d * 3.0 + 9.0)), 8), k = smoothstep(0.42, 0.78, c), f = ridge(d * 4.0 + c * 2.0, 7), near = exp(-(1.0 - dot(d, P)) * 2.2); col = col * (1.0 - 0.75 * k) + (mix(vec3(0.20, 0.035, 0.050), vec3(0.95, 0.30, 0.085), near) * k * f * (0.10 + 0.9 * near)) * 0.50; }
    for (int i = 0; i < 2; i++) { vec3 V = i == 0 ? A : -A, q = toLine(d, P, V); if (q.x > 0.0 && q.z > 0.0) { float w = 0.007 + 0.060 * q.x, u = q.y / w, k = fbm(vec3(q.x * 13.0, 2.0 + float(i), u * 0.8), 6), bow = pow(0.5 + 0.5 * sin(q.x * 26.0 + u * u * 1.4 + 6.0 * k), 6.0); col += (vec3(0.42, 0.55, 1.35) * exp(-u * u * 1.4) * (0.35 + 1.7 * k * k + 1.0 * bow) + vec3(1.0, 0.22, 0.34) * exp(-u * u * 0.35) * k * k * 0.8) * exp(-q.x * 1.55) * 0.75; } }
    // disc in sheets, front to back: hot inside, brown dust outside
    float side = e.y < 0.0 ? -1.0 : 1.0; vec3 glow = vec3(0.0); float ds = acos(clamp(dot(d, P), -1.0, 1.0)); bool star = ds < 0.034; float x = 1.0;
    for (int i = 0; i < 13; i++) { float y = (float(i) + jit - 6.5) * 0.0085 * side, t = (y - o.y) / e.y; if (t < 0.0 || t > 5.0 || star && t > 1.0) continue; vec2 q = (o + e * t).xz; float r = length(q); if (r > 0.95 || r < 0.045) continue; float g = atan(q.y, q.x) + 2.4 * log(r), hgt = 0.006 + 0.055 * r, v = exp(-y * y / (hgt * hgt)); vec2 s = vec2(cos(g), sin(g)) * r; float f = fbm(vec3(s * 11.0, r * 9.0), 6), fine = n3(vec3(r * 95.0 + 2.0 * f, 1.0, 2.0)), gap = 1.0 - 0.85 * (exp(-pow((r - 0.27) / 0.014, 2.0)) + exp(-pow((r - 0.46) / 0.022, 2.0)) + 0.6 * exp(-pow((r - 0.66) / 0.018, 2.0))), den = v * gap * (0.10 + 3.2 * f * f * f * (0.5 + fine)) * smoothstep(0.95, 0.60, r) * smoothstep(0.045, 0.07, r), heat = 0.052 / (r * r + 0.012); vec3 c = mix(vec3(0.62, 0.115, 0.035), vec3(1.0, 0.50, 0.17), sat(heat * 0.65)) * (0.10 + heat * 0.55); glow += x * c * den * 0.60; x *= exp(-den * (0.42 - 0.2 * sat(heat * 0.3))); }
    col = col * x + glow; if (star) col = mix(col, vec3(1.6, 1.0, 0.52) * 3.0, x); col += vec3(1.0, 0.52, 0.20) * (1.3 * exp(-ds / 0.022) + 0.30 * exp(-ds / 0.10)) * mix(0.35, 1.0, x);
    float T = 1e9; ring(d, aim(62.0, 20.0) * 1.5, turn(1.05, 0.9, 0.1), 1.15, 0.050, 0.050, 6.0, col, T); return col;
  }`;
const STORM = /* glsl */`
  vec3 scene(vec3 d) {
    // a gas giant so close that it is a landscape, lit from the left so that a dark side remains; the lightning there is live
    vec3 D = aim(17.0, -29.0), o = -D * 1.0; const float R = 0.800; float T = 1e9; vec3 L = normalize(vec3(-0.90, 0.12, -0.28) - 0.30 * D), col = deep(d, vec3(0.40, 0.58, 0.85), 0.9) + sunDisc(d, 0.012); vec2 t = ball(o, d, R); float b = length(cross(o, d)), tc = -dot(o, d);
    { vec3 M = aim(-33.0, 27.0) * 9.0; vec2 s = ball(-M, d, 0.42); if (s.x > 0.0) { vec3 n = (d * s.x - M) / 0.42; col = vec3(0.58, 0.42, 0.28) * (0.35 + 1.2 * fbm(n * 5.0, 8)) * smoothstep(0.0, 0.8, dot(n, fuller(M, 0.4))) + 0.002; } }
    if (t.x > 0.0) { T = t.x; mat3 F = turn(0.20, 0.0, -0.16); vec3 n = (o + d * t.x) / R, q = n * F, eye = normalize(o + aim(-3.0, -5.0) * max(ball(o, aim(-3.0, -5.0), R).x, 0.1)) * F; float y0 = asin(clamp(q.y, -1.0, 1.0));
      // the great storm turns the flow round its eye; smaller ones ride in the next band
      float swirl = 0.0, spot = 0.0, core = 0.0; for (int i = 0; i < 7; i++) { vec3 c = i == 0 ? eye : normalize(eye + vec3(0.28 * float(i) - 0.98, -0.20 - 0.018 * float(i & 1), 0.10)); float S = i == 0 ? 0.150 : 0.026 + 0.010 * h1(float(i)); vec3 v = q - c * dot(q, c), X = normalize(cross(vec3(0, 1, 0), c)); vec2 u = vec2(dot(v, X) / 1.65, dot(v, cross(c, X))) / S; float r = length(u), a = (i == 0 ? 3.6 : 2.6) * exp(-r * r * 0.9); if (dot(q, c) < 0.0) continue; q = q * cos(a) + cross(c, q) * sin(a) + c * dot(c, q) * (1.0 - cos(a)); float k = exp(-pow(r, 3.0) * 0.8); if (i == 0) { spot = k; core = r; } else swirl += k; }
      float lat = asin(clamp(q.y, -1.0, 1.0)), lon = atan(q.x, q.z), jet = n3(vec3(lat * 14.0, 3.0, 3.0)) - 0.5; vec3 e = vec3(q.x, lat * 2.6, q.z); vec3 w = vec3(fbm(e * 7.0, 5), fbm(e * 7.0 + 5.0, 5), fbm(e * 7.0 + 9.0, 5)) - 0.5; float f1 = fbm(e * vec3(13.0, 20.0, 13.0) + w * 6.5, 9), f2 = ridge(e * vec3(24.0, 44.0, 24.0) + w * 11.0, 8), y = lat + (w.x * 0.11 + (f1 - 0.5) * 0.095), v = n3(vec3(y * 8.0, 2.0, 1.0)) * 0.50 + n3(vec3(y * 23.0, 5.0, 1.0)) * 0.32 + f1 * 0.26;
      vec3 c = mix(vec3(0.23, 0.085, 0.040), vec3(0.66, 0.38, 0.20), smoothstep(0.34, 0.54, v)); c = mix(c, vec3(0.92, 0.80, 0.66), smoothstep(0.52, 0.70, v)); c = mix(c, vec3(0.20, 0.27, 0.36), smoothstep(0.56, 0.80, n3(vec3(y * 15.0, 9.0, 1.0))) * 0.65); c *= 0.28 + 0.62 * f1 + 0.80 * f2;
      c = mix(c, mix(vec3(0.62, 0.135, 0.050), vec3(0.90, 0.42, 0.22), sat(f1 * 1.5 - 0.35)) * (0.50 + 0.9 * f2), spot * 0.92); c = mix(c, vec3(0.95, 0.84, 0.72) * (0.6 + 0.6 * f2), exp(-pow((core - 1.22) / 0.16, 2.0)) * 0.75); c = mix(c, vec3(0.90, 0.80, 0.70), sat(swirl) * 0.7);
      float l = dot(n, L), ndv = -dot(n, d), relief = (fbm((e + (L * F) * 0.005) * vec3(13.0, 20.0, 13.0) + w * 6.5, 8) - f1) * 5.0; c *= uSunC * smoothstep(-0.06, 0.70, l) * (1.0 - clamp(relief, -0.5, 0.6)) * 0.74; c += vec3(1.0, 0.36, 0.12) * exp(-pow((l - 0.01) / 0.06, 2.0)) * (0.3 + f1) * 0.10; c = mix(c, vec3(0.85, 0.58, 0.40) * smoothstep(-0.1, 0.5, l), pow(1.0 - ndv, 3.5) * 0.75); col = c + vec3(0.0035, 0.0035, 0.0065) * (0.5 + f2); }
    else if (tc > 0.0) col += vec3(1.0, 0.62, 0.36) * (exp(-(b - R) / 0.0035) * 0.9 + 0.12 * exp(-(b - R) / 0.013)) * smoothstep(-0.25, 0.35, dot(normalize(o + d * tc), L));
    ring(d, aim(56.0, 36.0) * 1.35, turn(1.05, 0.7, -0.1), 1.18, 0.050, 0.050, 6.0, col, T); return col;
  }`;
const BINARY = /* glsl */`
  vec3 scene(vec3 d) {
    // the small hot star stands where the light comes from; the swollen red one lower, near the hero. Gas falls from one to the other
    vec3 B1 = heroStar(aim(18.0, 14.0)), G = B1.x > 0.0 ? aim(-14.0, 7.0) : aim(15.0, 7.0), Y = normalize(cross(B1, G)), X = normalize(G - B1 * dot(G, B1)), col = deep(d, vec3(0.45, 0.50, 1.0), 1.1); float sep = acos(clamp(dot(B1, G), -1.0, 1.0));
    { float c = fbm(d * 2.4 + 9.0, 7), f = ridge(d * 3.4 + c * 2.0, 7); col += mix(vec3(0.03, 0.05, 0.16), vec3(0.17, 0.040, 0.030), smoothstep(-0.3, 0.9, dot(d, G))) * smoothstep(0.42, 0.75, c) * f * 1.2; }
    float ds = acos(clamp(dot(d, B1), -1.0, 1.0)); vec2 p = normalize(vec2(dot(d, X), dot(d, Y)) + 1e-6) * ds; // the picture plane: small star at 0, giant at (sep, 0)
    // the giant: a drop drawn out towards its companion
    const float S = 0.195; vec2 q = p - vec2(sep, 0.0); float dg = acos(clamp(dot(d, G), -1.0, 1.0)), pull = max(-q.x / max(length(q), 1e-4), 0.0), rs = S * (1.0 + 0.42 * pow(pull, 7.0)), r = dg / rs;
    if (r < 1.0) { float mu = sqrt(1.0 - r * r); vec3 n = vec3(q / rs, mu); float f = ridge(n * 5.0 + 0.8 * fbm(n * 4.0, 4), 8), g = fbm(n * 26.0, 6), big = fbm(n * 2.6 + 4.0, 5); vec3 c = mix(vec3(0.75, 0.075, 0.012), vec3(1.0, 0.34, 0.055), sat(f * 0.9 + g * 0.7 - 0.25)); c = mix(c, vec3(1.2, 0.66, 0.22), smoothstep(0.50, 0.72, big) * 0.6); col = c * (0.55 + 0.45 * mu) * (0.40 + 0.8 * f + 0.4 * g) * 0.95; col *= 1.0 - 0.7 * smoothstep(0.62, 0.74, fbm(n * 3.6 + 11.0, 5)); }
    else { float x = r - 1.0, an = atan(q.y, q.x), lp = ridge(vec3(cos(an) * 6.0, sin(an) * 6.0, r * 5.0), 6); col += vec3(1.0, 0.24, 0.045) * (0.9 * exp(-x / 0.05) + 0.24 * exp(-x / 0.30) + lp * exp(-x / 0.07) * 1.2); }
    // the stream: leaves the tip of the drop, misses the small star and winds into its disc
    float rr = length(p), an = atan(p.y, p.x), sum = 0.0; vec3 gas = vec3(0.0); float tip = sep - S * 1.40;
    for (int k = 0; k < 3; k++) { float a = an + 2.0 * PI * float(k); if (a < -0.25) continue; float R = tip * exp(-0.62 * a) * (1.0 - 0.12 * a * exp(-a)), w = 0.010 + 0.045 * R + 0.020 * smoothstep(0.35, 0.0, a), f = fbm(vec3((rr - R) / w * 2.0, a * 5.0 - 3.0 * log(rr + 0.05), 3.0), 6), th = ridge(vec3((rr - R) / w * 1.3, a * 2.4, 7.0), 5), I = exp(-pow((rr - R + 0.3 * w * (f - 0.5)) / w, 2.0)) * (0.20 + 1.6 * f * th + 0.5 * th) * smoothstep(-0.25, 0.10, a + 0.10); gas += mix(vec3(0.60, 0.74, 1.3), vec3(1.0, 0.36, 0.10), smoothstep(0.05, tip, R)) * I * (0.75 + 0.05 / (R + 0.04)); }
    col += gas * 0.95; { float ph = an + 3.0 * log(rr + 0.02), f = fbm(vec3(cos(ph) * rr * 26.0, sin(ph) * rr * 26.0, rr * 30.0), 6), disc = exp(-rr / 0.055) * smoothstep(0.012, 0.03, rr); col += mix(vec3(0.60, 0.78, 1.4), vec3(1.0, 0.62, 0.34), sat(rr / 0.16)) * disc * (0.25 + 1.7 * f * f) * 2.2; } col += vec3(0.70, 0.84, 1.25) * (22.0 * smoothstep(0.0145, 0.0125, ds) + 1.0 * exp(-ds / 0.018) + 0.15 * exp(-ds / 0.10));
    float T = 1e9; ring(d, aim(56.0, 30.0) * 1.35, turn(1.05, 0.75, -0.1), 1.18, 0.050, 0.050, 6.0, col, T); return col;
  }`;
const REMNANT = /* glsl */`
  vec3 scene(vec3 d) {
    // the shell of a star that blew up: torn threads in three thin skins, bright where we look along them, a hollow full of blue haze, a white cinder in the middle
    vec3 C = aim(-4.0, 13.0), col = deep(d, vec3(0.42, 0.50, 1.0), 1.1), sum = vec3(0.0); const float R = 0.30; const int STEPS = 72; float Tr = 1.0, b = length(cross(C, d)), jit = h3(d * 5000.0); vec2 t = ball(-C, d, R * 1.2);
    if (t.x > 0.0) {
      float dt = (t.y - t.x) / float(STEPS), len = dt / R; for (int i = 0; i < STEPS; i++) { vec3 p = (d * (t.x + (float(i) + jit) * dt) - C) / R; float r = length(p); vec3 n = p / max(r, 1e-3);
        float lump = 0.30 * (fbm(n * 1.7 + 3.0, 4) - 0.5) + 0.10 * (n3(n * 6.0) - 0.5), x = r - 0.95 - lump, torn = smoothstep(0.34, 0.62, fbm(n * 1.9 + 7.0, 4)); vec3 w = p * 3.4 + 1.1 * vec3(n3(p * 4.0), n3(p * 4.0 + 4.0), n3(p * 4.0 + 8.0));
        float outer = exp(-pow((x - 0.05) / 0.045, 2.0)), mid = exp(-pow((x + 0.05) / 0.060, 2.0)), inner = exp(-pow((x + 0.20) / 0.080, 2.0)); if (outer + mid + inner < 0.03) continue;
        float f = pow(min(ridge(w, 8) * 1.16, 1.25), 8.0), f2 = pow(min(ridge(w * 1.9 + 6.0, 7) * 1.16, 1.25), 8.0), hue = n3(n * 2.3 + 2.0);
        vec3 cold = mix(vec3(0.05, 0.62, 0.74), vec3(0.12, 0.26, 1.10), smoothstep(0.35, 0.65, hue)), hot = mix(vec3(1.10, 0.11, 0.10), vec3(1.15, 0.50, 0.12), smoothstep(0.38, 0.66, n3(n * 3.6 + 8.0)));
        sum += Tr * (cold * (f * 2.6 + 0.020) * outer * (0.35 + 0.9 * torn) + hot * (f2 * 3.2 + f * 0.8) * mid * torn + vec3(1.15, 0.78, 0.40) * f2 * f * 5.0 * inner) * len * 7.0; Tr *= 1.0 - min(3.0 * len * (f * outer + f2 * mid), 0.5); }
      sum += mix(vec3(0.075, 0.11, 0.42), vec3(0.20, 0.10, 0.40), fbm(d * 9.0, 5)) * smoothstep(R, R * 0.2, b) * (0.12 + 0.55 * pow(fbm(d * 14.0 + 2.0, 6), 2.0));
    }
    col = col * Tr + sum; if (dot(C, d) > 0.0) { col += vec3(0.06, 0.12, 0.34) * exp(-b * b / 0.10) * 0.10; float a = length(d - C); col += vec3(0.8, 0.9, 1.2) * (14.0 * exp(-a * a / (TEX * TEX * 6.0)) + 0.40 * exp(-a / 0.008) + 0.05 * exp(-a / 0.040)); } col += sunDisc(d, 0.009) * 0.8;
    float T = 1e9; ring(d, aim(56.0, 34.0) * 1.35, turn(1.05, 0.7, -0.1), 1.18, 0.050, 0.050, 6.0, col, T); return col;
  }`;
const COLLISION = /* glsl */`
  vec3 scene(vec3 d) {
    vec3 col = deep(d, vec3(0.48, 0.45, 1.0), 1.2) + sunDisc(d, 0.009) * 0.8, real = d; { vec3 m = aim(2.0, 14.0); d = normalize(m + (d - m) * 1.5); } vec3 sum = vec3(0.0), P = aim(-15.0, 11.0), Q = aim(19.0, 21.0); float ext = 1.0; vec3 w = d + 0.05 * (vec3(fbm(d * 5.0, 4), fbm(d * 5.0 + 4.0, 4), fbm(d * 5.0 + 9.0, 4)) - 0.5); w = normalize(w);
    // two discs, each bent towards the other
    vec3 mid = normalize(P + Q); float near = exp(-pow(length(d - mid) / 0.24, 2.0)); spiral(w, P, turn(0.62, 0.35, 0.50), 0.66, 2.5, 3.0, vec3(0.18, 0.40, 1.2), sum, ext); spiral(w, Q, turn(1.12, -0.5, -0.62), 0.50, -2.7, 8.0, vec3(0.35, 0.34, 1.1), sum, ext);
    // tidal tails and the bridge: arcs of stars and gas
    for (int i = 0; i < 3; i++) { vec3 c = i == 0 ? aim(-26.0, 34.0) : i == 1 ? aim(32.0, 0.0) : mid; vec3 X = normalize(cross(c, vec3(0, 1, 0))), Y = cross(X, c); vec2 p = vec2(dot(d, X), dot(d, Y)); if (dot(d, c) < 0.0) continue; float I = 0.0, f = fbm(d * 11.0 + float(i), 7), k = pow(fbm(d * 70.0, 5), 3.0) * 9.0; if (i < 2) { float r = length(p), a = atan(p.y, p.x) * (i == 0 ? 1.0 : -1.0) + (i == 0 ? 2.2 : -0.9); a = mod(a + PI, 2.0 * PI) - PI; float R = 0.36 + 0.07 * a, wd = 0.022 + 0.020 * abs(a); I = exp(-pow((r - R + 0.05 * (f - 0.5)) / wd, 2.0)) * smoothstep(1.9, 0.2, abs(a)) * 0.40; } else { vec2 u = mat2(0.94, 0.34, -0.34, 0.94) * p; I = exp(-pow((u.y + 0.06 * (f - 0.5)) / 0.040, 2.0)) * exp(-pow(u.x / 0.24, 2.0)) * 0.75; }
      sum += (mix(vec3(0.30, 0.42, 1.0), vec3(1.0, 0.22, 0.42), i == 2 ? smoothstep(0.42, 0.62, f) : 0.25 * f)) * I * (0.25 + 0.55 * k) * smoothstep(0.18, 0.62, f) * 0.8; }
    sum *= 1.0 + 0.9 * near; col = col * mix(1.0, ext, 0.7) + sum + starLayer(real, 330.0, sat(dot(sum, vec3(0.8))), 0.9, 21.0);
    float T = 1e9; ring(real, aim(-60.0, 34.0) * 1.35, turn(1.05, -0.75, 0.0), 1.18, 0.050, 0.050, 6.0, col, T); return col;
  }`;
const WHEEL = /* glsl */`${GLOBE}
  vec3 scene(vec3 d) {
    // dawn far below: the turning wheel in front is live
    vec3 D = aim(-12.0, -60.0), L = normalize(aim(-62.0, 0.0) - D * 0.17); float T = 1e9; vec3 col = globe(d, D, L, 21.7, deep(d, vec3(0.46, 0.60, 1.0), 1.0) + sunDisc(d, 0.012));
    // more of the station behind us: a second ring, near, and two far away
    ring(d, aim(-128.0, 30.0) * 1.35, turn(1.05, -2.2, 0.1), 1.18, 0.050, 0.050, 6.0, col, T); ring(d, aim(74.0, 18.0) * 6.0, turn(0.5, 0.4, 0.3), 1.2, 0.09, 0.08, 6.0, col, T); ring(d, aim(-66.0, 26.0) * 8.0, turn(1.2, 0.2, 0.5), 1.2, 0.09, 0.08, 6.0, col, T); return col;
  }`;
const EDGE = /* glsl */`
  vec3 scene(vec3 d) {
    // a whole galaxy from the side: a band of light from one end of the sky to the other, a round heart, torn lanes of dust before it
    vec3 C = aim(-6.0, 16.0), A = normalize(vec3(0.33, 0.93, 0.05)); A = normalize(A - C * dot(A, C)); vec3 X = cross(A, C); float x = atan(dot(d, X), dot(d, C)), y = asin(clamp(dot(d, A), -1.0, 1.0)), ax = abs(x), warp = 0.020 * sin(x * 1.3 + 0.6) + 0.012 * (fbm(vec3(x * 3.0, 1.0, 1.0), 4) - 0.5); y += warp; vec3 q = vec3(x * 5.0, y * 11.0, 2.0);
    float w = fbm(q, 6), f = fbm(q * 4.0 + w * 3.0, 8), thick = 0.050 + 0.030 * exp(-ax * 1.5), disc = (exp(-abs(y) / thick) * 0.95 + 0.10 * exp(-abs(y) / 0.15)) * exp(-ax * 0.80), bulge = exp(-pow(length(vec2(x, y * 1.45)) / 0.11, 0.95)), knots = pow(fbm(vec3(x * 130.0, y * 170.0, 4.0), 5), 2.0) * 3.0;
    float torn = ridge(vec3(x * 6.0 + w * 2.0, y * 24.0, 5.0), 8), off = 0.030 * (fbm(vec3(x * 9.0, 3.0, 1.0), 6) - 0.5), dust = sat((0.66 + 0.9 * torn) * exp(-pow(abs(y - off) / (0.011 + 0.045 * torn * f), 1.3)) * 1.15) * smoothstep(2.2, 1.0, ax), thread = smoothstep(0.42, 0.70, ridge(vec3(x * 17.0, y * 15.0 + w * 3.0, 8.0), 6)) * exp(-pow(y / 0.075, 2.0)) * 0.45;
    vec3 warm = vec3(1.0, 0.68, 0.40), blue = vec3(0.36, 0.48, 1.05), c = mix(warm, blue, smoothstep(0.15, 1.1, ax) * 0.85) * disc * (0.20 + 0.75 * f * f + 0.55 * knots * f) * 0.95 + vec3(1.0, 0.70, 0.42) * bulge * 0.95; c += vec3(1.0, 0.15, 0.32) * smoothstep(0.52, 0.68, fbm(vec3(x * 26.0, y * 40.0, 7.0), 5)) * exp(-pow(y / 0.022, 2.0)) * exp(-ax * 0.6) * 0.8;
    c *= 1.0 - 0.93 * sat(dust) ; c *= 1.0 - thread; c += vec3(0.050, 0.020, 0.010) * dust * exp(-ax * 1.2) * 0.8; vec3 col = deep(d, vec3(0.46, 0.44, 0.80), 0.9) * (1.0 - 0.7 * dust) + c * 0.95 + starLayer(d, 330.0, sat(dot(c, vec3(0.7))), 0.8, 21.0) + sunDisc(d, 0.009) * 0.7;
    for (int i = 0; i < 26; i++) { vec3 h = h33(vec3(float(i), 5.0, 3.0)); vec3 s = normalize(C + X * (h.x - 0.5) * 1.2 + A * (h.y - 0.5) * 0.9); float a = length(d - s); col += vec3(1.0, 0.84, 0.64) * (0.9 * exp(-a / 0.0022) + 0.10 * exp(-a / 0.008)) * (0.3 + h.z); }
    float T = 1e9; ring(d, aim(54.0, 40.0) * 1.35, turn(1.05, 0.7, -0.1), 1.18, 0.050, 0.050, 6.0, col, T); return col;
  }`;
const SPRITES = /* glsl */`
  vec4 wheel(vec2 p) {
    float r = length(p), g = atan(p.y, p.x), px = 2.0 / 1024.0, a = 0.0; vec3 c = vec3(0.030, 0.029, 0.033); float R1 = 0.93, R2 = 0.55, rim = max(line(r - R1, 0.055, px), line(r - R2, 0.022, px)), sp = abs(fract(g / (PI / 4.0)) - 0.5) * PI / 4.0 * r, k = line(sp, 0.014 + 0.012 * sat(1.0 - r * 1.4), px) * step(r, R1), hub = sat((0.15 - r) / px + 0.5); a = max(max(rim, k), hub);
    vec2 q = r > 0.86 || abs(r - R2) < 0.03 || hub > 0.0 ? vec2(g * r, r) : vec2(r, sp), cell = vec2(0.0100, 0.0088), id = floor(q / cell), f = abs(fract(q / cell) - 0.5), pl = floor(q / vec2(0.085, 0.022)); float shade = 0.55 + 0.45 * sin(g + 0.7);
    c = vec3(0.20, 0.21, 0.225) * (0.55 + 0.5 * h2(pl) + 0.2 * h2(floor(q / vec2(0.02, 0.007)))) * (0.25 + 0.55 * shade); c *= mix(1.0, 0.25, step(0.78, h2(pl + 3.0))); c += vec3(1.0, 0.54, 0.18) * step(0.45, h2(id)) * step(0.45, h2(floor(id / vec2(9.0, 1.0)) + 2.0)) * step(0.62, h1(id.y + 3.0)) * sat((0.30 - f.x) * cell.x / px + 0.5) * sat((0.26 - f.y) * cell.y / px + 0.5) * 1.3;
    c += vec3(1.0, 0.62, 0.30) * (line(abs(r - R1) - 0.050, 0.0014, px) + line(r - 0.142, 0.002, px)) * 0.6; float dock = line(abs(fract(g / (PI / 4.0)) - 0.5) * PI / 4.0 * r, 0.030, px) * line(r - 0.985, 0.013, px); a = max(a, dock); c = mix(c, vec3(0.10, 0.11, 0.12), dock); return vec4(c * a, a);
  }
  /** a freighter of the fleet, from the side: a flat bow, a spine with containers and radiators, a block of engines at the left end */
  float bx(vec2 p, vec2 c, vec2 h, float cut, float px) { vec2 q = abs(p - c) - h; return sat(-max(max(q.x, q.y), (q.x + q.y + cut) * 0.7071) / px + 0.5); }
  vec4 ship(vec2 p) {
    float px = 2.0 / 1024.0; p.y += 0.01; float bow = sat(-max(max(p.x - 0.92 + abs(p.y + 0.012) * 3.2, 0.34 - p.x), abs(p.y) - 0.070) / px + 0.5), spine = bx(p, vec2(-0.12, 0.0), vec2(0.62, 0.018), 0.0, px), eng = bx(p, vec2(-0.76, 0.0), vec2(0.13, 0.078), 0.03, px), tower = bx(p, vec2(0.46, 0.085), vec2(0.085, 0.022), 0.012, px), keel = bx(p, vec2(-0.10, -0.060), vec2(0.50, 0.010), 0.0, px), pod = 0.0, pid = floor((p.x + 0.58) / 0.150);
    if (pid >= 0.0 && pid < 6.0) pod = bx(vec2(fract((p.x + 0.58) / 0.150) * 0.150 - 0.075, p.y), vec2(0.0, 0.004), vec2(0.064, 0.050 + 0.012 * step(0.5, h1(pid))), 0.012, px); float a = max(max(max(bow, spine), max(eng, tower)), max(keel, pod));
    vec2 pl = floor(p / vec2(0.030, 0.012)), cell = vec2(0.0075, 0.0085), id = floor(p / cell), f = abs(fract(p / cell) - 0.5); float up = sat(0.5 + p.y / 0.15); vec3 c = mix(vec3(0.020, 0.022, 0.030), vec3(0.30, 0.29, 0.285), up * up) * (0.55 + 0.6 * h2(pl)); c *= mix(1.0, 0.5, pod * step(0.4, h1(pid + 3.0)));
    float hab = max(bow * step(abs(p.y), 0.045), tower); c += vec3(1.0, 0.58, 0.22) * hab * step(0.45, h2(id)) * step(0.50, h1(id.y + 2.0)) * sat((0.30 - f.x) * cell.x / px + 0.5) * sat((0.24 - f.y) * cell.y / px + 0.5) * 1.5; c += vec3(0.7, 0.85, 1.0) * line(p.y + 0.060, 0.0016, px) * keel * 0.9;
    float jet = (exp(-pow((p.y - 0.040) / 0.014, 2.0)) + exp(-pow((p.y + 0.040) / 0.014, 2.0))) * smoothstep(-1.0, -0.89, p.x) * step(p.x, -0.885); return vec4(c * a + vec3(0.35, 0.65, 1.3) * jet * 1.8, a);
  }
  void main() { TEX = 0.001; vec2 u = vUv; vec4 c = u.x < 0.5 ? wheel(vec2(u.x * 4.0 - 1.0, u.y * 2.0 - 1.0)) : u.y < 0.5 ? ship(vec2(u.x * 4.0 - 3.0, u.y * 2.0 - 0.5)) : vec4(0.0); gl_FragColor = c; }`;
const MAIN = /* glsl */`
  /** the direction a texel of a cube face stands for, as WebGL looks it up */
  vec3 dirOf(vec2 t) { t = t * 2.0 - 1.0; int f = int(uFace + 0.5); return normalize(f == 0 ? vec3(1.0, -t.y, -t.x) : f == 1 ? vec3(-1.0, -t.y, t.x) : f == 2 ? vec3(t.x, 1.0, t.y) : f == 3 ? vec3(t.x, -1.0, -t.y) : f == 4 ? vec3(t.x, -t.y, 1.0) : vec3(-t.x, -t.y, -1.0)); }
  void main() {
    TEX = 1.6 / uSize; vec3 c = vec3(0.0);
    for (int i = 0; i < SAMPLES; i++) { SUB = i; vec2 o = SAMPLES == 1 ? vec2(0.0) : (i == 0 ? vec2(-0.125, -0.375) : i == 1 ? vec2(0.375, -0.125) : i == 2 ? vec2(0.125, 0.375) : vec2(-0.375, 0.125)); c += min(max(scene(dirOf(vUv + o / uSize)), 0.0), 24.0); }
    c /= float(SAMPLES); float n = h3(vec3(gl_FragCoord.xy, uFace * 17.0 + 3.0)) + h3(vec3(gl_FragCoord.yx + 91.0, uFace)) - 1.0; gl_FragColor = vec4(max(c * (1.0 + n * 0.016), 0.0), 1.0);
  }`;
/** in the order of KINDS in space.ts */
const each = [EARTH, MOON, RING, SATURN, DYSON, NEBULA, AURORA, GALAXY, HOLE, COMET, SHIPYARD, PULSAR, ICE, BELT, PROTOSTAR, STORM, BINARY, REMNANT, COLLISION, WHEEL, EDGE];
export const SCENES = `${TOOLS}
#define SAMPLES 4
${each.map((s, i) => `#if KIND == ${i}\n${s}\n#endif`).join('\n')}
#if KIND == 99
${SPRITES}
#else
${MAIN}
#endif`;
