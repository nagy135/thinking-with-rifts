// The real thing: a chamber for two played by both bots, seen by one of them. Driven by mate.real.ts
import { Vector3 } from 'three';
import { COOP } from '../../../level/coop';
import { styled } from '../../../level/style';
import { Pair } from '../../../sim/pair';
import { World } from '../../../sim/world';
import { GameView } from '../index';
const q = new URLSearchParams(location.search), view = new GameView(document.getElementById('c') as HTMLCanvasElement); view.scaler.enabled = false; view.setQuality('high');
const def = styled(COOP.find((d) => d.id === (q.get('level') ?? 'm01'))!, 'station') as (typeof COOP)[0], me = Number(q.get('me') ?? 0) as 0 | 1; await World.init();
const pair = new Pair(def, { lag: 45, jitter: 15 }), w = pair.worlds[me], its = def.coop.solutions.map((f, i) => f(pair.bots[i])), done = [false, false], seen: Record<string, number> = {}; let far = 0, spots = 0;
/** `sec` of play; one picture in every `draw` ticks. */
const play = (sec: number, draw = 6, until?: string) => {
  for (let i = 0; i < sec * 60; i++) {
    for (const s of [0, 1]) { const b = pair.bots[s]; b.input.dyaw = b.input.dpitch = 0; if (!done[s]) done[s] = !!its[s].next().done; }
    pair.step(); w.alpha = 1; const ev = w.events.slice(), hit = until && ev.some((e) => e.t === 'mate' && e.e.t === until); for (const e of ev) { const k = e.t === 'mate' ? `mate.${e.e.t}` : e.t; seen[k] = (seen[k] ?? 0) + 1; }
    view.onEvents(ev); for (const x of pair.worlds) x.events.length = 0; if (i % draw === 0 || hit) { view.render(draw / 60); if (view.mateSpot) spots++; } if (hit) return true;
  } return false;
};
(window as unknown as { dev: unknown }).dev = { view, w, pair, play, seen, V: Vector3, state: () => ({ t: w.time, here: w.mate?.here, spots, spot: view.mateSpot, seen, complete: w.complete, me: w.player.pos.toArray().map((x) => +x.toFixed(1)), mate: w.mate?.pos.toArray().map((x) => +x.toFixed(1)), far }), programs: () => view.renderer.info.programs!.map((x) => (x as unknown as { cacheKey: string }).cacheKey) };
await view.load(w); view.setFov(75); document.title = 'ready';
