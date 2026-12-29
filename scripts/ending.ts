// Plays the ending in a real browser and takes pictures: npx tsx scripts/ending.ts out=.shots/ending
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { slot } from './lib/slot';
await slot('shot', 3);
const out = process.argv.find((a) => a.startsWith('out='))?.slice(4) ?? '.shots/ending'; mkdirSync(out, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); const errs = new Set<string>(); page.on('console', (m) => { if (m.type() === 'error') errs.add(m.text().slice(0, 300)); }); page.on('pageerror', (e) => errs.add('pageerror ' + (e.stack ?? e.message).slice(0, 500)));
  await page.goto(server.resolvedUrls!.local[0] + '?nolock'); await page.waitForFunction(() => (window as any).__twr?.dbg() === 'menu' || (window as any).__twr?.dbg()?.mode === 'menu', undefined, { timeout: 60000 }); await page.mouse.click(1000, 300);
  await page.evaluate(() => { void (window as any).__twr.ending(); }); await page.waitForFunction(() => (window as any).__twr.dbg().mode === 'finale', undefined, { timeout: 60000 });
  if (process.argv.includes('late')) await page.evaluate(() => { const g = (window as any).__twr; g.speak = async () => {}; });
  const look = (yaw: number, pitch: number) => page.evaluate(([y, p]) => { const q = (window as any).__twr.world.player; q.yaw = y; q.pitch = p; }, [yaw, pitch]), t0 = Date.now(), snap = async (n: string) => { await page.screenshot({ path: `${out}/${n}.png` }); console.log(n, ((Date.now() - t0) / 1000).toFixed(1), await page.evaluate(() => document.querySelector('.subs')?.textContent)); };
  await look(0, 0.45); await page.waitForTimeout(2500); await snap('1-held'); await page.waitForFunction(() => (window as any).__twr.world.adrift === 1, undefined, { timeout: 60000 }); await page.waitForTimeout(6000); await snap('2-adrift'); await look(-0.7, 0.1); await page.waitForTimeout(9000); await snap('3-drift'); await look(0, 0.5);
  await page.waitForFunction(() => (window as any).__twr.swing.on, undefined, { timeout: 90000 }); for (let i = 0; i < 4; i++) { await page.waitForTimeout(2600); await snap(`4-swing${i}`); }
  await page.waitForFunction(() => !!(window as any).__twr.choose, undefined, { timeout: 90000 }); await look(1.2, 0.1); await page.waitForTimeout(600); await snap('5-choose'); await page.mouse.click(640, 360); await page.waitForTimeout(900); await snap('6-fall'); await page.waitForTimeout(4000); await snap('7-landed');
  await page.waitForFunction(() => (window as any).__twr.dbg().mode === 'ending', undefined, { timeout: 60000 }); await page.waitForTimeout(3000); await snap('8-credits'); for (const t of [2, 12, 30]) { await page.waitForFunction((t) => (window as any).__twr.outside?.t > t, t, { timeout: 60000 }); await snap(`9-outside${t}`); } if (errs.size) console.log([...errs].join('\n'));
} finally { await browser.close(); await server.close(); }
process.exit(0);
