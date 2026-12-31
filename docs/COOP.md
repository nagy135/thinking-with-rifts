# Two players

Two people, one pair of rifts. Whoever opens the room (**slot 0**) holds **mint**, whoever comes by the link (**slot 1**) holds **coral**. A rift alone is a mark on a wall; only together
do they make a door. A chamber may hand the guns out differently (`coop.guns`): one with the whole Bodkin and one with none, for example. Both mouse buttons fire whatever you hold.

## Rules of a chamber for two
- Files: `src/level/coop/mNN-name.ts`, `export default coopLevel({...})` (`src/level/types.ts`). Same builder, entities and units as every chamber (docs/SPEC.md). Always the station look.
- `coop.spawns`: one place each. `coop.guns`: what each may fire. `coop.solutions`: one scripted playthrough each; they run at the same time.
- **The lift needs both.** An `exit` finishes the chamber when both stand in it (2 x 2 m inside, so there is room). One lift for the two, never two lifts.
- Buttons take either player or a cube. Triggers, sentries and lasers react to either player. Hazards, pads, funnels and plumb fields act on whoever is in them.
- A null field (`rifts: true`) closes only the rifts the crossing player can fire.
- The two do not collide with each other and cannot stand on each other. A cube one of them holds cannot be taken away; it can be put down, thrown, or dropped into a rift for the other.
- Every player respawns at the checkpoint they themselves reached last, or at their own spawn.
- The line between them is 50-150 ms long: no puzzle may need timing between the two finer than about 0.7 s. No movers that crush.
- **Nobody may get stuck for good**, whatever the other does (rifts closed at the worst moment, a cube on the wrong side): there is always a way back, or a way for the partner to fetch them.
- **Nobody waits long.** If one has to hold something for the other, let the holder see the other work, and have them swap roles.
- No chamber may be solvable by one player alone while the other stands at the spawn.

## Bot for two
`Bot` works as always; both bots run in their own world, joined by a line with latency. `b.mate` is the other player as this world knows them. Wait for each other with
`yield* b.until(() => b.on('plate'))`, `b.riftOpen('b')`, `b.mateAt([x, y, z], radius)`. `b.exit()` waits in the lift until the other is there too. `npx tsx scripts/test-coop.ts m01 [--trace] [--lag=60]` runs both.

## How it is kept in step
Each player is simulated at home only, so walking and aiming never wait for the line. Slot 0 answers for what buttons, pedestals, receivers, latches and droppers say; doors, bridges, lasers and movers
follow from that on both sides. A cube belongs to whoever touched it last. Rifts and cubes carry a running number: the later word wins, and on a tie slot 1. Two rifts
shot onto one spot at the same moment: slot 0's stays, slot 1's fizzles. The relay (`server/`) only hands frames over.

## The line
`src/net/session.ts` keeps one WebSocket to the relay and comes back by itself; `src/net/together.ts` decides who is where. After every (re)connection both say `hello`: which run of which chamber they are in,
and which build of the game they run (two builds never play together, the page loads itself again). Slot 0 decides what follows. A world that has been built anew has a new name (`w`), so the other side forgets the old one.
The chamber runs only while both are in it and the line stands. A reloaded page, a relay that was restarted and a line that only fell silent all lead back to the same place. Leaving frees the place for the next visitor of the
link; a place whose player merely vanished is kept for a minute (slot 0) or until somebody opens the link (slot 1).

Tests: `scripts/test-relay.ts` (the relay alone), `scripts/test-together.ts` (both pages without a browser, over a real relay), `scripts/test-pair.ts` and `scripts/test-coop.ts` (two worlds over a slow line), `scripts/test-drift.ts` (random play over breaking lines, then both worlds must tell the same story),
`scripts/duo.ts` (two real browsers; `--url=https://portal.infiniter.tech/` for the real thing).
