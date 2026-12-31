import { coopLevel, type Vec3 } from '../types';
import { ACT4 } from '../themes';
import { greatWindow } from '../window';

// One hall, two floors: the ground for the one, the east wall for the other. Two plates ask for a third and a fourth down, on the ceiling and on the north wall.
// Whoever fires a rift at their own floor decides where the other one falls out of it: toward the one who fired. So each throws the other.
const L: Vec3 = [13, 5.2, 4], G: Vec3 = [20, 4, 22], PE: Vec3 = [40, 14, 14], ST: Vec3 = [38.8, 13, 44];
const def = coopLevel({
  id: 'm09', index: 9, title: 'Two Downs', tagline: 'You will not agree on the floor. That is the floor\'s problem.',
  theme: ACT4, size: [48, 40, 56], riftGravity: true, par: { time: 150, rifts: 4 },
  hints: [
    'One of you walks where the other one hangs pictures. Every plate listens only to somebody, or something, that falls towards it. Who of you could fall to the ceiling, and who to the wall with the window?',
    'Whoever walks out of a rift stands the way its owner stood. If the owner fired it at the floor under their own feet, you fall towards the place they fired from. And a weight keeps the down of the last hand that held it: pass it on where your two floors meet.',
    'Coral steps on the first plate on the wall: two weights drop for mint. Coral climbs above the framed patch and fires down at it. Mint fires at the low pale wall, walks in with a weight, leaves it on the ceiling plate, falls back through the west curtain and lays the other one into the lit corner. Coral lays it on the plate above, which opens the shutter, and takes it again. Mint fires at the ground patch from the window side. Coral fires behind the shutter, walks in and leaves the weight on the north plate. The curtain, then the lift.',
  ],
  coop: {
    guns: ['a', 'b'], spawns: [{ pos: [17, 4, 39], yaw: -14 }, { pos: [35, 20, 49], yaw: 0 }],
    solutions: [
      function* (b) {
        yield* b.until(() => b.on('ew'), 'the other one on their plate', 30); yield* b.walk([14, 4, 40.4]); yield* b.until(() => b.ent('c1').pos.y < 5, 'a weight'); yield* b.grab('c1');
        // up to the ceiling
        yield* b.walk([13, 4, 12]); yield* b.shoot('a', L); yield* b.until(() => b.riftOpen('b', PE, 2), 'their patch', 60);
        yield* b.enter('a'); yield* b.land(); if (b.p.down.y < 0.9) b.fail('not on the ceiling');
        yield* b.walk([24.2, 36, 14]); yield* b.look([22, 35.6, 14]); yield* b.push(0, 0.1); yield* b.drop(); yield* b.until(() => b.on('pt'), 'the plate on the ceiling', 6);
        yield* b.walk([22, 36, 18]); yield* b.walk([5.5, 36, 18], { run: true }); yield* b.land();
        // pass the second one on
        yield* b.walk([10, 4, 34]); yield* b.walk([18, 4, 40.4]); yield* b.grab('c2'); yield* b.walk([30, 4, 32]); yield* b.walk([37, 4, 30]); yield* b.look([38.6, 4.4, 30]); yield* b.drop();
        yield* b.walk([28, 4, 24]); yield* b.walk([20, 4, 14]); yield* b.shoot('a', G);
        yield* b.until(() => b.on('pn'), 'the plate on the north wall', 60); yield* b.walk([28, 4, 18]); yield* b.walk([26.4, 4, 34]); yield* b.exit();
      },
      function* (b) {
        yield* b.push(0, 1.1); yield* b.land();
        yield* b.walk([40, 10, 34]); yield* b.until(() => b.on('ew'), 'my plate', 6); yield* b.wait(0.5);
        yield* b.walk([40, 21, 22]); yield* b.walk([40, 23, 14]); yield* b.shoot('b', PE);
        yield* b.until(() => b.on('pt'), 'the plate on the ceiling', 60);
        yield* b.walk([40, 20, 24]); yield* b.walk([40, 7.5, 30]); yield* b.until(() => !b.ent('c2').held && b.ent('c2').pos.x > 36 && b.ent('c2').pos.y < 5, 'the second weight', 60); yield* b.wait(0.5); yield* b.walk([40, 6.2, 30]); yield* b.grab('c2');
        yield* b.walk([40, 8.8, 30]); yield* b.look([39.6, 11, 30]); yield* b.push(0, 0.1); yield* b.drop(); yield* b.until(() => b.on('lent'), 'my own plate', 6); yield* b.wait(0.3); yield* b.grab('c2'); yield* b.walk([40, 12, 32]);
        yield* b.walk([40, 13, 36]); yield* b.shoot('b', ST); yield* b.until(() => b.riftOpen('a', G, 2), 'their patch', 30); yield* b.wait(0.3);
        yield* b.enter('b'); yield* b.land(); if (b.p.down.z > -0.9) b.fail('not on the north wall');
        yield* b.walk([30.6, 18.6, 4]); yield* b.look([32, 20, 4.4]); yield* b.drop(); yield* b.until(() => b.on('pn'), 'the plate on the north wall', 6);
        yield* b.walk([20, 14, 4]); yield* b.walk([5.5, 9.4, 4], { run: true }); yield* b.land(); yield* b.walk([10, 4, 33]); yield* b.walk([26.4, 4, 34]); yield* b.exit();
      },
    ],
  },
  build(b) {
    b.defaults = { floor: 'graphite', ceil: 'hull', walls: 'hull' };
    b.carve([4, 4, 4], [40, 36, 44]);
    // the start on the wall, and right below it the way back up there: the same room twice. Its field lays one down before the threshold. No weights through the lower one
    for (const [y, z] of [[20, 51], [4, 49]]) b.carve([31, y, 44], [38, y + 5, z], { walls: 'graphite', floor: 'graphite', ceil: 'graphite', '-z': 'brass' });
    // ---- pale: two entrances that take a rift at any roll, and two patches that are only as wide as one rift, so each has one axis: the wall patch up and down, the ground patch north and south
    b.paint('+z', [10, 4, 4], [16, 8, 5], 'ceramic').paint('-z', [36, 10, 43], [40, 16, 44], 'ceramic').paint('+y', [19, 4, 20], [21, 5, 24], 'ceramic').paint('-x', [39, 12, 13], [40, 16, 15], 'ceramic');
    const line = (min: Vec3, max: Vec3) => b.box(min, max, 'glow'), trim = (min: Vec3, max: Vec3) => b.box(min, max, 'brass');
    trim([9.7, 4, 4], [10, 8.3, 4.2]); trim([16, 4, 4], [16.3, 8.3, 4.2]); trim([10, 8, 4], [16, 8.3, 4.2]);
    trim([35.7, 9.7, 43.8], [36, 16.3, 44]); trim([36, 9.7, 43.8], [40, 10, 44]); trim([36, 16, 43.8], [40, 16.3, 44]);
    for (const [x0, x1, z0, z1] of [[18.7, 19, 19.7, 24.3], [21, 21.3, 19.7, 24.3], [19, 21, 19.7, 20], [19, 21, 24, 24.3]]) trim([x0, 4, z0], [x1, 4.03, z1]);
    for (const [y0, y1, z0, z1] of [[11.7, 16.3, 12.7, 13], [11.7, 16.3, 15, 15.3], [11.7, 12, 13, 15], [16, 16.3, 13, 15]]) trim([39.97, y0, z0], [40, y1, z1]);
    // their axes: a pair of lines on both sides, ending in a cross-bar where there is room to stand
    for (const z of [13.1, 14.8]) { line([39.96, 16.6, z], [40, 23, z + 0.1]); line([39.96, 6, z], [40, 11.4, z + 0.1]); } for (const y of [6, 23]) line([39.96, y, 13.1], [40, y + 0.1, 14.9]);
    for (const x of [19.1, 20.8]) { line([x, 4, 12], [x + 0.1, 4.03, 19.4]); line([x, 4, 24.6], [x + 0.1, 4.03, 31]); } for (const z of [12, 31]) line([19.1, 4, z], [20.9, 4.03, z + 0.1]);
    // ---- where the two floors meet: a lit corner with the same mark on both
    for (const z of [28, 32]) { line([35.5, 4, z - 0.05], [40, 4.03, z + 0.05]); line([39.97, 4, z - 0.05], [40, 8, z + 0.05]); } line([35.5, 4, 28], [35.6, 4.03, 32]); line([39.97, 7.9, 28], [40, 8, 32]);
    // over the corner a plate for a weight that already falls to this wall, so for one that was handed over. From it a line of light to the shutter in front of the pale strip
    for (const [y0, y1, z0, z1] of [[9.4, 9.5, 28.4, 31.6], [12.5, 12.6, 28.4, 31.6], [9.5, 12.5, 28.4, 28.5], [9.5, 12.5, 31.5, 31.6]]) line([39.97, y0, z0], [40, y1, z1]); line([39.97, 8, 29.95], [40, 9.4, 30.05]);
    line([39.97, 12.6, 29.95], [40, 14.3, 30.05]); line([39.97, 14.2, 30.05], [40, 14.3, 43.4]);
    // ---- the wall with the window is a floor for whoever is thrown there; the pane runs under their feet
    greatWindow(b, '+z', 4, [7, 27], [11, 34], { ribs: [17], corner: 5 });
    b.paint('-y', [9, 35, 24], [19, 36, 41], 'void').paint('-y', [25, 35, 24], [35, 36, 41], 'void'); for (const x of [8.7, 19, 24.7, 35]) trim([x, 35.85, 23.7], [x + 0.3, 36, 41.3]); for (const z of [23.7, 32.3, 41]) for (const x of [9, 25]) trim([x, 35.85, z], [x + 10, 36, z + 0.3]);
    // ---- the east wall is laid out as a street: two lit kerbs, and what stands beside a street
    for (const y of [18, 27.5]) line([39.95, y, 18], [40, y + 0.08, 43.9]); for (const z of [24, 38]) trim([39.7, 4, z - 0.15], [40, 36, z + 0.15]);
    // ---- the curtain in the west: a threshold of light all the way round, and level marks behind it
    line([6.95, 4, 4.3], [7.05, 4.03, 44]); line([6.95, 35.96, 4.1], [7.05, 36, 44]); line([6.95, 4, 43.96], [7.05, 36, 44]); line([6.75, 4, 4], [6.85, 36, 4.04]);
    for (let y = 9; y < 35; y += 5) { line([4, y, 4.3], [4.04, y + 0.06, 43.7]); trim([4, y - 0.3, 4.3], [4.03, y - 0.26, 43.7]); }
    // ribs of the hall. Low enough to step over, whichever way one stands
    for (const z of [18, 34]) trim([4, 35.75, z - 0.15], [40, 36, z + 0.15]); for (const x of [22.4, 30]) trim([x, 25, 43.75], [x + 0.3, 36, 44]);
    for (const x of [24.6, 28.8]) b.paint('-z', [Math.floor(x), 8, 43], [Math.floor(x) + 1, 34, 44], 'glow'); for (const x of [28, 37]) b.paint('+z', [x, 8, 4], [x + 1, 33, 5], 'glow');
    // ---- the weights come down two tubes from a shelf
    b.fill([10, 12, 41], [22, 14, 44], { top: 'graphite', bottom: 'graphite', sides: 'brass' }); for (const x of [10, 21.7]) trim([x, 4, 43.7], [x + 0.3, 12, 44]); line([10.4, 11.94, 41.2], [21.6, 12, 41.3]);
    // the two goals: a lit square round each plate, and from each a line of light to the lift
    for (const [a0, a1, c0, c1] of [[-1.9, 1.9, -1.9, -1.8], [-1.9, 1.9, 1.8, 1.9], [-1.9, -1.8, -1.8, 1.8], [1.8, 1.9, -1.8, 1.8]]) { line([22 + a0, 35.96, 14 + c0], [22 + a1, 36, 14 + c1]); line([32 + a0, 20 + c0, 4], [32 + a1, 20 + c1, 4.04]); }
    line([31.95, 4, 4], [32.05, 18.1, 4.04]); line([31.95, 4, 4.04], [32.05, 4.03, 39.6]); line([27.6, 4, 39.5], [31.95, 4.03, 39.6]);
    line([21.95, 35.96, 15.9], [22.05, 36, 43.9]); line([21.95, 35.96, 43.9], [23.45, 36, 44]); line([23.35, 7.2, 43.96], [23.45, 35.96, 44]); line([23.45, 7.2, 43.96], [25.2, 7.3, 44]);
    // frames round both rooms on the south side
    for (const y of [20, 4]) { trim([30.7, y, 43.75], [31, y + 5.3, 44]); trim([38, y, 43.75], [38.3, y + 5.3, 44]); trim([31, y + 5, 43.75], [38, y + 5.3, 44]); line([31, y, 46.45], [31.04, y + 5, 46.55]); line([37.96, y, 46.45], [38, y + 5, 46.55]); line([31, y, 46.45], [38, y + 0.03, 46.55]); line([31, y + 4.96, 46.45], [38, y + 5, 46.55]); }
    trim([30.7, 19.7, 43.75], [38.3, 20, 44]);

    const P = (pos: Vec3, intensity: number, color = '#dfe6ff') => b.light({ kind: 'point', pos, color, intensity, radius: 0.7 });
    P([12, 28, 34], 360); P([30, 28, 34], 360); P([12, 12, 34], 290); P([30, 12, 20], 320); P([30, 28, 12], 320); P([16, 20, 20], 280);
    P([34.5, 23.5, 49.5], 50); P([34.5, 7.5, 47.5], 50);
    b.light({ kind: 'spot', pos: [22, 14, 14], dir: [-0.65, -0.6, -0.7], angle: 26, color: '#ffffff', intensity: 320 }).light({ kind: 'spot', pos: [20, 18, 22], dir: [0, -1, 0], angle: 20, color: '#ffffff', intensity: 320 });
    b.light({ kind: 'spot', pos: [26, 14, 14], dir: [1, 0, 0], angle: 20, color: '#ffffff', intensity: 320 }).light({ kind: 'spot', pos: [34, 14, 30], dir: [0.3, -0.1, 1], angle: 26, color: '#ffffff', intensity: 320 });
    b.light({ kind: 'spot', pos: [22, 24, 14], dir: [0, 1, 0], angle: 22, color: '#fff0dc', intensity: 300 }).light({ kind: 'spot', pos: [31, 20, 16], dir: [0, 0, -1], angle: 22, color: '#fff0dc', intensity: 300 });

    b.add(
      { type: 'plumb', id: 'turn', box: { min: [31, 20, 44], max: [40, 25, 46.5] }, down: '+x' }, { type: 'plumb', id: 'turn2', box: { min: [31, 4, 44.4], max: [38, 9, 46.5] }, down: '+x' },
      { type: 'field', id: 'sieve', box: { min: [31, 4, 44.05], max: [38, 9, 44.25] }, cubes: true },
      { type: 'plumb', id: 'west', box: { min: [4, 4, 4], max: [7, 36, 44] }, down: '-y' },
      { type: 'button', id: 'ew', pos: [40, 10, 34], dir: '-x', accepts: 'player' }, { type: 'latch', id: 'box', set: 'ew' },
      { type: 'button', id: 'pe', pos: [40, 11, 30], dir: '-x', accepts: 'cube' }, { type: 'latch', id: 'lent', set: 'pe' }, { type: 'door', id: 'shutter', box: { min: [36, 10, 43.55], max: [40, 16, 43.8] }, through: 'z', when: 'lent' },
      { type: 'pedestal', id: 'r1', pos: [11.4, 4, 42.4], dir: '+y', hold: 1.5 }, { type: 'pedestal', id: 'r2', pos: [20.6, 4, 42.4], dir: '+y', hold: 1.5 },
      { type: 'dropper', id: 'd1', pos: [14, 12, 42.2], dir: '-y', kind: 'weighted', cube: 'c1', when: 'box & !r1' }, { type: 'dropper', id: 'd2', pos: [18, 12, 42.2], dir: '-y', kind: 'weighted', cube: 'c2', when: 'box & !r2' },
      { type: 'button', id: 'pt', pos: [22, 36, 14], dir: '-y', accepts: 'cube' }, { type: 'button', id: 'pn', pos: [32, 20, 4], dir: '+z', accepts: 'cube' },
      // once both weights lie, the lift stays open: calling one back must not shut its door on whoever waits inside
      { type: 'latch', id: 'even', set: 'pt & pn & lent' }, { type: 'trigger', id: 'short', when: 'pt & pn & !lent', toast: 'The third plate is still empty, the one on coral’s wall. One of the weights has to lie there once.' },
      { type: 'exit', id: 'exit', pos: [26.4, 4, 41.5], dir: '-z', when: 'even' },
      { type: 'sign', id: 'num', pos: [16, 20, 44], dir: '-z', icon: 'number', size: 6 },
      { type: 'sign', id: 's_ew', pos: [40, 12.4, 33.2], dir: '-x', icon: 'button', size: 1.4 }, { type: 'sign', id: 's_ew2', pos: [40, 12.4, 34.8], dir: '-x', icon: 'cube', size: 1.4 },
      { type: 'sign', id: 's_h1', pos: [36.6, 4.02, 30], dir: '+y', icon: 'cube', size: 1.4 }, { type: 'sign', id: 's_h2', pos: [40, 6.9, 30], dir: '-x', icon: 'cube', size: 1.4 },
      { type: 'sign', id: 's_pe1', pos: [40, 13.4, 28.9], dir: '-x', icon: 'cube', size: 1.2 }, { type: 'sign', id: 's_pe2', pos: [40, 13.4, 31.1], dir: '-x', icon: 'rift', size: 1.2 },
      { type: 'sign', id: 's_g1', pos: [40, 14, 17.4], dir: '-x', icon: 'gravity', size: 2 }, { type: 'sign', id: 's_g2', pos: [23.2, 4.02, 22], dir: '+y', icon: 'gravity', size: 2 },
      { type: 'sign', id: 's_t', pos: [22, 36, 16.8], dir: '-y', icon: 'button', size: 1.8 }, { type: 'sign', id: 's_n', pos: [32, 23, 4], dir: '+z', icon: 'button', size: 1.8 },
      { type: 'sign', id: 's_w1', pos: [4, 6.6, 24], dir: '+x', icon: 'plumb', size: 2.4 }, { type: 'sign', id: 's_w2', pos: [4, 26.6, 12], dir: '+x', icon: 'plumb', size: 2.4 }, { type: 'sign', id: 's_w3', pos: [8.4, 7.6, 44], dir: '-z', icon: 'plumb', size: 1.4 },
      { type: 'sign', id: 's_r1', pos: [30, 6.4, 44], dir: '-z', icon: 'gravity', size: 1.2 }, { type: 'sign', id: 's_r2', pos: [30, 4.9, 44], dir: '-z', icon: 'nocube', size: 1.2 }, { type: 'sign', id: 's_r3', pos: [34.5, 22.5, 51], dir: '-z', icon: 'gravity', size: 2 },
      { type: 'sign', id: 's_x', pos: [26.4, 8.6, 44], dir: '-z', icon: 'exit', size: 1.6 },
      { type: 'prop', id: 'b1', model: 'bench', pos: [40, 29, 27], dir: '-x' }, { type: 'prop', id: 'p1', model: 'planter', pos: [40, 29, 30], dir: '-x' }, { type: 'prop', id: 'p2', model: 'plant', pos: [40, 29, 21], dir: '-x' }, { type: 'prop', id: 'a1', model: 'arch', pos: [40, 22.8, 33], dir: '-x' },
      { type: 'prop', id: 'b2', model: 'bench', pos: [34, 4, 11], yaw: 0 }, { type: 'prop', id: 'p3', model: 'planter', pos: [30.6, 4, 11] }, { type: 'prop', id: 'bob', model: 'plumbbob', pos: [13, 36, 20], dir: '-y' },
      { type: 'prop', id: 'b3', model: 'bench', pos: [31, 36, 19], dir: '-y' }, { type: 'prop', id: 'p4', model: 'planter', pos: [34, 36, 19], dir: '-y' },
    );
  },
});
export default def;
