// node pair.mjs <port> [real]: the frames just before and after crossing, side by side, with the difference x8 below: .shots/view/cross-<case>.png
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';
const port = process.argv[2] ?? '5397', real = process.argv.includes('real'); mkdirSync('.shots/view', { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] }), p = await b.newPage({ viewport: { width: 640, height: 360 } });
p.on('pageerror', (e) => console.log('ERR', e.message)); await p.goto(`http://localhost:${port}/src/render/view/dev/view.html${real ? '?real=1' : ''}`); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 45000 });
const out = await p.evaluate(async (hideGun) => {
  const d = window.dev; d.gun(false); const res = {}, W = d.view.canvas.width, H = d.view.canvas.height;
  const sets = { wall: [[[6, 3.4, 2], [0, 0, 1], [0, 1, 0]], [[28, 3.4, 11], [-1, 0, 0], [0, 1, 0]]], floor: [[[7.5, 2, 11], [0, 1, 0], [0, 0, -1]], [[28, 5.4, 8], [-1, 0, 0], [0, 1, 0]]] };
  for (const [k, [A, B]] of Object.entries(sets)) {
    d.place('a', ...A); d.place('b', ...B); const a = d.world.rifts.a, at = (z) => { const e = a.pos.clone().addScaledVector(a.right, 0.15).addScaledVector(a.up, 0.3).addScaledVector(a.normal, z), t = e.clone().sub(a.normal).addScaledVector(a.right, -0.3); d.world.look(e.toArray(), t.toArray(), a.up.toArray()); };
    at(0.001); d.settle(60); const x = d.frame(0, false); at(-0.001); const y = d.frame(0, false), c = new OffscreenCanvas(W * 2, H * 2), g = c.getContext('2d'), put = (px, ox, oy) => { const im = new ImageData(W, H); for (let r = 0; r < H; r++) im.data.set(px.subarray((H - 1 - r) * W * 4, (H - r) * W * 4), r * W * 4); g.putImageData(im, ox, oy); };
    const z = new Uint8Array(x.length); for (let i = 0; i < z.length; i++) z[i] = i % 4 === 3 ? 255 : Math.min(255, Math.abs(x[i] - y[i]) * 8); put(x, 0, 0); put(y, W, 0); put(z, 0, H);
    const bl = await c.convertToBlob(), u = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (const q of u) s += String.fromCharCode(q); res[k] = { png: btoa(s), diff: d.diff(x, y) };
  }
  return res;
}); for (const [k, v] of Object.entries(out)) { writeFileSync(`.shots/view/cross-${k}.png`, Buffer.from(v.png, 'base64')); console.log(k, JSON.stringify(v.diff)); } await b.close();
