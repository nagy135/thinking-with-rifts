// Renders the engine offline in headless Chrome, writes WAV + spectrogram to .shots/audio, prints measurements.
//   npx tsx scripts/audio/render.ts tour loops stress live music:act1:90 play:4:60
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { analyse, fft, lufs, wav } from './analyse';

/** how much silence, and does any stretch of music come back note for note? */
function habits(name: string, ch: Float32Array[], sr: number) {
  const N = 4096, hop = sr / 4, F: Float64Array[] = [], E: number[] = [];
  for (let o = 0; o + N < ch[0].length; o += hop) { // chroma + loudness 4x per second
    const re = new Float64Array(N), im = new Float64Array(N), v = new Float64Array(48); for (let i = 0; i < N; i++) re[i] = (ch[0][o + i] + ch[1][o + i]) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
    fft(re, im); let e = 0; for (let i = 14; i < 700; i++) { const p = re[i] ** 2 + im[i] ** 2, s = Math.round(12 * Math.log2((i * sr) / N / 110)); e += p; if (s >= 0 && s < 48) v[s] += Math.sqrt(p); } E.push(10 * Math.log10(e / N / N + 1e-12));
    const m = v.reduce((a, b) => a + b) / 48; for (let i = 0; i < 48; i++) v[i] -= m; const l = Math.hypot(...v) + 1e-9; for (let i = 0; i < 48; i++) v[i] /= l; F.push(v);
  }
  const quiet = E.filter((e) => e < -62).length / E.length; let best = 0, lag = 0;
  for (let L = 36; L < F.length / 2; L++) { let s = 0, n = 0; for (let i = 0; i + L < F.length; i++) if (E[i] > -62 && E[i + L] > -62) { let d = 0; for (let k = 0; k < 48; k++) d += F[i][k] * F[i + L][k]; s += d; n++; } if (n > 200 && s / n > best) { best = s / n; lag = L / 4; } }
  let line = ''; for (let i = 0; i < E.length; i += 20) { const e = Math.max(...E.slice(i, i + 20)); line += ' .:-=+*#'[Math.max(0, Math.min(7, Math.round((e + 66) / 5)))]; }
  console.log(`\n== ${name}: silence ${(quiet * 100).toFixed(0)}%, strongest repetition ${best.toFixed(2)} at ${lag}s (1 = exact loop)\n   5 s per character |${line}|`);
}
const out = '.shots/audio'; mkdirSync(out, { recursive: true });
const jobs = process.argv.slice(2).length ? process.argv.slice(2) : ['tour', 'loops', 'stress', 'live'];
const port = Number(process.env.PORT ?? 5391), server = await createServer({ server: { port, strictPort: true, hmr: false, watch: null }, logLevel: 'warn' }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
try {
  await Promise.all(jobs.map(async (job) => {
    const page = await browser.newPage(), [kind, ...a] = job.split(':'), name = job.replace(/:/g, '-');
    page.on('pageerror', (e) => console.log(name, 'PAGE ERROR', e.message)); page.on('console', (m) => { if (!/vite/.test(m.text())) console.log(`[${name}]`, m.text()); });
    if (kind === 'live') { execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'sine=440:d=1', '-c:a', 'libmp3lame', `${out}/beep.mp3`]); await page.route('**/voice/__beep.mp3', (r) => r.fulfill({ path: `${out}/beep.mp3`, contentType: 'audio/mpeg' })); }
    await page.goto(`http://localhost:${port}/scripts/audio/harness.html`); await page.waitForFunction('window.audio');
    const args = kind === 'music' ? [a[0], +(a[1] ?? 90), a[2] ? { level: +a[2] } : {}] : kind === 'long' ? [a[0], +(a[1] ?? 480)] : kind === 'level' ? [+a[0], +(a[1] ?? 60), a[2] ?? 'l01_intro'] : kind === 'play' || kind === 'idle' ? [+a[0], +(a[1] ?? 60), a[2]] : kind === 'effects' ? [+(a[0] ?? 1)] : kind === 'flight' ? [a[0], +(a[1] ?? 0), a[2] ?? ''] : a;
    const r = await page.evaluate(([k, p]) => (window as never as { audio: Record<string, (...x: unknown[]) => unknown> }).audio[k as string](...(p as unknown[])), [kind, args] as const) as { sr: number; ch: string[]; cpu: number; marks: [number, string][] } | string[];
    await page.close();
    if (Array.isArray(r)) { console.log(name, r); return; }
    const ch = r.ch.map((s) => { const b = Buffer.from(s, 'base64'); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); });
    writeFileSync(`${out}/${name}.wav`, wav(ch, r.sr));
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', `${out}/${name}.wav`, '-lavfi', 'aformat=channel_layouts=mono,showspectrumpic=s=1500x500:scale=log:fscale=log:legend=1:drange=90:stop=16000:start=30', `${out}/${name}.png`]);
    const ebu = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', `${out}/${name}.wav`, '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-'], { encoding: 'utf8' }).stderr, num = (re: RegExp) => ebu.match(re)?.[1] ?? '?';
    const all = analyse(ch, r.sr), db = (x: number) => (20 * Math.log10(x + 1e-9)).toFixed(0);
    if (kind === 'long') { habits(name, ch, r.sr); return; }
    const secs: string[] = []; for (let i = 0; i + r.sr <= ch[0].length; i += r.sr) { let e = 0; for (let k = i; k < i + r.sr; k++) e += (ch[0][k] ** 2 + ch[1][k] ** 2) / 2; secs.push(db(Math.sqrt(e / r.sr))); }
    let text = `\n== ${name}: peak ${all.peak.toFixed(3)} rms ${all.rms.toFixed(1)} dB centroid ${all.centroid.toFixed(0)} Hz >6k ${(all.high * 100).toFixed(2)}% real-time load ${(r.cpu * 100).toFixed(1)}%${all.bad ? ' NaN!' : ''} | ${num(/I:\s+(-?[\d.]+|-inf) LUFS/)} LUFS, true peak ${num(/Peak:\s+(-?[\d.]+|-inf) dBFS/)} dBFS\n   per second dB: ${secs.join(' ')}`;
    r.marks.forEach(([t, label], i) => { const s = Math.round(t * r.sr), n = Math.round(Math.min(3, (r.marks[i + 1]?.[0] ?? t + 3) - t) * r.sr), cut = ch.map((c) => c.subarray(s, s + n)), m = analyse(cut, r.sr), l = lufs(cut, r.sr); text += `\n   ${t.toFixed(2).padStart(6)}s ${label.padEnd(26)} peak ${m.peak.toFixed(2)} loud ${m.loud.toFixed(1)} dB, ${l.max.toFixed(1)} LUFS (${l.all.toFixed(1)} whole) centroid ${m.centroid.toFixed(0)}`; });
    console.log(text);
  }));
} finally { await browser.close(); await server.close(); }
