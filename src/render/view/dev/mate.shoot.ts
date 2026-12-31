// Pictures of the other player into .shots/coop: npx tsx src/render/view/dev/mate.shoot.ts [only=walk,rift] [out=.shots/coop]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { slot } from '../../../../scripts/lib/slot';
await slot('shot', 3);
const opt = (k: string) => process.argv.find((r) => r.startsWith(k + '='))?.slice(k.length + 1), out = opt('out') ?? '.shots/coop', only = opt('only')?.split(','); mkdirSync(out, { recursive: true });
// name, page (query), what to do in it. The hall of l01: floor at y 10, x 4..9; the range: floor at y 5
const E1 = 'd.view.hideTool = true; d.look([6.4, 11.4, 24.6], [6.2, 10.9, 21.5]);', near = (p: string, sec = 1.2, eye = E1) => `${eye} d.run(${p}, ${sec});`;
const RIFTS = 'd.rifts([[3, 11.2, 16.5], [1, 0, 0], [0, 1, 0]], [[22, 11.2, 11.6], [-1, 0, 0], [0, 1, 0]]);';
const SHOTS: [string, string, string][] = [
  ['idle-front', '', near('{ pos: [6.3, 10, 22.6], yaw: 200 }')], ['idle-back', '', near('{ pos: [6.3, 10, 22.6], yaw: 20 }')], ['idle-mint', 'mate=0', near('{ pos: [6.3, 10, 22.6], yaw: 215 }')],
  ...[0, 1, 2, 3].map((i): [string, string, string] => [`run${i}`, '', near(`{ pos: [6.3, 10, 21.8], yaw: 90, go: [0, 0, 5.5] }`, 1.0 + i * 0.12)]),
  ...[0, 1].map((i): [string, string, string] => [`walk${i}`, '', near(`{ pos: [6.3, 10, 21.8], yaw: 110, go: [0, 0, 1.8] }`, 1.0 + i * 0.2)]),
  ['strafe', '', near('{ pos: [6.3, 10, 21.8], yaw: 180, go: [5.5, 0, 0] }')], ['strafe2', '', near('{ pos: [6.3, 10, 21.8], yaw: 180, go: [-5.5, 0, 0] }', 1.12)], ['back', '', near('{ pos: [6.3, 10, 21.8], yaw: 240, go: [0, 0, -5.5] }')], ['diag', '', near('{ pos: [6.3, 10, 21.8], yaw: 150, go: [3.9, 0, 3.9] }')],
  ['jump', '', near('{ pos: [6.3, 10, 21.8], yaw: 230 }', 0.5) + 'd.run({ pos: [6.3, 10.9, 21.8], yaw: 230, go: [0, 2, 3], air: true }, 0.3);'], ['fall', '', near('{ pos: [6.3, 12, 21.8], yaw: 230, go: [0, -9, 2], air: true }', 0.7)], ['land', '', near('{ pos: [6.3, 10, 21.8], yaw: 230, go: [0, -11, 2], air: true }', 0.7) + 'd.run({ pos: [6.3, 10, 21.8], yaw: 230 }, 0.12);'],
  ['duck', '', near('{ pos: [6.3, 10, 22], yaw: 240, go: [0, 0, 2], h: 1.3 }')], ['up', '', near('{ pos: [6.3, 10, 22], yaw: 240, pitch: 60 }')], ['down', '', near('{ pos: [6.3, 10, 22], yaw: 240, pitch: -60 }')], ['turn', '', near('{ pos: [6.3, 10, 22], yaw: 240, turn: 200 }', 0.7)],
  ['hold', '', `${E1} const c = [...d.w.entities.values()].find((e) => e.type === 'cube'); if (c) { c.alive = true; c.held = true; for (const p of [c.pos, c.prevPos]) p.set(7.6, 11.2, 21.3); d.mate.holding = c.id; } d.run({ pos: [6.3, 10, 22], yaw: 295, hold: c && c.id }, 1);`],
  ['wall', '', `d.view.hideTool = true; d.look([6.6, 12, 20.4], [3.8, 12.4, 16.6]); d.run({ pos: [3, 12.4, 16.6], yaw: 60, down: [-1, 0, 0], go: [0, 0, 3] }, 1.1);`], ['ceiling', '', `d.view.hideTool = true; d.look([6.4, 16, 24], [6.2, 18.6, 20.5]); d.run({ pos: [6, 20, 20.5], yaw: 200, down: [0, 1, 0], go: [0, 0, 3] }, 1.1);`],
  ['turning', '', `d.view.hideTool = true; d.look([6.4, 11.4, 21], [3, 11.4, 16.6]); d.run({ pos: [4.4, 10, 16.6], yaw: 60 }, 0.6); d.run({ pos: [4.4, 10.6, 16.6], yaw: 60, down: [-1, 0, 0], air: true }, 0.12);`],
  ['rift-near', '', `${RIFTS} d.view.hideTool = true; d.look([6, 11.6, 18.4], [3, 11.1, 16.4]); d.run({ pos: [3.1, 10, 16.5], yaw: 90, go: [0, 0, 2] }, 0.9);`], ['rift-far', '', `${RIFTS} d.view.hideTool = true; d.look([19, 11.6, 13.4], [22, 11, 11.5]); d.run({ pos: [3.1, 10, 16.5], yaw: 90, go: [0, 0, 2] }, 0.9);`], ['rift-through', '', `${RIFTS} d.view.hideTool = true; d.look([5.4, 11.6, 17], [3, 11.2, 16.5]); d.run({ pos: [18.4, 10, 11.6], yaw: 250, go: [0, 0, 0] }, 1);`],
  ...['', 'solo', 'mate=0'].map((k): [string, string, string] => ['own' + k.replace('=', ''), k, `d.view.hideTool = true; d.rifts([[22, 11.2, 11.7], [-1, 0, 0], [0, 1, 0]], [[19.6, 11.2, 10], [0, 0, 1], [0, 1, 0]]); d.look([19.6, 11.6, 11.7], [22, 11.2, 11.7]); d.mate.here = false; d.still(40);`]),
  ['far', '', `d.view.hideTool = false; d.look([6, 11.6, 31.5], [6.4, 11.2, 14]); d.run({ pos: [6.4, 10, 13], yaw: 150, go: [0, 0, 4] }, 1.1);`], ['behind-wall', '', `d.look([6, 11.6, 21.5], [16, 11.4, 21.5]); d.run({ pos: [48, 5, 24], yaw: 90, go: [0, 0, 5.5] }, 1.1);`],
  ['mark', '', `d.look([7.4, 11.6, 21.5], [4.6, 11.4, 16.5]); d.run({ pos: [7.6, 10, 18.4], yaw: 80 }, 0.6); d.events([{ t: 'mark', by: 1, pos: new d.V(3, 12, 16.4), normal: new d.V(1, 0, 0) }, { t: 'mark', by: 0, pos: new d.V(6, 10, 18.6), normal: new d.V(0, 1, 0) }]); d.run({ pos: [7.6, 10, 18.4], yaw: 80 }, 0.35);`], ['mark-late', '', `d.look([7.4, 11.6, 21.5], [4.6, 11.4, 16.5]); d.run({ pos: [7.6, 10, 18.4], yaw: 80 }, 0.3); d.events([{ t: 'mark', by: 1, pos: new d.V(3, 12, 16.4), normal: new d.V(1, 0, 0) }, { t: 'mark', by: 0, pos: new d.V(60, 5, 21), normal: new d.V(0, 1, 0) }]); d.run({ pos: [7.6, 10, 18.4], yaw: 80 }, 3);`],
  ['shoot', '', `d.look([7.4, 11.6, 23], [5, 11.2, 17]); d.run({ pos: [7, 10, 19.8], yaw: 75, pitch: 5 }, 0.8); d.events([{ t: 'mate', pos: d.mate.pos.clone(), e: { t: 'shoot', rift: 'b', from: d.mate.pos.clone(), to: new d.V(4, 11.4, 19), ok: true } }]); d.run({ pos: [7, 10, 19.8], yaw: 75, pitch: 5 }, 0.05);`],
  ['die', '', near('{ pos: [6.3, 10, 22.3], yaw: 215 }', 0.8) + `d.events([{ t: 'mate', pos: d.mate.pos.clone(), e: { t: 'death', by: 'acid' } }]); d.run({ pos: [6.3, 10, 22.3], yaw: 215, dead: true }, 0.36);`], ['gun-a', 'gun=a', `${E1} d.view.hideTool = false; d.run({ pos: [6.3, 10, 19], yaw: 200 }, 0.5);`], ['gun-b', 'gun=b&mate=0', `${E1} d.view.hideTool = false; d.run({ pos: [6.3, 10, 19], yaw: 200 }, 0.5);`], ['gun-solo', 'solo', `${E1} d.view.hideTool = false; d.still(40);`],
];
const todo = SHOTS.filter(([n]) => !only || only.some((o) => o.endsWith('*') ? n.startsWith(o.slice(0, -1)) : n === o)), groups = new Map<string, [string, string][]>(); for (const [n, k, f] of todo) { const base = k; let key = base, i = 0; while ((groups.get(key)?.length ?? 0) >= 30) key = `${base}&p=${++i}`; (groups.get(key) ?? groups.set(key, []).get(key)!).push([n, f]); }
const server = await createServer({ cacheDir: '.cache/vite-mate', server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--mute-audio'] }), jobs = [...groups];
try {
  await Promise.all([0, 1].map(async () => { for (let j = jobs.shift(); j; j = jobs.shift()) {
    const [query, list] = j, page = await browser.newPage({ viewport: { width: 960, height: 600 } }); page.on('console', (m) => { if (/error|warning/.test(m.type()) && !/GPU stall|404/.test(m.text())) console.log(query, m.text().slice(0, 700)); }); page.on('pageerror', (e) => console.log(query, 'ERR', e.message, (e.stack ?? '').slice(0, 300)));
    await page.goto(`${server.resolvedUrls!.local[0]}src/render/view/dev/mate.html?${query}`); await page.waitForFunction(() => document.title === 'ready', undefined, { timeout: 90000 });
    for (const [n, f] of list) { const r = await page.evaluate(`(() => { const d = window.dev, n0 = d.programs(); d.view.hideTool = false; d.rifts(null, null); { const k = [...d.w.entities.values()].find((e) => e.type === 'cube'); if (k) { d.home ??= k.pos.clone(); k.held = false; k.pos.copy(d.home); k.prevPos.copy(d.home); d.mate.holding = null; } } ${f} return { programs: d.programs().filter((x) => !n0.includes(x)), spot: d.w.mate && d.spot() }; })()`) as { programs: string[] }; await page.screenshot({ path: `${out}/${n}.png` }); if (r.programs.length) console.log(n, 'compiled', r.programs); }
    await page.close();
  } }));
} finally { await browser.close(); await server.close(); }
process.exit(0);
