// The relay: hands frames between the two players of a room. It knows the control frames of src/net/protocol.ts and nothing of the game.
// Rooms live in memory only. After a restart the players bring them back themselves (`back`). The log holds counts and reasons, never codes, keys, addresses or content.
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer, type IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';
import type { Slot } from '../src/level/types';
import { PROTOCOL, RELAYED, type FromRelay, type IceServer, type ToRelay } from '../src/net/protocol';

export interface Health { ok: true; rooms: number; players: number; protocol: number }

const num = (name: string, standard: number) => {
  const v = Number(process.env[name] || standard);
  if (!Number.isInteger(v) || v < 0) throw new Error(`${name} must be a whole number`);
  return v;
};
const HOST = process.env.HOST || '127.0.0.1', PORT = num('PORT', 8790);
const PRODUCTION = process.env.NODE_ENV === 'production';
const ORIGINS = (process.env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const PING_MS = num('PING_MS', 20_000), ROOM_IDLE_MS = num('ROOM_IDLE_MS', 15 * 60_000), LOBBY_MS = num('LOBBY_MS', 120_000), KEPT_MS = num('KEPT_MS', 60_000);
const MAX_ROOMS = num('MAX_ROOMS', 2000), MAX_SOCKETS = num('MAX_SOCKETS', 2000), MAX_SOCKETS_PER_IP = num('MAX_SOCKETS_PER_IP', 16);
const MAX_BACKLOG = num('MAX_BACKLOG', 1 << 20), MAX_FRAME = 32 * 1024, MAX_CONTROL = 512;
/** sustained per second, and what may come at once: a line that stalled for some seconds delivers everything in one go */
const FRAMES = { rate: 150, burst: 600 }, BYTES = { rate: 256 * 1024, burst: 1 << 20 };
/** servers that help two browsers to hear each other (coturn). It knows the same secret and lets in whoever shows a name with a time in the future and the fitting digest */
const ICE_URLS = (process.env.TURN_URLS ?? '').split(',').map((s) => s.trim()).filter(Boolean), ICE_SECONDS = 12 * 3600;
const ICE_SECRET = (() => { const f = process.env.TURN_SECRET_FILE; if (!f) return ''; try { return readFileSync(f, 'utf8').trim(); } catch { console.error('TURN_SECRET_FILE cannot be read: voices only where a direct way exists'); return ''; } })();
function ice(): IceServer[] | undefined {
  const stun = ICE_URLS.filter((u) => u.startsWith('stun:')), turn = ICE_SECRET ? ICE_URLS.filter((u) => /^turns?:/.test(u)) : [], username = `${Math.floor(Date.now() / 1000) + ICE_SECONDS}:${randomBytes(6).toString('hex')}`;
  const all: IceServer[] = [...(stun.length ? [{ urls: stun }] : []), ...(turn.length ? [{ urls: turn, username, credential: createHmac('sha1', ICE_SECRET).update(username).digest('base64') }] : [])]; return all.length ? all : undefined;
}
const FAILS_PER_MINUTE = 10, OPENS_PER_MINUTE = 20;
/** no 0 O 1 I L */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', CODE = new RegExp(`^[${ALPHABET}]{6}$`), KEY = /^[\w-]{16,64}$/;
/** close code for a socket whose place was taken over by a newer one: do not reconnect, or two tabs fight for ever */
const REPLACED = 4000, POLICY = 1008, RESTART = 1012;

interface Place { /** digest of the secret; null = nobody was here yet */ key: Buffer | null; /** after a restart: the first `back` sets the key */ claim: boolean; line: Line | null; /** without a player since */ since: number }
interface Room { code: string; places: [Place, Place]; emptySince: number }
interface Line { ws: WebSocket; ip: string; room: Room | null; slot: Slot; frames: number; bytes: number; filled: number; missed: number; /** without a room since */ idle: number; gone: boolean }

const rooms = new Map<string, Room>(), lines = new Set<Line>(), perIp = new Map<string, number>(), counts = new Map<string, number>();
const now = () => performance.now(), count = (what: string) => counts.set(what, (counts.get(what) ?? 0) + 1);
const digest = (key: string) => createHash('sha256').update(key).digest();
const mateOf = (line: Line) => line.room?.places[line.slot ? 0 : 1].line ?? null;
const health = (): Health => { let players = 0; for (const l of lines) if (l.room) players++; return { ok: true, rooms: rooms.size, players, protocol: PROTOCOL }; };

/** so and so many a minute from one address */
class PerMinute {
  private seen = new Map<string, { n: number; since: number }>();
  constructor(private max: number) {}
  full(ip: string) { const s = this.seen.get(ip); return !!s && now() - s.since < 60_000 && s.n >= this.max; }
  hit(ip: string) { const s = this.seen.get(ip); if (s && now() - s.since < 60_000) s.n++; else this.seen.set(ip, { n: 1, since: now() }); }
  sweep() { for (const [ip, s] of this.seen) if (now() - s.since >= 60_000) this.seen.delete(ip); }
}
const fails = new PerMinute(FAILS_PER_MINUTE), opens = new PerMinute(OPENS_PER_MINUTE);

// ---- rooms ----
function tell(line: Line, m: FromRelay) { if (!line.gone && line.ws.readyState === line.ws.OPEN) line.ws.send(JSON.stringify(m)); }
function refuse(line: Line, why: Extract<FromRelay, { t: 'no' }>['why']) { count(`no:${why}`); tell(line, { t: 'no', why }); }

function leave(line: Line) {
  const room = line.room, mate = mateOf(line); if (!room) return;
  room.places[line.slot].line = null; room.places[line.slot].since = now(); line.room = null; line.idle = now();
  if (mate) tell(mate, { t: 'peer', on: false }); else room.emptySince = now();
}
/** for good: nobody can come back to this place, the link gives it to the next one */
function quit(line: Line) {
  const room = line.room, mate = mateOf(line), place = room?.places[line.slot]; if (!room || !place) return;
  place.key = null; place.claim = false; place.line = null; place.since = now(); line.room = null; line.idle = now(); count('left');
  if (mate) tell(mate, { t: 'peer', on: false, left: true }); else room.emptySince = now();
}
/** ends a line from our side. With a close code it gets two seconds to say goodbye, without one it is cut */
function drop(line: Line, code: number, why: string) {
  if (line.gone) return;
  count(`drop:${why}`); leave(line); line.gone = true;
  if (!code) return line.ws.terminate();
  line.ws.close(code, why); setTimeout(() => line.ws.terminate(), 2000).unref();
}
function enter(line: Line, room: Room, slot: Slot, key: string) {
  const place = room.places[slot], stale = place.line;
  if (stale !== line) {
    leave(line);
    // The mate saw nobody leave, so it hears nothing: the place just has a new line.
    if (stale) { stale.room = null; drop(stale, REPLACED, 'replaced'); }
  }
  place.key = digest(key); place.claim = false; place.line = line; line.room = room; line.slot = slot;
  const mate = mateOf(line);
  tell(line, { t: 'room', code: room.code, slot, key, ice: ice() }); tell(line, { t: 'peer', on: !!mate });
  if (mate && !stale) tell(mate, { t: 'peer', on: true });
}
/** null = too many rooms, here or from this address */
function open(line: Line, code: string, claim: boolean): Room | null {
  if (rooms.size >= MAX_ROOMS || opens.full(line.ip)) return null;
  opens.hit(line.ip);
  const place = (): Place => ({ key: null, claim, line: null, since: now() }), room: Room = { code, places: [place(), place()], emptySince: now() };
  rooms.set(code, room); count('opened'); return room;
}
function freshCode() { for (;;) { let c = ''; while (c.length < 6) c += ALPHABET[randomInt(ALPHABET.length)]; if (!rooms.has(c)) return c; } }
const freshKey = () => randomBytes(24).toString('base64url');

function create(line: Line) {
  const room = open(line, freshCode(), false);
  if (room) enter(line, room, 0, freshKey()); else refuse(line, 'busy');
}
function join(line: Line, given: unknown) {
  // Checked before the look-up: past the limit even a right guess teaches nothing.
  if (fails.full(line.ip)) return refuse(line, 'busy');
  const room = typeof given === 'string' ? rooms.get(given.trim().toUpperCase()) : undefined;
  if (!room) { fails.hit(line.ip); return refuse(line, 'unknown'); }
  // A place whose player is away may be taken by the link again: somebody who lost their key is not locked out. The first place is kept for a while, its player holds the chamber together.
  const [first, second] = room.places, left = !first.line && !first.key && !first.claim, slot = left ? 0 : !second.line ? 1 : !first.line && now() - first.since >= KEPT_MS ? 0 : null;
  if (slot === null) return refuse(line, 'full');
  enter(line, room, slot, freshKey()); count('joined');
}
function back(line: Line, given: unknown, slot: unknown, key: unknown) {
  if (fails.full(line.ip)) return refuse(line, 'busy');
  const code = typeof given === 'string' ? given.trim().toUpperCase() : '';
  if (!CODE.test(code) || (slot !== 0 && slot !== 1) || typeof key !== 'string' || !KEY.test(key)) { fails.hit(line.ip); return refuse(line, 'unknown'); }
  const room = rooms.get(code) ?? open(line, code, true); if (!room) return refuse(line, 'busy');
  const place = room.places[slot];
  // A wrong key means that the place is somebody else's.
  if (!place.claim && !(place.key && timingSafeEqual(place.key, digest(key)))) { fails.hit(line.ip); return refuse(line, 'full'); }
  enter(line, room, slot, key); count('back');
}

// ---- frames ----
function afford(line: Line, size: number) {
  const t = now(), dt = (t - line.filled) / 1000; line.filled = t;
  line.frames = Math.min(FRAMES.burst, line.frames + dt * FRAMES.rate) - 1; line.bytes = Math.min(BYTES.burst, line.bytes + dt * BYTES.rate) - size;
  return line.frames >= 0 && line.bytes >= 0;
}
function control(line: Line, data: Buffer) {
  let m: ToRelay | null = null;
  if (data.length <= MAX_CONTROL) try { m = JSON.parse(data.toString()) as ToRelay | null; } catch { /* bad frame */ }
  switch (m?.t) {
    case 'ping': if (typeof m.n === 'number') tell(line, { t: 'pong', n: m.n }); return;
    case 'leave': return quit(line);
    case 'create': case 'join': case 'back':
      if (m.v !== PROTOCOL) return refuse(line, 'version');
      return m.t === 'create' ? create(line) : m.t === 'join' ? join(line, m.code) : back(line, m.code, m.slot, m.key);
    default: drop(line, POLICY, 'bad frame');
  }
}
const TO_MATE = RELAYED.charCodeAt(0);
function receive(line: Line, data: Buffer, binary: boolean) {
  if (line.gone) return;
  line.missed = 0;
  if (!afford(line, data.length)) return drop(line, POLICY, 'too fast');
  if (binary) return drop(line, 1003, 'text only');
  if (data[0] !== TO_MATE) return control(line, data);
  const mate = mateOf(line); if (!mate) return;
  mate.ws.send(data, { binary: false });
  // It does not read any more: a close frame would only join the queue.
  if (mate.ws.bufferedAmount > MAX_BACKLOG) drop(mate, 0, 'too slow');
}

// ---- sockets ----
const loopback = (ip: string) => ip === '::1' || ip.startsWith('127.');
/** nginx on this machine says who is calling; nobody else is believed */
function address(req: IncomingMessage) {
  const ip = (req.socket.remoteAddress ?? '').replace(/^::ffff:/, ''), real = req.headers['x-real-ip'];
  return loopback(ip) && typeof real === 'string' && real ? real : ip;
}
function welcomed(origin: string | undefined) {
  if (ORIGINS.length) return !!origin && ORIGINS.includes(origin);
  // On a developer's machine: any local page, and scripts, which send no Origin at all.
  return !PRODUCTION && (!origin || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));
}
function deny(socket: Duplex, status: string) { count(`deny:${status.slice(0, 3)}`); socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`); }

const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_FRAME, perMessageDeflate: false, clientTracking: false });
const server = createServer({ noDelay: true, maxHeaderSize: 8192, headersTimeout: 10_000, requestTimeout: 10_000 }, (req, res) => {
  if (req.method === 'GET' && req.url?.split('?')[0] === '/health') {
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(health()));
  } else res.writeHead(404).end();
});
let stopping = false;
server.on('upgrade', (req, socket, head) => {
  socket.on('error', () => socket.destroy());
  const ip = address(req), here = perIp.get(ip) ?? 0;
  if (req.url?.split('?')[0] !== '/ws') return deny(socket, '404 Not Found');
  if (!welcomed(req.headers.origin)) return deny(socket, '403 Forbidden');
  if (stopping || lines.size >= MAX_SOCKETS) return deny(socket, '503 Service Unavailable');
  if (here >= MAX_SOCKETS_PER_IP) return deny(socket, '429 Too Many Requests');
  wss.handleUpgrade(req, socket, head, (ws) => {
    const line: Line = { ws, ip, room: null, slot: 0, frames: FRAMES.burst, bytes: BYTES.burst, filled: now(), missed: 0, idle: now(), gone: false };
    lines.add(line); perIp.set(ip, (perIp.get(ip) ?? 0) + 1);
    ws.on('message', (data, binary) => receive(line, data as Buffer, binary));
    ws.on('pong', () => { line.missed = 0; });
    // ws has sent the fitting close code already (1009 for a frame that is too big)
    ws.on('error', (e) => drop(line, 1002, (e as { code?: string }).code === 'WS_ERR_UNSUPPORTED_MESSAGE_LENGTH' ? 'too big' : 'broken'));
    ws.on('close', () => {
      leave(line); line.gone = true; lines.delete(line);
      const left = (perIp.get(ip) ?? 1) - 1; if (left > 0) perIp.set(ip, left); else perIp.delete(ip);
    });
  });
});

// ---- housekeeping ----
setInterval(() => {
  for (const l of lines) if (l.missed >= 2) drop(l, 0, 'silent'); else { l.missed++; l.ws.ping(); }
}, PING_MS);
setInterval(() => {
  const t = now(); fails.sweep(); opens.sweep();
  for (const [code, r] of rooms) if (!r.places[0].line && !r.places[1].line && t - r.emptySince >= ROOM_IDLE_MS) { rooms.delete(code); count('expired'); }
  for (const l of lines) if (!l.room && t - l.idle >= LOBBY_MS) drop(l, POLICY, 'no room');
}, Math.min(15_000, Math.max(50, Math.min(ROOM_IDLE_MS, LOBBY_MS) / 4)));
function report() {
  if (!counts.size) return;
  const { rooms: r, players } = health(); console.log(`rooms=${r} players=${players} ${[...counts].map(([k, n]) => `${k.replaceAll(' ', '-')}=${n}`).join(' ')}`); counts.clear();
}
setInterval(report, 60_000);

function stop() {
  if (stopping) return;
  stopping = true; report(); console.log('relay stops');
  // 1012 = service restart: the pages come back with their keys.
  for (const l of lines) l.ws.close(RESTART, 'restart');
  server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 1500);
}
process.on('SIGTERM', stop); process.on('SIGINT', stop);

if (PRODUCTION && !ORIGINS.length) { console.error('ALLOWED_ORIGINS is missing'); process.exit(1); }
server.on('error', (e) => { console.error(`relay: ${(e as { code?: string }).code ?? 'server error'}`); process.exit(1); });
server.listen(PORT, HOST, () => { const a = server.address(); console.log(`relay listens on ${HOST}:${typeof a === 'object' && a ? a.port : PORT}, protocol ${PROTOCOL}`); });
