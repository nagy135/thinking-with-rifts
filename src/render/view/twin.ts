// Paints the station (twin.mesh.ts) into an outside: once into the cube map while the level loads, so that it costs nothing in play, and the
// one that turns before the window into the sprite sheet, again whenever it has moved by about half a pixel.
import {
  BufferAttribute, BufferGeometry, Color, CustomBlending, DepthTexture, DoubleSide, Euler, Frustum, HalfFloatType, LessEqualCompare, LinearFilter, Matrix4, Mesh, NearestFilter, NoBlending, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera,
  PerspectiveCamera, Quaternion, Scene, ShaderMaterial, Sphere, UnsignedIntType, Vector3, WebGLRenderTarget, type Camera, type CubeTexture, type Texture, type WebGLCubeRenderTarget, type WebGLRenderer,
} from 'three';
import type { Outside } from '../../level/types';
import { DIRS, LAY_FRAG, LAY_VERT, TWIN_FRAG, TWIN_VERT } from './twin.glsl';
import { twinMesh } from './twin.mesh';

type Place = [az: number, el: number, far: number, tilt: [number, number, number], size: number];
/** Where it hangs in each outside: azimuth, elevation, distance, how it is turned, radius of the rings; the farthest first. The near ones climb over the windows */
const PLACES: Partial<Record<Outside, Place[]>> = {
  earth: [[-50, 38, 1.28, [1.02, 0.55, 0], 1.18]], moon: [[-48, 38, 1.35, [1.15, -0.5, 0.15], 1.20]], saturn: [[-70, 46, 1.35, [1.0, -0.85, 0.1], 1.15]], nebula: [[58, 34, 1.35, [1.05, 0.7, -0.1], 1.18]], aurora: [[-46, 40, 1.30, [1.05, -0.6, 0.1], 1.16]],
  galaxy: [[62, 32, 1.35, [1.05, 0.8, 0], 1.18]], hole: [[-52, 34, 1.35, [1.05, -0.75, 0.05], 1.18]], comet: [[58, 38, 1.35, [1.05, 0.7, -0.1], 1.18]], pulsar: [[-52, 40, 1.35, [1.05, -0.7, 0.1], 1.18]], ice: [[-48, 42, 1.35, [1.05, -0.6, 0.1], 1.16]],
  protostar: [[62, 20, 1.5, [1.05, 0.9, 0.1], 1.15]], storm: [[56, 36, 1.35, [1.05, 0.7, -0.1], 1.18]], binary: [[128, 30, 1.35, [1.05, 2.0, -0.1], 1.18]], remnant: [[128, 34, 1.35, [1.05, 1.95, -0.1], 1.18]], collision: [[-60, 34, 1.35, [1.05, -0.75, 0], 1.18]],
  wheel: [[-66, 26, 8, [1.2, 0.2, 0.5], 1.2], [74, 18, 6, [0.5, 0.4, 0.3], 1.2], [-128, 30, 1.35, [1.05, -2.2, 0.1], 1.18]], edge: [[54, 40, 1.35, [1.05, 0.7, -0.1], 1.18]],
};
/** the faces of a cube map as WebGL looks them up: forward, right, up */
const FACES = [[[1, 0, 0], [0, 0, -1], [0, -1, 0]], [[-1, 0, 0], [0, 0, 1], [0, -1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, 1]], [[0, -1, 0], [1, 0, 0], [0, 0, -1]], [[0, 0, 1], [1, 0, 0], [0, -1, 0]], [[0, 0, -1], [-1, 0, 0], [0, -1, 0]]].map((f) => f.map(([x, y, z]) => new Vector3(x, y, z)));
/** a ball round the station without its masts; radians per second; how far the eye may turn before the picture is made again */
const RAD = Math.PI / 180, BALL = 1.03, SPIN = 0.022, STEP = 0.0004;
/** where the turning one hangs (radius 1) and its orientation */
export interface Turning { at: Vector3; pose: Quaternion }

/** depth of the station as the star sees it, and from all the sides the light of the sky comes from */
class Maps {
  readonly sun: WebGLRenderTarget; readonly sky: WebGLRenderTarget; private cam = new OrthographicCamera(-BALL, BALL, BALL, -BALL, 0, 2 * BALL);
  constructor(sun: number, sky: number) { this.sun = Maps.target(sun); this.sky = Maps.target(sky); }
  private static target(size: number) { const t = new WebGLRenderTarget(size, size, { minFilter: NearestFilter, magFilter: NearestFilter, generateMipmaps: false }), d = t.depthTexture = new DepthTexture(size, size, UnsignedIntType); d.compareFunction = LessEqualCompare; d.minFilter = d.magFilter = LinearFilter; return t; }
  /** the camera that looks from d (in the space of the station) at all of it */
  private from(d: Vector3, to: Matrix4) { const c = this.cam; c.position.copy(d).multiplyScalar(BALL); c.up.set(0, 1, 0); if (Math.abs(d.y) > 0.95) c.up.set(1, 0, 0); c.lookAt(0, 0, 0); c.updateMatrixWorld(true); to.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); return c; }
  drawSun(gl: WebGLRenderer, scene: Scene, d: Vector3, to: Matrix4) { gl.setRenderTarget(this.sun); gl.clear(true, true, false); gl.render(scene, this.from(d, to)); }
  drawSky(gl: WebGLRenderer, scene: Scene, dirs: Vector3[], to: Matrix4[]) {
    const t = this.sky, n = t.width / 4; gl.setRenderTarget(t); gl.clear(true, true, false);
    dirs.forEach((d, i) => { t.viewport.set((i & 3) * n, (i >> 2) * n, n, n); gl.setRenderTarget(t); gl.render(scene, this.from(d, to[i])); }); t.viewport.set(0, 0, t.width, t.height);
  }
  dispose() { for (const t of [this.sun, this.sky]) { t.depthTexture?.dispose(); t.dispose(); } }
}

export class Twin {
  private places: Place[]; private dirs: Vector3[] = []; private hull: ShaderMaterial; private shade: ShaderMaterial; private lay: ShaderMaterial; private sheet: ShaderMaterial;
  private body: Mesh; private caster: Mesh; private scene = new Scene(); private dark = new Scene(); private flat = new Scene(); private card: Mesh; private quad = new BufferGeometry(); private eye = new PerspectiveCamera(90, 1, 0.01, 14); private still = new OrthographicCamera();
  /** while painting; and what the turning one keeps */
  private maps: Maps | null = null; private face: WebGLRenderTarget | null = null; private own: Maps | null = null; private shot: WebGLRenderTarget | null = null; private front: WebGLRenderTarget | null = null;
  private angle = 0; private shown = NaN; private lit = NaN; private half = false;
  constructor(kind: Outside, private light: Vector3, sunC: Color, private around: CubeTexture, private turning: Turning | null) {
    this.places = PLACES[kind] ?? []; for (let i = 0; i < DIRS; i++) { const y = 1 - 2 * (i + 0.5) / DIRS, r = Math.sqrt(1 - y * y), g = i * 2.399963; this.dirs.push(new Vector3(Math.cos(g) * r, y, Math.sin(g) * r)); }
    const turn = { value: new Matrix4() }, layer = { transparent: true, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: LAY_VERT, fragmentShader: LAY_FRAG } as const;
    this.hull = new ShaderMaterial({ vertexShader: TWIN_VERT, fragmentShader: TWIN_FRAG, side: DoubleSide, toneMapped: false, uniforms: { uTurn: turn, uL: { value: light }, uSunC: { value: sunC }, uDirs: { value: this.dirs }, uSun: { value: new Matrix4() }, uSky: { value: this.dirs.map(() => new Matrix4()) }, tSun: { value: null }, tSky: { value: null }, uAround: { value: around }, uLod: { value: 9 }, uOn: { value: 9 }, uSoft: { value: 0 } } });
    this.shade = new ShaderMaterial({ side: DoubleSide, toneMapped: false, uniforms: { uTurn: turn }, vertexShader: 'uniform mat4 uTurn; void main() { gl_Position = projectionMatrix * modelViewMatrix * uTurn * vec4(position, 1.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }' });
    this.lay = new ShaderMaterial({ ...layer, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms: { t: { value: null } } }); this.sheet = new ShaderMaterial({ ...layer, transparent: false, blending: NoBlending, uniforms: { t: { value: null }, uFront: { value: null } }, defines: { FRONT: '' } });
    const { geo } = twinMesh(), caster = this.caster = new Mesh(geo, this.shade); this.body = new Mesh(geo, this.hull); this.scene.add(this.body); this.dark.add(caster);
    this.quad.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.card = new Mesh(this.quad, this.lay); this.flat.add(this.card); for (const m of [this.body, caster, this.card]) m.frustumCulled = false; this.eye.matrixAutoUpdate = false;
  }
  /** how much the picture of the turning one is enlarged at that distance: 1 / tangent of half its angle */
  static zoom(far: number) { return 1 / Math.tan(Math.asin(BALL / far)); }
  /** each place: its depth maps, then the six faces; at the end the turning one */
  get steps() { return this.places.length * 7 + (this.turning ? 1 : 0); }
  /** all programs ahead of time */
  async compile(gl: WebGLRenderer, cube: WebGLCubeRenderTarget) {
    if (!this.steps) return; const jobs: Promise<unknown>[] = []; gl.setRenderTarget(cube); for (const [s, c] of [[this.scene, this.eye], [this.dark, this.still], [this.flat, this.still]] as [Scene, Camera][]) jobs.push(gl.compileAsync(s, c)); await Promise.all(jobs);
  }
  /** Paints step i of `steps`. The cube map must have its mipmaps: the light of the sky is read from them */
  step(gl: WebGLRenderer, i: number, cube: WebGLCubeRenderTarget, sprites: WebGLRenderTarget) { this.keeping(gl, () => {
    const n = Math.floor(i / 7), k = i % 7 - 1; this.hull.uniforms.uLod.value = Math.log2(cube.width) - 2; if (n >= this.places.length) { this.finish(); this.shown = NaN; this.shoot(gl, sprites, 0, 9, true); return; }
    const size = this.places[n][4], b = this.body; twinMesh().geo.setDrawRange(0, Infinity); (this.hull.uniforms.uTurn.value as Matrix4).identity(); this.hull.uniforms.uOn.value = 9;
    if (k < 0) { this.put(b, this.places[n]); this.maps ??= new Maps(4096, 4096); this.sunMap(gl, this.maps); this.skyMaps(gl, this.maps); return; }
    const last = k === 5 && n === this.places.length - 1, c = this.eye, [f, r, u] = FACES[k]; c.fov = 90; c.matrix.makeBasis(r, u, f.clone().negate()); c.updateProjectionMatrix(); c.matrixWorldNeedsUpdate = true; c.updateMatrixWorld(true);
    if (!last && !new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)).intersectsSphere(new Sphere(b.position, BALL * size))) return;
    if (this.face?.width !== cube.width) { this.face?.dispose(); this.face = new WebGLRenderTarget(cube.width, cube.width, { type: HalfFloatType, samples: 4, generateMipmaps: false }); } this.picture(gl, this.face!);
    cube.texture.generateMipmaps = last; this.card.material = this.lay; this.lay.uniforms.t.value = this.face!.texture; gl.setRenderTarget(cube, k); gl.render(this.flat, this.still); if (last && !this.turning) this.finish();
  }); }
  /** Keeps the turning one turning; on = how far round its lights burn (above 1: all). Its shadows in one frame, its picture in the next */
  live(gl: WebGLRenderer, time: number, on: number, sprites: WebGLRenderTarget) {
    if (!this.turning || Number.isNaN(this.shown)) return; const a = time * SPIN % (2 * Math.PI), moved = Math.abs(a - this.shown) / this.turning.at.length();
    if (this.half || moved > STEP || Math.abs(on - this.lit) > 0.004) this.keeping(gl, () => this.shoot(gl, sprites, a, on, false));
  }
  private shoot(gl: WebGLRenderer, sprites: WebGLRenderTarget, a: number, on: number, whole: boolean) {
    const { at, pose } = this.turning!, b = this.body, { geo, station } = twinMesh(), first = !this.own; geo.setDrawRange(0, station); b.position.copy(at); b.quaternion.copy(pose); b.scale.setScalar(1); this.own ??= new Maps(2048, 2048);
    if (whole || !this.half) { this.angle = a; (this.hull.uniforms.uTurn.value as Matrix4).makeRotationY(a); this.sunMap(gl, this.own); if (whole || first) this.skyMaps(gl, this.own); this.half = !whole; if (!whole) return; }
    this.half = false; this.shown = this.angle; this.lit = this.hull.uniforms.uOn.value = on; const c = this.eye, far = at.length(); c.fov = 2 * Math.asin(BALL / far) / RAD; c.updateProjectionMatrix(); c.matrix.lookAt(new Vector3(), at, new Vector3(0, 1, 0)); c.matrixWorldNeedsUpdate = true; c.updateMatrixWorld(true); if (whole) this.hide(gl, far);
    this.picture(gl, this.shot ??= new WebGLRenderTarget(1024, 1024, { type: HalfFloatType, samples: 4, generateMipmaps: false }));
    this.card.material = this.sheet; this.sheet.uniforms.t.value = this.shot.texture; this.sheet.uniforms.uFront.value = this.front!.texture; sprites.viewport.set(0, 0, 1024, 1024); gl.setRenderTarget(sprites); gl.render(this.flat, this.still); sprites.viewport.set(0, 0, sprites.width, sprites.height);
  }
  private put(m: Mesh, [az, el, far, tilt, size]: Place) { m.position.set(Math.sin(az * RAD) * Math.cos(el * RAD), Math.sin(el * RAD), -Math.cos(az * RAD) * Math.cos(el * RAD)).multiplyScalar(far); m.quaternion.setFromEuler(new Euler(...tilt, 'YXZ')); m.scale.setScalar(size); }
  /** what of the turning one is behind a nearer one, once: neither place ever moves */
  private hide(gl: WebGLRenderer, far: number) {
    const m = this.caster, turn = this.hull.uniforms.uTurn.value as Matrix4, was = turn.clone(); gl.setRenderTarget(this.front ??= new WebGLRenderTarget(1024, 1024, { samples: 4, generateMipmaps: false })); gl.setClearColor(0, 0); gl.clear(true, true, false); turn.identity();
    for (const p of this.places) if (p[2] < far) { this.put(m, p); gl.render(this.dark, this.eye); } turn.copy(was); m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.setScalar(1);
  }
  private picture(gl: WebGLRenderer, to: WebGLRenderTarget) { gl.setRenderTarget(to); gl.setClearColor(0, 0); gl.clear(true, true, false); gl.render(this.scene, this.eye); }
  private local(d: Vector3) { return d.clone().applyQuaternion(this.body.quaternion.clone().invert()); }
  private sunMap(gl: WebGLRenderer, m: Maps) { const u = this.hull.uniforms; m.drawSun(gl, this.dark, this.local(this.light), u.uSun.value as Matrix4); u.tSun.value = m.sun.depthTexture as Texture; u.uSoft.value = 0.9 / m.sun.width; }
  private skyMaps(gl: WebGLRenderer, m: Maps) { const u = this.hull.uniforms; m.drawSky(gl, this.dark, this.dirs.map((d) => this.local(d)), u.uSky.value as Matrix4[]); u.tSky.value = m.sky.depthTexture as Texture; }
  /** the renderer as it was, whatever is drawn in between */
  private keeping(gl: WebGLRenderer, f: () => void) {
    const t = gl.getRenderTarget(), face = gl.getActiveCubeFace(), mip = gl.getActiveMipmapLevel(), auto = gl.autoClear, reset = gl.info.autoReset, c = gl.getClearColor(new Color()), alpha = gl.getClearAlpha(); gl.autoClear = false; gl.info.autoReset = false; gl.state.buffers.color.setMask(true); gl.getContext().colorMask(true, true, true, true); gl.state.buffers.depth.setMask(true);
    f(); gl.autoClear = auto; gl.info.autoReset = reset; gl.setClearColor(c, alpha); gl.setRenderTarget(t, face, mip);
  }
  /** what only the painting needed */
  private finish() { this.maps?.dispose(); this.face?.dispose(); this.maps = this.face = null; if (!this.turning) twinMesh().geo.dispose(); }
  dispose() { this.finish(); this.own?.dispose(); this.shot?.dispose(); this.front?.dispose(); this.own = this.shot = this.front = null; this.shown = NaN; twinMesh().geo.dispose(); this.quad.dispose(); for (const m of [this.hull, this.shade, this.lay, this.sheet]) m.dispose(); }
}
