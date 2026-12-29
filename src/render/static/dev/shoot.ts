// npx tsx src/render/static/dev/shoot.ts <level> <out prefix> [q] '<json [[name,pos,look,opts?],..]>'  (dev server on PORT, default 5181)
import { chromium } from 'playwright';
const [level, out, q, json] = process.argv.slice(2), port = process.env.PORT ?? '5181';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] });
try {
  const p = await b.newPage({ viewport: { width: Number(process.env.W ?? 1280), height: Number(process.env.H ?? 720) } });
  p.on('console', (m) => { if (!/vite|DevTools/.test(m.text())) console.log(m.type(), m.text().slice(0, 1500)); }); p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto(`http://localhost:${port}/src/render/static/dev/index.html?level=${level}&q=${q}${process.env.X ?? ''}`);
  await p.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 });
  console.log(await p.evaluate(() => JSON.stringify((window as any).info)));
  for (const [name, pos, look, o = {}] of JSON.parse(json)) {
    const r = await p.evaluate(([pos, look, o]: any) => { const w = window as any; if (o.a) w.setRift('a', ...o.a); if (o.b) w.setRift('b', ...o.b); const ms = o.bench ? w.bench(pos, look) : 0; const calls = w.shot(pos, look, o.t ?? 3, o.ball, o.mover); return { calls, ms, png: w.renderer.domElement.toDataURL('image/png') }; }, [pos, look, o]);
    (await import('node:fs')).writeFileSync(`.shots/light/${out}-${name}.png`, Buffer.from(r.png.split(',')[1], 'base64')); console.log(name, 'calls', r.calls, r.ms ? `${r.ms.toFixed(2)} ms` : '');
  }
} finally { await b.close(); }
