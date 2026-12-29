// The same picture from every chamber, to compare their light: npx tsx src/render/view/dev/all.ts out=<dir> cams=<file.json> [views=start,win,back] [size=640x360] [only=l01,l02]
//   cams: { "l01": [eye x,y,z, at x,y,z], ... } for `win` (that window) and `back` (the opposite way); start needs none
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { slot } from '../../../../scripts/lib/slot';
await slot('shot', 3);
const opt = (k: string) => process.argv.find((r) => r.startsWith(k + '='))?.slice(k.length + 1), out = opt('out') ?? '.shots/all', views = (opt('views') ?? 'start,win,back').split(','), [width, height] = (opt('size') ?? '640x360').split('x').map(Number);
const cams = JSON.parse(readFileSync(opt('cams')!, 'utf8')) as Record<string, number[]>, todo = Array.from({ length: 21 }, (_, i) => `l${String(i + 1).padStart(2, '0')}`).filter((l) => !opt('only') || opt('only')!.includes(l)); mkdirSync(out, { recursive: true });
const server = await createServer({ cacheDir: '.cache/vite-all', server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--mute-audio'] }), errs = new Set<string>();
try {
  await Promise.all([0, 1, 2].map(async () => {
    const page = await browser.newPage({ viewport: { width, height } }); page.on('console', (m) => { if (m.type() === 'error') errs.add(m.text().slice(0, 600)); }); page.on('pageerror', (e) => errs.add(e.message));
    for (let l = todo.shift(); l; l = todo.shift()) {
      await page.goto(`${server.resolvedUrls!.local[0]}?level=${l}&nolock&style=${process.env.STYLE ?? 'station'}`); await page.waitForFunction(() => (window as any).__twr?.dbg?.()?.mode === 'play', undefined, { timeout: 40000 }).catch(() => 0); if (!(await page.evaluate(() => (window as any).__twr?.dbg?.()?.mode === 'play'))) { errs.add(l + ' did not start'); continue; } await page.addStyleTag({ content: '#ui{display:none!important}' });
      for (const v of views) {
        const c = cams[l], eye = c.slice(0, 3), at = v === 'back' ? eye.map((x, i) => (i === 1 ? x - 0.8 : 2 * x - c[i + 3])) : c.slice(3);
        await page.evaluate(({ v, eye, at }) => { const g = (window as any).__twr, w = g.world; g.view.fadeIn = 0; g.view.hideTool = true; g.view.scaler.enabled = false; g.view.scaler.scale = 1; if (v !== 'start') w.camera = (p: any, q: any) => { p.set(...eye); const V = p.constructor, m = g.view.camera.matrixWorld.clone().lookAt(p, new V(...at), new V(0, 1, 0)); q.setFromRotationMatrix(m); }; }, { v, eye, at });
        await page.waitForTimeout(500); await page.screenshot({ path: `${out}/${v}-${l}.png` });
      }
    }
  }));
  if (errs.size) console.log([...errs].slice(0, 6).join('\n'));
} finally { await browser.close(); await server.close(); }
process.exit(0);
