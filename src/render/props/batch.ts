import { BatchedMesh, DataTexture, FloatType, Matrix3, Matrix4, NearestFilter, Object3D, RGBAFormat, Sphere, SphericalHarmonics3, Vector2, Vector3, type IUniform, type Texture, type MeshStandardMaterial, type Plane } from 'three';
import type { StaticWorld } from '../contracts';
import { has, type Lod, part, variant } from './kit';
import { STRIDE, T_CLIP, T_GLOW, T_PARAM, T_RIM, T_TINT, propMaterial } from './material';

/** Largest visible error of a lighter version, in pixels. */
export const DETAIL = { px: .8 }; // 0 draws everything in full
const size = new Vector2(), eye = new Vector3();
type Drawn = { _multiDrawStarts: Int32Array; _multiDrawCounts: Int32Array; _multiDrawCount: number; _indirectTexture: { image: { data: Uint32Array } }; _instanceInfo: { geometryIndex: number }[]; _geometryInfo: { start: number }[] };
/** Every view (also each view through a rift) picks for every piece the lightest version whose error stays below a pixel there. */
function lighten(mesh: BatchedMesh, lods: (Lod[] | undefined)[]) {
  const cull = mesh.onBeforeRender, b = mesh as unknown as Drawn, bounds = lods.map((_, i) => mesh.getBoundingSphereAt(i, new Sphere())!), m = new Matrix4();
  mesh.onBeforeRender = function (gl, scene, camera, geometry, material, group) {
    cull.call(mesh, gl, scene, camera, geometry, material, group);
    const px = gl.getDrawingBufferSize(size).y * .75, bytes = geometry.index!.array.BYTES_PER_ELEMENT, ids = b._indirectTexture.image.data; eye.setFromMatrixPosition(camera.matrixWorld);
    for (let i = 0; i < b._multiDrawCount; i++) {
      const g = b._instanceInfo[ids[i]].geometryIndex, l = lods[g]; if (!l) continue;
      const e = mesh.getMatrixAt(ids[i], m).elements, k = Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10])), s = bounds[g];
      const limit = DETAIL.px * Math.max(.05, v.copy(s.center).applyMatrix4(m).distanceTo(eye) - s.radius * k) / (px * k || 1); let n = 0; while (n + 1 < l.length && l[n + 1][2] < limit) n++;
      b._multiDrawStarts[i] = (b._geometryInfo[g].start + l[n][0]) * bytes; b._multiDrawCounts[i] = l[n][1];
    }
  };
}

const HIDDEN = new Matrix4().makeScale(0, 0, 0);
const sh = new SphericalHarmonics3(), v = new Vector3();

class Batch {
  readonly names: string[] = [];
  data = new Float32Array(STRIDE * 4 * 64);
  mats = new Float32Array(16 * 64);
  vis = new Uint8Array(64);
  readonly tex: IUniform<DataTexture | null> = { value: null };
  mesh: BatchedMesh | null = null;
  material: MeshStandardMaterial | null = null;
  constructor(readonly glass: boolean, readonly viewSpace?: IUniform<Matrix3>) {}
  add(name: string): number {
    const id = this.names.length;
    if (id >= this.vis.length) {
      const n = this.vis.length * 2, d = new Float32Array(STRIDE * 4 * n), m = new Float32Array(16 * n), s = new Uint8Array(n);
      d.set(this.data); m.set(this.mats); s.set(this.vis); this.data = d; this.mats = m; this.vis = s;
    }
    this.names.push(name); this.vis[id] = 1;
    const o = id * STRIDE * 4, d = this.data;
    d[o + T_CLIP * 4 + 3] = 1; d[o + T_PARAM * 4 + 2] = 1; d.set([1, .7, .3, 1], o + T_GLOW * 4); d.set([1, .8, .45, 0], o + T_RIM * 4);
    new Matrix4().toArray(this.mats, id * 16);
    return id;
  }
  build(parent: Object3D, layer: number, order: number) {
    const n = this.names.length; if (!n) return;
    const geos = [...new Set(this.names)], key = (s: string) => part(this.glass ? `${s}#glass` : s);
    let nv = 0, ni = 0; for (const g of geos) { nv += key(g).attributes.position.count; ni += key(g).index!.count; }
    this.data = this.data.slice(0, n * STRIDE * 4);
    const t = this.tex.value = new DataTexture(this.data, STRIDE, n, RGBAFormat, FloatType); t.minFilter = t.magFilter = NearestFilter; t.needsUpdate = true;
    this.material = propMaterial(this.tex, { glass: this.glass, viewSpace: this.viewSpace });
    const mesh = this.mesh = new BatchedMesh(n, nv, ni, this.material);
    mesh.sortObjects = this.glass; mesh.frustumCulled = false; mesh.perObjectFrustumCulled = !this.viewSpace; mesh.renderOrder = order; mesh.layers.set(layer);
    const ids = new Map(geos.map((g) => [g, mesh.addGeometry(key(g))]));
    const lods = geos.map((g) => key(g).userData.lod as Lod[] | undefined); lods.forEach((l, i) => { if (l) (mesh as unknown as { _geometryInfo: { count: number }[] })._geometryInfo[i].count = l[0][1]; }); // draw the full version only, the lighter ones follow it in the index
    const m = new Matrix4();
    this.names.forEach((s, i) => { mesh.addInstance(ids.get(s)!); mesh.setMatrixAt(i, m.fromArray(this.mats, i * 16)); mesh.setVisibleAt(i, !!this.vis[i]); });
    if (!this.viewSpace) lighten(mesh, lods);
    mesh.userData.names = geos; parent.add(mesh);
  }
  dirty() { if (this.tex.value) this.tex.value.needsUpdate = true; }
  dispose() { this.mesh?.dispose(); this.mesh?.removeFromParent(); this.material?.dispose(); this.tex.value?.dispose(); }
}

/** One movable piece. Cheap to update: every setter only touches typed arrays and skips no-ops. */
export class Part {
  constructor(private b: Batch, readonly id: number, private twin: Part | null) {}
  set(m: Matrix4): this {
    if (this.b.mesh) this.b.mesh.setMatrixAt(this.id, m); else m.toArray(this.b.mats, this.id * 16);
    this.twin?.set(m); return this;
  }
  show(on: boolean): this {
    if (!!this.b.vis[this.id] !== on) { this.b.vis[this.id] = on ? 1 : 0; this.b.mesh?.setVisibleAt(this.id, on); if (this.b.mesh && !on) this.b.mesh.setMatrixAt(this.id, HIDDEN); }
    this.twin?.show(on); return this;
  }
  private put(t: number, x: number, y: number, z: number, w: number) {
    const o = (this.id * STRIDE + t) * 4, d = this.b.data;
    if (Math.abs(d[o] - x) + Math.abs(d[o + 1] - y) + Math.abs(d[o + 2] - z) + Math.abs(d[o + 3] - w) < 1e-4) return;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = w; this.b.dirty();
  }
  glow(c: { r: number; g: number; b: number }, k: number): this { this.put(T_GLOW, c.r, c.g, c.b, k); this.twin?.glow(c, k); return this; }
  tint(c: { r: number; g: number; b: number }, k = 1): this { this.put(T_TINT, c.r, c.g, c.b, k); this.twin?.tint(c, k); return this; }
  rim(c: { r: number; g: number; b: number }): this { this.put(T_RIM, c.r, c.g, c.b, 0); this.twin?.rim(c); return this; }
  /** highlight 0..1, dissolve 0..1, ring progress 0..1 */
  param(hl: number, burn = 0, ring = 1): this { this.put(T_PARAM, hl, burn, ring, 0); this.twin?.param(hl, burn, ring); return this; }
  clip(p: Plane | null): this { if (p) this.put(T_CLIP, p.normal.x, p.normal.y, p.normal.z, p.constant); else this.put(T_CLIP, 0, 0, 0, 1); this.twin?.clip(p); return this; }
  light(stat: StaticWorld, x: number, y: number, z: number): this { probe(stat, v.set(x, y, z)); return this.sh(sh); }
  /** extra white light for pieces that carry their own lamps */
  boost(k: number): this { const d = this.b.data, o = this.id * STRIDE * 4; for (let i = 0; i < 3; i++) d[o + i] += k * 3.545; this.b.dirty(); this.twin?.boost(k); return this; }
  sh(s: SphericalHarmonics3): this {
    const d = this.b.data, o = this.id * STRIDE * 4;
    for (let i = 0; i < 9; i++) { const c = s.coefficients[i]; d[o + i * 4] = c.x; d[o + i * 4 + 1] = c.y; d[o + i * 4 + 2] = c.z; }
    this.b.dirty(); this.twin?.sh(s); return this;
  }
}

/** Probe with a neutral hemisphere as fallback. */
export function probe(stat: StaticWorld, p: Vector3, out = sh): SphericalHarmonics3 {
  let ok = false;
  try { stat.probe(p, out); const c = out.coefficients[0]; ok = c.x + c.y + c.z > 1e-5 && Number.isFinite(c.x); } catch { ok = false; }
  if (!ok) { out.zero(); out.coefficients[0].set(1.5, 1.55, 1.6); out.coefficients[1].set(.55, .56, .6); }
  return out;
}

/** Solid + glass batch that parts are added to before `build`. */
export class PartSet {
  private solid: Batch; private glass: Batch;
  constructor(viewSpace?: IUniform<Matrix3>) { this.solid = new Batch(false, viewSpace); this.glass = new Batch(true, viewSpace); }
  add(plain: string): Part {
    const name = variant(plain);
    const g = has(`${name}#glass`) ? new Part(this.glass, this.glass.add(name), null) : null;
    if (g && !has(name)) return g;
    part(name);
    return new Part(this.solid, this.solid.add(name), g);
  }
  build(parent: Object3D, layer = 0) { this.solid.build(parent, layer, 0); this.glass.build(parent, layer, 8); }
  env(t: Texture | null) { for (const b of [this.solid, this.glass]) if (b.material && b.material.envMap !== t) { b.material.envMap = t; b.material.needsUpdate = true; } }
  dispose() { this.solid.dispose(); this.glass.dispose(); }
}
