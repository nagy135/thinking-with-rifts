// Outlines for the `ink` look, without a second geometry pass.
//
// Every opaque surface leaves a code in the alpha channel of the HDR target, which nothing else uses. Pixels take turns like a
// chessboard: one half stores which way the surface faces, the other how far away it is. Along any smooth surface, flat or round and
// however it is tiled, both change evenly or not at all; EDGE takes the even part away and what is left is a real crease or
// silhouette. Views through rifts write into the same target and need nothing special.
// Transparent things must not touch the code: `writeCode(gl, false)` closes the channel after the opaque part of each view.
import { BufferAttribute, BufferGeometry, Mesh, ShaderChunk, ShaderMaterial, type MeshStandardMaterial, type Object3D, type WebGLRenderer } from 'three';

/** what paints nothing in particular (sky, unlit helpers) leaves 1.0 */
export const EDGE_CODE = /* glsl */`
  float edgeCode(float facing, float z) {
    float far = 1.0 / (1.0 + z * z / 2500.0); // lines thin out with distance instead of clotting
    return mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 0.5 ? facing * far : log2(z + 0.1) * far;
  }`;

const TAG = '/* edge code */';
/** Solid things all use MeshStandardMaterial; teach its last chunk to write the code. Harmless in the other looks. */
export function installEdgeCode() {
  if (ShaderChunk.dithering_fragment.includes(TAG)) return;
  ShaderChunk.dithering_fragment += /* glsl */`
${TAG}
#if defined( OPAQUE ) && defined( STANDARD ) && ! defined( NO_EDGE )
  { float eZ = length(vViewPosition), eF = dot((vec4(nonPerturbedNormal, 0.0) * viewMatrix).xyz, vec3(0.6, 3.0, 4.3)); // weights: no two axes or 45 degree tilts look alike
    gl_FragColor.a = (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 0.5 ? eF : log2(eZ + 0.1)) / (1.0 + eZ * eZ / 2500.0); }
#endif
`;
}

/** The station marks its windows in alpha instead (0 = view, 1 = everything else; see static/shafts.ts), so its solid things leave the code out. Call before the first compile. */
export function dropEdgeCode(scene: Object3D) { scene.traverse((o) => { for (const m of [(o as Mesh).material ?? []].flat()) if ((m as MeshStandardMaterial).isMeshStandardMaterial) (m.defines ??= {}).NO_EDGE = ''; }); }

export function writeCode(gl: WebGLRenderer, on: boolean) { gl.state.buffers.color.setMask(true); gl.getContext().colorMask(true, true, true, on); }

/** An object that sorts before every transparent one, draws nothing and closes the code channel (for scenes without a rift hook). */
export function codeGate(gl: WebGLRenderer): Mesh {
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(9), 3)); g.setDrawRange(0, 0);
  const m = new Mesh(g, new ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, toneMapped: false })); m.frustumCulled = false; m.renderOrder = -1e9; m.onBeforeRender = () => writeCode(gl, false); return m;
}

/** r = line, g = belongs to a rift */
export const EDGE = /* glsl */`
  uniform sampler2D tSrc; uniform vec2 uLast;
  float A(ivec2 o) { // mirrored at the border: clamping would land on the other colour of the chessboard
    ivec2 q = abs(ivec2(gl_FragCoord.xy) + o), last = ivec2(uLast); return texelFetch(tSrc, last - abs(last - q), 0).a;
  }
  /** Step across this pixel along o, without the slope that goes on at both sides. Where the edge cuts through a neighbour, the resolved
      code tells how far: the share of the full step (seen two pixels further out) becomes the share of line, so lines keep their width
      and do not crawl. x = share, y = full step */
  vec2 across(ivec2 o, inout float low) {
    float p = A(o), q = A(-o); low = min(low, min(p, q)); if (abs(p - q) < 0.01) return vec2(0.0); // most of the picture
    float P = A(o * 3), Q = A(-o * 3), up = sign(p - q), slope = max(0.0, min(abs(p - q), min((P - p) * up, (q - Q) * up))), d = abs(p - q) - slope;
    float full = max(d, max(abs(P - q), abs(p - Q)) - 2.0 * slope); return vec2(d / max(full, 1e-4), full);
  }
  float line(vec2 a, vec2 b, float lo, float hi) { return max(a.x * smoothstep(lo, hi, a.y), b.x * smoothstep(lo, hi, b.y)); }
  void main() {
    float c = A(ivec2(0)), low = c;
    // on a chessboard the four direct neighbours hold one kind of code and the four diagonal ones the other
    vec2 n = across(ivec2(0, 1), low), e = across(ivec2(1, 0), low), ne = across(ivec2(1, 1), low), nw = across(ivec2(-1, 1), low);
    bool even = mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 0.5;
    float facing = even ? line(ne, nw, 0.22, 0.5) : line(n, e, 0.22, 0.5), dist = even ? line(n, e, 0.07, 0.16) : line(ne, nw, 0.07, 0.16), line = max(facing, dist);
    // rift rings get one keyline around them and none inside: it keeps coral apart from the vermilion next to it
    gl_FragColor = vec4(low < -6.0 ? smoothstep(-8.0, -2.0, c) : line, smoothstep(-3.0, -20.0, c), 0.0, 1.0);
  }`;
