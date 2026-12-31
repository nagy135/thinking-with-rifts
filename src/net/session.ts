// The line to the relay: opens a room or joins one, comes back by itself when the line breaks or the page is loaded again, and hands words to the other player.
import type { Slot } from '../level/types';
import { PROTOCOL, RELAYED, type FromRelay, type IceServer, type ToMate, type ToRelay } from './protocol';

export type Why = 'unknown' | 'full' | 'version' | 'busy' | 'offline' | 'replaced';
/** invited = came by a link and has not said yes: no place is taken yet */
export type Phase = 'invited' | 'connecting' | 'waiting' | 'together' | 'lost' | 'failed';
interface Place { code: string; slot: Slot; key: string; /** who sits here, for the other player: a new one for everybody who takes the place anew, the same after a reload */ me?: string }

const KEEP = 'twr.room', local = ['localhost', '127.0.0.1'].includes(location.hostname);
/** a page on this machine may name its own relay; the real one never listens to a link */
const URL_ = local ? new URLSearchParams(location.search).get('relay') ?? 'ws://localhost:8790/ws' : 'wss://portal-api.infiniter.tech/ws';
/** the relay closed this line because the same place was opened in another tab */
const REPLACED = 4000;
const kept = (): Place | null => { try { const p = JSON.parse(sessionStorage.getItem(KEEP) ?? ''); return typeof p.code === 'string' && typeof p.key === 'string' && (p.slot === 0 || p.slot === 1) ? p : null; } catch { return null; } };

export class Session {
  phase: Phase = 'connecting'; place: Place | null = null; mate = false; /** the other one went for good */ left = false; ping = 0; why?: Why; ice: IceServer[] = [];
  private ws: WebSocket | null = null; private tries = 0; private timer = 0; private beat = 0; private heard = 0; private over = false; private n = 0; private sent = new Map<number, number>();
  /** change = something the lobby shows; hello = the other one's page is there (again) */
  constructor(private on: { change(): void; say(m: ToMate): void }) { globalThis.addEventListener?.('online', this.wake); }

  /** the place this tab had before it was loaded again */
  static kept = kept;
  open() { this.connect({ t: 'create', v: PROTOCOL }); }
  join(code: string) { this.phase = 'connecting'; const p = kept(); this.connect(p?.code === code ? { t: 'back', v: PROTOCOL, ...p } : { t: 'join', v: PROTOCOL, code }); }
  resume(p: Place) { this.place = p; this.connect({ t: 'back', v: PROTOCOL, ...p }); }

  private set(phase: Phase, why?: Why) { this.phase = phase; this.why = why; this.on.change(); }
  fail(why: Why) { this.over = true; this.shut(); if (why === 'unknown' || why === 'full') try { sessionStorage.removeItem(KEEP); } catch { /* private mode */ } this.set('failed', why); }
  private connect(first: ToRelay) {
    this.shut(); if (this.over) return; let ws: WebSocket; try { ws = this.ws = new WebSocket(URL_); } catch { this.fail('offline'); return; }
    const mine = () => this.ws === ws, stuck = setTimeout(() => { if (mine() && ws.readyState !== WebSocket.OPEN) this.broke(first); }, 7000);
    ws.onopen = () => { clearTimeout(stuck); if (!mine()) return; this.heard = performance.now(); ws.send(JSON.stringify(first)); this.beat = window.setInterval(() => this.pulse(), 2000); };
    ws.onmessage = (e) => { if (mine() && typeof e.data === 'string') { this.heard = performance.now(); this.word(e.data); } };
    ws.onclose = (e) => {
      clearTimeout(stuck); if (!mine()) return; if (e.code === REPLACED) { this.shut(); this.mate = false; if (!this.over) { this.over = true; this.set('failed', 'replaced'); } return; }
      this.broke(first);
    };
  }
  /** the line is gone, closed or only silent: try again, after a little longer each time */
  private broke(first?: ToRelay) {
    this.shut(); this.mate = false; if (this.over) return; const p = this.place; if (!p && (this.tries >= 3 || !first)) { this.fail('offline'); return; }
    const wait = Math.min(5000, 250 * 2 ** this.tries++) * (0.8 + Math.random() * 0.4); this.again = () => this.connect(p ? { t: 'back', v: PROTOCOL, ...p } : first!); this.timer = window.setTimeout(this.again, wait); if (p) this.set('lost');
  }
  /** the machine is back on a network or awake: no need to wait any longer */
  private again: (() => void) | null = null; private wake = () => { if (this.phase === 'lost') this.again?.(); else this.pulse(); };
  private shut() { clearTimeout(this.timer); clearInterval(this.beat); const w = this.ws; this.ws = null; if (w && w.readyState < 2) try { w.close(1000); } catch { /* closing already */ } }
  private word(s: string) {
    if (s[0] === RELAYED) { let m: ToMate; try { m = JSON.parse(s.slice(1)); } catch { return; } if (!m || typeof m !== 'object') return; if (m.k === 'echo') this.echo(m); else this.on.say(m); return; }
    let m: FromRelay; try { m = JSON.parse(s); } catch { return; }
    if (m.t === 'room') { this.tries = 0; this.ice = m.ice ?? []; const was = this.place ?? kept(); this.place = { code: m.code, slot: m.slot, key: m.key, me: was?.key === m.key && was.me || Math.random().toString(36).slice(2, 10) }; try { sessionStorage.setItem(KEEP, JSON.stringify(this.place)); } catch { /* private mode */ } this.set('waiting'); }
    else if (m.t === 'peer') { this.mate = m.on; this.left = !m.on && !!m.left; if (!m.on) this.ping = 0; else this.pulse(); this.set(m.on ? 'together' : 'waiting'); }
    else if (m.t === 'no') this.fail(m.why);
  }
  /** is the line alive, and how long does a word to the other player and back take */
  private pulse() {
    const t = performance.now(); if (this.ws?.readyState !== WebSocket.OPEN) return; if (t - this.heard > 7000) { this.broke(); return; }
    this.raw(JSON.stringify({ t: 'ping', n: ++this.n } satisfies ToRelay)); if (this.mate) { this.sent.set(this.n, t); if (this.sent.size > 8) this.sent.delete(this.sent.keys().next().value!); this.say({ k: 'echo', n: this.n }); }
  }
  private echo(m: { n: number; back?: boolean }) {
    if (!m.back) { this.say({ k: 'echo', n: m.n, back: true }); return; } const t = this.sent.get(m.n); if (t === undefined) return; this.sent.delete(m.n);
    const ms = performance.now() - t, was = this.ping; this.ping = was ? was + (ms - was) * 0.4 : ms; if (!was || Math.abs(this.ping - was) > 15) this.on.change();
  }
  private raw(s: string) { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(s); }
  say(m: ToMate) { if (this.mate) this.raw(RELAYED + JSON.stringify(m)); }
  leave() { this.over = true; globalThis.removeEventListener?.('online', this.wake); this.raw(JSON.stringify({ t: 'leave' } satisfies ToRelay)); try { sessionStorage.removeItem(KEEP); } catch { /* private mode */ } this.shut(); }
}
