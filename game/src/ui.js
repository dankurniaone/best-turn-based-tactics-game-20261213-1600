// Emberfall Tactics side-panel and overlay markup: unit card, damage
// forecast, turn order chips, help sheet, campaign menu, end screen.
import { CLASSES, MAPS, TERRAIN } from './classes.js';
import { forecast } from './engine.js';

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]
));

export function initiativeHtml(state) {
  return state.order.map((id, i) => {
    const u = state.units.find((unit) => unit.id === id);
    if (!u) return '';
    const c = CLASSES[u.cls];
    const cls = ['turn-chip', u.side, i === state.turnIndex ? 'active' : '', i < state.turnIndex || !u.alive ? 'done' : ''].join(' ');
    return `<div class="${cls}" title="${esc(u.name)} the ${c.title}">
      <div class="face" style="background:${c.color}">${c.glyph}</div>
      <div class="who"><b>${esc(u.name)}</b><small>${u.alive ? u.hp + ' HP' : 'fallen'}</small></div>
    </div>`;
  }).join('');
}

export function scoreHtml(state) {
  const p = state.units.filter((u) => u.alive && u.side === 'player').length;
  const e = state.units.filter((u) => u.alive && u.side === 'enemy').length;
  return `<span class="p">YOU ${p}</span> vs <span class="e">${e} FOES</span>`;
}

function statusLine(unit) {
  const bits = [];
  if (unit.poison > 0) bits.push(`Poisoned (${unit.poison} rounds, -4 HP)`);
  if (unit.stun > 0) bits.push('Stunned: loses next turn');
  if (unit.shield > 0) bits.push(`Shield ${unit.shield}`);
  if (unit.cooldownLeft > 0) bits.push(`${CLASSES[unit.cls].ability} ready in ${unit.cooldownLeft}`);
  return bits.join(' · ');
}

export function unitCardHtml(state, unit) {
  if (!unit) return '<p>No unit selected.</p>';
  const c = CLASSES[unit.cls];
  const ground = TERRAIN[state.rows[unit.y][unit.x]];
  const range = unit.range[0] === unit.range[1] ? `${unit.range[0]}` : `${unit.range[0]}-${unit.range[1]}`;
  return `
    <div class="head">
      <div class="face" style="background:${c.color}">${c.glyph}</div>
      <div><h2>${esc(unit.name)}</h2><div class="cls">${c.title} · on ${ground.name}</div></div>
      <div class="side-tag ${unit.side}">${unit.side === 'player' ? 'YOUR SQUAD' : 'ENEMY'}</div>
    </div>
    <div class="hpbar ${unit.side}"><i style="width:${Math.max(0, unit.hp / unit.maxHp * 100)}%"></i>
      <b>${unit.hp} / ${unit.maxHp} HP${unit.shield ? ' · shield ' + unit.shield : ''}</b></div>
    <div class="stat-grid">
      <div class="stat"><small>ATTACK</small><b>${unit.atk}</b></div>
      <div class="stat"><small>DEFENCE</small><b>${unit.def}</b></div>
      <div class="stat"><small>MOVE</small><b>${unit.move}</b></div>
      <div class="stat"><small>RANGE</small><b>${range}</b></div>
      <div class="stat"><small>SPEED</small><b>${unit.speed}</b></div>
    </div>
    <p class="blurb"><b>${c.ability}.</b> ${c.blurb}</p>
    <div class="status-line">${esc(statusLine(unit))}</div>`;
}

export function forecastHtml(state, attacker, defender, abilityMode) {
  const piercing = abilityMode && CLASSES[attacker.cls].ability === 'Piercing Shot';
  const fc = forecast(state, attacker, defender, { piercing });
  const ability = abilityMode ? CLASSES[attacker.cls].ability : 'Attack';
  const counter = fc.counter
    ? `${fc.counter.dmgMin}-${fc.counter.dmgMax} dmg · ${fc.counter.hit}%`
    : 'none (out of their range)';
  const notes = [fc.coverNote, fc.hillNote].filter(Boolean).join(' · ');
  return `
    <h3>${ability.toUpperCase()} FORECAST${fc.lethal ? ' · CAN KILL' : ''}</h3>
    <div class="forecast">
      <div class="side"><b>${esc(attacker.name)}</b><small>${CLASSES[attacker.cls].title} · ${attacker.hp} HP</small></div>
      <div class="vs">⚔</div>
      <div class="side"><b>${esc(defender.name)}</b><small>${CLASSES[defender.cls].title} · ${defender.hp} HP</small></div>
    </div>
    <div class="forecast-nums">
      <div><small>HIT CHANCE</small><b>${fc.hit}%</b></div>
      <div><small>DAMAGE</small><b>${fc.dmgMin}-${fc.dmgMax}</b></div>
      <div><small>CRIT</small><b>${fc.crit}%</b></div>
    </div>
    <p style="margin-top:8px">Counter: <b>${counter}</b>. Ground: ${esc(notes)}.</p>
    <button id="btn-strike">${abilityMode ? 'USE ' + ability.toUpperCase() : 'STRIKE'} ▸</button>
    <button id="btn-cancel-target">Back (Esc)</button>`;
}

export function hintHtml(title, body) {
  return `<h3>${esc(title)}</h3><p>${body}</p>`;
}

export function menuHtml(unlocked) {
  const cards = MAPS.map((map, i) => `
    <button class="map-card" data-map="${i}">
      <b>${esc(map.name)}</b>
      <p>${esc(map.objective)}.</p>
      <div class="foes">${map.enemy.length} foes${map.wave ? ' + reinforcements' : ''}${i < unlocked ? ' · cleared ✓' : ''}</div>
    </button>`).join('');
  return `<div class="sheet">
    <h1>EMBERFALL <span>TACTICS</span></h1>
    <p class="sub">Five heroes, three maps, one burning sky. Units act in speed order.
    Move on the blue tiles, check the forecast, then strike. Forest hides you, hills
    stretch a bow, forts patch wounds, and the river only crosses at the bridge.</p>
    <div class="map-cards">${cards}</div>
    <div class="btn-row">
      <button class="big-btn" data-map="0">START CAMPAIGN ▸</button>
      <button class="ghost-btn" id="menu-help">HOW TO PLAY</button>
    </div>
    <p class="sub" style="margin-top:14px">Mouse or keyboard: arrows move the cursor, Enter confirms,
    E ends the turn, U undoes a move, H opens help, M mutes.</p>
  </div>`;
}

export function helpHtml() {
  const rows = Object.values(CLASSES).map((c) => `<tr>
    <td><b style="color:${c.color}">${c.glyph}</b> ${c.title}</td>
    <td>${c.hp}</td><td>${c.atk}</td><td>${c.move}</td>
    <td>${c.range[0] === c.range[1] ? c.range[0] : c.range[0] + '-' + c.range[1]}</td>
    <td>${c.ability}</td></tr>`).join('');
  return `<div class="sheet">
    <h2>How to play</h2>
    <div class="help-grid">
      <div><b>Turn order.</b> Everyone acts once per round, fastest first. The strip on top shows who is next.</div>
      <div><b>Move, then act.</b> Blue tiles are reachable. Red rings are enemies in range. Undo takes a move back.</div>
      <div><b>Forecast first.</b> Clicking a foe shows hit chance, damage, crit and the counter before you commit.</div>
      <div><b>Terrain.</b> Forest: -25% to be hit. Hill: +1 range, +15% hit. Fort: heal 6, +3 defence. River: blocked.</div>
      <div><b>Status.</b> Poison ticks 4 a round, stun eats a turn, shields soak damage before HP.</div>
      <div><b>Abilities.</b> Each class has one, on a cooldown. The cleric mends and cleanses every turn.</div>
      <div><b>Enemy brain.</b> Foes focus your healer, take kills, hold cover, heal their own and retreat when hurt.</div>
      <div><b>Emberfall.</b> Past round 20 embers rain for 3 damage a round, so no battle stalls forever.</div>
    </div>
    <table class="class-table">
      <tr><th>CLASS</th><th>HP</th><th>ATK</th><th>MOVE</th><th>RANGE</th><th>ABILITY</th></tr>
      ${rows}
    </table>
    <div class="btn-row"><button class="big-btn" id="help-close">BACK TO BATTLE ▸</button></div>
  </div>`;
}

export function endHtml(state, campaignDone) {
  const won = state.winner === 'player';
  const survivors = state.units.filter((u) => u.alive && u.side === 'player').length;
  const title = won
    ? (campaignDone ? 'THE SKY CLEARS' : 'VICTORY')
    : 'THE SQUAD FALLS';
  const body = won
    ? (campaignDone
      ? 'Kharv is down, the bastion is yours, and the embers finally cool. Campaign complete.'
      : `${state.map.name} is yours. The squad marches on.`)
    : 'The embers take another banner. Rework the plan: hold cover, kill their healer first, spread out against nova.';
  return `<div class="sheet">
    <h1>${title}</h1>
    <p class="sub">${body}</p>
    <div class="end-stats">
      <div><small>ROUNDS</small><b>${state.round}</b></div>
      <div><small>SURVIVORS</small><b>${survivors}/5</b></div>
      <div><small>DAMAGE DEALT</small><b>${state.stats.dealtPlayer}</b></div>
      <div><small>FOES FELLED</small><b>${state.stats.killsPlayer}</b></div>
    </div>
    <p class="sub">Damage taken ${state.stats.dealtEnemy} · misses ${state.stats.misses} ·
    healing done ${state.stats.heals} · seed ${state.seed} · ${state.difficulty}</p>
    <div class="btn-row">
      ${won && !campaignDone ? '<button class="big-btn" id="end-next">NEXT MAP ▸</button>' : ''}
      <button class="${won && !campaignDone ? 'ghost-btn' : 'big-btn'}" id="end-retry">PLAY AGAIN</button>
      <button class="ghost-btn" id="end-menu">CAMPAIGN MAPS</button>
    </div>
  </div>`;
}
