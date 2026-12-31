// Keyboard navigation for whichever screen is open: arrows move by position on screen, Enter acts, Esc goes back.
import { sound } from './dom';

const DIRS: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

export class Nav {
  private el: HTMLElement | null = null;
  private back: (() => void) | null = null;
  /** when set, receives every key first (key remapping) */
  grab: ((e: KeyboardEvent) => void) | null = null;

  constructor() {
    addEventListener('keydown', e => this.key(e), true);
  }
  set(el: HTMLElement | null, back: (() => void) | null, focus?: HTMLElement | null): void {
    this.el = el; this.back = back; this.grab = null;
    (focus ?? this.items()[0])?.focus({ preventScroll: !focus });
  }
  private items(): HTMLElement[] {
    if (!this.el) return [];
    return [...this.el.querySelectorAll<HTMLElement>('button, input, a[href], [tabindex="0"]')]
      .filter(n => !(n as HTMLButtonElement).disabled && n.offsetParent !== null && !n.closest('[inert]') && !(n instanceof HTMLInputElement && n.type === 'radio' && !n.checked));
  }
  private key(e: KeyboardEvent): void {
    if (this.grab) { e.preventDefault(); e.stopImmediatePropagation(); this.grab(e); return; }
    if (!this.el || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = document.activeElement instanceof HTMLElement && this.el.contains(document.activeElement) ? document.activeElement : null;
    const inp = t instanceof HTMLInputElement ? t : null;
    if (e.code === 'Escape' && this.back) { e.preventDefault(); if (!e.repeat) { sound('back'); this.back(); } }
    else if (DIRS[e.code]) {
      const [dx, dy] = DIRS[e.code];
      if (!(dx && (inp?.type === 'range' || inp?.type === 'radio' || inp?.type === 'text' && inp.value))) { e.preventDefault(); this.move(t, dx, dy); }
    } else if (e.code === 'Enter' && inp?.type === 'checkbox') { e.preventDefault(); inp.click(); }
    else if (e.code === 'Tab') this.wrap(e, t);
    e.stopPropagation(); // the game must not see keys while a screen is open
  }
  private wrap(e: KeyboardEvent, t: HTMLElement | null): void {
    const it = this.items(); if (!it.length) return;
    const first = it[0], last = it[it.length - 1];
    if (!t || (e.shiftKey && t === first) || (!e.shiftKey && t === last)) { e.preventDefault(); (e.shiftKey && t ? last : first).focus(); }
  }
  private move(from: HTMLElement | null, dx: number, dy: number): void {
    const it = this.items(); if (!it.length) return;
    if (!from) { it[0].focus(); return; }
    const a = from.getBoundingClientRect(); let best: HTMLElement | null = null, score = Infinity;
    for (const n of it) {
      if (n === from) continue;
      const b = n.getBoundingClientRect();
      const gx = dx > 0 ? b.left - a.right : dx < 0 ? a.left - b.right : Math.max(0, b.left - a.right, a.left - b.right);
      const gy = dy > 0 ? b.top - a.bottom : dy < 0 ? a.top - b.bottom : Math.max(0, b.top - a.bottom, a.top - b.bottom);
      const along = dx ? gx : gy, off = dx ? gy : gx;
      if (along < -4 || (dx && off > 8)) continue; // sideways stays in the row
      const s = along + off * 3 + Math.abs((dx ? b.top - a.top : b.left - a.left)) * 0.2;
      if (s < score) { score = s; best = n; }
    }
    if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); sound('hover'); }
  }
}
