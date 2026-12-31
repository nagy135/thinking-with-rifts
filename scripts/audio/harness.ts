// Runs the real engine inside an OfflineAudioContext with a scripted fake world. Driven by render.ts.
import { Vector3 } from 'three';
import { RECIPES } from '../../src/audio/bank';
import { Engine } from '../../src/audio/engine';
import { Library } from '../../src/audio/library';
import type { PieceName } from '../../src/audio/music';
import { createAudio } from '../../src/audio/index';
import { DIR_VEC } from '../../src/level/builder';
import type { EntityDef, Outside } from '../../src/level/types';
import type { SimEvent } from '../../src/sim/state';
import { LEVELS } from '../../src/level/levels/index';
import { Bot } from '../../src/sim/bot';
import { World } from '../../src/sim/world';
import { ROUTES, type RouteName } from '../../src/render/view/arrival.routes';
import { V, beam, fakeWorld, place } from './fake';

const lib = new Library();
type Out = { sr: number; ch: string[]; cpu: number; marks: [number, string][] };
const b64 = (d: Float32Array) => { const u = new Uint8Array(d.buffer, d.byteOffset, d.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };

async function run(sec: number, setup: (e: Engine) => void, frame: (e: Engine, t: number, dt: number) => void, marks: [number, string][] = [], sr = 48000, dt = 1 / 40): Promise<Out> {
  await lib.ready;
  const ctx = new OfflineAudioContext(2, sec * sr, sr), eng = new Engine(ctx, lib);
  setup(eng);
  let js = 0;
  for (let i = 1; i * dt < sec - 0.01; i++) void ctx.suspend(i * dt).then(() => { const a = performance.now(); frame(eng, i * dt, dt); eng.tick(); js += performance.now() - a; void ctx.resume(); });
  const t0 = performance.now(), b = await ctx.startRendering();
  console.log(`rendered ${sec}s in ${(performance.now() - t0).toFixed(0)}ms, js ${js.toFixed(0)}ms`);
  return { sr, ch: [b64(b.getChannelData(0)), b64(b.getChannelData(1))], cpu: (performance.now() - t0) / sec / 1000, marks };
}
const vols = { master: 1, music: 1, sfx: 1, voice: 1 };

const api = {
  ready: () => lib.ready,
  music(name: PieceName, sec: number, opts: { tension?: boolean; level?: number } = {}) {
    const marks: [number, string][] = [];
    return run(sec, (e) => { e.volumes({ ...vols, sfx: 0 }); e.piece(name); }, (e, t) => {
      if (name.startsWith('act')) { e.music.solved = opts.level ?? Math.min(1, Math.floor(t / (sec / 5)) / 4); if (Math.abs(t % 20) < 0.02) { e.music.pass(); marks.push([t, 'pass']); } e.music.fling = t % 50 > 40 && t % 50 < 43 ? 1 : 0; }
    }, marks);
  },
  /** every event once, music off */
  tour(look?: Outside) {
    const ped: EntityDef = { type: 'pedestal', id: 'ped', pos: [12, 2, 8], dir: '+y', hold: 6 }, sen: EntityDef = { type: 'sentry', id: 'sen', pos: [14, 2, 4], yaw: 0 };
    const w = fakeWorld(1, [ped, sen], (b) => b.carve([4, 2, 2], [20, 9, 18]), look);
    const p = V(13, 3, 7), ev: SimEvent[] = [];
    const list: [string, () => void][] = [
      ['shoot A', () => ev.push({ t: 'shoot', rift: 'a', from: V(10, 3.5, 10), to: V(10, 3, 2), ok: true }, { t: 'riftOpen', rift: 'a', pos: V(10, 3.5, 2), normal: V(0, 0, 1) })],
      ['shoot B', () => ev.push({ t: 'shoot', rift: 'b', from: V(10, 3.5, 10), to: V(4, 3, 8), ok: true }, { t: 'riftOpen', rift: 'b', pos: V(4, 3.5, 8), normal: V(1, 0, 0) })],
      ['fizzle', () => ev.push({ t: 'shoot', rift: 'a', from: V(10, 3.5, 10), to: V(10, 3, 2), ok: false })],
      ['close', () => ev.push({ t: 'riftClose', rift: 'a', pos: V(10, 3.5, 2) })],
      ['pass slow', () => ev.push({ t: 'riftPass', who: 'player', from: 'a', speed: 5, pos: p })], ['pass fast', () => ev.push({ t: 'riftPass', who: 'player', from: 'a', speed: 28, pos: p })],
      ['step ceramic', () => ev.push({ t: 'step', mat: 'ceramic' })], ['step graphite', () => ev.push({ t: 'step', mat: 'graphite' })], ['step plaster', () => ev.push({ t: 'step', mat: 'plaster' })], ['step brass', () => ev.push({ t: 'step', mat: 'brass' })],
      ['jump', () => ev.push({ t: 'jump' })], ['land 5', () => ev.push({ t: 'land', speed: 5 })], ['land 25', () => ev.push({ t: 'land', speed: 25 })],
      ['grab', () => ev.push({ t: 'grab', id: 'c' })], ['drop', () => ev.push({ t: 'drop', id: 'c' })], ['impact 3', () => ev.push({ t: 'impact', id: 'c', speed: 3, pos: p })], ['impact 14', () => ev.push({ t: 'impact', id: 'c', speed: 14, pos: p })],
      ...(['button', 'receiver', 'relay', 'door', 'bridge', 'funnel', 'exit'] as const).flatMap((type) => [true, false].map((on): [string, () => void] => [`${type} ${on ? 'on' : 'off'}`, () => ev.push({ t: 'signal', id: 'x', type, on, pos: p })])),
      ['dropper', () => ev.push({ t: 'spawn', id: 'c', pos: p })], ['dissolve', () => ev.push({ t: 'dissolve', id: 'c', pos: p })], ['launch', () => ev.push({ t: 'launch', pad: 'x', who: 'player', pos: p })], ['bounce', () => ev.push({ t: 'bounce', who: 'player', pos: p, speed: 12 })],
      ['shots', () => ev.push({ t: 'shot', sentry: 'sen', from: V(14, 3, 4), to: p })], ['topple', () => ev.push({ t: 'topple', id: 'sen', pos: V(14, 3, 4) })], ['hurt', () => ev.push({ t: 'hurt', by: 'laser' })],
      ['death', () => ev.push({ t: 'death', by: 'acid' })], ['respawn', () => ev.push({ t: 'respawn' })], ['checkpoint', () => ev.push({ t: 'checkpoint', id: 'k' })],
      ['gravity', () => ev.push({ t: 'gravity', down: V(1, 0, 0) })], ['', () => undefined], ['', () => undefined], ['gravity up', () => ev.push({ t: 'gravity', down: V(0, 1, 0) })], ['', () => undefined], ['', () => undefined], ['complete', () => ev.push({ t: 'complete' })], ['', () => undefined], ['', () => undefined],
      ['', () => undefined], ['', () => undefined],
    ];
    const gap = 1.25, tail = 9, marks = list.map(([n], i): [number, string] => [0.5 + i * gap, n]).filter((m) => m[1]), end = 0.5 + list.length * gap; let k = 0;
    marks.push([end, 'pedestal 6 s'], [end + 6.5, 'sentry']);
    return run(end + tail, (e) => { e.volumes({ ...vols, music: 0 }); e.startLevel(w); }, (e, t, dt) => {
      w.time += dt; if (k < list.length && t >= 0.5 + k * gap) list[k++][1]();
      const pe = w.entities.get('ped')!, se = w.entities.get('sen')!, left = end + 6 - t;
      pe.on = t > end && left > 0; pe.value = pe.on ? left : 0; if (Math.abs(left) < dt / 2 || Math.abs(t - end) < dt / 2) ev.push({ t: 'signal', id: 'ped', type: 'pedestal', on: pe.on, pos: pe.pos });
      const q = t - end - 6.5; se.value = q > 0 && q < 1.2 ? q / 1.2 : 0;
      e.update(dt); e.events(ev.splice(0));
    }, marks);
  },
  /** co-op: the other player next to the own sounds, at 3 m, 12 m and behind a wall */
  mate(look?: Outside) {
    const w = fakeWorld(1, [], (b) => { b.carve([4, 2, 2], [26, 9, 18]); b.carve([28, 2, 2], [34, 9, 18]); }, look), spots: [string, Vector3 | null][] = [['own', null], ['3 m', V(12, 3, 7.8)], ['12 m', V(21, 3, 5)], ['wall', V(30, 3, 10)]], marks: [number, string][] = [], todo: (() => SimEvent)[] = [];
    const acts: [string, SimEvent][] = [['shoot', { t: 'shoot', rift: 'b', from: V(12, 3, 8), to: V(12, 3, 2), ok: true }], ['step', { t: 'step', mat: 'ceramic' }], ['land', { t: 'land', speed: 8 }], ['grab', { t: 'grab', id: 'c' }], ['pass', { t: 'riftPass', who: 'player', from: 'a', speed: 8, pos: V(12, 3, 8) }]];
    for (const [n, e] of acts) for (const [s, p] of spots) { marks.push([0.5 + todo.length * 1.1, `${n} ${s}`]); todo.push(() => p ? { t: 'mate', e, pos: p } : e); }
    for (const by of [0, 1] as const) for (const [s, p] of spots.slice(1)) { marks.push([0.5 + todo.length * 1.1, `mark ${by} ${s}`]); todo.push(() => ({ t: 'mark', by, pos: p!, normal: V(0, 1, 0) })); }
    let k = 0; return run(todo.length * 1.1 + 1.5, (e) => { e.volumes({ ...vols, music: 0 }); e.startLevel(w); }, (e, t, dt) => { w.time += dt; e.update(dt); if (k < todo.length && t >= 0.5 + k * 1.1) e.events([todo[k++]()]); }, marks);
  },
  /** laser, bridge, funnel, acid, wind and a cube heard through a pair of rifts */
  loops(look?: Outside) {
    const w = fakeWorld(3, [{ type: 'laser', id: 'las', pos: [4, 3.5, 6], dir: '+x' }, { type: 'bridge', id: 'bri', pos: [4, 2, 14], dir: '+x', side: 'z' }, { type: 'funnel', id: 'fun', pos: [4, 4, 10], dir: '+x' }, { type: 'hazard', id: 'aci', kind: 'acid', box: { min: [6, 1, 3], max: [12, 2, 8] } }, { type: 'mover', id: 'mov', size: [2, 1, 2], from: [0, 0, 0], to: [0, 3, 0], speed: 2, mat: 'brass' }],
      (b) => { b.carve([4, 2, 2], [24, 9, 18]); b.carve([34, 2, 34], [50, 14, 50]); }, look);
    const g = (id: string) => w.entities.get(id)!, marks: [number, string][] = [[0.3, 'tone'], [3, 'laser'], [6, 'bridge'], [9, 'funnel'], [12, 'reversed'], [15, 'acid (always)'], [16, 'mover'], [19, 'fling'], [25, 'far room: silent'], [28, 'rifts open: laser via rift'], [31, 'walk to rift'], [35, 'tension']];
    w.player.pos.set(14, 2.9, 12); w.player.eye.set(14, 3.6, 12);
    return run(40, (e) => { e.volumes({ ...vols, music: 0 }); e.startLevel(w); }, (e, t, dt) => {
      w.time += dt; const on = (id: string, x: boolean, a: Vector3, b: Vector3) => { const s = g(id); s.on = x; s.beams = x ? [beam(a, b)] : []; };
      on('las', (t > 3 && t < 6) || t > 25, V(4, 3.5, 6), V(24, 3.5, 6)); on('bri', t > 6 && t < 9, V(4, 2, 14), V(24, 2, 14)); on('fun', t > 9 && t < 15, V(4, 4, 10), V(24, 4, 10)); g('fun').value = t > 12 ? -1 : 1;
      g('mov').vel.y = t > 16 && t < 18.5 ? 2 : 0; g('mov').pos.set(16, 4, 9);
      const f = t > 19 && t < 24; w.player.onGround = !f; w.player.vel.y = f ? -Math.min(36, (t - 19) * 12) : 0;
      if (t > 25) { const x = t > 31 && t < 35 ? 46 - (t - 31) * 2.4 : t >= 35 ? 36.4 : 46; w.player.eye.set(x, 3.6, 40); w.player.view.setFromAxisAngle(V(0, 1, 0), Math.PI / 2); }
      if (t > 28 && !w.rifts.a.open) { place(w, 'a', V(14, 3.4, 2), V(0, 0, 1)); place(w, 'b', V(34, 3.4, 40), V(1, 0, 0)); }
      w.player.health = t > 35 && t < 37.5 ? 0.3 : 1;
      e.update(dt);
    }, marks);
  },
  /** everything at once, everything loud; `without` = pattern of sounds left out, to find the one that is too much */
  stress(look?: Outside, without = '') {
    const w = fakeWorld(2, [], (b) => b.carve([4, 2, 2], [40, 20, 40]), look), p = V(10.5, 3.3, 9.5);
    return run(12, (e) => { e.volumes(vols); e.startLevel(w); if (without) { const p = e.core.play.bind(e.core); e.core.play = (n, o) => (new RegExp(without).test(e.core.file(n)) ? null : p(n, o)); } }, (e, t, dt) => {
      w.time += dt; e.music.solved = 1; e.update(dt);
      if (Math.floor(t * 4) !== Math.floor((t - dt) * 4) && t > 2 && t < 9) e.events([{ t: 'land', speed: 30 }, { t: 'gravity', down: V(1, 0, 0) }, { t: 'death', by: 'x' }, { t: 'riftPass', who: 'player', from: 'a', speed: 35, pos: p }, { t: 'complete' }, { t: 'impact', id: 'c', speed: 20, pos: p }, { t: 'launch', pad: 'x', who: 'player', pos: p },
        ...Array.from({ length: 10 }, (_, i): SimEvent => ({ t: 'signal', id: `s${i}`, type: (['button', 'door', 'receiver', 'funnel'] as const)[i % 4], on: true, pos: V(10 + i, 3, 8) }))]);
    });
  },
  /** full mix: a minute of plausible play in one act */
  play(act: 1 | 2 | 3 | 4, sec: number, look?: Outside) {
    const w = fakeWorld(act, [{ type: 'button', id: 'b1', pos: [12, 2, 8], dir: '+y' }, { type: 'receiver', id: 'r1', pos: [4, 3.5, 8], dir: '+x' }], (b) => b.carve([4, 2, 2], [28, 14, 26]), look); let step = 0;
    const mats = { 1: 'ceramic', 2: 'graphite', 3: 'plaster', 4: 'hull' } as const;
    return run(sec, (e) => { e.volumes({ master: 0.8, music: 0.7, sfx: 0.9, voice: 1 }); e.startLevel(w); }, (e, t, dt) => {
      w.time += dt; const ev: SimEvent[] = [], hit = (x: number) => t >= x && t - dt < x;
      if (t % 12 < 7 && (step += dt) > 0.42) { step = 0; ev.push({ t: 'step', mat: mats[act] }); }
      if (t % 12 > 7 && t % 12 < 8.2) { w.player.onGround = false; w.player.vel.y = -12 - 14 * (t % 12 - 7); } else { w.player.onGround = true; w.player.vel.y = 0; }
      for (let k = 0; k < sec; k += 12) { if (hit(k + 5)) ev.push({ t: 'shoot', rift: 'a', from: w.player.eye, to: V(10, 3, 2), ok: true }, { t: 'riftOpen', rift: 'a', pos: V(10, 3, 2), normal: V(0, 0, 1) }); if (hit(k + 6)) ev.push({ t: 'shoot', rift: 'b', from: w.player.eye, to: V(10, 2, 6), ok: true }, { t: 'riftOpen', rift: 'b', pos: V(10, 2, 6), normal: V(0, 1, 0) }); if (hit(k + 7.6)) ev.push({ t: 'riftPass', who: 'player', from: 'b', speed: 18, pos: V(10, 2, 6) }); if (hit(k + 8.2)) ev.push({ t: 'land', speed: 20 }); if (act === 4 && hit(k + 9.5)) ev.push({ t: 'gravity', down: DIR(k) }); }
      if (hit(20)) { w.entities.get('b1')!.on = true; ev.push({ t: 'signal', id: 'b1', type: 'button', on: true, pos: V(12, 2, 8) }); } if (hit(44)) { w.entities.get('r1')!.on = true; ev.push({ t: 'signal', id: 'r1', type: 'receiver', on: true, pos: V(4, 3.5, 8) }); }
      e.update(dt); e.events(ev);
    });
  },
  /** the lift opens and leaves (results after 1 s, as in the game), falls from 6 to 40 m/s, a switch with and without something to move */
  effects(index = 1, look: Outside = 'earth') {
    const act = (index < 5 ? 1 : index < 10 ? 2 : index < 15 ? 3 : 4) as 1, w = fakeWorld(act, [{ type: 'button', id: 'b1', pos: [6, 2, 8], dir: '+y' }, { type: 'button', id: 'b2', pos: [6, 2, 8], dir: '+y' }, { type: 'door', id: 'd', box: { min: [20, 2, 6], max: [20.4, 5, 10] }, through: 'x', when: 'b1' }], (b) => b.carve([4, 2, 2], [28, 14, 26]), look || undefined); w.def.index = index;
    const marks: [number, string][] = [[1, 'button alone'], [3, 'button and run'], [5, 'lift unlocks'], ...[6, 12, 18, 25, 32, 40].map((v, i): [number, string] => [8 + i * 2.5, `land ${v}`]), [24, 'leave'], [25, 'results'], [26.5, 'after']];
    return run(30, (e) => { e.volumes({ ...vols, music: 0 }); e.startLevel(w); }, (e, t, dt) => {
      const hit = (x: number) => t >= x && t - dt < x; w.time += dt; if (t < 25) e.update(dt); if (hit(25)) e.ui('results');
      for (const [x, n] of marks) if (hit(x)) { const p = V(12, 3, 6), sig = (id: string, type: 'button' | 'exit', pos = p) => e.events([{ t: 'signal', id, type, on: true, pos }]);
        if (n === 'button alone') sig('b2', 'button', V(6, 2, 8)); else if (n === 'button and run') sig('b1', 'button', V(6, 2, 8)); else if (n === 'lift unlocks') sig('x', 'exit'); else if (n.startsWith('land')) e.events([{ t: 'land', speed: +n.slice(5) }]); else if (n === 'leave') { w.complete = true; e.events([{ t: 'complete' }]); } }
    }, marks);
  },
  /** nothing but the room */
  idle(act: 1 | 2 | 3 | 4, sec: number, look?: Outside) {
    const w = fakeWorld(act, [], (b) => b.carve([4, 2, 2], [28, 14, 26]), look);
    return run(sec, (e) => { e.volumes({ master: 0.8, music: 0, sfx: 0.9, voice: 1 }); e.startLevel(w); }, (e, _t, dt) => { w.time += dt; e.update(dt); });
  },
  /** a flight as the game runs it: menu music, dark, the way, landing in a chamber. `skip` = seconds after which somebody skips it */
  flight(name: RouteName, skip = 0, voiced = '') {
    const r = ROUTES[name], T0 = 5, end = isFinite(r.length) ? r.length : 34, sec = T0 + (skip || end) + (name === 'ending' ? 0 : 12), f = { name, t: -1, length: r.length, light: 0 }, w = fakeWorld(name === 'arrival' ? 1 : +name.slice(3) as 1 || 1, [], (b) => b.carve([4, 2, 2], [28, 14, 26]), 'earth'); w.def.index = { arrival: 1, act2: 5, act3: 10, act4: 15, ending: 1 }[name];
    let on = false, down = false, out = -1; const marks: [number, string][] = [[T0 - 1.5, 'dark'], [T0, 'take-off']];
    return run(sec, (e) => { e.volumes({ master: 0.8, music: 0.7, sfx: 0.9, voice: 1 }); e.core.station = true; e.piece(name === 'ending' ? 'ending' : 'menu'); }, (e, t, dt) => {
      if (down) { w.time += dt; e.update(dt); return; } if (t < T0 - 1.5) return;
      if (t >= T0) { on = true; f.t = f.t < 0 ? 0 : f.t + dt; } if (skip && f.t > skip && out < 0) { out = 0; marks.push([t, 'skipped']); } if (out >= 0) out += dt;
      const x = Math.min(1, Math.max(0, (f.t - r.length + r.glare) / (r.glare + 0.05))); f.light = !on || name === 'ending' ? 0 : out >= 0 ? Math.min(1, out / 0.45) : x * x * (3 - 2 * x);
      if (voiced && t >= T0 + 9.4 && t - dt < T0 + 9.4) void e.voice.say(voiced);
      e.flight(f); if (f.t >= r.length || out > 0.5) { down = true; marks.push([t, 'landed']); e.stopLevel(); e.ui('intro'); e.startLevel(w); }
    }, marks);
  },
  /** the scripted solution of a real level, with a spoken line on top */
  async level(index: number, max = 60, line = 'l01_intro') {
    await World.init(); const def = LEVELS.find((l) => l.index === index)!, w = new World(def), bot = new Bot(w), it = def.solution(bot), marks: [number, string][] = []; let done = false, acc = 0;
    return run(max, (e) => { e.volumes({ master: 0.8, music: 0.7, sfx: 0.9, voice: 1 }); e.startLevel(w); void e.voice.say(line); }, (e, t, dt) => {
      for (acc += dt; acc >= 1 / 120 && !w.complete; acc -= 1 / 120) { bot.input.dyaw = bot.input.dpitch = 0; if (!done && it.next().done) done = true; w.step(bot.input); }
      const ev = w.drain(); for (const x of ev) if (!/step|shot|hurt|impact/.test(x.t)) marks.push([t, `${x.t} ${'type' in x ? `${x.type} ${x.on}` : 'speed' in x ? x.speed.toFixed(1) : ''}`]);
      e.events(ev); if (!w.complete || t < max) e.update(dt);
    }, marks);
  },
  /** ten minutes of being stuck: nothing solved, a rift pass now and then */
  long(name: PieceName, sec: number) {
    return run(sec, (e) => { e.volumes({ ...vols, sfx: 0 }); e.piece(name); }, (e, t) => { e.music.solved = 0.3; if (Math.abs(t % 97) < 0.04) e.music.pass(); }, [], 16000, 0.08);
  },
  /** what costs what: render time per second of sound with parts switched off */
  async cost() {
    const log: string[] = [], old = AudioNode.prototype.connect;
    for (const [name, no] of [['everything', ''], ['no convolvers', 'ConvolverNode'], ['no filters', 'BiquadFilterNode'], ['no compressor', 'DynamicsCompressorNode'], ['no panners', 'StereoPannerNode'], ['everything again', '']]) {
      // cut the part off at its input
      AudioNode.prototype.connect = function (this: AudioNode, d: AudioNode, ...a: number[]) { return no && d.constructor.name === no ? d : (old as (...x: unknown[]) => AudioNode).call(this, d, ...a); } as typeof old;
      await World.init(); const w = new World(LEVELS[0]); let most = 0, n = 0; const o = await run(10, (e) => { e.volumes(vols); e.startLevel(w); const p = e.core.play.bind(e.core); e.core.play = (...a) => { n++; return p(...a); }; }, (e, _t, dt) => { e.update(dt); most = Math.max(most, e.core.voices); });
      log.push(`${name}: ${(o.cpu * 100).toFixed(1)}%, up to ${most} voices, ${n} started, room ${w.def.id}`); w.dispose();
    }
    AudioNode.prototype.connect = old; return log;
  },
  /** the station against the older looks, turn by turn: work of the audio thread, and time until the sounds are made */
  async versus() {
    await lib.ready; const log: string[] = [], mid = (a: number[]) => a.sort((x, y) => x - y)[a.length >> 1], load: Record<string, number[]> = { old: [], station: [] }, make: Record<string, number[]> = { without: [], with: [] };
    for (let k = 0; k < 7; k++) for (const look of [undefined, 'dyson'] as const) { const o = await this.idle(2, 20, look); if (k) load[look ? 'station' : 'old'].push(o.cpu * 100); }
    const extra = [...RECIPES].filter(([n]) => n.startsWith('st.') || /^step\.(stone|slate|steel)/.test(n));
    for (let k = 0; k < 5; k++) for (const w of ['without', 'with'] as const) { for (const [n, f] of extra) if (w === 'with') RECIPES.set(n, f); else RECIPES.delete(n); const t = performance.now(); await new Library().ready; make[w].push(performance.now() - t); }
    for (const [n, a] of Object.entries({ ...load, ...make })) log.push(`${n}: median ${mid(a).toFixed(1)}, ${a.map((x) => x.toFixed(1)).join(' ')}`); return log;
  },
  /** levels started, stopped and swapped while everything sounds; reports leftovers and clicks (energy above 11 kHz, where nothing here plays) */
  async switching() {
    const mk = (act: 1 | 2 | 3 | 4) => { const w = fakeWorld(act, [{ type: 'laser', id: 'las', pos: [4, 3.5, 6], dir: '+x' }, { type: 'funnel', id: 'fun', pos: [4, 4, 9], dir: '+x' }, { type: 'hazard', id: 'aci', kind: 'acid', box: { min: [6, 1, 3], max: [12, 2, 8] } }], (b) => b.carve([4, 2, 2], [24, 9, 18]), act % 2 ? 'storm' : undefined); for (const [id, z] of [['las', 6], ['fun', 9]] as const) { const e = w.entities.get(id)!; e.on = true; e.beams = [beam(V(4, 3.5, z), V(24, 3.5, z))]; e.value = 1; } w.player.onGround = false; w.player.vel.y = -14; return w; };
    let w: ReturnType<typeof mk> | null = null, k = 0; const left: number[] = [], at: number[] = [];
    const o = await run(24, (e) => e.volumes(vols), (e, t, dt) => {
      if (t >= k * 3 + 0.5 && k < 8) { at.push(t); if (k % 4 === 3) { e.stopLevel(); w = null; } else { if (k % 4 === 2) e.stopLevel(); w = mk(((k % 4) + 1) as 1 | 2 | 3 | 4); e.startLevel(w); } k++; }
      if (w) { w.time += dt; e.update(dt); } else if (Math.abs(t - 11.9) < dt / 2 || Math.abs(t - 23.9) < dt / 2) { e.core.space.world = null; e.core.update(dt, 1); left.push(e.core.voices); }
    });
    const d = new Float32Array(Uint8Array.from(atob(o.ch[0]), (c) => c.charCodeAt(0)).buffer), y = [0, 0, 0, 0]; let worst = 0, when = 0; const a = Math.exp((-2 * Math.PI * 11000) / 48000); let prev = [0, 0, 0, 0];
    for (let i = 0; i < d.length; i++) { let x = d[i]; for (let q = 0; q < 4; q++) { const n = a * (y[q] + x - prev[q]); prev[q] = x; y[q] = n; x = n; } if (Math.abs(x) > worst) { worst = Math.abs(x); when = i / 48000; } }
    return [`leftover voices after stop: ${left}`, `loudest instant above 11 kHz: ${(20 * Math.log10(worst + 1e-9)).toFixed(0)} dBFS at ${when.toFixed(2)}s`, `switches at ${at.map((x) => x.toFixed(2))}`];
  },
  /** the public API in a live context (muted by the browser flag) */
  async live() {
    const log: string[] = [], made: AudioContext[] = [], Real = window.AudioContext; window.AudioContext = class extends Real { constructor(o?: AudioContextOptions) { super(o); made.push(this); } };
    const a = createAudio(); a.menuMusic(true); a.setVolumes(vols);
    await a.unlock(); await lib.ready; log.push('unlocked');
    const w = fakeWorld(2, [], (b) => b.carve([4, 2, 2], [20, 9, 18])); a.startLevel(w);
    for (let i = 0; i < 20; i++) { a.update(1 / 60); a.onEvents([{ t: 'step', mat: 'tile' }]); await new Promise((r) => setTimeout(r, 16)); }
    let t = performance.now(); await a.say('__missing', (s) => log.push(`missing: estimate ${s}`)); log.push(`missing resolved after ${((performance.now() - t) / 1000).toFixed(2)}s`);
    t = performance.now(); await a.say('__beep', (s) => log.push(`beep: ${s.toFixed(2)}s`)); log.push(`beep resolved after ${((performance.now() - t) / 1000).toFixed(2)}s`);
    const cut = a.say('__beep'), q = a.say('__beep'); t = performance.now(); setTimeout(() => a.stopVoice(), 300); await Promise.all([cut, q]); log.push(`stopVoice resolved both after ${((performance.now() - t) / 1000).toFixed(2)}s`);
    for (const s of ['hover', 'click', 'back', 'hint', 'results', 'intro'] as const) a.ui(s);
    a.stopLevel(); a.menuMusic(true); a.menuMusic(false); a.endingMusic(true); a.startLevel(w); a.stopLevel();
    const hide = async (h: boolean) => { Object.defineProperty(document, 'hidden', { value: h, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); await new Promise((r) => setTimeout(r, 300)); return made[0].state; };
    log.push(`hidden: ${await hide(true)}, shown: ${await hide(false)}, contexts made: ${made.length}`);
    return log;
  },
};
const DIR = (k: number) => V(...Object.values(DIR_VEC)[(k / 12) % 6]);
(window as unknown as { audio: typeof api }).audio = api;
