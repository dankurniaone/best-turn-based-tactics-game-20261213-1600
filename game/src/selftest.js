// Greedy autopilot: cut crowded rear cars, flee the falling car, focus fire,
// heal the hurt, repair the engine. Proves every seeded battle finishes.
import {
  createGame, alive, legalMoves, attackTargets, forecast, doMove, doAttack,
  doAbility, canAbility, abilityTargets, endRound, detachRound, rearSegment, dist,
} from './engine.js';

export function playBattle(mapIndex, seed, difficulty = 'normal') {
  const s = createGame(mapIndex, seed, difficulty);
  let guard = 0;
  while (!s.over && guard++ < 40) {
    for (const u of alive(s, 'crew')) {
      if (s.over) break;
      // Cut when the rear car holds raiders and no crew.
      if (u.kind === 'brakeman' && canAbility(s, u)) {
        const [a, b] = rearSegment(s);
        const foesRear = alive(s, 'foe').filter(f => f.x >= a && f.x <= b).length;
        const crewRear = alive(s, 'crew').filter(c => c.x >= a && c.x <= b).length;
        if (foesRear >= 2 && crewRear === 0) { doAbility(s, u); continue; }
      }
      if (u.kind === 'conductor' && canAbility(s, u)) {
        const hurt = abilityTargets(s, u).sort((p, q) => p.hp - q.hp)[0];
        if (hurt && hurt.hp <= hurt.maxHp - 4) { doAbility(s, u, hurt); }
      }
      if (u.kind === 'sharpshooter' && canAbility(s, u) && abilityTargets(s, u).length >= 2) doAbility(s, u);
      if (u.kind === 'stoker' && canAbility(s, u) && s.engineHp <= s.engineMax - 5) doAbility(s, u);
      // Move: out of the falling car, else into range of the weakest foe.
      const foes = alive(s, 'foe');
      if (foes.length) {
        const danger = detachRound(s) && u.x <= rearSegment(s)[1];
        const moves = legalMoves(s, u);
        const score = p => {
          const nearest = Math.min(...foes.map(f => dist(p, f)));
          const inRange = foes.some(f => dist(p, f) <= u.range) ? -6 : 0;
          const falling = detachRound(s) && p.x <= rearSegment(s)[1] ? 50 : 0;
          return falling + inRange + nearest - p.x * 0.05;
        };
        const best = moves.slice().sort((p, q) => score(p) - score(q))[0];
        if (best && (danger || score(best) < score(u))) doMove(s, u, best.x, best.y);
      }
      const targets = attackTargets(s, u)
        .sort((p, q) => (forecast(s, u, q).kills - forecast(s, u, p).kills) || p.hp - q.hp);
      if (targets.length) doAttack(s, u, targets[0]);
    }
    endRound(s);
  }
  return { over: s.over, winner: s.winner, round: s.round, engineHp: s.engineHp, kills: s.kills };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let wins = 0, rounds = 0, n = 0;
  for (let map = 0; map < 3; map++) {
    for (let i = 0; i < 20; i++) {
      const r = playBattle(map, 1000 + map * 977 + i * 131, 'normal');
      if (!r.over) { console.error(`map ${map + 1} battle did not finish`); process.exit(1); }
      n++; rounds += r.round; if (r.winner === 'player') wins++;
    }
  }
  console.log(`night freight self-test: ${n} battles finished, crew won ${wins}, average ${(rounds / n).toFixed(1)} rounds`);
}
