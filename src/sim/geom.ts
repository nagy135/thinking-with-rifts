// Convex brushes: construction, plane clipping, swept-box traces and rays. Plain numbers in the hot paths.
import { Vector3 } from 'three';

export interface Face { n: Vector3; d: number; poly: Vector3[] }

/** Convex solid. `planes` holds [nx,ny,nz,d]*k with outward normals: outside when n·p > d. Bevels make swept boxes exact. */
export class Brush {
  readonly planes: Float64Array;
  /** number of leading planes that are real faces (the rest are bevels, ignored by rays) */
  readonly nFaces: number;
  readonly min = new Vector3(Infinity, Infinity, Infinity);
  readonly max = new Vector3(-Infinity, -Infinity, -Infinity);
  readonly verts: Vector3[] = [];
  readonly isBox: boolean;

  constructor(readonly faces: Face[]) {
    for (const f of faces) for (const p of f.poly) {
      if (!this.verts.some((v) => v.distanceToSquared(p) < 1e-8)) this.verts.push(p);
      this.min.min(p); this.max.max(p);
    }
    const list: number[][] = faces.map((f) => [f.n.x, f.n.y, f.n.z, f.d]);
    this.nFaces = list.length;
    const axial = (f: Face) => Math.max(Math.abs(f.n.x), Math.abs(f.n.y), Math.abs(f.n.z)) > 0.99999;
    this.isBox = faces.length === 6 && faces.every(axial);
    if (!this.isBox) {
      const add = (x: number, y: number, z: number) => {
        const l = Math.hypot(x, y, z); if (l < 1e-5) return;
        x /= l; y /= l; z /= l;
        for (const s of [1, -1]) {
          if (list.some((q) => q[0] * x * s + q[1] * y * s + q[2] * z * s > 0.99999)) continue;
          let d = -Infinity; for (const v of this.verts) d = Math.max(d, s * (v.x * x + v.y * y + v.z * z));
          list.push([x * s, y * s, z * s, d]);
        }
      };
      add(1, 0, 0); add(0, 1, 0); add(0, 0, 1);
      const seen: Vector3[] = [];
      for (const f of faces) for (let i = 0; i < f.poly.length; i++) {
        const e = f.poly[(i + 1) % f.poly.length].clone().sub(f.poly[i]); if (e.lengthSq() < 1e-8) continue; e.normalize();
        if (seen.some((s) => Math.abs(s.dot(e)) > 0.99999)) continue; seen.push(e);
        add(0, e.z, -e.y); add(-e.z, 0, e.x); add(e.y, -e.x, 0);
      }
    }
    this.planes = new Float64Array(list.length * 4);
    list.forEach((p, i) => this.planes.set(p, i * 4));
  }

  static box(min: ArrayLike<number>, max: ArrayLike<number>): Brush {
    return Brush.obb(new Vector3((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2),
      new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1), (max[0] - min[0]) / 2, (max[1] - min[1]) / 2, (max[2] - min[2]) / 2);
  }

  static obb(c: Vector3, x: Vector3, y: Vector3, z: Vector3, hx: number, hy: number, hz: number): Brush {
    const ax = [x, y, z], h = [hx, hy, hz], faces: Face[] = [];
    for (let a = 0; a < 3; a++) for (const s of [1, -1]) {
      const n = ax[a].clone().multiplyScalar(s), u = ax[(a + 1) % 3], v = ax[(a + 2) % 3], hu = h[(a + 1) % 3], hv = h[(a + 2) % 3];
      const o = c.clone().addScaledVector(n, h[a]);
      const poly = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => o.clone().addScaledVector(u, i * hu * s).addScaledVector(v, j * hv));
      faces.push({ n, d: n.dot(o), poly });
    }
    return new Brush(faces);
  }

  /** Part of the brush on the inner side (n·p <= d) of a plane, or null. */
  clip(n: Vector3, d: number): Brush | null {
    let anyIn = false, anyOut = false;
    for (const v of this.verts) { const q = n.dot(v) - d; if (q > 1e-6) anyOut = true; else if (q < -1e-6) anyIn = true; }
    if (!anyIn) return null; if (!anyOut) return this;
    const faces: Face[] = [], cap: Vector3[] = [];
    for (const f of this.faces) {
      const out: Vector3[] = [];
      for (let i = 0; i < f.poly.length; i++) {
        const a = f.poly[i], b = f.poly[(i + 1) % f.poly.length], da = n.dot(a) - d, db = n.dot(b) - d;
        if (da <= 1e-7) out.push(a);
        if ((da > 1e-7 && db < -1e-7) || (da < -1e-7 && db > 1e-7)) out.push(a.clone().lerp(b, da / (da - db)));
      }
      const uniq = out.filter((p, i) => p.distanceToSquared(out[(i + 1) % out.length]) > 1e-10);
      if (uniq.length >= 3) { faces.push({ n: f.n, d: f.d, poly: uniq }); for (const p of uniq) if (Math.abs(n.dot(p) - d) < 1e-5 && !cap.some((c) => c.distanceToSquared(p) < 1e-9)) cap.push(p); }
    }
    if (cap.length >= 3) {
      const c = cap.reduce((s, p) => s.add(p), new Vector3()).divideScalar(cap.length);
      const u = cap[0].clone().sub(c).normalize(), v = n.clone().cross(u);
      cap.sort((p, q) => Math.atan2(p.clone().sub(c).dot(v), p.clone().sub(c).dot(u)) - Math.atan2(q.clone().sub(c).dot(v), q.clone().sub(c).dot(u)));
      faces.push({ n: n.clone(), d, poly: cap });
    }
    return faces.length >= 4 ? new Brush(faces) : null;
  }

  /** this \ hole, as convex pieces. `hole` planes: outward normals. */
  subtract(hole: { n: Vector3; d: number }[]): Brush[] {
    const out: Brush[] = []; let rest: Brush | null = this;
    for (const p of hole) {
      if (!rest) return out;
      const outside: Brush | null = rest.clip(p.n.clone().negate(), -p.d);
      if (outside === rest) return [this]; // no overlap at all
      if (outside) out.push(outside);
      rest = rest.clip(p.n, p.d);
    }
    return rest ? out : [this];
  }
}

export interface Hit { t: number; nx: number; ny: number; nz: number; start: boolean }
const EPS = 0.001;

/** Sweep a box with half extents h from p by d against a brush. Updates `hit` if it is nearer. Returns true if updated. */
export function sweep(b: Brush, px: number, py: number, pz: number, dx: number, dy: number, dz: number, hx: number, hy: number, hz: number, hit: Hit): boolean {
  let enter = -1, leave = 1, k = -1, startOut = false, endOut = false;
  const P = b.planes, n = (hx === 0 && hy === 0 && hz === 0) ? b.nFaces * 4 : P.length;
  for (let i = 0; i < n; i += 4) {
    const nx = P[i], ny = P[i + 1], nz = P[i + 2];
    const dist = P[i + 3] + Math.abs(nx) * hx + Math.abs(ny) * hy + Math.abs(nz) * hz;
    const a = nx * px + ny * py + nz * pz - dist, e = a + nx * dx + ny * dy + nz * dz;
    if (a > 0) startOut = true;
    if (e > 0) endOut = true;
    if (a > 0 && (e >= EPS || e >= a - 1e-9)) return false; // sliding along a slanted plane: rounding must not count as approach
    if (a <= 0 && e <= 0) continue;
    if (a > e) { const f = Math.max(0, (a - EPS) / (a - e)); if (f > enter) { enter = f; k = i; } }
    else { const f = Math.min(1, (a + EPS) / (a - e)); if (f < leave) leave = f; }
  }
  if (!startOut) { if (!endOut || true) { hit.start = true; } return false; }
  if (enter < leave && enter > -1 && enter < hit.t) { hit.t = enter; hit.nx = P[k]; hit.ny = P[k + 1]; hit.nz = P[k + 2]; return true; }
  return false;
}

/** Exact ray against the faces of a brush; returns distance or Infinity. Starts inside → Infinity (ignored). */
export function rayBrush(b: Brush, o: Vector3, d: Vector3, max: number, outN?: Vector3): number {
  // AABB reject
  let t0 = 0, t1 = max;
  for (let a = 0; a < 3; a++) {
    const oo = a === 0 ? o.x : a === 1 ? o.y : o.z, dd = a === 0 ? d.x : a === 1 ? d.y : d.z;
    const lo = (a === 0 ? b.min.x : a === 1 ? b.min.y : b.min.z) - 1e-6, hi = (a === 0 ? b.max.x : a === 1 ? b.max.y : b.max.z) + 1e-6;
    if (Math.abs(dd) < 1e-12) { if (oo < lo || oo > hi) return Infinity; continue; }
    let q0 = (lo - oo) / dd, q1 = (hi - oo) / dd; if (q0 > q1) { const t = q0; q0 = q1; q1 = t; }
    if (q0 > t0) t0 = q0; if (q1 < t1) t1 = q1; if (t0 > t1) return Infinity;
  }
  let enter = -Infinity, leave = Infinity, k = -1; const P = b.planes;
  for (let i = 0; i < b.nFaces * 4; i += 4) {
    const a = P[i] * o.x + P[i + 1] * o.y + P[i + 2] * o.z - P[i + 3], s = P[i] * d.x + P[i + 1] * d.y + P[i + 2] * d.z;
    if (Math.abs(s) < 1e-12) { if (a > 0) return Infinity; continue; }
    const t = -a / s;
    if (s < 0) { if (t > enter) { enter = t; k = i; } } else if (t < leave) leave = t;
  }
  if (k < 0 || enter > leave || enter < -1e-6 || enter > max) return Infinity;
  outN?.set(P[k], P[k + 1], P[k + 2]);
  return Math.max(0, enter);
}

export function overlaps(b: Brush, px: number, py: number, pz: number, hx: number, hy: number, hz: number, slack = 0): boolean {
  const P = b.planes;
  for (let i = 0; i < P.length; i += 4)
    if (P[i] * px + P[i + 1] * py + P[i + 2] * pz - P[i + 3] - Math.abs(P[i]) * hx - Math.abs(P[i + 1]) * hy - Math.abs(P[i + 2]) * hz > -slack) return false;
  return true;
}
