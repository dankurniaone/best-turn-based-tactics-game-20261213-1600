// Bellwarden panel HTML: turn order, unit card, exact forecast, help, endings.
import { KINDS, MAPS } from './data.js';
import { boss, foes, integrity, integrityMax, telegraphAt, terrainAt, wardens } from './engine.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function turnOrderHtml(state, selectedId) {
  const chips = wardens(state).map((w) => {
    const cls = ['chip-unit', w.alive ? '' : 'dead', w.acted ? 'done' : '', w.id === selectedId ? 'active' : ''].join(' ');
    return `<div class="${cls}" style="--c:${KINDS[w.kind].color}"><b>${esc(w.name)}</b><span>${w.alive ? `${w.hp} HP` : 'down'}${w.acted && w.alive ? ' · done' : ''}</span></div>`;
  }).join('');
  const b = boss(state);
  return `${chips}<div class="chip-unit foe"><b>⚠ ${esc(b.name)}</b><span>${Math.max(0, b.hp)} HP · hits in red</span></div>`;
}

export function scoreHtml(state) {
  const city = integrity(state), cityMax = integrityMax(state);
  return `<div class="score-box"><span>CITY</span><b>${city}/${cityMax}</b>
    <div class="bar"><i style="width:${cityMax ? (city / cityMax) * 100 : 0}%"></i></div></div>
    <div class="score-box"><span>FOES</span><b>${foes(state).length}</b></div>`;
}

export function unitCardHtml(state, unit) {
  if (!unit) return '<div class="card empty">Click a warden. Red tiles land when you end the round.</div>';
  const k = KINDS[unit.kind];
  const ground = terrainAt(state, unit.x, unit.y);
  const danger = telegraphAt(state, unit.x, unit.y).reduce((s, t) => s + t.dmg, 0);
  return `<div class="card">
    <div class="card-head"><span class="badge" style="background:${k.color}">${esc(k.label[0])}</span>
      <div><h2>${esc(unit.name)}</h2><p>${esc(k.label)} · on ${esc(ground.name)}${unit.shield ? ` · ⛨${unit.shield}` : ''}</p></div>
      <span class="side ${unit.side}">${unit.side === 'player' ? 'WARDEN' : 'FOE'}</span></div>
    <div class="hpbar"><i style="width:${(unit.hp / unit.max) * 100}%;background:${unit.side === 'player' ? '#38d6c4' : '#ff5252'}"></i>
      <span>${unit.hp} / ${unit.max} HP</span></div>
    <div class="stats">
      <div><span>WEAPON</span><b>${unit.dmg} dmg</b></div>
      <div><span>MOVE</span><b>${unit.move}</b></div>
      <div><span>RANGE</span><b>${unit.min}–${unit.maxRange}</b></div>
      <div><span>SHOVE</span><b>${unit.push > 0 ? `push ${unit.push}` : unit.push < 0 ? `drag ${-unit.push}` : '—'}</b></div>
    </div>
    <p class="blurb"><b>${esc(k.weapon)}.</b> ${esc(k.blurb)}</p>
    ${k.abilityText ? `<p class="blurb ability"><b>${esc(k.ability)}${unit.cooldown ? ` (ready in ${unit.cooldown})` : ' ready'}.</b> ${esc(k.abilityText)}</p>` : ''}
    ${danger ? `<p class="danger">⚠ Standing in the red: takes ${danger} when the round ends.</p>` : ''}
  </div>`;
}

export function forecastHtml(state, attacker, target, forecast) {
  const k = KINDS[attacker.kind];
  return `<div class="forecast">
    <h3>EXACT FORECAST — no dice</h3>
    <div class="vs"><div><b>${esc(attacker.name)}</b><span>${esc(k.weapon)}</span></div>
      <div class="vs-x">➜</div>
      <div><b>${esc(target.name)}</b><span>${target.hp} HP</span></div></div>
    <div class="stats big">
      <div><span>DAMAGE</span><b>${forecast.total}</b></div>
      <div><span>DIRECT</span><b>${forecast.direct}</b></div>
      <div><span>SHOVE</span><b>${forecast.extra ? `+${forecast.extra}` : '0'}</b></div>
      <div><span>RESULT</span><b>${forecast.kills ? 'SINKS IT' : `${target.hp - forecast.total} HP left`}</b></div>
    </div>
    <p class="blurb">${esc(forecast.pushText)}.${forecast.cover ? ' Rubble cover cuts 1.' : ''}
      ${forecast.inRed ? ' It lands in another foe\'s red and takes that hit too.' : ''}</p>
    <button id="btn-strike" class="strike">STRIKE ▸</button>
    <button id="btn-back" class="back">Back (Esc)</button>
  </div>`;
}

export function hintHtml(state, selected, abilityArmed) {
  if (state.over) return '<div class="hint">The harbor decides. Pick another map above.</div>';
  if (abilityArmed && selected) return `<div class="hint armed">${esc(KINDS[selected.kind].ability)} armed. Click a target tile. Esc cancels.</div>`;
  if (!selected) return '<div class="hint">Your round. Click any warden who has not acted. <b>Red tiles</b> are enemy attacks that land at round end — step out, or shove the attacker\'s friends in.</div>';
  const bits = [];
  if (!selected.moved) bits.push('click a teal tile to move');
  if (!selected.acted) bits.push('click a ringed foe to preview the exact hit');
  if (selected.moved && selected.acted) bits.push('done — pick the next warden');
  return `<div class="hint"><b>${esc(selected.name)}</b>: ${bits.join(', ')}. Undo and Wait are below.</div>`;
}

export function helpHtml() {
  return `<div class="sheet">
    <h1>How Bellwarden works</h1>
    <p class="lede">A Leviathan is eating the harbor. You command four warden machines.
    Kill it before the buildings, or your wardens, run out.</p>
    <div class="cols">
      <div><h3>1 · Read the red</h3><p>Every foe paints its attack in red before you move.
      Those tiles land exactly as shown when you end the round. They hit foes and
      buildings too, so a good shove turns an enemy attack into your weapon.</p></div>
      <div><h3>2 · Move, then act</h3><p>Each warden moves once and acts once, in any order.
      Click a teal tile to move, a ringed foe to see the exact forecast. There are no dice:
      the number shown is the number dealt.</p></div>
      <div><h3>3 · Shove everything</h3><p>Weapons push or drag. Walls and buildings add
      2 collision damage. Harbor water adds 3, then 1 a round. Rubble cover cuts 1.
      Piers give ranged wardens +1 range.</p></div>
      <div><h3>4 · Mind the tide</h3><p>From round 4 the tide takes a row each round.
      The blue row is next. Reinforcements crawl out on rounds 3 and 6.
      Abilities recharge in 3 rounds.</p></div>
    </div>
    <p class="keys">Mouse plays everything. Keys: arrows/WASD move the cursor, Enter confirms,
    Tab next warden, Space wait, E end round, U undo move, H help, M sound.</p>
    <button id="btn-close-overlay" class="strike">BACK TO THE HARBOR</button>
  </div>`;
}

export function menuHtml(unlocked) {
  const cards = MAPS.map((m, i) => `
    <button class="map-card" data-map="${i}" ${i > unlocked ? 'disabled' : ''}>
      <b>${esc(m.name)}</b><span>${esc(m.objective)}</span>
      <em>${i > unlocked ? 'Win the map before this one' : 'Play'}</em>
    </button>`).join('');
  return `<div class="sheet">
    <h1>Bellwarden</h1>
    <p class="lede">Four warden machines. One Leviathan with the harbor bell in its teeth.
    Every enemy attack is painted red before it lands. Shove the sea back.</p>
    <div class="map-row">${cards}</div>
    <p class="keys">Turn-based tactics: grid, move and range, turn order, exact forecasts, a map that ends.</p>
  </div>`;
}

export function endHtml(state, hasNext) {
  const won = state.winner === 'player';
  const s = state.stats;
  return `<div class="sheet end">
    <h1>${won ? 'THE BELL RINGS AGAIN' : 'THE HARBOR GOES QUIET'}</h1>
    <p class="lede">${won
      ? `${esc(state.map.name)} is safe. City integrity ${integrity(state)}/${integrityMax(state)} after ${state.round} rounds.`
      : `The Leviathan keeps the bell. It had ${Math.max(0, boss(state).hp)} HP left.`}</p>
    <div class="stats big">
      <div><span>DAMAGE DEALT</span><b>${s.dealt}</b></div>
      <div><span>SHOVES</span><b>${s.pushes}</b></div>
      <div><span>INTO THE WATER</span><b>${s.drowned}</b></div>
      <div><span>BUILDINGS LOST</span><b>${s.buildingsLost}</b></div>
      <div><span>MENDED</span><b>${s.healed}</b></div>
      <div><span>ROUNDS</span><b>${state.round}</b></div>
    </div>
    <div class="end-row">
      ${won && hasNext ? '<button id="btn-next-map" class="strike">NEXT MAP ▸</button>' : ''}
      <button id="btn-retry" class="strike">${won ? 'PLAY AGAIN' : 'TRY AGAIN'}</button>
      <button id="btn-menu2" class="back">Maps</button>
    </div>
  </div>`;
}
