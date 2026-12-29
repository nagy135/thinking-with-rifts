// Checks the opening flight in the real game: npx tsx scripts/arrival.ts fly [nopics] | rest [only=replay,still,act2,credits] [dist=dist] [size=1280x720]. Pictures in .shots/arrival/game/
import { mkdirSync } from 'node:fs';
import { chromium, type Page } from 'playwright';
import { createServer, preview } from 'vite';
import { slot } from './lib/slot';
await slot('shot', 3);
const args = process.argv.slice(2), what = args[0] ?? 'fly', opt = (k: string) => args.find((a) => a.startsWith(k + '='))?.slice(k.length + 1), [width, height] = (opt('size') ?? '1280x720').split('x').map(Number), out = opt('out') ?? '.shots/arrival/game'; mkdirSync(out, { recursive: true });
const dist = opt('dist'), server = dist ? await preview({ preview: { port: 0, open: false }, build: { outDir: dist }, logLevel: 'error' }) : await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); if ('listen' in server) await server.listen(); const url = server.resolvedUrls!.local[0];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--mute-audio'] });
const errs = new Set<string>(), t = (p: Page) => p.evaluate(() => { const g = (window as any).__twr, d = g.dbg(); return { mode: d.mode ?? d, t: g.flight ? +g.flight.t.toFixed(2) : null, screen: document.getElementById('ui')!.dataset.screen, sub: document.querySelector('.subs')?.textContent }; });
async function open(o: { save?: string; reducedMotion?: 'reduce'; query?: string } = {}) {
  const c = await browser.newContext({ viewport: { width, height }, reducedMotion: o.reducedMotion }), p = await c.newPage(); await p.addInitScript('globalThis.__name = (f) => f'); if (o.save) await p.addInitScript((s) => localStorage.setItem('twr.progress', s), o.save);
  p.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|GL Driver/.test(m.text()))) errs.add(m.text().slice(0, 400)); }); p.on('pageerror', (e) => errs.add('pageerror ' + (e.stack ?? e.message).slice(0, 500)));
  await p.goto(url + (o.query ?? '?nolock&arrival')); await p.waitForFunction(() => (window as any).__twr?.dbg() === 'menu' || (window as any).__twr?.dbg()?.mode === 'menu', undefined, { timeout: 40000 }); await p.waitForTimeout(2200); return p;
}
const flying = (p: Page, s: number) => p.waitForFunction((s) => (window as any).__twr.flight?.t >= s, s, { timeout: 30000, polling: 16 }), playing = (p: Page) => p.waitForFunction(() => (window as any).__twr.dbg().mode === 'play', undefined, { timeout: 40000, polling: 16 });
/** longest pauses between two pictures, with the time in the flight */
const watch = (p: Page) => p.evaluate(() => { const g = (window as any).__twr, a: [number, number][] = []; (window as any).gaps = a; let l = performance.now(); const f = (n: number) => { const el = document.querySelector('.arr-light'), v = g.view.post, over = el ? +getComputedStyle(el).opacity : 0, cream = g.flight ? g.flight.light : 1 - (1 - over) * (1 - (v.fadeColor.x ? v.fx.fade : 0)); if (cream > 0.95) (window as any).cream = ((window as any).cream ?? 0) + n - l; if (n - l > 24) a.push([Math.round(n - l), g.flight ? +g.flight.t.toFixed(2) : -1]); l = n; requestAnimationFrame(f); }; requestAnimationFrame(f); });
const DONE = '{"unlocked":2,"best":{"l01":{"time":1,"rifts":1,"hints":0,"deaths":0}}}', press = async (p: Page, label: string, cls = '.item') => { await p.evaluate(([l, c]) => [...document.querySelectorAll<HTMLElement>(c)].find((b) => b.textContent!.startsWith(l))!.click(), [label, cls]); await p.waitForTimeout(300); }, say = (...a: unknown[]) => console.log(...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
async function fly() {
  const p = await open(); await watch(p); const t0 = Date.now(); await p.keyboard.press('Enter'); await flying(p, 0); say('first picture after', Date.now() - t0, 'ms');
  if (!args.includes('nopics')) for (const s of [1, 2.6, 4.2, 5.8, 7.4, 9, 10.4, 11.8, 13.2, 14.4, 15.4, 16.2]) { await flying(p, s); await p.screenshot({ path: `${out}/fly-${s.toFixed(1).padStart(4, '0')}.png` }); }
  await playing(p); say('chamber after', Date.now() - t0, 'ms', await t(p)); if (!args.includes('nopics')) for (let i = 0; i < 4; i++) { await p.screenshot({ path: `${out}/in-${i}.png` }); await p.waitForTimeout(250); } say('gaps [ms, second]:', await p.evaluate(() => (window as any).gaps));
  say('fully cream for', await p.evaluate(() => Math.round((window as any).cream)), 'ms');
  say('memory:', await p.evaluate(() => (window as any).__twr.view.renderer.info.memory), 'gpu ms', await p.evaluate(() => (window as any).__twr.view.scaler.gpuMs.toFixed(1)));
}
async function skip(s: number) {
  const p = await open(); await p.keyboard.press('Enter'); if (s < 0) await p.waitForTimeout(250); else await flying(p, s); const t0 = Date.now(); if (s > 9) await p.mouse.click(900, 300); else await p.keyboard.press('KeyG'); await p.waitForTimeout(200); await p.screenshot({ path: `${out}/skip${s}-a.png` });
  await playing(p); say('skip at', s, '-> playing after', Date.now() - t0, 'ms', await t(p)); await p.waitForTimeout(1300); await p.screenshot({ path: `${out}/skip${s}-b.png` }); await p.context().close();
}
async function begin() { // restart and a second Begin before anything is finished
  const p = await open(); await p.keyboard.press('Enter'); await flying(p, 0.5); await p.keyboard.press('Space'); await playing(p); await p.evaluate(() => { const g = (window as any).__twr; void g.play(1); }); await p.waitForTimeout(400); say('restart:', await t(p)); await playing(p);
  await p.evaluate(() => (window as any).__twr.menu()); await p.waitForTimeout(1500); await press(p, 'Begin'); say('begin again, nothing finished:', await t(p)); await p.context().close();
}
async function finish() { // the usual way in, and Begin after finishing
  const p = await open({ query: '?nolock' }); await press(p, 'Begin'); say('?nolock:', await t(p)); await playing(p); say('memory without a flight:', await p.evaluate(() => (window as any).__twr.view.renderer.info.memory)); await p.evaluate(() => { const g = (window as any).__twr; g.finish(g.world); }); await p.goto(url + '?nolock&arrival'); await p.waitForFunction(() => (window as any).__twr?.dbg()?.mode === 'menu', undefined, { timeout: 40000 }); await p.waitForTimeout(500);
  await press(p, 'Chambers'); await p.screenshot({ path: `${out}/chambers.png` }); await p.evaluate(() => document.querySelector<HTMLElement>('.cell')!.click()); await p.waitForTimeout(300); say('chamber 01 after finishing it:', await t(p)); await p.context().close();
}
async function replay() { // the entry on the Chambers page
  const p = await open({ save: DONE }); await p.waitForFunction(() => !!(window as any).__twr.world, undefined, { timeout: 30000 }); await p.waitForTimeout(300); await press(p, 'Chambers'); await press(p, 'Arrival', '.plain'); await flying(p, 2); say('from Chambers:', await t(p)); await p.mouse.click(600, 300); await p.waitForTimeout(2200); say('back:', await t(p)); await p.screenshot({ path: `${out}/back.png` }); await p.context().close();
}
/** the passage before an act: from the results of the chamber before it, and not a second time */
async function passage(act: number, first: number) {
  const p = await open(); await p.evaluate((i) => { const g = (window as any).__twr; void g.play(i - 1); }, first); await playing(p); await p.evaluate(() => { const g = (window as any).__twr; g.finish(g.world); }); await p.waitForTimeout(700); await watch(p); const t0 = Date.now(); await press(p, 'Next chamber');
  await flying(p, 0); say(`act ${act}: first picture after`, Date.now() - t0, 'ms'); for (const s of [0.9, 2.4, 3.9, 5.2, 6.2]) { await flying(p, s); await p.screenshot({ path: `${out}/act${act}-${s}.png` }); }
  await playing(p); say(`act ${act}: chamber after`, Date.now() - t0, 'ms', await t(p), 'cream', await p.evaluate(() => Math.round((window as any).cream)), 'ms, chamber', await p.evaluate(() => { const d = (window as any).__twr.world.def; return [d.id, d.index, d.theme.act]; })); await p.waitForTimeout(150); await p.screenshot({ path: `${out}/act${act}-in.png` });
  await p.evaluate((i) => { const g = (window as any).__twr; g.menu(); g.enter(i); }, first); await p.waitForTimeout(400); say(`act ${act} again:`, await t(p)); await p.context().close();
}
/** the picture behind the credits, without the scene before it; scripts/ending.ts plays the whole */
async function credits() {
  const p = await open(), mem = () => p.evaluate(() => (window as any).__twr.view.renderer.info.memory); await p.evaluate(() => void (window as any).__twr.play(21)); await playing(p); await watch(p); await p.evaluate(() => { const g = (window as any).__twr; g.mode = 'ending'; g.view.hideTool = true; g.ui.ending(g.progress); void g.depart(); });
  for (const s of [1, 5, 10, 18, 30, 45]) { await p.waitForFunction((s) => (window as any).__twr.outside?.t >= s, s, { timeout: 60000 }); await p.screenshot({ path: `${out}/credits-${String(s).padStart(2, '0')}.png` }); } say('credits: gaps', await p.evaluate(() => (window as any).gaps.map((g: number[]) => g[0])), 'gpu ms', await p.evaluate(() => (window as any).__twr.view.scaler.gpuMs.toFixed(1)), 'memory', await mem());
  await p.mouse.click(1100, 300); await p.keyboard.press('KeyG'); await press(p, 'Choose a chamber'); await p.screenshot({ path: `${out}/credits-choose.png` }); say('a click beside the panel, then Choose:', await t(p), await p.evaluate(() => !!(window as any).__twr.outside));
  await p.evaluate(() => (window as any).__twr.menu()); await p.waitForTimeout(3500); say('menu:', await t(p), await p.evaluate(() => (window as any).__twr.outside), 'memory', await mem()); await p.screenshot({ path: `${out}/credits-menu.png` }); await p.context().close();
}
async function still() { const p = await open({ reducedMotion: 'reduce' }); await p.keyboard.press('Enter'); await flying(p, 1.4); await p.screenshot({ path: `${out}/still-1.png` }); await flying(p, 5); await p.screenshot({ path: `${out}/still-2.png` }); await flying(p, 7); await p.screenshot({ path: `${out}/still-3.png` }); await playing(p); say('still:', await t(p)); await p.context().close(); }
async function never() { const q = await open({ query: '?nolock&arrival&style=acts' }); await press(q, 'Begin'); say('acts:', await t(q)); await q.context().close(); }
async function plain() { const q = await open({ query: '' }); await q.keyboard.press('Enter'); await flying(q, 1); say('plain address:', await t(q), 'locked', await q.evaluate(() => !!document.pointerLockElement)); await q.context().close(); }
/** independent parts share one browser, four at a time */
async function all(jobs: [string, () => Promise<void>][]) { const run = async () => { for (let j = jobs.shift(); j; j = jobs.shift()) { const n = j[0]; await j[1]().catch((e) => say(`FAILED ${n}:`, (e as Error).message.slice(0, 400))); } }; await Promise.all([run(), run(), run(), run()]); }
try {
  if (what === 'fly') await fly(); // alone: it measures
  else await all([['skip late', () => skip(9.8)], ['still', still], ['begin', begin], ['finish', finish], ['replay', replay], ['skip early', () => skip(-1)], ['skip', () => skip(0.6)], ['acts', never], ['plain', plain], ['act2', () => passage(2, 5)], ['act3', () => passage(3, 10)], ['act4', () => passage(4, 15)], ['credits', credits]].filter(([n]) => !opt('only') || opt('only')!.split(',').includes(n as string)) as [string, () => Promise<void>][]);
  if (errs.size) console.log('console:\n' + [...errs].join('\n'));
} finally { await browser.close(); await server.close(); }
process.exit(0);
