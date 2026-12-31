// Interface of Thinking with Rifts: createUi(root, callbacks). See UiApi in src/render/contracts.ts.
import { god } from '../god';
import './styles.css';
import type { CoopState, CreateUi, LevelBest, Progress, StoryLine, UiApi, UiCallbacks } from '../render/contracts';
import type { LevelDef } from '../level/types';
import type { SimEvent, WorldView } from '../sim/state';
import { caption, dark, light, veil } from './arrival';
import { backdrop } from './backdrop';
import * as C from './coop';
import { h, sound } from './dom';
import { Hints } from './hints';
import { Hud, type MateSpot } from './hud';
import { Lessons } from './lessons';
import { Nav } from './nav';
import * as S from './screens';
import { keyName, load, save } from './settings';
import { answer } from './voice';

/** What createUi returns on top of the shared contract. All of it is optional for the glue. */
export interface UiExtras {
  /** hints read in the current chamber, for LevelBest.hints (a demonstration counts as one more) */
  readonly hintsUsed: number;
  /** true when the player watched the ghost demonstration in this chamber */
  readonly demoUsed: boolean;
  /** true: a live level is drawn behind the menu, so the painted fallback goes away */
  setBackdrop(live: boolean): void;
  /** Pointer lock is watched through document.pointerLockElement. Pass a boolean to override, null to watch again */
  setLocked(locked: boolean | null): void;
  clearSubtitle(): void;
  /** the opening flight: close over the menu, then caption and note over the picture, then the light it ends in fades away */
  /** the station from outside; 'veil' and 'clear' darken the picture behind the credits and open it again */
  arrival(phase: 'dark' | 'fly' | 'land' | 'veil' | 'clear', act?: number): void;
  /** banner while the game plays the solution itself. May be set before or after startLevel; the menu, results and ending clear it */
  demo(on: boolean): void;
  /** co-op, every frame: where the partner is on the screen, see MateSpot. The HUD decides when an arrow is needed. null = no arrow */
  mateSpot(spot: MateSpot | null, /** what they point at */ mark?: MateSpot | null): void;
}

type Sub = 'chambers' | 'settings' | 'controls' | 'credits';

export const createUi = ((root: HTMLElement, cb: UiCallbacks): UiApi & UiExtras => {
  const conf = load(), nav = new Nav(), hud = new Hud(conf);
  let world: WorldView | null = null, levels: LevelDef[] = [], progress: Progress = { unlocked: 1, best: {} };
  let visible: UiApi['visible'] = 'menu', live = false, unlockedFor = 0;
  let lockOverride: boolean | null = new URLSearchParams(location.search).has('nolock') ? true : null;

  let room: CoopState | null = null, lobby: C.Lobby | null = null;
  /** the code this player came with, by link or by hand; '' = opened the room. A state that says `failed` knows no code */
  let asked = /[?&]join=([a-z0-9]{6})/i.exec(location.search)?.[1].toUpperCase() ?? '';

  const hints = new Hints(conf, () => cb.onDemo()), lessons = new Lessons(conf, hud);
  hud.el.append(hints.el);
  const back = backdrop(), stage = h('div', { class: 'stage' });
  const loose = h('span', null, 'The mouse is loose. The chamber is waiting.');
  const lock = h('button', { type: 'button', class: 'lock', hidden: true }, h('span', { class: 'lockcard' }, h('b', null, 'Click to resume'), loose));
  lock.addEventListener('click', () => { sound('click'); cb.onResume(); });
  root.classList.add('twr');
  root.replaceChildren(hud.el, lock, stage, hud.subs);

  // Everything is sized in rem. Growth is a little slower than the window, so 4K gets more air, not just bigger type.
  const touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
  const scale = () => {
    // an invitation is often opened on a phone first: there it is a page to read, not a game
    if (root.classList.contains('hand')) { document.documentElement.style.fontSize = `${Math.min(innerWidth / 26, innerHeight / (innerWidth > innerHeight ? 29 : 40)).toFixed(2)}px`; return; }
    const k = Math.min(innerWidth / 1280, innerHeight / 720);
    document.documentElement.style.fontSize = `${Math.min(Math.max(16 * Math.pow(k, 0.85), 12), innerWidth / 62, 60).toFixed(2)}px`;
  };
  scale(); addEventListener('resize', scale);

  let shown: S.Screen | null = null, load1: S.LoadingScreen | null = null;
  const show = (s: S.Screen | null, enter = false) => {
    shown = s;
    stage.replaceChildren(...(s ? [s.el] : []));
    root.classList.toggle('open', !!s);
    if (s && enter) s.el.classList.add('enter');
    nav.set(s?.el ?? null, s?.back ?? null, s?.focus);
  };
  const go = (v: UiApi['visible']) => {
    visible = v; root.dataset.screen = v;
    if (v !== 'loading') load1 = null;
    if (v !== 'game') { lock.hidden = true; unlockedFor = 0; }
    if (v !== 'menu') lobby = null;
    if (v === 'menu' && !live) { if (!back.isConnected) root.prepend(back); } else back.remove();
    hud.el.hidden = v !== 'game';
    if (v === 'menu' || v === 'results' || v === 'ending') hud.demo(false);
  };
  /** the menu has no level: it follows the chosen architecture */
  const menuLook = () => { if (conf.style === 'station') root.dataset.look = 'meridian'; else delete root.dataset.look; };
  const changed = () => { save(conf); if (!world) menuLook(); hud.paintSub(); cb.onSettings(conf); };

  const sub = (what: Sub, home: () => void) => show(
    what === 'chambers' ? S.chambers(levels, progress, i => cb.onPlay(i), home, { arrival: visible === 'menu' && conf.style === 'station' ? cb.onArrival : undefined, god, here: visible === 'pause' ? world?.def.index : undefined })
      : what === 'settings' ? S.settings(conf, changed, nav, home, !!room)
        : what === 'controls' ? S.controls(conf, home, room ? world?.gun ?? (room.slot ? 'b' : 'a') : undefined) : S.credits(home));
  const focusItem = (label: string) => [...stage.querySelectorAll<HTMLElement>('.item')].find(b => b.textContent?.startsWith(label))?.focus();
  const NAMES: Record<Sub, string> = { chambers: 'Chambers', settings: 'Settings', controls: 'Controls', credits: 'Credits' };
  const openRoom = () => { asked = ''; cb.onCoopOpen(); };
  const toLobby = (enter = false) => {
    if (!room) return;
    lobby = C.lobby(room, {
      play: id => cb.onCoopPlay(id), open: openRoom, join: code => { asked = code; cb.onCoopJoin(code); }, leave: () => cb.onCoopLeave(), enter: () => cb.onCoopEnter(), voice: w => cb.onVoice(w), conf, hand: touch, guest: () => !!asked || room?.slot === 1, code: () => room?.code || asked,
      sub: s => sub(s, () => { if (!lobby || !room) return; lobby.room(room); show(lobby); [...stage.querySelectorAll<HTMLElement>('.plain')].find(b => b.textContent === NAMES[s])?.focus(); }),
      took: f => { if (lobby && shown === lobby) nav.set(lobby.el, lobby.back ?? null, f); },
    });
    show(lobby, enter);
  };
  const home = (enter = false) => show(S.title(levels, progress, { play: i => cb.onPlay(i), open: s => sub(s, () => { home(); focusItem(NAMES[s]); }), together: openRoom }), enter);
  const paused = (enter = false) => show(room ? C.pause(world, room, {
    resume: () => cb.onResume(), restart: () => cb.onRestart(), leave: () => cb.onCoopLeave(), voice: w => cb.onVoice(w), conf,
    open: s => { const back = () => { paused(); focusItem(s === 'chambers' ? 'Chambers' : NAMES[s]); }; if (s === 'chambers') { if (room) show(C.chambers(room, id => cb.onCoopPlay(id), back, world?.def.id)); } else sub(s, back); },
  }) : S.pause(world, {
    resume: () => cb.onResume(), restart: () => cb.onRestart(), quit: () => cb.onQuitToMenu(),
    open: s => sub(s, () => { paused(); focusItem(NAMES[s]); }),
  }, keyName(conf.keys.restart)), enter);

  return {
    get settings() { return conf; },
    get visible() { return visible; },
    get hintsUsed() { return hints.used + (hints.demo ? 1 : 0); },
    get demoUsed() { return hints.demo; },

    showMenu(l, p) { menuLook(); levels = l; progress = p; world = null; hud.stop(); hints.close(true); go('menu'); if (room) toLobby(true); else home(true); },
    showLoading(def, f, what) {
      root.dataset.look = conf.style === 'station' ? 'meridian' : def.theme.look; // colours, see styles.css; def comes here as written, not yet in its style
      if (visible !== 'loading' || !load1) { hud.stop(); hints.close(true); go('loading'); load1 = S.loading(room ? C.coopTips(def, room.slot, keyName(conf.keys.mark)) : undefined); show(load1); }
      load1.set(def, f, what);
    },
    startLevel(w) {
      // restarting the same unfinished chamber keeps the hint count
      hints.start(w.def, world?.def.id === w.def.id && !world.complete, world?.stats.hints);
      root.dataset.look = w.def.theme.look; world = w; go('game'); show(null); hud.start(w); lessons.start(w); sound('intro');
    },
    update(dt) {
      if (visible === 'game' || visible === 'results' || visible === 'ending') hud.tickSubtitle(dt);
      if (visible !== 'game') return;
      const locked = lockOverride ?? !!document.pointerLockElement;
      hud.update(dt, hints.isOpen, locked); lessons.update(dt, locked, !!room, hints.isOpen); hints.update(dt, world); if (hints.isOpen !== 'hint' in root.dataset) { if (hints.isOpen) root.dataset.hint = ''; else delete root.dataset.hint; }
      unlockedFor = locked ? 0 : unlockedFor + dt;
      const need = unlockedFor > 0.4 && !hud.isDemo; // during a demonstration any click takes over
      if (lock.hidden === need) { lock.hidden = !need; nav.set(need ? lock.parentElement : null, null, need ? lock : null); if (!need) lock.blur(); }
    },
    onEvents(ev: SimEvent[]) { hud.events(ev); lessons.events(ev); },
    subtitle(line: StoryLine, seconds: number) { hud.subtitle(line, seconds); },
    clearSubtitle() { hud.clearSubtitle(); },
    demo(on) { if (on) hints.close(true); hud.demo(on); },
    pause(on) {
      if (on) { if (visible === 'pause') return; go('pause'); paused(true); } else if (visible === 'pause') { go('game'); show(null); }
    },
    hint() { if (visible === 'game' && world && !world.complete && !hud.isDemo) { hints.press(); hud.progress(); lessons.did('hint'); } },
    results(w: WorldView, best: LevelBest | null, hasNext: boolean) {
      world = w; hud.stop(); hints.close(true); go('results'); sound('results');
      const next = (room?.levels ?? levels).find(l => l.index === w.def.index + 1) ?? null;
      show(S.results(w, room ? (w.stats.hints ?? []).reduce((a, b) => a + b, 0) : hints.used, hints.demo, best, next, hasNext, { next: () => cb.onNext(), again: () => cb.onRestart(), quit: () => cb.onQuitToMenu() }, room ? { lobby: () => cb.onQuitToMenu(), leave: () => cb.onCoopLeave(), invite: C.copyLine(() => room?.link ?? '', 'the chambers wait here'), now: room } : undefined), true);
    },
    arrival(phase, act) {
      if (phase === 'veil' || phase === 'clear') { veil(root, phase === 'veil'); return; }
      if (phase === 'land') { stage.replaceChildren(); light(root); return; }
      hud.stop(); hints.close(true); go('ending'); show(null); root.dataset.screen = 'arrival'; stage.replaceChildren(...(phase === 'dark' ? dark() : caption(act)));
    },
    finale(prompt) {
      hud.stop(); hints.close(true); go('ending'); show(null); root.dataset.screen = 'finale';
      stage.replaceChildren(...(prompt ? [h('span', { class: 'aim' }), h('p', { class: 'choose' }, prompt)] : []));
    },
    ending(p) {
      progress = p; hud.stop(); go('ending');
      const end = (enter = false) => show(S.ending(levels, p, () => cb.onQuitToMenu(), () => sub('chambers', () => end())), enter);
      end(true);
    },
    toast(t, now) { hud.toast(t, now); },
    voice(what) { if (!room?.voice) return; cb.onVoice(what); lessons.did('voice'); hud.toast(answer(room.voice, what), true); },
    restartHold(part) { hud.restart(part); },
    coop(state) {
      const was = room; room = state; const hand = touch && state?.phase === 'invited'; if (hand !== root.classList.contains('hand')) { root.classList.toggle('hand', hand); scale(); } hud.coop(state); hints.coop = !!state; loose.textContent = `The mouse is loose. The chamber ${state ? 'goes on' : 'is waiting'}.`;
      if (visible !== 'menu') { if (state) shown?.room?.(state); return; }
      if (!state) { if (was) { lobby = null; home(true); focusItem('Play together'); } }
      else if (!lobby) toLobby(true); else if (shown === lobby) lobby.room(state); // settings may be open over it
    },
    mateSpot(spot, mark = null) { hud.mateSpot(spot, mark); },
    setBackdrop(on) { live = on; go(visible); },
    setLocked(v) { lockOverride = v; },
  };
}) satisfies CreateUi;
