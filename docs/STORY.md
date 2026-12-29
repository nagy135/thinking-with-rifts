# Story

Script: [`src/story/lines.ts`](../src/story/lines.ts). Lore documents: [`src/story/notes.ts`](../src/story/notes.ts).
Voices are rendered from the script with one command, see [Voice](#voice).

## Premise

The Orthos Institute studies places where space can be persuaded to skip a bit. It is a station, rings and spokes and a
shell around a star, and it is so large that its staff called it *the building*. Eleven years ago the building came loose. It has no
ground under it and has been adrift ever since. Forty-one people walked out in one afternoon through a single way home, over floors that
stayed floors because **PLUMB held Down for them**. Dr. Adair left last and said: *"Hold this for a moment."* PLUMB is still holding it.

The chambers are not experiments. They are the **relief programme**: they look for a person who can carry a Down of their own, so that
PLUMB can go off duty. PLUMB knows this and expects somebody with a clipboard.

## PLUMB

- An instrument with a personality, named after the plumb line. Uses *it*. Accurate to a thousandth of a degree and proud of it.
- **Wants** to be relieved. **Fears** that if it lets go, everything falls. **Hides** (badly) that there is nothing underneath.
- Comedy: precision applied to the wrong thing, denial, paperwork, wounded professional pride. Never cruel, never threatens, never gloats.
- Speech: British, short declaratives, full forms ("I have", "do not"). One idea per sentence, the turn at the end. 6 to 22 words.
- *Down* has a capital letter. It is a proper noun, a job and nearly a person.
- Off limits: anything that echoes Portal, jokes about killing the player, exclamation marks, "testing" and "subject".
- What it calls the player: nothing. The first word for them is *friend*, and it comes in the ending.

**SYSTEM** is the building's recorded loudspeaker. Everything it says sounds like filler and is literally true ("Down is being held").

## Arc

| Act | Chambers | PLUMB believes | What shifts |
|---|---|---|---|
| I Intake | 1–4 | Everything is in order | In 4 (`l04`) you stand on a wall. PLUMB files a form stating that nothing happened |
| II The Loom | 5–9 | Down is fine. It mentions this unprompted | The staff, the humming, and the one instruction it was left |
| III Undercroft | 10–14 | Reports to the contrary are duplicates | Memory: lunch, the last afternoon, Dr. Adair bouncing after hours (`l20_outro`), the coat on the hook |
| IV Unplumbed | 15–21 | Less every time | There is no ground. The incident did happen. What the chambers are for. What it is afraid of |
| Ending | after 21 | | See below |

The quiet moments: the humming (`l07_mid2`), the evacuation and "take your time" (`l10_outro`, `l12_outro`), "they handed me Down" (`l18_mid`).
Leave about a second of silence after these, and no music sting.

### Plants and pay-offs

| Plant | Pay-off |
|---|---|
| SYSTEM: "Down is being held", "Relief personnel" (1) | It is PLUMB doing the holding (`l18_mid`). You are the relief (`l15_intro`) |
| The incident and its form (`l04_outro`) | `l13_mid2`: "It did happen. I am withdrawing the form." |
| "Nobody has ever walked on it" (`l04_intro`) | `l21_mid2`: they did, on Fridays |
| "Hold this for a moment" (`l08_mid`, `l08_outro`) | `l18_mid`, then PLUMB asks the same of you in `ending_11` |
| "Half a degree would be perfect" (`l02_outro`) | `ending_13`: "I make it half a degree out. Leave it." |
| The lens takes a holiday and the work goes on (`l06_outro`) | PLUMB is relieved in the ending |
| The generator nobody has to hold (`l11_mid2`), the box that manages alone (`l14_mid2`) | `ending_06` to `ending_08` |
| The humming (`l07_mid2`) | `l17_mid2` |
| No clipboard (`l19_outro`) | `l15_outro` |
| The coat (`l11_outro`, `sys_05`, `l15_mid2`) | `ENDING_NOTE`, found in its pocket |
| "No ground: this report is a duplicate" (`l12_sys`) | `l13_intro` |

### Ending

1. SYSTEM offers you the job: take Down and hold it until further notice. It looks like the trap closing.
2. **PLUMB refuses on your behalf.** "I have had that job. I would not give it to a friend."
3. It lets go. SYSTEM: "Down is no longer being held."
4. "Oh." Nothing falls. Down was the only place anything *could* fall, and PLUMB was the one supplying it.
5. The plumb line starts to swing. It finds that it likes this.
6. A plumb line has two ends, and somebody has to hold the upper one. "Would you? Only for a moment."
7. You choose which way is Down. PLUMB makes it half a degree out, and leaves it.
8. After the credits, SYSTEM: "Down is currently unattended. Please help yourselves."

Staging: on `ending_04` cut the building hum and all music. Hold two seconds. After `ending_05` let loose objects (cups, cubes, dust) lift and drift slowly
instead of dropping. On `ending_09` the big block of the last chamber (PLUMB's weight) starts to swing. From `ending_10` the loudspeaker treatment is gone: PLUMB now speaks from
the Bodkin in your hand, close and dry. On `ending_12` the player fires or looks at any surface to choose Down.

## Line ids

Per chamber: `intro` (on arrival), `mid` and `mid2` (see table), `stuck1` (about 100 s without progress), `stuck2` (again as long),
`outro` (level finished). `l01`, `l04`, `l05`, `l09`, `l12` and `l13` also have `sys`, the loudspeaker, played before `intro`.
Ids are stable. The story follows the play order (`#`).

| # | Id | Chamber | Fire `mid` | Fire `mid2` |
|---|---|---|---|---|
| 1 | l01 | Charge Table | the cube lands in the tray | calm walk, any time |
| 2 | l02 | Backstop | first pass through a rift at speed | first landing after a fling |
| 3 | l03 | The Juggler | the cube settles in the tray | player comes out over the lantern |
| 4 | l04 | The Opposite Wall | player first stands on the E wall | player stands on the ceiling |
| 5 | l05 | Return Address | first beam arrives | second beam arrives |
| 6 | l06 | Leave of Absence | crossing with the lens, light bypassed | lens docked |
| 7 | l07 | The Return Service | riding the stream | landed |
| 8 | l08 | The Falling Second | cube is called | through the gate, cube still resting |
| 9 | l19 | Cyclotron | button at the top pressed | player crosses the hall after that |
| 10 | l09 | Compound Interest | second ledge | third ledge |
| 11 | l10 | Selvedge | in the gallery | sentries shuttered |
| 12 | l20 | Wavelength | on the dead floor after the first pool | through the window |
| 13 | l11 | The Pilot Light | pilot is out **and** the ring still lit (spoils the idea if earlier) | final socket lit |
| 14 | l12 | Load Bearing | lens is stamped | the beam bends over the void on the strip |
| 15 | l13 | Toward Me | on the balcony | at the goal mouth |
| 16 | l14 | Let Go | cube on the W button | cube on the ceiling button |
| 17 | l15 | Keepsake | at the barred window | in the east hall afterwards |
| 18 | l16 | The Tower Is Lying Down | second pass along the hall | flying over the chasm |
| 19 | l21 | The Long Way Down Is Sideways | cube lands on the bell | player lands on the street |
| 20 | l17 | On Edge | walking up the wall | on the bridge |
| 21 | l18 | Six Floors | player on the N wall | two buttons pressed |

Extra lines: `l06_retract` (lens lifted, walkway goes), `l07_back` (the stream returned you to where you boarded), `l18_open` (the hatch opens),
`l18_top` (inside the weight). In `l18` the hanging block is PLUMB's weight, so it wants a visible line from its top to the ceiling.

### Pools

`pick(pool)` returns the next id, in random order, without repeats until the pool is empty.

| Pool | Lines | When |
|---|---|---|
| `death` | 12 | after a respawn. Best on every second or third death |
| `fling` | 8 | airborne above about 18 m/s, at most once a minute |
| `idle` | 15 | 60 s without input |
| `gravity` | 13 | the player's Down changed. **Act IV only**, at most every 45 s |
| `plumb` | 4 | entering a plumb field |
| `cube_lost` | 8 | a cube dissolved and is being replaced |
| `hint` | 8 | hint key |
| `demo` | 3 | ghost demonstration starts |
| `fizzle` | 4 | a shot fails on a dark surface, third time in a row |
| `topple` | 5 | sentry knocked over |
| `good`, `slow` | 4, 3 | results card, within or over par |
| `sys` | 8 | distant loudspeaker while exploring, about once per chamber |
| `menu` | 3 | menu opens |
| `menu_after` | 2 | menu opens after the game was finished |

Single lines: `rift_first` (first rift ever fired), `menu_first` (first launch), `menu_quit`, `ending_01` to `ending_14`.

Priority when lines collide: ending, chamber lines, `rift_first`, hints, everything else. Generic lines should be dropped, never queued.

## Voice

PLUMB and SYSTEM are stock voices of an open speech model, rendered offline. The treatment drifts with the story:

| Treatment | Used for | Character |
|---|---|---|
| `act1` | `l01`–`l04` | clean, near loudspeaker, almost no room |
| `act2` | `l05`–`l08`, `l19`, pools | a little more plate and machine hall |
| `act3` | `l09`–`l12`, `l20` | darker, longer plate, damp |
| `act4` | `l13`–`l18`, `l21`, `gravity`, `ending_02` to `ending_09` | slow pitch drift and a wandering double |
| `hand` | `ending_10` to `ending_13` | no loudspeaker: close, warm, dry |
| `system` | SYSTEM | narrow band tannoy |

Re-render after changing lines (only changed lines are rendered):

```sh
uv run scripts/voice/render.py            # render what changed
uv run scripts/voice/render.py --verify   # also check level, silences and words of everything
uv run scripts/voice/render.py l07 hint   # only ids starting with these
```

Which chamber gets which act's treatment is set by `ACTS` in `lines.ts`. Changing it re-renders the affected chambers.
If a word is mispronounced, give the line a second argument in `lines.ts`: the text to speak. The subtitle stays as written.
Exact phonemes work too, as `[Oh](/ˈQː/)` (Misaki notation).
