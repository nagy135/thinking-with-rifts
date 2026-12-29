// Walks the production build like a player: title, first chamber, hints, demonstration, results, next chamber. npx tsx scripts/flow.ts [dist]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { slot } from './lib/slot';
await slot('shot', 3);
const out = '.shots/flow'; mkdirSync(out, { recursive: true });
const server = await preview({ preview: { port: 0, strictPort: false, open: false }, build: { outDir: process.argv[2] ?? 'dist' }, logLevel: 'error' }), url = server.resolvedUrls!.local[0];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), errs = new Set<string>(), bad = new Set<string>();
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|GL Driver/.test(m.text()))) errs.add(m.text().slice(0, 300)); }); page.on('pageerror', (e) => errs.add('pageerror ' + (e.stack ?? e.message).slice(0, 500)));
  page.on('response', (r) => { if (r.status() >= 400) bad.add(`${r.status()} ${r.url()}`); }); page.on('request', (r) => { if (!r.url().startsWith(url) && !r.url().startsWith('blob:') && !r.url().startsWith('data:')) bad.add('outside: ' + r.url()); });
  const mode = (m: string, t = 40000) => page.waitForFunction((m) => { const d = (window as any).__twr?.dbg(); return d === m || d?.mode === m; }, m, { timeout: t }), t0 = Date.now(), snap = async (n: string) => { await page.screenshot({ path: `${out}/${n}.png` }); console.log(n, ((Date.now() - t0) / 1000).toFixed(1) + ' s'); };
  await page.goto(url + '?nolock'); await mode('menu'); await page.waitForTimeout(2500); await snap('1-title'); console.log(await page.evaluate(() => [...document.querySelectorAll('.item')].map((b) => b.textContent).join(' | ')));
  await page.keyboard.press('Enter'); await mode('play'); await page.waitForTimeout(1500); await snap('2-start');
  await page.keyboard.press('KeyH'); await page.waitForTimeout(700); await snap('3-hint'); for (let i = 0; i < 3; i++) { await page.keyboard.press('KeyH'); await page.waitForTimeout(300); } await snap('4-hints-end');
  await page.keyboard.press('Escape'); await mode('pause'); await page.waitForTimeout(400); await snap('5-pause'); await page.evaluate(() => { void (window as any).__twr.demo(); }); await page.waitForTimeout(6000); await mode('play'); await snap('6-demo');
  await page.keyboard.press('KeyW'); await page.waitForTimeout(600); await snap('7-taken-over'); console.log('demo off:', await page.evaluate(() => !(window as any).__twr.demoing));
  await page.evaluate(() => { const g = (window as any).__twr; g.driver = null; g.finish(g.world); }); await page.waitForTimeout(1500); await snap('8-results'); await page.keyboard.press('Enter'); await mode('play'); await page.waitForTimeout(1500); await snap('9-next'); console.log(await page.evaluate(() => (window as any).__twr.world.def.id + ' ' + localStorage.getItem('twr.progress')));
  if (errs.size) console.log('console:\n' + [...errs].join('\n')); if (bad.size) console.log('network:\n' + [...bad].join('\n'));
} finally { await browser.close(); await server.close(); }
process.exit(0);
