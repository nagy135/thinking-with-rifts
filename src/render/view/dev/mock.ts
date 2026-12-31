// Stand-ins for the simulation, the static world and the props, so the view can be checked on its own.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, Group, Matrix4, Mesh, MeshLambertMaterial, MeshStandardMaterial, HemisphereLight, DirectionalLight, Quaternion, SphereGeometry, Vector3,
  CylinderGeometry, MeshBasicMaterial, type Material, type SphericalHarmonics3,
} from 'three';
import { LevelBuilder } from '../../../level/builder';
import type { Gun, LevelDef, Mat, RiftId, Vec3 } from '../../../level/types';
import { RIFT_H, RIFT_W, type EntityState, type MateState, type PlayerState, type RiftState, type WorldView } from '../../../sim/state';
import type { PropsWorld, StaticWorld } from '../../contracts';
import { riftTransform } from '../recursion';

export function mockDef(act: 1 | 2 | 3 | 4): LevelDef {
  const open = act === 4;
  return {
    id: 'mock', index: 1, title: 'Mock', tagline: '', size: [30, 14, 24], openWorld: open, spawn: { pos: [8, 2, 14], yaw: 0 }, hints: [], par: { time: 1, rifts: 1 },
    theme: { act, look: open ? 'ink' : 'bureau', fog: { color: open ? '#070a16' : '#b8c8d4', density: open ? 0.006 : 0.008 }, sky: open ? { top: '#0b1430', bottom: '#1a0a24', intensity: 0.6 } : { top: '#c8d8e8', bottom: '#8090a0', intensity: 1 }, glow: { color: '#dff0ff', intensity: 4 } },
    build(b) {
      if (open) { b.fill([4, 1, 4], [14, 2, 18], 'ceramic'); b.fill([4, 2, 4], [14, 8, 5], 'ceramic'); b.fill([18, 3, 6], [26, 4, 16], 'graphite'); b.fill([25, 4, 6], [26, 10, 16], 'ceramic'); b.fill([18, 9, 8], [22, 10, 12], 'ceramic'); return; }
      b.carve([2, 2, 2], [14, 9, 20], { walls: 'ceramic', floor: 'graphite', ceil: 'ceramic' });
      b.carve([17, 2, 4], [28, 12, 18], { walls: 'plaster', floor: 'ceramic', ceil: 'concrete' });
      b.paint('+y', [5, 2, 8], [10, 3, 14], 'ceramic'); b.paint('-y', [6, 8, 9], [9, 9, 12], 'glow'); b.paint('-x', [27, 5, 8], [28, 9, 14], 'glow');
      b.panel([22, 3.4, 10], 0, 45, 4, 4, 'ceramic');
      b.glass([10, 2, 12], [10.1, 5, 14]);
      b.add({ type: 'cube', id: 'c1', kind: 'weighted', pos: [10, 2.4, 6] }, { type: 'cube', id: 'c2', kind: 'lens', pos: [24, 2.4, 14] }, { type: 'button', id: 'b1', pos: [12, 2, 5], dir: '+y' },
        { type: 'laser', id: 'l1', pos: [2, 4.5, 17], dir: '+x' }, { type: 'bridge', id: 'br', pos: [17, 5, 6], dir: '+x', side: 'z' }, { type: 'funnel', id: 'fu', pos: [19, 2, 16], dir: '+y' }, { type: 'sentry', id: 's1', pos: [4, 2, 5], yaw: 180 }, { type: 'pad', id: 'p1', pos: [25, 2, 6], dir: '+y', target: [19, 2, 12], apex: 4 });
    },
    *solution() { /* none */ },
  };
}
const COL: Record<Mat, number> = { void: 0x000000, ceramic: 0xe6e8ea, tile: 0xdfe6e6, plaster: 0xd8d2c4, graphite: 0x2a3038, concrete: 0x4a4640, brass: 0xa87a3a, hull: 0x14161c, spring: 0x30c090, glow: 0xffffff };

export function rift(id: RiftId, pos: Vec3, normal: Vec3, up: Vec3, bornAt = -10): RiftState {
  const n = new Vector3(...normal).normalize(), u = new Vector3(...up); u.addScaledVector(n, -u.dot(n)).normalize();
  return { id, open: true, pos: new Vector3(...pos), normal: n, up: u, right: new Vector3().crossVectors(u, n), bornAt };
}

export class MockWorld implements WorldView {
  slot = 0 as const; mate: MateState | null = null; gun: Gun;
  level: LevelBuilder; time = 5; alpha = 0; complete = false; events = []; stats = { time: 0, rifts: 0, deaths: 0 }; entities = new Map<string, EntityState>();
  rifts: Record<RiftId, RiftState>; eye = new Vector3(8, 3.6, 14); q = new Quaternion(); player: PlayerState;
  constructor(readonly def: LevelDef) {
    this.gun = def.gun ?? 'both'; this.level = new LevelBuilder(def); def.build(this.level);
    this.rifts = { a: { ...rift('a', [8, 3.4, 2], [0, 0, 1], [0, 1, 0]), open: false }, b: { ...rift('b', [28, 3.4, 11], [-1, 0, 0], [0, 1, 0]), open: false } };
    this.player = { pos: new Vector3(8, 3, 14), prevPos: new Vector3(), vel: new Vector3(), down: new Vector3(0, -1, 0), yaw: 0, pitch: 0, view: this.q, eye: this.eye, onGround: true, health: 1, dead: false, holding: null, useTarget: null, inFunnel: false, aimOk: true, aim: { a: 'ok' as const, b: 'ok' as const } };
  }
  look(eye: Vec3, at: Vec3, up: Vec3 = [0, 1, 0]) { this.eye.set(...eye); this.q.setFromRotationMatrix(new Matrix4().lookAt(this.eye, new Vector3(...at), new Vector3(...up))); }
  /** eye and view carried through a rift once the eye is behind its plane */
  camera(p: Vector3, q: Quaternion) {
    p.copy(this.eye); q.copy(this.q); const { a, b } = this.rifts; if (!a.open || !b.open) return;
    for (const [r, o] of [[a, b], [b, a]]) { const d = p.clone().sub(r.pos), x = d.dot(r.right) / (RIFT_W / 2), y = d.dot(r.up) / (RIFT_H / 2), z = d.dot(r.normal); if (z < 0 && z > -1.5 && x * x + y * y < 1) { const m = riftTransform(r, o, new Matrix4()); p.applyMatrix4(m); q.premultiply(new Quaternion().setFromRotationMatrix(m)); return; } }
  }
  mapPoint(f: RiftId, p: Vector3) { return p.clone().applyMatrix4(riftTransform(this.rifts[f], this.rifts[f === 'a' ? 'b' : 'a'], new Matrix4())); }
  mapDir(f: RiftId, d: Vector3) { return d.clone().transformDirection(riftTransform(this.rifts[f], this.rifts[f === 'a' ? 'b' : 'a'], new Matrix4())); }
}

export async function mockStatic(level: LevelBuilder): Promise<StaticWorld> {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [], c = new Color(), uv: number[] = [];
  const quad = (o: Vector3, u: Vector3, v: Vector3, n: Vector3, mat: Mat) => {
    const i = pos.length / 3; c.set(COL[mat]); if (mat === 'glow') c.multiplyScalar(5);
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const p = o.clone().addScaledVector(u, a).addScaledVector(v, b); pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); col.push(c.r, c.g, c.b); uv.push(a * u.length(), b * v.length()); }
    idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  for (const f of level.faces()) {
    const a = 'xyz'.indexOf(f.dir[1]), s = f.dir[0] === '+' ? 1 : -1, ua = (a + 1) % 3, va = (a + 2) % 3, u = new Vector3(), v = new Vector3(), n = new Vector3().setComponent(a, s), o = new Vector3(...f.min);
    u.setComponent(ua, f.max[ua] - f.min[ua]); v.setComponent(va, f.max[va] - f.min[va]); if (s > 0) quad(o, u, v, n, f.mat); else quad(o, v, u, n, f.mat);
  }
  for (const b of level.brushes) if (b.kind === 'panel') {
    const m = new Matrix4().makeRotationY(b.yaw * Math.PI / 180).multiply(new Matrix4().makeRotationX(-b.pitch * Math.PI / 180)), x = new Vector3(1, 0, 0).transformDirection(m), y = new Vector3(0, 1, 0).transformDirection(m), z = new Vector3(0, 0, 1).transformDirection(m), t = b.thick ?? 0.3;
    const o = new Vector3(...b.pos).addScaledVector(x, -b.w / 2).addScaledVector(y, -b.h / 2); quad(o, x.clone().multiplyScalar(b.w), y.clone().multiplyScalar(b.h), z, b.mat);
    quad(o.clone().addScaledVector(z, -t), y.clone().multiplyScalar(b.h), x.clone().multiplyScalar(b.w), z.clone().negate(), 'graphite');
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx);
  const U = { uM: { value: [new Matrix4(), new Matrix4()] }, uCut: { value: 0 } }, mat = new MeshLambertMaterial({ vertexColors: true });
  mat.defines = { USE_UV: '' };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'varying vec3 vWP;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = 'varying vec3 vWP; uniform mat4 uM[2]; uniform float uCut;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      if (uCut > 0.5) for (int i = 0; i < 2; i++) { vec3 q = (uM[i] * vec4(vWP, 1.0)).xyz; if (abs(q.z) < 0.02 && dot(q.xy / vec2(0.7, 1.2), q.xy / vec2(0.7, 1.2)) < 1.0) discard; }
      vec2 e = abs(fract(vUv) - 0.5); diffuseColor.rgb *= 1.0 - 0.45 * smoothstep(0.485, 0.495, max(e.x, e.y)); totalEmissiveRadiance += max(vColor.rgb - 1.0, 0.0);`);
  };
  const group = new Group(); group.add(new Mesh(g, mat)); const sun = new DirectionalLight(0xffffff, 1.0); sun.position.set(3, 8, 5); group.add(new HemisphereLight(0xffffff, 0x8090a0, 1.6), sun);
  return {
    group, update(_t, r) { U.uCut.value = r.a.open && r.b.open ? 1 : 0; (['a', 'b'] as const).forEach((k, i) => U.uM.value[i].makeBasis(r[k].right, r[k].up, r[k].normal).setPosition(r[k].pos).invert()); },
    probe(_p, o: SphericalHarmonics3) { o.zero(); }, setEnvironment() { /* unlit mock */ }, dispose() { g.dispose(); mat.dispose(); },
  };
}

export function mockProps(world: WorldView): PropsWorld {
  const group = new Group(), viewmodel = new Group(), junk: (BufferGeometry | Material)[] = [];
  const add = (g: BufferGeometry, m: Material, p: Vec3, to: Group = group) => { const o = new Mesh(g, m); o.position.set(...p); to.add(o); junk.push(g, m); return o; };
  add(new BoxGeometry(0.8, 0.8, 0.8), new MeshStandardMaterial({ color: 0x8899aa, metalness: 0.9, roughness: 0.25 }), [10, 2.4, 6]);
  add(new SphereGeometry(0.5, 24, 16), new MeshStandardMaterial({ color: 0xffb347, metalness: 0.1, roughness: 0.4 }), [22, 2.5, 14]);
  add(new CylinderGeometry(0.06, 0.06, 5, 8), new MeshBasicMaterial({ color: new Color(8, 1.2, 0.8) }), [19, 4.5, 15]);
  add(new BoxGeometry(2.4, 2.4, 0.06), new MeshStandardMaterial({ color: 0x88ccff, transparent: true, opacity: 0.25 }), [11.5, 3.2, 5]); // glass, to check order against rifts
  const body = add(new CylinderGeometry(0.28, 0.28, 1.75, 12), new MeshLambertMaterial({ color: 0xff8040 }), [0, 0, 0]); body.layers.set(1);
  const gun = add(new BoxGeometry(0.05, 0.06, 0.3), new MeshStandardMaterial({ color: 0xccd4dd, metalness: 0.6, roughness: 0.3 }), [0.2, -0.16, -0.5], viewmodel); gun.rotation.y = 0.12;
  viewmodel.add(new HemisphereLight(0xffffff, 0x445566, 2));
  return {
    group, viewmodel, update() { const p = world as MockWorld; body.position.copy(p.eye).y -= 0.75; }, onEvents() { /* none */ },
    setEnvironment(t) { for (const m of junk) if (m instanceof MeshStandardMaterial) { m.envMap = t; m.needsUpdate = true; } }, dispose() { for (const j of junk) j.dispose(); },
  };
}
