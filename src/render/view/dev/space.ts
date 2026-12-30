// Dev page for space.ts: `await space.show('saturn', yaw, pitch, fov)` paints an outside and looks at it (degrees, scene frame: 0,0 = hero).
import { type Mesh, PerspectiveCamera, Scene, type ShaderMaterial, Vector3, WebGLRenderer } from 'three';
import type { LevelDef, Outside } from '../../../level/types';
import { LIGHT, OUTSIDE, styled } from '../../../level/style';
import { LEVELS } from '../../../level/levels';
import { Post } from '../post';
import { shared } from '../glsl';
import { Sky } from '../sky';
import { paintSpace, spaceOf } from '../space';
const gl = new WebGLRenderer({ canvas: document.getElementById('c') as HTMLCanvasElement, antialias: false, depth: false }); gl.setSize(innerWidth, innerHeight, false); gl.autoClear = false; gl.info.autoReset = false;
const post = new Post(gl); post.setQuality('high'); post.setSize(innerWidth, innerHeight); post.setLook('meridian'); const ctx = gl.getContext(), px = new Uint8Array(4), sync = () => ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, px);
let last = '', scene = new Scene(), sky: Sky | null = null, def: LevelDef;
/** yaw NaN = look at the star, pitch and yaw are then ignored */
async function show(id: string, yaw = 0, pitch = 0, fov = 75, time = 0, frame = false, quick = false) {
  let bake = 0; const lv = OUTSIDE[id] ? id : Object.keys(OUTSIDE).find((k) => OUTSIDE[k] === (id as Outside))!;
  if (last !== lv) { sky?.dispose(); scene = new Scene(); def = styled(LEVELS.find((l) => l.id === lv)!, 'station'); sky = new Sky(scene, def, new Vector3(), 10); last = lv; gl.setRenderTarget(null); sync(); const t = performance.now(); spaceOf(def).ready(gl); gl.setRenderTarget(null); sync(); bake = performance.now() - t; }
  shared.uTime.value = time; const c = new PerspectiveCamera(fov, innerWidth / innerHeight, 0.1, 100), r = Math.PI / 180; c.rotation.set(pitch * r, yaw * r, 0, 'YXZ'); c.updateMatrixWorld();
  if (frame) { const m = (spaceOf(def).uniforms.uFrame.value as { elements: number[] }).elements, h = c.matrixWorld.clone(); h.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1); c.matrixAutoUpdate = false; c.matrix.premultiply(h); c.matrixWorldNeedsUpdate = true; c.updateMatrixWorld(true); }
  if (Number.isNaN(yaw)) { c.matrixAutoUpdate = true; c.lookAt(spaceOf(def).uniforms.uSunAt.value as Vector3); c.updateMatrixWorld(true); }
  for (let i = 0; i < 2; i++) sky!.live(gl);
  const draw = () => { post.begin(1); gl.render(scene, c); }; draw(); post.end(); post.finish(time); sync(); if (quick) return null;
  // blended, or a tile based GPU would skip all but the last of the screens
  const mats: ShaderMaterial[] = []; scene.traverse((o) => { const m = (o as Mesh).material as ShaderMaterial | undefined; if (m) { mats.push(m); m.transparent = true; } });
  post.begin(1); gl.render(scene, c); sync(); const t = performance.now(), n = 1000; for (let i = 0; i < n; i++) gl.render(scene, c); post.end(); post.finish(time); sync(); const ms = (performance.now() - t) / n; for (const m of mats) m.transparent = false; draw(); post.end(); post.finish(time); return { lv, bake: Math.round(bake), msPerScreen: +ms.toFixed(3), L: LIGHT[def.theme.outside!].sun!.dir };
}
/** paints as a level does while it loads: how long it takes and the longest gap between two frames meanwhile */
async function paint(id: string) {
  const d = styled(LEVELS.find((l) => l.id === id)!, 'station'); spaceOf(d).dispose(); let on = true, worst = 0, n = 0, t0 = performance.now(); const start = t0; const f = () => { const t = performance.now(); worst = Math.max(worst, t - t0); t0 = t; n++; if (on) requestAnimationFrame(f); }; requestAnimationFrame(f);
  await paintSpace(gl, d); on = false; const ms = performance.now() - start; spaceOf(d).dispose(); return { ms: Math.round(ms), frames: n, worst: Math.round(worst) };
}
(window as unknown as { space: object }).space = { show, paint }; document.title = 'ready';
