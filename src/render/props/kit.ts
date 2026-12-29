// Part library: every solid piece of every prop as one geometry with baked material attributes.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, LatheGeometry, Matrix4, Mesh, Euler, type Object3D, Quaternion, SphereGeometry, TorusGeometry, Vector2, Vector3,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Look } from '../../level/types';
import { EXCEPT, PALETTE } from './looks';

/** which vertices are made of what, so a geometry can be repainted */
type Run = { from: number; count: number; mat: string };
let look: Look = 'bureau';

const cTmp = new Color();
function paint(g: BufferGeometry, name: string) {
  const col = g.attributes.aCol.array as Uint8Array, mt = g.attributes.aMat.array as Uint8Array, ex = EXCEPT[look].filter((e) => name.startsWith(e[0]));
  // print: soft shading would turn into black wedges, so ink keeps only a trace of the baked occlusion
  const ao = g.userData.ao as Uint8Array | undefined, flat = look === 'ink' && !name.startsWith('tool.') ? .75 : 0; if (ao) for (let i = 0; i < ao.length; i++) col[i * 4 + 3] = ao[i] + (255 - ao[i]) * flat;
  for (const { from, count, mat } of (g.userData.runs ?? []) as Run[]) {
    const m = ex.find((e) => e[1] === mat)?.[2] ?? PALETTE[look][mat] ?? PALETTE[look].enamel;
    cTmp.set(m[0]); const r = Math.sqrt(cTmp.r) * 255, gr = Math.sqrt(cTmp.g) * 255, b = Math.sqrt(cTmp.b) * 255; // linear; stored as sqrt for 8-bit precision
    const w = (m[5] ?? 0) * 16 + Math.round((m[4] ?? 0) * 15); // pattern and emission share a byte
    for (let i = from; i < from + count; i++) { const o = i * 4; col[o] = r; col[o + 1] = gr; col[o + 2] = b; mt[o] = m[1] * 255; mt[o + 1] = m[2] * 255; mt[o + 2] = (m[3] ?? 0) * 255; mt[o + 3] = w; }
  }
}
function stamp(g: BufferGeometry, mat: string, ao?: BufferAttribute): BufferGeometry {
  const n = g.attributes.position.count, col = new Uint8Array(n * 4), mt = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) col[i * 4 + 3] = ao ? Math.min(255, ao.getX(i) * 255) : 255;
  const out = new BufferGeometry();
  for (const k of ['position', 'normal']) { const s = g.attributes[k], f = new Float32Array(n * 3); for (let i = 0; i < n; i++) { f[i * 3] = s.getX(i); f[i * 3 + 1] = s.getY(i); f[i * 3 + 2] = s.getZ(i); } out.setAttribute(k, new BufferAttribute(f, 3)); }
  out.setAttribute('aCol', new BufferAttribute(col, 4, true)); out.setAttribute('aMat', new BufferAttribute(mt, 4, true));
  const idx = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: n }, (_, i) => i);
  out.setIndex(new BufferAttribute(idx, 1)); out.userData.runs = [{ from: 0, count: n, mat }];
  return out;
}
function join(gs: BufferGeometry[]): BufferGeometry {
  const runs: Run[] = []; let at = 0; for (const g of gs) { for (const r of g.userData.runs as Run[]) runs.push({ ...r, from: r.from + at }); at += g.attributes.position.count; }
  const lods = levels(gs), out = gs.length > 1 ? mergeGeometries(gs)! : gs[0]; if (lods) out.setIndex(new BufferAttribute(lods.index, 1)); const col = out.attributes.aCol.array as Uint8Array, ao = new Uint8Array(col.length / 4); for (let i = 0; i < ao.length; i++) ao[i] = col[i * 4 + 3];
  out.userData = { runs, ao, lod: lods?.lod }; return out;
}
/** Lighter versions of a part share its vertices: index ranges [first, count, error in metres], fullest first (written by scripts/blender/pack.mjs, picked per view in batch.ts). */
export type Lod = [number, number, number];
function levels(gs: BufferGeometry[]): { index: Uint32Array; lod: Lod[] } | null {
  const all = gs.map((g) => g.userData.lod as Lod[] | undefined), n = Math.max(...all.map((l) => l?.length ?? 1)); if (n < 2) return null;
  const list: number[] = [], lod: Lod[] = [];
  for (let l = 0; l < n; l++) { let v0 = 0, err = 0; const from = list.length;
    gs.forEach((g, i) => { const ix = g.index!.array, [a, c, e] = all[i]?.[l] ?? [0, ix.length, 0]; for (let k = a; k < a + c; k++) list.push(ix[k] + v0); v0 += g.attributes.position.count; err = Math.max(err, e); });
    const c = list.length - from; if (l && c > lod[l - 1][1] * .85) { list.length = from; lod.push([lod[l - 1][0], lod[l - 1][1], err]); } else lod.push([from, c, err]); }
  return { index: Uint32Array.from(list), lod };
}

type V = [number, number, number];
const E = new Euler(), Q = new Quaternion(), P = new Vector3(), S = new Vector3(1, 1, 1), MX = new Matrix4();
/** Small modelling helper for pieces whose size depends on the level (doors, movers) and for load failures. */
export class Shape {
  private parts: BufferGeometry[] = [];
  put(g: BufferGeometry, mat: string, at: V = [0, 0, 0], rot: V = [0, 0, 0]): this {
    g.applyMatrix4(MX.compose(P.set(...at), Q.setFromEuler(E.set(...rot)), S));
    this.parts.push(stamp(g, mat)); return this;
  }
  box(w: number, h: number, d: number, mat: string, at?: V, rot?: V, r = .02) {
    r = Math.min(r, w * .45, h * .45, d * .45);
    let g: BufferGeometry = new RoundedBoxGeometry(w, h, d, 2, r); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-5); return this.put(g, mat, at, rot);
  }
  /** plain box, 12 triangles: for ribs and thin lines */
  slat(w: number, h: number, d: number, mat: string, at?: V) { const g = new BoxGeometry(w, h, d); g.deleteAttribute('uv'); return this.put(g, mat, at); }
  /** along +z */
  cyl(r0: number, r1: number, len: number, mat: string, at?: V, rot?: V, seg = 32) { const g = new CylinderGeometry(r1, r0, len, seg); g.rotateX(Math.PI / 2); return this.put(g, mat, at, rot); }
  ring(r: number, tube: number, mat: string, at?: V, rot?: V, seg = 48) { return this.put(new TorusGeometry(r, tube, 10, seg), mat, at, rot); }
  ball(r: number, mat: string, at?: V) { return this.put(new SphereGeometry(r, 24, 16), mat, at); }
  lathe(p: [number, number][], mat: string, at?: V, rot?: V, seg = 32) { return this.put(new LatheGeometry(p.map((q) => new Vector2(...q)), seg), mat, at, rot); }
  done(): BufferGeometry { return join(this.parts); }
}

const lib = new Map<string, BufferGeometry>();
/** Repaints the whole library; meshes built before keep their own copy of the old colours. */
export function setLook(l: Look) { if (l === look) return; look = l; for (const [n, g] of lib) paint(g, n); }
export const currentLook = () => look;
export const hasPart = (n: string) => lib.has(n);
/** a look may bring its own shape for a part: `name@look` */
export const variant = (n: string) => lib.has(`${n}@${look}`) ? `${n}@${look}` : n;
let loading: Promise<void> | null = null;
/** names of all placeable set-dressing models (`prop.*` in the kit) */
export const has = (n: string) => lib.has(n);
export const names = () => [...lib.keys()];
export function part(name: string): BufferGeometry {
  let g = lib.get(name);
  if (!g) { const f = rough[name]; g = (f ?? (() => new Shape().box(.3, .3, .3, 'enamel2').done()))(); paint(g, name); lib.set(name, g); if (!f) console.warn(`props: no model for "${name}"`); }
  return g;
}
export const define = (name: string, make: () => BufferGeometry) => { if (!lib.has(name)) { const g = make(); paint(g, name); lib.set(name, g); } return name; };

const FILES = ['kit-devices', 'kit-hands', 'kit-dressing', 'kit-scenery', 'kit-tools', 'kit-looks', 'kit-meridian', 'kit-halls'];
export function loadKit(): Promise<void> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  return loading ??= Promise.all(FILES.map((f) => loader.loadAsync(`${import.meta.env.BASE_URL}models/${f}.glb`).then((g) => ingest(g.scene)).catch((e) => console.warn(`props: ${f}.glb not available, using rough shapes`, e)))).then(() => undefined);
}
function ingest(scene: Object3D) {
  scene.updateMatrixWorld(true); const found = new Map<string, BufferGeometry[]>();
  scene.traverse((o) => {
    const m = o as Mesh; if (!m.isMesh) return;
    let top = o; while (top.parent && top.parent !== scene) top = top.parent;
    const name = (top.userData.part as string) ?? top.name, mat = (m.material as { name: string }).name.split('.')[0], c = m.geometry.attributes.color as BufferAttribute | undefined;
    const g = stamp(m.geometry, mat, c); g.userData.lod = m.geometry.userData.lod;
    const key = mat.startsWith('glass') ? `${name}#glass` : name; (found.get(key) ?? found.set(key, []).get(key)!).push(g);
  });
  for (const [k, v] of found) { const g = join(v); paint(g, k); lib.set(k, g); }
}

// Simple stand-ins, used only when kit.glb cannot be loaded.
const R = Math.PI / 2;
const rough: Record<string, () => BufferGeometry> = {
  'cube.body': () => new Shape().box(.8, .8, .8, 'enamel', undefined, undefined, .08).box(.82, .2, .2, 'signal').box(.2, .82, .2, 'signal').box(.2, .2, .82, 'signal').done(),
  'cube.bob': () => new Shape().ball(.1, 'signal').done(),
  'lens.body': () => new Shape().box(.8, .8, .8, 'brass', undefined, undefined, .08).cyl(.25, .3, .1, 'signal', [0, 0, -.4]).done(),
  'button.base': () => new Shape().cyl(.8, .74, .1, 'graphite', [0, 0, .05]).done(), 'button.plate': () => new Shape().cyl(.62, .6, .08, 'signal', [0, 0, .12]).done(),
  'pedestal.base': () => new Shape().cyl(.2, .14, 1, 'enamel', [0, 0, .5]).ring(.15, .02, 'signal', [0, 0, 1]).done(), 'pedestal.cap': () => new Shape().cyl(.09, .08, .08, 'signal', [0, 0, 1.03]).done(),
  'laser.base': () => new Shape().cyl(.35, .25, .25, 'graphite', [0, 0, .12]).cyl(.08, .06, .12, 'signal', [0, 0, .28]).done(),
  'receiver.base': () => new Shape().cyl(.45, .42, .12, 'graphite', [0, 0, .06]).ring(.38, .03, 'signal', [0, 0, .13]).done(), 'receiver.core': () => new Shape().ball(.12, 'signal', [0, 0, .12]).done(),
  'relay.base': () => new Shape().ring(.32, .06, 'brass').done(), 'relay.core': () => new Shape().ball(.12, 'signal').done(),
  'bridge.base': () => new Shape().box(1.6, .24, .2, 'graphite', [0, 0, .08]).box(1.4, .06, .04, 'signal', [0, 0, .19]).done(),
  'funnel.base': () => new Shape().ring(1.05, .12, 'graphite', [0, 0, .06]).ring(1, .03, 'signal', [0, 0, .18]).done(), 'funnel.rotor': () => new Shape().box(1.8, .08, .06, 'brass', [0, 0, .05]).box(.08, 1.8, .06, 'brass', [0, 0, .05]).done(),
  'pad.base': () => new Shape().box(1.6, 1.6, .1, 'graphite', [0, 0, .05]).done(), 'pad.tongue': () => new Shape().box(1.2, 1.2, .06, 'enamel', [0, .6, 0]).box(.2, .8, .07, 'signal', [0, .6, 0]).done(),
  'post.mid': () => new Shape().box(.14, 1, .14, 'graphite').done(), 'post.cap': () => new Shape().box(.2, .12, .2, 'brass').box(.21, .04, .21, 'signal').done(),
  'plumb.emitter': () => new Shape().cyl(.2, .2, .1, 'brass', [0, 0, .05]).cyl(.1, .1, .12, 'signal', [0, 0, .06]).done(),
  'dropper.tube': () => new Shape().cyl(.62, .62, .6, 'enamel', [0, 0, .3]).ring(.6, .06, 'signal', [0, 0, .6]).done(), 'dropper.leaf': () => new Shape().box(.5, .5, .02, 'graphite', [.25, .25, 0]).done(),
  'exit.shell': () => new Shape().box(2.3, .1, 2.2, 'graphite', [0, -.05, -1]).box(.12, 3, 2.2, 'enamel', [-1.1, 1.5, -1]).box(.12, 3, 2.2, 'enamel', [1.1, 1.5, -1]).box(2.3, .1, 2.2, 'enamel', [0, 3.05, -1]).box(1.4, .1, 1.4, 'lampcool', [0, 2.98, -1]).done(),
  'exit.door': () => new Shape().box(1, 3, .06, 'enamel2', [.5, 1.5, 0]).done(),
  'sentry.tripod': () => new Shape().cyl(.05, .05, .9, 'graphite', [0, .45, 0], [R, 0, 0]).cyl(.35, .3, .06, 'graphite', [0, .03, 0], [R, 0, 0]).done(), 'sentry.head': () => new Shape().box(.4, .36, .3, 'enamel').done(), 'sentry.scope': () => new Shape().cyl(.1, .12, .5, 'graphite', [0, 0, 0]).cyl(.07, .07, .05, 'signal', [0, 0, -.26]).done(),
  ...Object.fromEntries((['bureau', 'tidal', 'ink'] as const).flatMap((l) => [[`tool.${l}.body`, () => new Shape().box(.08, .08, .18, l === 'bureau' ? 't_orange' : l === 'tidal' ? 't_navy' : 't_black').box(.04, .13, .04, 't_dark', [0, -.1, .05]).done()], ...['hand', 'front', 'turn', 'move', 'a', 'b'].map((k) => [`tool.${l}.${k}`, () => new Shape().ball(.008, k.length === 1 ? 'signal' : 't_dark').done()])])),
};
for (const [n, h, w, m] of [['pelvis', .2, .3, 'suit'], ['chest', .5, .4, 'suit'], ['head', .3, .24, 'enamel'], ['uparm', .3, .11, 'suit'], ['forearm', .28, .1, 'suit2'], ['thigh', .42, .16, 'suit'], ['shin', .42, .13, 'suit2'], ['boot', .1, .14, 'graphite']] as const)
  rough[`avatar.${n}`] = () => new Shape().box(w, h, w * .8, m, [0, n === 'pelvis' || n === 'chest' || n === 'head' ? h / 2 : -h / 2, 0], undefined, .05).done();
