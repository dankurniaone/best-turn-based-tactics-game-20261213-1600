# Night Freight

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/dankurniaone/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/dankurniaone/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

Entry for the make.fun bounty [Make the best turn-based tactics game](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

Raiders are boarding the rear cars of a night freight train, and the
couplings are failing. Night Freight is a complete turn-based tactics game
that runs offline in a desktop browser from the files in `game/`. No build
step, no network requests, no libraries.

## How it plays

Your four crew defend the engine while the train runs for the station, ten
to twelve rounds away depending on the map. Raiders board from the rear in
waves and work forward. Sappers ignore your crew and plant charges on the
engine itself. Gunmen shoot from behind cargo. Brutes take a beating.

Every third round the rearmost car tears loose at round end. The red hatch
marks it for the whole round, and anything standing there falls, crew
included. Raiders know it too, so they run forward and crowd the middle
cars. Ike the Brakeman can cut a car early, twice a run. Whatever cargo was
on it is lost. Whatever raiders were on it are lost faster.

Each crew member moves once and acts once, in any order. Click a teal tile
to move, then a ringed raider to see the exact forecast. There are no dice
in Night Freight. The number shown is the number dealt. Cargo crates give
cover against shots, lanterns stretch ranged weapons by one tile, and Ike
shoves raiders clean off the side of the train. Mara rallies hurt allies,
Vera shoots down a whole car at once, and Bo repairs the engine with a
shovel of hot coals.

You win by reaching the station with the engine alive. Your grade counts
engine health, crew standing, and cargo delivered. You lose if the engine
dies or the crew does. Three runs ramp from the Salt Flat to the Canyon
Trestle to the Long Grade. Hard mode gives raiders more health and damage.

Keyboard works too: arrows or WASD move the cursor, Enter picks, Tab cycles
crew, Space waits, E ends the round, U undoes a move, H opens help, M mutes
the synth sound effects.

## Run it

Serve the game folder with any static server, or use the included one:

```
node serve.ts
```

Then open the local address it prints. To hand the entry in the way the
grader does, run:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` first autopilots seeded battles on all three maps through the
game's own engine and fails if any battle does not finish. Then it copies
`game/` and `screenshots/` out and writes `dossier.json`. The same autopilot
runs alone with `node game/src/selftest.js`.

## Layout

- `game/` static game, plain JavaScript modules, canvas render, WebAudio synth
- `screenshots/` four renders of the game itself, cover first
- `main.ts` grader entrypoint and self-test gate
- `serve.ts` tiny local static server
- `vendor/makefun-game.ts` kit dossier builder, unchanged
