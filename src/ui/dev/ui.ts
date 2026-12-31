// UI bench: a fake world and buttons for every screen. ?s=<step>&clean for screenshots.
import { Quaternion, Vector3, Euler } from 'three';
import type { CoopState, Progress, VoiceState } from '../../render/contracts';
import type { CoopDef, Gun, LevelDef } from '../../level/types';
import type { WorldView } from '../../sim/state';
import { createUi } from '../index';

const T: [string, string, 1 | 2 | 3 | 4][] = [
  ['Please Mind the Gap', 'You may keep the hole you came in through.', 1], ['Conservation of Momentum', 'What falls in must fly out.', 1], ['The Long Way Down', 'A shortcut, measured vertically.', 1], ['Second Floor, First Principles', 'Stairs were considered and rejected.', 1],
  ['Warp and Weft', 'Light, used as flooring.', 2], ['Split Beam', 'One lamp, three opinions.', 2], ['Counterweight', 'Something has to stay behind.', 2], ['The Shuttle', 'It runs whether you are on it or not.', 2],
  ['Standing Water', 'Do not stand in it.', 3], ['Roots', 'The building has started to agree with the garden.', 3], ['Drowned Lens', 'Bring your own daylight.', 3],
  ['Personal Down', 'Gravity is now a matter of luggage.', 4], ['Three Floors, One Room', 'They are all the ground floor.', 4], ['Orthogonal', 'The author of this chamber was not well.', 4],
];
const levels = T.map(([title, tagline, act], i) => ({
  id: `l${String(i + 1).padStart(2, '0')}`, index: i + 1, title, tagline, theme: { act }, size: [20, 10, 20], riftGravity: act === 4, gun: 'both',
  hints: ['The far ledge is too high to jump to. You have been higher than that already.', 'Speed survives a rift. Put one at the bottom of the shaft and the other on the tilted panel.', 'Rift A on the shaft floor. Rift B on the 45 degree panel above the entrance. Step off the upper balcony and keep your hands to yourself.'],
  par: { time: 95, rifts: 6 },
})) as unknown as LevelDef[];
const progress: Progress = { unlocked: 7, best: Object.fromEntries(levels.slice(0, 6).map((l, i) => [l.id, { time: 48 + i * 37, rifts: 2 + i * 2, hints: i % 3, deaths: i }])) };

const TWO: [string, string, Gun, Gun][] = [
  ['Handshake', 'One rift each. Neither of them is a door yet.', 'a', 'b'], ['Dead Letter Office', 'Somebody has to be on the other end.', 'a', 'b'], ['Weights and Measures', 'You are the weight. They are the measure.', 'a', 'b'], ['Passenger', 'One of you drives.', 'both', 'none'], ['The Lamplighters', 'Light, passed from hand to hand.', 'a', 'b'],
  ['Interchange', 'Mind the gap between the two of you.', 'a', 'b'], ['Counterpart', 'A room and its opposite.', 'none', 'both'], ['Long Distance', 'Speak up.', 'a', 'b'], ['Two Downs', 'You will not agree on this.', 'a', 'b'], ['Common Ground', 'There is some. You have to bring it.', 'a', 'b'],
];
const pairs = TWO.map(([title, tagline, a, b], i) => ({ ...levels[0], id: `m${String(i + 1).padStart(2, '0')}`, index: i + 1, title, tagline, theme: { act: 1, look: 'meridian' }, coop: { guns: [a, b] } })) as unknown as CoopDef[];
const talk = (o: Partial<VoiceState> = {}): VoiceState => ({ mic: 'on', ears: true, line: 'on', mate: { mic: true, ears: true }, talks: false, silent: false, ...o });
const room = (o: Partial<CoopState> = {}): CoopState => ({ voice: talk(), phase: 'together', slot: 0, code: 'K7M2QX', link: 'https://portal.infiniter.tech/?join=K7M2QX', mate: true, ping: 48, levels: pairs, done: ['m01', 'm02'], ...o });

const q = new URLSearchParams(location.search), step = q.get('s'), dark = q.has('dark');
if (q.has('clean')) document.body.classList.add('clean');
const world = (n: number) => {
  const rift = (id: 'a' | 'b') => ({ id, open: false, pos: new Vector3(), normal: new Vector3(0, 0, 1), up: new Vector3(0, 1, 0), right: new Vector3(1, 0, 0), bornAt: 0 });
  return {
    def: levels[n - 1], level: null, time: 0, alpha: 1, events: [], complete: false, stats: { time: 88, rifts: 9, deaths: 1 },
    player: { pos: new Vector3(), vel: new Vector3(), down: new Vector3(0, -1, 0), health: 1, dead: false, holding: null as string | null, useTarget: null as string | null, aimOk: true, aim: { a: 'ok' as const, b: 'ok' as const } },
    rifts: { a: rift('a'), b: rift('b') }, entities: new Map([['c1', { id: 'c1', type: 'cube', def: { type: 'cube' } }], ['p1', { id: 'p1', type: 'pedestal', def: { type: 'pedestal' } }]]),
    roll: 0, pitch: 0, slot: 0 as 0 | 1, gun: 'both' as Gun, mate: null as null | { pos: Vector3; here: boolean },
    camera(p: Vector3, o: Quaternion) { p.set(0, 0, 0); o.setFromEuler(new Euler(this.pitch, 0, this.roll, 'YXZ')); },
  };
};
type W = ReturnType<typeof world>;
let w: W = world(7);
const v = () => w as unknown as WorldView, log = (n: string) => (...a: unknown[]) => console.log('cb', n, ...a);

const ui = createUi(document.getElementById('ui')!, {
  onPlay: i => { log('play')(i); w = world(i); let f = 0; const t = setInterval(() => { f += 0.05; ui.showLoading(w.def, f, f < 0.5 ? 'Baking light' : 'Placing cubes'); if (f >= 1) { clearInterval(t); ui.startLevel(v()); } }, 90); },
  onResume: () => { log('resume')(); ui.setLocked(true); ui.pause(false); }, onRestart: () => { log('restart')(); ui.startLevel(v()); },
  onQuitToMenu: () => { log('quit')(); ui.showMenu(levels, progress); }, onNext: () => { log('next')(); ui.ending(progress); }, onSettings: log('settings'), onDemo: log('demo'),
  onCoopOpen: () => { log('coopOpen')(); ui.coop(room({ phase: 'connecting', code: '', link: '', mate: false })); setTimeout(() => ui.coop(room({ phase: 'waiting', mate: false })), 700); }, onCoopJoin: code => { log('coopJoin')(code); ui.coop(room({ phase: 'connecting', code, slot: 1, mate: false })); setTimeout(() => ui.coop(room({ slot: 1, code })), 900); },
  onCoopPlay: id => { log('coopPlay')(id); duo(+id.slice(1)); }, onCoopEnter: log('coopEnter'), onVoice: log('voice'), onCoopLeave: () => { log('coopLeave')(); ui.coop(null); ui.showMenu(levels, progress); },
});
if (q.has('acts')) ui.settings.style = 'acts';
ui.setLocked(true);
ui.showMenu(levels, progress);
const click = (label: string) => [...document.querySelectorAll<HTMLElement>('.item')].find(b => b.textContent!.startsWith(label))!.click();
const play = (n = 7) => { w = world(n); ui.startLevel(v()); };

/** a chamber for two: the exit is at the origin, the partner far off */
const duo = (n = 1, o: Partial<CoopState> = {}) => {
  const s = room(o); ui.coop(s); w = world(1); w.def = pairs[n - 1]; w.slot = s.slot; w.gun = pairs[n - 1].coop.guns[s.slot]; w.mate = { pos: new Vector3(9, 0, 0), here: true }; w.player.pos.set(0, 0.9, 6);
  w.entities.set('exit', { id: 'exit', type: 'exit', on: true, pos: new Vector3(), quat: new Quaternion() } as never); ui.startLevel(v());
};
/** pretend that the page was, or was not, clicked yet */
const clicked = (on: boolean) => Object.defineProperty(navigator, 'userActivation', { configurable: true, value: { hasBeenActive: on } });
const lobby = (o: Partial<CoopState>, was = true) => { clicked(was); ui.coop(null); ui.showMenu(levels, progress); ui.coop(room(o)); };

const steps: Record<string, () => void> = {
  'c-open': () => lobby({ phase: 'connecting', code: '', link: '', mate: false }), 'c-wait': () => lobby({ phase: 'waiting', mate: false }), 'c-copied': () => { steps['c-wait'](); click('Copy invite link'); }, 'c-leave': () => { steps['c-wait'](); document.querySelector<HTMLElement>('.backbtn')!.click(); },
  'c-code': () => { steps['c-wait'](); const i = document.querySelector<HTMLInputElement>('.codein')!; i.focus(); i.value = 'https://portal.infiniter.tech/?join=ab3xyz'; i.dispatchEvent(new Event('input')); },
  'c-two': () => lobby({}), 'c-guest': () => lobby({ slot: 1, ping: 240, done: [] }), 'c-lost': () => { steps['c-two'](); ui.coop(room({ phase: 'lost', mate: false })); }, 'c-door': () => lobby({ phase: 'invited', code: '', link: '', mate: false }, false),
  ...Object.fromEntries((['unknown', 'full', 'version', 'busy', 'offline'] as const).map(why => [`c-${why}`, () => lobby({ phase: 'failed', why, slot: why === 'offline' ? 0 : 1, mate: false })])),
  'c-loading': () => { ui.coop(room()); ui.showLoading(pairs[3], 0.4, 'Baking light'); },
  'c-intro': () => { duo(1); ui.mateSpot({ x: 1.6, y: 0.2, behind: false, dist: 14 }); }, 'c-coral': () => { duo(1, { slot: 1, ping: 230 }); w.rifts.a.open = w.rifts.b.open = true; ui.mateSpot({ x: -0.9, y: 0.1, behind: true, dist: 7 }); ui.toast('{mark} points at something. {fire} fires your rift.'); }, 'c-none': () => { duo(4, { slot: 1 }); w.rifts.a.open = true; ui.hint(); }, 'c-both': () => { duo(4); w.rifts.a.open = true; ui.mateSpot({ x: -2, y: -0.3, behind: false, dist: 31 }); },
  'c-hold': () => duo(2, { holding: 'loading' }), 'c-away': () => duo(2, { holding: 'away', mate: false }), 'c-gone': () => duo(2, { phase: 'lost' }), 'c-lift': () => { duo(2); w.player.pos.set(0.3, 0.9, 0.2); }, 'c-hints': () => { duo(5); for (let i = 0; i < 5; i++) ui.hint(); }, 'c-lock': () => { duo(5); ui.setLocked(false); },
  'c-pause': () => { duo(3, { ping: 220 }); ui.pause(true); }, 'c-grid': () => { steps['c-pause'](); click('Chambers'); }, 'c-keys': () => { steps['c-pause'](); click('Controls'); }, 'c-settings': () => { steps['c-pause'](); click('Settings'); },
  'c-ask': () => lobby({ phase: 'waiting', mate: false, voice: talk({ mic: 'asking', line: 'connecting', mate: null }) }), 'c-blocked': () => lobby({ slot: 1, voice: talk({ mic: 'blocked' }) }), 'c-muted': () => { duo(1, { voice: talk({ mic: 'off', ears: false }) }); ui.voice('mic'); }, 'c-talks': () => duo(1, { voice: talk({ talks: true }) }), 'c-pmuted': () => { duo(3, { voice: talk({ mic: 'off' }) }); ui.pause(true); },
  'c-results': () => { duo(3); w.stats = { time: 141, rifts: 9, deaths: 2 }; ui.results(v(), { time: 160, rifts: 8, hints: 0, deaths: 3 }, true); }, 'c-last': () => { duo(10); ui.results(v(), null, false); },
  title: () => ui.showMenu(levels, progress), fresh: () => ui.showMenu(levels, { unlocked: 1, best: {} }),
  chambers: () => { steps.title(); click('Chambers'); }, settings: () => { steps.title(); click('Settings'); }, controls: () => { steps.title(); click('Controls'); }, credits: () => { steps.title(); click('Credits'); },
  loading: () => ui.showLoading(levels[6], 0.62, 'Baking light'), intro: () => play(),
  hud: () => { play(12); w.rifts.a.open = true; w.player.useTarget = 'c1'; w.roll = 0.5; ui.subtitle({ text: 'You are standing on what I have always called a wall. Please do not get used to it.', speaker: 'PLUMB' }, 9); ui.toast('Checkpoint kept'); },
  bad: () => { play(3); w.rifts.a.open = w.rifts.b.open = true; w.player.aimOk = false; w.player.health = 0.3; ui.subtitle({ text: 'Chamber three. Surfaces are nominal.', speaker: 'SYSTEM' }, 9); },
  hint: () => { play(12); w.pitch = -1.4; ui.hint(); }, hint2: () => { steps.hint(); ui.hint(); }, hint3: () => { steps.hint(); for (let i = 0; i < 5; i++) ui.hint(); },
  demo: () => { steps.hint3(); ui.hint(); play(12); ui.demo(true); w.player.useTarget = 'c1'; },
  lock: () => { play(); ui.setLocked(false); }, pause: () => { play(); ui.pause(true); },
  results: () => { play(); ui.results(v(), { time: 104, rifts: 9, hints: 0, deaths: 2 }, true); ui.subtitle({ text: 'You have finished. I have measured the floor again, and it is offended.', speaker: 'PLUMB' }, 12); },
  plumb: () => { play(2); w.stats = { time: 61, rifts: 4, deaths: 0 }; ui.results(v(), null, true); },
  ending: () => ui.ending({ unlocked: 14, best: Object.fromEntries(levels.map((l, i) => [l.id, { time: 60 + i * 41, rifts: 3 + i, hints: i % 4 ? 0 : 2, deaths: i % 5 }])) }),
};
const bench = document.getElementById('bench')!;
for (const [k, f] of Object.entries(steps)) { const b = document.createElement('button'); b.textContent = k; b.onclick = f; bench.append(b); }
addEventListener('keydown', e => { if (e.code === ui.settings.keys.hint) ui.hint(); if (e.code === 'KeyP') ui.pause(true); });
Object.assign(window, { ui, steps, room, world: () => w });

// stand-in for the 3D picture: half bright ceramic, half graphite
const cv = document.getElementById('game') as HTMLCanvasElement; cv.width = innerWidth; cv.height = innerHeight;
const g = cv.getContext('2d')!; const gr = g.createLinearGradient(0, 0, innerWidth, innerHeight);
gr.addColorStop(0, dark ? '#0d1720' : '#dfe6e4'); gr.addColorStop(0.5, dark ? '#16232c' : '#b4c1c3'); gr.addColorStop(0.5, '#25333c'); gr.addColorStop(1, '#0f1a21'); g.fillStyle = gr; g.fillRect(0, 0, innerWidth, innerHeight);

let last = performance.now();
const tick = (n: number) => { const dt = (n - last) / 1000; last = n; ui.update(Math.min(dt, 0.1)); requestAnimationFrame(tick); };
requestAnimationFrame(tick);
if (step) steps[step]?.();
