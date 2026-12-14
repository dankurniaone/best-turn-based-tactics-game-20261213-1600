# Thornvale

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/dankurniaone/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/dankurniaone/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

Entry for the make.fun bounty [Make the best turn-based tactics game](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

Five heroes hold a river vale against raiders. Thornvale is a complete
turn-based tactics game that runs offline in a desktop browser from the
files in `game/`. No build step, no network requests, no libraries. Every
unit and tree is drawn with canvas paths.

## How it plays

Bram the knight, Wren the archer, Odile the mage, Sister May the cleric,
and Tomas the rider each move once and act once per turn, in any order.
Blue tiles show where the selected hero can move. The red wash shows every
tile they could strike after moving. Hover a foe and the forecast is exact:
damage, counterattack, whether it kills. There are no dice in Thornvale, so
the number shown is the number dealt, and the raiders plan with the same
math on their phase.

Terrain decides fights. Forest soaks 2 damage and slows anyone crossing
it. A fort soaks 3 and heals whoever holds it. The river funnels both
sides onto one bridge. Wren shoots a tile farther from a hill. The company
combines, too: Bram's shieldwall shields his neighbours, Tomas charges for
+3 after a long ride, Odile's ember ignores cover entirely, and Sister May
mends 9 HP instead of attacking.

Win by routing the raiders or seizing the fort before the turn limit.
Grade S wants a fast win with all five heroes standing. Three maps run
from the River Fort through the Pinewood Ambush to Thornvale Gate. Hard
mode gives raiders more health and damage.

Keyboard works: arrows move the cursor, Enter confirms, Tab cycles heroes,
U undoes a move, E ends the turn.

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

`main.ts` first autopilots battles on all three maps through the game's
own engine and fails if any battle does not finish. Then it copies `game/`
and `screenshots/` out and writes `dossier.json`. The same autopilot runs
alone with `node game/src/selftest.js`.

## Layout

- `game/` static game: `src/engine.js` rules and raider AI, `src/render.js`
  board and unit art, `src/main.js` input and panels, `src/audio.js` synth
- `screenshots/` four renders of the game itself, cover first
- `main.ts` grader entrypoint and self-test gate
- `serve.ts` tiny local static server
- `vendor/makefun-game.ts` kit dossier builder, unchanged
