// Two players through the chambers: who starts what, when both are ready, what happens when one drops out. The game (src/game.ts) loads and draws; this file only tells it when.
import type { CoopDef, Slot } from '../level/types';
import type { CoopState, LevelBest } from '../render/contracts';
import type { World } from '../sim/world';
import type { ToMate } from './protocol';
import { Session } from './session';
import { Voice } from './voice';

/** where this player stood last, in case the page is loaded again in the middle of a chamber */
const HOME = 'twr.home'; interface Kept { code: string; e: number; id: string; home: World['home'] }
const DONE = 'twr.together', done = (): string[] => { try { const d = JSON.parse(localStorage.getItem(DONE) ?? '[]'); return Array.isArray(d) ? d.filter((x) => typeof x === 'string') : []; } catch { return []; } };
const BEST = 'twr.together.best', bests = (): Record<string, LevelBest> => { try { const b = JSON.parse(localStorage.getItem(BEST) ?? '{}'); return b && typeof b === 'object' && !Array.isArray(b) ? b : {}; } catch { return {}; } };
export interface Host { /** load this chamber as this slot, then call `loaded` */ load(def: CoopDef, slot: Slot, /** the partner has started this very chamber again */ again: boolean): void; lobby(): void; show(s: CoopState | null): void }

/** the file this code is in carries a hash of all of it: two pages that differ here must not play together */
const BUILD = import.meta.url.split('/').pop()!.split('?')[0];

export class Together {
  build = BUILD;
  readonly voice = new Voice((m) => this.line.say(m), () => { if (!this.shut) this.host.show(this.state()); }, () => this.line.ice);
  private line: Session; private e = 0; private def: CoopDef | null = null; private world: World | null = null; private ready = [false, false]; private worker: Worker | null = null; private shut = false;
  /** this world and the other one's, by name; and whether both have agreed on the run since the line stands */
  private id = ''; private theirs = ''; private agreed = false;
  /** `code` = into this room; `back` = to the place this tab had before it was loaded again; `ask` = came by a link: takes no place in the room before `come` */
  constructor(private levels: CoopDef[], private host: Host, private code?: string, back = false, ask = false) {
    this.line = new Session({ change: () => this.changed(), say: (m) => this.heard(m) }); const k = back ? Session.kept() : null;
    if (k) this.line.resume(k); else if (code && ask && Session.kept()?.code !== code) this.line.phase = 'invited'; else if (code) this.line.join(code); else this.line.open(); this.changed();
  }
  /** the invited player has read the invitation and comes in */
  come() { if (this.line.phase === 'invited') { this.line.join(this.code!); this.changed(); } }
  get slot(): Slot { return this.line.place?.slot ?? 0; }
  /** both are in the chamber and the line stands: the world may run */
  get running() { return !!this.world && this.agreed && this.ready[0] && this.ready[1] && this.line.phase === 'together'; }
  /** the other one is there: something can be started */
  get both() { return this.line.mate; }
  get inChamber() { return !!this.def; }
  state(): CoopState {
    const l = this.line, code = l.place?.code ?? (l.phase === 'invited' ? this.code! : ''), holding = !this.def || l.phase === 'lost' ? undefined : !l.mate ? 'away' : !this.agreed || !this.ready[0] || !this.ready[1] ? 'loading' : undefined;
    return { phase: l.phase, left: l.left, slot: this.slot, code, link: code ? `${location.origin}${location.pathname}?join=${code}` : '', mate: l.mate, ping: Math.round(l.ping), why: l.why, levels: this.levels, done: done(), holding, voice: this.voice.state() };
  }
  private changed() {
    if (this.shut) return; const out = this.line.phase === 'failed' && !!this.def; if (out) this.def = this.world = null;
    // somebody new, or somebody who had said goodbye: what the last two have finished is not theirs
    if (!this.line.mate) this.gone ||= this.line.left; else if (this.gone) { this.gone = false; if (this.world?.complete) { if (this.slot === 0) this.toLobby(); else this.out(); } }
    if (!this.line.mate) { this.agreed = false; if (this.world?.mate) this.world.mate.here = false; if (this.line.left) this.ready[1 - this.slot] = false; }
    if (this.line.phase === 'failed') this.voice.close(); else { if (this.line.place) this.voice.open(this.line.place.code); this.voice.line(this.line.mate, this.line.left, this.slot); }
    this.greet(); this.host.show(this.state()); if (out) this.host.lobby();
  }

  // ---- meeting: after every (re)connection both say which run they are in
  private met = false; private gone = false; /** who the other one was when they last said hello */ private who = ''; /** slot 1 went to the lobby while the line was broken */ private wish = false;
  private greeting(reply = false): ToMate { return { k: 'hello', e: this.e, level: this.def?.id, build: this.build, me: this.line.place?.me, reply: reply || undefined }; }
  private greet() { if (!this.line.mate) { this.met = false; return; } if (!this.met) { this.met = true; if (this.wish) { this.wish = false; this.line.say({ k: 'lobby', e: this.e }); } this.line.say(this.greeting()); } }
  private hello(m: Extract<ToMate, { k: 'hello' }>) {
    if (!m.reply) this.line.say(this.greeting(true)); if (m.build !== this.build) { this.line.fail('version'); return; }
    // somebody else sits there now, without having said goodbye before: the result of the last two is not theirs
    const who = typeof m.me === 'string' ? m.me : '', other = !!this.who && !!who && who !== this.who; this.who = who || this.who; if (other && this.slot === 0 && this.world?.complete) { this.e = Math.max(this.e, m.e); this.toLobby(); return; }
    if (m.e === this.e && m.level === this.def?.id) { this.agreed = true; this.world?.coop?.resync(); if (this.ready[this.slot]) this.line.say({ k: 'ready', e: this.e, w: this.id }); }
    // slot 0 decides. It is in a chamber: slot 1, coming back empty-handed or from another run, enters this one as it stands
    else if (this.slot === 0) {
      if (this.def) { if (m.e > this.e) this.e = m.e + 1; this.ready[1] = false; this.line.say({ k: 'start', level: this.def.id, e: this.e }); if (this.ready[0]) this.line.say({ k: 'ready', e: this.e, w: this.id }); }
      // it has lost its memory: the chamber starts anew for both
      else if (m.level && m.e > this.e) this.begin(m.level, m.e + 1);
      // it is in the lobby, or went there while slot 1 was away
      else { this.e = Math.max(this.e, m.e); this.line.say({ k: 'lobby', e: this.e }); }
    }
    this.host.show(this.state());
  }
  private heard(m: ToMate) {
    switch (m.k) {
      case 'hello': if (Number.isFinite(m.e)) this.hello(m); break;
      case 'ask': if (this.slot === 0 && m.e === this.e) this.begin(m.level, this.e + 1, 1); break;
      case 'start': if (this.slot === 1 && Number.isFinite(m.e)) this.enter(m.level, m.e, m.by); break;
      case 'ready':
        if (m.e !== this.e || typeof m.w !== 'string') break; this.agreed = this.ready[1 - this.slot] = true;
        if (m.w !== this.theirs) { this.theirs = m.w; this.world?.coop?.renewed(); } else this.world?.coop?.resync(); this.host.show(this.state()); break;
      case 'lobby': if (this.slot === 1) { if (!Number.isFinite(m.e)) break; this.e = m.e; this.out(); } else if (m.e === this.e) this.toLobby(); break;
      case 'voice': case 'call': this.voice.heard(m); break;
      case 'w': if (m.e === this.e && m.w === this.theirs) this.world?.coop!.receive(m.f); break;
    }
  }

  // ---- chambers
  /** either player may choose while both are there; slot 0 starts it for both */
  play(id: string) { if (!this.line.mate) return; if (this.slot === 0) this.begin(id, this.e + 1, 0); else this.line.say({ k: 'ask', level: id, e: this.e }); }
  again() { if (this.def) this.play(this.def.id); }
  next() { const i = this.levels.findIndex((d) => d.id === this.def?.id); const d = this.levels[i + 1]; if (d) this.play(d.id); else this.toLobby(); }
  get hasNext() { return this.levels.findIndex((d) => d.id === this.def?.id) < this.levels.length - 1; }
  private begin(id: string, e: number, by?: Slot) { if (!this.levels.some((d) => d.id === id)) return; e = Math.max(e, Date.now()); this.line.say({ k: 'start', level: id, e, by }); this.enter(id, e, by); }
  private enter(id: string, e: number, by?: Slot) {
    const def = this.levels.find((d) => d.id === id); if (!def || e === this.e && this.def === def) return; const again = def === this.def && by === 1 - this.slot; this.e = e; this.def = def; this.world = null; this.theirs = ''; this.ready = [false, false]; this.host.load(def, this.slot, again); this.host.show(this.state());
  }
  /** the game has built this world and its picture. False: too late, another chamber has been chosen meanwhile */
  loaded(w: World) { if (w.def.id !== this.def?.id) return false; this.world = w; this.id = Math.random().toString(36).slice(2, 10); this.home = ''; this.comeBack(w); this.ready[this.slot] = true; this.line.say({ k: 'ready', e: this.e, w: this.id }); w.coop!.resync(); this.beat(); this.host.show(this.state()); return true; }
  private home = '';
  private comeBack(w: World) { try { const k = JSON.parse(sessionStorage.getItem(HOME) ?? '') as Kept; if (k.code === this.line.place?.code && k.e === this.e && k.id === w.def.id && [...k.home.pos, k.home.yaw].every(Number.isFinite)) w.home = k.home; } catch { /* nothing kept */ } }
  private keep(w: World) { const home = w.home, key = home.pos.join(); if (key === this.home) return; this.home = key; try { sessionStorage.setItem(HOME, JSON.stringify({ code: this.line.place?.code ?? '', e: this.e, id: w.def.id, home } satisfies Kept)); } catch { /* private mode */ } }
  /** both go. Slot 0 says the number to go on from, slot 1 goes ahead and asks */
  toLobby() { if (this.slot === 0) this.e++; else if (!this.line.mate) this.wish = true; this.line.say({ k: 'lobby', e: this.e }); this.out(); }
  private out() { if (!this.def) return; this.def = this.world = null; this.ready = [false, false]; this.host.show(this.state()); this.host.lobby(); }
  /** remembers the shared result; returns the best one before it, on this machine */
  finished(id: string, now: LevelBest): LevelBest | null {
    const d = done(), all = bests(), old = all[id] ?? null, low = (k: keyof LevelBest) => old && Number.isFinite(old[k]) ? Math.min(old[k], now[k]) : now[k];
    try { if (!d.includes(id)) localStorage.setItem(DONE, JSON.stringify([...d, id])); localStorage.setItem(BEST, JSON.stringify({ ...all, [id]: { time: low('time'), rifts: low('rifts'), hints: low('hints'), deaths: low('deaths') } })); } catch { /* private mode */ }
    this.host.show(this.state()); return old;
  }
  /** once per picture, after the world moved */
  send() { const f = this.world?.coop?.send(); if (f) this.keep(this.world!); if (f && this.line.mate) this.line.say({ k: 'w', e: this.e, w: this.id, f }); }

  // ---- a tab nobody looks at gets no pictures, but the other player still needs its world: a worker's clock goes on
  onBeat: (() => void) | null = null;
  private beat() { if (this.worker) return; try { const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 33)'], { type: 'text/javascript' })); this.worker = new Worker(url); URL.revokeObjectURL(url); this.worker.onmessage = () => this.onBeat?.(); } catch { /* the chamber waits while the tab is hidden */ } }
  leave() { this.shut = true; this.voice.close(); this.line.leave(); this.worker?.terminate(); this.worker = null; this.def = this.world = null; this.host.show(null); }
}
