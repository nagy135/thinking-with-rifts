// The main renderer. See recursion.ts for how rifts nest, post.ts for the picture, effects.ts for what events look like.
import {
  FogExp2, PerspectiveCamera, Quaternion, Scene, Vector3, WebGLRenderer, NoToneMapping, type WebGLRenderTarget,
} from 'three';
import { TICK, type RiftState, type SimEvent, type WorldView } from '../../sim/state';
import type { CreateStatic, PropsWorld, Quality, StaticWorld, View } from '../contracts';
import { playEvents } from './effects';
import { captureEnvironment, openSpot } from './env';
import { shared } from './glsl';
import { codeGate, dropEdgeCode, installEdgeCode, writeCode } from './ink';
import { LAYER_EYE, MateSigns, mateOnScreen, type MateSpot } from './mate';
import { Particles, sheetSpots } from './particles';
import { Post } from './post';
import { FAR, NEAR, RiftRecursion } from './recursion';
import { RiftVisuals } from './rifts';
import { ResolutionScaler } from './scaler';
import { Sky } from './sky';
import { paintSpace } from './space';

installEdgeCode();

export interface ViewDeps {
  createStatic: CreateStatic;
  preloadProps: () => Promise<void>;
  createProps: (world: WorldView, stat: StaticWorld, quality: Quality) => PropsWorld;
}
const PRESET: Record<Quality, { depth: number; dpr: number; motes: number; minScale: number }> = {
  low: { depth: 2, dpr: 1, motes: 0, minScale: 0.5 }, medium: { depth: 3, dpr: 1.25, motes: 200, minScale: 0.55 },
  high: { depth: 5, dpr: 1.5, motes: 420, minScale: 0.6 }, ultra: { depth: 7, dpr: 2, motes: 700, minScale: 0.7 },
};

async function realDeps(): Promise<ViewDeps> {
  const [s, p] = await Promise.all([import('../static/index'), import('../props/index')]);
  return { createStatic: s.createStatic, preloadProps: p.preloadProps, createProps: p.createProps };
}

/** everything that belongs to one loaded level */
interface Stage {
  world: WorldView; scene: Scene; vmScene: Scene; stat: StaticWorld; props: PropsWorld; sky: Sky; parts: Particles; rifts: RiftVisuals; rec: RiftRecursion; env: WebGLRenderTarget | null;
  /** co-op only */ signs: MateSigns | null;
}

export class GameView implements View {
  readonly renderer: WebGLRenderer;
  readonly camera = new PerspectiveCamera(75, 1, NEAR, FAR);
  readonly post: Post; readonly scaler: ResolutionScaler;
  /** no Bodkin on screen (title view) */
  hideTool = false;
  /** co-op: where the other player is on the screen in this picture; null = alone, or not there. For the arrow at the edge */
  mateSpot: MateSpot | null = null; /** where the other one points */ markSpot: MateSpot | null = null;
  private vmCamera = new PerspectiveCamera(58, 1, 0.01, 10);
  private stage: Stage | null = null; private quality: Quality = 'high';
  private fov = 75; private motion = 1; private token = 0; private lost = false;
  private fadeIn = 1; private deadT = -1; private passT = 9; private turnT = 9; private speed = 0; private trauma = 0;
  private eye = new Vector3(); private quat = new Quaternion(); private shake = new Quaternion(); private axis = new Vector3();
  private gate: ReturnType<typeof codeGate>;
  private onLost = (e: Event) => { e.preventDefault(); this.lost = true; };
  private onRestored = () => { this.lost = false; this.scaler.restore(); this.setQuality(this.quality); if (this.stage) { this.stage.rec.prime(this.stage.rifts.limitObj); this.capture(this.stage); } };

  constructor(readonly canvas: HTMLCanvasElement, private deps?: ViewDeps) {
    this.renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    const r = this.renderer; r.autoClear = false; r.toneMapping = NoToneMapping; r.info.autoReset = false; r.setClearColor(0x000000, 1);
    this.gate = codeGate(r); this.post = new Post(r); this.scaler = new ResolutionScaler(r.getContext() as WebGL2RenderingContext);
    canvas.addEventListener('webglcontextlost', this.onLost); canvas.addEventListener('webglcontextrestored', this.onRestored);
    this.camera.matrixAutoUpdate = false; this.camera.layers.enable(LAYER_EYE);
    this.setQuality('high');
  }

  async load(world: WorldView, onProgress?: (f: number, what: string) => void): Promise<void> {
    this.unload();
    const token = this.token, stale = () => token !== this.token, say = (f: number, w: string) => onProgress?.(f, w);
    say(0.02, 'waking the lamps');
    const deps = this.deps ??= await realDeps(); if (stale()) return;
    const [stat] = await Promise.all([deps.createStatic(world.level, world.def, this.quality), deps.preloadProps(), paintSpace(this.renderer, world.def, stale)]);
    if (stale()) { stat.dispose(); return; }
    say(0.7, 'setting the pieces');
    const { def, level } = world, scene = new Scene(), vmScene = new Scene(), t = def.theme;
    scene.matrixWorldAutoUpdate = false;
    scene.fog = new FogExp2(t.fog.color, t.fog.density); shared.uFogColor.value.set(t.fog.color); shared.uFogDensity.value = t.fog.density; shared.uTime.value = world.time;
    const c = new Vector3(level.nx / 2, level.ny / 2, level.nz / 2);
    const props = deps.createProps(world, stat, this.quality);
    scene.add(stat.group, props.group); vmScene.add(props.viewmodel, this.gate);
    const s: Stage = {
      world, scene, vmScene, stat, props, sky: new Sky(scene, def, c, c.length()), parts: new Particles(scene, this.quality === 'low' ? 1024 : 3072, PRESET[this.quality].motes, t),
      rifts: new RiftVisuals(this.renderer, scene, t.look, level), rec: new RiftRecursion(this.renderer, scene), env: null, signs: world.mate ? new MateSigns(scene) : null,
    };
    s.rec.setWorld(world.rifts, level); s.rec.drawLimit = s.rifts.drawLimit; s.rec.prime(s.rifts.limitObj);
    if (t.look === 'meridian') { dropEdgeCode(scene); dropEdgeCode(vmScene); }
    if (t.look === 'ink') s.parts.addSheets(sheetSpots(level, 60));
    this.post.setLook(t.look, t.act); this.post.exposure = t.exposure ?? 1;
    this.stage = s; this.applyQuality(); this.resize();
    say(0.8, 'polishing reflections'); this.capture(s);
    say(0.9, 'threading the shaders');
    const pos = new Vector3(); world.camera(pos, this.quat); this.place(pos, this.quat);
    // compile with everything visible so the first rift does not stutter
    scene.updateMatrixWorld(); const hidden: { visible: boolean }[] = []; s.rifts.group.traverse((o) => { if (!o.visible) { o.visible = true; hidden.push(o); } }); s.parts.mesh.visible = true;
    // programs depend on the bound target (linear HDR, not the canvas)
    const gl = this.renderer, warm = s.rec.helpers(s.rifts.limitMaterial);
    try { gl.setRenderTarget(this.post.target); const jobs = [gl.compileAsync(scene, this.camera), gl.compileAsync(vmScene, this.vmCamera), gl.compileAsync(warm, this.camera)]; gl.setRenderTarget(null); await Promise.all(jobs); } catch { /* compiled lazily instead */ }
    warm.clear();
    for (const o of hidden) o.visible = false;
    if (stale()) return;
    this.render(0); this.warmUp(s); // uploads geometry and textures behind the loading screen
    this.fresh = true; this.post.fx.calm = 0; this.fadeIn = 1; this.deadT = -1; this.passT = this.turnT = 9; this.speed = this.trauma = this.dip = this.dipV = 0;
    say(1, 'ready');
  }

  /** Drivers build pipelines on the first draw, so draw every kind of rift step once: far, near and at the recursion limit. The picture is thrown away. */
  private warmUp(s: Stage) {
    const c = this.camera, f = new Vector3(0, 0, -1).transformDirection(c.matrixWorld), up = new Vector3(0, 1, 0).transformDirection(c.matrixWorld);
    const fake = (id: 'a' | 'b', dist: number, dir: number): RiftState => { const normal = f.clone().multiplyScalar(dir); return { id, open: true, pos: c.getWorldPosition(new Vector3()).addScaledVector(f, dist), normal, up, right: new Vector3().crossVectors(up, normal), bornAt: 0 }; };
    const seen: { visible: boolean }[] = []; s.rifts.group.traverse((o) => { if (!o.visible) { o.visible = true; seen.push(o); } });
    const dust = s.parts.mesh.visible; s.parts.mesh.visible = true; s.signs?.warm(c);
    for (const d of [0.2, 3]) { s.rec.setWorld({ a: fake('a', d, -1), b: fake('b', -3, 1) }, null); this.post.begin(this.scaler.scale); s.rec.render(c, this.post.w, this.post.h); this.post.end(); }
    for (const o of seen) o.visible = false; s.parts.mesh.visible = dust;
    s.rec.setWorld(s.world.rifts, s.world.level); this.renderer.setRenderTarget(null);
  }

  private capture(s: Stage) {
    const spawn = s.world.def.spawn.pos, at = openSpot(s.world.level, new Vector3(spawn[0], spawn[1] + 1.6, spawn[2]));
    const keep = [s.props.group.visible, s.rifts.group.visible, s.parts.motes.visible, s.parts.mesh.visible];
    s.props.group.visible = s.rifts.group.visible = s.parts.motes.visible = s.parts.mesh.visible = false; s.rec.enabled = false;
    s.stat.setEnvironment(null); s.stat.update(s.world.time, s.world.rifts); s.scene.updateMatrixWorld(true);
    s.env?.dispose(); s.env = captureEnvironment(this.renderer, s.scene, at); writeCode(this.renderer, true);
    [s.props.group.visible, s.rifts.group.visible, s.parts.motes.visible, s.parts.mesh.visible] = keep; s.rec.enabled = true;
    s.stat.setEnvironment(s.env.texture); s.props.setEnvironment(s.env.texture);
  }

  private place(eye: Vector3, q: Quaternion) {
    const c = this.camera; c.position.copy(eye); c.quaternion.copy(q); c.updateMatrix(); c.matrixWorld.copy(c.matrix); c.matrixWorldInverse.copy(c.matrixWorld).invert();
  }

  render(dt: number): void {
    const s = this.stage; if (!s || this.lost) return;
    const { world } = s, time = world.time + world.alpha * TICK, p = world.player; dt = Math.min(dt, 0.1);
    shared.uTime.value = time; shared.uDown.value.copy(p.down);
    this.scaler.update(dt);

    // camera: the simulation owns the position; we only ever add rotation, so the eye can never be pushed across a rift
    const goal = Math.min(1, Math.max(0, (p.vel.length() - 11) / 22)); this.speed += (goal - this.speed) * (1 - Math.exp(-dt * (goal > this.speed ? 3.5 : 7)));
    world.camera(this.eye, this.quat);
    this.trauma = Math.max(0, this.trauma - dt * 1.7);
    const sh = (this.trauma * this.trauma * 0.03 + this.speed * 0.0022) * this.motion;
    if (sh > 1e-5) { const a = time * 23; this.quat.multiply(this.shake.setFromAxisAngle(this.axis.set(Math.sin(a * 1.1), Math.sin(a * 1.31 + 2), Math.sin(a * 0.93 + 4) * 0.7), sh)); }
    const fov = Math.min(120, this.fov + 8 * this.speed * this.motion);
    if (Math.abs(this.camera.fov - fov) > 1e-3) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
    if (this.dip || this.dipV) { for (let t = dt; t > 0; t -= 0.01) { const h = Math.min(t, 0.01); this.dipV -= (196 * this.dip + 16.8 * this.dipV) * h; this.dip += this.dipV * h; } if (Math.abs(this.dip) + Math.abs(this.dipV) < 1e-4) this.dip = this.dipV = 0; this.quat.multiply(this.shake.setFromAxisAngle(this.axis.set(1, 0, 0), -this.dip * this.motion)); }
    this.place(this.eye, this.quat); this.turning(dt);

    s.stat.update(time, world.rifts); s.props.update(dt, this.camera); s.rifts.update(dt, time, world.rifts); s.parts.update();
    if (world.mate) { (s.signs ??= new MateSigns(s.scene)).update(dt, world, this.camera); this.mateSpot = mateOnScreen(this.camera, world); this.markSpot = s.signs.spot(world, this.camera); } else this.mateSpot = this.markSpot = null;
    s.scene.updateMatrixWorld();
    this.screenFx(dt, p.health, p.dead);

    const sun = world.def.theme.sun, S = this.post.sun; S.z = 0;
    if (sun) { // on the screen, or a little beside it
      const w = this.sunAt.set(sun.dir[0], sun.dir[1], sun.dir[2]).normalize().multiplyScalar(-500).add(this.eye).applyMatrix4(this.camera.matrixWorldInverse);
      if (w.z < -1) { w.applyMatrix4(this.camera.projectionMatrix); const off = Math.max(Math.abs(w.x), Math.abs(w.y)); S.set(w.x * 0.5 + 0.5, w.y * 0.5 + 0.5, Math.min(1, Math.max(0, (1.35 - off) / 0.35))); }
    }
    this.renderer.info.reset(); this.scaler.begin(); s.sky.live(this.renderer);
    this.post.begin(this.scaler.scale);
    s.rec.render(this.camera, this.post.w, this.post.h);
    if (!this.hideTool && s.props.viewmodel.visible && !p.dead) {
      writeCode(this.renderer, true); this.renderer.clearDepth(); this.vmCamera.aspect = this.camera.aspect; this.vmCamera.updateProjectionMatrix();
      this.renderer.render(s.vmScene, this.vmCamera); this.post.markTool();
    }
    this.post.end(); this.post.finish(time); this.scaler.end();
  }

  /** Fast turns: the edge of vision is what makes people dizzy, so there the picture softens along the turn and dims a little. The middle, where one looks, stays as it is */
  private comfort = 0.5; private was = new Quaternion(); private delta = new Quaternion(); private fresh = true;
  private turning(dt: number) {
    const f = this.post.fx, d = this.delta.copy(this.was).invert().multiply(this.quat), s = d.w < 0 ? -2 : 2, x = d.x * s, y = d.y * s, jump = this.fresh || dt <= 0 || this.passT < 0.05 || Math.hypot(x, y) > 0.6; this.was.copy(this.quat); this.fresh = false;
    const wx = jump ? 0 : x / dt, wy = jump ? 0 : y / dt, tv = 2 * Math.tan(this.camera.fov * Math.PI / 360), len = this.comfort / 60; // as long as a shutter that is open for that part of a 60th of a second
    f.panX = Math.max(-0.05, Math.min(0.05, wy * len / (tv * this.camera.aspect))); f.panY = Math.max(-0.05, Math.min(0.05, -wx * len / tv));
    const k = Math.min(1, Math.max(0, (Math.hypot(wx, wy) - 1.8) / 5)), goal = k * k * (3 - 2 * k) * this.comfort; f.calm += (goal - f.calm) * (1 - Math.exp(-dt * (goal > f.calm ? 14 : 5)));
  }

  private screenFx(dt: number, health: number, dead: boolean) {
    const f = this.post.fx, m = this.motion; this.passT += dt; this.turnT += dt; this.fadeIn = Math.max(0, this.fadeIn - dt * 2.2);
    const env = (t: number, k: number) => t > 6 * k ? 0 : (t / k) * Math.exp(1 - t / k); // starts at zero: nothing jumps in the frame of a crossing
    f.speed = this.speed * (0.25 + 0.75 * m) * (m > 0 ? 1 : 0); f.pass = env(this.passT, 0.09) * 0.55 * m; f.turn = env(this.turnT, 0.16) * m;
    this.deadT = dead ? (this.deadT < 0 ? 0 : this.deadT + dt) : -1;
    f.hurt += ((dead ? 1 : Math.min(1, (1 - health) * 1.1)) - f.hurt) * (1 - Math.exp(-dt * 9));
    f.fade = Math.max(this.fadeIn * this.fadeIn * (3 - 2 * this.fadeIn), dead ? Math.min(1, Math.max(0, this.deadT - 0.15) / 0.55) : 0);
  }

  /** nod of the head after a hard landing: a spring on the pitch, radians. Rotation only */
  private dip = 0; private dipV = 0;
  private tip = new Vector3(); private sunAt = new Vector3();
  /** The tool is drawn with its own field of view: find the point of the world that covers its muzzle on screen. */
  private muzzle(s: Stage): Vector3 | null {
    const m = s.props.viewmodel.userData.muzzle as Vector3 | undefined; if (!m || m.z > -0.05 || this.hideTool || !s.props.viewmodel.visible) return null;
    const k = Math.tan(this.camera.fov * Math.PI / 360) / Math.tan(this.vmCamera.fov * Math.PI / 360);
    return this.tip.set(m.x * k, m.y * k, m.z).applyMatrix4(this.camera.matrixWorld);
  }

  onEvents(ev: SimEvent[]): void {
    const s = this.stage; if (!s || !ev.length) return;
    s.props.onEvents(ev); playEvents(ev, s.parts, s.world, this.muzzle(s), (s.props.group.userData.mateTip as Vector3 | undefined) ?? null);
    for (const e of ev) {
      if (e.t === 'riftPass' && e.who === 'player') this.passT = 0;
      else if (e.t === 'gravity') this.turnT = 0;
      else if (e.t === 'respawn') { this.fadeIn = 1; this.trauma = this.dip = this.dipV = 0; }
      else if (e.t === 'land') { if (e.speed > 12) this.dipV = (3 + Math.min(2, (e.speed - 12) / 6)) * Math.PI / 180 * 28; this.trauma = Math.max(this.trauma, Math.min(0.8, (e.speed - 7) / 24)); }
      else if (e.t === 'launch' && e.who === 'player') this.trauma = Math.max(this.trauma, 0.55);
      else if (e.t === 'bounce' && e.who === 'player') this.trauma = Math.max(this.trauma, 0.4);
      else if (e.t === 'hurt') this.trauma = Math.max(this.trauma, 0.5);
      else if (e.t === 'mark') s.signs?.mark(e.by, e.pos, e.normal, e.echo);
    }
  }

  setQuality(q: Quality): void { this.quality = q; this.post.setQuality(q); this.applyQuality(); this.resize(); }
  private applyQuality() {
    const P = PRESET[this.quality]; this.scaler.min = P.minScale;
    if (this.stage) { this.stage.rec.maxDepth = P.depth; this.stage.parts.motes.visible = P.motes > 0; }
  }
  setFov(deg: number): void { this.fov = deg; }
  setComfort(amount: number): void { this.comfort = Math.min(1, Math.max(0, amount)); }
  setMotion(amount: number): void { this.motion = Math.min(1, Math.max(0, amount)); }

  resize(): void {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight; if (!w || !h) return;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, PRESET[this.quality].dpr)); this.renderer.setSize(w, h, false);
    this.post.setSize(this.canvas.width, this.canvas.height); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  /** Extra particles for other modules (plumb-field motes and the like). */
  get particles(): Particles | null { return this.stage?.parts ?? null; }

  unload(): void {
    this.token++; this.mateSpot = this.markSpot = null; const s = this.stage; if (!s) return; this.stage = null;
    s.signs?.dispose(); s.rec.dispose(); s.rifts.dispose(); s.parts.dispose(); s.sky.dispose(); s.props.dispose(); s.stat.dispose(); s.env?.dispose(); s.scene.clear(); s.vmScene.clear();
    this.renderer.renderLists.dispose(); this.renderer.setRenderTarget(null); this.renderer.clear();
  }
  dispose(): void { this.unload(); this.post.dispose(); this.canvas.removeEventListener('webglcontextlost', this.onLost); this.canvas.removeEventListener('webglcontextrestored', this.onRestored); this.renderer.dispose(); }
}
