// One material for every solid prop. All parts live in a BatchedMesh; per-part data (ambient light, signal glow, clip plane,
// dissolve, highlight) sits in a small float texture, so a whole level of props is a single draw call per view.
import { FrontSide, Matrix3, MeshStandardMaterial, Vector4, type DataTexture, type IUniform, type Side } from 'three';
import { BACK_STEP, FOG_PARS, SWING_PARS, fogUniforms } from '../static/probe';

/** texels per part in the data texture */
export const STRIDE = 16;
export const T_GLOW = 9, T_CLIP = 10, T_PARAM = 11, T_TINT = 12, T_RIM = 13;

export const clock: IUniform<number> = { value: 0 };
/** 0..1: a cube is being carried, so near things thin out around the crosshair and the player can aim past it */
export const peek: IUniform<number> = { value: 0 };
/** centre of the carried cube as the player's eye sees it (view space); w = 1: the station's cube, of which only edges and corners stay */
export const heldAt: IUniform<Vector4> = { value: new Vector4() };

export interface PropMaterialOptions { glass?: boolean; /** normals are in camera space (viewmodel): this matrix turns them into world space */ viewSpace?: IUniform<Matrix3>; side?: Side }

export function propMaterial(data: IUniform<DataTexture | null>, o: PropMaterialOptions = {}): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ fog: false, side: o.side ?? FrontSide, transparent: !!o.glass, depthWrite: !o.glass });
  if (o.glass) m.premultipliedAlpha = true;
  m.customProgramCacheKey = () => `prop${o.glass ? 'G' : ''}${o.viewSpace ? 'V' : ''}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, fogUniforms); s.uniforms.uPart = data; s.uniforms.uClock = clock; s.uniforms.uPeek = peek; s.uniforms.uHeld = heldAt;
    if (o.viewSpace) s.uniforms.uToWorld = o.viewSpace;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        ${SWING_PARS}
        attribute vec4 aCol; attribute vec4 aMat;
        varying vec4 vCol; varying vec4 vMat; flat varying int vPid; varying vec3 vWp; varying vec3 vOp;${o.viewSpace ? '' : ' uniform vec4 uHeld; flat varying float vHeld;'}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vCol = aCol; vMat = aMat; vPid = int(getIndirectIndex(gl_DrawID)); vOp = position;
        vWp = (modelMatrix * (batchingMatrix * vec4(position, 1.0))).xyz;${o.viewSpace ? '' : '\n        vHeld = uHeld.w > 0. && distance((modelViewMatrix * (batchingMatrix * vec4(0., 0., 0., 1.))).xyz, uHeld.xyz) < .12 ? 1. : 0.;\n        if (uSwing.z != 0.0) gl_Position = projectionMatrix * viewMatrix * vec4(swung(vWp), 1.0);\n        // trim laid flush into a darker part must win: the darker, the further back in depth\n        { float hi = max(aCol.r, max(aCol.g, aCol.b)); gl_Position.z += (hi < .075 ? 1.5 : hi < .2 ? 1. : hi < .5 ? .5 : 0.) * ' + BACK_STEP + ' * gl_Position.w; }'}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform highp sampler2D uPart; uniform float uClock; uniform float uPeek;
        ${o.viewSpace ? 'uniform mat3 uToWorld;' : 'flat varying float vHeld; uniform vec4 uHeld;'}
        varying vec4 vCol; varying vec4 vMat; flat varying int vPid; varying vec3 vWp; varying vec3 vOp;
        ${FOG_PARS}
        vec4 part(int i) { return texelFetch(uPart, ivec2(i, vPid), 0); }
        vec3 toWorld(vec3 n) { return ${o.viewSpace ? 'uToWorld * n' : 'normalize((vec4(n, 0.0) * viewMatrix).xyz)'}; }
        float h31(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
        float vnoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
        // irradiance (cosine lobe, times pi) and a softly windowed radiance from the local SH probe
        vec3 shIrr(vec3 n, vec3 c[9]) {
          vec3 r = c[0] * 0.886227 + 2. * 0.511664 * (c[1] * n.y + c[2] * n.z + c[3] * n.x);
          r += 2. * 0.429043 * (c[4] * n.x * n.y + c[5] * n.y * n.z + c[7] * n.x * n.z);
          r += c[6] * (0.743125 * n.z * n.z - 0.247708) + c[8] * 0.429043 * (n.x * n.x - n.y * n.y);
          return max(r, vec3(0.)); }
        vec3 shRad(vec3 n, vec3 c[9]) {
          vec3 r = c[0] * 0.2821 + 0.4886 * .85 * (c[1] * n.y + c[2] * n.z + c[3] * n.x);
          r += .6 * (1.0925 * (c[4] * n.x * n.y + c[5] * n.y * n.z + c[7] * n.x * n.z) + c[6] * 0.3154 * (3. * n.z * n.z - 1.) + c[8] * 0.5463 * (n.x * n.x - n.y * n.y));
          return max(r, vec3(0.)); }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        vec4 pClip = part(${T_CLIP}), pPar = part(${T_PARAM}), pGlow = part(${T_GLOW}), pTint = part(${T_TINT});
        if (dot(vWp, pClip.xyz) + pClip.w < 0.) discard;
        float cage = 0.;
        ${o.viewSpace ? '' : `if (uPeek > 0. && vViewPosition.z < 2.6) { float gone = 0.;
          if (vHeld > .5) { vec3 h = abs(vOp); float mid = h.x + h.y + h.z - max(h.x, max(h.y, h.z)) - min(h.x, min(h.y, h.z)), low = min(h.x, min(h.y, h.z)); // a cage: corner blocks, light seams, the outer edge of the frame and what hangs inside
            float top = max(h.x, max(h.y, h.z)), thin = mix(.1, .014, smoothstep(.0, .2, -uHeld.z - vViewPosition.z)); // bars near the eye are thinner
            bool bar = mid > .355 && top - mid < thin;
            cage = bar && low < .27 && vMat.z < .3 ? 1. : 0.; gone = (top < .3 && mid < .262) || low > .268 || bar ? 0. : smoothstep(.1, .7, uPeek); }
          else gone = uPeek * .94 * smoothstep(.2, .11, length(vViewPosition.xy) / vViewPosition.z);
          if (gone > 0. && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) < gone) discard; }`}
        float burn = 0.;
        if (pPar.y > 0.) { float n = vnoise(vWp * 9.) * .7 + vnoise(vWp * 27.) * .3; float e = n - pPar.y * 1.15 + .08; if (e < 0.) discard; burn = smoothstep(.12, 0., e); }`)
      .replace('#include <color_fragment>', `diffuseColor.rgb = vCol.rgb * vCol.rgb * mix(vec3(1.), pTint.rgb, pTint.a);
        // surface patterns (looks.ts PAT); q is in centimetres on the tool, in decimetres on furniture
        float mw = floor(vMat.w * 255. + .5), pat = floor(mw / 16.), emi = (mw - pat * 16.) / 15., mRough = vMat.x, mMetal = vMat.y, bump = 0.; vec3 pq = vOp * ${o.viewSpace ? '100.' : '10.'};
        if (pat > .5) {
          if (pat < 2.5) { vec3 g = pat < 1.5 ? pq * vec3(3.2, .28, 3.2) : pq * vec3(.28, 3.2, 3.2); float n = vnoise(g + vnoise(pq * .5) * 2.4), l = vnoise(g * 4.7); diffuseColor.rgb *= .5 + .85 * n * (.7 + .6 * l); mRough *= .85 + .4 * l; }
          else if (pat < 3.5) { float n = vnoise(pq * 7.), c = vnoise(pq * 1.1); bump = (n * .6 + vnoise(pq * 15.) * .4) * .010 + c * .03; diffuseColor.rgb *= .8 + .3 * c + .12 * n; mRough *= .85 + .3 * n; }
          else if (pat < 4.5) { float n = vnoise(pq * vec3(9.)), c = vnoise(pq * 24.); bump = n * .03; diffuseColor.rgb *= .55 + .6 * n + .35 * c; }
          else if (pat < 5.5) { float n = vnoise(pq * 1.3) * .55 + vnoise(pq * 4.1) * .3 + vnoise(pq * 12.) * .15; float w = smoothstep(.69, .74, n); diffuseColor.rgb *= .78 + .4 * vnoise(pq * .8 + 7.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.30, .17, .06), w * .9); mMetal = mix(mMetal, .8, w); mRough = mix(mRough * (.8 + .5 * n), .5, w); bump = -w * .012; }
          else if (pat < 6.5) { float n = vnoise(pq * 2.2) * .5 + vnoise(pq * 9.) * .5, d = smoothstep(.48, .85, n) * .7 + smoothstep(.7, .3, vCol.a) * .8; diffuseColor.rgb *= mix(vec3(1.1), vec3(.45, .38, .30), clamp(d * .75, 0., 1.)); mRough = clamp(mRough + d * .2, .05, 1.); }
          else if (pat > 7.5) { float w = vnoise(pq * .55) * 2.2 + vnoise(pq * 1.7) * .6, a = abs(vnoise(pq * vec3(.42, .31, .42) + w) - .5), b = abs(vnoise(pq * vec3(.7, .95, .7) - w * .8 + 9.) - .5); diffuseColor.rgb *= .94 + .1 * vnoise(pq * .9); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.34, .31, .30), smoothstep(.035, .0, a) * .5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.52, .34, .15), smoothstep(.018, .0, b) * .55); }
          else { mRough *= .75 + .5 * vnoise(pq * vec3(14., 14., .6)); }
        }`)
      .replace('#include <roughnessmap_fragment>', `if (cage > 0.) { float g = smoothstep(.1, .7, uPeek); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .36, .12), g); mMetal = mix(mMetal, 1., g); mRough = mix(mRough, .28, g); }
        float grain = vnoise(vOp * 38.) * .5 + vnoise(vOp * 9.) * .5;
        float roughnessFactor = clamp(mRough * (.86 + .28 * grain), .05, 1.);`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor = mMetal;`)
      .replace('#include <normal_fragment_maps>', `if (bump != 0. || pat > 2.5) { vec3 sx = dFdx(vViewPosition), sy = dFdy(vViewPosition); float unit = ${o.viewSpace ? '.01' : '.1'}; vec2 dh = vec2(dFdx(bump), dFdy(bump)) * unit;
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec3 gr = sign(det) * (dh.x * r1 + dh.y * r2); normal = normalize(abs(det) * normal + gr * smoothstep(.0, 1., 1. - length(fwidth(pq)) * 3.)); }`)
      .replace('#include <emissivemap_fragment>', `
        float sig = vMat.z;
        if (pPar.z < 1.) { float a = atan(vOp.x, vOp.y) / 6.2831853; a = fract(a + 1.); sig *= mix(.06, 1., step(a, pPar.z)); }
        totalEmissiveRadiance = pGlow.rgb * (pGlow.a * .5) * sig + diffuseColor.rgb * (emi * 6. + cage * .22 * smoothstep(.1, .7, uPeek));
        diffuseColor.rgb *= 1. - .8 * sig;`)
      .replace('#include <lights_fragment_maps>', `
        vec3 sh[9]; for (int i = 0; i < 9; i++) sh[i] = part(i).rgb;
        float ao = vCol.a;
        vec3 wn = toWorld(normal), wv = toWorld(normalize(vViewPosition)), wr = reflect(-wv, wn);
        irradiance += shIrr(wn, sh) * ao${o.viewSpace ? ' * (.62 + .3 * wn.y + .12 * normal.x)' : ''};
        // procedural studio reflections: long soft boxes overhead, dark floor line; keeps metals alive without an env map per room
        float gl = 1. - mRough;
        float el = wr.y, az = atan(wr.x, wr.z);
        float box = smoothstep(.25, .45, el) * smoothstep(.95, .7, el) * smoothstep(.1, .45, abs(sin(az * 2. + .5)));
        float band = smoothstep(-.12, .06, el) * smoothstep(.22, .06, el);
        float stud = mix(1., .55 + 1.7 * box + .5 * band - .35 * smoothstep(0., -.5, el), gl);
        float so = clamp(pow(clamp(dot(wn, wv), 0., 1.) + ao, exp2(-16. * mRough - 1.)) - 1. + ao, 0., 1.);
        vec3 refl = shRad(wr, sh) * stud;
        #ifdef USE_ENVMAP
          refl = mix(refl, getIBLRadiance(geometryViewDir, geometryNormal, material.roughness) * clamp(lum3(shIrr(wr, sh)) / max(uMeanLight, 1e-3), 0., 1.6), .5);
        #endif
${o.viewSpace ? '        refl *= 1.35; refl += shIrr(vec3(0., 1., 0.), sh) * .09 * smoothstep(-.4, .5, wr.y);\n' : ''}        radiance += refl * so;
        // highlight from the dominant probe direction
        vec3 L1 = vec3(dot(sh[3], vec3(.3, .6, .1)), dot(sh[1], vec3(.3, .6, .1)), dot(sh[2], vec3(.3, .6, .1)));
        float l1 = length(L1);
        if (l1 > 1e-4) { vec3 L = L1 / l1, H = normalize(L + wv); float nl = max(dot(wn, L), 0.), nh = max(dot(wn, H), 0.), a2 = pow(max(mRough, .16), 4.);
          float D = a2 / (3.14159 * pow(nh * nh * (a2 - 1.) + 1., 2.));
          vec3 F0 = mix(vec3(.04), diffuseColor.rgb, mMetal), F = F0 + (1. - F0) * pow(1. - max(dot(H, wv), 0.), 5.);
          reflectedLight.directSpecular += min(D * .25, 6.) * F * nl * ao * sh[0] * min(l1 / (dot(sh[0], vec3(.3, .6, .1)) + 1e-4), 1.) * 1.4; }`)
      .replace('#include <opaque_fragment>', `
        float fres = pow(1. - clamp(dot(wn, wv), 0., 1.), 3.);
        vec4 pRim = part(${T_RIM});
        outgoingLight += pRim.rgb * (pPar.x * (.05 + 1.1 * fres));
        outgoingLight += burn * pRim.rgb * 5.;
        ${o.glass ? `diffuseColor.a = clamp(.16 + .75 * fres + sig * .75 + dot(totalSpecular, vec3(.3)), 0., 1.); outgoingLight /= max(diffuseColor.a, .1) * 1.6;` : ''}
        ${o.viewSpace ? '' : 'outgoingLight = applyFog(outgoingLight, vWp);'}
        #include <opaque_fragment>`);
  };
  return m;
}
