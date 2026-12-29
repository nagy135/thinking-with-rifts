// Numeric checks of the path solver: walls, doors, rifts, panning, room size.
import { Quaternion } from 'three';
import { Space, blocked } from '../../src/audio/space';
import { V, fakeWorld, place } from './fake';

let bad = 0;
const ok = (name: string, x: boolean, info: unknown = '') => { console.log(x ? 'ok  ' : 'FAIL', name, info); if (!x) bad++; };
const w = fakeWorld(1, [{ type: 'door', id: 'door', box: { min: [12, 2, 9.8], max: [14, 5, 10.2] }, through: 'z', when: 'x' }], (b) => { b.carve([4, 2, 2], [24, 9, 10]); b.carve([12, 2, 10], [14, 5, 11]); b.carve([4, 2, 11], [24, 9, 20]); b.carve([34, 2, 34], [54, 22, 54]); });
const s = new Space(); w.player.eye.set(13, 3.6, 6); s.setWorld(w);
const show = () => ({ direct: +s.direct.dist.toFixed(2), block: s.direct.block, via: s.via.dist > 1e8 ? '-' : +s.via.dist.toFixed(2), viaBlock: +s.via.block.toFixed(2), mix: +s.mix.toFixed(2), pan: +(s.mix > 0.5 ? s.via : s.direct).pan.toFixed(2) });
s.solve(V(18, 3.6, 6)); ok('clear, right ear', s.direct.block === 0 && s.direct.pan > 0.8, show());
s.solve(V(8, 3.6, 6)); ok('left ear', s.direct.pan < -0.8, show());
ok('ray through rock', blocked(w, 6, 3, 6, 6, 3, 15) > 0); ok('ray through doorway', blocked(w, 13, 3, 6, 13, 3, 15) === 0);
s.solve(V(13, 3.6, 15)); ok('closed door muffles', s.direct.block > 0.4, show());
w.entities.get('door')!.t = 1; s.solve(V(13, 3.6, 15)); ok('open door does not', s.direct.block === 0, show());
ok('mount on a wall is not blocked by its own wall', (s.solve(V(24, 3.6, 6)), s.direct.block === 0), show());
const small = s.size; w.player.eye.set(44, 10, 44); s.setWorld(w); ok('big room measures bigger', s.size > small * 1.8, [small.toFixed(1), s.size.toFixed(1)]);
// source in the first hall, ear in the far hall
const src = V(14, 3.4, 5); w.player.eye.set(37, 3.6, 40); w.player.view = new Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI / 2); s.setWorld(w);
s.solve(src); ok('far away without rifts', s.mix === 0 && s.direct.dist > 30 && s.direct.block === 1, show());
place(w, 'a', V(14, 3.4, 2), V(0, 0, 1)); place(w, 'b', V(34, 3.4, 40), V(1, 0, 0));
s.solve(src); ok('near through the rift', s.mix > 0.99 && Math.abs(s.via.dist - 6) < 0.5 && s.via.block < 0.1 && Math.abs(s.via.pan) < 0.2, show());
w.player.eye.set(35, 3.6, 46); s.listen(0); s.solve(src); ok('bent around the rim: muffled, off to the side', s.via.block > 0.2 && s.via.pan > 0.3, show());
w.player.eye.set(33, 3.6, 40); s.listen(0); s.solve(src); ok('nothing from behind the exit', s.via.dist > 1e8, show());
// both ways equally far: even blend, and no jump while walking
w.player.eye.set(13, 3.6, 4); place(w, 'b', V(4, 3.4, 6), V(1, 0, 0)); let last = -1, jump = 0;
for (let x = 22; x > 5; x -= 0.05) { w.player.eye.x = x; s.listen(0); s.solve(V(15, 3.4, 4)); if (last >= 0) jump = Math.max(jump, Math.abs(s.mix - last)); last = s.mix; }
ok('blend moves smoothly while walking', jump < 0.12 && last > 0.9, { biggestStep: +jump.toFixed(3), end: +last.toFixed(2) });
const t = performance.now(); for (let i = 0; i < 20000; i++) s.solve(src); console.log(`solve: ${((performance.now() - t) / 20).toFixed(2)} us each`);
process.exit(bad ? 1 : 0);
