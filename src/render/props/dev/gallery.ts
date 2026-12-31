// Every prop in one hall, with a fake world. ?on=0|1 fixes the state, otherwise it toggles. window.shot(px,py,pz, tx,ty,tz) moves the camera.
import { ACESFilmicToneMapping, Color, DirectionalLight, Euler, Group, HemisphereLight, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Quaternion, Scene, SphericalHarmonics3, Vector3, WebGLRenderer } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { DIR_VEC, LevelBuilder } from '../../../level/builder';
import type { Dir, EntityDef, LevelDef, Vec3 } from '../../../level/types';
import type { BeamSeg, EntityState, PlayerState, RiftState, WorldView } from '../../../sim/state';
import { mapDir, mapPoint } from '../../../sim/rift';
import { fogUniforms } from '../../static/probe';
import type { StaticWorld } from '../../contracts';
import { TOOLS } from '../actors';
import { PROP_MODELS, SIGN_ICONS, createProps, preloadProps } from '../index';

import { DETAIL } from '../batch';
const Q = new URLSearchParams(location.search), size: Vec3 = [64, 14, 44]; if (Q.has('full')) DETAIL.px = 0;
const lv = new LevelBuilder({ id: 'gallery', size }); lv.carve([2, 2, 2], [62, 12, 42], { floor: 'ceramic', walls: 'ceramic', ceil: 'graphite' });
lv.carve([44, 1, 4], [54, 2, 10]); lv.fill([48, 1, 6], [50, 2, 8], 'graphite'); lv.paint('+z', [30, 2, 2], [62, 12, 3], 'graphite');
const y = 2; const d: EntityDef[] = [
  { id: 'c1', type: 'cube', kind: 'weighted', pos: [6, y + .4, 8] }, { id: 'c2', type: 'cube', kind: 'weighted', pos: [7.6, y + .4, 8], yaw: 30 }, { id: 'c3', type: 'cube', kind: 'weighted', pos: [9.2, y + .4, 8], down: '+x' }, { id: 'c4', type: 'cube', kind: 'lens', pos: [10.8, y + .4, 8], yaw: 25 }, { id: 'c5', type: 'cube', kind: 'weighted', pos: [14, y + .56, 8] },
  { id: 'b1', type: 'button', pos: [14, y, 8], dir: '+y' }, { id: 'b2', type: 'button', pos: [17, y, 8], dir: '+y' }, { id: 'p1', type: 'pedestal', pos: [19.5, y, 8], dir: '+y', hold: 6 }, { id: 'p2', type: 'pedestal', pos: [20.7, y, 8], dir: '+y' },
  { id: 'l1', type: 'laser', pos: [23, y + 1.5, 2], dir: '+z', when: 'b1' }, { id: 'r1', type: 'receiver', pos: [25, y + 1.5, 2], dir: '+z' }, { id: 'y1', type: 'relay', pos: [23, y + 1.5, 8] },
  { id: 'br', type: 'bridge', pos: [29, y + 1, 2], dir: '+z', side: 'x', when: 'r1' }, { id: 'f1', type: 'funnel', pos: [33, y + 2, 2], dir: '+z', when: 'b2' }, { id: 'f2', type: 'funnel', pos: [37, y + 2, 2], dir: '+z', when: 'b2', reverse: 'b1' },
  { id: 'pad', type: 'pad', pos: [41, y, 8], dir: '+y', target: [41, 4, 2], apex: 3 }, { id: 'acid', type: 'hazard', kind: 'acid', box: { min: [44, 1, 4], max: [54, 1.8, 10] } },
  { id: 'g1', type: 'field', rifts: true, box: { min: [5, y, 17.9], max: [8, y + 3, 18.1] } }, { id: 'g2', type: 'field', cubes: true, box: { min: [9, y, 17.9], max: [12, y + 3, 18.1] } }, { id: 'g3', type: 'field', solid: true, box: { min: [13, y, 17.9], max: [16, y + 3, 18.1] } }, { id: 'g4', type: 'field', solid: true, rifts: true, box: { min: [17, y, 17.9], max: [20, y + 3, 18.1] } }, { id: 'g5', type: 'field', rifts: true, cubes: true, box: { min: [21, y, 17.9], max: [24, y + 3, 18.1] } },
  { id: 'pl', type: 'plumb', down: '-y', box: { min: [26, y, 16], max: [30, y + 4, 20] } }, { id: 'pl2', type: 'plumb', down: '+x', box: { min: [31, y, 16], max: [35, y + 4, 20] } },
  { id: 'd1', type: 'door', through: 'z', when: 'b1 & b2 & r1', box: { min: [37, y, 17.7], max: [39, y + 3, 18.3] } }, { id: 'd2', type: 'door', through: 'z', when: 'p1', box: { min: [43, y, 17.7], max: [47, y + 4, 18.3] } },
  { id: 'm1', type: 'mover', mat: 'ceramic', size: [3, 1, 2], from: [50, y, 17], to: [50, y + 2, 17], speed: 1, when: 'b1' }, { id: 'm2', type: 'mover', mat: 'graphite', size: [2, .5, 2], from: [54, y, 17], to: [54, y + 2, 17], speed: 1, when: 'b1' },
  { id: 's1', type: 'sentry', pos: [58, y, 18], yaw: 180 }, { id: 's2', type: 'sentry', pos: [60, y, 18], yaw: 160 }, { id: 'ex', type: 'exit', pos: [57, y, 6], dir: '+z', when: 'b1 & r1' }, { id: 'dr', type: 'dropper', pos: [12, 12, 14], dir: '-y', kind: 'weighted', cube: 'c1' },
  ...['number', ...SIGN_ICONS.filter((k) => !['rifts', 'down', 'arrow_right'].includes(k))].map((icon, i): EntityDef => ({ id: `sg${i}`, type: 'sign', icon, pos: [2, y + 1.2 + 1.3 * (i % 5), 5.5 + 1.3 * Math.floor(i / 5)], dir: '+x', size: 1.1 })), { id: 'big', type: 'sign', icon: 'number', text: '07', pos: [9, y + 4, 2], dir: '+z', size: 5 }, { id: 'txt', type: 'sign', icon: 'gravity', text: 'Down is down', pos: [16, y + 2, 2], dir: '+z', size: 1.6 },
];
Object.keys(PROP_MODELS).forEach((m, i) => { const what = PROP_MODELS[m as keyof typeof PROP_MODELS] as string, big = /loom|spool|arch|bob|shuttle|wheel|protr|vines|stairs|rail|lantern|globe|papers|lightbar|ringdrive|clockhand/.test(m), wall = what.startsWith('wall'), ceil = what.startsWith('ceil');
  const small = Object.keys(PROP_MODELS).slice(0, i).filter((k) => !/loom|spool|arch|bob|shuttle|wheel|protr|vines|stairs|rail|lantern|globe|papers|lightbar|ringdrive|clockhand/.test(k)).length; d.push({ id: `pr_${m}`, type: 'prop', model: m, yaw: 0, pos: big ? [5, 2, 40] : [4 + small * 2.3, wall ? y + 1.2 : ceil ? y + 3.4 : y, 26] }); });
const bigs: Record<string, Vec3> = { loom: [12, y, 34], loom_wheel: [24, y + 3, 33], spool: [29, y, 34], shuttle: [34, y, 34], bobbins: [39, y, 34], arch: [44, y, 34], plumbbob: [49, 9, 34], protractor: [53, y + 1, 34], vines: [57, y + 5, 34], stairs_fragment: [60, y, 34], ringdrive: [4, y, 38], clockhand: [50, 7.5, 2], lightbar: [23, y + 2, 2], railing: [20, y, 13], railing1: [21.5, y, 13], lantern: [27, y + 1.7, 2], globe: [18, y + 3.2, 12.5], papers: [20, y + 2.4, 13] };
for (const e of d) if (e.type === 'prop' && bigs[e.model]) e.pos = bigs[e.model];

const quat = (dir: Dir) => { const n = new Vector3(...DIR_VEC[dir]), q = new Quaternion(); return Math.abs(n.y) > .5 ? q.setFromEuler(new Euler(-Math.PI / 2 * n.y, 0, 0)) : q.setFromEuler(new Euler(0, Math.atan2(n.x, n.z), 0)); };
const es = new Map<string, EntityState>();
for (const def of d) { const a = def as { pos?: Vec3; dir?: Dir; yaw?: number; down?: Dir; box?: { min: Vec3 }; size?: Vec3; from?: Vec3 }, pos = new Vector3(...(a.pos ?? a.box?.min ?? a.from ?? [0, 0, 0])); if (def.type === 'mover') pos.add(new Vector3(...def.size).multiplyScalar(.5));
  const q = a.dir ? quat(a.dir) : new Quaternion().setFromEuler(new Euler(0, (a.yaw ?? 0) * Math.PI / 180, 0));
  es.set(def.id, { def, id: def.id, type: def.type, pos, quat: q, prevPos: pos.clone(), prevQuat: q.clone(), vel: new Vector3(), down: new Vector3(...DIR_VEC[(def.type === 'cube' && def.down) || '-y']), on: false, t: 0, alive: true, held: false, beams: [], value: 0 }); }
const seg = (a: Vec3, b: Vec3, side: Vec3, end: BeamSeg['end']): BeamSeg => { const from = new Vector3(...a), to = new Vector3(...b); return { from, to, dir: to.clone().sub(from).normalize(), side: new Vector3(...side), end }; };
es.get('l1')!.beams = [seg([23, 3.5, 2.3], [23, 3.5, 14], [1, 0, 0], 'solid')]; es.get('br')!.beams = [seg([29, 3, 2.2], [29, 3, 14], [1, 0, 0], 'solid')]; es.get('f1')!.beams = [seg([33, 4, 2.2], [33, 4, 14], [1, 0, 0], 'solid')]; es.get('f2')!.beams = [seg([37, 4, 2.2], [37, 4, 14], [1, 0, 0], 'solid')]; es.get('f2')!.value = -1;
const rift = (id: 'a' | 'b', p: Vec3, n: Vec3): RiftState => { const N = new Vector3(...n), up = new Vector3(0, 1, 0); return { id, open: false, pos: new Vector3(...p), normal: N, up, right: up.clone().cross(N), bornAt: 0 }; };
const def = { id: 'gallery', index: 7, title: '', tagline: '', size, gun: 'both', theme: { act: 1, look: Q.get('look') ?? 'bureau', fog: { color: '#99aabb', density: 0 }, sky: { top: '', bottom: '', intensity: 1 }, glow: { color: '#fff', intensity: 1 } } } as unknown as LevelDef;
const pp = new Vector3(4, y + .875, 12);
const player: PlayerState = { pos: pp, prevPos: pp.clone(), vel: new Vector3(), down: new Vector3(0, -1, 0), yaw: 0, pitch: 0, view: new Quaternion(), eye: pp.clone(), onGround: true, health: 1, dead: false, holding: null, useTarget: null, inFunnel: false, aimOk: true, aim: { a: 'ok' as const, b: 'ok' as const } };
const rifts = { a: rift('a', [4, 3.2, 2], [0, 0, 1]), b: rift('b', [2, 3.2, 12], [1, 0, 0]) };
const world: WorldView = { slot: 0, mate: null, gun: 'both', def, level: lv, time: 0, alpha: 1, player, rifts, entities: es, events: [], complete: false, stats: { time: 0, rifts: 0, deaths: 0 }, camera() {}, mapPoint: (f, p) => mapPoint(rifts[f], rifts[f === 'a' ? 'b' : 'a'], p), mapDir: (f, p) => mapDir(rifts[f], rifts[f === 'a' ? 'b' : 'a'], p) };
const stat: StaticWorld = { group: new Group(), update() {}, setEnvironment() {}, dispose() {}, probe(p: Vector3, o: SphericalHarmonics3) { o.zero(); const k = p.x > 30 ? .8 : 1; o.coefficients[0].set(2.3 * k, 2.35 * k, 2.4 * k); o.coefficients[1].set(1.1 * k, 1.12 * k, 1.15 * k); o.coefficients[3].set(.5, .47, .42); o.coefficients[2].set(.35, .35, .36); } };

const canvas = document.getElementById('c') as HTMLCanvasElement, r = new WebGLRenderer({ canvas, antialias: true, stencil: true }); r.toneMapping = ACESFilmicToneMapping; r.toneMappingExposure = 1; r.autoClear = false;
const scene = new Scene(), cam = new PerspectiveCamera(60, 1, .04, 300), hud = new Scene(), hc = new PerspectiveCamera(58, 1, .01, 10); scene.background = new Color('#8fa3ad'); cam.position.set(8, 4.4, 14); fogUniforms.uFogDensity.value = .002;
scene.add(new HemisphereLight('#ffffff', '#8b929c', 2.2)); const sun = new DirectionalLight('#fff6e8', 1.1); sun.position.set(3, 8, 5); scene.add(sun);
const wm = (c: string) => new MeshStandardMaterial({ color: c, roughness: .8 }), mats = { ceramic: wm('#d3d7d8'), graphite: wm('#2b323a') };
for (const f of lv.faces()) { const n = new Vector3(...DIR_VEC[f.dir]), a = new Vector3(...f.min), b = new Vector3(...f.max), s = b.clone().sub(a), g = n.x ? new PlaneGeometry(s.z, s.y) : n.y ? new PlaneGeometry(s.x, s.z) : new PlaneGeometry(s.x, s.y), m = new Mesh(g, f.mat === 'ceramic' ? mats.ceramic : mats.graphite); m.quaternion.copy(quat(f.dir)); m.position.copy(a.add(b).multiplyScalar(.5)); scene.add(m); }
await preloadProps(); const props = createProps(world, stat, 'high'); scene.add(props.group); hud.add(props.viewmodel); cam.layers.enable(1);
const ctl = new OrbitControls(cam, canvas); ctl.target.set(9, 2.5, 8);
const fit = () => { r.setSize(innerWidth, innerHeight); cam.aspect = hc.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); hc.updateProjectionMatrix(); }; fit(); addEventListener('resize', fit);
const G = { on: Q.has('on') ? +Q.get('on')! : -1, hand: Q.has('hand'), walk: 0, air: false, time: 0, info: null as unknown };
const btn = (n: string, f: () => void) => { const b = document.createElement('button'); b.textContent = n; b.onclick = f; document.getElementById('p')!.append(b); };
btn('state: toggle', () => { G.on = G.on < 0 ? 1 : G.on ? 0 : -1; }); btn('Bodkin', () => { G.hand = !G.hand; }); btn('fire A', () => props.onEvents([{ t: 'shoot', rift: 'a', from: pp, to: pp, ok: true }])); btn('fire B', () => props.onEvents([{ t: 'shoot', rift: 'b', from: pp, to: pp, ok: true }])); btn('run', () => { G.walk = G.walk ? 0 : 5.5; }); btn('dissolve', () => { const c = es.get('c2')!; c.alive = false; props.onEvents([{ t: 'dissolve', id: 'c2', pos: c.pos.clone() }]); setTimeout(() => { c.alive = true; }, 1500); });
let last = performance.now();
const step = (dt: number) => {
  G.time += dt; world.time = G.time; const on = G.on < 0 ? Math.floor(G.time / 3) % 2 === 1 : !!G.on;
  for (const e of es.values()) { e.on = on; e.t += ((on ? 1 : 0) - e.t) * Math.min(1, dt * 5); if (e.type === 'pedestal') e.value = 6 - G.time * 1.2 % 6; if (e.type === 'sentry') e.value = e.id === 's2' && on ? Math.min(1, e.t) : 0; if (e.type === 'mover') { const m = e.def as Extract<EntityDef, { type: 'mover' }>; e.prevPos.copy(e.pos); e.pos.set(m.from[0] + m.size[0] / 2, m.from[1] + m.size[1] / 2 + e.t * 2, m.from[2] + m.size[2] / 2); } }
  player.vel.set(0, G.air ? 2 : 0, -G.walk); player.onGround = !G.air; props.update(dt, cam); r.clear(); r.render(scene, cam); G.info = { calls: r.info.render.calls, tris: r.info.render.triangles }; if (G.hand) { r.clearDepth(); r.render(hud, hc); }
};
r.setAnimationLoop(() => { const n = performance.now(), dt = Math.min(.05, (n - last) / 1000); last = n; ctl.update(); step(dt); });
Object.assign(window, { G, TOOLS, world, props, step, rifts, shot(...a: number[]) { cam.position.set(a[0], a[1], a[2]); ctl.target.set(a[3], a[4], a[5]); ctl.update(); }, ready: true });
