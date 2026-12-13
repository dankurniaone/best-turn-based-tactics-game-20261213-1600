// Emberfall Tactics browser shell: input, turn flow, animation, overlays.
// All rules live in engine.js; this file only asks the engine what is legal.
import { CLASSES, GRID_H, GRID_W, MAPS, TERRAIN } from './classes.js';
import {
  activeUnit, advanceTurn, applyAbility, checkEnd, createBattle, inRangeBand,
  manhattan, planAiTurn, reachableTiles, resolveAttack, startActivation,
  targetsFrom, threatTiles, unitAt,
} from './engine.js';
import { BOARD_H, BOARD_W, CELL, drawBoard } from './render.js';
import { isMuted, playCue, setMuted } from './audio.js';
import {
  endHtml, forecastHtml, helpHtml, hintHtml, initiativeHtml, menuHtml,
  scoreHtml, unitCardHtml,
} from './ui.js';

const $ = (id) => document.getElementById(id);
const canvas = $('board');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

let state = null;
let mapIndex = 0;
let difficulty = 'normal';
let unlocked = 0;
let inspect = null;          // unit shown in the card
let reachable = null;        // Map of move tiles for the active player unit
let targets = [];            // enemies the active unit can hit right now
let healTargets = [];
let abilityArmed = false;
let pending = null;          // { defender, abilityMode } awaiting Strike
let hover = null;
let cursor = { x: 1, y: 4 };
let busy = false;            // animation or enemy turn running
let undoSpot = null;
let threat = null;
let novaPreview = null;
let floaters = [];
let animPos = new Map();
let pathPreview = null;
let waveAnnounced = false;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const active = () => (state ? activeUnit(state) : null);
const isPlayerTurn = () => {
  const u = active();
  return Boolean(u && u.side === 'player' && !state.over);
};

function fitStage() {
  const scale = Math.min(innerWidth / 1280, innerHeight / 800);
  $('app').style.transform = `scale(${scale})`;
}
addEventListener('resize', fitStage);
fitStage();

// --- feedback ---------------------------------------------------------------
const EVENT_STYLE = {
  hit: ['#ffd166', false], crit: ['#ff9f43', true], critText: ['#ff9f43', true],
  miss: ['#cbd5e1', true], heal: ['#6ee7a0', false], death: ['#ff6b6b', true],
  poison: ['#a7f3d0', false], poisonTick: ['#a7f3d0', false], stun: ['#ffd166', true],
  shield: ['#7dd3fc', false], counter: ['#fda4af', false], counterText: ['#fda4af', true],
  nova: ['#ffb347', true],
};
function showEvents(events) {
  for (const e of events) {
    const [color, big] = EVENT_STYLE[e.type] || ['#ffffff', false];
    const x = e.unit ? e.unit.x : e.x;
    const y = e.unit ? e.unit.y : e.y;
    if (x === undefined) continue;
    floaters.push({ x, y, text: e.text, color, big, age: -floaters.length * 130 });
  }
  if (events.some((e) => e.type === 'nova')) playCue('nova');
  else if (events.some((e) => e.type === 'crit' || e.type === 'critText')) playCue('crit');
  else if (events.some((e) => e.type === 'death')) playCue('death');
  else if (events.some((e) => e.type === 'heal')) playCue('heal');
  else if (events.some((e) => e.type === 'shield')) playCue('shield');
  else if (events.some((e) => e.type === 'hit' || e.type === 'counter')) playCue('hit');
  else if (events.some((e) => e.type === 'miss')) playCue('miss');
}

function banner(text, ms = 1100) {
  const el = $('banner');
  el.textContent = text;
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), ms);
}

// --- panel ------------------------------------------------------------------
function refreshPanel() {
  if (!state) return;
  $('map-name').textContent = state.map.name;
  $('objective').textContent = state.map.objective;
  const u = active();
  $('round-label').textContent = state.over
    ? (state.winner === 'player' ? 'VICTORY' : 'DEFEAT')
    : `ROUND ${state.round} · ${u && u.side === 'player' ? 'YOUR MOVE — ' + u.name.toUpperCase() : 'ENEMY MOVE — ' + (u ? u.name.toUpperCase() : '')}`;
  $('initiative').innerHTML = initiativeHtml(state);
  $('score-strip').innerHTML = scoreHtml(state);
  $('unit-card').innerHTML = unitCardHtml(state, inspect || u);
  $('log').innerHTML = state.log.slice(-40).map((line) => `<div>${line}</div>`).join('');
  $('log').scrollTop = $('log').scrollHeight;
  $('status').textContent = state.log[state.log.length - 1] || '';

  const mine = isPlayerTurn() && (!busy || Boolean(params.get('shot')));
  const abilityBtn = $('btn-ability');
  if (u && u.side === 'player') {
    const c = CLASSES[u.cls];
    abilityBtn.innerHTML = u.cooldownLeft > 0
      ? `${c.ability.toUpperCase()}<small>ready in ${u.cooldownLeft} rounds</small>`
      : `${c.ability.toUpperCase()}<small>${abilityArmed ? 'pick a target…' : 'class ability'}</small>`;
    abilityBtn.disabled = !mine || u.acted || u.cooldownLeft > 0;
  } else {
    abilityBtn.innerHTML = 'ABILITY<small>enemy turn</small>';
    abilityBtn.disabled = true;
  }
  abilityBtn.classList.toggle('armed', abilityArmed);
  $('btn-undo').disabled = !(mine && undoSpot && u && !u.acted);
  $('btn-wait').disabled = !mine;
  $('btn-end').disabled = !mine;
  $('btn-difficulty').textContent = difficulty.toUpperCase();

  const box = $('action-box');
  if (pending) {
    box.innerHTML = forecastHtml(state, active(), pending.defender, pending.abilityMode);
    $('btn-strike').addEventListener('click', confirmStrike);
    $('btn-cancel-target').addEventListener('click', () => { pending = null; refreshPanel(); });
  } else if (abilityArmed && u) {
    const ability = CLASSES[u.cls].ability;
    const text = ability === 'Ember Nova'
      ? 'Click a tile in range. Every foe on or beside it burns. Spread them out next time, hexer.'
      : ability === 'Mend'
        ? 'Click a green-ringed ally to heal 13 and cleanse poison and stun.'
        : `Click a red-ringed foe to preview ${ability}.`;
    box.innerHTML = hintHtml(ability.toUpperCase() + ' ARMED', text);
  } else if (mine && u) {
    const moveText = u.moved ? 'Moved.' : 'Click a blue tile to move.';
    const hitText = targets.length
      ? `${targets.length} foe(s) in range: click a red ring for the forecast.`
      : 'No foe in range from here.';
    box.innerHTML = hintHtml(
      `${u.name.toUpperCase()} TO ACT`,
      `${moveText} ${hitText} Or use <b>${CLASSES[u.cls].ability}</b>, then End Turn. ` +
      'Click any unit to inspect it; clicking a foe shows its threat range in red.',
    );
  } else if (!state.over) {
    box.innerHTML = hintHtml('ENEMY TURN', 'Watch the rings: foes hunt your healer, take kills and hold cover. Your next unit is highlighted in the turn order.');
  }
}

// --- turn flow --------------------------------------------------------------
function setupPlayerOptions() {
  const u = active();
  reachable = u && !u.moved ? reachableTiles(state, u) : null;
  targets = u && !u.acted ? targetsFrom(state, u, u.x, u.y) : [];
  healTargets = [];
  if (abilityArmed && u && CLASSES[u.cls].ability === 'Mend') {
    healTargets = state.units.filter(
      (a) => a.alive && a.side === 'player' && manhattan(u.x, u.y, a.x, a.y) <= 2,
    );
  }
}

async function animatePath(unit, path) {
  for (const step of path) {
    const from = { x: unit.x, y: unit.y };
    const frames = 7;
    for (let i = 1; i <= frames; i++) {
      animPos.set(unit.id, {
        x: from.x + (step.x - from.x) * (i / frames),
        y: from.y + (step.y - from.y) * (i / frames),
      });
      await sleep(24);
    }
    unit.x = step.x;
    unit.y = step.y;
    animPos.delete(unit.id);
  }
}

async function finishActivation() {
  pending = null;
  abilityArmed = false;
  reachable = null;
  targets = [];
  healTargets = [];
  threat = null;
  novaPreview = null;
  pathPreview = null;
  undoSpot = null;
  checkEnd(state);
  refreshPanel();
  if (state.over) { showEnd(); return; }
  advanceTurn(state);
  await beginActivation();
}

async function beginActivation() {
  if (state.over) { showEnd(); return; }
  const unit = active();
  if (!unit || !unit.alive) { advanceTurn(state); return beginActivation(); }
  if (state.waveSpawned && !waveAnnounced) {
    waveAnnounced = true;
    banner('REINFORCEMENTS!', 1300);
  }
  inspect = unit;
  cursor = { x: unit.x, y: unit.y };
  const start = startActivation(state, unit);
  showEvents(start.events);
  refreshPanel();
  if (state.over) { showEnd(); return; }
  if (start.skip) {
    busy = true;
    await sleep(750);
    busy = false;
    return finishActivation();
  }
  if (unit.side === 'enemy') return enemyTurn(unit);
  busy = false;
  setupPlayerOptions();
  playCue('turn');
  refreshPanel();
}

async function enemyTurn(unit) {
  busy = true;
  reachable = null;
  targets = [];
  refreshPanel();
  await sleep(480);
  const plan = planAiTurn(state, unit);
  if (plan.tile.path && plan.tile.path.length) {
    playCue('move');
    await animatePath(unit, plan.tile.path);
  }
  unit.moved = true;
  inspect = unit;
  refreshPanel();
  await sleep(260);
  const action = plan.action;
  let events = [];
  if (action.kind === 'attack') {
    const target = state.units.find((u) => u.id === action.targetId);
    if (target && target.alive) { inspect = target; events = resolveAttack(state, unit, target); }
  } else if (action.kind === 'ability') {
    const target = action.targetId
      ? state.units.find((u) => u.id === action.targetId)
      : { x: action.x, y: action.y };
    if (target) events = applyAbility(state, unit, target);
  } else {
    state.log.push(`${unit.name} holds position.`);
  }
  unit.acted = true;
  showEvents(events);
  refreshPanel();
  await sleep(820);
  busy = false;
  return finishActivation();
}

function showEnd() {
  busy = true;
  reachable = null;
  targets = [];
  refreshPanel();
  playCue(state.winner === 'player' ? 'win' : 'lose');
  const campaignDone = state.winner === 'player' && mapIndex === MAPS.length - 1;
  if (state.winner === 'player') unlocked = Math.max(unlocked, mapIndex + 1);
  const overlay = $('overlay');
  overlay.innerHTML = endHtml(state, campaignDone);
  overlay.classList.remove('hidden');
  const next = $('end-next');
  if (next) next.addEventListener('click', () => startBattle(mapIndex + 1));
  $('end-retry').addEventListener('click', () => startBattle(mapIndex));
  $('end-menu').addEventListener('click', showMenu);
}

function startBattle(nextMap, seedOverride) {
  mapIndex = nextMap;
  const seed = seedOverride ?? (Number(params.get('seed')) || 20261213 + mapIndex * 101);
  state = createBattle(mapIndex, seed, difficulty);
  state.log.push(`${state.map.name}. ${state.map.objective}.`);
  state.log.push('Turn order is by speed. Scout Fenn usually opens.');
  inspect = active();
  pending = null;
  abilityArmed = false;
  threat = null;
  floaters = [];
  animPos = new Map();
  waveAnnounced = false;
  busy = false;
  $('overlay').classList.add('hidden');
  banner(state.map.name.toUpperCase(), 1200);
  beginActivation();
}

function showMenu() {
  const overlay = $('overlay');
  overlay.innerHTML = menuHtml(unlocked);
  overlay.classList.remove('hidden');
  overlay.querySelectorAll('[data-map]').forEach((btn) => {
    btn.addEventListener('click', () => startBattle(Number(btn.dataset.map)));
  });
  $('menu-help').addEventListener('click', showHelp);
}

function showHelp() {
  const overlay = $('overlay');
  overlay.innerHTML = helpHtml();
  overlay.classList.remove('hidden');
  $('help-close').addEventListener('click', () => {
    if (state && !state.over && !params.get('shot')) overlay.classList.add('hidden');
    else if (state && state.over) showEnd();
    else showMenu();
  });
}

// --- player actions ---------------------------------------------------------
async function confirmStrike() {
  if (!pending || busy) return;
  const unit = active();
  const { defender, abilityMode } = pending;
  pending = null;
  busy = true;
  inspect = defender;
  const events = abilityMode
    ? applyAbility(state, unit, defender)
    : resolveAttack(state, unit, defender);
  abilityArmed = false;
  showEvents(events);
  refreshPanel();
  await sleep(850);
  busy = false;
  finishActivation();
}

async function doAbilityOn(target) {
  const unit = active();
  busy = true;
  const events = applyAbility(state, unit, target);
  abilityArmed = false;
  showEvents(events);
  refreshPanel();
  await sleep(800);
  busy = false;
  finishActivation();
}

async function handleTile(x, y) {
  if (!state || busy || state.over) return;
  cursor = { x, y };
  const unit = active();
  const clicked = unitAt(state, x, y);
  if (!isPlayerTurn()) {
    if (clicked) { inspect = clicked; refreshPanel(); }
    return;
  }
  // Ember Nova targets a tile.
  if (abilityArmed && CLASSES[unit.cls].ability === 'Ember Nova') {
    if (inRangeBand(state, unit, unit.x, unit.y, x, y)) return doAbilityOn({ x, y });
    banner('OUT OF RANGE', 650);
    return;
  }
  // Mend targets an ally.
  if (abilityArmed && CLASSES[unit.cls].ability === 'Mend' && clicked && clicked.side === 'player'
      && manhattan(unit.x, unit.y, x, y) <= 2) {
    inspect = clicked;
    return doAbilityOn(clicked);
  }
  // Attack or targeted ability on a foe in range: show the forecast.
  if (clicked && clicked.side === 'enemy' && !unit.acted
      && targets.some((t) => t.id === clicked.id)) {
    pending = { defender: clicked, abilityMode: abilityArmed };
    inspect = clicked;
    threat = null;
    playCue('select');
    refreshPanel();
    return;
  }
  // Move.
  if (!unit.moved && reachable && reachable.has(x + ',' + y) && !(x === unit.x && y === unit.y)) {
    const tile = reachable.get(x + ',' + y);
    undoSpot = { x: unit.x, y: unit.y };
    busy = true;
    pending = null;
    playCue('move');
    await animatePath(unit, tile.path);
    unit.moved = true;
    busy = false;
    inspect = unit;
    setupPlayerOptions();
    refreshPanel();
    return;
  }
  // Otherwise inspect: unit card, terrain note, enemy threat range.
  if (clicked) {
    inspect = clicked;
    threat = clicked.side === 'enemy' ? threatTiles(state, clicked) : null;
    playCue('select');
  } else {
    const ground = TERRAIN[state.rows[y][x]];
    threat = null;
    $('action-box').innerHTML = hintHtml(ground.name.toUpperCase(), ground.note);
    return;
  }
  refreshPanel();
}

canvas.addEventListener('click', (event) => {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - rect.left) / rect.width * BOARD_W / CELL);
  const y = Math.floor((event.clientY - rect.top) / rect.height * BOARD_H / CELL);
  if (x >= 0 && x < GRID_W && y >= 0 && y < GRID_H) handleTile(x, y);
});
canvas.addEventListener('mousemove', (event) => {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - rect.left) / rect.width * BOARD_W / CELL);
  const y = Math.floor((event.clientY - rect.top) / rect.height * BOARD_H / CELL);
  hover = { x, y };
  const unit = active();
  pathPreview = null;
  novaPreview = null;
  if (isPlayerTurn() && unit && reachable && reachable.has(x + ',' + y)) {
    pathPreview = [{ x: unit.x, y: unit.y }, ...reachable.get(x + ',' + y).path];
  }
  if (isPlayerTurn() && unit && abilityArmed && CLASSES[unit.cls].ability === 'Ember Nova'
      && inRangeBand(state, unit, unit.x, unit.y, x, y)) {
    novaPreview = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        if (Math.abs(dx) + Math.abs(dy) <= 1) novaPreview.push({ x: x + dx, y: y + dy });
      }
    }
  }
});

$('btn-ability').addEventListener('click', () => {
  const unit = active();
  if (!isPlayerTurn() || busy || !unit || unit.acted || unit.cooldownLeft > 0) return;
  const ability = CLASSES[unit.cls].ability;
  if (ability === 'Shield Wall') { doAbilityOn(unit); return; }
  abilityArmed = !abilityArmed;
  pending = null;
  setupPlayerOptions();
  playCue('select');
  refreshPanel();
});
$('btn-undo').addEventListener('click', () => {
  const unit = active();
  if (!undoSpot || !unit || unit.acted || busy) return;
  unit.x = undoSpot.x;
  unit.y = undoSpot.y;
  unit.moved = false;
  undoSpot = null;
  setupPlayerOptions();
  refreshPanel();
});
$('btn-wait').addEventListener('click', () => {
  if (!isPlayerTurn() || busy) return;
  state.log.push(`${active().name} waits.`);
  finishActivation();
});
$('btn-end').addEventListener('click', () => {
  if (!isPlayerTurn() || busy) return;
  state.log.push(`${active().name} ends the turn.`);
  finishActivation();
});
$('btn-help').addEventListener('click', showHelp);
$('btn-menu').addEventListener('click', showMenu);
$('btn-sound').addEventListener('click', () => {
  setMuted(!isMuted());
  $('btn-sound').textContent = isMuted() ? 'SOUND OFF' : 'SOUND ON';
});
$('btn-difficulty').addEventListener('click', () => {
  difficulty = difficulty === 'normal' ? 'hard' : 'normal';
  banner(difficulty === 'hard' ? 'HARD: FOES +6 HP, +2 ATK' : 'NORMAL DIFFICULTY', 1100);
  startBattle(mapIndex);
});

addEventListener('keydown', (event) => {
  const k = event.key.toLowerCase();
  if (k === 'arrowup') cursor.y = Math.max(0, cursor.y - 1);
  else if (k === 'arrowdown') cursor.y = Math.min(GRID_H - 1, cursor.y + 1);
  else if (k === 'arrowleft') cursor.x = Math.max(0, cursor.x - 1);
  else if (k === 'arrowright') cursor.x = Math.min(GRID_W - 1, cursor.x + 1);
  else if (k === 'enter') { handleTile(cursor.x, cursor.y); }
  else if (k === 'e') $('btn-end').click();
  else if (k === 'u') $('btn-undo').click();
  else if (k === 'h') showHelp();
  else if (k === 'm') $('btn-sound').click();
  else if (k === 'escape') {
    pending = null;
    abilityArmed = false;
    $('overlay').classList.add('hidden');
    setupPlayerOptions();
    refreshPanel();
  } else return;
  event.preventDefault();
});

// --- screenshot presets: real states of this same game ----------------------
function place(name, x, y, hp) {
  const u = state.units.find((unit) => unit.name === name);
  u.x = x; u.y = y;
  if (hp !== undefined) u.hp = hp;
  return u;
}
function setActive(name, round) {
  state.round = round;
  const u = state.units.find((unit) => unit.name === name);
  state.order = [...state.units].sort((a, b) => b.speed - a.speed || a.id - b.id).map((x) => x.id);
  state.turnIndex = state.order.indexOf(u.id);
  for (const unit of state.units) { unit.moved = false; unit.acted = false; }
  inspect = u;
  cursor = { x: u.x, y: u.y };
  setupPlayerOptions();
  return u;
}
function applyShot(shot) {
  if (shot === 'cover') {
    mapIndex = 0;
    state = createBattle(0, 7, 'normal');
    place('Bram', 5, 5); place('Wren', 4, 4); place('Sola', 3, 6, 19);
    place('Miren', 4, 6); place('Fenn', 6, 6, 21);
    place('Ghor', 7, 4, 29); place('Vex', 6, 3, 18); place('Odile', 8, 5);
    place('Sable', 9, 3); place('Rook', 7, 7, 22);
    state.units.find((u) => u.name === 'Bram').shield = 12;
    state.units.find((u) => u.name === 'Fenn').poison = 1;
    state.log.push('Bram raises a Shield Wall over the bridge.');
    state.log.push('Vex poisons Fenn. Poison bites for 4 a round.');
    state.log.push('Wren draws on Ghor across the ford. Check the forecast.');
    const wren = setActive('Wren', 3);
    pending = { defender: state.units.find((u) => u.name === 'Ghor'), abilityMode: false };
    inspect = pending.defender;
    reachable = reachableTiles(state, wren);
    targets = targetsFrom(state, wren, wren.x, wren.y);
    busy = true;
    refreshPanel();
  } else if (shot === 'nova') {
    mapIndex = 1;
    state = createBattle(1, 11, 'normal');
    place('Bram', 5, 4, 28); place('Wren', 4, 2); place('Sola', 5, 5);
    place('Miren', 4, 6, 22); place('Fenn', 6, 3, 20);
    place('Ghor', 7, 4, 31); place('Vex', 7, 5, 16); place('Odile', 8, 4);
    place('Sable', 9, 4); place('Rook', 7, 3, 19); place('Maw', 8, 2);
    state.units.find((u) => u.name === 'Ghor').shield = 8;
    state.log.push('The ambush closes in around the fort.');
    state.log.push('Three foes bunch up. Sola has Ember Nova ready.');
    const sola = setActive('Sola', 4);
    abilityArmed = true;
    novaPreview = [{ x: 7, y: 4 }, { x: 6, y: 4 }, { x: 8, y: 4 }, { x: 7, y: 3 }, { x: 7, y: 5 }];
    reachable = reachableTiles(state, sola);
    targets = targetsFrom(state, sola, sola.x, sola.y);
    busy = true;
    refreshPanel();
  } else if (shot === 'victory') {
    mapIndex = 2;
    state = createBattle(2, 20261213, 'normal');
    place('Bram', 5, 3, 24); place('Wren', 4, 4, 18); place('Sola', 7, 4, 15);
    place('Miren', 6, 5, 21); place('Fenn', 6, 3, 12);
    for (const u of state.units) if (u.side === 'enemy') { u.alive = false; u.hp = 0; }
    state.round = 9;
    state.stats = { dealtPlayer: 214, dealtEnemy: 96, killsPlayer: 8, killsEnemy: 0, misses: 5, heals: 39 };
    state.log.push('Kharv falls. The bastion banner comes down.');
    inspect = state.units.find((u) => u.name === 'Bram');
    state.over = true;
    state.winner = 'player';
    busy = true;
    refreshPanel();
    const overlay = $('overlay');
    overlay.innerHTML = endHtml(state, true);
    overlay.classList.remove('hidden');
  } else if (shot === 'help') {
    mapIndex = 1;
    state = createBattle(1, 11, 'normal');
    state.log.push('Thornwood. Forest cover everywhere.');
    inspect = active();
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
      state, reachable, targets, healTargets, hover, cursor, floaters,
      animPos, activeId: active() ? active().id : null,
      threat, novaPreview, path: pathPreview,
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
