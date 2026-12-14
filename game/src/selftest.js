// THORNVALE self-test: a greedy hero autopilot plays every map against
// the raider AI. Run: node game/src/selftest.js
import {
  MAPS, newGame, reachable, pathTo, forecast, attack, heal, moveUnit,
  endPlayerPhase, rangeOf, alive, tileAt, TERRAIN, key,
} from './engine.js';

function heroPhase(game) {
  for (const hero of alive(game, 'hero')) {
    if (game.over) return;
    // Cleric mends the most hurt ally in reach first.
    if (hero.cls === 'cleric') {
      const hurt = alive(game, 'hero')
        .filter(u => u.id !== hero.id && u.hp < u.maxHp - 3)
        .sort((a, b) => a.hp - b.hp)[0];
      if (hurt) {
        const reach = reachable(game, hero);
        let done = false;
        for (const [k] of reach.tiles) {
          const [x, y] = k.split(',').map(Number);
          const d = Math.abs(x - hurt.x) + Math.abs(y - hurt.y);
          if (d >= 1 && d <= 2) { moveUnit(game, hero, x, y); heal(game, hero, hurt); done = true; break; }
        }
        if (done) continue;
      }
    }
    // Best move+target trade, same scoring shape as the raider AI.
    const reach = reachable(game, hero);
    const [lo, hi] = rangeOf(game, hero);
    let best = null;
    for (const [k] of reach.tiles) {
      const [x, y] = k.split(',').map(Number);
      const moved = pathTo(reach, hero, x, y).length;
      for (const foe of alive(game, 'foe')) {
        const d = Math.abs(x - foe.x) + Math.abs(y - foe.y);
        if (d < lo || d > hi) continue;
        const f = forecast(game, hero, foe, x, y, moved);
        const score = f.dmg * 2 + (f.kills ? 30 : 0) + TERRAIN[tileAt(game, x, y)].def * 2 - f.counter * 1.5;
        if (!best || score > best.score) best = { score, x, y, foe };
      }
    }
    if (best) {
      moveUnit(game, hero, best.x, best.y);
      attack(game, hero, best.foe);
      continue;
    }
    // No shot: advance on the seize tile or the nearest foe, preferring cover.
    const goal = game.map.seize;
    let bestTile = null;
    for (const [k] of reach.tiles) {
      const [x, y] = k.split(',').map(Number);
      const targetDist = goal && hero.cls === 'rider'
        ? Math.abs(x - goal.x) + Math.abs(y - goal.y)
        : Math.min(...alive(game, 'foe').map(f => Math.abs(x - f.x) + Math.abs(y - f.y)));
      const score = -targetDist * 2 + TERRAIN[tileAt(game, x, y)].def * 2;
      if (!bestTile || score > bestTile.score) bestTile = { score, x, y };
    }
    if (bestTile) moveUnit(game, hero, bestTile.x, bestTile.y);
    hero.acted = true;
  }
}

export function playGame(mapIndex, difficulty) {
  const game = newGame(mapIndex, difficulty);
  let guard = 0;
  while (!game.over && guard++ < 40) {
    heroPhase(game);
    if (!game.over) endPlayerPhase(game);
  }
  return game;
}

const isMain = typeof process !== 'undefined' &&
  process.argv[1] && process.argv[1].endsWith('selftest.js');
if (isMain) {
let wins = 0, total = 0;
const grades = {};
for (let m = 0; m < MAPS.length; m++) {
  for (const difficulty of ['normal', 'hard']) {
    for (let run = 0; run < 10; run++) {
      const game = playGame(m, difficulty);
      total++;
      if (!game.over) throw new Error(`map ${m} ${difficulty} run ${run} never ended`);
      if (game.won) wins++;
      grades[game.grade] = (grades[game.grade] || 0) + 1;
      if (run === 0) {
        console.log(`${MAPS[m].name} [${difficulty}]: ${game.won ? 'WIN' : 'LOSS'} grade ${game.grade}, ` +
          `turn ${game.turn}, heroes ${alive(game, 'hero').length}/5, raiders ${alive(game, 'foe').length} left`);
      }
    }
  }
}
console.log(`autopilot: ${wins}/${total} wins across ${MAPS.length} maps x 2 difficulties x 10 runs`);
console.log('grades:', JSON.stringify(grades));
if (wins === 0) throw new Error('autopilot never wins — balance is broken');
console.log('selftest ok');
}
