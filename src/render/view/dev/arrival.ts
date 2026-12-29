// Pictures of the opening flight without the game: dev/arrival.mjs drives it.
import { GameView } from '../index';
import { Arrival } from '../arrival';
const view = new GameView(document.getElementById('c') as HTMLCanvasElement), a = new Arrival(view, new URLSearchParams(location.search).has('still'), (new URLSearchParams(location.search).get('way') ?? 'arrival') as never); view.scaler.enabled = false; view.setQuality('high');
const t0 = performance.now(); await a.prepare(); const ms = performance.now() - t0, gl = view.renderer.getContext() as WebGL2RenderingContext;
(window as any).arrival = { a, view, show: (t: number, side = 0) => { a.show(t, side); return { calls: view.renderer.info.render.calls, tris: view.renderer.info.render.triangles }; },
  /** fastest turn in degrees per second, and closing speed as a share of the distance, every half second */
  rates: () => { const c = (a as any).cam, r: string[] = [], d = 0.05; for (let t = 0; t < a.length - d; t += 0.5) { a.show(t); const q = c.quaternion.clone(), p = c.position.clone(); a.show(t + d); r.push(`${t}: ${(c.quaternion.angleTo(q) * 57.3 / d).toFixed(0)}/${(c.position.distanceTo(p) / d).toFixed(0)}m`); } return r.join('  '); },
  memory: async () => { const m = { ...view.renderer.info.memory }; a.dispose(); await new Promise((r) => setTimeout(r, 50)); return [m, { ...view.renderer.info.memory }]; },
  /** milliseconds per picture, waited for */
  time: (t: number, n = 30) => { const px = new Uint8Array(4), s = performance.now(); for (let i = 0; i < n; i++) { a.show(t + i * 0.001); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - s) / n; }, ms };
document.title = 'ready';
