// The nine outsides of the station (look `meridian`). Everything expensive is painted once per level by the GPU into a cube map
// (`Space.bake`); windows, skylights and the dome then only look it up and add what moves (`SPACE_FRAG`): twinkle, a turning wheel, ships.
//
// Scene frame: the hero of each outside hangs near -z, +y is up, +x right. `VIEWS` turns that frame so that the hero stands where a
// chamber's windows look. The star is always where the chamber's light comes from, whatever the frame.
import {
  BufferAttribute, BufferGeometry, Color, Euler, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix3, Matrix4, Mesh, NoBlending, OrthographicCamera, RGBFormat, Scene, ShaderMaterial, UnsignedInt101111Type,
  Vector3, Vector4, WebGLCubeRenderTarget, WebGLRenderTarget, type WebGLRenderer,
} from 'three';
import type { LevelDef, Outside } from '../../level/types';
import { shared } from './glsl';
import { SCENES } from './space.glsl';

/** the order of the scenes in space.glsl.ts */
const KINDS: Outside[] = ['earth', 'moon', 'ring', 'saturn', 'dyson', 'nebula', 'aurora', 'galaxy', 'hole', 'comet', 'shipyard', 'pulsar', 'ice', 'belt', 'protostar', 'storm', 'binary', 'remnant', 'collision', 'wheel', 'edge'];
/** where the hero stands, in degrees: yaw as in `spawn` (0 = -z, 90 = -x), pitch lifts it (chambers that only have skylights), roll tilts it */
const VIEWS: Record<string, [yaw: number, pitch: number, roll: number]> = {
  l01: [270, 0, 8], l02: [286, 10, -4], l03: [272, 10, -5], l04: [347, 14, 0], l05: [314, -14, 0], l06: [288, 12, 0], l07: [198, -8, 0], l08: [283, -9, 0], l09: [250, 12, 6], l10: [290, 10, 6],
  l11: [84, 1, 0], l12: [268, 14, 0], l13: [354, -6, 0], l14: [317, 6, 0], l15: [284, 7, 0], l16: [211, -9, 0], l17: [222, 6, 0], l18: [6, 1, 0], l19: [335, 0, 0], l20: [227, 28, 0], l21: [297, -5, 0],
};

const VERT = /* glsl */`varying vec2 vUv; uniform vec4 uTile; void main() { vUv = mix(uTile.xy, uTile.zw, position.xy); gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0); }`;

/** What windows and dome run per pixel. Only needs vDir. void.ts turns `main` into a function: keep the two declarations and `void main()` as they are. */
export const SPACE_FRAG = /* glsl */`
  uniform vec3 uTop, uBottom, uSunAt, uSunTint; uniform float uTime, uLook, uOpenAir; varying vec3 vDir;
  uniform samplerCube uSpace; uniform sampler2D uSprites; uniform mat3 uFrame; uniform float uKind; uniform vec3 uWheelAt, uWheelX, uWheelY; uniform vec4 uShips[3], uMark;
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
    // a wheel of the station: a painted disc in space, seen at an angle, turning; two rims, so that it has a depth
    vec3 N = cross(uWheelX, uWheelY); float along = dot(s, N), h0 = dot(uWheelAt, N), w = uTime * 0.022, cw = cos(w), sw = sin(w);
    if (dot(s, uWheelAt) > 0.86 * length(uWheelAt) && along * h0 > 0.0) for (int i = 0; i < 2; i++) {
      float h = h0 + (i == 0 ? 0.045 : -0.045) * sign(h0); vec3 q = s * (h / along) - uWheelAt; vec2 p = vec2(dot(q, uWheelX), dot(q, uWheelY)); if (dot(p, p) >= 1.0) continue;
      p = mat2(cw, sw, -sw, cw) * p; vec4 t = textureLod(uSprites, vec2(p.x * 0.25 + 0.25, p.y * 0.5 + 0.5), log2(max(px * abs(h) / (along * along) * 360.0, 1.0))); c = c * (1.0 - t.a) + t.rgb * (i == 0 ? 0.35 : 1.0);
    }
    if (uShips[0].w > 0.0) for (int i = 0; i < 3; i++) {
      // ships: xyz = where they start, w = half their length; they pass along the horizon of the scene
      vec4 S = uShips[i]; float u = 0.0035 * uTime * (i == 1 ? -0.7 : 1.0) / (1.0 + float(i)), cu = cos(u), su = sin(u); vec3 at = vec3(S.x * cu - S.z * su, S.y, S.z * cu + S.x * su), X = normalize(vec3(-at.z, 0.0, at.x)), Y = cross(X, at);
      if (dot(s, at) < 0.9) continue; if (i == 1) X = -X; vec2 p = vec2(dot(s, X), dot(s, Y)) / S.w; if (abs(p.x) > 1.0 || abs(p.y) > 0.5) continue;
      vec4 t = textureLod(uSprites, vec2(p.x * 0.25 + 0.75, p.y * 0.5 + 0.25), log2(max(px / S.w * 512.0, 1.0))); c = c * (1.0 - t.a) + t.rgb;
    }
    gl_FragColor = vec4(c, 1.0);
  }`;

export class Space {
  readonly cube: WebGLCubeRenderTarget; readonly sprites: WebGLRenderTarget; readonly uniforms: Record<string, { value: unknown }>;
  private kind: number; private light: Vector3;
  constructor(private def: LevelDef, readonly size = 2048) {
    const t = def.theme, k = t.sky.intensity, view = VIEWS[def.id] ?? [def.spawn.yaw, 0, 0], rad = Math.PI / 180;
    this.kind = Math.max(0, KINDS.indexOf(t.outside ?? 'earth'));
    const frame = new Matrix4().makeRotationFromEuler(new Euler(view[1] * rad, view[0] * rad, view[2] * rad, 'YXZ')).transpose(), sun = new Vector3(...(t.sun?.dir ?? [-0.5, -0.75, 0.3])).normalize().negate();
    this.light = sun.clone().applyMatrix4(frame);
    // 32 bits per texel, HDR; dithered when painted because the format only has six bits of mantissa
    this.cube = new WebGLCubeRenderTarget(size, { format: RGBFormat, type: UnsignedInt101111Type, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: false, depthBuffer: false });
    this.sprites = new WebGLRenderTarget(2048, 1024, { type: HalfFloatType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: false });
    // the wheel hangs beside the hero, tilted; distance 1 / size on the sky
    const W: Partial<Record<Outside, [number, number, number, number]>> = { earth: [34, 26, 4.2, 62], moon: [-34, 24, 4.6, 58], ring: [0, 4, 60, 0], saturn: [38, 22, 6, 64], dyson: [48, 12, 5, 60], nebula: [36, -8, 6.5, 66], aurora: [30, 30, 5.5, 60], galaxy: [-40, -10, 4.6, 64], hole: [40, 24, 7, 60],
      comet: [-42, -12, 6, 62], pulsar: [38, -8, 6, 64], ice: [-26, 30, 7, 62], belt: [44, -12, 7, 66], protostar: [-32, 6, 6, 60], storm: [-40, 10, 7, 62], binary: [2, -17, 6, 66], remnant: [40, -8, 6, 62], collision: [2, -20, 5.5, 68], wheel: [10, 13, 2.35, 50], edge: [36, -12, 6, 64] };
    const ring = this.kind === 2;
    const [az, el, far, tilt] = W[KINDS[this.kind]] ?? [0, -80, 60, 0], at = new Vector3(0, 0, -far).applyEuler(new Euler(el * rad, -az * rad, 0, 'YXZ')), e = new Euler(tilt * rad, -az * rad + 0.5, 0.35, 'YXZ');
    const ship = (x: number, y: number, w: number) => { const v = new Vector3(0, 0, -1).applyEuler(new Euler(y * rad, -x * rad, 0, 'YXZ')); return new Vector4(v.x, v.y, v.z, w); };
    this.uniforms = {
      uTime: shared.uTime, uTop: { value: new Color(t.sky.top).multiplyScalar(k) }, uBottom: { value: new Color(t.sky.bottom).multiplyScalar(k) }, uSunAt: { value: sun }, uSunTint: { value: new Color(t.sun?.color ?? '#000') },
      uOpenAir: { value: def.openWorld ? 1 : 0 }, uLook: { value: 3 }, uSpace: { value: this.cube.texture }, uSprites: { value: this.sprites.texture }, uFrame: { value: new Matrix3().setFromMatrix4(frame) }, uKind: { value: this.kind },
      uWheelAt: { value: at }, uWheelX: { value: new Vector3(1, 0, 0).applyEuler(e) }, uWheelY: { value: new Vector3(0, 1, 0).applyEuler(e) },
      uShips: { value: ring ? [ship(0, 0, 0), ship(0, 0, 0), ship(0, 0, 0)] : this.kind === 5 ? [ship(-14, 5, 0.26), ship(24, 15, 0.10), ship(-38, 20, 0.055)] : this.kind === 10 ? [ship(-20, -14, 0.17), ship(24, 24, 0.07), ship(-34, 26, 0.04)] : [ship(-20, 9, 0.045), ship(16, 14, 0.03), ship(30, 5, 0.018)] },
      uMark: { value: this.kind === 11 ? ship(3, 13, 1) : ship(17, -29, 0.80) },
    };
  }
  /** Paints what is not there yet (also after a lost context). Call before anything that looks outside is drawn. */
  ready(gl: WebGLRenderer) { if (!(gl.properties.get(this.cube) as { __webglFramebuffer?: unknown }).__webglFramebuffer) this.bake(gl); }
  private bake(gl: WebGLRenderer) {
    const quad = new BufferGeometry(); quad.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
    const sun = this.def.theme.sun, u = { uTile: { value: new Vector4(0, 0, 1, 1) }, uFace: { value: 0 }, uSize: { value: this.size }, uL: { value: this.light }, uSunC: { value: new Color(sun?.color ?? '#fff') } };
    const mk = (kind: number) => new ShaderMaterial({ vertexShader: VERT, fragmentShader: SCENES, uniforms: u, defines: { KIND: kind }, depthTest: false, depthWrite: false, blending: NoBlending, toneMapped: false });
    const mesh = new Mesh(quad, mk(this.kind)), scene = new Scene(), cam = new OrthographicCamera(), ctx = gl.getContext(); mesh.frustumCulled = false; scene.add(mesh);
    const keep = gl.getRenderTarget(), face = gl.getActiveCubeFace(), mip = gl.getActiveMipmapLevel(), auto = gl.autoClear, reset = gl.info.autoReset; gl.autoClear = false; gl.state.buffers.color.setMask(true); ctx.colorMask(true, true, true, true);
    const N = 4;
    for (let f = 0; f < 6; f++) for (let k = 0; k < N * N; k++) {
      // in tiles, so that a slow GPU is never busy for so long that the system stops it; mipmaps after the last one
      this.cube.texture.generateMipmaps = f === 5 && k === N * N - 1; u.uFace.value = f; u.uTile.value.set(k % N, Math.floor(k / N), k % N + 1, Math.floor(k / N) + 1).divideScalar(N);
      gl.setRenderTarget(this.cube, f); gl.render(scene, cam); ctx.flush();
    }
    (mesh.material as ShaderMaterial).dispose(); mesh.material = mk(99); u.uTile.value.set(0, 0, 1, 1); gl.setRenderTarget(this.sprites); gl.render(scene, cam);
    (mesh.material as ShaderMaterial).dispose(); quad.dispose(); gl.autoClear = auto; gl.info.autoReset = reset; gl.setRenderTarget(keep, face, mip);
  }
  dispose() { this.cube.dispose(); this.sprites.dispose(); if (made.get(this.def) === this) made.delete(this.def); }
}

const made = new WeakMap<LevelDef, Space>();
/** one per loaded level, shared by the windows and the dome; the dome disposes it */
export function spaceOf(def: LevelDef): Space { let s = made.get(def); if (!s) made.set(def, s = new Space(def, typeof devicePixelRatio === 'number' && devicePixelRatio > 1 ? 2048 : 1536)); return s; }
