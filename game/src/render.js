// Bellwarden canvas art: harbor at dusk, distinct silhouettes per class,
// red telegraphs that never hide the board. Drawing only, no rules.
import { GRID_H, GRID_W, KINDS } from './data.js';
import { buildingAt, key, telegraphAt, terrainAt, tilesOf } from './engine.js';

export const CELL = 72;
export const BOARD_W = GRID_W * CELL;
export const BOARD_H = GRID_H * CELL;

const px = (v) => v * CELL;

function tileBase(ctx, state, x, y, now) {
  const ch = state.terrain[y][x];
  const X = px(x), Y = px(y);
  const alt = (x + y) % 2 === 0;
  if (ch === '~') {
    const g = ctx.createLinearGradient(X, Y, X, Y + CELL);
    g.addColorStop(0, '#0d4a63'); g.addColorStop(1, '#072f45');
    ctx.fillStyle = g; ctx.fillRect(X, Y, CELL, CELL);
    ctx.strokeStyle = 'rgba(140,220,255,.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = Y + 16 + i * 20 + Math.sin(now / 700 + x + i) * 2;
      ctx.beginPath();
      for (let s = 0; s <= 4; s++) {
        const wx = X + 8 + s * 14;
        const yy = wy + Math.sin(now / 500 + s * 1.4 + x) * 2.5;
        if (s === 0) ctx.moveTo(wx, yy); else ctx.lineTo(wx, yy);
      }
      ctx.stroke();
    }
    return;
  }
  ctx.fillStyle = ch === ',' ? (alt ? '#5c5340' : '#544b39')
    : ch === 'r' ? (alt ? '#4a4640' : '#423e38')
    : ch === 'p' ? (alt ? '#6b4e2e' : '#62472a')
    : (alt ? '#4b5b63' : '#43525b');
  ctx.fillRect(X, Y, CELL, CELL);
  ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 1;
  ctx.strokeRect(X + 0.5, Y + 0.5, CELL - 1, CELL - 1);
  if (ch === 'p') {
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 3;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(X, Y + i * 18); ctx.lineTo(X + CELL, Y + i * 18); ctx.stroke();
    }
  }
  if (ch === 'r') {
    ctx.fillStyle = '#6e675c';
    for (const [ox, oy, r] of [[16, 50, 9], [34, 56, 12], [54, 48, 8], [46, 30, 6]]) {
      ctx.beginPath(); ctx.arc(X + ox, Y + oy, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#857d6f';
    ctx.beginPath(); ctx.arc(X + 30, Y + 52, 7, 0, Math.PI * 2); ctx.fill();
  }
  if (ch === ',') {
    ctx.fillStyle = 'rgba(255,214,150,.14)';
    ctx.beginPath(); ctx.arc(X + CELL / 2, Y + CELL / 2, 4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBuilding(ctx, b) {
  const X = px(b.x), Y = px(b.y);
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(X + 36, Y + 64, 30, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8dcc3'; ctx.fillRect(X + 12, Y + 26, 48, 38);
  ctx.fillStyle = '#c9b892'; ctx.fillRect(X + 12, Y + 26, 10, 38);
  ctx.fillStyle = '#a63d40';
  ctx.beginPath();
  ctx.moveTo(X + 6, Y + 28); ctx.lineTo(X + 36, Y + 8); ctx.lineTo(X + 66, Y + 28);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(X + 20, Y + 36, 9, 11); ctx.fillRect(X + 43, Y + 36, 9, 11);
  ctx.fillStyle = '#5b4636'; ctx.fillRect(X + 32, Y + 48, 9, 16);
  // HP bar
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(X + 10, Y + 2, 52, 7);
  ctx.fillStyle = b.hp > b.max / 3 ? '#6ee7a0' : '#ff6b6b';
  ctx.fillRect(X + 11, Y + 3, 50 * (b.hp / b.max), 5);
}

function drawTelegraph(ctx, state, now) {
  const pulse = 0.32 + Math.sin(now / 260) * 0.1;
  for (const tele of state.telegraphs) {
    for (const t of tele.tiles) {
      const X = px(t.x), Y = px(t.y);
      ctx.fillStyle = `rgba(229,56,59,${pulse})`;
      ctx.fillRect(X + 2, Y + 2, CELL - 4, CELL - 4);
      ctx.strokeStyle = 'rgba(255,90,90,.95)'; ctx.lineWidth = 3;
      ctx.strokeRect(X + 3, Y + 3, CELL - 6, CELL - 6);
      ctx.strokeStyle = 'rgba(255,120,120,.5)'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(X + 6, Y + CELL - 6); ctx.lineTo(X + CELL - 6, Y + 6);
      ctx.stroke();
    }
    const first = tele.tiles[0];
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`⚠${tele.dmg}`, px(first.x) + 36, px(first.y) + 22);
  }
}

function shadow(ctx, cx, cy, rx) {
  ctx.fillStyle = 'rgba(0,0,0,.38)';
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, rx * 0.28, 0, 0, Math.PI * 2); ctx.fill();
}

function drawWarden(ctx, u, now) {
  const k = KINDS[u.kind];
  const cx = px(u.x) + 36, cy = px(u.y) + 40 + Math.sin(now / 600 + u.id) * 1.5;
  shadow(ctx, cx, px(u.y) + 64, 24);
  ctx.lineJoin = 'round';
  if (u.kind === 'bulwark') {
    ctx.fillStyle = k.dark;
    ctx.beginPath();
    ctx.moveTo(cx - 24, cy + 22); ctx.lineTo(cx - 18, cy - 18); ctx.lineTo(cx + 18, cy - 18); ctx.lineTo(cx + 24, cy + 22);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = k.color; ctx.fillRect(cx - 15, cy - 14, 30, 30);
    ctx.fillStyle = '#fff3d6'; ctx.fillRect(cx - 15, cy - 14, 30, 7);
    ctx.fillStyle = '#24303a'; ctx.fillRect(cx - 8, cy - 4, 16, 6);
    ctx.strokeStyle = '#d9e6ee'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(cx + 20, cy - 22); ctx.lineTo(cx + 20, cy + 14); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 20, cy + 16, 8, 0, Math.PI); ctx.stroke();
  } else if (u.kind === 'lancer') {
    ctx.fillStyle = k.dark;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 26); ctx.lineTo(cx + 15, cy + 22); ctx.lineTo(cx - 15, cy + 22);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = k.color;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 20); ctx.lineTo(cx + 10, cy + 18); ctx.lineTo(cx - 10, cy + 18);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#eafffb'; ctx.beginPath(); ctx.arc(cx, cy - 12, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#eafffb'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx - 20, cy + 20); ctx.lineTo(cx + 26, cy - 26); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(cx + 26, cy - 26); ctx.lineTo(cx + 16, cy - 24); ctx.lineTo(cx + 24, cy - 15);
    ctx.closePath(); ctx.fill();
  } else if (u.kind === 'mortar') {
    ctx.fillStyle = k.dark;
    ctx.beginPath(); ctx.arc(cx, cy + 6, 23, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - 23, cy + 6, 46, 16);
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.arc(cx, cy + 4, 18, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#3a2a24';
    ctx.save(); ctx.translate(cx + 6, cy - 16); ctx.rotate(-0.5);
    ctx.fillRect(-7, -20, 14, 24);
    ctx.fillStyle = '#17110e'; ctx.beginPath(); ctx.ellipse(0, -20, 7, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#fff1e6'; ctx.beginPath(); ctx.arc(cx - 8, cy - 2, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#24303a'; ctx.beginPath(); ctx.arc(cx + 22, cy + 22, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx - 22, cy + 22, 7, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = k.dark;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 27); ctx.lineTo(cx + 19, cy + 4); ctx.lineTo(cx, cy + 24); ctx.lineTo(cx - 19, cy + 4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = k.color;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 20); ctx.lineTo(cx + 13, cy + 3); ctx.lineTo(cx, cy + 18); ctx.lineTo(cx - 13, cy + 3);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#eaf6ff'; ctx.beginPath(); ctx.arc(cx, cy - 9, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#bfe6ff'; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 18, cy + 18);
    ctx.quadraticCurveTo(cx - 4, cy + 8, cx + 8, cy + 16);
    ctx.quadraticCurveTo(cx + 16, cy + 21, cx + 22, cy + 12);
    ctx.stroke();
  }
}

function drawFoe(ctx, u, now) {
  const k = KINDS[u.kind];
  if (u.boss) return drawLeviathan(ctx, u, now);
  const cx = px(u.x) + 36, cy = px(u.y) + 42 + Math.sin(now / 420 + u.id * 2) * 2;
  shadow(ctx, cx, px(u.y) + 64, 22);
  if (u.kind === 'skitter') {
    ctx.strokeStyle = k.dark; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + s * 12, cy + i * 6 - 4);
      ctx.lineTo(cx + s * 27, cy + i * 8 - 8);
      ctx.lineTo(cx + s * 30, cy + 18);
      ctx.stroke();
    }
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.ellipse(cx, cy, 19, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = k.dark;
    ctx.beginPath(); ctx.arc(cx - 20, cy - 12, 8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 20, cy - 12, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(cx - 6, cy - 5, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 6, cy - 5, 3.4, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = k.dark;
    ctx.beginPath(); ctx.ellipse(cx, cy + 6, 20, 17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.ellipse(cx, cy + 2, 16, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = k.dark; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx + 8, cy - 8); ctx.quadraticCurveTo(cx + 24, cy - 22, cx + 18, cy - 30); ctx.stroke();
    ctx.fillStyle = '#eaffd0'; ctx.beginPath(); ctx.arc(cx + 18, cy - 30, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(cx - 5, cy - 3, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 6, cy - 3, 3.4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawLeviathan(ctx, u, now) {
  const X = px(u.x), Y = px(u.y);
  const bob = Math.sin(now / 800) * 3;
  shadow(ctx, X + 72, Y + 138, 62);
  // coiled body
  ctx.fillStyle = '#14524a';
  ctx.beginPath(); ctx.ellipse(X + 72, Y + 104 + bob, 64, 34, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1f7a6d';
  ctx.beginPath(); ctx.ellipse(X + 72, Y + 96 + bob, 56, 29, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,180,160,.35)'; ctx.lineWidth = 3;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.arc(X + 72 + i * 22, Y + 98 + bob, 17, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }
  // dorsal spikes
  ctx.fillStyle = '#e8dcc3';
  for (let i = 0; i < 5; i++) {
    const sx = X + 30 + i * 21, sy = Y + 74 + bob + Math.abs(i - 2) * 5;
    ctx.beginPath();
    ctx.moveTo(sx - 8, sy); ctx.lineTo(sx, sy - 24); ctx.lineTo(sx + 8, sy);
    ctx.closePath(); ctx.fill();
  }
  // neck and head
  ctx.strokeStyle = '#1f7a6d'; ctx.lineWidth = 34; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(X + 52, Y + 92 + bob);
  ctx.quadraticCurveTo(X + 34, Y + 44 + bob, X + 62, Y + 30 + bob);
  ctx.stroke();
  ctx.fillStyle = '#2a9d8f';
  ctx.beginPath(); ctx.ellipse(X + 84, Y + 30 + bob, 34, 22, -0.12, 0, Math.PI * 2); ctx.fill();
  // jaw and teeth
  ctx.fillStyle = '#14524a';
  ctx.beginPath(); ctx.ellipse(X + 88, Y + 46 + bob, 28, 10, 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff6e0';
  for (let i = 0; i < 6; i++) {
    const tx = X + 66 + i * 9;
    ctx.beginPath();
    ctx.moveTo(tx, Y + 42 + bob); ctx.lineTo(tx + 4, Y + 54 + bob); ctx.lineTo(tx + 8, Y + 42 + bob);
    ctx.closePath(); ctx.fill();
  }
  // eye and bell in its teeth
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(X + 76, Y + 22 + bob, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#17110e'; ctx.beginPath(); ctx.arc(X + 78, Y + 22 + bob, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f4b942';
  ctx.beginPath();
  ctx.moveTo(X + 108, Y + 52 + bob); ctx.lineTo(X + 122, Y + 52 + bob);
  ctx.lineTo(X + 126, Y + 66 + bob); ctx.lineTo(X + 104, Y + 66 + bob);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(X + 115, Y + 69 + bob, 4, 0, Math.PI * 2); ctx.fill();
  // fins
  ctx.fillStyle = 'rgba(56,214,196,.75)';
  ctx.beginPath();
  ctx.moveTo(X + 16, Y + 96 + bob); ctx.lineTo(X - 8, Y + 74 + bob); ctx.lineTo(X + 10, Y + 118 + bob);
  ctx.closePath(); ctx.fill();
}

function drawUnitChrome(ctx, state, u, view) {
  const X = px(u.x), Y = px(u.y), W = px(u.w);
  const done = u.side === 'player' && (u.acted || !u.alive);
  if (view.selected && view.selected.id === u.id) {
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4;
    ctx.strokeRect(X + 3, Y + 3, W - 6, px(u.h) - 6);
  }
  if (view.pendingTarget && view.pendingTarget.id === u.id) {
    ctx.strokeStyle = '#ff5252'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(X + W / 2, Y + px(u.h) / 2, W / 2 - 4, 0, Math.PI * 2); ctx.stroke();
  }
  // HP bar with numbers, readable when shrunk
  const bw = u.boss ? W - 16 : 52;
  const bx = X + (W - bw) / 2, by = Y + px(u.h) - 13;
  ctx.fillStyle = 'rgba(5,10,16,.78)'; ctx.fillRect(bx - 2, by - 2, bw + 4, 13);
  ctx.fillStyle = u.side === 'player' ? '#38d6c4' : '#ff5252';
  ctx.fillRect(bx, by, bw * Math.max(0, u.hp / u.max), 9);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 10px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`${u.hp}`, X + W / 2, by + 9);
  // name
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(5,10,16,.65)';
  const label = u.boss ? u.name : u.name;
  const tw = ctx.measureText(label).width + 10;
  ctx.fillRect(X + W / 2 - tw / 2, Y + 2, tw, 15);
  ctx.fillStyle = done ? '#9fb3c8' : '#ffffff';
  ctx.fillText(label, X + W / 2, Y + 13.5);
  if (u.shield > 0) {
    ctx.fillStyle = '#7cc7ff'; ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(`⛨${u.shield}`, X + W - 14, Y + 30);
  }
  if (done && u.alive) {
    ctx.fillStyle = 'rgba(10,16,24,.45)';
    ctx.fillRect(X, Y, W, px(u.h));
  }
}

export function drawBoard(ctx, view, now) {
  const { state } = view;
  ctx.clearRect(0, 0, BOARD_W, BOARD_H);
  for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) tileBase(ctx, state, x, y, now);
  // next tide row warning
  const floodY = GRID_H - 2 - state.tide;
  if (state.round >= 4 && floodY > 0) {
    ctx.fillStyle = 'rgba(56,150,255,.20)';
    ctx.fillRect(0, px(floodY), BOARD_W, CELL);
    ctx.fillStyle = '#bfe6ff'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('🌊 tide takes this row next', 8, px(floodY) + 16);
  }
  drawTelegraph(ctx, state, now);
  for (const b of state.buildings.values()) drawBuilding(ctx, b);
  // move overlay: outline + dot, never a blanket
  if (view.reachable) {
    for (const node of view.reachable.values()) {
      if (view.selected && node.x === view.selected.x && node.y === view.selected.y) continue;
      const danger = telegraphAt(state, node.x, node.y).length > 0;
      ctx.strokeStyle = danger ? 'rgba(255,170,60,.8)' : 'rgba(94,234,212,.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px(node.x) + 5, px(node.y) + 5, CELL - 10, CELL - 10);
      ctx.fillStyle = danger ? '#ffb347' : '#5eead4';
      ctx.beginPath(); ctx.arc(px(node.x) + 36, px(node.y) + 36, 4.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (view.abilityTiles) {
    for (const t of view.abilityTiles) {
      ctx.fillStyle = 'rgba(255,150,60,.45)';
      ctx.fillRect(px(t.x) + 2, px(t.y) + 2, CELL - 4, CELL - 4);
      ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 3.5;
      ctx.strokeRect(px(t.x) + 4, px(t.y) + 4, CELL - 8, CELL - 8);
    }
  }
  if (view.path && view.path.length) {
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4; ctx.setLineDash([7, 6]);
    ctx.beginPath();
    view.path.forEach((p, i) => {
      const cx = px(p.x) + 36, cy = px(p.y) + 36;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  const sorted = [...state.units].filter((u) => u.alive).sort((a, b) => a.y - b.y);
  for (const u of sorted) {
    if (u.side === 'player') drawWarden(ctx, u, now); else drawFoe(ctx, u, now);
  }
  for (const u of sorted) drawUnitChrome(ctx, state, u, view);
  // target rings
  for (const t of view.targets || []) {
    ctx.strokeStyle = '#ff5252'; ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(px(t.x) + px(t.w) / 2, px(t.y) + px(t.h) / 2, px(t.w) / 2 - 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const t of view.healTargets || []) {
    ctx.strokeStyle = '#6ee7a0'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(px(t.x) + 36, px(t.y) + 36, 30, 0, Math.PI * 2); ctx.stroke();
  }
  if (view.hover) {
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2.5;
    ctx.strokeRect(px(view.hover.x) + 2, px(view.hover.y) + 2, CELL - 4, CELL - 4);
  }
  // floaters
  ctx.textAlign = 'center';
  for (const f of view.floaters || []) {
    if (f.age < 0 || !f.text) continue;
    const a = Math.max(0, 1 - f.age / 1400);
    ctx.globalAlpha = a;
    ctx.font = `bold ${f.big ? 26 : 19}px system-ui, sans-serif`;
    ctx.fillStyle = '#0b1220';
    ctx.fillText(f.text, px(f.x) + 37, px(f.y) + 24 - f.age / 28);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, px(f.x) + 36, px(f.y) + 23 - f.age / 28);
    ctx.globalAlpha = 1;
  }
  // dusk vignette
  const v = ctx.createLinearGradient(0, 0, 0, BOARD_H);
  v.addColorStop(0, 'rgba(255,150,80,.10)');
  v.addColorStop(0.5, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,10,24,.28)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, BOARD_W, BOARD_H);
}
export { key, tilesOf, terrainAt, buildingAt };
