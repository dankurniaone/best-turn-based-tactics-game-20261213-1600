# Emberfall Tactics

![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)
![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/dankurniaone/best-turn-based-tactics-game-20261213-1600/rank.svg)
![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/dankurniaone/best-turn-based-tactics-game-20261213-1600/reward.svg)

Entry for the make.fun bounty [Make the best turn-based tactics game](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

Five heroes, three maps, one burning sky. Emberfall Tactics is a complete
turn-based tactics game that runs offline in a desktop browser from the files
in `game/`. No build step, no network requests, no libraries.

## How it plays

Units act one at a time in speed order, shown in the turn order strip. On your
unit's turn you move on the blue tiles, then attack, use the class ability, or
wait. Clicking a foe in range opens a forecast first: hit chance, damage range,
crit chance, and what the counterattack will do. Nothing is committed until you
press Strike, and a move can be undone before you act.

The squad is a knight, an archer, a pyromancer, a cleric, and a scout, each
with its own move, range, and ability: Shield Wall, Piercing Shot, Ember Nova,
Mend, and Venom Dagger. The enemy fields brutes, stingers, hexers, acolytes,
and a warlord boss who stuns everyone next to him. Terrain matters the whole
way through. Forest cuts hit chance, hills stretch ranged attacks, forts heal,
ruins give cover, and rivers only cross at bridges. Poison, stun, and shields
round out the status effects.

The enemy AI scores every tile it can reach against every action it can take.
It goes for kills, focuses your cleric, holds cover, heals its own wounded,
and pulls hurt units back. Three campaign maps ramp up from a river ford to a
thornwood ambush to the warlord's bastion, where reinforcements arrive on
round 3. Hard mode gives foes more health and attack. Past round 20, embers
rain on everyone, so no battle can stall forever.

Keyboard works too: arrows move the cursor, Enter confirms, E ends the turn,
U undoes a move, H opens help, M mutes the synth sound effects.

## Run it

Serve the game folder with any static server, or use the included one:

```
node serve.ts
```

Then open the local address it prints. To hand the entry in the way the grader
does, run:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` first autopilots 36 seeded AI-vs-AI battles across all three maps
through the game's own engine and fails if any battle does not finish. Then it
copies `game/` and `screenshots/` out and writes `dossier.json`.

## Layout

- `game/index.html` and `game/style.css`: page shell and panel styling
- `game/src/classes.js`: unit classes, terrain rules, campaign maps
- `game/src/engine.js`: seeded combat, movement, status, enemy AI, autopilot
- `game/src/render.js`: canvas board, terrain art, unit silhouettes
- `game/src/ui.js`: unit card, forecast, turn order, help and end screens
- `game/src/audio.js`: WebAudio synth cues, no audio files
- `game/src/main.js`: input, turn flow, animation, screenshot presets
- `vendor/makefun-game.ts`: the kit library, unchanged
- `screenshots/`: four real renders of the game

MIT licensed. See `LICENSE`.
