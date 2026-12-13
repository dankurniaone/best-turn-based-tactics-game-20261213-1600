// Bellwarden self-test: a greedy autopilot plays whole battles on many seeds.
// Run: node game/src/selftest.js
import {
  createBattle, executeRound, forecastAttack, healTargetsFrom, integrity,
  moveUnit, reachableTiles, resolveAbility, resolveAttack, resolveHeal,
  targetsFrom, telegraphAt, wardens,
} from './engine.js';

function redDanger(state, x, y) {
  return telegraphAt(state, x, y).reduce((s, t) => s + t.dmg, 0);
}

function playWarden(state, w) {
  if (!w.alive || w.acted) return;
  // Mend first if someone is about to fall.
  const hurt = healTargetsFrom(state, w).sort((a, b) => a.hp - b.hp)[0];
  if (hurt && hurt.hp <= 3) { resolveHeal(state, w, hurt); return; }
  // Try every reachable tile against every target; score damage, shoves,
  // kills, and not ending the turn in the red.
  let best = null;
  const reach = reachableTiles(state, w);
  for (const node of reach.values()) {
    const danger = redDanger(state, node.x, node.y);
    for (const foe of targetsFrom(state, w, node.x, node.y)) {
      const saved = { x: w.x, y: w.y };
      w.x = node.x; w.y = node.y;
      const f = forecastAttack(state, w, foe);
      w.x = saved.x; w.y = saved.y;
      const score = f.total * 3 + (f.kills ? 12 : 0) + (f.inRed ? 4 : 0) - danger * 4 - node.cost * 0.2;
      if (!best || score > best.score) best = { score, node, foe };
    }
    const idle = -danger * 5 - node.cost * 0.2;
    if (!best || idle > best.score) best = { score: idle, node, foe: null };
  }
  if (best) {
    if (best.node.x !== w.x || best.node.y !== w.y) moveUnit(state, w, best.node.x, best.node.y);
    if (best.foe && best.foe.alive) resolveAttack(state, w, best.foe);
    else if (w.cooldown === 0 && (w.kind === 'bulwark' || w.kind === 'tidecaller')) resolveAbility(state, w, w.x, w.y);
  }
  w.acted = true;
}

export function playBattle(mapIndex, seed, difficulty = 'normal') {
  const state = createBattle(mapIndex, seed, difficulty);
  let guard = 0;
  while (!state.over && guard++ < 40) {
    for (const w of wardens(state)) playWarden(state, w);
    if (!state.over) executeRound(state);
  }
  return state;
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop());
let wins = 0, games = 0, rounds = 0, integrityLeft = 0;
if (isMain) {
for (let map = 0; map < 3; map++) {
  for (let seed = 1; seed <= 20; seed++) {
    const end = playBattle(map, seed * 7919);
    games++;
    if (end.winner === 'player') wins++;
    rounds += end.round;
    integrityLeft += integrity(end);
    if (!end.over) throw new Error(`battle did not end: map ${map} seed ${seed}`);
  }
}
console.log(`autopilot: ${wins}/${games} wins, avg ${(rounds / games).toFixed(1)} rounds, avg integrity left ${(integrityLeft / games).toFixed(1)}`);
if (wins === 0) throw new Error('autopilot never wins: too hard or broken');
if (wins === games) throw new Error('autopilot always wins: too easy');
}
