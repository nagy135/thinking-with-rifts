// Two players: the two switches for microphone and partner's voice, and what is to be said about them.
import type { CoopState, Settings, VoiceState } from '../render/contracts';
import { h, sound, svg } from './dom';
import { keyName } from './settings';

export type Switch = 'mic' | 'ears';
const ICON: Record<Switch, string> = {
  mic: '<rect x="9" y="2.500" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3.500M8.500 21.500h7"/>',
  ears: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="2.800" y="14" width="4.400" height="7" rx="1.600"/><rect x="16.800" y="14" width="4.400" height="7" rx="1.600"/>',
};
export const icon = (what: Switch) => svg(`<svg class="vicon" viewBox="0 0 24 24" aria-hidden="true">${ICON[what]}<path class="sl" d="M3 3L21 21"/></svg>`);
export const isOn = (v: VoiceState, what: Switch) => what === 'mic' ? v.mic === 'on' : v.ears;

/** what the player has to know, the most urgent first */
export function word(s: CoopState): string {
  const v = s.voice; if (!v) return ''; const m = s.mate ? v.mate : null;
  return v.mic === 'asking' ? 'Your browser asks for the microphone. Allow it, so that your partner hears you.'
    : v.silent ? 'Click once to hear your partner.'
      : v.mic === 'blocked' ? 'Blocked by the browser. Allow it next to the address, then press the switch.'
        : v.mic === 'missing' ? 'No microphone found. You hear your partner all the same.'
          : !s.mate ? 'You can talk as soon as your partner is here.' : v.line === 'failed' ? 'No way to your partner’s voice yet. Still trying.' : v.line === 'connecting' ? 'Connecting your voices…'
            : v.mic === 'off' ? 'Your partner does not hear you.' : m && !m.ears ? 'Your partner has switched your voice off.' : m && !m.mic ? 'Your partner’s microphone is off.' : 'You can talk to each other.';
}
/** the answer to a key pressed in the chamber */
export function answer(v: VoiceState, what: Switch): string {
  if (what === 'ears') return v.ears ? 'You hear your partner again.' : 'Your partner’s voice is off. {ears} switches it on.';
  return v.mic === 'on' ? 'Your microphone is on.' : v.mic === 'off' ? 'Your microphone is off. {mic} switches it on.' : 'The browser waits for you to allow the microphone.';
}

/** a line for the lobby and the menu */
export function voiceRow(conf: Settings, flip: (what: Switch) => void): { el: HTMLElement; set(s: CoopState): void } {
  const make = (what: Switch, label: string) => {
    const state = h('span', { class: 'vstate' }), b = h('button', { type: 'button', class: 'vbtn', role: 'switch', 'aria-label': label, title: `${keyName(conf.keys[what])} in the chamber` }, icon(what), h('span', null, label), state);
    b.addEventListener('click', () => { sound('click'); flip(what); }); return { b, state };
  };
  const mic = make('mic', 'Your microphone'), ears = make('ears', 'Partner’s voice'), note = h('p', { class: 'hint', role: 'status' }), el = h('div', { class: 'voicerow' }, h('div', { class: 'vbtns' }, mic.b, ears.b), note);
  const say = (e: Element, t: string) => { if (e.textContent !== t) e.textContent = t; };
  return { el, set(s) {
    const v = s.voice; el.hidden = !v; if (!v) return;
    for (const [what, x] of [['mic', mic], ['ears', ears]] as const) { const on = isOn(v, what); x.b.classList.toggle('off', !on); x.b.setAttribute('aria-checked', String(on)); say(x.state, on ? 'on' : what === 'mic' && v.mic === 'asking' ? '…' : what === 'mic' && v.mic === 'blocked' ? 'blocked' : what === 'mic' && v.mic === 'missing' ? 'none' : 'off'); }
    ears.b.classList.toggle('talks', v.talks && v.ears); say(note, word(s));
  } };
}
