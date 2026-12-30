// The Institute seen from outside: the flight that opens the game, a short passage before each further act, and the ending. The ways are in arrival.routes.ts.
// Draws through the view's own HDR target, bloom and grade, while a chamber may load into the same view. `dispose` gives everything back.
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DepthTexture, DoubleSide, HalfFloatType, InstancedBufferAttribute, InstancedMesh, LessEqualCompare, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NearestFilter, NoBlending, OrthographicCamera,
  PerspectiveCamera, Points, Quaternion, RGBFormat, Scene, ShaderMaterial, UnsignedIntType, UnsignedInt101111Type, Vector3, Vector4, WebGLCubeRenderTarget, WebGLRenderTarget, type Camera, type WebGLRenderer,
} from 'three';
import type { GameView } from './index';
import { DEPTH_FRAG, LIGHT_FRAG, LIGHT_VERT, SKY_FRAG, SKY_VERT, skyShader, STATION_FRAG, STATION_VERT } from './arrival.glsl';
import { buildShip, buildStation, buildWeight, DOCKS, GOAL, HALL, polar, RIM } from './arrival.mesh';
import { adrift, ROUTES, smooth, type Route, type RouteName, type Shot } from './arrival.routes';
import { buildLock, LOCK_FRAG, LOCK_VERT, lockFrame } from './arrival.lock';
import { writeCode } from './ink';

const rad = Math.PI / 180, clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** degrees in the ring's plane: the sun stands at 0, a little above the edge of the planet */
const SUN = new Vector3(Math.cos(-5 * rad), Math.sin(-5 * rad), 0), DOWN = new Vector3(0.18, -0.978, -0.104).normalize(), DAY = new Vector3(Math.cos(3 * rad), Math.sin(3 * rad), 0);

const Y1 = new Vector3(0, 1, 0), NIGHT = new Vector3();
interface Ship { size: number; at: Vector3; dir: Vector3; speed: number; roll: number; /** drifts without an up: how it lies, and what it turns about */ loose?: [Quaternion, Vector3, number] }

export class Arrival {
  /** seconds since the first picture */
  t = -1;
  ready = false;
  private scene = new Scene(); private cam = new PerspectiveCamera(46, 1, 2, 120000); private cube: WebGLCubeRenderTarget; private maps: WebGLRenderTarget[] = []; private trash: { dispose(): void }[] = []; private u; private sky!: ShaderMaterial; private lights!: ShaderMaterial;
  private ships: Ship[] = []; private fleet!: InstancedMesh; private out = -1; private dead = false; private seen = new Vector3();
  private way: Route; private weight!: Mesh; private solid = new Scene(); private eyeA!: OrthographicCamera; private wake = { value: 9 }; private flare = { value: 0 }; private side = 0;
  constructor(private view: GameView, /** no movement: one picture */ readonly still = false, readonly name: RouteName = 'arrival') {
    this.way = ROUTES[name]; this.flare.value = this.way.haze;
    const big = Math.min(2, devicePixelRatio || 1) * innerHeight > 1000;
    this.cube = new WebGLCubeRenderTarget(big ? 2048 : 1536, { format: RGBFormat, type: UnsignedInt101111Type, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: false, depthBuffer: false });
    this.u = { uSpace: { value: this.cube.texture }, uSunDir: { value: SUN }, uSunC: { value: new Color(1.0, 0.86, 0.66).multiplyScalar(9) }, uEye: { value: this.seen }, uShA: { value: new Matrix4() }, uShB: { value: new Matrix4() }, tShA: { value: null as unknown }, tShB: { value: null as unknown }, uTime: { value: 0 }, uGoal: { value: Math.floor(GOAL.angle / HALL) }, uGoalLit: { value: 1.0 }, uWake: this.wake, uOpen: { value: name === 'arrival' ? 1 : 0 } };
  }
  get length() { return this.still && this.name === 'arrival' ? 8 : this.way.length; }
  /** 0..1: how much of the light ahead covers the picture */
  get light() { const g = this.still ? 2 : this.way.glare; return this.out >= 0 ? clamp(this.out / 0.45) : g && isFinite(this.length) ? smooth(this.length - g, this.length + 0.05, this.t) : 0; }
  /** the picture makes room for a panel on its left half */
  aside() { this.side = 0.5; }
  get done() { return this.out >= 0 ? this.out > 0.5 : this.t >= this.length; }
  /** the clock starts; until then nothing is drawn */
  go() { this.away = true; }
  private away = false; private from = new Vector3(); private unlock = new Matrix4();
  /** colour of what covers the picture at the end */
  get ends() { return this.way.ends === 'light' && this.out < 0 && !this.still ? LIGHT : NIGHT; }
  /** goes to light at once */
  skip() { if (this.out < 0) this.out = this.t >= 0 ? 0 : 1; }

  /** Builds, paints and compiles everything. In small steps with pauses, so nothing else has to wait for it. */
  prepare(): Promise<void> { return this.busy = this.build(); }
  private busy: Promise<void> = Promise.resolve();
  private async build(): Promise<void> {
    const gl = this.view.renderer, rest = () => new Promise<void>((r) => setTimeout(r, 0)), own = <T extends { dispose(): void }>(x: T) => { this.trash.push(x); return x; };
    const station = own(buildStation(this.way.fine)); await rest(); if (this.dead) return;
    const shell = (uniforms: ShaderMaterial['uniforms']) => own(new ShaderMaterial({ vertexShader: STATION_VERT, fragmentShader: STATION_FRAG, uniforms, side: DoubleSide, blending: NoBlending, toneMapped: false })), hull = shell(this.u), body = new Mesh(station, hull); body.frustumCulled = false; this.scene.add(body);
    const bob = own(buildWeight()), skin = shell({ ...this.u, uWake: { value: 9 } }); this.weight = new Mesh(bob, skin); this.weight.frustumCulled = false; this.weight.matrixAutoUpdate = false; this.scene.add(this.weight);
    if (this.name === 'arrival') { const lock = new Mesh(own(buildLock()), own(new ShaderMaterial({ vertexShader: LOCK_VERT, fragmentShader: LOCK_FRAG, uniforms: { uFrom: { value: this.from }, uTime: this.u.uTime }, side: DoubleSide, blending: NoBlending, toneMapped: false }))); lock.applyMatrix4(lockFrame()); lock.updateMatrixWorld(); this.unlock.copy(lock.matrixWorld).invert(); this.scene.add(lock); }
    this.addShips(hull, own); this.addLights(own);
    const quad = own(new BufferGeometry()); quad.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.sky = own(new ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, uniforms: { uSpace: this.u.uSpace, uSunDir: this.u.uSunDir, uDownTo: { value: DOWN }, uFlare: this.flare, uInv: { value: new Matrix4() } }, depthWrite: false, blending: NoBlending, toneMapped: false })); const dome = new Mesh(quad, this.sky); dome.frustumCulled = false; dome.renderOrder = 5; this.scene.add(dome);
    // the sky, tile by tile
    const pu = { uTile: { value: new Vector4() }, uFace: { value: 0 }, uSize: { value: this.cube.width }, uL: { value: SUN }, uSunC: { value: new Color('#ffe2b8') }, uDownTo: { value: DOWN }, uDay: { value: DAY } }, paint = new ShaderMaterial({ vertexShader: 'varying vec2 vUv; uniform vec4 uTile; void main() { vUv = mix(uTile.xy, uTile.zw, position.xy * 0.5 + 0.5); gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0); }', fragmentShader: skyShader(), uniforms: pu, defines: { KIND: 0 }, depthTest: false, depthWrite: false, blending: NoBlending, toneMapped: false });
    const card = own(new BufferGeometry()); card.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); card.setIndex([0, 1, 2, 0, 2, 3]); const easel = new Scene(), tile = new Mesh(card, paint), flat = new OrthographicCamera(); tile.frustumCulled = false; easel.add(tile);
    await gl.compileAsync(easel, flat).catch(() => {}); if (this.dead) { paint.dispose(); return; }
    const N = 3; for (let f = 0; f < 6; f++) { for (let k = 0; k < N * N; k++) {
      this.cube.texture.generateMipmaps = f === 5 && k === N * N - 1; pu.uFace.value = f; pu.uTile.value.set(k % N, Math.floor(k / N), k % N + 1, Math.floor(k / N) + 1).divideScalar(N); this.into(gl, this.cube, f, easel, flat, false); } gl.getContext().flush(); await rest(); if (this.dead) { paint.dispose(); return; } }
    paint.dispose();
    // the shadows never change: the whole station once, and the stretch we pass again, finer
    const depth = own(new ShaderMaterial({ vertexShader: STATION_VERT, fragmentShader: DEPTH_FRAG, side: DoubleSide })), only = this.solid; for (const g of [station, bob]) { const cast = new Mesh(g, depth); cast.frustumCulled = false; cast.matrixAutoUpdate = false; only.add(cast); }
    this.u.uShB.value.makeTranslation(9, 0, 0); // nothing lies in there unless the route asks for it
    for (const [c, r, m, t] of [[new Vector3(0, -500, 0), 2760, this.u.uShA, this.u.tShA], [...(this.way.sharp ?? [new Vector3(), 0]), this.u.uShB, this.u.tShB]] as const) {
      if (!r) { t.value = this.u.tShA.value; continue; }
      const map = new WebGLRenderTarget(4096, 4096, { minFilter: NearestFilter, magFilter: NearestFilter, generateMipmaps: false, depthBuffer: true }); map.depthTexture = new DepthTexture(4096, 4096, UnsignedIntType); map.depthTexture.compareFunction = LessEqualCompare; map.depthTexture.minFilter = map.depthTexture.magFilter = LinearFilter; this.maps.push(map);
      const eye = new OrthographicCamera(-r, r, r, -r, 0, 12000); eye.position.copy(c).addScaledVector(SUN, 6000); eye.lookAt(c); eye.updateMatrixWorld(); m.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse); if (t === this.u.tShA) this.eyeA = eye; this.into(gl, map, 0, only, eye, true); t.value = map.depthTexture; await rest(); if (this.dead) return;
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
    if (this.name === 'ending') { let n = 11; const r = () => { n = (n * 16807) % 2147483647; return n / 2147483647; }, v = () => new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
      for (let i = 0; i < 26; i++) this.ships.push({ size: 60 + 90 * r(), at: polar(r() * 6.283, 700 + 4200 * r(), -2600 + 4300 * r()), dir: v(), speed: 3 + 9 * r(), roll: 0, loose: [new Quaternion().setFromUnitVectors(new Vector3(1, 0, 0), v()), v(), 0.02 + 0.05 * r()] }); }
    // traffic: two on the way out, one that crosses close by, a few far away
    else { add(95, polar(w + 18 * rad, RIM + 520, -250), new Vector3(0.55, -0.06, 0.62), 46); add(60, polar(w + 11 * rad, RIM + 330, 95), new Vector3(0.80, 0.05, 0.10), 38, 0.2); add(44, polar(w + 14 * rad, RIM + 210, 150), new Vector3(0.9, 0.02, 0.2), 30);
    add(120, polar(w + 34 * rad, RIM + 2300, -900), new Vector3(0.7, 0.03, -0.5), 60, 0.3); add(80, polar(w + 60 * rad, RIM + 900, 420), new Vector3(0.9, -0.03, -0.2), 40); add(90, polar(w - 40 * rad, RIM + 900, 260), new Vector3(-0.2, 0.1, -1), 50); add(70, polar(w - 20 * rad, RIM + 1500, -420), new Vector3(-0.7, 0.08, -0.6), 55); }
    if (this.name === 'act2') { add(60, polar(0.05, 760, -330), new Vector3(0.12, -0.04, 1), 42); add(46, polar(2.75, 900, -420), new Vector3(0.35, 0.03, 1), 36); } else if (this.name === 'act3') { add(60, polar(0.5, 1900, 820), new Vector3(-0.3, 0.05, -1), 45); add(45, polar(-0.35, 1300, 980), new Vector3(0.4, 0, 1), 30); } else if (this.name === 'act4') { add(70, polar(1.0, 900, -2700), new Vector3(0.6, -0.1, -0.8), 30); add(45, polar(1.9, 420, -2950), new Vector3(0.9, 0.05, -0.3), 18); }
    const g = own(buildShip()); g.setAttribute('aSeed', new InstancedBufferAttribute(new Float32Array(this.ships.map((s, i) => (s.speed ? 1 : -1) * (i * 13.7 + 3))), 1)); this.fleet = new InstancedMesh(g, mat, this.ships.length); this.fleet.frustumCulled = false; this.scene.add(this.fleet); this.trash.push(this.fleet);
  }
  private addLights(own: <T extends { dispose(): void }>(x: T) => T) {
    const p: number[] = [], l: number[] = [], c: number[] = [], add = (v: Vector3, size: number, beat: number, phase: number, k: number, col: [number, number, number]) => { p.push(v.x, v.y, v.z); l.push(size, beat, phase, k); c.push(...col); }, WARM: [number, number, number] = [1, 0.62, 0.3], RED: [number, number, number] = [1, 0.10, 0.05], COLD: [number, number, number] = [0.6, 0.85, 1];
    for (let i = 0; i < 48; i++) { const t = i * Math.PI / 24; add(polar(t, RIM + 9, 116), 9, 1.6, -i * 0.42, 5, RED); add(polar(t, RIM + 9, -116), 9, 1.6, -i * 0.42, 5, RED); add(polar(t, RIM - 246, 0), 14, 0, 0, 2.5, WARM); }
    for (let i = 0; i < 24; i++) add(polar(i * Math.PI / 12, 1660, 844), 14, 0, 0, 2.2, COLD);
    add(new Vector3(0, 2116, 0), 40, 1.1, 0, 9, RED); if (this.name !== 'ending') add(new Vector3(0, -3166, 0), 46, 1.1, 1.5, 9, WARM);
    const g = own(new BufferGeometry()); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('aLight', new BufferAttribute(new Float32Array(l), 4)); g.setAttribute('color', new BufferAttribute(new Float32Array(c), 3));
    this.lights = own(new ShaderMaterial({ vertexShader: LIGHT_VERT, fragmentShader: LIGHT_FRAG, uniforms: { uTime: this.u.uTime, uPx: { value: 1000 } }, blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false })); const s = new Points(g, this.lights); s.frustumCulled = false; s.renderOrder = 9; this.scene.add(s);
  }

  private m = new Matrix4(); private q = new Quaternion();
  private shot: Shot = { pos: new Vector3(), dir: new Vector3(), roll: 0, fov: 46, near: 2 };
  private frameCamera(t: number) {
    const c = this.cam, s = this.shot; this.way.shot(t, s); c.position.copy(s.pos); c.up.copy(s.up ?? Y1); c.lookAt(s.dir.add(s.pos)); c.quaternion.multiply(this.q.setFromAxisAngle(new Vector3(0, 0, 1), s.roll * rad));
    c.fov = s.fov; c.aspect = this.view.post.w / this.view.post.h || 16 / 9; if (c.aspect < 1.5) c.fov *= 1 + (1.5 - c.aspect) * 0.35; c.near = s.near; if (this.side > 1e-4) c.setViewOffset(2, 1, -this.side, 0, 2, 1); else c.clearViewOffset(); c.aspect = this.view.post.w / this.view.post.h || 16 / 9; c.updateProjectionMatrix(); c.updateMatrixWorld(); this.seen.copy(c.position); this.from.copy(c.position).applyMatrix4(this.unlock);
  }
  /** what only happens in the ending: the weight leaves, the lights go on */
  private letGo(t: number) {
    adrift(t, this.weight.matrix); this.weight.matrixWorldNeedsUpdate = true; this.wake.value = 0.02 + Math.max(0, t - 4) / 30; const cast = this.solid.children[1]; if (!cast) return;
    cast.matrix.copy(this.weight.matrix); cast.matrixWorldNeedsUpdate = true; this.into(this.view.renderer, this.maps[0], 0, this.solid, this.eyeA, true);
  }
  private moveShips(t: number) {
    const X = new Vector3(), Y = new Vector3(), Z = new Vector3(); this.ships.forEach((s, i) => { if (s.loose) { const [q, axis, rate] = s.loose; this.m.compose(X.copy(s.at).addScaledVector(s.dir, s.speed * 60 * (1 - Math.exp(-t / 60))), this.q.setFromAxisAngle(axis, rate * t).multiply(q), Y.setScalar(s.size)); this.fleet.setMatrixAt(i, this.m); return; } X.copy(s.dir); Z.crossVectors(X, Y.set(0, 1, 0)).normalize(); Y.crossVectors(Z, X); this.m.makeBasis(X, Y, Z).multiply(new Matrix4().makeRotationX(s.roll)).scale(new Vector3(s.size, s.size, s.size)).setPosition(X.x * s.speed * t + s.at.x, X.y * s.speed * t + s.at.y, X.z * s.speed * t + s.at.z); this.fleet.setMatrixAt(i, this.m); }); this.fleet.instanceMatrix.needsUpdate = true;
  }

  /** one picture; call it once per frame */
  render(dt: number) {
    if (!this.ready || this.dead || !this.away) return; if (this.t < 0) this.t = 0; else { if (this.out < 0) this.t += dt; else this.out += dt; }
    this.draw(this.t, this.dusk(this.t));
  }
  private dusk(t: number) { return 1 - smooth(0.1, this.still ? 2.6 : this.way.rise + 0.1, t); }
  private draw(t: number, dark: number) {
    const { renderer: gl, post, scaler } = this.view, T = this.still ? this.way.still : t; this.u.uTime.value = 40 + t; this.moveShips(T); if (this.name === 'ending') this.letGo(T);
    scaler.update(this.ready ? 1 / 60 : 0); gl.info.reset(); scaler.begin(); post.begin(scaler.scale); this.frameCamera(T);
    this.lights.uniforms.uPx.value = post.h / (2 * Math.tan(this.cam.fov * rad / 2)); this.sky.uniforms.uInv.value.copy(this.cam.matrixWorld).setPosition(0, 0, 0).multiply(this.cam.projectionMatrixInverse);
    gl.state.viewport(this.view4.set(0, 0, post.w, post.h)); gl.render(this.scene, this.cam); post.end();
    // borrowed for one picture: a chamber may be loading into the same view. No beams: the tiny disc of the sun is too sparse for that pass
    const S = post.sun, sun = S.clone(), fx = { ...post.fx }, colour = post.fadeColor.clone(), exposure = post.exposure;
    S.z = 0;
    post.setLook('meridian'); post.exposure = 1; Object.assign(post.fx, { speed: 0, panX: 0, panY: 0, calm: 0, pass: 0.7 * (this.shot.pass ?? 0), turn: 0, hurt: 0, fade: Math.max(dark, this.light) }); if (this.light > dark) post.fadeColor.copy(this.ends);
    post.finish(t); scaler.end(); S.copy(sun); Object.assign(post.fx, fx); post.fadeColor.copy(colour); post.exposure = exposure;
  }
  private view4 = new Vector4();
  /** one picture at a given time, for checks */
  show(t: number, side = 0) { this.t = t; this.side = side; this.draw(t, this.still ? 0 : this.dusk(t)); }

  /** gives all memory back; what is still being compiled goes as soon as it is done */
  dispose() {
    if (this.dead) return; this.dead = true; this.ready = false;
    void this.busy.catch(() => {}).then(() => { for (const x of this.trash) x.dispose(); for (const m of this.maps) { m.depthTexture?.dispose(); m.dispose(); } this.cube.dispose(); this.scene.clear(); this.solid.clear(); this.trash = []; this.maps = []; });
  }
}
/** colour of the light we fly into; the chamber opens out of the same one */
export const LIGHT = new Vector3(1.0, 0.93, 0.82);
