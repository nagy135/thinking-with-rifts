// Dev viewer: ?level=dev-gallery&q=high . window.shot(pos, target, opts) renders one frame.
import { ACESFilmicToneMapping, Color, CubeCamera, HalfFloatType, Mesh, MeshStandardMaterial, PMREMGenerator, PerspectiveCamera, Scene, SphereGeometry, SphericalHarmonics3, Vector3, WebGLCubeRenderTarget, WebGLRenderer } from 'three';
import { buildLevel } from '../../../level/builder';
import type { LevelDef } from '../../../level/types';
import type { RiftState } from '../../../sim/state';
import type { Quality } from '../../contracts';
import { createStatic, createSurfaceBox, patchPropMaterial } from '../index';
import { devLevels } from './levels';

const real = import.meta.glob('../../../level/levels/*.ts');
const P = new URLSearchParams(location.search), id = P.get('level') ?? 'dev-gallery';
let def = devLevels.find((l) => l.id === id);
for (const k in real) if (!def && k.includes(id)) def = Object.values(await real[k]() as Record<string, LevelDef>).find((x) => x && typeof x === 'object' && 'build' in x);
if (P.get('nobake')) { const f = window.fetch; window.fetch = (u, o) => String(u).includes('lightmaps') ? Promise.resolve(new Response('', { status: 404 })) : f(u, o); }
const level = buildLevel(def!), renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
document.body.append(renderer.domElement); renderer.setSize(innerWidth, innerHeight); renderer.toneMapping = ACESFilmicToneMapping;
const scene = new Scene(), cam = new PerspectiveCamera(75, innerWidth / innerHeight, 0.05, 400), t0 = performance.now();
scene.background = new Color(def!.theme.fog.color);
const stat = await createStatic(level, def!, (P.get('q') ?? 'high') as Quality); scene.add(stat.group); renderer.toneMappingExposure = def!.theme.exposure ?? 1;
const loadMs = performance.now() - t0;
const balls = [0.15, 0.6].flatMap((rough) => [0, 1].map((metal) => {
  const sh = { value: Array.from({ length: 9 }, () => new Vector3()) };
  const m = new Mesh(new SphereGeometry(0.4, 48, 32), patchPropMaterial(new MeshStandardMaterial({ color: metal ? 0xd8a860 : 0xe8e8e8, roughness: rough, metalness: metal }), sh));
  scene.add(m); return { m, sh };
}));
const movers = (['ceramic', 'graphite', 'brass'] as const).map((mat) => { const sh = { value: Array.from({ length: 9 }, () => new Vector3()) }, m = createSurfaceBox([2, 1, 2], mat, sh, (P.get('q') ?? 'high') as Quality); m.visible = false; scene.add(m); return { m, sh }; });
const tmp = new SphericalHarmonics3(), ev = new Vector3(...def!.spawn.pos).add(new Vector3(0, 3, 0));
function env(at: Vector3) {
  const rt = new WebGLCubeRenderTarget(128, { type: HalfFloatType }), cc = new CubeCamera(0.1, 300, rt); cc.position.copy(at); renderer.toneMapping = 0;
  balls.forEach((b) => b.m.visible = false); cc.update(renderer, scene); balls.forEach((b) => b.m.visible = true); renderer.toneMapping = ACESFilmicToneMapping;
  const p = new PMREMGenerator(renderer).fromCubemap(rt.texture); stat.setEnvironment(p.texture); balls.forEach((b) => { b.m.material.envMap = p.texture; b.m.material.needsUpdate = true; });
}
const rift = (id: 'a' | 'b'): RiftState => ({ id, open: false, pos: new Vector3(), normal: new Vector3(0, 0, 1), up: new Vector3(0, 1, 0), right: new Vector3(1, 0, 0), bornAt: 0 });
const rifts = { a: rift('a'), b: rift('b') };
stat.update(1, rifts); if (P.get('env') !== '0') env(ev);
type V = [number, number, number];
Object.assign(window, {
  stat, scene, renderer, info: { loadMs },
  setRift(k: 'a' | 'b', pos: V, n: V, up: V) { const r = rifts[k]; r.open = true; r.pos.set(...pos); r.normal.set(...n); r.up.set(...up); r.right.crossVectors(r.up, r.normal); },
  shot(pos: V, look: V, time = 3, ball?: V, mover?: V) {
    cam.position.set(...pos); cam.lookAt(...look);
    balls.forEach((b, i) => { b.m.visible = !!ball; if (ball) { b.m.position.set(ball[0] + i, ball[1], ball[2]); stat.probe(b.m.position, tmp); tmp.coefficients.forEach((c, j) => b.sh.value[j].copy(c)); } });
    movers.forEach((b, i) => { b.m.visible = !!mover; if (mover) { b.m.position.set(mover[0] + i * 2.6, mover[1], mover[2]); b.m.rotation.y = i * 0.3; stat.probe(b.m.position, tmp); tmp.coefficients.forEach((c, j) => b.sh.value[j].copy(c)); } });
    stat.update(time, rifts); renderer.render(scene, cam); return renderer.info.render.calls;
  },
  bench(pos: V, look: V, n = 60) {
    cam.position.set(...pos); cam.lookAt(...look); const gl = renderer.getContext(), px = new Uint8Array(4); renderer.render(scene, cam); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const t = performance.now(); for (let i = 0; i < n; i++) renderer.render(scene, cam); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return (performance.now() - t) / n;
  },
});
document.title = 'ready';
