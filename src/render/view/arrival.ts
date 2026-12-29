// The opening of the game: a flight of about seventeen seconds towards the Institute, along its great ring and into one lit window.
// Draws through the view's own HDR target, bloom and grade, while the first chamber may load into the same view. `dispose` gives everything back.
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DepthTexture, DoubleSide, HalfFloatType, InstancedBufferAttribute, InstancedMesh, LessEqualCompare, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NearestFilter, NoBlending, OrthographicCamera,
  PerspectiveCamera, Points, Quaternion, RGBFormat, Scene, ShaderMaterial, UnsignedIntType, UnsignedInt101111Type, Vector3, Vector4, WebGLCubeRenderTarget, WebGLRenderTarget, type Camera, type WebGLRenderer,
} from 'three';
import type { GameView } from './index';
import { DEPTH_FRAG, LIGHT_FRAG, LIGHT_VERT, SKY_FRAG, SKY_VERT, skyShader, STATION_FRAG, STATION_VERT } from './arrival.glsl';
import { buildShip, buildStation, DOCKS, GOAL, HALL, polar, RIM, WALL } from './arrival.mesh';
import { writeCode } from './ink';

const rad = Math.PI / 180, clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** degrees in the ring's plane: the sun stands at 0, a little above the edge of the planet */
const SUN = new Vector3(Math.cos(-5 * rad), Math.sin(-5 * rad), 0), DOWN = new Vector3(0.18, -0.978, -0.104).normalize(), DAY = new Vector3(Math.cos(3 * rad), Math.sin(3 * rad), 0), GOAL_DEG = GOAL.angle / rad;

/** The camera: time, angle round the axis (relative to the window), metres before the rim, metres above the ring, then where it looks: compass and height in degrees, roll, field of view */
type Key = [t: number, angle: number, dist: number, y: number, yaw: number, pitch: number, roll: number, fov: number];
const PATH: Key[] = [
  [0, 37, 6400, -1060, 356, -5, 2, 46],
  [3.8, 36.5, 4500, -900, 327, -2, 1.5, 46],
  [6.7, 32, 2300, -600, 323, 1, -1, 48],
  [9.3, 20, 620, -170, 336, 3, -4, 52],
  [11.8, 10, 190, -38, 345, 1, -3, 54],
  [14.2, 3.6, 112, -10, 315, 0, -1, 53],
  [16.1, 0.45, 60, -3, GOAL_DEG + 186, 0, 0, 50],
  [18, 0, 6, -2, GOAL_DEG + 180, 0, 0, 46],
];
export const LENGTH = 18;
/** monotone where the keys are, smooth in between */
function spline(k: number, t: number, map = (x: number) => x): number {
  const n = PATH.length; let i = 0; while (i < n - 2 && t > PATH[i + 1][0]) i++;
  const T = (j: number) => PATH[j][0], Y = (j: number) => map(PATH[j][k]), s = (j: number) => (Y(j + 1) - Y(j)) / (T(j + 1) - T(j)), slope = (j: number) => { if (j === 0) return s(0) * 0.8; if (j === n - 1) return s(n - 2) * 0.7; const a = s(j - 1), b = s(j), ha = T(j) - T(j - 1), hb = T(j + 1) - T(j); return a * b <= 0 ? 0 : (a * hb + b * ha) / (ha + hb); };
  const h = T(i + 1) - T(i), u = clamp((t - T(i)) / h), a = slope(i) * h, b = slope(i + 1) * h, y0 = Y(i), y1 = Y(i + 1), u2 = u * u, u3 = u2 * u; return y0 * (2 * u3 - 3 * u2 + 1) + a * (u3 - 2 * u2 + u) + y1 * (3 * u2 - 2 * u3) + b * (u3 - u2);
}

interface Ship { size: number; at: Vector3; dir: Vector3; speed: number; roll: number }

export class Arrival {
  /** seconds since the first picture */
  t = -1;
  ready = false;
  private scene = new Scene(); private cam = new PerspectiveCamera(46, 1, 2, 60000); private cube: WebGLCubeRenderTarget; private maps: WebGLRenderTarget[] = []; private trash: { dispose(): void }[] = []; private u; private sky!: ShaderMaterial; private lights!: ShaderMaterial;
  private ships: Ship[] = []; private fleet!: InstancedMesh; private out = -1; private dead = false; private seen = new Vector3();
  constructor(private view: GameView, /** no movement: one picture */ readonly still = false) {
    const big = Math.min(2, devicePixelRatio || 1) * innerHeight > 1000;
    this.cube = new WebGLCubeRenderTarget(big ? 2048 : 1536, { format: RGBFormat, type: UnsignedInt101111Type, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: false, depthBuffer: false });
    this.u = { uSpace: { value: this.cube.texture }, uSunDir: { value: SUN }, uSunC: { value: new Color(1.0, 0.86, 0.66).multiplyScalar(9) }, uEye: { value: this.seen }, uShA: { value: new Matrix4() }, uShB: { value: new Matrix4() }, tShA: { value: null as unknown }, tShB: { value: null as unknown }, uTime: { value: 0 }, uGoal: { value: Math.floor(GOAL.angle / HALL) }, uGoalLit: { value: 1.0 } };
  }
  get length() { return this.still ? 8 : LENGTH; }
  /** 0..1: how much of the light of the window covers the picture */
  get light() { return this.out >= 0 ? clamp(this.out / 0.45) : this.still ? smooth(this.length - 2, this.length - 0.05, this.t) : smooth(LENGTH - 0.95, LENGTH - 0.05, this.t); }
  get done() { return this.out >= 0 ? this.out > 0.5 : this.t >= this.length; }
  /** the clock starts; until then nothing is drawn */
  go() { this.away = true; }
  private away = false;
  /** goes to light at once */
  skip() { if (this.out < 0) this.out = this.t >= 0 ? 0 : 1; }

  /** Builds, paints and compiles everything. In small steps with pauses, so nothing else has to wait for it. */
  prepare(): Promise<void> { return this.busy = this.build(); }
  private busy: Promise<void> = Promise.resolve();
  private async build(): Promise<void> {
    const gl = this.view.renderer, rest = () => new Promise<void>((r) => setTimeout(r, 0)), own = <T extends { dispose(): void }>(x: T) => { this.trash.push(x); return x; };
    const station = own(buildStation([GOAL.angle - 24 * rad, GOAL.angle + 36 * rad])); await rest(); if (this.dead) return;
    const hull = own(new ShaderMaterial({ vertexShader: STATION_VERT, fragmentShader: STATION_FRAG, uniforms: this.u, side: DoubleSide, blending: NoBlending, toneMapped: false })), body = new Mesh(station, hull); body.frustumCulled = false; this.scene.add(body);
    this.addShips(hull, own); this.addLights(own);
    const quad = own(new BufferGeometry()); quad.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.sky = own(new ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, uniforms: { uSpace: this.u.uSpace, uSunDir: this.u.uSunDir, uDownTo: { value: DOWN }, uInv: { value: new Matrix4() } }, depthWrite: false, blending: NoBlending, toneMapped: false })); const dome = new Mesh(quad, this.sky); dome.frustumCulled = false; dome.renderOrder = 5; this.scene.add(dome);
    // the sky, tile by tile
    const pu = { uTile: { value: new Vector4() }, uFace: { value: 0 }, uSize: { value: this.cube.width }, uL: { value: SUN }, uSunC: { value: new Color('#ffe2b8') }, uDownTo: { value: DOWN }, uDay: { value: DAY } }, paint = new ShaderMaterial({ vertexShader: 'varying vec2 vUv; uniform vec4 uTile; void main() { vUv = mix(uTile.xy, uTile.zw, position.xy * 0.5 + 0.5); gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0); }', fragmentShader: skyShader(), uniforms: pu, defines: { KIND: 0 }, depthTest: false, depthWrite: false, blending: NoBlending, toneMapped: false });
    const card = own(new BufferGeometry()); card.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); card.setIndex([0, 1, 2, 0, 2, 3]); const easel = new Scene(), tile = new Mesh(card, paint), flat = new OrthographicCamera(); tile.frustumCulled = false; easel.add(tile);
    await gl.compileAsync(easel, flat).catch(() => {}); if (this.dead) { paint.dispose(); return; }
    const N = 3; for (let f = 0; f < 6; f++) { for (let k = 0; k < N * N; k++) {
      this.cube.texture.generateMipmaps = f === 5 && k === N * N - 1; pu.uFace.value = f; pu.uTile.value.set(k % N, Math.floor(k / N), k % N + 1, Math.floor(k / N) + 1).divideScalar(N); this.into(gl, this.cube, f, easel, flat, false); } gl.getContext().flush(); await rest(); if (this.dead) { paint.dispose(); return; } }
    paint.dispose();
    // the shadows never change: the whole station once, and the stretch we pass again, finer
    const depth = own(new ShaderMaterial({ vertexShader: STATION_VERT, fragmentShader: DEPTH_FRAG, side: DoubleSide })), only = new Scene(), cast = new Mesh(station, depth); cast.frustumCulled = false; only.add(cast);
    const mid = polar(GOAL.angle + 7 * rad, RIM - 60, 0); for (const [c, r, m, t] of [[new Vector3(0, -500, 0), 2760, this.u.uShA, this.u.tShA], [mid, 560, this.u.uShB, this.u.tShB]] as const) {
      const map = new WebGLRenderTarget(4096, 4096, { minFilter: NearestFilter, magFilter: NearestFilter, generateMipmaps: false, depthBuffer: true }); map.depthTexture = new DepthTexture(4096, 4096, UnsignedIntType); map.depthTexture.compareFunction = LessEqualCompare; map.depthTexture.minFilter = map.depthTexture.magFilter = LinearFilter; this.maps.push(map);
      const eye = new OrthographicCamera(-r, r, r, -r, 0, 12000); eye.position.copy(c).addScaledVector(SUN, 6000); eye.lookAt(c); eye.updateMatrixWorld(); m.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse); this.into(gl, map, 0, only, eye, true); t.value = map.depthTexture; await rest(); if (this.dead) return;
    }
    // programs depend on the bound target
    this.frameCamera(0); const keep = gl.getRenderTarget(); gl.setRenderTarget(this.view.post.target); const job = gl.compileAsync(this.scene, this.cam); gl.setRenderTarget(keep); await job.catch(() => {}); if (this.dead) return;
    this.draw(0, 1); await rest(); this.ready = !this.dead;
  }
  private into(gl: WebGLRenderer, to: WebGLRenderTarget, face: number, scene: Scene, cam: Camera, clear: boolean) {
    const keep = gl.getRenderTarget(), kf = gl.getActiveCubeFace(), km = gl.getActiveMipmapLevel(), reset = gl.info.autoReset; writeCode(gl, true); gl.setRenderTarget(to, face); if (clear) gl.clear(true, true, false); gl.render(scene, cam); gl.info.autoReset = reset; gl.setRenderTarget(keep, kf, km);
  }

  private addShips(mat: ShaderMaterial, own: <T extends { dispose(): void }>(x: T) => T) {
    const add = (size: number, at: Vector3, dir: Vector3, speed: number, roll = 0) => this.ships.push({ size, at, dir: dir.normalize(), speed, roll }), w = GOAL.angle;
    for (const d of DOCKS) { const t = d * rad, a = new Vector3(-Math.sin(t), 0, Math.cos(t)); add(64 + (d % 5) * 11, polar(t, RIM + 226, -98).addScaledVector(a, 20), a.clone().multiplyScalar(d % 2 ? 1 : -1), 0); }
    // traffic: two on the way out, one that crosses close by, a few far away
    add(95, polar(w + 18 * rad, RIM + 520, -250), new Vector3(0.55, -0.06, 0.62), 46); add(60, polar(w + 11 * rad, RIM + 330, 95), new Vector3(0.80, 0.05, 0.10), 38, 0.2); add(44, polar(w + 14 * rad, RIM + 210, 150), new Vector3(0.9, 0.02, 0.2), 30);
    add(120, polar(w + 34 * rad, RIM + 2300, -900), new Vector3(0.7, 0.03, -0.5), 60, 0.3); add(80, polar(w + 60 * rad, RIM + 900, 420), new Vector3(0.9, -0.03, -0.2), 40); add(90, polar(w - 40 * rad, RIM + 900, 260), new Vector3(-0.2, 0.1, -1), 50); add(70, polar(w - 20 * rad, RIM + 1500, -420), new Vector3(-0.7, 0.08, -0.6), 55);
    const g = own(buildShip()); g.setAttribute('aSeed', new InstancedBufferAttribute(new Float32Array(this.ships.map((s, i) => (s.speed ? 1 : -1) * (i * 13.7 + 3))), 1)); this.fleet = new InstancedMesh(g, mat, this.ships.length); this.fleet.frustumCulled = false; this.scene.add(this.fleet); this.trash.push(this.fleet);
  }
  private addLights(own: <T extends { dispose(): void }>(x: T) => T) {
    const p: number[] = [], l: number[] = [], c: number[] = [], add = (v: Vector3, size: number, beat: number, phase: number, k: number, col: [number, number, number]) => { p.push(v.x, v.y, v.z); l.push(size, beat, phase, k); c.push(...col); }, WARM: [number, number, number] = [1, 0.62, 0.3], RED: [number, number, number] = [1, 0.10, 0.05], COLD: [number, number, number] = [0.6, 0.85, 1];
    for (let i = 0; i < 48; i++) { const t = i * Math.PI / 24; add(polar(t, RIM + 9, 116), 9, 1.6, -i * 0.42, 5, RED); add(polar(t, RIM + 9, -116), 9, 1.6, -i * 0.42, 5, RED); add(polar(t, RIM - 246, 0), 14, 0, 0, 2.5, WARM); }
    for (let i = 0; i < 24; i++) add(polar(i * Math.PI / 12, 1660, 844), 14, 0, 0, 2.2, COLD);
    add(new Vector3(0, 2116, 0), 40, 1.1, 0, 9, RED); add(new Vector3(0, -3166, 0), 46, 1.1, 1.5, 9, WARM);
    const g = own(new BufferGeometry()); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('aLight', new BufferAttribute(new Float32Array(l), 4)); g.setAttribute('color', new BufferAttribute(new Float32Array(c), 3));
    this.lights = own(new ShaderMaterial({ vertexShader: LIGHT_VERT, fragmentShader: LIGHT_FRAG, uniforms: { uTime: this.u.uTime, uPx: { value: 1000 } }, blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false })); const s = new Points(g, this.lights); s.frustumCulled = false; s.renderOrder = 9; this.scene.add(s);
  }

  private m = new Matrix4(); private q = new Quaternion();
  private frameCamera(t: number) {
    const c = this.cam, d = Math.exp(spline(2, t, Math.log)), angle = GOAL.angle + spline(1, t) * rad, yaw = spline(4, t) * rad, pitch = spline(5, t) * rad; c.position.copy(polar(angle, WALL + d, spline(3, t)));
    const f = new Vector3(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch)); c.up.set(0, 1, 0); c.lookAt(f.add(c.position)); c.quaternion.multiply(this.q.setFromAxisAngle(new Vector3(0, 0, 1), spline(6, t) * rad));
    c.fov = spline(7, t); c.aspect = this.view.post.w / this.view.post.h || 16 / 9; if (c.aspect < 1.5) c.fov *= 1 + (1.5 - c.aspect) * 0.35; c.near = clamp(d * 0.02, 0.3, 12); c.updateProjectionMatrix(); c.updateMatrixWorld(); this.seen.copy(c.position);
  }
  private moveShips(t: number) {
    const X = new Vector3(), Y = new Vector3(), Z = new Vector3(); this.ships.forEach((s, i) => { X.copy(s.dir); Z.crossVectors(X, Y.set(0, 1, 0)).normalize(); Y.crossVectors(Z, X); this.m.makeBasis(X, Y, Z).multiply(new Matrix4().makeRotationX(s.roll)).scale(new Vector3(s.size, s.size, s.size)).setPosition(X.x * s.speed * t + s.at.x, X.y * s.speed * t + s.at.y, X.z * s.speed * t + s.at.z); this.fleet.setMatrixAt(i, this.m); }); this.fleet.instanceMatrix.needsUpdate = true;
  }

  /** one picture; call it once per frame */
  render(dt: number) {
    if (!this.ready || this.dead || !this.away) return; if (this.t < 0) this.t = 0; else { if (this.out < 0) this.t += dt; else this.out += dt; }
    this.draw(this.t, this.still ? 1 - smooth(0.2, 2.6, this.t) : 1 - smooth(0.1, 2.4, this.t));
  }
  private draw(t: number, dark: number) {
    const { renderer: gl, post, scaler } = this.view, T = this.still ? 3 : t; this.u.uTime.value = 40 + t; this.moveShips(this.still ? t : t);
    scaler.update(this.ready ? 1 / 60 : 0); gl.info.reset(); scaler.begin(); post.begin(scaler.scale); this.frameCamera(T);
    this.lights.uniforms.uPx.value = post.h / (2 * Math.tan(this.cam.fov * rad / 2)); this.sky.uniforms.uInv.value.copy(this.cam.matrixWorld).setPosition(0, 0, 0).multiply(this.cam.projectionMatrixInverse);
    gl.state.viewport(this.view4.set(0, 0, post.w, post.h)); gl.render(this.scene, this.cam); post.end();
    // borrowed for one picture: a chamber may be loading into the same view. No beams: the tiny disc of the sun is too sparse for that pass
    const S = post.sun, sun = S.clone(), fx = { ...post.fx }, colour = post.fadeColor.clone(), exposure = post.exposure;
    S.z = 0; post.setLook('meridian'); post.exposure = 1; Object.assign(post.fx, { speed: 0, pass: 0, turn: 0, hurt: 0, fade: Math.max(dark, this.light) }); if (this.light > dark) post.fadeColor.copy(LIGHT);
    post.finish(t); scaler.end(); S.copy(sun); Object.assign(post.fx, fx); post.fadeColor.copy(colour); post.exposure = exposure;
  }
  private view4 = new Vector4();
  /** one picture at a given time, for checks */
  show(t: number) { this.t = t; this.draw(t, this.still ? 0 : 1 - smooth(0.1, 2.4, t)); }

  /** gives all memory back; what is still being compiled goes as soon as it is done */
  dispose() {
    if (this.dead) return; this.dead = true; this.ready = false;
    void this.busy.catch(() => {}).then(() => { for (const x of this.trash) x.dispose(); for (const m of this.maps) { m.depthTexture?.dispose(); m.dispose(); } this.cube.dispose(); this.scene.clear(); this.trash = []; this.maps = []; });
  }
}
/** colour of the light we fly into; the chamber opens out of the same one */
export const LIGHT = new Vector3(1.0, 0.93, 0.82);
