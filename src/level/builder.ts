import type { Box, BrushDef, Dir, EntityDef, LevelDef, LightDef, Mat, Vec3 } from './types';

export const MATS: Mat[] = ['ceramic', 'tile', 'plaster', 'graphite', 'concrete', 'brass', 'hull', 'spring', 'glow', 'void'];
/** index = dir index. Even = positive. */
export const DIRS: Dir[] = ['+x', '-x', '+y', '-y', '+z', '-z'];
export const DIR_VEC: Record<Dir, Vec3> = {
  '+x': [1, 0, 0], '-x': [-1, 0, 0], '+y': [0, 1, 0], '-y': [0, -1, 0], '+z': [0, 0, 1], '-z': [0, 0, -1],
};
export const opposite = (d: Dir): Dir => ((d[0] === '+' ? '-' : '+') + d[1]) as Dir;

export interface RoomMats { floor?: Mat; ceil?: Mat; walls?: Mat; '+x'?: Mat; '-x'?: Mat; '+z'?: Mat; '-z'?: Mat }

/** A merged rectangular surface patch of the grid. Lies in plane axis=d, spans [u0,u1]x[v0,v1] on the other two axes. */
export interface GridFace { dir: Dir; mat: Mat; min: Vec3; max: Vec3 }

/**
 * Levels are carved out of solid rock on a 1 m grid. All boxes are [min, max) in integer cells for grid calls,
 * free-form metres for brushes, lights and entities.
 */
export class LevelBuilder {
  readonly nx: number; readonly ny: number; readonly nz: number;
  readonly solid: Uint8Array;
  /** material index+1 per (cell, dir the surface FACES); stored on the EMPTY cell in front of the surface */
  readonly faceMat: Uint8Array;
  readonly brushes: BrushDef[] = [];
  readonly entities: EntityDef[] = [];
  readonly lights: LightDef[] = [];
  defaults: Required<Pick<RoomMats, 'floor' | 'ceil' | 'walls'>> = { floor: 'graphite', ceil: 'graphite', walls: 'graphite' };

  constructor(readonly def: Pick<LevelDef, 'size' | 'openWorld' | 'id'>) {
    [this.nx, this.ny, this.nz] = def.size;
    const n = this.nx * this.ny * this.nz;
    this.solid = new Uint8Array(n).fill(def.openWorld ? 0 : 1);
    this.faceMat = new Uint8Array(n * 6);
  }

  idx(x: number, y: number, z: number) { return x + this.nx * (z + this.nz * y); }
  inside(x: number, y: number, z: number) { return x >= 0 && y >= 0 && z >= 0 && x < this.nx && y < this.ny && z < this.nz; }
  isSolid(x: number, y: number, z: number) { return this.inside(x, y, z) ? this.solid[this.idx(x, y, z)] === 1 : !this.def.openWorld; }

  private each(min: Vec3, max: Vec3, f: (x: number, y: number, z: number) => void) {
    for (const v of [...min, ...max]) if (!Number.isInteger(v)) throw new Error(`${this.def.id}: grid box needs integers, got ${min} ${max}`);
    if (min[0] >= max[0] || min[1] >= max[1] || min[2] >= max[2]) throw new Error(`${this.def.id}: empty box ${min} ${max}`);
    for (let y = Math.max(0, min[1]); y < Math.min(this.ny, max[1]); y++)
      for (let z = Math.max(0, min[2]); z < Math.min(this.nz, max[2]); z++)
        for (let x = Math.max(0, min[0]); x < Math.min(this.nx, max[0]); x++) f(x, y, z);
  }

  /** Hollow out a room. Materials apply to the newly emptied cells only. '+x' etc. = the wall FACING that way (so '+x' is the wall at the low-x end). */
  carve(min: Vec3, max: Vec3, mats: RoomMats = {}): this {
    const m = { ...this.defaults, ...mats };
    const per: Mat[] = DIRS.map((d) => d === '+y' ? m.floor : d === '-y' ? m.ceil : (mats[d as '+x'] ?? m.walls));
    for (let i = 0; i < 3; i++) if (!this.def.openWorld && (min[i] < 1 || max[i] > this.def.size[i] - 1)) throw new Error(`${this.def.id}: carve ${min} ${max} touches the grid border; leave a 2-cell shell`);
    this.each(min, max, (x, y, z) => {
      const i = this.idx(x, y, z);
      if (!this.solid[i]) return;
      this.solid[i] = 0;
      for (let d = 0; d < 6; d++) this.faceMat[i * 6 + d] = MATS.indexOf(per[d]) + 1;
    });
    return this;
  }

  /** Put solid back (pillars, platforms, stairs). All its exposed faces get `mat`; override with paint(). */
  fill(min: Vec3, max: Vec3, mat: Mat | { top?: Mat; bottom?: Mat; sides?: Mat } = 'graphite'): this {
    const m = typeof mat === 'string' ? { top: mat, bottom: mat, sides: mat } : { top: 'graphite' as Mat, bottom: 'graphite' as Mat, sides: 'graphite' as Mat, ...mat };
    this.each(min, max, (x, y, z) => { this.solid[this.idx(x, y, z)] = 1; });
    this.each(min, max, (x, y, z) => {
      for (let d = 0; d < 6; d++) {
        const v = DIR_VEC[DIRS[d]], X = x + v[0], Y = y + v[1], Z = z + v[2];
        if (this.inside(X, Y, Z) && !this.solid[this.idx(X, Y, Z)])
          this.faceMat[this.idx(X, Y, Z) * 6 + d] = MATS.indexOf(d === 2 ? m.top : d === 3 ? m.bottom : m.sides) + 1;
      }
    });
    return this;
  }

  /** Repaint surfaces that face `dir` and whose EMPTY neighbour cell lies in the box. '+y' = floors, '-y' = ceilings. */
  paint(dir: Dir, min: Vec3, max: Vec3, mat: Mat): this {
    const d = DIRS.indexOf(dir), b = DIR_VEC[dir]; let n = 0;
    this.each(min, max, (x, y, z) => {
      if (!this.isSolid(x, y, z) && this.isSolid(x - b[0], y - b[1], z - b[2])) { this.faceMat[this.idx(x, y, z) * 6 + d] = MATS.indexOf(mat) + 1; n++; }
    });
    if (!n) throw new Error(`${this.def.id}: paint ${dir} ${min} ${max} hits no surface`);
    return this;
  }

  /** Staircase of 0.5 m treads as box brushes. Rises along `dir` from the low end. Player walks up steps ≤ 0.55 m. */
  stairs(min: Vec3, width: number, rise: number, dir: '+x' | '-x' | '+z' | '-z', mat: Mat = 'graphite'): this {
    const n = Math.round(rise * 2), run = 0.6;
    for (let i = 0; i < n; i++) {
      const a = i * run, b = n * run, h = (i + 1) * 0.5; // each tread runs to the top end
      const lo: Vec3 = [...min], hi: Vec3 = [...min];
      hi[1] = min[1] + h; lo[1] = min[1] + h - 0.5;
      const ax = dir[1] === 'x' ? 0 : 2, w = ax === 0 ? 2 : 0;
      hi[w] = min[w] + width;
      if (dir[0] === '+') { lo[ax] = min[ax] + a; hi[ax] = min[ax] + b; } else { lo[ax] = min[ax] - b; hi[ax] = min[ax] - a; }
      this.brushes.push({ kind: 'box', min: lo, max: hi, mat });
      // a lit nosing on every tread, so that a way up can be found in the dark
      const nl: Vec3 = [...lo], nh: Vec3 = [...hi], e = dir[0] === '+' ? lo[ax] : hi[ax]; nl[1] = hi[1] - 0.035; nh[1] = hi[1] + 0.01; nl[ax] = e - (dir[0] === '+' ? 0.012 : 0.05); nh[ax] = e + (dir[0] === '+' ? 0.05 : 0.012); nl[w] += 0.06; nh[w] -= 0.06;
      this.brushes.push({ kind: 'box', min: nl, max: nh, mat: 'glow' });
    }
    return this;
  }

  brush(...b: BrushDef[]): this { this.brushes.push(...b); return this; }
  box(min: Vec3, max: Vec3, mat: Mat = 'graphite'): this { return this.brush({ kind: 'box', min, max, mat }); }
  glass(min: Vec3, max: Vec3): this { return this.brush({ kind: 'glass', min, max }); }
  grate(min: Vec3, max: Vec3): this { return this.brush({ kind: 'grate', min, max }); }
  panel(pos: Vec3, yaw: number, pitch: number, w: number, h: number, mat: Mat = 'ceramic', thick = 0.3): this {
    return this.brush({ kind: 'panel', pos, yaw, pitch, w, h, mat, thick });
  }
  light(l: LightDef): this { this.lights.push(l); return this; }
  add(...e: EntityDef[]): this {
    for (const x of e) {
      if (this.entities.some((o) => o.id === x.id)) throw new Error(`${this.def.id}: duplicate entity id ${x.id}`);
      if (!/^[A-Za-z_]\w*$/.test(x.id)) throw new Error(`${this.def.id}: bad entity id ${x.id}`);
      this.entities.push(x);
    }
    return this;
  }

  matAt(x: number, y: number, z: number, dir: Dir): Mat { return MATS[Math.max(0, this.faceMat[this.idx(x, y, z) * 6 + DIRS.indexOf(dir)] - 1)] ?? 'graphite'; }

  /** Merged surface rectangles (greedy, per plane and material). */
  faces(): GridFace[] {
    const out: GridFace[] = [], N = this.def.size;
    for (let d = 0; d < 6; d++) {
      const a = d >> 1, u = (a + 1) % 3, v = (a + 2) % 3, s = d % 2 === 0 ? 1 : -1;
      const mask = new Uint8Array(N[u] * N[v]);
      for (let k = 0; k < N[a]; k++) {
        const c: Vec3 = [0, 0, 0]; c[a] = k; let any = false;
        for (let j = 0; j < N[v]; j++) for (let i = 0; i < N[u]; i++) {
          c[u] = i; c[v] = j;
          const n: Vec3 = [...c]; n[a] -= s;
          const vis = !this.solid[this.idx(...c)] && this.isSolid(...n);
          mask[i + j * N[u]] = vis ? this.faceMat[this.idx(...c) * 6 + d] || 4 : 0; any ||= vis;
        }
        if (!any) continue;
        for (let j = 0; j < N[v]; j++) for (let i = 0; i < N[u];) {
          const m = mask[i + j * N[u]]; if (!m) { i++; continue; }
          let w = 1; while (i + w < N[u] && mask[i + w + j * N[u]] === m) w++;
          let h = 1; outer: for (; j + h < N[v]; h++) for (let q = 0; q < w; q++) if (mask[i + q + (j + h) * N[u]] !== m) break outer;
          for (let y = 0; y < h; y++) for (let q = 0; q < w; q++) mask[i + q + (j + y) * N[u]] = 0;
          const plane = s > 0 ? k : k + 1, min: Vec3 = [0, 0, 0], max: Vec3 = [0, 0, 0];
          min[a] = max[a] = plane; min[u] = i; max[u] = i + w; min[v] = j; max[v] = j + h;
          out.push({ dir: DIRS[d], mat: MATS[m - 1], min, max });
          i += w;
        }
      }
    }
    return out;
  }

  /** Solid boxes for collision: only rock within 2 cells of open space, greedily merged. */
  colliders(): Box[] {
    const { nx, ny, nz } = this, need = new Uint8Array(nx * ny * nz);
    for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
      if (this.solid[this.idx(x, y, z)]) continue;
      for (let c = Math.max(0, y - 2); c <= Math.min(ny - 1, y + 2); c++) for (let b = Math.max(0, z - 2); b <= Math.min(nz - 1, z + 2); b++)
        for (let a = Math.max(0, x - 2); a <= Math.min(nx - 1, x + 2); a++) { const i = this.idx(a, c, b); if (this.solid[i]) need[i] = 1; }
    }
    const out: Box[] = [];
    for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
      if (!need[this.idx(x, y, z)]) continue;
      let w = 1; while (x + w < nx && need[this.idx(x + w, y, z)]) w++;
      let l = 1; o1: for (; z + l < nz; l++) for (let q = 0; q < w; q++) if (!need[this.idx(x + q, y, z + l)]) break o1;
      let h = 1; o2: for (; y + h < ny; h++) for (let r = 0; r < l; r++) for (let q = 0; q < w; q++) if (!need[this.idx(x + q, y + h, z + r)]) break o2;
      for (let c = 0; c < h; c++) for (let r = 0; r < l; r++) for (let q = 0; q < w; q++) need[this.idx(x + q, y + c, z + r)] = 0;
      out.push({ min: [x, y, z], max: [x + w, y + h, z + l] });
    }
    return out;
  }
}

export function buildLevel(def: LevelDef): LevelBuilder { const b = new LevelBuilder(def); def.build(b); return b; }
