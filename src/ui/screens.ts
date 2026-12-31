// Every full screen is one sheet of drafting film. All of them hang on the same vertical plumb axis:
// names stand left of it, what you can read or change stands right of it.
import type { CoopState, LevelBest, Progress, Quality, Settings } from '../render/contracts';
import type { Gun, LevelDef } from '../level/types';
import type { WorldView } from '../sim/state';
import { animate, clamp, clock, h, plural, reduced, sound, svg, two } from './dom';
import { logo } from './logo';
import { dial } from './dial';
import { ACTIONS, defaults, keyName, type Action } from './settings';
import { ACTS, CREDITS, PLUMB, REMARKS, TIPS } from './text';
import type { Nav } from './nav';

export interface Screen { el: HTMLElement; back?: () => void; focus?: HTMLElement | null; /** co-op: something about the room changed */ room?(s: CoopState): void }

/** Sheet of film. `cls` picks the width. */
export function sheet(cls: string, name: string, title: string | null, form: string, keys: string, ...body: (Node | null)[]): HTMLElement {
  return h('section', { class: `sheet ${cls}`, 'aria-label': name },
    title ? h('header', { class: 'head' }, h('h1', null, title)) : null,
    h('div', { class: 'body' }, ...body),
    h('footer', { class: 'foot' }, h('span', { class: 'keys' }, keys), h('span', null, `Orthos Institute, form ${form}`)));
}

export interface Item { label: string; note?: string; act: () => void; major?: boolean; /** co-op: only while the other one is there, see `needBoth` */ both?: boolean }
/** switches off what needs two while the other one is away, and hands the keyboard on */
export function needBoth(el: HTMLElement, s: CoopState): void {
  let lost = false; for (const b of el.querySelectorAll<HTMLButtonElement>('[data-both]')) if (b.disabled === s.mate) { lost ||= b === document.activeElement; b.disabled = !s.mate; }
  if (lost) el.querySelector<HTMLElement>('.item:not(:disabled):not([hidden])')?.focus({ preventScroll: true });
}
/** guard: ignore clicks for a moment, the player may still be firing when the sheet slides in */
export function menu(items: Item[], guard = 0): HTMLElement {
  const born = performance.now();
  return h('nav', { class: 'menu' }, items.map(i => {
    const b = h('button', { type: 'button', class: i.major ? 'item major' : 'item', 'data-both': i.both ? '' : null }, h('span', { class: 'lbl' }, i.label), i.note ? h('span', { class: 'note' }, i.note) : null);
    b.addEventListener('click', () => { if (performance.now() - born < guard) return; sound('click'); i.act(); });
    // only a pointer that moves chooses: a sheet that slides in under a resting one must not
    b.addEventListener('pointermove', e => { if ((e.movementX || e.movementY) && performance.now() - born > guard && document.activeElement !== b) b.focus({ preventScroll: true }); });
    return b;
  }));
}

export function title(levels: LevelDef[], p: Progress, go: { play(i: number): void; open(s: 'chambers' | 'settings' | 'controls' | 'credits'): void; together(): void }): Screen {
  const first = Object.keys(p.best).length === 0 && p.unlocked <= (levels[0]?.index ?? 1);
  const next = levels.find(l => l.index === clamp(p.unlocked, levels[0]?.index ?? 1, levels.at(-1)?.index ?? 1)) ?? levels[0];
  const items: Item[] = [];
  if (next) items.push({ label: first ? 'Begin' : 'Continue', note: `Chamber ${two(next.index)}, ${next.title}`, act: () => go.play(next.index), major: true });
  items.push(
    { label: 'Play together', note: 'two players, one link', act: go.together },
    { label: 'Chambers', act: () => go.open('chambers') }, { label: 'Settings', act: () => go.open('settings') },
    { label: 'Controls', act: () => go.open('controls') }, { label: 'Credits', act: () => go.open('credits') });
  const el = sheet('s-title', 'Title', null, 'T/1', 'Arrows and Enter',
    h('h1', { class: 'logo-wrap' }, logo({ animated: true, line: 300 })), menu(items));
  return { el };
}

/** small line drawing per act, drawn like a plate from a topology paper */
const PLATES: Record<number, string> = {
  1: '<ellipse cx="50" cy="32" rx="40" ry="22"/><path d="M30 29Q50 43 70 29M34 32Q50 23 66 32M50 37.500V54M46 39Q42 46 46 53.500" />',
  2: '<path d="M8 32.0L11 36.7L14 41.1L17 45.1L20 48.4L23 50.9L26 52.5L29 53.0L32 52.5L35 50.9L38 48.4L41 45.1L44 41.1L47 36.7L50 32.0L53 27.3L56 22.9L59 18.9L62 15.6L65 13.1L68 11.5L71 11.0L74 11.5L77 13.1L80 15.6L83 18.9L86 22.9L89 27.3L92 32.0M8 50.2L11 47.4L14 43.8L17 39.7L20 35.1L23 30.4L26 25.8L29 21.5L32 17.7L35 14.6L38 12.5L41 11.2L44 11.1L47 11.9L50 13.8L53 16.6L56 20.2L59 24.3L62 28.9L65 33.6L68 38.2L71 42.5L74 46.3L77 49.4L80 51.5L83 52.8L86 52.9L89 52.1L92 50.2M8 13.8L11 11.9L14 11.1L17 11.2L20 12.5L23 14.6L26 17.7L29 21.5L32 25.8L35 30.4L38 35.1L41 39.7L44 43.8L47 47.4L50 50.2L53 52.1L56 52.9L59 52.8L62 51.5L65 49.4L68 46.3L71 42.5L74 38.2L77 33.6L80 28.9L83 24.3L86 20.2L89 16.6L92 13.8M8 6V58M92 6V58"/>',
  3: '<path d="M26 61C6 58 8 34 25 31C36 29 37 21 39 14C43 0 68 1 71 16C73 27 65 33 58 37C70 45 68 59 50 61ZM47 36C55 32 61 25 60 18C58 11 51 12 50 18C48 28 46 32 40 37C34 42 32 50 32 61M58 37C52 42 46 50 45 61M32 61A6.500 2.200 0 0 1 45 61"/>',
  4: '<path d="M8 32H62M62 24H76L92 32L76 40H62ZM8 12V52M8 16L2 20M8 26L2 30M8 36L2 40M8 46L2 50"/><path d="M62 10A34 34 0 0 1 62 54" stroke-dasharray="2 4"/>',
};

export function chambers(levels: LevelDef[], p: Progress, play: (i: number) => void, back: () => void, o: { arrival?: () => void; /** open them all */ god?: boolean; /** index of the chamber that waits behind the menu */ here?: number } = {}): Screen {
  const { arrival, god, here } = o; let focus: HTMLElement | null = null;
  const acts = [...new Set(levels.map(l => l.theme.act))].sort();
  const rows = acts.map(a => h('section', { class: 'act', 'aria-label': ACTS[a].name },
    h('div', { class: 'act-name' }, svg(`<svg class="plate" viewBox="0 0 100 64" aria-hidden="true">${PLATES[a]}</svg>`), h('h2', null, ACTS[a].name), h('p', null, `Act ${ACTS[a].num}`)),
    h('div', { class: 'cells' }, levels.filter(l => l.theme.act === a).map(l => {
      const open = god || l.index <= Math.max(p.unlocked, levels[0].index) || !!p.best[l.id], best = p.best[l.id];
      const b = h('button', { type: 'button', class: `cell${best ? ' done' : ''}`, disabled: !open },
        h('span', { class: 'num' }, two(l.index)),
        h('span', { class: 'ttl' }, open ? l.title : 'Sealed'),
        h('span', { class: 'tag' }, l.index === here ? 'You are here.' : open ? l.tagline : `Opens after chamber ${two(l.index - 1)}`),
        best ? h('span', { class: 'best' }, h('span', null, clock(best.time)), h('span', null, plural(best.rifts, 'rift')), h('span', null, best.hints ? plural(best.hints, 'hint') : 'no hints'))
          : open ? h('span', { class: 'best' }, 'Not yet signed off') : null);
      b.addEventListener('click', () => { sound('click'); play(l.index); });
      b.addEventListener('focus', () => { if (!b.matches(':focus-visible')) return; const act = b.closest('.act')!; if (act.parentElement?.querySelector('.act') === act) act.parentElement!.scrollTop = 0; else act.scrollIntoView({ block: 'start' }); });
      if (here) { if (l.index === here) { focus = b; b.classList.add('here'); b.setAttribute('aria-current', 'true'); } }
      else if (open && (!focus || !best)) focus = focus && l.index > p.unlocked ? focus : b;
      return b;
    }))));
  const done = levels.filter(l => p.best[l.id]).length;
  const again = arrival && h('button', { type: 'button', class: 'plain' }, 'Arrival'); again?.addEventListener('click', () => { sound('click'); arrival!(); });
  const el = sheet('s-wide s-chambers', 'Chambers', 'Chambers', 'C/2', 'Arrows to choose, Enter to go in, Esc to go back',
    h('div', { class: 'lead lead-row' }, `${done ? `${done} of ${levels.length} signed off.` : `${levels.length} on file. None signed off yet.`}${god ? ' God mode: every door is open.' : ''}${here ? ' Going elsewhere ends this run.' : ''}`, again), ...rows);
  return { el: withBack(el, back), back, focus };
}

function withBack(el: HTMLElement, back: () => void): HTMLElement {
  const b = h('button', { type: 'button', class: 'backbtn' }, 'Back');
  b.addEventListener('click', () => { sound('back'); back(); });
  el.querySelector('.head')?.prepend(b);
  return el;
}

export function settings(s: Settings, changed: () => void, nav: Nav, back: () => void, duo = false): Screen {
  const row = (label: string, id: string, ctl: Node, val?: Node) => h('div', { class: 'row' }, h('label', { for: id, id: `${id}-l` }, label), h('div', { class: 'ctl' }, ctl, val ?? null));
  let n = 0;
  const range = (label: string, k: 'sensitivity' | 'fov' | 'motion' | 'comfort' | 'master' | 'music' | 'sfx' | 'voice' | 'mate', min: number, max: number, step: number, show: (v: number) => string) => {
    const id = `set${n++}`, out = h('output', { for: id }, show(s[k])), i = h('input', { type: 'range', id, min, max, step });
    i.value = String(s[k]);
    const paint = () => { i.style.setProperty('--f', String((s[k] - min) / (max - min))); i.setAttribute('aria-valuetext', show(s[k])); };
    i.addEventListener('input', () => { s[k] = +i.value; out.textContent = show(s[k]); paint(); changed(); });
    paint();
    return row(label, id, i, out);
  };
  const check = (label: string, k: 'invertY' | 'subtitles' | 'hintsAuto', note: string) => {
    const id = `set${n++}`, i = h('input', { type: 'checkbox', id }); i.checked = s[k];
    i.addEventListener('change', () => { s[k] = i.checked; sound('click'); changed(); });
    return row(label, id, i, h('span', { class: 'hint' }, note));
  };
  const pct = (v: number) => v < 0.005 ? 'off' : `${Math.round(v * 100)}%`;
  const qs: [Quality, string][] = [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']];
  const styles: [Settings['style'], string][] = [['station', 'Space station'], ['acts', 'One per act']];
  const style = h('div', { class: 'row' }, h('span', { class: 'rl', id: 'sl' }, 'Architecture'), h('div', { class: 'ctl radios', role: 'radiogroup', 'aria-labelledby': 'sl' }, styles.map(([q, name]) => {
    const i = h('input', { type: 'radio', name: 'style', value: q }); i.checked = s.style === q;
    i.addEventListener('change', () => { s.style = q; sound('click'); changed(); });
    return h('label', null, i, name);
  })));
  const quality = h('div', { class: 'row' }, h('span', { class: 'rl', id: 'ql' }, 'Picture quality'), h('div', { class: 'ctl radios', role: 'radiogroup', 'aria-labelledby': 'ql' }, qs.map(([q, name]) => {
    const i = h('input', { type: 'radio', name: 'quality', value: q }); i.checked = s.quality === q;
    i.addEventListener('change', () => { s.quality = q; sound('click'); changed(); });
    return h('label', null, i, name);
  })));

  const keyBtns = new Map<Action, HTMLButtonElement>();
  const paintKeys = () => keyBtns.forEach((b, a) => { b.textContent = keyName(s.keys[a]); b.classList.remove('wait'); });
  const note = h('p', { class: 'hint knote', role: 'status' }, `Choose a key to change it. Rifts stay on the mouse${duo ? '.' : ': left for A, right for B.'}`);
  const keys = h('div', { class: 'keylist' }, h('h2', null, 'Keys'), ACTIONS.map(([a, label]) => {
    const b = h('button', { type: 'button', class: 'keycap', 'aria-label': `${label}, change key` });
    keyBtns.set(a, b);
    b.addEventListener('click', () => {
      paintKeys(); b.textContent = 'Press a key'; b.classList.add('wait'); sound('click');
      nav.grab = e => {
        if (e.repeat) return;
        if (e.code !== 'Escape' && e.code) {
          const other = ACTIONS.find(([o]) => o !== a && s.keys[o] === e.code);
          if (other) { s.keys[other[0]] = s.keys[a]; note.textContent = `${other[1]} had that key. The two have swapped.`; }
          else note.textContent = `${label} is now ${keyName(e.code)}.`;
          s.keys[a] = e.code; changed();
        }
        nav.grab = null; paintKeys(); b.focus();
      };
      b.addEventListener('blur', () => { if (b.classList.contains('wait')) { nav.grab = null; paintKeys(); } }, { once: true });
    });
    return h('div', { class: 'krow' }, h('span', null, label), b);
  }), note);
  paintKeys();

  const reset = h('button', { type: 'button', class: 'plain' }, 'Put everything back to default');
  const form = h('div', { class: 'form' },
    range('Mouse sensitivity', 'sensitivity', 0.2, 3, 0.05, v => v.toFixed(2)),
    check('Invert vertical look', 'invertY', 'Pull back to look up'),
    h('hr'),
    range('Field of view', 'fov', 50, 100, 1, v => `${v}°`),
    range('Camera motion', 'motion', 0, 1, 0.05, pct),
    range('Turning comfort', 'comfort', 0, 1, 0.05, pct),
    quality, style,
    h('hr'),
    range('Volume', 'master', 0, 1, 0.05, pct), range('Music', 'music', 0, 1, 0.05, pct),
    range('Effects', 'sfx', 0, 1, 0.05, pct), range('PLUMB', 'voice', 0, 1, 0.05, pct),
    range('Partner', 'mate', 0, 1, 0.05, pct),
    h('hr'),
    check('Subtitles', 'subtitles', 'Show what is said'),
    check('Offer hints', 'hintsAuto', 'A quiet reminder when you are stuck'),
    h('div', { class: 'row' }, h('span', { class: 'rl' }), reset));
  const el = withBack(sheet('s-wide s-settings', 'Settings', 'Settings', 'S/4', 'Up and down to choose, left and right to adjust, Esc to go back', h('div', { class: 'cols' }, form, keys)), back);
  reset.addEventListener('click', () => { Object.assign(s, defaults()); sound('click'); changed(); const f = settings(s, changed, nav, back, duo); el.replaceWith(f.el); nav.set(f.el, back, f.focus); });
  return { el, back, focus: el.querySelector<HTMLElement>('input') };
}

/** gun: in co-op, what this player fires */
export function controls(s: Settings, back: () => void, gun?: Gun): Screen {
  const k = s.keys, cap = (t: string) => h('kbd', null, t), one = gun === 'a' || gun === 'b';
  const both = (side: 'a' | 'b') => svg(`<svg class="mouse" viewBox="0 0 24 32" role="img" aria-label="Either mouse button"><path class="m-${side}" d="M2 14V12A10 10 0 0 1 22 12V14Z"/><path d="M2 12A10 10 0 0 1 22 12V20A10 10 0 0 1 2 20ZM12 2V14M2 14H22" fill="none"/></svg>`);
  const wheel = () => svg('<svg class="mouse" viewBox="0 0 24 32" role="img" aria-label="Middle mouse button"><path d="M2 12A10 10 0 0 1 22 12V20A10 10 0 0 1 2 20ZM12 2V5M12 13V14M2 14H22" fill="none"/><rect class="m-w" x="9.700" y="5" width="4.600" height="8" rx="2.300"/></svg>');
  const mouse = (side: 'a' | 'b') => svg(`<svg class="mouse" viewBox="0 0 24 32" role="img" aria-label="${side === 'a' ? 'Left' : 'Right'} mouse button"><path class="m-${side}" d="${side === 'a' ? 'M12 2A10 10 0 0 0 2 12V14H12Z' : 'M12 2A10 10 0 0 1 22 12V14H12Z'}"/><path d="M2 12A10 10 0 0 1 22 12V20A10 10 0 0 1 2 20ZM12 2V14M2 14H22" fill="none"/></svg>`);
  const rows: [string, Node[], string][] = [
    ...(gun === 'none' ? [['Your rift', [], 'None in this chamber. Your partner holds both.']] as [string, Node[], string][] : one ? [['Your rift', [both(gun)], gun === 'a' ? 'Mint, one notch in the rim. Either button. Sticks to bright surfaces only.' : 'Coral, two notches in the rim. Either button. Sticks to bright surfaces only.']] as [string, Node[], string][] : [
      ['Rift A', [mouse('a')], `Mint, one notch in the rim. ${gun ? 'Left button. ' : ''}Sticks to bright surfaces only.`],
      ['Rift B', [mouse('b')], `Coral, two notches. ${gun ? 'Right button. ' : ''}What goes into one comes out of the other, at the same speed.`],
    ] as [string, Node[], string][]),
    ['Walk', [cap(keyName(k.forward)), cap(keyName(k.left)), cap(keyName(k.back)), cap(keyName(k.right))], 'Feet towards whatever is currently down.'],
    ['Sprint', [cap(keyName(k.sprint))], 'Hold it. Only on the ground: a jump gets no longer.'],
    ['Jump', [cap(keyName(k.jump))], 'About one metre. A cube is just below that.'],
    ['Pick up, press', [cap(keyName(k.use))], 'Cubes, pedestals and the occasional sentry. Press again to let go.'],
    ...(gun === 'none' ? [] : [[one ? 'Close your rift' : 'Close both rifts', [cap(keyName(k.clear))], 'For tidy people.']] as [string, Node[], string][]),
    ['Hint', [cap(keyName(k.hint))], gun ? 'Three steps. Each step asks first.' : 'Three steps, then a demonstration. Each step asks first.'],
    ['Point at something', [cap(keyName(k.mark)), wheel()], gun ? 'Your partner sees where.' : 'Only when you play together. The other one sees where.'],
    ...(gun ? [['Talk', [cap(keyName(k.mic)), cap(keyName(k.ears))], 'Your microphone, and your partner’s voice. Each key switches one off and on.']] as [string, Node[], string][] : []),
    ['Restart chamber', [cap(keyName(k.restart))], gun ? 'Hold it for a moment. Everything goes back where it was, including both of you.' : 'Everything goes back where it was, including you.'],
    gun ? ['Menu', [cap('Esc')], 'The chamber goes on. Your partner is still in it.'] : ['Pause', [cap('Esc')], 'The chamber waits. It is good at that.'],
  ];
  const el = sheet('s-mid s-controls', 'Controls', 'Controls', 'K/3', 'Esc to go back',
    h('dl', { class: 'ctable' }, rows.flatMap(([a, b, c]) => [h('dt', null, a), h('dd', null, h('span', { class: 'caps' }, ...b), h('span', { class: 'desc' }, c))])),
    h('p', { class: 'lead' }, 'Keys can be changed in Settings.'));
  return { el: withBack(el, back), back };
}

export function credits(back: () => void): Screen {
  const el = sheet('s-mid s-credits', 'Credits', 'Credits', 'R/9', 'Esc to go back',
    h('dl', { class: 'ctable' }, CREDITS.flatMap(([a, b]) => [h('dt', null, a), h('dd', null, h('span', { class: 'desc' }, b))])));
  return { el: withBack(el, back), back };
}

export interface LoadingScreen { el: HTMLElement; set(def: LevelDef, f: number, what: string): void }
export function loading(own?: string[]): LoadingScreen {
  const num = h('span', { class: 'bignum' }), ttl = h('h1'), what = h('p', { class: 'what' }), pc = h('span', { class: 'pc' }), tip = h('p', { class: 'tip' });
  const bob = h('div', { class: 'ld-bob' }, h('i'), svg('<svg viewBox="0 0 32 64" aria-hidden="true"><path d="M13 0h6v8h7v26L16 64 6 34V8h7z"/></svg>'), pc);
  const bar = h('div', { class: 'ld-line', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': 'Loading' }, bob, h('div', { class: 'ld-floor' }));
  const arcs = svg('<svg class="ld-arc" aria-hidden="true"></svg>');
  const el = h('section', { class: 'sheet s-loading', 'aria-label': 'Loading' }, arcs, bar, h('div', { class: 'ld-gut' }, num), h('div', { class: 'ld-main' }, ttl, what, tip));
  // a protractor as big as the page, centred on the point the line hangs from
  const drawArcs = () => {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), x = 13.5 * rem, R = innerHeight - 4.5 * rem - 16 * rem;
    let d = '', t = '';
    const pt = (a: number, r: number) => { const q = a * Math.PI / 180; return [(x + r * Math.sin(q)).toFixed(1), (r * Math.cos(q)).toFixed(1)]; };
    for (let a = -90; a <= 90; a++) { d += `M${pt(a, R)}L${pt(a, R - rem * (a % 10 ? a % 5 ? 0.45 : 0.75 : 1.2))}`; if (a && !(a % 10) && Math.abs(a) < 90) { const [tx, ty] = pt(a, R - rem * 2); t += `<text x="${tx}" y="${ty}">${Math.abs(a)}</text>`; } }
    const Q = innerWidth - x - 4 * rem; let e = '';
    for (let a = 0; a <= 90; a += 0.5) e += `M${pt(a, Q)}L${pt(a, Q + rem * (a % 5 ? a % 1 ? 0.3 : 0.5 : 0.9))}`;
    arcs.innerHTML = `<path d="M${pt(-90, R)}A${R} ${R} 0 0 0 ${pt(90, R)}"/><path d="${d}"/>${t}<path d="M${pt(0, Q)}A${Q} ${Q} 0 0 0 ${pt(90, Q)}${e}"/>`;
  };
  drawArcs(); new ResizeObserver(drawArcs).observe(arcs);
  const tips = own ?? TIPS; let i = own ? 0 : Math.floor(Math.random() * TIPS.length), t0 = 0;
  const roll = () => { tip.textContent = tips[i++ % tips.length]; if (!reduced()) tip.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500 }); };
  roll();
  animate(el, t => { if (t - t0 > 6.5) { t0 = t; roll(); } });
  return {
    el, set(def, f, w) {
      const v = clamp(f, 0, 1);
      num.textContent = two(def.index); ttl.textContent = def.title; what.textContent = w; pc.textContent = `${Math.round(v * 100)}%`;
      bob.style.setProperty('--f', String(v)); bar.setAttribute('aria-valuenow', String(Math.round(v * 100)));
    },
  };
}

export function pause(world: WorldView | null, act: { resume(): void; restart(): void; open(s: 'chambers' | 'settings' | 'controls'): void; quit(): void }, restartKey: string): Screen {
  const d = world?.def;
  const el = sheet('s-narrow s-pause', 'Paused', null, 'P/5', 'Esc to resume',
    h('div', { class: 'gut' }, d ? h('span', { class: 'bignum' }, two(d.index)) : null),
    h('header', { class: 'ptitle' }, h('h1', null, 'Paused'), d ? h('p', null, d.title) : null, world ? h('p', { class: 'pstat' }, `${clock(world.stats.time)} on the clock, ${plural(world.stats.rifts, 'rift')} fired`) : null),
    menu([
      { label: 'Resume', act: act.resume, major: true },
      { label: 'Restart chamber', note: restartKey, act: act.restart },
      { label: 'Chambers', note: 'travel to another one', act: () => act.open('chambers') },
      { label: 'Settings', act: () => act.open('settings') }, { label: 'Controls', act: () => act.open('controls') },
      { label: 'Leave to menu', note: 'this run is not kept', act: act.quit },
    ]));
  return { el, back: act.resume };
}

/** duo: one result for two, whose buttons move both of them */
export function results(world: WorldView, hints: number, demo: boolean, best: LevelBest | null, next: LevelDef | null, hasNext: boolean, act: { next(): void; again(): void; quit(): void }, duo?: { lobby(): void; leave(): void; /** shown while the other one is away */ invite: HTMLElement; now: CoopState }): Screen {
  const { def, stats } = world, par = def.par;
  const over = (v: number, p: number) => Math.log2(Math.max(1, v / Math.max(1, p)));
  const deg = Math.round(clamp(26 * over(stats.time, par.time) + 16 * over(stats.rifts, par.rifts) + hints * 2 + Math.min(6, stats.deaths), 0, 60));
  const tr = (name: string, you: string, p: string, b: string, v: number, pv: number, bv?: number) => h('tr', { class: v <= pv ? 'ok' : null }, h('th', { scope: 'row' }, name), h('td', { class: 'you' }, you), h('td', null, p),
    h('td', null, b, bv !== undefined && v < bv ? h('span', { class: 'beaten' }, 'beaten') : null));
  const table = h('table', { class: 'rtable' },
    h('thead', null, h('tr', null, h('td'), h('th', { scope: 'col' }, duo ? 'Together' : 'This run'), h('th', { scope: 'col' }, 'Par'), h('th', { scope: 'col' }, 'Best'))),
    h('tbody', null,
      tr('Time', clock(stats.time), clock(par.time), best ? clock(best.time) : 'first run', stats.time, par.time, best?.time),
      tr('Rifts', String(stats.rifts), String(par.rifts), best ? String(best.rifts) : '', stats.rifts, par.rifts, best?.rifts),
      tr(duo ? 'Falls' : 'Deaths', String(stats.deaths), '0', best ? String(best.deaths) : '', stats.deaths, 0, best?.deaths),
      tr('Hints', demo ? `${hints}, with demonstration` : String(hints), '0', best ? String(best.hints) : '', hints, 0, best?.hints)));
  const remark = demo ? REMARKS.demo : stats.deaths > 4 ? REMARKS.deaths : deg === 0 ? PLUMB[def.id] ?? REMARKS.plumb : hints ? REMARKS.hints : stats.rifts > par.rifts * 2 ? REMARKS.rifts : deg < 20 ? REMARKS.near : REMARKS.far;
  const state = duo ? h('p', { class: 'pstat', role: 'status' }) : null;
  const el = sheet('s-res', 'Results', null, 'V/7', duo ? hasNext ? 'Either of you may choose, both go' : 'Enter for the lobby' : 'Enter for the next chamber',
    h('div', { class: 'gut' }, h('span', { class: 'bignum' }, two(def.index))),
    h('header', { class: 'ptitle' }, h('h1', { class: def.title.length > 20 ? 'long' : null }, def.title), h('p', null, remark), state),
    dial(deg), table,
    menu(duo ? [
      hasNext ? { label: 'Next chamber', note: next ? `${two(next.index)}, ${next.title}` : undefined, act: act.next, major: true, both: true } : { label: 'Back to the lobby', note: 'that was the last one', act: duo.lobby, major: true },
      { label: 'Again', act: act.again, both: true }, { label: 'Leave', note: 'the room, not only the chamber', act: duo.leave },
    ] : [
      hasNext ? { label: 'Next chamber', note: next ? `${two(next.index)}, ${next.title}` : undefined, act: act.next, major: true } : { label: 'Finish', act: act.next, major: true },
      { label: 'Run it again', act: act.again }, { label: 'Leave to menu', act: act.quit },
    ], 450));
  const room = (s: CoopState) => { if (!duo || !state) return; state.textContent = s.phase === 'lost' ? 'Reconnecting…' : s.mate ? '' : s.left ? 'Your partner has left. The invite link still works.' : 'Your partner lost the connection.'; const held = document.activeElement; duo.invite.hidden = s.mate || s.phase === 'lost'; needBoth(el, s);
    if (s.mate && (held === duo.invite || el.isConnected && held === document.body)) el.querySelector<HTMLElement>('.item.major')?.focus({ preventScroll: true }); };
  if (duo) { const m = el.querySelector('.menu')!; m.insertBefore(duo.invite, m.lastElementChild); room(duo.now); }
  return { el, room };
}

export function ending(levels: LevelDef[], p: Progress, quit: () => void, open: () => void): Screen {
  const all = Object.values(p.best), sum = (k: keyof LevelBest) => all.reduce((a, b) => a + b[k], 0);
  const total = levels.length || all.length, clean = all.filter(b => !b.hints).length;
  const row = (a: string, b: string) => [h('dt', null, a), h('dd', null, b)];
  const el = sheet('s-res s-end', 'Ending', null, 'Z/0', 'Enter to return to the menu',
    h('h1', { class: 'logo-wrap' }, logo({ animated: true, line: 300 })),
    h('p', { class: 'endline' }, 'The Institute has reviewed your work and withdraws its position on Down.'),
    h('dl', { class: 'totals' }, ...row('Chambers', all.length === total ? `all ${total} signed off` : `${all.length} of ${total} signed off`), ...row('Best times', `${clock(sum('time'))} in total`),
      ...row('Rifts', String(sum('rifts'))), ...row('Deaths', String(sum('deaths'))), ...row('Hints', clean === all.length ? 'none, not one' : `${sum('hints')}, with ${plural(clean, 'chamber')} solved alone`)),
    menu([{ label: 'Return to the menu', act: quit, major: true }, { label: 'Choose a chamber', act: open }]));
  return { el };
}
