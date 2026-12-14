// THORNVALE browser UI: selection, move/attack flow, forecast panel,
// turn order strip, keyboard play, overlays, and screenshot states.

import {
  CLASSES, TERRAIN, MAPS, newGame, reachable, threatTiles, pathTo,
  forecast, attack, heal, moveUnit, endPlayerPhase, unitAt, tileAt,
  rangeOf, alive, key, dist,
} from './engine.js';
import { drawBoard, TILE } from './render.js';
import { sfx, setSound, soundOn } from './audio.js';

const $ = id => document.getElementById(id);
const canvas = $('board');
const ctx = canvas.getContext('2d');

let game = newGame(0, 'normal');
let selected = null;      // hero currently giving orders
let moveTiles = null;     // Map of reachable tiles for selected
let threat = null;        // Set of tiles selected could strike
let hover = null;         // {x, y} under the mouse / keyboard cursor
let hoverPath = null;
let undoState = null;     // {unit, x, y} before the last move
let floaters = [];
let busy = false;         // enemy phase resolving

function refreshOverlays() {
  if (selected && !selected.acted && game.phase === 'player' && !game.over) {
    moveTiles = reachable(game, selected).tiles;
    threat = threatTiles(game, selected);
  } else {
    moveTiles = null;
    threat = null;
  }
}

function select(unit) {
  selected = unit;
  undoState = null;
  refreshOverlays();
  if (unit) sfx.select();
  render();
}

function heroAt(x, y) {
  const u = unitAt(game, x, y);
  return u && u.side === 'hero' ? u : null;
}

function targetsInRange(unit) {
  const [lo, hi] = rangeOf(game, unit);
  return game.units.filter(u => u.hp > 0 && u.side === 'foe' &&
    dist(unit, u) >= lo && dist(unit, u) <= hi);
}

function healTargets(unit) {
  if (unit.cls !== 'cleric') return [];
  const [lo, hi] = rangeOf(game, unit);
  return game.units.filter(u => u.hp > 0 && u.side === 'hero' && u.id !== unit.id &&
    u.hp < u.maxHp && dist(unit, u) >= lo && dist(unit, u) <= hi);
}

function afterAction(unit) {
  undoState = null;
  if (game.over) { selected = null; refreshOverlays(); render(); return; }
  const next = alive(game, 'hero').find(u => !u.acted);
  select(next || null);
}

function doAttack(attacker, defender) {
  const events = attack(game, attacker, defender);
  playEvents(events);
  afterAction(attacker);
}

function doHeal(cleric, ally) {
  const events = heal(game, cleric, ally);
  playEvents(events);
  afterAction(cleric);
}

function playEvents(events) {
  for (const e of events) {
    const target = game.units.find(u => u.id === e.defender);
    const actor = game.units.find(u => u.id === e.attacker);
    if (!target) continue;
    if (e.type === 'heal') {
      floaters.push({ x: target.x, y: target.y, text: '+' + e.dmg, color: '#4ade80', age: 0 });
      sfx.heal();
    } else {
      floaters.push({ x: target.x, y: target.y, text: '-' + e.dmg, color: e.killed ? '#facc15' : '#f87171', age: 0 });
      if (actor && (actor.cls === 'archer' || actor.cls === 'bowman')) sfx.bow();
      else if (actor && (actor.cls === 'mage' || actor.cls === 'hexer')) sfx.fire();
      else sfx.sword();
      if (e.killed) sfx.fall();
    }
  }
  animateFloaters();
}

let animating = false;
function animateFloaters() {
  if (animating) return;
  animating = true;
  let last = performance.now();
  const step = now => {
    const dt = now - last;
    last = now;
    for (const f of floaters) f.age += dt;
    floaters = floaters.filter(f => f.age < 1100);
    draw();
    if (floaters.length) requestAnimationFrame(step);
    else animating = false;
  };
  requestAnimationFrame(step);
}

function onTile(x, y) {
  if (busy || game.over || game.phase !== 'player') return;
  const clicked = unitAt(game, x, y);
  if (selected && !selected.acted) {
    // Strike a foe in range?
    if (clicked && clicked.side === 'foe' && targetsInRange(selected).includes(clicked)) {
      doAttack(selected, clicked);
      return;
    }
    // Mend an ally?
    if (clicked && clicked.side === 'hero' && healTargets(selected).includes(clicked)) {
      doHeal(selected, clicked);
      return;
    }
    // Move to a blue tile?
    if (moveTiles && moveTiles.has(key(x, y)) && !(x === selected.x && y === selected.y)) {
      undoState = { unit: selected, x: selected.x, y: selected.y };
      moveUnit(game, selected, x, y);
      sfx.move();
      refreshOverlays();
      render();
      return;
    }
  }
  const hero = heroAt(x, y);
  if (hero && !hero.acted) select(hero);
  else if (hero) { selected = hero; refreshOverlays(); render(); }
}

canvas.addEventListener('click', ev => {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((ev.clientX - rect.left) / TILE);
  const y = Math.floor((ev.clientY - rect.top) / TILE);
  onTile(x, y);
});

canvas.addEventListener('mousemove', ev => {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((ev.clientX - rect.left) / TILE);
  const y = Math.floor((ev.clientY - rect.top) / TILE);
  if (!hover || hover.x !== x || hover.y !== y) {
    hover = { x, y };
    updateHoverPath();
    render();
  }
});
canvas.addEventListener('mouseleave', () => { hover = null; hoverPath = null; render(); });

function updateHoverPath() {
  hoverPath = null;
  if (selected && moveTiles && hover && moveTiles.has(key(hover.x, hover.y))) {
    hoverPath = pathTo(reachable(game, selected), selected, hover.x, hover.y);
  }
}

document.addEventListener('keydown', ev => {
  if (!$('overlay').hidden) {
    if (ev.key === 'Escape') hideOverlay();
    return;
  }
  const k = ev.key.toLowerCase();
  if (k === 'e' || k === ' ') { ev.preventDefault(); endTurn(); return; }
  if (k === 'tab') {
    ev.preventDefault();
    const ready = alive(game, 'hero').filter(u => !u.acted);
    if (ready.length) {
      const i = selected ? ready.indexOf(selected) : -1;
      select(ready[(i + 1) % ready.length]);
    }
    return;
  }
  if (k === 'escape') { select(null); return; }
  if (k === 'u') { undoMove(); return; }
  if (k === 'h') { showHelp(); return; }
  if (k === 'm') {
    setSound(!soundOn());
    $('btn-sound').textContent = soundOn() ? 'SOUND ON' : 'SOUND OFF';
    return;
  }
  if (!hover) hover = selected ? { x: selected.x, y: selected.y } : { x: 0, y: 0 };
  if (k === 'arrowleft') hover.x = Math.max(0, hover.x - 1);
  else if (k === 'arrowright') hover.x = Math.min(11, hover.x + 1);
  else if (k === 'arrowup') hover.y = Math.max(0, hover.y - 1);
  else if (k === 'arrowdown') hover.y = Math.min(8, hover.y + 1);
  else if (k === 'enter') { onTile(hover.x, hover.y); return; }
  else return;
  ev.preventDefault();
  updateHoverPath();
  render();
});

function undoMove() {
  if (!undoState || busy) return;
  const { unit, x, y } = undoState;
  unit.x = x; unit.y = y; unit.movedTiles = 0;
  undoState = null;
  refreshOverlays();
  render();
}

function endTurn() {
  if (busy || game.over || game.phase !== 'player') return;
  busy = true;
  selected = null;
  refreshOverlays();
  render();
  setTimeout(() => {
    const events = endPlayerPhase(game);
    playEvents(events);
    busy = false;
    if (!game.over) {
      sfx.turn();
      const first = alive(game, 'hero').find(u => !u.acted);
      select(first || null);
    } else {
      render();
    }
  }, 450);
}

$('btn-end').addEventListener('click', endTurn);
$('btn-undo').addEventListener('click', undoMove);
$('btn-wait').addEventListener('click', () => {
  if (selected && !selected.acted) {
    selected.acted = true;
    game.log.unshift(`${selected.name} holds position.`);
    afterAction(selected);
  }
});
$('btn-sound').addEventListener('click', () => {
  setSound(!soundOn());
  $('btn-sound').textContent = soundOn() ? 'SOUND ON' : 'SOUND OFF';
});
$('btn-difficulty').addEventListener('click', () => {
  const next = game.difficulty === 'normal' ? 'hard' : 'normal';
  startGame(game.mapIndex, next);
});
$('btn-help').addEventListener('click', showHelp);
$('btn-maps').addEventListener('click', showMaps);

function startGame(mapIndex, difficulty) {
  game = newGame(mapIndex, difficulty);
  selected = null;
  undoState = null;
  floaters = [];
  busy = false;
  hideOverlay();
  $('btn-difficulty').textContent = difficulty.toUpperCase();
  select(alive(game, 'hero')[0]);
}

function showOverlay(title, bodyHtml, buttons) {
  $('overlay-title').textContent = title;
  $('overlay-body').innerHTML = bodyHtml;
  const row = $('overlay-btns');
  row.innerHTML = '';
  for (const b of buttons) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = b.label;
    if (b.secondary) btn.className = 'secondary';
    btn.addEventListener('click', b.onClick);
    row.appendChild(btn);
  }
  $('overlay').hidden = false;
}
function hideOverlay() { $('overlay').hidden = true; }

function showHelp() {
  showOverlay('How to play', `
    <ol>
      <li><b>Select a hero</b> (blue ring). Blue tiles are where they can move; the red wash is every tile they could strike after moving.</li>
      <li><b>Move, then strike.</b> Click a blue tile, then click a foe in weapon range. The forecast is exact: damage, counter, and whether it kills. There are no dice in Thornvale.</li>
      <li><b>Terrain decides fights.</b> Forest and fort soak damage, the river funnels everyone to the bridge, and Wren shoots one tile farther from a hill.</li>
      <li><b>Combine the company.</b> Bram's shieldwall protects neighbours, Tomas charges for +3, Odile's ember ignores cover, and Sister May mends 9 HP instead of attacking.</li>
      <li><b>End turn</b> when every hero has acted. Raiders then move and strike with the same exact math you see.</li>
    </ol>
    <p>Keyboard: arrows move the cursor, Enter confirms, Tab cycles heroes, U undoes a move, E ends the turn.</p>`,
    [{ label: 'Back to the battle', onClick: hideOverlay }]);
}

function showMaps() {
  showOverlay('Choose a map', `
    <p>Three battles, one company. Win by routing the raiders or seizing the fort before the turn limit. Grade S needs a fast win with everyone standing.</p>`,
    MAPS.map((m, i) => ({
      label: m.name,
      secondary: i !== game.mapIndex,
      onClick: () => startGame(i, game.difficulty),
    })).concat([{ label: 'Cancel', secondary: true, onClick: hideOverlay }]));
}

function showEndOverlay() {
  const survivors = alive(game, 'hero').length;
  const nextMap = game.mapIndex + 1;
  const buttons = [];
  if (game.won && nextMap < MAPS.length) {
    buttons.push({ label: `Next: ${MAPS[nextMap].name}`, onClick: () => startGame(nextMap, game.difficulty) });
  }
  buttons.push({ label: 'Play this map again', secondary: buttons.length > 0, onClick: () => startGame(game.mapIndex, game.difficulty) });
  buttons.push({ label: 'All maps', secondary: true, onClick: showMaps });
  showOverlay(game.won ? 'Victory' : 'Defeat', `
    <p>${game.log[0]}</p>
    <p>Turn ${game.turn} of ${game.map.turnLimit} · ${survivors} of 5 heroes standing · ${alive(game, 'foe').length} raiders left.</p>`,
    buttons);
}

// --- Rendering the side panel ---

function draw() {
  drawBoard(ctx, game, {
    selected, moveTiles, threat,
    path: hoverPath, cursor: hover, floaters,
  });
}

function statBox(value, label) {
  return `<div class="stat"><b>${value}</b><span>${label}</span></div>`;
}

function renderPanel() {
  $('mapname').textContent = game.map.name;
  $('turnline').textContent = game.over
    ? (game.won ? 'Victory' : 'Defeat')
    : `Turn ${game.turn} of ${game.map.turnLimit} · ${game.phase === 'player' ? 'Your phase' : 'Raiders moving…'}`;
  $('objective').textContent = game.map.objective;

  // Turn order strip
  const strip = $('orderstrip');
  const order = [...alive(game, 'hero'), ...alive(game, 'foe')];
  strip.innerHTML = '<span class="order-label">TURN ORDER</span>' + order.map(u =>
    `<span class="chip ${u.side}${u.acted ? ' acted' : ''}${selected && u.id === selected.id ? ' selected' : ''}">` +
    `<i class="dot"></i>${u.name} <span class="chip-hp">${u.hp} HP</span></span>`).join('');

  // Unit card: selected hero, else hovered unit, else prompt.
  const focus = selected || (hover ? unitAt(game, hover.x, hover.y) : null);
  if (focus) {
    const c = CLASSES[focus.cls];
    const [lo, hi] = rangeOf(game, focus);
    const terrain = TERRAIN[tileAt(game, focus.x, focus.y)];
    $('unit-name').textContent = `${focus.name} · ${c.name}`;
    $('unit-sub').textContent =
      `${focus.side === 'hero' ? 'Your company' : 'Raider'} · ${c.weapon} · standing on ${terrain.name.toLowerCase()}` +
      (focus.acted && focus.side === 'hero' ? ' · already acted' : '');
    $('unit-stats').innerHTML =
      statBox(`${focus.hp}/${focus.maxHp}`, 'HP') +
      statBox(focus.atk, 'Attack') +
      statBox(focus.def, 'Defence') +
      statBox(focus.move, 'Move') +
      statBox(lo === hi ? lo : `${lo}–${hi}`, 'Range');
    const colon = c.skill.indexOf(':');
    $('unit-skill').innerHTML = colon > 0
      ? `<b>${c.skill.slice(0, colon)}:</b>${c.skill.slice(colon + 1)}`
      : `<b>Skill:</b> ${c.skill}`;
  } else {
    $('unit-name').textContent = 'Select a hero';
    $('unit-sub').textContent = 'Blue rings are yours. Red rings are raiders.';
    $('unit-stats').innerHTML = '';
    $('unit-skill').textContent = '';
  }

  // Forecast for the hovered foe / ally.
  const fc = $('forecast');
  let shown = false;
  if (selected && !selected.acted && hover) {
    const target = unitAt(game, hover.x, hover.y);
    if (target && target.side === 'foe' && targetsInRange(selected).includes(target)) {
      const f = forecast(game, selected, target);
      const terrainNote = f.terrainDef > 0
        ? ` ${TERRAIN[tileAt(game, target.x, target.y)].name} soaks ${f.terrainDef}.`
        : (selected.cls === 'mage' ? ' Ember ignores cover.' : '');
      $('forecast-body').innerHTML =
        `<span class="big">${selected.name} → ${target.name}: ${f.dmg} damage</span>` +
        (f.kills ? ' <span class="kill">— it kills.</span>' : ` (${target.hp} → ${target.hp - f.dmg} HP).`) +
        `<br>${f.charge ? 'Charge bonus +3. ' : ''}${terrainNote}` +
        (f.counter > 0
          ? `<br><span class="counter">${target.name} counters for ${f.counter}.</span>`
          : '<br><span class="safe">No counter — out of their reach.</span>');
      shown = true;
    } else if (target && healTargets(selected).includes(target)) {
      $('forecast-body').innerHTML =
        `<span class="big">${selected.name} mends ${target.name}: +${Math.min(9, target.maxHp - target.hp)} HP</span>` +
        `<br><span class="safe">${target.hp} → ${Math.min(target.maxHp, target.hp + 9)} HP.</span>`;
      shown = true;
    } else if (target && target.side === 'foe') {
      const [lo, hi] = rangeOf(game, selected);
      $('forecast-body').innerHTML =
        `<span class="big">${target.name} is out of reach</span><br>` +
        `${selected.name} strikes at range ${lo === hi ? lo : lo + '–' + hi}; move closer (blue tiles) or pick another target.`;
      shown = true;
    }
  }
  fc.hidden = !shown;

  $('btn-wait').disabled = !(selected && !selected.acted && !busy && !game.over);
  $('btn-undo').disabled = !undoState || busy;
  $('btn-end').disabled = busy || game.over || game.phase !== 'player';
  $('log').innerHTML = game.log.slice(0, 4).map(l => `<div>${l}</div>`).join('');

  const banner = $('banner');
  if (game.over) {
    banner.hidden = false;
    banner.innerHTML =
      `<div class="banner-title">${game.won ? 'VICTORY' : 'DEFEAT'}</div>` +
      `<div class="banner-grade">${game.grade}</div>` +
      `<div class="banner-sub">${game.log[0]}</div>`;
  } else {
    banner.hidden = true;
  }
}

let endShown = false;
function render() {
  draw();
  renderPanel();
  if (game.over && !endShown) {
    endShown = true;
    if (game.won) sfx.win(); else sfx.lose();
    setTimeout(showEndOverlay, 900);
  }
  if (!game.over) endShown = false;
}

// --- Screenshot states: real game states, arranged for the camera. ---

function place(cls, x, y, hp) {
  const u = game.units.find(v => v.cls === cls && v.hp > 0 && !v.placed);
  u.x = x; u.y = y; u.placed = true;
  if (hp) u.hp = hp;
  return u;
}

function setupShot(name) {
  if (name === 'cover') {
    game = newGame(0, 'normal');
    game.turn = 4;
    place('knight', 7, 4);            // holding the bridge
    place('rider', 6, 3);
    const wren = place('archer', 4, 1); // on the hill: range 2-4
    place('mage', 5, 5);
    place('cleric', 5, 6, 13);
    place('raider', 8, 3);
    place('raider', 8, 5, 11);
    place('bowman', 7, 2);
    place('wolf', 9, 6, 9);
    place('hexer', 10, 6);
    place('brute', 10, 4);
    game.log = [
      'Bram holds the bridge. Wren takes the hill — longbow range 2–4.',
      'Tomas charges the wolf for 11. Wolf at 9 HP.',
      'Odile burns the raider in the forest; ember ignores cover.',
    ];
    selected = wren;
    hover = { x: 7, y: 2 }; // forecast Wren -> Bowman
    refreshOverlays();
    updateHoverPath();
    render();
  } else if (name === 'terrain') {
    game = newGame(1, 'normal');
    game.turn = 6;
    place('knight', 5, 4);
    place('archer', 4, 2);
    const odile = place('mage', 6, 5);
    place('cleric', 5, 6, 10);
    place('rider', 7, 7);
    place('wolf', 8, 6, 7);
    place('wolf', 9, 1);
    place('raider', 8, 3);
    place('raider', 9, 5, 12);
    place('bowman', 10, 2);
    place('hexer', 10, 6);
    place('brute', 7, 4, 24); // in the pines: +2 cover Odile ignores
    game.log = [
      'The brute trusts the pines for +2 defence. Odile does not care.',
      'Sister May mends Bram for 9 HP.',
      'Wolves circle for whoever strays from the shieldwall.',
    ];
    selected = odile;
    hover = { x: 7, y: 4 };
    refreshOverlays();
    render();
  } else if (name === 'victory') {
    game = newGame(0, 'normal');
    game.turn = 9;
    place('knight', 10, 4, 19); // seized the fort
    place('archer', 8, 2, 15);
    place('mage', 8, 5, 13);
    place('cleric', 9, 6, 16);
    place('rider', 9, 3, 14);
    for (const u of game.units) if (u.side === 'foe') u.hp = 0;
    game.over = true;
    game.won = true;
    game.grade = 'S';
    game.log = ['The fort is seized. Grade S — 5 of 5 heroes standing, turn 9.'];
    selected = null;
    refreshOverlays();
    endShown = true; // banner only; no overlay in the shot
    render();
  } else if (name === 'help') {
    game = newGame(2, 'normal');
    game.turn = 3;
    place('knight', 4, 4);
    place('archer', 3, 3);
    place('mage', 3, 5);
    place('cleric', 4, 6);
    place('rider', 5, 3);
    selected = game.units.find(u => u.cls === 'knight');
    refreshOverlays();
    render();
    showHelp();
  }
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) setupShot(shot);
else select(alive(game, 'hero')[0]);
