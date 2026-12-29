# Thinking with Rifts: build spec

First-person rift puzzle game for the browser. Homage to Portal, but its own world, look and signature
mechanic. Bar: better than the original Portal chambers. At most ONE simple level. Big, impressive spaces.
Runs with `npm install && npm start` on desktop Chrome/Safari/Firefox at 60 fps (target: M-series laptop, 1440p).

Stack: TypeScript, Vite, three.js (WebGL2), Rapier (rigid bodies only), WebAudio. No backend. No CDN: everything is in the repo.
Only original or permissively licensed assets (record source + licence in `docs/CREDITS.md`). Never use Valve names, logos, sounds, or art.

## World and voice
- Place: **The Orthos Institute**, a topology lab that lost its last staff years ago. Its tests still run.
- Guide: **PLUMB**, an AI named after the plumb line. Dry, precise, passive-aggressive about one thing: *down is down*. It gets gradually
  horrified as the player takes "down" away from it. Not GLaDOS: no cake, no murder jokes, no "test subject" cliches. Its own comic voice.
- Tool: **the Bodkin**, a hand device that pierces surfaces with two rifts.
- Rift A = mint `#2ff3c0` (left mouse). Rift B = coral `#ff3d81` (right mouse). A also has one notch in its rim, B two (colour-blind cue).
- Signature mechanic (Act IV and one teaser): **gravity travels with you**. `riftGravity` levels carry your personal "down" through a rift. Walls become floors.
  Cubes have their own "down" too, so a cube can hold a button on a wall or ceiling. *Plumb fields* reset it.
- Acts: I **Intake** (clean ceramic, cool daylight), II **The Loom** (light machinery, brass, hard-light, lasers), III **Undercroft** (aged plaster, water, fog, plants
  reclaiming), IV **Unplumbed** (chambers adrift in a dark void, impossible architecture).

## Look
Clean, readable, luminous. White ceramic panels with small rounded seams vs. blue-black ribbed graphite, thin brass trims, soft baked global
illumination, light panels as real light sources, fog for depth, bloom only on things that emit. Similar mood to Portal, visibly not Portal.
**Bright surface = takes a rift. Dark = does not.** Never break this rule. Interactive things use mint/coral/amber accents: signals idle = amber `#ffb347`, on = mint `#2ff3c0`.

## Coordinates and numbers (metres, seconds)
- Grid cells 1 m. World is SOLID; levels carve rooms out of it (see `src/level/builder.ts`). +y up. Yaw 0 looks toward -z, 90 toward -x.
- Player hull: box 0.6 x 1.75 x 0.6, eye 1.6 above feet. Run 5.5 m/s. Gravity 16 m/s². Jump apex 1.1 m, about 4.0 m of flat distance.
  - 1 m step: jumpable. 2 m step: not, not even from one cube (0.8 + 1.1 = 1.9). A flat gap of ≤3 m is comfortable; ≥6 m is impossible.
  - No fall damage. Terminal speed 40 m/s. Light air control (cannot brake a fling).
- Fall of h metres gives v = sqrt(32 h). Horizontal exit at height y above landing travels v*sqrt(y/8). A 45° panel throws v²/16 metres (= 2h) on the flat.
- Rift: 1.4 wide x 2.4 tall. Needs a flat riftable patch of at least 2 x 3 cells; shots near an edge get nudged in by up to 1 m. On floors/ceilings the
  long axis points away from the player when fired. Upward-facing exits push out at ≥5 m/s so you can step off.
  **Keep ≥2 m of solid rock behind every riftable surface** (the opening is a real 1.2 m deep hole).
- Cube 0.8 m, centre rests 0.4 above floor. Laser mounts sit at y = n + 0.5 so they hit a floor cube (0.4 ± 0.4). A lens cube emits along its forward, from its centre,
  so aim receivers at y ≈ n + 0.4 (receivers have a 0.45 m radius).
  A held cube floats 1.5 m ahead and faces the player's yaw. A held lens is aimed by looking.
- Button 1.6 m wide plate. Bridge 1.4 m wide. Funnel radius 1.0, 4 m/s. Pad 1.6 m.
- `spring` surfaces reflect the full normal speed of players and cubes that hit faster than 3 m/s (bounce back to the same height); tangential speed is kept.
- When a rift turns your down, you leave the exit at ≥5 m/s so you clear the rim.
- Rifts on floors/ceilings snap their long axis to the nearest grid axis (in normal levels they fall back to the other axis if only that fits; in `riftGravity` levels they fizzle instead, because the roll decides your next down).
  If a wall rift lands with its lower edge within 0.85 m of the floor it snaps down to it, so you can walk in. Shots do not travel through rifts.
- Cubes that are destroyed or lost come back at their dropper or start position. A cube adopts the holder's down. Droppers replace the old cube when triggered again.
- Laser touching the player pushes nothing but kills after ~0.7 s. Sentry kills after ~1.1 s in sight. Health regenerates.

## Files and owners (stay inside your own files; ask the captain in your final report for changes elsewhere)
| Path | What |
|---|---|
| `src/level/types.ts`, `builder.ts` | level format (captain) |
| `src/level/levels/lNN-*.ts` | one file per level (level delegates) |
| `src/sim/**` | headless simulation: movement, rifts, physics, entities, `bot.ts` (captain). No DOM, no rendering. Fixed 120 Hz |
| `src/render/static/**`, `scripts/bake*.ts` | mesher, lightmaps, surface materials (LIGHT) |
| `src/render/view/**` | main renderer, recursive rifts, post, camera, particles, rift visuals (VIEW) |
| `src/render/props/**`, `public/models`, `scripts/blender/**` | models and entity visuals (PROPS) |
| `src/audio/**` | sound engine, sfx, music (AUDIO) |
| `src/story/**`, `public/voice`, `scripts/voice/**` | script and voice lines (STORY) |
| `src/ui/**`, `index.html`, `public/fonts` | menus, HUD, hints, settings, subtitles (UI) |
| `src/main.ts`, `src/game.ts` | glue (captain) |

## Working rules for everyone
- Shared checkout, many agents at once. Never run git write commands (no add, commit, stash, checkout, reset). The captain commits.
- Do not edit `package.json`; list wanted dependencies in your report (or `npm i --no-save` for tools in your own scratch folder).
- In shell use `/bin/ls` (plain `ls` is an alias that hangs).
- Dev server: `npx vite --port <your own port> --strictPort`; stop it when done. Browser checks: Playwright with
  `chromium.launch({channel:'chrome', headless:true, args:['--use-angle=metal','--enable-gpu']})`. Close browsers. Screenshots go to `.shots/<your area>/` (git-ignored). Look at your screenshots.
- Keep commands quick: parallelise independent steps, keep check scripts under about a minute, and do not hog the machine (15 cores and 24 GB shared by ~8 agents; at most 6 worker processes each).
- No AI attribution anywhere (code, docs, credits). No absolute home paths or personal data in files.
- Type-check only what you touch: `npx tsc --noEmit 2>&1 | grep <your path>`.
- Do not play audio through the speakers.
- Report briefly: what exists, its API, what you verified and how, and what is unfinished.

## Chamber list
`id` (file name, voice line ids) is stable; `index` is the position in the campaign.
| index | id | Chamber | Act | Source |
|---|---|---|---|---|
| 1 | l01 | Charge Table | I | A.md 1 |
| 2 | l02 | Backstop | I | A.md 2 |
| 3 | l03 | The Juggler | I | A.md 4 |
| 4 | l04 | The Opposite Wall (first gravity "incident", PLUMB denies it happened) | I | C.md 1 |
| 5-8 | l05-l08 | Return Address, Leave of Absence, The Return Service, The Falling Second | II | B.md 1-4 |
| 9 | l19 | Cyclotron | II | A.md 6 |
| 10 | l09 | Compound Interest | III | A.md 3 |
| 11 | l10 | Selvedge | III | B.md 5 |
| 12 | l20 | Wavelength | III | A.md 5 |
| 13-14 | l11-l12 | The Pilot Light, Load Bearing | III | B.md 6-7 |
| 15-18 | l13-l16 | Toward Me, Let Go, Keepsake, The Tower Is Lying Down | IV | C.md 2-5 |
| 19 | l21 | The Long Way Down Is Sideways | IV | src/level/levels |
| 20-21 | l17-l18 | On Edge, Six Floors (finale, and the scene of the ending) | IV | C.md 6-7 |

The order lives in `src/level/order.ts`; `index` in the level files is overwritten from it.
