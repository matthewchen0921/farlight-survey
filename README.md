# Farlight Survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/matthewchen0921/farlight-survey/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/matthewchen0921/farlight-survey/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A space exploration game for make.fun's "Make the best space exploration game"
competition. Fly a survey ship through the uncharted Veridia Reach, scan nineteen
planets across seven star systems, mine asteroids for ore, manage fuel and hull,
and find the First Light Relic.

## How to play

- **W / Up** — thrust (burns fuel) · **A D / arrows** — steer · **S / Down** — brake
- **Hold E** near an unscanned planet or wreck to scan it (2.5 s)
- **Space or click** — fire the mining laser toward the mouse
- **Click the minimap** — set a nav waypoint
- **P** — pause · **M** — mute

Fuel burns when you thrust. Refuel at Helios Gate (docking also repairs the hull),
scoop fuel from gas giants, or find a fuel depot. Mine asteroids for ore — ore is
score. Hull 0, or an empty tank adrift far from fuel, ends the mission.

Survey all 19 planets to complete the mission. Discoveries change the next move:
fuel depots, survey beacons that mark whole systems, ore caches, and one world
hides the First Light Relic.

## Play it

```
node serve.ts   # then open http://localhost:8080
```

No build step, no network requests, no assets: all art is drawn on canvas and all
sound is synthesised with WebAudio.

## Screenshots

The four screenshots in `screenshots/` are real renders of the game's own code,
staged deterministically with `?shot=cover|explore|scan|complete&seed=7` (see
`shots.json`).

## Files

- `game/src/config.js` — tuning numbers, palette, planet types
- `game/src/random.js` — seeded random (mulberry32)
- `game/src/galaxy.js` — the Veridia Reach: systems, planets, discoveries, belts
- `game/src/ship.js` — ship physics, fuel, hull
- `game/src/world.js` — simulation: scanning, mining, docking, scoring, log
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised WebAudio sound
- `game/src/render.js` — canvas drawing, HUD, minimap, screens
- `game/src/shots.js` — screenshot staging with an autopilot
- `game/src/main.js` — boot and the game loop
- `main.ts` — hands `game/` and `screenshots/` in and writes `dossier.json`

