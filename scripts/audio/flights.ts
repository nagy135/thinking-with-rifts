// The production build with real flights, muted: arrival (or a passage), landing in the chamber, credits. Records what the score did and every console error.
//   npx tsx scripts/audio/flights.ts <dist> [arrival|act2|act3|act4|ending] ...   each in its own page, side by side
import { chromium } from 'playwright';
import { preview } from 'vite';

const [dist = 'dist', ...rest] = process.argv.slice(2), ways = rest.length ? rest : ['arrival', 'act2', 'ending'], FIRST: Record<string, number> = { arrival: 1, act2: 5, act3: 10, act4: 15 };
const server = await preview({ preview: { port: 0, strictPort: false, open: false }, build: { outDir: dist }, logLevel: 'error' }), url = server.resolvedUrls!.local[0]; let bad = 0;
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
try {
  await Promise.all(ways.map(async (way) => {
    const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage(), errs: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); }); page.on('pageerror', (e) => errs.push(e.message));
    // level at the very end of the graph, before the muted output
    await page.addInitScript(() => { const old = AudioNode.prototype.connect as (...a: unknown[]) => AudioNode; AudioNode.prototype.connect = function (this: AudioNode, d: AudioNode, ...a: unknown[]) { if (d instanceof AudioDestinationNode) { const m = this.context.createAnalyser(); m.fftSize = 32768; old.call(this, m); (window as any).__meter = m; } return old.call(this, d, ...a); } as never; });
    await page.goto(`${url}?nolock&arrival`); await page.waitForFunction(() => (window as any).__twr?.dbg() !== undefined, null, { timeout: 30000 }); await page.waitForTimeout(3000); await page.mouse.click(5, 5); await page.waitForTimeout(1500);
    await page.evaluate(([way, i]) => { const g = (window as any).__twr; if (way === 'ending') { g.mode = 'ending'; g.audio.endingMusic(true); void g.depart(); } else void g.arrive(i, way); }, [way, FIRST[way]] as const);
    const log: string[] = []; for (let k = 0; k < (way === 'arrival' ? 27 : 17); k++) { await page.waitForTimeout(1000); log.push(await page.evaluate(() => { const g = (window as any).__twr, m = (window as any).__meter as AnalyserNode | undefined, d = new Float32Array(32768); m?.getFloatTimeDomainData(d); let e = 0; for (const x of d) e += x * x; return `${g.mode[0]}${((g.flight ?? g.outside)?.t ?? -1).toFixed(0)}:${Math.max(-99, 10 * Math.log10(e / d.length + 1e-12)).toFixed(0)}`; })); }
    if (errs.length) bad++; console.log(`${way}: ${log.join(' ')}\n   ${errs.length ? 'ERRORS ' + errs.join(' | ') : 'no errors'}`);
  }));
} finally { await browser.close(); await server.close(); } process.exit(bad ? 1 : 0);
