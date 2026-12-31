// The whole of src/net without a browser: two pages (here two small stand-ins for src/game.ts) meet in a real relay and play. npx tsx scripts/test-together.ts
import { spawn } from 'node:child_process';
import type { CoopDef, Slot } from '../src/level/types';
import type { CoopState } from '../src/render/contracts';
const PORT = 9700 + Math.floor(Math.random() * 200); let bad = 0; const t00 = Date.now(), wait = (ms: number) => new Promise((f) => setTimeout(f, ms));
const check = (name: string, ok: boolean, got: unknown = '') => { console.log(`${((Date.now() - t00) / 1000).toFixed(1).padStart(5)} s ${ok ? 'ok  ' : 'FAIL'} ${name} ${got === '' ? '' : JSON.stringify(got)}`); if (!ok) bad++; };
const relay = () => spawn(process.execPath, ['--import', 'tsx', 'server/relay.ts'], { env: { ...process.env, PORT: String(PORT), NODE_ENV: '' }, stdio: 'ignore' }); let r = relay(); process.on('exit', () => r.kill());
const up = async () => { for (let i = 0; i < 100; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/health`)).ok) return; } catch { /* not yet */ } await wait(50); } throw new Error('no relay'); };

// just enough of a browser. sessionStorage belongs to the page whose turn it is
class Store { m = new Map<string, string>(); getItem(k: string) { return this.m.get(k) ?? null; } setItem(k: string, v: string) { this.m.set(k, v); } removeItem(k: string) { this.m.delete(k); } }
const G = globalThis as any, set = (k: string, v: unknown) => Object.defineProperty(G, k, { value: v, configurable: true, writable: true }); let whose = new Store(); set('window', G); set('location', { hostname: 'localhost', origin: 'http://localhost', pathname: '/', search: `?relay=ws://127.0.0.1:${PORT}/ws` }); set('localStorage', new Store()); Object.defineProperty(G, 'sessionStorage', { get: () => whose, configurable: true }); set('Worker', class { constructor() { throw new Error('none here'); } }); 
{ const W = WebSocket; set('WebSocket', class extends W { private store = whose; dispatchEvent(e: Event) { const was = whose; whose = this.store; try { return super.dispatchEvent(e); } finally { whose = was; } } }); }
G.CloseEvent ??= class extends Event { code = 1006; };
const { Together } = await import('../src/net/together'), { World, noInput } = await import('../src/sim/world'), { Bot } = await import('../src/sim/bot'), { TICK } = await import('../src/sim/state'), { loadCoop } = await import('../src/level/load-node'); await World.init(); const COOP: CoopDef[] = await loadCoop();

class Page {
  t!: InstanceType<typeof Together>; w: InstanceType<typeof World> | null = null; bot: { b: InstanceType<typeof Bot>; it: Generator<any, any, any> } | null = null; s: CoopState | null = null; mode = 'menu'; loads = 0; store = new Store(); private timer: NodeJS.Timeout; private last = performance.now(); private acc = 0; speed = 1; slow = 30; err = '';
  constructor() { this.timer = setInterval(() => this.in(() => this.frame()), 16); }
  in<T>(f: () => T): T { const was = whose; whose = this.store; try { return f(); } finally { whose = was; } }
  open(code?: string, back = false) { this.in(() => { this.t = new Together(COOP, { load: (def, slot) => this.load(def, slot), lobby: () => { this.mode = 'menu'; this.w?.dispose(); this.w = null; }, show: (s) => { this.s = s; } }, code, back); }); }
  private load(def: CoopDef, slot: Slot) { const n = ++this.loads, t = this.t; this.mode = 'loading'; this.w?.dispose(); this.w = null; this.bot = null; setTimeout(() => this.in(() => { if (n !== this.loads || t !== this.t) return; const w = new World(def, slot); if (!t.loaded(w)) { w.dispose(); return; } this.w = w; this.mode = 'play'; this.acc = 0; }), this.slow); }
  /** closes the tab and opens it again: the socket goes, sessionStorage stays */
  reload() { const kept = new Map(this.store.m); this.in(() => this.t.leave()); this.store.m = kept; this.loads++; this.w?.dispose(); this.w = null; this.mode = 'menu'; this.open(undefined, true); }
  leave() { this.in(() => this.t.leave()); this.loads++; this.mode = 'menu'; this.w?.dispose(); this.w = null; }
  private frame() {
    const now = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000); this.last = now; const w = this.w; if (!w || this.mode !== 'play') { if (w && this.mode === 'results') this.t.send(); return; } this.acc = this.t.running ? Math.min(0.1 * this.speed, this.acc + dt * this.speed) : 0;
    while (this.acc >= TICK) { this.acc -= TICK; let i = noInput(); if (this.bot && !w.complete) { const { b, it } = this.bot; b.input.dyaw = b.input.dpitch = 0; if (!this.err) try { it.next(); } catch (e) { this.err = (e as Error).message; console.log(`      slot ${w.slot}: ${this.err}; partner at ${w.mate!.pos.toArray().map((x) => +x.toFixed(1))}`); } i = b.input; } w.step(i); if (w.tickNo % 4 === 0) this.t.send(); }
    this.t.send(); w.events.length = 0; if (w.complete) { this.t.finished(w.def.id); this.mode = 'results'; }
  }
  play() { const w = this.w!, b = new Bot(w); this.bot = { b, it: w.def.coop!.solutions[w.slot](b) as any }; }
  stop() { clearInterval(this.timer); }
}
const until = async (f: () => unknown, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (f()) return true; await wait(10); } return false; }, off = (x: Page, y: Page) => +x.w!.player.pos.distanceTo(y.w!.mate!.pos).toFixed(2);
await up(); const a = new Page(), b = new Page(), run = () => [a, b].every((p) => p.mode === 'play' && p.t.running && p.w!.mate!.here), id = COOP[0].id, id2 = (COOP[1] ?? COOP[0]).id;

a.open(); check('a room', await until(() => a.s?.phase === 'waiting') && /\?join=[A-Z0-9]{6}$/.test(a.s!.link)); const code = a.s!.code;
b.open(code); check('the link joins it', await until(() => a.s?.phase === 'together' && b.s?.phase === 'together') && b.t.slot === 1); const c = new Page(); c.open(code); check('a third player is told so', await until(() => c.s?.phase === 'failed') && c.s!.why === 'full', c.s?.why); c.leave(); c.stop(); const n = new Page(); n.open('ZZZZZZ'); check('a wrong code is told so', await until(() => n.s?.phase === 'failed') && n.s!.why === 'unknown', n.s?.why); n.leave(); n.stop();
b.slow = 600; a.t.play(id); check('host waits for a slow guest', await until(() => a.s?.holding === 'loading' && a.mode === 'play') && a.w!.time === 0); check('host starts for both', await until(run)); await wait(400); check('both clocks run', a.w!.time > 0.2 && Math.abs(a.w!.time - b.w!.time) < 0.2, [a.w!.time, b.w!.time].map((x) => +x.toFixed(2))); b.slow = 30;
a.w!.player.vel.set(2, 0, 0); await wait(500); check('each sees the other', off(a, b) < 0.1 && off(b, a) < 0.1, [off(a, b), off(b, a)]); check('ping', a.s!.ping >= 0 && a.t.state().ping < 60, a.t.state().ping);
{ const e = (a.t as any).e, t = a.w!.time, w = a.w!; const h = b.w!.home; b.in(() => { b.w!.home = { pos: [h.pos[0] + 1, h.pos[1], h.pos[2]], yaw: h.yaw }; }); await wait(200); b.reload(); check('guest reloads: back in the same run', await until(() => run() && a.w === w && b.w!.time < 2) && (a.t as any).e === e && a.w!.time >= t); await wait(500); check('… at the last checkpoint, seen by the host', Math.abs(b.w!.home.pos[0] - h.pos[0] - 1) < 0.01 && off(b, a) < 0.15 && off(a, b) < 0.15, [off(b, a), off(a, b)]); check('… and the host kept its clock', a.w!.time > b.w!.time); }
{ const w = a.w, e = (b.t as any).e; a.reload(); check('host reloads: the chamber starts anew for both', await until(() => run() && a.w !== w) && (a.t as any).e === (b.t as any).e && (a.t as any).e > e, [e, (a.t as any).e]); await wait(300); }
{ const e = (a.t as any).e; r.kill('SIGKILL'); check('relay gone', await until(() => a.s?.phase === 'lost' && b.s?.phase === 'lost')); const t = a.w!.time; await wait(300); check('nobody goes on alone', a.w!.time - t < 0.05); r = relay(); check('relay back: the room is the same', await until(run, 12000) && a.s!.code === code && (a.t as any).e === e && a.w!.time >= t); }
{ (b.t as any).line.ws.close(); check('one line breaks', await until(() => a.s?.holding === 'away' || b.s?.phase === 'lost')); check('… and heals', await until(run)); }
b.t.play(id2); check('guest chooses a chamber', await until(() => run() && a.w!.def.id === id2 && b.w!.def.id === id2)); a.t.again(); b.t.again(); check('both restart at once: one run', await until(() => run() && a.w!.time < 1) && (a.t as any).e === (b.t as any).e); await wait(200);
b.t.toLobby(true); check('guest asks for the lobby: both there', await until(() => a.mode === 'menu' && b.mode === 'menu' && !a.t.inChamber && !b.t.inChamber) && (a.t as any).e === (b.t as any).e); a.t.play(id); await until(run); (b.t as any).line.ws.close(); a.t.toLobby(true); check('host leaves for the lobby while the guest is cut off', await until(() => a.mode === 'menu' && b.mode === 'menu' && b.s?.phase === 'together')); 
a.t.play(id); await until(run); b.leave(); check('guest leaves: host waits', await until(() => a.s?.holding === 'away')); b.store.m.clear(); b.open(code); check('the link lets them in again, into the running chamber', await until(run));
a.t.play(id); await wait(50); await until(() => run() && a.w!.time < 1); a.speed = b.speed = 4; a.play(); b.play(); check(`${id} played to the end over the relay, at four times the speed`, await until(() => a.err || b.err || a.mode === 'results' && b.mode === 'results', 45000) && !a.err && !b.err, [a.mode, b.mode, +a.w!.time.toFixed(1)]); check('both count the same rifts', a.w!.stats.rifts > 0 && a.w!.stats.rifts === b.w!.stats.rifts, [a.w!.stats.rifts, b.w!.stats.rifts]); check('remembered', JSON.parse(localStorage.getItem('twr.together') ?? '[]').includes(id));
a.speed = b.speed = 1; a.t.next(); b.t.next(); check('both press Next: the second one, once', await until(() => run() && a.w!.def.id === id2) && a.loads - b.loads <= a.loads && (a.t as any).e === (b.t as any).e);
a.leave(); b.leave(); a.stop(); b.stop(); console.log(bad ? `${bad} failed` : 'all well'); process.exit(bad ? 1 : 0);
