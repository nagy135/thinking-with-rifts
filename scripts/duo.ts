// Two real browsers play together over a real relay: invite link, chambers, a broken line, a page loaded again, a hidden tab. npx tsx scripts/duo.ts --lines and --breaks for all but the last part, npx tsx scripts/duo.ts m01 … for whole chambers, [--url=https://…] for the real thing. Pictures in .shots/duo/
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, symlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium, type Page } from 'playwright';
import { build, preview } from 'vite';
import { slot } from './lib/slot';
const args = process.argv.slice(2), ids = args.filter((a) => /^m\d\d$/.test(a)), outside = args.find((a) => a.startsWith('--url='))?.slice(6), one = args.includes('--lines'), two = args.includes('--breaks'), lines = one || two, t00 = Date.now();
await slot('shot', 3); mkdirSync('.shots/duo', { recursive: true });
const port = 8800 + Math.floor(Math.random() * 900), outDir = `.cache/duo-${process.pid}`; if (!outside) await build({ logLevel: 'error', build: { outDir, emptyOutDir: true, minify: false, copyPublicDir: false } }).then(() => { for (const f of readdirSync('public')) symlinkSync(resolve('public', f), `${outDir}/${f}`); }); process.on('exit', () => rmSync(outDir, { recursive: true, force: true }));
const server = outside ? null : await preview({ build: { outDir }, preview: { port: port + 1, strictPort: false }, logLevel: 'error' }), url = outside ?? server!.resolvedUrls!.local[0], q = outside ? '' : `&relay=ws://localhost:${port}/ws`;
const relay = () => spawn('npx', ['tsx', 'server/relay.ts'], { env: { ...process.env, PORT: String(port), NODE_ENV: '' }, stdio: 'ignore', detached: true }); let r = outside ? null : relay(); const cut = () => { try { if (r?.pid) process.kill(-r.pid, 'SIGTERM'); } catch { /* gone */ } }; process.on('exit', cut); for (const s of ['SIGTERM', 'SIGINT'] as const) process.on(s, () => process.exit(1));
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--mute-audio'] }); let bad = 0; const errs = new Set<string>(), wait = (ms: number) => new Promise((f) => setTimeout(f, ms));
const check = (name: string, ok: boolean, got: unknown = '') => { console.log(`${((Date.now() - t00) / 1000).toFixed(0).padStart(4)} s ${ok ? 'ok  ' : 'FAIL'} ${name} ${JSON.stringify(got)}`); if (!ok) bad++; };
const page = async () => { const c = await browser.newContext({ viewport: outside || lines ? { width: 1280, height: 720 } : { width: 960, height: 540 }, permissions: ['clipboard-read', 'clipboard-write'] }), p = await c.newPage(); p.on('pageerror', (e) => { if (errs.size < 9 && !errs.has(e.message)) console.log('page error:', e.message, e.stack?.split('\n')[1]); errs.add(e.message); }); p.on('console', (m) => { if (m.type() === 'error' && !/WebSocket connection/.test(m.text())) errs.add(m.text().slice(0, 200)); }); await p.addInitScript('globalThis.__name = (f) => f'); return p; };
const state = (p: Page) => p.evaluate(() => { const g = (window as any).__twr, w = g.world, t = g.pair; return { mode: g.mode, id: w?.def.id, t: w?.time, run: !!t?.running, phase: t?.line.phase, here: !!w?.mate?.here, ping: Math.round(t?.line.ping ?? 0), e: t?.e, off: 0, me: w?.player.pos.toArray().map((x: number) => +x.toFixed(2)), mate: w?.mate?.pos.toArray().map((x: number) => +x.toFixed(2)), done: !!w?.complete }; });
const until = (p: Page, what: string, f: string, ms = 25000) => p.waitForFunction(f, undefined, { timeout: ms, polling: 50 }).then(() => true, () => { console.log(`     waited in vain: ${what}`); return false; });
const playing = (p: Page, id: string) => until(p, id, `__twr.mode === 'play' && __twr.world.def.id === '${id}' && __twr.pair.running && __twr.world.mate.here`), both = async (f: (p: Page) => Promise<boolean>) => (await Promise.all([f(a), f(b)])).every(Boolean), shot = (n: string) => Promise.all([a, b].map((p, i) => p.screenshot({ path: `.shots/duo/${n}-${i}.png`, timeout: 15000 }).catch(() => console.log(`     no picture of ${n}: the machine is too busy`))));

const a = await page(), b = await page(); await a.goto(`${url}?nolock${q}`); await a.waitForSelector('.s-title .item'); await a.locator('.item', { hasText: 'Play together' }).click();
check('a room is open', await until(a, 'room', `__twr.pair?.line.phase === 'waiting'`, 15000)); await a.waitForTimeout(300); await a.screenshot({ path: '.shots/duo/room.png' });
const link = await a.locator('.invite').textContent() ?? ''; check('invite link', /\?join=[A-Z0-9]{6}$/.test(link), link.replace(/.{6}$/, '……'));
await b.goto(`${link}&nolock${q}`); check('the link leads into the room', await until(b, 'together', `__twr.pair?.line.phase === 'together'`, 20000)); await b.waitForTimeout(400); await b.screenshot({ path: '.shots/duo/door.png' });
const door = b.locator('.item', { hasText: 'Join' }); if (await door.count()) await door.click(); await b.waitForTimeout(300); await shot('lobby'); check('the address is clean', !(await b.evaluate(() => location.search)).includes('join='));
const list = ids.length ? ids : await a.evaluate(() => (window as any).__twr.pair.state().levels.map((l: any) => l.id)); console.log('chambers:', list.join(' '));
const choose = (p: Page, id: string) => p.evaluate((i) => (window as any).__twr.pair.play(i), id);
const bots = () => both((p) => p.evaluate(() => { (window as any).__twr.autoplay(); return true; }));

if (one) {
  const id = list[0]; await a.locator('.cell').first().click(); check('host starts a chamber for both', await both((p) => playing(p, id))); await wait(500); await shot('start');
  await a.keyboard.down('w'); await wait(500); await a.keyboard.up('w'); await wait(500); const s = await Promise.all([state(a), state(b)]), d = Math.hypot(...[0, 1, 2].map((i) => s[0].me[i] - s[1].mate[i])); check('the partner is where they are', d < 0.15, +d.toFixed(3)); check('both clocks run alike', Math.abs(s[0].t - s[1].t) < 0.5, +(s[0].t - s[1].t).toFixed(2)); check('ping', s[0].ping > 0, s[0].ping);
  // Esc does not stop the chamber
  await b.keyboard.press('Escape'); await b.waitForTimeout(400); await b.screenshot({ path: '.shots/duo/pause.png' }); const t0 = (await state(b)).t; await wait(500); const t1 = (await state(b)).t; check('the chamber goes on behind the menu', t1 - t0 > 0.3, +(t1 - t0).toFixed(2)); await b.keyboard.press('Escape');
  // guest loads the page again
  await b.reload(); check('guest: page loaded again, back in the chamber', await playing(b, id)); check('host goes on', await playing(a, id)); await wait(700); const g = await Promise.all([state(a), state(b)]); check('same run, host clock kept', g[0].e === g[1].e && g[0].t > g[1].t, [g[0].e, g[1].e, +g[0].t.toFixed(1), +g[1].t.toFixed(1)]); const d2 = Math.hypot(...[0, 1, 2].map((i) => g[1].me[i] - g[0].mate[i])); check('host sees the guest at the new place', d2 < 0.3, +d2.toFixed(2));
  // host loads the page again
  await a.reload(); check('host: page loaded again, chamber anew for both', await both((p) => playing(p, id))); const h = await Promise.all([state(a), state(b)]); check('one run', h[0].e === h[1].e, [h[0].e, h[1].e]);
}
if (two) {
  const id = list[0]; await choose(a, id); check('host starts a chamber', await both((p) => playing(p, id)));
  if (r) { cut(); r = null; check('relay gone: both reconnect', await both((p) => until(p, 'lost', `__twr.pair.line.phase === 'lost'`, 8000))); await wait(300); await shot('lost'); const s0 = await state(a); await wait(500); check('nobody moves on alone', (await state(a)).t - s0.t < 0.1); r = relay(); check('relay back: the chamber goes on', await both((p) => playing(p, id))); const s1 = await state(a); check('nothing was lost', s1.e === s0.e && s1.t >= s0.t, [s0.t, s1.t]); }
  // slot 1 may choose as well
  await choose(b, list[1] ?? id); check('guest chooses a chamber', await both((p) => playing(p, list[1] ?? id)));
  // a hidden tab: no pictures, the world goes on
  await b.evaluate(() => { (window as any).__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; Object.defineProperty(document, 'hidden', { value: true, configurable: true }); }); await wait(400); const x0 = await state(b); await wait(1500); const x1 = await state(b), y = await state(a); check('hidden tab: its world keeps time', x1.t - x0.t > 1.2 && y.here, +(x1.t - x0.t).toFixed(2)); await b.reload(); await playing(b, list[1] ?? id);
  // leaving
  await b.keyboard.press('Escape'); await b.locator('.item', { hasText: 'Leave' }).click(); check('guest left', await until(b, 'title', `!__twr.pair && __twr.mode === 'menu'`)); check('host waits, with the reason', await until(a, 'away', `!__twr.pair.running && __twr.pair.state().holding === 'away'`)); await wait(300); await a.screenshot({ path: '.shots/duo/away.png' });
  await b.goto(`${link}&nolock${q}`); const again = b.locator('.item', { hasText: 'Join' }); await b.waitForTimeout(800); if (await again.count()) await again.click(); check('the same link brings them back', await both((p) => playing(p, list[1] ?? id)));
}
for (const id of lines ? [] : list) {
  await choose(a, id); if (!await both((p) => playing(p, id))) { check(`${id} starts`, false, [await state(a), await state(b)]); continue; } await wait(600); await shot(id); await bots(); const t = Date.now();
  let ok = false; for (;;) { const [x, y] = await Promise.all([state(a), state(b)]); if (x.mode === 'results' && y.mode === 'results') { ok = true; break; } if (Date.now() - t > 240000 || x.id !== id || y.id !== id) break; await wait(500); }
  check(`${id} played to the end by two browsers`, ok, ok ? `${((Date.now() - t) / 1000).toFixed(0)} s` : [await state(a), await state(b)]); await wait(300); await shot(`${id}-done`);
}
check('no errors', !errs.size, [...errs]); await browser.close(); await server?.close(); process.exit(bad ? 1 : 0);
