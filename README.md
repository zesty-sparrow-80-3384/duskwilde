# Duskwilde

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/zesty-sparrow-80-3384/duskwilde/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/zesty-sparrow-80-3384/duskwilde/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Duskwilde** is a survival game for the [Make the best survival game](https://make.fun/c/best-survival-game-20261130-2200) bounty on make.fun. A lone warden in a wildwood clearing gathers wood, stone, berries and pine sap by day, builds a campfire, torches and spike walls, and holds the firelight against shadow-wolves each night. Survive three nights, then light the Beacon Pyre at the stone circle to win.

## How to play

- **WASD / arrows** — move
- **E (hold)** — gather: chop trees, mine rocks, pick berries, tap pines
- **Q** — build a campfire (8 wood + 4 stone)
- **T** — craft a torch (2 wood + 1 sap), press again to light it
- **F** — place a spike wall (6 wood)
- **C** — cook a meal at a campfire (3 berries)
- **R** — eat a berry raw
- **Space** — swing the hatchet
- **B** — light the Beacon Pyre (10 wood + 6 stone, at the stone circle)
- **M** — mute · **Enter** — start / restart

Wolves will not enter lit ground. Standing in firelight slowly heals. Hunger drains through the day; eat, or starve once it hits zero.

## Run it

No build step, no network: static files under `game/`.

```sh
node serve.ts
# open http://localhost:8123/ in desktop Chrome
```

Or serve `game/` with any static HTTP server and open `index.html`.

## Layout

- `game/index.html` — canvas + script tags
- `game/src/config.js` — tuning and palette
- `game/src/random.js` — seeded RNG
- `game/src/world.js` — map generation and resources
- `game/src/player.js` — movement, gathering, crafting, combat, hunger
- `game/src/enemies.js` — shadow-wolves and mire-rats
- `game/src/render.js` — canvas drawing, day/night light, HUD
- `game/src/audio.js` — WebAudio bleeps
- `game/src/main.js` — game loop, states, input
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=night|day|build|win`)
- `main.ts` — hand-in program (copies `game/` + `screenshots/`, writes `dossier.json`)
- `screenshots/` — renders of the game's own code in Chrome

## License

MIT — see `LICENSE`.
