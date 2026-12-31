// Bakes lightmaps: npx tsx scripts/bake.ts [levelId...] [--draft] [--force] [--workers=6] [--style=station|acts] [--dev]
// Writes public/lightmaps/<id>/bake.bin. Levels whose geometry and lights did not change are skipped unless --force.
import { build } from 'esbuild';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Worker } from 'node:worker_threads';
import { constants, deflateRawSync } from 'node:zlib';
import { slot } from './lib/slot';
import { buildLevel } from '../src/level/builder';
import { bakeFile, styled, type Style } from '../src/level/style';
import type { LevelDef } from '../src/level/types';
import { Baker, QUALITY, inputOf, type BakeBuffers } from '../src/render/static/bake/core';
import { BAKE_VERSION, encodePlanes, frame, readHeader } from '../src/render/static/bake/format';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), args = process.argv.slice(2), flag = (f: string) => args.includes('--' + f);
const want = args.filter((a) => !a.startsWith('--')), mode = flag('draft') ? 'draft' : 'final';
const only = args.find((a) => a.startsWith('--style='))?.slice(8) as Style | undefined, styles: Style[] = only ? [only] : ['station', 'acts'];
const workers = Math.max(1, Math.min(6, Number(args.find((a) => a.startsWith('--workers='))?.slice(10)) || Math.max(1, cpus().length - 2)));

const defs = new Map<string, LevelDef>(), isDef = (v: unknown): v is LevelDef => !!v && typeof v === 'object' && 'build' in v && 'theme' in v;
for (const dir of ['src/level/levels', 'src/level/coop'].map((d) => join(root, d))) {
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.ts') && f !== 'index.ts' && (!want.length || want.some((w) => f.startsWith(w)) || !/^[lm]\d+/.test(f))) : [];
  for (const f of files) try { for (const v of Object.values(await import(pathToFileURL(join(dir, f)).href))) if (isDef(v)) defs.set(v.id, v); } catch (e) { console.error(`skip ${f}: ${(e as Error).message}`); process.exitCode = 1; }
}
if (flag('dev') || want.some((w) => w.startsWith('dev'))) for (const d of (await import('../src/render/static/dev/levels')).devLevels) defs.set(d.id, d);
const list = [...defs.values()].filter((d) => !want.length || want.includes(d.id)).sort((a, b) => a.index - b.index);
for (const w of want) if (!defs.has(w)) { console.error(`no level "${w}"`); process.exitCode = 1; }

const tmp = mkdtempSync(join(tmpdir(), 'twr-bake-')), js = join(tmp, 'worker.mjs');
await build({ entryPoints: [join(root, 'scripts/bake-worker.ts')], bundle: true, platform: 'node', format: 'esm', outfile: js, logLevel: 'error' });

async function bake(def: LevelDef) {
  const label = `${def.id} ${def.theme.look}`;
  const t0 = performance.now(), out = join(root, 'public/lightmaps', def.id, bakeFile(def.theme)), quality = QUALITY[mode];
  const input = inputOf(buildLevel(def), def.theme), main = new Baker(input, quality, (n) => new SharedArrayBuffer(n)), m = main.mesh;
  if (existsSync(out) && !flag('force')) { const h = readHeader(readFileSync(out))?.header; if (h && h.hash === m.hash && (h.quality === 'final' || mode === 'draft')) { console.log(`${label}: up to date (${h.quality})`); return; } }
  input.density = m.density;
  const counter = new SharedArrayBuffer(4), idx = new Int32Array(counter), buffers: BakeBuffers = main.buf;
  const once = (w: Worker) => new Promise<number>((ok, no) => { const done = (v: number) => { w.off('error', no); ok(v); }; w.once('message', done); w.once('error', no); });
  const release = await slot('bake', 1);
  const pool = Array.from({ length: workers }, () => new Worker(js, { workerData: { input, quality, buffers, counter } })), times: Record<string, number> = {}; let rays = 0;
  try {
    await Promise.all(pool.map(once));
    for (const s of main.plan()) {
      const t = performance.now(); idx[0] = 0; const done = pool.map(once); for (const w of pool) w.postMessage(s);
      for (const r of await Promise.all(done)) rays += r; times[s] = (times[s] ?? 0) + performance.now() - t;
    }
  } finally { await Promise.all(pool.map((w) => w.terminate())); release(); }
  const r = main.finish(), planes = encodePlanes(r), z = deflateRawSync(planes, { level: 9, memLevel: 9, strategy: constants.Z_FILTERED });
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, frame({ version: BAKE_VERSION, id: def.id, hash: r.hash, quality: mode, W: r.W, H: r.H, density: r.density, mean: r.mean, pn: r.pn, spacing: r.spacing, porigin: r.porigin, raw: planes.length }, z));
  console.log(`${label}: ${mode} ${((performance.now() - t0) / 1000).toFixed(1)} s, ${m.quads.length} quads, atlas ${r.W}x${r.H} @${r.density}/m, ${(rays / 1e6).toFixed(0)}M rays, ${(z.length / 1024).toFixed(0)} KB, mean light ${r.mean.toFixed(2)}` + (flag('verbose') ? ' ' + JSON.stringify(times, (_, v) => typeof v === 'number' ? Math.round(v) : v) : ''));
}
try { for (const d of list) for (const s of styles) if (s === 'station' || !('coop' in d)) await bake(styled(d, s)); } finally { rmSync(tmp, { recursive: true, force: true }); }
