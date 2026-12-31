// A hand-made WorldView for audio checks, no simulation needed.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { LevelBuilder } from '../../src/level/builder';
import type { EntityDef, LevelDef, Outside } from '../../src/level/types';
import type { BeamSeg, EntityState, RiftState, WorldView } from '../../src/sim/state';

export const V = (x: number, y: number, z: number) => new Vector3(x, y, z);

export function fakeWorld(act: 1 | 2 | 3 | 4, defs: EntityDef[], carve: (b: LevelBuilder) => void, outside?: Outside | ''): WorldView {
  const def = { id: 'test', index: act, title: '', tagline: '', size: [60, 30, 60], theme: { act, look: outside === undefined ? 'bureau' : 'meridian', outside: outside || undefined } } as unknown as LevelDef;
  const level = new LevelBuilder(def); carve(level);
  const entities = new Map<string, EntityState>(defs.map((d) => {
    const p = 'pos' in d ? V(...d.pos) : 'box' in d && d.box ? V(...d.box.min).add(V(...d.box.max)).multiplyScalar(0.5) : V(0, 0, 0);
    return [d.id, { def: d, id: d.id, type: d.type, pos: p, quat: new Quaternion(), prevPos: p, prevQuat: new Quaternion(), vel: V(0, 0, 0), down: V(0, -1, 0), on: false, t: 0, alive: true, held: false, beams: [], value: 0 }];
  }));
  const rift = (id: 'a' | 'b'): RiftState => ({ id, open: false, pos: V(0, 0, 0), normal: V(1, 0, 0), up: V(0, 1, 0), right: V(0, 0, 1), bornAt: 0 });
  const rifts = { a: rift('a'), b: rift('b') };
  const frame = (r: RiftState, flip: boolean) => new Matrix4().makeBasis(r.right.clone().multiplyScalar(flip ? -1 : 1), r.up, r.normal.clone().multiplyScalar(flip ? -1 : 1)).setPosition(r.pos);
  const player = { pos: V(10, 2.9, 10), prevPos: V(0, 0, 0), vel: V(0, 0, 0), down: V(0, -1, 0), yaw: 0, pitch: 0, view: new Quaternion(), eye: V(10, 3.6, 10), onGround: true, health: 1, dead: false, holding: null, useTarget: null, inFunnel: false, aimOk: true, aim: { a: 'ok' as const, b: 'ok' as const } };
  const map = (from: 'a' | 'b') => frame(rifts[from === 'a' ? 'b' : 'a'], false).multiply(frame(rifts[from], true).invert());
  return { slot: 0, mate: null, gun: 'both', def, level, time: 1, alpha: 1, player, rifts, entities, events: [], complete: false, stats: { time: 0, rifts: 0, deaths: 0 },
    camera(p, q) { p.copy(player.eye); q.copy(player.view); }, mapPoint: (f, p) => p.clone().applyMatrix4(map(f)), mapDir: (f, d) => d.clone().transformDirection(map(f)) };
}
export const place = (w: WorldView, id: 'a' | 'b', pos: Vector3, n: Vector3) => { const r = w.rifts[id]; r.open = true; r.pos.copy(pos); r.normal.copy(n); r.up.set(0, 1, 0); r.right.crossVectors(r.up, n); };
export const beam = (a: Vector3, b: Vector3): BeamSeg => ({ from: a, to: b, dir: b.clone().sub(a).normalize(), side: V(0, 1, 0), end: 'solid' });

