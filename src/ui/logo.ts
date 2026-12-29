// The logotype. THINKING, WITH and RIFTS share one vertical axis: the letter I. That I is a plumb bob on a brass
// line. It is lowered into rift A under THINKING and comes out of rift B above RIFTS, so both words share one letter.
import { animate, reduced, svg } from './dom';

const P: Record<string, [number, string]> = {
  T: [66, 'M8 8H58M33 8V92'],
  H: [64, 'M8 8V92M56 8V92M8 50H56'],
  N: [66, 'M8 92V20C8 6 20 4 26 15L40 85C46 96 58 94 58 80V8'],
  K: [64, 'M8 8V92M55 8L12 57M27 41L57 92'],
  G: [68, 'M59 8H36C16 8 8 20 8 38V62C8 80 16 92 36 92H60V54H40'],
  W: [92, 'M8 8V68C8 100 46 100 46 68V34M46 68C46 100 84 100 84 68V8'],
  R: [66, 'M8 92V8H36C64 8 64 54 36 54H8M38 54L58 92'],
  F: [58, 'M50 8H8V92M8 50H44'],
  S: [64, 'M55 8H29C1 8 1 50 29 50H35C64 50 64 92 35 92H8'],
};
/** x of the axis in logo units; screens line their own plumb axis up with it */
export const LOGO_AXIS = 178, LOGO_W = 552, LOGO_H = 372;
const GAP = 13, ROW = 136, AX_GAP = 21;

function word(before: string, after: string, y: number): string {
  let out = '', x = LOGO_AXIS - 8 - AX_GAP;
  const put = (c: string, at: number) => { out += `<path d="${P[c][1]}" transform="translate(${at} ${y})"/>`; };
  for (const c of [...before].reverse()) { x -= P[c][0]; put(c, x); x -= GAP; }
  x = LOGO_AXIS + 8 + AX_GAP;
  for (const c of after) if (c !== 'I') { put(c, x); x += P[c][0] + GAP; } else { put2(x); x += 16 + GAP; }
  function put2(at: number) { out += `<path d="M8 8V92" transform="translate(${at} ${y})"/>`; }
  return out;
}

const BOB = 'M-8 0H8V86L0 114L-8 86Z', TIP = 'M-8 86H8L0 114Z';
const RX = 28, RY = 8, A = 100, B = ROW * 2 + 0;
let uid = 0;

/** animated: the bob keeps being lowered and hoisted. `line`: brass line up to y = -line. */
export function logo(opts: { animated?: boolean; line?: number } = {}): SVGSVGElement {
  const id = `lg${uid++}`, line = opts.line ?? 0, x = LOGO_AXIS;
  const ell = (y: number, arc: 'back' | 'front', side: 1 | -1) => {
    const sweep = (arc === 'front') === (side === 1) ? 0 : 1;
    return `M${x - RX} ${y}A${RX} ${RY} 0 0 ${sweep} ${x + RX} ${y}`;
  };
  const el = svg(`<svg class="logo" viewBox="0 0 ${LOGO_W} ${LOGO_H}" role="img" aria-label="Thinking with Rifts" overflow="visible">
    <defs>
      <clipPath id="${id}a"><path d="M${x - 60} ${-line - 10}H${x + 60}V${A}H${x + RX}A${RX} ${RY} 0 0 1 ${x - RX} ${A}H${x - 60}Z"/></clipPath>
      <clipPath id="${id}b"><path d="M${x - 60} ${LOGO_H + 60}H${x + 60}V${B}H${x + RX}A${RX} ${RY} 0 0 0 ${x - RX} ${B}H${x - 60}Z"/></clipPath>
    </defs>
    <g fill="none" stroke="currentColor" stroke-width="16" stroke-linecap="round" stroke-linejoin="round">
      ${word('TH', 'NKING', 0)}${word('W', 'TH', ROW)}<path d="M${x} ${ROW + 8}V${ROW + 92}"/>${word('R', 'FTS', ROW * 2)}
    </g>
    <ellipse class="lg-hole" cx="${x}" cy="${A}" rx="${RX}" ry="${RY}"/>
    <path class="lg-a" d="${ell(A, 'back', 1)}"/>
    <g clip-path="url(#${id}a)"><g class="lg-i"><path class="lg-line" d="M${x} ${-line - 120}V0"/><path transform="translate(${x})" d="${BOB}" fill="currentColor"/><path transform="translate(${x})" d="${TIP}" class="lg-tip"/></g></g>
    <path class="lg-a" d="${ell(A, 'front', 1)}M${x} ${A + RY - 5}v10"/>
    <ellipse class="lg-hole" cx="${x}" cy="${B}" rx="${RX}" ry="${RY}"/>
    <path class="lg-b" d="${ell(B, 'back', -1)}"/>
    <g clip-path="url(#${id}b)"><g class="lg-i"><path class="lg-line" d="M${x} ${B - 200}V${B - 100}"/><path transform="translate(${x} ${B - 100})" d="${BOB}" fill="currentColor"/><path transform="translate(${x} ${B - 100})" d="${TIP}" class="lg-tip"/></g></g>
    <path class="lg-b" d="${ell(B, 'front', -1)}M${x - 7} ${B - RY - 5}v10M${x + 7} ${B - RY - 5}v10"/>
  </svg>`);
  const [ia, ib] = el.querySelectorAll<SVGGElement>('.lg-i');
  const REST = 48;
  const place = (d: number, sway = 0) => {
    ia.setAttribute('transform', `translate(0 ${d})`);
    ib.setAttribute('transform', `translate(0 ${d}) rotate(${sway} ${x} ${B - d})`);
  };
  place(REST);
  if (opts.animated && !reduced()) {
    // drop in once, then every 11 s: slip through, land in RIFTS, get winched back up
    const ease = (u: number) => u * u * (3 - 2 * u);
    animate(el, t => {
      if (t < 0.5) return place(0);
      if (t < 1.6) { const u = t - 0.5; return place(REST * (1 - Math.exp(-6 * u) * Math.cos(11 * u))); }
      const c = (t - 1.6) % 11;
      if (c < 5) return place(REST, 1.6 * Math.exp(-c * 0.7) * Math.sin(c * 4.2));
      if (c < 5.34) { const u = (c - 5) / 0.34; return place(REST + (100 - REST) * u * u); }
      if (c < 5.7) { const u = (c - 5.34) / 0.36; return place(100 - 7 * 4 * u * (1 - u)); }
      if (c < 7.4) return place(100);
      if (c < 9.8) return place(100 + (REST - 100) * ease((c - 7.4) / 2.4));
      place(REST);
    });
  }
  return el;
}
