// Night Freight UI: click crew, teal tile, ringed raider. Exact forecast,
// undo move, keyboard, map select, help, and ?shot= states for screenshots.
import {
  createGame, alive, unitAt, legalMoves, attackTargets, forecast, doMove,
  doAttack, doAbility, canAbility, abilityTargets, endRound, grade,
  cargoLeft, detachRound, effectiveRange, MAPS, W, H,
} from './engine.js';
import { draw, CELL, OX, OY } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
let mapIndex = Math.min(2, Math.max(0, Number(params.get('map') || 0)));
let difficulty = params.get('difficulty') === 'hard' ? 'hard' : 'normal';
let seed = Number(params.get('seed') || 7);
let s = createGame(mapIndex, seed, difficulty);
let selected = alive(s, 'crew')[0];
let hover = null;
let undoStack = [];
let abilityArmed = false;

function snapshot() {
  return JSON.stringify(s, (k, v) => (k === 'rand' ? undefined : v instanceof Map ? [...v] : v instanceof Set ? [...v] : v));
}
function restore(json) {
  const raw = JSON.parse(json);
  raw.crates = new Map(raw.crates);
  raw.lanterns = new Set(raw.lanterns);
  raw.rand = Math.random;
  s = raw;
  selected = alive(s, 'crew').find(u => !u.moved || !u.acted) || alive(s, 'crew')[0];
}

function render() {
  const ctx = $('board').getContext('2d');
  draw(ctx, s, { selected, cursor: hover });
  $('map-name').textContent = `Map ${mapIndex + 1} · ${s.map.name}`;
  $('round-label').textContent = s.over
    ? (s.winner === 'player' ? 'STATION REACHED' : 'TRAIN LOST')
    : `ROUND ${s.round} / ${s.map.station} · ${detachRound(s) ? '⚠ REAR CAR FALLS' : 'YOUR MOVE'}`;
  $('progress-bar').style.width = Math.min(100, (s.round - 1) / s.map.station * 100) + '%';
  $('btn-difficulty').textContent = difficulty.toUpperCase();

  const init = $('initiative');
  init.innerHTML = '';
  for (const u of s.units.filter(u => u.side === 'crew')) {
    const d = document.createElement('div');
    d.className = 'init-card' + (u === selected ? ' selected' : '') + (!u.alive ? ' dead' : u.moved && u.acted ? ' done' : '');
    d.style.borderTopColor = u.color; d.style.borderTopWidth = '5px';
    d.innerHTML = `<b>${u.name}</b><small>${u.title} · ${Math.max(0, u.hp)}/${u.maxHp} HP${u.cd ? ' · ability ' + u.cd : ''}</small>`;
    d.onclick = () => { if (u.alive) { selected = u; abilityArmed = false; render(); } };
    init.appendChild(d);
  }
  $('score-strip').innerHTML =
    `<div class="score-box"><small>ENGINE</small><b>${Math.max(0, s.engineHp)}/${s.engineMax}</b></div>` +
    `<div class="score-box"><small>RAIDERS</small><b>${alive(s, 'foe').length}</b></div>` +
    `<div class="score-box"><small>CARGO</small><b>${cargoLeft(s)}</b></div>` +
    `<div class="score-box"><small>CUTS LEFT</small><b>${s.cutCharges}</b></div>`;

  renderCard();
  renderAction();
  $('log').innerHTML = s.log.slice(-6).map(l => `<div>${l}</div>`).join('');
  const banner = $('banner');
  if (s.banner) { banner.textContent = s.banner; banner.classList.remove('hidden'); }
  else banner.classList.add('hidden');
  $('btn-ability').disabled = !selected || !canAbility(s, selected);
  $('btn-ability').textContent = selected?.ability
    ? `${selected.ability.toUpperCase()}${selected.kind === 'brakeman' ? ' (' + s.cutCharges + ')' : selected.cd ? ' · ' + selected.cd : ''}`
    : 'ABILITY';
  $('btn-undo').disabled = !undoStack.length;
  $('btn-wait').disabled = !selected || s.over;
  $('btn-end').disabled = s.over;
  if (s.over) showEnd();
}

function renderCard() {
  const u = hover && unitAt(s, hover.x, hover.y) ? unitAt(s, hover.x, hover.y) : selected;
  if (!u) { $('unit-card').innerHTML = '<h2>No crew standing</h2>'; return; }
  $('unit-card').innerHTML = `
    <h2 style="color:${u.color}">${u.name}</h2>
    <div class="sub">${u.title} · ${u.side === 'crew' ? 'your crew' : 'raider'} · ${u.weapon}</div>
    <div class="hpbar"><i style="width:${Math.max(0, u.hp) / u.maxHp * 100}%"></i></div>
    <div class="stats">
      <div class="stat"><small>HP</small><b>${Math.max(0, u.hp)}/${u.maxHp}</b></div>
      <div class="stat"><small>WEAPON</small><b>${u.dmg} dmg</b></div>
      <div class="stat"><small>MOVE</small><b>${u.move}</b></div>
      <div class="stat"><small>RANGE</small><b>${u.range > 1 ? '1–' + effectiveRange(s, u) : '1'}</b></div>
    </div>
    <p>${u.side === 'crew'
      ? `<b>${u.ability}.</b> ${u.abilityText}`
      : u.kind === 'sapper' ? 'Runs for the engine and plants charges. Kill him first.'
      : u.kind === 'brute' ? 'A wall of a man with a sledge. Shove him off or cut his car.'
      : 'Boards from the rear and works toward the engine. Cargo is fair game too.'}</p>`;
}

function renderAction() {
  const box = $('action-box');
  const target = hover ? unitAt(s, hover.x, hover.y) : null;
  if (s.over) {
    box.innerHTML = `<div class="kicker">RUN OVER</div><h3>${s.winner === 'player' ? 'The station lanterns rise ahead.' : 'The desert keeps the train.'}</h3><p>Grade ${grade(s)} · ${s.kills} raiders stopped · ${cargoLeft(s)} cargo delivered.</p>`;
    return;
  }
  if (abilityArmed && selected) {
    box.innerHTML = `<div class="kicker">ABILITY ARMED</div><h3>${selected.ability}</h3><p>${selected.kind === 'conductor' ? 'Click a hurt ally to rally them.' : selected.abilityText + ' Click ABILITY again to confirm.'}</p>`;
    return;
  }
  if (selected && target && target.side === 'foe' && attackTargets(s, selected).includes(target)) {
    const f = forecast(s, selected, target);
    box.innerHTML = `<div class="kicker">EXACT FORECAST — NO DICE</div>
      <h3>${selected.name} → ${target.name}</h3>
      <p><b>${f.dmg} damage</b>${f.cover ? ' (crate cover −1)' : ''}${f.shove ? ', then shoved one tile' : ''}.
      ${f.kills ? 'That kills him.' : `He survives on ${target.hp - f.dmg} HP.`} Click to strike.</p>`;
    return;
  }
  if (detachRound(s)) {
    box.innerHTML = `<div class="kicker">⚠ COUPLING FAILING</div><h3>The rear car falls at round end</h3>
      <p>Everyone standing on the red hatch drops with it, crew included. Raiders know it too and will run forward. Ike can cut it early instead.</p>`;
    return;
  }
  box.innerHTML = `<div class="kicker">YOUR MOVE</div><h3>${selected ? selected.name + ' is ready' : 'Pick a crew member'}</h3>
    <p>Click a teal tile to move, a ringed raider to see the forecast. Sappers run for the engine. Lanterns stretch ranged weapons. The rear car falls every third round.</p>`;
}

function pick(x, y) {
  if (s.over) return;
  const u = unitAt(s, x, y);
  if (abilityArmed && selected) {
    if (selected.kind === 'conductor' && u && abilityTargets(s, selected).includes(u)) {
      undoStack.push(snapshot());
      doAbility(s, selected, u); sfx.bell(); abilityArmed = false; afterAction(); return;
    }
    abilityArmed = false;
  }
  if (u && u.side === 'crew') { selected = u; render(); return; }
  if (!selected) return;
  if (u && u.side === 'foe' && attackTargets(s, selected).includes(u)) {
    undoStack.push(snapshot());
    doAttack(s, selected, u);
    (selected.range > 1 ? sfx.shot : sfx.clang)();
    afterAction(); return;
  }
  if (legalMoves(s, selected).some(m => m.x === x && m.y === y)) {
    undoStack.push(snapshot());
    doMove(s, selected, x, y); sfx.move(); render();
  }
}
function afterAction() {
  const next = alive(s, 'crew').find(u => !u.moved || !u.acted);
  if (selected && selected.moved && selected.acted && next) selected = next;
  render();
}

const canvas = $('board');
function cellFromEvent(e) {
  const r = canvas.getBoundingClientRect();
  const x = Math.floor(((e.clientX - r.left) * canvas.width / r.width - OX) / CELL);
  const y = Math.floor(((e.clientY - r.top) * canvas.height / r.height - OY) / CELL);
  return x >= 0 && x < W && y >= 0 && y < H ? { x, y } : null;
}
canvas.addEventListener('click', e => { const c = cellFromEvent(e); if (c) pick(c.x, c.y); });
canvas.addEventListener('mousemove', e => { hover = cellFromEvent(e); render(); });

$('btn-ability').onclick = () => {
  if (!selected || !canAbility(s, selected)) return;
  if (selected.kind === 'conductor' && !abilityArmed) { abilityArmed = true; render(); return; }
  undoStack.push(snapshot());
  const wasCut = selected.kind === 'brakeman';
  doAbility(s, selected);
  abilityArmed = false;
  (wasCut ? sfx.cut : sfx.bell)();
  afterAction();
};
$('btn-undo').onclick = () => { const j = undoStack.pop(); if (j) { restore(j); abilityArmed = false; render(); } };
$('btn-wait').onclick = () => { if (selected) { selected.moved = true; selected.acted = true; afterAction(); } };
$('btn-end').onclick = () => {
  undoStack = [];
  endRound(s);
  selected = alive(s, 'crew')[0] || null;
  if (s.banner) sfx.cut(); else sfx.hurt();
  if (s.over) (s.winner === 'player' ? sfx.win : sfx.lose)();
  render();
};
$('btn-sound').onclick = () => { setMuted(!isMuted()); $('btn-sound').textContent = isMuted() ? 'SOUND OFF' : 'SOUND ON'; };
$('btn-difficulty').onclick = () => { difficulty = difficulty === 'hard' ? 'normal' : 'hard'; restart(); };
$('btn-help').onclick = showHelp;
$('btn-menu').onclick = showMaps;

function restart() {
  s = createGame(mapIndex, seed, difficulty);
  selected = alive(s, 'crew')[0];
  undoStack = []; abilityArmed = false;
  $('overlay').classList.add('hidden');
  render();
}
function overlay(html) {
  const o = $('overlay');
  o.innerHTML = `<div class="sheet">${html}</div>`;
  o.classList.remove('hidden');
}
function showHelp() {
  overlay(`<h2>How to run the Night Freight</h2>
    <p><b>1. Hold the train.</b> Raiders board from the rear and work toward the engine. Sappers plant charges on it. Reach the station round with the engine alive.</p>
    <p><b>2. Cars fall.</b> Every third round the rearmost car tears loose at round end. The red hatch is the warning. Anyone standing there falls, crew included.</p>
    <p><b>3. Cut early.</b> Ike the Brakeman can sever the rear car on your terms, twice a run. Cargo on it is lost. Raiders on it are lost faster.</p>
    <p><b>4. Use the train.</b> Crates give cover against shots. Lanterns add +1 range. Ike shoves raiders off the side. Mara heals, Vera shoots down a whole car, Bo repairs the engine.</p>
    <p class="center">Keys: arrows move cursor, Enter picks, Tab next crew, Space waits, E ends round, U undoes, H help, M mute.</p>
    <button onclick="document.getElementById('overlay').classList.add('hidden')">BACK TO THE TRAIN</button>`);
}
function showMaps() {
  overlay(`<h2>Pick a run</h2>` + MAPS.map((m, i) =>
    `<p class="center"><button class="${i === mapIndex ? '' : 'ghost'}" data-map="${i}">MAP ${i + 1} · ${m.name.toUpperCase()} · ${m.station} ROUNDS</button></p>`).join(''));
  document.querySelectorAll('[data-map]').forEach(b => b.onclick = () => { mapIndex = Number(b.dataset.map); restart(); });
}
function showEnd() {
  if (!$('overlay').classList.contains('hidden')) return;
  const win = s.winner === 'player';
  overlay(`<h1>${win ? 'STATION REACHED' : 'TRAIN LOST'}</h1>
    <div class="big">${grade(s)}</div>
    <p class="center">${s.kills} raiders stopped · ${s.fell} fell from the train · ${cargoLeft(s)} cargo delivered · engine ${Math.max(0, s.engineHp)}/${s.engineMax} HP</p>
    <button id="again">RUN IT AGAIN</button><button class="ghost" id="maps2">MAPS</button>`);
  $('again').onclick = restart;
  $('maps2').onclick = showMaps;
}

document.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  hover = hover || { x: selected?.x ?? 10, y: selected?.y ?? 2 };
  if (k === 'arrowleft' || k === 'a') hover.x = Math.max(0, hover.x - 1);
  else if (k === 'arrowright' || k === 'd') hover.x = Math.min(W - 1, hover.x + 1);
  else if (k === 'arrowup' || k === 'w') hover.y = Math.max(0, hover.y - 1);
  else if (k === 'arrowdown' || k === 's') hover.y = Math.min(H - 1, hover.y + 1);
  else if (k === 'enter') { pick(hover.x, hover.y); return; }
  else if (k === 'tab') {
    e.preventDefault();
    const crew = alive(s, 'crew');
    selected = crew[(crew.indexOf(selected) + 1) % crew.length];
  }
  else if (k === ' ') { e.preventDefault(); $('btn-wait').click(); return; }
  else if (k === 'c') { $('btn-ability').click(); return; }
  else if (k === 'e') { $('btn-end').click(); return; }
  else if (k === 'u') { $('btn-undo').click(); return; }
  else if (k === 'h') { showHelp(); return; }
  else if (k === 'm') { $('btn-sound').click(); return; }
  else return;
  render();
});

// Screenshot states: real game states, arranged for the camera.
const shot = params.get('shot');
if (shot === 'cover' || shot === 'cut') {
  // Play two quiet rounds so waves board, then stage round 3, the falling car.
  s = createGame(0, seed, 'normal');
  const place = (kind, x, y, hp) => {
    const u = s.units.find(u => u.kind === kind && u.alive);
    if (u) { u.x = x; u.y = y; if (hp) u.hp = hp; }
    return u;
  };
  endRound(s); endRound(s); // now round 3, detach round, wave 2 aboard
  place('conductor', 9, 2); place('brakeman', 6, 1); place('sharpshooter', 8, 2); place('stoker', 10, 3);
  const foes = alive(s, 'foe');
  const spots = [[1, 2], [2, 1], [4, 2], [5, 3], [3, 4], [6, 4]];
  foes.forEach((f, i) => { if (spots[i]) { f.x = spots[i][0]; f.y = spots[i][1]; } });
  selected = s.units.find(u => u.kind === 'sharpshooter');
  const brute = foes.find(f => f.kind === 'brute') || foes[0];
  if (brute) { brute.x = 4; brute.y = 2; hover = { x: 4, y: 2 }; }
  s.log = ['Hooks clatter on the rear cars. More raiders board.',
    'Red hatch: the rear car falls at the end of this round. Get clear.',
    'Vera has a raider in her sights down the car.'];
  if (shot === 'cut') {
    const rearSpots = [[0, 1], [1, 2], [2, 3]];
    foes.slice(0, 3).forEach((f, i) => { f.x = rearSpots[i][0]; f.y = rearSpots[i][1]; });
    const ike = s.units.find(u => u.kind === 'brakeman');
    selected = ike;
    doAbility(s, ike);
    hover = { x: 4, y: 2 };
  }
} else if (shot === 'victory') {
  s = createGame(0, seed, 'normal');
  s.round = s.map.station; s.kills = 11; s.fell = 4; s.engineHp = 13;
  endRound(s);
  selected = alive(s, 'crew')[0];
} else if (shot === 'help') {
  render();
  showHelp();
}
render();
