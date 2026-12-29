// Private server for the harness: no live reload and no late dependency discovery, so edits elsewhere in the shared checkout cannot disturb a run.
import { defineConfig } from 'vite';
export default defineConfig({
  root: process.cwd(), cacheDir: '.cache/view-vite', server: { hmr: false },
  optimizeDeps: { noDiscovery: true, include: ['three', '@dimforge/rapier3d-compat', 'three/examples/jsm/loaders/GLTFLoader.js', 'three/examples/jsm/libs/meshopt_decoder.module.js', 'three/examples/jsm/utils/BufferGeometryUtils.js'] },
});
