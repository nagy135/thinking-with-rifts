# Working on Thinking with Rifts

First-person puzzle game in the browser (TypeScript, Vite, three.js, Rapier) with a small Node relay for two players.
What it is and how it is made: `README.md`. Two players: `docs/COOP.md`. This repository is public: no secrets, no personal data, no absolute home paths.

## Checks

```sh
npm run typecheck
npm test               # the chambers for one, solved by script
npm run test:coop      # the chambers for two: simulation, relay, sessions
npm run test:relay
npx tsx scripts/duo.ts m01                      # two real browsers, headless, needs Chrome; no names = all ten, about 7.5 min
npx tsx scripts/duo.ts --lines                  # broken lines and reloads
npx tsx scripts/duo.ts --voice                  # the two hear each other, mute, reload, refuse the microphone
npx vite build && npx tsx scripts/flow.ts       # menus and chambers for one
```

Run `npm run test:drift` as well after a change in `src/sim/` or `src/net/`.

## Deploy

| | |
| --- | --- |
| Game | https://portal.infiniter.tech, static files behind nginx |
| Relay | `wss://portal-api.infiniter.tech/ws`, `thinking-with-rifts-api.service`, 127.0.0.1:8790 |
| Host | `hetzner` (NixOS), `infiniter@91.99.204.136`; `root@` only to ask for and restart the relay's unit |
| Checkout there | `/home/infiniter/services/thinking-with-rifts`, branch `master`, pulled from GitHub over HTTPS |
| Releases | `/var/www/portal/releases/<commit>-<time>-<random>`, served through the link `/var/www/portal/current` |
| Voices | coturn on the same host (`modules/services/wow-browser.nix` in `nagy135/nix-hosts`). The relay's unit needs `TURN_URLS` and `TURN_SECRET_FILE`; without them voices work only where the browsers find a direct way |
| nginx, certificates, DNS, unit | `modules/services/thinking-with-rifts.nix` in `nagy135/nix-hosts`; deploy changes there by that repository's `AGENTS.md` |

1. Commit on `master`. The script refuses other branches and uncommitted changes to tracked files; it does not mind untracked ones.
2. `npm run deploy`, 1 to 2.5 minutes. It pushes `master` to `origin`, pulls exactly that commit on the server, runs `npm ci`, type check, tests and both builds there, switches the link and checks the live commit and the relay. If a step after the switch fails, the previous release comes back.
3. Check:

```sh
curl -s https://portal.infiniter.tech/version.json     # {"commit":"<HEAD>"}
curl -s https://portal-api.infiniter.tech/health       # {"ok":true,...}
npx tsx scripts/duo.ts m01 --url=https://portal.infiniter.tech/
```

- The relay restarts only when its bundle has changed. Rooms live in its memory; players come back to them by themselves.
- Two pages of different builds never play together (`build` in the first word, see `docs/COOP.md`). Raise `PROTOCOL` in `src/net/protocol.ts` only when the words to the relay change.
- The checkout on the server must stay clean, untracked files included, or the deploy stops.
- A deploy that was killed can leave `/var/www/portal/.deploy-lock` behind. Remove it (`rmdir`) only when no other deploy is running.
- Back to an older release: point `/var/www/portal/current` at its directory. If its `api/server.mjs` differs, restart the unit too.
- There are no migrations and no secrets. A change to documents alone needs a push and a `git pull --ff-only` on the server, no deploy.
