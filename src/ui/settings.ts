import type { Quality, Settings } from '../render/contracts';
import { clamp } from './dom';

const KEY = 'twr.settings';
export type Action = keyof Settings['keys'];

export const ACTIONS: [Action, string][] = [
  ['forward', 'Walk forward'], ['back', 'Walk back'], ['left', 'Step left'], ['right', 'Step right'],
  ['jump', 'Jump'], ['sprint', 'Sprint'], ['use', 'Pick up, press'], ['clear', 'Close both rifts'], ['hint', 'Ask for a hint'], ['restart', 'Restart chamber'],
  ['mark', 'Point at something (together)'], ['mic', 'Your microphone (together)'], ['ears', 'Partner’s voice (together)'],
];

export function defaults(): Settings {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  return {
    style: 'station', sensitivity: 1, invertY: false, fov: 70, motion: calm ? 0 : 1, comfort: calm ? 1 : 0.5, quality: 'high',
    master: 0.8, music: 0.6, sfx: 0.9, voice: 1, mate: 1, subtitles: true, hintsAuto: true,
    keys: { forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', sprint: 'ShiftLeft', use: 'KeyE', clear: 'KeyR', hint: 'KeyH', restart: 'Backspace', mark: 'KeyQ', mic: 'KeyM', ears: 'KeyN' },
  };
}

export function load(): Settings {
  const d = defaults();
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>;
    const num = (k: 'sensitivity' | 'fov' | 'motion' | 'comfort' | 'master' | 'music' | 'sfx' | 'voice' | 'mate', a: number, b: number) => {
      if (typeof s[k] === 'number' && Number.isFinite(s[k])) d[k] = clamp(s[k]!, a, b);
    };
    num('sensitivity', 0.2, 3); num('fov', 50, 100);
    for (const k of ['motion', 'comfort', 'master', 'music', 'sfx', 'voice', 'mate'] as const) num(k, 0, 1);
    for (const k of ['invertY', 'subtitles', 'hintsAuto'] as const) if (typeof s[k] === 'boolean') d[k] = s[k]!;
    if ((['low', 'medium', 'high', 'ultra'] as Quality[]).includes(s.quality as Quality)) d.quality = s.quality!;
    if (s.style === 'acts') d.style = 'acts';
    for (const [a] of ACTIONS) if (typeof s.keys?.[a] === 'string') d.keys[a] = s.keys[a];
    if (!s.keys?.sprint && ACTIONS.some(([a]) => a !== 'sprint' && d.keys[a] === 'ShiftLeft')) d.keys.sprint = 'ShiftRight'; // chosen for something else before there was sprinting
    // the same for pointing and for the voices: a free key near WASD
    for (const n of ['mark', 'mic', 'ears'] as const) { const taken = (c: string) => ACTIONS.some(([a]) => a !== n && d.keys[a] === c); if (!s.keys?.[n] && taken(d.keys[n])) d.keys[n] = ['KeyF', 'KeyC', 'KeyV', 'KeyG', 'KeyT', 'KeyX', 'KeyZ', 'KeyB', 'KeyY', 'KeyU', 'Tab'].find(c => !taken(c)) ?? d.keys[n]; }
  } catch { /* unreadable settings: start from the defaults */ }
  return d;
}
export function save(s: Settings): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

// Key names follow the player's own layout where the browser can tell us.
let layout: Map<string, string> | null = null;
(navigator as { keyboard?: { getLayoutMap?(): Promise<Map<string, string>> } }).keyboard?.getLayoutMap?.()
  .then(m => { layout = m; }, () => { /* not available */ });

const NAMES: Record<string, string> = {
  Space: 'Space', Backspace: 'Backspace', Enter: 'Enter', Tab: 'Tab', CapsLock: 'Caps', Escape: 'Esc',
  ShiftLeft: 'Left shift', ShiftRight: 'Right shift', ControlLeft: 'Left ctrl', ControlRight: 'Right ctrl',
  AltLeft: 'Left alt', AltRight: 'Right alt', MetaLeft: 'Left cmd', MetaRight: 'Right cmd', Delete: 'Delete',
  ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Backquote: '`', Minus: '-', Equal: '=',
  BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/',
};
export function keyName(code: string): string {
  const l = layout?.get(code);
  if (l && l.trim()) return l.length === 1 ? l.toUpperCase() : l;
  return NAMES[code] ?? code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
}
