import { GameView } from '../index';
import { mockDef, mockProps, mockStatic, MockWorld, rift } from './mock';
import type { SimEvent } from '../../../sim/state';
import type { Vec3 } from '../../../level/types';
import { Vector3 } from 'three';

const canvas = document.getElementById('c') as HTMLCanvasElement, q = new URLSearchParams(location.search);
const real = q.has('real');
const view = new GameView(canvas, real ? undefined : { createStatic: mockStatic, preloadProps: async () => {}, createProps: mockProps });
view.scaler.enabled = false; view.setQuality((q.get('q') ?? 'high') as 'high');
async function make(act: 1 | 2 | 3 | 4) {
  const file = q.get('level');
  if (file) { // a real level, frozen, seen from its spawn
    const mods = import.meta.glob('../../../level/levels/l*.ts') as Record<string, () => Promise<Record<string, unknown>>>, m = await mods[`../../../level/levels/${file}.ts`]();
    const def = Object.values(m).find((x) => typeof x === 'object' && x !== null && 'build' in x) as import('../../../level/types').LevelDef, w = new MockWorld(def), { World } = await import('../../../sim/world');
    await World.init(); w.entities = new World(def).entities; const s = def.spawn; w.eye.set(s.pos[0], s.pos[1] + 1.6, s.pos[2]); w.q.setFromAxisAngle(new Vector3(0, 1, 0), s.yaw * Math.PI / 180); return w;
  }
  const w = new MockWorld(mockDef(act)); if (!real) return w;
  const { World } = await import('../../../sim/world'); await World.init(); const sim = new World(w.def); w.entities = sim.entities; return w;
}
let world = await make(Number(q.get('act') ?? 1) as 1);
/** one deterministic frame, returned as RGBA bytes */
function frame(dt = 1 / 60, step = true): Uint8Array {
  if (step) world.time += dt; view.render(dt); const g = view.renderer.getContext(), w = canvas.width, h = canvas.height, px = new Uint8Array(w * h * 4); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, px); return px;
}
function diff(a: Uint8Array, b: Uint8Array) { let s = 0, m = 0, n = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); s += d; if (d > m) m = d; if (d > 8) n++; } return { mean: s / a.length, max: m, over8: n / a.length }; }
const api = {
  view, get world() { return world; }, rift, frame, diff, V: Vector3,
  /** n/60 seconds in at most 12 frames (steps stay below the 0.1 s clamp for n <= 70) */
  settle(n = 60) { const k = Math.max(Math.min(n, 12), Math.ceil(n / 5.9)); for (let i = 0; i < k; i++) { world.time += n / 60 / k; view.render(n / 60 / k); } },
  place(id: 'a' | 'b', pos: Vec3, n: Vec3, up: Vec3, born = -10) { world.rifts[id] = Object.assign(world.rifts[id], rift(id, pos, n, up, born)); },
  /** the hand tool is lit by where the eye stands, so hide it when only the world is compared */
  gun(on: boolean) { (view as unknown as { stage: { vmScene: { visible: boolean } } }).stage.vmScene.visible = on; },
  events(e: SimEvent[]) { view.onEvents(e); },
  async load(act: 1 | 2 | 3 | 4) { world = await make(act); await view.load(world); },
  cost() { const i = view.renderer.info, s = (view as unknown as { stage: { rec: { views: number } } }).stage; return { calls: i.render.calls, tris: i.render.triangles, geo: i.memory.geometries, tex: i.memory.textures, views: s?.rec.views, gpu: view.scaler.gpuMs }; },
};
(window as unknown as { dev: typeof api }).dev = api;
await view.load(world); document.title = 'ready';
