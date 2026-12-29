// node tracer.mjs <port>: a shot 1, 3, 6 and 12 frames after firing
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] }), p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', (e) => console.log('ERR', e.message));
await p.goto(`http://localhost:${process.argv[2] ?? '5397'}/src/render/view/dev/view.html`); await p.waitForFunction(() => document.title === 'ready');
for (const n of [1, 3, 6, 12]) { console.log(n, await p.evaluate((n) => { const d = window.dev; d.world.look([8, 3.8, 16], [7.8, 3.8, 2]); d.settle(60); d.events([{ t: 'shoot', rift: 'a', from: d.world.eye.clone(), to: new d.V(5, 5, 2), ok: true }, { t: 'shoot', rift: 'b', from: d.world.eye.clone(), to: new d.V(11, 6, 2), ok: false }]); d.settle(n); const P = d.view.particles, g = P.mesh.geometry; return JSON.stringify([P.mesh.visible, g.instanceCount, [...g.attributes.aMisc.array.slice(0, 4)], [...g.attributes.aPos.array.slice(0, 4)], d.world.time]); }, n)); await p.screenshot({ path: `.shots/view/tr${n}.png` }); }
await b.close();
