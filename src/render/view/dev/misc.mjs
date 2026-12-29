// node misc.mjs <port>: rims at 40 m, recursion limit up close, low render scale, own body through a rift, scaler reaction, first-frame hitch
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5397', b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] });
async function run(name, query, code) {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', (e) => console.log('ERR', name, e.message));
  await p.goto(`http://localhost:${port}/src/render/view/dev/view.html?${query}`); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 45000 });
  const r = await p.evaluate(`(() => { const d = dev; ${code} })()`); await p.screenshot({ path: `.shots/view/${name}.png` }); console.log(name, r ?? ''); await p.close();
}
const FACE = `d.place('a', [2, 3.4, 11], [1, 0, 0], [0, 1, 0]); d.place('b', [14, 3.4, 11], [-1, 0, 0], [0, 1, 0]);`;
await Promise.all([
  run('m40', 'act=4', `d.place('a', [7, 3.4, 5], [0, 0, 1], [0, 1, 0]); d.place('b', [10.5, 3.4, 5], [0, 0, 1], [0, 1, 0]); d.world.look([9, 6, 45], [9, 4, 5]); d.gun(false); d.settle(60);`),
  run('limit', 'q=low', `${FACE} d.world.look([4.2, 3.6, 11.1], [2, 3.4, 11]); d.gun(false); d.settle(60); return JSON.stringify(d.cost());`),
  run('scale', 'real=1', `${FACE} d.view.scaler.scale = 0.6; d.world.look([4.6, 3.6, 11.5], [2, 3.4, 11]); d.settle(60);`),
  run('avatar', 'real=1', `${FACE} const w = d.world; w.look([6, 3.6, 11.4], [2, 3.4, 11]); w.player.pos.set(6, 2.875, 11.4); w.player.prevPos.copy(w.player.pos); w.player.view.copy(w.q); d.settle(60);`),
  run('hitch', 'act=2', `const t = () => { const a = performance.now(); d.view.render(1 / 60); d.view.renderer.getContext().finish(); return +(performance.now() - a).toFixed(1); }; const x = [t(), t()]; ${FACE} x.push(t(), t()); d.world.look([2.1, 3.6, 11], [1, 3.6, 11]); x.push(t(), t());
    const s = d.view.scaler; s.enabled = true; s.ext = null; s.gpuMs = 0; s.scale = 1; const go = (dt, sec) => { for (let i = 0; i < sec / dt; i++) s.update(dt); return +s.scale.toFixed(2); }; return 'frames ms ' + x.join(' ') + ' | scaler after 3s slow ' + go(0.025, 3) + ', after 60s at 60 Hz ' + go(1 / 60, 60);`),
]);
await b.close();
