# ⚒ Gravity Forge — a physics sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/yylunpdo/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/yylunpdo/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Build it. Break it. Launch it. **Gravity Forge** is a complete 2D physics sandbox
that runs offline in a desktop browser from its own files — no network requests,
no libraries, no build step. Its physics engine is written from scratch:
gravity, circle–circle / circle–box / box–box collisions with friction and
restitution, distance joints (ropes, rods, pins, springs) that snap under heavy
strain, wind fans, gravity wells and bombs.

## How to play

Serve the game and open it in a desktop browser:

```sh
node serve.ts
# open http://localhost:8080
```

Pick a tool from the toolbar (or press its key) and click / drag on the canvas:

| Tool | Key | What it does |
| --- | --- | --- |
| Grab | `1` | Drag parts around with a soft spring |
| Block | `2` | Drop a wood / stone block |
| Ball | `3` | Drop a bouncy rubber ball |
| Plank | `4` | Drag to lay a plank (bridges, ramps, seesaws) |
| Wheel | `5` | Drop a wheel — it rolls |
| Rope | `6` | Drag from one part to another to tie them |
| Pin | `7` | Nail a part to the spot (it snaps under strain) |
| Spring | `8` | Drag between two parts for a bouncy link |
| Bomb | `9` | Plant a bomb — it blows in 2 seconds |
| Fan | `0` | Place a wind fan that pushes parts |
| Well | `W` | Place a gravity well that pulls parts in |
| Delete | `X` | Click a part to remove it |

Also: `R` rotate the part under the cursor, `Space` pause / play, `C` clear the
scene, `G` flip gravity upside down, and the toolbar's gravity slider tunes how
hard things fall. The **＋ Cart** button spawns a ready-made cart vehicle —
chassis, two wheels, mast and flag — that you can launch off a ramp.

## Goals beyond free play

- Build a tower that survives a bomb blast.
- Bridge the gap with pinned planks, then drive the cart across it.
- Chain ropes and springs into a crane, then swing a ball into the tower.
- Flip gravity mid-collapse and watch the rubble fall up.

## Deterministic scenes

- `?shot=start&seed=1` — the title scene: tower standing, cart parked, bridge holding two balls.
- `?shot=play&seed=1` — a tower mid-collapse after two explosions, parts flying.
- `?shot=end&seed=1` — the cart launched off a ramp, mid-flight over a finished crane build.

## Files

- `game/index.html` — the page, toolbar and HUD.
- `game/src/physics.js` — the physics engine (bodies, collisions, joints, explosions).
- `game/src/parts.js` — the part factory and ready-made builds (cart, tower).
- `game/src/scenes.js` — the sandbox and the three deterministic shot scenes.
- `game/src/render.js` — canvas drawing: materials, motion streaks, fans, wells, particles.
- `game/src/input.js` — mouse tools and keyboard shortcuts.
- `game/src/main.js` — the game loop, toolbar wiring and HUD.
- `game/src/rng.js` — the seeded random numbers behind deterministic scenes.
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes `dossier.json`).
- `serve.ts` — a tiny static server for local play-testing.
