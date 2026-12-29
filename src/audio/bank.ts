// Recipes for every sound in the game. Pure functions: name -> samples. Rendered once at load, in a worker.
import { type Clip, Sound, clamp, hump, hz, impulse, level, loop, loopHz, mixdown, perc, pts, rng, slide, smooth, space } from './dsp';

type Recipe = () => Clip;
export const RECIPES = new Map<string, Recipe>();
/** number of variants per name */
export const VARIANTS = new Map<string, number>();

export const def = (name: string, f: Recipe, loud = 0.16) => { RECIPES.set(name, () => level(f(), loud)); VARIANTS.set(name, 1); };
export const many = (name: string, n: number, f: (seed: number) => Recipe, loud = 0.16) => {
  for (let i = 0; i < n; i++) RECIPES.set(`${name}.${i}`, () => level(f(i + 1)(), loud));
  VARIANTS.set(name, n);
};
export const loopDef = (name: string, f: () => Clip, loud = 0.12) => def(name, () => ({ ...f(), loop: true }), loud);

// ---------------------------------------------------------------- the Bodkin and rifts
// A is one clean pierce. B is lower and doubled, like the two notches in its rim.
const pierce = (s: Sound, t: number, f: number, g = 1) => s
  .noise(t, 0.09, 'bp', slide(7500, 1700, 0.02), 1.2, perc(0.001, 0.022, 0.9 * g))
  .sine(t, 0.16, slide(f * 3.1, f * 0.8, 0.022), perc(0.001, 0.04, 0.8 * g), [1.5, perc(0.001, 0.02, 2.2)])
  .modes(t + 0.004, f, [[1, 0.13, 0.32], [2.32, 0.09, 0.2], [4.25, 0.05, 0.1], [6.63, 0.03, 0.05]], g);
def('shoot.a', () => pierce(new Sound(1, 3), 0, 1174.7).sine(0, 0.2, slide(190, 80, 0.04), perc(0.002, 0.05, 0.7)).clip());
def('shoot.b', () => pierce(pierce(new Sound(1, 4), 0, 783.99, 0.8), 0.062, 783.99, 0.75).sine(0, 0.25, slide(150, 62, 0.05), perc(0.002, 0.06, 0.7)).clip());
def('fizzle', () => new Sound(0.6, 5)
  .grains(0, 0.38, slide(320, 40, 0.12), (_t, r) => 1400 + 4200 * r(), 0.004, slide(0.5, 0.05, 0.12))
  .noise(0, 0.4, 'bp', slide(3600, 500, 0.09), 1.4, perc(0.002, 0.09, 0.6))
  .sine(0, 0.4, slide(330, 118, 0.08), perc(0.002, 0.1, 0.45), [0.5, slide(4, 0.6, 0.1)]).clip());
const riftOpen = (root: number, seed: number, taps: number) => () => {
  const s = new Sound(1.5, seed);
  s.noise(0, 0.5, 'bp', pts([0, 300], [0.12, 2600], [0.5, 700]), 1.1, pts([0, 0], [0.09, 0.7], [0.16, 0.35], [0.5, 0]));
  s.sine(0, 0.7, slide(root * 0.25, root * 0.5, 0.07), pts([0, 0], [0.08, 0.8], [0.7, 0]));
  for (let k = 0; k < taps; k++) for (const [r, a] of [[1, 0.42], [1.5, 0.3], [2, 0.16], [3.01, 0.08]] as const)
    s.sine(0.05 + k * 0.085, 1.3 - k * 0.085, (t) => root * r * (1 + 0.012 * Math.sin(38 * t) * Math.exp(-t * 7)), pts([0, 0], [0.05, a], [0.25, a * 0.45], [1.2, 0]));
  return s.clip();
};
def('riftOpen.a', riftOpen(587.33, 6, 1));
def('riftOpen.b', riftOpen(392, 7, 2));
def('riftClose', () => new Sound(0.6, 8)
  .noise(0, 0.36, 'bp', pts([0, 700], [0.28, 3800], [0.36, 900]), 1.3, pts([0, 0], [0.24, 0.6], [0.34, 0]))
  .sine(0, 0.34, pts([0, 520], [0.3, 180]), pts([0, 0], [0.05, 0.35], [0.3, 0.12], [0.34, 0]))
  .modes(0.3, 420, [[1, 0.05, 0.6], [2.7, 0.03, 0.3]]).clip());
const whoosh = (seed: number, len: number, lo: number, hi: number, air: number): Recipe => () => {
  const mk = (sd: number, off: number) => new Sound(len + 0.1, sd)
    .noise(off, len, 'bp', pts([0, lo], [len * 0.32, hi], [len, lo * 0.7]), 0.8, hump(len, 0.3, 0.9))
    .noise(off, len, 'hp', 4200, 0.7, hump(len * 0.7, 0.35, air))
    .noise(off, len, 'lp', pts([0, 420], [len * 0.3, 260], [len, 90]), 0.9, hump(len, 0.32, 1.3));
  const mid = new Sound(len + 0.1, seed + 9).sine(0, len, pts([0, hi * 0.17], [len * 0.35, hi * 0.13], [len, hi * 0.06]), hump(len, 0.3, 0.5), [2.01, 0.6]);
  return mixdown(len + 0.1, [{ s: mk(seed, 0), pan: -0.8 }, { s: mk(seed + 1, 0.03), pan: 0.8 }, { s: mid }]);
};
def('pass.soft', whoosh(10, 0.75, 260, 1300, 0.04));
def('pass.fast', whoosh(20, 1.0, 380, 2700, 0.16));

// ---------------------------------------------------------------- body
type Mode = [number, number, number];
const STEP: Record<string, { base: number; modes: Mode[]; ring: number; grit: number; gritF: number; body: number; bodyF: number; loud?: number }> = {
  ceramic: { base: 610, modes: [[1, 0.022, 0.5], [1.83, 0.016, 0.4], [3.1, 0.01, 0.25]], ring: 0.5, grit: 0.3, gritF: 2600, body: 0.9, bodyF: 150 },
  tile: { base: 930, modes: [[1, 0.018, 0.5], [2.1, 0.013, 0.4], [3.7, 0.008, 0.3]], ring: 0.55, grit: 0.32, gritF: 3600, body: 0.7, bodyF: 170 },
  plaster: { base: 380, modes: [[1, 0.014, 0.4], [1.6, 0.01, 0.3]], ring: 0.3, grit: 0.7, gritF: 1700, body: 0.9, bodyF: 125 },
  concrete: { base: 300, modes: [[1, 0.013, 0.4], [1.7, 0.009, 0.3]], ring: 0.3, grit: 0.55, gritF: 1300, body: 1.1, bodyF: 105 },
  graphite: { base: 350, modes: [[1, 0.05, 0.4], [1.58, 0.04, 0.35], [2.43, 0.03, 0.25], [3.9, 0.02, 0.15]], ring: 0.55, grit: 0.25, gritF: 1900, body: 1, bodyF: 120 },
  brass: { base: 520, modes: [[1, 0.09, 0.35], [2.01, 0.07, 0.3], [3.36, 0.05, 0.2], [5.1, 0.03, 0.1]], ring: 0.6, grit: 0.2, gritF: 2800, body: 0.8, bodyF: 135 },
  hull: { base: 145, modes: [[1, 0.11, 0.6], [1.71, 0.08, 0.4], [2.9, 0.05, 0.25], [4.6, 0.03, 0.12]], ring: 0.7, grit: 0.18, gritF: 1100, body: 1, bodyF: 80 },
  spring: { base: 170, modes: [[1, 0.07, 0.7], [2.02, 0.04, 0.3]], ring: 0.8, grit: 0.12, gritF: 800, body: 0.7, bodyF: 95 },
  glow: { base: 1250, modes: [[1, 0.035, 0.4], [2.6, 0.02, 0.25], [4.1, 0.012, 0.12]], ring: 0.5, grit: 0.15, gritF: 3800, body: 0.7, bodyF: 160 },
  bridge: { base: 1480, modes: [[1, 0.12, 0.3], [1.5, 0.1, 0.24], [2.67, 0.06, 0.12]], ring: 0.5, grit: 0.12, gritF: 4600, body: 0.6, bodyF: 165 },
  grate: { base: 780, modes: [[1, 0.06, 0.3], [1.37, 0.05, 0.3], [2.11, 0.04, 0.25], [3.3, 0.03, 0.18]], ring: 0.6, grit: 0.3, gritF: 3000, body: 0.7, bodyF: 140 },
  // floors of the station: polished marble, black honed stone, deck plates
  stone: { base: 1180, modes: [[1, 0.013, 0.5], [2.37, 0.009, 0.32], [4.31, 0.005, 0.2]], ring: 0.5, grit: 0.16, gritF: 3300, body: 0.95, bodyF: 128, loud: 0.148 },
  slate: { base: 790, modes: [[1, 0.014, 0.45], [2.21, 0.01, 0.3], [3.9, 0.006, 0.18]], ring: 0.45, grit: 0.18, gritF: 2500, body: 1.05, bodyF: 106, loud: 0.15 },
  steel: { base: 236, modes: [[1, 0.1, 0.45], [1.47, 0.085, 0.36], [2.09, 0.06, 0.28], [3.56, 0.035, 0.16], [5.18, 0.02, 0.09]], ring: 0.65, grit: 0.18, gritF: 2100, body: 0.95, bodyF: 88, loud: 0.185 },
};
export const STEP_MATS = Object.keys(STEP);
for (const [name, m] of Object.entries(STEP)) many(`step.${name}`, 4, (v) => () => {
  const r = rng(v * 31 + name.length * 7), s = new Sound(0.55, v * 13 + name.charCodeAt(0)), b = m.base * (0.93 + 0.14 * r()), toe = 0.045 + 0.03 * r();
  for (const [t, g] of [[0.002, 1], [toe, 0.45]] as const) {
    s.modes(t, b * (t > 0.01 ? 1.12 : 1), m.modes, m.ring * g * 1.5);
    s.noise(t, 0.07, 'bp', m.gritF * (0.85 + 0.3 * r()), 0.8, perc(0.002, 0.012 + 0.01 * m.grit, m.grit * g));
    s.sine(t, 0.12, slide(m.bodyF * 1.5, m.bodyF, 0.012), perc(0.002, 0.02, m.body * g * 0.5));
  }
  if (m.grit > 0.5) s.grains(0.01, 0.11, 160, (_t, q) => m.gritF * (0.6 + 1.8 * q()), 0.0022, slide(0.24, 0.02, 0.05));
  return s.lowpass(7000).clip();
}, m.loud);
def('jump', () => new Sound(0.4, 41).noise(0, 0.22, 'bp', pts([0, 500], [0.1, 1100], [0.22, 600]), 0.7, hump(0.22, 0.3, 0.55), true)
  .sine(0, 0.1, slide(170, 95, 0.02), perc(0.003, 0.02, 0.5)).clip());
many('land', 3, (v) => () => new Sound(0.6, 50 + v).sine(0, 0.35, slide(135, 58, 0.03), perc(0.002, 0.055, 1))
  .noise(0, 0.25, 'lp', slide(1500, 260, 0.03), 0.7, perc(0.001, 0.035, 0.9), true).noise(0.03, 0.2, 'bp', 1300 + v * 160, 0.7, perc(0.01, 0.03, 0.16)).clip());
def('land.heavy', () => new Sound(1.2, 55).sine(0, 0.8, slide(120, 38, 0.05), perc(0.002, 0.14, 1.1), [0.5, slide(1.6, 0, 0.05)])
  .noise(0, 0.5, 'lp', slide(2600, 160, 0.05), 0.7, perc(0.001, 0.07, 1.1), true).grains(0.02, 0.4, slide(160, 20, 0.12), (_t, r) => 700 + 2400 * r(), 0.004, slide(0.2, 0.01, 0.12))
  .modes(0.002, 210, [[1, 0.09, 0.3], [1.7, 0.06, 0.22], [2.9, 0.04, 0.12]]).clip());
def('grab', () => new Sound(0.6, 60).sine(0, 0.3, slide(220, 440, 0.05), pts([0, 0], [0.05, 0.3], [0.3, 0]), [2, 0.5])
  .modes(0.035, 640, [[1, 0.05, 0.4], [2.4, 0.03, 0.25], [4.7, 0.015, 0.15]]).noise(0.03, 0.05, 'bp', 2400, 1, perc(0.001, 0.008, 0.4)).clip());
def('drop', () => new Sound(0.5, 61).sine(0, 0.26, slide(430, 190, 0.05), pts([0, 0], [0.03, 0.32], [0.26, 0]), [2, 0.5])
  .modes(0.01, 480, [[1, 0.04, 0.35], [2.4, 0.02, 0.2]]).noise(0.008, 0.04, 'bp', 1700, 1, perc(0.001, 0.008, 0.4)).clip());
def('useFail', () => new Sound(0.35, 62).sine(0, 0.08, 185, perc(0.003, 0.022, 0.6), [1, 0.8]).sine(0.095, 0.1, 156, perc(0.003, 0.028, 0.6), [1, 0.8]).clip());
many('impact', 4, (v) => () => {
  const s = new Sound(0.9, 70 + v), b = 205 * (0.94 + v * 0.035);
  return s.modes(0.001, b, [[1, 0.075, 0.6], [1.52, 0.06, 0.45], [2.31, 0.045, 0.35], [3.17, 0.032, 0.22], [4.62, 0.02, 0.15], [6.8, 0.012, 0.08]])
    .noise(0, 0.12, 'bp', slide(3000, 900, 0.02), 0.7, perc(0.0008, 0.014, 0.7)).sine(0, 0.25, slide(130, 72, 0.02), perc(0.001, 0.04, 0.8)).lowpass(6500).clip();
});

// ---------------------------------------------------------------- machines
const thunk = (s: Sound, t: number, f: number, g = 1) => s.sine(t, 0.2, slide(f * 1.6, f, 0.015), perc(0.0015, 0.032, 0.9 * g))
  .noise(t, 0.08, 'bp', 1500, 0.8, perc(0.001, 0.012, 0.5 * g)).modes(t, f * 4.3, [[1, 0.035, 0.22], [1.61, 0.025, 0.16], [2.7, 0.016, 0.1]], g);
export const chime = (s: Sound, t: number, m: number, g = 1, tau = 0.22) => s.modes(t, hz(m), [[1, tau, 0.4], [2, tau * 0.55, 0.12], [3.01, tau * 0.3, 0.07], [5.4, tau * 0.12, 0.04]], g, 0.004);
def('button.on', () => chime(chime(thunk(new Sound(1.2, 80), 0, 92), 0.05, 74, 0.7), 0.13, 81, 0.75).clip());
def('button.off', () => chime(chime(thunk(new Sound(1, 81), 0, 105, 0.8), 0.04, 81, 0.5, 0.14), 0.12, 74, 0.5, 0.14).clip());
def('pedestal.on', () => chime(new Sound(1, 82).noise(0, 0.03, 'bp', 3200, 1, perc(0.0008, 0.005, 0.7)).modes(0.001, 1150, [[1, 0.014, 0.5], [2.3, 0.01, 0.3]]).sine(0, 0.1, slide(260, 150, 0.01), perc(0.001, 0.02, 0.6)), 0.03, 78, 0.6).clip());
def('pedestal.off', () => chime(chime(thunk(new Sound(1, 83), 0, 120, 0.5), 0.01, 73, 0.5, 0.12), 0.11, 66, 0.55, 0.16).clip());
def('tick', () => new Sound(0.16, 84).modes(0, 1650, [[1, 0.007, 0.6], [2.61, 0.004, 0.3]]).sine(0, 0.05, slide(420, 260, 0.006), perc(0.0008, 0.008, 0.5)).clip());
def('tock', () => new Sound(0.16, 85).modes(0, 1240, [[1, 0.008, 0.6], [2.61, 0.004, 0.3]]).sine(0, 0.05, slide(330, 210, 0.006), perc(0.0008, 0.009, 0.5)).clip());
const servo = (s: Sound, t: number, d: number, f0: number, f1: number) => s
  .noise(t, d, 'bp', pts([0, 500], [d * 0.4, 1500], [d, 650]), 1.1, hump(d, 0.35, 0.45), true)
  .sine(t, d, pts([0, f0], [d * 0.7, f1], [d, f1 * 0.92]), hump(d, 0.4, 0.22), [2.02, 1.1]).sine(t, d, pts([0, f0 * 3.02], [d * 0.7, f1 * 3.02]), hump(d, 0.4, 0.05));
def('door.open', () => thunk(thunk(servo(new Sound(1.3, 90), 0.05, 0.62, 118, 205), 0, 130, 0.6), 0.64, 84, 0.9).clip());
def('door.close', () => thunk(servo(new Sound(1.3, 91), 0, 0.55, 205, 112), 0.53, 70, 1.3).clip());
def('receiver.on', () => {
  const s = new Sound(1.8, 92).noise(0, 0.35, 'bp', pts([0, 900], [0.35, 4200]), 2, pts([0, 0], [0.2, 0.12], [0.35, 0]));
  return chime(chime(chime(s, 0.02, 74, 0.8, 0.4), 0.11, 81, 0.8, 0.42), 0.2, 86, 0.7, 0.45).clip();
});
def('receiver.off', () => chime(chime(new Sound(1.2, 93), 0, 81, 0.6, 0.18), 0.1, 74, 0.65, 0.24).clip());
def('relay.on', () => chime(chime(new Sound(1.2, 94), 0, 81, 0.7, 0.25), 0.06, 88, 0.55, 0.25).clip());
def('relay.off', () => chime(new Sound(0.8, 95), 0, 76, 0.6, 0.14).clip());
def('power.on', () => new Sound(1.1, 96).sine(0, 1, slide(70, 165, 0.16), pts([0, 0], [0.12, 0.55], [0.35, 0.3], [1, 0]), [2, slide(3, 0.4, 0.2)])
  .noise(0, 0.6, 'bp', slide(400, 2600, 0.15), 1.6, pts([0, 0], [0.12, 0.3], [0.6, 0])).clip());
def('power.off', () => new Sound(1.1, 97).sine(0, 0.9, slide(165, 48, 0.2), pts([0, 0], [0.02, 0.5], [0.9, 0]), [2, slide(1.6, 0.2, 0.2)])
  .noise(0, 0.5, 'bp', slide(2200, 300, 0.12), 1.4, pts([0, 0], [0.02, 0.25], [0.5, 0])).clip());
def('dropper', () => new Sound(1.1, 98).noise(0, 0.5, 'bp', pts([0, 260], [0.16, 760], [0.5, 380]), 3.5, hump(0.45, 0.3, 0.9), true)
  .modes(0.17, 172, [[1, 0.09, 0.6], [2.76, 0.04, 0.25], [5.4, 0.02, 0.1]]).noise(0.2, 0.55, 'hp', 3600, 0.8, perc(0.02, 0.12, 0.13)).clip());
def('dissolve', () => {
  const s = new Sound(1.8, 99).grains(0, 1.2, pts([0, 60], [0.35, 260], [1.2, 30]), (t, r) => (900 + 2600 * t) * (0.6 + 1.1 * r()), 0.012, pts([0, 0.35], [0.4, 0.3], [1.2, 0.05]))
    .noise(0, 1.1, 'bp', pts([0, 500], [1.1, 4200]), 1.2, hump(1.1, 0.25, 0.35)).sine(0, 0.9, pts([0, 210], [0.9, 640]), hump(0.9, 0.2, 0.25), [1.5, pts([0, 2.5], [0.9, 0])]);
  return space(s.clip(), 1.2, 0.25, 6000, 0.4);
});
def('launch', () => new Sound(1.1, 100).sine(0, 0.5, pts([0, 75], [0.14, 260], [0.5, 340]), pts([0, 0], [0.015, 0.9], [0.18, 0.4], [0.5, 0]), [0.5, slide(2.2, 0.2, 0.1)])
  .noise(0, 0.8, 'bp', pts([0, 500], [0.12, 2800], [0.8, 900]), 0.8, pts([0, 0], [0.02, 0.8], [0.2, 0.35], [0.8, 0])).modes(0, 260, [[1, 0.06, 0.4], [2.3, 0.04, 0.25]]).clip());
def('bounce', () => new Sound(1, 101).sine(0, 0.8, (t) => 105 + 90 * (1 - Math.exp(-t / 0.05)) + 24 * Math.sin(TAU2 * 9 * t) * Math.exp(-t / 0.18), pts([0, 0], [0.01, 1], [0.15, 0.5], [0.8, 0]), [1, slide(1.4, 0.15, 0.12)])
  .sine(0, 0.6, (t) => 420 + 210 * (1 - Math.exp(-t / 0.06)), perc(0.006, 0.11, 0.2)).noise(0, 0.1, 'lp', 900, 0.8, perc(0.002, 0.02, 0.6)).clip());
export const TAU2 = Math.PI * 2;

// Sentries are courteous. They clear their throat, ask twice, then shoot.
const peep = (s: Sound, t: number, f0: number, f1: number, d = 0.11, g = 0.5) => s.sine(t, d + 0.05, pts([0, f0], [d, f1]), pts([0, 0], [0.012, g], [d * 0.7, g * 0.8], [d + 0.04, 0]), [2, 0.35]).sine(t, d + 0.05, pts([0, f0 * 2], [d, f1 * 2]), hump(d, 0.3, g * 0.12));
def('sentry.notice', () => peep(peep(new Sound(0.6, 110), 0, 740, 880), 0.15, 988, 1175, 0.14).clip());
def('sentry.lock', () => peep(peep(peep(new Sound(0.6, 111), 0, 988, 988, 0.05), 0.09, 988, 988, 0.05), 0.18, 1318, 1330, 0.12).clip());
def('sentry.lost', () => peep(peep(new Sound(0.6, 112), 0, 988, 880, 0.1, 0.4), 0.15, 784, 640, 0.17, 0.4).clip());
many('shot', 3, (v) => () => new Sound(0.45, 113 + v).noise(0, 0.12, 'bp', slide(4200, 900, 0.018), 0.8, perc(0.0006, 0.02, 0.9)).sine(0, 0.18, slide(900 + v * 60, 140, 0.018), perc(0.0008, 0.035, 0.8), [1.4, slide(3, 0, 0.02)])
  .modes(0.002, 1900, [[1, 0.02, 0.15], [1.7, 0.014, 0.1]]).lowpass(7500).clip());
def('topple', () => {
  const s = new Sound(1.9, 118);
  for (const [t, f, g] of [[0.1, 300, 1], [0.34, 340, 0.6], [0.5, 390, 0.35], [0.6, 420, 0.2]] as const) s.modes(t, f, [[1, 0.05, 0.5], [1.7, 0.04, 0.3], [3.2, 0.02, 0.18]], g).noise(t, 0.05, 'bp', 1900, 0.8, perc(0.001, 0.012, 0.5 * g));
  return peep(peep(peep(s, 0, 1175, 1318, 0.09), 0.72, 988, 830, 0.16, 0.35), 1, 740, 440, 0.42, 0.33).clip();
});
def('hurt', () => new Sound(0.8, 120).sine(0, 0.4, slide(150, 62, 0.05), perc(0.003, 0.08, 1), [0.5, 0.8]).noise(0, 0.25, 'lp', slide(1800, 300, 0.05), 0.8, perc(0.002, 0.045, 0.6), true)
  .sine(0, 0.7, 1860, pts([0, 0], [0.03, 0.05], [0.7, 0])).clip());
def('death', () => {
  const s = new Sound(1.7, 121).sine(0, 1.6, slide(294, 41, 0.42), pts([0, 0], [0.02, 0.8], [1, 0.4], [1.6, 0]), [1.005, slide(2.4, 0.2, 0.3)]).sine(0, 1.2, slide(440, 58, 0.35), pts([0, 0], [0.02, 0.25], [1.2, 0]))
    .noise(0, 1.3, 'lp', slide(3600, 120, 0.2), 0.8, pts([0, 0], [0.01, 0.7], [0.3, 0.25], [1.3, 0]), true).sine(0, 0.4, slide(110, 44, 0.05), perc(0.002, 0.1, 0.8));
  return space(s.clip(), 1.8, 0.3, 1800, 0.8);
});
def('respawn', () => {
  const s = new Sound(1.5, 122).noise(0, 0.6, 'bp', pts([0, 300], [0.55, 2600], [0.6, 1200]), 1.2, pts([0, 0], [0.5, 0.35], [0.6, 0]));
  for (const [t, m] of [[0.34, 62], [0.42, 69], [0.5, 74], [0.6, 78]]) chime(s, t, m, 0.6, 0.3);
  return space(s.clip(), 1.6, 0.3, 5000, 0.6);
});
def('checkpoint', () => space(chime(chime(new Sound(1.4, 123), 0, 69, 0.8, 0.35), 0.14, 76, 0.8, 0.45).clip(), 1.6, 0.25, 5000, 0.6));
def('shuffle', () => new Sound(0.7, 124).noise(0, 0.45, 'bp', pts([0, 400], [0.2, 1100], [0.45, 500]), 1, hump(0.45, 0.4, 0.5), true).modes(0.36, 300, [[1, 0.04, 0.4], [1.8, 0.03, 0.2]]).clip());

/**
 * The gravity turn, the signature moment. An inhale; the room leans (a deep pendulum tone that swings past its new
 * rest and settles, while a glass chord glides with it); the new floor locks home; the plumb bob rings.
 */
const LOCK = 0.42; // the camera has turned 96 % of the way by then
def('gravity.body', () => {
  const lean = (t: number) => (t < LOCK ? 66 - 34 * Math.sin((Math.PI * t) / LOCK / 1.25) : 44 + 9 * Math.exp(-(t - LOCK) / 0.22) * Math.cos((t - LOCK) * 13));
  const mid = new Sound(3, 130)
    .sine(0, 2.6, lean, pts([0, 0], [0.2, 0.42], [LOCK - 0.05, 0.16], [LOCK + 0.02, 1], [1.1, 0.42], [2.4, 0]), [1, pts([0, 0.4], [LOCK, 1.4], [1.2, 0.3])])
    .sine(0, 2.2, (t) => lean(t) * 2.005, pts([0, 0], [0.18, 0.26], [LOCK - 0.05, 0.1], [LOCK + 0.02, 0.5], [1, 0.2], [2.2, 0]))
    .sine(0, 1.7, (t) => lean(t) * 4.02, pts([0, 0], [0.18, 0.2], [LOCK - 0.05, 0.08], [LOCK + 0.02, 0.32], [0.9, 0.1], [1.7, 0]), [0.5, 0.8]) // small speakers need this one
    .sine(LOCK, 0.5, slide(170, 46, 0.035), perc(0.002, 0.12, 1.6))
    .noise(LOCK, 0.4, 'lp', slide(2400, 180, 0.05), 0.8, perc(0.001, 0.07, 1.3), true)
    .modes(LOCK, 98, [[1, 0.3, 0.5], [1.63, 0.2, 0.3], [2.71, 0.13, 0.22], [4.1, 0.08, 0.13], [6.3, 0.04, 0.07]])
    .modes(LOCK + 0.13, 131, [[1, 0.1, 0.16], [2.3, 0.07, 0.1]]);
  const air = (seed: number, flip: number) => new Sound(3, seed)
    .noise(0, LOCK + 0.05, 'bp', pts([0, 240], [LOCK * 0.8, 1900 + flip * 500], [LOCK + 0.05, 500]), 1.3, pts([0, 0], [LOCK * 0.7, 0.6], [LOCK - 0.02, 0.1], [LOCK + 0.04, 0]))
    .noise(LOCK, 1.8, 'bp', (t) => 700 + 420 * Math.sin(t * 5 + flip * 3) * Math.exp(-t * 1.6), 1.6, pts([0, 0], [0.09, 0.22], [1.8, 0]), true)
    .grains(LOCK + 0.02, 0.9, slide(70, 8, 0.25), (_t, r) => 500 + 1700 * r(), 0.007, slide(0.13, 0.01, 0.3));
  return space(mixdown(3, [{ s: mid }, { s: air(131, 0), pan: -0.85 }, { s: air(132, 1), pan: 0.85 }]), 2.6, 0.3, 2600, 1);
}, 0.2);
def('gravity.tone', () => {
  // each partial of a D(add9) stack slides in from a different wrong place; all arrive at the lock
  const notes: [number, number, number, number][] = [[50, 57, 0, 0.5], [57, 50, -0.5, 0.42], [62, 69, 0.5, 0.36], [66, 61, -0.75, 0.28], [69, 74, 0.75, 0.24], [76, 71, -0.3, 0.17], [81, 88, 0.35, 0.09]];
  const parts = notes.map(([m, from, pan, a], i) => {
    const glide = (t: number) => { const x = smooth(t / LOCK); return hz(from + (m - from) * (x + 0.09 * Math.sin(Math.PI * x))) * (1 + 0.006 * Math.sin(t * 9 + i) * Math.exp(-Math.max(0, t - LOCK) * 2.2)); };
    const env = pts([0, 0], [LOCK * 0.65, a * 0.5], [LOCK - 0.03, a * 0.3], [LOCK + 0.03, a], [LOCK + 0.7, a * 0.5], [3, 0]);
    return { s: new Sound(3.1, 140 + i).sine(0, 3, glide, env, [2, pts([0, 1.6], [LOCK, 0.9], [LOCK + 0.5, 0.15])]).sine(0, 3, (t) => glide(t) * 1.004, (t) => env(t) * 0.5), pan };
  });
  // plumb bob: a brass weight on a wire
  parts.push({ s: new Sound(3.1, 150).modes(LOCK + 0.015, hz(74), [[1, 0.55, 0.3], [2.76, 0.3, 0.16], [5.4, 0.16, 0.09], [8.9, 0.07, 0.04]], 1, 0.001), pan: 0.1 });
  return space(mixdown(3.1, parts), 3.2, 0.4, 4500, 1.4);
}, 0.17);

def('complete', () => {
  const s: { s: Sound; pan: number; t: number }[] = [];
  [[50, 0, 0], [57, 0.02, -0.3], [62, 0.13, 0.3], [66, 0.26, -0.5], [69, 0.39, 0.5], [73, 0.52, -0.25], [76, 0.65, 0.25], [81, 0.95, 0]].forEach(([m, t, pan], i) => {
    s.push({ s: chime(new Sound(3.2, 160 + i), 0, m, 0.8, m < 60 ? 0.9 : 0.6).sine(0, 3, hz(m) * 1.002, pts([0, 0], [0.4, 0.1], [3, 0])), pan, t });
  });
  return space(mixdown(4.2, s), 2.8, 0.35, 5500, 1);
});

// ---------------------------------------------------------------- interface
def('ui.hover', () => new Sound(0.1, 170).sine(0, 0.07, 1480, perc(0.002, 0.009, 0.4)).clip(), 0.05);
def('ui.click', () => new Sound(0.35, 171).sine(0, 0.06, slide(500, 300, 0.01), perc(0.001, 0.012, 0.5)).modes(0.002, 1174.7, [[1, 0.045, 0.35], [2.5, 0.02, 0.1]], 1, 0.002).clip(), 0.09);
def('ui.back', () => new Sound(0.35, 172).sine(0, 0.06, slide(400, 230, 0.01), perc(0.001, 0.014, 0.5)).modes(0.002, 783.99, [[1, 0.05, 0.35], [2.5, 0.02, 0.1]], 1, 0.002).clip(), 0.09);
def('ui.hint', () => space(chime(chime(new Sound(1.3, 173), 0, 78, 0.6, 0.25), 0.12, 76, 0.6, 0.35).clip(), 1.4, 0.25, 5000, 0.5), 0.1);
def('ui.results', () => space(chime(chime(chime(chime(new Sound(2, 174), 0, 62, 0.6, 0.6), 0.09, 69, 0.55, 0.5), 0.18, 74, 0.5, 0.5), 0.3, 78, 0.45, 0.6).clip(), 2, 0.3, 5000, 0.8), 0.11);
def('ui.intro', () => space(new Sound(2.6, 175).sine(0, 2.4, slide(58, 73.4, 0.3), pts([0, 0], [0.5, 0.7], [2.4, 0])).sine(0.2, 2.2, 293.66, pts([0, 0], [0.7, 0.13], [2.2, 0]), [1, 0.4]).sine(0.35, 2.1, 440, pts([0, 0], [0.7, 0.09], [2.1, 0]))
  .noise(0, 1.8, 'bp', pts([0, 250], [0.9, 1500], [1.8, 500]), 1, hump(1.8, 0.45, 0.16)).clip(), 2.4, 0.35, 4000, 0.8), 0.12);

// ---------------------------------------------------------------- loops
loopDef('loop.laser', () => ({ sr: 32000, ch: [loop(3, 200, (s) => s.noise(0, s.sec, 'bp', 5200, 2.5, 0.05).grains(0, s.sec, 28, (_t, r) => 2500 + 3500 * r(), 0.002, 0.06), (s) => {
  const L = (f: number) => loopHz(f, 3), w = loopHz(5.3, 3);
  for (const [f, a] of [[110, 0.4], [220.6, 0.3], [331, 0.2], [441.3, 0.12], [662, 0.07], [1103, 0.03]]) s.sine(0, s.sec, L(f), (t) => a * (1 + 0.18 * Math.sin(TAU2 * w * t + f)), [1, 0.5]);
}, 32000)] }));
loopDef('loop.bridge', () => {
  const side = (o: number) => loop(5, 210 + o, (s) => s.noise(0, s.sec, 'bp', 3300, 3, 0.05), (s) => {
    [523.25, 784, 1046.5, 1318.5, 1568, 2093].forEach((f, i) => { const w = loopHz(0.4 + 0.2 * i + 0.2 * o, 5); s.sine(0, s.sec, loopHz(f * (1 + 0.0012 * o * (i % 2 ? 1 : -1)), 5), (t) => (0.24 / (1 + i * 0.6)) * (0.55 + 0.45 * Math.sin(TAU2 * w * t + i * 2.1 + o))); });
  }, 32000);
  return { sr: 32000, ch: [side(0)] };
}, 0.1);
loopDef('loop.funnel', () => ({ sr: 22050, ch: [loop(4, 220, (s) => s.noise(0, s.sec, 'bp', (t) => 420 + 160 * Math.sin((TAU2 * t) / 2), 1.6, 0.35, true), (s) => {
  const w = loopHz(1.25, 4);
  [73.4, 110, 146.8, 220.2, 293.6].forEach((f, i) => s.sine(0, s.sec, loopHz(f, 4), (t) => [0.6, 0.42, 0.36, 0.2, 0.1][i] * (0.7 + 0.3 * Math.sin(TAU2 * w * t - i * 0.9)), [2, 0.35]));
}, 22050)] }));
loopDef('loop.acid', () => ({ sr: 32000, ch: [loop(7, 230, (s) => {
  s.noise(0, s.sec, 'lp', 420, 0.8, 0.3, true).noise(0, s.sec, 'bp', 2400, 0.9, 0.02);
  for (let t = 0.02; t < s.sec - 0.25; t += 0.03 + 0.16 * s.r()) { const f = 170 + 560 * s.r() ** 2, d = 0.04 + 0.1 * s.r(); s.sine(t, d, (x) => f * (1 + (1.1 * x) / d), hump(d, 0.25, 0.12 + 0.34 * s.r())); }
}, undefined, 32000)] }));
const wind = (seed: number, f: number, q: number, dep: number) => loop(8, seed, (s) => s.noise(0, s.sec, 'bp', (t) => f * (1 + dep * Math.sin(t * 1.7 + seed) + dep * 0.7 * Math.sin(t * 4.3)), q, (t) => 0.7 + 0.3 * Math.sin(t * 2.6 + seed), true), undefined, 32000);
loopDef('loop.wind', () => ({ sr: 32000, ch: [wind(240, 420, 0.8, 0.22), wind(241, 460, 0.8, 0.22)] }));
loopDef('loop.gale', () => ({ sr: 32000, ch: [wind(242, 1900, 1.1, 0.2), wind(243, 2100, 1.1, 0.2)] }));
loopDef('loop.field', () => ({ sr: 32000, ch: [loop(4, 250, (s) => s.noise(0, s.sec, 'bp', 2100, 1.6, (t) => 0.2 + 0.1 * Math.sin(t * TAU2 * 1.5)).grains(0, s.sec, 35, (_t, r) => 1800 + 3400 * r(), 0.003, 0.14), (s) => { s.sine(0, s.sec, loopHz(98, 4), 0.1, [3, 1]); }, 32000)] }));
loopDef('loop.plumb', () => ({ sr: 32000, ch: [loop(8, 251, (s) => { for (let t = 0.05; t < s.sec - 1; t += 0.12 + 0.35 * s.r()) { const m = [74, 78, 81, 86, 88][Math.floor(s.r() * 5)]; s.sine(t, 0.8, slide(hz(m) * 1.03, hz(m) * 0.94, 0.4), perc(0.03, 0.14, 0.1 + 0.16 * s.r())); } }, (s) => { s.sine(0, s.sec, loopHz(146.8, 8), 0.07); }, 32000)] }), 0.09);
loopDef('loop.mover', () => ({ sr: 22050, ch: [loop(3, 252, (s) => s.noise(0, s.sec, 'bp', 700, 1, 0.3, true), (s) => { for (const [f, a] of [[61, 0.5], [122, 0.35], [183, 0.2], [367, 0.08]]) s.sine(0, s.sec, loopHz(f, 3), (t) => a * (0.8 + 0.2 * Math.sin(TAU2 * loopHz(7, 3) * t)), [1, 0.7]); }, 22050)] }));
loopDef('loop.exit', () => ({ sr: 32000, ch: [loop(6, 253, (s) => s.noise(0, s.sec, 'bp', 900, 1.2, 0.05, true), (s) => { [146.8, 220, 293.7, 370, 440].forEach((f, i) => s.sine(0, s.sec, loopHz(f, 6), (t) => (0.3 / (1 + i * 0.5)) * (0.6 + 0.4 * Math.sin((TAU2 * (i + 1) * t) / 6 + i)))); }, 32000)] }));
loopDef('loop.sentry', () => ({ sr: 32000, ch: [loop(3, 254, (s) => s.noise(0, s.sec, 'bp', 1700, 2, 0.04), (s) => { for (const [f, a] of [[196, 0.25], [394, 0.12], [591, 0.06]]) s.sine(0, s.sec, loopHz(f, 3), (t) => a * (0.75 + 0.25 * Math.sin((TAU2 * 2 * t) / 3))); }, 32000)] }));
/** unease under sentries: a low minor second that breathes */
loopDef('loop.tension', () => {
  const ch = (o: number) => loop(6, 255 + o, (s) => s.noise(0, s.sec, 'bp', 300, 1.4, (t) => 0.08 + 0.05 * Math.sin((TAU2 * t) / 1.5), true), (s) => {
    for (const [f, a] of [[73.42, 0.5], [77.78, 0.32], [146.8, 0.18], [155.6, 0.14], [220, 0.05]]) s.sine(0, s.sec, loopHz(f + o * 0.17, 6), (t) => a * (0.45 + 0.55 * Math.sin((Math.PI * t) / 0.75 + (f > 150 ? 1 : 0)) ** 4), [1, 0.35]);
  }, 22050);
  return { sr: 22050, ch: [ch(0), ch(1)] };
});
/** room tone per act. The station has its own, see station.ts */
export const tone = (seed: number, paint: (s: Sound, side: number) => void, hum: (s: Sound, side: number) => void, sr = 22050) => (): Clip => ({ sr, ch: [0, 1].map((k) => loop(12, seed + k * 3, (s) => paint(s, k), (s) => hum(s, k), sr, 1.5)) });
export const slow = (t: number, n: number, p = 0) => Math.sin((TAU2 * n * t) / 12 + p);
loopDef('tone.1', tone(260, (s) => s.noise(0, s.sec, 'lp', 520, 0.6, 0.5, true).noise(0, s.sec, 'bp', 2600, 0.7, 0.035), (s, k) => { s.sine(0, s.sec, loopHz(100, 12), 0.03).sine(0, s.sec, loopHz(200.2 + k * 0.17, 12), 0.012); }), 0.05);
loopDef('tone.2', tone(270, (s) => { s.noise(0, s.sec, 'lp', 340, 0.7, 0.6, true); for (let t = 0.3; t < s.sec - 0.3; t += 0.75) s.modes(t + 0.02 * s.r(), 540 + 60 * s.r(), [[1, 0.012, 0.05], [2.3, 0.008, 0.03]]); }, (s, k) => { for (const [f, a] of [[55, 0.14], [110.1, 0.08], [165, 0.04]]) s.sine(0, s.sec, loopHz(f + k * 0.09, 12), (t) => a * (0.8 + 0.2 * slow(t, 5, k))); }), 0.05);
loopDef('tone.3', tone(280, (s, k) => {
  s.noise(0, s.sec, 'lp', 260, 0.7, 0.8, true).noise(0, s.sec, 'bp', 1100, 0.6, (t) => 0.05 + 0.02 * Math.sin(t * 0.9 + k), true);
  for (let t = 0.4; t < s.sec - 0.6; t += 1.8 + 4.5 * s.r()) { const f = 700 + 900 * s.r(); s.sine(t, 0.12, (x) => f * (1 + 3 * x), perc(0.002, 0.018, 0.1 + 0.12 * s.r())); }
}, (s, k) => { s.sine(0, s.sec, loopHz(49 + k * 0.1, 12), (t) => 0.12 * (0.7 + 0.3 * slow(t, 2))); }), 0.05);
loopDef('tone.4', tone(290, (s, k) => s.noise(0, s.sec, 'bp', (t) => 240 + 90 * Math.sin(t * 0.52 + k * 2), 1.1, 0.7, true).noise(0, s.sec, 'bp', (t) => 1500 + 500 * Math.sin(t * 0.31 + k), 3, 0.05), (s, k) => { for (const [f, a, n] of [[36.7, 0.2, 1], [55, 0.12, 2], [164.8, 0.02, 3]]) s.sine(0, s.sec, loopHz(f + k * 0.08, 12), (t) => a * (0.6 + 0.4 * slow(t, n, k * 1.5))); }), 0.05);

// ---------------------------------------------------------------- instruments. Sampled every few semitones, see NOTES.
export const NOTES: Record<string, number[]> = {};
const inst = (name: string, notes: number[], loud: number, f: (m: number) => Clip) => { NOTES[name] = notes; for (const m of notes) def(`${name}.${m}`, () => f(m), loud); };

// instruments below 32 kHz are dark by nature, so the lower rate costs nothing
inst('ep', [38, 43, 48, 53, 58, 63, 68, 73, 78, 83], 0.14, (m) => {
  const f = hz(m), k = clamp((84 - m) / 46), s = new Sound(3.4 + 2 * k, m, 32000), tau = 0.7 + 1.1 * k;
  s.sine(0, s.sec, f, perc(0.003, tau, 0.6), [1, perc(0.002, 0.45 + 0.3 * k, 0.55 + 0.6 * k)]);
  s.sine(0, s.sec, f * 1.0011, perc(0.004, tau * 1.1, 0.34));
  s.sine(0, 1.6, f * (m > 70 ? 5 : 7.02), perc(0.001, 0.12 + 0.16 * k, 0.085)).sine(0, 1.2, f * 3.003, perc(0.002, 0.2 + 0.2 * k, 0.07)).noise(0, 0.03, 'bp', 1600, 0.7, perc(0.001, 0.006, 0.12));
  const e = s.d.length; for (let i = 0; i < 8000; i++) s.d[e - 1 - i] *= i / 8000;
  return s.clip();
});
inst('glass', [62, 67, 72, 77, 82, 87, 92], 0.1, (m) => {
  const f = hz(m), s = new Sound(4.6, m, 32000), e = (a: number, tau: number, at = 0.05) => (t: number) => perc(at, tau, a)(t) * smooth((4.6 - t) / 0.8);
  return s.sine(0, 4.6, f, e(0.5, 1.2)).sine(0, 4.6, f + 0.9, e(0.3, 1.3)).sine(0, 4.6, f * 2.003, e(0.12, 0.8)).sine(0, 3.4, f * 3.02, e(0.085, 0.45, 0.02)).sine(0, 1.6, f * 5.43, e(0.045, 0.2, 0.004))
    .noise(0, 4.6, 'bp', f * 2, 30, e(0.12, 0.9, 0.08)).noise(0, 2, 'bp', Math.min(9000, f * 6), 3, e(0.012, 0.35, 0.03)).clip();
});
inst('pluck', [38, 45, 52, 59, 66, 73, 80, 87], 0.12, (m) => {
  const f = hz(m), k = clamp((88 - m) / 50), s = new Sound(1.1 + k, m + 3);
  for (let h = 1; h <= 9; h++) if (f * h < 9000) s.sine(0, s.sec, f * h * (1 + 0.0004 * h * h), perc(0.0015, (0.16 + 0.32 * k) / h ** 0.75, (0.55 * Math.abs(Math.sin(h * 0.72))) / h ** 1.05));
  return s.noise(0, 0.03, 'bp', 1500, 0.8, perc(0.0008, 0.005, 0.2)).clip();
});
inst('bow', [36, 43, 50, 57, 64, 71], 0.11, (m) => {
  const f = hz(m), s = new Sound(9.5, m + 5, 22050), wob = rng(m);
  for (const [det, g] of [[1, 0.5], [1.0052, 0.36]] as const) for (let h = 1; h <= 10; h++) {
    if (f * h > 5200) break;
    const p = wob() * 6, q = 0.3 + 0.5 * wob();
    s.sine(0, 9.5, (t) => f * h * det * (1 + 0.0022 * Math.sin(t * 4.6 + det * 90) * smooth(t / 3) + 0.0016 * Math.sin(t * 0.9 + det * 50)), (t) => (g / h ** 1.35) * (0.7 + 0.3 * Math.sin(q * t * 2 + p)) * smooth(t / (1.3 + 0.12 * h)) * smooth((9.5 - t) / 3.4), undefined, wob() * 6);
  }
  return s.noise(0, 9.5, 'bp', f * 3, 2, (t) => 0.05 * smooth(t / 1.5) * smooth((9.5 - t) / 3.5), true).lowpass(2600).clip();
});
inst('pad', [45, 52, 59, 66, 73], 0.1, (m) => ({ sr: 22050, ch: [0, 1].map((side) => {
  const f = hz(m), s = new Sound(11, m + side * 50, 22050), q = rng(m * 3 + side);
  for (const det of [-0.0026, 0.0009, 0.0031]) for (let h = 1; h <= 6; h++) { if (f * h > 4000) break; const w = 0.2 + 0.5 * q(), p = q() * 6; s.sine(0, 11, f * h * (1 + det * (side ? -1 : 1)), (t) => (0.3 / h ** 1.7) * (0.75 + 0.25 * Math.sin(w * t * 2 + p)) * smooth(t / (2.4 + 0.3 * h)) * smooth((11 - t) / 4.5), undefined, q() * 6); }
  return s.d;
}) }));
inst('breath', [50, 57, 64, 71, 78], 0.1, (m) => ({ sr: 22050, ch: [0, 1].map((side) => {
  const f = hz(m), s = new Sound(10, m + side * 70, 22050), e = (a: number) => (t: number) => a * smooth(t / 3.2) * smooth((10 - t) / 4.6);
  const q = clamp(f / 9, 14, 45); // narrower bands than this gurgle on low notes
  s.noise(0, 10, 'bp', f, q, e(0.75)).noise(0, 10, 'bp', f * 2, q * 1.6, e(0.42)).noise(0, 10, 'bp', f * 3, q * 2, e(0.24)).noise(0, 10, 'bp', 1700, 0.7, e(0.02));
  return s.sine(0, 10, f * (1 + 0.0014 * (side ? 1 : -1)), e(0.34), [1, 0.4]).sine(0, 10, f * (side ? 2.004 : 1.997), e(0.07)).d;
}) }));
inst('sub', [31, 36, 41], 0.12, (m) => { const s = new Sound(5.5, m, 22050), f = hz(m), e = (a: number) => (t: number) => a * smooth(t / 0.12) * Math.exp(-t / 2.6) * smooth((5.5 - t) / 1.5); return s.sine(0, 5.5, f, e(0.8)).sine(0, 5.5, f * 2, e(0.26)).sine(0, 5.5, f * 3, e(0.09)).clip(); });
inst('drip', [60, 67, 74, 81], 0.09, (m) => { const f = hz(m), s = new Sound(1.6, m); return s.sine(0, 1.5, (t) => f * (1 - 0.16 * Math.exp(-t / 0.012)), perc(0.002, 0.24, 0.6)).sine(0, 0.6, f * 2.92, perc(0.002, 0.06, 0.12)).sine(0, 0.3, f * 5.4, perc(0.001, 0.02, 0.06)).clip(); });
def('perc.tick', () => new Sound(0.12, 300).noise(0, 0.05, 'bp', 4200, 2, perc(0.0008, 0.006, 0.5)).modes(0, 2100, [[1, 0.006, 0.3]]).clip(), 0.07);
def('perc.shuttle', () => new Sound(0.3, 301).noise(0, 0.2, 'bp', pts([0, 900], [0.16, 2600]), 1.4, hump(0.2, 0.75, 0.4)).modes(0.17, 420, [[1, 0.016, 0.4], [2.2, 0.01, 0.25]]).clip(), 0.09);
def('perc.thock', () => new Sound(0.3, 302).sine(0, 0.2, slide(210, 108, 0.012), perc(0.0015, 0.035, 0.8)).modes(0, 510, [[1, 0.014, 0.25]]).clip(), 0.11);

// ---------------------------------------------------------------- rooms
const room = (name: string, f: Recipe) => { RECIPES.set(name, f); VARIANTS.set(name, 1); };
room('ir.closet', () => impulse(0.5, 400, { bright: 6500, dark: 2200, early: 1.3, spread: 0.02 }));
room('ir.chamber', () => impulse(1.1, 405, { pre: 0.005, bright: 6300, dark: 1600, early: 1, spread: 0.04 }));
room('ir.hall', () => impulse(2, 410, { pre: 0.012, bright: 6000, dark: 1100, early: 0.7, spread: 0.07 }));
room('ir.void', () => impulse(4.6, 420, { pre: 0.05, bright: 3400, dark: 420, early: 0.12, spread: 0.2, swell: 0.12 }));
room('ir.music', () => impulse(3.4, 430, { pre: 0.025, bright: 5200, dark: 900, early: 0.15, spread: 0.09, swell: 0.03 }));
