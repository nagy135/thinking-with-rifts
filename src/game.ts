// Glue: owns the loop, input, level flow, voice cues and saved progress.
import { god } from './god';
import { Quaternion, Vector3 } from 'three';
import { createAudio } from './audio';
import { COOP } from './level/coop';
import { LEVELS } from './level/levels';
import { styled, type Style } from './level/style';
import type { LevelDef, Slot } from './level/types';
import { Session } from './net/session';
import { Together } from './net/together';
import type { LevelBest, Progress, Settings } from './render/contracts';
import { GameView } from './render/view';
import type { Arrival } from './render/view/arrival';
import type { RouteName } from './render/view/arrival.routes';
import { showSight } from './render/view/arrival.sights';
import { ENDING, LINES, pick } from './story';
import { fogUniforms } from './render/static/probe';
import { TICK, type PlayerInput, type SimEvent } from './sim/state';
import { Bot } from './sim/bot';
import { noInput, World } from './sim/world';
import { createUi } from './ui';
import { Pacer } from './render/view/pacer';
import { reduced } from './ui/dom';

const SAVE = 'twr.progress', flown = (way: string) => way === 'arrival' ? 'twr.arrival' : `twr.arrival.${way}`, params = new URLSearchParams(location.search);
const loadProgress = (): Progress => { try { const p = JSON.parse(localStorage.getItem(SAVE) ?? ''); if (p && typeof p.unlocked === 'number') return { unlocked: p.unlocked, best: p.best ?? {}, done: !!p.done }; } catch { /* first run */ } return { unlocked: 1, best: {} }; };

/** The title screen of the station: a cube of a room in which every side is a floor. The camera stands on one, and now and then the room turns round `sight` (yaw,
 *  pitch), which keeps its place on the right; the menu covers the left half. `eye` is turned round the room's `axis` (x, y), from the ground over the east wall to the ceiling and back: all of that way is free */
const VISTA = { level: 'l18', eye: [46, 12, 54] as [number, number, number], axis: [34, 34], yaw: 29, pitch: 6, sight: [-6, 11], first: 4.5, turn: 5, rest: 8 };
export class Game {
  readonly view: GameView; readonly audio = createAudio(); readonly ui: ReturnType<typeof createUi>;
  world: World | null = null; private progress = loadProgress(); private index = 0;
  private mode: 'menu' | 'loading' | 'play' | 'pause' | 'results' | 'finale' | 'ending' | 'arrival' = 'menu';
  private keys = new Set<string>(); private mouse = [false, false, false]; private look = [0, 0]; private pulse = { a: false, b: false, use: false, clear: false, jump: false, mark: false };
  private acc = 0; private last = 0; private token = 0;
  // voice director
  private queue: { line: string; pri: number }[] = []; private speaking = false; private quiet = 0; private stuckT = 0; private stuckN = 0; private riftsSeen = false; private flingT = 0; private gravT = 0; private plumbT = 0; private fizz = 0; private deaths = 0; private sysAt = 0; private greeted = 0;
  private choose: (() => void) | null = null; private swing = { on: false, t: 0, k: 0 };
  /** test hook: when set, replaces the player's input */
  driver: ((w: World) => PlayerInput) | null = null;
  frames = 0;

  constructor(readonly canvas: HTMLCanvasElement, uiRoot: HTMLElement) {
    this.view = new GameView(canvas);
    this.ui = createUi(uiRoot, {
      onPlay: (i) => this.enter(i), onArrival: () => void this.arrive(), onResume: () => this.resume(), onRestart: () => this.again(), onQuitToMenu: () => { if (this.pair) this.pair.toLobby(); else this.menu(); },
      onCoopOpen: () => this.room(), onCoopJoin: (code) => this.room(code), onCoopPlay: (id) => { if (!this.pair?.both) return; void this.audio.unlock(); this.lock(); this.pair.play(id); }, onCoopLeave: () => this.alone(), onCoopEnter: () => this.pair?.come(), onVoice: (what) => this.pair?.voice.toggle(what),
      onNext: () => { if (this.pair) this.pair.next(); else if (this.index < LEVELS.length) this.enter(this.index + 1); else void this.ending(); }, onSettings: (s) => this.settings(s), onDemo: () => void this.demo(),
    });
    uiRoot.addEventListener('twr:sound', (e) => { const n = (e as CustomEvent).detail; if (n !== 'results') { void this.audio.unlock(); this.audio.ui(n); } });
    this.settings(this.ui.settings); this.bind(); (window as any).__twr = this;
  }
  async start() {
    await World.init(); this.menu(); requestAnimationFrame((t) => this.frame(t));
    addEventListener('pointerdown', () => { if (this.mode === 'menu') this.greet(); }, { once: true });
    const l = params.get('level'); if (l) { const i = (LEVELS.find((x) => x.id === l) ?? LEVELS.find((x) => String(x.index) === l))?.index; if (i) { await this.play(i); return; } }
    // an invitation in the address, or a room this tab was in before it was loaded again
    const code = /^[a-z0-9]{6}$/i.exec(params.get('join')?.trim() ?? '')?.[0].toUpperCase(); if (code) this.room(code, false, true); else if (Session.kept()) this.room(undefined, true);
  }

  // ---------------------------------------------------------------- two players
  private pair: Together | null = null;
  /** in a chamber with somebody: it never stops, whatever this player's screen shows */
  private get duo() { return this.pair?.inChamber ? this.pair : null; }
  private room(code?: string, back = false, ask = false) {
    this.pair?.leave(); const p: { it?: Together } = {}, mine = () => !p.it || this.pair === p.it;
    this.pair = p.it = new Together(COOP, { load: (def, slot, again) => { if (mine()) void this.play(def.index, undefined, { def, slot, again }); }, lobby: () => { if (mine()) this.menu(); }, show: (s) => { if (s?.why === 'version' && this.renew()) return; if (mine() || !s) this.ui.coop(s); if (s?.code && s.phase !== 'invited') this.unlink(); } }, code, back, ask);
    this.pair.onBeat = () => this.unseen(); { const s = this.ui.settings; this.pair.voice.volume(s.master * s.mate); }
  }
  /** the invitation has been used: loading the page again must bring back this place, not take a new one */
  private unlink() { if (!location.search.includes('join=')) return; const u = new URL(location.href); u.searchParams.delete('join'); history.replaceState(null, '', u); }
  /** the game was updated while this page was open: load it again, once, and come back to the same place */
  private renew() { try { if (Date.now() - Number(sessionStorage.getItem('twr.renewed') ?? 0) < 60000) return false; sessionStorage.setItem('twr.renewed', String(Date.now())); } catch { return false; } location.reload(); return true; }
  private alone() { const p = this.pair; this.pair = null; p?.leave(); this.unlink(); if (this.mode !== 'menu') this.menu(); }
  private again() { if (this.duo) this.duo.again(); else void this.play(this.index); }
  /** two players: one press of the restart key must not take the chamber from both, so it is held for a moment */
  private held = 0;
  private hold(dt: number, may: boolean) {
    const key = this.ui.settings.keys.restart, on = may && this.keys.has(key); if (!on && !this.held) return; this.held = on ? this.held + dt : 0; this.ui.restartHold(Math.min(1, this.held / 0.7)); if (this.held >= 0.7) { this.held = 0; this.keys.delete(key); this.again(); }
  }
  /** no pictures are asked for: the tab is hidden. The other player goes on, so this one's world does too */
  private unseen() { const t = performance.now(); if (!this.duo || !['play', 'pause', 'results'].includes(this.mode) || !document.hidden && t - this.last < 200) return; const dt = Math.min(0.1, (t - this.last) / 1000); this.last = t; this.advance(dt, false); }
  /** the level in the chosen style; ?style= overrides the setting */
  private dress(def: LevelDef) { return styled(def, (params.get('style') ?? this.ui.settings.style) as Style); }
  private style: Style | null = null;
  /** seconds for which the picture behind the pause menu is still drawn: after pausing, a new setting, a new window size */
  private awake = 0;
  private settings(s: Settings) {
    this.awake = 1;
    if (this.style && this.style !== s.style && this.mode === 'menu') { this.token++; this.view.unload(); this.world?.dispose(); this.world = null; void this.vista(); } this.style = s.style;
    this.view.setQuality(s.quality); this.view.setFov(s.fov); this.view.setMotion(s.motion); this.view.setComfort(s.comfort); this.audio.setVolumes({ master: s.master, music: s.music, sfx: s.sfx, voice: s.voice }); this.pair?.voice.volume(s.master * s.mate); }

  // ---------------------------------------------------------------- flow
  private menu() {
    this.inside(); this.token++; this.mode = 'menu'; this.hush(); this.audio.stopLevel(); this.view.unload(); this.world?.dispose(); this.world = null; document.exitPointerLock?.();
    this.ui.setBackdrop(false); this.ui.showMenu(LEVELS, this.progress); this.audio.menuMusic(true); void this.vista(); this.choose = null; this.still();
    if (this.greeted++) this.greet();
  }
  /** one line on the title screen; at first launch it waits for the click that lets the browser play sound */
  private greet() { const token = this.token, first = !this.progress.done && !Object.keys(this.progress.best).length && this.greeted === 1; setTimeout(() => { if (token === this.token && this.mode === 'menu' && !this.pair) this.welcomed ||= first, this.say(first ? 'menu_first' : pick(this.progress.done ? 'menu_after' : 'menu')); }, first ? 700 : 1500); }
  /** a real chamber behind the title, seen with a slow sway: the next one to play from its first standpoint; in the station always the hall with the great windows */
  private async vista() {
    const hall = this.dress(LEVELS[0]).theme.look === 'meridian' ? LEVELS.find((l) => l.id === VISTA.level) : undefined;
    const def = hall ?? LEVELS.find((l) => l.index === Math.min(this.progress.unlocked, LEVELS.length)) ?? LEVELS[0]; if (!def) return; const token = this.token;
    await new Promise((r) => setTimeout(r, 250)); if (token !== this.token) return; const w = new World(this.dress(def));
    try { await this.view.load(w); } catch { w.dispose(); return; } if (token !== this.token) { w.dispose(); return; }
    this.world = w; const t0 = performance.now(), base = hall ? VISTA.yaw * Math.PI / 180 : def.spawn.yaw * Math.PI / 180 + 0.3, pitch = hall ? VISTA.pitch * Math.PI / 180 : 0.03, eye = hall ? new Vector3(...VISTA.eye) : w.player.eye.clone(), Y = new Vector3(0, 1, 0), X = new Vector3(1, 0, 0), a = new Quaternion(), b = new Quaternion();
    w.camera = (p, q) => { const t = (performance.now() - t0) / 1000; p.copy(eye); p.y += 0.12 * Math.sin(t * 0.23); q.copy(a.setFromAxisAngle(Y, base + 0.1 * Math.sin(t * 0.11))).multiply(b.setFromAxisAngle(X, pitch + 0.025 * Math.sin(t * 0.17))); };
    if (hall) {
      const [ax, ay] = VISTA.axis, [sy, sp] = VISTA.sight.map((x) => x * Math.PI / 180), back = new Vector3(Math.sin(sy) * Math.cos(sp), -Math.sin(sp), Math.cos(sy) * Math.cos(sp)), Z = new Vector3(0, 0, 1), c = new Quaternion(), calm = reduced() || this.ui.settings.motion === 0, sway = w.camera;
      w.camera = (p, q) => {
        sway.call(w, p, q); if (calm) { p.copy(eye); q.copy(a.setFromAxisAngle(Y, base)).multiply(b.setFromAxisAngle(X, pitch)); return; }
        const t = (performance.now() - t0) / 1000 - VISTA.first, n = Math.floor(t / (VISTA.turn + VISTA.rest)), x = Math.min(1, (t - n * (VISTA.turn + VISTA.rest)) / VISTA.turn), side = (i: number) => [0, 1, 2, 1][i % 4], angle = t < 0 ? 0 : (side(n) + (side(n + 1) - side(n)) * x * x * x * (x * (6 * x - 15) + 10)) * Math.PI / 2;
        p.x -= ax; p.y -= ay; p.applyAxisAngle(Z, angle); p.x += ax; p.y += ay; q.premultiply(c.setFromAxisAngle(back, angle));
      };
    }
    this.view.hideTool = true; this.ui.setBackdrop(true);
  }
  // ---- the station from outside: the opening flight for somebody who has never finished a chamber, or from the Chambers page; a passage before each further act; both once
  private flight: Arrival | null = null; private land: (() => void) | null = null; private takeOff: (() => void) | null = null; private welcomed = false;
  private enter(i: number) { const way = this.passage(i); if (way) void this.arrive(i, way); else void this.play(i); }
  private passage(i: number): RouteName | null {
    const def = LEVELS.find((l) => l.index === i), act = def?.theme.act; if (!def || (i > 1 && LEVELS.find((l) => l.index === i - 1)?.theme.act === act)) return null; const way = i === 1 ? 'arrival' : `act${act}` as RouteName;
    if (god && i > this.progress.unlocked) return null; // a look round must not use up what is shown once
    if (this.ui.settings.style !== 'station' || params.has('style') || params.has('level') || (params.has('nolock') && !params.has('arrival')) || this.progress.done || (i === 1 ? Object.keys(this.progress.best).length : this.progress.best[def.id])) return null;
    try { return localStorage.getItem(flown(way)) ? null : way; } catch { return null; }
  }
  /** flies to the station while chamber `index` loads behind the picture; without one it returns to the menu */
  private async arrive(index?: number, way: RouteName = 'arrival') {
    const act = way === 'arrival' ? undefined : LEVELS.find((l) => l.index === index)?.theme.act; if (act) { this.audio.stopLevel(); this.audio.menuMusic(true); }
    const token = ++this.token; this.mode = 'arrival'; this.hush(); void this.audio.unlock(); this.audio.flight({ name: way, t: -1, length: 0, light: 0 }); if (index) this.lock(); this.ui.arrival('dark'); try { localStorage.setItem(flown(way), '1'); } catch { /* private mode */ }
    let landed: Promise<void>;
    try {
      const { Arrival } = await import('./render/view/arrival'), f = this.flight = new Arrival(this.view, reduced() || this.ui.settings.motion === 0, way);
      landed = new Promise<void>((r) => { this.land = r; }).then(() => { this.land = null; this.flight = null; this.view.post.fadeColor.copy(f.ends); f.dispose(); this.hush(); this.ui.arrival('land'); setTimeout(() => this.view.post.fadeColor.set(0, 0, 0), 1500); });
      await Promise.race([f.prepare(), landed]); this.takeOff = () => { this.takeOff = null; if (this.flight !== f) return; f.go(); this.ui.arrival('fly', act); }; if (!index) { this.welcomed = true; this.takeOff(); } else setTimeout(() => this.takeOff?.(), 2200); // the chamber is usually ready by then; a slow machine goes on loading behind the picture
    } catch (e) { console.error(e); this.flight?.dispose(); this.flight = null; landed = Promise.resolve(); }
    if (index) { await this.play(index, landed); return; }
    await landed; if (token !== this.token) return; if (!this.world) { this.menu(); return; } this.mode = 'menu'; this.ui.showMenu(LEVELS, this.progress); this.ui.setBackdrop(true);
  }
  /** behind the credits: out of the last chamber, to the station without its weight */
  private outside: Arrival | null = null; private inside() { this.outside?.dispose(); this.outside = null; this.ui.arrival('clear'); }
  private async depart() {
    const token = this.token, live = () => token === this.token && this.mode === 'ending', wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000)); if (this.ui.settings.style !== 'station' || params.get('style') === 'acts') return;
    try {
      const { Arrival } = await import('./render/view/arrival'); await wait(1.2); if (!live()) return; this.ui.arrival('veil'); await wait(1.6); if (!live()) return;
      const f = this.outside = new Arrival(this.view, reduced() || this.ui.settings.motion === 0, 'ending'); f.aside(); this.view.unload(); await f.prepare(); if (this.outside !== f) return; f.go(); await wait(0.1); if (this.outside === f) this.ui.arrival('clear');
    } catch (e) { console.error(e); if (live()) this.inside(); }
  }
  async play(index: number, flight?: Promise<void>, pair?: { def: LevelDef; slot: Slot; again: boolean }) {
    this.inside();
    const def = pair?.def ?? LEVELS.find((l) => l.index === index); if (!def) return; const token = ++this.token; this.index = index; this.demoing = false; this.driver = null; void this.audio.unlock();
    const quiet = () => { this.mode = 'loading'; this.hush(); this.audio.menuMusic(false); this.audio.stopLevel(); }; let far: [number, string] = [0, 'opening the chamber'], ready = false;
    if (flight) flight = flight.then(() => { if (token !== this.token) return; quiet(); if (!ready) this.ui.showLoading(def, ...far); }); else { quiet(); this.lock(); this.ui.showLoading(def, ...far); await new Promise((r) => setTimeout(r, 30)); if (token !== this.token) return; }
    this.view.unload(); this.world?.dispose(); const w = this.world = pair ? new World(styled(def, 'station'), pair.slot) : new World(this.dress(def)); w.alpha = 1;
    await this.view.load(w, (f, what) => { far = [f, what]; if (token === this.token && !this.flight) this.ui.showLoading(def, f, what); }); ready = true; this.takeOff?.(); await flight; if (token !== this.token) return; if (pair && !this.pair?.loaded(w)) return;
    this.pacer.late = 0; // the hitches of loading are no load
    if (this.pacer.interval < 1 / 100) this.view.scaler.scale = Math.min(this.view.scaler.scale, 0.85); // a fast screen: start with room to spare, the scaler adds pixels once it has seen that they fit
    w.drain(); this.view.hideTool = false; this.mode = 'play'; this.acc = 0; this.stuckT = 0; this.stuckN = 0; this.quiet = 0; this.flingT = -60; this.gravT = -45; this.plumbT = -60; this.lost = this.restored = this.taught = false; this.riding = 0; this.signed = null; this.fizz = 0; this.sysAt = 70 + Math.random() * 60; this.still(); this.pulse = { a: false, b: false, use: false, clear: false, jump: false, mark: false }; this.keys.clear(); this.look = [0, 0];
    this.ui.startLevel(w); if (pair?.again) this.ui.toast('Your partner started the chamber again.', true); this.audio.startLevel(w); this.say(`${def.id}_sys`, 3); this.say(`${def.id}_intro`, 3);
    if (!document.hasFocus() && !params.has('nolock')) this.pause();
  }

  private resume() { if (this.mode !== 'pause' && this.mode !== 'play') return; this.mode = 'play'; this.ui.pause(false); void this.audio.unlock(); this.lock(); }
  private pause() { if (this.mode !== 'play') return; this.mode = 'pause'; this.awake = 1; this.ui.pause(true); document.exitPointerLock?.(); }
  /** the moment a chamber is done it counts, even for someone who leaves during the ride. A demonstration only opens the next one */
  private signOff(w: World) {
    const r = (x: number) => Math.round(x * 10) / 10; if (this.duo) { const s = w.stats; this.signed = { old: this.duo.finished(w.def.id, { time: r(s.time), rifts: s.rifts, deaths: s.deaths, hints: (s.hints ?? []).reduce((a, b) => a + b, 0) }) }; return; } const def = w.def, old = this.progress.best[def.id] ?? null; this.signed = { old }; if (god && def.index > this.progress.unlocked) return; this.progress.unlocked = Math.max(this.progress.unlocked, Math.min(LEVELS.length, def.index + 1)); if (this.demoing) { this.save(); return; }
    const now: LevelBest = { time: r(w.stats.time), rifts: w.stats.rifts, hints: this.ui.hintsUsed, deaths: w.stats.deaths };
    this.progress.best[def.id] = old ? { time: Math.min(old.time, now.time), rifts: Math.min(old.rifts, now.rifts), hints: Math.min(old.hints, now.hints), deaths: Math.min(old.deaths, now.deaths) } : now; this.save();
  }
  private finish(w: World) {
    this.mode = 'results'; document.exitPointerLock?.(); const def = w.def, old = this.signed?.old ?? null, now = w.stats; this.queue.length = 0; this.say(`${def.id}_outro`, 3); this.audio.ui('results');
    if (now.rifts <= def.par.rifts && now.time <= def.par.time) { if (Math.random() < 0.6) this.say(pick('good'), 2); } else if (now.time > def.par.time * 2 && Math.random() < 0.5) this.say(pick('slow'), 2);
    this.ui.results(w, old, this.duo ? this.duo.hasNext : def.index < LEVELS.length); this.view.hideTool = true; showSight(w, this.view, reduced() || this.ui.settings.motion === 0);
  }
  private save() { try { localStorage.setItem(SAVE, JSON.stringify(this.progress)); } catch { /* private mode */ } }
  /** the last scene, in the last chamber: PLUMB lets go of Down, and asks the player to pick a new one */
  async ending() {
    const last = LEVELS[LEVELS.length - 1], token = ++this.token, live = () => token === this.token, wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000)), line = async (n: number, gap = 0.6) => { if (live()) await this.speak(ENDING[n - 1]); if (live()) await wait(gap); };
    this.hush(); this.audio.stopLevel(); this.lock();
    if (this.world?.def.id !== last.id) { this.mode = 'loading'; this.view.unload(); this.world?.dispose(); const w = this.world = new World(this.dress(last)); await this.view.load(w, (f, what) => { if (live()) this.ui.showLoading(last, f, what); }); if (!live()) return; }
    const w = this.world!; w.camera = World.prototype.camera; this.view.post.exposure = w.def.theme.exposure ?? 1; w.closeRifts(); w.place(new Vector3(34, 4, 57), 0); w.drain(); this.audio.startLevel(w); this.view.hideTool = false; this.acc = 0; this.look = [0, 0]; this.pulse = { a: false, b: false, use: false, clear: false, jump: false, mark: false }; this.mode = 'finale'; this.asked = null; this.ui.finale(null);
    await wait(1.5); await line(1); await line(2, 0.9); await line(3, 1.2); if (!live()) return;
    this.audio.stopLevel(); w.letGo(); for (const e of w.entities.values()) if (e.def.type === 'plumb') { e.on = false; e.def = { ...e.def, when: 'gone' }; } await wait(1); await line(4, 2); await line(5, 2); await line(6); await line(7); await line(8, 1.2);
    if (!live()) return; this.swing.on = true; await wait(2.5); await line(9, 1); await line(10); await line(11, 2); await line(12, 0.2); if (!live()) return;
    this.prompt('Look at the side you want for a floor, and click.');
    await new Promise<void>((done) => { this.choose = () => { if (w.chooseDown()) { this.choose = null; done(); } }; }); if (!live()) return;
    this.prompt(null); this.audio.endingMusic(true); await wait(2.6); await line(13, 3.5); if (!live()) return;
    this.progress.done ||= !god || this.progress.unlocked >= LEVELS.length; this.save(); document.exitPointerLock?.(); this.mode = 'ending'; this.view.hideTool = true; this.ui.ending(this.progress); void this.depart(); await wait(6); await line(14);
  }
  private asked: string | null = null;
  /** what the last scene asks for; without the mouse it asks for the mouse first */
  private prompt(text: string | null) { this.asked = text; this.ui.finale(document.pointerLockElement || params.has('nolock') ? text : 'Click to go on. Esc leaves for the menu.'); }
  /** the weight hangs from the ceiling of the last chamber: everything between x, z 22.4..45.7 above y 12 belongs to it */
  private sway(dt: number) {
    const s = this.swing; if (!s.on) return; s.t += dt; s.k += (1 - s.k) * (1 - Math.exp(-dt / 2.6)); const u = fogUniforms.uSwing.value;
    u.set(0.045 * s.k * Math.sin(s.t * 0.62 + 1.1), 0.13 * s.k * Math.sin(s.t * 0.62), 1); fogUniforms.uSwingMin.value.set(22.4, 11.9, 22.4); fogUniforms.uSwingMax.value.set(45.7, 63.98, 45.7); fogUniforms.uSwingPivot.value.set(34, 64, 34);
    if (this.mode === 'finale' && !this.asked && this.world!.adrift === 1 && this.idle > 0.8) this.world!.lookTowards(new Vector3(34, 17, 34), (1 - Math.exp(-dt * 0.9)) * Math.min(1, s.t / 2)); // to its tip, as long as nobody looks around
  }
  private still() { this.settle = 0; this.swing = { on: false, t: 0, k: 0 }; fogUniforms.uSwing.value.set(0, 0, 0); }
  /** the game plays the real solution; any key or button hands the controls over in exactly that state */
  private async demo() {
    await this.play(this.index); if (this.mode !== 'play') return; const w = this.world!; this.demoing = true; this.autoplay(); this.ui.demo(true); this.hush(); this.say(pick('demo'), 2);
    // the bot turns like a machine; let the eye follow softly
    const q = new Quaternion(), cam = World.prototype.camera; let first = true, lastT = 0; const pos = new Vector3();
    w.camera = (p, o) => { cam.call(w, p, o); const t = w.time + w.alpha * TICK, dt = Math.max(0, t - lastT); lastT = t; if (first || !this.demoing || p.distanceTo(pos) > 1.2) { q.copy(o); first = false; } else { q.slerp(o, 1 - Math.exp(-dt * 9)); o.copy(q); } pos.copy(p); };
  }
  private demoDone() { if (this.index >= LEVELS.length) { this.demoing = false; this.driver = null; void this.ending(); return; } void this.play(this.index).then(() => this.ui.toast('That was one way. Your turn.')); }
  private demoing = false;
  private takeOver() { if (!this.demoing || this.world?.complete) return; this.demoing = false; this.driver = null; this.look = [0, 0]; this.ui.demo(false); this.ui.toast('You have the Bodkin.'); this.lock(); }

  // ---------------------------------------------------------------- voice
  private hush() { this.queue.length = 0; this.audio.stopVoice(); this.ui.clearSubtitle(); }
  private say(line: string, pri = 1) { if (!line || !(line in LINES)) return; if (pri < 2 && (this.speaking || this.queue.length)) return; this.queue.push({ line, pri }); void this.pump(); }
  private async speak(line: string) { const l = LINES[line]; if (!l) return; await this.audio.say(line, (s) => this.ui.subtitle(l, s)); }
  private async pump() { if (this.speaking) return; this.speaking = true; const token = this.token; while (this.queue.length && token === this.token) { await this.speak(this.queue.shift()!.line); this.quiet = 0; await new Promise((r) => setTimeout(r, 350)); } this.speaking = false; if (this.queue.length) void this.pump(); }
  private views = new Set<string>(); private gaze = 0;
  /** seconds in the lift of a finished chamber: its doors close before the results come */
  private riding = 0; private signed: { old: LevelBest | null } | null = null; private taught = false; private lost = false; private restored = false; private idle = 0; private settle = 0;
  private direct(dt: number, ev: SimEvent[]) {
    const w = this.world!, id = w.def.id; this.quiet += dt; this.stuckT += dt; this.idle += dt; if (this.keys.size || this.driver || this.look[0] || this.look[1]) this.idle = 0;
    for (const e of ev) {
      if (e.t === 'say') { if (!(e.line === 'l03_mid' && this.lost)) this.say(e.line, 2); } // the second cube has not been up there for eleven years
      else if (e.t === 'death') { if (this.deaths++ % 3 === 0) this.say(pick('death'), 2); }
      else if (e.t === 'shoot') { this.fizz = e.ok ? 0 : this.fizz + (e.why === 'wall' ? 1 : 0); if (this.fizz === 3 && this.quiet > 8) { this.fizz = -4; this.say(pick('fizzle')); } }
      else if (e.t === 'topple') this.say(pick('topple'));
      else if (e.t === 'riftPass' && e.who === 'player') { if (!this.riftsSeen && w.def.index === 1 && !this.duo) { this.riftsSeen = true; this.say('rift_first', 2); } if (e.speed > 17 && this.quiet > 12 && w.time - this.flingT > 60) { this.flingT = w.time; this.say(pick('fling')); } }
      else if (e.t === 'gravity') { if (e.by === 'field') { if (e.down.y > -0.9) { /* a field that lays you on a wall: nothing here is restored */ } else if (!this.restored) { this.restored = true; this.say('plumb_03', 2); } else if (this.quiet > 15 && w.time - this.plumbT > 60) { this.plumbT = w.time; this.say(pick('plumb')); } } else if (w.def.theme.act === 4 && this.quiet > 15 && w.time - this.gravT > 45) { this.gravT = w.time; this.say(pick('gravity')); } }
      else if (e.t === 'dissolve') { const own = `${id}_lost`; if (own in LINES && !this.lost) this.say(own, 2); else if (this.quiet > 15 && Math.random() < 0.5) this.say(pick('cube_lost')); this.lost = true; }
      else if (e.t === 'signal' && e.on && ['button', 'receiver', 'pedestal', 'latch', 'door'].includes(e.type)) this.stuckT = Math.min(this.stuckT, 20);
    }
    // the one lesson that cannot wait for the right place on the floor
    if (w.def.index === 1 && !this.duo && !this.taught && !this.driver) { if (w.stats.rifts > 1) this.taught = true; else if (w.time > 5.5 && (w.stats.rifts === 0 || w.time > 12)) { this.taught = true; this.ui.toast('Left mouse: mint rift. Right mouse: coral rift. Bright walls only.'); } }
    if (this.stuckT > 100 && this.quiet > 30 && this.stuckN < 2) { this.stuckN++; this.stuckT = 0; /* chamber 12 says its first one itself, after an overshoot */ if (id === 'l20' && this.stuckN === 1) this.stuckN = 2; this.say(`${id}_stuck${this.stuckN}`); }
    if (w.time > this.sysAt && this.quiet > 20) { this.sysAt = Infinity; this.say(pick('sys')); }
    // a few calm seconds at a window
    const out = w.def.theme.outside; if (out && !this.views.has(out) && this.quiet > 6 && w.time > 12) { this.gaze = w.player.vel.length() < 3 && w.looksOut() ? this.gaze + dt : 0; if (this.gaze > 2.2) { this.views.add(out); this.gaze = 0; this.say(`view_${out}`); } }
    if (this.idle > 60 && this.quiet > 45) this.say(pick('idle'));
  }

  // ---------------------------------------------------------------- input
  private lock() { if (params.has('nolock')) return; try { const p = this.canvas.requestPointerLock({ unadjustedMovement: true } as any) as any; p?.catch?.(() => { try { (this.canvas.requestPointerLock() as any)?.catch?.(() => {}); } catch { /* needs a gesture */ } }); } catch { /* needs a gesture */ } }
  private bind() {
    const typing = (e: Event) => e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
    addEventListener('keydown', (e) => {
      if (this.flight) { if (!e.repeat) this.flight.skip(); return; }
      if (typing(e)) return; const k = this.ui.settings.keys;
      if (this.mode === 'play') { if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyS', 'KeyD', 'KeyF'].includes(e.code) && !e.metaKey) e.preventDefault(); }
      if (this.mode === 'finale' && e.code === 'Escape') { this.menu(); return; }
      if (e.repeat) return; if (this.demoing && this.mode === 'play' && e.code !== 'Escape' && !e.metaKey) { this.takeOver(); return; } this.keys.add(e.code);
      if (this.mode === 'play') {
        if (e.code === k.use) this.pulse.use = true; else if (e.code === k.clear) this.pulse.clear = true; else if (e.code === k.jump) this.pulse.jump = true; else if (e.code === k.hint) { this.ui.hint(); if (!this.demoing && this.quiet > 6) this.say(pick('hint')); } else if (e.code === k.mark && this.duo) this.pulse.mark = true; else if ((e.code === k.mic || e.code === k.ears) && this.duo) this.ui.voice(e.code === k.mic ? 'mic' : 'ears'); else if (e.code === k.restart) { if (!this.duo) this.again(); else if (this.duo.both) this.ui.restartHold(0.01); } else if (e.code === 'Escape' || e.code === 'KeyP') this.pause();
      }
    });
    addEventListener('keyup', (e) => { if (e.code.startsWith('Meta')) this.keys.clear(); else this.keys.delete(e.code); }); // macOS sends no keyup for keys let go while Cmd is down
    addEventListener('blur', () => { this.keys.clear(); this.mouse.fill(false); if (this.mode === 'play' && !params.has('nolock')) this.pause(); });
    this.canvas.addEventListener('mousedown', (e) => { if (this.mode === 'finale') { if (!document.pointerLockElement && !params.has('nolock')) this.lock(); else this.choose?.(); return; } if (this.mode !== 'play') return; if (this.demoing) { this.takeOver(); return; } if (!document.pointerLockElement && !params.has('nolock')) { this.lock(); return; } this.mouse[e.button] = true; if (e.button === 0) this.pulse.a = true; else if (e.button === 2) this.pulse.b = true; else if (e.button === 1) { e.preventDefault(); this.pulse.mark = true; } });
    addEventListener('pointerdown', () => this.flight?.skip());
    addEventListener('mouseup', (e) => { this.mouse[e.button] = false; }); addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => { if ((this.mode !== 'play' && this.mode !== 'finale') || !(document.pointerLockElement || params.has('nolock'))) return; if (Math.abs(e.movementX) > 600 || Math.abs(e.movementY) > 600) return; this.look[0] += e.movementX; this.look[1] += e.movementY; });
    document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) this.flight?.skip(); if (params.has('nolock')) return; if (this.mode === 'finale') this.prompt(this.asked); else if (!document.pointerLockElement && this.mode === 'play') this.pause(); });
    addEventListener('resize', () => { this.awake = 1; this.view.resize(); }); const ratio = () => matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { this.awake = 1; this.view.resize(); this.pacer.reset(); ratio(); }, { once: true }); ratio();
  }
  /** the mouse turns the view in every picture, not only in those with a tick of the simulation: at 120 Hz and more the turn would come in jerks */
  private turn(w: World) { if (this.driver || w.complete && this.mode === 'play' || !(this.look[0] || this.look[1])) return; const s = this.ui.settings, q = 0.0022 * s.sensitivity; w.look(-this.look[0] * q, -this.look[1] * q * (s.invertY ? -1 : 1)); this.look = [0, 0]; }
  private input(first: boolean): PlayerInput {
    const i = noInput(), k = this.ui.settings.keys, d = (c: string) => this.keys.has(c) ? 1 : 0; i.forward = Math.max(d(k.forward), d('ArrowUp')) - Math.max(d(k.back), d('ArrowDown')); i.right = Math.max(d(k.right), d('ArrowRight')) - Math.max(d(k.left), d('ArrowLeft')); i.jump = this.keys.has(k.jump) || (first && this.pulse.jump);
    i.sprint = this.keys.has(k.sprint) || k.sprint === 'ShiftLeft' && this.keys.has('ShiftRight') && !Object.values(k).includes('ShiftRight');
    if (first) { i.fireA = this.pulse.a; i.fireB = this.pulse.b; i.use = this.pulse.use; i.closeRifts = this.pulse.clear; i.mark = this.pulse.mark; this.pulse = { a: false, b: false, use: false, clear: false, jump: false, mark: false }; }
    return i;
  }

  // ---------------------------------------------------------------- loop
  private pacer = new Pacer(); private shown = 0;
  private frame(t: number) {
    requestAnimationFrame((q) => this.frame(q)); const s = this.view.scaler, P = this.pacer, raw = (t - this.shown) / 1000; this.shown = t;
    const draw = P.tick(raw, this.mode === 'play', s.gpuMs, s.scale <= s.min + 0.01); s.budget = P.budget; s.late = P.late; if (!draw) return;
    if (['menu', 'pause', 'results', 'loading'].includes(this.mode) && t - this.last < 1000 / 72) return; // nothing to aim at: 60 pictures are plenty, whatever the screen can do
    const dt = Math.min(0.1, Math.max(0, (t - this.last) / 1000)); this.last = t; this.advance(dt);
  }
  /** one rendered frame of `dt` seconds (also called by the test hook) */
  advance(dt: number, seen = true) {
    const w = this.world, duo = this.duo; this.frames++;
    if (this.flight) { this.flight.render(dt); this.audio.flight(this.flight); if (this.flight.name === 'arrival' && this.flight.t > 9.4 && !this.welcomed) { this.welcomed = true; this.say('menu_first', 3); } if (this.flight.done) this.land?.(); this.ui.update(dt); return; }
    if (this.outside) { this.outside.render(dt); this.audio.flight(this.outside); this.audio.update(dt); this.ui.update(dt); return; }
    if (w && (this.mode === 'play' || duo && this.mode === 'pause')) {
      const here = this.mode === 'play'; if (here) this.turn(w); this.acc = duo && !duo.running ? 0 : Math.min(this.acc + dt, 0.1); let first = true;
      while (this.acc >= TICK) { this.acc -= TICK; w.step(w.complete ? noInput() : this.driver ? this.driver(w) : here ? this.input(first) : noInput()); first = false; }
      w.alpha = this.acc / TICK; if (w.coop) w.coop.away = !here || document.hidden; duo?.send(); const ev = w.drain();
      if (ev.length) { this.view.onEvents(ev); this.audio.onEvents(ev); this.ui.onEvents(ev); }
      this.direct(dt, ev); this.onFrame?.(dt, w); if (seen) this.view.render(dt); if (duo) this.ui.mateSpot(this.view.mateSpot, this.view.markSpot); this.audio.update(dt); if (w.complete) { if (!this.signed) this.signOff(w); this.riding += dt; w.faceDoor(1 - Math.exp(-dt * 5)); if (this.riding > 1) { if (this.demoing) this.demoDone(); else this.finish(w); } }
    } else if (w && (this.mode === 'finale' || this.mode === 'ending')) {
      this.idle = this.look[0] || this.look[1] ? 0 : this.idle + dt; if (this.mode === 'finale') this.turn(w); this.acc = Math.min(this.acc + dt, 0.1); let first = true; while (this.acc >= TICK) { this.acc -= TICK; const i = this.mode === 'ending' ? noInput() : this.input(first); i.fireA = i.fireB = i.use = i.closeRifts = false; w.step(i); first = false; }
      w.alpha = this.acc / TICK; const ev = w.drain().filter((e) => e.t !== 'say' && e.t !== 'complete'); if (ev.length) { this.view.onEvents(ev); this.audio.onEvents(ev); }
      // after the fall the head turns back to the weight, unless the player is looking around
      if (w.adrift === 2) { this.settle = Math.min(1, this.settle + dt * 0.5); if (this.mode === 'ending' || this.idle > 0.8 || this.settle < 1) w.lookTowards(new Vector3(34, 32, 34), (1 - Math.exp(-dt * 2.2)) * this.settle, this.mode === 'ending' ? 0.5 : 0); }
      this.sway(dt); this.view.render(dt); this.audio.update(dt);
    } else if (w && this.mode === 'pause') { w.alpha = 1; if (this.awake > 0) { this.awake -= dt; this.view.render(dt); } } // the picture stands still: drawing it again and again only heats the machine
    else if (w && this.mode === 'results') { w.alpha = 1; duo?.send(); w.faceDoor(1 - Math.exp(-dt * 2.4)); if (seen) this.view.render(dt); }
    else if (w && this.mode === 'menu') { this.acc = Math.min(this.acc + dt, 0.05); while (this.acc >= TICK) { this.acc -= TICK; w.step(noInput()); } w.alpha = this.acc / TICK; w.drain(); this.view.render(dt); }
    if (duo) this.hold(dt, duo.both && this.mode === 'play' && !w?.complete); this.ui.update(dt);
  }
  onFrame: ((dt: number, w: World) => void) | null = null;
  /** test hook: let the level's scripted solution drive the player in the real game */
  autoplay() { const w = this.world!; const b = new Bot(w), it = (w.coop ? w.def.coop!.solutions[w.slot] : w.def.solution)(b); let err = ''; this.driver = () => { b.input.dyaw = b.input.dpitch = 0; if (!err) try { it.next(); } catch (e) { err = (e as Error).message; console.error('autoplay:', err); } return b.input; }; return b; }
  /** test hook: the chambers for two */
  coop() { return COOP; }
  /** debugging: where the player looks */
  dbg() { const w = this.world; if (!w) return this.mode; const f = new Vector3(0, 0, -1).applyQuaternion(w.player.view); return { mode: this.mode, pos: w.player.pos.toArray(), look: f.toArray(), t: w.time }; }
}
