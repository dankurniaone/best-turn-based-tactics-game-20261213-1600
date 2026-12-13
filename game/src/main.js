// Bellwarden browser shell: input, round flow, animation, overlays.
// All rules live in engine.js; this file only asks the engine what is legal.
import { GRID_H, GRID_W, KINDS, MAPS } from './data.js';
import {
  abilityTiles, buildingAt, createBattle, executeRound, forecastAttack,
  healTargetsFrom, key, moveUnit, planTelegraphs, reachableTiles,
  resolveAbility, resolveAttack, resolveHeal, targetsFrom, unitAt, wardens,
} from './engine.js';
import { CELL, drawBoard } from './render.js';
import { isMuted, playCue, setMuted } from './audio.js';
import {
  endHtml, forecastHtml, helpHtml, hintHtml, menuHtml, scoreHtml,
  turnOrderHtml, unitCardHtml,
} from './ui.js';

const $ = (id) => document.getElementById(id);
const canvas = $('board');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

let state = null;
let mapIndex = 0;
let difficulty = 'normal';
let unlocked = 0;
let selected = null;
let inspect = null;
let reachable = null;
let targets = [];
let healTargets = [];
let pending = null;
let abilityArmed = false;
let abilityPreview = null;
let hover = null;
let cursor = { x: 4, y: 5 };
let busy = false;
let undoSpot = null;
let floaters = [];
let pathPreview = null;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function fitStage() {
  const scale = Math.min(innerWidth / 1280, innerHeight / 800);
  $('app').style.transform = `scale(${scale})`;
}
addEventListener('resize', fitStage);
fitStage();

const EVENT_STYLE = {
  hit: ['#ffd166', false], crit: ['#ff9f43', true], death: ['#ff6b6b', true],
  heal: ['#6ee7a0', false], shield: ['#7cc7ff', false], splash: ['#7cc7ff', true],
  building: ['#ffb347', false], spawn: ['#c86dd7', true], slam: ['', false],
};
function showEvents(events) {
  for (const e of events) {
    if (!e.text) continue;
    const [color, big] = EVENT_STYLE[e.type] || ['#ffffff', false];
    floaters.push({ x: e.x, y: e.y, text: e.text, color, big, age: -floaters.length * 140 });
  }
  if (events.some((e) => e.type === 'death')) playCue('death');
  else if (events.some((e) => e.type === 'splash')) playCue('splash');
  else if (events.some((e) => e.type === 'slam')) playCue('slam');
  else if (events.some((e) => e.type === 'heal')) playCue('heal');
  else if (events.some((e) => e.type === 'hit' || e.type === 'crit')) playCue('hit');
}

function refreshOptions() {
  reachable = selected && !selected.moved && !selected.acted ? reachableTiles(state, selected) : null;
  if (selected && selected.moved && !selected.acted) reachable = new Map();
  targets = selected && !selected.acted ? targetsFrom(state, selected) : [];
  healTargets = selected && !selected.acted ? healTargetsFrom(state, selected) : [];
  abilityPreview = abilityArmed && selected
    ? abilityTiles(state, selected, hover ? hover.x : selected.x, hover ? hover.y : selected.y)
    : null;
}

function refreshPanel() {
  $('map-name').textContent = state.map.name;
  $('objective').textContent = state.map.objective;
  $('round-label').textContent = state.over
    ? (state.winner === 'player' ? 'HARBOR HELD' : 'HARBOR LOST')
    : `ROUND ${state.round} · YOUR MOVE`;
  $('initiative').innerHTML = turnOrderHtml(state, selected ? selected.id : -1);
  $('score-strip').innerHTML = scoreHtml(state);
  $('unit-card').innerHTML = unitCardHtml(state, inspect || selected);
  $('action-box').innerHTML = pending
    ? forecastHtml(state, selected, pending, forecastAttack(state, selected, pending))
    : hintHtml(state, selected, abilityArmed);
  const strike = $('btn-strike');
  if (strike) strike.addEventListener('click', doStrike);
  const back = $('btn-back');
  if (back) back.addEventListener('click', () => { pending = null; refreshPanel(); });
  const abilityBtn = $('btn-ability');
  if (selected && KINDS[selected.kind].ability) {
    abilityBtn.innerHTML = `${KINDS[selected.kind].ability.toUpperCase()}<small>${selected.cooldown ? `ready in ${selected.cooldown} rounds` : 'class ability · ready'}</small>`;
    abilityBtn.disabled = selected.acted || selected.cooldown > 0 || busy || state.over;
  } else {
    abilityBtn.innerHTML = 'ABILITY<small>pick a warden</small>';
    abilityBtn.disabled = true;
  }
  abilityBtn.classList.toggle('armed', abilityArmed);
  $('btn-undo').disabled = !undoSpot || busy;
  $('btn-wait').disabled = !selected || selected.acted || busy || state.over;
  $('btn-end').disabled = busy || state.over;
  $('btn-difficulty').textContent = difficulty.toUpperCase();
  $('btn-sound').textContent = isMuted() ? 'SOUND OFF' : 'SOUND ON';
  $('log').innerHTML = state.log.slice(-8).map((line) => `<div>${line}</div>`).join('');
  $('log').scrollTop = $('log').scrollHeight;
  $('status').textContent = state.log[state.log.length - 1] || '';
  refreshOptions();
}

function select(unit) {
  selected = unit;
  inspect = unit;
  pending = null;
  abilityArmed = false;
  undoSpot = null;
  if (unit) { cursor = { x: unit.x, y: unit.y }; playCue('select'); }
  refreshPanel();
}

function nextWarden() {
  const ready = wardens(state).filter((w) => w.alive && !w.acted);
  select(ready[0] || null);
}

function afterAction(events) {
  showEvents(events);
  pending = null;
  abilityArmed = false;
  if (state.over) { showEnd(); refreshPanel(); return; }
  if (selected && selected.acted) nextWarden();
  else refreshPanel();
}

function doStrike() {
  if (!selected || !pending || busy) return;
  const events = resolveAttack(state, selected, pending);
  undoSpot = null;
  afterAction(events);
}

async function endRound() {
  if (busy || state.over) return;
  busy = true;
  pending = null;
  abilityArmed = false;
  selected = null;
  refreshPanel();
  const banner = $('banner');
  banner.textContent = 'THE RED LANDS';
  banner.classList.remove('hidden');
  playCue('slam');
  await sleep(params.get('shot') ? 0 : 650);
  const events = executeRound(state);
  showEvents(events);
  banner.textContent = state.over
    ? (state.winner === 'player' ? 'HARBOR HELD' : 'HARBOR LOST')
    : `ROUND ${state.round}`;
  refreshPanel();
  await sleep(params.get('shot') ? 0 : 750);
  banner.classList.add('hidden');
  busy = false;
  if (state.over) showEnd();
  else nextWarden();
  refreshPanel();
}

function showOverlay(html) {
  const overlay = $('overlay');
  overlay.innerHTML = html;
  overlay.classList.remove('hidden');
  const close = $('btn-close-overlay');
  if (close) close.addEventListener('click', () => overlay.classList.add('hidden'));
  overlay.querySelectorAll('[data-map]').forEach((btn) => {
    btn.addEventListener('click', () => {
      overlay.classList.add('hidden');
      startBattle(Number(btn.dataset.map));
    });
  });
  const retry = $('btn-retry');
  if (retry) retry.addEventListener('click', () => { overlay.classList.add('hidden'); startBattle(mapIndex); });
  const next = $('btn-next-map');
  if (next) next.addEventListener('click', () => { overlay.classList.add('hidden'); startBattle(mapIndex + 1); });
  const menu = $('btn-menu2');
  if (menu) menu.addEventListener('click', showMenu);
}
function showMenu() { showOverlay(menuHtml(unlocked)); }
function showHelp() { showOverlay(helpHtml()); }
function showEnd() {
  if (state.winner === 'player') {
    unlocked = Math.max(unlocked, Math.min(MAPS.length - 1, mapIndex + 1));
    playCue('bell');
  }
  showOverlay(endHtml(state, mapIndex < MAPS.length - 1));
}

function startBattle(index) {
  mapIndex = index;
  const seed = Number(params.get('seed')) || (Date.now() % 100000);
  state = createBattle(index, seed, difficulty);
  selected = null; inspect = null; pending = null;
  abilityArmed = false; undoSpot = null; floaters = []; busy = false;
  nextWarden();
  refreshPanel();
}

function clickTile(x, y) {
  if (busy || !state || state.over) return;
  if (!$('overlay').classList.contains('hidden')) return;
  cursor = { x, y };
  const unit = unitAt(state, x, y);
  if (abilityArmed && selected) {
    const events = resolveAbility(state, selected, x, y);
    undoSpot = null;
    afterAction(events);
    return;
  }
  if (unit && unit.side === 'player' && !unit.acted) { select(unit); return; }
  if (selected && !selected.acted && unit && unit.side === 'enemy' &&
      targets.some((t) => t.id === unit.id)) {
    pending = unit;
    inspect = unit;
    playCue('select');
    refreshPanel();
    return;
  }
  if (selected && !selected.acted && unit && healTargets.some((t) => t.id === unit.id)) {
    afterAction(resolveHeal(state, selected, unit));
    return;
  }
  if (selected && !selected.moved && reachable && reachable.has(key(x, y)) &&
      !(x === selected.x && y === selected.y)) {
    undoSpot = { unit: selected, x: selected.x, y: selected.y };
    moveUnit(state, selected, x, y);
    pending = null;
    playCue('move');
    refreshPanel();
    return;
  }
  if (unit) { inspect = unit; refreshPanel(); return; }
  const building = buildingAt(state, x, y);
  if (building) {
    state.log.push(`The ${building.name}: ${building.hp}/${building.max} HP. If every building falls, so does the harbor.`);
    refreshPanel();
  }
}

canvas.addEventListener('click', (event) => {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - rect.left) / rect.width * GRID_W);
  const y = Math.floor((event.clientY - rect.top) / rect.height * GRID_H);
  if (x >= 0 && y >= 0 && x < GRID_W && y < GRID_H) clickTile(x, y);
});
canvas.addEventListener('mousemove', (event) => {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - rect.left) / rect.width * GRID_W);
  const y = Math.floor((event.clientY - rect.top) / rect.height * GRID_H);
  hover = x >= 0 && y >= 0 && x < GRID_W && y < GRID_H ? { x, y } : null;
  pathPreview = null;
  if (hover && reachable && reachable.has(key(hover.x, hover.y)) && selected) {
    pathPreview = [{ x: selected.x, y: selected.y }, ...reachable.get(key(hover.x, hover.y)).path];
  }
  if (abilityArmed) refreshOptions();
});
canvas.addEventListener('mouseleave', () => { hover = null; pathPreview = null; });

$('btn-ability').addEventListener('click', () => {
  if (!selected || selected.acted || selected.cooldown > 0 || busy) return;
  if (selected.kind === 'bulwark' || selected.kind === 'tidecaller') {
    afterAction(resolveAbility(state, selected, selected.x, selected.y));
  } else {
    abilityArmed = !abilityArmed;
    pending = null;
    refreshPanel();
  }
});
$('btn-undo').addEventListener('click', () => {
  if (!undoSpot) return;
  undoSpot.unit.x = undoSpot.x;
  undoSpot.unit.y = undoSpot.y;
  undoSpot.unit.moved = false;
  selected = undoSpot.unit;
  undoSpot = null;
  refreshPanel();
});
$('btn-wait').addEventListener('click', () => {
  if (!selected) return;
  selected.acted = true;
  selected.moved = true;
  nextWarden();
});
$('btn-end').addEventListener('click', endRound);
$('btn-help').addEventListener('click', showHelp);
$('btn-menu').addEventListener('click', showMenu);
$('btn-sound').addEventListener('click', () => { setMuted(!isMuted()); refreshPanel(); });
$('btn-difficulty').addEventListener('click', () => {
  difficulty = difficulty === 'normal' ? 'hard' : 'normal';
  startBattle(mapIndex);
});

addEventListener('keydown', (event) => {
  const k = event.key.toLowerCase();
  if (k === 'escape') {
    pending = null; abilityArmed = false;
    $('overlay').classList.add('hidden');
    refreshPanel();
  } else if (k === 'h') showHelp();
  else if (k === 'm') { setMuted(!isMuted()); refreshPanel(); }
  else if (k === 'e') endRound();
  else if (k === 'u') $('btn-undo').click();
  else if (k === 'tab') { event.preventDefault(); nextWarden(); }
  else if (k === ' ') { event.preventDefault(); $('btn-wait').click(); }
  else if (k === 'enter' && pending) doStrike();
  else if (k === 'enter') clickTile(cursor.x, cursor.y);
  else {
    const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
      arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
    if (moves[k]) {
      event.preventDefault();
      cursor = {
        x: Math.max(0, Math.min(GRID_W - 1, cursor.x + moves[k][0])),
        y: Math.max(0, Math.min(GRID_H - 1, cursor.y + moves[k][1])),
      };
      hover = { ...cursor };
    }
  }
});

// --- screenshot presets: real states of this same game ----------------------
function place(name, x, y, hp) {
  const u = state.units.find((unit) => unit.name === name);
  u.x = x; u.y = y;
  if (hp !== undefined) u.hp = hp;
  return u;
}
function applyShot(shot) {
  if (shot === 'cover') {
    mapIndex = 0;
    state = createBattle(0, 7, 'normal');
    place('Old Bell-Eater', 4, 1, 41);
    place('Moss', 5, 5); place('Vela', 2, 4); place('Bram', 7, 5, 5); place('Senn', 8, 4);
    const skitters = state.units.filter((u) => u.kind === 'skitter');
    skitters[0].x = 5; skitters[0].y = 6;
    skitters[1].x = 8; skitters[1].y = 2;
    place('Spitter', 9, 3);
    state.round = 3;
    planTelegraphs(state);
    state.log.push('The Leviathan paints its slam in red. Senn is standing in it.');
    state.log.push('Moss can ram the Skitter into the harbor. Check the forecast.');
    selected = state.units.find((u) => u.name === 'Moss');
    pending = skitters[0];
    inspect = pending;
    busy = true;
    refreshPanel();
  } else if (shot === 'salvo') {
    mapIndex = 1;
    state = createBattle(1, 11, 'normal');
    place('Mother of Wrecks', 6, 1, 38);
    place('Moss', 4, 4); place('Vela', 3, 5); place('Bram', 6, 5); place('Senn', 8, 5, 5);
    const skitters = state.units.filter((u) => u.kind === 'skitter');
    skitters[0].x = 6; skitters[0].y = 3;
    if (skitters[1]) { skitters[1].x = 8; skitters[1].y = 3; }
    state.round = 4;
    planTelegraphs(state);
    state.log.push('Three foes bunch up under the bell. Bram has Full Salvo ready.');
    selected = state.units.find((u) => u.name === 'Bram');
    inspect = selected;
    abilityArmed = true;
    hover = { x: 7, y: 2 };
    busy = true;
    refreshPanel();
    abilityPreview = abilityTiles(state, selected, 7, 2);
  } else if (shot === 'victory') {
    mapIndex = 2;
    state = createBattle(2, 20261214, 'normal');
    place('Moss', 4, 4, 7); place('Vela', 2, 4); place('Bram', 6, 5, 4); place('Senn', 8, 4);
    for (const u of state.units) if (u.side === 'enemy') { u.alive = false; u.hp = 0; }
    state.telegraphs = [];
    state.round = 8;
    state.stats = { dealt: 96, taken: 31, pushes: 14, drowned: 5, buildingsLost: 1, healed: 11 };
    const fallen = [...state.buildings.values()][0];
    state.buildings.delete(`${fallen.x},${fallen.y}`);
    state.terrain[fallen.y][fallen.x] = 'r';
    state.log.push('The Drowned Bell rolls over and sinks. The bell rings itself.');
    inspect = state.units.find((u) => u.name === 'Moss');
    state.over = true;
    state.winner = 'player';
    busy = true;
    refreshPanel();
    showEnd();
  } else if (shot === 'help') {
    mapIndex = 1;
    state = createBattle(1, 11, 'normal');
    state.log.push('Cannery Row. Two spitters shell the rooftops.');
    selected = wardens(state)[0];
    inspect = selected;
    busy = true;
    refreshPanel();
    showHelp();
  }
}

// --- render loop ------------------------------------------------------------
let lastTime = performance.now();
function frame(now) {
  const dt = now - lastTime;
  lastTime = now;
  for (const f of floaters) f.age += dt;
  floaters = floaters.filter((f) => f.age < 1500);
  if (state) {
    drawBoard(ctx, {
      state, selected, reachable, targets, healTargets, hover,
      floaters, pendingTarget: pending, abilityTiles: abilityPreview, path: pathPreview,
    }, now);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

const shot = params.get('shot');
if (shot) applyShot(shot);
else {
  startBattle(0);
  showMenu();
}
