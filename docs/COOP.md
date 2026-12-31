# Two players

Two people, one pair of rifts. Whoever opens the room (**slot 0**) holds **mint**, whoever comes by the link (**slot 1**) holds **coral**. A rift alone is a mark on a wall; only together
do they make a door. A chamber may hand the guns out differently (`coop.guns`): one with the whole Bodkin and one with none, for example. Both mouse buttons fire whatever you hold.

## Rules of a chamber for two
- Files: `src/level/coop/mNN-name.ts`, `export default coopLevel({...})` (`src/level/types.ts`). Same builder, entities and units as every chamber (docs/SPEC.md). Always the station look.
- `coop.spawns`: one place each. `coop.guns`: what each may fire. `coop.solutions`: one scripted playthrough each; they run at the same time.
- `coop.echoes` (only where one sees and the other acts, like the board in m06): `{ from, to, dir }`. Whoever points (Q) into the box `from` marks the same spot of the box `to` as well, for both players. With `pane` the box is looked through instead, from the side of `dir` (the maze seen from the gallery), and only `to` is marked. Every chamber must be solvable by two people who cannot talk.
- The last hint is the whole order from the first step on, and it names the colours. At most about 540 letters: more runs off a small screen.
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

**One result for both.** Every frame carries what its sender has counted in this world: rifts, falls, seconds, hints. When the chamber is finished slot 0 adds both up, once, and sends that with the end; slot 1 shows exactly this,
also when it comes back later or loads its page again with the results up. If slot 1's page is loaded again during the chamber, slot 0 keeps what its earlier worlds had counted, and slot 1 takes over slot 0's clock.
Somebody who takes a place that was left, with a goodbye or without, gets the list of chambers, not the result of the two before: the first word on the line says who sits there (`me`). If slot 0's page is loaded again the chamber starts anew for both, and so do rifts, falls and time. A hint read by either is read by both, counts once, and stays read when the unfinished chamber starts again.

**Whoever comes by the link may never have played.** `src/ui/lessons.ts` tells each of the two what the keys do: one line at a time, when it is needed, only while they have the mouse. A line goes as soon as the thing was done, and what was done once
is never explained again (`twr.known` in localStorage; a chamber finished alone counts for walking, firing and cubes). The card with the colours waits for the mouse as well. Alone only the two lines about streams appear.

The restart key has to be held for 0.7 s with two players (`hold` in `src/game.ts`), a tap only says so. Whoever did not start the chamber again reads that the partner did. In the menu and under the results it stays one click.

## The line
`src/net/session.ts` keeps one WebSocket to the relay and comes back by itself; `src/net/together.ts` decides who is where. After every (re)connection both say `hello`: which run of which chamber they are in,
and which build of the game they run (two builds never play together, the page loads itself again). Slot 0 decides what follows. A world that has been built anew has a new name (`w`), so the other side forgets the old one.
The chamber runs only while both are in it and the line stands. A reloaded page, a relay that was restarted and a line that only fell silent all lead back to the same place. Leaving frees the place for the next visitor of the
link; a place whose player merely vanished is kept for a minute (slot 0) or until somebody joins by the link (slot 1).
The link only shows the invitation. The place is taken when somebody presses Join, so the link can be opened on a phone first and passed on to a computer. Nothing can be started while one of the two is away.

## Voices
`src/net/voice.ts`, owned by `Together`. Sound goes from browser to browser (WebRTC); the relay only carries the words that set the call up (`voice`, `call` in `src/net/protocol.ts`). Slot 0 calls, slot 1 answers. A call is never renegotiated: after a reload, a dead call or a new partner
there is a new one with the next number. It does not need the relay once it stands, so voices go on while the game reconnects. A microphone that is allowed, unplugged or found later only replaces the track.
- The microphone is asked for once a place in the room is taken, never for an invitation that is only read. No is an answer: that player still hears the other one. Leaving gives the microphone back.
- A new room starts with everything on. What was switched off stays off when the page is loaded again in the same room (`twr.voice` in sessionStorage), so nobody is heard by surprise.
- The chambers must still be solvable without a word: somebody may have no microphone.
- With each place the relay hands out the STUN and TURN servers (`ice`), with a pass for 12 hours made from the secret it shares with coturn: `TURN_URLS` (a list with commas) and `TURN_SECRET_FILE`. Without them, as on a developer's machine, voices need a direct way.

Tests: `scripts/test-relay.ts` (the relay alone), `scripts/test-together.ts` (both pages without a browser, over a real relay), `scripts/test-pair.ts` and `scripts/test-coop.ts` (two worlds over a slow line), `scripts/test-drift.ts` (random play over breaking lines, then both worlds must tell the same story),
`scripts/duo.ts` (two real browsers, `--voice` for the voices; `--url=https://portal.infiniter.tech/` for the real thing).
