// node level.mjs <port> <level file without .ts>: four directions from the spawn, a low-scale frame and GPU cost
import { chromium } from 'playwright';
const [, , port = '5397', name] = process.argv, b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => { if (/404|kit|no model|toHalfFloat|lightmap|object does not belong/.test(m.text())) return; if (/error|warn/.test(m.type())) console.log(m.text().slice(0, 200)); });
await p.goto(`http://localhost:${port}/src/render/view/dev/view.html?real=1&level=${name}`); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 45000 });
for (const [i, yaw] of [0, 90, 180, 270].entries()) { const c = await p.evaluate((y) => { const d = window.dev, w = d.world, s = w.def.spawn; w.q.setFromAxisAngle(new d.V(0, 1, 0), (s.yaw + y) * Math.PI / 180); d.settle(60); return JSON.stringify(d.cost()); }, yaw); await p.screenshot({ path: `.shots/view/lv${i}.png` }); console.log(c); }
await b.close();
