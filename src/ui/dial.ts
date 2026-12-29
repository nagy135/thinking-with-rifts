// Results instrument: a protractor with a plumb line. It hangs straight when the run met par, and leans when it did not.
import { animate, h, reduced, svg } from './dom';

export function dial(deg: number): HTMLElement {
  const R = 100, pt = (a: number, r: number) => { const q = a * Math.PI / 180; return `${(120 + r * Math.sin(q)).toFixed(2)} ${(8 + r * Math.cos(q)).toFixed(2)}`; };
  let ticks = '', nums = '';
  for (let a = -60; a <= 60; a += 2) ticks += `M${pt(a, R)}L${pt(a, a % 10 ? R - 4 : R - 9)}`;
  for (let a = -60; a <= 60; a += 20) { const [x, y] = pt(a, R + 11).split(' '); nums += `<text x="${x}" y="${+y + 3}">${Math.abs(a)}</text>`; }
  const s = svg(`<svg viewBox="0 0 240 130" aria-hidden="true"><path class="d-arc" d="M${pt(-62, R)}A${R} ${R} 0 0 0 ${pt(62, R)}"/><path class="d-tick" d="${ticks}"/>${nums}
    <path class="d-true" d="M120 8V${R - 4}"/><g class="d-bob"><path class="d-line" d="M120 8V72"/><path d="M117.500 68h5v4h3.500v10L120 97l-6-15V72h3.500z"/></g><circle cx="120" cy="8" r="3"/></svg>`);
  const bob = s.querySelector('.d-bob')!, set = (a: number) => bob.setAttribute('transform', `rotate(${-a} 120 8)`);
  const el = h('div', { class: 'dial' }, s, h('p', null, deg ? `${deg}° out of plumb` : 'Plumb'));
  if (reduced()) set(deg);
  else { set(-50); animate(el, t => { if (t < 9) set(deg + (-50 - deg) * Math.exp(-0.75 * t) * Math.cos(4.4 * t)); }); }
  return el;
}
