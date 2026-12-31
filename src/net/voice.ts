// The two players talk: sound goes straight from one browser to the other (WebRTC). The relay only carries the words that set the call up, and says which servers help when no direct way exists.
// Slot 0 calls, slot 1 answers. A call is never changed, only made anew: after a reload, a dead line or another partner. Microphones come and go without a new call.
import type { Slot } from '../level/types';
import type { VoiceState } from '../render/contracts';
import type { IceServer, ToMate } from './protocol';

type Word = Extract<ToMate, { k: 'voice' | 'call' }>;
/** what this tab has switched off, for this room only: a new room starts with everything on */
const KEEP = 'twr.voice'; interface Kept { code: string; mic: boolean; ears: boolean }
/** louder than this is speech and not a room, 0..1; and how long a pause between two words may be, ms */
const SPEECH = 0.01, PAUSE = 450;

export class Voice {
  static readonly able = typeof RTCPeerConnection === 'function';
  /** this page's name in the call: after a reload it is another one */
  private id = Math.random().toString(36).slice(2, 10); private theirs = '';
  private code = ''; private slot: Slot = 0; private here = false; private shut = false;
  private mic = true; private ears = true; private asking = false; private trouble: 'blocked' | 'missing' | null = null; private track: MediaStreamTrack | null = null;
  private pc: RTCPeerConnection | null = null; private sender: RTCRtpSender | null = null; /** number of the call; the partner answers to it */ private n = 0; private jobs: Promise<unknown> = Promise.resolve(); private early: RTCIceCandidateInit[] = [];
  /** a call was made since the line to the relay stands, so none of its words got lost */ private fresh = false; private tries = 0; private redial = 0;
  private mate: { mic: boolean; ears: boolean } | null = null; private talks = false; private heardAt = 0; private meter = 0; private mute = false; private loud = 1; private el: HTMLAudioElement | null = null;

  constructor(private say: (m: Word) => void, private change: () => void, private servers: () => IceServer[]) {}

  state(): VoiceState | undefined {
    if (!Voice.able) return undefined; const up = this.pc?.connectionState === 'connected';
    return { mic: this.track ? this.mic ? 'on' : 'off' : this.asking ? 'asking' : this.trouble ?? 'asking', ears: this.ears, line: up ? 'on' : this.tries > 1 ? 'failed' : 'connecting', mate: this.mate && { ...this.mate }, talks: up && this.talks, silent: up && this.mute };
  }

  // ---- this player's side
  /** a place in the room is taken: from now on everything is on, unless it was switched off in this room before the page was loaded again */
  open(code: string): void {
    if (!Voice.able || this.shut || this.code) return; this.code = code;
    try { const k = JSON.parse(sessionStorage.getItem(KEEP) ?? '') as Kept; if (k.code === code) { this.mic = k.mic !== false; this.ears = k.ears !== false; } } catch { /* nothing kept */ }
    navigator.mediaDevices?.addEventListener?.('devicechange', this.plugged); void this.ask();
  }
  private plugged = () => { if (this.trouble === 'missing') void this.ask(); };
  /** the browser asks the player, unless they have answered before. Whoever says no still hears the other one */
  private async ask(): Promise<void> {
    if (this.asking || this.track || this.shut) return; this.asking = true; this.change();
    try {
      const media = navigator.mediaDevices; if (!media?.getUserMedia) throw new Error('no microphone here');
      const t = (await media.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })).getAudioTracks()[0]; if (this.shut) { t.stop(); return; }
      t.enabled = this.mic; t.onended = () => { if (this.track !== t) return; this.track = null; this.trouble = 'missing'; void this.sender?.replaceTrack(null).catch(() => {}); this.tell(); void this.ask(); }; // unplugged: perhaps there is another one
      this.track = t; this.trouble = null; await this.sender?.replaceTrack(t).catch(() => {});
    } catch (e) { this.trouble = ['NotAllowedError', 'SecurityError'].includes((e as Error).name) ? 'blocked' : 'missing'; } finally { this.asking = false; }
    if (this.shut) return; this.play(); this.tell(); this.change();
  }
  toggle(what: 'mic' | 'ears'): void {
    if (!Voice.able || this.shut) return;
    if (what === 'ears') { this.ears = !this.ears; this.play(); } else if (this.track) { this.mic = !this.mic; this.track.enabled = this.mic; } else { this.mic = true; void this.ask(); }
    try { sessionStorage.setItem(KEEP, JSON.stringify({ code: this.code, mic: this.mic, ears: this.ears } satisfies Kept)); } catch { /* private mode */ } this.tell(); this.change();
  }
  /** 0..1 */
  volume(v: number): void { this.loud = Math.min(1, Math.max(0, v)); if (this.el) this.el.volume = this.loud; }

  // ---- the partner
  /** something about the line to the relay changed. `left`: the partner went for good. Without the relay a call goes on */
  line(here: boolean, left: boolean, slot: Slot): void {
    if (!Voice.able || this.shut) return; this.slot = slot; const came = here && !this.here; this.here = here;
    if (left) { this.hang(); this.mate = null; this.theirs = ''; this.tries = 0; } if (came) { this.fresh = false; this.tell({ hi: true }); }
  }
  private tell(more: { hi?: boolean; reply?: boolean; lost?: number } = {}): void { if (this.here) this.say({ k: 'voice', id: this.id, mic: !!this.track && this.mic, ears: this.ears, ...more }); }
  heard(m: Word): void {
    if (!Voice.able || this.shut || typeof m.id !== 'string') return;
    if (m.k === 'call') { this.setUp(m); return; }
    const other = m.id !== this.theirs, up = this.pc?.connectionState === 'connected'; if (other) { this.hang(); this.tries = 0; } this.theirs = m.id; this.mate = { mic: !!m.mic, ears: !!m.ears };
    if (m.hi && !m.reply) this.tell({ hi: true, reply: true });
    if (this.slot === 0) { if (other || m.hi && !up && !(m.reply && this.fresh)) this.call(); else if (m.lost === this.n) this.again(); }
    this.change();
  }

  // ---- the call
  private dial(n: number): RTCPeerConnection {
    this.hang(); this.n = n; const pc = this.pc = new RTCPeerConnection({ iceServers: this.servers() }), mine = () => this.pc === pc; this.jobs = Promise.resolve(); this.early = [];
    pc.onicecandidate = (e) => { if (mine() && e.candidate) this.say({ k: 'call', id: this.id, to: this.theirs, n, ice: e.candidate.toJSON() }); };
    pc.ontrack = (e) => { if (!mine()) return; this.el ??= new Audio(); this.el.srcObject = new MediaStream([e.track]); this.play(); };
    pc.onconnectionstatechange = () => { if (!mine()) return; if (pc.connectionState === 'connected') { this.tries = 0; this.listen(pc); } else if (pc.connectionState === 'failed') this.lost(n); this.change(); };
    return pc;
  }
  private call(): void {
    this.fresh = true; const n = this.n + 1, pc = this.dial(n);
    this.job(pc, async () => { this.sender = pc.addTransceiver('audio', { direction: 'sendrecv' }).sender; await this.sender.replaceTrack(this.track); await pc.setLocalDescription(); this.describe(pc, n); });
  }
  private describe(pc: RTCPeerConnection, n: number): void { const d = pc.localDescription; if (d && this.pc === pc) this.say({ k: 'call', id: this.id, to: this.theirs, n, sdp: { type: d.type, sdp: d.sdp } }); }
  private setUp(m: Extract<Word, { k: 'call' }>): void {
    if (m.to !== this.id || !Number.isFinite(m.n)) return;
    if (this.slot === 1 && m.sdp?.type === 'offer') { this.theirs = m.id; this.dial(m.n); } else if (m.id !== this.theirs || m.n !== this.n) return;
    const pc = this.pc, { sdp, ice, n } = m; if (!pc) return;
    if (sdp) this.job(pc, async () => {
      await pc.setRemoteDescription(sdp as RTCSessionDescriptionInit); for (const c of this.early.splice(0)) await pc.addIceCandidate(c).catch(() => {});
      if (sdp.type !== 'offer') return; const t = pc.getTransceivers()[0]; t.direction = 'sendrecv'; this.sender = t.sender; await t.sender.replaceTrack(this.track); await pc.setLocalDescription(); this.describe(pc, n);
    }); else if (ice) this.job(pc, async () => { if (pc.remoteDescription) await pc.addIceCandidate(ice).catch(() => {}); else this.early.push(ice); });
  }
  /** one after the other, and only while this is still the call */
  private job(pc: RTCPeerConnection, f: () => Promise<void>): void { const n = this.n; this.jobs = this.jobs.then(() => this.pc === pc ? f() : undefined).catch(() => { if (this.pc === pc) this.lost(n); }); }
  private lost(n: number): void { if (this.slot === 0) this.again(); else { this.tries++; this.tell({ lost: n }); this.change(); } }
  /** a little later each time; without the relay there is nothing to say it with, and its return brings a new call anyway */
  private again(): void { if (this.redial || !this.here) return; this.redial = window.setTimeout(() => { this.redial = 0; if (this.here && !this.shut) this.call(); }, Math.min(15000, 500 * 2 ** this.tries++)); this.change(); }
  private hang(): void { clearTimeout(this.redial); clearInterval(this.meter); this.redial = this.meter = 0; const pc = this.pc; this.pc = this.sender = null; this.talks = this.mute = false; if (this.el) this.el.srcObject = null; pc?.close(); }

  // ---- hearing
  private play(): void {
    const el = this.el; if (!el?.srcObject) return; el.volume = this.loud; el.muted = !this.ears;
    el.play().then(() => this.silent(false), (e: Error) => { if (e.name === 'NotAllowedError') this.silent(true); });
  }
  /** a page that was loaded again may make no sound before the first click or key */
  private silent(on: boolean): void { for (const t of ['pointerdown', 'keydown'] as const) { removeEventListener(t, this.woken, true); if (on && !this.shut) addEventListener(t, this.woken, true); } if (this.mute !== on) { this.mute = on; if (!this.shut) this.change(); } }
  private woken = () => this.play();
  /** is the partner speaking */
  private listen(pc: RTCPeerConnection): void {
    clearInterval(this.meter); let energy = 0, length = 0, busy = false; this.meter = window.setInterval(async () => {
      if (busy) return; busy = true; let e = energy, l = length; // both only grow, so no sound is missed between two looks
      try { (await pc.getReceivers()[0]?.getStats())?.forEach((r) => { if (r.type === 'inbound-rtp') { e = r.totalAudioEnergy ?? 0; l = r.totalSamplesDuration ?? 0; } }); } catch { /* the call is over */ } busy = false; if (this.pc !== pc) return;
      const t = performance.now(); if (l > length && Math.sqrt(Math.max(0, e - energy) / (l - length)) > SPEECH * Math.max(this.loud, 0.05) /* Chrome measures behind the volume */) this.heardAt = t; energy = e; length = l; const talks = t - this.heardAt < PAUSE; if (talks !== this.talks) { this.talks = talks; this.change(); }
    }, 150);
  }

  /** the player leaves the room: the microphone is given back */
  close(): void {
    if (this.shut) return; this.shut = true; this.hang(); this.mate = null; if (Voice.able) this.silent(false); if (this.track) { this.track.onended = null; this.track.stop(); this.track = null; }
    if (this.code) navigator.mediaDevices?.removeEventListener?.('devicechange', this.plugged);
  }
}
