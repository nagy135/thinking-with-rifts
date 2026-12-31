// Hint slip. H opens it, H again asks, H once more confirms. Nothing is revealed by a single stray press except the first nudge.
import type { Settings } from '../render/contracts';
import type { LevelDef } from '../level/types';
import type { WorldView } from '../sim/state';
import { h, reduced, sound } from './dom';
import { keyName } from './settings';
import { TIERS } from './text';

const ARM = 5, READ = 24, CALM = 13;

export class Hints {
  readonly el = h('div', { class: 'hang hints', hidden: true });
  /** tiers read in this chamber so far; a demonstration counts as one more */
  private counts = [0, 0]; demo = false;
  /** two players: what either of them has read. It stays when the chamber starts again, and with it the partner's part when their page is loaded again */
  private both = [0, 0];
  /** 0 = the chamber's hints, 1 = those for its second half */
  private part: 0 | 1 = 0;
  /** the demonstration restarts the chamber: that one start must not reset the count */
  private carry = false;
  /** two players: nobody plays the solution to them */
  coop = false;
  private def: LevelDef | null = null;
  private open = false; private armed = false; private left = 0;
  private slip = h('div', { class: 'slip', role: 'status', 'aria-live': 'polite' });
  private bar = h('i', { class: 'drain' });

  constructor(private s: Settings, private onDemo: () => void) { this.el.append(this.slip); }
  get isOpen(): boolean { return this.open; }
  get used(): number { return this.counts[0] + this.counts[1]; }

  /** `had`: what the world before this one knew, also if the pause menu was open when the news came */
  start(def: LevelDef, keep: boolean, had?: number[]): void {
    if (!keep && !(this.carry && this.def?.id === def.id)) { this.counts = [0, 0]; this.both = [0, 0]; this.demo = false; }
    if (keep && had) this.both = this.both.map((n, i) => Math.max(n, had[i] ?? 0));
    this.carry = false; this.part = 0;
    this.def = def; this.close(true);
  }
  private get tiers(): string[] { return (this.part ? this.def?.hintsLater?.hints : this.def?.hints)?.map(t => t.replace('{mark}', keyName(this.s.keys.mark))) ?? []; }
  private get read(): number { return Math.min(this.counts[this.part], this.tiers.length); }

  press(): void {
    if (!this.def) return;
    if (!this.open) {
      this.open = true; this.armed = false;
      if (!this.read && this.tiers.length) this.counts[this.part] = 1;
      this.show(true);
    } else if (this.coop && this.read >= this.tiers.length) { this.close(); sound('back'); return; }
    else if (!this.armed) this.armed = true;
    else if (this.read < this.tiers.length) { this.counts[this.part]++; this.armed = false; }
    else { this.demo = this.carry = true; this.close(); sound('click'); this.onDemo(); return; }
    this.left = this.armed ? ARM : READ; this.el.classList.remove('calm');
    sound('hint'); this.paint();
  }
  private paint(): void {
    const n = this.tiers.length, k = () => h('kbd', null, keyName(this.s.keys.hint)), more = this.read < n;
    const ask = this.armed
      ? more ? `again to read ${TIERS[this.read] ?? 'the next one'}. Sure?` : 'again: the chamber restarts and solves itself. Sure?'
      : more ? `for ${TIERS[this.read] ?? 'the next one'}` : this.coop ? 'That was the last one. Close' : this.demo ? 'Show me again, from the start' : 'Show me, from the start';
    this.slip.replaceChildren(
      h('ol', { class: 'tiers' }, this.tiers.slice(0, this.read).map((t, i) => h('li', { class: i === this.read - 1 ? 'now' : '' }, h('span', { class: 'n' }, String(i + 1)), h('p', null, t)))),
      h('div', { class: `ask${this.armed ? ' armed' : ''}` }, k(), h('span', null, ask)), this.bar);
    this.bar.style.animation = 'none'; void this.bar.offsetWidth;
    this.bar.style.animation = `drain ${this.armed ? ARM : READ}s linear forwards`;
  }
  private show(on: boolean): void {
    if (on) this.el.hidden = false;
    if (reduced()) { if (!on) this.el.hidden = true; return; }
    this.el.getAnimations().forEach(a => a.cancel());
    const a = this.el.animate(on ? [{ transform: 'translateY(-105%)' }, { transform: 'translateY(0) rotate(-.7deg)', offset: 0.55 }, { transform: 'translateY(0) rotate(.3deg)', offset: 0.8 }, { transform: 'none' }]
      : [{ transform: 'none' }, { transform: 'translateY(-105%)' }], { duration: on ? 620 : 260, easing: on ? 'cubic-bezier(.2,.75,.3,1)' : 'ease-in', fill: on ? 'none' : 'forwards' });
    if (!on) a.onfinish = () => { this.el.hidden = true; a.cancel(); };
  }
  close(now = false): void {
    if (now) { this.el.getAnimations().forEach(a => a.cancel()); this.el.hidden = true; }
    else if (this.open) this.show(false);
    this.open = this.armed = false;
  }
  update(dt: number, w: WorldView | null): void {
    const s = w?.stats; if (s?.hints && !w!.complete) this.both = s.hints = s.hints.map((n, i) => Math.max(n, this.counts[i], this.both[i]));
    const later = this.def?.hintsLater, part = later && w?.entities.get(later.when)?.on ? 1 : 0;
    if (part !== this.part) { this.part = part; if (this.open) this.close(); }
    if (this.open && !this.armed && this.left < READ - CALM) this.el.classList.add('calm');
    if (!this.open || (this.left -= dt) > 0) return;
    if (this.armed) { this.armed = false; this.left = READ; this.paint(); } else this.close();
  }
}
