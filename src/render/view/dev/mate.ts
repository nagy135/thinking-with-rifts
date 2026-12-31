// The other player of a co-op chamber, walked about by hand in a real level. Driven by mate.shoot.ts
import { Matrix4, Quaternion, Vector3 } from 'three';
import { styled } from '../../../level/style';
import type { LevelDef, RiftId, Slot, Vec3 } from '../../../level/types';
import type { MateState, SimEvent } from '../../../sim/state';
import { mateOnScreen } from '../mate';
import { GameView } from '../index';
import { MockWorld, rift } from './mock';

export interface Pose { pos: Vec3; yaw?: number; pitch?: number; /** m/s along right, up, forward of where they look */ go?: Vec3; down?: Vec3; air?: boolean; h?: number; hold?: string; dead?: boolean; here?: boolean; /** degrees a second */ turn?: number }
const q = new URLSearchParams(location.search), canvas = document.getElementById('c') as HTMLCanvasElement, view = new GameView(canvas); view.scaler.enabled = false; view.setQuality('high'); if (q.has('nokick')) view.setMotion(0);
const mods = import.meta.glob(['../../../level/levels/l*.ts', '../../../level/coop/m*.ts']) as Record<string, () => Promise<Record<string, unknown>>>, file = q.get('level') ?? 'l01', key = Object.keys(mods).find((k) => k.includes(`/${file}`))!;
const def = styled(Object.values(await mods[key]()).find((x) => typeof x === 'object' && x !== null && 'build' in x) as LevelDef, 'station'), w = new MockWorld(def), slot = Number(q.get('mate') ?? 1) as Slot, solo = q.has('solo');
const { World } = await import('../../../sim/world'); await World.init(); w.entities = new World(def).entities;
const state = (s: Slot): MateState => ({ ...w.player, pos: new Vector3(), prevPos: new Vector3(), vel: new Vector3(), down: new Vector3(0, -1, 0), view: new Quaternion(), eye: new Vector3(), slot: s, here: true, h: 1.75 });
const mate = state(slot); (w as { slot: Slot }).slot = (1 - slot) as Slot; if (!solo) w.mate = mate; w.alpha = 1; if (q.has('gun')) w.gun = q.get('gun') as 'a';
const face = (m: MateState | MockWorld['player'], yaw: number, pitch: number) => { const up = m.down.clone().negate(), f = Math.abs(up.y) > 0.5 ? new Vector3(0, 0, -1) : new Vector3(0, 1, 0), z = f.applyAxisAngle(up, yaw), x = new Vector3().crossVectors(z, up); z.applyAxisAngle(x, pitch); m.view.setFromRotationMatrix(new Matrix4().lookAt(new Vector3(), z, up)); return x; };
let yaw = 0;
const api = {
  view, w, mate, V: Vector3, rift, spot: () => mateOnScreen(view.camera, w),
  /** the pose is reached after `sec` seconds of moving as it says */
  run(p: Pose, sec: number, who: MateState | MockWorld['player'] = mate, draw = 4) {
    const N = Math.max(1, Math.round(sec * 60)), dt = 1 / 60, end = new Vector3(...p.pos), go = p.go ?? [0, 0, 0]; who.down.set(...(p.down ?? [0, -1, 0])); who.onGround = !p.air; who.holding = p.hold ?? null; who.dead = !!p.dead; if ('here' in who) { who.here = p.here !== false; who.h = p.h ?? 1.75; }
    for (let i = 1; i <= N; i++) {
      yaw = (p.yaw ?? 0) * Math.PI / 180 - (p.turn ?? 0) * Math.PI / 180 * (N - i) * dt; const x = face(who, yaw, (p.pitch ?? 0) * Math.PI / 180), up = who.down.clone().negate(), f = new Vector3().crossVectors(up, x); who.vel.set(0, 0, 0).addScaledVector(x, go[0]).addScaledVector(up, go[1]).addScaledVector(f, go[2]);
      who.prevPos.copy(who.pos); who.pos.copy(end).addScaledVector(up, (p.h ?? 1.75) / 2).addScaledVector(who.vel, -(N - i) * dt); w.time += dt; if (i % draw === 0 || i === N) view.render(dt * draw);
    }
  },
  still(n: number) { for (let i = 0; i < n; i++) { w.time += 1 / 60; view.render(1 / 60); } },
  look(eye: Vec3, at: Vec3) { w.look(eye, at); if (!solo || true) { w.player.pos.set(eye[0], eye[1] - 0.725, eye[2]); w.player.prevPos.copy(w.player.pos); } },
  rifts(a: [Vec3, Vec3, Vec3] | null, b: [Vec3, Vec3, Vec3] | null) { for (const [id, r] of [['a', a], ['b', b]] as [RiftId, [Vec3, Vec3, Vec3] | null][]) { if (r) Object.assign(w.rifts[id], rift(id, ...r, -10)); else w.rifts[id].open = false; } },
  events(e: SimEvent[]) { view.onEvents(e); }, programs: () => view.renderer.info.programs!.map((x) => (x as unknown as { name: string; cacheKey: string }).name + ' ' + x.cacheKey.length + ' ' + x.cacheKey.slice(0, 160).replace(/\s+/g, ' ')), calls: () => view.renderer.info.render.calls,
};
(window as unknown as { dev: typeof api }).dev = api;
if (!solo) mate.here = false; api.look([def.spawn.pos[0], def.spawn.pos[1] + 1.6, def.spawn.pos[2]], [def.spawn.pos[0] + 5, def.spawn.pos[1] + 1.6, def.spawn.pos[2]]);
await view.load(w); view.setFov(75); document.title = 'ready';
