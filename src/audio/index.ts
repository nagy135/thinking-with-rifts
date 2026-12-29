import type { AudioApi } from '../render/contracts';
import type { SimEvent, WorldView } from '../sim/state';
import type { Volumes } from './core';
import { Engine } from './engine';
import type { Flying } from './flight';
import { Library } from './library';
import { reading } from './voice';

/** AudioApi plus the ending piece (it replaces menu music until menuMusic or startLevel is called) and the score of the flights. */
export interface GameAudio extends AudioApi {
  endingMusic(on: boolean): void;
  /** every frame while the station is seen from outside; `t` below 0 = still dark */
  flight(f: Flying): void;
}

/** Create it early (menu start): sounds are synthesised in the background so they are ready at the first click. */
export function createAudio(): GameAudio {
  const lib = new Library();
  let ctx: AudioContext | null = null, eng: Engine | null = null, vol: Volumes = { master: 0.8, music: 0.7, sfx: 0.9, voice: 1 }, world: WorldView | null = null, piece: 'menu' | 'ending' | null = null;

  const awake = async (on: boolean) => {
    if (!ctx || !eng) return;
    if (on) { if (ctx.state !== 'running') await ctx.resume().catch(() => undefined); if (!document.hidden) eng.core.curtain(true); }
    else { eng.core.curtain(false); const c = ctx; setTimeout(() => { if (document.hidden) void c.suspend(); }, 90); }
  };
  const unlock = async () => {
    if (!ctx) {
      try { ctx = new AudioContext({ latencyHint: 'interactive' }); } catch { return; } // no audio device: stay silent
      eng = new Engine(ctx, lib); eng.volumes(vol);
      if (world) eng.startLevel(world); else if (piece) eng.piece(piece);
      setInterval(() => { if (ctx!.state === 'running') eng!.tick(); }, 50);
      document.addEventListener('visibilitychange', () => void awake(!document.hidden));
    }
    // some browsers never settle resume() without a gesture: do not hang the caller
    await Promise.race([awake(!document.hidden), new Promise((r) => setTimeout(r, 400))]);
  };
  // the first click or key anywhere wakes the sound, so the menu has music without the caller doing anything
  for (const t of ['pointerdown', 'keydown'] as const) window.addEventListener(t, () => void unlock(), { once: true, capture: true });
  const music = (p: 'menu' | 'ending', on: boolean) => {
    if (on) { if (piece === p) return; piece = p; if (!world) eng?.piece(p); } else if (piece === p) { piece = null; if (!world) eng?.piece(null); }
  };
  return {
    unlock,
    setVolumes(v) { vol = { ...v }; eng?.volumes(vol); },
    startLevel(w) { world = w; piece = null; eng?.startLevel(w); },
    stopLevel() { world = null; eng?.stopLevel(); if (piece) eng?.piece(piece); },
    update(dt) { if (ctx?.state === 'running') eng!.update(dt); },
    onEvents(ev: SimEvent[]) { if (ctx?.state === 'running') eng!.events(ev); },
    say(line, onStart) {
      if (eng) return eng.voice.say(line, onStart);
      return reading(line).then((s) => { onStart?.(s); return new Promise((r) => setTimeout(r, s * 1000)); });
    },
    stopVoice() { eng?.voice.stop(); },
    ui(s) { eng?.ui(s); },
    menuMusic(on) { music('menu', on); },
    endingMusic(on) { music('ending', on); },
    flight(f) { if (ctx?.state === 'running') eng!.flight(f); },
  };
}
