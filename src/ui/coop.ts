// Two players: the room and its invite link, the chambers for two, and the pause menu while a chamber goes on.
import './coop.css';
import type { CoopState, Settings } from '../render/contracts';
import type { Gun, LevelDef, Slot } from '../level/types';
import type { WorldView } from '../sim/state';
import { clock, h, sound, svg, two } from './dom';
import { logo } from './logo';
import { menu, needBoth, sheet, type Screen } from './screens';
import { voiceRow, type Switch } from './voice';

/** a round trip slower than this is worth a word, ms */
export const SLOW = 180;
const COLOUR = ['mint', 'coral'] as const, NOTCH = ['Mint, one notch in the rim', 'Coral, two notches in the rim'];
const HANDS: Record<Gun, string> = { a: 'mint', b: 'coral', both: 'both rifts', none: 'none' };
/** who fires what, in one sentence */
export const holds = (mine: Gun, theirs: Gun) => `You hold ${mine === 'none' ? 'no rift' : HANDS[mine]}, your partner ${theirs === mine ? `${HANDS[theirs]} too` : theirs === 'both' ? 'both' : HANDS[theirs]}.`;
const ms = (ping: number) => `${Math.round(ping / 10) * 10} ms`;

/** a rift with the notches that tell the two apart without colour */
const rift = (slot: Slot) => svg(`<svg class="crift c${slot ? 1 : 0}" viewBox="0 0 44 56" aria-hidden="true"><ellipse cx="22" cy="28" rx="14" ry="24"/><path d="${slot ? 'M36 23.500h6M36 32.500h6' : 'M8 28H2'}"/></svg>`);

/** Clipboard, or the old way where a page may not use it */
export async function copy(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* no permission or no https: go on below */ }
  const t = h('textarea', { readonly: true, style: 'position:fixed;left:-99px;top:0;opacity:0' }), had = document.activeElement as HTMLElement | null; t.value = text;
  document.body.append(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* stays false */ }
  t.remove(); had?.focus({ preventScroll: true }); return ok;
}
/** menu line that copies the link and says so in its own note */
export const copyLine = (link: () => string, note: string, major = false) => {
  let t = 0; const el: HTMLElement = menu([{ label: 'Copy invite link', note, major, act: () => void copy(link()).then(ok => {
    const n = el.querySelector('.note')!; n.textContent = ok ? 'Copied. Now send it' : 'That did not work. Select the link and copy it'; n.classList.toggle('said', ok);
    clearTimeout(t); t = window.setTimeout(() => { n.textContent = note; n.classList.remove('said'); }, 5000);
  }) }]).firstElementChild as HTMLElement;
  el.querySelector('.note')!.setAttribute('role', 'status'); return el;
};

/** what the line to the other one is like, in words and in bars */
const line = (s: CoopState): [bars: number, text: string] => s.phase === 'lost' ? [0, 'Reconnecting…'] : !s.mate ? [0, s.phase === 'waiting' ? 'Waiting for the other player' : 'No connection. Their place is kept.']
  : !s.ping ? [3, 'Connected'] : s.ping < 90 ? [3, `Good connection, ${ms(s.ping)}`] : s.ping <= SLOW ? [2, `Fair connection, ${ms(s.ping)}`] : [1, `Slow connection, ${ms(s.ping)}`];

/** the two places side by side */
function places(slot: Slot): { el: HTMLElement; set(s: CoopState): void } {
  const other = (1 - slot) as Slot, bars = h('i', { class: 'bars', 'aria-hidden': 'true' }, h('b'), h('b'), h('b')), say = h('span'), theirs = h('div', { class: `place c${other}` }, rift(other), h('div', null, h('h2', null, 'Partner'), h('p', null, NOTCH[other]), h('p', { class: 'pl-line', role: 'status' }, bars, say)));
  return {
    el: h('div', { class: 'places' }, h('div', { class: `place c${slot}` }, rift(slot), h('div', null, h('h2', null, 'You'), h('p', null, NOTCH[slot]), h('p', { class: 'pl-line' }, 'Both mouse buttons fire it'))), theirs),
    set(s) {
      const [n, text] = line(s); if (say.textContent !== text) say.textContent = text;
      bars.dataset.n = String(n); bars.hidden = !s.mate || s.phase === 'lost'; theirs.classList.toggle('empty', !s.mate); theirs.classList.toggle('wait', s.phase === 'waiting' && !s.mate);
    },
  };
}

/** the ten, all open. `here` = id of the chamber behind the menu */
function grid(s: CoopState, play: (id: string) => void, here?: string): { el: HTMLElement; focus: HTMLElement | null; set(s: CoopState): void } {
  const marks = new Map<string, HTMLElement>();
  const cells = s.levels.map(l => {
    const mark = h('span', { class: 'best' }), b = h('button', { type: 'button', class: `cell${l.id === here ? ' here' : ''}`, 'aria-current': l.id === here ? 'true' : null, 'data-both': '' },
      h('span', { class: 'num' }, two(l.index)), h('span', { class: 'ttl' }, l.title), h('span', { class: 'tag' }, l.id === here ? 'You are here.' : l.tagline), mark);
    b.addEventListener('click', () => { sound('click'); play(l.id); });
    marks.set(l.id, mark); return b;
  });
  const set = (n: CoopState) => n.levels.forEach((l, i) => { const m = marks.get(l.id), d = n.done.includes(l.id), t = d ? 'Finished' : 'Not yet finished'; if (!m || m.textContent === t) return; m.textContent = t; cells[i]?.classList.toggle('done', d); });
  set(s); const i = s.levels.findIndex(l => here ? l.id === here : !s.done.includes(l.id));
  return { el: h('div', { class: 'cells' }, cells.length ? cells : h('p', { class: 'hint' }, 'No chambers on file yet.')), focus: cells[Math.max(0, i)] ?? null, set };
}

/** for people who got only the code. A pasted link works as well */
function codeRow(label: string, join: (code: string) => void, own: () => string): HTMLElement {
  const i = h('input', { type: 'text', class: 'codein', id: 'coop-code', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', 'aria-describedby': 'coop-code-n' }), b = h('button', { type: 'submit', class: 'plain', disabled: true }, 'Join'), note = h('span', { class: 'hint', id: 'coop-code-n', role: 'status' });
  const tell = () => { const mine = i.value.length === 6 && i.value === own(); b.disabled = i.value.length !== 6 || mine; note.textContent = mine ? 'That is this room. The other player needs it.' : 'Six characters. The whole link works too.'; };
  i.addEventListener('input', () => {
    const at = i.selectionStart ?? 9, all = i.value, linked = /[?&#]join=([a-z0-9]{6})/i.exec(all)?.[1], v = (linked ?? all.replace(/[^a-z0-9]/gi, '').slice(0, 6)).toUpperCase();
    if (v !== all) { i.value = v; i.setSelectionRange(Math.min(at, v.length), Math.min(at, v.length)); } tell();
  });
  const f = h('form', { class: 'ctl codeform' }, i, b, note);
  f.addEventListener('submit', e => { e.preventDefault(); if (b.disabled) return; sound('click'); join(i.value); });
  tell(); return h('div', { class: 'row' }, h('label', { for: 'coop-code' }, label), f);
}

const WHY: Record<NonNullable<CoopState['why']>, [string, string]> = {
  unknown: ['This room is closed.', 'Ask for a new link.'], full: ['This room already has two players.', 'Ask for a new link, or open a room of your own.'],
  version: ['The game was updated.', 'Both of you need the same version.'], busy: ['The game server is full.', 'Try again in a minute.'], offline: ['No connection to the game server.', 'Playing alone still works.'],
  replaced: ['You are playing in another tab.', 'It goes on there. This one can be closed.'],
};

export interface Lobby extends Screen { room(s: CoopState): void }
export interface RoomActs {
  play(id: string): void; open(): void; join(code: string): void; leave(): void; sub(what: 'settings' | 'controls'): void;
  /** a phone or a tablet: no keyboard, no mouse */ hand: boolean; /** came by a link or a code */ guest(): boolean; /** of this room, or of the one that did not open */ code(): string;
  /** the invited player says yes */ enter(): void;
  /** microphone or partner's voice, on or off */ voice(what: Switch): void; conf: Settings;
  /** the screen was built anew: hand the keyboard to it */ took(focus: HTMLElement | null): void;
}
type Face = 'door' | 'connecting' | 'failed' | 'waiting' | 'together';

export function lobby(first: CoopState, o: RoomActs): Lobby {
  const el = h('div', { class: 'lobby' });
  let s = first, face: Face | null = null, shown = '', armed = 0, focus: HTMLElement | null = null, held: HTMLElement | null = null, paint: (() => void) | null = null, body: HTMLElement | null = null;
  const pick = (): Face => s.phase === 'invited' ? 'door' : s.phase === 'lost' ? face && face !== 'connecting' && face !== 'failed' ? face : s.mate ? 'together' : 'waiting' : s.phase;

  const leave = h('button', { type: 'button', class: 'backbtn' });
  const calm = () => { clearTimeout(armed); armed = 0; leave.classList.remove('armed'); leave.textContent = face === 'waiting' || face === 'together' ? 'Leave' : 'Back'; };
  /** a room with a link that was sent, or with somebody in it, is not left by one stray Esc */
  const back = () => {
    if (armed || (face !== 'waiting' && face !== 'together')) { calm(); o.leave(); return; }
    leave.textContent = 'Really leave?'; leave.classList.add('armed'); armed = window.setTimeout(calm, 4000);
  };
  leave.addEventListener('click', () => { sound('back'); back(); });

  const extras = () => h('span', { class: 'extras' }, (['settings', 'controls'] as const).map(w => { const b = h('button', { type: 'button', class: 'plain' }, w === 'settings' ? 'Settings' : 'Controls'); b.addEventListener('click', () => { sound('click'); o.sub(w); }); return b; }));
  const lead = (text: string) => h('div', { class: 'lead lead-row' }, h('p', null, text), extras());
  const page = (cls: string, keys: string, ...kids: (Node | null)[]) => { const e = sheet(`${cls} s-coop`, 'Play together', 'Play together', 'D/2', keys, ...kids); e.querySelector('.head')!.prepend(leave); return e; };
  const what = () => `A puzzle game for two. One of you holds the mint rift, the other the coral one. What goes into one comes out of the other.`;

  const FACES: Record<Face, () => HTMLElement> = {
    door() {
      paint = null; const go = o.hand ? menu([{ label: 'Join', note: 'here, all the same', act: () => o.enter() }]) : menu([{ label: 'Join', note: 'on the machine you want to play on', major: true, act: () => o.enter() }]);
      if (o.hand) go.prepend(copyLine(() => s.link, 'for the computer', true));
      const e = sheet('s-title s-door', 'Invitation', null, 'D/1', o.hand ? '' : 'Enter to join', h('h1', { class: 'logo-wrap' }, logo({ animated: true, line: 300 })),
        h('div', { class: 'door-t' }, h('p', { class: 'door-h' }, 'You are invited to play.'), h('p', null, what()), h('p', { class: 'door-y' }, rift(0), rift(1), 'It takes a keyboard, a mouse and both of you.'), s.voice && !o.hand ? h('p', { class: 'door-v' }, 'You will hear each other. After Join your browser asks for the microphone.') : null, o.hand ? h('p', { class: 'door-c' }, 'Open this link on a computer, or choose Play together there and type ', h('b', null, s.code), '.') : null), h('div', { class: 'door-b' }, go));
      focus = go.firstElementChild as HTMLElement; return e;
    },
    connecting() {
      paint = null; focus = leave;
      return page('s-mid', 'Esc to go back', h('p', { class: 'lead' }, what()), h('div', { class: 'big' }, h('p', { class: 'big-h', role: 'status' }, o.guest() ? 'Finding the room…' : 'Opening a room…'), h('i', { class: 'seek', 'aria-hidden': 'true' })));
    },
    failed() {
      paint = null; const why = s.why ?? 'offline', [a, b] = WHY[why], code = o.code(), mine = { label: 'Open a room', note: 'and invite someone', act: () => o.open() }, again = { label: 'Try again', act: () => code && o.guest() ? o.join(code) : o.open() };
      /** the glue takes a used invitation out of the address: put it back, or the new page would not know where to go */
      const reload = () => { if (code && o.guest()) { const u = new URL(location.href); u.searchParams.set('join', code); history.replaceState(null, '', u); } location.reload(); };
      const m = menu([...(why === 'version' ? [{ label: 'Reload the page', act: reload }] : why === 'unknown' || why === 'replaced' ? [mine] : why === 'full' ? [again, mine] : [again]).map((i, n) => ({ ...i, major: !n })), { label: 'Back to the menu', act: () => o.leave() }]);
      focus = m.firstElementChild as HTMLElement;
      return page('s-mid', 'Arrows and Enter, Esc to go back', h('p', { class: 'lead' }, what()), h('div', { class: 'big' }, h('p', { class: 'big-h', role: 'alert' }, a), h('p', { class: 'big-p' }, b)), m, why === 'version' || why === 'replaced' ? null : codeRow('Another code', c => o.join(c), () => ''));
    },
    waiting() {
      const p = places(s.slot), link = h('p', { class: 'invite' }), code = h('p', { class: 'code' }), cp = copyLine(() => s.link, 'and send it to one person', true), v = voiceRow(o.conf, o.voice);
      paint = () => { p.set(s); v.set(s); if (link.textContent !== s.link) link.textContent = s.link; if (code.textContent !== s.code) code.textContent = s.code; };
      focus = cp;
      return page('s-mid', 'Enter to copy the link, Esc to leave', lead('One rift is a mark on a wall. Two are a door.'), p.el, v.el,
        h('div', { class: 'row r-link' }, h('span', { class: 'rl' }, 'Invite link'), h('div', { class: 'ctl' }, link)), h('nav', { class: 'menu' }, cp),
        h('div', { class: 'row r-code' }, h('span', { class: 'rl' }, 'Or only the code'), h('div', { class: 'ctl' }, code, h('span', { class: 'hint' }, 'They open the game, choose Play together and type it in.'))),
        codeRow('Join another room', c => o.join(c), () => s.code));
    },
    together() {
      const p = places(s.slot), v = voiceRow(o.conf, o.voice), g = grid(s, o.play); paint = () => { p.set(s); v.set(s); g.set(s); }; focus = g.focus;
      return page('s-wide', 'Arrows to choose, Enter to go in, Esc to leave', lead('Either of you may choose a chamber. Both of you go.'), p.el, v.el,
        h('section', { class: 'act', 'aria-label': 'Chambers for two' }, h('div', { class: 'act-name' }, h('h2', null, 'Chambers for two'), h('p', null, 'All of them are open.')), g.el));
    },
  };
  const took = () => { if (el.isConnected) o.took(focus); };
  const update = () => {
    const f = pick();
    const id = [f, f === 'door' ? 0 : s.slot, s.levels.length, f === 'failed' && s.why].join(), fresh = id !== shown;
    if (fresh) { const was = face; face = f; shown = id; held = null; const e = FACES[f](); body = e.querySelector('.body'); if (!was) e.classList.add('enter'); el.replaceChildren(e); calm(); }
    paint?.();
    const lost = s.phase === 'lost' && f !== 'door';
    if (body && lost !== body.inert) {
      if (lost) held = document.activeElement instanceof HTMLElement && body.contains(document.activeElement) ? document.activeElement : focus;
      body.inert = lost; el.querySelector('.lostcard')?.remove();
      if (lost) { body.after(h('div', { class: 'lostcard' }, h('div', { class: 'slip', role: 'status' }, h('b', null, 'Reconnecting…'), h('span', null, 'Your place in the room is kept.')))); focus = leave; } else focus = held?.isConnected ? held : focus;
      if (!fresh) took();
    }
    if (fresh) took();
  };
  update();
  return { el, back, get focus() { return focus; }, room(n) { s = n; update(); } };
}

/** from the pause menu: the same ten, while the chamber goes on behind them */
export function chambers(first: CoopState, play: (id: string) => void, back: () => void, here?: string): Screen {
  const g = grid(first, play, here), said = h('p', { class: 'lead', role: 'status' }), b = h('button', { type: 'button', class: 'backbtn' }, 'Back'); b.addEventListener('click', () => { sound('back'); back(); });
  const el = sheet('s-wide s-coop', 'Chambers for two', 'Chambers for two', 'D/2', 'Arrows to choose, Enter to go there, Esc to go back', said, h('section', { class: 'act' }, h('div'), g.el));
  el.querySelector('.head')!.prepend(b); const room = (s: CoopState) => { g.set(s); needBoth(el, s); const t = s.mate ? 'Both of you go. This run is not kept.' : 'Your partner is away. You choose again when both of you are here.'; if (said.textContent !== t) said.textContent = t; };
  room(first); return { el, back, focus: first.mate ? g.focus : b, room };
}

export function pause(world: WorldView | null, first: CoopState, act: { resume(): void; restart(): void; open(s: 'chambers' | 'settings' | 'controls'): void; leave(): void; voice(what: Switch): void; conf: Settings }): Screen {
  let s = first, el: HTMLElement | null = null; const d = world?.def, v = voiceRow(act.conf, act.voice), state = h('p', { class: 'pstat', role: 'status' });
  const set = (n: CoopState) => { s = n; v.set(n); const t = s.phase === 'lost' ? 'Reconnecting…' : s.holding === 'loading' ? 'Your partner is still loading.' : s.left ? 'Your partner has left. The invite link still works.' : s.holding === 'away' || !s.mate ? 'Your partner lost the connection.' : s.ping > SLOW ? `Your partner is on a slow line, ${ms(s.ping)}.` : 'Your partner is here.'; if (state.textContent !== t) state.textContent = t; if (el) needBoth(el, n); };
  const m = menu([
    { label: 'Resume', act: act.resume, major: true }, { label: 'Chambers for two', note: 'both of you go', both: true, act: () => act.open('chambers') }, { label: 'Restart chamber', note: 'for both of you', both: true, act: act.restart },
    { label: 'Settings', act: () => act.open('settings') }, { label: 'Controls', act: () => act.open('controls') }, { label: 'Leave', note: 'your partner stays behind', act: act.leave },
  ]);
  m.insertBefore(copyLine(() => s.link, 'if your partner lost it'), m.children[3]);
  el = sheet('s-narrow s-pause s-cpause', 'Menu', null, 'P/6', 'Esc to resume', h('div', { class: 'gut' }, d ? h('span', { class: 'bignum' }, two(d.index)) : null),
    h('header', { class: 'ptitle' }, h('h1', null, 'Not paused'), h('p', null, 'The chamber goes on while this is open.'), d && world ? h('p', { class: 'pstat' }, `${d.title}, ${clock(world.stats.time)} on the clock`) : null, state), v.el, m);
  set(s); return { el, back: act.resume, focus: m.firstElementChild as HTMLElement, room: set };
}

/** loading screen: first who holds what, then the rules that are new with two */
export const coopTips = (def: LevelDef, slot: Slot, mark: string): string[] => {
  const g = (def as Partial<CoopState['levels'][number]>).coop?.guns;
  return [...(g ? [holds(g[slot], g[1 - slot])] : []), 'One rift is a mark on a wall. Two are a door.', ...(g?.[slot] === 'both' ? ['Left fires mint, right fires coral.'] : g?.[slot] === 'none' ? [] : ['Both mouse buttons fire whatever you hold.']), `${mark} or the middle mouse button points at something. Your partner sees where.`,
    'The lift leaves when both of you stand in it.', 'You cannot take a cube out of your partner’s hands. They can put it down for you.', 'You cannot bump into each other. You can still be in the way.'];
};
