// Emberfall Tactics rules engine: seeded combat, movement, status, enemy AI.
// Pure logic with no DOM, so main.ts can autopilot whole battles as a self-test.
import { CLASSES, GRID_H, GRID_W, MAPS, TERRAIN } from './classes.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const key = (x, y) => x + ',' + y;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);
export const inGrid = (x, y) => x >= 0 && y >= 0 && x < GRID_W && y < GRID_H;
export const terrainAt = (state, x, y) => TERRAIN[state.rows[y][x]];
export const unitAt = (state, x, y) => state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
export const activeUnit = (state) => state.units.find((u) => u.id === state.order[state.turnIndex]) || null;

function buildUnit(id, side, spec, difficulty) {
  const [cls, name, x, y] = spec;
  const c = CLASSES[cls];
  const hard = difficulty === 'hard' && side === 'enemy';
  const maxHp = c.hp + (hard ? 6 : 0);
  return {
    id, side, cls, name, x, y, maxHp, hp: maxHp,
    atk: c.atk + (hard ? 2 : 0), def: c.def, move: c.move, speed: c.speed,
    range: c.range, cooldownLeft: 0, poison: 0, stun: 0, shield: 0,
    moved: false, acted: false, alive: true,
  };
}

export function createBattle(mapIndex, seed, difficulty = 'normal') {
  const map = MAPS[mapIndex];
  const units = [];
  let id = 1;
  for (const spec of map.player) units.push(buildUnit(id++, 'player', spec, difficulty));
  for (const spec of map.enemy) units.push(buildUnit(id++, 'enemy', spec, difficulty));
  const state = {
    mapIndex, map, rows: map.rows, units, seed, difficulty,
    rng: makeRng(seed), round: 1, turnIndex: 0, order: [],
    over: false, winner: null, waveSpawned: false, nextId: id,
    stats: { dealtPlayer: 0, dealtEnemy: 0, killsPlayer: 0, killsEnemy: 0, misses: 0, heals: 0 },
    log: [],
  };
  rollInitiative(state);
  return state;
}

export function rollInitiative(state) {
  state.order = state.units
    .filter((u) => u.alive)
    .sort((a, b) => b.speed - a.speed || a.id - b.id)
    .map((u) => u.id);
  state.turnIndex = 0;
  for (const u of state.units) { u.moved = false; u.acted = false; }
}

// Dijkstra over terrain costs. Enemies block the path, allies can be passed
// through but nobody may stop on an occupied tile.
export function reachableTiles(state, unit) {
  const dist = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, path: [] }]]);
  const queue = [{ x: unit.x, y: unit.y, cost: 0, path: [] }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > dist.get(key(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inGrid(nx, ny)) continue;
      const step = terrainAt(state, nx, ny).cost;
      if (step > 50) continue;
      const blocker = unitAt(state, nx, ny);
      if (blocker && blocker.side !== unit.side) continue;
      const cost = cur.cost + step;
      if (cost > unit.move) continue;
      const old = dist.get(key(nx, ny));
      if (!old || cost < old.cost) {
        const node = { x: nx, y: ny, cost, path: [...cur.path, { x: nx, y: ny }] };
        dist.set(key(nx, ny), node);
        queue.push(node);
      }
    }
  }
  for (const [k, node] of dist) {
    const occ = unitAt(state, node.x, node.y);
    if (occ && occ.id !== unit.id) dist.delete(k);
  }
  return dist;
}

export function maxRangeFrom(state, unit, x, y) {
  const ranged = unit.range[1] > 1;
  const hillBonus = ranged && state.rows[y][x] === 'h' ? 1 : 0;
  return unit.range[1] + hillBonus;
}

export function inRangeBand(state, unit, fromX, fromY, tx, ty) {
  const d = manhattan(fromX, fromY, tx, ty);
  return d >= unit.range[0] && d <= maxRangeFrom(state, unit, fromX, fromY);
}

export function targetsFrom(state, unit, x, y) {
  return state.units.filter(
    (u) => u.alive && u.side !== unit.side && inRangeBand(state, unit, x, y, u.x, u.y),
  );
}

// Every tile this unit could threaten after moving, for the red overlay.
export function threatTiles(state, unit) {
  const out = new Set();
  for (const tile of reachableTiles(state, unit).values()) {
    const max = maxRangeFrom(state, unit, tile.x, tile.y);
    for (let x = 0; x < GRID_W; x++) {
      for (let y = 0; y < GRID_H; y++) {
        const d = manhattan(tile.x, tile.y, x, y);
        if (d >= unit.range[0] && d <= max) out.add(key(x, y));
      }
    }
  }
  return out;
}

export function forecast(state, attacker, defender, opts = {}) {
  const ground = terrainAt(state, defender.x, defender.y);
  const onHill = state.rows[attacker.y][attacker.x] === 'h' && attacker.range[1] > 1;
  let hit = 90 - ground.cover + (onHill ? 15 : 0);
  if (opts.piercing) hit = 100;
  hit = Math.max(35, Math.min(100, hit));
  const defence = opts.piercing ? 0 : defender.def + ground.def;
  const base = Math.max(1, attacker.atk - defence + 2);
  const canCounter = !opts.noCounter && defender.alive &&
    inRangeBand(state, defender, defender.x, defender.y, attacker.x, attacker.y);
  let counter = null;
  if (canCounter) {
    const aGround = terrainAt(state, attacker.x, attacker.y);
    const cBase = Math.max(1, Math.round((defender.atk - attacker.def - aGround.def) / 2));
    counter = {
      hit: Math.max(35, Math.min(98, 90 - aGround.cover)),
      dmgMin: Math.max(1, cBase - 1), dmgMax: cBase + 1,
    };
  }
  return {
    hit, dmgMin: Math.max(1, base - 2), dmgMax: base + 2, crit: 10,
    coverNote: ground.cover > 0 ? `${ground.name} cover -${ground.cover}%` : 'no cover',
    hillNote: onHill ? 'hill +15% hit, +1 range' : '',
    counter,
    lethal: base + 2 >= defender.hp + defender.shield,
  };
}

function dealDamage(state, source, target, amount, events, label) {
  let left = amount;
  if (target.shield > 0) {
    const absorbed = Math.min(target.shield, left);
    target.shield -= absorbed;
    left -= absorbed;
    if (absorbed > 0) events.push({ type: 'shield', unit: target, text: `shield -${absorbed}` });
  }
  target.hp -= left;
  if (source) {
    if (source.side === 'player') state.stats.dealtPlayer += left;
    else state.stats.dealtEnemy += left;
  }
  events.push({ type: label || 'hit', unit: target, amount: left, text: `-${left}` });
  if (target.hp <= 0 && target.alive) {
    target.hp = 0;
    target.alive = false;
    if (source && source.side === 'player') state.stats.killsPlayer++;
    if (source && source.side === 'enemy') state.stats.killsEnemy++;
    events.push({ type: 'death', unit: target, text: `${target.name} falls` });
    state.log.push(`${target.name} the ${CLASSES[target.cls].title} falls.`);
  }
  checkEnd(state);
  return left;
}

export function resolveAttack(state, attacker, defender, opts = {}) {
  const events = [];
  const fc = forecast(state, attacker, defender, opts);
  const roll = state.rng() * 100;
  if (roll >= fc.hit) {
    state.stats.misses++;
    const why = fc.coverNote !== 'no cover' ? `MISS · ${fc.coverNote}` : 'MISS';
    events.push({ type: 'miss', unit: defender, text: why });
    state.log.push(`${attacker.name} misses ${defender.name} (${fc.hit}% to hit, ${fc.coverNote}).`);
  } else {
    const crit = state.rng() * 100 < fc.crit;
    let dmg = fc.dmgMin + Math.floor(state.rng() * (fc.dmgMax - fc.dmgMin + 1));
    if (crit) dmg = Math.round(dmg * 1.5);
    dealDamage(state, attacker, defender, dmg, events, crit ? 'crit' : 'hit');
    if (crit) events.push({ type: 'critText', unit: defender, text: 'CRIT' });
    state.log.push(`${attacker.name} hits ${defender.name} for ${dmg}${crit ? ' (critical)' : ''}.`);
    if (opts.poison && defender.alive) {
      defender.poison = 2;
      events.push({ type: 'poison', unit: defender, text: 'POISONED' });
      state.log.push(`${defender.name} is poisoned.`);
    }
  }
  // Counterattack: half strength, only if the defender lived and can reach.
  if (defender.alive && attacker.alive && fc.counter) {
    const cRoll = state.rng() * 100;
    if (cRoll < fc.counter.hit) {
      const dmg = fc.counter.dmgMin +
        Math.floor(state.rng() * (fc.counter.dmgMax - fc.counter.dmgMin + 1));
      dealDamage(state, defender, attacker, dmg, events, 'counter');
      events.push({ type: 'counterText', unit: attacker, text: 'COUNTER' });
      state.log.push(`${defender.name} counters ${attacker.name} for ${dmg}.`);
    } else {
      events.push({ type: 'miss', unit: attacker, text: 'COUNTER MISSES' });
      state.log.push(`${defender.name} counters and misses.`);
    }
  }
  attacker.acted = true;
  return events;
}

export function healUnit(state, healer, target, amount) {
  const events = [];
  const healed = Math.min(amount, target.maxHp - target.hp);
  target.hp += healed;
  target.poison = 0;
  target.stun = 0;
  state.stats.heals += healed;
  events.push({ type: 'heal', unit: target, amount: healed, text: `+${healed} HP` });
  state.log.push(`${healer.name} mends ${target.name} for ${healed} and cleanses them.`);
  return events;
}

// Abilities. target is a unit for Mend, Piercing Shot and Venom Dagger;
// a tile {x, y} for Ember Nova; ignored for Shield Wall and War Stomp.
export function applyAbility(state, unit, target) {
  const events = [];
  const ability = CLASSES[unit.cls].ability;
  unit.cooldownLeft = CLASSES[unit.cls].cooldown;
  unit.acted = true;
  if (ability === 'Mend') {
    events.push(...healUnit(state, unit, target, 13));
  } else if (ability === 'Piercing Shot') {
    events.push(...resolveAttack(state, unit, target, { piercing: true }));
  } else if (ability === 'Venom Dagger') {
    events.push(...resolveAttack(state, unit, target, { poison: true }));
  } else if (ability === 'Shield Wall') {
    for (const ally of state.units) {
      if (!ally.alive || ally.side !== unit.side) continue;
      if (manhattan(unit.x, unit.y, ally.x, ally.y) <= 1) {
        ally.shield = Math.max(ally.shield, 12);
        events.push({ type: 'shield', unit: ally, text: 'SHIELD 12' });
      }
    }
    state.log.push(`${unit.name} raises a Shield Wall.`);
  } else if (ability === 'Ember Nova') {
    const victims = state.units.filter(
      (u) => u.alive && u.side !== unit.side && manhattan(target.x, target.y, u.x, u.y) <= 1,
    );
    events.push({ type: 'nova', x: target.x, y: target.y, text: 'EMBER NOVA' });
    for (const victim of victims) {
      const dmg = Math.max(2, unit.atk - 4 - terrainAt(state, victim.x, victim.y).def);
      dealDamage(state, unit, victim, dmg, events, 'hit');
    }
    state.log.push(`${unit.name} calls an Ember Nova on ${victims.length} foe(s).`);
  } else if (ability === 'War Stomp') {
    for (const foe of state.units) {
      if (!foe.alive || foe.side === unit.side) continue;
      if (manhattan(unit.x, unit.y, foe.x, foe.y) <= 1) {
        foe.stun = 1;
        dealDamage(state, unit, foe, 6, events, 'hit');
        events.push({ type: 'stun', unit: foe, text: 'STUNNED' });
      }
    }
    state.log.push(`${unit.name} stomps the ground. Adjacent foes are stunned.`);
  }
  checkEnd(state);
  return events;
}

export function checkEnd(state) {
  if (state.over) return;
  const players = state.units.some((u) => u.alive && u.side === 'player');
  const enemies = state.units.some((u) => u.alive && u.side === 'enemy');
  const wavePending = state.map.wave && !state.waveSpawned;
  if (!players) { state.over = true; state.winner = 'enemy'; }
  else if (!enemies && !wavePending) { state.over = true; state.winner = 'player'; }
}

// Start-of-activation ticks. Returns events; skip=true means the unit loses
// this activation (stun, or poison finished them).
export function startActivation(state, unit) {
  const events = [];
  unit.moved = false;
  unit.acted = false;
  if (state.rows[unit.y][unit.x] === '+' && unit.hp < unit.maxHp) {
    const healed = Math.min(6, unit.maxHp - unit.hp);
    unit.hp += healed;
    events.push({ type: 'heal', unit, amount: healed, text: `FORT +${healed}` });
    state.log.push(`${unit.name} rests at the fort (+${healed} HP).`);
  }
  if (unit.poison > 0) {
    unit.poison--;
    dealDamage(state, null, unit, 4, events, 'poisonTick');
    events.push({ type: 'poison', unit, text: 'POISON -4' });
    state.log.push(`Poison bites ${unit.name} for 4.`);
    if (!unit.alive) return { events, skip: true };
  }
  if (unit.stun > 0) {
    unit.stun--;
    events.push({ type: 'stun', unit, text: 'STUNNED · TURN LOST' });
    state.log.push(`${unit.name} is stunned and loses the turn.`);
    return { events, skip: true };
  }
  return { events, skip: false };
}

export function advanceTurn(state) {
  checkEnd(state);
  if (state.over) return;
  do {
    state.turnIndex++;
    if (state.turnIndex >= state.order.length) {
      state.round++;
      for (const u of state.units) if (u.cooldownLeft > 0) u.cooldownLeft--;
      if (state.map.wave && !state.waveSpawned && state.round >= state.map.wave.round) {
        state.waveSpawned = true;
        for (const spec of state.map.wave.units) {
          state.units.push(buildUnit(state.nextId++, 'enemy', spec, state.difficulty));
        }
        state.log.push('Reinforcements arrive at the bastion gates.');
      }
      // Emberfall closes in: past round 20 the burning sky ends stalemates.
      if (state.round > 20) {
        for (const u of state.units) if (u.alive) { u.hp -= 3; if (u.hp <= 0) { u.hp = 0; u.alive = false; } }
        state.log.push('Embers rain down. Everyone burns for 3.');
        checkEnd(state);
        if (state.over) return;
      }
      rollInitiative(state);
    }
  } while (!activeUnit(state) || !activeUnit(state).alive);
}

// --- Enemy (and autopilot) brain -------------------------------------------
// Scores every reachable tile against every legal action: expected damage,
// kill value, target priority, counter risk, terrain, and survival.
export function planAiTurn(state, unit) {
  const tiles = [...reachableTiles(state, unit).values()];
  const foes = state.units.filter((u) => u.alive && u.side !== unit.side);
  const allies = state.units.filter((u) => u.alive && u.side === unit.side);
  const ability = CLASSES[unit.cls].ability;
  const ready = unit.cooldownLeft <= 0;
  const wounded = allies.filter((a) => a.hp < a.maxHp * 0.72 || a.poison > 0 || a.stun > 0);
  let best = null;

  const consider = (score, tile, action) => {
    if (!best || score > best.score) best = { score, tile, action };
  };
  const groundScore = (tile) => {
    const g = terrainAt(state, tile.x, tile.y);
    let s = g.cover * 0.12 + g.def * 1.6;
    if (state.rows[tile.y][tile.x] === '+') s += unit.hp < unit.maxHp * 0.6 ? 9 : 3;
    if (state.rows[tile.y][tile.x] === 'h' && unit.range[1] > 1) s += 5;
    return s;
  };
  const targetValue = (foe) => {
    let v = 0;
    if (CLASSES[foe.cls].ability === 'Mend') v += 16;
    if (foe.cls === 'pyromancer' || foe.cls === 'hexer') v += 9;
    if (foe.cls === 'warlord') v += 10;
    v += (1 - foe.hp / foe.maxHp) * 14;
    return v;
  };

  for (const tile of tiles) {
    const base = groundScore(tile) - tile.cost * 0.15;
    // Healer first: mend the most wounded ally in range of this tile.
    if (ability === 'Mend' && wounded.length) {
      for (const ally of wounded) {
        const d = manhattan(tile.x, tile.y, ally.x, ally.y);
        if (d <= 2) {
          const missing = ally.maxHp - ally.hp;
          consider(base + 26 + missing * 1.1, tile, { kind: 'ability', targetId: ally.id });
        }
      }
    }
    if (ability === 'Shield Wall' && ready) {
      const near = allies.filter((a) => manhattan(tile.x, tile.y, a.x, a.y) <= 1).length;
      const danger = foes.some((f) => manhattan(tile.x, tile.y, f.x, f.y) <= f.move + f.range[1]);
      if (danger && near >= 2) consider(base + 20 + near * 4, tile, { kind: 'ability' });
    }
    if (ability === 'War Stomp' && ready) {
      const adjacent = foes.filter((f) => manhattan(tile.x, tile.y, f.x, f.y) <= 1);
      if (adjacent.length >= 2) {
        consider(base + 18 + adjacent.length * 16, tile, { kind: 'ability' });
      }
    }
    if (ability === 'Ember Nova' && ready) {
      for (const foe of foes) {
        if (!inRangeBand(state, unit, tile.x, tile.y, foe.x, foe.y)) continue;
        const blast = foes.filter((f) => manhattan(foe.x, foe.y, f.x, f.y) <= 1);
        let score = base + blast.length * 17;
        for (const victim of blast) if (victim.hp <= unit.atk - 4) score += 34;
        if (blast.length >= 2 || score > 52) {
          consider(score, tile, { kind: 'ability', x: foe.x, y: foe.y });
        }
      }
    }
    // Plain attacks, plus the targeted abilities that replace them.
    const ghost = { ...unit, x: tile.x, y: tile.y };
    for (const foe of foes) {
      if (!inRangeBand(state, unit, tile.x, tile.y, foe.x, foe.y)) continue;
      const fc = forecast(state, ghost, foe);
      const expected = (fc.hit / 100) * ((fc.dmgMin + fc.dmgMax) / 2);
      let score = base + expected * 2.2 + targetValue(foe);
      if (fc.dmgMax >= foe.hp + foe.shield) score += 42;
      if (fc.counter) score -= (fc.counter.hit / 100) * fc.counter.dmgMax * 1.1;
      if (unit.hp < unit.maxHp * 0.3 && fc.counter) score -= 14;
      consider(score, tile, { kind: 'attack', targetId: foe.id });
      if (ready && ability === 'Piercing Shot') {
        const pierce = base + Math.max(1, unit.atk) * 2.2 + targetValue(foe) + 6;
        consider(pierce, tile, { kind: 'ability', targetId: foe.id });
      }
      if (ready && ability === 'Venom Dagger' && foe.poison === 0) {
        consider(score + 11, tile, { kind: 'ability', targetId: foe.id });
      }
    }
  }
  if (best && best.score > 8) return best;

  // No good action: close the distance, keep a ranged unit at its band,
  // and pull a badly hurt unit back toward cover or its healer.
  const hurt = unit.hp < unit.maxHp * 0.3;
  const healer = allies.find((a) => CLASSES[a.cls].ability === 'Mend' && a.id !== unit.id);
  let moveBest = null;
  for (const tile of tiles) {
    let score = groundScore(tile);
    if (hurt && healer) {
      score -= manhattan(tile.x, tile.y, healer.x, healer.y) * 3;
    } else if (foes.length) {
      const nearest = Math.min(...foes.map((f) => manhattan(tile.x, tile.y, f.x, f.y)));
      if (unit.range[1] > 1) score -= Math.abs(nearest - unit.range[1]) * 4;
      else score -= nearest * 4;
      const threat = foes.filter(
        (f) => manhattan(tile.x, tile.y, f.x, f.y) <= f.move + f.range[1],
      ).length;
      score -= threat * (hurt ? 7 : 2);
    }
    if (ability === 'Mend' && wounded.length) {
      score -= Math.min(...wounded.map((a) => manhattan(tile.x, tile.y, a.x, a.y))) * 3;
    }
    if (!moveBest || score > moveBest.score) moveBest = { score, tile, action: { kind: 'wait' } };
  }
  return moveBest || { score: 0, tile: { x: unit.x, y: unit.y, path: [] }, action: { kind: 'wait' } };
}

// Run one planned activation. Used by the autopilot; the browser animates
// the same plan step by step instead.
export function executePlan(state, unit, plan) {
  unit.x = plan.tile.x;
  unit.y = plan.tile.y;
  unit.moved = true;
  const action = plan.action;
  if (action.kind === 'attack') {
    const target = state.units.find((u) => u.id === action.targetId);
    if (target && target.alive) resolveAttack(state, unit, target);
  } else if (action.kind === 'ability') {
    const target = action.targetId
      ? state.units.find((u) => u.id === action.targetId)
      : { x: action.x, y: action.y };
    if (target) applyAbility(state, unit, target);
  }
  unit.acted = true;
}

// Autopilot: both sides use planAiTurn. Proves the AI never stalls and
// every map ends, for main.ts and for balance checks.
export function simulateBattle(mapIndex, seed, difficulty = 'normal') {
  const state = createBattle(mapIndex, seed, difficulty);
  let guard = 0;
  while (!state.over && guard < 4000) {
    guard++;
    const unit = activeUnit(state);
    if (!unit || !unit.alive) { advanceTurn(state); continue; }
    const start = startActivation(state, unit);
    if (!start.skip && unit.alive && !state.over) {
      executePlan(state, unit, planAiTurn(state, unit));
    }
    checkEnd(state);
    if (!state.over) advanceTurn(state);
  }
  return {
    map: state.map.name, seed, winner: state.winner, rounds: state.round,
    activations: guard, finished: state.over,
    survivorsPlayer: state.units.filter((u) => u.alive && u.side === 'player').length,
    survivorsEnemy: state.units.filter((u) => u.alive && u.side === 'enemy').length,
    stats: state.stats,
  };
}
