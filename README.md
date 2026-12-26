# Ember Isles — Lantern Courier

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/indriyanipamungkasstock-boop/makefun-open-world-game-20261226/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/indriyanipamungkasstock-boop/makefun-open-world-game-20261226/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

An original open-world game for the [make.fun best open world game bounty](https://make.fun/bounty/best-open-world-game-20261224-0000).

You are Pip, a courier of the Ember Isles. Five lantern parcels wait at the Harbor Depot — one for the Tide Market, the Old Windmill, the Lantern Shrine, the Star Observatory and the Ember Lighthouse — and the sun sets in seven minutes. Walk the roads or ride the gull-cycle, follow the golden route line, and deliver them all before dark.

## Play

Open `game/index.html` in desktop Chrome (or run `node serve.ts` and open http://localhost:8080). No network request, no build step — every file the game loads lives under `game/`.

- **WASD / arrows** — walk (or ride)
- **E** — deliver a parcel, mount / dismount the gull-cycle
- **M** — full map of the isles, with the route and every landmark
- **Click the minimap or the map** — set a waypoint and walk there
- **R** — play again after winning or losing

## The world

One seeded island, 3600 × 2600: meadows, pine forest, a lake with a causeway, a north cape with a lighthouse, a harbour town, wandering villagers, gulls overhead, and a day that warms toward sunset as the timer runs down. All art is drawn in code; all sound is synthesized with WebAudio.

## Layout

- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library
- `game/index.html` + `game/src/` — the game: `config.js` (tuning), `random.js` (seeded noise), `world.js` (terrain, roads, bridges, collision), `player.js` (movement, the gull-cycle), `quests.js` (deliveries, route), `render.js` (painting, HUD, minimap), `input.js`, `audio.js`, `shots.js` (screenshot scenes), `main.js` (loop)
- `screenshots/` — 3–4 renders of the game itself, staged with `?shot=cover|map|ride|dusk`
- `vendor/makefun-game.ts` — the kit's library, unchanged
