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
import { currentLook } from './kit';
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

const FUNNEL_V = `attribute float aR; attribute vec3 iA, iD; attribute vec4 iL; attribute float iF; varying vec3 vQ; varying float vR, vF; varying vec3 vNo, vVi; varying vec4 vL; varying vec3 vAx; varying float vIn;
void main() { vec3 up = abs(iD.y) > .9 ? vec3(1., 0., 0.) : vec3(0., 1., 0.); vec3 x = normalize(cross(up, iD)), y = cross(iD, x); 
  float a = atan(position.y, position.x); vec3 o = x * cos(a) + y * sin(a); vec3 p = iA + o * aR + iD * (position.z + .5) * iL.x;
  vQ = vec3(cos(a), (position.z + .5) * iL.x + iL.y, sin(a)); vR = aR; vF = iF; vNo = o; vVi = cameraPosition - p; vL = iL; vAx = iD; vec3 ce = cameraPosition - iA; float al = dot(ce, iD); vIn = smoothstep(3.2, 1.5, length(ce - iD * al)) * smoothstep(-.8, 0., al) * smoothstep(iL.x + .8, iL.x, al); ${PROJ} }`; // vIn: the eye is in the lane or right beside it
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

// Station: arrowheads of light run along the column with the flow. Their tips always lie on the side that faces the eye, so the direction can be read across a hall.
const FUNNEL_M = `varying vec3 vQ; varying float vR, vF; varying vec3 vNo, vVi; varying vec4 vL; varying vec3 vAx; varying float vIn;
void main() { float s = vQ.y; if (s > vL.z) discard; float a = atan(vQ.z, vQ.x) / 6.2831853, dir = vF, inner = step(vR, .7); vec3 base = mix(vec3(1., .40, .06), vec3(.10, .42, 1.), step(0., dir));
  float side = abs(dot(normalize(vNo), normalize(cross(vAx, vVi)))), front = smoothstep(.0, .12, dot(normalize(vNo), normalize(vVi))), q = (s * dir - uClock * 2.2 + side * 1.1) / 3.2, cell = fract(q), aa = clamp(fwidth(q), .0, .3);
  front = max(front, vIn * .3); float head = front * smoothstep(.84 - aa, .87, cell) * smoothstep(1., .975 - aa * .5, cell), tail = front * pow(cell, 3.) * .30;
  float nv = abs(dot(normalize(vNo), normalize(vVi))), rim = pow(1. - nv, 2.5), fade = smoothstep(0., .6, s) * smoothstep(0., .5, vL.z - s + .5), near = smoothstep(.4, 3.5, length(vVi));
  float streak = pow(abs(fract(a * 24.) - .5) * 2., 24.) * smoothstep(.3, 1., n21(vec2(floor(a * 24.) * 7.3, s * .5 * dir - uClock * 1.6)));
  float v = (head * .62 + tail * .4) * near * (1. - inner) + streak * inner * .35 * near;
  float wash = mix(1., .22, vIn); // from inside only streaks, arrows and a hint of the skin
  emit((base * ((.03 + rim * .16) * wash + v) + vec3(.8, .85, .9) * head * near * (1. - inner) * .10) * fade, ((.03 + .15 * rim) * wash + .22 * v) * fade); }`;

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
// Skin of a gravity curtain: V points along the field's down. A lit line with a dark hem (so it reads on pale walls too) and a thin sheet of falling plumb lines.
// iK: 1 on the faces where down points along the sheet, strength, metres between two falling lines
const SKIN_F = `varying vec2 vQ; varying vec2 vH; varying vec4 vK;
void main() { vec2 q = vQ, e = vH - abs(q); float m = min(e.x, e.y), px = fwidth(m), w = max(.022, px * .9), t = uClock; vec3 V = cameraPosition - vWpos; float near = smoothstep(.15, 1.6, length(V));
  float line = smoothstep(w + px, w, m), hem = smoothstep(w * 4. + .03, w, m); vec3 gold = vec3(1., .66, .22); vec3 c = vec3(0.); float al = 0.;
  if (vK.x > .5) { float n = max(1., floor(vH.x * 2. / vK.z)), u = (q.x / vH.x * .5 + .5) * n, id = floor(u), h = h11(id * 1.7 + vH.x), len = 2.6 + 1.6 * h; float s = (q.y + vH.y - t * (1.1 + .7 * h)) / len + h * 7., f = fract(s), x = abs(fract(u) - .5) * vK.z, ax = fwidth(u) * vK.z;
    float tail = smoothstep(.25, .92, f) * smoothstep(1., .985, f), wd = .006 + .022 * smoothstep(.86, .93, f) * smoothstep(1., .95, f); float st = smoothstep(wd + ax, wd - ax * .3, x) * tail * clamp(.02 / max(ax, .001), .25, 1.);
    float sheen = pow(.5 + .5 * sin((q.y - t * 1.4) * 1.9 + sin(q.x * .8) * .7), 6.);
    c += gold * (.035 + .05 * sheen + st * 1.15); al += .05 + .04 * sheen + st * .55; }
  else { float r = max(abs(q.x) / vH.x, abs(q.y) / vH.y), a = fwidth(r) * 1.5, k = abs(fract(r * 2. - t * .22) - .5); c += gold * smoothstep(.47 - a, .5, k) * .35; al += .05; }
  c = c * near + (gold * 1.5 + vec3(.5, .45, .3)) * line; al = mix(al * near, .55, hem * (1. - line)) + line * .8; emit(c * vK.y, clamp(al, 0., 1.) * vK.y); }`;

const MOTE_V = `attribute vec3 iMin, iSize, iDown; attribute vec4 iS; varying vec2 vQ; varying float vA;
void main() { vec3 ab = abs(iDown); float len = dot(iSize, ab); float sp = .5 + .7 * iS.w; float t = fract(iS.z + uClock * sp / len); vec3 sd = iDown.y != 0. ? vec3(iS.x, 0., iS.y) : iDown.x != 0. ? vec3(0., iS.x, iS.y) : vec3(iS.x, iS.y, 0.);
  vec3 c = iMin + iSize * sd + max(-iDown, 0.) * len + iDown * t * len; float L = .22 + .3 * iS.w; vec3 s = normalize(cross(iDown, cameraPosition - c) + 1e-6);
  vec3 p = c + s * position.x * .07 + iDown * position.y * L; vQ = position.xy * 2.; vA = smoothstep(0., .12, t) * smoothstep(1., .85, t); ${PROJ} }`;
const MOTE_F = `varying vec2 vQ; varying float vA;
void main() { float x = abs(vQ.x), y = vQ.y; float str = smoothstep(.14, 0., x) * smoothstep(-1., .5, y) * step(y, .62) * .5; float b = (y - .6) / .4; float wd = b > 0. ? (b < .3 ? smoothstep(0., .3, b) : 1. - (b - .3) / .7) * .9 : 0.; float bob = smoothstep(wd, wd - .25, x) * step(.01, wd);
  emit(vec3(1., .78, .42) * (str + bob * 1.6) * vA, (bob * .4 + str * .1) * vA); }`;

// Station: the same curtain as a calm field one looks through. Bright lines on floor and ceiling and slim ones up the sides bound it; a faint sheet, a slow soft wave and a few thin plumb lines fall in it.
const SKIN_M = `varying vec2 vQ; varying vec2 vH; varying vec4 vK;
void main() { vec2 q = vQ, e = vH - abs(q); float t = uClock, near = smoothstep(.15, 1.6, length(cameraPosition - vWpos)), al = 0.; vec3 gold = vec3(1., .66, .26), c = vec3(0.);
  vec2 px = fwidth(q), w = max(vec2(.014, .030), px * .8); float side = smoothstep(w.x + px.x, w.x, e.x), cap = smoothstep(w.y + px.y, w.y, e.y);
  if (vK.x > .5) { float n = max(1., floor(vH.x * 2. / vK.z)), u = (q.x / vH.x * .5 + .5) * n, id = floor(u), h = h11(id * 1.7 + vH.x), o = (h11(id * 5.3 + 2.) - .5) * .5, len = 5. + 3. * h, f = fract((q.y + vH.y - t * (.55 + .3 * h)) / len + h * 7.), x = abs(fract(u) - .5 - o) * vK.z, ax = fwidth(u) * vK.z;
    float st = smoothstep(.004 + ax, .004 - ax * .3, x) * smoothstep(.55, .97, f) * smoothstep(1., .985, f) * clamp(.008 / max(ax, .001), .2, 1.), wave = pow(.5 + .5 * sin((q.y - t * .55) * 1.1), 8.);
    float foot = exp(-e.y * 3.); c += gold * (.005 + .010 * wave + .055 * foot + .035 * exp(-e.x * 5.) + st * .42); al += .035 + .05 * foot + st * .15; }
  else c += gold * .005;
  c = c * near + (gold * 1.5 + vec3(.4, .36, .26)) * max(cap, side * (vK.x > .5 ? .38 : 1.)); al = max(al * near, max(cap, side * .5) * .8); emit(c * vK.y, clamp(al, 0., 1.) * vK.y); }`;
const MOTE_VM = MOTE_V.replace('.5 + .7 * iS.w', '.28 + .3 * iS.w').replace('position.x * .07', 'position.x * .034'), MOTE_FM = MOTE_F.replace('(str + bob * 1.6)', '(str * .35 + bob * .7)').replace('bob * .4 + str * .1', 'bob * .2');

const SHADOW_V = `attribute vec4 iP; attribute vec4 iN; varying vec2 vQ; varying float vA;
void main() { vec3 n = iN.xyz; vec3 a = abs(n.y) > .9 ? vec3(1., 0., 0.) : vec3(0., 1., 0.); vec3 u = normalize(cross(a, n)), v = cross(n, u); vec3 p = iP.xyz + n * .012 + (u * position.x + v * position.y) * 2. * iP.w; vQ = position.xy * 2.; vA = iN.w; ${PROJ} }`;
const SHADOW_F = `varying vec2 vQ; varying float vA; void main() { float r = length(vQ); float a = smoothstep(1., .15, r); a *= a; if (vA < 0.) emit(vec3(.1, .75, .5) * a * -vA, 0.); else emit(vec3(0.), a * vA); }`;

const ACID_V = `varying vec3 vP; void main() { vec3 p = (modelMatrix * vec4(position, 1.)).xyz; vP = p; ${PROJ} }`;
const ACID_F = `varying vec3 vP; uniform sampler2D uShore; uniform vec4 uRect;
float hgt(vec2 p) { float t = uClock; return n21(p * .8 + vec2(t * .13, t * .07)) + .55 * n21(p * 1.9 - vec2(t * .17, -t * .11)) + .22 * n21(p * 4.7 + vec2(-t * .3, t * .26)); }
// light net on the ground of moving water: distance between the two nearest wandering points
float net(vec2 p) { vec2 i = floor(p), f = fract(p); float a = 9., b = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y); float h = h21(i + g); vec2 o = g + .5 + .42 * vec2(sin(h * 43. + uClock * .9), cos(h * 71. + uClock * .75)) - f; float d = dot(o, o); if (d < a) { b = a; a = d; } else b = min(b, d); } return smoothstep(.32, .0, sqrt(b) - sqrt(a)); }
void main() { vec2 p = vP.xz; float e = .06, h = hgt(p); vec3 n = normalize(vec3(h - hgt(p + vec2(e, 0.)), e * SLOPE, h - hgt(p + vec2(0., e)))); vec3 V = normalize(cameraPosition - vP); if (!gl_FrontFacing) n.y *= -1.;
  float f = .03 + .97 * pow(1. - clamp(dot(n, V), 0., 1.), 5.), d = texture2D(uShore, (p - uRect.xy) / uRect.zw).r * 2., far = length(cameraPosition - vP); vec3 R = reflect(-V, n), c;
#if LOOK == 0
  // bureau: a clear, glowing amber-green fluid with a clean warning edge
  float ca = net(p * .8 + n.xz * .6); ca *= ca; float lim = smoothstep(.55, .0, d);
  c = mix(vec3(.10, .17, .004), vec3(.42, .52, .015), .25 + .5 * h) * .8 + vec3(.75, .85, .06) * ca * .55 + vec3(1., .62, .03) * lim * lim * .9 + vec3(1., .92, .5) * smoothstep(.035, .0, abs(d - .16 - .02 * sin(uClock * 1.3 + p.x + p.y))) * .8;
  float grid = smoothstep(.06, .12, abs(fract(R.x / max(R.y, .15) * 1.1) - .5)) * smoothstep(.06, .12, abs(fract(R.z / max(R.y, .15) * 1.1) - .5));
  c += mix(vec3(.10, .08, .05), vec3(1., .93, .78) * (.35 + .65 * grid), smoothstep(.05, .7, R.y)) * f * 1.2 + vec3(1., .9, .6) * pow(max(dot(R, normalize(vec3(.4, .75, .35))), 0.), 240.) * 2.;
#elif LOOK == 1
  // tidal: deep green-teal water; the ground shimmers through it where one looks down, tall windows lie on it far away
  vec2 sink = p - V.xz / max(abs(V.y), .3) * .45 + n.xz * 1.1; float ca = net(sink * .9), cb = net(sink * 1.9 + 5.); ca = pow(ca, 3.) + .3 * cb * cb;
  float clear = 1. - f; vec3 deep = mix(vec3(.0025, .032, .036), vec3(.006, .10, .085), .3 + .5 * h);
  c = deep + vec3(.05, .85, .55) * ca * .5 * clear * (.55 + .45 * n21(p * .35 + uClock * .05)) + vec3(.02, .16, .11) * smoothstep(1.3, 0., d) * .7;
  float az = atan(R.x, R.z), el = R.y + n.x * .3, win = smoothstep(.62, .8, abs(sin(az * 5.))) * smoothstep(.12, .2, el) * smoothstep(.85, .6, el) * (.6 + .4 * step(.12, fract(el * 9.))) * smoothstep(.15, .6, n21(p * vec2(.5, .5) + 3.));
  c += (mix(vec3(.02, .035, .045), vec3(.22, .32, .36), smoothstep(0., .8, el)) + vec3(.85, 1., 1.05) * win) * f * 1.3 + vec3(.9, 1., .95) * pow(max(dot(R, normalize(vec3(.35, .8, -.4))), 0.), 260.) * 2.2;
  c += vec3(.35, .55, .48) * smoothstep(.07, .0, abs(d - .07 - .05 * n21(p * 3. + uClock * .4))) * .6;
#elif LOOK == 3
  // meridian: almost black and thick; slow swirls far below the surface let a cold violet glow through, a hair-thin bright line at the shore, vapour on top
  // calm, heavy waves: broad swells only, flatter with distance
  { vec2 k = vec2(.25, 0.), o = uClock * vec2(.10, .06); float a = n21(p * .55 + o) + .30 * n21(p * 1.3 - o * 1.7), bx = n21((p + k) * .55 + o) + .30 * n21((p + k) * 1.3 - o * 1.7), by = n21((p + k.yx) * .55 + o) + .30 * n21((p + k.yx) * 1.3 - o * 1.7); n = normalize(vec3((a - bx) * .22, .25, (a - by) * .22) * vec3(1. / (1. + far * .03), 1., 1. / (1. + far * .03))); if (!gl_FrontFacing) n.y *= -1.; f = .035 + .965 * pow(1. - clamp(dot(n, V), 0., 1.), 5.); R = reflect(-V, n); }
  float tm = uClock * .045; vec2 sink = p - V.xz / max(abs(V.y), .25) * 1.1 + n.xz * .5, q = sink * .16, w1 = vec2(n21(q + tm), n21(q + 7.3 - tm)), w2 = vec2(n21(q * 1.7 + 3. * w1 + tm * 1.6), n21(q * 1.7 + 3. * w1 + 4.1 - tm * 1.3));
  float v = n21(q * 1.5 + 3.4 * w2) * .62 + n21(q * 3.6 + 5.2 * w2 + tm) * .26 + n21(q * 8.5 + 7. * w2) * .12, gl = smoothstep(.40, .86, v), heart = smoothstep(.66, .92, v), open = mix(.12, 1.25, smoothstep(.25, .75, n21(p * .11 + w1 * 1.3 - tm * 2.))), clear = 1. - f;
  c = vec3(.0035, .003, .007) + (vec3(.026, .013, .135) * gl * gl + vec3(.14, .12, .46) * heart * heart * .5) * open * clear;
  float az = atan(R.x, R.z), el = R.y, lamps = smoothstep(.90, 1., abs(sin(az * 5.))) * smoothstep(.04, .16, el) * smoothstep(.80, .40, el);
  c += (mix(vec3(.016, .016, .022), vec3(.15, .15, .19), smoothstep(0., .8, el)) + vec3(1., .90, .78) * lamps * lamps * .42) * f * 1.25;
  float lim = smoothstep(.9, .1, d) * smoothstep(.0, .12, d + .03), wob = d - .10 - .025 * sin(uClock * .9 + p.x * 1.3 + p.y * 1.7), wd = max(.012, fwidth(d) * .8); c += vec3(.16, .07, .62) * lim * lim * .38 + vec3(.80, .74, 1.) * smoothstep(wd * 2., wd * .5, abs(wob)) * 1.3;
  float vap = n21(p * .35 + vec2(uClock * .10, -uClock * .06)) * n21(p * .9 - vec2(uClock * .13, uClock * .05) + 3.) , low = 1. - clamp(abs(V.y), 0., 1.); c += vec3(.16, .15, .24) * smoothstep(.12, .6, vap) * (.05 + .30 * low * low * low);
#else
  // ink: flat black, cream lines drawn along the ripples, never thinner than a pixel
  float k = h * 5.5 - uClock * .22, w = fwidth(k), q = abs(fract(k) - .5), th = .035 + .05 * n21(p * .9 + 3.); float gate = smoothstep(.46, .62, n21(vec2(p.x * .55, p.y * 1.6) + uClock * .06));
  float ln = smoothstep(th + w, th, q) * gate * smoothstep(1.1, .3, w); float s1 = d - .24 - .035 * sin(p.x * 3. + p.y * 3. + uClock), s2 = d - .46 - .05 * sin(p.x * 2. - p.y * 2.3 - uClock * .8), sw = clamp(fwidth(d), .004, .05) + .008; ln = max(ln, max(smoothstep(sw, 0., abs(s1) - .012), smoothstep(sw, 0., abs(s2) - .004) * step(.35, n21(p * 2.2))));
  c = mix(vec3(.004, .004, .005), vec3(.80, .66, .44), ln * mix(1., .35, smoothstep(12., 45., far)));
#endif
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
  private funnels = new Inst(tubes(), { iA: 3, iD: 3, iL: 4, iF: 1 }, mat(FUNNEL_V, currentLook() === 'meridian' ? FUNNEL_M : FUNNEL_F), 14);
  private fields = new Inst(quad(), { iP: 3, iU: 3, iV: 3, iK: 4 }, mat(FIELD_V, FIELD_F), 16);
  private skins = new Inst(quad(), { iP: 3, iU: 3, iV: 3, iK: 4 }, mat(FIELD_V, currentLook() === 'meridian' ? SKIN_M : SKIN_F), 15);
  private motes = new Inst(quad(), { iMin: 3, iSize: 3, iDown: 3, iS: 4 }, currentLook() === 'meridian' ? mat(MOTE_VM, MOTE_FM) : mat(MOTE_V, MOTE_F), 18);
  private shadows = new Inst(quad(), { iP: 4, iN: 4 }, mat(SHADOW_V, SHADOW_F, FrontSide), 1);
  private all = [this.lasers, this.glows, this.sparks, this.bridges, this.funnels, this.fields, this.skins, this.shadows];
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
  /** one face of a gravity curtain; `along`: v is the field's down */
  skin(p: Vector3, u: Vector3, v: Vector3, along: boolean, k: number) { const L = this.skins, i = L.next(); L.v3('iP', i, p); L.v3('iU', i, u); L.v3('iV', i, v); L.f('iK', i, 0, +along); L.f('iK', i, 1, k); L.f('iK', i, 2, currentLook() === 'ink' ? .8 : currentLook() === 'meridian' ? 1.3 : .42); L.f('iK', i, 3, 0); }
  plumb(min: Vector3, size: Vector3, down: Vector3, count: number, seed: number) { const L = this.motes; const h = (x: number) => { const s = Math.sin(x * 127.1 + seed * 311.7) * 43758.5453; return s - Math.floor(s); };
    if (currentLook() === 'meridian') count = Math.ceil(count / 3);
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
    const l = currentLook(); m.defines = { LOOK: { bureau: 0, tidal: 1, ink: 2, meridian: 3 }[l], SLOPE: { bureau: '5.', tidal: '7.5', ink: '4.', meridian: '6.5' }[l] }; m.transparent = false; m.depthWrite = true;
    const g = new PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); g.translate((min[0] + max[0]) / 2, y - .03, (min[2] + max[2]) / 2);
    const mesh = new Mesh(g, m); mesh.renderOrder = 0; this.pools.push(mesh); this.group.add(mesh);
  }
  dispose() {
    for (const i of [...this.all, this.motes]) { i.geo.dispose(); (i.mesh.material as ShaderMaterial).dispose(); }
    for (const p of this.pools) { p.geometry.dispose(); const m = p.material as ShaderMaterial; (m.uniforms.uShore.value as DataTexture).dispose(); m.dispose(); }
    this.group.removeFromParent();
  }
}
