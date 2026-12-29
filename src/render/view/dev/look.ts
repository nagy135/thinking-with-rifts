// Pictures of rifts from fixed places in the running game: npx tsx src/render/view/dev/look.ts <level> out=<dir> [size=1280x720] [bench] [ab] '<json [[name, {a?, b?, eye, at, wait?, shoot?, scale?, noshafts?, grade?, exposure?}], ...]>'
//   a, b = [x, y, z, normal, up] with axes written "+x"; missing = closed. eye, at = points (at "sun" looks at the sun). wait = seconds after placing the rifts; shoot = point to fire a tracer at; scale = render scale (default 1). STYLE=acts shows the looks of the acts
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { slot } from '../../../../scripts/lib/slot';
await slot('shot', 3);
const [level, ...rest] = process.argv.slice(2), opt = (k: string) => rest.find((r) => r.startsWith(k + '='))?.slice(k.length + 1), out = opt('out') ?? `.shots/look/${level}`, [W, H] = (opt('size') ?? '1280x720').split('x').map(Number); mkdirSync(out, { recursive: true });
const server = await createServer({ cacheDir: `.cache/vite-look-${level}`, server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--mute-audio', '--disable-frame-rate-limit', '--disable-gpu-vsync'] });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } }), errs = new Set<string>();
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall/.test(m.text()))) errs.add(m.text().slice(0, 900)); }); page.on('pageerror', (e) => errs.add('pageerror ' + e.message + (e.stack ?? '').slice(0, 300)));
  await page.goto(`${server.resolvedUrls!.local[0]}?level=${level}&nolock&style=${process.env.STYLE ?? 'station'}`); await page.waitForFunction(() => (window as any).__twr?.dbg?.()?.mode === 'play', undefined, { timeout: 25000 }).catch(() => { throw new Error('level did not start\n' + [...errs].join('\n')); });
  if (opt('hud') !== '1') await page.addStyleTag({ content: '#ui{display:none!important}' });
  for (const [name, o] of JSON.parse(rest[rest.length - 1])) {
    if (o.exposure) await page.evaluate((e) => { (window as any).__twr.view.post.exposure = e; }, o.exposure);
    if (o.grade) await page.evaluate(async (o) => { const m = await import(/* @vite-ignore */ '/src/render/view/post.ts' as string), v = (window as any).__twr.view; Object.assign(m.GRADES[v.post.look], o); }, o.grade);
    await page.evaluate((o) => {
      const g = (window as any).__twr, w = g.world;
      if (o.at === 'sun') o.at = o.eye.map((v: number, i: number) => v - 20 * w.def.theme.sun.dir[i]); w.closeRifts(); for (const id of ['a', 'b']) if (o[id]) { const [x, y, z, n, u] = o[id], r = w.rifts[id]; r.open = true; r.pos.set(x, y, z); for (const [v, s] of [[r.normal, n], [r.up, u]]) v.set(0, 0, 0).setComponent('xyz'.indexOf(s[1]), s[0] === '-' ? -1 : 1); r.right.crossVectors(r.up, r.normal); r.bornAt = w.time; }
      g.view.fadeIn = 0; g.view.stage.scene.traverse((m: any) => { if (m.name === 'static-shafts') m.visible = !o.noshafts; }); g.view.scaler.enabled = false; g.view.scaler.scale = o.scale ?? 1; if (o.eye) w.camera = (p: any, q: any) => { p.set(...o.eye); const dx = o.at[0] - o.eye[0], dy = o.at[1] - o.eye[1], dz = o.at[2] - o.eye[2], L = Math.hypot(dx, dy, dz), yaw = Math.atan2(-dx, -dz), pit = Math.asin(dy / L), cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cp = Math.cos(pit / 2), sp = Math.sin(pit / 2); q.set(cy * sp, sy * cp, -sy * sp, cy * cp); };
    }, o);
    await page.waitForTimeout((o.wait ?? 1.2) * 1000);
    if (o.shoot) { await page.evaluate((to) => { const g = (window as any).__twr, w = g.world, V = w.player.eye.constructor, from = g.view.camera.position.clone(); (window as any).firing = setInterval(() => g.view.onEvents([{ t: 'shoot', rift: 'a', from, to: new V(...to), ok: true }]), 60); }, o.shoot); await page.waitForTimeout(400); } await page.screenshot({ path: `${out}/${name}.png` }); if (o.shoot) await page.evaluate(() => clearInterval((window as any).firing));
    if (rest.includes('ab')) { // cost of the print and its outlines (ink), of beams, glow and floor mirror (meridian) or of dust and mist (tidal, bureau): frames of the same view, with and without in turns
      const ms = await page.evaluate(() => { const v = (window as any).__twr.view, gl = v.renderer.getContext(), px = new Uint8Array(4), t: number[][] = [[], []], ink = v.post.look === 'ink', deco = v.post.look === 'meridian', floor = v.stage.rifts.floor, motes = v.stage.parts.motes; for (let i = 0; i < 240; i++) { if (ink) v.post.look = i & 1 ? 'ink' : 'bureau'; else if (deco) { v.post.look = i & 1 ? 'meridian' : 'bureau'; for (const id of ['a', 'b']) if (floor) floor[id].mesh.material.visible = !!(i & 1); } else motes.visible = !!(i & 1); const a = performance.now(); v.render(0.001); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t[i & 1].push(performance.now() - a); } v.post.look = v.stage.world.def.theme.look; motes.visible = true; return t.map((x) => { x.sort((a, b) => a - b); return [x[12], x[30], x[60]].map((y) => y.toFixed(2)).join(' '); }); });
      console.log(name, 'ms p10/p25/p50  without', ms[0], ' with', ms[1]);
    }
    if (rest.includes('bench')) {
      const ms = await page.evaluate(async () => { const g = (window as any).__twr, v = g.view, gl = v.renderer.getContext(), px = new Uint8Array(4); v.scaler.enabled = false; v.scaler.scale = 1; const t: number[] = []; for (let i = 0; i < 60; i++) { const a = performance.now(); v.render(0.001); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t.push(performance.now() - a); } t.sort((a, b) => a - b); v.scaler.enabled = true; return [t[15], t[30]].map((x) => x.toFixed(2)); });
      console.log(name, 'ms p25/p50', ms.join(' '));
    }
  }
  if (errs.size) console.log([...errs].slice(0, 8).join('\n'));
} finally { await browser.close(); await server.close(); }
process.exit(0);
