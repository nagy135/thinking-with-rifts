// Short lessons for somebody who has never played: what the keys do, each when it is needed. One line at a time, gone as soon as it was done, never again once it is known.
import { Vector3 } from 'three';
import type { Settings } from '../render/contracts';
import type { EntityState, SimEvent, WorldView } from '../sim/state';
import type { Hud } from './hud';
import { keyName } from './settings';

const KEY = 'twr.known', SAVE = 'twr.progress';
/** seconds a line stays, seconds of silence after one, seconds before one that was not followed comes back, once */
const STAY = 7.5, GAP = 3.5, AGAIN = 40;
type Skill = 'walk' | 'look' | 'fire' | 'both' | 'none' | 'mark' | 'voice' | 'hint' | 'take' | 'put' | 'sprint' | 'jump' | 'ride' | 'out';
interface Lesson {
  /** what it teaches: known when all of it is */ of: Skill[];
  /** is this the moment */ when(w: WorldView): boolean;
  text(): string;
  /** seconds it waits for a voice to finish */ polite: number;
  /** shown once is enough, done or not */ once?: boolean;
  /** alone as well */ solo?: boolean;
  /** the line goes when this is over */ while?(w: WorldView): boolean;
}

export class Lessons {
  private known = new Set<string>(); private world: WorldView | null = null;
  private now: { l: Lesson; el: HTMLElement; t: number } | null = null; private told = new Map<Lesson, { n: number; at: number }>(); private gap = 0; private wait = new Map<Lesson, number>();
  /** seconds of play, metres walked, radians looked, and how long the player has walked, sprinted, held a cube, let a stream carry them, been in it, stood still in it */
  private t = 0; private way = 0; private turned = 0; private walked = 0; private fast = 0; private held = 0; private ride = 0; private aboard = 0; private push = 0; private stopped = 0; private clock = 0; private yaw = 0; private pitch = 0; private last = new Vector3(); private a = new Vector3(); private b = new Vector3();
  private list: Lesson[];

  constructor(private s: Settings, private hud: Hud) {
    const k = (id: keyof Settings['keys']) => keyName(s.keys[id]), walk = () => { const n = [k('forward'), k('left'), k('back'), k('right')]; return `${n.join(n.every(x => x.length === 1) ? '' : ', ')} to walk`; }, has = (x: Skill) => this.known.has(x);
    this.list = [
      { of: ['ride'], solo: true, once: true, polite: 0, while: w => !!this.stream(w, 6), when: w => w.player.inFunnel || !!this.stream(w, 2.2), text: () => 'Let go of the keys in the stream, it carries you.' },
      { of: ['out'], solo: true, once: true, polite: 0, while: w => w.player.inFunnel, when: w => w.player.inFunnel && this.exits(w).length > 0, text: () => `Walk out of the stream: ${this.exits(this.world!).map(k).join(' or ')}.` },
      { of: ['walk', 'look'], polite: 2.5, when: () => this.t > 0.6, text: () => has('walk') ? 'Move the mouse to look around.' : has('look') ? `${walk()}.` : `${walk()}, mouse to look.` },
      { of: ['fire'], polite: 6, when: w => this.t > 8 && (w.gun === 'a' || w.gun === 'b'), text: () => `Either mouse button fires your ${this.world?.gun === 'a' ? 'mint' : 'coral'} rift. Pale walls only.` },
      { of: ['both'], polite: 6, when: w => this.t > 8 && w.gun === 'both', text: () => 'Left mouse: mint rift. Right mouse: coral rift. Pale walls only.' },
      { of: ['none'], once: true, polite: 6, when: w => this.t > 8 && w.gun === 'none', text: () => 'You have no rift in this chamber. Your partner opens them.' },
      { of: ['take'], once: true, polite: 4, when: w => !w.player.holding && this.cube(w, 4), while: w => this.cube(w, 7), text: () => `${k('use')} picks the cube up.` },
      { of: ['put'], once: true, polite: 4, when: () => this.held > 1.5, while: w => !!w.player.holding, text: () => `${k('use')} again puts it down.` },
      { of: ['sprint', 'jump'], once: true, polite: 8, when: () => this.walked > 15, text: () => has('jump') ? `Hold ${k('sprint')} to sprint.` : has('sprint') ? `${k('jump')} to jump.` : `Hold ${k('sprint')} to sprint, ${k('jump')} to jump.` },
      { of: ['mark'], polite: 8, when: w => this.t > 22 && !!w.mate?.here, text: () => `${k('mark')} points at something. Your partner sees where.` },
      { of: ['voice'], once: true, polite: 8, when: w => this.t > 30 && !!w.mate?.here, text: () => `${k('mic')} switches your microphone off, ${k('ears')} your partner’s voice.` },
      { of: ['hint'], polite: 8, when: () => this.t > 38, text: () => `Stuck? ${k('hint')} opens a hint.` },
    ];
    try { for (const x of (localStorage.getItem(KEY) ?? '').split(' ')) if (x) this.known.add(x); if (Object.keys(JSON.parse(localStorage.getItem(SAVE) ?? '{}').best ?? {}).length) for (const x of ['walk', 'look', 'fire', 'both', 'take', 'put'] as Skill[]) this.known.add(x); } catch { /* private mode, or an unreadable save */ }
  }
  /** the player has done it: never again */
  did(...what: Skill[]): void {
    const fresh = what.filter(x => !this.known.has(x)); if (!fresh.length) return; fresh.forEach(x => this.known.add(x));
    try { localStorage.setItem(KEY, [...this.known].join(' ')); } catch { /* private mode */ }
  }
  start(w: WorldView): void { this.drop(); this.world = w; this.told.clear(); this.wait.clear(); this.t = this.gap = this.way = this.turned = this.walked = this.fast = this.held = this.ride = this.aboard = this.stopped = 0; this.clock = w.time; this.yaw = w.player.yaw; this.pitch = w.player.pitch; this.last.copy(w.player.pos); }
  /** a line that went before it could be read, or came too late to save them, may come again */
  private drop(): void { if (!this.now) return; const { l, t, el } = this.now, lost = !!this.world?.player.dead || t < 2.5 && !this.has(l); this.now = null; if (lost) this.told.delete(l); else if (l.once && t > 2.5) this.did(...l.of); this.gap = GAP; this.hud.unlesson(el); }

  events(ev: SimEvent[]): void {
    const w = this.world; if (!w || this.hud.isDemo) return;
    for (const e of ev) {
      if (e.t === 'shoot') { if (!e.ok) continue; this.did('fire'); if (w.gun === 'both') { this.shots.add(e.rift); if (this.shots.size > 1) this.did('both'); } }
      else if (e.t === 'jump') this.did('jump'); else if (e.t === 'grab') this.did('take'); else if (e.t === 'drop') { if (this.held > 0.3) this.did('put'); }
      else if (e.t === 'mark' && e.by === w.slot && !e.echo) this.did('mark');
    }
  }
  private shots = new Set<string>();

  /** `seen`: the player has the mouse and sees the chamber */
  update(dt: number, seen: boolean, duo: boolean, hintOpen: boolean): void {
    const w = this.world; if (!w) return; const run = Math.min(0.1, w.time - this.clock); this.clock = w.time; if (!seen || this.hud.isDemo) return;
    const p = w.player; if (run > 0 && !w.complete) this.watch(w, run);
    const c = this.now; if (c) { c.t += dt; if (!c.el.isConnected || c.t > STAY || w.complete || p.dead || this.has(c.l) || c.l.while && !c.l.while(w) || c.t > 2.5 && this.list.some(l => !l.polite && l !== c.l && this.due(l, w, duo))) this.drop(); else if (c.l.of[0] === 'out' && this.exits(w).length) { const t = c.l.text(); if (c.el.textContent !== t) c.el.textContent = t; } return; }
    this.gap -= dt; if (!(run > 0) || w.complete || p.dead || hintOpen) return;
    const l = this.list.find(l => this.due(l, w, duo)); if (!l) return;
    const n = (this.wait.get(l) ?? 0) + dt; this.wait.set(l, n);
    if (l.polite ? this.gap > 0 || !this.hud.silent(n > l.polite) : !this.hud.silent(true, true)) return; // a stream does not wait
    this.wait.delete(l); this.told.set(l, { n: (this.told.get(l)?.n ?? 0) + 1, at: this.t }); this.now = { l, el: this.hud.lesson(l.text()), t: 0 };
  }

  private due(l: Lesson, w: WorldView, duo: boolean): boolean { const o = this.told.get(l); return (duo || !!l.solo) && !this.has(l) && !(o && (l.once || o.n > 1 || this.t - o.at < AGAIN)) && l.when(w); }
  private has(l: Lesson): boolean { return l.of.every(x => this.known.has(x)); }
  /** a cube nobody holds, within `r` metres and on the same floor */
  private cube(w: WorldView, r: number): boolean { for (const e of w.entities.values()) if (e.type === 'cube' && e.alive && !e.held) { const d = this.a.copy(e.pos).sub(w.player.pos); if (d.length() < r && Math.abs(d.dot(w.player.down)) < 1.6) return true; } return false; }

  /** what the player does with their hands, read off the world */
  private watch(w: WorldView, dt: number): void {
    const p = w.player, d = this.a.copy(p.pos).sub(this.last).length(), v = p.vel.length(); this.last.copy(p.pos); this.t += dt;
    const turn = Math.abs(Math.atan2(Math.sin(p.yaw - this.yaw), Math.cos(p.yaw - this.yaw))) + Math.abs(p.pitch - this.pitch); this.yaw = p.yaw; this.pitch = p.pitch; if (turn < 1 && !p.dead) this.turned += turn; if (this.turned > 0.5) this.did('look');
    const feet = p.onGround && !p.dead && v > 1.5; if (feet && d < 1) { this.way += d; this.walked += dt; if (this.way > 2.5) this.did('walk'); }
    this.fast = feet && v > 6.6 && v < 8 ? this.fast + dt : 0; if (this.fast > 0.5) this.did('sprint'); // between running and sprinting; more than that is a fall that goes on
    this.held = p.holding ? this.held + dt : 0;
    const s = p.inFunnel ? this.stream(w, 1.2) : null; if (!s) { if (this.aboard > 2.5 && this.push > 0.7 && !p.dead) this.did('out'); this.ride = this.aboard = this.push = this.stopped = 0; return; }
    // carried along without pushing across: they know
    const along = p.vel.dot(s.dir), across = this.push = this.b.copy(p.vel).addScaledVector(s.dir, -along).length(); this.aboard += dt; this.ride = across < 0.7 ? this.ride + dt : 0; if (this.ride > 1.4) this.did('ride'); this.stopped = v < 0.6 ? this.stopped + dt : 0;
  }
  /** the piece of a running stream within `r` metres of the player, and what is left of it, in seconds */
  private stream(w: WorldView, r: number): { dir: Vector3; left: number } | null {
    for (const e of w.entities.values()) if (e.type === 'funnel' && e.on) for (const g of (e as EntityState).beams) {
      const a = this.a.copy(w.player.pos).sub(g.from), L = g.from.distanceTo(g.to), x = a.dot(g.dir); if (x < -0.4 || x > L + 0.4 || a.addScaledVector(g.dir, -x).length() > r) continue;
      const back = e.value < 0, ends = back ? g === e.beams[0] : g.end !== 'rift'; return { dir: g.dir, left: ends ? (back ? x : L - x) / 4 : Infinity };
    }
    return null;
  }
  /** the stream is about to end, or stands still: the keys that lead out of it onto a floor, seen from where the player looks. Over water nobody is told to step out */
  private exits(w: WorldView): ('left' | 'right' | 'forward' | 'back')[] {
    const p = w.player, s = this.stream(w, 1.2); if (!s || this.stopped < 0.5 && s.left > 1.6) return [];
    return (['left', 'right', 'forward', 'back'] as const).filter(key => {
      const side = new Vector3(key === 'left' ? -1 : key === 'right' ? 1 : 0, 0, key === 'forward' ? -1 : key === 'back' ? 1 : 0).applyQuaternion(p.view); side.addScaledVector(p.down, -side.dot(p.down)); if (side.length() < 0.1) return false; side.normalize();
      side.addScaledVector(s.dir, -side.dot(s.dir)); if (side.length() < 0.78) return false; side.normalize(); // the stream pulls back to its middle: a key that points half along it does not get out
      return [1.6, 2.6].some(far => { for (let y = 0; y < 7; y += 0.5) { const q = this.b.copy(p.pos).addScaledVector(side, far).addScaledVector(p.down, y); if (this.wet(w, q)) return false; if (w.level.isSolid(Math.floor(q.x), Math.floor(q.y), Math.floor(q.z))) return y > 0.5; } return false; }); }).slice(0, 2);
  }
  private wet(w: WorldView, q: Vector3): boolean { for (const { def: d } of w.entities.values()) if (d.type === 'hazard' && q.x > d.box.min[0] && q.x < d.box.max[0] && q.y > d.box.min[1] && q.y < d.box.max[1] && q.z > d.box.min[2] && q.z < d.box.max[2]) return true; return false; }
}
