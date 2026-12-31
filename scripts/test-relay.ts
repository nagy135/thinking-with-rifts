// Starts the relay as its own process on a free port and holds it to its contract. Usage: npx tsx scripts/test-relay.ts [dist-relay/server.mjs]
import { spawn, type ChildProcess } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import type { Slot } from '../src/level/types';
import { PROTOCOL as v, type FromRelay } from '../src/net/protocol';
import type { Health } from '../server/relay';

const entry = process.argv[2] ?? 'server/relay.ts', ORIGIN = 'https://game.example';
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const same = (what: string, got: unknown, want: unknown) => { const a = JSON.stringify(got), b = JSON.stringify(want); if (a !== b) throw new Error(`${what}: got ${a?.slice(0, 200)}, want ${b?.slice(0, 200)}`); };
async function until(what: string, ok: () => boolean, ms = 3000) { const end = performance.now() + ms; while (!ok()) { if (performance.now() > end) throw new Error(`waited too long for ${what}`); await sleep(5); } }

const children = new Set<ChildProcess>(); let log = '';
/** what the log must never hold */
const secrets = new Set<string>();
class Relay {
  port = 0; exit: number | null | undefined; private child!: ChildProcess;
  constructor(private env: Record<string, string> = {}) {}
  async start() {
    const env = { ...process.env, NODE_ENV: 'production', HOST: '127.0.0.1', ALLOWED_ORIGINS: `https://other.example, ${ORIGIN}`, ...this.env, PORT: `${this.port}` };
    this.exit = undefined; this.port = 0; let out = '';
    this.child = spawn(process.execPath, entry.endsWith('.ts') ? ['--import', 'tsx', entry] : [entry], { env, stdio: ['ignore', 'pipe', 'pipe'] }); children.add(this.child);
    const hear = (d: Buffer) => { out += d; log += d; this.port ||= Number(/listens on [\d.]+:(\d+)/.exec(out)?.[1] ?? 0); };
    this.child.stdout!.on('data', hear); this.child.stderr!.on('data', hear);
    this.child.on('exit', (code) => { this.exit = code; children.delete(this.child); });
    await until('the relay to start', () => { if (this.exit !== undefined) throw new Error(`the relay ended at once: ${out}`); return this.port > 0; }, 20_000);
    return this;
  }
  async stop() { this.child.kill('SIGTERM'); await until('the relay to stop', () => this.exit !== undefined); return this.exit; }
  async health() { return await (await fetch(`http://127.0.0.1:${this.port}/health`)).json() as Health; }
}
type Room = Extract<FromRelay, { t: 'room' }>;
let callers = 0;
class Page {
  got: string[] = []; code = 0; status = 0; opened = false; ws: WebSocket; private read = 0;
  /** every page has its own address unless told otherwise */
  constructor(relay: Relay, readonly ip = `198.51.100.${++callers}`, o: { origin?: string; path?: string } = {}) {
    secrets.add(ip);
    this.ws = new WebSocket(`ws://127.0.0.1:${relay.port}${o.path ?? '/ws'}`, { headers: { 'X-Real-IP': ip }, ...(o.origin === '' ? {} : { origin: o.origin ?? ORIGIN }) });
    this.ws.on('open', () => { this.opened = true; }); this.ws.on('message', (d, binary) => this.got.push(binary ? '<binary>' : d.toString()));
    this.ws.on('unexpected-response', (_, res) => { this.status = res.statusCode ?? 0; res.resume(); this.ws.terminate(); });
    this.ws.on('error', () => {}); this.ws.on('close', (c) => { this.code = c; });
  }
  async open() { await until('a socket', () => this.opened); return this; }
  say(m: unknown) { this.ws.send(typeof m === 'string' ? m : JSON.stringify(m)); }
  async next() { await until('a frame', () => this.got.length > this.read); return this.got[this.read++]; }
  async hear<T extends FromRelay = FromRelay>() { return JSON.parse(await this.next()) as T; }
  async ask(m: unknown) { this.say(m); return this.hear(); }
  /** asks for a place and expects it, with the word about the other one right behind */
  async enter(m: unknown, slot: Slot, mate: boolean) {
    const r = await this.ask(m) as Room; same('place', [r.t, r.slot], ['room', slot]);
    if (!/^[2-9A-HJKMNP-Z]{6}$/.test(r.code) || !(r.key.length >= 24)) throw new Error('bad code or key');
    secrets.add(r.code); secrets.add(r.key); same('presence after room', await this.hear(), { t: 'peer', on: mate }); return r;
  }
  async quiet() { const n = (await this.ask({ t: 'ping', n: 7 })); same('nothing before the pong', n, { t: 'pong', n: 7 }); }
  async closed(code: number) { await until(`close code ${code}`, () => this.code > 0, 4000); same('close code', this.code, code); }
}
const page = (r: Relay, ip?: string) => new Page(r, ip).open();
const pair = async (r: Relay) => {
  const a = await page(r), ra = await a.enter({ t: 'create', v }, 0, false);
  const b = await page(r), rb = await b.enter({ t: 'join', v, code: ra.code }, 1, true);
  same('the host hears of the guest', await a.hear(), { t: 'peer', on: true }); return { a, b, ra, rb };
};
const backTo = (r: Room, key = r.key) => ({ t: 'back', v, code: r.code, slot: r.slot, key });

const main = await new Relay().start(), small = await new Relay({ PING_MS: '150', ROOM_IDLE_MS: '400', LOBBY_MS: '700', MAX_ROOMS: '2', MAX_SOCKETS_PER_IP: '3', MAX_BACKLOG: '65536' }).start();
const TESTS: Record<string, () => Promise<void>> = {
  async 'voice: names the servers, with a pass that coturn accepts and that ends'() {
    const { ra } = await pair(main); same('none set up, none named', ra.ice, undefined);
    const dir = mkdtempSync(join(tmpdir(), 'relay-')), file = join(dir, 'secret'), secret = 'only-for-this-test'; writeFileSync(file, `${secret}\n`); secrets.add(secret);
    const urls = ['stun:turn.example:3478', 'turn:turn.example:3478?transport=udp', 'turn:turn.example:3478?transport=tcp'], r = await new Relay({ TURN_URLS: urls.join(), TURN_SECRET_FILE: file }).start();
    const { ra: a, rb: b } = await pair(r), [stun, turn] = a.ice ?? []; same('stun needs no pass', stun, { urls: [urls[0]] }); same('turn', turn.urls, urls.slice(1)); secrets.add(turn.credential!);
    const hours = (Number(turn.username!.split(':')[0]) - Date.now() / 1000) / 3600; if (!(hours > 1 && hours < 24)) throw new Error(`good for ${hours} hours`);
    same('pass', turn.credential, createHmac('sha1', secret).update(turn.username!).digest('base64')); if (b.ice?.[1].username === turn.username) throw new Error('both players share a name'); await r.stop();
    const blind = await new Relay({ TURN_URLS: urls.join(), TURN_SECRET_FILE: join(dir, 'nothing') }).start(); same('no secret: the game goes on, with stun alone', (await pair(blind)).ra.ice, [{ urls: [urls[0]] }]); await blind.stop(); rmSync(dir, { recursive: true });
  },
  async 'create, join, frames both ways, word for word and in order'() {
    const { a, b, ra, rb } = await pair(main); if (ra.key === rb.key) throw new Error('both places share a key');
    const words = (who: string) => Array.from({ length: 200 }, (_, i) => `~${who} ${i} {"not json, żółć 🌀 \\u0000"${i % 50 ? '' : 'x'.repeat(20_000)}`);
    const wa = words('mint'), wb = words('coral'); secrets.add('żółć'); wa.forEach((w, i) => { a.say(w); b.say(wb[i]); });
    await until('all frames', () => a.got.length >= 203 && b.got.length >= 202);
    same('to the guest', b.got.slice(2), wa); same('to the host', a.got.slice(3), wb);
  },
  async 'a code in small letters is the same code'() {
    const a = await page(main), r = await a.enter({ t: 'create', v }, 0, false), b = await page(main);
    same('code', (await b.enter({ t: 'join', v, code: ` ${r.code.toLowerCase()}` }, 1, true)).code, r.code);
  },
  async 'full room, unknown code, wrong version, wrong key'() {
    const { a, b, ra, rb } = await pair(main), c = await page(main), no = (why: string) => ({ t: 'no', why });
    same('full', await c.ask({ t: 'join', v, code: ra.code }), no('full')); same('unknown', await c.ask({ t: 'join', v, code: 'ZZZZZZ' }), no('unknown'));
    for (const t of ['create', 'join', 'back']) same('version', await c.ask({ ...backTo(ra), t, v: v + 1 }), no('version'));
    same('wrong key', await c.ask(backTo(ra, 'x'.repeat(32))), no('full')); same('key of the other place', await c.ask(backTo(ra, rb.key)), no('full'));
    const h = await page(main), rh = await h.enter({ t: 'create', v }, 0, false);
    same('a place nobody had yet', await c.ask({ ...backTo(rh), slot: 1 }), no('full'));
    await a.quiet(); await b.quiet();
  },
  async 'peer notices, back after a drop'() {
    const { a, b, ra, rb } = await pair(main);
    b.ws.terminate(); same('left', await a.hear(), { t: 'peer', on: false }); a.say('~into the void');
    const b2 = await page(main); same('same place', await b2.enter(backTo(rb), 1, true), rb); same('returned', await a.hear(), { t: 'peer', on: true });
    a.say('~hello again'); same('line works', await b2.next(), '~hello again');
    // The old socket still looks alive: the new one takes its place, the mate notices nothing.
    const a2 = await page(main); await a2.enter(backTo(ra), 0, true); await a.closed(4000); await b2.quiet();
    a2.say('~from the new line'); same('line works', await b2.next(), '~from the new line');
  },
  async 'back after the relay was restarted, both places'() {
    const { a, b, ra, rb } = await pair(main); same('exit code', await main.stop(), 0); await a.closed(1012); await b.closed(1012);
    await main.start(); same('rooms are gone', (await main.health()).rooms, 0);
    const b2 = await page(main); same('guest first', await b2.enter(backTo(rb), 1, false), rb);
    const a2 = await page(main); same('then the host', await a2.enter(backTo(ra), 0, true), ra); same('notice', await b2.hear(), { t: 'peer', on: true });
    b2.say('~still here'); same('line works', await a2.next(), '~still here');
    same('keys count again', await (await page(main)).ask(backTo(ra, 'y'.repeat(32))), { t: 'no', why: 'full' });
  },
  async 'only our own page may connect, only at /ws'() {
    for (const [o, status] of [[{ origin: 'https://evil.example' }, 403], [{ origin: '' }, 403], [{ origin: 'http://localhost:5173' }, 403], [{ path: '/other' }, 404]] as const) {
      const p = new Page(main, undefined, o); await until('a refusal', () => p.status > 0); same('status', p.status, status);
    }
    const dev = await new Relay({ NODE_ENV: '', ALLOWED_ORIGINS: '' }).start();
    for (const origin of ['http://localhost:5173', 'http://127.0.0.1:4173', '']) await new Page(dev, undefined, { origin }).open();
    const p = new Page(dev); await until('a refusal', () => p.status > 0); same('status', p.status, 403); await dev.stop();
  },
  async 'frames too big, broken or binary end the line'() {
    const { a, b } = await pair(main); a.say('~' + 'x'.repeat(33 * 1024)); await a.closed(1009); same('notice', await b.hear(), { t: 'peer', on: false });
    b.say('{"t":"create"'); await b.closed(1008); const c = await page(main); c.ws.send(Buffer.from([1, 2, 3])); await c.closed(1003);
  },
  async 'a flood ends the line'() {
    const { a, b } = await pair(main); for (let i = 0; i < 3000; i++) a.say('~x'); await a.closed(1008);
    await until('the notice', () => b.got.includes('{"t":"peer","on":false}')); if (b.got.length > 1200) throw new Error(`${b.got.length} frames came through`);
    const c = await pair(main); for (let i = 0; i < 80; i++) c.a.say('~' + 'x'.repeat(30_000)); await c.a.closed(1008);
  },
  async 'a place that was left for good, and one that is kept for a while'() {
    const { a, b, ra } = await pair(main), join = { t: 'join' as const, v, code: ra.code }; a.say({ t: 'leave' }); same('the guest hears it', await b.hear(), { t: 'peer', on: false, left: true });
    const c = await page(main); await c.enter(join, 0, true); same('and of the next one', await b.hear(), { t: 'peer', on: true }); same('the old key opens nothing', await (await page(main)).ask(backTo(ra)), { t: 'no', why: 'full' });
    const kept = await new Relay({ KEPT_MS: '400' }).start(), two = await pair(kept), again = { t: 'join' as const, v, code: two.ra.code }; two.a.ws.terminate(); same('gone, not left', await two.b.hear(), { t: 'peer', on: false });
    same('the place is kept', await (await page(kept)).ask(again), { t: 'no', why: 'full' }); await sleep(450); await (await page(kept)).enter(again, 0, true); await kept.stop();
  },
  async 'codes cannot be guessed'() {
    const { ra } = await pair(main), c = await page(main), d = await page(main, c.ip);
    for (let i = 0; i < 10; i++) same('wrong', await (i % 2 ? c : d).ask({ t: 'join', v, code: 'ZZZZZZ' }), { t: 'no', why: 'unknown' });
    same('even a right code', await c.ask({ t: 'join', v, code: ra.code }), { t: 'no', why: 'busy' }); same('nor by back', await d.ask(backTo(ra)), { t: 'no', why: 'busy' });
    const e = await page(main); same('others are free', await e.ask({ t: 'join', v, code: ra.code }), { t: 'no', why: 'full' });
    for (let i = 0; i < 20; i++) { e.say({ t: 'create', v }); same('opens', (await e.hear()).t, 'room'); await e.hear(); } same('too many rooms from one address', await e.ask({ t: 'create', v }), { t: 'no', why: 'busy' });
  },
  async 'health, and 404 for the rest'() {
    const before = await main.health(); same('shape', before, { ok: true, rooms: before.rooms, players: before.players, protocol: v });
    await pair(main); const h = await main.health(); same('one more room, two more players', [h.rooms - before.rooms, h.players - before.players], [1, 2]);
    for (const path of ['', 'ws', 'health/x']) same('status', (await fetch(`http://127.0.0.1:${main.port}/${path}`)).status, 404);
  },
  async 'limits: rooms, sockets of one address, silence, no room, expiry'() {
    const { a, b } = await pair(small), c = await page(small); await c.enter({ t: 'create', v }, 0, false);
    same('no third room', await (await page(small)).ask({ t: 'create', v }), { t: 'no', why: 'busy' });
    const ps = [await page(small, a.ip), await page(small, a.ip)], over = new Page(small, a.ip); await until('a refusal', () => over.status > 0); same('status', over.status, 429);
    // b stops reading, so it answers no ping: gone after two misses. The others answer and stay.
    b.ws.pause(); same('silent mate', await a.hear(), { t: 'peer', on: false }); await c.quiet();
    await ps[0].closed(1008); a.ws.terminate(); c.ws.terminate(); await until('the socket to go', () => c.code > 0); same('rooms outlive their players', (await small.health()).rooms > 0, true);
    await sleep(700); same('and expire', (await small.health()).rooms, 0);
  },
  async 'a mate who does not read is cut off'() {
    const slow = await new Relay({ MAX_BACKLOG: '65536' }).start(), { a, b, ra } = await pair(slow); b.ws.pause();
    // The system's own buffers fill first, on Linux with megabytes. A new line for the sender brings a new allowance under the flood limit.
    let from = a, cut = false;
    for (let round = 0; round < 24 && !cut; round++) {
      if (round) { from = await page(slow); const r = await from.ask(backTo(ra)); same('place', r.t, 'room'); cut = !(await from.hear<Extract<FromRelay, { t: 'peer' }>>()).on; }
      for (let i = 0; i < 30; i++) from.say('~' + 'x'.repeat(31_000));
      from.say({ t: 'ping', n: round }); for (let m = await from.hear(); m.t !== 'pong'; m = await from.hear()) { same('notice', m, { t: 'peer', on: false }); cut = true; }
    }
    if (!cut) throw new Error('never cut'); await slow.stop();
  },
};
let bad = 0; const t0 = performance.now(), only = process.env.ONLY;
for (const [name, run] of Object.entries(TESTS)) {
  if (only && !name.includes(only)) continue;
  const t = performance.now(); try { await run(); console.log(`ok   ${name} (${(performance.now() - t).toFixed(0)} ms)`); } catch (e) { bad++; console.log(`FAIL ${name}: ${(e as Error).message}`); }
}
await Promise.all([main.stop(), small.stop()]);
const leaked = [...secrets].filter((s) => log.includes(s)); if (leaked.length) { bad++; console.log(`FAIL the log holds ${leaked.length} codes, keys, addresses or words`); } else console.log(`ok   the log holds only counts and reasons (${log.trim().split('\n').length} lines)`);
if (process.env.LOG) console.log(log);
for (const c of children) c.kill('SIGKILL');
console.log(`${bad ? `${bad} failed` : 'relay holds'} (${((performance.now() - t0) / 1000).toFixed(1)} s)`); process.exit(bad ? 1 : 0);
