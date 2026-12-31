// Turns simulation events into particles.
import { Color, Vector3, type Quaternion } from 'three';
import type { SimEvent, WorldView } from '../../sim/state';
import { KIND, type Particles, type Spawn } from './particles';
import { slotColor } from './mate';
import { RIFT_COLOR } from './rifts';

const DUST = new Color(0.75, 0.75, 0.78), AMBER = new Color('#ffb347'), WHITE = new Color(1, 1, 1), DARK = new Color(0.30, 0.34, 0.42), GOLD = new Color('#ffb85a');
const rnd = (a = 1) => (Math.random() * 2 - 1) * a;
const p = new Vector3(), v = new Vector3(), n = new Vector3(), u = new Vector3(), w = new Vector3(), acc = new Vector3(), up = new Vector3();
const s: Spawn = { kind: 0, pos: p, vel: v, life: 1, color: WHITE, size: 0.01 };
function basis(normal: Vector3) { n.copy(normal).normalize(); u.set(0, 1, 0); if (Math.abs(n.y) > 0.9) u.set(1, 0, 0); w.crossVectors(n, u).normalize(); u.crossVectors(w, n); }

/** tip: where the tool's muzzle is in the world as the player sees it; null when no tool is in sight. mateTip: the same for the other player's */
export function playEvents(ev: SimEvent[], P: Particles, world: WorldView, tip: Vector3 | null, mateTip: Vector3 | null = null) {
  const put = (o: Partial<Spawn>) => { s.power = 1; s.drag = 0; s.acc = undefined; s.grow = 0; s.delay = 0; s.vel = v; s.pos = p; Object.assign(s, o); P.emit(s); };
  const gold = world.def.theme.look === 'meridian'; let down = world.player.down;
  const play = (e: SimEvent, at: Vector3, view: Quaternion) => { switch (e.t) {
    case 'shoot': {
      const c = RIFT_COLOR[e.rift]; v.copy(e.to).sub(e.from); const len = v.length(); if (len < 0.01) break;
      // leave from the tip of the tool, not from between the eyes
      n.copy(v).divideScalar(len); up.copy(down).negate(); w.crossVectors(n, up); if (w.lengthSq() < 1e-4) w.set(1, 0, 0).applyQuaternion(view); w.normalize(); u.crossVectors(w, n);
      p.copy(e.from).addScaledVector(w, 0.2).addScaledVector(u, -0.16).addScaledVector(n, 0.55); if (tip) p.copy(tip); v.copy(e.to).sub(p);
      put({ kind: KIND.beam, life: 0.34, color: c, size: gold ? 0.015 : 0.022, power: gold ? 6.5 : 5, grow: Math.max(9, 190 / len) });
      if (gold) for (let i = 0; i < 9; i++) { const q = acc.set(rnd(0.9), rnd(0.9), rnd(0.9)).addScaledVector(n, 2 + Math.random() * 3); v.copy(q); put({ kind: KIND.streak, life: 0.16 + Math.random() * 0.2, color: GOLD, size: 0.005, power: 4, drag: 4 }); } // brass sparks at the muzzle
      if (!e.ok) { // fizzle: the needle blunts on a proof surface
        basis(n.negate()); const hit = Math.min(0.11, len / 190);
        for (let i = 0; i < 26; i++) { const a = Math.random() * 6.283, r = 1 + Math.random() * 3.4; p.copy(e.to).addScaledVector(n, 0.03); v.copy(u).multiplyScalar(Math.cos(a) * r).addScaledVector(w, Math.sin(a) * r).addScaledVector(n, 0.6 + Math.random() * 2.6); put({ kind: KIND.streak, life: 0.22 + Math.random() * 0.4, color: c, size: 0.011, power: 5, drag: 3, acc: acc.copy(down).multiplyScalar(9), delay: hit }); }
        for (let i = 0; i < 3; i++) { p.copy(e.to).addScaledVector(n, 0.06); v.set(rnd(0.7), rnd(0.7), rnd(0.7)).addScaledVector(n, 0.5); put({ kind: KIND.dust, life: 0.3, color: DARK, size: 0.045, grow: 1.5, drag: 2, delay: hit }); }
        p.copy(e.to).addScaledVector(n, 0.04); v.set(0, 0, 0); put({ kind: KIND.glow, life: 0.2, color: c, size: 0.4, power: 3, delay: hit }); put({ kind: KIND.ring, life: 0.3, color: c, size: 0.4, power: 1.6, acc: acc.copy(n), delay: hit });
      }
      break;
    }
    case 'riftOpen': case 'riftClose': {
      const r = world.rifts[e.rift], c = RIFT_COLOR[e.rift], open = e.t === 'riftOpen';
      if (open) { n.copy(r.normal); u.copy(r.right); w.copy(r.up); } else { n.set(0, 0, 0); u.set(rnd(), rnd(), rnd()).normalize(); w.set(rnd(), rnd(), rnd()).normalize(); }
      for (let i = 0; i < (open ? 70 : 26); i++) {
        const a = Math.random() * 6.283, x = Math.cos(a) * 0.7, y = Math.sin(a) * 1.2;
        p.copy(e.pos).addScaledVector(u, x * (open ? 1 : 0.5)).addScaledVector(w, y * (open ? 1 : 0.5)).addScaledVector(n, 0.03);
        const out = open ? 0.8 + Math.random() * 2.2 : -1.2 - Math.random();
        v.copy(u).multiplyScalar(Math.cos(a) * out).addScaledVector(w, Math.sin(a) * out).addScaledVector(n, Math.random() * 1.8);
        put({ kind: i % 4 ? KIND.streak : KIND.glow, life: 0.3 + Math.random() * 0.55, color: gold && i % 3 === 0 ? GOLD : c, size: i % 4 ? 0.009 : 0.02, power: 5, drag: 3.2, acc: acc.set(rnd(1.5), rnd(1.5), rnd(1.5)) });
      }
      break;
    }
    case 'riftPass':
      if (e.speed > 6) for (let i = 0; i < 22; i++) { const r = world.rifts[e.from === 'a' ? 'b' : 'a'], a = Math.random() * 6.283; p.copy(r.pos).addScaledVector(r.right, Math.cos(a) * 0.68).addScaledVector(r.up, Math.sin(a) * 1.17); v.copy(r.normal).multiplyScalar(e.speed * (0.25 + Math.random() * 0.5)).add(acc.set(rnd(), rnd(), rnd())); put({ kind: KIND.streak, life: 0.35 + Math.random() * 0.3, color: RIFT_COLOR[r.id], size: 0.009, power: 4, drag: 1.5 }); }
      break;
    case 'dissolve': {
      const far = Math.min(4.5, Math.max(1, e.pos.distanceTo(world.player.pos) / 6)); // across a hall the pieces are larger and fly further, or nobody sees them
      if (far > 1.3) { p.copy(e.pos); v.set(0, 0, 0); put({ kind: KIND.glow, life: 0.6, color: RIFT_COLOR.a, size: 0.6 * far, power: 2.6 }); put({ kind: KIND.ring, life: 0.6, color: RIFT_COLOR.a, size: 0.55 * far, power: 1.6, acc: acc.copy(world.player.pos).sub(e.pos).normalize() }); }
      for (let i = 0; i < 120; i++) { p.set(rnd(0.4), rnd(0.4), rnd(0.4)); const k = i % 3; p.setComponent(k, Math.sign(p.getComponent(k)) * 0.4); v.copy(p).multiplyScalar((0.7 + Math.random()) * far).add(acc.set(rnd(0.3), rnd(0.3), rnd(0.3))); p.add(e.pos);
        put({ kind: i % 5 ? KIND.shard : KIND.glow, life: 0.6 + Math.random() * 1.1, color: i % 2 ? RIFT_COLOR.a : WHITE, size: (0.014 + Math.random() * 0.022) * far, power: (i % 5 ? 1.3 : 3) * (0.6 + 0.4 * far), drag: 1.6, grow: -0.7, acc: acc.copy(down).multiplyScalar(-1.1), delay: Math.random() * 0.25 }); }
      break;
    }
    case 'signal': {
      if (!e.on || world.time < 0.3) break; const c = RIFT_COLOR.a, at = world.entities.get(e.id); if (!at) break; const lift = e.type === 'exit';
      if (lift) { // the way out is open: seen from across the hall
        n.set(0, 0, 1).applyQuaternion(at.quat); up.set(0, 1, 0).applyQuaternion(at.quat); w.crossVectors(up, n); v.set(0, 0, 0);
        p.copy(e.pos).addScaledVector(n, 1.25).addScaledVector(up, 1.6); put({ kind: KIND.ring, life: 0.9, color: c, size: 3.8, power: 3, acc: acc.copy(n) }); p.copy(e.pos).addScaledVector(n, 1.2).addScaledVector(up, 0.02); put({ kind: KIND.ring, life: 1.2, color: c, size: 6, power: 2.4, acc: acc.copy(up), delay: 0.12 });
        for (let i = 0; i < 40; i++) { const x = i & 1 ? 1 : -1; p.copy(e.pos).addScaledVector(w, x * (1.2 + Math.random() * 0.35)).addScaledVector(n, 1.15 + Math.random() * 0.4).addScaledVector(up, Math.random() * 1.6); v.copy(up).multiplyScalar(3 + Math.random() * 6).addScaledVector(w, x * Math.random() * 0.7).addScaledVector(n, Math.random() * 0.6); put({ kind: KIND.streak, life: 0.7 + Math.random() * 0.8, color: gold && i % 4 === 0 ? GOLD : c, size: 0.02, power: 5, drag: 1.1, delay: Math.random() * 0.35 }); }
      } else if (e.type === 'button' || e.type === 'receiver' || e.type === 'pedestal') { n.set(0, 0, 1).applyQuaternion(at.quat); p.copy(e.pos).addScaledVector(n, e.type === 'pedestal' ? 1.05 : 0.12); v.set(0, 0, 0); put({ kind: KIND.ring, life: 0.55, color: c, size: e.type === 'button' ? 1.7 : 0.9, power: 3, acc: acc.copy(n) }); }
      break;
    }
    case 'spawn': for (let i = 0; i < 16; i++) { p.copy(e.pos).add(acc.set(rnd(0.35), rnd(0.35), rnd(0.35))); v.set(rnd(0.3), rnd(0.3), rnd(0.3)); put({ kind: KIND.glow, life: 0.5, color: RIFT_COLOR.a, size: 0.02, power: 2 }); } break;
    case 'impact': case 'land': {
      const sp = e.speed; if (sp < (e.t === 'land' ? 6 : 2.5)) break;
      basis(up.copy(down).negate()); const c = e.t === 'land' ? acc.copy(at).addScaledVector(down, 0.85) : acc.copy(e.pos).addScaledVector(down, 0.38);
      const cx = c.x, cy = c.y, cz = c.z, k = Math.min(1, sp / 14), hard = e.t === 'land' && sp > 15, N = (5 + Math.round(k * 14)) * (hard ? 2 : 1);
      for (let i = 0; i < N; i++) { const a = i / N * 6.283 + rnd(0.3), r = 0.25 + Math.random() * 0.25; p.set(cx, cy, cz).addScaledVector(n, hard ? 0.12 : 0).addScaledVector(u, Math.cos(a) * r).addScaledVector(w, Math.sin(a) * r); v.copy(u).multiplyScalar(Math.cos(a) * (0.8 + k * 2.6)).addScaledVector(w, Math.sin(a) * (0.8 + k * 2.6)).addScaledVector(n, hard ? 0.05 + Math.random() * 0.12 : 0.15 + Math.random() * 0.4); if (hard) v.multiplyScalar(0.8 + Math.random() * 0.8); put({ kind: KIND.dust, life: 0.6 + Math.random() * 0.8, color: DUST, power: 0.45, size: hard ? 0.07 + Math.random() * 0.05 : 0.09 + k * 0.1, grow: hard ? 1.2 : 2, drag: hard ? 2.6 : 3.2 }); }
      if (hard) { p.set(cx, cy, cz); v.set(0, 0, 0); put({ kind: KIND.ring, life: 0.5, color: DUST, size: 2.4 + Math.min(0.9, (sp - 15) * 0.09), power: 0.75, acc: acc.copy(n) }); }
      break;
    }
    case 'launch': case 'bounce': {
      const mint = RIFT_COLOR.a; basis(up.copy(down).negate());
      p.copy(e.pos); v.set(0, 0, 0); put({ kind: KIND.ring, life: 0.5, color: mint, size: 1.7, power: 3, acc: acc.copy(n) }); put({ kind: KIND.ring, life: 0.7, color: mint, size: 2.5, power: 1.2, acc: acc.copy(n), delay: 0.07 });
      for (let i = 0; i < 34; i++) { const a = Math.random() * 6.283, r = 0.3 + Math.random() * 0.5; p.copy(e.pos).addScaledVector(u, Math.cos(a) * r).addScaledVector(w, Math.sin(a) * r); v.copy(n).multiplyScalar(4 + Math.random() * 9).addScaledVector(u, Math.cos(a) * 0.8).addScaledVector(w, Math.sin(a) * 0.8); put({ kind: KIND.streak, life: 0.3 + Math.random() * 0.4, color: mint, size: 0.012, power: 4, drag: 2.4 }); }
      break;
    }
    case 'shot': {
      p.copy(e.from); v.copy(e.to).sub(e.from); put({ kind: KIND.beam, life: 0.12, color: AMBER, size: 0.012, power: 6, grow: 14 });
      basis(up.copy(v).negate()); for (let i = 0; i < 5; i++) { p.copy(e.to).addScaledVector(n, 0.05); v.copy(n).multiplyScalar(1 + Math.random() * 2).add(acc.set(rnd(1.6), rnd(1.6), rnd(1.6))); put({ kind: KIND.streak, life: 0.2, color: AMBER, size: 0.008, power: 5, drag: 2 }); }
      break;
    }
    case 'topple': for (let i = 0; i < 24; i++) { p.copy(e.pos); v.set(rnd(2.5), rnd(2.5), rnd(2.5)); put({ kind: KIND.streak, life: 0.3 + Math.random() * 0.4, color: AMBER, size: 0.01, power: 5, drag: 1.5, acc: acc.copy(down).multiplyScalar(10) }); } break;
    case 'mark': { // rings run out over the surface
      const c = slotColor(e.by); v.set(0, 0, 0); for (const [i, r] of [0.9, 1.5].entries()) { p.copy(e.pos); put({ kind: KIND.ring, life: 0.6 + i * 0.35, color: c, size: r, power: 0.9 - i * 0.35, acc: acc.copy(e.normal), delay: i * 0.16 }); }
      break;
    }
  } };
  for (const e of ev) {
    const m = world.mate;
    if (e.t !== 'mate') { play(e, world.player.pos, world.player.view); continue; } if (!m) continue;
    // the other player's: the same, seen from outside
    const x = e.e, c = slotColor(m.slot); down = m.down;
    if (x.t === 'shoot') {
      const own = tip; tip = mateTip; play(x, e.pos, m.view); tip = own; const at = mateTip ?? x.from, f = RIFT_COLOR[x.rift]; v.set(0, 0, 0); p.copy(at); put({ kind: KIND.glow, life: 0.14, color: f, size: 0.13, power: 2.4 }); p.copy(at); put({ kind: KIND.glow, life: 0.09, color: WHITE, size: 0.07, power: 5 });
      n.copy(x.to).sub(at).normalize(); p.copy(at); put({ kind: KIND.ring, life: 0.22, color: f, size: 0.26, power: 2.2, acc: acc.copy(n) });
    } else if (x.t === 'death' || x.t === 'respawn') { // falls apart into light, comes together again
      const back = x.t === 'respawn', h = m.h || 1.75; up.copy(down).negate();
      for (let i = 0; i < 90; i++) { const a = Math.random() * 6.283, r = 0.1 + Math.random() * 0.2; basis(up); p.copy(e.pos).addScaledVector(n, (Math.random() - 0.5) * h).addScaledVector(u, Math.cos(a) * r).addScaledVector(w, Math.sin(a) * r); v.copy(u).multiplyScalar(Math.cos(a) * (0.4 + Math.random() * 0.9)).addScaledVector(w, Math.sin(a) * (0.4 + Math.random() * 0.9)).addScaledVector(n, 0.2 + Math.random() * 0.8); if (back) { p.addScaledVector(v, 0.55); v.multiplyScalar(-0.95); }
        put({ kind: i % 4 ? KIND.shard : KIND.glow, life: (back ? 0.45 : 0.6) + Math.random() * 0.6, color: i % 3 ? c : gold ? GOLD : WHITE, size: 0.010 + Math.random() * 0.016, power: i % 4 ? 1.5 : 3, drag: back ? 0.8 : 1.4, grow: -0.6, acc: acc.copy(n).multiplyScalar(back ? 0 : 0.9), delay: Math.random() * (back ? 0.1 : 0.35) }); }
      basis(up); p.copy(e.pos).addScaledVector(n, -h / 2 + 0.03); v.set(0, 0, 0); put({ kind: KIND.ring, life: 0.7, color: c, size: 1.2, power: 2, acc: acc.copy(n) });
    } else play(x, e.pos, m.view);
    down = world.player.down;
  }
}
