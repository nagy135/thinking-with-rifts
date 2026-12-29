// Everything made of light: lasers, sparks, bridges, funnels, curtains, plumb motes, acid, blob shadows.
// Each kind is one instanced draw call. Output is premultiplied: rgb adds light, alpha hides what is behind.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CustomBlending, AddEquation, OneFactor, OneMinusSrcAlphaFactor, CylinderGeometry, DataTexture, DoubleSide, FrontSide, DynamicDrawUsage, Group,
  InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Mesh, PlaneGeometry, RedFormat, ShaderMaterial, Vector3, Vector4, type Side,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { LevelBuilder } from '../../level/builder';
import type { BeamSeg } from '../../sim/state';
import { FOG_PARS, fogUniforms } from '../static/probe';
import { clock } from './material';

export const COL = { mint: new Color('#2ff3c0'), coral: new Color('#ff3d81'), amber: new Color('#ffb347'), white: new Color('#ffffff'), laser: new Color('#ff5320'), flow: new Color('#4aa3ff'), back: new Color('#ff9a3d'), red: new Color('#ff3018') };

const VERT = `#include <common>
varying vec3 vWpos; uniform float uClock;`;
const FRAG = `#include <common>
varying vec3 vWpos; uniform float uClock;
${FOG_PARS}
float h11(float p) { p = fract(p * .1031); p *= p + 33.33; return fract(p * (p + p)); }
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n21(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
void emit(vec3 rgb, float a) { float k = 1. - fogAmount(vWpos); rgb *= k; a *= k;
  gl_FragColor = vec4(rgb, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const PROJ = `vec4 mvPosition = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mvPosition; vWpos = p;`;

function mat(vs: string, fs: string, side: Side = DoubleSide, extra: Record<string, { value: unknown }> = {}) {
  const m = new ShaderMaterial({ vertexShader: `${VERT}\n${vs}`, fragmentShader: `${FRAG}\n${fs}`, uniforms: { ...fogUniforms, ...extra }, transparent: true, depthWrite: false, side });
  m.blending = CustomBlending; m.blendEquation = AddEquation; m.blendSrc = OneFactor; m.blendDst = OneMinusSrcAlphaFactor; m.premultipliedAlpha = true;
  m.uniforms.uClock = clock;
  return m;
}

/** instanced mesh with named float attributes; `count` grows on demand */
class Inst {
  readonly geo = new InstancedBufferGeometry(); readonly mesh: Mesh;
  private a: Record<string, InstancedBufferAttribute> = {}; n = 0; private cap = 0;
  constructor(base: BufferGeometry, private spec: Record<string, number>, m: ShaderMaterial, order: number, private dyn = true) {
    this.geo.index = base.index; for (const k in base.attributes) this.geo.setAttribute(k, base.attributes[k]);
    this.grow(8); this.geo.instanceCount = 0;
    this.mesh = new Mesh(this.geo, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.visible = false;
  }
  private grow(cap: number) {
    for (const k in this.spec) {
      const at = new InstancedBufferAttribute(new Float32Array(cap * this.spec[k]), this.spec[k]); if (this.dyn) at.setUsage(DynamicDrawUsage);
      if (this.a[k]) (at.array as Float32Array).set(this.a[k].array as Float32Array);
      this.a[k] = at; this.geo.setAttribute(k, at);
    }
    if (this.cap) { this.geo.dispose(); }
    this.cap = cap;
  }
  begin() { this.n = 0; }
  next(): number { if (this.n >= this.cap) this.grow(this.cap * 2); return this.n++; }
  v3(k: string, i: number, v: { x: number; y: number; z: number }) { const d = this.a[k].array as Float32Array, s = this.spec[k]; d[i * s] = v.x; d[i * s + 1] = v.y; d[i * s + 2] = v.z; }
  f(k: string, i: number, c: number, x: number) { (this.a[k].array as Float32Array)[i * this.spec[k] + c] = x; }
  end() { this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; if (this.n) for (const k in this.a) this.a[k].needsUpdate = true; }
}

const LASER_V = `attribute vec3 iA, iB; attribute vec4 iC; varying vec2 vQ; varying vec3 vC; varying float vS, vW;
void main() { vec3 ax = iB - iA; float len = length(ax); ax /= max(len, 1e-4); vec3 p = mix(iA, iB, uv.y);
  vec3 s = normalize(cross(ax, cameraPosition - p) + 1e-6); p += s * position.x * 2. * abs(iC.w); vW = iC.w; vQ = vec2(position.x * 2., uv.y); vC = iC.rgb; vS = uv.y * len; ${PROJ} }`;
const LASER_F = `varying vec2 vQ; varying vec3 vC; varying float vS, vW;
void main() { float r = abs(vQ.x);
  if (vW < 0.) { float b = exp(-r * r * 5.) * (1. - r * r), f = pow(1. - vQ.y, 1.4) * smoothstep(0., .02, vQ.y), l = exp(-r * r * 90.); emit(vC * f * (b * .35 + l * 1.1) * (.9 + .1 * sin(vS * 3. - uClock * 4.)), f * b * .22); return; } float core = exp(-r * r * 420.), halo = exp(-r * 7.) * (1. - r); 
  float fl = .85 + .15 * sin(vS * 9. - uClock * 40.) * sin(vS * 2.3 + uClock * 13.); emit(vec3(1., .9, .8) * core * 5. + vC * (halo * .55 * fl + exp(-r * r * 90.) * 2.2), clamp(core + exp(-r * r * 90.) * .6 + halo * .3, 0., 1.)); }`;

const GLOW_V = `attribute vec4 iP; attribute vec4 iC; varying vec2 vQ; varying vec4 vC;
void main() { vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 p = iP.xyz + normalize(cameraPosition - iP.xyz) * .06 + (r * position.x + u * position.y) * 2. * iP.w; vQ = position.xy * 2.; vC = iC; ${PROJ} }`;
const GLOW_F = `varying vec2 vQ; varying vec4 vC;
void main() { float r = length(vQ); if (r > 1.) discard; float a = atan(vQ.y, vQ.x); float st = pow(.5 + .5 * sin(a * 5. + uClock * 7. + sin(a * 3. - uClock * 11.) * 2.), 6.);
  float g = exp(-r * r * 60.) * 5. + exp(-r * 6.) * (1. - r) * (1.2 + st * vC.a); emit(vC.rgb * g + exp(-r * r * 160.) * 6., 0.); }`;

const SPARK_V = `attribute vec3 iP, iN; attribute vec4 iC; attribute float iS; varying vec3 vC; varying vec2 vQ;
float hh(float x) { return fract(sin(x * 91.17) * 43758.5); }
void main() { float t = fract(uClock * (1.3 + hh(iS)) + hh(iS + 3.)), k = floor(uClock * (1.3 + hh(iS)) + hh(iS + 3.)) + iS * 7.;
  vec3 d = normalize(vec3(hh(k), hh(k + 1.), hh(k + 2.)) * 2. - 1.); d = normalize(d + iN * 1.1); float sp = .7 + 1.6 * hh(k + 5.);
  vec3 c = iP + iN * .02 + d * sp * t * .45 + vec3(0., -1., 0.) * t * t * .5, vel = normalize(d * sp * .45 + vec3(0., -1., 0.) * t);
  vec3 s = normalize(cross(vel, cameraPosition - c)); vec3 p = c + s * position.x * .016 * (1. - t) + vel * position.y * .11 * (1. - t); vC = iC.rgb * (1. - t); vQ = position.xy * 2.; ${PROJ} }`;
const SPARK_F = `varying vec3 vC; varying vec2 vQ; void main() { emit((vC * 5. + vec3(1.2, .9, .6) * dot(vC, vec3(.4))) * (1. - abs(vQ.x)) * (1. - vQ.y * vQ.y), 0.); }`;

const BRIDGE_V = `attribute vec3 iA, iD, iW; attribute vec4 iL; varying vec3 vQ; varying vec4 vL; varying vec3 vNo, vVi;
void main() { vec3 n = cross(iD, iW); vec3 p = iA + iW * position.x * 1.4 + n * position.y * .07 + iD * (position.z + .5) * iL.x;
  vQ = vec3(position.x * 1.4, position.y * 2., (position.z + .5) * iL.x + iL.y); vL = iL; vNo = iW * normal.x + n * normal.y + iD * normal.z; vVi = cameraPosition - p; ${PROJ} }`;
const BRIDGE_F = `varying vec3 vQ; varying vec4 vL; varying vec3 vNo, vVi;
float thread(float x, float w) { float f = abs(fract(x) - .5) * 2.; float aa = fwidth(x) * 2.; return mix(smoothstep(1. - w - aa, 1. - w + aa, f), w, clamp(aa * 1.1 - .2, 0., 1.)); }
void main() { float s = vQ.z, x = vQ.x, tip = vL.z; if (s > tip) discard; vec3 mint = vec3(.028, .9, .53);
  float fr = pow(1. - abs(dot(normalize(vNo), normalize(vVi))), 2.);
  float edge = smoothstep(.05, .0, .7 - abs(x)); float rail = smoothstep(.012, .0, abs(.62 - abs(x)));
  // plain weave: warp runs along the bridge, weft across, alternately on top
  float u = x / .14, v = (s - uClock * .9) / .14; float chk = mod(floor(u) + floor(v), 2.);
  float warp = thread(u, .34) * mix(.45, 1., chk), weft = thread(v, .34) * mix(1., .45, chk);
  float wave = pow(.5 + .5 * sin(s * 1.6 - uClock * 5.), 8.); float head = smoothstep(.8, 0., tip - s) * step(tip, vL.w - .02);
  float w = max(warp, weft); vec3 c = mint * (.09 + w * .19 + wave * .16 * (.4 + w)) + vec3(.35, .5, .45) * w * w * (.14 + .22 * wave) + mint * fr * .2 + vec3(.3, 1., .72) * (edge * 1. + rail * .35 + head * 2.5);
  emit(c, .34 + .26 * w + .35 * edge); }`;

const FUNNEL_V = `attribute float aR; attribute vec3 iA, iD; attribute vec4 iL; attribute float iF; varying vec3 vQ; varying float vR, vF; varying vec3 vNo, vVi; varying vec4 vL;
void main() { vec3 up = abs(iD.y) > .9 ? vec3(1., 0., 0.) : vec3(0., 1., 0.); vec3 x = normalize(cross(up, iD)), y = cross(iD, x); 
  float a = atan(position.y, position.x); vec3 o = x * cos(a) + y * sin(a); vec3 p = iA + o * aR + iD * (position.z + .5) * iL.x;
  vQ = vec3(cos(a), (position.z + .5) * iL.x + iL.y, sin(a)); vR = aR; vF = iF; vNo = o; vVi = cameraPosition - p; vL = iL; ${PROJ} }`;
const FUNNEL_F = `varying vec3 vQ; varying float vR, vF; varying vec3 vNo, vVi; varying vec4 vL;
void main() { float s = vQ.y; if (s > vL.z) discard; float a = atan(vQ.z, vQ.x) / 6.2831853; float dir = vF; vec3 fwd = vec3(.045, .29, 1.), rev = vec3(1., .27, .035); vec3 base = mix(rev, fwd, step(0., dir));
  float ph = s * .55 - uClock * 2.2 * dir; float inner = step(vR, .7);
  float k = a * (inner > .5 ? 3. : 5.) + (inner > .5 ? -ph : ph) * .8 * dir; float f = abs(fract(k) - .5) * 2.; vec2 g = vec2(dFdx(k), dFdy(k)); g -= floor(g + .5); float aa = min(length(g), .5); 
  float th = smoothstep(.94 - aa * 2.5, .99, f) * mix(1., .35, clamp(aa * 4., 0., 1.)); float soft = pow(f, 5.);
  // pulses with a pointed head travel with the flow
  float pz = s - uClock * 4. * dir; float cell = fract(pz / 2.4 * dir); float pulse = pow(cell, 4.) * smoothstep(1., .9, cell);
  float nv = abs(dot(normalize(vNo), normalize(vVi))); float rim = pow(1. - nv, 2.5);
  float fade = smoothstep(0., .5, s) * smoothstep(0., .4, vL.z - s + .4);
  float near = smoothstep(.2, 3.5, length(vVi)); th *= near; // calm while riding inside
  vec3 c = base * (.035 + rim * .13 + soft * .05 + th * (.2 + 1.1 * pulse)) + vec3(.7, .85, 1.) * th * pulse * pulse * .35;
  emit(c * fade * mix(1., .45, inner), (.05 + .16 * rim + .18 * th) * fade * mix(1., .35, inner)); }`;

const FIELD_V = `attribute vec3 iP, iU, iV; attribute vec4 iK; varying vec2 vQ; varying vec2 vH; varying vec4 vK;
void main() { vec3 p = iP + iU * position.x * 2. + iV * position.y * 2.; vH = vec2(length(iU), length(iV)); vQ = position.xy * 2. * vH; vK = iK; ${PROJ} }`;
const FIELD_F = `varying vec2 vQ; varying vec2 vH; varying vec4 vK;
float line(float x, float w) { float f = abs(fract(x) - .5); float aa = fwidth(x); return mix(smoothstep(w + aa, w, f), w * 2., clamp(aa * 1.5 - .3, 0., 1.)); }
void main() { vec2 q = vQ; vec2 e = vH - abs(q); float edge = exp(-min(e.x, e.y) * 9.); vec3 c = vec3(0.); float al = 0.; float t = uClock;
  if (vK.x > .5) { // rift curtain: amber cloth, warp threads swaying in slow folds
    vec2 w = q + vec2(sin(q.y * 1.7 + t * .9) * .06 + sin(q.y * 4.1 - t * 1.3) * .02, 0.); float fold = .5 + .5 * sin(w.x * 5.2 + sin(q.y * .8 + t * .5) * 1.5 + t * .6);
    float wp = line(w.x * 9., .1), wf = line(q.y * 9. + t * .35, .07); float sh = pow(.5 + .5 * sin(q.y * 1.3 - t * 2.1 + w.x * .7), 10.);
    c += vec3(1., .42, .06) * .8 * (.06 + .16 * fold + wp * (.1 + .42 * fold * (.35 + sh)) + wf * .06 + edge * .7 + sh * .1); al = max(al, .22 + .2 * fold + .2 * wp); }
  if (vK.y > .5) { // cube curtain: cold white, rows of falling stitches
    vec2 g = vec2(q.x * 4., q.y * 2.5 + t * 1.6 * (1. + 0.4 * h11(floor(q.x * 4.)))); vec2 id = floor(g), f = fract(g) - .5; float on = step(.35, h21(id));
    float st = smoothstep(.07, .02, abs(f.x)) * smoothstep(.36, .28, abs(f.y)) * on; float tw = .5 + .5 * sin(t * 3. + h21(id) * 30.);
    c += vec3(.72, .88, 1.) * (.05 + st * (.7 + .7 * tw) + edge * .8 + .05 * n21(q * 3. + t)); al = max(al, .24 + .5 * st); }
  if (vK.z > .5) { // solid wall: dense glowing diamond lattice
    vec2 d = vec2(q.x + q.y, q.x - q.y) * 3.2; float l = max(line(d.x, .07), line(d.y, .07)); vec2 id = floor(d + .5); float nd = smoothstep(.22, .1, length(fract(d + .5) - .5)); float pul = pow(.5 + .5 * sin(h21(floor(d)) * 6.28 + t * 2.), 3.);
    vec3 b = vK.x > .5 ? vec3(1., .4, .06) : vec3(.35, .5, 1.); c += b * (.12 + l * .55 + pul * .14 + edge * .9 + nd * .5); al = max(al, .55 + .25 * l); }
  emit(c * vK.w, al * vK.w); }`;

const MOTE_V = `attribute vec3 iMin, iSize, iDown; attribute vec4 iS; varying vec2 vQ; varying float vA;
void main() { vec3 ab = abs(iDown); float len = dot(iSize, ab); float sp = .5 + .7 * iS.w; float t = fract(iS.z + uClock * sp / len); vec3 sd = iDown.y != 0. ? vec3(iS.x, 0., iS.y) : iDown.x != 0. ? vec3(0., iS.x, iS.y) : vec3(iS.x, iS.y, 0.);
  vec3 c = iMin + iSize * sd + max(-iDown, 0.) * len + iDown * t * len; float L = .22 + .3 * iS.w; vec3 s = normalize(cross(iDown, cameraPosition - c) + 1e-6);
  vec3 p = c + s * position.x * .07 + iDown * position.y * L; vQ = position.xy * 2.; vA = smoothstep(0., .12, t) * smoothstep(1., .85, t); ${PROJ} }`;
const MOTE_F = `varying vec2 vQ; varying float vA;
void main() { float x = abs(vQ.x), y = vQ.y; float str = smoothstep(.14, 0., x) * smoothstep(-1., .5, y) * step(y, .62) * .5; float b = (y - .6) / .4; float wd = b > 0. ? (b < .3 ? smoothstep(0., .3, b) : 1. - (b - .3) / .7) * .9 : 0.; float bob = smoothstep(wd, wd - .25, x) * step(.01, wd);
  emit(vec3(1., .78, .42) * (str + bob * 1.6) * vA, (bob * .4 + str * .1) * vA); }`;

const SHADOW_V = `attribute vec4 iP; attribute vec4 iN; varying vec2 vQ; varying float vA;
void main() { vec3 n = iN.xyz; vec3 a = abs(n.y) > .9 ? vec3(1., 0., 0.) : vec3(0., 1., 0.); vec3 u = normalize(cross(a, n)), v = cross(n, u); vec3 p = iP.xyz + n * .012 + (u * position.x + v * position.y) * 2. * iP.w; vQ = position.xy * 2.; vA = iN.w; ${PROJ} }`;
const SHADOW_F = `varying vec2 vQ; varying float vA; void main() { float r = length(vQ); float a = smoothstep(1., .15, r); a *= a; if (vA < 0.) emit(vec3(.1, .75, .5) * a * -vA, 0.); else emit(vec3(0.), a * vA); }`;

const ACID_V = `varying vec3 vP; void main() { vec3 p = (modelMatrix * vec4(position, 1.)).xyz; vP = p; ${PROJ} }`;
const ACID_F = `varying vec3 vP; uniform sampler2D uShore; uniform vec4 uRect;
float hgt(vec2 p) { float t = uClock; return n21(p * .8 + vec2(t * .13, t * .07)) + .55 * n21(p * 1.9 - vec2(t * .17, -t * .11)) + .22 * n21(p * 4.7 + vec2(-t * .3, t * .26)); }
float vein(vec2 p) { float t = uClock * .12; vec2 w = vec2(n21(p * .7 + t), n21(p * .7 - t + 9.)) * 1.6; float a = abs(n21(p * 1.1 + w + t) * 2. - 1.), b = abs(n21(p * 2.3 - w - t * 1.4) * 2. - 1.); return pow(1. - a, 9.) + .5 * pow(1. - b, 11.); }
void main() { vec2 p = vP.xz; float e = .06; float h = hgt(p); vec3 n = normalize(vec3(h - hgt(p + vec2(e, 0.)), e * 3.2, h - hgt(p + vec2(0., e)))); vec3 V = normalize(cameraPosition - vP); if (!gl_FrontFacing) n.y *= -1.;
  float f = .03 + .97 * pow(1. - clamp(dot(n, V), 0., 1.), 5.); float d = texture2D(uShore, (p - uRect.xy) / uRect.zw).r * 2.;
  float ve = vein(p + n.xz * .5); vec3 deep = vec3(.035, .085, .004), lime = vec3(.42, .95, .04);
  float wob = n21(p * 5. + uClock * .5) * .16; float foam = smoothstep(.34, .12, d + wob - .08) * (.55 + .45 * n21(p * 14. - uClock * .4)) + .5 * smoothstep(.04, .0, abs(d - .5 - .07 * sin(uClock * .8) - wob));
  vec2 bc = p * 1.7; vec2 bi = floor(bc); float bh = h21(bi); float bt = fract(uClock * .35 + bh); float br = length(fract(bc) - .5 - (vec2(h21(bi + 7.), h21(bi + 3.)) - .5) * .5); float bub = step(.72, bh) * smoothstep(.03, .0, abs(br - bt * .16)) * (1. - bt);
  vec3 R = reflect(-V, n); float sky = smoothstep(-.1, .9, R.y); vec3 c = deep * (1.2 + h) + lime * (ve * .75 + .07 + .16 * h) + vec3(.75, 1., .35) * foam * .75 + lime * bub * 1.3 + mix(vec3(.05, .09, .04), vec3(.55, .65, .55), sky) * f;
  c += vec3(1., 1., .8) * pow(max(dot(R, normalize(vec3(.3, .8, .2))), 0.), 180.) * 1.5;
  c = applyFog(c, vWpos);
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const quad = () => new PlaneGeometry(1, 1);
const tubes = () => mergeGeometries([1, .66, .3].map((r, i) => {
  const g = new CylinderGeometry(1, 1, 1, [40, 28, 14][i], 1, true); g.rotateX(Math.PI / 2); g.deleteAttribute('uv');
  g.setAttribute('aR', new BufferAttribute(new Float32Array(g.attributes.position.count).fill(r), 1)); return g;
}))!;

export class Fx {
  readonly group = new Group();
  private lasers = new Inst(quad(), { iA: 3, iB: 3, iC: 4 }, mat(LASER_V, LASER_F), 20);
  private glows = new Inst(quad(), { iP: 4, iC: 4 }, mat(GLOW_V, GLOW_F), 21);
  private sparks = new Inst(quad(), { iP: 3, iN: 3, iC: 4, iS: 1 }, mat(SPARK_V, SPARK_F), 22);
  private bridges = new Inst(new BoxGeometry(1, 1, 1), { iA: 3, iD: 3, iW: 3, iL: 4 }, mat(BRIDGE_V, BRIDGE_F, DoubleSide), 12);
  private funnels = new Inst(tubes(), { iA: 3, iD: 3, iL: 4, iF: 1 }, mat(FUNNEL_V, FUNNEL_F), 14);
  private fields = new Inst(quad(), { iP: 3, iU: 3, iV: 3, iK: 4 }, mat(FIELD_V, FIELD_F), 16);
  private motes = new Inst(quad(), { iMin: 3, iSize: 3, iDown: 3, iS: 4 }, mat(MOTE_V, MOTE_F), 18);
  private shadows = new Inst(quad(), { iP: 4, iN: 4 }, mat(SHADOW_V, SHADOW_F, FrontSide), 1);
  private all = [this.lasers, this.glows, this.sparks, this.bridges, this.funnels, this.fields, this.shadows];
  private pools: Mesh[] = [];
  constructor() { this.group.add(this.motes.mesh); for (const i of this.all) this.group.add(i.mesh); }
  begin() { for (const i of this.all) i.begin(); }
  end() { for (const i of this.all) i.end(); }
  /** motes never change between frames, so they are only rebuilt when a plumb field switches */
  setPlumbs(f: () => void) { this.motes.begin(); f(); this.motes.end(); }

  laser(a: Vector3, b: Vector3, c: Color, width = .16) { const L = this.lasers, i = L.next(); L.v3('iA', i, a); L.v3('iB', i, b); L.v3('iC', i, { x: c.r, y: c.g, z: c.b }); L.f('iC', i, 3, width); }
  /** soft vertical light */
  column(a: Vector3, b: Vector3, c: Color, width: number, k: number) { const L = this.lasers, i = L.next(); L.v3('iA', i, a); L.v3('iB', i, b); L.v3('iC', i, { x: c.r * k, y: c.g * k, z: c.b * k }); L.f('iC', i, 3, -width); }
  /** mint light falling out of the open lift */
  spill(p: Vector3, n: Vector3, size: number, k: number) { this.shadow(p, n, size, -k); }
  glow(p: Vector3, c: Color, size: number, star = 0, k = 1) { const L = this.glows, i = L.next(); L.v3('iP', i, p); L.f('iP', i, 3, size); L.v3('iC', i, { x: c.r * k, y: c.g * k, z: c.b * k }); L.f('iC', i, 3, star); }
  spray(p: Vector3, n: Vector3, c: Color, count = 10) { const L = this.sparks; for (let q = 0; q < count; q++) { const i = L.next(); L.v3('iP', i, p); L.v3('iN', i, n); L.v3('iC', i, { x: c.r, y: c.g, z: c.b }); L.f('iS', i, 0, i * 1.37 + 1); } }
  bridge(s: BeamSeg, len: number, offset: number, tip: number, total: number) { const L = this.bridges, i = L.next(); L.v3('iA', i, s.from); L.v3('iD', i, s.dir); L.v3('iW', i, s.side); L.f('iL', i, 0, len); L.f('iL', i, 1, offset); L.f('iL', i, 2, tip); L.f('iL', i, 3, total); }
  funnel(s: BeamSeg, len: number, offset: number, tip: number, flow: number) { const L = this.funnels, i = L.next(); L.v3('iA', i, s.from); L.v3('iD', i, s.dir); L.f('iL', i, 0, len); L.f('iL', i, 1, offset); L.f('iL', i, 2, tip); L.f('iL', i, 3, 0); L.f('iF', i, 0, flow); }
  field(p: Vector3, u: Vector3, v: Vector3, rifts: boolean, cubes: boolean, solid: boolean, t: number) { const L = this.fields, i = L.next(); L.v3('iP', i, p); L.v3('iU', i, u); L.v3('iV', i, v); L.f('iK', i, 0, +rifts); L.f('iK', i, 1, +cubes); L.f('iK', i, 2, +solid); L.f('iK', i, 3, t); }
  plumb(min: Vector3, size: Vector3, down: Vector3, count: number, seed: number) { const L = this.motes; const h = (x: number) => { const s = Math.sin(x * 127.1 + seed * 311.7) * 43758.5453; return s - Math.floor(s); };
    for (let q = 0; q < count; q++) { const i = L.next(); L.v3('iMin', i, min); L.v3('iSize', i, size); L.v3('iDown', i, down); L.f('iS', i, 0, h(q)); L.f('iS', i, 1, h(q + .33)); L.f('iS', i, 2, h(q + .57)); L.f('iS', i, 3, h(q + .81)); } }
  shadow(p: Vector3, n: Vector3, size: number, k: number) { const L = this.shadows, i = L.next(); L.v3('iP', i, p); L.f('iP', i, 3, size); L.v3('iN', i, n); L.f('iN', i, 3, k); }

  /** liquid surface at the top of a box, with a distance-to-shore texture from the level grid */
  pool(level: LevelBuilder, min: readonly number[], max: readonly number[]) {
    const w = max[0] - min[0], d = max[2] - min[2], y = max[1], R = 4, nx = Math.max(2, Math.min(512, Math.ceil(w * R))), nz = Math.max(2, Math.min(512, Math.ceil(d * R))), out = new Uint8Array(nx * nz), cy = Math.floor(y - .02);
    const solid = (x: number, z: number) => level.isSolid(Math.floor(x), cy, Math.floor(z)) || level.brushes.some((b) => b.kind === 'box' && x > b.min[0] && x < b.max[0] && z > b.min[2] && z < b.max[2] && y > b.min[1] && y < b.max[1] + .02);
    const blk = new Uint8Array((nx + 16) * (nz + 16));
    for (let j = 0; j < nz + 16; j++) for (let i = 0; i < nx + 16; i++) blk[i + j * (nx + 16)] = +solid(min[0] + (i - 7.5) / nx * w, min[2] + (j - 7.5) / nz * d);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { let best = 64; for (let b = -8; b <= 8; b++) for (let a = -8; a <= 8; a++) if (a * a + b * b < best) { const I = i + a + 8, J = j + b + 8; if (I >= 0 && J >= 0 && I < nx + 16 && J < nz + 16 && blk[I + J * (nx + 16)]) best = a * a + b * b; } out[i + j * nx] = Math.min(255, Math.max(0, Math.sqrt(best) - .5) / R / 2 * 255); }
    const t = new DataTexture(out, nx, nz, RedFormat); t.minFilter = t.magFilter = LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
    const m = mat(ACID_V, ACID_F, DoubleSide, { uShore: { value: t }, uRect: { value: new Vector4(min[0], min[2], w, d) } });
    m.transparent = false; m.depthWrite = true;
    const g = new PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); g.translate((min[0] + max[0]) / 2, y - .03, (min[2] + max[2]) / 2);
    const mesh = new Mesh(g, m); mesh.renderOrder = 0; this.pools.push(mesh); this.group.add(mesh);
  }
  dispose() {
    for (const i of [...this.all, this.motes]) { i.geo.dispose(); (i.mesh.material as ShaderMaterial).dispose(); }
    for (const p of this.pools) { p.geometry.dispose(); const m = p.material as ShaderMaterial; (m.uniforms.uShore.value as DataTexture).dispose(); m.dispose(); }
    this.group.removeFromParent();
  }
}
