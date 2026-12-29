// Where the triangles go: plays a level's solution and prints the most expensive frame, part by part.
//   npx tsx src/render/props/dev/cost.ts l01 [until=8] [style=station]
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { slot } from '../../../../scripts/lib/slot';
await slot('shot', 3);
const [level, ...rest] = process.argv.slice(2), opt = (k: string, d: string) => rest.find((r) => r.startsWith(k + '='))?.slice(k.length + 1) ?? d, until = +opt('until', '8');
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen(); const url = server.resolvedUrls!.local[0];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); page.on('pageerror', (e) => console.log(e.message));
  await page.goto(`${url}?level=${level}&nolock&style=${opt('style', 'station')}`); await page.waitForFunction(() => (window as any).__twr?.dbg?.()?.mode === 'play', undefined, { timeout: 60000 });
  await page.evaluate(`(() => {
    const g = window.__twr, r = g.view.renderer, draw = r.renderBufferDirect, C = window.cost = { peak: 0, calls: 0, views: 0, at: 0, sum: 0, n: 0, list: {} }; let now = {}, tris = 0, calls = 0, frame = -1, cams = new Set();
    const flush = () => { if (tris) { C.sum += tris; C.n++; if (tris > C.peak) { C.peak = tris; C.calls = calls; C.at = g.world ? g.world.time : 0; C.list = now; C.views = cams.size; } } now = {}; tris = calls = 0; cams = new Set(); };
    r.renderBufferDirect = function (cam, scene, geo, mat, o, group) {
      if (g.frames !== frame) { flush(); frame = g.frames; }
      const t0 = r.info.render.triangles; draw.call(this, cam, scene, geo, mat, o, group); const d = r.info.render.triangles - t0; tris += d; calls++; cams.add(r.info.render.frame);
      const add = (k, v) => { const e = now[k] ??= [0, 0]; e[0] += v; e[1]++; };
      if (o.isBatchedMesh && o.userData.names) { const N = o._multiDrawCounts, ids = o._indirectTexture.image.data; for (let i = 0; i < o._multiDrawCount; i++) add(o.userData.names[o._instanceInfo[ids[i]].geometryIndex], N[i] / 3); }
      else add('· ' + (o.name || (o.parent && o.parent.name) || o.type) + ' ' + (mat.name || mat.type) + (o.name ? '' : ' [' + Object.keys(mat.uniforms || {}).filter((k) => k[0] === 'u').slice(0, 5) + '] x' + (geo.instanceCount ?? 1)), d);
    }; g.autoplay(); })()`);
  await page.waitForFunction((t) => { const g = (window as any).__twr; return !g.world || g.world.time >= t || g.world.complete; }, until, { timeout: 90000, polling: 50 });
  const c = await page.evaluate(() => (window as any).cost); console.log(`${level}: peak ${Math.round(c.peak / 1000)}k tris, ${c.calls} calls at t=${c.at.toFixed(2)}; mean ${Math.round(c.sum / c.n / 1000)}k over ${c.n} frames`);
  console.log(Object.entries(c.list as Record<string, [number, number]>).sort((a, b) => b[1][0] - a[1][0]).slice(0, +opt('top', '22')).map(([k, [t, n]]) => `  ${String(Math.round(t / 1000)).padStart(5)}k  ${String(n).padStart(3)}x  ${k}`).join('\n'));
} finally { await browser.close(); await server.close(); }
process.exit(0);
