// Rift frames, the entry→exit mapping and placement fitting.
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { RiftId } from '../level/types';
import { RIFT_H, RIFT_W, type RiftState } from './state';

export const other = (id: RiftId): RiftId => (id === 'a' ? 'b' : 'a');
export const HOLE_DEPTH = 1.2;

export function makeRift(id: RiftId): RiftState {
  return { id, open: false, pos: new Vector3(), normal: new Vector3(0, 0, 1), up: new Vector3(0, 1, 0), right: new Vector3(1, 0, 0), bornAt: 0 };
}
export function mapDir(a: RiftState, b: RiftState, d: Vector3, out = new Vector3()): Vector3 {
  const r = d.dot(a.right), u = d.dot(a.up), n = d.dot(a.normal);
  return out.set(0, 0, 0).addScaledVector(b.right, -r).addScaledVector(b.up, u).addScaledVector(b.normal, -n);
}
export function mapPoint(a: RiftState, b: RiftState, p: Vector3, out = new Vector3()): Vector3 {
  const x = p.x - a.pos.x, y = p.y - a.pos.y, z = p.z - a.pos.z;
  const r = x * a.right.x + y * a.right.y + z * a.right.z, u = x * a.up.x + y * a.up.y + z * a.up.z, n = x * a.normal.x + y * a.normal.y + z * a.normal.z;
  return out.copy(b.pos).addScaledVector(b.right, -r).addScaledVector(b.up, u).addScaledVector(b.normal, -n);
}
const m1 = new Matrix4(), m2 = new Matrix4(), qa = new Quaternion(), qb = new Quaternion(), flip = new Quaternion(0, 1, 0, 0);
/** rotation part of the mapping */
export function mapQuat(a: RiftState, b: RiftState, q: Quaternion, out = new Quaternion()): Quaternion {
  qa.setFromRotationMatrix(m1.makeBasis(a.right, a.up, a.normal)); qb.setFromRotationMatrix(m2.makeBasis(b.right, b.up, b.normal));
  const inv = qa.invert(); const src = q.clone();
  return out.copy(qb).multiply(flip).multiply(inv).multiply(src).normalize();
}
/** local coordinates (r, u, n) of a world point */
export function local(r: RiftState, p: Vector3, out = new Vector3()): Vector3 {
  const x = p.x - r.pos.x, y = p.y - r.pos.y, z = p.z - r.pos.z;
  return out.set(x * r.right.x + y * r.right.y + z * r.right.z, x * r.up.x + y * r.up.y + z * r.up.z, x * r.normal.x + y * r.normal.y + z * r.normal.z);
}
export function holePlanes(r: RiftState): { n: Vector3; d: number }[] {
  const P: { n: Vector3; d: number }[] = [];
  const add = (v: Vector3, e: number) => { const n = v.clone(); P.push({ n, d: n.dot(r.pos) + e }); };
  add(r.right, RIFT_W / 2); add(r.right.clone().negate(), RIFT_W / 2);
  add(r.up, RIFT_H / 2); add(r.up.clone().negate(), RIFT_H / 2);
  add(r.normal, 0.03); add(r.normal.clone().negate(), HOLE_DEPTH);
  return P;
}
/** Ray against the opening (front side only). Returns distance or Infinity. */
export function rayRift(r: RiftState, o: Vector3, d: Vector3, max: number): number {
  const s = d.dot(r.normal); if (s > -1e-6) return Infinity;
  const h = (o.x - r.pos.x) * r.normal.x + (o.y - r.pos.y) * r.normal.y + (o.z - r.pos.z) * r.normal.z; if (h < -1e-4) return Infinity;
  const t = -h / s; if (t > max) return Infinity;
  const x = o.x + d.x * t - r.pos.x, y = o.y + d.y * t - r.pos.y, z = o.z + d.z * t - r.pos.z;
  if (Math.abs(x * r.right.x + y * r.right.y + z * r.right.z) > RIFT_W / 2 || Math.abs(x * r.up.x + y * r.up.y + z * r.up.z) > RIFT_H / 2) return Infinity;
  return Math.max(0, t);
}
/** do two rifts lie on each other in the same surface, by more than `slack` metres both ways? */
export function overlap(r: RiftState, o: RiftState, slack = 0.03): boolean {
  if (r.normal.dot(o.normal) < 0.99) return false; const x = o.pos.x - r.pos.x, y = o.pos.y - r.pos.y, z = o.pos.z - r.pos.z, along = (v: Vector3) => Math.abs(x * v.x + y * v.y + z * v.z); if (along(r.normal) > 0.2) return false;
  const half = (v: Vector3) => Math.abs(o.up.dot(v)) * RIFT_H / 2 + Math.abs(o.right.dot(v)) * RIFT_W / 2;
  return along(r.right) < RIFT_W / 2 + half(r.right) - slack && along(r.up) < RIFT_H / 2 + half(r.up) - slack;
}
const AX = [[1, 0, 0], [-1, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]];
/** nearest axis direction; ties prefer `prefer`, then -y */
export function snapAxis(d: Vector3, prefer?: Vector3): Vector3 {
  let best = -2; let res: Vector3 | null = null;
  const cand: Vector3[] = []; if (prefer) cand.push(prefer.clone()); cand.push(new Vector3(0, -1, 0)); for (const a of AX) cand.push(new Vector3(...a as [number, number, number]));
  for (const c of cand) { const q = c.dot(d); if (q > best + 0.02) { best = q; res = c; } }
  return res!;
}
