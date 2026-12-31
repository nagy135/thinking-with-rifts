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
| `Q` | with two players: point at something |
| `M` / `N` | with two players: your microphone / your partner's voice, off and on |
| `H` | hint: a nudge, then the method, then nearly everything. After the last one the game can show you a solution, and you can take over at any moment |
| `Backspace` | restart the chamber; with two players hold it for a moment |
| `Esc` | pause, and travel to any chamber you have unlocked |

The setting *Architecture* swaps the station for three other looks, one per act: a sunlit ministry, a flooded waterworks and a two-colour print.

Keys, mouse speed, field of view, picture quality, camera motion, turning comfort and subtitles can be changed in the settings. Progress is kept in the browser.

`?godmode=true` behind the address opens every chamber. It does not unlock them for good: without it you are back where you really were.

## Play together

*Play together* in the menu opens a room and gives you a link. Send it to one person. When they have joined, either of you chooses one of ten chambers made for two, and both of you go.

There is still only one pair of rifts, and you share it: one of you fires mint, the other coral, with either mouse button. The lift leaves when both of you stand in it. `Q` or the middle mouse button points at something, so your partner sees where. A lost connection or a reloaded page brings you back to your place.

You hear each other while you play. The browser asks for the microphone when you open a room or join one; whoever says no still hears the other. Everything is on at first, `M` switches your microphone off and `N` your partner's voice. The sound goes straight from one browser to the other, encrypted, and is stored nowhere. Where no direct way exists, a TURN server passes it on.

## How it is made

TypeScript, [three.js](https://threejs.org) and [Rapier](https://rapier.rs) (for the cubes only). Playing alone needs no backend, and nothing is loaded from other sites. Two players are joined by a small relay (`server/relay.ts`), see [docs/COOP.md](docs/COOP.md).

- `src/sim`: the rules. A deterministic 120 Hz simulation that knows nothing about graphics
- `src/level`: chamber format, one file per chamber, each with a scripted solution
- `src/render`: rifts drawn recursively through the stencil buffer, baked light, models and effects
- `src/net`, `server`: the line between two players, and the relay that hands their words over
- `src/audio`: every sound and all music, synthesised in code
- `src/story`: script and voice lines
- `scripts`: light baker, model builders, voice rendering and tests

```sh
npm run dev          # development server
npm test             # solves every chamber with its scripted solution
npm run test:coop    # the chambers for two, over a good, a usual and a bad line
npm run test:drift   # random play over breaking lines: do the two worlds stay one?
npm run relay        # local relay; npm run dev finds it at port 8790
npm run typecheck
```

`docs/LEVELS.md` explains how to build a chamber, `docs/SPEC.md` the rules of the world, `docs/CREDITS.md` where fonts, voices and tools come from.

Not affiliated with or endorsed by any other game or its makers. All names, models, sounds and texts are original.
