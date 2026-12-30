// The station's own sounds (look `meridian`): steel, stone and light. `st.<name>` stands in for `<name>` there, see Core.file.
// Pitches of machines stay those of the bank, so the tonal effects still fit the music.
import { TAU2, chime, def, loopDef, many, slow, tone } from './bank';
import { Sound, hump, hz, loop, loopHz, mixdown, perc, pts, slide, smooth, space } from './dsp';

/** partials of a struck steel bar or plate */
const BAR = [[1, 1, 0.32], [1.47, 0.8, 0.24], [2.09, 0.6, 0.18], [2.96, 0.42, 0.12], [4.27, 0.26, 0.07]] as const;
const steel = (s: Sound, t: number, f: number, tau: number, g = 1) => s.modes(t, f, BAR.map(([r, k, a]): [number, number, number] => [r, tau * k, a]), g);
/** a magnetic latch: small, exact, heavy */
const latch = (s: Sound, t: number, f: number, g = 1) => steel(s.sine(t, 0.24, slide(f * 1.5, f, 0.018), perc(0.002, 0.045, 0.95 * g)).noise(t, 0.05, 'bp', 3400, 1.1, perc(0.0008, 0.005, 0.4 * g)), t, f * 5.7, 0.05, 0.6 * g);

// ---------------------------------------------------------------- tool and rifts
const bolt = (s: Sound, t: number, f: number, g = 1) => s
  .noise(t, 0.07, 'bp', slide(8200, 2100, 0.016), 1.3, perc(0.0008, 0.016, 0.8 * g))
  .sine(t, 0.18, slide(f * 2.6, f, 0.018), perc(0.001, 0.045, 0.7 * g), [2, perc(0.001, 0.025, 1.8)])
  .modes(t + 0.003, f, [[1, 0.12, 0.3], [2.76, 0.07, 0.17], [5.4, 0.035, 0.08]], g);
def('st.shoot.a', () => bolt(new Sound(1, 403), 0, 1174.7).sine(0, 0.32, slide(165, 62, 0.05), perc(0.002, 0.07, 0.75), [3, slide(2.4, 0.1, 0.05)]).clip(), 0.17);
def('st.shoot.b', () => bolt(bolt(new Sound(1, 404), 0, 783.99, 0.8), 0.062, 783.99, 0.75).sine(0, 0.36, slide(135, 50, 0.06), perc(0.002, 0.08, 0.75), [3, slide(2.4, 0.1, 0.06)]).clip(), 0.18);
/** the core fills again: one soft blip as each segment lights (the first goes under in the shot). Times follow Bodkin.level in props/actors.ts */
const charge = (root: number, seed: number) => () => {
  const s = new Sound(1.25, seed).sine(0.05, 1.1, pts([0, root * 0.25], [1, root * 0.375]), hump(1.1, 0.7, 0.16), [2, 0.5]);
  [0.116, 0.258, 0.474, 0.949].forEach((t, i) => s.sine(t, 0.09, root * (1 + 0.125 * i), hump(0.085, 0.2, 0.3 + 0.05 * i), [2, 0.25]));
  return s.clip();
};
def('st.charge.a', charge(784, 405), 0.05);
def('st.charge.b', charge(587.3, 406), 0.05);
const iris = (root: number, seed: number, taps: number) => () => {
  const s = new Sound(1.6, seed).noise(0, 0.45, 'bp', pts([0, 420], [0.11, 3000], [0.45, 900]), 1.3, pts([0, 0], [0.08, 0.5], [0.15, 0.24], [0.45, 0]))
    .sine(0, 0.8, slide(root * 0.25, root * 0.5, 0.07), pts([0, 0], [0.08, 0.8], [0.8, 0]))
    .grains(0.06, 0.6, slide(90, 6, 0.18), (_t, r) => root * (5 + 4 * r()), 0.012, slide(0.09, 0.01, 0.2)); // splinters of light
  for (let k = 0; k < taps; k++) for (const [r, a] of [[1, 0.42], [1.5, 0.27], [2, 0.15], [2.76, 0.07], [4.07, 0.035]] as const)
    s.sine(0.05 + k * 0.085, 1.4 - k * 0.085, (t) => root * r * (1 + 0.007 * Math.sin(31 * t) * Math.exp(-t * 7)), pts([0, 0], [0.05, a], [0.25, a * 0.45], [1.3, 0]));
  return s.clip();
};
def('st.riftOpen.a', iris(587.33, 407, 1));
def('st.riftOpen.b', iris(392, 408, 2));
def('st.riftClose', () => steel(new Sound(0.7, 409).noise(0, 0.36, 'bp', pts([0, 800], [0.28, 4000], [0.36, 1200]), 1.5, pts([0, 0], [0.24, 0.45], [0.34, 0]))
  .sine(0, 0.36, pts([0, 587], [0.3, 196]), pts([0, 0], [0.05, 0.4], [0.3, 0.14], [0.36, 0])), 0.3, 588, 0.09, 1.3).clip());

// ---------------------------------------------------------------- body and things
many('st.land', 3, (v) => () => new Sound(0.6, 420 + v).sine(0, 0.32, slide(135, 58, 0.028), perc(0.002, 0.05, 1)).noise(0, 0.2, 'lp', slide(2000, 300, 0.02), 0.7, perc(0.001, 0.022, 0.8), true)
  .modes(0.001, 820 + v * 60, [[1, 0.014, 0.16], [2.3, 0.009, 0.1]]).drive(1.3).clip(), 0.155);
def('st.land.heavy', () => steel(new Sound(1.6, 425).sine(0, 0.9, slide(120, 38, 0.05), perc(0.002, 0.15, 1.1), [0.5, slide(1.4, 0, 0.05)]).noise(0, 0.4, 'lp', slide(2800, 160, 0.04), 0.7, perc(0.003, 0.05, 0.9), true), 0.012, 148, 0.24, 1).drive(1.6).clip(), 0.132);
many('st.impact', 4, (v) => () => steel(new Sound(1.1, 430 + v).noise(0, 0.1, 'bp', slide(3600, 1100, 0.016), 0.8, perc(0.0008, 0.01, 0.6)).sine(0, 0.25, slide(130, 68, 0.02), perc(0.001, 0.042, 0.9)), 0.001, 250 * (0.94 + v * 0.035), 0.11, 1.7).lowpass(6500).clip());

// ---------------------------------------------------------------- machines
def('st.button.on', () => chime(chime(latch(new Sound(1.3, 440), 0, 82, 0.78), 0.05, 74, 0.7, 0.26), 0.13, 81, 0.75, 0.26).clip());
def('st.button.off', () => chime(chime(latch(new Sound(1, 441), 0, 96, 0.8), 0.04, 81, 0.5, 0.15), 0.12, 74, 0.5, 0.16).clip());
def('st.pedestal.off', () => chime(chime(latch(new Sound(1, 442), 0, 112, 0.5), 0.01, 73, 0.5, 0.13), 0.11, 66, 0.55, 0.17).clip());
/** a panel on magnets: a current, a long breath of air, no wheels */
const glideBy = (s: Sound, t: number, d: number, f0: number, f1: number, g = 1) => s
  .noise(t, d, 'bp', pts([0, 900], [d * 0.45, 2300], [d, 1000]), 0.7, hump(d, 0.4, 0.26 * g), true)
  .sine(t, d, pts([0, f0], [d * 0.8, f1], [d, f1]), hump(d, 0.45, 0.3 * g), [2, 0.5]).sine(t, d, pts([0, f0 * 3.01], [d * 0.8, f1 * 3.01]), hump(d, 0.45, 0.07 * g));
def('st.door.open', () => latch(latch(glideBy(new Sound(1.4, 443), 0.05, 0.68, 98, 147), 0, 118, 0.6), 0.66, 72, 0.8).clip(), 0.12);
def('st.door.close', () => latch(glideBy(new Sound(1.4, 444), 0, 0.56, 147, 92), 0.53, 66, 1.1).clip());
/** the capsule: pressure goes, the shell parts, it hangs there humming */
def('st.lift.open', () => glideBy(latch(new Sound(1.9, 445).noise(0.02, 0.9, 'hp', 2600, 0.7, perc(0.02, 0.16, 0.16)), 0, 104, 0.7), 0.1, 0.95, 73.4, 146.8).sine(0.5, 1.3, 146.8, hump(1.3, 0.3, 0.24), [1.5, 0.4]).clip(), 0.13);
def('st.lift.close', () => latch(glideBy(new Sound(1.6, 446), 0, 0.7, 146.8, 73.4), 0.66, 58, 1.2).noise(0.68, 0.5, 'hp', 2600, 0.7, perc(0.01, 0.09, 0.12)).clip());
/** leaving: both doors slide shut (0.55 s), a soft lock at 0.6; under it a hum climbs an octave to HUM_TOP and hands over to the flourish */
def('lift.leave', () => {
  const side = (seed: number) => glideBy(new Sound(1.1, seed, 32000), 0, 0.56, 130.8, 98, 0.9);
  return mixdown(1.1, [{ s: side(453), pan: -0.5 }, { s: side(454), pan: 0.5 }, { s: latch(new Sound(1.1, 455, 32000), 0.6, 74, 0.7).noise(0.62, 0.35, 'hp', 2600, 0.7, perc(0.02, 0.07, 0.08)) }], 32000);
}, 0.13);
export const HUM_TOP = 0.7;
def('lift.hum', () => new Sound(1.6, 456, 22050).sine(0, 1.6, pts([0, 73.4], [HUM_TOP, 146.8]), pts([0, 0], [HUM_TOP, 0.7], [1.6, 0]), [2, pts([0, 1], [HUM_TOP, 0.3])]).sine(0, 1.6, pts([0, 110], [HUM_TOP, 220]), pts([0, 0], [HUM_TOP, 0.26], [1.5, 0]))
  .noise(0, 1.4, 'bp', pts([0, 300], [HUM_TOP, 1900], [1.4, 900]), 0.9, pts([0, 0], [HUM_TOP, 0.3], [1.4, 0]), true).clip(), 0.13);
/** the way out is open, heard everywhere: root and fifth only, so it is right in every mode. Horns of light over a deep swell */
def('lift.unlock', () => {
  const horn = (seed: number, t: number, d: number, m: number, a: number) => new Sound(1.7, seed, 32000).sine(t, d, hz(m), pts([0, 0], [0.035, a], [d * 0.45, a * 0.6], [d, 0]), [1, pts([0, 0.5], [0.05, 1.5], [d, 0.2])]).sine(t, d, hz(m) * 1.003, pts([0, 0], [0.06, a * 0.45], [d, 0]), [1, 0.6]);
  const deep = new Sound(1.7, 460, 32000).sine(0, 1.5, 73.42, pts([0, 0], [0.34, 0.8], [1.5, 0]), [1, 0.5]).sine(0, 1.6, 36.71, pts([0, 0], [0.36, 0.6], [1.6, 0])).noise(0, 1.2, 'bp', pts([0, 300], [0.34, 1500], [1.2, 500]), 0.8, hump(1.2, 0.3, 0.16), true);
  return space(mixdown(1.7, [{ s: deep }, { s: horn(461, 0, 0.3, 69, 0.4), pan: -0.25 }, { s: horn(462, 0.15, 0.35, 74, 0.42), pan: 0.25 }, { s: horn(463, 0.32, 1, 81, 0.42) }, { s: horn(464, 0.32, 1.05, 74, 0.26), pan: 0.45 }, { s: horn(465, 0.32, 1.05, 62, 0.3), pan: -0.45 }, { s: chime(new Sound(1.7, 466, 32000), 0.33, 86, 0.3, 0.3) }], 32000), 1.8, 0.25, 4500, 0.7);
}, 0.14);
/** the run of light from a switch to what it moves, in three lengths (seconds): it takes longer the further it goes */
export const RUNS = [0.38, 0.55, 0.8];
RUNS.forEach((T, i) => def(`travel.${T}`, () => new Sound(T + 0.1, 467 + i * 10, 32000).sine(0, T + 0.08, pts([0, 293.7], [T, 440]), hump(T + 0.08, 0.6, 0.5), [2, 0.35]).noise(0, T + 0.06, 'bp', pts([0, 1500], [T, 3200]), 4, hump(T + 0.06, 0.65, 0.22)).clip(), 0.05));
/** a fall from very high: the deck under the stone answers */
def('st.land.deep', () => steel(new Sound(2.6, 468, 22050).sine(0, 1.4, slide(82, 31, 0.09), perc(0.006, 0.3, 0.9), [2, slide(0.8, 0, 0.1)]).noise(0.01, 0.9, 'lp', slide(900, 110, 0.1), 0.7, perc(0.01, 0.16, 0.7), true), 0.02, 93, 0.6, 1.1).drive(1.3).clip(), 0.13);
/** light sets into something one can stand on: the chord of loop.bridge builds up, or lets go */
const plank = (up: boolean, seed: number) => () => {
  const s = new Sound(1.2, seed).sine(0, 0.7, up ? slide(65, 130.8, 0.12) : slide(130.8, 55, 0.16), pts([0, 0], [0.04, 0.6], [0.7, 0]), [2, 0.7]);
  [523.25, 784, 1046.5, 1568].forEach((f, i) => { const at = (up ? i : 3 - i) * 0.05; s.sine(at, 0.95, up ? slide(f * 0.94, f, 0.06) : slide(f, f * 0.9, 0.25), pts([0, 0], [0.04, 0.26 / (1 + i * 0.5)], [0.3, 0.12 / (1 + i * 0.5)], [0.95, 0])); });
  return s.noise(0, 0.5, 'bp', up ? slide(900, 4200, 0.15) : slide(4200, 700, 0.12), 1.6, pts([0, 0], [0.06, 0.16], [0.5, 0])).clip();
};
def('st.bridge.on', plank(true, 448), 0.15);
def('st.bridge.off', plank(false, 449), 0.15);
def('st.shuffle', () => latch(glideBy(new Sound(0.8, 450), 0, 0.42, 110, 130), 0.36, 92, 0.6).clip(), 0.125);

// ---------------------------------------------------------------- loops
/** transport beam: a standing field, not a stream. Rings wander along it at the old rhythm */
loopDef('st.loop.funnel', () => ({ sr: 22050, ch: [loop(4, 460, (s) => s.noise(0, s.sec, 'bp', 1500, 1.2, (t) => 0.1 + 0.05 * Math.sin((TAU2 * t) / 2), true), (s) => {
  const w = loopHz(1.25, 4);
  [73.4, 110, 146.8, 220.2, 293.6, 587.3].forEach((f, i) => s.sine(0, s.sec, loopHz(f, 4), (t) => [0.55, 0.42, 0.36, 0.22, 0.12, 0.04][i] * (0.72 + 0.28 * Math.sin(TAU2 * w * t - i * 0.9)), [1, 0.4]));
}, 22050)] }));
/** black liquor with fire in it: slow heavy blisters, embers */
loopDef('st.loop.acid', () => ({ sr: 32000, ch: [loop(7, 470, (s) => {
  s.noise(0, s.sec, 'lp', 300, 0.8, 0.42, true).noise(0, s.sec, 'bp', 1900, 0.8, 0.02).grains(0, s.sec, 14, (_t, r) => 1500 + 3200 * r(), 0.0025, 0.1);
  for (let t = 0.02; t < s.sec - 0.45; t += 0.07 + 0.3 * s.r()) { const f = 95 + 260 * s.r() ** 2, d = 0.09 + 0.18 * s.r(); s.sine(t, d, (x) => f * (1 + (0.7 * x) / d), hump(d, 0.3, 0.16 + 0.36 * s.r())); }
}, undefined, 32000)] }), 0.106);

/** rooms, at a low rate because nothing bright is in them: a hum whose neighbours beat against each other once in 4 to 12 s, and air handling far above */
type Hum = [f: number, amp: number, swells: number][];
const hall = (seed: number, air: [number, number], vent: [number, number], hum: Hum) => tone(seed, (s, k) => s.noise(0, s.sec, 'lp', air[0], 0.6, (t) => air[1] * (0.85 + 0.15 * slow(t, 1, k)), true)
  .noise(0, s.sec, 'bp', vent[0], 0.6, (t) => vent[1] * (0.75 + 0.25 * slow(t, 2, 1 + k)), true), (s, k) => { for (const [f, a, n] of hum) s.sine(0, s.sec, loopHz(f, 12) + (k ? 1 / 12 : 0), (t) => a * (0.8 + 0.2 * slow(t, n, k * 1.3)), undefined, f); }, 11025);
loopDef('st.tone.1', hall(480, [420, 0.4], [1500, 0.05], [[55, 0.15, 1], [55.17, 0.11, 2], [110, 0.05, 1], [110.25, 0.035, 3], [165, 0.016, 2]]), 0.042);
loopDef('st.tone.2', hall(490, [320, 0.42], [1100, 0.05], [[55, 0.14, 2], [55.25, 0.1, 1], [73.4, 0.07, 3], [110, 0.055, 2], [110.25, 0.04, 1], [146.8, 0.022, 4]]), 0.044);
loopDef('st.tone.3', hall(500, [240, 0.55], [800, 0.04], [[36.7, 0.16, 1], [36.8, 0.1, 2], [73.4, 0.08, 1], [73.6, 0.06, 2], [110, 0.03, 3]]), 0.042);
loopDef('st.tone.4', hall(510, [260, 0.36], [1900, 0.045], [[36.7, 0.15, 1], [55, 0.09, 2], [55.17, 0.07, 1], [110, 0.03, 1], [164.8, 0.02, 3], [165, 0.016, 1]]), 0.052);

/** what hangs outside, felt more than heard. Mixed under the room by loops.ts */
const outside = (sec: number, seed: number, sr: number, paint: ((s: Sound, k: number) => void) | null, hum?: (s: Sound, k: number) => void) => () => ({ sr, ch: [0, 1].map((k) => loop(sec, seed + k * 3, paint && ((s) => paint(s, k)), hum && ((s) => hum(s, k)), sr, 2)) });
loopDef('st.out.pulsar', outside(12, 520, 8000, null, (s, k) => { const beat = (t: number, p: number) => Math.max(0, Math.sin((TAU2 * t) / 3 + p)) ** 5; for (const [f, a] of [[55, 0.5], [110, 0.24], [220, 0.05]]) s.sine(0, s.sec, loopHz(f, 12), (t) => a * beat(t, -k * 0.25), [1, 0.3]); }), 0.05);
loopDef('st.out.storm', outside(18, 530, 8000, (s, k) => {
  s.noise(0, s.sec, 'lp', 130, 0.7, (t) => 0.3 + 0.12 * Math.sin(t * 0.7 + k), true);
  for (const [t, d, g] of [[1.2, 5, 0.9], [7.4, 4, 0.5], [10.6, 6.5, 1]]) s.noise(t + k * 0.12, d, 'lp', pts([0, 260], [d, 90]), 0.7, hump(d, 0.22, g), true);
}), 0.05);
loopDef('st.out.ice', outside(12, 540, 16000, (s) => s.noise(0, s.sec, 'bp', 3900, 12, (t) => 0.04 + 0.03 * Math.sin(t * 0.8), false), (s, k) => [1760, 2349.3, 2637, 3520].forEach((f, i) => s.sine(0, s.sec, loopHz(f, 12), (t) => (0.2 / (1 + i * 0.4)) * Math.max(0, slow(t, 1 + (i % 3), i * 1.9 + k * 0.8)) ** 2))), 0.05);
loopDef('st.out.dyson', outside(12, 550, 8000, null, (s, k) => [73.4, 110, 146.8, 220, 293.7, 440].forEach((f, i) => s.sine(0, s.sec, loopHz(f, 12) + (k && i % 2 ? 1 / 12 : 0), (t) => (0.4 / (1 + i * 0.6)) * (0.7 + 0.3 * slow(t, 1 + (i % 3), i * 1.3 + k)), [1, 0.5]))), 0.05);
loopDef('st.out.hole', outside(12, 560, 8000, (s) => s.noise(0, s.sec, 'lp', 70, 0.8, 0.12, true), (s, k) => { const sway = (t: number, p: number) => (0.5 + 0.5 * slow(t, 1, p + k * 0.5)) ** 2; for (const [f, a, p] of [[30, 0.8, 0], [30.1, 0.4, 0.4], [55, 0.2, 0.7], [82.5, 0.09, 1], [165, 0.02, 1.4]]) s.sine(0, s.sec, loopHz(f, 12), (t) => a * sway(t, p)); }), 0.05);

/** now and then, far away: the ring takes up a little tension; somebody's relay makes up its mind */
many('st.far.settle', 3, (v) => () => {
  const s = new Sound(3, 570 + v, 22050), f = [92, 78, 104][v - 1];
  for (const [t, g] of [[0.05, 1], [[0.5, 0.36, 0.74][v - 1], 0.4]] as const) s.modes(t, f * (t > 0.1 ? 1.06 : 1), [[1, 0.6, 0.6], [1.52, 0.5, 0.4], [2.21, 0.36, 0.3], [2.93, 0.24, 0.16], [4.17, 0.14, 0.08]], g, 0.012);
  return space(s.lowpass(600).clip(), 3.4, 0.7, 900, 2.2);
}, 0.05);
many('st.far.relay', 3, (v) => () => {
  const s = new Sound(0.8, 580 + v, 22050);
  for (let k = 0, t = 0.02; k < 1 + v % 3; k++, t += 0.11 + 0.1 * s.r()) s.modes(t, 520 + 90 * v + 60 * k, [[1, 0.012, 0.4], [1.47, 0.009, 0.25], [2.6, 0.006, 0.12]], 1 - 0.25 * k, 0.002).sine(t, 0.08, 150, perc(0.003, 0.012, 0.4));
  return space(s.lowpass(1400).clip(), 2, 0.6, 1500, 1);
}, 0.04);

// ---------------------------------------------------------------- score and ending
/** a small steel bell where the undercroft had drops of water */
for (const m of [60, 67, 74, 81]) def(`st.drip.${m}`, () => { const f = hz(m), s = new Sound(2, m + 9, 32000); return s.sine(0, 1.95, f, (t) => perc(0.003, 0.34, 0.6)(t) * smooth((1.95 - t) / 0.4)).sine(0, 1, f * 2.76, perc(0.002, 0.11, 0.1)).sine(0, 0.4, f * 5.4, perc(0.001, 0.035, 0.05)).clip(); }, 0.09);
/** the weight lets go: the strain runs down through the steel, then nothing holds it and nothing falls */
def('st.release', () => {
  const s = new Sound(7, 590, 22050).sine(0, 6.8, slide(73.4, 36.7, 0.9), pts([0, 0], [0.5, 0.9], [2.4, 0.5], [6.8, 0]), [2, slide(1.1, 0.1, 1)]).sine(0, 5.5, slide(146.8, 73.4, 0.9), pts([0, 0], [0.4, 0.4], [2, 0.18], [5.5, 0]), [1, slide(0.9, 0.2, 1)]);
  s.modes(0.02, 98, [[1, 1.1, 0.4], [1.47, 0.9, 0.3], [2.09, 0.7, 0.2], [2.96, 0.45, 0.1]], 0.8, 0.06);
  const air = (seed: number) => new Sound(7, seed, 22050).noise(0.1, 5.6, 'bp', pts([0, 700], [1.2, 420], [5.6, 160]), 0.7, pts([0, 0], [0.7, 0.4], [5.6, 0]), true);
  return space(mixdown(7, [{ s }, { s: air(591), pan: -0.8 }, { s: air(592), pan: 0.8 }], 22050), 4, 0.35, 1600, 2);
});
