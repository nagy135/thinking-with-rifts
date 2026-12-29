# Set A: momentum, space, sequencing

Seven chambers, easy to very hard. Only the first is simple. Each one is about a single fact of flight, and each uses two or three kinds of moving part.

**Status.** Every `build` block below was carved with the real `LevelBuilder` and played start to finish in the real sim (`src/sim/world.ts`) by the bot routes in the appendix. The false first ideas and most shortcuts were run too; where I give a "measured" number, it comes from those runs. Nobody has played these by hand, and nothing has been rendered: lights, signs, trims, voice triggers and theme are left to the level author.

## Shared arithmetic

- Fall height counts from the hull centre: **h = ledge height above the entry rift + 0.9**. A jump adds up to 1.1. A cube dropped from the hand has h = ledge + 1.3.
- v = √(32h), capped at 40 m/s (h = 50).
- 45° panel, x metres out: **y = x − x²/2h** above the panel. Range on the flat is 2h, apex h/2.
- Steep panel at elevation e: rise h·sin²e, sideways speed v·cos e.
- Level exit from a wall: distance v·√(drop/8).
- Speed w along the rift's long axis at entry comes out as speed along the exit's "up". On a 45° panel it shortens the range by only w²/16. On a wall it adds a hop, so W exits are the sensitive ones.
- Springs are perfect mirrors above 3 m/s and hold no grudge about sideways speed. Pads take away air control until you land, bounce or pass a rift.
- Entry patches sit within 5 m of the lip above them, because a player who runs off at full speed drifts 4 m in a 5 m fall. The sim's faller assist does the rest.

| # | Title | Act | The one idea | Bot time |
|---|---|---|---|---|
| 1 | Charge Table | I | Drop height is a range dial, so cargo and player need different ledges | 31.3 s |
| 2 | Backstop | I | The wall you lowered is the brake you need | 22.0 s |
| 3 | Compound Interest | III | Always fall to the bottom, always leave from the top | 26.7 s |
| 4 | The Juggler | II | A thrown thing's path can be cut and re-aimed, including yours | 30.4 s |
| 5 | Wavelength | III | Bouncing flight is a wave: tune it to the room | 10.7 s |
| 6 | Cyclotron | II finale | Speed can be stored in a loop, then released by moving the exit | 23.5 s |
| 7 | The Long Way Down Is Sideways | IV | Gravity decides which way an arc bends, so lay the arc on its side | 18.2 s |

---

## 1 · Charge Table

**Act I, the simple one.** *"Please select a height appropriate to your ambitions."*

A 49 m firing range. Three balconies marked 5, 10 and 15 hang over one white breech plate. One white barrel plate points down the range. The lift glows behind a glass pane in the cross wall, next to a closed shutter 8 m square.

**Aha.** The rifts never change. The drop height is the charge. The cube wants *less* than where you found it, and you want *more*.

**False first idea.** The cube is dispensed on balcony 10, so drop it from there. It sails over the tray, clears its backboard by more than a metre and dissolves in the acid in front of the shutter. Measured: peak y = 13.7, gone at x = 30.7.

```ts
// size [56,30,30]  spawn [15,6,10] yaw 90
b.carve([3,3,3],[52,27,27]);                                   // the range hall
b.fill([3,3,3],[24,6,8]); b.fill([3,3,8],[17,6,13]); b.fill([3,3,13],[9,6,27]); // deck, top y=6
b.stairs([23,6,3],3,5,'-x');                                   // deck -> gallery 5 (rises x 23 -> 17)
b.fill([5,10,3],[17,11,8]);                                    // gallery "5"  (top 11 = deck + 5)
b.fill([5,15,3],[13,16,8]);                                    // gallery "10" (top 16)
b.fill([9,20,3],[14,21,8]);                                    // gallery "15" (top 21)
b.paint('+y',[9,6,8],[13,7,12],'ceramic');                     // P: the breech, right under all three lips
b.fill([3,6,18],[5,7,22]); b.panel([7,8,20],90,45,3,3,'ceramic',2.2); // G: the barrel, faces +x and up
b.fill([32,3,3],[34,27,27]); b.carve([32,9,16],[34,17,24]);    // cross wall with the shutter opening
b.carve([32,9,5],[34,17,13]); b.glass([32.8,9,5],[33.2,17,13]); // window: the exit is visible from the start
b.fill([34,3,3],[52,6,27]);                                    // exit island
b.fill([17,3,18],[21,7,22]); b.fill([21,3,18],[23,6,22]);      // catch tray: apron top 7, well floor 6
b.fill([23,3,18],[24,11,22]);                                  // backboard, top y=11
b.box([17,7,18],[23,8.2,18.7]); b.box([17,7,21.3],[23,8.2,22]); // side boards, 2.6 m clear
b.box([21,6,18],[23,7,18.7]); b.box([21,6,21.3],[23,7,22]);
b.add({type:'pad',id:'pd2',pos:[16,11,4.5],dir:'+y',target:[11.8,16,4.5],apex:2.5},
 {type:'pad',id:'pd3',pos:[5.9,16,4.5],dir:'+y',target:[10.5,21,4.5],apex:1.5},
 {type:'dropper',id:'dr1',pos:[11,20,5],dir:'-y',kind:'weighted',cube:'c1'},
 {type:'button',id:'btn',pos:[22,6,20],dir:'+y',accepts:'cube'},
 {type:'door',id:'shut',box:{min:[32.7,9,16],max:[33.3,17,24]},through:'x',when:'btn'},
 {type:'hazard',id:'acid',box:{min:[9,2,3],max:[32,4,27]},kind:'acid'},
 {type:'exit',id:'exit',pos:[49,6,20],dir:'-x'});
```

**Solution**

1. Take the stairs to balcony 5, then the pad to balcony 10. Pick up `c1`.
2. Step off with it and climb back to balcony 5. Put B on the barrel G (7, 8, 20) and A on the breech P at (11, 6, 9.6), leaning over the lip.
3. Drop the cube from the lip. h = 5 + 1.3 = 6.3. The apron is 0.6 below the barrel's centre, so x = 6.3 + √(6.3² + 2·6.3·0.6) = 13.2 and it lands at x = 20.2 on the apron. It slides to the backboard and falls into the well. `btn` opens `shut`.
4. Climb to balcony 15 and drop yourself. h = 15.9. At the shutter (25 m out) you are at y = 8 + 25 − 25²/31.8 = 13.3, inside the 9..17 opening. You land 32 to 35 m out, on the exit island. Measured x = 39.7.

**Shortcuts closed**

- Balcony 10 for yourself, even with a jump: h = 12, y = 7 at the wall, under the sill at 9. Measured: acid at x = 31.7.
- Balcony 15 with the shutter closed: you hit it and drop into the acid at its foot.
- Carrying the cube with you achieves nothing, because the tray and the island need different heights.
- Throwing the cube in from the deck: the nearest corner is 5 m from the tray's side board, which stands 2.2 m above the deck, and the open end of the apron is 8 m from the barrel's deck. Three running throws in the sim all ended in the acid.

**Recovery.** Acid returns you to the deck, and the dropper replaces a lost cube. If you fire yourself into the tray, the well is 1 m deep and the west end of the apron is open.

**Hints**

1. Watch where the cube went, not where you wanted it to go.
2. Nothing about the rifts needs changing. Something about you does.
3. Drop the cube from balcony 5, then yourself from balcony 15, through the same two rifts.

---

## 2 · Backstop

**Act I, closing chamber.** *"The barrier is for your protection. You will want it removed. They all do."*

A 60 m lane over acid. The exit stands on a 5 m island a third of the way along, and right behind it a dark slab 12 m square blocks the rest of the lane.

**Aha.** A wall is also a brake. You spend the first half of the chamber learning that lowering the slab is progress, and the second half needs it back up.

**False first idea.** With the exit powered, everyone flings with the slab still down. You cross the island 5 m too high, in full view of the open lift, and land in the acid. Measured: peak y = 24.4, splash at x = 43.9.

```ts
// size [66,33,26]  spawn [12,18,5] yaw 180
b.carve([3,3,3],[17,30,23]); b.carve([17,3,11],[63,30,23]);    // hall: wide west end, 46 m lane
b.fill([9,3,3],[17,18,11]);                                    // deck, top y=18
b.fill([3,3,3],[9,4,23]); b.fill([9,3,11],[25,4,23]);          // dry pit floor, y=4
b.fill([9,4,11],[12,18,14]);                                   // the pulpit: deck nose that looks down the lane
b.fill([3,4,14],[5,16,20]); b.panel([6,17,17],90,45,3,3,'ceramic',2.2); // G
b.paint('+y',[12,4,11],[16,5,15],'ceramic');                   // P, 14 m under the deck lip
b.paint('+z',[13,18,3],[17,21,4],'ceramic');                   // W, back wall of the deck
b.fill([25,3,11],[30,15,23]); b.fill([31,3,11],[32,15,23]);    // exit island (top 15) and the far half of its dam
b.fill([56,3,11],[63,15,23]);                                  // east shelf, top 15
b.paint('-x',[62,15,15],[63,19,19],'ceramic');                 // E, end wall of the shelf
b.add({type:'mover',id:'slab',size:[0.9,12,12],from:[30.05,15,11],to:[30.05,3,11],speed:6,mat:'graphite',when:'b1'},
 {type:'cube',id:'c1',kind:'weighted',pos:[15,18.4,6]},
 {type:'button',id:'b1',pos:[11,18,8],dir:'+y'},
 {type:'pedestal',id:'pw',pos:[59,15,13],dir:'+y'},
 {type:'field',id:'noCubes',box:{min:[61.8,15,11],max:[62.2,20,23]},cubes:true}, // a cube carried to the shelf goes home
 {type:'pad',id:'pdUp',pos:[15,4,20],dir:'+y',target:[14.5,18,7.5],apex:3},
 {type:'hazard',id:'acid',box:{min:[32,2,11],max:[56,5,23]},kind:'acid'},
 {type:'exit',id:'exit',pos:[27,15,21.4],dir:'-z',when:'pw'});
```

**Solution**

1. Put `c1` on `b1`. The slab sinks 12 m in 2 s and the far shelf appears.
2. From the pulpit, put B on E at (63, 16.8, 16.5). Put A on W behind you and walk through. Press `pw`, which opens the exit for good. Walk back.
3. **Take the cube off `b1`.** The slab rises.
4. B on G (6, 17, 17), A on P (14, 4, 12.6). Drop 14 m: h = 14.9. The slab's face is 23.7 m from G, so you hit it at y = 17 + 23.7 − 23.7²/29.8 = 21.8, well inside its 15..27 span. It takes all your forward speed and you fall 6 m onto the island. Measured landing: (29.7, 15, 17).

**Shortcuts closed**

- There is only one drop height. Without the slab you come down 31.7 m out, past the island's far edge at 24. Losing that much range to a sideways entry would need w > 10 m/s, and you run at 5.5.
- E faces back towards the island, but it is 33 m away and only 1.8 m above its floor. A full-speed exit from E lands on its own shelf. Measured x = 56.8.
- The deck and pulpit are 8 m and 13 m from the island. A running jump with a 3 m drop reaches 6 m.
- E cannot be seen while the slab is up: the slab fills the lane from wall to wall and up to y = 27.

**Recovery.** The pit is dry and `pdUp` throws you back to the deck. The island drops into the same pit, so arriving early traps nobody. `noCubes` sends a cube carried to the shelf back to the deck, so it cannot be stranded there. From the shelf, the acid is the way home.

**Hints**

1. You were going the right way. You just didn't stop.
2. What in this room could stop you?
3. Press the pedestal on the far shelf, then take the cube off its button before you jump.

---

## 3 · Compound Interest

**Act III, opener.** *"You are 50 metres below where you ought to be. Kindly do not fix this by falling."*

A square well, 24 m wide and 56 m deep, with a white floor. Four dark ledges spiral up its walls, engraved 8, 14, 26 and 50. High in the east wall is a lit window with the exit gallery behind it, visible from the first second.

**Aha.** Falling to the *bottom* pays you your whole height, and leaving from your *own* ledge adds it on top. Height nearly doubles each time. The way up is to throw away everything you have climbed.

**False first idea.** Leave the exit rift on the previous ledge, since it worked, and jump from higher up. From ledge 14 that peaks at y = 24.8, four metres short of ledge 26. The player sees the lip go by just out of reach.

```ts
// size [60,62,30]  spawn [8,11,5] yaw 180   (world y = engraved height + 3)
b.carve([3,3,3],[27,59,27],{floor:'plaster'});                 // the well: 24 x 24 x 56 m, white floor
b.fill([3,8,3],[23,11,7]);                                     // L1 "8"  north, top 11
b.fill([23,14,3],[27,17,23]);                                  // L2 "14" east,  top 17
b.fill([7,26,23],[27,29,27]);                                  // L3 "26" south, top 29
b.fill([3,50,7],[7,53,27]);                                    // L4 "50" west,  top 53
b.stairs([3,3,16.6],3,8,'-z');                                 // pit floor -> L1
b.panel([20.5,11.4,5],90,80,2,3,'plaster',2.2);                // S1 leans +x, towards L2
b.panel([25,17.4,20.5],0,82,2,3,'plaster',2.2);                // S2 leans +z, towards L3
b.panel([12.5,29.4,25],270,83,2,3,'plaster',2.2);               // S3 leans -x, towards L4
b.paint('+x',[3,53,13],[4,56,16],'plaster');                   // S4 faces +x, across the well
b.carve([27,46,9],[56,58,20]);                                 // the rose window and the exit gallery, floor 46
b.add({type:'exit',id:'exit',pos:[52,46,14.5],dir:'-x'});
```

**Solution.** Three times the same move: B on the leaning plate of the ledge you are on, A on the floor straight below your lip, step off, steer onto the next ledge.

| From | h | Plate | Peak of feet, engraved height | Next ledge | Measured peak |
|---|---|---|---|---|---|
| 8 | 8.9 | S1, 80° | 8 + 8.6 − 0.5 = 16.1 | 14 | 15.8 |
| 14 | 14.9 | S2, 82° | 14 + 14.6 − 0.5 = 28.1 | 26 | 28.0 |
| 26 | 26.9 | S3, 83° | 26 + 26.5 − 0.5 = 52.0 | 50 | 51.8 |

Each jet drifts towards the next ledge at about 3 to 3.6 m/s and spends about a second above its lip.

**Finale.** On ledge 50 the plate S4 is on the wall and faces across the well. Fall the whole tower (h = 50.9, so 40 m/s) and leave level. 24 m later you have dropped 2.9 m and pass through the window. You land in the gallery at x = 40.7, having crossed over everything you climbed.

**Shortcuts closed**

- A plate faces almost straight up, so it cannot be seen from below. From the pit floor none of S1 to S4 can be hit, and S4 is hidden from ledge 26 as well. Both were checked.
- With a jump, ledge 8 peaks near 17 (needs 26) and ledge 14 near 29 (needs 50).
- Repeating a fall does not pump you higher: the jets lean towards the walls, away from the entry patch.

**Recovery.** Every miss ends on the dry floor, with stairs back to ledge 8. Falling from ledge 26 costs about 12 seconds of play.

**Hints**

1. The ledges are numbered in metres. Metres are money here.
2. The deepest fall is always available. Where you come out is up to you.
3. Exit rift on the plate beside you, entry rift on the well's floor directly below. Repeat on every ledge.

---

## 4 · The Juggler

**Act II, middle.** *"It has been in the air for eleven years. We are all very proud."*

A 54 m hall. Two pads throw a cube back and forth across it, 44 m each way, forever. In the middle hangs a brass and glass lantern with the lift inside. Its only door faces *away* from you.

**Aha.** A thrown thing's path can be cut. A rift standing in the arc takes the cube with all its speed and hands it to any plate you like. Then the second step: the pad will throw *you* along the same arc.

**False first idea.** Raise the white tablet to block the cube so it drops where you can get it. It smacks into the tablet and falls in the acid. Measured: gone at x = 33.6. A new one drops in and the act resumes.

```ts
// size [60,37,37]  spawn [8,12,14] yaw 270
b.carve([3,3,3],[57,33,33]);                                   // the hall
b.fill([3,3,3],[13,12,31]);                                    // deck, top y=12
b.fill([51,3,25],[55,12,29]);                                  // far pillar for pad B
b.fill([3,12,6],[5,13,10]); b.panel([6,14,8],90,45,2,3,'ceramic',2.2);  // G1, faces +x
b.fill([50,3,14],[56,13,20]); b.panel([51,14,17],270,45,2,3,'ceramic',2.2); // G2 on its own pillar, faces -x
b.fill([27,3,6],[31,12,10]); b.fill([31,3,6],[33,11,10]); b.fill([33,3,6],[34,17,10]); // tray: apron 12, well 11, backboard 17
b.box([27,12,6],[33,13.2,6.7]); b.box([27,12,9.3],[33,13.2,10]); b.box([31,11,6],[33,12,6.7]); b.box([31,11,9.3],[33,12,10]);
b.fill([20,10,13],[31,12,21],'brass');                         // the lantern: floor, top y=12
b.glass([20,12,13],[20.3,21,21]); b.glass([20.3,12,13],[30,21,13.3]); b.glass([20.3,12,20.7],[30,21,21]); b.glass([20,21,13],[31,21.3,21]);
b.box([30,12,13],[31,21,14],'brass'); b.box([30,12,20],[31,21,21],'brass'); // jambs of its only door, on the EAST side
b.box([7.4,12,25.2],[10.4,12.9,26.2],'brass'); b.box([7.4,12,27.8],[10.4,12.9,28.8],'brass'); // cradle: you can only enter pad A along x
b.add({type:'pad',id:'padA',pos:[9,12,27],dir:'+y',target:[53,12,27],apex:10},
 {type:'pad',id:'padB',pos:[53,12,27],dir:'+y',target:[9,12,27],apex:10},
 {type:'dropper',id:'dr1',pos:[9,33,27],dir:'-y',kind:'weighted',cube:'c1'},
 {type:'pedestal',id:'pt',pos:[11,12,24],dir:'+y',hold:14},
 {type:'mover',id:'tablet',size:[2,3,2],from:[30,13.35,26],to:[30,21.35,26],speed:5,mat:'ceramic',when:'pt'},
 {type:'button',id:'btn',pos:[32,11,8],dir:'+y',accepts:'cube'},
 {type:'door',id:'lamp',box:{min:[30.3,12,14],max:[30.7,21,20]},through:'x',when:'btn'},
 {type:'hazard',id:'acid',box:{min:[3,2,3],max:[57,5,33]},kind:'acid'},
 {type:'exit',id:'exit',pos:[22.5,12,17],dir:'+x'});
```

**The arc.** Apex 10 m: up in 1.12 s, down in 1.12 s, so 44 m takes 2.24 s at 19.7 m/s. At the tablet (x = 30) the cube is at y = 22.4 and a player at 22.9. The tablet's centre is at 22.85, so the 2.4 m rift takes both. Left alone, the cube was still on course after 40 s.

**Solution**

1. B on G1 (6, 14, 8). When the cube has passed the middle going *away*, press `pt`. The tablet rises 8 m in 1.6 s and stays for 14 s in all. Put A on its near face.
2. The next throw enters the tablet at 19.7 m/s and leaves G1. h is 19.7²/32 = 12.1, so it reaches tray height 25 m out, on the apron, and slides into the well. `btn` opens the lantern door on the far side.
3. That door can only be entered from the east. G2 stands on the far pillar and faces back west. The lantern hides it from most of the deck, but from beside the pad, around (12, 12, 29.5), you can see past the glass. Put B there.
4. Press `pt` again, put A on the tablet, walk into the cradle. You ride the cube's arc into the tablet, come out of G2 flying back towards where you started, pass the door 20 m out at y ≈ 17, and land at (24.8, 12, 17) in front of the lift. Rise, shot, walk and flight take about 7 s of the 14.

**Shortcuts closed**

- Leaving B on G1 puts you in the cube's tray. Measured: (32.7, 11, 8).
- The lantern is 7 m from the deck, against a 4 m jump. A running jump ends in the acid at x = 20.
- The cradle's walls force you onto the pad along its axis. Without them you could be up to 0.45 m off line at the tablet and clip the rift's edge.
- A rift on the tablet closes when it starts to move, so A cannot be placed in advance.
- Catching the cube by hand at pad A is possible and harmless. You still need the tablet and a plate to deliver it.

**Recovery.** Lost cubes are replaced by the dropper above pad A. The pedestal can be pressed as often as you like. From the tray you can hop onto the apron and off its open west end. Riding the pads with the tablet down ends on the deck or in the acid.

**Hints**

1. The cube already has all the speed it needs. It only lacks direction.
2. You don't have to stop it. Give it somewhere else to come out.
3. Rift on the raised tablet, rift on the low plate for the cube. Then the plate on the far pillar, and take the cube's place on the pad.

---

## 5 · Wavelength

**Act III, closer.** *"The floor in this section was discontinued for being encouraging."*

A 69 m gallery with two glowing pools of membrane and one wall between them. The wall has a single window, 6 m up. The lift is on a high loft at the far end, seen through the window.

**Aha.** On this floor a flight does not end, it repeats. Fall height sets the length of the wave and the exit's height sets its size. The room only lets one wave through: down in the first pool, up at the window, down in the second pool, up at the loft.

**False first idea.** Use the tallest ledge, because more speed has always been better. You overshoot the first pool and skid to a stop on dead floor at x = 25.8.

```ts
// size [85,27,21]  spawn [11,4,14] yaw 90
b.carve([3,4,3],[13,24,17]); b.carve([13,4,9],[82,20,17]);     // west tower (deck y=4) and the 69 m lane
b.fill([3,6,3],[13,7,7]); b.fill([3,10,3],[10,11,7]); b.fill([7,17,3],[10,18,7]); // ledges "3", "7", "14" (tops 7, 11, 18)
b.stairs([11,4,10.6],2,3,'-z');                                // deck -> ledge 3
b.paint('+y',[6,4,7],[10,5,10],'plaster');                     // P, under all three lips
b.paint('+x',[3,11,12],[4,14,14],'plaster');                   // W_hi, centre y 12.5
b.paint('+x',[3,7,12],[4,10,14],'plaster');                    // W_lo, centre y 8.5
b.paint('+y',[14,4,9],[23,5,17],'spring');                     // membrane 1
b.fill([34,4,9],[35,10,17]); b.fill([34,15,9],[35,20,17]);     // the wall: its window is y 10..15
b.paint('+y',[47,4,9],[60,5,17],'spring');                     // membrane 2
b.fill([64,4,9],[82,8,17]);                                    // the loft, top y=8
b.add({type:'pad',id:'pd2',pos:[11.9,7,4.4],dir:'+y',target:[8.5,11,5],apex:2.5},
 {type:'pad',id:'pd3',pos:[4.2,11,5],dir:'+y',target:[8.5,18,5],apex:3},
 {type:'pad',id:'back',pos:[62.5,4,15.5],dir:'+y',target:[11,4,14.5],apex:8.5},
 {type:'exit',id:'exit',pos:[80,8,13],dir:'-x'});
```

**The wave.** Exit centre y = 12.5, rest height 4.9, so the amplitude is 7.6 m. A fall takes 0.975 s. The first landing is 0.975·v out, the next crest 1.95·v, the second landing 2.93·v. The pools are at x = 14..23 and 47..60, the window at x = 34 with y 10..15, and the exit wall at x = 3.

| Ledge | Exit | v | First landing | At the window | Result (measured) |
|---|---|---|---|---|---|
| 3 | W_hi | 11.2 | about 14 to 15, first edge of pool 1 | feet 7.2 | hits the wall |
| **7** | **W_hi** | **15.9** | **18.5, pool 1** | **feet 11.6, clear** | **second landing 49.4 in pool 2, loft at 76** |
| 14 | W_hi | 21.9 | 24.3, past the pool | none | stops at x = 25.8 |
| 7 | W_lo | 15.9 | about 14 to 15 | feet 5.6 | hits the wall under the sill |
| 14 | W_lo | 21.9 | 17.7 | too low | stops at x = 19.0 |

**Second false idea.** Ledge 14 with the *low* plate has nearly the right rhythm (29 m against 31 m) and the wrong height. It is the natural next guess and it shows the player that two dials exist.

**Solution.** Stairs to ledge 3, pad to ledge 7. B on W_hi (3, 12.5, 13), A on P (8, 4, 8.5), step off and keep your hands still. You touch down, soar through the window, touch down, and are set on the loft near the crest. Jumping off the ledge also works: it stretches the wave, but the second landing at 56 is still in pool 2 and you reach the loft at 78.

**Shortcuts closed**

- Bouncing on the spot in pool 1 and steering east gives at most 5.5 m/s, or 5.4 m from bounce to crest. The window is 11 m from the pool's edge.
- The jump from ledge 3 can slip through the window, but its next landing at 42 to 45 is dead floor. Measured: stopped at x = 44.6, with a 4 m loft wall ahead.
- Dead floor in front of the loft (x = 60..64) stops a landing that comes too late, so an overlong wave cannot skip onto the loft.

**Recovery.** Before the wall, walk back. Beyond it, the pad `back` throws you 51 m west through the same window to the deck in 2.5 s, which also shows the correct arc in reverse.

**Hints**

1. The floor gives back everything you bring. Count where you come down.
2. One dial sets how long your stride is, the other how high. You have three of the first and two of the second.
3. Middle ledge, upper plate. Don't touch anything in the air.

---

## 6 · Cyclotron

**Act II, finale.** *"The chamber is twelve metres tall. The button is forty-four. I look forward to your letter of complaint."*

A 60 m hall. Above the deck a chimney goes up another 40 m, with a button glowing at its top. At the far end of the hall stands a bright white column. Under the deck, a shutter 8 m wide and 14 m high covers the exit bay.

**Aha.** Two rifts facing each other are not a trap. They are an accelerator, and the speed stays in the loop until you move the *exit*.

**False first idea.** Drop the cube from the gallery into the floor rift with the exit on the launch plate K. It comes out, rises to y = 29.7 and falls back, 34 m under the button. The gallery is the highest place in the room, so there is no taller ledge to look for.

```ts
// size [66,75,34]  spawn [20,20,16] yaw 90
b.carve([3,3,3],[63,32,31]);                                   // the hall
b.fill([3,3,13],[24,20,31]);                                   // deck, top y=20
b.fill([3,3,3],[14,4,13]); b.fill([3,20,3],[15,21,13]);        // exit bay under the deck level: floor 4, roof 20
b.fill([14,3,3],[15,20,13]); b.carve([14,5,4],[15,19,12]);     // its mouth, 8 x 14 m
b.fill([9,27,19],[17,28,24]);                                  // gallery, 8 m above the deck; its lip is the edge of the loop
b.grate([11.8,20,16],[12,32,19]); b.grate([14,20,16],[14.2,32,19]); b.grate([11.8,20,15.8],[14.2,32,16]); // cage: open only towards the gallery side
b.paint('+y',[12,20,16],[14,21,19],'ceramic');                 // A0: floor socket 2 x 3
b.paint('-y',[12,31,16],[14,32,19],'ceramic');                 // C0: ceiling socket exactly above, loop height 12
b.paint('-x',[62,20,6],[63,31,10],'ceramic');                  // W: bright column 4 x 11 on the far wall
b.carve([3,32,23],[23,72,30]);                                 // the chimney
b.fill([5,61,23],[8,64,30]); b.fill([3,61,23],[5,63,30]);      // high tray: apron 64, well 63
b.box([3,63,23],[5,65.2,25.2]); b.box([3,63,27.8],[5,65.2,30]); b.box([5,64,23],[8,65.2,25.2]); b.box([5,64,27.8],[8,65.2,30]);
b.panel([20.5,20.4,26.5],270,83,2,3,'ceramic',2.2);            // K: leans -x, under the chimney
b.add({type:'pad',id:'pd1',pos:[6,20,21.5],dir:'+y',target:[10.5,28,21.5],apex:2},
 {type:'dropper',id:'dr1',pos:[15.5,32,21.5],dir:'-y',kind:'weighted',cube:'c1'},
 {type:'button',id:'btn',pos:[4,63,26.5],dir:'+y',accepts:'cube'},
 {type:'door',id:'shut',box:{min:[14.2,5,4],max:[14.8,19,12]},through:'x',when:'btn'},
 {type:'hazard',id:'acid',box:{min:[15,2,3],max:[63,4,31]},kind:'acid'},
 {type:'exit',id:'exit',pos:[5,4,8],dir:'+x'});
```

**Solution**

1. Take the pad to the gallery and pick up `c1`. Put B on the ceiling socket C0 and A on the floor socket A0. Drop the cube from the lip.
2. Wait. Each lap adds 12 m of fall, so the first drop of 9 m plus four laps passes h = 50 and the cube stays at 40 m/s. That takes under 3 s. Measured: 40.0.
3. Shoot B onto K (20.5, 20.4, 26.5). The next time the cube hits A it leaves K. Rise 50·sin²83° = 49 m, to y ≈ 69.7. It drifts at 4.9 m/s, clears the tray's lip at y = 64, hits the wall and drops into the well. `btn` opens the shutter.
4. **Finale.** Set the loop again and jump in yourself. Look level at the white column 50 m away. You are falling at 40 m/s but your view holds steady, and the column is as tall as the loop, so aim only left and right and shoot B whenever it is in front of you.
5. You leave the column at 40 m/s and cross the whole hall, ending below the level of your own deck: 48 m in 1.2 s, falling 11.5 m. From any exit height between 21.2 and 29.8 you pass the mouth between y = 9.7 and 18.3 and land in the bay beside the lift.

I ran the last step with ten different release times from 1.4 to 3.1 s after entering the loop. All reached the bay.

**Shortcuts closed**

- One drop straight into the column gives 17 m/s and ends in the acid at x = 32, half way.
- The high button accepts cubes only. Riding up there yourself is allowed and gets you a view.
- The bay is roofed and its mouth is the shutter. There is no other way in from the deck.
- Moving A instead of B simply drops the cube on the deck. That is the instructive mistake.

**Why the sockets are 2 × 3 and exactly in line.** Any offset between floor and ceiling rift adds up on every lap. The small sockets, the grate cage and the approach along the long axis keep the cube centred. Do not enlarge them.

**Recovery.** A cube that misses falls back to the deck or is replaced. From the high tray, step off the east lip. A shot fired too early costs one swim in the acid; the shutter stays open.

**Hints**

1. You can't find a longer fall. Can you use the same one twice?
2. What does a falling cube do if the floor leads to the ceiling? What does it still have when you change your mind?
3. Loop it between floor and ceiling for three seconds, then shoot the *ceiling's* colour onto the launch plate. Then do the same with yourself and the white column.

---

## 7 · The Long Way Down Is Sideways

**Act IV, very hard.** *"There is one down. I had it here a moment ago."*

Open void, `riftGravity` on. You stand on a deck on the west monolith. 47 m east a tower holds a brass bell with a button at its bottom, facing you. Off to its side runs a street standing on edge, and the lift is in that street.

**Aha.** Gravity picks the direction an arc bends. A curtain that turns *down* to the side lays your parabola flat, and it carries you around the corner to a floor that used to be a wall.

**False first idea.** Go straight there. The rift on the monolith makes you fall sideways, dead straight, past the street and into the bell. You stand on the button, which takes cubes only, and see the street from the wrong side.

**Second false idea.** With the curtain lit, repeat the same step from the deck. The arc bends beautifully and lands on the street at x = 58.5, in front of a 2 m kerb. Right path, too little charge.

```ts
// size [80,44,36]  openWorld, riftGravity  spawn [15,18,18] yaw 270
b.fill([2,8,4],[8,36,20],'hull'); b.fill([8,14,4],[20,18,20],'hull'); // west monolith and the home deck, top y=18
b.fill([8,22,4],[16,26,10],'hull');                             // balcony, top 26 (8 above the deck)
b.paint('+x',[8,25,13],[9,28,15],'ceramic');                    // R: wall socket, centre (8, 26.5, 14)
b.paint('+y',[10,18,10],[13,19,13],'ceramic');                  // A: floor patch under the balcony lip
b.fill([55,16,10],[66,37,18],'hull');                           // east tower, face x=55
b.carve([55,23,11],[60,30,17],{walls:'hull',floor:'hull',ceil:'hull'}); // the bell: a mouth 7 x 6 m ...
b.carve([60,25,12],[63,28,16],{walls:'hull',floor:'hull',ceil:'hull'}); // ... and a throat 3 m deep
b.panel([57.5,24.1,14],270,66.3,6,5.46,'brass',0.2); b.panel([57.5,28.9,14],270,-66.3,6,5.46,'brass',0.2); // bell sides
b.panel([57.5,26.5,11.85],341.2,0,5.28,7,'brass',0.2); b.panel([57.5,26.5,16.15],198.8,0,5.28,7,'brass',0.2);
b.box([60,25,12.7],[63,25.2,15.3],'ceramic'); b.box([60,27.8,12.7],[63,28,15.3],'hull'); // throat liners, 2.6 m clear
b.box([60,25,12],[63,28,12.7],'hull'); b.box([60,25,15.3],[63,28,16],'hull');
b.paint('-x',[54,31,12],[55,35,16],'ceramic');                  // T: return patch on the tower face
b.fill([44,20,28],[70,34,32],'hull');                           // the sideways street: its "floor" is the plane z=28
b.fill([59,20,26],[60,34,28],'hull'); b.fill([69,20,20],[70,34,28],'hull'); // kerb (2 m) and end wall
b.paint('-z',[50,24,27],[54,29,28],'ceramic');                  // return patch on the short side of the kerb
b.add({type:'plumb',id:'canopy',box:{min:[8,18,4],max:[20,24.5,20]},down:'-y'},
 {type:'pad',id:'pdUp',pos:[19,18,7],dir:'+y',target:[13.5,26,7],apex:3},
 {type:'dropper',id:'dr1',pos:[14.5,22,7],dir:'-y',kind:'weighted',cube:'c1'},
 {type:'button',id:'q',pos:[63,26.5,14],dir:'-x',accepts:'cube'},
 {type:'plumb',id:'curtain',box:{min:[26,18,6],max:[28,35,24]},down:'+z',when:'q'},
 {type:'hazard',id:'v0',box:{min:[-9,-9,-9],max:[89,1,45]},kind:'void'},{type:'hazard',id:'v1',box:{min:[-9,43,-9],max:[89,53,45]},kind:'void'},
 {type:'hazard',id:'v2',box:{min:[-9,-9,-9],max:[89,53,1]},kind:'void'},{type:'hazard',id:'v3',box:{min:[-9,-9,35],max:[89,53,45]},kind:'void'},
 {type:'hazard',id:'v4',box:{min:[-9,-9,-9],max:[1,53,45]},kind:'void'},{type:'hazard',id:'v5',box:{min:[79,-9,-9],max:[89,53,45]},kind:'void'},
 {type:'exit',id:'exit',pos:[66,25.5,27],dir:'-x'});
```

**Solution**

1. B on R (8, 26.5, 14), A on the floor patch at (11.5, 18, 11.5). A body falling into A leaves R with its down turned to +x and keeps accelerating along x.
2. Drop the cube into A. It falls 55 m sideways, the bell funnels it onto the plate, and its own down holds it there. `q` lights the curtain at x = 26..28. The bell exists because the cube arrives up to a metre off line.
3. Take the pad to the balcony, 8 m above A, and step off into it. 8.9 m of ordinary fall plus 18 m of sideways fall gives h = 26.9 and v = 29.3 m/s at the curtain. Measured: 29.
4. In the curtain your down becomes +z. The street's floor is 13.1 m that way: t = √(2·13.1/16) = 1.28 s, so you land at x = 26 + 29.3·1.28 = 63.5, past the kerb at 59..60. You pass the kerb 1 m above its top. Measured landing: x = 64.7. The lift is two steps away, and it is standing on its side.

**From the deck instead:** h = 0.9 + 18, v = 24.6, landing at 57.5 by the formula and 58.5 measured, short of the kerb either way.

**Shortcuts closed**

- Without the curtain, nothing pulls you to +z, and air control cannot supply 14 m in a 2 s fall.
- No bright surface faces +z, so you cannot simply fall onto the street.
- The kerb is 2 m high and a jump clears 1.1.
- The curtain cannot be lit without giving up the cube, and the plate ignores players.

**Recovery.** Void on all six sides returns you to the deck, and the dropper replaces a lost cube. From the bell, the white strip in its throat leads back to A; the canopy over the deck sets you upright (tested). The tower face and the short end of the street have return patches too. A cube that ends up on the tower face can be reached by steering while you fall sideways.

**Hints**

1. Send something ahead that doesn't mind staying there.
2. The curtain doesn't undo your fall. It bends it. Which way, and how far along are you by then?
3. Cube through the floor patch first. Then use the same two rifts from the balcony.

---

## Notes for the captain

1. **Cube assist.** Falling players are steered into a floor rift, cubes are not. A cube released while the player is still turning drifts about 0.8 m/s and can clip the rim; I saw this in chamber 1. A weak version of `assist` for cubes would help chambers 1, 6 and 7. The levels work without it.
2. **Pads and overhangs.** A pad fires as soon as you touch its edge, up to 0.9 m early, and the arc is recomputed from there. The pads here keep that much room to the next slab. Keep the gap if you move them.
3. **Rapier impacts at 30 to 40 m/s** scatter cubes in ways I only sampled. If cube material settings change, rerun chambers 6 and 7 first.
4. **Order.** 6 fits the end of Act II and 3 and 5 frame Act III, so campaign order differs from the difficulty order here.

## Appendix: routes that were run

Helpers used by all routes. Each block is the body of `*solution(b)`.

```ts
type B = import('../../sim/bot').Bot;
/** walk onto a pad from wherever you are, then wait for the landing */
function* pad(b: B, p: Vec3) { const w = b.walk(p, { timeout: 8 }); while (b.p.vel.y < 5) { if (w.next().done) break; yield; } b.stop(); yield* b.until(() => b.p.vel.y > 5, 'the pad'); yield* b.land(); }
/** step off a ledge at just the speed that drops you into rift a, then fall through it */
function* leap(b: B, edge: Vec3, yaw: number) {
  yield* b.walk(edge, { tol: 0.06 }); yield* b.face(yaw, 0);
  const a = b.world.rifts.a.pos, d = Math.hypot(a.x - b.p.pos.x, a.z - b.p.pos.z), t = Math.sqrt((b.feet.y - a.y) / 8);
  b.input.forward = Math.min(1, d / t / 5.5); for (let i = 0; i < 200 && (b.p.onGround || i < 3); i++) yield; b.stop(); yield* b.pass();
}
/** air-steer onto a ledge while above its height */
function* steer(b: B, to: Vec3) {
  while (!b.p.onGround) { const x = to[0] - b.feet.x, z = to[2] - b.feet.z, l = Math.hypot(x, z) || 1, s = Math.sin(b.p.yaw), c = Math.cos(b.p.yaw), k = b.feet.y > to[1] - 0.5 && l > 0.3 ? 1 / l : 0; b.input.forward = (-x * s - z * c) * k; b.input.right = (x * c - z * s) * k; yield; }
  b.stop(); if (Math.abs(b.feet.y - to[1]) > 0.3) b.fail('missed the ledge');
}
```

**Charge Table**

```ts
const up1 = function* () { yield* b.walk([18, 6, 7.3]); yield* b.walk([23.5, 6, 6.9]); yield* b.walk([23.5, 6, 4.5]); yield* b.walk([16, 11, 6]); };
yield* up1(); yield* pad(b, [16, 11, 4.5]); yield* b.wait(1.2); yield* b.walk([11, 16, 6.4]); yield* b.grab('c1');
yield* b.walk([10.5, 16, 7]); yield* b.walk([10.5, 16, 8.6], { speed: 0.4, tol: 0.2 }); yield* b.land();          // step off with the cube
yield* up1(); yield* b.walk([11, 11, 7.2]); yield* b.shoot('b', [7, 8, 20]); yield* b.walk([11, 11, 8.05], { tol: 0.05 }); yield* b.shoot('a', [11, 6, 9.6]);
yield* b.face(180, 0); yield* b.wait(0.6); yield* b.drop(); yield* b.until(() => b.on('btn'), 'the cube in the tray');
yield* b.walk([11, 11, 6]); yield* pad(b, [16, 11, 4.5]); yield* pad(b, [5.9, 16, 4.5]); yield* b.walk([11, 21, 6]);
yield* leap(b, [11, 21, 8.1], 180); yield* b.land(); yield* b.exit();
```

**Backstop**

```ts
yield* b.walk([14, 18, 7.5]); yield* b.grab('c1'); yield* b.walk([13, 18, 8]); yield* b.look([11, 18.4, 8]); yield* b.drop(); yield* b.wait(3);
yield* b.walk([13, 18, 9.8]); yield* b.walk([11, 18, 13]); yield* b.shoot('b', [63, 16.8, 16.5]); yield* b.walk([13, 18, 9.5]); yield* b.shoot('a', [15, 19.3, 3]);
yield* b.enter('a'); yield* b.land(); yield* b.walk([59, 15, 14.3]); yield* b.use('pw'); yield* b.enter('b'); yield* b.land();
yield* b.walk([13, 18, 8]); yield* b.grab('c1'); yield* b.walk([15, 18, 6]); yield* b.drop(); yield* b.wait(2.5);     // the slab comes back up
yield* b.walk([14, 18, 10]); yield* b.shoot('b', [6, 17, 17]); yield* b.walk([14, 18, 11.05], { tol: 0.05 }); yield* b.shoot('a', [14, 4, 12.6]);
yield* leap(b, [14, 18, 11.1], 180); yield* b.land(); yield* b.exit();
```

**Compound Interest**

```ts
yield* b.walk([18, 11, 5.8]); yield* b.shoot('b', [20.5, 11.4, 5]); yield* b.walk([16, 11, 7.05], { tol: 0.05 }); yield* b.shoot('a', [16, 3, 8.6]); yield* leap(b, [16, 11, 7.1], 180); yield* steer(b, [25, 17, 8]);
yield* b.walk([25, 17, 17.5]); yield* b.shoot('b', [25, 17.4, 20.5]); yield* b.walk([22.95, 17, 14], { tol: 0.05 }); yield* b.shoot('a', [21.4, 3, 14]); yield* leap(b, [22.9, 17, 14], 90); yield* steer(b, [25, 29, 25]);
yield* b.walk([16, 29, 25]); yield* b.shoot('b', [12.5, 29.4, 25]); yield* b.walk([17, 29, 22.95], { tol: 0.05 }); yield* b.shoot('a', [17, 3, 21.4]); yield* leap(b, [17, 29, 22.9], 0); yield* steer(b, [5, 53, 22]);
yield* b.walk([5, 53, 16]); yield* b.shoot('b', [3, 54.4, 14.5]); yield* b.walk([7.05, 53, 18], { tol: 0.05 }); yield* b.shoot('a', [8.6, 3, 18]); yield* leap(b, [7.1, 53, 18], 270); yield* b.land(); yield* b.exit();
```

**The Juggler**

```ts
const raise = function* () { yield* b.walk([11, 12, 22.6]); yield* b.use('pt'); yield* b.wait(1.7); yield* b.shoot('a', [30, 22.85, 27]); };
yield* b.walk([12, 12, 18]); yield* b.shoot('b', [6, 14, 8]); yield* b.walk([11, 12, 22.6]);
yield* b.until(() => b.ent('c1').pos.x > 33 && b.ent('c1').vel.x > 0, 'the cube to pass eastward'); yield* raise(); yield* b.until(() => b.on('btn'), 'the cube in the tray');
yield* b.until(() => !b.on('pt'), 'the tablet to sink'); yield* b.wait(2);
yield* b.walk([12.3, 12, 23]); yield* b.walk([12, 12, 29.5]); yield* b.shoot('b', [51, 14, 17]); yield* b.walk([12.3, 12, 23]); yield* raise();
yield* b.walk([6, 12, 24]); yield* b.walk([6, 12, 27]); { const w = b.walk([9, 12, 27]); while (b.p.vel.y < 5) { if (w.next().done) break; yield; } b.stop(); }
yield* b.pass(); yield* b.land(); yield* b.exit();
```

**Wavelength**

```ts
yield* b.walk([12, 4, 11.5]); yield* b.walk([12, 7, 6.2]); yield* pad(b, [11.9, 7, 4.4]);
yield* b.walk([8, 11, 6.4]); yield* b.shoot('b', [3, 12.5, 13]); yield* b.walk([8, 11, 7.05], { tol: 0.05 }); yield* b.shoot('a', [8, 4, 8.5]);
yield* leap(b, [8, 11, 7.1], 180); yield* b.land(); yield* b.exit();
```

**Cyclotron**

```ts
const loop = function* () { yield* b.walk([13, 28, 20.5]); yield* b.shoot('b', [13, 32, 17.5]); yield* b.walk([13, 28, 18.95], { tol: 0.05 }); yield* b.shoot('a', [13, 20, 17.5]); };
yield* pad(b, [6, 20, 21.5]); yield* b.walk([14, 28, 21.5]); yield* b.grab('c1'); yield* loop(); yield* b.face(0, 0); yield* b.wait(0.3); yield* b.drop(); yield* b.wait(4);
yield* b.walk([16.5, 28, 22]); yield* b.shoot('b', [20.5, 20.4, 26.5]); yield* b.until(() => b.on('btn'), 'the cube in the high tray');
yield* loop(); yield* leap(b, [13, 28, 18.9], 0); yield* b.face(Math.atan2(-50, 9.5) * 180 / Math.PI, 0); yield* b.wait(2);
yield* b.until(() => b.p.eye.y > 21 && b.p.eye.y < 30, 'the bright column level with the eye'); yield* b.snapShot('b');
yield* b.until(() => b.p.pos.x > 30, 'the column'); yield* b.land(); yield* b.exit();
```

**The Long Way Down Is Sideways**

```ts
yield* b.wait(1); yield* b.walk([14.5, 18, 9]); yield* b.grab('c1'); yield* b.walk([14.5, 18, 14]); yield* b.shoot('b', [8, 26.5, 14]); yield* b.shoot('a', [11.5, 18, 11.5]);
yield* b.walk([13.6, 18, 11.5]); yield* b.look([11.5, 18.4, 11.5]); yield* b.wait(0.3); yield* b.drop(); yield* b.until(() => b.on('q'), 'the cube on the far plate'); yield* b.wait(1);
yield* b.walk([14.5, 18, 14]); yield* b.walk([17, 18, 7]); yield* pad(b, [19, 18, 7]); yield* leap(b, [11.5, 26, 10.1], 180); yield* b.land(); yield* b.walk([65.8, 26.4, 28]);
```
