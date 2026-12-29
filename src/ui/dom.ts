// Tiny DOM helpers shared by all screens.
type Child = Node | string | null | undefined | false;
type Props = Record<string, unknown>;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Props | null, ...kids: (Child | Child[])[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (props) for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = String(v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const kid of kids.flat()) if (kid) el.append(kid);
  return el;
}

/** Parses trusted, static SVG markup. */
export function svg(markup: string): SVGSVGElement {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  return t.content.firstElementChild as SVGSVGElement;
}

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const two = (n: number) => String(n).padStart(2, '0');

export function clock(s: number): string {
  if (!Number.isFinite(s)) return '';
  const t = Math.max(0, Math.round(s)), hr = Math.floor(t / 3600), m = Math.floor(t / 60) % 60;
  return hr ? `${hr}:${two(m)}:${two(t % 60)}` : `${m}:${two(t % 60)}`;
}
export const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;

/** Runs fn every frame while `el` is attached to the document. */
export function animate(el: Element, fn: (t: number, dt: number) => void): void {
  let last = 0, t = 0, seen = false;
  const tick = (now: number) => {
    if (el.isConnected) seen = true; else if (seen) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now; t += dt;
    fn(t, dt);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

export type UiSound = 'hover' | 'click' | 'back' | 'hint' | 'results' | 'intro';
/** The glue may listen for `twr:sound` on the UI root and forward `detail` to AudioApi.ui(). */
export function sound(name: UiSound): void {
  document.getElementById('ui')?.dispatchEvent(new CustomEvent('twr:sound', { detail: name }));
}
