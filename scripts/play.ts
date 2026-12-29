// Lets an agent play like a person: screenshots in, controls out.
//   npx tsx scripts/play.ts serve l07 7001 &        opens the chamber (keeps running; `quit` ends it)
//   npx tsx scripts/play.ts 7001 "aim 640 300; a; walk 1.5; shot"
// Commands (separated by ;):
//   aim X Y        turn so that pixel X,Y of the last screenshot (1280x720) is in the centre
//   turn D         turn left by D degrees (negative = right)      pitch D   look up by D degrees (relative)     level   look straight ahead
//   walk S | back S | left S | right S      hold the key for S seconds (run speed 5.5 m/s)     air: works too
//   jump [S]       jump, holding forward for S seconds (default 0)
//   a | b          fire rift A / B at the crosshair        clear   close both rifts        use   E key
//   wait S         let time pass          hint   press H (repeat for more)          restart
//   shot           take a screenshot (one is always taken at the end)     film S N   run S seconds and take N screenshots on the way
import { createServer as http } from 'node:http';
import { mkdirSync } from 'node:fs';
const [cmd, x1, x2] = process.argv.slice(2);
if (cmd !== 'serve') { const r = await fetch(`http://127.0.0.1:${cmd}/`, { method: 'POST', body: process.argv.slice(3).join(' ') }); console.log(await r.text()); process.exit(0); }
const { chromium } = await import('playwright'), { createServer } = await import('vite');
const level = x1, port = Number(x2), out = `.shots/play/${level}-${port}`; mkdirSync(out, { recursive: true });
const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript('globalThis.__name = (f) => f');
await page.goto(`${server.resolvedUrls!.local[0]}?level=${level}&nolock&style=${process.env.STYLE ?? 'acts'}`); await page.waitForFunction(() => (window as any).__twr?.dbg?.()?.mode === 'play', undefined, { timeout: 90000 });
const setup = () => page.evaluate(() => {
  const g = (window as any).__twr; if (g.run) return; g.frozen = true; const adv = g.advance.bind(g); let real = false; g.advance = (dt: number) => { if (real) adv(dt); }; const idle = { forward: 0, right: 0, jump: false, use: false, fireA: false, fireB: false, closeRifts: false, dyaw: 0, dpitch: 0 }; const log: string[] = []; g.playLog = log;
  const sub = g.ui.subtitle.bind(g.ui); g.ui.subtitle = (l: any, s: number) => { log.push(`${l.speaker}: ${l.text}`); sub(l, s); }; const ev = g.ui.onEvents.bind(g.ui); g.ui.onEvents = (e: any[]) => { for (const q of e) if (['shoot', 'death', 'complete', 'toast', 'grab', 'drop', 'dissolve', 'checkpoint', 'gravity', 'launch', 'riftPass', 'riftClose'].includes(q.t) || (q.t === 'signal' && !['cube', 'pad'].includes(q.type))) log.push(q.t === 'signal' ? `[${q.type} ${q.on ? 'on' : 'off'}]` : q.t === 'shoot' ? `[rift ${q.rift} ${q.ok ? 'opened' : 'fizzled: that surface or spot takes no rift'}]` : q.t === 'toast' ? `[toast] ${q.text}` : q.t === 'riftPass' ? `[${q.who === 'player' ? 'you' : 'an object'} passed rift ${q.from}]` : `[${q.t}]`); ev(e); };
  g.run = (sec: number, inp: any) => { const w0 = g.world; let left = sec; g.driver = () => ({ ...idle, ...(typeof inp === 'function' ? inp() : inp) }); real = true; const r = g.view.render; g.view.render = () => {}; while (left > 1e-6 && g.world === w0 && g.dbg().mode === 'play') { g.advance(1 / 60); left -= 1 / 60; } g.view.render = r; g.advance(1 / 60); real = false; };
  g.look = (dy: number, dp: number) => { const n = 12; let i = 0; g.run(n / 60, () => { const f = i++ < n * 2 ? 1 / (n * 2) : 0; return { dyaw: dy * f, dpitch: dp * f }; }); };
});
await setup();
let n = 0; const shoot = async () => { const f = `${out}/${String(++n).padStart(3, '0')}.png`; await page.evaluate(() => { const g = (window as any).__twr; g.run(1 / 60, {}); }); await page.waitForTimeout(60); await page.screenshot({ path: f }); return f; };
const run = (s: number, i: object) => page.evaluate(([s, i]) => (window as any).__twr.run(s, i), [s, i] as const);
async function exec(line: string): Promise<string> {
  const shots: string[] = []; await page.evaluate(() => { (window as any).__twr.playLog.length = 0; });
  for (const c of line.split(';').map((s) => s.trim()).filter(Boolean)) {
    const [k, p, q] = c.split(/\s+/), v = Number(p ?? 0), key = async (code: string) => { await page.keyboard.press(code); };
    if (k === 'aim') await page.evaluate(([x, y]) => { const g = (window as any).__twr, w = g.world, cam = g.view.camera, V = w.player.pos.constructor; const d = new V((x / 1280) * 2 - 1, 1 - (y / 720) * 2, 0.5).unproject(cam).sub(cam.position).normalize(); const pl = w.player, l = d.clone().applyQuaternion((w as any).gq.clone().invert()); let dy = Math.atan2(-l.x, -l.z) - pl.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); g.look(dy, Math.asin(Math.max(-1, Math.min(1, l.y))) - pl.pitch); }, [v, Number(q)] as const);
    else if (k === 'turn') await page.evaluate((d) => (window as any).__twr.look(d * Math.PI / 180, 0), v);
    else if (k === 'pitch') await page.evaluate((d) => (window as any).__twr.look(0, d * Math.PI / 180), v);
    else if (k === 'level') await page.evaluate(() => { const g = (window as any).__twr; g.look(0, -g.world.player.pitch); });
    else if (k === 'walk') await run(p === undefined ? 0.5 : v, { forward: 1 }); else if (k === 'back') await run(p === undefined ? 0.5 : v, { forward: -1 }); else if (k === 'left') await run(p === undefined ? 0.5 : v, { right: -1 }); else if (k === 'right') await run(p === undefined ? 0.5 : v, { right: 1 });
    else if (k === 'jump') { await run(0.05, { jump: true, forward: v ? 1 : 0 }); if (v) await run(v, { forward: 1 }); else await run(0.4, {}); }
    else if (k === 'a' || k === 'b') { await run(0.05, k === 'a' ? { fireA: true } : { fireB: true }); await run(0.25, {}); }
    else if (k === 'clear') { await run(0.02, { closeRifts: true }); await run(0.05, {}); } else if (k === 'use') { await run(0.05, { use: true }); await run(0.15, {}); }
    else if (k === 'wait') await run(v || 1, {}); else if (k === 'hint') await key('KeyH');
    else if (k === 'restart') { await page.evaluate(() => { void (window as any).__twr.play((window as any).__twr.index); }); await page.waitForTimeout(300); await page.waitForFunction(() => (window as any).__twr.dbg().mode === 'play', undefined, { timeout: 60000 }); await setup(); }
    else if (k === 'shot') shots.push(await shoot()); else if (k === 'film') { const m = Number(q) || 4; for (let i = 0; i < m; i++) { await run(v / m, {}); shots.push(await shoot()); } }
    else if (k === 'quit') { setTimeout(async () => { await browser.close(); await server.close(); process.exit(0); }, 100); return 'bye'; } else return `unknown command ${k}`;
  }
  shots.push(await shoot());
  const s = await page.evaluate(() => { const g = (window as any).__twr, w = g.world, p = w.player, r = (x: number) => +x.toFixed(1); return { mode: g.dbg().mode, chamberTime: r(w.time), feet: p.pos.clone().addScaledVector(p.down, 0.875).toArray().map(r), yawDeg: Math.round(p.yaw * 57.3), pitchDeg: Math.round(p.pitch * 57.3), down: p.down.toArray(), onGround: p.onGround, holding: !!p.holding, canUseSomething: !!p.useTarget, crosshairTakesRift: p.aimOk, riftA: w.rifts.a.open, riftB: w.rifts.b.open, hintsShown: g.ui.hintsUsed, complete: w.complete, log: [...g.playLog] }; });
  return `screenshots: ${shots.map((f) => process.cwd() + '/' + f).join('\n             ')}\n${JSON.stringify(s)}`;
}
http((req, res) => { let b = ''; req.on('data', (d) => b += d); req.on('end', async () => { try { res.end(await exec(b)); } catch (e) { res.end('error: ' + (e as Error).message.slice(0, 500)); } }); }).listen(port, '127.0.0.1', () => console.log(`ready on ${port}`));
setTimeout(() => process.exit(0), 45 * 60_000).unref();
