// THORNVALE renderer: the board, terrain art, and unit silhouettes.
// Everything is drawn with canvas paths — no image files, no network.

import { COLS, ROWS, tileAt, key } from './engine.js';

export const TILE = 64;
export const BOARD_W = COLS * TILE;
export const BOARD_H = ROWS * TILE;

const GRASS = ['#93c26e', '#8fbe6a', '#96c572', '#90bf6b'];
const HERO = { main: '#2563eb', dark: '#1e40af', light: '#93c5fd' };
const FOE = { main: '#dc2626', dark: '#991b1b', light: '#fca5a5' };

function seeded(x, y, salt) {
  let n = (x * 374761393 + y * 668265263 + salt * 974711) | 0;
  n = (n ^ (n >> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >> 16)) >>> 0) / 4294967296;
}

function drawTerrain(ctx, game) {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const px = x * TILE, py = y * TILE;
      const t = tileAt(game, x, y);
      ctx.fillStyle = GRASS[Math.floor(seeded(x, y, 1) * GRASS.length)];
      ctx.fillRect(px, py, TILE, TILE);
      // grass flecks
      ctx.strokeStyle = 'rgba(46,90,32,0.35)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) {
        const gx = px + 8 + seeded(x, y, 10 + i) * 48;
        const gy = py + 10 + seeded(x, y, 20 + i) * 44;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx - 2, gy - 6);
        ctx.moveTo(gx + 3, gy);
        ctx.lineTo(gx + 4, gy - 7);
        ctx.stroke();
      }
      if (t === '~') drawRiver(ctx, game, x, y, px, py);
      else if (t === '=') drawBridge(ctx, px, py);
      else if (t === 'F') drawForest(ctx, x, y, px, py);
      else if (t === 'H') drawHill(ctx, px, py);
      else if (t === 'T') drawFort(ctx, px, py);
      else if (t === 'V') drawVillage(ctx, px, py);
      else if (t === '#') drawCliff(ctx, x, y, px, py);
    }
  }
  // grid lines, light so terrain stays readable
  ctx.strokeStyle = 'rgba(30,60,25,0.18)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= COLS; x++) {
    ctx.beginPath(); ctx.moveTo(x * TILE + 0.5, 0); ctx.lineTo(x * TILE + 0.5, BOARD_H); ctx.stroke();
  }
  for (let y = 0; y <= ROWS; y++) {
    ctx.beginPath(); ctx.moveTo(0, y * TILE + 0.5); ctx.lineTo(BOARD_W, y * TILE + 0.5); ctx.stroke();
  }
  // seize marker
  if (game.map.seize) {
    const { x, y } = game.map.seize;
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(x * TILE + 4, y * TILE + 4, TILE - 8, TILE - 8);
    ctx.setLineDash([]);
  }
}

function drawRiver(ctx, game, x, y, px, py) {
  const grad = ctx.createLinearGradient(px, py, px + TILE, py + TILE);
  grad.addColorStop(0, '#38bdf8');
  grad.addColorStop(1, '#0284c7');
  ctx.fillStyle = grad;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const wy = py + 14 + i * 18 + seeded(x, y, 30 + i) * 6;
    ctx.beginPath();
    ctx.moveTo(px + 6, wy);
    ctx.quadraticCurveTo(px + 20, wy - 5, px + 34, wy);
    ctx.quadraticCurveTo(px + 48, wy + 5, px + 58, wy);
    ctx.stroke();
  }
  // sandy banks where river meets land
  ctx.fillStyle = '#e7d8a8';
  if (x > 0 && tileAt(game, x - 1, y) !== '~' && tileAt(game, x - 1, y) !== '=') ctx.fillRect(px, py, 5, TILE);
  if (x < COLS - 1 && tileAt(game, x + 1, y) !== '~' && tileAt(game, x + 1, y) !== '=') ctx.fillRect(px + TILE - 5, py, 5, TILE);
}

function drawBridge(ctx, px, py) {
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(px, py, TILE, TILE);
  ctx.fillStyle = '#b07a45';
  ctx.fillRect(px, py + 8, TILE, TILE - 16);
  ctx.fillStyle = '#96652f';
  for (let i = 0; i < 5; i++) ctx.fillRect(px + 4 + i * 13, py + 8, 3, TILE - 16);
  ctx.fillStyle = '#7c5225';
  ctx.fillRect(px, py + 6, TILE, 5);
  ctx.fillRect(px, py + TILE - 11, TILE, 5);
}

function pine(ctx, cx, cy, s) {
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(cx - 2 * s, cy + 8 * s, 4 * s, 6 * s);
  ctx.fillStyle = '#1e6b3a';
  for (let i = 0; i < 3; i++) {
    const w = (16 - i * 4) * s, top = cy - 16 * s + i * 8 * s;
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, top + 12 * s);
    ctx.lineTo(cx, top);
    ctx.lineTo(cx + w / 2, top + 12 * s);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 16 * s);
  ctx.lineTo(cx + 5 * s, cy - 6 * s);
  ctx.lineTo(cx, cy - 6 * s);
  ctx.closePath();
  ctx.fill();
}

function drawForest(ctx, x, y, px, py) {
  ctx.fillStyle = 'rgba(24,80,40,0.25)';
  ctx.beginPath();
  ctx.ellipse(px + 32, py + 50, 26, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  pine(ctx, px + 18 + seeded(x, y, 41) * 6, py + 34, 0.9);
  pine(ctx, px + 42 + seeded(x, y, 42) * 6, py + 30, 1.05);
  pine(ctx, px + 30, py + 44, 0.8);
}

function drawHill(ctx, px, py) {
  ctx.fillStyle = '#c9b078';
  ctx.beginPath();
  ctx.ellipse(px + 32, py + 44, 28, 16, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#b89c5e';
  ctx.beginPath();
  ctx.ellipse(px + 32, py + 44, 28, 16, 0, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#a8a29e';
  ctx.beginPath();
  ctx.moveTo(px + 18, py + 40); ctx.lineTo(px + 26, py + 28); ctx.lineTo(px + 34, py + 40);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#78716c';
  ctx.beginPath();
  ctx.moveTo(px + 36, py + 42); ctx.lineTo(px + 44, py + 32); ctx.lineTo(px + 50, py + 42);
  ctx.closePath(); ctx.fill();
}

function drawFort(ctx, px, py) {
  ctx.fillStyle = '#d6c9a8';
  ctx.fillRect(px + 6, py + 18, TILE - 12, TILE - 22);
  ctx.fillStyle = '#b8a67e';
  for (let i = 0; i < 4; i++) ctx.fillRect(px + 6 + i * 14, py + 10, 9, 10);
  ctx.fillRect(px + 6, py + 18, TILE - 12, 4);
  ctx.fillStyle = '#57534e';
  ctx.beginPath();
  ctx.moveTo(px + 24, py + TILE - 4);
  ctx.lineTo(px + 24, py + 38);
  ctx.quadraticCurveTo(px + 32, py + 30, px + 40, py + 38);
  ctx.lineTo(px + 40, py + TILE - 4);
  ctx.closePath();
  ctx.fill();
  // banner
  ctx.strokeStyle = '#44403c';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(px + 32, py + 10); ctx.lineTo(px + 32, py - 2); ctx.stroke();
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(px + 32, py - 2); ctx.lineTo(px + 46, py + 3); ctx.lineTo(px + 32, py + 8);
  ctx.closePath(); ctx.fill();
}

function drawVillage(ctx, px, py) {
  ctx.fillStyle = '#f5e6c8';
  ctx.fillRect(px + 14, py + 30, 36, 26);
  ctx.fillStyle = '#b45309';
  ctx.beginPath();
  ctx.moveTo(px + 10, py + 32); ctx.lineTo(px + 32, py + 14); ctx.lineTo(px + 54, py + 32);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#78350f';
  ctx.fillRect(px + 27, py + 40, 10, 16);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(px + 18, py + 38, 7, 7);
  ctx.fillRect(px + 40, py + 38, 7, 7);
}

function drawCliff(ctx, x, y, px, py) {
  ctx.fillStyle = '#8a8378';
  ctx.beginPath();
  ctx.moveTo(px + 4, py + TILE - 4);
  ctx.lineTo(px + 14, py + 14 + seeded(x, y, 51) * 8);
  ctx.lineTo(px + 32, py + 6);
  ctx.lineTo(px + 50, py + 16);
  ctx.lineTo(px + TILE - 4, py + TILE - 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6e675c';
  ctx.beginPath();
  ctx.moveTo(px + 32, py + 6);
  ctx.lineTo(px + 50, py + 16);
  ctx.lineTo(px + TILE - 4, py + TILE - 4);
  ctx.lineTo(px + 36, py + TILE - 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.moveTo(px + 26, py + 14); ctx.lineTo(px + 32, py + 6); ctx.lineTo(px + 38, py + 14);
  ctx.lineTo(px + 34, py + 18); ctx.lineTo(px + 30, py + 15);
  ctx.closePath(); ctx.fill();
}

// --- Unit silhouettes: each class reads differently at a glance. ---

function body(ctx, cx, cy, color, w = 13, h = 20) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx - w, cy + h);
  ctx.quadraticCurveTo(cx - w, cy - h * 0.4, cx, cy - h * 0.55);
  ctx.quadraticCurveTo(cx + w, cy - h * 0.4, cx + w, cy + h);
  ctx.closePath();
  ctx.fill();
}

function head(ctx, cx, cy, skin = '#f2c894') {
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(cx, cy, 7, 0, Math.PI * 2);
  ctx.fill();
}

const DRAW = {
  knight(ctx, cx, cy, c) {
    body(ctx, cx, cy, c.dark, 14, 20);
    ctx.fillStyle = '#cbd5e1'; // breastplate
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy + 16); ctx.lineTo(cx - 9, cy - 6); ctx.lineTo(cx + 9, cy - 6); ctx.lineTo(cx + 9, cy + 16);
    ctx.quadraticCurveTo(cx, cy + 20, cx - 9, cy + 16);
    ctx.fill();
    head(ctx, cx, cy - 14);
    ctx.fillStyle = '#94a3b8'; // helm
    ctx.beginPath(); ctx.arc(cx, cy - 15, 8, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - 8, cy - 16, 16, 3);
    ctx.fillStyle = c.main; // plume
    ctx.beginPath();
    ctx.moveTo(cx, cy - 23); ctx.quadraticCurveTo(cx + 12, cy - 26, cx + 13, cy - 14);
    ctx.quadraticCurveTo(cx + 6, cy - 18, cx, cy - 18);
    ctx.fill();
    ctx.fillStyle = c.main; // shield
    ctx.beginPath();
    ctx.moveTo(cx - 20, cy - 8); ctx.lineTo(cx - 9, cy - 8); ctx.lineTo(cx - 9, cy + 8);
    ctx.quadraticCurveTo(cx - 14, cy + 16, cx - 20, cy + 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath(); ctx.arc(cx - 14.5, cy, 3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 3; // sword
    ctx.beginPath(); ctx.moveTo(cx + 12, cy + 6); ctx.lineTo(cx + 22, cy - 12); ctx.stroke();
  },
  archer(ctx, cx, cy, c) {
    body(ctx, cx, cy, '#166534', 12, 20);
    head(ctx, cx, cy - 14);
    ctx.fillStyle = '#14532d'; // hood
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy - 8); ctx.quadraticCurveTo(cx, cy - 28, cx + 9, cy - 8);
    ctx.quadraticCurveTo(cx, cy - 14, cx - 9, cy - 8);
    ctx.fill();
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 3.5; // bow
    ctx.beginPath();
    ctx.arc(cx + 12, cy - 2, 17, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.2;
    const bx = cx + 12 + 17 * Math.cos(Math.PI * 0.42), by = 17 * Math.sin(Math.PI * 0.42);
    ctx.beginPath(); ctx.moveTo(bx, cy - 2 - by); ctx.lineTo(bx, cy - 2 + by); ctx.stroke();
    ctx.fillStyle = c.main; // scarf
    ctx.fillRect(cx - 7, cy - 9, 14, 5);
  },
  mage(ctx, cx, cy, c) {
    body(ctx, cx, cy, '#6d28d9', 14, 21);
    head(ctx, cx, cy - 13);
    ctx.fillStyle = '#4c1d95'; // pointed hat
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy - 16); ctx.lineTo(cx + 3, cy - 38); ctx.lineTo(cx + 12, cy - 16);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(cx - 13, cy - 18, 26, 4);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath(); ctx.arc(cx + 3, cy - 38, 3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 3; // staff
    ctx.beginPath(); ctx.moveTo(cx + 15, cy + 18); ctx.lineTo(cx + 18, cy - 20); ctx.stroke();
    ctx.fillStyle = '#fb923c'; // ember orb
    ctx.beginPath(); ctx.arc(cx + 18, cy - 24, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.beginPath(); ctx.arc(cx + 16, cy - 26, 2.5, 0, Math.PI * 2); ctx.fill();
  },
  cleric(ctx, cx, cy, c) {
    body(ctx, cx, cy, '#f8fafc', 13, 20);
    ctx.fillStyle = c.main;
    ctx.fillRect(cx - 13, cy + 12, 26, 5);
    head(ctx, cx, cy - 14);
    ctx.fillStyle = '#fbbf24'; // circlet
    ctx.fillRect(cx - 8, cy - 19, 16, 3.5);
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 3; // staff with cross
    ctx.beginPath(); ctx.moveTo(cx + 15, cy + 18); ctx.lineTo(cx + 15, cy - 24); ctx.stroke();
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx + 15, cy - 32); ctx.lineTo(cx + 15, cy - 16);
    ctx.moveTo(cx + 8, cy - 26); ctx.lineTo(cx + 22, cy - 26);
    ctx.stroke();
  },
  rider(ctx, cx, cy, c) {
    // horse
    ctx.fillStyle = '#8a5a33';
    ctx.beginPath(); ctx.ellipse(cx, cy + 8, 20, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); // neck + head
    ctx.moveTo(cx + 12, cy + 4); ctx.lineTo(cx + 24, cy - 12); ctx.lineTo(cx + 30, cy - 8);
    ctx.lineTo(cx + 20, cy + 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5f3d20';
    ctx.fillRect(cx - 16, cy + 14, 5, 12);
    ctx.fillRect(cx + 10, cy + 14, 5, 12);
    ctx.beginPath(); // tail
    ctx.moveTo(cx - 19, cy + 2); ctx.quadraticCurveTo(cx - 27, cy + 12, cx - 23, cy + 22);
    ctx.lineTo(cx - 16, cy + 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = c.main; // saddle blanket
    ctx.fillRect(cx - 9, cy - 2, 18, 10);
    body(ctx, cx, cy - 12, c.dark, 10, 13);
    head(ctx, cx, cy - 24);
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath(); ctx.arc(cx, cy - 25, 7, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#d6c9a8'; ctx.lineWidth = 3; // lance
    ctx.beginPath(); ctx.moveTo(cx - 14, cy - 4); ctx.lineTo(cx + 30, cy - 22); ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(cx + 30, cy - 22); ctx.lineTo(cx + 24, cy - 24); ctx.lineTo(cx + 27, cy - 17);
    ctx.closePath(); ctx.fill();
  },
  raider(ctx, cx, cy, c) {
    body(ctx, cx, cy, '#7f1d1d', 14, 20);
    head(ctx, cx, cy - 14, '#e0a878');
    ctx.fillStyle = '#292524'; // war paint band
    ctx.fillRect(cx - 8, cy - 18, 16, 5);
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 3.5; // axe haft
    ctx.beginPath(); ctx.moveTo(cx + 11, cy + 10); ctx.lineTo(cx + 20, cy - 14); ctx.stroke();
    ctx.fillStyle = '#cbd5e1'; // axe head
    ctx.beginPath();
    ctx.moveTo(cx + 20, cy - 16); ctx.quadraticCurveTo(cx + 32, cy - 12, cx + 29, cy - 1);
    ctx.quadraticCurveTo(cx + 23, cy - 5, cx + 19, cy - 6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = c.main;
    ctx.fillRect(cx - 13, cy + 4, 26, 5);
  },
  bowman(ctx, cx, cy, c) {
    body(ctx, cx, cy, '#713f12', 12, 20);
    head(ctx, cx, cy - 14, '#e0a878');
    ctx.fillStyle = '#451a03'; // hood
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy - 8); ctx.quadraticCurveTo(cx, cy - 28, cx + 9, cy - 8);
    ctx.quadraticCurveTo(cx, cy - 14, cx - 9, cy - 8);
    ctx.fill();
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx + 12, cy - 2, 16, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
    ctx.fillStyle = c.main;
    ctx.fillRect(cx - 7, cy - 9, 14, 5);
  },
  hexer(ctx, cx, cy, c) {
    body(ctx, cx, cy, '#3b0764', 14, 21);
    head(ctx, cx, cy - 13, '#d8b4fe');
    ctx.fillStyle = '#1e1b2e'; // wide brim hat
    ctx.beginPath(); ctx.ellipse(cx, cy - 18, 16, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy - 18); ctx.quadraticCurveTo(cx - 2, cy - 36, cx + 9, cy - 30);
    ctx.quadraticCurveTo(cx + 8, cy - 22, cx + 8, cy - 18);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a855f7'; // hex orb
    ctx.beginPath(); ctx.arc(cx + 17, cy - 8, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e9d5ff';
    ctx.beginPath(); ctx.arc(cx + 15, cy - 11, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(168,85,247,0.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx + 17, cy - 8, 11, 0, Math.PI * 2); ctx.stroke();
  },
  brute(ctx, cx, cy, c) {
    body(ctx, cx, cy, '#57534e', 19, 23);
    ctx.fillStyle = '#44403c';
    ctx.beginPath(); ctx.ellipse(cx, cy + 6, 15, 13, 0, 0, Math.PI * 2); ctx.fill();
    head(ctx, cx, cy - 17, '#e0a878');
    ctx.strokeStyle = '#d6c9a8'; ctx.lineWidth = 4; // horns
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy - 21); ctx.quadraticCurveTo(cx - 18, cy - 24, cx - 19, cy - 33);
    ctx.moveTo(cx + 7, cy - 21); ctx.quadraticCurveTo(cx + 18, cy - 24, cx + 19, cy - 33);
    ctx.stroke();
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 5; // maul haft
    ctx.beginPath(); ctx.moveTo(cx + 14, cy + 12); ctx.lineTo(cx + 24, cy - 16); ctx.stroke();
    ctx.fillStyle = '#78716c'; // maul head
    ctx.save();
    ctx.translate(cx + 25, cy - 19);
    ctx.rotate(0.5);
    ctx.fillRect(-11, -7, 22, 14);
    ctx.restore();
    ctx.fillStyle = c.main;
    ctx.fillRect(cx - 16, cy + 10, 32, 6);
  },
  wolf(ctx, cx, cy, c) {
    ctx.fillStyle = '#6b7280';
    ctx.beginPath(); ctx.ellipse(cx, cy + 6, 19, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); // head
    ctx.moveTo(cx + 12, cy); ctx.lineTo(cx + 26, cy - 4); ctx.lineTo(cx + 27, cy + 3);
    ctx.lineTo(cx + 15, cy + 9); ctx.closePath(); ctx.fill();
    ctx.beginPath(); // ears
    ctx.moveTo(cx + 13, cy - 2); ctx.lineTo(cx + 15, cy - 11); ctx.lineTo(cx + 19, cy - 3);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4b5563';
    ctx.fillRect(cx - 15, cy + 11, 5, 13);
    ctx.fillRect(cx + 9, cy + 11, 5, 13);
    ctx.beginPath(); // tail
    ctx.moveTo(cx - 18, cy); ctx.quadraticCurveTo(cx - 28, cy + 4, cx - 26, cy + 14);
    ctx.lineTo(cx - 15, cy + 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fbbf24'; // eye
    ctx.beginPath(); ctx.arc(cx + 20, cy - 1, 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; // fang
    ctx.beginPath();
    ctx.moveTo(cx + 24, cy + 3); ctx.lineTo(cx + 26, cy + 3); ctx.lineTo(cx + 25, cy + 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = c.main; // collar
    ctx.fillRect(cx + 10, cy - 1, 5, 10);
  },
};

export function drawUnit(ctx, unit, opts = {}) {
  const cx = unit.x * TILE + TILE / 2;
  const cy = unit.y * TILE + TILE / 2 + 4;
  const c = unit.side === 'hero' ? HERO : FOE;
  // ground shadow + side ring
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 24, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = c.main;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(cx, cy + 24, 21, 7, 0, 0, Math.PI * 2); ctx.stroke();
  if (opts.dim) ctx.globalAlpha = 0.55;
  DRAW[unit.cls](ctx, cx, cy, c);
  ctx.globalAlpha = 1;
  // HP bar
  const w = 40, frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(cx - w / 2 - 1, cy + 29, w + 2, 7);
  ctx.fillStyle = frac > 0.5 ? '#22c55e' : frac > 0.25 ? '#f59e0b' : '#ef4444';
  ctx.fillRect(cx - w / 2, cy + 30, w * frac, 5);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(unit.hp), cx, cy + 27);
}

export function drawBoard(ctx, game, ui) {
  ctx.clearRect(0, 0, BOARD_W, BOARD_H);
  drawTerrain(ctx, game);
  // threat overlay (red, under move overlay)
  if (ui.threat) {
    // Red wash with a corner tick: visible, never hides the terrain.
    ctx.fillStyle = 'rgba(220,38,38,0.20)';
    ctx.strokeStyle = 'rgba(185,28,28,0.55)';
    ctx.lineWidth = 2;
    for (const k of ui.threat) {
      const [x, y] = k.split(',').map(Number);
      if (ui.moveTiles && ui.moveTiles.has(k)) continue;
      ctx.fillRect(x * TILE + 1, y * TILE + 1, TILE - 2, TILE - 2);
      ctx.beginPath();
      ctx.moveTo(x * TILE + 3, y * TILE + 12);
      ctx.lineTo(x * TILE + 3, y * TILE + 3);
      ctx.lineTo(x * TILE + 12, y * TILE + 3);
      ctx.stroke();
    }
  }
  // move overlay (blue wash + centre dot)
  if (ui.moveTiles) {
    ctx.fillStyle = 'rgba(37,99,235,0.30)';
    for (const k of ui.moveTiles.keys()) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillRect(x * TILE + 1, y * TILE + 1, TILE - 2, TILE - 2);
    }
    ctx.fillStyle = 'rgba(30,64,175,0.55)';
    for (const k of ui.moveTiles.keys()) {
      const [x, y] = k.split(',').map(Number);
      ctx.beginPath();
      ctx.arc(x * TILE + 32, y * TILE + 32, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // path preview
  if (ui.path && ui.path.length) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    const sel = ui.selected;
    ctx.moveTo(sel.x * TILE + 32, sel.y * TILE + 32);
    for (const p of ui.path) ctx.lineTo(p.x * TILE + 32, p.y * TILE + 32);
    ctx.stroke();
    const end = ui.path[ui.path.length - 1];
    ctx.fillStyle = '#facc15';
    ctx.beginPath(); ctx.arc(end.x * TILE + 32, end.y * TILE + 32, 7, 0, Math.PI * 2); ctx.fill();
  }
  // cursor
  if (ui.cursor) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.strokeRect(ui.cursor.x * TILE + 2, ui.cursor.y * TILE + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(ui.cursor.x * TILE + 5, ui.cursor.y * TILE + 5, TILE - 10, TILE - 10);
  }
  // units, back row first
  const sorted = game.units.filter(u => u.hp > 0).sort((a, b) => a.y - b.y);
  for (const u of sorted) {
    drawUnit(ctx, u, { dim: u.side === 'hero' && u.acted && game.phase === 'player' });
  }
  // selected marker
  if (ui.selected && ui.selected.hp > 0) {
    const cx = ui.selected.x * TILE + 32, cy = ui.selected.y * TILE + 6;
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy); ctx.lineTo(cx + 8, cy); ctx.lineTo(cx, cy + 11);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  // floating combat text
  if (ui.floaters) {
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const f of ui.floaters) {
      ctx.globalAlpha = Math.max(0, 1 - f.age / 1100);
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      const fy = f.y * TILE + 18 - f.age / 28;
      ctx.strokeText(f.text, f.x * TILE + 32, fy);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x * TILE + 32, fy);
    }
    ctx.globalAlpha = 1;
  }
}
