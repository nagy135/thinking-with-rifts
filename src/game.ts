// Glue: owns the loop, input, level flow, voice cues and saved progress.
import { Quaternion, Vector3 } from 'three';
import { createAudio } from './audio';
import { LEVELS } from './level/levels';
import type { LevelBest, Progress, Settings } from './render/contracts';
import { GameView } from './render/view';
import { ENDING, LINES, pick } from './story';
import { TICK, type PlayerInput, type SimEvent } from './sim/state';
import { Bot } from './sim/bot';
import { noInput, World } from './sim/world';
import { createUi } from './ui';

const SAVE = 'twr.progress', params = new URLSearchParams(location.search);
const loadProgress = (): Progress => { try { const p = JSON.parse(localStorage.getItem(SAVE) ?? ''); if (p && typeof p.unlocked === 'number') return { unlocked: p.unlocked, best: p.best ?? {} }; } catch { /* first run */ } return { unlocked: 1, best: {} }; };

export class Game {
  readonly view: GameView; readonly audio = createAudio(); readonly ui: ReturnType<typeof createUi>;
  world: World | null = null; private progress = loadProgress(); private index = 0;
  private mode: 'menu' | 'loading' | 'play' | 'pause' | 'results' | 'ending' = 'menu';
  private keys = new Set<string>(); private mouse = [false, false, false]; private look = [0, 0]; private pulse = { a: false, b: false, use: false, clear: false, jump: false };
  private acc = 0; private last = 0; private token = 0;
  // voice director
  private queue: { line: string; pri: number }[] = []; private speaking = false; private quiet = 0; private stuckT = 0; private stuckN = 0; private riftsSeen = false; private flingT = 0; private solvedMark = 0;
  /** test hook: when set, replaces the player's input */
  driver: ((w: World) => PlayerInput) | null = null;
  frames = 0;

  constructor(readonly canvas: HTMLCanvasElement, uiRoot: HTMLElement) {
    this.view = new GameView(canvas);
    this.ui = createUi(uiRoot, {
      onPlay: (i) => void this.play(i), onResume: () => this.resume(), onRestart: () => void this.play(this.index), onQuitToMenu: () => this.menu(),
      onNext: () => { if (this.index < LEVELS.length) void this.play(this.index + 1); else void this.ending(); }, onSettings: (s) => this.settings(s), onDemo: () => void this.demo(),
    });
    uiRoot.addEventListener('twr:sound', (e) => { const n = (e as CustomEvent).detail; if (n !== 'results') { void this.audio.unlock(); this.audio.ui(n); } });
    this.settings(this.ui.settings); this.bind(); (window as any).__twr = this;
  }
  async start() {
    await World.init(); this.menu(); requestAnimationFrame((t) => this.frame(t));
    const l = params.get('level'); if (l) { const i = (LEVELS.find((x) => x.id === l) ?? LEVELS.find((x) => String(x.index) === l))?.index; if (i) await this.play(i); }
  }
  private settings(s: Settings) { this.view.setQuality(s.quality); this.view.setFov(s.fov); this.view.setMotion(s.motion); this.audio.setVolumes({ master: s.master, music: s.music, sfx: s.sfx, voice: s.voice }); }

  // ---------------------------------------------------------------- flow
  private menu() {
    this.token++; this.mode = 'menu'; this.hush(); this.audio.stopLevel(); this.view.unload(); this.world?.dispose(); this.world = null; document.exitPointerLock?.();
    this.ui.setBackdrop(false); this.ui.showMenu(LEVELS, this.progress); this.audio.menuMusic(true); void this.vista();
  }
  /** a real chamber behind the title: the next one to play, seen from its first standpoint with a slow sway */
  private async vista() {
    const def = LEVELS.find((l) => l.index === Math.min(this.progress.unlocked, LEVELS.length)) ?? LEVELS[0]; if (!def) return; const token = this.token;
    await new Promise((r) => setTimeout(r, 250)); if (token !== this.token) return; const w = new World(def);
    try { await this.view.load(w); } catch { w.dispose(); return; } if (token !== this.token) { w.dispose(); return; }
    this.world = w; const t0 = performance.now(), base = def.spawn.yaw * Math.PI / 180, eye = w.player.eye.clone(), Y = new Vector3(0, 1, 0), X = new Vector3(1, 0, 0), a = new Quaternion(), b = new Quaternion();
    w.camera = (p, q) => { const t = (performance.now() - t0) / 1000; p.copy(eye); p.y += 0.12 * Math.sin(t * 0.23); q.copy(a.setFromAxisAngle(Y, base + 0.3 + 0.1 * Math.sin(t * 0.11))).multiply(b.setFromAxisAngle(X, 0.03 + 0.025 * Math.sin(t * 0.17))); };
    this.view.hideTool = true; this.ui.setBackdrop(true);
  }
  async play(index: number) {
    const def = LEVELS.find((l) => l.index === index); if (!def) return; const token = ++this.token; this.index = index; this.demoing = false; this.driver = null; this.mode = 'loading'; this.hush(); void this.audio.unlock(); this.audio.menuMusic(false); this.audio.stopLevel(); this.lock();
    this.ui.showLoading(def, 0, 'opening the chamber'); await new Promise((r) => setTimeout(r, 30)); if (token !== this.token) return;
    this.view.unload(); this.world?.dispose(); const w = this.world = new World(def); w.alpha = 1;
    await this.view.load(w, (f, what) => { if (token === this.token) this.ui.showLoading(def, f, what); }); if (token !== this.token) return;
    w.drain(); this.view.hideTool = false; this.mode = 'play'; this.acc = 0; this.stuckT = 0; this.stuckN = 0; this.quiet = 0; this.flingT = 0; this.solvedMark = 0; this.pulse = { a: false, b: false, use: false, clear: false, jump: false }; this.keys.clear(); this.look = [0, 0];
    this.ui.startLevel(w); this.audio.startLevel(w); this.say(`${def.id}_sys`, 3); this.say(`${def.id}_intro`, 3);
  }
  private resume() { if (this.mode !== 'pause' && this.mode !== 'play') return; this.mode = 'play'; this.ui.pause(false); void this.audio.unlock(); this.lock(); }
  private pause() { if (this.mode !== 'play') return; this.mode = 'pause'; this.ui.pause(true); document.exitPointerLock?.(); }
  private finish(w: World) {
    this.mode = 'results'; document.exitPointerLock?.(); const def = w.def, old = this.progress.best[def.id] ?? null, r = (x: number) => Math.round(x * 10) / 10;
    const now: LevelBest = { time: r(w.stats.time), rifts: w.stats.rifts, hints: this.ui.hintsUsed, deaths: w.stats.deaths };
    this.progress.best[def.id] = old ? { time: Math.min(old.time, now.time), rifts: Math.min(old.rifts, now.rifts), hints: Math.min(old.hints, now.hints), deaths: Math.min(old.deaths, now.deaths) } : now;
    this.progress.unlocked = Math.max(this.progress.unlocked, Math.min(LEVELS.length, def.index + 1)); this.save(); this.queue.length = 0; this.say(`${def.id}_outro`, 3); this.audio.ui('results');
    this.ui.results(w, old, def.index < LEVELS.length);
  }
  private save() { try { localStorage.setItem(SAVE, JSON.stringify(this.progress)); } catch { /* private mode */ } }
  private async ending() { this.mode = 'ending'; const token = ++this.token; this.hush(); this.audio.stopLevel(); this.audio.endingMusic(true); this.ui.ending(this.progress); for (const l of ENDING) { if (token !== this.token) return; await this.speak(l); await new Promise((r) => setTimeout(r, 500)); } }
  /** the game plays the real solution; any key or button hands the controls over in exactly that state */
  private async demo() {
    await this.play(this.index); if (this.mode !== 'play') return; const w = this.world!; this.demoing = true; this.autoplay(); this.ui.demo(true);
    // the bot turns like a machine; let the eye follow softly
    const q = new Quaternion(), cam = World.prototype.camera; let first = true, lastT = 0; const pos = new Vector3();
    w.camera = (p, o) => { cam.call(w, p, o); const t = w.time + w.alpha * TICK, dt = Math.max(0, t - lastT); lastT = t; if (first || !this.demoing || p.distanceTo(pos) > 1.2) { q.copy(o); first = false; } else { q.slerp(o, 1 - Math.exp(-dt * 9)); o.copy(q); } pos.copy(p); };
  }
  private demoDone() { this.progress.unlocked = Math.max(this.progress.unlocked, Math.min(LEVELS.length, this.index + 1)); this.save(); void this.play(this.index).then(() => this.ui.toast('That was one way. Your turn.')); }
  private demoing = false;
  private takeOver() { if (!this.demoing) return; this.demoing = false; this.driver = null; this.ui.demo(false); this.ui.toast('You have the Bodkin.'); this.lock(); }

  // ---------------------------------------------------------------- voice
  private hush() { this.queue.length = 0; this.audio.stopVoice(); this.ui.clearSubtitle(); }
  private say(line: string, pri = 1) { if (!line || !(line in LINES)) return; if (pri < 2 && (this.speaking || this.queue.length)) return; this.queue.push({ line, pri }); void this.pump(); }
  private async speak(line: string) { const l = LINES[line]; if (!l) return; await this.audio.say(line, (s) => this.ui.subtitle(l, s)); }
  private async pump() { if (this.speaking) return; this.speaking = true; const token = this.token; while (this.queue.length && token === this.token) { await this.speak(this.queue.shift()!.line); this.quiet = 0; await new Promise((r) => setTimeout(r, 350)); } this.speaking = false; if (this.queue.length) void this.pump(); }
  private direct(dt: number, ev: SimEvent[]) {
    const w = this.world!, id = w.def.id; this.quiet += dt; this.stuckT += dt;
    for (const e of ev) {
      if (e.t === 'say') this.say(e.line, 2);
      else if (e.t === 'death') { if (Math.random() < 0.6) this.say(pick('death'), 2); }
      else if (e.t === 'riftPass' && e.who === 'player') { if (!this.riftsSeen && w.def.index === 1) { this.riftsSeen = true; this.say('rift_first', 2); } if (e.speed > 17 && this.quiet > 25 && w.time - this.flingT > 60) { this.flingT = w.time; this.say(pick('fling')); } }
      else if (e.t === 'gravity' && this.quiet > 40 && Math.random() < 0.4) this.say(pick('gravity'));
      else if (e.t === 'dissolve' && this.quiet > 15 && Math.random() < 0.5) this.say(pick('cube_lost'));
      else if (e.t === 'signal' && e.on && ['button', 'receiver', 'pedestal', 'latch', 'door'].includes(e.type)) this.stuckT = Math.min(this.stuckT, 20);
    }
    if (this.stuckT > 100 && this.quiet > 30 && this.stuckN < 2) { this.stuckN++; this.stuckT = 0; this.say(`${id}_stuck${this.stuckN}`); }
    if (this.quiet > 150) this.say(pick('idle'));
  }

  // ---------------------------------------------------------------- input
  private lock() { if (params.has('nolock')) return; try { const p = this.canvas.requestPointerLock({ unadjustedMovement: true } as any) as any; p?.catch?.(() => { try { (this.canvas.requestPointerLock() as any)?.catch?.(() => {}); } catch { /* needs a gesture */ } }); } catch { /* needs a gesture */ } }
  private bind() {
    const typing = (e: Event) => e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
    addEventListener('keydown', (e) => {
      if (typing(e)) return; const k = this.ui.settings.keys;
      if (this.mode === 'play') { if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyS', 'KeyD', 'KeyF'].includes(e.code) && !e.metaKey) e.preventDefault(); }
      if (e.repeat) return; if (this.demoing && this.mode === 'play' && e.code !== 'Escape' && !e.metaKey) { this.takeOver(); return; } this.keys.add(e.code);
      if (this.mode === 'play') {
        if (e.code === k.use) this.pulse.use = true; else if (e.code === k.clear) this.pulse.clear = true; else if (e.code === k.jump) this.pulse.jump = true; else if (e.code === k.hint) this.ui.hint(); else if (e.code === k.restart) void this.play(this.index); else if (e.code === 'Escape' || e.code === 'KeyP') this.pause();
      }
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.mouse.fill(false); if (this.mode === 'play' && !params.has('nolock')) this.pause(); });
    this.canvas.addEventListener('mousedown', (e) => { if (this.mode !== 'play') return; if (this.demoing) { this.takeOver(); return; } if (!document.pointerLockElement && !params.has('nolock')) { this.lock(); return; } this.mouse[e.button] = true; if (e.button === 0) this.pulse.a = true; else if (e.button === 2) this.pulse.b = true; });
    addEventListener('mouseup', (e) => { this.mouse[e.button] = false; }); addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => { if (this.mode !== 'play' || !(document.pointerLockElement || params.has('nolock'))) return; if (Math.abs(e.movementX) > 600 || Math.abs(e.movementY) > 600) return; this.look[0] += e.movementX; this.look[1] += e.movementY; });
    document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && this.mode === 'play' && !params.has('nolock')) this.pause(); });
    addEventListener('resize', () => this.view.resize());
  }
  private input(first: boolean): PlayerInput {
    const i = noInput(), k = this.ui.settings.keys, d = (c: string) => this.keys.has(c) ? 1 : 0; i.forward = Math.max(d(k.forward), d('ArrowUp')) - Math.max(d(k.back), d('ArrowDown')); i.right = Math.max(d(k.right), d('ArrowRight')) - Math.max(d(k.left), d('ArrowLeft')); i.jump = this.keys.has(k.jump) || (first && this.pulse.jump);
    if (first) { const s = this.ui.settings, q = 0.0022 * s.sensitivity; i.dyaw = -this.look[0] * q; i.dpitch = -this.look[1] * q * (s.invertY ? -1 : 1); this.look = [0, 0]; i.fireA = this.pulse.a; i.fireB = this.pulse.b; i.use = this.pulse.use; i.closeRifts = this.pulse.clear; this.pulse = { a: false, b: false, use: false, clear: false, jump: false }; }
    return i;
  }

  // ---------------------------------------------------------------- loop
  private frame(t: number) {
    requestAnimationFrame((q) => this.frame(q)); const dt = Math.min(0.1, Math.max(0, (t - this.last) / 1000)); this.last = t; this.advance(dt);
  }
  /** one rendered frame of `dt` seconds (also called by the test hook) */
  advance(dt: number) {
    const w = this.world; this.frames++;
    if (w && this.mode === 'play') {
      this.acc = Math.min(this.acc + dt, 0.1); let first = true;
      while (this.acc >= TICK) { this.acc -= TICK; w.step(this.driver ? this.driver(w) : this.input(first)); first = false; }
      w.alpha = this.acc / TICK; const ev = w.drain();
      if (ev.length) { this.view.onEvents(ev); this.audio.onEvents(ev); this.ui.onEvents(ev); }
      this.direct(dt, ev); this.onFrame?.(dt, w); this.view.render(dt); this.audio.update(dt); if (w.complete) { if (this.demoing) this.demoDone(); else this.finish(w); }
    } else if (w && (this.mode === 'pause' || this.mode === 'results')) { w.alpha = 1; this.view.render(dt); }
    else if (w && this.mode === 'menu') { this.acc = Math.min(this.acc + dt, 0.05); while (this.acc >= TICK) { this.acc -= TICK; w.step(noInput()); } w.alpha = this.acc / TICK; w.drain(); this.view.render(dt); }
    this.ui.update(dt);
  }
  onFrame: ((dt: number, w: World) => void) | null = null;
  /** test hook: let the level's scripted solution drive the player in the real game */
  autoplay() { const w = this.world!; const b = new Bot(w), it = w.def.solution(b); let err = ''; this.driver = () => { b.input.dyaw = b.input.dpitch = 0; if (!err) try { it.next(); } catch (e) { err = (e as Error).message; console.error('autoplay:', err); } return b.input; }; return b; }
  /** debugging: where the player looks */
  dbg() { const w = this.world; if (!w) return this.mode; const f = new Vector3(0, 0, -1).applyQuaternion(w.player.view); return { mode: this.mode, pos: w.player.pos.toArray(), look: f.toArray(), t: w.time }; }
}
