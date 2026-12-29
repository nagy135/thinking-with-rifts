// One material for every solid prop. All parts live in a BatchedMesh; per-part data (ambient light, signal glow, clip plane,
// dissolve, highlight) sits in a small float texture, so a whole level of props is a single draw call per view.
import { FrontSide, Matrix3, MeshStandardMaterial, type DataTexture, type IUniform, type Side } from 'three';
import { FOG_PARS, SWING_PARS, fogUniforms } from '../static/probe';

/** texels per part in the data texture */
export const STRIDE = 16;
export const T_GLOW = 9, T_CLIP = 10, T_PARAM = 11, T_TINT = 12, T_RIM = 13;

export const clock: IUniform<number> = { value: 0 };
/** 0..1: a cube is being carried, so near things thin out around the crosshair and the player can aim past it */
export const peek: IUniform<number> = { value: 0 };

export interface PropMaterialOptions { glass?: boolean; /** normals are in camera space (viewmodel): this matrix turns them into world space */ viewSpace?: IUniform<Matrix3>; side?: Side }

export function propMaterial(data: IUniform<DataTexture | null>, o: PropMaterialOptions = {}): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ fog: false, side: o.side ?? FrontSide, transparent: !!o.glass, depthWrite: !o.glass });
  if (o.glass) m.premultipliedAlpha = true;
  m.customProgramCacheKey = () => `prop${o.glass ? 'G' : ''}${o.viewSpace ? 'V' : ''}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, fogUniforms); s.uniforms.uPart = data; s.uniforms.uClock = clock; s.uniforms.uPeek = peek;
    if (o.viewSpace) s.uniforms.uToWorld = o.viewSpace;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        ${SWING_PARS}
        attribute vec4 aCol; attribute vec4 aMat;
        varying vec4 vCol; varying vec4 vMat; flat varying int vPid; varying vec3 vWp; varying vec3 vOp;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vCol = aCol; vMat = aMat; vPid = int(getIndirectIndex(gl_DrawID)); vOp = position;
        vWp = (modelMatrix * (batchingMatrix * vec4(position, 1.0))).xyz;${o.viewSpace ? '' : '\n        if (uSwing.z != 0.0) gl_Position = projectionMatrix * viewMatrix * vec4(swung(vWp), 1.0);'}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform highp sampler2D uPart; uniform float uClock; uniform float uPeek;
        ${o.viewSpace ? 'uniform mat3 uToWorld;' : ''}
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
        ${o.viewSpace ? '' : `if (uPeek > 0. && vViewPosition.z < 2.6) { float k = uPeek * smoothstep(.2, .11, length(vViewPosition.xy) / vViewPosition.z);
          if (k > 0. && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) < k * .94) discard; }`}
        float burn = 0.;
        if (pPar.y > 0.) { float n = vnoise(vWp * 9.) * .7 + vnoise(vWp * 27.) * .3; float e = n - pPar.y * 1.15 + .08; if (e < 0.) discard; burn = smoothstep(.12, 0., e); }`)
      .replace('#include <color_fragment>', `diffuseColor.rgb = vCol.rgb * vCol.rgb * mix(vec3(1.), pTint.rgb, pTint.a);`)
      .replace('#include <roughnessmap_fragment>', `float grain = vnoise(vOp * 38.) * .5 + vnoise(vOp * 9.) * .5;
        float roughnessFactor = clamp(vMat.x * (.86 + .28 * grain), .05, 1.);`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor = vMat.y;`)
      .replace('#include <emissivemap_fragment>', `
        float sig = vMat.z;
        if (pPar.z < 1.) { float a = atan(vOp.x, vOp.y) / 6.2831853; a = fract(a + 1.); sig *= mix(.06, 1., step(a, pPar.z)); }
        totalEmissiveRadiance = pGlow.rgb * (pGlow.a * .5) * sig + diffuseColor.rgb * vMat.w * 6.;
        diffuseColor.rgb *= 1. - .8 * sig;`)
      .replace('#include <lights_fragment_maps>', `
        vec3 sh[9]; for (int i = 0; i < 9; i++) sh[i] = part(i).rgb;
        float ao = vCol.a;
        vec3 wn = toWorld(normal), wv = toWorld(normalize(vViewPosition)), wr = reflect(-wv, wn);
        irradiance += shIrr(wn, sh) * ao${o.viewSpace ? ' * (.62 + .3 * wn.y + .12 * normal.x)' : ''};
        // procedural studio reflections: long soft boxes overhead, dark floor line; keeps metals alive without an env map per room
        float gl = 1. - vMat.x;
        float el = wr.y, az = atan(wr.x, wr.z);
        float box = smoothstep(.25, .45, el) * smoothstep(.95, .7, el) * smoothstep(.1, .45, abs(sin(az * 2. + .5)));
        float band = smoothstep(-.12, .06, el) * smoothstep(.22, .06, el);
        float stud = mix(1., .55 + 1.7 * box + .5 * band - .35 * smoothstep(0., -.5, el), gl);
        float so = clamp(pow(clamp(dot(wn, wv), 0., 1.) + ao, exp2(-16. * vMat.x - 1.)) - 1. + ao, 0., 1.);
        vec3 refl = shRad(wr, sh) * stud;
        #ifdef USE_ENVMAP
          refl = mix(refl, getIBLRadiance(geometryViewDir, geometryNormal, material.roughness) * clamp(lum3(shIrr(wr, sh)) / max(uMeanLight, 1e-3), 0., 1.6), .5);
        #endif
        radiance += refl * so;
        // highlight from the dominant probe direction
        vec3 L1 = vec3(dot(sh[3], vec3(.3, .6, .1)), dot(sh[1], vec3(.3, .6, .1)), dot(sh[2], vec3(.3, .6, .1)));
        float l1 = length(L1);
        if (l1 > 1e-4) { vec3 L = L1 / l1, H = normalize(L + wv); float nl = max(dot(wn, L), 0.), nh = max(dot(wn, H), 0.), a2 = pow(max(vMat.x, .16), 4.);
          float D = a2 / (3.14159 * pow(nh * nh * (a2 - 1.) + 1., 2.));
          vec3 F0 = mix(vec3(.04), diffuseColor.rgb, vMat.y), F = F0 + (1. - F0) * pow(1. - max(dot(H, wv), 0.), 5.);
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
