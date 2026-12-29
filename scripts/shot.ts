// Screenshots of the running game. Starts its own dev server.
//   npx tsx scripts/shot.ts l05 out=.shots/l05 at=2,8,14            autoplay the solution, capture at these game times
//   npx tsx scripts/shot.ts l05 out=.shots/l05 cam=x,y,z,tx,ty,tz   capture from a free camera (repeatable), optional a=.. b=.. rifts: x,y,z,dir
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { slot } from './lib/slot';
await slot('shot', 3);
const [level, ...rest] = process.argv.slice(2); const opt = (k: string) => rest.filter((r) => r.startsWith(k + '=')).map((r) => r.slice(k.length + 1));
const out = opt('out')[0] ?? `.shots/${level}`, [W, H] = (opt('size')[0] ?? '1280x720').split('x').map(Number); mkdirSync(out, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen(); const url = server.resolvedUrls!.local[0];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } }); const errs: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|GL Driver/.test(m.text()))) errs.push(m.text().slice(0, 300)); }); page.on('pageerror', (e) => errs.push('pageerror ' + e.message + (e.stack ?? '').slice(0, 400)));
  await page.goto(`${url}?level=${level}&nolock&style=${process.env.STYLE ?? 'station'}`); await page.waitForFunction(() => { const g = (window as any).__twr; return g?.dbg?.()?.mode === 'play'; }, undefined, { timeout: 60000 }).catch(() => errs.push('level did not start'));
  if (opt('hud')[0] === '0') await page.addStyleTag({ content: '#ui{display:none!important}' });
  const cams = opt('cam'), times = (opt('at')[0] ?? '').split(',').filter(Boolean).map(Number);
  if (cams.length) {
    await page.waitForTimeout(700);
    for (const [i, c] of cams.entries()) { await page.evaluate((c) => { const g = (window as any).__twr, [x, y, z, a, b, d] = c.split(',').map(Number), w = g.world; g.view.fadeIn = 0; w.camera = (p: any, q: any) => { p.set(x, y, z); const m = p.clone().set(0, 0, 0); void m; const dx = a - x, dy = b - y, dz = d - z, L = Math.hypot(dx, dy, dz), yaw = Math.atan2(-dx, -dz), pit = Math.asin(dy / L); const cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cp = Math.cos(pit / 2), sp = Math.sin(pit / 2); q.set(cy * sp, sy * cp, -sy * sp, cy * cp); }; }, c); await page.waitForTimeout(500); await page.screenshot({ path: `${out}/cam${i}.png` }); }
  } else {
    await page.evaluate(() => (window as any).__twr.autoplay());
    for (const t of times.length ? times : [1, 4, 8]) { await page.waitForFunction((t) => { const g = (window as any).__twr; return !g.world || g.world.time >= t || g.world.complete; }, t, { timeout: 90000, polling: 30 }); await page.screenshot({ path: `${out}/t${t}.png` }); }
  }
  const info = await page.evaluate(() => { const g = (window as any).__twr, r = g.view.renderer.info.render; return { ...g.dbg(), calls: r.calls, tris: r.triangles, frames: g.frames }; }); console.log(JSON.stringify(info));
  if (errs.length) console.log('console:\n' + [...new Set(errs)].slice(0, 12).join('\n'));
} finally { await browser.close(); await server.close(); }
process.exit(0);
