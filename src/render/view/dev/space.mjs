// node src/render/view/dev/space.mjs <name,yaw,pitch[,fov[,time]]> ...   name = outside or level id; pictures relative to the hero in .shots/space/dev/
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
mkdirSync('.shots/space/dev', { recursive: true }); const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--mute-audio'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|GL Driver/.test(m.text()))) console.log(m.text().slice(0, 1500)); }); p.on('pageerror', (e) => console.log('ERR', e.message));
try {
  await p.goto(`${server.resolvedUrls.local[0]}src/render/view/dev/space.html`); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 30000 });
  for (const a of process.argv.slice(2)) { const [n, y = 0, q = 0, f = 75, t = 0] = a.split(','); const r = await p.evaluate(([n, y, q, f, t]) => window.space.show(n, +y, +q, +f, +t, true), [n, y, q, f, t]); await p.screenshot({ path: `.shots/space/dev/${n}_${y}_${q}.png` }); console.log(a, JSON.stringify(r)); }
} finally { await b.close(); await server.close(); } process.exit(0);
