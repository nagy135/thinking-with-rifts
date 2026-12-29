// HDR target, bloom and the final grade.
import {
  BufferAttribute, BufferGeometry, HalfFloatType, LinearFilter, Mesh, NoBlending, NoToneMapping, OrthographicCamera, RGBAFormat, Scene, ShaderMaterial,
  Vector2, Vector3, Vector4, WebGLRenderTarget, type IUniform, type WebGLRenderer,
} from 'three';
import type { Quality } from '../contracts';

const VERT = /* glsl */`varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const PREFILTER = /* glsl */`
  uniform sampler2D tSrc; uniform vec2 uTexel, uScale, uMax; uniform float uExposure; varying vec2 vUv;
  vec3 S(vec2 o) { return min(texture2D(tSrc, min(vUv * uScale + o * uTexel, uMax)).rgb * uExposure, vec3(40.0)); }
  float W(vec3 c) { return 1.0 / (1.0 + max(c.r, max(c.g, c.b))); }
  void main() {
    // four box groups with Karis weights: no fireflies from single bright pixels
    vec3 a = S(vec2(-1.0, -1.0)), b = S(vec2(1.0, -1.0)), c = S(vec2(-1.0, 1.0)), d = S(vec2(1.0, 1.0)), e = S(vec2(0.0));
    float wa = W(a), wb = W(b), wc = W(c), wd = W(d), we = W(e) * 2.0;
    vec3 col = (a * wa + b * wb + c * wc + d * wd + e * we) / (wa + wb + wc + wd + we);
    float l = max(col.r, max(col.g, col.b)), T = 1.35, K = 0.45;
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
const FINAL = /* glsl */`
  #include <tonemapping_pars_fragment>
  uniform sampler2D tSrc, tBloom; uniform vec2 uScale, uMax, uTexel;
  uniform float uBloom, uTime, uSpeed, uPass, uTurn, uFade, uHurt, uAspect, uVignette, uSharp;
  uniform vec3 uFadeColor, uLift, uGain; uniform float uSat, uContrast;
  varying vec2 vUv;
  vec3 S(vec2 uv) { return texture2D(tSrc, clamp(uv * uScale, uTexel * 0.5, uMax)).rgb; }
  float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  void main() {
    vec2 uv = vUv, c = uv - 0.5; float r2 = dot(c * vec2(uAspect, 1.0), c * vec2(uAspect, 1.0));
    // rift pass: a soft ripple that starts at the edge of vision; gravity turn: the picture leans and settles
    if (uPass > 0.001) uv += normalize(c + 1e-5) * sin(sqrt(r2) * 22.0 - uPass * 9.0) * 0.012 * uPass * smoothstep(0.05, 0.6, r2);
    if (uTurn > 0.001) { float s = sin(uTurn * 0.03 * r2 * 4.0), k = cos(uTurn * 0.03 * r2 * 4.0); vec2 q = (uv - 0.5) * vec2(uAspect, 1.0); q = mat2(k, s, -s, k) * q * (1.0 - 0.05 * uTurn * r2); uv = q / vec2(uAspect, 1.0) + 0.5; }
    vec3 col;
    float sp = uSpeed * smoothstep(0.04, 0.55, r2) + uPass * 0.35 * smoothstep(0.1, 0.7, r2);
    if (sp > 0.004) {
      float j = ign(gl_FragCoord.xy); vec3 acc = vec3(0.0); vec2 d = (uv - 0.5) * sp * 0.10;
      for (int i = 0; i < 8; i++) { float t = (float(i) + j) / 8.0; vec2 p = uv - d * t; acc += vec3(S(p + d * 0.05).r, S(p).g, S(p - d * 0.05).b); }
      col = acc / 8.0;
    } else {
      col = S(uv);
      if (uSharp > 0.0) { // light contrast-aware sharpening when the picture is upscaled
        vec2 t = uTexel / uScale; vec3 n = S(uv + vec2(0, t.y)), s = S(uv - vec2(0, t.y)), e = S(uv + vec2(t.x, 0)), w = S(uv - vec2(t.x, 0));
        vec3 lo = min(col, min(min(n, s), min(e, w))), hi = max(col, max(max(n, s), max(e, w)));
        col = clamp(col + (col * 4.0 - n - s - e - w) * uSharp, lo, hi);
      }
    }
    col = max(col, 0.0) * toneMappingExposure / 0.6;
    col += texture2D(tBloom, uv).rgb * uBloom;
    float vig = 1.0 - uVignette * smoothstep(0.12, 1.05, r2);
    col *= vig;
    // colour-true curve for surfaces and rift colours, with AgX mixed in for a softer roll-off of the lamps.
    // The includes multiply by the exposure again; divide it out so exposure lives in one place.
    col /= max(toneMappingExposure, 1e-4);
    col = mix(NeutralToneMapping(col * 0.8), AgXToneMapping(col), 0.35);
    col = pow(max(col, 0.0), vec3(1.0 / 2.2));
    // look: AgX is flat by design, so give back contrast and saturation, then tint shadows and lights per act
    float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(vec3(l), col, uSat);
    col = clamp(col, 0.0, 1.0); vec3 sc = col * col * (3.0 - 2.0 * col); col = mix(col, sc, uContrast);
    col = col * uGain + uLift * (1.0 - col) * (1.0 - col);
    l = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(col, vec3(l) * vec3(1.05, 0.86, 0.88), uHurt * 0.75);
    col = mix(col, vec3(0.42, 0.03, 0.08), uHurt * 0.55 * smoothstep(0.08, 0.8, r2));
    col = mix(col, uFadeColor, uFade);
    float n = ign(gl_FragCoord.xy + 5.588 * mod(floor(uTime * 60.0), 64.0)), m = ign(gl_FragCoord.yx + 9.123);
    gl_FragColor = vec4(col + (n + m - 1.0) / 255.0, 1.0);
  }`;

interface Look { lift: [number, number, number]; gain: [number, number, number]; sat: number; contrast: number; bloom: number }
const LOOKS: Record<1 | 2 | 3 | 4, Look> = {
  1: { lift: [0.000, 0.006, 0.014], gain: [1.0, 1.005, 1.01], sat: 1.08, contrast: 0.22, bloom: 0.16 },
  2: { lift: [0.010, 0.005, 0.004], gain: [1.02, 1.0, 0.975], sat: 1.1, contrast: 0.28, bloom: 0.19 },
  3: { lift: [0.002, 0.010, 0.008], gain: [1.01, 1.01, 0.97], sat: 1.05, contrast: 0.24, bloom: 0.18 },
  4: { lift: [0.006, 0.002, 0.018], gain: [1.0, 0.99, 1.03], sat: 1.12, contrast: 0.30, bloom: 0.24 },
};

export class Post {
  /** the HDR scene target; only the lower left scale*size part is used */
  target!: WebGLRenderTarget;
  /** size in pixels of the drawn part */
  w = 1; h = 1;
  readonly fx = { speed: 0, pass: 0, turn: 0, fade: 0, hurt: 0, vignette: 0.34 };
  readonly fadeColor = new Vector3(0, 0, 0);
  exposure = 1; bloomAmount = 1;
  private mips: WebGLRenderTarget[] = []; private ups: WebGLRenderTarget[] = [];
  private scene = new Scene(); private cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1); private tri: Mesh;
  private pre: ShaderMaterial; private down: ShaderMaterial; private up: ShaderMaterial; private final: ShaderMaterial;
  private look: Look = LOOKS[1]; private samples = 4; private W = 0; private H = 0; private vp = new Vector4();

  constructor(private gl: WebGLRenderer) {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const mk = (fragmentShader: string, uniforms: Record<string, IUniform>) => new ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: NoBlending, toneMapped: false });
    const v2 = () => ({ value: new Vector2(1, 1) }), f = (v = 0) => ({ value: v }), t = () => ({ value: null }), v3 = () => ({ value: new Vector3() });
    this.pre = mk(PREFILTER, { tSrc: t(), uTexel: v2(), uScale: v2(), uMax: v2(), uExposure: f(1) });
    this.down = mk(DOWN, { tSrc: t(), uTexel: v2() });
    this.up = mk(UP, { tSrc: t(), tLow: t(), uTexel: v2(), uMix: f(1) });
    this.final = mk(FINAL, {
      tSrc: t(), tBloom: t(), uScale: v2(), uMax: v2(), uTexel: v2(), uBloom: f(), uTime: f(), uSpeed: f(), uPass: f(), uTurn: f(), uFade: f(), uHurt: f(),
      uAspect: f(1), uVignette: f(), uSharp: f(), uFadeColor: { value: this.fadeColor }, uLift: v3(), uGain: v3(), uSat: f(1), uContrast: f(), toneMappingExposure: f(1),
    });
    this.tri = new Mesh(g, this.pre); this.tri.frustumCulled = false; this.tri.matrixAutoUpdate = false; this.scene.add(this.tri); this.scene.matrixWorldAutoUpdate = false;
  }

  setAct(act: 1 | 2 | 3 | 4) { this.look = LOOKS[act]; }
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

  private real = 0;
  /** Bind and clear the HDR target for a picture of scale*size. Between begin and end every renderer.render call draws into it without resolving. */
  begin(scale: number) {
    this.w = Math.max(2, Math.round(this.W * scale)); this.h = Math.max(2, Math.round(this.H * scale));
    this.gl.setRenderTarget(this.target); this.gl.clear(true, true, true);
    this.real = this.target.samples; this.target.samples = 0; // keeps three from resolving after each nested render
  }
  end() {
    this.target.samples = this.real;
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
    const { mips, ups, look } = this, sx = this.w / this.W, sy = this.h / this.H, tx = 1 / this.W, ty = 1 / this.H;
    const p = this.pre.uniforms; p.tSrc.value = this.target.texture; p.uTexel.value.set(tx, ty); p.uScale.value.set(sx, sy); p.uMax.value.set(sx - tx * 0.5, sy - ty * 0.5); p.uExposure.value = this.exposure;
    this.pass(this.pre, mips[0]);
    for (let i = 1; i < mips.length; i++) { this.down.uniforms.tSrc.value = mips[i - 1].texture; this.down.uniforms.uTexel.value.set(1 / mips[i - 1].width, 1 / mips[i - 1].height); this.pass(this.down, mips[i]); }
    let low = mips[mips.length - 1];
    for (let i = mips.length - 2; i >= 0; i--) {
      const u = this.up.uniforms; u.tSrc.value = mips[i].texture; u.tLow.value = low.texture; u.uTexel.value.set(1 / low.width, 1 / low.height); u.uMix.value = 0.92;
      this.pass(this.up, ups[i]); low = ups[i];
    }
    const u = this.final.uniforms, fx = this.fx;
    u.tSrc.value = this.target.texture; u.tBloom.value = low.texture; u.uScale.value.set(sx, sy); u.uMax.value.set(sx - tx * 0.5, sy - ty * 0.5); u.uTexel.value.set(tx, ty);
    u.uBloom.value = look.bloom * this.bloomAmount; u.uTime.value = time; u.uSpeed.value = fx.speed; u.uPass.value = fx.pass; u.uTurn.value = fx.turn; u.uFade.value = fx.fade; u.uHurt.value = fx.hurt;
    u.uAspect.value = this.W / this.H; u.uVignette.value = fx.vignette; u.uSharp.value = sx < 0.98 ? 0.12 : 0; u.toneMappingExposure.value = this.exposure;
    u.uLift.value.fromArray(look.lift); u.uGain.value.fromArray(look.gain); u.uSat.value = look.sat; u.uContrast.value = look.contrast;
    this.pass(this.final, out);
  }

  private free() { this.target?.dispose(); for (const t of [...this.mips, ...this.ups]) t.dispose(); this.mips = []; this.ups = []; }
  dispose() { this.free(); this.W = 0; this.tri.geometry.dispose(); for (const m of [this.pre, this.down, this.up, this.final]) m.dispose(); }
}
