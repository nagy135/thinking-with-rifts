// The view on the real two-player simulation, pictures into .shots/coop: npx tsx src/render/view/dev/mate.real.ts [m01] [0|1]
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { slot } from '../../../../scripts/lib/slot';
await slot('shot', 3); const [level = 'm01', me = '0'] = process.argv.slice(2);
const server = await createServer({ cacheDir: '.cache/vite-mate-real', server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } }); page.on('console', (m) => { if (/error|warning/.test(m.type()) && !/GPU stall|404/.test(m.text())) console.log(m.text().slice(0, 500)); }); page.on('pageerror', (e) => console.log('ERR', e.message, (e.stack ?? '').slice(0, 400)));
  await page.goto(`${server.resolvedUrls!.local[0]}src/render/view/dev/mate-real.html?level=${level}&me=${me}`); await page.waitForFunction(() => document.title === 'ready', undefined, { timeout: 60000 });
  const t0 = Date.now(); for (let i = 0; i < 5 && Date.now() - t0 < 40000; i++) { const s = await page.evaluate(`(() => { const d = window.dev, n = d.programs(); d.play(4, 8); return { ...d.state(), compiled: d.programs().filter((x) => !n.includes(x)).map((x) => x.slice(0, 60).replace(/\\s+/g, ' ')) }; })()`); console.log(JSON.stringify(s)); await page.screenshot({ path: `.shots/coop/real-${level}-${me}-${i}.png` }); }
} finally { await browser.close(); await server.close(); } process.exit(0);
