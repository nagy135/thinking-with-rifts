// node src/render/view/dev/arrival.mjs [way=arrival] [side=0.44] [size=1280x720] [time] t1 t2 ...   pictures of the opening flight in .shots/arrival/dev/
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
const args = process.argv.slice(2), [w, h] = (args.find((a) => a.startsWith('size='))?.slice(5) ?? '1280x720').split('x').map(Number), out = args.find((a) => a.startsWith('out='))?.slice(4) ?? '.shots/arrival/dev'; mkdirSync(out, { recursive: true });
const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--mute-audio'] }), p = await b.newPage({ viewport: { width: w, height: h } });
p.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|GL Driver/.test(m.text()))) console.log(m.text().slice(0, 2500)); }); p.on('pageerror', (e) => console.log('ERR', e.stack ?? e.message));
try {
  await p.goto(`${server.resolvedUrls.local[0]}src/render/view/dev/arrival.html?way=${args.find((a) => a.startsWith('way='))?.slice(4) ?? 'arrival'}`); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 40000 }); console.log('prepared in', Math.round(await p.evaluate(() => arrival.ms)), 'ms');
  for (const t of args.filter((a) => /^[\d.]+$/.test(a))) { const r = await p.evaluate((t) => arrival.show(t[0], t[1]), [+t, +(args.find((a) => a.startsWith('side='))?.slice(5) ?? 0)]); await p.screenshot({ path: `${out}/${(+t).toFixed(1).padStart(4, '0')}.png` }); console.log(t, JSON.stringify(r), args.includes('time') ? (await p.evaluate((t) => arrival.time(t), +t)).toFixed(1) + ' ms' : ''); }
  if (args.includes('rates')) console.log(await p.evaluate(() => arrival.rates())); if (args.includes('memory')) console.log('memory with and after', JSON.stringify(await p.evaluate(() => arrival.memory())));
} finally { await b.close(); await server.close(); } process.exit(0);
