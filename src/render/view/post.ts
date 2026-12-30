// HDR target, bloom and the final grade: `bureau` late sun on film, `meridian` black and gold with a warm bloom, `tidal` teal shadows and warm lamps, `ink` a print on paper.
import {
  BufferAttribute, BufferGeometry, GreaterDepth, HalfFloatType, LinearFilter, Mesh, NoBlending, NoToneMapping, OrthographicCamera, RGBAFormat, Scene, ShaderMaterial,
  RGFormat, Vector2, Vector3, Vector4, WebGLRenderTarget, type IUniform, type WebGLRenderer,
} from 'three';
import type { Look } from '../../level/types';
import type { Quality } from '../contracts';
import { EDGE, writeCode } from './ink';

const VERT = /* glsl */`varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const PREFILTER = /* glsl */`
  uniform sampler2D tSrc; uniform vec2 uTexel, uScale, uMax; uniform float uExposure, uKnee, uOnlyRifts; varying vec2 vUv;
  // in a print nothing glows but the rifts, which mark themselves in the alpha channel (see rifts.ts, SIGNAL)
  vec3 S(vec2 o) { vec4 t = texture2D(tSrc, min(vUv * uScale + o * uTexel, uMax)); return min(t.rgb * uExposure * mix(1.0, smoothstep(-4.0, -30.0, t.a), uOnlyRifts), vec3(40.0)); }
  float W(vec3 c) { return 1.0 / (1.0 + max(c.r, max(c.g, c.b))); }
  void main() {
    // four box groups with Karis weights: no fireflies from single bright pixels
    vec3 a = S(vec2(-1.0, -1.0)), b = S(vec2(1.0, -1.0)), c = S(vec2(-1.0, 1.0)), d = S(vec2(1.0, 1.0)), e = S(vec2(0.0));
    float wa = W(a), wb = W(b), wc = W(c), wd = W(d), we = W(e) * 2.0;
    vec3 col = (a * wa + b * wb + c * wc + d * wd + e * we) / (wa + wb + wc + wd + we);
    float l = max(col.r, max(col.g, col.b)), T = uKnee, K = 0.33 * uKnee;
    float soft = clamp(l - T + K, 0.0, 2.0 * K); soft = soft * soft / (4.0 * K);
    gl_FragColor = vec4(max(col * max(soft, l - T) / max(l, 1e-4), 0.0), 1.0);
  }`;
const DOWN = /* glsl */`
  uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
  void main() {
    vec2 t = uTexel;
    vec3 e = texture2D(tSrc, vUv).rgb * 0.125;
    e += (texture2D(tSrc, vUv + t * vec2(-2, 2)).rgb + texture2D(tSrc, vUv + t * vec2(2, 2)).rgb + texture2D(tSrc, vUv + t * vec2(-2, -2)).rgb + texture2D(tSrc, vUv + t * vec2(2, -2)).rgb) * 0.03125;
    e += (texture2D(tSrc, vUv + t * vec2(0, 2)).rgb + texture2D(tSrc, vUv + t * vec2(-2, 0)).rgb + texture2D(tSrc, vUv + t * vec2(2, 0)).rgb + texture2D(tSrc, vUv + t * vec2(0, -2)).rgb) * 0.0625;
    e += (texture2D(tSrc, vUv + t * vec2(-1, 1)).rgb + texture2D(tSrc, vUv + t * vec2(1, 1)).rgb + texture2D(tSrc, vUv + t * vec2(-1, -1)).rgb + texture2D(tSrc, vUv + t * vec2(1, -1)).rgb) * 0.125;
    gl_FragColor = vec4(e, 1.0);
  }`;
const UP = /* glsl */`
  uniform sampler2D tSrc, tLow; uniform vec2 uTexel; uniform float uMix; varying vec2 vUv;
  void main() {
    vec2 t = uTexel; vec3 s = texture2D(tLow, vUv).rgb * 4.0;
    s += (texture2D(tLow, vUv + vec2(-t.x, 0.0)).rgb + texture2D(tLow, vUv + vec2(t.x, 0.0)).rgb + texture2D(tLow, vUv + vec2(0.0, t.y)).rgb + texture2D(tLow, vUv - vec2(0.0, t.y)).rgb) * 2.0;
    s += texture2D(tLow, vUv + t).rgb + texture2D(tLow, vUv - t).rgb + texture2D(tLow, vUv + vec2(t.x, -t.y)).rgb + texture2D(tLow, vUv + vec2(-t.x, t.y)).rgb;
    gl_FragColor = vec4(texture2D(tSrc, vUv).rgb + s / 16.0 * uMix, 1.0);
  }`;
// Beams from the sun outside: the bright parts near it are smeared away from it, so window bars cut them into shafts. Quarter size.
// Two passes along the same line: 16 long steps, then 8 short ones that fill the gaps. That is as smooth as 128 steps and needs no noise.
const RAYS = /* glsl */`
  uniform sampler2D tSrc; uniform vec3 uSunAt; uniform float uAspect; varying vec2 vUv;
  void main() {
    vec2 to = uSunAt.xy - vUv, at = vUv, d = to * 0.92 / 16.0; vec3 sum = vec3(0.0);
    #ifdef FILL
      d /= 8.0; for (int i = 0; i < 8; i++) { sum += texture2D(tSrc, at).rgb; at += d; }
      gl_FragColor = vec4(sum / 8.0 * uSunAt.z * exp(-length(to * vec2(uAspect, 1.0)) * 2.3), 1.0);
    #else
      float w = 1.0; for (int i = 0; i < 16; i++) { vec2 q = (at - uSunAt.xy) * vec2(uAspect, 1.0); sum += min(texture2D(tSrc, at).rgb, vec3(6.0)) * exp(-dot(q, q) * 45.0) * w; at += d; w *= 0.978; }
      gl_FragColor = vec4(sum / 16.0, 1.0);
    #endif
  }`;
const FINAL = /* glsl */`
  #include <tonemapping_pars_fragment>
  uniform sampler2D tSrc, tBloom; uniform vec2 uScale, uMax, uTexel;
  uniform float uBloom, uTime, uSpeed, uPass, uTurn, uFade, uHurt, uAspect, uVignette, uSharp;
  uniform vec3 uFadeColor, uShade, uLight, uHalo, uLift; uniform vec3 uFill; uniform sampler2D tRays; uniform float uRays; uniform float uSat, uContrast, uWarm;
  varying vec2 vUv;
  vec4 S4(vec2 uv) { return texture2D(tSrc, clamp(uv * uScale, uTexel * 0.5, uMax)); }
  vec3 S(vec2 uv) { return S4(uv).rgb; }
  uniform float uTool, uCalm; uniform vec2 uPan;
  /** how much of a pixel is the tool in the hand: marked with alpha 8000, far above every edge code (see markTool); a print needs its edge code there, so it takes a soft corner of the picture */
  float toolAt(vec2 uv, float a) {
    #ifdef INK
      return uTool * smoothstep(1.0, 0.75, length((uv - vec2(0.80, 0.20)) * vec2(3.4, 2.9)));
    #else
      return uTool * clamp(a / 8000.0 - 0.02, 0.0, 1.0);
    #endif
  }
  #ifdef INK
    uniform sampler2D tEdge; uniform vec2 uOut;
    float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
    /** how much of the second ink: strong red that is not the pink of the coral rift. Under warm light coral keeps nearly as much blue as green, vermilion never does */
    float redPart(vec3 c) { return smoothstep(1.6, 2.7, c.r / (max(c.g, c.b) + 0.012)) * smoothstep(1.0, 0.86, c.b / (c.g + 0.004)); }
  #endif
  float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  void main() {
    vec2 uv = vUv, c = uv - 0.5; float r2 = dot(c * vec2(uAspect, 1.0), c * vec2(uAspect, 1.0));
    // rift pass: a soft ripple that starts at the edge of vision; gravity turn: the picture leans and settles
    if (uPass > 0.001) uv += normalize(c + 1e-5) * sin(sqrt(r2) * 22.0 - uPass * 9.0) * 0.012 * uPass * smoothstep(0.05, 0.6, r2);
    if (uTurn > 0.001) { float s = sin(uTurn * 0.03 * r2 * 4.0), k = cos(uTurn * 0.03 * r2 * 4.0); vec2 q = (uv - 0.5) * vec2(uAspect, 1.0); q = mat2(k, s, -s, k) * q * (1.0 - 0.05 * uTurn * r2); uv = q / vec2(uAspect, 1.0) + 0.5; }
    vec3 col;
    float sp = uSpeed * smoothstep(0.04, 0.55, r2) + uPass * 0.35 * smoothstep(0.1, 0.7, r2);
    vec2 pan = uPan * smoothstep(0.05, 0.45, r2); // a fast turn, see GameView.turning
    if (sp > 0.004 || dot(pan, pan) > 4e-7) {
      float j = ign(gl_FragCoord.xy), sum = 1e-4; vec4 here = S4(uv); float mine = toolAt(uv, here.a); vec3 acc = here.rgb * 1e-4; vec2 d = (uv - 0.5) * sp * 0.10;
      for (int i = 0; i < 12; i++) { float t = (float(i) + j) / 12.0; vec2 p = uv - d * t + pan * (t - 0.5); vec4 s = S4(p); float w = 1.0 - toolAt(p, s.a); acc += w * vec3(S(p + d * 0.05).r, s.g, S(p - d * 0.05).b); sum += w; }
      col = mix(acc / sum, here.rgb, mine); // the tool moves with the eye: it stays sharp and leaves no streaks on the world
    } else {
      col = S(uv);
      if (uSharp > 0.0) { // light contrast-aware sharpening when the picture is upscaled
        vec2 t = uTexel / uScale; vec3 n = S(uv + vec2(0, t.y)), s = S(uv - vec2(0, t.y)), e = S(uv + vec2(t.x, 0)), w = S(uv - vec2(t.x, 0));
        vec3 lo = min(col, min(min(n, s), min(e, w))), hi = max(col, max(max(n, s), max(e, w)));
        col = clamp(col + (col * 4.0 - n - s - e - w) * uSharp, lo, hi);
      }
    }
    #ifdef INK
      vec3 own = col;
    #endif
    col = max(col, 0.0) * toneMappingExposure / 0.6;
    #ifndef INK
      // fill light: lifts what is dark by a factor, so black stays black but edges and pools of light in it can be read. Windows (alpha 0, see static/void.ts) are left alone
      float room = uFill.x > 0.0 ? clamp(texture2D(tSrc, clamp(uv * uScale, uTexel * 0.5, uMax)).a, 0.0, 1.0) : 0.0;
      col *= 1.0 + uFill.x * room / (1.0 + dot(col, vec3(0.2126, 0.7152, 0.0722)) / uFill.y);
    #endif
    vec3 bl = texture2D(tBloom, uv).rgb * uBloom;
    // halation: the glow round warm lamps turns to gold; mint and coral (blue at least as strong as green) keep theirs
    bl *= mix(vec3(1.0), uHalo, smoothstep(0.02, 0.30, (bl.g - bl.b) / (max(bl.r, bl.g) + 1e-4)));
    if (uRays > 0.0) bl += texture2D(tRays, uv).rgb * uRays;
    col += bl;
    float vig = 1.0 - uVignette * smoothstep(0.12, 1.05, r2);
    if (uCalm > 0.002) vig *= 1.0 - 0.62 * uCalm * smoothstep(0.08, 0.75, r2) * (1.0 - 0.8 * toolAt(uv, S4(uv).a));
    col *= vig;
    // colour-true curve for surfaces and rift colours, with AgX mixed in for a softer roll-off of the lamps.
    // The includes multiply by the exposure again; divide it out so exposure lives in one place.
    col /= max(toneMappingExposure, 1e-4);
    col = mix(NeutralToneMapping(col * 0.8), AgXToneMapping(col), 0.35);
    col = pow(max(col, 0.0), vec3(1.0 / 2.2));
    float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
    #ifdef INK
      float px = uOut.y / 1080.0; vec2 q = gl_FragCoord.xy / max(px, 0.75), one = px / uOut;
      // the plate: stipple in the half tones and the fibres of the sheet, both fixed to the screen
      float dots = hash(floor(q / 1.25)) * 0.65 + vn(q / 2.1) * 0.35, fibre = vn(q * vec2(0.035, 0.22) + 7.0) * 0.5 + vn(q * 0.11) * 0.5;
      float t = smoothstep(0.13, 0.80, l), mid = t * (1.0 - t) * 4.0;
      t = clamp(mix(t, smoothstep(-0.22, 0.22, t - dots), 0.32 * mid * smoothstep(0.03, 0.5, t) + 0.02), 0.0, 1.0);
      const vec3 BLACK = vec3(0.066, 0.056, 0.052), PAPER = vec3(0.970, 0.892, 0.768), RED = vec3(0.905, 0.235, 0.105);
      vec3 sheet = mix(BLACK, PAPER, t);
      // the red plate went through the press a hair out of line
      vec3 raw = S(uv + vec2(1.1, -0.7) * one) * toneMappingExposure; float red = redPart(raw) * smoothstep(0.004, 0.03, raw.r), body = smoothstep(0.02, 0.32, raw.r);
      sheet = mix(sheet, mix(BLACK, RED, clamp(body + (dots - 0.5) * 0.30 * (1.0 - body), 0.0, 1.0)), red);
      // rift colours and signals are printed as they are
      vec2 mark = texture2D(tEdge, uv * uScale).rg;
      float mint = smoothstep(1.25, 2.4, min(own.g, own.b * 1.5) / (own.r + 0.012)) * smoothstep(0.02, 0.10, own.g), coral = smoothstep(1.25, 2.2, own.r / (own.g + 0.012)) * smoothstep(0.84, 0.98, own.b / (own.g + 0.004)) * smoothstep(0.02, 0.10, own.r);
      // lines: black, or cream where both sides are black
      vec2 h = uTexel * 0.5 * max(px, 1.0); float line = 0.0; vec2 at = uv * uScale;
      line = (texture2D(tEdge, at + h * vec2(1, 1)).r + texture2D(tEdge, at + h * vec2(-1, 1)).r + texture2D(tEdge, at + h * vec2(1, -1)).r + texture2D(tEdge, at - h).r) * 0.25;
      line = smoothstep(0.30, 0.90, line) * (1.0 - smoothstep(0.004, 0.06, sp));
      if (line > 0.004) { vec2 r = one * 3.5; float around = max(max(lum(S(uv + r * vec2(1, 1))), lum(S(uv + r * vec2(-1, 1)))), max(lum(S(uv + r * vec2(1, -1))), lum(S(uv - r)))) * toneMappingExposure;
      sheet = mix(sheet, mix(PAPER * 0.80, BLACK * 0.75, smoothstep(0.012, 0.05, around)), line * mix(0.72, 1.0, smoothstep(0.012, 0.05, around))); }
      sheet *= 1.0 - 0.075 * (fibre - 0.35) - 0.05 * (dots - 0.5);
      vec3 glow = texture2D(tBloom, uv).rgb * uBloom; float halo = clamp(max(glow.r, max(glow.g, glow.b)) * 1.3, 0.0, 0.65);
      sheet = mix(sheet, clamp(glow / max(max(glow.r, max(glow.g, glow.b)), 1e-3), 0.0, 1.0) * 0.55 + 0.42, halo * (1.0 - mark.g));
      col = mix(sheet, col, clamp(max(max(mint, coral), mark.g), 0.0, 1.0));
    #else
      // AgX is flat by design, so give back contrast and saturation, then split the tones: one tint for the shadows, one for the lights
      col = mix(vec3(l), col, uSat * (1.0 + uWarm * smoothstep(0.02, 0.30, col.r - col.b)));
      // lamplight leaves a faint yellow on black metal and marble: take the faint part out, leave what is really gold and the lamps themselves
      float hi = max(col.r, max(col.g, col.b)), tint = (hi - min(col.r, min(col.g, col.b))) / max(hi, 1e-3); col = mix(col, l * vec3(0.98, 1.0, 1.035), uFill.z * room * smoothstep(0.0, 0.05, col.r - col.b) * (1.0 - smoothstep(0.18, 0.50, tint)) * (1.0 - smoothstep(0.88, 0.99, l)));
      col = clamp(col, 0.0, 1.0); vec3 sc = col * col * (3.0 - 2.0 * col); col = mix(col, sc, uContrast);
      col *= mix(uShade, uLight, smoothstep(0.02, 0.85, l));
      float dark = 1.0 - clamp(l, 0.0, 1.0); dark *= dark; col += uLift * dark * dark * dark;
    #endif
    l = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(col, vec3(l) * vec3(1.05, 0.86, 0.88), uHurt * 0.75);
    col = mix(col, vec3(0.42, 0.03, 0.08), uHurt * 0.55 * smoothstep(0.08, 0.8, r2));
    col = mix(col, uFadeColor, uFade);
    float n = ign(gl_FragCoord.xy + 5.588 * mod(floor(uTime * 60.0), 64.0)), m = ign(gl_FragCoord.yx + 9.123);
    gl_FragColor = vec4(col + (n + m - 1.0) / 255.0, 1.0);
  }`;

interface Grade { shade: [number, number, number]; light: [number, number, number]; sat: number; /** extra saturation of warm colours; below zero: gold lamps leave marble cream instead of yellow */ warm: number; contrast: number; bloom: number; knee: number; vignette: number; /** tint of the glow round warm lamps */ halo?: [number, number, number]; /** extra light in the dark: how much, and the brightness where half of it is left; then how much of a faint warm tint is taken out */ fill?: [number, number, number]; /** what black becomes */ lift?: [number, number, number]; /** beams from a sun in the picture */ rays?: number }
export const GRADES: Record<Look, Grade> = {
  bureau: { shade: [0.98, 0.985, 1.02], light: [1.015, 1.0, 0.98], sat: 1.0, warm: 0, contrast: 0.36, bloom: 0.17, knee: 1.35, vignette: 0.30 },
  meridian: { shade: [1.0, 1.0, 1.0], light: [0.99, 1.0, 1.015], sat: 1.02, warm: -0.10, contrast: 0.42, bloom: 0.25, knee: 1.0, vignette: 0.28, halo: [1.12, 0.92, 0.66], lift: [0.002, 0.002, 0.0025], rays: 1.0, fill: [1.4, 0.006, 0.55] },
  tidal: { shade: [0.82, 1.01, 1.07], light: [1.0, 1.005, 0.975], sat: 0.98, warm: 0.32, contrast: 0.30, bloom: 0.23, knee: 1.05, vignette: 0.40 },
  ink: { shade: [1, 1, 1], light: [1, 1, 1], sat: 1, warm: 0, contrast: 0, bloom: 0.42, knee: 0.35, vignette: 0.0 },
};

/** station: what each act changes in the grade, so that its light can be told from the others */
export const ACTS: Record<1 | 2 | 3 | 4, Partial<Grade>> = {
  1: { shade: [1.025, 1.0, 0.96], light: [1.0, 1.0, 0.995], halo: [1.07, 0.96, 0.82], fill: [1.8, 0.010, 0.35] },
  2: { shade: [1.045, 0.99, 0.92], light: [1.0, 1.0, 1.0], warm: 0, halo: [1.15, 0.90, 0.60], fill: [1.4, 0.006, 0.38] },
  3: { shade: [0.955, 1.02, 0.985], light: [0.99, 1.003, 1.0], halo: [1.02, 0.98, 0.88], fill: [1.5, 0.007, 0.60] },
  4: { shade: [0.965, 0.972, 1.07], light: [0.985, 0.99, 1.02], halo: [1.02, 0.98, 0.90], fill: [1.4, 0.006, 0.60] },
};

export class Post {
  /** the HDR scene target; only the lower left scale*size part is used */
  target!: WebGLRenderTarget;
  /** size in pixels of the drawn part */
  w = 1; h = 1;
  readonly fx = { speed: 0, pass: 0, turn: 0, fade: 0, hurt: 0, panX: 0, panY: 0, calm: 0 };
  /** where the sun stands in the picture (0..1) and how much of it counts; z = 0: none */
  readonly sun = new Vector3();
  readonly fadeColor = new Vector3(0, 0, 0);
  exposure = 1; bloomAmount = 1;
  private mips: WebGLRenderTarget[] = []; private ups: WebGLRenderTarget[] = [];
  private scene = new Scene(); private cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1); private tri: Mesh;
  private pre: ShaderMaterial; private down: ShaderMaterial; private up: ShaderMaterial; private final: ShaderMaterial; private print: ShaderMaterial; private edge: ShaderMaterial; private mark: ShaderMaterial; private rays: ShaderMaterial; private fill: ShaderMaterial; private steps: WebGLRenderTarget | null = null; private beams: WebGLRenderTarget | null = null; private lines: WebGLRenderTarget | null = null;
  private look: Look = 'bureau'; private act: 1 | 2 | 3 | 4 | 0 = 0; private samples = 4; private W = 0; private H = 0; private vp = new Vector4();

  constructor(private gl: WebGLRenderer) {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const mk = (fragmentShader: string, uniforms: Record<string, IUniform>) => new ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: NoBlending, toneMapped: false });
    const v2 = () => ({ value: new Vector2(1, 1) }), f = (v = 0) => ({ value: v }), t = () => ({ value: null }), v3 = () => ({ value: new Vector3() });
    this.pre = mk(PREFILTER, { tSrc: t(), uTexel: v2(), uScale: v2(), uMax: v2(), uExposure: f(1), uKnee: f(1.35), uOnlyRifts: f() });
    this.down = mk(DOWN, { tSrc: t(), uTexel: v2() });
    this.up = mk(UP, { tSrc: t(), tLow: t(), uTexel: v2(), uMix: f(1) });
    this.final = mk(FINAL, {
      tSrc: t(), tBloom: t(), uScale: v2(), uMax: v2(), uTexel: v2(), uBloom: f(), uTime: f(), uSpeed: f(), uPass: f(), uTool: f(), uCalm: f(), uPan: v2(), uTurn: f(), uFade: f(), uHurt: f(),
      uAspect: f(1), uVignette: f(), uSharp: f(), uFadeColor: { value: this.fadeColor }, uShade: v3(), uLight: v3(), uHalo: v3(), uLift: v3(), uFill: v3(), tRays: t(), uRays: f(), uSat: f(1), uContrast: f(), uWarm: f(), tEdge: t(), uOut: v2(), toneMappingExposure: f(1),
    });
    this.print = mk(FINAL, this.final.uniforms); this.print.defines = { INK: '' }; this.print.uniforms = this.final.uniforms;
    this.rays = mk(RAYS, { tSrc: t(), uSunAt: { value: this.sun }, uAspect: f(1) }); this.fill = mk(RAYS, { tSrc: t(), uSunAt: { value: this.sun }, uAspect: f(1) }); this.fill.defines.FILL = '';
    this.mark = new ShaderMaterial({ vertexShader: 'void main() { gl_Position = vec4(position.xy, 1.0, 1.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(8000.0); }', depthTest: true, depthFunc: GreaterDepth, depthWrite: false, blending: NoBlending, toneMapped: false });
    this.edge = mk(EDGE, { tSrc: t(), uLast: v2() });
    this.tri = new Mesh(g, this.pre); this.tri.frustumCulled = false; this.tri.matrixAutoUpdate = false; this.scene.add(this.tri); this.scene.matrixWorldAutoUpdate = false;
  }

  setLook(look: Look, act: 1 | 2 | 3 | 4 | 0 = 0) { this.look = look; this.act = act; if (look !== 'ink') { this.lines?.dispose(); this.lines = null; } }
  setQuality(q: Quality) { this.samples = q === 'low' ? 0 : q === 'medium' ? 2 : 4; const W = this.W, H = this.H; this.W = 0; if (W) this.setSize(W, H); }

  setSize(W: number, H: number) {
    if (W === this.W && H === this.H) return;
    this.W = W; this.H = H; this.free();
    this.target = new WebGLRenderTarget(W, H, {
      type: HalfFloatType, format: RGBAFormat, samples: this.samples, depthBuffer: true, stencilBuffer: true, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false,
      resolveDepthBuffer: false, resolveStencilBuffer: false,
    });
    let w = W >> 1, h = H >> 1;
    for (let i = 0; i < 7 && Math.min(w, h) >= 4; i++) {
      const o = { type: HalfFloatType, format: RGBAFormat, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false } as const;
      this.mips.push(new WebGLRenderTarget(w, h, o)); this.ups.push(new WebGLRenderTarget(w, h, o)); w >>= 1; h >>= 1;
    }
  }

  private real = 0; private tool = false;
  /** Bind and clear the HDR target for a picture of scale*size. Between begin and end every renderer.render call draws into it without resolving. */
  begin(scale: number) {
    this.tool = false; scale = Math.min(1, scale); // the target has no room for more
    this.w = Math.max(2, Math.round(this.W * scale)); this.h = Math.max(2, Math.round(this.H * scale));
    writeCode(this.gl, true); this.gl.setRenderTarget(this.target); this.gl.clear(true, true, true);
    this.real = this.target.samples; this.target.samples = 0; // keeps three from resolving after each nested render
  }
  /** Call right after the tool was drawn over a cleared depth buffer: where something lies in it now is the tool, and the speed blur leaves that alone. Without the call nothing is masked. */
  markTool() {
    this.tool = true; if (this.look === 'ink') return;
    const g = this.gl.getContext(); this.tri.material = this.mark; this.gl.state.buffers.color.setMask(true); g.colorMask(false, false, false, true); this.gl.render(this.scene, this.cam); writeCode(this.gl, true);
  }
  end() {
    this.target.samples = this.real; writeCode(this.gl, true);
    if (this.real > 0) {
      const g = this.gl.getContext() as WebGL2RenderingContext, p = (this.gl.properties as unknown as { get(o: object): { __webglFramebuffer: WebGLFramebuffer; __webglMultisampledFramebuffer: WebGLFramebuffer } }).get(this.target), st = this.gl.state;
      st.bindFramebuffer(g.READ_FRAMEBUFFER, p.__webglMultisampledFramebuffer); st.bindFramebuffer(g.DRAW_FRAMEBUFFER, p.__webglFramebuffer);
      g.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, g.COLOR_BUFFER_BIT, g.NEAREST);
      g.invalidateFramebuffer(g.READ_FRAMEBUFFER, [g.COLOR_ATTACHMENT0, g.DEPTH_STENCIL_ATTACHMENT]);
      st.bindFramebuffer(g.READ_FRAMEBUFFER, null); st.bindFramebuffer(g.DRAW_FRAMEBUFFER, null);
    }
  }

  private pass(m: ShaderMaterial, to: WebGLRenderTarget | null) {
    this.tri.material = m; this.gl.setRenderTarget(to);
    if (!to) { const c = this.gl.domElement; this.gl.state.viewport(this.vp.set(0, 0, c.width, c.height)); }
    this.gl.render(this.scene, this.cam);
  }

  /** Bloom and grade to the canvas (or `out`). */
  finish(time: number, out: WebGLRenderTarget | null = null) {
    this.gl.toneMapping = NoToneMapping;
    const { mips, ups } = this, look: Grade = this.look === 'meridian' && this.act ? { ...GRADES.meridian, ...ACTS[this.act] } : GRADES[this.look], ink = this.look === 'ink', sx = this.w / this.W, sy = this.h / this.H, tx = 1 / this.W, ty = 1 / this.H;
    const p = this.pre.uniforms; p.tSrc.value = this.target.texture; p.uTexel.value.set(tx, ty); p.uScale.value.set(sx, sy); p.uMax.value.set(sx - tx * 0.5, sy - ty * 0.5); p.uExposure.value = this.exposure; p.uKnee.value = look.knee; p.uOnlyRifts.value = ink ? 1 : 0;
    this.pass(this.pre, mips[0]);
    for (let i = 1; i < mips.length; i++) { this.down.uniforms.tSrc.value = mips[i - 1].texture; this.down.uniforms.uTexel.value.set(1 / mips[i - 1].width, 1 / mips[i - 1].height); this.pass(this.down, mips[i]); }
    let low = mips[mips.length - 1];
    for (let i = mips.length - 2; i >= 0; i--) {
      const u = this.up.uniforms; u.tSrc.value = mips[i].texture; u.tLow.value = low.texture; u.uTexel.value.set(1 / low.width, 1 / low.height); u.uMix.value = 0.92;
      this.pass(this.up, ups[i]); low = ups[i];
    }
    if (ink) {
      this.lines ??= new WebGLRenderTarget(this.W, this.H, { format: RGFormat, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false });
      this.lines.viewport.set(0, 0, this.w, this.h); const e = this.edge.uniforms; e.tSrc.value = this.target.texture; e.uLast.value.set(this.w - 1, this.h - 1); this.pass(this.edge, this.lines);
    }
    const beams = look.rays && this.sun.z > 0.001 && mips.length > 1 ? look.rays : 0;
    if (beams) {
      const quarter = () => new WebGLRenderTarget(mips[1].width, mips[1].height, { type: HalfFloatType, format: RGBAFormat, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false }); this.steps ??= quarter(); this.beams ??= quarter();
      this.rays.uniforms.tSrc.value = mips[1].texture; this.rays.uniforms.uAspect.value = this.fill.uniforms.uAspect.value = this.W / this.H; this.pass(this.rays, this.steps); this.fill.uniforms.tSrc.value = this.steps.texture; this.pass(this.fill, this.beams);
    }
    const u = this.final.uniforms, fx = this.fx; u.tRays.value = this.beams?.texture ?? null; u.uRays.value = beams; if (look.fill) u.uFill.value.fromArray(look.fill); else u.uFill.value.set(0, 1, 0); if (look.lift) u.uLift.value.fromArray(look.lift); else u.uLift.value.set(0, 0, 0); u.tEdge.value = this.lines?.texture ?? null; u.uOut.value.set(this.W, this.H);
    u.tSrc.value = this.target.texture; u.tBloom.value = low.texture; u.uScale.value.set(sx, sy); u.uMax.value.set(sx - tx * 0.5, sy - ty * 0.5); u.uTexel.value.set(tx, ty);
    u.uBloom.value = look.bloom * this.bloomAmount; u.uTime.value = time; u.uSpeed.value = fx.speed; u.uTool.value = this.tool ? 1 : 0; u.uPass.value = fx.pass; u.uTurn.value = fx.turn; u.uCalm.value = fx.calm; u.uPan.value.set(fx.panX, fx.panY); u.uFade.value = fx.fade; u.uHurt.value = fx.hurt;
    u.uAspect.value = this.W / this.H; u.uVignette.value = look.vignette; u.uSharp.value = sx < 0.98 ? 0.12 : 0; u.toneMappingExposure.value = this.exposure;
    u.uShade.value.fromArray(look.shade); u.uLight.value.fromArray(look.light); u.uWarm.value = look.warm; if (look.halo) u.uHalo.value.fromArray(look.halo); else u.uHalo.value.set(1, 1, 1); u.uSat.value = look.sat; u.uContrast.value = look.contrast;
    this.pass(ink ? this.print : this.final, out);
  }

  private free() { this.target?.dispose(); for (const t of [...this.mips, ...this.ups]) t.dispose(); this.mips = []; this.ups = []; this.lines?.dispose(); this.lines = null; this.steps?.dispose(); this.beams?.dispose(); this.steps = this.beams = null; }
  dispose() { this.free(); this.W = 0; this.tri.geometry.dispose(); for (const m of [this.pre, this.down, this.up, this.final, this.print, this.edge, this.rays, this.fill, this.mark]) m.dispose(); }
}
