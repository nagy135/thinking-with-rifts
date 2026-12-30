// Travels between chambers from the Esc menu, with and without god mode, and sprints with the real keys: npx tsx scripts/travel.ts. Pictures in .shots/travel/
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { slot } from './lib/slot';
await slot('shot', 3); mkdirSync('.shots/travel', { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen(); const url = server.resolvedUrls!.local[0];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--mute-audio'] }); let bad = 0; const errs = new Set<string>();
const check = (name: string, ok: boolean, got: unknown = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${JSON.stringify(got)}`); if (!ok) bad++; };
const saved = { unlocked: 5, best: Object.fromEntries(['l01', 'l02', 'l03', 'l04'].map((id) => [id, { time: 60, rifts: 4, hints: 0, deaths: 0 }])) };
async function open(query: string) {
  const c = await browser.newContext({ viewport: { width: 1280, height: 720 } }), p = await c.newPage(); p.on('pageerror', (e) => errs.add(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.add(m.text().slice(0, 200)); });
  await p.addInitScript('globalThis.__name = (f) => f'); await p.addInitScript((s) => { if (!localStorage.getItem('twr.progress')) localStorage.setItem('twr.progress', s); }, JSON.stringify(saved)); await p.goto(url + query); await p.waitForSelector('.s-title .item'); return p;
}
type P = Awaited<ReturnType<typeof open>>;
const playing = (p: P, id: string) => p.waitForFunction((l) => { const g = (window as any).__twr; return g.dbg().mode === 'play' && g.world.def.id === l; }, id, { timeout: 60000 }).then(() => true, () => false);
const item = (p: P, t: string) => p.locator('.item', { hasText: t }).click(), cells = (p: P) => p.evaluate(() => [...document.querySelectorAll<HTMLButtonElement>('.cell')].filter((b) => !b.disabled).length), store = (p: P) => p.evaluate(() => JSON.parse(localStorage.getItem('twr.progress')!));
const cell = (p: P, n: string) => p.locator('.cell').filter({ has: p.locator('.num', { hasText: n }) });
await Promise.all([
  (async () => {
    const p = await open('?nolock'); await item(p, 'Chambers'); check('main menu: unlocked chambers', await cells(p) === 5, await cells(p)); await cell(p, '03').click(); check('chamber 3', await playing(p, 'l03')); await p.waitForTimeout(600);
    const pace = async () => p.evaluate(async () => { const w = (window as any).__twr.world; let top = 0; for (let i = 0; i < 20; i++) { top = Math.max(top, Math.hypot(w.player.vel.x, w.player.vel.z)); await new Promise((r) => setTimeout(r, 16)); } return +top.toFixed(1); });
    await p.keyboard.down('s'); await p.waitForTimeout(100); const walk = await pace(); await p.keyboard.up('s'); await p.keyboard.down('Shift'); await p.keyboard.down('w'); await p.waitForTimeout(100); const run = await pace(); await p.keyboard.up('Shift'); await p.waitForTimeout(200); const after = await pace(); await p.keyboard.up('w'); check('walk, sprint, walk again', walk === 5.5 && run === 7.5 && after <= 5.6, [walk, run, after]);
    await p.keyboard.press('Escape'); await p.waitForSelector('.s-pause'); await p.waitForTimeout(700); await p.screenshot({ path: '.shots/travel/1-pause.png' }); await item(p, 'Chambers'); await p.waitForTimeout(300); await p.screenshot({ path: '.shots/travel/2-chambers.png' });
    check('Esc menu: unlocked chambers', await cells(p) === 5, await cells(p)); check('marked', (await p.locator('.cell.here .num').textContent()) === '03'); await p.keyboard.press('Escape'); await p.waitForTimeout(200); check('Esc goes back to the menu', await p.locator('.s-pause').isVisible());
    await item(p, 'Chambers'); await cell(p, '02').click(); check('travel to 2', await playing(p, 'l02')); await p.keyboard.press('Escape'); await item(p, 'Settings'); await p.waitForTimeout(300); await p.screenshot({ path: '.shots/travel/3-settings.png' }); await p.keyboard.press('Escape'); await item(p, 'Controls'); await p.waitForTimeout(300); await p.screenshot({ path: '.shots/travel/4-controls.png' }); await p.keyboard.press('Escape'); await item(p, 'Resume'); check('resume', await playing(p, 'l02')); check('progress as before', JSON.stringify(await store(p)) === JSON.stringify(saved));
  })(),
  (async () => {
    const p = await open('?nolock&godmode=true'); await item(p, 'Chambers'); await p.waitForTimeout(300); await p.screenshot({ path: '.shots/travel/5-god.png' }); check('god mode: all chambers', await cells(p) === 21, await cells(p)); await cell(p, '16').click(); const id = await p.waitForFunction(() => { const g = (window as any).__twr; return g.dbg().mode === 'play' && g.world.def.index === 16 && g.world.def.id; }, undefined, { timeout: 60000 }).then((h) => h.jsonValue()); check('god mode: a locked chamber', !!id, id);
    await p.evaluate(() => { const g = (window as any).__twr; g.autoplay(); for (let i = 0; i < 9000 && g.dbg().mode === 'play'; i++) g.advance(1 / 60); }); const s = await store(p); check('finished there, still at chamber 5', s.unlocked === 5 && !s.best[id as string], [s.unlocked, Object.keys(s.best)]);
    await p.goto(url + '?nolock'); await item(p, 'Chambers'); check('without god mode again', await cells(p) === 5, await cells(p)); await p.context().close();
  })(),
  (async () => { for (const [q, n] of [['?nolock&godmode=false', 5], ['?nolock&god_mode=true', 21], ['?nolock&godMode=1', 21]] as const) { const p = await open(q); await item(p, 'Chambers'); check(q, await cells(p) === n, await cells(p)); await p.context().close(); }
    const p = await open('?nolock&arrival'); await item(p, 'Chambers'); await cell(p, '01').click(); await playing(p, 'l01'); await p.keyboard.press('Escape'); await item(p, 'Chambers'); await cell(p, '05').click(); const flew = await p.waitForFunction(() => (window as any).__twr.flight, undefined, { timeout: 30000 }).then(() => true, () => false); check('the flight to act 2 from the Esc menu, then chamber 5', flew && await playing(p, 'l05'), flew); })(),
]);
check('no errors', !errs.size, [...errs]); await browser.close(); await server.close(); process.exit(bad ? 1 : 0);
