// Static world: grid surfaces and brushes with baked light. See docs/SPEC.md (LIGHT).
import { BoxGeometry, BufferAttribute, BufferGeometry, type Color, Data3DTexture, DataTexture, Group, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, NearestFilter, RGBAFormat, UnsignedByteType, Vector3, DataUtils, type CubeTexture, type Matrix3, type MeshStandardMaterial } from 'three';
import { DIRS, type LevelBuilder } from '../../level/builder';
import { RIFTABLE, type LevelDef, type Mat, type ThemeDef, type Vec3 } from '../../level/types';
import type { CreateStatic, Quality } from '../contracts';
import { ALBEDO, QUALITY, bakeHere, inputOf, srgb, type BakeResult } from './bake/core';
import { decodePlanes, readHeader } from './bake/format';
import { MAX_WIN, MULLION, packWin, windowsOf } from './looks/openings';
import { current, glassMaterial, grateMaterial, levelUniforms as U, surfaceMaterial } from './materials';
import { TONE, bakeFile } from '../../level/style';
import { createShafts } from './shafts';
import { plateFields, buildGroups, buildMesh, isOpening, type Obb, type StaticMesh } from './mesher';
import { openingGeometry, openingMaterial } from './void';
import { spaceOf } from '../view/space';
import { ProbeGrid, fogUniforms } from './probe';
export { patchPropMaterial, fogUniforms, FOG_PARS, SH_IRR } from './probe';

const RIFT_COLOR = { a: srgb('#2ff3c0'), b: srgb('#ff3d81') };

async function loadBake({ id, theme }: LevelDef): Promise<{ r: BakeResult; quality: string } | null> {
  const res = await fetch(`${import.meta.env.BASE_URL}lightmaps/${id}/${bakeFile(theme)}`).catch(() => null); if (!res?.ok) return null;
  const f = readHeader(new Uint8Array(await res.arrayBuffer())); if (!f) return null;
  const raw = await new Response(new Blob([f.body as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
  return { r: decodePlanes(f.header, new Uint8Array(raw)), quality: f.header.quality };
}

/** baked data when it matches the level, otherwise a quick low-resolution bake in the browser */
async function light(level: LevelBuilder, def: LevelDef): Promise<{ mesh: StaticMesh; r: BakeResult }> {
  const mesh = buildMesh(level, def.theme), have = await loadBake(def).catch((e) => { console.warn(`[static] ${def.id}: unreadable bake`, e); return null; });
  if (have?.r.hash === mesh.hash) return { mesh, r: have.r };
  console.warn(`[static] ${def.id}: lightmap ${have ? 'is stale' : 'is missing'}, using a rough one. Run: npx tsx scripts/bake.ts ${def.id}`);
  let area = 0; for (const q of mesh.quads) area += q.w * q.h; const density = area > 9000 ? 1 : 2;
  return { mesh: buildMesh(level, def.theme, density), r: await bakeHere(inputOf(level, def.theme, density), QUALITY.live) };
}

const half = DataUtils.toHalfFloat, cap = (v: number) => half(Math.min(60000, Math.max(-60000, v)));
function lightTexture(r: BakeResult): DataTexture {
  const n = r.W * r.H, d = new Uint16Array(n * 4); for (let i = 0; i < n; i++) { d[i * 4] = cap(r.rgb[i * 3]); d[i * 4 + 1] = cap(r.rgb[i * 3 + 1]); d[i * 4 + 2] = cap(r.rgb[i * 3 + 2]); d[i * 4 + 3] = half(Math.min(1, r.ao[i])); }
  const t = new DataTexture(d, r.W, r.H, RGBAFormat, HalfFloatType); t.magFilter = t.minFilter = LinearFilter; t.needsUpdate = true; return t;
}
function sunTexture(r: BakeResult): DataTexture { const t = new DataTexture(r.sun as Uint8Array<ArrayBuffer>, r.W, r.H, RGBAFormat, UnsignedByteType); t.magFilter = t.minFilter = LinearFilter; t.needsUpdate = true; return t; }
function volume(d: Uint8Array | Uint16Array, x: number, y: number, z: number, o: { half?: boolean; linear?: boolean; mips?: boolean }): Data3DTexture {
  const t = new Data3DTexture(d as Uint8Array<ArrayBuffer>, x, y, z); t.format = RGBAFormat; t.type = o.half ? HalfFloatType : UnsignedByteType; t.unpackAlignment = 1;
  t.magFilter = o.linear ? LinearFilter : NearestFilter; t.minFilter = o.mips ? LinearMipmapLinearFilter : o.linear ? LinearFilter : NearestFilter; t.generateMipmaps = !!o.mips; t.needsUpdate = true; return t;
}
function probeTextures(r: BakeResult): [Data3DTexture, Data3DTexture] {
  const [nx, ny, nz] = r.pn, a = new Uint16Array(nx * ny * nz * 4), b = new Uint16Array(a.length), p = r.probe, l = (i: number) => 0.2126 * p[i] + 0.7152 * p[i + 1] + 0.0722 * p[i + 2];
  for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) { const s = (x + nx * (z + nz * y)) * 27, o = (x + nx * (y + ny * z)) * 4; a[o] = cap(l(s + 3)); a[o + 1] = cap(l(s + 6)); a[o + 2] = cap(l(s + 9)); a[o + 3] = cap(l(s)); for (let k = 0; k < 3; k++) b[o + k] = cap(p[s + k]); b[o + 3] = half(1); }
  return [volume(a, nx, ny, nz, { half: true, linear: true }), volume(b, nx, ny, nz, { half: true, linear: true })];
}
/** second volume: r = cells in front of lamps, g = in front of windows, b = in front of stone that takes a rift. first: r = cells to the next rock, a = rock, gb = 2 bits per face: 0 dark, 1 bright, 2 light panel, 3 warm; a below 64 = void faces */
function roomVolumes(L: LevelBuilder, mesh: StaticMesh): [Data3DTexture, Data3DTexture] {
  const { nx, ny, nz } = L, n = nx * ny * nz, d = new Uint8Array(n * 4), g = new Uint8Array(n * 4), at = (x: number, y: number, z: number) => x + nx * (y + ny * z), dist = new Uint8Array(n);
  const cls = (m: Mat): number => m === 'glow' ? 2 : m === 'spring' || m === 'brass' ? 3 : RIFTABLE[m] ? 1 : 0, open = !!L.def.openWorld, dark = current.look === 'meridian'; // skylights of the station show space, not light
  for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
    const i = at(x, y, z), s = L.solid[L.idx(x, y, z)]; dist[i] = s ? 0 : 120; if (s) { d[i * 4 + 3] = 255; continue; } let bits = 0, sky = 0;
    for (let f = 0; f < 6; f++) { const v = L.faceMat[L.idx(x, y, z) * 6 + f]; if (!v) continue; const M = L.matAt(x, y, z, DIRS[f]), out = M === 'void' || (dark && M === 'glow' && !!mesh.quads[mesh.cellQuad[L.idx(x, y, z) * 6 + f]]?.sky), k = out ? 0 : cls(M), a = f >> 1, e = f & 1 ? 1 : -1; bits |= k << (f * 2); const X = x + (a === 0 ? e : 0), Y = y + (a === 1 ? e : 0), Z = z + (a === 2 ? e : 0); if (out) { sky |= 1 << f; g[i * 4 + 1] = 255; } if (k === 1) g[i * 4 + 2] = 255; if (k === 2 && L.isSolid(X, Y, Z)) g[i * 4] = 255; }
    d[i * 4 + 1] = bits & 255; d[i * 4 + 2] = bits >> 8; d[i * 4 + 3] = sky;
  }
  // chessboard distance transform, two sweeps
  for (const s of [1, -1]) for (let zz = 0; zz < nz; zz++) for (let yy = 0; yy < ny; yy++) for (let xx = 0; xx < nx; xx++) {
    const x = s > 0 ? xx : nx - 1 - xx, y = s > 0 ? yy : ny - 1 - yy, z = s > 0 ? zz : nz - 1 - zz, i = at(x, y, z); let m = dist[i]; if (!m) continue;
    for (let k = 0; k < 13; k++) { const a = k < 9 ? (k % 3) - 1 : k < 12 ? k - 10 : -1, b = k < 9 ? ((k / 3) | 0) - 1 : k < 12 ? -1 : 0, c = k < 9 ? -1 : 0, X = x + a * s, Y = y + b * s, Z = z + c * s; const v = X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz ? (open ? 120 : 0) : dist[at(X, Y, Z)]; if (v + 1 < m) m = v + 1; }
    dist[i] = m;
  }
  for (let i = 0; i < n; i++) d[i * 4] = dist[i]; return [volume(d, nx, ny, nz, {}), volume(g, nx, ny, nz, { linear: true, mips: true })];
}

/** station: tells the shaders which window lies next to a cell (xyz = axis, 0 = none), and what the frames look like */
function windowVolume(L: LevelBuilder, mesh: StaticMesh): Data3DTexture {
  const { nx, ny, nz } = L, d = new Uint8Array(nx * ny * nz * 4), { wins, of } = windowsOf(mesh.quads, isOpening); if (wins.length > MAX_WIN) console.warn(`[static] ${L.def.id}: ${wins.length} windows, only ${MAX_WIN} have frames`);
  for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) for (let f = 0; f < 6; f++) { const q = mesh.cellQuad[L.idx(x, y, z) * 6 + f], w = q >= 0 ? of[q] ?? -1 : -1; if (w >= 0 && w < MAX_WIN) d[(x + nx * (y + ny * z)) * 4 + (f >> 1)] = w + 1; }
  wins.slice(0, MAX_WIN).forEach((w, i) => { const [a, b] = packWin(w); U.uWinA.value[i].fromArray(a); U.uWinB.value[i].fromArray(b); });
  return volume(d, nx, ny, nz, {});
}

/** A pane or grating that ends in the same plane as the post holding it ends inside the post instead: two faces in one plane flicker */
function tucked(o: Obb, all: Obb[]): Obb {
  const lo = [...o.aabb[0]], hi = [...o.aabb[1]]; if (!o.axis) return o;
  for (const p of all) if (p.kind === 'box') for (let a = 0; a < 3; a++) {
    const u = (a + 1) % 3, v = (a + 2) % 3, laps = (k: number) => Math.min(o.aabb[1][k], p.aabb[1][k]) - Math.max(o.aabb[0][k], p.aabb[0][k]) > 0.004; if (!laps(u) || !laps(v)) continue;
    const by = Math.min(0.02, o.half[a] * 0.4);
    if (Math.abs(p.aabb[1][a] - o.aabb[1][a]) < 0.015) hi[a] = Math.min(hi[a], p.aabb[1][a] - by); if (Math.abs(p.aabb[0][a] - o.aabb[0][a]) < 0.015) lo[a] = Math.max(lo[a], p.aabb[0][a] + by);
  }
  return { ...o, c: lo.map((x, i) => (x + hi[i]) / 2) as Vec3, half: lo.map((x, i) => (hi[i] - x) / 2) as Vec3 };
}
function boxGeometry(list: Obb[]): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], rect: number[] = [], idx: number[] = [];
  for (const o of list) for (let f = 0; f < 6; f++) {
    const a = f >> 1, s = f & 1 ? -1 : 1, u = a === 1 ? 0 : a === 0 ? 2 : 0, v = a === 1 ? 2 : 1, n = o.ax[a].map((x) => x * s), long = o.half[u] >= o.half[v], b = pos.length / 3;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      for (let k = 0; k < 3; k++) pos.push(o.c[k] + n[k] * o.half[a] + o.ax[u][k] * o.half[u] * i + o.ax[v][k] * o.half[v] * j); nor.push(...n);
      const x = (i + 1) * o.half[u], y = (j + 1) * o.half[v]; rect.push(...(long || a !== 1 ? [x, y, o.half[u] * 2, o.half[v] * 2] : [y, x, o.half[v] * 2, o.half[u] * 2]));
    }
    // winding: u x v must point along n
    const U1 = o.ax[u], V1 = o.ax[v], c = [U1[1] * V1[2] - U1[2] * V1[1], U1[2] * V1[0] - U1[0] * V1[2], U1[0] * V1[1] - U1[1] * V1[0]], ok = c[0] * n[0] + c[1] * n[1] + c[2] * n[2] > 0;
    idx.push(...(ok ? [b, b + 1, b + 2, b, b + 2, b + 3] : [b, b + 2, b + 1, b, b + 3, b + 2]));
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('aRect', new BufferAttribute(new Float32Array(rect), 4)); g.setIndex(idx); return g;
}

/**
 * Box with a level surface material for moving things (movers): pattern fixed to the object, lit by per-object SH like patchPropMaterial.
 * Origin = box centre. Rift openings are cut out of riftable materials.
 */
export function createSurfaceBox(size: Vec3, mat: Exclude<Mat, 'void'>, sh: { value: Vector3[] }, quality: Quality): Mesh<BufferGeometry, MeshStandardMaterial> {
  const plate = mat === 'brass' && current.look === 'meridian' && [...size].sort((a, b) => a - b)[1] > 1.25;
  const g = new BoxGeometry(...size), p = g.getAttribute('position'), n = g.getAttribute('normal'), tan = new Float32Array(p.count * 3), pat = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const N = [n.getX(i), n.getY(i), n.getZ(i)], T = Math.abs(N[1]) > 0.5 ? [1, 0, 0] : [N[2], 0, -N[0]], B = [N[1] * T[2] - N[2] * T[1], N[2] * T[0] - N[0] * T[2], N[0] * T[1] - N[1] * T[0]], P = [p.getX(i), p.getY(i), p.getZ(i)];
    const ext = (d: number[]) => (Math.abs(d[0]) * size[0] + Math.abs(d[1]) * size[1] + Math.abs(d[2]) * size[2]) / 2, dp = (d: number[]) => d[0] * P[0] + d[1] * P[1] + d[2] * P[2];
    tan.set(T, i * 3); const fit = (x: number, l: number) => (plate ? x / l * plateFields(l) : x); pat[i * 2] = fit(dp(T) + ext(T), ext(T) * 2); pat[i * 2 + 1] = fit(dp(B) + ext(B), ext(B) * 2);
  }
  g.setAttribute('aTan', new BufferAttribute(tan, 3)); g.setAttribute('aPat', new BufferAttribute(pat, 2)); g.setAttribute('aLm', new BufferAttribute(new Float32Array(p.count * 2), 2));
  return new Mesh(g, surfaceMaterial(plate ? 'plate' : mat, quality, sh));
}

/** log-average exposure and partial white balance (warm light is neutralised more than cool), from every 7th texel */
function normalise(r: BakeResult, act: ThemeDef['act']): { level01: number; gain: Vec3 } {
  let log = 0, n = 0; const c = [0, 0, 0], station = current.look === 'meridian'; // the station is a dark place with pools of light
  for (let i = 0; i < r.rgb.length; i += 21) { const l = 0.2126 * r.rgb[i] + 0.7152 * r.rgb[i + 1] + 0.0722 * r.rgb[i + 2]; if (!(l > 1e-3)) continue; log += Math.log(l); n++; for (let k = 0; k < 3; k++) c[k] += r.rgb[i + k]; }
  if (!n) return { level01: 1, gain: [1, 1, 1] };
  const lum = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], level01 = Math.min(8, Math.max(0.12, (station ? TONE[act].key : 1.4) / Math.exp(log / n))), wb = station ? (act === 3 ? 0.55 : 0.42) : c[0] > c[2] ? 0.6 : 0.25;
  return { level01, gain: c.map((v) => level01 * Math.max(v / lum, 0.2) ** -wb) as Vec3 };
}

export const createStatic: CreateStatic = async (level, def, quality) => {
  current.look = def.theme.look ?? 'bureau';
  const { mesh, r } = await light(level, def), group = new Group(), T = def.theme; group.name = 'static';
  // Like a camera: level brightness and (mostly) white balance are normalised here, so exposure 1 always gives luminous white panels
  // and props, probes and reflections share the same scale. theme.exposure stays an artistic knob on top.
  const { level01, gain } = normalise(r, T.act);
  for (let i = 0; i < r.rgb.length; i++) r.rgb[i] *= gain[i % 3]; for (let i = 0; i < r.probe.length; i++) r.probe[i] *= gain[i % 3];
  // a shoulder on the soft light, so that a skylit hall next to a lamp-lit corridor does not burn out. Sunlight comes on top of it
  const soft = current.look === 'meridian' ? (l: number) => 1.36 / (1 + 0.62 * l) : (l: number) => 1.31 / (1 + 0.22 * l), lum = (a: Float32Array, i: number) => 0.2126 * a[i] + 0.7152 * a[i + 1] + 0.0722 * a[i + 2];
  if (current.look !== 'ink') { for (let i = 0; i < r.rgb.length; i += 3) { const k = soft(lum(r.rgb, i)); for (let c = 0; c < 3; c++) r.rgb[i + c] *= k; } for (let i = 0; i < r.probe.length; i += 27) { const k = soft(lum(r.probe, i) * 0.886); for (let c = 0; c < 27; c++) r.probe[i + c] *= k; } }
  const tex = { light: lightTexture(r), sun: sunTexture(r), probe: probeTextures(r), room: roomVolumes(level, mesh) }, grid = new ProbeGrid(...r.pn, r.spacing, r.porigin, r.probe, r.pvalid);
  const [nx, ny, nz] = level.def.size, glow = srgb(T.glow.color).map((c, i) => c * gain[i]) as Vec3;
  let low = Infinity; for (const q of mesh.quads) low = Math.min(low, q.o[1]);
  fogUniforms.uFogColor.value.set(T.fog.color); fogUniforms.uFogDensity.value = T.fog.density; fogUniforms.uFogHeight.value.set(Number.isFinite(low) ? low : 0, 0.16, T.act === 3 ? 1.4 : 0.6); fogUniforms.uMeanLight.value = r.mean * level01;
  U.uLight.value = tex.light; U.uLightSize.value.set(r.W, r.H); [U.uProbe.value, U.uProbeCol.value] = tex.probe; [U.uVox.value, U.uGlowVox.value] = tex.room;
  U.uProbeMin.value.set(...r.porigin).subScalar(r.spacing / 2); U.uProbeInv.value.set(1 / (r.pn[0] * r.spacing), 1 / (r.pn[1] * r.spacing), 1 / (r.pn[2] * r.spacing));
  U.uGrid.value.set(nx, ny, nz); U.uOpen.value = level.def.openWorld ? 1 : 0; U.uGlow.value.setRGB(...glow).multiplyScalar(T.glow.intensity);
  U.uGlowShow.value.setRGB(...glow).multiplyScalar(Math.min(T.glow.intensity * Math.max(...glow), 3.4) / Math.max(...glow, 0.01));
  if (current.look === 'meridian') { // lamps are nearly white whatever the white balance does; gold belongs to light lines, brass and the sun
    const tone = TONE[T.act], g: Vec3 = tone.lamp, y = (c: Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b, l = y(U.uGlow.value); U.uGlowShow.value.setRGB(...g).multiplyScalar(3.2); U.uGlow.value.setRGB(...g); U.uLine.value.set(...tone.line, tone.lines); U.uLine2.value.set(...tone.line2); U.uGlow.value.multiplyScalar(l / y(U.uGlow.value)); const s = spaceOf(def).uniforms; U.uSpace.value = s.uSpace.value as CubeTexture; U.uFrame.value.copy(s.uFrame.value as Matrix3);
  }
  U.uSkyT.value.set(T.sky.top).multiplyScalar(T.sky.intensity); U.uSkyB.value.set(T.sky.bottom).multiplyScalar(T.sky.intensity); U.uRiftOn.value = 0;
  const al = ALBEDO[current.look]; [al.graphite, al.ceramic, al.graphiteFloor, al.brass].forEach((c, i) => U.uRoom.value[i].set(...c)); U.uMull.value.set(...MULLION[current.look]); U.uSunTex.value = tex.sun; const winVox = current.look === 'meridian' ? windowVolume(level, mesh) : null; U.uWinVox.value = winVox;
  if (T.sun) { U.uSunDir.value.set(...T.sun.dir).normalize(); U.uSunCol.value.set(...srgb(T.sun.color)).multiplyScalar(T.sun.intensity).multiply(new Vector3(...gain)); const c = U.uSunCol.value; if (current.look === 'meridian') c.multiply(new Vector3(...TONE[T.act].sun)); /* stronger where the sun falls than in what it bounces to */ c.multiplyScalar(Math.min(1, (current.look === 'meridian' ? 4.2 : 5.4) / Math.max(c.x, c.y, c.z))); } else U.uSunCol.value.set(0, 0, 0);
  const lit: MeshStandardMaterial[] = [];
  if (mesh.quads.some(isOpening)) { const o = new Mesh(openingGeometry(mesh), openingMaterial(def)); o.name = 'static-void'; o.matrixAutoUpdate = false; group.add(o); }
  // PLUMB's weight in the last chamber: every leaning or turned plate round its axis (the numbers are those of the level and of the shader `bob`)
  const bob = def.id === 'l18' ? (o: Obb) => o.kind === 'panel' && o.c[1] > 11.9 && o.c[1] < 51.3 && Math.hypot(o.c[0] - 34, o.c[2] - 34) < 11.6 : undefined;
  for (const [mat, g] of buildGroups(mesh, current.look === 'meridian', bob)) {
    if (mat === 'void') continue;
    const attrs = Object.entries({ position: [g.pos, 3], normal: [g.nor, 3], aTan: [g.tan, 3], aPat: [g.uv, 2], aLm: [g.lm, 2], aBack: [g.back, 1] } as const).map(([n, [v, s]]) => [n, new BufferAttribute(new Float32Array(v), s)] as const);
    const add = (idx: number[], dull: boolean) => { if (!idx.length) return; const geo = new BufferGeometry(); for (const [n, a] of attrs) geo.setAttribute(n, a); geo.setIndex(idx); const m = surfaceMaterial(mat, quality, undefined, dull), o = new Mesh(geo, m); o.name = 'static-' + mat; o.matrixAutoUpdate = false; lit.push(m); group.add(o); };
    // in the station only floors, brass and glass are polished enough to mirror the room
    if (current.look !== 'meridian' || mat === 'brass' || mat === 'trim') add(g.idx, false); else if (mat === 'plate' || mat === 'bob' || mat === 'glow') add(g.idx, true);
    else { const floor: number[] = [], rest: number[] = []; for (let i = 0; i < g.idx.length; i += 3) (g.nor[g.idx[i] * 3 + 1] > 0.5 ? floor : rest).push(g.idx[i], g.idx[i + 1], g.idx[i + 2]); add(floor, false); add(rest, true); }
  }
  if (quality !== 'low') { const o = createShafts(mesh, level, def); if (o) group.add(o); }
  for (const kind of ['grate', 'glass'] as const) {
    const list = mesh.obbs.filter((o) => o.kind === kind); if (!list.length) continue;
    const o = new Mesh(boxGeometry(list.map((o) => tucked(o, mesh.obbs))), kind === 'glass' ? glassMaterial(quality) : grateMaterial()); o.name = 'static-' + kind; o.renderOrder = kind === 'glass' ? 2 : 3; /* neither writes depth: a bar in front of glass must win, one behind it only loses a faint tint */ o.matrixAutoUpdate = false; group.add(o);
  }
  // the first camera of a frame is the player's, all others look through rifts: there reflections reach less far
  let main: object | null = null; if (current.look === 'meridian') for (const o of group.children) o.onBeforeRender = (_r, _s, cam) => { main ??= cam; U.uSteps.value = cam === main ? 32 : 14; };
  return {
    group,
    update(time, rifts) {
      main = null;
      U.uTime.value = time; U.uRiftOn.value = rifts.a.open && rifts.b.open ? 1 : 0;
      for (const [i, k] of (['a', 'b'] as const).entries()) {
        const s = rifts[k]; U.uRiftP.value[i].copy(s.pos); U.uRiftN.value[i].copy(s.normal); U.uRiftU.value[i].copy(s.up);
        const age = Math.min(1, Math.max(0, (time - s.bornAt) * 4)); U.uRiftGlow.value[i].set(...RIFT_COLOR[k]).multiplyScalar(s.open ? age * 0.6 : 0);
      }
    },
    probe(pos, out) { grid.sample(pos, out); },
    setEnvironment(env) { for (const m of lit) if (m.envMap !== env) { m.envMap = env; m.needsUpdate = true; } },
    dispose() {
      group.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as MeshStandardMaterial).dispose(); } });
      for (const t of [tex.light, tex.sun, ...tex.probe, ...tex.room, ...(winVox ? [winVox] : [])]) t.dispose();
    },
  };
};
