# The Loom • seven machines for two holes

These are independent chamber candidates, in teaching order. Only the first is an introductory puzzle. The act labels describe where each would fit, without assigning campaign slots. All seven keep ordinary gravity.

## Reading the plans

Each schedule below is a compact transcription of the level API. Coordinates are metres, always **x y z**. North is −z. East is +x.

- Start solid, `gun='both'`, graphite defaults. `C hi` means `carve([4,2,4],hi)`, with `size=hi+[4,4,4]`. `F lo / hi` means `fill`. `box`, `glass`, `grate` and `stairs` use the builder arguments as written. Deck tops are the second coordinate of the upper bound. Unless labelled otherwise, the bottom is a dry recovery floor at y=2.
- `P name normal lo / hi` means `paint(normal,lo,hi,'ceramic')` **after** the fills. Bounds select the empty cells. These are the only bright faces. All have four metres of backing. Use dark brass index marks just outside the white rectangles, aligned to the stated aim points. Keep the faces themselves clear. In Act III use plaster for the same patches.
- `S` gives spawn feet and yaw in degrees. Lines starting with an entity type give its ID, then position, facing and named options. Boxes use the same slash notation. An expression after `if` is the exact `when` string. Omitted power is continuous. All pedestals and buttons face +y. Exits give the lift's floor position and the direction toward the approaching player. Use mint/amber circuit traces with distinct notch counts for different circuits. Give each latch a persistent indicator at the place it records.
- The numbered routes give **rift centres**. Either colour can start a pair. With two vertical faces, a ray at height h exits at h + output centre y − input centre y. Horizontal displacement along local right changes sign. Aim along the marked centreline unless a step says otherwise. A bridge height denotes its central sheet. The small offsets above decks keep its ray clear of the floor.
- Use straight sightlines to the upper lift fascia as the first frame. Keep decoration out of the listed rays, stair runs and apertures. The final table reports headless route and recovery checks against these schedules. Visual composition still needs an art pass.

## 1 · Return Address

**Act II opener · Easy.** *Both replies are due at once.*

Two huge parallel brass tuning forks span a 56 m hall. The lift is framed by the gap between the short teeth on the middle island. Looking north reveals two laser impacts at different heights. Looking back reveals a dark socket immediately above one emitter and below the other.

**Insight.** A rift has room for the reply. The two beams need to keep their vertical separation while trading lanes in opposite directions.

**First idea.** Shoot both bright impact points exactly. The lower ray goes up a metre, the upper goes down a metre, and each strikes the other's **emitter**. Both dark sockets remain plainly visible beside the illuminated mounts.

```text
C 60 22 44
F 4 2 18 / 14 6 36
F 26 2 18 / 34 6 36
F 48 2 18 / 60 6 36
F 31 6 22 / 33 8 26
F 27 6 28 / 29 8 32
stairs 7 2 13.2  width=4 rise=4 +z
P west +z 17 8 4 / 19 13 5
P east +z 41 8 4 / 43 13 5
S 9 6 27  yaw=-90
laser send 18 10.5 44 -z
laser reply 42 11.5 44 -z
receiver low 42 10.5 44 -z
receiver high 18 11.5 44 -z
bridge out 4 6.12 24 +x side=z if low
bridge back 60 6.12 30 -x side=z if high
exit lift 56 6 27 -x if low & high
```

**Route and proof**

1. From (12,6,22) both north faces are in open air. Match the brass half-height ticks at **(18,11,4)** and **(42,11,4)**. Each beam is 0.5 m off its aperture centre, inside the 1.2 m vertical half-height. Both horizontal offsets are zero.
2. The west beam leaves east at 10.5 and the east beam leaves west at 11.5. Both run 40 m back to their own matching socket. Equal-height errors cancel. A height difference under 0.45 m still registers on axis. Allow 0.15 s for a stable reading and 0.4 s for full bridge extension. The two halves grow in opposite directions.
3. Walk east along z=24, turn at x=30 through the notch at z=27, then follow z=30 east. The two brass teeth stop the respective sheets at x=31 and 29. The beams pass at least 4.33 m above the walking surface. Looking back from the lift, the two halves of the path sit between the paired laser tracks like the crossbars of a giant H.

**Bypasses and recovery.** The gaps are 12 and 14 m. Neither sheet alone spans both. Even the tallest island tooth is below the beams, and the only rifts are over the north trench. The lift independently checks both sockets. A bad adjustment from either island can be repaired from there. After a fall walk around the north ends to the stairs at x=9. No stored state.

**Hints**

1. Count the sockets on the wall behind you.
2. One opening can be an entrance and an exit at once.
3. Put both centres on the same brass line, halfway between the two beam heights.

## 2 · Leave of Absence

**Act II · Medium.** *Please arrange cover before removing a member of staff.*

A 20 m dry canal splits a low optical workshop from its empty twin. A lens already turns the corner of a laser path. Its glow has laid a walkway all the way to the visible lift. The matching brass cradle over there is empty.

**Insight.** Replace a lens with a longer, folded path that goes through the lens's vacated footprint. The same light can then use that lens a second time, **after** it has paid for the crossing.

**First idea.** Take the lens to the far cradle. The walkway retracts at your feet. Returning the lens works immediately, which makes the apparent need for a second lens very convincing.

```text
C 60 22 44
F 12 2 12 / 22 8 32
F 42 2 12 / 56 8 32
F 45 8 10 / 51 22 12
box 51.85 11.15 23.85 / 54.15 22 26.15
stairs 13 2 39.2  width=4 rise=6 -z
P runout -z 15 6 43 / 17 10 44
P return +x 4 6 17 / 5 10 19
S 19 8 25  yaw=-90
laser feed 16 8.5 4 +z
cube lens kind=lens 16 8.4 18 yaw=-90
relay toll 31 8.45 18
bridge span 4 8.12 26 +x side=z if toll
button dock 48 8 18 accepts=cube
receiver finish 48 8.4 12 +z
exit lift 53 8 25 -x if toll & dock & finish
```

**Route and proof**

1. Check the initial lens forward vector is +x. The feed strikes 0.1 m above its centre. Its outgoing ray passes 0.05 m below the relay centre. Walk out to see the plate and the socket facing it, then return. Engrave the two original lens axes into the deck and continue the marks out to the two white panels.
2. From (20,8,23), fire at **(16,8.5,44)** and **(4,8.5,18)**. Both lines descend from y=9.6 to 8.5 over open deck or air. Neither crosses the cube. Nothing changes yet.
3. Approach from (17,8,19), facing diagonally toward the lens. Take it and back diagonally southeast off both lines. The now unobstructed ray travels south for 40 m, returns from the west, passes exactly through (16,8.5,18) and reaches the relay 0.05 m high. Let the walkway settle. Stay east of x=17 and south of z=19 while carrying it to z=26. There is no need to stand in either beam.
4. Cross at z=26. At **(48,8,19.5)** face north, stop and release. A level 1.5 m carry puts the lens over (48,8,18). It settles at 8.4, intercepting the beam 17 m downstream of the relay. The final six metres run straight north. The 0.45 m radius allows about 4° yaw error from centre. The light turns beside you and the crossing stays up behind you.

**Bypasses and recovery.** A walk across without the cube cannot satisfy `dock`. The two patches are 8 and 12 m away from the nearest relevant deck edges. Neither opens onto the far side. Even a cube-assisted jump cannot clear 20 m. The receiving pier and the box above the lift extend to the ceiling so neither has a roof that can trap a thrown lens. A dropped lens on the bottom can be carried back up the south stairs. If left on the far deck it is downstream of the toll, so restore the bypass and walk back to it. A lens left on the input side is accessible from the same stairs. Close the pair to clear a lens in a mouth.

**Hints**

1. What does the walkway actually measure?
2. Continue both legs of the original right angle backwards until they hit white.
3. Join the south end of the feed to the west end of the return. Back away diagonally with the lens, then aim it north on the far plate.

## 3 · The Return Service

**Act II or III · Medium–hard.** *There is no need to change trains. Change the station.*

Three parallel 56 m wind lanes hang above a turbine hall. Two west-wall station mouths face a long blank east wall. A third mouth is at the east end of the northern lane. The lift glows across the empty strip between the two southern platforms.

**Insight.** During a timed reversal there is a long interval when the rider is inside the permanent part of the stream. Replace the mouth just vacated. The next forward stroke will deliver the rider somewhere else.

**First idea.** Link the two station mouths directly. Both are dry. Feed the boarding station instead and ride backwards without changing anything. The flow arrows reverse again and politely bring you back to the same platform.

```text
C 60 26 74
F 20 2 34 / 32 11 46
F 26 2 56 / 50 11 72
F 50 2 54 / 60 17 74
stairs 29 2 23.2  width=3 rise=9 +z
P throat -x 59 10 11 / 60 14 13
P home +x 4 10 35 / 5 14 37
P away +x 4 10 59 / 5 14 61
S 26 11 42  yaw=-140
pedestal tide 24 11 38 hold=12
funnel wind 4 12.5 12 +x reverse=tide if !landed
trigger landed 35 11 58 / 47 16 62
bridge gangway 27 11.12 74 -z side=x if landed
exit lift 44 11 65 -z if landed
```

**Route and proof**

1. Before pressing anything, from (26,11,40) link **(60,12.5,12)** to **(4,12.5,36)**. The shot to the throat stays north of the end wall, above the stairs. The stream now points east across the boarding deck. Remember the colour on the west wall.
2. Stand on the north side of the pedestal near (24,11,37.2), use it and step north into the stream at z=36. The body centre at y=11.875 is 0.625 below the axis, within the 1 m radius. Let go of movement. Boarding in 0.5–1.5 s leaves 10.5–11.5 s of reverse. The 20 m to the west mouth take 5 s at 4 m/s.
3. Emerge from the east throat going west, still in reverse. **Keep the east throat.** Shoot the west-wall colour at **(4,12.5,60)**. There are about 5.5–6.5 s before reversal and all the forward return time too. From (40,12.5,12) the diagonal crosses z=36 at x=22, above the boarding floor and west of the pedestal. The entire destination is visible above open air.
4. At expiry you are around x=34–38 in the trunk, at least 30 m from the source. The wind takes you back east, out of the new western mouth, then 31 m east in 7.75 s. At x=35 the receiving platform has already extended 9 m under you. The trigger cuts the wind, drops you onto solid ground and unfurls a pedestrian return gangway between both stations. Walk to the lift.

**Bypasses and recovery.** The nearest dry gap between platforms is 10 m. Lane centres are 24 m apart. Removing the throat while approaching home leaves a fall of only about 10 m to the basin, far too little to coast 16–20 m to the wall from the dock. A skilful late switch right at the mouth is a valid compressed solution. On a missed switch, ride back and close the pair over home around x=24. An earlier fall lands on the dry floor. The stair is on the north edge of home. The pedestal rearms after 12 s. After arrival the gangway runs over both decks at x=27, so the one-shot cutoff can never strand the player.

**Hints**

1. Watch which stretch of wind exists with both rifts closed.
2. Ride backwards until you are in that stretch. One of the two colours is now on an empty platform.
3. Keep the east opening. Move the west one from the near station to the far station before you return to the east wall.

## 4 · The Falling Second

**Act II closer or Act III · Hard.** *A brief interruption has been extended indefinitely.*

A 68 m viaduct passes a colossal suspended clock. The pendulum is a cube, the hand a horizontal laser, and the four-metre-high brass weight beneath it carries a plate. Through the glass across the southern end you can see the lift and, in front of it, a rift-clearing curtain. Give the gate and the lift separate large lamps, a hollow disc and a solid disc.

**Insight.** The cube has two successive jobs in one fall. Stretch its shadow into a long pause using the far end of your own walkway. Crossing the curtain resumes the fall.

**First idea.** Call a cube onto the obvious plate. The laser line breaks for an instant on the way down, too briefly for the gate to lift. The plate lights the other lamp. The two signals are in the right order but separated by less than a second.

```text
C 72 26 56
F 4 2 28 / 18 10 40
F 38 2 25 / 54 10 40
F 4 2 40 / 72 10 56
F 27 2 9 / 33 6 15
stairs 8 2 18.4  width=4 rise=8 +z
glass 4 10 40 / 44 26 40.2
glass 48 10 40 / 72 26 40.2
glass 44 14 40 / 48 26 40.2
P head -x 71 8 31 / 72 12 33
P clock +z 29 14 4 / 31 18 5
S 12 10 34  yaw=-115
bridge hand 4 10.12 32 +x side=z
pedestal wash 14 10 30 hold=2
dropper tube 30 25 12 -y kind=weighted cube=bob if !wash
laser tick 4 16.5 12 +x
relay supply 20 16.5 12
receiver eye 72 16.5 12 -x
button anvil 30 6 12 accepts=cube
trigger admitted 44 10 38 / 48 14 40 if supply & !eye & !wash
door escapement 44 10 40 / 48 14 40.2 through=z if admitted | (supply & !eye & !wash)
field cut 4 10 43 / 72 26 43.2 rifts=true
exit lift 46 10 51 -z if admitted & anvil
```

**Route and proof**

1. Observe the first free fall. The beam crosses the fall line exactly at (30,16.5,12). Even allowing 0.8 m of cube and a drop of only 7 m before contact, speed is at least √224 ≈ 15 m/s. A shadow lasting about 0.05 s may register only as a glint on the laser, shorter than the receiver debounce. Place the hollow-disc motif directly behind the missing segment on the clock. The lower plate alone cannot open the lift.
2. From (16,10,34) put one rift at the end of the walking sheet **(72,10.5,32)**, the other at **(30,16.5,4)**. The shot to the end slopes from y=11.6 to 10.5 above the sheet. The north shot rises over the plinth. The emerging sheet runs south along x=30 at 10.12 + 6 = **16.12**. Its width axis becomes x. The drop line is 8 m down its centre.
3. Press `wash`. Two seconds later the rising edge of `!wash` recalls the old cube and calls a new one. The tube takes 0.35 s to dispense it. The cube lands with centre about y=16.57 including the 0.05 m half-thickness of the sheet. Its bottom and top straddle the beam with at least 0.33 m of tolerance. The 1.4 m sheet gives a centred 0.8 m cube 0.3 m spare on each side. The upstream relay stays lit while the eye goes dark. Wait for the gate to stay up.
4. Walk on the original sheet to x=46. Turn south and enter the marked threshold at z=38. It records admission before any part of the player can touch the curtain 5 m farther on. Walk through. Both holes disappear, the first sheet stays, and only the clock's shelf vanishes. Look back through the glass. The cube drops vertically 10.17 m in √(10.17/8) ≈ **1.13 s**, relighting the eye, striking the plate and starting the lift.

**Bypasses and recovery.** The empty trip to the gate is over 30 m from the call pedestal, at least 5.45 s even in a straight line. The one short shadow occurs near 3 s after pressing. Blocking the supply upstream fails the relay check. A body at the clock cannot occupy the threshold simultaneously. Glass seals the entire southern end from y=10 to the roof, with solid rock below. Manual closure after admission is a valid discovery. The admission trigger keeps the door open both ways. If a sheet was off-centre, close the pair, return via the permanent viaduct and call again. The tube reissues its named weight on each rising edge. Even entering the high mouth leaves an open drop to the walkable basin. Return via the north stairs. The only place to stand south of the curtain is the full-width exit deck.

**Hints**

1. Watch the upper beam while the cube is still falling.
2. Keep the shadow in place long enough to reach the gate. The walkway continues well beyond your destination.
3. Join its east end to the high north wall, call a fresh cube, then walk through the gate and the curtain.

## 5 · Selvedge

**Act III · Hard.** *The floor has been filed on edge.*

An immense vertical ribbon rises through a flooded-looking dry hall. Two straight brass sight lines on the starting deck meet at its foot. Beyond it a low maintenance gallery faces a pair of sentries. Through the length of the gallery you can see a lift across a missing last span. Use the same brass edging on the exposed side of the gallery and the missing span.

**Insight.** The bearing from which you shoot a ceiling determines which way a bridge lies at a wall. Use the **same two centres** twice. A quarter turn in the aiming position turns cover into a road.

**First idea.** Lay a horizontal bridge straight to the lift. The last gap looks solved immediately. At the gallery the same beautiful floor leaves a full line of fire across your chest. A second tempting solution, a permanently upright screen, ends at an 18 m gap with a luminous knife edge.

```text
C 76 26 44
F 8 2 8 / 22 8 22
F 22 2 17 / 50 8 22
F 68 2 17 / 76 8 27
F 4 2 23 / 24 26 24
F 22 8 16 / 46 26 17
F 26 2 30 / 35 10 35
F 35 2 30 / 45 7 35
box 22 10.15 17 / 46 26 23
box 47 8 19 / 50 8.5 21.2
box 47 8.5 20.55 / 50 9 21.2
box 55 11.2 17 / 60 26 27
stairs 29.2 2 9  width=4 rise=6 -x
P crown -y 12 25 12 / 16 26 16
P track +x 4 8 21 / 5 11 23
S 12 8 20  yaw=-92
bridge ribbon 14 8 14 +y side=x if !trim
pedestal trim 11 8 18 hold=5
sentry first 30 10 32 yaw=0
sentry second 40 7 32 yaw=0
pedestal blind 48 8 18
door shutter 20 7 28 / 53 16 28.3 through=z if !blind
exit lift 73 8 21 -x if blind
```

**Route and proof**

1. The short pedestal temporarily blanks the projector so the sheet is rebuilt even when its endpoints stay fixed. Press it and place the wall mouth at **(4,9.2,22)**. Stand on the west index **(9,8,14)**, look east and up, and shoot **(14,26,14)**. Both are unobstructed inside the starting bay. The two-shot route via the index is under 10 m of walking, leaving over three seconds to aim. The timer only restores the projector. It never removes the protection mid-crossing.
2. The ceiling shot projects along x in plan, so the aperture's long axis is parallel to the incoming width x. The rift maps that width to the wall's up axis, ±y. Along +x at z=22 the screen therefore spans **y=8.5–9.9**. Walk on z=20. The sentries sight from y=11.15 and 8.15 toward your centre at 8.875. The screen is 2/12 of the way from you to them, so the two rays cross it at 9.25 and 8.75. Both are well inside the upright sheet. Their 0.50 m separation keeps one horizontal sheet from screening both. The short solid wall south of the start protects both aiming stations.
3. At z=20 each north-facing sentry is 12 m away in depth. Its 50° half-angle covers ±12 tan(50°) ≈ 14.3 m along x, within the 28 m range. Even x=26–44 alone gives 18/5.5 ≈ 3.27 s exposed without cover, far beyond 1.1 s. The low roof leaves only 0.4 m of jump room. Walk to x=48, use `blind` and watch the full brass shutter descend between the balcony and both guns. It stays closed. Return west under cover.
4. Press `trim` again. Leave the west-wall mouth alone. This time shoot the same ceiling centre from the **south index (14,8,20)**. The long axis is now z, so x is the short axis and maps to ±z at the wall. The ribbon returns as a horizontal floor centred at y=9.2, spanning z=21.3–22.7. Its centre ray is below the gallery soffit. Walk the ordinary gallery again. At x=48 use the two half-steps and move diagonally onto the ribbon past the end of the soffit. Follow the line of the old shield across the last 18 m, then step down to the lift.

**Bypasses and recovery.** The gallery roof leaves only 0.9 m above the flat sheet. Farther on, the lintel at x=55 leaves 1.95 m over the flat floor, but at most 1.3 m over the upright edge. The lowest legal wall centre is 9.2. Even a perfectly balanced player cannot walk the edge under that lintel. The north wall closes the back of the gallery, and the sentry balcony is 8 m away across open air. The two white faces lead to the starting bay. The tall end of the gallery has no white face. The ceiling axis snaps to x or z. Firing diagonally chooses one of those two outcomes. A missed roll is reversible every 5 s. Use the east-facing side of the starting block to find the return stair at z=11. The basin connects around x=50–68 and the shutter stops 5 m above its floor. A fatal exposure returns to the protected spawn.

**Hints**

1. Which way does the long axis of a ceiling rift point?
2. The two lines on the floor are places to stand. Shoot the same point overhead from each.
3. Stand west of the projector for a wall, close the brass shutter, then stand south of it for a floor. Keep the west-wall opening.

## 6 · The Pilot Light

**Late Act II or III · Very hard.** *The starting current must be returned in full.*

A black switchboard spans the east wall. High up, a short-lived pilot beam strikes it. Lower down is the mouth of a dark horizontal generator circuit. A freestanding ring between the board and a lens cradle has two engraved arrows pointing in opposite directions. A brass conductor visibly runs from the ring back to the main laser. Across the canal, the lift and a third, very high socket share one illuminated frame.

**Insight.** Build a physical memory cell. Start the generator with light from the east, then make its own light traverse the same ring from the west. The hole that was an output becomes an input without moving.

**First idea.** Use the pilot to light the final socket. It glows for seven seconds. The ring stays dark and the bridge never extends. Or prime the ring and immediately switch to the socket. Without a prepared return path the generator dies as soon as the starter leaves.

```text
C 56 26 50
F 36 2 18 / 52 8 42
F 4 2 30 / 20 8 46
F 10 12 38 / 12 26 42
stairs 37 2 10.8  width=4 rise=6 +z
P start -x 55 11 11 / 56 15 13
P bus -x 55 6 27 / 56 10 29
P output +x 4 11 39 / 5 15 41
S 40 8 36  yaw=90
dropper stock 39 14 34 -y kind=lens cube=optic
field sieve 27 2 32 / 27.2 26 39 cubes=true
pedestal crank 42 8 33 hold=7
laser pilot 4 13.5 12 +x if crank
button socket 48 8 28 accepts=cube
relay ring 52 8.45 28
laser main 48 8.5 4 +z if ring & socket
receiver load 10 13.4 40 -x
bridge dividend 56 8.12 36 -x side=z if ring & socket & load & !crank
exit lift 8 8 36 +x if ring & socket & load & !crank
```

**Route and proof**

1. On the west side of the cradle stand at **(46.5,8,28)**, face +x and lower the lens onto (48,8,28). The system is cold. There is no aiming deadline. A brass ruler on the floor runs from under the cradle to the ring. Keep the outgoing ray level.
2. From near (42,8,31), join **(56,13.5,12)** to **(56,8.5,28)**. Both rays leave above the deck. Press the crank and stay south of z=30. The pilot crosses the hall eastwards, loses 5 m at the pair and returns west at 8.5. It crosses the ring 0.05 m high **before** it gets to the lens. With the plate down, the generator fires.
3. Its +z beam reaches the lens 0.1 m above centre. The lens sends it east at 8.4 through the same ring, 0.05 m low. The mouth is just 8 m from the lens. Let the pilot expire. Those seven seconds give you time to watch the handover. If the ring stays mint, the generator is sustaining itself. If it dies, adjust in darkness and crank again.
4. Keep the lower east mouth and replace the pilot mouth with **(4,13.5,40)** from (38,8,19). At x=10 the shot has z=36.29, clearing the north edge of the suspended load cabinet by 1.71 m. The generator ray enters the former output at 8.4, rises 5 m and travels east at exactly 13.4 for six more metres. A 14 m total throw gives about 1.84° of angular tolerance to the 0.45 m socket. After the signal settles, walk west along z=36. The lift opens beside the glowing cabinet while the crank remains visibly black.

**Bypasses and recovery.** The socket is 5 m above the lens and behind the 16 m canal. A direct high pilot shot cannot pass the explicit `!crank` condition. A displaced lens loses the cradle contact. The ring is upstream of the reused opening, so closing the pair leaves a correctly aligned generator running. Breaking the loop deliberately by lifting the lens is safe from the side. The bridge crosses a cube-only curtain and the dropper replaces a dissolved lens. If both player and lens fall short of the curtain, walk back up the north stair. From the far platform the output is visible from its southwest corner at (7,8,44), west of the cabinet. A walk off the edge returns to the same basin.

**Hints**

1. Trace the brass wire from the ring. What makes the generator turn on?
2. The ring can see light travelling either way. Arrange the generator to pay its own running cost.
3. Point the seated lens east. Link the upper and lower east panels and crank. Once the pilot dies, keep the lower hole and move the upper one to the west output.

## 7 · Load Bearing

**Act III capstone · Very hard.** *The instrument table is included in the instrument.*

A colossal loom has one overhead shuttle carrying two closely stacked strands. A low brass customs desk stands on a middle tower. At its upper edge a pair of alignment marks extend over empty air toward a glass-fronted socket. The far lift and its firing plate are visible straight past the north end of the tower. Mark the trial pedestal with one open circle and the firing plate with a double circle.

**Insight.** The bridge is a portable optical table. The same rifts that set its height also set the height of a second, normally dark strand, exactly one lens radius above it. Put the lens on the light itself and board downstream. The segment beyond the lens remains walkable after the laser leaves it.

**First idea.** Carry the lens all the way to the firing plate. The test beam obediently skims the entire bridge, lights the first ring, and keeps going straight. From the far deck you can see exactly where the crosshair over the void was meant to turn it. The laser axis runs a full metre out from the middle tower’s solid lip.

```text
C 76 28 56
F 8 2 10 / 20 8 22
F 34 2 10 / 48 8 28
F 34 2 28 / 48 12 33
F 66 2 26 / 76 12 44
F 38 2 42 / 42 28 44
stairs 10 2 29.2  width=4 rise=6 -z
stairs 42 8 23.2  width=4 rise=4 +z
glass 36 2 35.2 / 44 28 35.4
P shuttle +z 27 14 4 / 29 18 5
P low +x 4 6 15 / 5 10 17
P high +x 4 10 33 / 5 14 35
S 14 8 14  yaw=-105
bridge warp 28 16.1 56 -z side=x
pedestal recall 10 8 19 hold=1
dropper rack 17 14 19 -y kind=lens cube=prism if !recall
field drain 4 2 4 / 76 2.8 56 cubes=true
button weigh 38 8 19 accepts=cube
latch stamped set=weigh
field seal 4 9 30 / 4.15 16 38 rifts=true if !stamped
pedestal proof 36 12 30 hold=5
button fire 68 12 30 accepts=player
laser weft 28 16.5 56 -z if stamped & (proof | fire)
relay straight 36 12.5 34
relay turn 40 12.5 38
receiver read 40 12.5 42 -z
latch signed set=stamped & fire & straight & turn & read
exit lift 72 12 30 -x if signed
```

**Route and proof**

1. From (14,8,14) shoot **(28,16.5,4)** at the top of the north wall, then **(4,8.5,16)**. The outgoing strand runs east along z=16 at 16.1 − 8 = 8.1. Bring the lens across the 14 m gap and place it on the middle plate at (38,8,19). The stamp lights permanently and the thin null curtain at the high mouth goes out. Pick the lens up again.
2. Climb the eight half-steps at x=44. Park the lens on the upper deck. From (44,12,31), leave the north rift in place and move the west one to **(4,12.5,34)**. This sightline stays at y≥12.5, north of the glass, above the upper lip. Now the sheet runs at 12.1. Its top is at 12.15, so a resting cube centre is **12.55**. The stacked laser exits at **12.5**. The important 0.4 m separation survives any common shift in this pair.
3. Press `proof` once without the lens on the line. The bright strand lights `straight`, misses the glass bay and draws the path to the far bank for five seconds. Wait for dark. At the etched arrow **(40,12,32.5)** face +z and release the lens level and stationary over z=34. Its footprint spans z=33.6–34.4 on a strip spanning 33.3–34.7. The stone ends at z=33. The glass starts at 35.2. The cube has 0.3 m lateral support to spare and there is no rail underneath it.
4. Test again from the pedestal. The incoming laser passes (36,12.5,34) and enters the lens 0.05 m low. The outgoing ray passes through glass at 35.2, the second ring at 38 and the socket at 42, all 0.05 m below the lens centre. The tighter angular limit is the socket, atan(√(0.45²−0.05²)/8) ≈ 3.2°. All three lights should be on. The single-circle test cannot sign the release.
5. Board at x=46 on the **east** side of the lens. The lip ends at z=33 and the strip starts at 33.3, a 0.3 m seam under a 0.6 m hull. Step across or make a short diagonal hop. The projector spends 52 m reaching the north wall and another 62 m to x=66, within the simulation's 120 m sheet limit. The final stone deck catches the strip with 6 m to spare. Walk across, step north onto `fire` and look back west. Both paths ignite under the same pair of rims. One bends away at the suspended lens, the other still joins the two banks. The lift records the live reading and stays open when you leave the plate.

**Bypasses and recovery.** The high mouth is inaccessible to shots before the weigh-in. Both horizontal gaps exceed 13 m and all white faces are on the north or west boundary. The two rings force a turn in mid-air. For a bend at z=34 from the far bank, x≥66, even a perfect shot at the socket would pass z=38 at x≥53, missing the second ring by 13 m. There is no stone on the incoming axis at the required turn. Walking back from the final plate switches the laser off, leaving the floor intact for adjustments. Any cube that reaches the bottom is recycled. The stair at x=12 returns to the rack. Recover the low span first and the high span from the middle deck. A stamp survives every such trip. For a stranded prism use the service pedestal at (10,8,19). It calls a replacement one second later, plus the 0.35 s tube delay.

**Hints**

1. Fire a trial pulse without the lens. Compare the spacing of the two strands at both ends.
2. The crosshair marks a place with no stone. What does the lens need beneath it?
3. Stamp the lens downstairs. Move the west rift upstairs and set the lens on the strip at x=40, facing the glass. Join the strip to its east and fire from the far plate.

## Headless checks and reproduction

The schedules above were transcribed in memory and run through `LevelBuilder`, `World` and the input-only `Bot` at 120 Hz. Each direct route reached its lift without a death. Each also completed in a separate run beginning with a descent into the dry basin and a walk back up the return stairs. The last column describes a third run per room, continued to completion in the same world. Times are for direct bot runs, excluding exploration.

| Chamber | Seconds | Shots | Additional recovery run |
| --- | ---: | ---: | --- |
| 1 | 12.40 | 2 | Shot both impact points, confirmed both sockets dark, then aligned the pair. |
| 2 | 14.04 | 2 | Lifted the lens without a bypass, lost the walkway, then recovered with the lens parked aside. |
| 3 | 31.37 | 3 | Rode the first trip back to home, closed over the deck and took a second trip. |
| 4 | 16.27 | 2 | Released early, confirmed the plate alone failed, then called a new cube. |
| 5 | 38.78 | 3 | Tried the floor first, died in the gallery, respawned and completed with the wall. |
| 6 | 26.41 | 3 | Powered the load directly with the pilot, confirmed no bridge, then started the loop. |
| 7 | 33.71 | 3 | Recalled the prism, confirmed a straight trial pulse failed, then seated and tested it. |

Two rays from each spawn eye to the lift centreline at 1.5 and 2.4 m above its floor cleared the geometry, treating glass and grate as transparent. Check legibility in the rendered scene, especially the clock's short interruption, the ceiling bearing marks and the two separate strands at the loom. These checks cover specific routes and failures. They cannot prove that every possible cube placement or shortcut has been found.

### Input sequences

Begin each run with `wait(.45)`. Read left to right, yielding each bot command in full. `walk(x,z,options)` means `walk([x,0,z],options)`. `mint` and `coral` mean `shoot('a',point)` and `shoot('b',point)`. `untilOn(id,t)` means `until(() => b.on(id), id, t)`, with a one-second default here. `exit()` means `exit('lift')`. Other commands use the bot defaults.

```
B1 walk(12,22) mint(18,11,4) coral(42,11,4) wait(.45) walk(12,24) walk(30,24) walk(30,30)
   walk(51,30) exit()

B2 walk(20,23) mint(16,8.5,44) coral(4,8.5,18) walk(17,19) grab('lens')
   walk(20,23,{strafe:true}) walk(20,26) walk(48,26) walk(48,19.5) face(0) wait(.4) drop()
   wait(.7) untilOn('finish') exit()

B3 walk(26,40) mint(60,12.5,12) coral(4,12.5,36) walk(26,37.2) walk(24,37.2) use('tide')
   face(0) push(0,.24) pass() wait(4) coral(4,12.5,60) untilOn('landed',24) wait(.5) exit()

B4 walk(16,34) mint(72,10.5,32) coral(30,16.5,4) walk(15,31) use('wash')
   untilOn('escapement',6) walk(15,32) walk(46,32) walk(46,46) untilOn('anvil',3) exit()

B5 walk(11,19) use('trim') coral(4,9.2,22) walk(9,14) mint(14,26,14) walk(14,20)
   untilOn('ribbon',15) wait(.5) walk(48,20) use('blind') wait(.6) walk(14,20) walk(11,19)
   use('trim') walk(14,20) mint(14,26,14) untilOn('ribbon',15) wait(.55) walk(48,20)
   walk(48,22) walk(69.5,22) exit()

B6 walk(39.8,35) wait(1) grab('optic') walk(40,30) walk(46.5,28) face(-90) wait(.5) drop()
   wait(.6) walk(42,31) mint(56,13.5,12) coral(56,8.5,28) use('crank') wait(7.3)
   untilOn('ring') walk(38,19) mint(4,13.5,40) untilOn('load') walk(38,36) exit()

B7 mint(28,16.5,4) coral(4,8.5,16) walk(16,18) grab('prism') walk(18,16) walk(38,16)
   walk(38,17.5) face(180) wait(.4) drop() untilOn('stamped') wait(.3) grab('prism')
   walk(44,20) walk(44,31) face(90) wait(.4) drop() wait(.6) coral(4,12.5,34) walk(37,30)
   use('proof') wait(5.2) walk(41,31) grab('prism') walk(40,32.5) face(180) wait(.5) drop()
   wait(.6) walk(37,30) use('proof') untilOn('read') walk(46,31.5) walk(46,34) walk(68,34)
   walk(68,30) untilOn('signed') exit()
```
