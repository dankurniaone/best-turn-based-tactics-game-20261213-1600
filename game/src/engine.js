// THORNVALE engine: grid, terrain, units, exact forecasts, enemy AI.
// Pure logic, no DOM. The browser UI and the Node self-test both drive it.

export const COLS = 12;
export const ROWS = 9;

// Terrain: move cost to enter, defence bonus, and a plain-English note.
export const TERRAIN = {
  '.': { name: 'Plain', cost: 1, def: 0, note: 'Open ground.' },
  'F': { name: 'Forest', cost: 2, def: 2, note: '+2 defence, slow to cross.' },
  'H': { name: 'Hill', cost: 2, def: 1, note: '+1 defence. Archers shoot 1 farther from a hill.' },
  '~': { name: 'River', cost: 99, def: 0, note: 'Nobody crosses except at a bridge.' },
  '=': { name: 'Bridge', cost: 1, def: 0, note: 'The only way over the river.' },
  'T': { name: 'Fort', cost: 1, def: 3, note: '+3 defence, heals 3 HP each turn.' },
  'V': { name: 'Village', cost: 1, def: 1, note: '+1 defence, heals 2 HP each turn.' },
  '#': { name: 'Cliff', cost: 99, def: 0, note: 'Impassable rock.' },
};

// Unit classes. range is [min, max] in Manhattan tiles.
export const CLASSES = {
  knight: { name: 'Knight', hp: 28, atk: 10, def: 4, move: 4, range: [1, 1], weapon: 'Broadsword', skill: 'Shieldwall: adjacent allies take 2 less damage.' },
  archer: { name: 'Archer', hp: 16, atk: 9, def: 1, move: 4, range: [2, 3], weapon: 'Longbow', skill: 'High ground: +1 range standing on a hill.' },
  mage: { name: 'Mage', hp: 15, atk: 10, def: 0, move: 4, range: [1, 2], weapon: 'Ember tome', skill: 'Ember ignores terrain defence.' },
  cleric: { name: 'Cleric', hp: 18, atk: 4, def: 2, move: 4, range: [1, 2], weapon: 'Mend staff', skill: 'Mend: heal an ally for 9 instead of attacking.' },
  rider: { name: 'Rider', hp: 23, atk: 8, def: 2, move: 6, range: [1, 1], weapon: 'Lance', skill: 'Charge: +3 attack after moving 4 or more tiles.' },
  raider: { name: 'Raider', hp: 16, atk: 7, def: 2, move: 4, range: [1, 1], weapon: 'Axe', skill: 'Hits hard, folds fast.' },
  bowman: { name: 'Bowman', hp: 13, atk: 6, def: 1, move: 4, range: [2, 3], weapon: 'Short bow', skill: 'Picks at your back line.' },
  hexer: { name: 'Hexer', hp: 12, atk: 8, def: 0, move: 4, range: [1, 2], weapon: 'Hex doll', skill: 'Hex ignores terrain defence.' },
  brute: { name: 'Brute', hp: 28, atk: 10, def: 3, move: 3, range: [1, 1], weapon: 'Maul', skill: 'A wall that swings back.' },
  wolf: { name: 'Wolf', hp: 13, atk: 6, def: 1, move: 6, range: [1, 1], weapon: 'Fangs', skill: 'Runs down whoever strayed.' },
};

export const MAPS = [
  {
    name: 'Map 1 · The River Fort',
    objective: 'Rout the raiders, or seize the fort by turn 12.',
    turnLimit: 12,
    seize: { x: 10, y: 4 },
    grid: [
      '..F....~..F.',
      '.F..H..~.F..',
      '....F..~..H.',
      '..V....=....',
      '....F..=..T.',
      '..H....=....',
      '....F..~.V..',
      '.F....H~..F.',
      '..F....~....',
    ],
    heroes: [
      ['knight', 'Bram', 1, 4], ['archer', 'Wren', 0, 3], ['mage', 'Odile', 0, 5],
      ['cleric', 'Sister May', 1, 6], ['rider', 'Tomas', 1, 2],
    ],
    foes: [
      ['raider', 'Raider', 8, 3], ['raider', 'Raider', 8, 5], ['bowman', 'Bowman', 9, 2],
      ['wolf', 'Wolf', 9, 6], ['hexer', 'Hexer', 10, 6], ['brute', 'Brute', 10, 4],
    ],
  },
  {
    name: 'Map 2 · Pinewood Ambush',
    objective: 'Rout the ambush by turn 12. The forest is their cover and yours.',
    turnLimit: 12,
    seize: null,
    grid: [
      '.FF...F.FF..',
      'FF..F...F.F.',
      '..F..HH..FF.',
      '.F..H##H..F.',
      '...F.##..V..',
      '.FF...F...F.',
      '..F.V...FF..',
      'F..F..H..F..',
      '.FF...F..FF.',
    ],
    heroes: [
      ['knight', 'Bram', 1, 4], ['archer', 'Wren', 0, 3], ['mage', 'Odile', 0, 5],
      ['cleric', 'Sister May', 1, 6], ['rider', 'Tomas', 2, 2],
    ],
    foes: [
      ['wolf', 'Wolf', 6, 1], ['wolf', 'Wolf', 7, 7], ['raider', 'Raider', 8, 3],
      ['raider', 'Raider', 8, 5], ['bowman', 'Bowman', 10, 2], ['hexer', 'Hexer', 10, 6],
      ['brute', 'Brute', 9, 4],
    ],
  },
  {
    name: 'Map 3 · Thornvale Gate',
    objective: 'Seize the gate fort by turn 14, or rout the garrison.',
    turnLimit: 14,
    seize: { x: 11, y: 4 },
    grid: [
      '..F..#...F..',
      '.H...#..F.T.',
      '....F#......',
      '..V..=..F...',
      '.....=.....T',
      '..F..=..H...',
      '....F#..V...',
      '.F...#....F.',
      '..H..#..F...',
    ],
    heroes: [
      ['knight', 'Bram', 1, 4], ['archer', 'Wren', 0, 3], ['mage', 'Odile', 0, 5],
      ['cleric', 'Sister May', 1, 6], ['rider', 'Tomas', 1, 2],
    ],
    foes: [
      ['raider', 'Raider', 7, 3], ['raider', 'Raider', 7, 5], ['bowman', 'Bowman', 8, 1],
      ['bowman', 'Bowman', 9, 7], ['hexer', 'Hexer', 9, 4], ['wolf', 'Wolf', 6, 7],
      ['brute', 'Brute', 10, 4], ['raider', 'Raider', 11, 2],
    ],
  },
];

let nextId = 1;
export function makeUnit(cls, name, side, x, y) {
  const c = CLASSES[cls];
  return {
    id: nextId++, cls, name, side, x, y,
    hp: c.hp, maxHp: c.hp, atk: c.atk, def: c.def, move: c.move,
    range: c.range.slice(), acted: false, movedTiles: 0,
  };
}

export function newGame(mapIndex = 0, difficulty = 'normal') {
  const map = MAPS[mapIndex];
  const units = [];
  for (const [cls, name, x, y] of map.heroes) units.push(makeUnit(cls, name, 'hero', x, y));
  for (const [cls, name, x, y] of map.foes) {
    const u = makeUnit(cls, name, 'foe', x, y);
    if (difficulty === 'hard') { u.hp += 4; u.maxHp += 4; u.atk += 1; }
    units.push(u);
  }
  return {
    mapIndex, map, difficulty, units,
    turn: 1, phase: 'player', over: false, won: false, grade: null,
    log: [`${map.name}. ${map.objective}`],
  };
}

export const key = (x, y) => x + ',' + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const tileAt = (game, x, y) => game.map.grid[y][x];
export const unitAt = (game, x, y) => game.units.find(u => u.hp > 0 && u.x === x && u.y === y) || null;
export const alive = (game, side) => game.units.filter(u => u.hp > 0 && u.side === side);
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function rangeOf(game, unit) {
  const [lo, hi] = unit.range;
  const bonus = unit.cls === 'archer' && tileAt(game, unit.x, unit.y) === 'H' ? 1 : 0;
  return [lo, hi + bonus];
}

// Dijkstra over terrain costs. Allies can be passed through, foes block.
export function reachable(game, unit) {
  const cost = new Map([[key(unit.x, unit.y), 0]]);
  const prev = new Map();
  const queue = [[0, unit.x, unit.y]];
  while (queue.length) {
    queue.sort((a, b) => a[0] - b[0]);
    const [c, x, y] = queue.shift();
    if (c > cost.get(key(x, y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inBounds(nx, ny)) continue;
      const step = TERRAIN[tileAt(game, nx, ny)].cost;
      if (step >= 99) continue;
      const blocker = unitAt(game, nx, ny);
      if (blocker && blocker.side !== unit.side) continue;
      const nc = c + step;
      if (nc > unit.move) continue;
      if (nc < (cost.get(key(nx, ny)) ?? 99)) {
        cost.set(key(nx, ny), nc);
        prev.set(key(nx, ny), key(x, y));
        queue.push([nc, nx, ny]);
      }
    }
  }
  const tiles = new Map();
  for (const [k, c] of cost) {
    const [x, y] = k.split(',').map(Number);
    const occ = unitAt(game, x, y);
    if (occ && occ.id !== unit.id) continue; // can pass through, cannot stop on
    tiles.set(k, c);
  }
  return { tiles, prev };
}

export function pathTo(reach, unit, x, y) {
  const path = [];
  let k = key(x, y);
  while (k && k !== key(unit.x, unit.y)) {
    const [px, py] = k.split(',').map(Number);
    path.unshift({ x: px, y: py });
    k = reach.prev.get(k);
  }
  return path;
}

// Every tile the unit could strike after moving (for the red overlay).
export function threatTiles(game, unit) {
  const { tiles } = reachable(game, unit);
  const [lo, hi] = rangeOf(game, unit);
  const out = new Set();
  for (const k of tiles.keys()) {
    const [x, y] = k.split(',').map(Number);
    for (let dx = -hi; dx <= hi; dx++) {
      for (let dy = -hi; dy <= hi; dy++) {
        const d = Math.abs(dx) + Math.abs(dy);
        if (d < lo || d > hi) continue;
        if (inBounds(x + dx, y + dy)) out.add(key(x + dx, y + dy));
      }
    }
  }
  return out;
}

function shieldwallBonus(game, defender) {
  if (defender.side !== 'hero') return 0;
  const knightNear = game.units.some(u =>
    u.hp > 0 && u.cls === 'knight' && u.id !== defender.id && dist(u, defender) === 1);
  return knightNear ? 2 : 0;
}

// Exact forecast: no dice anywhere in Thornvale.
export function forecast(game, attacker, defender, fromX = attacker.x, fromY = attacker.y, movedTiles = attacker.movedTiles) {
  const ignoresTerrain = attacker.cls === 'mage' || attacker.cls === 'hexer';
  const terrainDef = ignoresTerrain ? 0 : TERRAIN[tileAt(game, defender.x, defender.y)].def;
  const charge = attacker.cls === 'rider' && movedTiles >= 4 ? 3 : 0;
  const wall = shieldwallBonus(game, defender);
  const dmg = Math.max(0, attacker.atk + charge - defender.def - terrainDef - wall);
  const d = Math.abs(fromX - defender.x) + Math.abs(fromY - defender.y);
  const [lo, hi] = rangeOf(game, defender);
  let counter = 0;
  if (defender.hp - dmg > 0 && d >= lo && d <= hi) {
    const atkTerrainDef = (defender.cls === 'mage' || defender.cls === 'hexer')
      ? 0 : TERRAIN[tileAt(game, fromX, fromY)].def;
    const atkWall = shieldwallBonus(game, attacker);
    counter = Math.max(0, defender.atk - attacker.def - atkTerrainDef - atkWall);
  }
  return { dmg, counter, charge, terrainDef, wall, kills: defender.hp - dmg <= 0 };
}

export function attack(game, attacker, defender) {
  const f = forecast(game, attacker, defender);
  defender.hp = Math.max(0, defender.hp - f.dmg);
  const events = [{ type: 'hit', attacker: attacker.id, defender: defender.id, dmg: f.dmg, killed: defender.hp === 0 }];
  game.log.unshift(`${attacker.name} hits ${defender.name} for ${f.dmg}${f.charge ? ' (charge!)' : ''}.` +
    (defender.hp === 0 ? ` ${defender.name} falls.` : ` ${defender.name} at ${defender.hp} HP.`));
  if (f.counter > 0 && defender.hp > 0) {
    attacker.hp = Math.max(0, attacker.hp - f.counter);
    events.push({ type: 'counter', attacker: defender.id, defender: attacker.id, dmg: f.counter, killed: attacker.hp === 0 });
    game.log.unshift(`${defender.name} counters for ${f.counter}.` +
      (attacker.hp === 0 ? ` ${attacker.name} falls.` : ''));
  }
  attacker.acted = true;
  checkEnd(game);
  return events;
}

export function heal(game, cleric, ally) {
  const amount = Math.min(9, ally.maxHp - ally.hp);
  ally.hp += amount;
  cleric.acted = true;
  game.log.unshift(`${cleric.name} mends ${ally.name} for ${amount} HP.`);
  return [{ type: 'heal', attacker: cleric.id, defender: ally.id, dmg: amount }];
}

export function moveUnit(game, unit, x, y) {
  const reach = reachable(game, unit);
  const cost = reach.tiles.get(key(x, y));
  if (cost === undefined) return null;
  const path = pathTo(reach, unit, x, y);
  unit.x = x; unit.y = y; unit.movedTiles = path.length;
  checkEnd(game);
  return path;
}

export function checkEnd(game) {
  if (game.over) return;
  const heroes = alive(game, 'hero').length;
  const foes = alive(game, 'foe').length;
  const seized = game.map.seize && game.units.some(u =>
    u.hp > 0 && u.side === 'hero' && u.x === game.map.seize.x && u.y === game.map.seize.y);
  if (foes === 0 || seized) endGame(game, true, seized ? 'The fort is seized.' : 'The field is yours.');
  else if (heroes === 0) endGame(game, false, 'Your company has fallen.');
  else if (game.turn > game.map.turnLimit) endGame(game, false, 'The light failed. The raiders keep the vale.');
}

function endGame(game, won, why) {
  game.over = true;
  game.won = won;
  const survivors = alive(game, 'hero').length;
  const score = won ? survivors * 2 + Math.max(0, game.map.turnLimit - game.turn) : survivors;
  game.grade = !won ? 'D' : score >= 14 ? 'S' : score >= 11 ? 'A' : score >= 8 ? 'B' : 'C';
  game.log.unshift(`${why} Grade ${game.grade} — ${survivors} of 5 heroes standing, turn ${game.turn}.`);
}

// Enemy phase: each foe picks the move+target with the best trade.
// Score = damage dealt + kill bonus + terrain defence - counter risk.
export function enemyPhase(game) {
  const events = [];
  for (const foe of alive(game, 'foe')) {
    if (game.over) break;
    const reach = reachable(game, foe);
    const [lo, hi] = rangeOf(game, foe);
    let best = null;
    for (const [k] of reach.tiles) {
      const [x, y] = k.split(',').map(Number);
      const moved = pathTo(reach, foe, x, y).length;
      for (const hero of alive(game, 'hero')) {
        const d = Math.abs(x - hero.x) + Math.abs(y - hero.y);
        if (d < lo || d > hi) continue;
        const f = forecast(game, foe, hero, x, y, moved);
        let score = f.dmg * 2 + (f.kills ? 30 : 0) + TERRAIN[tileAt(game, x, y)].def * 2 - f.counter * 1.5;
        if (hero.cls === 'cleric' || hero.cls === 'mage') score += 3;
        if (!best || score > best.score) best = { score, x, y, hero };
      }
    }
    if (best) {
      moveUnit(game, foe, best.x, best.y);
      events.push(...attack(game, foe, best.hero));
    } else {
      // No shot: advance toward the nearest hero, preferring cover.
      let bestTile = null;
      for (const [k] of reach.tiles) {
        const [x, y] = k.split(',').map(Number);
        const nearest = Math.min(...alive(game, 'hero').map(h => Math.abs(x - h.x) + Math.abs(y - h.y)));
        const score = -nearest * 2 + TERRAIN[tileAt(game, x, y)].def * 2;
        if (!bestTile || score > bestTile.score) bestTile = { score, x, y };
      }
      if (bestTile) moveUnit(game, foe, bestTile.x, bestTile.y);
      foe.acted = true;
    }
  }
  return events;
}

export function startPlayerTurn(game) {
  game.turn += 1;
  game.phase = 'player';
  for (const u of game.units) {
    u.acted = false;
    u.movedTiles = 0;
    if (u.hp <= 0) continue;
    const t = tileAt(game, u.x, u.y);
    const regen = t === 'T' ? 3 : t === 'V' ? 2 : 0;
    if (regen && u.hp < u.maxHp) {
      u.hp = Math.min(u.maxHp, u.hp + regen);
      game.log.unshift(`${u.name} rests at the ${TERRAIN[t].name.toLowerCase()} and recovers ${regen} HP.`);
    }
  }
  checkEnd(game);
}

export function endPlayerPhase(game) {
  game.phase = 'enemy';
  const events = enemyPhase(game);
  if (!game.over) startPlayerTurn(game);
  return events;
}
