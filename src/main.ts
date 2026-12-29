import { Game } from './game';
const ui = document.getElementById('ui')!;
try { void new Game(document.getElementById('game') as HTMLCanvasElement, ui).start(); } catch (e) {
  console.error(e); const p = document.createElement('p'); p.setAttribute('role', 'alert'); p.style.cssText = 'position:fixed;inset:0;margin:0;padding:2rem;display:grid;place-items:center;text-align:center;color:#edf0ec;font:18px sans-serif';
  p.textContent = 'This game needs WebGL 2. Turn on hardware acceleration in the browser, then reload this page.'; ui.replaceChildren(p);
}
