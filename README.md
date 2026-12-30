# Thinking with Rifts

A first-person puzzle game for the browser. You carry the Bodkin, a tool that opens two rifts. Walk into one and you leave through the other, with all the speed you had.

It starts with weights, buttons and long falls. Later a rift also carries your personal *down* with it, and the wall you came out of is the floor you stand on.

21 chambers in four acts, on board a space station too large to see the end of. Each has its own sight outside: a sun in a cage of mirrors, a pulsar, two galaxies in collision, a black hole. A voice looks after gravity. There is an ending.

| | |
|---|---|
| ![A bridge of light towards a pulsar](docs/pictures/pulsar.jpg) | ![The last chamber: every side is a floor](docs/pictures/six-floors.jpg) |
| ![A street on the wall](docs/pictures/street.jpg) | ![The station](docs/pictures/station.jpg) |

## Play

**In the browser: https://portal.infiniter.tech**

To run it yourself you need [Node.js](https://nodejs.org) 22.12 or newer. Either way it takes a mouse, a keyboard and a desktop browser with WebGL 2. Chrome is what it was tested with.

```sh
npm install
npm start
```

This builds the game and opens it at http://localhost:4173. If it is already running, open that address instead of starting it twice. Progress belongs to the address.

| Key | |
|---|---|
| `W` `A` `S` `D`, mouse | move, look |
| left / right mouse button | open the mint / coral rift |
| `Shift` | sprint, on the ground only |
| `Space` | jump |
| `E` | pick up, let go, press |
| `R` | close both rifts |
| `H` | hint: a nudge, then the method, then nearly everything. After the last one the game can show you a solution, and you can take over at any moment |
| `Backspace` | restart the chamber |
| `Esc` | pause, and travel to any chamber you have unlocked |

The setting *Architecture* swaps the station for three other looks, one per act: a sunlit ministry, a flooded waterworks and a two-colour print.

Keys, mouse speed, field of view, picture quality, camera motion, turning comfort and subtitles can be changed in the settings. Progress is kept in the browser.

`?godmode=true` behind the address opens every chamber. It does not unlock them for good: without it you are back where you really were.

## How it is made

TypeScript, [three.js](https://threejs.org) and [Rapier](https://rapier.rs) (for the cubes only). There is no backend and nothing is loaded from other sites.

- `src/sim`: the rules. A deterministic 120 Hz simulation that knows nothing about graphics
- `src/level`: chamber format, one file per chamber, each with a scripted solution
- `src/render`: rifts drawn recursively through the stencil buffer, baked light, models and effects
- `src/audio`: every sound and all music, synthesised in code
- `src/story`: script and voice lines
- `scripts`: light baker, model builders, voice rendering and tests

```sh
npm run dev          # development server
npm test             # solves every chamber with its scripted solution
npm run typecheck
```

`docs/LEVELS.md` explains how to build a chamber, `docs/SPEC.md` the rules of the world, `docs/CREDITS.md` where fonts, voices and tools come from.

Not affiliated with or endorsed by any other game or its makers. All names, models, sounds and texts are original.
