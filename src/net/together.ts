// Two players through the chambers: who starts what, when both are ready, what happens when one drops out. The game (src/game.ts) loads and draws; this file only tells it when.
import type { CoopDef, Slot } from '../level/types';
import type { CoopState } from '../render/contracts';
import type { World } from '../sim/world';
import type { ToMate } from './protocol';
import { Session } from './session';

/** where this player stood last, in case the page is loaded again in the middle of a chamber */
const HOME = 'twr.home'; interface Kept { code: string; e: number; id: string; home: World['home'] }
const DONE = 'twr.together', done = (): string[] => { try { const d = JSON.parse(localStorage.getItem(DONE) ?? '[]'); return Array.isArray(d) ? d.filter((x) => typeof x === 'string') : []; } catch { return []; } };
export interface Host { /** load this chamber as this slot, then call `loaded` */ load(def: CoopDef, slot: Slot): void; lobby(): void; show(s: CoopState | null): void }

export class Together {
  private line: Session; private e = 0; private def: CoopDef | null = null; private world: World | null = null; private ready = [false, false]; private worker: Worker | null = null; private shut = false;
  /** `code` = came by a link; `back` = the place this tab had before it was loaded again */
  constructor(private levels: CoopDef[], private host: Host, code?: string, back = false) {
    this.line = new Session({ change: () => this.changed(), say: (m) => this.heard(m) }); const k = back ? Session.kept() : null;
    if (k) this.line.resume(k); else if (code) this.line.join(code); else this.line.open(); this.changed();
  }
  get slot(): Slot { return this.line.place?.slot ?? 0; }
  /** both are in the chamber and the line stands: the world may run */
  get running() { return !!this.world && this.ready[0] && this.ready[1] && this.line.phase === 'together'; }
  get inChamber() { return !!this.def; }
  state(): CoopState {
    const l = this.line, code = l.place?.code ?? '', holding = !this.def || l.phase === 'lost' ? undefined : !l.mate ? 'away' : !this.ready[0] || !this.ready[1] ? 'loading' : undefined;
    return { phase: l.phase, slot: this.slot, code, link: code ? `${location.origin}${location.pathname}?join=${code}` : '', mate: l.mate, ping: Math.round(l.ping), why: l.why, levels: this.levels, done: done(), holding };
  }
  private changed() {
    if (this.shut) return; const out = this.line.phase === 'failed' && !!this.def; if (out) this.def = this.world = null; else if (!this.line.mate && this.world?.mate) this.world.mate.here = false;
    this.greet(); this.host.show(this.state()); if (out) this.host.lobby();
  }

  // ---- meeting: after every (re)connection both say which run they are in
  private met = false;
  private greet() { if (!this.line.mate) { this.met = false; return; } if (!this.met) { this.met = true; this.line.say({ k: 'hello', e: this.e, level: this.def?.id }); } }
  private hello(m: { e: number; level?: string; reply?: boolean }) {
    if (!m.reply) this.line.say({ k: 'hello', e: this.e, level: this.def?.id, reply: true });
    if (m.e === this.e) { this.world?.coop?.resync(); if (this.ready[this.slot]) this.line.say({ k: 'ready', e: this.e }); return; }
    if (this.slot === 1) return; // slot 0 decides:
    // it is in a chamber: slot 1, coming back empty-handed or from another run, enters this one as it stands
    if (this.def) { if (m.e > this.e) this.e = m.e + 1; this.ready[1] = false; this.line.say({ k: 'start', level: this.def.id, e: this.e }); if (this.ready[0]) this.line.say({ k: 'ready', e: this.e }); this.host.show(this.state()); }
    // it has lost its memory: the chamber starts anew for both
    else if (m.level && m.e > this.e) this.begin(m.level, m.e + 1);
    // it went to the lobby while slot 1 was away
    else if (m.level) this.line.say({ k: 'lobby', e: this.e }); else this.e = Math.max(this.e, m.e);
  }
  private heard(m: ToMate) {
    switch (m.k) {
      case 'hello': if (Number.isFinite(m.e)) this.hello(m); break;
      case 'ask': if (this.slot === 0 && m.e === this.e) this.begin(m.level); break;
      case 'start': if (this.slot === 1 && Number.isFinite(m.e)) this.enter(m.level, m.e); break;
      case 'ready': if (m.e === this.e) { this.ready[1 - this.slot] = true; if (m.fresh) this.world?.coop?.renewed(); else this.world?.coop?.resync(); this.host.show(this.state()); } break;
      case 'lobby': if (this.slot === 1 || m.e === this.e) this.toLobby(false); break;
      case 'w': if (m.e === this.e && this.world) this.world.coop!.receive(m.f); break;
    }
  }

  // ---- chambers
  /** either player may choose; slot 0 starts it for both */
  play(id: string) { if (this.slot === 0) this.begin(id); else this.line.say({ k: 'ask', level: id, e: this.e }); }
  again() { if (this.def) this.play(this.def.id); }
  next() { const i = this.levels.findIndex((d) => d.id === this.def?.id); const d = this.levels[i + 1]; if (d) this.play(d.id); else this.toLobby(true); }
  get hasNext() { return this.levels.findIndex((d) => d.id === this.def?.id) < this.levels.length - 1; }
  private begin(id: string, e = this.e + 1) { if (!this.levels.some((d) => d.id === id)) return; this.line.say({ k: 'start', level: id, e }); this.enter(id, e); }
  private enter(id: string, e: number) {
    const def = this.levels.find((d) => d.id === id); if (!def || e === this.e && this.def === def) return; this.e = e; this.def = def; this.world = null; this.ready = [false, false]; this.host.load(def, this.slot); this.host.show(this.state());
  }
  /** the game has built this world and its picture. False: too late, another chamber has been chosen meanwhile */
  loaded(w: World) { if (w.def.id !== this.def?.id) return false; this.world = w; this.home = ''; this.comeBack(w); this.ready[this.slot] = true; this.line.say({ k: 'ready', e: this.e, fresh: true }); w.coop!.resync(); this.beat(); this.host.show(this.state()); return true; }
  private home = '';
  private comeBack(w: World) { try { const k = JSON.parse(sessionStorage.getItem(HOME) ?? '') as Kept; if (k.code === this.line.place?.code && k.e === this.e && k.id === w.def.id && [...k.home.pos, k.home.yaw].every(Number.isFinite)) w.home = k.home; } catch { /* nothing kept */ } }
  private keep(w: World) { const home = w.home, key = home.pos.join(); if (key === this.home) return; this.home = key; try { sessionStorage.setItem(HOME, JSON.stringify({ code: this.line.place?.code ?? '', e: this.e, id: w.def.id, home } satisfies Kept)); } catch { /* private mode */ } }
  toLobby(tell: boolean) { if (tell) this.line.say({ k: 'lobby', e: this.e }); if (!this.def) return; this.def = this.world = null; this.ready = [false, false]; this.e++; this.host.show(this.state()); this.host.lobby(); }
  finished(id: string) { const d = done(); if (!d.includes(id)) try { localStorage.setItem(DONE, JSON.stringify([...d, id])); } catch { /* private mode */ } this.host.show(this.state()); }
  /** once per picture, after the world moved */
  send() { const f = this.world?.coop?.send(); if (f) this.keep(this.world!); if (f && this.line.mate) this.line.say({ k: 'w', e: this.e, f }); }

  // ---- a tab nobody looks at gets no pictures, but the other player still needs its world: a worker's clock goes on
  onBeat: (() => void) | null = null;
  private beat() { if (this.worker) return; try { const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 33)'], { type: 'text/javascript' })); this.worker = new Worker(url); URL.revokeObjectURL(url); this.worker.onmessage = () => this.onBeat?.(); } catch { /* the chamber waits while the tab is hidden */ } }
  leave() { this.shut = true; this.line.leave(); this.worker?.terminate(); this.worker = null; this.def = this.world = null; this.host.show(null); }
}
