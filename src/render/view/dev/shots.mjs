// node src/render/view/dev/shots.mjs <port> [names...]: screenshots of the rift test cases into .shots/view/
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const port = process.argv[2] ?? '5397', args = process.argv.slice(3), real = args.includes('real'), only = args.filter((a) => a !== 'real'); mkdirSync('.shots/view', { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] });
const UP = [0, 1, 0];
const cases = {
  corridor: (d) => { d.place('a', [2, 3.4, 11], [1, 0, 0], [0, 1, 0]); d.place('b', [14, 3.4, 11], [-1, 0, 0], [0, 1, 0]); d.world.look([9, 3.6, 12], [2, 3.4, 10.6]); },
  pair: (d) => { d.place('a', [6, 3.4, 2], [0, 0, 1], [0, 1, 0]); d.place('b', [28, 3.4, 11], [-1, 0, 0], [0, 1, 0]); d.world.look([8, 3.6, 7], [6.3, 3.4, 2]); },
  close: (d) => { d.place('a', [6, 3.4, 2], [0, 0, 1], [0, 1, 0]); d.place('b', [28, 3.4, 11], [-1, 0, 0], [0, 1, 0]); d.world.look([6.9, 3.9, 2.9], [6.3, 4.1, 2]); },
  far: (d) => { d.place('a', [6, 3.4, 2], [0, 0, 1], [0, 1, 0]); d.place('b', [9, 3.4, 2], [0, 0, 1], [0, 1, 0]); d.world.look([9, 3.6, 19.5], [7.5, 3.4, 2]); },
  floorwall: (d) => { d.place('a', [7.5, 2, 11], [0, 1, 0], [0, 0, -1]); d.place('b', [28, 5.4, 8], [-1, 0, 0], [0, 1, 0.4]); d.world.look([7.8, 3.6, 13], [7.5, 2, 11]); },
  panel: (d) => { const s = Math.SQRT1_2; d.place('a', [22, 3.4, 10], [0, s, s], [0, s, -s]); d.place('b', [8, 9, 6], [0, -1, 0], [1, 0, 0]); d.world.look([24, 3.6, 14], [22, 3.4, 10]); },
  cm2: (d) => { d.place('a', [6, 3.4, 2], [0, 0, 1], [0, 1, 0]); d.place('b', [28, 3.4, 11], [-1, 0, 0], [0, 1, 0]); d.world.look([6.2, 3.7, 2.02], [5, 3.5, 1.4]); },
  single: (d) => { d.place('b', [6, 3.4, 2], [0, 0, 1], [0, 1, 0]); d.world.rifts.a.open = false; d.world.look([7, 3.6, 5], [6.2, 3.4, 2]); },
  walls: (d) => { d.place('a', [6, 3.4, 2], [0, 0, 1], [0, 1, 0]); d.place('b', [28, 3.4, 11], [-1, 0, 0], [0, 1, 0]); d.world.look([10, 3.6, 16], [14, 4, 11]); },
};
const act4 = {
  void: (d) => { d.place('a', [8, 3.4, 5], [0, 0, 1], [0, 1, 0]); d.place('b', [25, 6, 11], [-1, 0, 0], [0, 1, 0]); d.world.look([10, 3.6, 13], [8.5, 4.4, 5]); },
  void2: (d) => { d.world.look([10, 3.6, 13], [30, 8, 40]); },
};
async function open(act) {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on('console', (m) => { if (/404|kit|no model|toHalfFloat|lightmap|object does not belong/.test(m.text())) return; if (m.type() === 'error' || m.type() === 'warning') console.log(act, m.text().slice(0, 900)); }); p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto(`http://localhost:${port}/src/render/view/dev/view.html?act=${act}${real ? '&real=1' : ''}`); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 45000 }); return p;
}
async function run(act, set) {
  const names = Object.keys(set).filter((n) => !only.length || only.includes(n)); if (!names.length) return; const p = await open(act);
  for (const n of names) { const c = await p.evaluate(`(() => { (${set[n]})(dev); dev.settle(60); return dev.cost(); })()`); await p.screenshot({ path: `.shots/view/${n}${real ? '-real' : ''}.png` }); console.log(n, JSON.stringify(c)); }
}
async function crossing() {
  if (only.length && !only.includes('cross')) return; const p = await open(1);
  const out = await p.evaluate(() => {
    const d = window.dev; d.gun(false); const res = {}, s = Math.SQRT1_2;
    const sets = {
      wall: [[[6, 3.4, 2], [0, 0, 1], [0, 1, 0]], [[28, 3.4, 11], [-1, 0, 0], [0, 1, 0]], [0.15, 0.3], [-0.3, -0.1]],
      wallGrazing: [[[6, 3.4, 2], [0, 0, 1], [0, 1, 0]], [[28, 3.4, 11], [-1, 0, 0], [0, 1, 0]], [0.2, 0.3], [-1.6, 0.2]],
      floor: [[[7.5, 2, 11], [0, 1, 0], [0, 0, -1]], [[28, 5.4, 8], [-1, 0, 0], [0, 1, 0]], [0, 0.1], [0.1, 0.6]],
      panel: [[[22, 3.4, 10], [0, s, s], [0, s, -s]], [[8, 9, 6], [0, -1, 0], [1, 0, 0]], [0.1, 0.2], [0.2, 0.3]],
      corridor: [[[2, 3.4, 11], [1, 0, 0], [0, 1, 0]], [[14, 3.4, 11], [-1, 0, 0], [0, 1, 0]], [0, 0.2], [0.1, 0]],
    };
    for (const [k, [A, B, off, dir]] of Object.entries(sets)) {
      d.place('a', ...A); d.place('b', ...B); const a = d.world.rifts.a;
      const at = (z) => { const e = a.pos.clone().addScaledVector(a.right, off[0]).addScaledVector(a.up, off[1]).addScaledVector(a.normal, z), t = e.clone().addScaledVector(a.normal, -1).addScaledVector(a.right, dir[0]).addScaledVector(a.up, dir[1]); d.world.look(e.toArray(), t.toArray(), a.up.toArray()); };
      at(0.3); d.settle(60); const seq = []; let prev = null;
      for (const z of [0.1, 0.06, 0.05, 0.03, 0.02, 0.01, 0.005, 0.001, 0.0001, -0.0001, -0.001, -0.005, -0.02, -0.06, -0.1]) { at(z); const f = d.frame(0, false); if (prev) seq.push(`${z}: ${d.diff(prev, f).mean.toFixed(3)}/${d.diff(prev, f).max}`); prev = f; }
      at(0.0001); const x = d.frame(0, false); at(-0.0001); const y = d.frame(0, false); res[k] = { across: d.diff(x, y), seq: seq.join('  ') };
    }
    return res;
  });
  console.log(JSON.stringify(out, null, 1));
}
await Promise.all([run(1, cases), run(4, act4), crossing()]); await b.close();
