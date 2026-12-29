// Fallback picture behind the menu when no live level is running: a ceramic hall with a rift in the floor and one
// in the ceiling, and a plumb bob that falls through both of them, forever.
import { animate, reduced } from './dom';

type V = [number, number, number];

export function backdrop(): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.className = 'bk';
  cv.setAttribute('aria-hidden', 'true');
  const g = cv.getContext('2d')!;
  const still = reduced();
  let w = 0, hgt = 0;

  const draw = (t: number) => {
    const dpr = Math.min(1.5, devicePixelRatio || 1), cw = Math.round(cv.clientWidth * dpr), ch = Math.round(cv.clientHeight * dpr);
    if (!cw || !ch) return;
    if (cw !== w || ch !== hgt) { cv.width = w = cw; cv.height = hgt = ch; }
    const F = hgt * 0.92, cx = w * 0.755, cy = hgt * 0.53;
    const yaw = 0.05 * Math.sin(t * 0.11), ex = 0.7 * Math.sin(t * 0.11), ey = 3.2, ez = 9.2;
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    const p = ([x, y, z]: V): [number, number] => {
      const dx = x - ex, dz = z - ez, X = dx * cs + dz * sn, Z = Math.max(0.2, -(dz * cs - dx * sn));
      return [cx + F * X / Z, cy - F * (y - ey) / Z];
    };
    const poly = (pts: V[], fill: string | CanvasGradient) => {
      g.beginPath(); pts.forEach((q, i) => { const [a, b] = p(q); if (i) g.lineTo(a, b); else g.moveTo(a, b); });
      g.closePath(); g.fillStyle = fill; g.fill();
    };
    const line = (a: V, b: V) => { const A = p(a), B = p(b); g.moveTo(...A); g.lineTo(...B); };
    const X = 7, Y = 8, Zb = -9, Zf = 9;
    const grad = (a: V, b: V, c0: string, c1: string) => { const A = p(a), B = p(b), q = g.createLinearGradient(...A, ...B); q.addColorStop(0, c0); q.addColorStop(1, c1); return q; };

    poly([[-X, 0, Zf], [X, 0, Zf], [X, 0, Zb], [-X, 0, Zb]], grad([0, 0, 6], [0, 0, Zb], '#8a9ba0', '#c4cfcf'));
    poly([[-X, Y, Zf], [X, Y, Zf], [X, Y, Zb], [-X, Y, Zb]], grad([0, Y, 6], [0, Y, Zb], '#6d8087', '#a9b8ba'));
    poly([[-X, 0, Zf], [-X, Y, Zf], [-X, Y, Zb], [-X, 0, Zb]], grad([-X, 0, 6], [-X, 0, Zb], '#7f9298', '#bac7c8'));
    poly([[X, 0, Zf], [X, Y, Zf], [X, Y, Zb], [X, 0, Zb]], grad([X, 0, 6], [X, 0, Zb], '#6d8087', '#a3b3b6'));
    poly([[-X, 0, Zb], [X, 0, Zb], [X, Y, Zb], [-X, Y, Zb]], grad([0, Y, Zb], [0, 0, Zb], '#e3e9e6', '#c3cecd'));
    // daylight slot and graphite band on the far wall
    poly([[-X, 6.4, Zb], [X, 6.4, Zb], [X, 7, Zb], [-X, 7, Zb]], '#fbfdfb');
    poly([[-X, 0, Zb], [X, 0, Zb], [X, 1, Zb], [-X, 1, Zb]], '#2b3a43');
    poly([[X, 0, Zf], [X, 1, Zf], [X, 1, Zb], [X, 0, Zb]], '#22313a');
    poly([[-X, 0, Zf], [-X, 1, Zf], [-X, 1, Zb], [-X, 0, Zb]], '#26353e');
    g.beginPath();
    for (let i = -X + 2; i < X; i += 2) { line([i, 0, Zf - 2], [i, 0, Zb]); line([i, Y, Zf - 2], [i, Y, Zb]); line([i, 1, Zb], [i, 6.4, Zb]); }
    for (let z = Zb; z < Zf - 1; z += 2) { line([-X, 0, z], [X, 0, z]); line([-X, Y, z], [X, Y, z]); line([X, 1, z], [X, Y, z]); line([-X, 1, z], [-X, Y, z]); }
    for (let y = 3; y < Y; y += 2) { line([-X, y, Zb], [X, y, Zb]); line([X, y, Zf - 2], [X, y, Zb]); line([-X, y, Zf - 2], [-X, y, Zb]); }
    g.strokeStyle = 'rgba(19,33,43,.20)'; g.lineWidth = Math.max(1, hgt / 900); g.stroke();

    const RZ = -1.5, ring = (y: number, col: string) => {
      const trace = (k: number) => { g.beginPath(); for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2, q = p([1.15 * k * Math.cos(a), y, RZ + 1.9 * k * Math.sin(a)]); if (i) g.lineTo(...q); else g.moveTo(...q); } g.closePath(); };
      trace(1); g.fillStyle = y ? '#c9d5d4' : '#5d7078'; g.fill();
      g.save(); g.shadowColor = col; g.shadowBlur = hgt / 26; g.strokeStyle = col; g.lineWidth = hgt / 110; g.stroke(); g.restore();
      trace(1.05); g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = hgt / 700; g.stroke();
    };
    ring(0, '#2ff3c0'); ring(Y, '#ff3d81');

    // the bob on its endless line
    const H = 2, u = still ? 0.42 : (t * 0.42) % 1;
    for (const k of [0, -1]) {
      const top = Y + H - (u + k) * Y - (k ? 0 : 0);
      const lo = Math.max(0, top - H), hi = Math.min(Y, top);
      if (hi <= 0 || lo >= Y || hi <= lo) continue;
      const prof = (y: number) => { const s = (y - (top - H)) / H; return s < 0.62 ? 0.42 * Math.pow(s / 0.62, 0.8) : s < 0.86 ? 0.42 : 0.16; };
      g.beginPath();
      const N = 22, L: [number, number][] = [], R: [number, number][] = [];
      for (let i = 0; i <= N; i++) { const y = lo + (hi - lo) * i / N, r = prof(y); L.push(p([-r, y, RZ])); R.push(p([r, y, RZ])); }
      L.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); R.reverse().forEach(q => g.lineTo(...q)); g.closePath();
      const a = p([-0.42, lo, RZ]), b = p([0.42, lo, RZ]), m = g.createLinearGradient(a[0], 0, b[0], 0);
      m.addColorStop(0, '#6e4f1c'); m.addColorStop(0.35, '#e2bd76'); m.addColorStop(0.55, '#b98b3d'); m.addColorStop(1, '#4e3812');
      g.fillStyle = m; g.fill();
    }
    g.beginPath(); line([0, 0, RZ], [0, Y, RZ]); g.strokeStyle = 'rgba(142,106,40,.55)'; g.lineWidth = hgt / 720; g.stroke();
    const v = g.createRadialGradient(cx, cy, hgt * 0.35, cx, cy, hgt * 1.1);
    v.addColorStop(0, 'rgba(19,33,43,0)'); v.addColorStop(1, 'rgba(19,33,43,.5)'); g.fillStyle = v; g.fillRect(0, 0, w, hgt);
  };
  if (still) { new ResizeObserver(() => draw(0)).observe(cv); } else animate(cv, draw);
  return cv;
}
