// Bellwarden rules: telegraphed enemy attacks, push and pull, buildings,
// a rising tide. Pure logic, no DOM, so selftest.js can play whole games.
import { GRID_H, GRID_W, KINDS, MAPS, TERRAIN, WARDENS } from './data.js';

export const key = (x, y) => `${x},${y}`;
export const inGrid = (x, y) => x >= 0 && y >= 0 && x < GRID_W && y < GRID_H;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function nextRand(state) {
  state.rng = (state.rng + 0x6d2b79f5) >>> 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

let nextId = 1;
function makeUnit(kind, name, x, y, difficulty) {
  const k = KINDS[kind];
  const hard = difficulty === 'hard' && k.side === 'enemy';
  const hp = k.hp + (hard ? 4 : 0);
  return {
    id: nextId++, kind, name, side: k.side, x, y, w: k.w || 1, h: k.h || 1,
    hp, max: hp, move: k.move, min: k.min, maxRange: k.max, dmg: k.dmg + (hard ? 1 : 0),
    push: k.push, splash: Boolean(k.splash), healer: Boolean(k.healer), boss: Boolean(k.boss),
    alive: true, moved: false, acted: false, shield: 0, cooldown: 0,
  };
}

export function createBattle(mapIndex, seed = 7, difficulty = 'normal') {
  nextId = 1;
  const map = MAPS[mapIndex];
  const state = {
    mapIndex, map, difficulty, rng: seed >>> 0, round: 1, phase: 'player',
    over: false, winner: null, units: [], buildings: new Map(), terrain: [],
    telegraphs: [], log: [], tide: 0,
    stats: { dealt: 0, taken: 0, pushes: 0, drowned: 0, buildingsLost: 0, healed: 0 },
  };
  for (let y = 0; y < GRID_H; y++) {
    state.terrain.push([]);
    for (let x = 0; x < GRID_W; x++) {
      const ch = map.rows[y][x];
      state.terrain[y].push(ch === '#' ? '.' : ch);
      if (ch === '#') {
        state.buildings.set(key(x, y), {
          x, y, hp: map.buildingHp, max: map.buildingHp,
          name: ['Customs House', 'Net Loft', 'Bell Tower', 'Cannery', 'Sailmaker', 'Harbor Office'][(x + y * 3) % 6],
        });
      }
    }
  }
  WARDENS.forEach((w, i) => state.units.push(makeUnit(w.kind, w.name, map.wardens[i][0], map.wardens[i][1], difficulty)));
  for (const [kind, name, x, y] of map.foes) {
    const u = makeUnit(kind, name, x, y, difficulty);
    if (u.boss && map.bossHp) { u.hp = map.bossHp; u.max = map.bossHp; }
    state.units.push(u);
  }
  state.log.push(`${map.name}. Red tiles are where the harbor will be hit.`);
  state.log.push('Move a warden, shove a foe, or step out of the red. Then end the round.');
  planTelegraphs(state);
  return state;
}

export const terrainAt = (state, x, y) => TERRAIN[state.terrain[y][x]];
export const buildingAt = (state, x, y) => state.buildings.get(key(x, y)) || null;
export function tilesOf(u) {
  const out = [];
  for (let dy = 0; dy < u.h; dy++) for (let dx = 0; dx < u.w; dx++) out.push({ x: u.x + dx, y: u.y + dy });
  return out;
}
export function unitAt(state, x, y, exceptId = -1) {
  return state.units.find((u) => u.alive && u.id !== exceptId &&
    x >= u.x && x < u.x + u.w && y >= u.y && y < u.y + u.h) || null;
}
export const integrity = (state) => [...state.buildings.values()].reduce((s, b) => s + Math.max(0, b.hp), 0);
export const integrityMax = (state) => [...state.buildings.values()].reduce((s, b) => s + b.max, 0);
export const wardens = (state) => state.units.filter((u) => u.side === 'player');
export const foes = (state) => state.units.filter((u) => u.side === 'enemy' && u.alive);
export const boss = (state) => state.units.find((u) => u.boss);

function passable(state, unit, x, y) {
  if (!inGrid(x, y) || buildingAt(state, x, y)) return false;
  if (terrainAt(state, x, y).water && unit.side === 'player') return false;
  return !unitAt(state, x, y, unit.id);
}

// Breadth-first move range with paths, for the overlay and the autopilot.
export function reachableTiles(state, unit) {
  const seen = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, path: [] }]]);
  let frontier = [{ x: unit.x, y: unit.y, cost: 0, path: [] }];
  while (frontier.length) {
    const next = [];
    for (const cur of frontier) {
      if (cur.cost >= unit.move) continue;
      for (const [dx, dy] of DIRS) {
        const nx = cur.x + dx, ny = cur.y + dy;
        if (seen.has(key(nx, ny))) continue;
        let ok = true;
        for (let oy = 0; oy < unit.h && ok; oy++) for (let ox = 0; ox < unit.w && ok; ox++) {
          ok = passable(state, unit, nx + ox, ny + oy) ||
            (nx + ox >= unit.x && nx + ox < unit.x + unit.w && ny + oy >= unit.y && ny + oy < unit.y + unit.h);
        }
        if (!ok) continue;
        const node = { x: nx, y: ny, cost: cur.cost + 1, path: [...cur.path, { x: nx, y: ny }] };
        seen.set(key(nx, ny), node);
        next.push(node);
      }
    }
    frontier = next;
  }
  return seen;
}

export function moveUnit(state, unit, x, y) {
  unit.x = x; unit.y = y; unit.moved = true;
  return [{ type: 'move', x, y, text: '' }];
}

function rangeBonus(state, unit) {
  return unit.maxRange > 1 && tilesOf(unit).some((t) => terrainAt(state, t.x, t.y).pier) ? 1 : 0;
}
export function distToUnit(fromX, fromY, target) {
  return Math.min(...tilesOf(target).map((t) => manhattan(fromX, fromY, t.x, t.y)));
}
export function targetsFrom(state, unit, fromX = unit.x, fromY = unit.y) {
  const max = unit.maxRange + rangeBonus(state, unit);
  return foes(state).filter((f) => {
    const d = distToUnit(fromX, fromY, f);
    return d >= unit.min && d <= max;
  });
}
export function healTargetsFrom(state, unit) {
  if (!unit.healer) return [];
  return wardens(state).filter((w) => w.alive && w.id !== unit.id && w.hp < w.max &&
    distToUnit(unit.x, unit.y, w) <= unit.maxRange);
}

function pushDirection(attacker, target) {
  const cx = target.x + (target.w - 1) / 2 - (attacker.x + (attacker.w - 1) / 2);
  const cy = target.y + (target.h - 1) / 2 - (attacker.y + (attacker.h - 1) / 2);
  return Math.abs(cx) >= Math.abs(cy) ? [Math.sign(cx) || 1, 0] : [0, Math.sign(cy) || 1];
}

// Where a shove ends, and what it costs. Forecast and resolution share this,
// so the preview can never lie.
export function simulatePush(state, unit, dx, dy, steps) {
  let { x, y } = unit;
  let collision = 0, water = 0, hitBuilding = null, hitUnit = null, movedTiles = 0;
  for (let s = 0; s < Math.abs(steps); s++) {
    const nx = x + dx, ny = y + dy;
    let blocked = null;
    for (let oy = 0; oy < unit.h && !blocked; oy++) for (let ox = 0; ox < unit.w && !blocked; ox++) {
      const tx = nx + ox, ty = ny + oy;
      if (!inGrid(tx, ty)) blocked = { edge: true };
      else if (buildingAt(state, tx, ty)) blocked = { building: buildingAt(state, tx, ty) };
      else {
        const other = unitAt(state, tx, ty, unit.id);
        if (other && !(tx >= x && tx < x + unit.w && ty >= y && ty < y + unit.h)) blocked = { unit: other };
      }
    }
    if (blocked) {
      collision = 2;
      hitBuilding = blocked.building || null;
      hitUnit = blocked.unit || null;
      break;
    }
    x = nx; y = ny; movedTiles++;
    if (tilesOf({ ...unit, x, y }).some((t) => terrainAt(state, t.x, t.y).water)) { water = 3; break; }
  }
  return { x, y, movedTiles, collision, water, hitBuilding, hitUnit };
}

function applyDamage(state, unit, raw, events, source) {
  if (!unit.alive || raw <= 0) return 0;
  const cover = tilesOf(unit).some((t) => terrainAt(state, t.x, t.y).cover) ? 1 : 0;
  let dmg = Math.max(1, raw - cover);
  if (unit.shield > 0) {
    const absorbed = Math.min(unit.shield, dmg);
    unit.shield -= absorbed; dmg -= absorbed;
    if (absorbed) events.push({ type: 'shield', x: unit.x, y: unit.y, text: `-${absorbed} shield` });
  }
  unit.hp -= dmg;
  if (unit.side === 'enemy') state.stats.dealt += dmg; else state.stats.taken += dmg;
  events.push({ type: dmg >= 4 ? 'crit' : 'hit', x: unit.x, y: unit.y, text: `-${dmg}` });
  if (cover && raw > dmg) state.log.push(`${unit.name} takes ${dmg}. Rubble cover ate the rest.`);
  if (unit.hp <= 0) {
    unit.hp = 0; unit.alive = false;
    events.push({ type: 'death', x: unit.x, y: unit.y, text: unit.boss ? 'DOWN' : 'sunk' });
    state.log.push(unit.boss ? `${unit.name} rolls over and sinks. The bell rings itself.` : `${unit.name} goes under.`);
    state.telegraphs = state.telegraphs.filter((t) => t.unitId !== unit.id);
  } else if (source) {
    state.log.push(`${source} hits ${unit.name} for ${dmg}.`);
  }
  return dmg;
}

function damageBuilding(state, building, dmg, events) {
  if (!building || building.hp <= 0) return;
  building.hp -= dmg;
  events.push({ type: 'building', x: building.x, y: building.y, text: `-${dmg}` });
  if (building.hp <= 0) {
    building.hp = 0;
    state.buildings.delete(key(building.x, building.y));
    state.terrain[building.y][building.x] = 'r';
    state.stats.buildingsLost++;
    state.log.push(`The ${building.name} comes down. Rubble is all that is left.`);
  } else {
    state.log.push(`The ${building.name} cracks for ${dmg}.`);
  }
}

function resolvePush(state, attacker, target, steps, events) {
  if (!steps || !target.alive) return;
  let [dx, dy] = pushDirection(attacker, target);
  if (steps < 0) { dx = -dx; dy = -dy; }
  const sim = simulatePush(state, target, dx, dy, steps);
  if (sim.movedTiles) {
    target.x = sim.x; target.y = sim.y;
    state.stats.pushes++;
    state.log.push(`${target.name} is ${steps > 0 ? 'shoved' : 'dragged'} ${sim.movedTiles} tile${sim.movedTiles > 1 ? 's' : ''}.`);
  }
  if (sim.water) {
    state.stats.drowned++;
    events.push({ type: 'splash', x: target.x, y: target.y, text: 'SPLASH' });
    state.log.push(`${target.name} hits the harbor water.`);
    applyDamage(state, target, sim.water, events);
  }
  if (sim.collision) {
    state.log.push(`${target.name} slams into ${sim.hitBuilding ? `the ${sim.hitBuilding.name}` : sim.hitUnit ? sim.hitUnit.name : 'the harbor wall'}.`);
    applyDamage(state, target, sim.collision, events);
    if (sim.hitBuilding) damageBuilding(state, sim.hitBuilding, sim.collision, events);
    if (sim.hitUnit) applyDamage(state, sim.hitUnit, 1, events);
  }
}

export function forecastAttack(state, attacker, target) {
  let [dx, dy] = pushDirection(attacker, target);
  if (attacker.push < 0) { dx = -dx; dy = -dy; }
  const sim = attacker.push ? simulatePush(state, target, dx, dy, attacker.push) : null;
  const cover = tilesOf(target).some((t) => terrainAt(state, t.x, t.y).cover) ? 1 : 0;
  const direct = Math.max(1, attacker.dmg - cover);
  const extra = sim ? sim.collision + sim.water : 0;
  const inRed = sim && state.telegraphs.some((t) => t.tiles.some((tile) =>
    tile.x >= sim.x && tile.x < sim.x + target.w && tile.y >= sim.y && tile.y < sim.y + target.h));
  return {
    direct, extra, total: direct + extra, cover, sim, inRed: Boolean(inRed),
    kills: direct + extra >= target.hp + target.shield,
    pushText: !attacker.push ? 'No shove'
      : sim.movedTiles === 0 ? 'Blocked at once: +2 collision'
      : `${attacker.push > 0 ? 'Shoves' : 'Drags'} ${sim.movedTiles} tile${sim.movedTiles > 1 ? 's' : ''}` +
        (sim.water ? ', into the water: +3' : '') + (sim.collision ? ', then a slam: +2' : ''),
  };
}

export function resolveAttack(state, attacker, target) {
  const events = [];
  attacker.acted = true;
  const splashTiles = attacker.splash
    ? DIRS.map(([dx, dy]) => ({ x: target.x + dx, y: target.y + dy })) : [];
  applyDamage(state, target, attacker.dmg, events, attacker.name);
  for (const tile of splashTiles) {
    const other = unitAt(state, tile.x, tile.y, target.id);
    if (other && other.side === 'enemy') applyDamage(state, other, 1, events);
    const b = buildingAt(state, tile.x, tile.y);
    if (b) damageBuilding(state, b, 1, events);
  }
  if (target.alive) resolvePush(state, attacker, target, attacker.push, events);
  checkEnd(state);
  return events;
}

export function resolveHeal(state, healer, target) {
  healer.acted = true;
  const amount = Math.min(3, target.max - target.hp);
  target.hp += amount;
  state.stats.healed += amount;
  state.log.push(`${healer.name} mends ${target.name} for ${amount}.`);
  return [{ type: 'heal', x: target.x, y: target.y, text: `+${amount}` }];
}

export function abilityTiles(state, unit, tx, ty) {
  if (unit.kind === 'bulwark' || unit.kind === 'tidecaller') {
    const seen = new Set(); const out = [];
    for (const t of tilesOf(unit)) for (const [dx, dy] of DIRS) {
      const x = t.x + dx, y = t.y + dy;
      if (inGrid(x, y) && !seen.has(key(x, y))) { seen.add(key(x, y)); out.push({ x, y }); }
    }
    return out;
  }
  if (unit.kind === 'lancer') {
    const dx = Math.sign(tx - unit.x), dy = Math.sign(ty - unit.y);
    if (!dx && !dy) return [];
    const out = [];
    for (let i = 1; i <= 4; i++) {
      const x = unit.x + dx * i, y = unit.y + dy * i;
      if (!inGrid(x, y)) break;
      out.push({ x, y });
      if (buildingAt(state, x, y)) break;
    }
    return out;
  }
  const out = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (inGrid(tx + dx, ty + dy)) out.push({ x: tx + dx, y: ty + dy });
  }
  return out;
}

export function resolveAbility(state, unit, tx, ty) {
  const events = [];
  unit.acted = true;
  unit.cooldown = 3;
  const tiles = abilityTiles(state, unit, tx, ty);
  const hit = foes(state).filter((f) => tiles.some((t) => t.x >= f.x && t.x < f.x + f.w && t.y >= f.y && t.y < f.y + f.h));
  if (unit.kind === 'bulwark') {
    state.log.push(`${unit.name} drops the anchor. The quay jumps.`);
    for (const f of hit) { applyDamage(state, f, 2, events); if (f.alive) resolvePush(state, unit, f, 2, events); }
    for (const w of wardens(state)) if (w.alive && distToUnit(unit.x, unit.y, w) <= 1) w.shield += 2;
  } else if (unit.kind === 'tidecaller') {
    state.log.push(`${unit.name} calls the surge in.`);
    for (const f of hit) resolvePush(state, unit, f, 1, events);
    for (const w of wardens(state)) {
      if (w.alive && w.hp < w.max) {
        const amount = Math.min(2, w.max - w.hp);
        w.hp += amount; state.stats.healed += amount;
        events.push({ type: 'heal', x: w.x, y: w.y, text: `+${amount}` });
      }
    }
  } else if (unit.kind === 'lancer') {
    state.log.push(`${unit.name} skewers the whole line.`);
    for (const f of hit) applyDamage(state, f, 3, events, unit.name);
  } else {
    state.log.push(`${unit.name} rings every bell at once.`);
    for (const tile of tiles) {
      const b = buildingAt(state, tile.x, tile.y);
      if (b) damageBuilding(state, b, 1, events);
    }
    for (const f of hit) { applyDamage(state, f, 2, events); if (f.alive) resolvePush(state, unit, f, 1, events); }
  }
  checkEnd(state);
  return events;
}

// --- enemy brain: move, then paint the red --------------------------------
function tileValue(state, x, y) {
  let v = 0;
  const u = unitAt(state, x, y);
  if (u) v += u.side === 'player' ? 5 : -4;
  if (buildingAt(state, x, y)) v += 3;
  return v;
}

function enemyMove(state, unit) {
  const reach = reachableTiles(state, unit);
  const targets = [...wardens(state).filter((w) => w.alive), ...state.buildings.values()];
  let best = { x: unit.x, y: unit.y, score: -Infinity };
  for (const node of reach.values()) {
    const nearest = Math.min(...targets.map((t) => distToUnit(node.x, node.y, t.w ? t : { ...t, w: 1, h: 1 })));
    let score = -nearest * 2 - node.cost * 0.1 + nextRand(state) * 0.5;
    if (unit.kind === 'spitter') score = -Math.abs(nearest - 3) * 2 + nextRand(state) * 0.5;
    if (terrainAt(state, node.x, node.y).water) score -= 6;
    if (score > best.score) best = { x: node.x, y: node.y, score };
  }
  unit.x = best.x; unit.y = best.y;
}

export function planTelegraphs(state) {
  state.telegraphs = [];
  for (const foe of foes(state)) {
    let tiles = [];
    if (foe.boss) {
      let best = { tiles: [], score: -Infinity };
      for (const [dx, dy] of DIRS) {
        const cand = [];
        for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
          const x = dx > 0 ? foe.x + 2 + a : dx < 0 ? foe.x - 1 - a : foe.x + b;
          const y = dy > 0 ? foe.y + 2 + a : dy < 0 ? foe.y - 1 - a : foe.y + b;
          if (inGrid(x, y)) cand.push({ x, y });
        }
        const score = cand.reduce((s, t) => s + tileValue(state, t.x, t.y), 0) + nextRand(state);
        if (score > best.score) best = { tiles: cand, score };
      }
      tiles = best.tiles;
    } else if (foe.kind === 'spitter') {
      let best = { tile: null, score: -Infinity };
      for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
        const d = manhattan(foe.x, foe.y, x, y);
        if (d < foe.min || d > foe.maxRange) continue;
        const score = tileValue(state, x, y) * 3 - d * 0.1 + nextRand(state);
        if (score > best.score) best = { tile: { x, y }, score };
      }
      tiles = best.tile ? [best.tile] : [];
    } else {
      let best = { tile: null, score: -Infinity };
      for (const [dx, dy] of DIRS) {
        const x = foe.x + dx, y = foe.y + dy;
        if (!inGrid(x, y)) continue;
        const score = tileValue(state, x, y) * 3 + nextRand(state);
        if (score > best.score) best = { tile: { x, y }, score };
      }
      tiles = best.tile ? [best.tile] : [];
    }
    if (tiles.length) {
      state.telegraphs.push({ unitId: foe.id, tiles, dmg: foe.dmg, label: KINDS[foe.kind].weapon });
    }
  }
}

export const telegraphAt = (state, x, y) =>
  state.telegraphs.filter((t) => t.tiles.some((tile) => tile.x === x && tile.y === y));

// Player ends the round: red tiles resolve, tide rises, foes move and re-paint.
export function executeRound(state) {
  const events = [];
  for (const tele of [...state.telegraphs]) {
    const foe = state.units.find((u) => u.id === tele.unitId);
    if (!foe || !foe.alive) continue;
    state.log.push(`${foe.name}: ${tele.label}.`);
    const hitUnits = new Set();
    for (const tile of tele.tiles) {
      const u = unitAt(state, tile.x, tile.y);
      if (u && !hitUnits.has(u.id)) { hitUnits.add(u.id); applyDamage(state, u, tele.dmg, events); }
      const b = buildingAt(state, tile.x, tile.y);
      if (b) damageBuilding(state, b, tele.dmg, events);
      events.push({ type: 'slam', x: tile.x, y: tile.y, text: '' });
    }
  }
  state.telegraphs = [];
  if (checkEnd(state)) return events;

  const newTide = Math.max(0, state.round - 3);
  if (newTide > state.tide) {
    state.tide = newTide;
    const y = GRID_H - 1 - state.tide;
    if (y > 0) {
      state.log.push(`The tide takes another row. The harbor is shrinking.`);
      for (let x = 0; x < GRID_W; x++) {
        const u = unitAt(state, x, y);
        if (u) applyDamage(state, u, 2, events);
        const b = buildingAt(state, x, y);
        if (b) damageBuilding(state, b, 2, events);
        state.terrain[y][x] = '~';
      }
    }
  }
  for (const u of state.units) {
    if (u.alive && tilesOf(u).some((t) => terrainAt(state, t.x, t.y).water)) {
      applyDamage(state, u, 1, events);
    }
  }
  if (checkEnd(state)) return events;

  state.round++;
  for (const w of wardens(state)) { w.moved = false; w.acted = false; w.cooldown = Math.max(0, w.cooldown - 1); }
  if (state.round === 3 || state.round === 6) {
    const spots = [[0, GRID_H - 2], [GRID_W - 1, GRID_H - 2], [5, 0]].filter(([x, y]) =>
      !unitAt(state, x, y) && !buildingAt(state, x, y) && !terrainAt(state, x, y).water);
    if (spots.length) {
      const [x, y] = spots[Math.floor(nextRand(state) * spots.length)];
      state.units.push(makeUnit('skitter', 'Skitter', x, y, state.difficulty));
      state.log.push('Something else climbs out of the harbor.');
      events.push({ type: 'spawn', x, y, text: 'new foe' });
    }
  }
  for (const foe of foes(state)) enemyMove(state, foe);
  planTelegraphs(state);
  state.log.push(`Round ${state.round}. The red is painted again.`);
  if (state.log.length > 80) state.log = state.log.slice(-80);
  return events;
}

export function checkEnd(state) {
  if (state.over) return true;
  if (!boss(state).alive) {
    state.over = true; state.winner = 'player';
  } else if (integrity(state) <= 0 || wardens(state).every((w) => !w.alive)) {
    state.over = true; state.winner = 'enemy';
    state.log.push(integrity(state) <= 0 ? 'No building stands. The harbor is the Leviathan now.' : 'Every warden is down.');
  }
  return state.over;
}
