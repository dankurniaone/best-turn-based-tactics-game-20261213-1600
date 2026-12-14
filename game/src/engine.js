// Night Freight engine. Pure logic, no DOM, shared by browser and self-test.
// A night train runs right. Raiders board from the rear. Every third round
// the rearmost car tears loose and falls, taking whatever stands on it.
// The Brakeman can cut a car early. Keep the engine alive to the station.

export const W = 15;
export const H = 5;
export const SEG = 3; // columns per car

export const CREW = [
  { kind: 'conductor', name: 'Mara', title: 'Conductor', hp: 9, move: 4, range: 3, dmg: 3, weapon: 'Service pistol', ability: 'Rally', abilityText: 'Heal an ally in range 3 for 4.', color: '#ffd166', glyph: 'M' },
  { kind: 'brakeman', name: 'Ike', title: 'Brakeman', hp: 12, move: 4, range: 1, dmg: 4, weapon: 'Coupling wrench', ability: 'Cut Car', abilityText: 'Sever the rearmost car now. Everything on it falls. 2 charges.', color: '#ef8354', glyph: 'I' },
  { kind: 'sharpshooter', name: 'Vera', title: 'Sharpshooter', hp: 7, move: 3, range: 5, dmg: 4, weapon: 'Long rifle', ability: 'Piercing Line', abilityText: 'Shoot every raider in her row within 6 for 3.', color: '#8ecae6', glyph: 'V' },
  { kind: 'stoker', name: 'Bo', title: 'Stoker', hp: 10, move: 4, range: 1, dmg: 3, weapon: 'Coal shovel', ability: 'Stoke', abilityText: 'Repair the engine for 4 and burn adjacent raiders for 2.', color: '#e07a5f', glyph: 'B' },
];

export const FOES = {
  raider: { title: 'Raider', hp: 6, move: 4, range: 1, dmg: 2, weapon: 'Hook knife', color: '#c94f6d', glyph: 'R' },
  gunman: { title: 'Gunman', hp: 5, move: 3, range: 3, dmg: 2, weapon: 'Carbine', color: '#9d4edd', glyph: 'G' },
  sapper: { title: 'Sapper', hp: 6, move: 5, range: 1, dmg: 3, weapon: 'Powder charge', color: '#f4845f', glyph: 'S' },
  brute: { title: 'Brute', hp: 14, move: 3, range: 1, dmg: 4, weapon: 'Sledge', color: '#8d0801', glyph: 'X' },
};

export const MAPS = [
  {
    name: 'Salt Flat Run', station: 10, engineHp: 18,
    crates: [[1, 1], [2, 3], [4, 2], [6, 0], [7, 4], [9, 2], [10, 0]],
    lanterns: [[5, 2], [8, 2], [11, 2]],
    waves: { 1: ['raider', 'raider', 'gunman'], 3: ['raider', 'sapper', 'gunman'], 5: ['brute', 'raider', 'raider'], 7: ['sapper', 'gunman', 'raider', 'raider'] },
  },
  {
    name: 'Canyon Trestle', station: 11, engineHp: 20,
    crates: [[0, 2], [2, 0], [3, 4], [5, 1], [6, 3], [8, 2], [10, 4], [11, 0]],
    lanterns: [[4, 2], [7, 2], [10, 2]],
    waves: { 1: ['raider', 'gunman', 'gunman'], 3: ['sapper', 'raider', 'raider'], 5: ['brute', 'gunman', 'sapper'], 7: ['raider', 'raider', 'gunman', 'sapper'], 9: ['brute', 'raider'] },
  },
  {
    name: 'The Long Grade', station: 12, engineHp: 22,
    crates: [[1, 0], [1, 4], [3, 2], [5, 0], [6, 4], [8, 1], [9, 3], [11, 2]],
    lanterns: [[2, 2], [6, 2], [9, 2], [11, 4]],
    waves: { 1: ['raider', 'raider', 'sapper'], 3: ['gunman', 'gunman', 'raider'], 5: ['brute', 'sapper', 'raider'], 7: ['sapper', 'sapper', 'gunman', 'raider'], 9: ['brute', 'brute', 'gunman'] },
  },
];

let nextId = 1;
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
export const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function createGame(mapIndex = 0, seed = 7, difficulty = 'normal') {
  const map = MAPS[mapIndex % MAPS.length];
  const hard = difficulty === 'hard';
  const state = {
    mapIndex, map, seed, difficulty, round: 1, over: false, winner: null,
    engineHp: map.engineHp, engineMax: map.engineHp,
    rearCol: 0, cutCharges: 2, cargoLost: 0, kills: 0, fell: 0,
    units: [], crates: new Map(), lanterns: new Set(map.lanterns.map(([x, y]) => key(x, y))),
    log: [], banner: null, fx: null, rand: rng(seed * 7919 + mapIndex * 104729),
  };
  for (const [x, y] of map.crates) state.crates.set(key(x, y), { x, y, hp: 5 });
  const starts = [[11, 2], [10, 1], [11, 4], [10, 3]];
  CREW.forEach((c, i) => state.units.push(makeUnit(state, 'crew', c, starts[i][0], starts[i][1])));
  spawnWave(state, 1);
  log(state, `Night Freight rolls into the ${map.name}. Station in ${map.station} rounds.`);
  log(state, 'The rear car tears loose at the end of round 3. Watch the red hatch.');
  return state;
}

function makeUnit(state, side, def, x, y) {
  return {
    id: nextId++, side, kind: def.kind || def.title.toLowerCase(), name: def.name || def.title,
    title: def.title, x, y, hp: def.hp, maxHp: def.hp, move: def.move, range: def.range,
    dmg: def.dmg, weapon: def.weapon, ability: def.ability || null, abilityText: def.abilityText || '',
    color: def.color, glyph: def.glyph, moved: false, acted: false, cd: 0, alive: true,
  };
}
export function log(state, text) { state.log.push(text); if (state.log.length > 60) state.log.shift(); }
export const alive = (s, side) => s.units.filter(u => u.alive && (!side || u.side === side));
export const unitAt = (s, x, y) => s.units.find(u => u.alive && u.x === x && u.y === y);
export const inTrain = (s, x, y) => x >= s.rearCol && x < W && y >= 0 && y < H;
export const isEngine = (x) => x >= 12;
export function detachRound(state) { return state.round % 3 === 0; }
export function rearSegment(state) { return [state.rearCol, state.rearCol + SEG - 1]; }

function spawnWave(state, round) {
  const wave = state.map.waves[round];
  if (!wave) return;
  const spots = [];
  for (let x = state.rearCol; x < Math.min(state.rearCol + 6, 12); x++)
    for (let y = 0; y < H; y++)
      if (!unitAt(state, x, y) && !state.crates.has(key(x, y))) spots.push([x, y]);
  spots.sort((a, b) => a[0] - b[0] || Math.abs(a[1] - 2) - Math.abs(b[1] - 2));
  wave.forEach((kind, i) => {
    const spot = spots[(i * 3 + Math.floor(state.rand() * 2)) % spots.length] || [state.rearCol, i % H];
    const def = { ...FOES[kind], kind };
    if (state.difficulty === 'hard') { def.hp += 2; def.dmg += 1; }
    const u = makeUnit(state, 'foe', def, spot[0], spot[1]);
    state.units.push(u);
  });
  if (round > 1) log(state, `Hooks clatter on the rear cars. ${wave.length} more raiders board.`);
}

export function legalMoves(state, unit) {
  if (!unit.alive || unit.moved || state.over) return [];
  const seen = new Map([[key(unit.x, unit.y), 0]]);
  const queue = [[unit.x, unit.y, 0]];
  const out = [];
  while (queue.length) {
    const [x, y, d] = queue.shift();
    if (d === unit.move) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = key(nx, ny);
      if (!inTrain(state, nx, ny) || isEngine(nx) || seen.has(k)) continue;
      if (state.crates.has(k) || unitAt(state, nx, ny)) continue;
      seen.set(k, d + 1); queue.push([nx, ny, d + 1]); out.push({ x: nx, y: ny, cost: d + 1 });
    }
  }
  return out;
}

export function effectiveRange(state, unit) {
  return unit.range + (state.lanterns.has(key(unit.x, unit.y)) && unit.range > 1 ? 1 : 0);
}
function coverBonus(state, target) {
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
    if (state.crates.has(key(target.x + dx, target.y + dy))) return 1;
  return 0;
}
export function forecast(state, attacker, target) {
  const ranged = attacker.range > 1;
  const cover = ranged ? coverBonus(state, target) : 0;
  const dmg = Math.max(1, attacker.dmg - cover);
  return { dmg, cover, kills: dmg >= target.hp, shove: attacker.kind === 'brakeman' ? 1 : 0 };
}
export function attackTargets(state, unit) {
  if (!unit.alive || unit.acted || state.over) return [];
  const r = effectiveRange(state, unit);
  return alive(state, unit.side === 'crew' ? 'foe' : 'crew').filter(t => dist(unit, t) <= r);
}

export function doMove(state, unit, x, y) {
  if (!legalMoves(state, unit).some(m => m.x === x && m.y === y)) return false;
  unit.x = x; unit.y = y; unit.moved = true;
  return true;
}

function damage(state, target, dmg, source) {
  target.hp -= dmg;
  if (target.hp <= 0 && target.alive) {
    target.alive = false;
    if (target.side === 'foe') state.kills++;
    log(state, `${target.name} goes down${source ? ' to ' + source : ''}.`);
  }
}
function shove(state, attacker, target) {
  const dx = Math.sign(target.x - attacker.x), dy = Math.sign(target.y - attacker.y);
  const nx = target.x + dx, ny = target.y + dy;
  if (!inTrain(state, nx, ny) || isEngine(nx)) { damage(state, target, 2, 'the fall'); state.fell++; log(state, `${target.name} is shoved off the train.`); return; }
  if (state.crates.has(key(nx, ny))) { damage(state, target, 2, 'a cargo crate'); return; }
  if (!unitAt(state, nx, ny)) { target.x = nx; target.y = ny; }
}

export function doAttack(state, attacker, target) {
  if (!attackTargets(state, attacker).includes(target)) return false;
  const f = forecast(state, attacker, target);
  attacker.acted = true;
  log(state, `${attacker.name} hits ${target.name} for ${f.dmg}${f.cover ? ' (crate cover)' : ''}.`);
  damage(state, target, f.dmg, attacker.weapon.toLowerCase());
  if (target.alive && f.shove) shove(state, attacker, target);
  checkEnd(state);
  return true;
}

export function abilityTargets(state, unit) {
  if (!unit.alive || unit.acted || unit.cd > 0 || state.over) return [];
  if (unit.kind === 'conductor') return alive(state, 'crew').filter(t => t.hp < t.maxHp && dist(unit, t) <= 3);
  if (unit.kind === 'sharpshooter') return alive(state, 'foe').filter(t => t.y === unit.y && Math.abs(t.x - unit.x) <= 6);
  return [];
}
export function canAbility(state, unit) {
  if (!unit.alive || unit.acted || unit.cd > 0 || state.over) return false;
  if (unit.kind === 'brakeman') return state.cutCharges > 0 && state.rearCol < 9;
  if (unit.kind === 'stoker') return true;
  return abilityTargets(state, unit).length > 0;
}
export function doAbility(state, unit, target) {
  if (!canAbility(state, unit)) return false;
  unit.acted = true; unit.cd = 3;
  if (unit.kind === 'conductor' && target) {
    const healed = Math.min(4, target.maxHp - target.hp);
    target.hp += healed; log(state, `Mara rallies ${target.name} back up (+${healed} HP).`);
  } else if (unit.kind === 'brakeman') {
    state.cutCharges--; severRear(state, 'Ike cuts the coupling');
  } else if (unit.kind === 'sharpshooter') {
    const hits = abilityTargets(state, unit);
    log(state, `Vera fires down the car. ${hits.length} raider${hits.length === 1 ? '' : 's'} hit.`);
    for (const t of hits) damage(state, t, 3, 'the piercing line');
  } else if (unit.kind === 'stoker') {
    const repaired = Math.min(4, state.engineMax - state.engineHp);
    state.engineHp += repaired;
    log(state, `Bo stokes the boiler. Engine +${repaired} HP.`);
    for (const t of alive(state, 'foe').filter(t => dist(unit, t) === 1)) damage(state, t, 2, 'hot coals');
  } else return false;
  checkEnd(state);
  return true;
}

export function severRear(state, why) {
  const [a, b] = rearSegment(state);
  let fallen = 0, cargo = 0;
  for (const u of alive(state)) {
    if (u.x >= a && u.x <= b) { u.alive = false; fallen++; state.fell++; if (u.side === 'foe') state.kills++; }
  }
  for (const k of [...state.crates.keys()]) {
    const c = state.crates.get(k);
    if (c.x >= a && c.x <= b) { state.crates.delete(k); cargo++; state.cargoLost++; }
  }
  state.fx = { type: 'cut', from: a, to: b, round: state.round };
  state.rearCol += SEG;
  state.banner = `CAR CUT — ${fallen} FALL`;
  log(state, `${why}. Columns ${a + 1}–${b + 1} drop into the dark. ${fallen} fall, ${cargo} cargo lost.`);
  checkEnd(state);
}

function foeTurn(state, foe) {
  if (!foe.alive || state.over) return;
  const crew = alive(state, 'crew');
  if (!crew.length) return;
  const danger = detachRound(state) && foe.x <= rearSegment(state)[1];
  // Move: flee the falling car first, then close on the target.
  const targetOf = () => {
    if (foe.kind === 'sapper') return { x: 11, y: foe.y };
    return crew.slice().sort((p, q) => dist(foe, p) - dist(foe, q))[0];
  };
  let steps = foe.move;
  while (steps-- > 0) {
    const t = targetOf();
    const options = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dy]) => ({ x: foe.x + dx, y: foe.y + dy }))
      .filter(p => inTrain(state, p.x, p.y) && !isEngine(p.x) && !state.crates.has(key(p.x, p.y)) && !unitAt(state, p.x, p.y));
    if (!options.length) break;
    const score = p => (danger && p.x <= rearSegment(state)[1] ? 100 : 0) + dist(p, t);
    options.sort((p, q) => score(p) - score(q));
    if (score(options[0]) >= score(foe) && !danger) break;
    foe.x = options[0].x; foe.y = options[0].y;
    if (!danger && dist(foe, t) <= foe.range && foe.kind !== 'sapper') break;
  }
  // Act: sapper hits the engine, others hit crew or cargo.
  if (foe.kind === 'sapper' && foe.x >= 11) {
    state.engineHp -= foe.dmg;
    log(state, `Sapper charge tears at the engine (-${foe.dmg} HP).`);
    checkEnd(state); return;
  }
  const targets = crew.filter(t => dist(foe, t) <= foe.range)
    .sort((p, q) => p.hp - q.hp);
  if (targets.length) {
    const f = forecast(state, foe, targets[0]);
    log(state, `${foe.name} hits ${targets[0].name} for ${f.dmg}.`);
    damage(state, targets[0], f.dmg, foe.weapon.toLowerCase());
    checkEnd(state); return;
  }
  const crate = [...state.crates.values()].find(c => dist(foe, c) === 1);
  if (crate && foe.kind !== 'sapper') {
    crate.hp -= foe.dmg;
    if (crate.hp <= 0) { state.crates.delete(key(crate.x, crate.y)); state.cargoLost++; log(state, 'Raiders smash a cargo crate open.'); }
  }
}

export function endRound(state) {
  if (state.over) return state;
  state.banner = null;
  for (const foe of alive(state, 'foe')) { foeTurn(state, foe); if (state.over) return state; }
  if (detachRound(state) && state.rearCol < 9) {
    severRear(state, 'The coupling gives way');
    if (state.over) return state;
  }
  state.round++;
  if (state.round > state.map.station) {
    state.over = true; state.winner = 'player';
    log(state, 'Lanterns ahead. The Night Freight makes the station.');
    return state;
  }
  for (const u of alive(state, 'crew')) { u.moved = false; u.acted = false; if (u.cd > 0) u.cd--; }
  spawnWave(state, state.round);
  if (detachRound(state)) log(state, 'Red hatch: the rear car falls at the end of this round. Get clear.');
  checkEnd(state);
  return state;
}

export function checkEnd(state) {
  if (state.over) return;
  if (state.engineHp <= 0) { state.over = true; state.winner = 'foe'; log(state, 'The engine dies screaming. The train coasts to a stop.'); }
  else if (!alive(state, 'crew').length) { state.over = true; state.winner = 'foe'; log(state, 'No crew left standing. The raiders take the train.'); }
}

export function grade(state) {
  if (!state.over || state.winner !== 'player') return 'D';
  const score = state.engineHp * 2 + alive(state, 'crew').length * 6 + state.crates.size * 3 - state.cargoLost * 2;
  return score >= 62 ? 'S' : score >= 50 ? 'A' : score >= 38 ? 'B' : 'C';
}
export function cargoLeft(state) { return state.crates.size; }
