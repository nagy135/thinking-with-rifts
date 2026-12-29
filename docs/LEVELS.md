# Building a chamber

Reference: `src/level/levels/l05-return-address.ts`. Format: `src/level/types.ts`, tools: `src/level/builder.ts`, bot: `src/sim/bot.ts`, numbers: `docs/SPEC.md`.

## Loop
0. `hintsLater: { when: '<entity id>', hints: [3] }` replaces the hints while that entity is on: for chambers whose second half is its own question.
1. Write `src/level/levels/lNN-name.ts` with geometry, entities, hints, par and a `solution` that uses only the bot's legit inputs.
2. `npx tsx scripts/test-levels.ts lNN [--trace] [--stack]` runs lint and plays the solution headlessly in well under a second. `npx tsx scripts/show-level.ts lNN y=2,6 z=10` prints ASCII cuts.
3. `npx tsx scripts/bake.ts lNN --draft` (seconds), then `npx tsx scripts/shot.ts lNN at=1,5,10` (autoplays the solution in the real game) or `cam=x,y,z,tx,ty,tz cam=...` (free camera), `hud=0`, `size=1920x1080`. **Look at the pictures.** Final: bake without `--draft`.
4. Attack it: try to finish without the insight. Write throw-away bot scripts in your scratch folder for each cheese you can think of (rifts straight to the goal platform, jumping gaps, stacking or carrying cubes, standing on emitters/pedestals/lift roofs, flinging from any height difference, firing through gaps, skipping a stage). Block cheeses with geometry or material, not with invisible rules.
5. Check recovery: from every place the player can reach there must be a way back without a restart. Pits without death need a way out. Death only where it is clearly announced (acid, void).

If the engine blocks you (a bug or a missing feature in `src/sim`), do not work around it silently: message it in your final report with a minimal repro, choose a design variant that works meanwhile. If the paper design turns out flawed in the engine, fix the design but keep its insight.

## What makes a chamber good here
- Within five seconds of spawning: the goal or its landmark is visible, and so is the obstacle. Compose the first view on purpose (spawn position, yaw, light on the goal).
- One insight. The false first idea fails visibly and teaches something. Riftable patches are few and deliberate, but not so few that the only two white tiles in the room give away the solution: add a couple of honest decoys and larger white areas where they are harmless.
- Precision is never the puzzle: rifts get generous patches (≥1 m of slack where the exact spot does not matter), alignments that matter get visual marks (sign entities, brass lines) and tolerance.
- Big and beautiful: 40-80 m, height, layers, long sightlines, windows (glass) into other spaces, balconies, buttresses, recessed bays, beams, stairs. No plain shoebox. Vary ceiling heights. Give each chamber one architectural idea it is remembered by.
- **Look: luminous first.** Think a sunlit white laboratory with dark accents, not a brown cellar. Use large ceramic areas wherever they do not break the puzzle, brass for trims/edges/index marks, graphite for deliberate rift-proof zones, concrete for the undercroft. Light with big `glow` ceiling panels, coves, slots and light walls (glow is a real light source in the bake), plus `b.light` spots on goals and puzzle elements. Aim for bright rooms with soft contrast (screens should read at a glance); no murky corners where something important is.
- `void` material = solid, rift-proof window that shows the act's endless sky behind it (great for act IV: whole walls, slots, floors of nothing).
- Things that stand on a floor (`floor` in the model list) also stand on any other side: give the surface they stand on as `dir`, e.g. `dir: '-x'` for a wall facing west.
- Dress with `prop` entities (models and names: `src/render/props/models.ts`) sparsely and with a story; keep them off sight lines, walking paths and riftable patches; nothing that looks interactive but is not. The great clock hand `clockhand` (wall prop, 7.2 m from `pos` to the tip, `scale`) makes one step per second and takes an optional `when`: it stands still while that is false. Add `sign` entities (icons: `src/render/props/signs.ts`): a large level number near the start and small pictograms for mechanics.
- Voice: `trigger` entities with `say: 'lNN_mid'`, `lNN_mid2` at good moments (intro, outro and stuck lines play by themselves). Texts: `src/story/lines.ts` (do not edit; put wishes for better lines in your report).
- Checkpoints after each stage in rooms with death. Hints: nudge, method, near-solution, written in the dry voice of the game, no solution leak in tier 1.
- Keep it cheap: under ~250 brushes and ~60 entities.
