// Reflections: the static world seen from an open spot near the spawn, prefiltered for rough and smooth materials.
import { CubeCamera, HalfFloatType, PMREMGenerator, Vector3, WebGLCubeRenderTarget, type Scene, type WebGLRenderer, type WebGLRenderTarget } from 'three';
import type { LevelBuilder } from '../../level/builder';

/** Drifts from the spawn eye towards the middle of the room around it. */
export function openSpot(level: LevelBuilder, from: Vector3, out = new Vector3()): Vector3 {
  out.copy(from);
  const free = (x: number, y: number, z: number, dx: number, dy: number, dz: number) => { let n = 0; while (n < 24 && !level.isSolid(Math.floor(x + dx * (n + 1)), Math.floor(y + dy * (n + 1)), Math.floor(z + dz * (n + 1)))) n++; return n; };
  for (let k = 0; k < 2; k++) {
    out.x += (free(out.x, out.y, out.z, 1, 0, 0) - free(out.x, out.y, out.z, -1, 0, 0)) / 2;
    out.z += (free(out.x, out.y, out.z, 0, 0, 1) - free(out.x, out.y, out.z, 0, 0, -1)) / 2;
    out.y += (free(out.x, out.y, out.z, 0, 1, 0) - free(out.x, out.y, out.z, 0, -1, 0)) / 2;
  }
  if (level.isSolid(Math.floor(out.x), Math.floor(out.y), Math.floor(out.z))) out.copy(from);
  return out;
}

/** The caller hides what must not appear in reflections. Dispose the returned target with the level. */
export function captureEnvironment(gl: WebGLRenderer, scene: Scene, at: Vector3): WebGLRenderTarget {
  const cube = new WebGLCubeRenderTarget(256, { type: HalfFloatType, generateMipmaps: false }), cam = new CubeCamera(0.1, 400, cube), auto = gl.autoClear;
  cam.position.copy(at); cam.updateMatrixWorld(true); gl.autoClear = true; cam.update(gl, scene); gl.autoClear = auto;
  const pm = new PMREMGenerator(gl), rt = pm.fromCubemap(cube.texture); pm.dispose(); cube.dispose(); gl.setRenderTarget(null);
  return rt;
}
