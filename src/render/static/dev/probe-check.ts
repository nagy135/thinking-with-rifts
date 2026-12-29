// npx tsx src/render/static/dev/probe-check.ts : probe() must stay finite, positive and smooth everywhere, also inside rock
import { SphericalHarmonics3, Vector3 } from 'three';
import { buildLevel } from '../../../level/builder'; import { QUALITY, bakeHere, inputOf } from '../bake/core'; import { ProbeGrid } from '../probe'; import { gallery } from './levels';
const L = buildLevel(gallery), r = await bakeHere(inputOf(L, gallery.theme, 2), QUALITY.live), g = new ProbeGrid(...r.pn, r.spacing, r.porigin, r.probe, r.pvalid), sh = new SphericalHarmonics3(), n = new Vector3(), e = new Vector3(); let bad = 0, dark = 0, open = 0, jump = 0, last = 0;
for (let i = 0; i < 60000; i++) { const p = new Vector3(Math.random() * 68 - 2, Math.random() * 30 - 2, Math.random() * 52 - 2); g.sample(p, sh); const v = sh.coefficients[0].x; if (!sh.coefficients.every((c) => Number.isFinite(c.x + c.y + c.z))) bad++; if (!L.isSolid(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z))) { open++; if (v < 1e-3) dark++; } }
for (let x = 3; x < 29; x += 0.02) { g.sample(new Vector3(x, 3, 30), sh); sh.getIrradianceAt(n.set(0, 1, 0), e); if (last) jump = Math.max(jump, Math.abs(e.y / last - 1)); last = e.y; }
g.sample(new Vector3(16, 3, 30), sh); sh.getIrradianceAt(n.set(0, 1, 0), e); console.log({ bad, open, darkInOpen: dark, maxStepPer2cm: jump.toFixed(3), upIrradiance: e.y.toFixed(3) });
