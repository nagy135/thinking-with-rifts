// Compresses a GLB from Blender: 8-bit normals and colours, meshopt streams for everything. usage: node pack.mjs in.glb out.glb
// The result is a standard glTF (EXT_meshopt_compression, KHR_mesh_quantization); GLTFLoader reads it with the meshopt decoder.
import fs from 'node:fs';
import { MeshoptEncoder as E, MeshoptSimplifier as S } from 'meshoptimizer';
await E.ready; await S.ready;
// Lighter versions of every part: shorter index lists over the same vertices, appended to the full one. extras.lod = [[first index, count, error in metres], ...]
const LOD = [.003, .012, .045]; let full = 0, light = 0;
const [, , src, dst] = process.argv, b = fs.readFileSync(src), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n);
const chunks = [], views = []; let at = 0, plain = 0;
const push = (data, count, stride, mode, filter) => {
  const enc = E.encodeGltfBuffer(data, count, stride, mode), pad = (4 - enc.length % 4) % 4;
  views.push({ buffer: 1, byteOffset: plain, byteLength: count * stride, ...(mode === 'ATTRIBUTES' ? { byteStride: stride, target: 34962 } : { target: 34963 }), extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: at, byteLength: enc.length, byteStride: stride, count, mode, ...(filter ? { filter } : {}) } } });
  chunks.push(Buffer.from(enc), Buffer.alloc(pad)); at += enc.length + pad; plain += Math.ceil(count * stride / 4) * 4; return views.length - 1;
};
const CT = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, NC = { SCALAR: 1, VEC3: 3, VEC4: 4 };
const read = (a) => { const v = j.bufferViews[a.bufferView], T = CT[a.componentType], len = a.count * NC[a.type], o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0); return new T(bin.buffer.slice(bin.byteOffset + o, bin.byteOffset + o + len * T.BYTES_PER_ELEMENT)); };
const acc = [];
for (const m of j.meshes) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of m.primitives) { const a = j.accessors[p.attributes.POSITION]; for (let q = 0; q < 3; q++) { lo[q] = Math.min(lo[q], a.min[q]); hi[q] = Math.max(hi[q], a.max[q]); } }
const radius = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2;
for (const p of m.primitives) {
  const A = p.attributes, P = j.accessors[A.POSITION], pos = read(P), nor = read(j.accessors[A.NORMAL]), ca = A.COLOR_0 !== undefined ? j.accessors[A.COLOR_0] : null, col = ca && read(ca), cs = ca ? NC[ca.type] : 0, scale = ca ? { 5121: 1, 5123: 1 / 257, 5126: 255 }[ca.componentType] : 1;
  const idx = Uint32Array.from(read(j.accessors[p.indices])), [remap, unique] = E.reorderMesh(idx, true, true), cnt = unique;
  const p2 = new Float32Array(cnt * 3), n2 = new Float32Array(cnt * 4), c2 = new Uint8Array(cnt * 4).fill(255);
  for (let i = 0; i < P.count; i++) { const k = remap[i]; if (k === 0xffffffff) continue; for (let q = 0; q < 3; q++) { p2[k * 3 + q] = pos[i * 3 + q]; n2[k * 4 + q] = nor[i * 3 + q]; if (col) c2[k * 4 + q] = Math.round(col[i * cs + q] * scale); } }
  const add = (o) => acc.push(o) - 1;
  p.attributes = {
    POSITION: add({ bufferView: push(E.encodeFilterExp(p2, cnt, 12, 14), cnt, 12, 'ATTRIBUTES', 'EXPONENTIAL'), componentType: 5126, count: cnt, type: 'VEC3', min: P.min, max: P.max }),
    NORMAL: add({ bufferView: push(E.encodeFilterOct(n2, cnt, 4, 8), cnt, 4, 'ATTRIBUTES', 'OCTAHEDRAL'), componentType: 5120, normalized: true, count: cnt, type: 'VEC3' }),
    ...(col ? { COLOR_0: add({ bufferView: push(c2, cnt, 4, 'ATTRIBUTES'), componentType: 5121, normalized: true, count: cnt, type: 'VEC4' }) } : {}),
  };
  const lod = [[0, idx.length, 0]], lists = [idx]; let total = idx.length; const n3 = new Float32Array(cnt * 3); for (let i = 0; i < cnt; i++) for (let q = 0; q < 3; q++) n3[i * 3 + q] = n2[i * 4 + q];
  for (const e of LOD) {
    const [r] = S.simplifyWithAttributes(idx, p2, 3, n3, 3, [.2, .2, .2], null, 0, e * radius / S.getScale(p2, 3), ['Prune']), last = lod.at(-1);
    if (r.length > last[1] * .8) lod.push([last[0], last[1], e * radius]); else { const o = Uint32Array.from(r); lod.push([total, o.length, e * radius]); lists.push(o); total += o.length; }
  }
  full += idx.length / 3; light += lod[2][1] / 3; p.extras = { ...p.extras, lod }; const all = new Uint32Array(total); { let o = 0; for (const l of lists) { all.set(l, o); o += l.length; } }
  const small = cnt < 65535, ix = small ? Uint16Array.from(all) : all; p.indices = add({ bufferView: push(new Uint8Array(ix.buffer), ix.length, small ? 2 : 4, 'TRIANGLES'), componentType: small ? 5123 : 5125, count: ix.length, type: 'SCALAR' });
} }
j.accessors = acc; j.bufferViews = views; j.buffers = [{ byteLength: at }, { byteLength: plain, extensions: { EXT_meshopt_compression: { fallback: true } } }];
j.extensionsUsed = j.extensionsRequired = ['EXT_meshopt_compression', 'KHR_mesh_quantization'];
const js = Buffer.from(JSON.stringify(j)), jp = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]), h = Buffer.alloc(20), h2 = Buffer.alloc(8);
h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + jp.length + at, 8); h.writeUInt32LE(jp.length, 12); h.writeUInt32LE(0x4e4f534a, 16); h2.writeUInt32LE(at, 0); h2.writeUInt32LE(0x004e4942, 4);
fs.writeFileSync(dst, Buffer.concat([h, jp, h2, ...chunks])); console.log(`KIT packed ${dst.split('/').pop()} ${b.length >> 10} -> ${fs.statSync(dst).size >> 10} kB, ${Math.round(full / 1000)}k tris, second light version ${Math.round(light / 1000)}k`);
