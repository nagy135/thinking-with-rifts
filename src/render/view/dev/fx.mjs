// node src/render/view/dev/fx.mjs <port>: effects, animation frames, leaks between levels, context loss, GPU cost at 1440p
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5397', real = process.argv.includes('real'), b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] });
const open = async (w, h, q = 'high', act = 1) => { const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('console', (m) => { if (/404|kit|no model|toHalfFloat|lightmap|object does not belong/.test(m.text())) return; if (/error|warn/.test(m.type()) && !/404|kit.glb|no model/.test(m.text())) console.log(m.text().slice(0, 600)); }); p.on('pageerror', (e) => console.log('ERR', e.message)); await p.goto(`http://localhost:${port}/src/render/view/dev/view.html?q=${q}&act=${act}${real ? '&real=1' : ''}`); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 45000 }); return p; };
const setup = `const d = dev, V = d.V; d.place('a', [6, 3.4, 2], [0, 0, 1], [0, 1, 0]); d.place('b', [9.5, 3.4, 2], [0, 0, 1], [0, 1, 0]); d.world.look([8, 3.8, 6.5], [7.8, 3.2, 2]);`;
async function effects() {
  const p = await open(960, 540), shot = async (n, code) => { await p.evaluate(`(() => { ${setup} d.view.unload; ${code} })()`); await p.screenshot({ path: `.shots/view/fx-${n}.png` }); };
  await shot('shoot', `d.world.rifts.b.open = false; d.settle(60); d.events([{ t: 'shoot', rift: 'a', from: d.world.eye.clone(), to: new V(6, 3.4, 2), ok: true }, { t: 'shoot', rift: 'b', from: d.world.eye.clone(), to: new V(10.5, 5, 2), ok: false }]); d.settle(5);`);
  for (const [i, n] of [2, 5, 9, 14].entries()) await shot(`open${i}`, `d.settle(60); d.place('b', [9.5, 3.4, 2], [0, 0, 1], [0, 1, 0], d.world.time); d.events([{ t: 'riftOpen', rift: 'b', pos: new V(9.5, 3.4, 2), normal: new V(0, 0, 1) }]); d.settle(${n});`);
  await shot('close', `d.settle(60); d.world.rifts.a.open = false; d.settle(6);`);
  await shot('dissolve', `d.settle(60); d.events([{ t: 'dissolve', id: 'x', pos: new V(7.6, 3, 4) }]); d.settle(24);`);
  await shot('launch', `d.settle(100); d.events([{ t: 'launch', pad: 'p', who: 'player', pos: new V(7.6, 2, 3.4) }, { t: 'impact', id: 'c', speed: 12, pos: new V(9.6, 2.4, 3.8) }]); d.settle(10);`);
  await shot('speed', `d.world.player.vel.set(0, 0, -32); d.settle(90);`);
  await shot('turn', `d.world.player.vel.set(0, 0, 0); d.settle(120); d.events([{ t: 'gravity', down: new V(1, 0, 0) }]); d.settle(9);`);
  await shot('dead', `d.settle(60); d.world.player.dead = true; d.settle(22);`);
  await p.close();
}
async function leaks() {
  const p = await open(640, 360), r = await p.evaluate(async () => { const o = []; const d = window.dev; for (let i = 0; i < 5; i++) { d.place('a', [6, 3.4, 2], [0, 0, 1], [0, 1, 0]); d.place('b', [9.5, 3.4, 2], [0, 0, 1], [0, 1, 0]); d.settle(3); const c = d.cost(); o.push([c.geo, c.tex, d.view.renderer.info.programs.length].join('/')); await d.load(i % 2 ? 1 : 4); } return o; });
  console.log('leaks geo/tex/programs', r.join('  '));
  console.log('context', await p.evaluate(async () => { const d = window.dev, sleep = (ms) => new Promise((r) => setTimeout(r, ms)); await d.load(1); d.place('a', [6, 3.4, 2], [0, 0, 1], [0, 1, 0]); d.place('b', [9.5, 3.4, 2], [0, 0, 1], [0, 1, 0]); d.settle(60); const a = d.frame(0, false), x = d.view.renderer.getContext().getExtension('WEBGL_lose_context'); x.loseContext(); await sleep(200); d.settle(2); x.restoreContext(); await sleep(400); d.settle(2); const t = d.frame(0, false); return JSON.stringify(d.diff(a, t)); }));
  await p.close();
}
async function perf() {
  for (const q of ['high', 'ultra']) { const p = await open(2560, 1440, q); const m = await p.evaluate(async () => { const d = window.dev, out = {}, raf = () => new Promise((r) => requestAnimationFrame(r)); const run = async (n) => { d.view.scaler.gpuMs = 0; let cpu = 0; for (let i = 0; i < 90; i++) { await raf(); d.world.time += 1 / 60; const t = performance.now(); d.view.render(1 / 60); cpu += performance.now() - t; } const c = d.cost(); out[n] = `gpu ${c.gpu.toFixed(2)}ms cpu ${(cpu / 90).toFixed(2)}ms calls ${c.calls} views ${c.views}`; };
    d.world.look([8, 3.8, 12], [8, 3.2, 2]); await run('empty'); d.place('a', [2, 3.4, 11], [1, 0, 0], [0, 1, 0]); d.place('b', [14, 3.4, 11], [-1, 0, 0], [0, 1, 0]); d.world.look([3.2, 3.6, 11], [2, 3.5, 11]); await run('corridor'); return out; }); console.log(q, JSON.stringify(m)); await p.close(); }
}
// fx.mjs <port> [effects|leaks|perf]: run the parts side by side, but perf alone (it measures the GPU)
const parts = { effects, leaks, perf }, want = Object.keys(parts).filter((k) => process.argv.includes(k));
for (const k of want.length ? want : Object.keys(parts)) await parts[k](); await b.close();
