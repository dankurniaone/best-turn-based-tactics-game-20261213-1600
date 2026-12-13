# Bellwarden

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/dankurniaone/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/dankurniaone/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

Entry for the make.fun bounty [Make the best turn-based tactics game](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

A Leviathan has the harbor bell in its teeth. Four warden machines stand
between it and the buildings. Bellwarden is a complete turn-based tactics
game that runs offline in a desktop browser from the files in `game/`.
No build step, no network requests, no libraries.

## How it plays

Every enemy attack is painted red before you move. Those tiles land exactly
as shown when you end the round, and they hit foes and buildings too. Each
warden moves once and acts once, in any order. Click a teal tile to move,
then a ringed foe to see the exact forecast. There are no dice in Bellwarden.
The number shown is the number dealt, including where the shove ends.

Shoving is the whole game. The Bulwark rams foes two tiles, the Lancer drags
them closer with a harpoon, the Bell Mortar splashes and shoves, and the
Tidecaller mends allies or pushes with harbor water. Walls and buildings add
collision damage. Harbor water adds more, then keeps hurting. Rubble gives
cover, piers stretch ranged weapons, and from round 4 the tide takes a row
of the map each round, so no battle can stall.

You win by killing the Leviathan, a 2x2 boss whose slam covers four tiles.
You lose if every building falls or every warden goes down. Three maps ramp
from Harbor Steps to Cannery Row to the Drowned Bell, with reinforcements
crawling out of the water on rounds 3 and 6. Hard mode gives foes more
health and damage.

Keyboard works too: arrows or WASD move the cursor, Enter confirms, Tab picks
the next warden, Space waits, E ends the round, U undoes a move, H opens
help, M mutes the synth sound effects.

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

- `game/index.html` and `game/style.css`: page shell and panel styling
- `game/src/data.js`: grid, terrain, unit kinds, the three harbor maps
- `game/src/engine.js`: telegraphs, push and pull, buildings, tide, enemy brain
- `game/src/render.js`: canvas harbor, class silhouettes, red telegraphs
- `game/src/ui.js`: turn order, unit card, exact forecast, help and endings
- `game/src/audio.js`: WebAudio synth cues, no audio files
- `game/src/selftest.js`: greedy autopilot that plays whole battles
- `game/src/main.js`: input, round flow, animation, screenshot presets
- `vendor/makefun-game.ts`: the kit library, unchanged
- `screenshots/`: four real renders of the game

MIT licensed. See `LICENSE`.
