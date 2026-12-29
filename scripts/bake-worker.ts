import { parentPort, workerData } from 'node:worker_threads';
import { Baker, type Stage } from '../src/render/static/bake/core';

const { input, quality, buffers, counter } = workerData, b = new Baker(input, quality, (n) => new ArrayBuffer(n), buffers), next = new Int32Array(counter);
parentPort!.on('message', (s: Stage) => {
  const n = b.work(s).length; b.rays = 0; for (let i = Atomics.add(next, 0, 1); i < n; i = Atomics.add(next, 0, 1)) b.run(s, i);
  parentPort!.postMessage(b.rays);
});
parentPort!.postMessage(-1);
