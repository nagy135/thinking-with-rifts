// Where is a sound heard from? Straight, or through the rifts; what is in the way; how big is this room.
import { Quaternion, Vector3 } from 'three';
import type { DoorDef } from '../level/types';
import { RIFT_H, RIFT_W, type RiftState, type WorldView } from '../sim/state';

/** Number of solid cells hit between two points (0 = clear), stops counting at `max`. Walks the grid cell by cell. */
export function blocked(w: WorldView, ax: number, ay: number, az: number, bx: number, by: number, bz: number, max = 3): number {
  const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz);
  if (L < 1e-4) return 0;
  let x = Math.floor(ax), y = Math.floor(ay), z = Math.floor(az), hits = 0;
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, ix = Math.abs(1 / dx), iy = Math.abs(1 / dy), iz = Math.abs(1 / dz);
  let tx = (dx > 0 ? x + 1 - ax : ax - x) * ix, ty = (dy > 0 ? y + 1 - ay : ay - y) * iy, tz = (dz > 0 ? z + 1 - az : az - z) * iz;
  const ex = Math.floor(bx), ey = Math.floor(by), ez = Math.floor(bz);
  for (let i = 0; i < 160; i++) {
    if (x === ex && y === ey && z === ez) break; // the cell of the target itself never counts, mounts sit on walls
    if (i > 0 && w.level.isSolid(x, y, z) && ++hits >= max) break;
    if (tx <= ty && tx <= tz) { if (!(tx <= 1)) break; x += sx; tx += ix; } else if (ty <= tz) { if (!(ty <= 1)) break; y += sy; ty += iy; } else { if (!(tz <= 1)) break; z += sz; tz += iz; }
  }
  return hits;
}

function throughBox(a: Vector3, b: Vector3, min: ArrayLike<number>, max: ArrayLike<number>): boolean {
  let t0 = 0, t1 = 1;
  for (let i = 0; i < 3; i++) {
    const o = a.getComponent(i), d = b.getComponent(i) - o;
    if (Math.abs(d) < 1e-6) { if (o < min[i] || o > max[i]) return false; continue; }
    const p = (min[i] - o) / d, q = (max[i] - o) / d;
    t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q));
    if (t0 > t1) return false;
  }
  return true;
}

/** One way a sound reaches the ear. */
export interface Path { dist: number; pan: number; behind: number; /** 0 clear .. 1 fully behind walls */ block: number }
const path = (): Path => ({ dist: 1e9, pan: 0, behind: 0, block: 0 });

const DIRS: Vector3[] = [];
for (let i = 0; i < 26; i++) { const y = 1 - (2 * (i + 0.5)) / 26, r = Math.sqrt(1 - y * y), p = i * 2.399963; DIRS.push(new Vector3(Math.cos(p) * r, y, Math.sin(p) * r)); }

export class Space {
  world: WorldView | null = null;
  readonly ear = new Vector3();
  private right = new Vector3(1, 0, 0); private fwd = new Vector3(0, 0, -1); private quat = new Quaternion();
  /** typical distance to the walls in metres, smoothed */
  size = 6;
  private sizeTarget = 6; private probeAt = 0; private doors: { def: DoorDef; id: string }[] = [];
  readonly direct = path(); readonly via = path();
  /** 0 = heard straight, 1 = heard through the rifts */
  mix = 0;
  private v = new Vector3(); private p = new Vector3(); private s = new Vector3();

  setWorld(w: WorldView | null) {
    this.world = w; this.doors = [];
    if (w) { for (const e of w.entities.values()) if (e.type === 'door') this.doors.push({ def: e.def as DoorDef, id: e.id }); this.probeAt = 0; this.listen(0); this.size = this.sizeTarget; }
  }

  listen(dt: number) {
    const w = this.world; if (!w) return;
    w.camera(this.ear, this.quat);
    this.right.set(1, 0, 0).applyQuaternion(this.quat); this.fwd.set(0, 0, -1).applyQuaternion(this.quat);
    if ((this.probeAt -= dt) <= 0) {
      this.probeAt = 0.2;
      let sum = 0; const e = this.ear;
      for (const d of DIRS) sum += Math.log(this.reach(e, d, 45));
      this.sizeTarget = Math.exp(sum / DIRS.length);
    }
    this.size += (this.sizeTarget - this.size) * Math.min(1, dt * 2.5);
  }
  private reach(o: Vector3, d: Vector3, max: number): number {
    const l = this.world!.level;
    for (let t = 0.5; t < max; t += t < 8 ? 0.5 : 1) if (l.isSolid(Math.floor(o.x + d.x * t), Math.floor(o.y + d.y * t), Math.floor(o.z + d.z * t))) return t;
    return max;
  }

  private wall(a: Vector3, b: Vector3): number {
    const w = this.world!;
    let n = blocked(w, a.x, a.y, a.z, b.x, b.y, b.z);
    if (n < 3) for (const d of this.doors) { const e = w.entities.get(d.id); if (e && e.t < 0.6 && throughBox(a, b, d.def.box.min, d.def.box.max)) n += 1; }
    return n === 0 ? 0 : n === 1 ? 0.55 : n === 2 ? 0.8 : 1;
  }
  private aim(o: Path, from: Vector3, dist: number, block: number) {
    this.v.subVectors(from, this.ear); const l = this.v.length();
    const near = Math.min(1, l / 1.2); this.v.multiplyScalar(1 / Math.max(l, 1e-3));
    o.pan = this.v.dot(this.right) * 0.88 * near; o.behind = Math.max(0, -this.v.dot(this.fwd)) * near; o.dist = dist; o.block = block;
  }

  /** Fills `direct`, `via` and `mix` for a source. */
  solve(src: Vector3): void {
    const w = this.world!;
    this.aim(this.direct, src, src.distanceTo(this.ear), this.wall(src, this.ear));
    this.via.dist = 1e9; this.mix = 0;
    const { a, b } = w.rifts;
    if (a.open && b.open) {
      this.tunnel(src, a, b); this.tunnel(src, b, a);
      if (this.via.dist < 1e8) {
        const d = this.direct.dist * (1 + 1.2 * this.direct.block), v = this.via.dist * (1 + 1.2 * this.via.block);
        const x = Math.log((d + 0.5) / (v + 0.5)) / 0.45 + 0.5; // even at equal distance, all the way over within about ±25 %
        this.mix = x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
      }
    }
  }
  private tunnel(src: Vector3, enter: RiftState, leave: RiftState) {
    const w = this.world!, inFront = this.s.subVectors(src, enter.pos).dot(enter.normal), out = this.v.subVectors(this.ear, leave.pos).dot(leave.normal);
    if (inFront < -0.3 || out < -0.3) return;
    const m = w.mapPoint(enter.id, src); // where the source appears to be, behind the exit rift
    // point on the exit opening the sound passes: straight line if it fits, else bend around the rim
    const dirN = this.p.subVectors(m, this.ear).dot(leave.normal), t = Math.abs(dirN) < 1e-4 ? 0 : Math.min(1, Math.max(0, -out / dirN));
    this.p.multiplyScalar(t).add(this.ear).sub(leave.pos);
    const u = this.p.dot(leave.right), v = this.p.dot(leave.up), cu = Math.max(-RIFT_W / 2, Math.min(RIFT_W / 2, u)), cv = Math.max(-RIFT_H / 2, Math.min(RIFT_H / 2, v));
    const bend = Math.hypot(u - cu, v - cv);
    this.p.copy(leave.pos).addScaledVector(leave.right, cu).addScaledVector(leave.up, cv).addScaledVector(leave.normal, 0.05);
    const dist = this.p.distanceTo(this.ear) + this.p.distanceTo(m);
    if (dist >= this.via.dist) return;
    this.s.copy(enter.pos).addScaledVector(enter.normal, 0.05);
    const wallIn = this.wall(src, this.s), wallOut = this.wall(this.p, this.ear);
    // pan toward the opening when close to it, toward the image when far
    const seen = this.s.copy(this.p).lerp(m, 0.3);
    this.aim(this.via, seen, dist, Math.min(1, wallIn + wallOut + Math.min(0.4, bend * 0.12)));
  }
}
