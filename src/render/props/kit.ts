// Part library: every solid piece of every prop as one geometry with baked material attributes.
import {
  BufferAttribute, BufferGeometry, Color, CylinderGeometry, LatheGeometry, Matrix4, Mesh, Euler, type Object3D, Quaternion, SphereGeometry, TorusGeometry, Vector2, Vector3,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** colour, roughness, metalness, signal (per-part glow colour), own emission */
type M = [string, number, number, number?, number?];
export const MATERIALS: Record<string, M> = {
  enamel: ['#e4e6e1', .3, 0], enamel2: ['#c3cbd0', .42, 0], graphite: ['#20262e', .5, .25], graphite2: ['#39424d', .55, .2], rubber: ['#14171b', .85, 0],
  brass: ['#d09a45', .27, 1], brassdark: ['#8d6430', .42, 1], steel: ['#b9c0c8', .3, 1],
  signal: ['#5b554a', .35, 0, 1], signaldim: ['#6b655a', .4, 0, .3], lamp: ['#ffe2b0', .4, 0, 0, .9], lampcool: ['#dff1ff', .4, 0, 0, .9], screen: ['#2ba98c', .3, 0, 0, .25],
  glass: ['#d6efe8', .06, 0], glassmint: ['#a8f5dc', .06, 0, .12],
  wood: ['#8a5f3c', .55, 0], wooddark: ['#5a3c28', .6, 0], fabric: ['#c65f3d', .9, 0], fabric2: ['#33505c', .9, 0], suit: ['#e4e2da', .72, 0], suit2: ['#d9663a', .7, 0],
  leaf: ['#4f8f4a', .6, 0], leaf2: ['#86b455', .6, 0], leaf3: ['#2f6b4d', .65, 0], stem: ['#6d6a3c', .8, 0], soil: ['#3a2c23', .95, 0], terracotta: ['#b8694a', .8, 0], flower: ['#f2d9e4', .7, 0],
  paper: ['#ece4d2', .85, 0], book1: ['#a8432f', .7, 0], book2: ['#2f5a68', .7, 0], book3: ['#c79a4b', .7, 0], book4: ['#5d6f4e', .7, 0],
  ceramic: ['#e9ebe8', .35, 0], tile: ['#e6eceb', .25, 0], plaster: ['#dcd6c8', .85, 0], concrete: ['#4c4f52', .85, 0], hull: ['#141824', .45, .4], spring: ['#2f7fd0', .4, 0, .6], glow: ['#ffffff', .5, 0, 0, .9],
};
const cTmp = new Color();
function stamp(g: BufferGeometry, mat: string, ao?: BufferAttribute): BufferGeometry {
  const m = MATERIALS[mat] ?? MATERIALS.enamel, n = g.attributes.position.count;
  cTmp.set(m[0]); // linear; stored as sqrt for 8-bit precision
  const col = new Uint8Array(n * 4), mt = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    col[i * 4] = Math.sqrt(cTmp.r) * 255; col[i * 4 + 1] = Math.sqrt(cTmp.g) * 255; col[i * 4 + 2] = Math.sqrt(cTmp.b) * 255;
    col[i * 4 + 3] = ao ? Math.min(255, ao.getX(i) * 255) : 255;
    mt[i * 4] = m[1] * 255; mt[i * 4 + 1] = m[2] * 255; mt[i * 4 + 2] = (m[3] ?? 0) * 255; mt[i * 4 + 3] = (m[4] ?? 0) * 255;
  }
  const out = new BufferGeometry();
  for (const k of ['position', 'normal']) { const s = g.attributes[k], f = new Float32Array(n * 3); for (let i = 0; i < n; i++) { f[i * 3] = s.getX(i); f[i * 3 + 1] = s.getY(i); f[i * 3 + 2] = s.getZ(i); } out.setAttribute(k, new BufferAttribute(f, 3)); }
  out.setAttribute('aCol', new BufferAttribute(col, 4, true)); out.setAttribute('aMat', new BufferAttribute(mt, 4, true));
  const idx = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: n }, (_, i) => i);
  out.setIndex(new BufferAttribute(idx, 1));
  return out;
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
  /** along +z */
  cyl(r0: number, r1: number, len: number, mat: string, at?: V, rot?: V, seg = 32) { const g = new CylinderGeometry(r1, r0, len, seg); g.rotateX(Math.PI / 2); return this.put(g, mat, at, rot); }
  ring(r: number, tube: number, mat: string, at?: V, rot?: V, seg = 48) { return this.put(new TorusGeometry(r, tube, 10, seg), mat, at, rot); }
  ball(r: number, mat: string, at?: V) { return this.put(new SphereGeometry(r, 24, 16), mat, at); }
  lathe(p: [number, number][], mat: string, at?: V, rot?: V, seg = 32) { return this.put(new LatheGeometry(p.map((q) => new Vector2(...q)), seg), mat, at, rot); }
  done(): BufferGeometry { return mergeGeometries(this.parts)!; }
}

const lib = new Map<string, BufferGeometry>();
let loading: Promise<void> | null = null;
/** names of all placeable set-dressing models (`prop.*` in the kit) */
export const has = (n: string) => lib.has(n);
export const names = () => [...lib.keys()];
export function part(name: string): BufferGeometry {
  let g = lib.get(name);
  if (!g) { const f = rough[name]; g = (f ?? (() => new Shape().box(.3, .3, .3, 'enamel2').done()))(); lib.set(name, g); if (!f) console.warn(`props: no model for "${name}"`); }
  return g;
}
export const define = (name: string, make: () => BufferGeometry) => { if (!lib.has(name)) lib.set(name, make()); return name; };

const FILES = ['kit-devices', 'kit-hands', 'kit-dressing', 'kit-scenery'];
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
    const g = stamp(m.geometry, mat, c);
    const key = mat.startsWith('glass') ? `${name}#glass` : name; (found.get(key) ?? found.set(key, []).get(key)!).push(g);
  });
  for (const [k, v] of found) lib.set(k, v.length > 1 ? mergeGeometries(v)! : v[0]);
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
  'bodkin.body': () => new Shape().box(.08, .09, .3, 'enamel').done(), 'bodkin.needle': () => new Shape().cyl(.004, .014, .4, 'brass', [0, 0, -.3]).done(), 'bodkin.spool': () => new Shape().cyl(.05, .05, .08, 'signal', [0, 0, 0], [0, R, 0]).done(), 'bodkin.hand': () => new Shape().box(.09, .09, .4, 'suit', [0, -.1, .2]).done(),
};
for (const [n, h, w, m] of [['pelvis', .2, .3, 'suit'], ['chest', .5, .4, 'suit'], ['head', .3, .24, 'enamel'], ['uparm', .3, .11, 'suit'], ['forearm', .28, .1, 'suit2'], ['thigh', .42, .16, 'suit'], ['shin', .42, .13, 'suit2'], ['boot', .1, .14, 'graphite']] as const)
  rough[`avatar.${n}`] = () => new Shape().box(w, h, w * .8, m, [0, n === 'pelvis' || n === 'chest' || n === 'head' ? h / 2 : -h / 2, 0], undefined, .05).done();
