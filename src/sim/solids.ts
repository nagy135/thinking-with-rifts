// Collision world: carved static brushes in a hash grid, plus a short list of dynamic solids.
import RAPIER from '@dimforge/rapier3d-compat';
import { Vector3 } from 'three';
import type { LevelBuilder } from '../level/builder';
import type { Mat } from '../level/types';
import { Brush, overlaps, rayBrush, sweep, type Hit } from './geom';

export type SolidKind = 'grid' | 'box' | 'panel' | 'glass' | 'grate' | 'door' | 'mover' | 'bridge' | 'field' | 'cube' | 'pedestal' | 'lift' | 'sentry';
export interface Solid {
  kind: SolidKind; base: Brush; pieces: Brush[]; owner: string | null; mat: Mat; enabled: boolean;
  /** tilted panels: in-plane axes and front face */
  frame?: { o: Vector3; u: Vector3; v: Vector3; n: Vector3; w: number; h: number };
  colliders: RAPIER.Collider[]; body: RAPIER.RigidBody | null; stamp: number;
}
export interface RayHit { t: number; solid: Solid | null; n: Vector3 }
/** Rapier groups: membership << 16 | filter */
export const G_STATIC = 1, G_CUBE = 2, G_PLAYER = 4, G_HELD = 8;
export const groups = (m: number, f: number) => (m << 16) | f;
const CELL = 4, key = (x: number, y: number, z: number) => (x + 512) + (y + 512) * 1024 + (z + 512) * 1048576;

export class Solids {
  readonly all: Solid[] = [];
  readonly dyn: Solid[] = [];
  private hash = new Map<number, Solid[]>();
  private stamp = 0;

  constructor(private phys: RAPIER.World, level: LevelBuilder) {
    for (const b of level.colliders()) this.addStatic(this.make('grid', Brush.box(b.min, b.max)));
    for (const b of level.brushes) {
      if (b.kind === 'panel') {
        const y = b.yaw * Math.PI / 180, p = b.pitch * Math.PI / 180, th = b.thick ?? 0.3;
        const n = new Vector3(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)), u = new Vector3(Math.cos(y), 0, -Math.sin(y)), v = n.clone().cross(u);
        const o = new Vector3(...b.pos), c = o.clone().addScaledVector(n, -th / 2);
        const s = this.make('panel', Brush.obb(c, u, v, n, b.w / 2, b.h / 2, th / 2), null, b.mat);
        s.frame = { o, u, v, n, w: b.w, h: b.h }; this.addStatic(s);
      } else this.addStatic(this.make(b.kind, Brush.box(b.min, b.max), null, b.kind === 'box' ? b.mat : 'graphite'));
    }
  }

  make(kind: SolidKind, base: Brush, owner: string | null = null, mat: Mat = 'graphite'): Solid {
    return { kind, base, pieces: [base], owner, mat, enabled: true, colliders: [], body: null, stamp: 0 };
  }
  private addStatic(s: Solid) {
    this.all.push(s);
    const a = s.base.min, b = s.base.max;
    for (let x = Math.floor(a.x / CELL); x <= Math.floor(b.x / CELL); x++) for (let y = Math.floor(a.y / CELL); y <= Math.floor(b.y / CELL); y++) for (let z = Math.floor(a.z / CELL); z <= Math.floor(b.z / CELL); z++) {
      const k = key(x, y, z); let l = this.hash.get(k); if (!l) this.hash.set(k, l = []); l.push(s);
    }
    this.rebuild(s);
  }
  addDyn(s: Solid, physical = true) { this.dyn.push(s); if (physical) this.rebuild(s); return s; }
  removeDyn(s: Solid) { const i = this.dyn.indexOf(s); if (i >= 0) this.dyn.splice(i, 1); this.dropColliders(s); }
  private dropColliders(s: Solid) { for (const c of s.colliders) this.phys.removeCollider(c, true); s.colliders.length = 0; }

  /** (re)create the Rapier colliders of a solid from its current pieces */
  rebuild(s: Solid) {
    this.dropColliders(s); if (!s.enabled) return;
    const o = s.body ? s.body.translation() : { x: 0, y: 0, z: 0 };
    for (const p of s.pieces) {
      let d: RAPIER.ColliderDesc | null;
      if (p.isBox) d = RAPIER.ColliderDesc.cuboid((p.max.x - p.min.x) / 2, (p.max.y - p.min.y) / 2, (p.max.z - p.min.z) / 2).setTranslation((p.max.x + p.min.x) / 2 - o.x, (p.max.y + p.min.y) / 2 - o.y, (p.max.z + p.min.z) / 2 - o.z);
      else { const f = new Float32Array(p.verts.length * 3); p.verts.forEach((v, i) => { f[i * 3] = v.x - o.x; f[i * 3 + 1] = v.y - o.y; f[i * 3 + 2] = v.z - o.z; }); d = RAPIER.ColliderDesc.convexHull(f); }
      if (!d) continue;
      d.setFriction(0.7).setRestitution(0).setCollisionGroups(groups(G_STATIC, G_CUBE | G_HELD));
      s.colliders.push(s.body ? this.phys.createCollider(d, s.body) : this.phys.createCollider(d));
    }
  }
  setEnabled(s: Solid, on: boolean) { if (s.enabled !== on) { s.enabled = on; this.rebuild(s); } }

  /** Cut the given holes out of everything they touch, restore the rest. */
  carve(holes: { n: Vector3; d: number }[][]) {
    const boxes = holes.map((h) => { let b: Brush | null = Brush.box([-4096, -4096, -4096], [4096, 4096, 4096]); for (const p of h) b = b && b.clip(p.n, p.d); return b!; });
    for (const s of [...this.all, ...this.dyn]) {
      if (s.kind === 'cube' || s.kind === 'bridge' || s.kind === 'field') continue;
      let pieces: Brush[] = [s.base];
      holes.forEach((h, i) => {
        const b = boxes[i], m = s.base;
        if (b.min.x > m.max.x || b.max.x < m.min.x || b.min.y > m.max.y || b.max.y < m.min.y || b.min.z > m.max.z || b.max.z < m.min.z) return;
        pieces = pieces.flatMap((p) => p.subtract(h));
      });
      if (pieces.length === 1 && s.pieces.length === 1 && pieces[0] === s.pieces[0]) continue;
      s.pieces = pieces; this.rebuild(s);
    }
  }

  /** collect solids whose bounds touch the box */
  near(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, out: Solid[]): Solid[] {
    out.length = 0; const st = ++this.stamp;
    for (let x = Math.floor(x0 / CELL); x <= Math.floor(x1 / CELL); x++) for (let y = Math.floor(y0 / CELL); y <= Math.floor(y1 / CELL); y++) for (let z = Math.floor(z0 / CELL); z <= Math.floor(z1 / CELL); z++) {
      const l = this.hash.get(key(x, y, z)); if (!l) continue;
      for (const s of l) { if (s.stamp === st) continue; s.stamp = st; const m = s.base; if (m.min.x <= x1 && m.max.x >= x0 && m.min.y <= y1 && m.max.y >= y0 && m.min.z <= z1 && m.max.z >= z0) out.push(s); }
    }
    for (const s of this.dyn) { if (!s.enabled) continue; const m = s.base; if (m.min.x <= x1 && m.max.x >= x0 && m.min.y <= y1 && m.max.y >= y0 && m.min.z <= z1 && m.max.z >= z0) out.push(s); }
    return out;
  }

  /** nearest hit of a ray. original = ignore rift holes (for shots). */
  ray(o: Vector3, d: Vector3, max: number, skip: (s: Solid) => boolean, original = false, res: RayHit = { t: Infinity, solid: null, n: new Vector3() }): RayHit {
    res.t = max; res.solid = null; const st = ++this.stamp;
    const test = (s: Solid) => {
      if (!s.enabled || skip(s)) return;
      if (original || s.pieces.length === 1) { const b = original ? s.base : s.pieces[0]; const t = rayBrush(b, o, d, res.t, tmpN); if (t < res.t) { res.t = t; res.solid = s; res.n.copy(tmpN); } }
      else for (const b of s.pieces) { const t = rayBrush(b, o, d, res.t, tmpN); if (t < res.t) { res.t = t; res.solid = s; res.n.copy(tmpN); } }
    };
    for (const s of this.dyn) test(s);
    // walk the hash cells along the ray
    let cx = Math.floor(o.x / CELL), cy = Math.floor(o.y / CELL), cz = Math.floor(o.z / CELL);
    const sx = Math.sign(d.x), sy = Math.sign(d.y), sz = Math.sign(d.z);
    const next = (p: number, c: number, s: number, dd: number) => s === 0 ? Infinity : ((s > 0 ? (c + 1) * CELL : c * CELL) - p) / dd;
    let tx = next(o.x, cx, sx, d.x), ty = next(o.y, cy, sy, d.y), tz = next(o.z, cz, sz, d.z);
    const ddx = sx ? CELL / Math.abs(d.x) : Infinity, ddy = sy ? CELL / Math.abs(d.y) : Infinity, ddz = sz ? CELL / Math.abs(d.z) : Infinity;
    for (let i = 0; i < 400; i++) {
      const l = this.hash.get(key(cx, cy, cz));
      if (l) for (const s of l) if (s.stamp !== st) { s.stamp = st; test(s); }
      const t = Math.min(tx, ty, tz); if (t > res.t || t > max) break;
      if (t === tx) { cx += sx; tx += ddx; } else if (t === ty) { cy += sy; ty += ddy; } else { cz += sz; tz += ddz; }
    }
    return res;
  }
}
const tmpN = new Vector3();

export interface Trace { t: number; n: Vector3; solid: Solid | null }
const hit: Hit = { t: 1, nx: 0, ny: 0, nz: 0, start: false };
/** sweep a box through a prepared list */
export function traceBox(list: Solid[], p: Vector3, d: Vector3, h: Vector3, skip: ((s: Solid) => boolean) | null, out: Trace): Trace {
  hit.t = 1; out.solid = null;
  for (const s of list) {
    if (!s.enabled || (skip && skip(s))) continue;
    for (const b of s.pieces) if (sweep(b, p.x, p.y, p.z, d.x, d.y, d.z, h.x, h.y, h.z, hit)) { out.solid = s; out.n.set(hit.nx, hit.ny, hit.nz); }
  }
  out.t = hit.t; return out;
}
export function boxBlocked(list: Solid[], p: Vector3, h: Vector3, skip: ((s: Solid) => boolean) | null, slack = 0.002): Solid | null {
  for (const s of list) { if (!s.enabled || (skip && skip(s))) continue; for (const b of s.pieces) if (overlaps(b, p.x, p.y, p.z, h.x, h.y, h.z, slack)) return s; }
  return null;
}
/** push a box out of whatever it overlaps along the shallowest plane */
export function depenetrate(list: Solid[], p: Vector3, h: Vector3, skip: ((s: Solid) => boolean) | null, maxPush = 0.6): boolean {
  let moved = false;
  for (let it = 0; it < 4; it++) {
    let any = false;
    for (const s of list) {
      if (!s.enabled || (skip && skip(s))) continue;
      for (const b of s.pieces) {
        if (!overlaps(b, p.x, p.y, p.z, h.x, h.y, h.z, 0.002)) continue;
        const P = b.planes; let best = Infinity, k = 0;
        for (let i = 0; i < P.length; i += 4) { const pen = P[i + 3] + Math.abs(P[i]) * h.x + Math.abs(P[i + 1]) * h.y + Math.abs(P[i + 2]) * h.z - (P[i] * p.x + P[i + 1] * p.y + P[i + 2] * p.z); if (pen < best) { best = pen; k = i; } }
        if (best > maxPush) continue;
        best += 0.0015; p.x += P[k] * best; p.y += P[k + 1] * best; p.z += P[k + 2] * best; any = moved = true;
      }
    }
    if (!any) break;
  }
  return moved;
}
