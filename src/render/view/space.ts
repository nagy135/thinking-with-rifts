// The outsides of the station (look `meridian`). Everything expensive is painted once per level by the GPU into a cube map, a few tiles
// per frame while the level loads (`paintSpace`); windows, skylights and the dome then only look it up and add what moves (`SPACE_FRAG`):
// twinkle, the station's turning rings (twin.ts), ships, and one slow, rare event per outside (`EVENTS`).
//
// Scene frame: the hero of each outside hangs near -z, +y is up, +x right. `VIEWS` turns that frame so that the hero stands where a
// chamber's windows look. The star is always where the chamber's light comes from, whatever the frame.
import {
  BufferAttribute, BufferGeometry, Color, Euler, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix3, Matrix4, Mesh, NoBlending, OrthographicCamera, Quaternion, RGBFormat, Scene, ShaderMaterial, UnsignedInt101111Type,
  Vector3, Vector4, WebGLCubeRenderTarget, WebGLRenderTarget, type WebGLRenderer,
} from 'three';
import type { LevelDef, Outside } from '../../level/types';
import { shared } from './glsl';
import { SCENES } from './space.glsl';
import { Twin } from './twin';

/** the order of the scenes in space.glsl.ts */
const KINDS: Outside[] = ['earth', 'moon', 'ring', 'saturn', 'dyson', 'nebula', 'aurora', 'galaxy', 'hole', 'comet', 'shipyard', 'pulsar', 'ice', 'belt', 'protostar', 'storm', 'binary', 'remnant', 'collision', 'wheel', 'edge'];
type Turn = [yaw: number, pitch: number, roll: number];
const turned = new WeakMap<LevelDef, Turn>();
/** a copy of the level whose outside is turned another way than in play (the title looks out from its own spot) */
export function turnOutside(def: LevelDef, view: Turn): LevelDef { const d = { ...def }; turned.set(d, view); return d; }
/** where the hero stands, in degrees: yaw as in `spawn` (0 = -z, 90 = -x), pitch lifts it (chambers that only have skylights), roll tilts it */
const VIEWS: Record<string, Turn> = {
  l01: [270, 0, 8], l02: [277, 8, -4], l03: [272, 10, -5], l04: [347, 14, 0], l05: [285, -16, 0], l06: [288, 12, 0], l07: [190, -8, 0], l08: [278, 3, 0], l09: [250, 14.5, 6], l10: [290, 10, 6],
  l11: [84, 1, 0], l12: [268, 14, 0], l13: [1, -6, 0], l14: [309, 8, 0], l15: [292, 2, 0], l16: [184, -9, 0], l17: [238, -3, 0], l18: [6, 1, 0], l19: [335, 0, 0], l20: [278, -3, 0], l21: [297, -5, 0],
  m01: [0, 12, 0], m02: [276, 5, -4], m03: [0, 4, 0], m04: [268, 5, 0], m05: [344, 6, 0], m06: [345, 14, 0], m07: [204, 15, 0], m08: [200, 16, 0], m09: [0, 22, 6], m10: [348, 11, 0],
};

const VERT = /* glsl */`varying vec2 vUv; uniform vec4 uTile; void main() { vUv = mix(uTile.xy, uTile.zw, position.xy); gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0); }`;

/** What windows and dome run per pixel. Only needs vDir. void.ts turns `main` into a function: keep the two declarations and `void main()` as they are. */
export const SPACE_FRAG = /* glsl */`
  uniform vec3 uTop, uBottom, uSunAt, uSunTint; uniform float uTime, uLook, uOpenAir; varying vec3 vDir;
  uniform samplerCube uSpace; uniform sampler2D uSprites; uniform mat3 uFrame; uniform float uKind; uniform vec3 uWheelAt, uWheelX, uWheelY; uniform vec4 uShips[3], uMark, uFlashAt, uFlash, uStreak; uniform vec3 uStreakA, uStreakB;
  float spHash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float spNoise(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(0.0, 1.0);
    return mix(mix(mix(spHash(i), spHash(i + e.yxx), f.x), mix(spHash(i + e.xyx), spHash(i + e.yyx), f.x), f.y), mix(mix(spHash(i + e.xxy), spHash(i + e.yxy), f.x), mix(spHash(i + e.xyy), spHash(i + 1.0), f.x), f.y), f.z);
  }
  void main() {
    // the whole outside sways by a degree and a half in ten minutes
    vec3 d = uFrame * normalize(vDir); float px = max(length(dFdx(d)), length(dFdy(d))), a = 0.026 * sin(uTime * 0.0105), ca = cos(a), sa = sin(a);
    vec3 s = vec3(d.x * ca + d.z * sa, d.y, d.z * ca - d.x * sa), c = texture(uSpace, s).rgb, wide = textureLod(uSpace, s, 4.0).rgb;
    // small bright things flicker a little: whatever is brighter than its surroundings
    vec3 fine = max(c - wide, 0.0); float slow = spNoise(s * 70.0 + vec3(0.0, uTime * 0.35, uTime * 0.21));
    c += fine * (slow - 0.5) * 0.9;
    if (uKind > 5.5 && uKind < 6.5) c.g += max(c.g - 1.15 * c.b, 0.0) * (spNoise(vec3(s.xz * 9.0 / (0.4 + abs(s.y)), uTime * 0.10)) - 0.4) * 1.5; // curtains breathe
    if (uKind > 10.5 && uKind < 11.5) {
      // pulsar: two beams from the dead star at uMark, sweeping like the hand of a clock, once in nine seconds
      float g = uTime * 0.698; vec3 A = vec3(0.3787, 0.8770, 0.2990), X = normalize(cross(A, vec3(0.0, 0.0, 1.0))), V = A * 0.42 + (X * cos(g) + cross(A, X) * sin(g)) * 0.9075;
      float b = dot(s, V), k = (b * dot(s, uMark.xyz) - dot(V, uMark.xyz)) / max(1.0 - b * b, 0.01), z = dot(s, uMark.xyz + V * k), w = 0.0035 + 0.050 * abs(k), y = length(uMark.xyz + V * k - s * z) / w;
      if (z > 0.0) c += vec3(0.50, 0.68, 1.30) * exp(-abs(k) * 1.5) * (0.55 * exp(-y * y) + 0.70 * exp(-y * y * 14.0)) * (0.75 + 0.5 * spNoise(vec3(k * 9.0 - uTime * 0.8, y * 2.0, 3.0)));
    } else if (uKind > 14.5 && uKind < 15.5) {
      // lightning inside the clouds of the dark side: soft flashes, each with one afterglow
      float z = dot(s, uMark.xyz), dark = 1.0 - smoothstep(0.02, 0.12, wide.r); if (z > 0.0 && 1.0 - z * z < uMark.w * uMark.w && dark > 0.0) for (int i = 0; i < 4; i++) {
        float u = uTime * 0.31 + float(i) * 0.27, id = floor(u), f = (u - id) * 3.2; vec3 r = vec3(spHash(vec3(id, float(i), 1.0)), spHash(vec3(id, float(i), 5.0)), spHash(vec3(id, float(i), 9.0))), at = normalize(vec3(0.62 + 0.36 * r.x, -0.46 + 0.62 * r.y, -0.72)); float e = length(s - at), on = smoothstep(0.0, 0.03, f) * exp(-f * 5.0) + 0.6 * smoothstep(0.34, 0.38, f) * exp(-(f - 0.34) * 7.0);
        c += vec3(0.62, 0.70, 1.15) * on * dark * (0.75 * exp(-e * e / 0.0008) + 0.22 * exp(-e * e / 0.010)) * (0.35 + 1.3 * spNoise(s * 48.0 + r)); }
    }
    // the event: a glow at uFlashAt (w = 1 / size^2) that adds light and lifts what is there, or a spark from A with its trail back to B
    if (uFlashAt.w > 0.0) { vec3 e = s - uFlashAt.xyz; c += (uFlash.rgb + uFlash.a * c) * exp(-dot(e, e) * uFlashAt.w); }
    if (uStreak.a > 0.0) { vec3 e = s - uStreakA, l = uStreakB - uStreakA; float h = clamp(dot(e, l) / max(dot(l, l), 1e-9), 0.0, 1.0), w = max(uStreak.a, px * 0.8); e -= l * h; c += uStreak.rgb * (uStreak.a / w) * exp(-dot(e, e) / (w * w)) * (1.0 - h) * (1.0 - h); }
    // the station: its picture on a card that faces the eye, X and Y so long that its edges are at 1
    float w = dot(s, uWheelAt); if (w > 0.5) { vec2 p = vec2(dot(s, uWheelX), dot(s, uWheelY)) / w; if (max(abs(p.x), abs(p.y)) < 1.0) { vec4 t = textureLod(uSprites, vec2(p.x * 0.25 + 0.25, p.y * 0.5 + 0.5), log2(max(px * length(uWheelX) * 512.0, 1.0))); c = c * (1.0 - t.a) + t.rgb; } }
    if (uShips[0].w > 0.0) for (int i = 0; i < 3; i++) {
      // ships: xyz = where they start, w = half their length; they pass along the horizon of the scene
      vec4 S = uShips[i]; float u = 0.0035 * uTime * (i == 1 ? -0.7 : 1.0) / (1.0 + float(i)), cu = cos(u), su = sin(u); vec3 at = vec3(S.x * cu - S.z * su, S.y, S.z * cu + S.x * su), X = normalize(vec3(-at.z, 0.0, at.x)), Y = cross(X, at);
      if (dot(s, at) < 0.9) continue; if (i == 1) X = -X; vec2 p = vec2(dot(s, X), dot(s, Y)) / S.w; if (abs(p.x) > 1.0 || abs(p.y) > 0.5) continue;
      vec4 t = textureLod(uSprites, vec2(p.x * 0.25 + 0.75, p.y * 0.5 + 0.25), log2(max(px / S.w * 512.0, 1.0))); c = c * (1.0 - t.a) + t.rgb;
    }
    gl_FragColor = vec4(c, 1.0);
  }`;

/** One slow, rare thing per outside; those not listed move enough by themselves. Places are [azimuth, elevation] in the scene frame, 'star' = the star
 *  of the scene. every, lasts = seconds; rise = share of `lasts` until it is brightest; size in degrees; mul = how much it lifts what is painted there.
 *  With `to` a glow wanders; a `trail` (degrees) makes it a spark. */
type Spot = [az: number, el: number];
interface Happening { at: Spot | 'star'; to?: Spot; trail?: number; size: number; add?: [number, number, number]; mul?: number; every: number; lasts: number; rise?: number; lights?: true }
const EVENTS: Partial<Record<Outside, Happening>> = {
  earth: { at: [13, -13], to: [34, -20], trail: 5, size: 0.06, add: [5, 3.6, 2.2], every: 47, lasts: 1.9 }, // a meteor below us
  moon: { at: [-14, -8], to: [-9, 24], trail: 1.6, size: 0.07, add: [2.6, 2.0, 1.5], every: 83, lasts: 24 }, // a lander climbs from the plain
  ring: { at: [-22, -12], to: [-14, -20], size: 13, mul: 0.9, every: 71, lasts: 18 }, // a district wakes
  saturn: { at: [-30, 12], to: [-13, 9], trail: 2.2, size: 0.05, add: [1.4, 2.2, 4.4], every: 76, lasts: 16 }, // a ship brakes towards the planet
  dyson: { at: 'star', size: 21, add: [0.05, 0.018, 0.003], mul: 0.40, every: 67, lasts: 15, rise: 0.25 }, // a flare
  nebula: { at: [9, 7], size: 10, add: [0.05, 0.02, 0.03], mul: 1.3, every: 73, lasts: 18, rise: 0.3 }, // a young star lights its cloud
  galaxy: { at: [-9, 6], size: 0.32, add: [3.2, 3.6, 5.0], every: 79, lasts: 30, rise: 0.12 }, // supernovae
  collision: { at: [-1, 7], size: 0.32, add: [4.6, 3.6, 3.2], every: 79, lasts: 30, rise: 0.12 },
  edge: { at: [-8, 9], size: 0.32, add: [3.2, 3.6, 5.0], every: 79, lasts: 30, rise: 0.12 },
  hole: { at: [-13, 4], to: [11, 7], size: 4.5, mul: 0.9, every: 61, lasts: 14 }, // a knot of gas goes round
  comet: { at: [-3, 11], size: 4.0, add: [0.03, 0.10, 0.09], mul: 1.2, every: 69, lasts: 14, rise: 0.2 }, // an outburst
  shipyard: { at: [-4.6, -13.6], size: 1.3, add: [0.5, 1.1, 2.6], every: 64, lasts: 11, rise: 0.15 }, // an engine is tried
  ice: { at: [-3, -4], size: 12, mul: 0.6, every: 66, lasts: 16, rise: 0.3 }, // the geysers surge
  belt: { at: [-30, -4], size: 0.9, add: [4.0, 1.9, 0.7], every: 58, lasts: 5, rise: 0.06 }, // a charge goes off in a mine
  protostar: { at: 'star', size: 13, mul: 0.7, every: 70, lasts: 16, rise: 0.2 }, binary: { at: 'star', size: 7, add: [0.05, 0.07, 0.13], mul: 0.9, every: 70, lasts: 15, rise: 0.12 },
  remnant: { at: [-4, 13], size: 15, mul: 0.7, every: 68, lasts: 20, rise: 0.35 }, // an echo of the explosion runs through the shell
  wheel: { at: [0, 0], size: 1, every: 75, lasts: 22, lights: true }, // its lights go out and come back, sector by sector
};
const RAD = Math.PI / 180, dirOf = ([az, el]: Spot, v = new Vector3()) => v.set(Math.sin(az * RAD) * Math.cos(el * RAD), Math.sin(el * RAD), -Math.cos(az * RAD) * Math.cos(el * RAD));
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** tiles per side of a cube face; one step more for the sprite sheet */
const N = 4, FACES = 6 * N * N, TILES = FACES + 1;

export class Space {
  readonly cube: WebGLCubeRenderTarget; readonly sprites: WebGLRenderTarget; readonly uniforms: Record<string, { value: unknown }>;
  private kind: number; private light: Vector3; private twin: Twin; private steps: number; private lights = 9;
  constructor(private def: LevelDef, public size = 2048) {
    const t = def.theme, k = t.sky.intensity, view = turned.get(def) ?? VIEWS[def.id] ?? [def.spawn.yaw, 0, 0], rad = Math.PI / 180;
    this.kind = Math.max(0, KINDS.indexOf(t.outside ?? 'earth'));
    const frame = new Matrix4().makeRotationFromEuler(new Euler(view[1] * rad, view[0] * rad, view[2] * rad, 'YXZ')).transpose(), sun = new Vector3(...(t.sun?.dir ?? [-0.5, -0.75, 0.3])).normalize().negate();
    this.light = sun.clone().applyMatrix4(frame);
    // 32 bits per texel, HDR; dithered when painted because the format only has six bits of mantissa
    this.cube = new WebGLCubeRenderTarget(size, { format: RGBFormat, type: UnsignedInt101111Type, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: false, depthBuffer: false });
    this.sprites = new WebGLRenderTarget(2048, 1024, { type: HalfFloatType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: false });
    // the turning one hangs beside the hero, tilted; distance 1 / size on the sky
    const W: Partial<Record<Outside, [number, number, number, number]>> = { earth: [34, 26, 4.2, 62], moon: [-34, 24, 4.6, 58], saturn: [38, 22, 6, 64], dyson: [48, 12, 5, 60], nebula: [36, -8, 6.5, 66], aurora: [30, 30, 5.5, 60], galaxy: [-40, -10, 4.6, 64], hole: [40, 24, 7, 60],
      comet: [-42, -12, 6, 62], pulsar: [38, -8, 6, 64], ice: [-26, 30, 7, 62], belt: [44, -12, 7, 66], protostar: [-32, 6, 6, 60], storm: [-40, 10, 7, 62], binary: [2, -17, 6, 66], remnant: [40, -8, 6, 62], collision: [2, -20, 5.5, 68], wheel: [-8, 12, 2.6, 50], edge: [36, -12, 6, 64] };
    const ring = this.kind === 2;
    const place = W[KINDS[this.kind]], [az, el, far, tilt] = place ?? [0, -80, 60, 0], look = new Euler(el * rad, -az * rad, 0, 'YXZ'), at = new Vector3(0, 0, -far).applyEuler(look), wide = Twin.zoom(far);
    const pose = new Quaternion().setFromEuler(new Euler(tilt * rad, -az * rad + 0.5, 0.35, 'YXZ')).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2));
    const ship = (x: number, y: number, w: number) => { const v = new Vector3(0, 0, -1).applyEuler(new Euler(y * rad, -x * rad, 0, 'YXZ')); return new Vector4(v.x, v.y, v.z, w); };
    this.uniforms = {
      uTime: shared.uTime, uTop: { value: new Color(t.sky.top).multiplyScalar(k) }, uBottom: { value: new Color(t.sky.bottom).multiplyScalar(k) }, uSunAt: { value: sun }, uSunTint: { value: new Color(t.sun?.color ?? '#000') },
      uOpenAir: { value: def.openWorld ? 1 : 0 }, uLook: { value: 3 }, uSpace: { value: this.cube.texture }, uSprites: { value: this.sprites.texture }, uFrame: { value: new Matrix3().setFromMatrix4(frame) }, uKind: { value: this.kind },
      uWheelAt: { value: place ? at.clone().normalize() : new Vector3() }, uWheelX: { value: new Vector3(wide, 0, 0).applyEuler(look) }, uWheelY: { value: new Vector3(0, wide, 0).applyEuler(look) },
      uShips: { value: ring ? [ship(0, 0, 0), ship(0, 0, 0), ship(0, 0, 0)] : this.kind === 5 ? [ship(-14, 5, 0.26), ship(24, 15, 0.10), ship(-38, 20, 0.055)] : this.kind === 10 ? [ship(-20, -14, 0.17), ship(24, 24, 0.07), ship(-34, 26, 0.04)] : [ship(-20, 9, 0.045), ship(16, 14, 0.03), ship(30, 5, 0.018)] },
      uMark: { value: this.kind === 11 ? ship(3, 13, 1) : ship(17, -29, 0.80) },
      uFlashAt: { value: new Vector4() }, uFlash: { value: new Vector4() }, uStreak: { value: new Vector4() }, uStreakA: { value: new Vector3() }, uStreakB: { value: new Vector3() },
    };
    this.twin = new Twin(KINDS[this.kind], this.light, this.sunC, this.cube.texture, place ? { at, pose } : null); this.steps = TILES + this.twin.steps;
  }
  /** the rooms get a golden sun; worlds outside keep their own colours */
  private get sunC() { return new Color(this.def.theme.sun?.color ?? '#fff').lerp(new Color(1, 1, 1), 0.6); }
  /** loads that wait for the picture; a Sky that shows it sets `shown` and disposes it */
  users = 0; shown = false;
  private step = 0; private job: { scene: Scene; cam: OrthographicCamera; mesh: Mesh; quad: BufferGeometry; mats: ShaderMaterial[]; u: { uTile: { value: Vector4 }; uFace: { value: number }; uSize: { value: number } } } | null = null;
  private lacks(gl: WebGLRenderer) { return !(gl.properties.get(this.cube) as { __webglFramebuffer?: unknown }).__webglFramebuffer; }
  /** Called before anything that looks outside is drawn: moves the event on, and paints at once what is still missing (all of it after a lost context). */
  ready(gl: WebGLRenderer) { this.happen(shared.uTime.value); if (this.lacks(gl)) this.step = 0; if (this.step < this.steps) this.advance(gl, this.steps); }
  /** Once per frame, before anything is drawn: the station turns */
  live(gl: WebGLRenderer) { if (this.step === this.steps && !this.lacks(gl)) this.twin.live(gl, shared.uTime.value, this.lights, this.sprites); }
  /** Paints a few tiles per frame, as many as the GPU finishes within one. A GPU that would need more than seven seconds gets a smaller picture. */
  async paint(gl: WebGLRenderer, stale: () => boolean) {
    const ctx = gl.getContext() as WebGL2RenderingContext;
    if (this.step === this.steps && !this.lacks(gl)) return;
    const j = this.open(), keep = gl.getRenderTarget(), face = gl.getActiveCubeFace(), mip = gl.getActiveMipmapLevel(), jobs = j.mats.map((m, i) => { j.mesh.material = m; gl.setRenderTarget(i ? this.sprites : this.cube); return gl.compileAsync(j.scene, j.cam); }); const twin = this.twin.compile(gl, this.cube); gl.setRenderTarget(keep, face, mip); await Promise.all([...jobs, twin]);
    // the next batch goes out when the GPU has finished the last, so the loading picture finds its place in between. Browsers tell that about once
    // per frame: an answer within a frame and a half means there was room for more, one after more than two that the batch was too big
    const start = performance.now(), nap = () => new Promise<void>((r) => setTimeout(r, 1)); let n = 2;
    while (this.step < this.steps && !stale() && !ctx.isContextLost()) {
      const t = performance.now(); this.advance(gl, this.step < TILES ? Math.min(n, TILES - this.step) : 1); const fence = ctx.fenceSync(ctx.SYNC_GPU_COMMANDS_COMPLETE, 0); ctx.flush(); if (!fence) return;
      do await nap(); while (!ctx.isContextLost() && ctx.clientWaitSync(fence, 0, 0) === ctx.TIMEOUT_EXPIRED); ctx.deleteSync(fence);
      const now = performance.now(), took = now - t, spent = now - start; n = took < 26 ? Math.min(n * 2, 12) : took > 38 ? Math.max(1, n >> 1) : n;
      if (this.size > 1024 && this.step < TILES && spent > 1500 && spent / this.step * TILES > 7000) { this.size = j.u.uSize.value = 1024; this.cube.setSize(1024, 1024); this.step = 0; }
    }
  }
  private open() {
    if (this.job) return this.job; const quad = new BufferGeometry(); quad.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
    const u = { uTile: { value: new Vector4(0, 0, 1, 1) }, uFace: { value: 0 }, uSize: { value: this.size }, uL: { value: this.light }, uSunC: { value: this.sunC } };
    const mats = [this.kind, 99].map((kind) => new ShaderMaterial({ vertexShader: VERT, fragmentShader: SCENES, uniforms: u, defines: { KIND: kind }, depthTest: false, depthWrite: false, blending: NoBlending, toneMapped: false }));
    const mesh = new Mesh(quad, mats[0]), scene = new Scene(); mesh.frustumCulled = false; scene.add(mesh); return this.job = { scene, cam: new OrthographicCamera(), mesh, quad, mats, u };
  }
  private advance(gl: WebGLRenderer, n: number) {
    const { scene, cam, mesh, mats, u } = this.open(), ctx = gl.getContext();
    const keep = gl.getRenderTarget(), face = gl.getActiveCubeFace(), mip = gl.getActiveMipmapLevel(), auto = gl.autoClear, reset = gl.info.autoReset; gl.autoClear = false; gl.state.buffers.color.setMask(true); ctx.colorMask(true, true, true, true);
    for (; n > 0 && this.step < this.steps; n--, this.step++) {
      if (this.step >= TILES) { this.twin.step(gl, this.step - TILES, this.cube, this.sprites); ctx.flush(); continue; }
      const k = this.step % (N * N), f = Math.floor(this.step / (N * N)), last = f === 6; mesh.material = mats[last ? 1 : 0];
      // in tiles, so that a slow GPU is never busy for so long that the system stops it; mipmaps after the last one
      this.cube.texture.generateMipmaps = this.step === FACES - 1; u.uFace.value = f; if (last) u.uTile.value.set(0, 0, 1, 1); else u.uTile.value.set(k % N, Math.floor(k / N), k % N + 1, Math.floor(k / N) + 1).divideScalar(N);
      if (last) gl.setRenderTarget(this.sprites); else gl.setRenderTarget(this.cube, f); gl.render(scene, cam); ctx.flush();
    }
    gl.autoClear = auto; gl.info.autoReset = reset; gl.setRenderTarget(keep, face, mip); if (this.step === this.steps) this.close();
  }
  private close() { const j = this.job; if (!j) return; for (const m of j.mats) m.dispose(); j.quad.dispose(); this.job = null; }
  private happen(time: number) {
    const e = EVENTS[KINDS[this.kind]], U = this.uniforms, at = U.uFlashAt.value as Vector4, streak = U.uStreak.value as Vector4; at.w = streak.w = 0; this.lights = 9; if (!e) return;
    const t = ((time + e.every * 0.75) % e.every) / e.lasts; if (t >= 1) return; // the first one comes after a quarter of the pause
    if (e.lights) { this.lights = t < 0.3 ? 1.03 - 1.06 * t / 0.3 : t < 0.45 ? -0.03 : -0.03 + 1.06 * (t - 0.45) / 0.55; return; }
    const rise = e.rise ?? 0.5, k = t < rise ? smooth(0, rise, t) : (1 - smooth(rise, 1, t)) * (e.rise ? Math.exp(-1.5 * (t - rise)) : 1), A = this.p, a = e.add ?? [0, 0, 0], size = e.size * RAD;
    if (e.at === 'star') A.copy(this.star); else dirOf(e.at, A); if (e.to) A.lerp(dirOf(e.to, this.q), t).normalize();
    if (e.trail && e.to) { const g = Math.min(1, 6 * t, 6 * (1 - t)); (U.uStreakA.value as Vector3).copy(A); dirOf(e.to, this.q).sub(dirOf(e.at as Spot, this.r)).normalize(); (U.uStreakB.value as Vector3).copy(A).addScaledVector(this.q, -e.trail * RAD).normalize(); streak.set(a[0] * g, a[1] * g, a[2] * g, size); return; }
    at.set(A.x, A.y, A.z, 1 / (size * size)); (U.uFlash.value as Vector4).set(a[0] * k, a[1] * k, a[2] * k, (e.mul ?? 0) * k);
  }
  private p = new Vector3(); private q = new Vector3(); private r = new Vector3();
  /** where the painter puts the star that is itself the sight (heroStar in space.glsl.ts) */
  private get star() { const L = this.light, kind = KINDS[this.kind]; return kind === 'binary' ? dirOf([-9.5, 3], this.q) : kind !== 'dyson' && (L.y > 0.62 || L.z > 0.2) ? dirOf([2, 9], this.q) : L; }
  dispose() { this.close(); this.step = 0; this.shown = false; this.cube.dispose(); this.sprites.dispose(); this.twin.dispose(); if (made.get(this.def) === this) made.delete(this.def); }
}

const made = new WeakMap<LevelDef, Space>();
/** one per loaded level, shared by the windows and the dome; the dome disposes it */
export function spaceOf(def: LevelDef): Space { let s = made.get(def); if (!s) made.set(def, s = new Space(def, typeof devicePixelRatio === 'number' && devicePixelRatio > 1 ? 2048 : 1536)); return s; }
/** Paints the outside of a level while it loads, spread over frames; does nothing for the other looks. */
export async function paintSpace(gl: WebGLRenderer, def: LevelDef, stale: () => boolean = () => false): Promise<void> {
  if (def.theme.look !== 'meridian') return; const s = spaceOf(def); s.users++;
  try { await s.paint(gl, stale); } catch (e) { console.warn('outside: painted later', e); } finally { if (!--s.users && !s.shown && stale()) s.dispose(); }
}
