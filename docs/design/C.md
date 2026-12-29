# Design C: gravity travels with you

Seven Act IV chambers (`riftGravity: true`), first contact to finale. All coordinates are grid cells; `[min]-[max]` is `[min, max)`.
Patches are painted `ceramic`, everything else stays rift-proof (`hull`, `graphite`, `brass`). Walls are named by where they are: E = high x, W = low x, S = high z, N = low z.

| # | Title | Aha |
|---|---|---|
| 1 | The Opposite Wall | To stand on a surface, fall out of the one facing it |
| 2 | Toward Me | A rift in the floor drops you back toward where you stood when you fired it |
| 3 | Let Go | A cube falls its own way; you do not have to go with it |
| 4 | Keepsake | A wall rift remembers which way was down when you fired it |
| 5 | The Tower Is Lying Down | The long hall is the drop, and a plumb field turns the fall into a throw |
| 6 | On Edge | Turn the light by turning yourself between the two shots |
| 7 | Six Floors | One hole, three falls: the last weight must leave after you have left the ground |

## 1. The transform

Rift frame: `n` = normal, `u` = long axis (up), `r = u x n`. Entry coordinates `(r, u, n)` leave as `(-r, u, -n)`. So for the down vector `d`:

`d' = -(d.r_in) r_out + (d.u_in) u_out - (d.n_in) n_out`, snapped to the nearest axis.

**How `u` is set when a rift is fired (relative to the shooter's own down `d`):**
- Surface perpendicular to the shooter's floor (a wall for them): `u = -d`.
- Surface that is a floor or ceiling for the shooter: `u` = the horizontal direction pointing away from the shooter.
- `u` is then frozen. It does not change when the shooter's down changes.

| You enter a rift that is, for you, a... | Exit is a wall fired with down `d1` | Exit was a floor/ceiling for the shooter |
|---|---|---|
| **wall**, feet down (`d = -u_in`) | `d' = -u_out = d1`: the down you had **when you fired the exit** | `d' = -u_out`: **toward the place you fired from** |
| **floor** (`d = -n_in`) | `d' = +n_out`: you fall straight away from the exit | same, `d' = +n_out` |
| **ceiling** (`d = +n_in`) | `d' = -n_out`: the exit surface becomes your floor | same |
| wall, head down (`d = +u_in`) | `d' = +u_out` | `d' = +u_out` |
| wall, sideways (`d = +r_in` / `-r_in`) | `d' = -r_out` / `+r_out` | same |

Worked cases, all starting with `d = -y`:

| Entry `n, u` | Exit `n, u` | `d'` | In words |
|---|---|---|---|
| `+x, +y` | `+z, +y` | `-y` | wall to wall, same down: only a turn about the vertical |
| `+x, +y` | `+z, -x` | `+x` | exit was fired while standing on the E wall (Keepsake) |
| `+x, +y` | `+y, -z` | `+z` | floor rift fired from its south side: you fall south |
| `+x, +y` | `+y, +z` | `-z` | floor rift fired from its north side: you fall north |
| `+x, +y` | `-y, +x` | `-x` | ceiling rift fired from its west side: you fall west |
| `+y, any` | `+x, any` | `+x` | floor to W wall: the E wall becomes the floor |
| `+y, any` | `+y, any` | `+y` | floor to floor: you fall up |
| `+y, any` | `-y, any` | `-y` | floor to ceiling: ordinary |

Three rules follow, and every chamber uses at least one:
- **R1 (opposite):** falling into a rift makes the exit's normal your down, whatever the roll.
- **R2 (toward me):** walking into a rift and leaving by a floor/ceiling rift sends you to the side it was fired from.
- **R3 (keepsake):** walking into a rift and leaving by a wall rift restores the down stored in that wall rift.

Consequence for momentum: after R1, speed and down are parallel, so **a plain fling never arcs**. You just hit the facing surface. Arcs need a plumb field in flight (chamber 5).

## 2. Assumptions the simulation must honour

1. "Wall / floor / ceiling" for the roll rule is relative to the shooter's current down, not to world y.
2. Floor/ceiling roll **snaps to the nearest grid axis**. Without this, 2x3 patches would reject most shots.
3. If the rift does not fit the patch at its required roll, the shot **fizzles**. It must not silently rotate. 2x3 patches rely on this.
4. The outward push (>= 5 m/s along the exit normal) also applies when the new down is **perpendicular** to the exit normal. Otherwise a slow walker catches on the rim of the hole (chambers 2 and 7).
5. Plumb fields change `down` only and keep velocity. They act on players and cubes, held or free. Any `Dir` is allowed (chamber 6 uses `+x`).
6. Respawning sets down to `-y`. Cubes land without noticeable bounce (restitution about 0).
7. A shot at a patch with a cube on it works if it hits a visible part of the patch; the nudge then centres it.
8. Bridges end where their centre ray meets a solid, and their `side` axis goes through the same transform.
9. A closed `door` blocks rift shots, players and cubes, even if a rift is still open behind it.

**Patch shapes used on purpose**
- `2x3`: exactly one rift, long axis along the 3 only.
- `notched 3x3` (3x3 minus one corner cell): one rift, both rolls possible, never two rifts side by side (a full 3x3 fits two, 2.8 m wide).

**Checked how.** A throwaway voxel solver built these rooms with the real `LevelBuilder` and explored every reachable standing cell in all six gravities, with generous air control and any reachable shot. It checked rock depth, line of sight, unwanted routes to the goal and "can always get back to spawn". It treats cubes and bridges as fixed open/closed states and does not cover shots fired in mid-air. Results are quoted per chamber. Physics feel is untested, because the simulation did not exist yet.

**No void.** All chambers are carved closed boxes, so every fall ends on a surface. "Adrift in a void" should come from `hull` material, fog and glow strips.

---

## 3. Chamber 1: The Opposite Wall

*"Please remain on the floor. There is only one."*

**Aha:** aim at the surface *facing* your goal, not at the goal.
**Visible goal:** a lit shaft in the ceiling, 26 m overhead, with the glow of the lift room at its top.
**Architecture:** a 60 x 26 x 28 m hall whose far wall is dressed as a street (lamps, benches, kerbs, all pointing sideways).

### Layout, size `[66,44,34]`
```ts
b.carve([2,2,2],[62,28,30]);            // hall
b.carve([26,28,12],[33,40,18]);         // goal shaft, open to the hall ceiling
b.carve([33,31,12],[46,40,18]);         // exit room beside the top of the shaft
b.fill([60,2,14],[62,16,16]);           // kerb on the E wall: forces a walk "up" to y > 16
b.paint('+y',[28,2,14],[31,3,16],'ceramic');   // PF 2x3, centre (29.5, 2, 15), right under the shaft
b.paint('+x',[2,9,4],[3,12,6],'ceramic');      // PW centre (2, 10.5, 5)
b.paint('-x',[61,19,24],[62,22,26],'ceramic'); // PE centre (62, 20.5, 25)
b.paint('-y',[36,27,14],[39,28,16],'ceramic'); // PC bait beside the shaft
```
| id | entity |
|---|---|
| `plW` | plumb `[2,2,7]-[5,28,30]` down `-y` |
| `plX` | plumb `[36,31,12]-[46,40,18]` down `-y` |
| `exit` | exit `[44,31,15]` dir `-x` |
| spawn | `[8,2,16]`, yaw -90 (looks east) |

### Solution
1. A on PF, B on PW. Step into PF. Floor to W wall: `d' = +x`. Fall 60 m in 2.7 s, land on the E wall near (y 10.5, z 5).
2. You stand on the E wall. Walk up past the kerb and across to PE, which is now a floor patch.
3. A on PE, B on PF. Step into PE. `d = +x = -n(PE)`, exit normal `+y`: `d' = +y`.
4. You fall *up* out of the floor: 26 m of hall and 12 m of shaft, v = sqrt(32 x 38) = 35 m/s. Land on the shaft cap at y 40.
5. Walk +x along that ceiling into `plX`: `d = -y`, drop 9 m, take the lift.

### False first idea
B on PC, right beside the shaft. Floor to ceiling gives `d' = -y`: you pop out next to the goal and drop 26 m back to the start. The second try, PE, throws you 60 m *away* from the wall you aimed at. `plW` then sets you down near spawn. Both failures state the rule.

### Shortcuts
- *Fall up at once:* needs two floor rifts. PF holds one and is the only floor patch.
- *Mirror route* (exit PE, drift to PW, then PF): solver finds it, needing about 13 m of sideways drift past `plW`. It uses the same insight in the same number of steps, so it stays.
- Solver: without PF or without PW the goal is unreachable.

### Softlock
E wall: PE is a floor patch there; PE to PC returns you to `-y`. Ceiling: PC is a floor patch and leads out. W wall: `plW`. Solver: every reachable spot returns to spawn.

### Hints
1. Notice where you land, not where you come out.
2. Falling into a rift makes the surface facing the exit your new floor.
3. Fall out of the high west patch to stand on the east wall. From there, drop into its patch and come out of the floor.

---

## 4. Chamber 2: Toward Me

*"It is not falling after you. It is falling toward where you were."*

**Aha:** R2. To land on the north wall, fire the floor rift from the north.
**Visible goal:** a lit mouth high in the N wall, straight ahead of spawn, across a chasm.
**Architecture:** a tiny white-topped pillar in a pit, in the middle of a 44 x 32 x 44 m court. It is the compass needle of the room.

### Layout, size `[50,40,62]`
```ts
b.carve([2,10,14],[46,36,58]);          // court, floor y = 10
b.carve([2,4,14],[46,10,34]);           // north pit, 6 m deep, full width
b.carve([24,4,34],[41,10,46]);          // pit around the pillar
b.fill([31,4,36],[34,10,39]);           // pillar
b.fill([36,20,14],[46,21,20]);          // NE balcony slab
b.stairs([2,4,26.8],3,6,'+z');          // pit exit, tops out at z = 34
b.carve([8,24,2],[14,30,14]);           // goal mouth in the N wall
b.carve([14,24,2],[26,30,10]);          // exit room
b.paint('+y',[31,10,36],[34,11,39],'ceramic');  // Y, notched:
b.paint('+y',[31,10,38],[32,11,39],'graphite'); //   missing corner
b.paint('-z',[12,10,57],[14,13,58],'ceramic');  // J 2x3, ground level, centre (13, 11.5, 58)
```
| id | entity |
|---|---|
| `plW` | plumb `[2,4,14]-[5,36,58]` down `-y` |
| `plS` | plumb `[2,10,55]-[46,36,58]` down `-y` |
| `plB` | plumb `[40,21,14]-[46,26,20]` down `-y` (over the balcony) |
| `plX` | plumb `[17,24,2]-[26,30,10]` down `-y` |
| `exit` | exit `[24,24,6]` dir `-x` |
| spawn | `[13,10,52]`, yaw 0 (J is behind you) |

Gaps from pillar to ledges are 7 m on W, E and S, and 22 m to the N wall. Nobody can stand on the pillar in `-y`.

### Solution
1. Walk to the E ledge (x 41-46, z about 37). Fire A at Y: away is `-x`, so `u = -x`. Put B on J.
2. Walk into J. `d' = -u = +x`. You rise at 5-5.5 m/s while falling east 13.5 m in 1.25 s, landing on the E wall at y about 16-17.
3. Walk "up" to y > 21, then north to z 14-20, around the slab. `plB` sets `-y`; you land on the balcony.
4. From the balcony edge, for example (36.5, 21, 19.5), fire A at Y. Offset to Y is (-3.5, +18): z dominates, `u = +z`. B is still on J.
5. Drop into the pit, take the stairs, return to J and walk in. `d' = -z`. Fall north 23.5 m in 1.7 s, landing on the N wall at (x 33, y about 18-19).
6. Walk west along the N wall and up to the mouth (x 8-14, y 24-30). Step in, fall to z = 2, walk +x into `plX`, drop, exit.

### False first idea
Face the goal, fire at the pillar from spawn's side, walk into J. `u = -z`, so `d' = +z`: you leave the pillar flying *backwards* into the wall behind you. `plS` puts you down 3 m from where you started.

### Shortcuts
- *Standing on Y's north edge and shooting back:* the pillar cannot be reached on foot.
- *Leaning north from a ledge:* the northmost E ledge point (41.3, 34.3) is 8.8 m in x but 3.2 m in z from Y. A 4 m jump north still leaves x dominant.
- *From the pit:* the pillar top is hidden from below; on the stairs, x dominates.
- *Entering Y as a floor to exit J (R1 gives `-z`):* same, Y is unreachable on foot.
- Solver: without `plB` the goal is unreachable. The only place that yields `u = +z` is the balcony.

### Softlock
W and S walls are covered by plumb. E wall leads to `plB`. N wall walkers reach `plW` at x < 5. Pit has stairs. Solver: no dead spots.

### Hints
1. You landed behind yourself. Behind whom, exactly?
2. A floor rift drops you toward the side it was fired from. Where could you stand to be north of it?
3. Fire from the east ledge to reach the east wall, use it to get to the balcony, and fire at the pillar again from there.

---

## 5. Chamber 3: Let Go

*"The cube is not lost. It has simply formed an opinion."*

**Aha:** the cube can take a fall you do not take. At the end two cubes and you stand on three different floors.
**Visible goal:** a door high on the E wall with two signal lines, one running to the W wall, one to the ceiling.
**Architecture:** a 48 x 34 x 38 m hall. Each button sits in a dished recess framed like a shrine on "its" floor.

### Layout, size `[70,42,44]`
```ts
b.carve([6,2,2],[54,36,40]);
b.carve([5,20,28],[6,23,30]);           // W recess, 1 deep, facing P3
b.carve([26,36,18],[29,37,20]);         // ceiling recess, 1 deep, above P1
b.carve([54,27,9],[64,31,13]);          // goal mouth
b.carve([58,27,13],[64,31,24]);         // exit room
b.paint('+y',[26,2,18],[29,3,20],'ceramic');   // P1 centre (27.5, 2, 19)
b.paint('+x',[6,8,8],[7,11,10],'ceramic');     // P2 centre (6, 9.5, 9)
b.paint('-x',[53,20,28],[54,23,30],'ceramic'); // P3 centre (54, 21.5, 29)
```
| id | entity |
|---|---|
| `c1`, `c2` | weighted cubes at `[16,2.4,14]`, `[18,2.4,14]` |
| `bw` | button `[5,21.5,29]` dir `+x`, accepts `cube` |
| `bc` | button `[27.5,37,19]` dir `-y`, accepts `cube` |
| `door` | door `[54.2,27,9]-[54.6,31,13]` through `x`, when `bw & bc` |
| `plE` | plumb `[51,2,36]-[54,10,40]` down `-y` |
| `plW` | plumb `[6,2,2]-[9,20,6]` down `-y`, when `!bw` |
| `plC` | plumb `[10,33,32]-[18,36,40]` down `-y`, when `!bc` |
| `plX` | plumb `[58,27,16]-[64,31,24]` down `-y` |
| `exit` | exit `[61,27,22]` dir `-z` |
| spawn | `[14,2,14]`, yaw -90 |

### Solution
1. A on P1, B on P3. Drop `c1` into P1 and stay. Its down becomes `-x`; it crosses 48 m in 2.45 s and settles on `bw`.
2. B on P2. Take `c2`, step into P1 with it. Both of you get `d = +x` and land on the E wall near (y 9.5, z 9).
3. Walk to P3, now a floor patch. A on P3, B on P1 (visible across the hall; `u = -x` fits its long axis).
4. Release `c2` over P3 and stay. Its down becomes `+y`; it falls up 34 m from P1 to `bc`.
5. Three downs: `c1` at `-x`, `c2` at `+y`, you at `+x`. The door opens. Walk to the mouth, fall in, walk +z into `plX`, exit.

Offsets add up to at most 0.6 m (0.3 from the patch, 0.3 from the drop); the recess matches the patch footprint, so the cube always lands on the plate.

### False first idea
Ride along and place the cube by hand. On the ceiling this works for one second: `bc` lights, and `plC`, your only way down, switches off. The motes stop in front of you. Lift the cube and they return.

### Shortcuts
- *Hand-place on the ceiling, then leave:* no patch on the ceiling, `plC` is off. Solver: with `plC` off, the ceiling has no way back.
- *Hand-place `c1` on the W wall:* possible, escaping by P2 to P1 and `plC`. `bc` still needs the let-go, so the insight is still required.
- *Standing on a button yourself:* both accept cubes only.
- *Shared exits:* all wall patches are 6 m or more above the ground, so R2 never applies here.

### Softlock
E: `plE`. W with `bw` down: P2 is a floor patch there. Ceiling with `bc` down: lift the cube out (recess is 1 m, jumpable). No hazard can destroy a cube, and every face is reachable to fetch one.

### Hints
1. Count who needs to be where. Do you all need the same floor?
2. A cube falling through a rift takes its own new down. You can stay behind.
3. Send one cube from the floor to the west wall. Carry the other to the east wall and drop it into the patch there, coming out of the floor.

---

## 6. Chamber 4: Keepsake

*"Rifts do not have feelings. They do, regrettably, have memories."*

**Aha:** R3. A rift in the same spot behaves differently depending on which way you were standing when you fired it.
**Visible goal:** look down through the grate under your feet and see the lit exit mouth 40 m below, in a room you cannot enter that way up.
**Architecture:** two 30 m deep halls joined by a barred window. From one it is a window, from the other a floor.

### Layout, size `[96,42,36]`
```ts
b.carve([2,10,2],[42,38,32]);           // west hall
b.carve([44,10,2],[82,38,32]);          // east hall
b.carve([42,22,8],[44,30,16]);          // window through the 2 m partition
b.grate([42,22,8],[42.3,30,16]);        // flush with the west face: walkable at d = +x
b.carve([6,4,27],[14,10,31]);  b.stairs([13.2,4,27],4,6,'-x');   // west well
b.carve([14,4,27],[52,8,31]);           // tunnel
b.carve([52,4,27],[60,10,31]); b.stairs([52.8,4,27],4,6,'+x');   // east well
b.carve([82,26,12],[92,32,18]);         // goal mouth
b.carve([86,26,18],[92,32,28]);         // exit room
b.paint('+y',[10,10,12],[12,11,15],'ceramic'); // P1, long axis z, centre (11, 10, 13.5)
b.paint('+x',[2,10,16],[3,13,18],'ceramic');   // J, ground level, centre (2, 11.5, 17)
b.paint('+z',[48,23,2],[51,26,3],'ceramic');   // K, notched:
b.paint('+z',[48,25,2],[49,26,3],'graphite');  //   missing corner
```
| id | entity |
|---|---|
| `plP` | plumb `[38,10,20]-[42,16,26]` down `-y` (way down from the partition) |
| `plS1` | plumb `[2,10,29]-[42,38,32]` down `-y` |
| `plS2` | plumb `[44,10,29]-[82,38,32]` down `-y` |
| `plN` | plumb `[2,10,2]-[6,38,5]` down `-y` |
| `plT` | plumb `[20,4,27]-[46,8,31]` down `-y` (tunnel) |
| `plG` | plumb `[43,22,8]-[44,30,16]` down `-y` (window, behind the grate) |
| `plX` | plumb `[86,26,20]-[92,32,28]` down `-y` |
| `exit` | exit `[89,26,26]` dir `-z` |
| spawn | `[8,10,12]`, yaw -90 |

### Solution
1. A on P1, B on J. Step into P1: `d' = +x`. Fall 40 m, land on the partition near (y 11.5, z 17).
2. Walk up to the window (y 22-30, z 8-16) and stand on the grate. Look down.
3. From about (y 24, z 12), fire B at K through the bars. K is a wall for you: `u = -d = -x`.
4. Walk back down to `plP`: `d = -y`, you slide to the ground. **Do not touch B.**
5. A on J (`u = +y`). Walk in. `d = -u_in`, so `d' = -u_out = +x`.
6. You leave K falling east: 32 m in 2.0 s, landing on the E wall at y 24.5, z 4-13. Walk to the mouth (y 26-32, z 12-18), fall in, walk +z into `plX`, exit.

### False first idea
Take the tunnel to the east hall, fire B at K from the floor, go back and use J. K now stores `u = +y`: you come out upright and drop 14 m to the same floor. Same two spots, different result.

### Shortcuts
- *Carrying `+x` through the tunnel:* `plT` spans it completely.
- *Through the window:* the grate stops bodies, not shots.
- *R1 into K (P1 to K):* `d' = +z`, ends in `plS2`.
- *R2 with P1 (J to P1):* the 2x3 patch only rolls along z, giving `+z` or `-z`, never `+x` or `-x`. An earlier version with the long axis on x was broken by exactly this.
- *Firing J from the partition so J stores the odd roll:* gives `+y` or `-x` in the east hall. The mouth is 11 m from `plS2`, out of drift range.
- Solver: if K may not store `u = -x`, the goal is unreachable.
- Known remainder: re-firing at K in mid-air. It needs the same insight plus skill.

### Softlock
Partition: `plP`. S walls: `plS1`, `plS2`. N wall and ceiling in the west hall: `plN`, `plS1`. East hall floor: tunnel back. East hall ceiling: `plS2`. Solver: no dead spots.

### Hints
1. Fire at the same patch twice, standing differently. Compare.
2. A wall rift gives you back the down you had when you fired it.
3. Stand on the grate, put a rift on the patch below, get back to the ground without replacing it, then walk in through the west wall.

---

## 7. Chamber 5: The Tower Is Lying Down

*"This facility has no tall shafts. I checked. I checked in one direction."*

**Aha:** the 64 m hall is a 64 m drop, and the plumb curtain at the corner turns that fall into a throw.
**Visible goal:** the lift on a ledge across a deep chasm, seen from the corner of the hall.
**Architecture:** an L. A long low hall meets a deep cross-shaft; at the corner hangs a full-height sheet of plumb motes.

### Layout, size `[70,42,74]`
```ts
b.carve([2,16,2],[66,38,16]);           // main hall, floor y = 16
b.carve([34,4,16],[54,38,70]);          // chasm hall, floor y = 4
b.fill([34,4,54],[54,18,70]);           // landing ledge, top y = 18
b.paint('+y',[12,16,8],[15,17,10],'ceramic');  // P1 centre (13.5, 16, 9)
b.paint('+x',[2,24,8],[3,27,10],'ceramic');    // J centre (2, 25.5, 9)
b.paint('-x',[65,24,8],[66,27,10],'ceramic');  // PE centre (66, 25.5, 9), exactly facing J
b.paint('+z',[42,27,2],[47,32,3],'ceramic');   // K 5x5, centre (44.5, 29.5, 2)
```
| id | entity |
|---|---|
| `curtain` | plumb `[34,4,16]-[54,38,18]` down `-y` |
| `plE` | plumb `[62,16,2]-[66,20,6]` down `-y` |
| `plW` | plumb `[2,16,12]-[5,20,16]` down `-y` |
| `pad` | pad `[44,4,40]` dir `+y`, target `[44,16,9]`, apex 4 |
| `exit` | exit `[44,18,67]` dir `-z` |
| `cp` | checkpoint box `[2,16,2]-[10,20,16]`, pos `[8,16,9]`, yaw -90 |
| spawn | `[8,16,9]`, yaw -90 |

### Solution
1. A on P1, B on J. Step in: `d = +x`. Fall 64 m, land on PE.
2. Step aside on the E wall. A on PE; B stays on J.
3. Drop into PE. `d = +x = -n(PE)`, exit normal `+x`: `d' = +x`. You now fall from J to PE forever. One lap from rest already gives sqrt(32 x 64) = 45, capped at 40 m/s.
4. While falling, fire B at K. It is ahead on the left from x about 10 to 36. Miss, and the loop gives you another try about every 1.6 s.
5. On the next arrival at PE you leave K at 40 m/s with `d = +z`, cross the hall and hit `curtain`: `d = -y`, still at 40 m/s sideways.
6. Now you are a projectile. Integrated flight for the lowest, middle and highest K placement lands at **z 58.5, 61.3, 63.9**. The ledge is z 54-70.

### False first idea
Use a normal fling: P1 to K. You enter slowly; the 14 m across the hall only adds up to about 22 m/s. Landing z is 40-43, at least 11 m short, beside the pad that throws you back. The view of the ledge sliding past above you says "faster".

### Shortcuts
- *Entering K at medium speed:* the ledge needs roughly 22 m/s or more *entering* K for the highest placement (22 lands at z 49-53). A 4 m drop from `plW` or `plE` gives 11 m/s, and neither is above P1.
- *Falling onto P1 from the ceiling:* the only plumb touching the ceiling is `curtain`, at x >= 34. A 22 m fall drifts about 9 m; P1 is 19 m away.
- *Mirror loop in `-x`:* works the same way and needs the same idea. Kept.
- *Firing both rifts during the very first fall:* expert version of the same solution. Kept.
- Solver (slow entries only): goal unreachable.

### Softlock
Chasm floor: `pad`, always on. E and W walls: `plE`, `plW`. Ceiling: walk to `curtain`. Solver flags only the chasm floor, which the pad covers.

**Build note:** test loop stability first. Air drift must stay under 0.4 m per lap or the player clips the rim. If it does not hold, add a gentle pull toward the rift axis above 20 m/s.

### Hints
1. You need a longer drop. What is the longest distance in this building?
2. Fall along the hall, over and over, before you leave it.
3. Loop between the two end patches, then move the west rift to the big north patch while you are falling.

---

## 8. Chamber 6: On Edge

*"The bridge is perfectly level. You are the one with the problem."*

**Aha:** a bridge is twisted by the *difference* between your downs at the two shots. Both from the ground, or both from the wall: flat. One from each: on edge, which is your floor.
**Visible goal:** a lit mouth on the E wall, seen from spawn through a glass screen, beyond a 10 m wide trench.
**Architecture:** the E wall is a road, broken by a trench. Above it, a hidden loft with the light source, reachable only on foot up the wall.

### Layout, size `[66,44,64]`
```ts
b.carve([2,2,2],[50,20,60]);            // lower hall
b.carve([50,2,24],[62,20,34]);          // trench: 10 wide, 12 deep into the E wall
b.carve([26,22,36],[50,40,60]);         // loft
b.carve([42,20,50],[50,22,58]);         // opening between hall and loft, along the E wall
b.fill([6,2,20],[47,9,22]);             // screen, solid base
b.glass([6,9,20.8],[47,20,21.2]);       //   glass above: K and the goal are visible, shots are not possible
b.fill([47,2,20],[50,9,22]);            //   low part, bridge passes above it
b.carve([50,13,8],[60,17,12]);          // goal mouth
b.carve([54,13,12],[60,17,21]);         // exit room
b.box([48.15,2,34.2],[48.75,10.3,34.6],'brass');  // post, see shortcuts
b.paint('+z',[30,31,36],[33,33,37],'ceramic');    // S0 3(x) by 2(y), centre (31.5, 32, 36)
b.paint('+z',[47,9,2],[50,12,3],'ceramic');       // K, notched:
b.paint('+z',[47,11,2],[48,12,3],'graphite');     //   missing corner
```
| id | entity |
|---|---|
| `br` | bridge `[31.5,32,60]` dir `-z`, side `x` |
| `plTurn` | plumb `[40,2,50]-[44,6,56]` down **`+x`** |
| `plBack` | plumb `[46,2,36]-[50,6,40]` down `-y` |
| `plTrench` | plumb `[58,2,24]-[62,20,34]` down `-y` |
| `plLoft` | plumb `[26,38,36]-[50,40,60]` down **`+x`** |
| `plX` | plumb `[54,13,15]-[60,17,21]` down `-y` |
| `exit` | exit `[57,13,19]` dir `-z` |
| spawn | `[10,2,50]`, yaw -90 |

No rift is needed to turn: `plTurn` and `plBack` switch you between ground and wall for free. Both rifts belong to the bridge.

### Solution
1. Walk into `plTurn`: `d = +x`, fall 6 m to the E wall.
2. Walk "up" through the opening into the loft. Fire A at S0. For you it is a wall: `u = -x`.
3. Walk back down to `plBack`: `d = -y`.
4. Go round the screen by its west end (x 2-6) into the north court. Fire B at K from the ground: `u = +y`, centre (49, 10.5).
5. The bridge enters S0 with side `x = -u_in` and leaves K with side `-u_out = -y`. It runs +z as a vertical sheet at x = 49, y 9.8-11.2.
6. Return to `plTurn`. At `d = +x` that sheet is a walkway 1 m above the E wall. Jump on, cross the trench, step off at z < 24, walk to the mouth, fall in, walk +z into `plX`, exit.

| S0 fired at | K fired at | Side leaving K | For a walker on the E wall |
|---|---|---|---|
| wall (`-x`) | wall (`-x`) | `x` | a fence |
| **wall (`-x`)** | **ground (`+y`)** | `y` | **a floor** |

S0 can never be fired from the ground: the loft hides it. That leaves these two rows.

### False first idea
Standing on the wall you can see both patches, so you fire both from there. The bridge appears, crosses the trench beautifully, and is a fence: edge-on, 2.2 m above your floor.

### Shortcuts
- *Tightrope on the fence's edge:* a box hull can balance on it, and `plTurn` could drop you on top. The brass post at z 34.2 stops the fence (centre ray x 48.5, y 10) at the near lip, but the true bridge (x 49) passes it. Solver: with the fence ending at z 34, goal unreachable.
- *Walking through S0 to K yourself:* S0 is 17 m above the E wall.
- *Jumping the trench:* 10 m against a 4 m jump.
- *K before S0:* works, order is free. The glass screen stops shots from the southern ground, so firing K from the ground takes a deliberate walk to the north court.
- Solver: goal unreachable without a bridge, reachable with the on-edge bridge.

### Softlock
Trench: `plTrench`, then walk out into the hall. Loft ceiling: reachable only by entering K at `d = +x`; `plLoft` returns you to the wall. A fence in your way: close the rifts. Solver: no dead spots.

### Hints
1. The bridge is there. It is just not lying the way you are.
2. If both shots are fired with the same down, the bridge stays as it was. Make the downs differ.
3. Fire at the loft patch while standing on the wall. Fire at the north patch while standing on the ground.

---

## 9. Chamber 7: Six Floors

*"Down is down. Down is down. Down is... where are you going?"*

**Aha:** the last weight opens the exit and closes your only way off the ground. So it must leave **after** you have. From one hole in the N wall, the cube falls west and you fall up.
**Visible goal:** a 20 m block hanging in the middle of a 60 m cube, with a lit hatch in its belly, straight above the white patch.
**Architecture:** all six faces dressed as floors, each with its own lamps. The solution uses each of the six downs exactly once.

### Layout, size `[68,68,68]`
```ts
b.carve([4,4,4],[64,64,64]);
b.fill([24,28,24],[44,48,44]);          // the kernel
b.carve([31,28,31],[37,46,37]);         // belly shaft
b.carve([37,36,31],[42,46,37]);         // exit room
b.carve([2,4,55],[4,8,59]);             // J niche
b.fill([4,4,50],[16,10,52]);            // fin: hides J from Y
b.carve([64,4,56],[65,7,58]);           // E recess, facing J
b.carve([3,20,12],[4,23,15]);           // W recess, facing X
b.carve([12,20,64],[14,23,65]);         // S recess, facing Z
b.paint('+y',[32,4,32],[35,5,35],'ceramic');   // Y, notched, under the hatch:
b.paint('+y',[32,4,34],[33,5,35],'graphite');
b.paint('+x',[2,4,56],[3,7,58],'ceramic');     // J, ground level, centre (2, 5.5, 57)
b.paint('-x',[63,20,12],[64,23,15],'ceramic'); // X, notched:
b.paint('-x',[63,22,12],[64,23,13],'graphite');
b.paint('+z',[12,20,4],[14,23,5],'ceramic');   // Z, centre (13, 21.5, 4)
```
| id | entity |
|---|---|
| `c1`, `c2` | weighted cubes at `[30,4.4,52]`, `[38,4.4,52]` |
| `c3` | weighted cube at `[44,20,4.4]`, down **`-z`**: lying on the N wall from the start |
| `be` | button `[65,5.5,57]` dir `-x`, accepts `cube` |
| `bs` | button `[13,21.5,65]` dir `-z`, accepts `cube` |
| `bw` | button `[3,21.5,13.5]` dir `+x`, accepts `cube` |
| `hatch` | door `[31,28.2,31]-[37,28.6,37]` through `y`, when `be & bs & bw` |
| `gate` | door `[3.6,4,55]-[4,8,59]` through `x`, when `!bw` |
| `plNE` | plumb `[60,4,4]-[64,64,8]` down `-y` (touches N, E, ceiling) |
| `plSW` | plumb `[4,4,60]-[8,64,64]` down `-y` (touches S, W, ceiling) |
| `plX` | plumb `[38,36,31]-[42,46,37]` down `-y` |
| `exit` | exit `[40,36,34]` dir `-x` |
| spawn | `[34,4,52]`, yaw 0 |

### Solution
1. **`+z`:** A on Y, B on Z. Drop `c1` into Y. It crosses to the S wall in 2.8 s: `bs`.
2. **`+x`:** B on J (step south past the fin to see it). Drop `c2` into Y. It crosses to the E wall: `be`.
3. Walk north of Y (z < 31) and fire A at it: `u = +z`. B is still on J.
4. **`-z`:** walk into J. `d' = -z`. You rise while falling north 29.5 m in 1.9 s, landing on the N wall at y about 14.
5. Fetch `c3` and carry it along the N wall to Z. Both of you share `d = -z`.
6. A on Z, B on X (a wall for you, `u = +z`, allowed by the notch).
7. **`-x`:** drop `c3` into Z and stay. It falls 60 m west onto `bw`. The hatch opens. Behind you, `gate` closes.
8. B on Y. Step into the same hole.
9. **`+y`:** `d = -z = -n(Z)`, exit normal `+y`. You fall up out of the floor, 24 m to the hatch and 18 m further to the cap: 2.3 s, 37 m/s.
10. Walk +x into `plX`: `-y` again, the sixth and first down. Exit.

X's two rolls put its centre at (21.5, 14) or (21, 13.5). `bw` is within 0.5 m of both.

### False first idea
Treat the three buttons as errands. Bring `c3` to the ground and send it west like the others. All three lines turn mint, the hatch opens above your head, and `gate` shuts. You stand under an open door with no way to fall up.

### Shortcuts
- *Falling up from the ground:* needs two floor patches. Y is the only one and holds one rift.
- *Leaving after `bw` is down:* J is the only ground-level wall patch. Solver: with `gate` shut and the hatch open, a player on the ground cannot reach the goal; from the N wall they can.
- *Outrunning the cube (send it, refit B from X to J, jump into Y):* the flight takes about 2.7 s. The fin forces a run of about 10 m each way to see J, nearly 4 s.
- *Remote trigger from the E wall:* Z only rolls along y, so a player at `d = +x` cannot fire it.
- *Ride `c3` to the W wall, then use J as a floor patch:* placing the cube shuts `gate`. Firing the cube off J itself and slipping out during its flight works; it is the same insight, performed on another wall. Kept.
- *Dropping `c3` back through Z too early:* only `bs` depends on Z as an exit, and that is done from the ground first. Any order of `bs` and `be` works.

### Softlock
All faces are open planes leading to `plNE` or `plSW`. Falling up onto a closed hatch: walk off the kernel's edge, fall to the ceiling, walk to a corner. After the false idea: Y to X takes you to the W wall; lift `c3` off `bw`, `gate` reopens, carry it to `plSW`. `c3` can go back to the N wall by repeating steps 3-4 while carrying it. No cube can be destroyed. Solver: no dead spots.

### Hints
1. Everything is lit and you are still on the ground. Which weight should have waited?
2. The west button closes your way off the floor. Be off the floor before you press it.
3. Take the third cube to the white patch on the north wall. Send it west from there, then move the other rift to the floor patch and follow through the same hole.

---

## 10. Build order and risks

1. Implement and unit-test the table in section 1 first, including the frozen `u` and the fizzle rule. Chambers 2, 4, 6 and 7 fail without them.
2. Then the perpendicular exit push (assumption 4). Test chamber 2, step 2.
3. Highest physics risk: loop stability in chamber 5.
4. Highest readability risk: chamber 6. Give the bridge a visible "width" pattern so the twist reads at once.
5. Exits always stand upright in `-y` behind a last plumb field, so `ExitDef` needs no change. PLUMB gets the last word on which way is down, every time.
