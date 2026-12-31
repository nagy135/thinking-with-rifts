import { Quaternion, Vector3 } from 'three';
import type { Gun, RiftId } from '../level/types';
import type { CoopState, Settings, StoryLine } from '../render/contracts';
import type { Aim, SimEvent, WorldView } from '../sim/state';
import { holds, SLOW } from './coop';
import { clamp, h, reduced, svg, two } from './dom';
import { keyName } from './settings';
import { ACTS } from './text';
import { icon, isOn } from './voice';

const USE: Partial<Record<string, string>> = { cube: 'Pick up', sentry: 'Pick up', pedestal: 'Press', button: 'Press' };

const WHY = { wall: 'This surface takes no rift', room: 'No room for a rift here', glass: 'Glass takes no rift', field: 'The barrier stopped the shot' };

/** x, y: screen, -1..1, and beyond. Not mirrored when `behind`: they always say which way to turn (see render/view/mate.ts). dist: metres */
export interface MateSpot { x: number; y: number; behind: boolean; dist: number }
/** may this gun fire that rift */
const fires = (gun: Gun, r: RiftId) => gun === 'both' || gun === r;

export class Hud {
  readonly el: HTMLElement;
  private world: WorldView | null = null;
  private cross = svg(`<svg class="cross" viewBox="-40 -40 80 80" aria-hidden="true">
    <g class="ca"><path class="u" d="M-3 -17A10.500 17 0 0 0 -3 17"/><path class="c" d="M-3 -17A10.500 17 0 0 0 -3 17"/><path class="n" d="M-17.500 0h-4"/></g>
    <g class="cb"><path class="u" d="M3 -17A10.500 17 0 0 1 3 17"/><path class="c" d="M3 -17A10.500 17 0 0 1 3 17"/><path class="n" d="M17.500 -3h4M17.500 3h4"/></g>
    <circle class="dot" r="1.900"/><path class="no" d="M-2.600 -2.600L2.600 2.600M2.600 -2.600L-2.600 2.600"/></svg>`);
  private halves = [this.cross.querySelector('.ca')!, this.cross.querySelector('.cb')!];
  /** why the last shot failed, for a second under the crosshair */
  private why = h('div', { class: 'why', role: 'status' });
  private pkey = h('kbd'); private ptext = h('span');
  private prompt = h('div', { class: 'prompt' }, this.pkey, this.ptext);
  private vig = h('div', { class: 'vig' });
  /** where the last shot at the player came from: top = ahead, bottom = behind */
  private from = svg('<svg class="from" viewBox="-50 -50 100 100" aria-hidden="true"><path d="M-17 -43.500A46.500 46.500 0 0 1 17 -43.500L0 -49z"/></svg>');
  private shotAt = new Vector3(); private shotT = 0;
  /** lives outside the HUD: the voice goes on over the results and the ending */
  readonly subs = h('div', { class: 'subs', 'aria-live': 'polite' });
  private toasts = h('div', { class: 'toasts', role: 'status' });
  private nudgeKey = h('kbd');
  private nudge = h('div', { class: 'nudge' }, this.nudgeKey, 'for a hint');
  private plumb = svg(`<svg class="plumb" viewBox="-50 -50 100 100" role="img" aria-label="Which way the world hangs"><circle class="p-bg" r="44"/><path class="p-ticks" d=""/>
    <path class="p-feet" d="M-7 36h14"/><g class="p-bob"><path class="p-line" d="M0 0V20"/><path class="p-w" d="M-3 17h6v3h3.500v6L0 38l-6.500-12v-6H-3z"/></g><g class="p-in"><circle r="7"/><path d="M-5 -5L5 5M5 -5L-5 5"/></g><g class="p-out"><circle r="7"/><circle r="2.500" class="f"/></g><circle class="p-pin" r="2"/></svg>`);
  private pbob = this.plumb.querySelector<SVGGElement>('.p-bob')!;
  private pin = this.plumb.querySelector<SVGGElement>('.p-in')!; private pout = this.plumb.querySelector<SVGGElement>('.p-out')!;
  private banner = h('div', { class: 'hang demo', hidden: true }, h('div', { class: 'slip', role: 'status' }, h('b', null, 'Demonstration in progress'), h('span', null, 'Press any key to take the Bodkin.')));
  private demoOn = false;
  private intro: HTMLElement | null = null; /** two players: the card waits until the mouse is caught, nobody reads it behind another one */ private due: WorldView | null = null;
  // the other player: a dot at the edge, a card while the chamber waits for them, an arrow to where they are
  private room: CoopState | null = null; private spot: MateSpot | null = null;
  private mateText = h('span'); private mate = h('div', { class: 'mate', hidden: true }, h('i'), this.mateText);
  /** a microphone that is on must be seen to be on */
  private vmic = h('span', { class: 'v' }, icon('mic'), h('span')); private vears = h('span', { class: 'v' }, icon('ears'), h('span')); private voices = h('div', { class: 'voices', hidden: true }, this.vmic, this.vears);
  private cardB = h('b'); private cardS = h('span'); private hold = h('div', { class: 'hang demo hold', hidden: true }, h('div', { class: 'slip', role: 'status' }, this.cardB, this.cardS));
  private far = h('span'); private tip = svg('<svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M-5 -8L8 0L-5 8L-2 0Z"/></svg>'); private arrow = h('div', { class: 'matearrow', hidden: true }, this.tip, this.far);
  /** the way to what the partner points at */
  private ring = svg('<svg viewBox="-12 -12 24 24" aria-hidden="true"><circle r="5.500"/><circle class="mid" r="1.200"/><path d="M7.500 -4.500L11.500 0L7.500 4.500"/></svg>'); private look = h('div', { class: 'matearrow pointed', hidden: true }, this.ring);
  /** two players: the restart key must be held. A tap only says so */
  private rkey = h('kbd'); private rbar = h('i'); private again = h('div', { class: 'prompt again', role: 'status' }, this.rkey, h('span', null, 'Hold to start the chamber again, for both of you'), this.rbar); private againFor = 0;
  // plumb pendulum
  private ang = 0; private vel = 0; private q = new Quaternion(); private v = new Vector3(); private pos = new Vector3();
  // stuck detection
  private quiet = 0; private nudgeFor = 0; private seen = new Set<string>();
  private queue: { line: StoryLine; text: string; left: number }[] = [];

  constructor(private s: Settings) {
    let d = '';
    for (let a = 0; a < 360; a += 15) { const r = a * Math.PI / 180, i = a % 90 ? 41 : 37; d += `M${(44 * Math.sin(r)).toFixed(2)} ${(44 * Math.cos(r)).toFixed(2)}L${(i * Math.sin(r)).toFixed(2)} ${(i * Math.cos(r)).toFixed(2)}`; }
    this.plumb.querySelector('.p-ticks')!.setAttribute('d', d);
    this.el = h('div', { class: 'hud' }, this.vig, this.from, this.cross, this.why, this.prompt, this.plumb, this.nudge, this.mate, this.voices, this.arrow, this.look, this.banner, this.hold, this.again, this.toasts);
  }

  start(w: WorldView): void {
    this.world = w; this.shotT = 0; this.againFor = 0; this.quiet = 0; this.nudgeFor = 0; this.seen.clear(); this.vel = 0; this.ang = 0;
    this.queue = []; this.paintSub(); this.toasts.replaceChildren(); this.waiting = [];
    const fixed = w.def.fixedRifts ?? {}, gun = this.gun(w);
    this.halves[0].classList.toggle('off', !fires(gun, 'a') && !fixed.a);
    this.halves[1].classList.toggle('off', !fires(gun, 'b') && !fixed.b); this.halves.forEach(g => g.classList.remove('theirs'));
    this.cross.classList.toggle('nogun', gun === 'none');
    this.plumb.classList.toggle('on', !!w.def.riftGravity);
    if (this.room) this.due = w; else if (!this.demoOn) this.card(w);
  }
  /** the game is playing itself: say so, and keep everything that addresses the player out of the way */
  demo(on: boolean): void {
    this.demoOn = on; this.banner.hidden = !on; this.quiet = 0; this.nudgeFor = 0;
    if (on) { this.intro?.remove(); this.intro = null; }
  }
  get isDemo(): boolean { return this.demoOn; }
  private gun(w: WorldView): Gun { return (this.room ? w.gun : null) ?? w.def.gun ?? 'both'; }
  coop(s: CoopState | null): void {
    this.room = s; this.el.classList.toggle('duo', !!s); this.mate.hidden = !s; this.voices.hidden = !s?.voice; if (!s) { this.hold.hidden = this.arrow.hidden = this.look.hidden = true; this.spot = this.mark = null; return; }
    for (const e of [this.mate, this.arrow, this.look]) { e.classList.toggle('c0', s.slot === 1); e.classList.toggle('c1', s.slot === 0); }
  }
  private mark: MateSpot | null = null; mateSpot(s: MateSpot | null, mark: MateSpot | null): void { this.spot = s; this.mark = mark; }
  /** an arrow at the edge towards something out of sight, on an ellipse: the corners belong to other things. False = it is in sight */
  private edge(el: HTMLElement, tip: Element, s: MateSpot | null, rx: number, ry: number): boolean {
    const out = !!s && (s.behind || Math.abs(s.x) > 0.97 || Math.abs(s.y) > 0.97); if (el.hidden === out) el.hidden = !out; if (!out) return false;
    const W = this.el.clientWidth, H = this.el.clientHeight, a = Math.atan2((s!.behind ? 0.6 - s!.y : -s!.y) * H, s!.x * W), k = 1 / Math.hypot(Math.cos(a) / (W * rx), Math.sin(a) / (H * ry)); // straight behind = down, without trembling
    el.style.transform = `translate(${(W / 2 + Math.cos(a) * k).toFixed(1)}px, ${(H / 2 + Math.sin(a) * k).toFixed(1)}px)`; (tip as SVGElement).style.transform = `rotate(${(a * 180 / Math.PI).toFixed(1)}deg)`; return true;
  }
  private duo(w: WorldView): void {
    const r = this.room; if (!r) return; const m = w.mate, lost = r.phase === 'lost', gone = !r.mate || r.holding === 'away', say = (e: Element, t: string) => { if (e.textContent !== t) e.textContent = t; };
    say(this.mateText, lost ? 'Reconnecting…' : r.left ? 'Nobody here' : gone ? 'Partner, no connection' : m?.here && m.away ? 'Partner, in the menu' : r.voice?.mate && !r.voice.mate.mic && r.voice.line === 'on' ? 'Partner, microphone off' : r.voice?.silent ? 'Partner, click to hear them' : r.ping > SLOW ? `Partner, ${Math.round(r.ping / 10) * 10} ms` : 'Partner');
    this.mate.classList.toggle('gone', lost || gone); this.mate.classList.toggle('slow', !lost && !gone && r.ping > SLOW);
    const v = r.voice; this.mate.classList.toggle('talks', !!v && v.talks && v.ears); if (v) for (const [e, what] of [[this.vmic, 'mic'], [this.vears, 'ears']] as const) {
      const on = isOn(v, what), t = on ? '' : what === 'mic' && v.mic === 'missing' ? 'none' : keyName(this.s.keys[what]); e.classList.toggle('off', !on); say(e.lastElementChild!, t); }
    const card = lost ? ['Reconnecting…', 'The chamber waits.'] : r.left ? ['Your partner has left.', 'The invite link in the menu still works.'] : r.holding === 'away' ? ['Your partner lost the connection.', 'The chamber waits.'] : r.holding === 'loading' ? ['Your partner is still loading', '']
      : m?.here && !w.complete && w.inLift?.('me') && !w.inLift('mate') ? ['Waiting for your partner', 'The lift takes both of you or nobody.'] : null;
    if (this.hold.hidden === !!card) this.hold.hidden = !card; if (card) { say(this.cardB, card[0]); say(this.cardS, card[1]); this.cardS.hidden = !card[1]; }
    // a partner's rift that stands is worth knowing about; one that does not is none of this player's business
    const g = this.gun(w), fixed = w.def.fixedRifts ?? {};
    (['a', 'b'] as const).forEach((id, i) => { const mine = fires(g, id), c = this.halves[i].classList, theirs = !mine && !fixed[id]; c.toggle('theirs', theirs && w.rifts[id].open); c.toggle('off', theirs && !w.rifts[id].open); if (!mine) c.remove('none'); });
    this.cross.classList.toggle('nogun', g === 'none');
    const s = this.spot, there = !lost && !gone; if (this.edge(this.arrow, this.tip, there && s && s.dist > 2 ? s : null, 0.44, 0.38)) say(this.far, `${Math.round(s!.dist)} m`);
    this.edge(this.look, this.ring, there ? this.mark : null, 0.36, 0.29);
  }
  stop(): void { this.world = this.due = null; this.spot = this.mark = null; this.intro?.remove(); this.intro = null; this.queue = []; this.paintSub(); }

  /** co-op: the guns change hands from chamber to chamber */
  private hands(w: WorldView): HTMLElement | null {
    const g = this.room && (w.def as Partial<CoopState['levels'][number]>).coop?.guns; return g ? h('p', { class: 'in-hold' }, holds(g[w.slot], g[1 - w.slot])) : null;
  }
  /** chamber intro: a form lowered into view on the plumb line, then hoisted away */
  private card(w: WorldView): void {
    this.intro?.remove();
    const d = w.def, el = this.intro = h('div', { class: 'hang intro' }, h('div', { class: 'slip' },
      h('span', { class: 'bignum' }, two(d.index)),
      h('div', { class: 'in-main' }, h('h1', null, d.title), h('p', { class: 'tag' }, d.tagline), this.hands(w) ?? h('p', { class: 'in-foot' }, `Act ${ACTS[d.theme.act].num}, ${ACTS[d.theme.act].name}`))));
    this.el.append(el);
    const done = () => { if (this.intro === el) this.intro = null; el.remove(); };
    if (reduced()) { el.animate([{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.92 }, { opacity: 0 }], { duration: 4200 }).onfinish = done; return; }
    el.animate([
      { transform: 'translateY(-105%) rotate(0deg)', easing: 'cubic-bezier(.2,.75,.3,1)' },
      { transform: 'translateY(0) rotate(.9deg)', offset: 0.15, easing: 'ease-in-out' }, { transform: 'translateY(0) rotate(-.55deg)', offset: 0.27, easing: 'ease-in-out' },
      { transform: 'translateY(0) rotate(.25deg)', offset: 0.39, easing: 'ease-in-out' }, { transform: 'translateY(0) rotate(0deg)', offset: 0.5 },
      { transform: 'translateY(0) rotate(0deg)', offset: 0.88, easing: 'cubic-bezier(.6,0,.9,.4)' }, { transform: 'translateY(-105%) rotate(0deg)' }], { duration: 4600 }).onfinish = done;
  }

  update(dt: number, hintOpen: boolean, seen = true): void {
    const w = this.world; if (!w) return; if (this.due && seen) { this.due = null; this.card(w); }
    this.messages(dt); const p = w.player, set = (e: Element, c: string, on: boolean) => { if (e.classList.contains(c) !== on) e.classList.toggle(c, on); };
    set(this.halves[0], 'set', w.rifts.a.open); set(this.halves[1], 'set', w.rifts.b.open);
    set(this.cross, 'bad', !p.aimOk);
    const some = p.aimOk; set(this.halves[0], 'none', some && p.aim.a !== 'ok'); set(this.halves[1], 'none', some && p.aim.b !== 'ok');
    this.duo(w);
    set(this.cross, 'hold', !!p.holding);
    set(this.cross, 'gone', p.dead);

    const at = p.holding ?? p.useTarget, ent = at ? w.entities.get(at) : undefined, type = ent?.type, id = ent?.def.type === 'pedestal' && ent.on && !ent.def.hold ? null : at; // pressed for good: nothing left to offer
    set(this.prompt, 'on', !!id && !p.dead && !this.demoOn);
    if (id) {
      const text = p.holding ? 'Let go' : USE[type ?? ''] ?? 'Use', k = keyName(this.s.keys.use);
      if (this.ptext.textContent !== text) this.ptext.textContent = text;
      if (this.pkey.textContent !== k) this.pkey.textContent = k;
    }
    this.againFor -= dt; set(this.again, 'on', this.againFor > 0);
    this.vig.style.opacity = String(p.dead ? 1 : clamp((1 - p.health) * 1.15, 0, 1));

    if (this.shotT > 0 || this.from.style.opacity !== '0') {
      this.shotT = p.dead ? 0 : Math.max(0, this.shotT - dt); w.camera(this.pos, this.q);
      this.v.copy(this.shotAt).sub(this.pos).applyQuaternion(this.q.invert());
      this.from.style.transform = `rotate(${(Math.atan2(this.v.x, -this.v.z) * 180 / Math.PI).toFixed(1)}deg)`;
      this.from.style.opacity = String(clamp(this.shotT / 0.5, 0, 1));
    }

    if (w.def.riftGravity) {
      w.camera(this.pos, this.q);
      this.v.set(0, -1, 0).applyQuaternion(this.q.invert());
      const len = Math.hypot(this.v.x, this.v.y), want = Math.atan2(this.v.x, -this.v.y);
      const diff = Math.atan2(Math.sin(want - this.ang), Math.cos(want - this.ang));
      if (reduced()) { this.ang = want; this.vel = 0; } else {
        const st = Math.min(dt, 0.04), pull = 90 * clamp(len * 1.6, 0.05, 1);
        this.vel += (diff * pull - this.vel * 7) * st; this.ang += this.vel * st;
      }
      this.pbob.setAttribute('transform', `rotate(${(-this.ang * 180 / Math.PI).toFixed(2)}) scale(1 ${Math.max(0.2, len).toFixed(3)})`);
      const flat = clamp((0.45 - len) / 0.2, 0, 1);
      this.pbob.style.opacity = String(1 - flat);
      this.pin.style.opacity = String(this.v.z < 0 ? flat : 0); this.pout.style.opacity = String(this.v.z > 0 ? flat : 0);
    }

    // a quiet word after a while without anything new happening
    if (!this.demoOn) this.quiet += dt;
    this.nudgeFor -= dt;
    if (this.s.hintsAuto && !hintOpen && !w.complete && this.quiet > 100) { this.nudgeFor = 14; this.quiet = -80; this.nudgeKey.textContent = keyName(this.s.keys.hint); }
    set(this.nudge, 'on', this.nudgeFor > 0 && !hintOpen);
  }
  tickSubtitle(dt: number): void {
    const head = this.queue[0];
    if (head && (head.left -= dt) <= 0) { this.queue.shift(); this.paintSub(); }
  }
  progress(): void { this.quiet = Math.min(this.quiet, 0); this.nudgeFor = 0; }

  events(ev: SimEvent[]): void {
    for (const e of ev) {
      if (e.t === 'shoot') { this.kick(e.rift === 'a' ? 0 : 1, e.ok); if (e.why) this.explain(e.why); }
      else if (e.t === 'riftClose' && e.moved) this.tell('The surface moved. That rift is closed');
      else if (e.t === 'gravity' && e.by === 'field' && e.down.y < -0.9) this.tell('Down is down again');
      else if (e.t === 'shot') { this.shotAt.copy(e.via ?? e.from); this.shotT = 0.8; }
      else if (e.t === 'toast') this.toast(e.text);
      else if (e.t === 'checkpoint' || (e.t === 'signal' && e.on && e.type !== 'trigger')) { if (!this.seen.has(e.id)) { this.seen.add(e.id); this.progress(); } }
    }
  }
  private explain(why: Aim): void {
    this.why.getAnimations().forEach(a => a.cancel()); if (why !== 'ok') this.tell(WHY[why]);
  }
  private tell(text: string): void {
    this.why.getAnimations().forEach(a => a.cancel()); this.why.textContent = text;
    this.why.animate([{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: 900 + text.length * 22 });
  }
  private kick(i: number, ok: boolean): void {
    const s = i ? 1 : -1;
    this.halves[i].animate(ok ? [{ transform: `translateX(${s * 7}px)` }, { transform: 'none' }]
      : [{ transform: `translateX(${s * 5}px)` }, { transform: `translateX(${-s * 2}px)` }, { transform: `translateX(${s * 3}px)` }, { transform: 'none' }], { duration: ok ? 220 : 260, easing: 'ease-out' });
  }

  /** one thing at a time: a message waits for the card, a moment for a voice, and for the message before it */
  private waiting: { text: string; t: number }[] = []; private shown = 9;
  toast(text: string, now = false): void { this.waiting.push({ text, t: now ? 9 : 0 }); if (now) this.shown = 9; }
  restart(part: number): void { this.rbar.style.transform = `scaleX(${part.toFixed(3)})`; if (part) { this.againFor = 1.6; this.rkey.textContent = keyName(this.s.keys.restart); } }
  private messages(dt: number): void {
    this.shown += dt; const m = this.waiting[0]; if (!m) return; m.t += dt;
    if ((!this.intro && !this.due || m.t > 5) && (!this.queue.length || m.t > 2.5) && this.shown > 3) { this.waiting.shift(); this.shown = 0; this.show(m.text); }
  }
  /** lessons (./lessons.ts) stand where the messages do, and behind them. `over`: a voice may go on meanwhile; `now`: it cannot wait, only a message that has just come up is left alone */
  silent(over: boolean, now = false): boolean { return now ? !this.toasts.childElementCount || this.shown > 1.5 : !this.intro && !this.due && !this.waiting.length && (over || !this.queue.length) && !this.toasts.childElementCount; }
  lesson(text: string): HTMLElement { this.shown = 0; return this.show(text, true); }
  unlesson(el: Element): void { el.classList.add('out'); setTimeout(() => el.remove(), 400); }
  private show(text: string, stay = false): HTMLElement {
    const g = this.world ? this.gun(this.world) : 'both'; // {fire}: the buttons that do something in these hands
    text = text.replace(/\{(\w+)\}/g, (all, k, at: number) => k === 'fire' ? `${!at || /[.?:] $/.test(text.slice(0, at)) ? g === 'both' ? 'L' : 'E' : g === 'both' ? 'l' : 'e'}${g === 'both' ? 'eft or right mouse' : 'ither mouse button'}` : k in this.s.keys ? keyName(this.s.keys[k as keyof Settings['keys']]) : all);
    const el = h('p', null, text);
    this.toasts.append(el);
    while (this.toasts.childElementCount > 1) this.toasts.firstElementChild!.remove();
    if (!stay) setTimeout(() => this.unlesson(el), 3200 + text.length * 45); return el;
  }

  subtitle(line: StoryLine, seconds: number): void {
    // long lines are split at sentence ends and timed by length
    const parts: string[] = [];
    for (const s of line.text.match(/[^.!?]+[.!?]+["”’]?\s*|[^.!?]+$/g) ?? [line.text]) {
      if (parts.length && (parts.at(-1)! + s).length <= 118) parts[parts.length - 1] += s; else parts.push(s);
    }
    const total = line.text.length || 1, dur = Math.max(seconds, 1.4);
    this.queue = parts.map((t, i) => ({ line, text: t.trim(), left: dur * t.length / total + (i === parts.length - 1 ? 0.35 : 0) }));
    this.paintSub();
  }
  clearSubtitle(): void { this.queue = []; this.paintSub(); }
  paintSub(): void {
    const q = this.queue[0];
    if (!q || !this.s.subtitles) { this.subs.replaceChildren(); return; }
    this.subs.replaceChildren(h('p', { class: q.line.speaker === 'PLUMB' ? 'plumbsays' : 'syssays' }, h('b', null, q.line.speaker === 'PLUMB' ? 'PLUMB' : 'System'), h('span', null, q.text)));
  }
}
