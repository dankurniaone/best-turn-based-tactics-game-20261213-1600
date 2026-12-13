// Emberfall Tactics board renderer: terrain, overlays, unit silhouettes.
// Canvas only. Panels and text live in the DOM so they stay crisp.
import { CLASSES, GRID_H, GRID_W } from './classes.js';

export const CELL = 66;
export const BOARD_W = GRID_W * CELL;
export const BOARD_H = GRID_H * CELL;

const TILE = {
  '.': ['#47663d', '#4f7044'],
  'f': ['#2e4d2c', '#335433'],
  'h': ['#8a7348', '#967d4f'],
  'w': ['#2456a6', '#2a62b8'],
  'b': ['#7a5a38', '#85643f'],
  '+': ['#6b6f7d', '#767b8a'],
  'r': ['#5d5a52', '#67635a'],
};

function drawTerrain(ctx, state, time) {
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const kind = state.rows[y][x];
      const px = x * CELL, py = y * CELL;
      ctx.fillStyle = TILE[kind][(x + y) % 2];
      ctx.fillRect(px, py, CELL, CELL);
      if (kind === '.') {
        ctx.fillStyle = 'rgba(255,255,210,0.10)';
        ctx.fillRect(px + 10 + ((x * 17 + y * 9) % 34), py + 14 + ((x * 7 + y * 23) % 34), 9, 3);
        ctx.fillRect(px + 16 + ((x * 29 + y * 5) % 30), py + 40 + ((x * 3 + y * 11) % 14), 7, 3);
      } else if (kind === 'f') {
        for (const [ox, oy, s] of [[16, 40, 26], [38, 34, 32], [26, 52, 22]]) {
          ctx.fillStyle = '#5a3d22';
          ctx.fillRect(px + ox - 2, py + oy, 5, 10);
          ctx.fillStyle = '#1e3d24';
          ctx.beginPath();
          ctx.moveTo(px + ox, py + oy - s);
          ctx.lineTo(px + ox - s * 0.42, py + oy + 2);
          ctx.lineTo(px + ox + s * 0.42, py + oy + 2);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#2c5a34';
          ctx.beginPath();
          ctx.moveTo(px + ox, py + oy - s);
          ctx.lineTo(px + ox, py + oy + 2);
          ctx.lineTo(px + ox + s * 0.42, py + oy + 2);
          ctx.closePath(); ctx.fill();
        }
      } else if (kind === 'h') {
        ctx.fillStyle = '#6e5836';
        ctx.beginPath();
        ctx.moveTo(px + 8, py + 54); ctx.lineTo(px + 33, py + 14); ctx.lineTo(px + 58, py + 54);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#c9b183';
        ctx.beginPath();
        ctx.moveTo(px + 33, py + 14); ctx.lineTo(px + 44, py + 33); ctx.lineTo(px + 33, py + 38);
        ctx.lineTo(px + 25, py + 30); ctx.closePath(); ctx.fill();
      } else if (kind === 'w') {
        ctx.strokeStyle = 'rgba(190,225,255,0.65)';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          const wy = py + 16 + i * 18 + Math.sin(time / 700 + x + i) * 2;
          ctx.beginPath();
          ctx.moveTo(px + 8, wy);
          ctx.quadraticCurveTo(px + 22, wy - 6, px + 36, wy);
          ctx.quadraticCurveTo(px + 48, wy + 5, px + 58, wy);
          ctx.stroke();
        }
      } else if (kind === 'b') {
        ctx.fillStyle = '#5f452a';
        for (let i = 0; i < 4; i++) ctx.fillRect(px + 4, py + 6 + i * 16, CELL - 8, 11);
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(px + 4, py + 2, CELL - 8, 4);
        ctx.fillRect(px + 4, py + CELL - 6, CELL - 8, 4);
      } else if (kind === '+') {
        ctx.fillStyle = '#8d93a5';
        ctx.fillRect(px + 8, py + 16, 50, 38);
        ctx.fillStyle = '#a7adbd';
        for (let i = 0; i < 4; i++) ctx.fillRect(px + 8 + i * 14, py + 8, 10, 12);
        ctx.fillStyle = '#3a3f4d';
        ctx.fillRect(px + 27, py + 34, 12, 20);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(px + 31, py - 2, 3, 16);
        ctx.beginPath();
        ctx.moveTo(px + 34, py - 2); ctx.lineTo(px + 48, py + 3); ctx.lineTo(px + 34, py + 9);
        ctx.closePath(); ctx.fill();
      } else if (kind === 'r') {
        ctx.fillStyle = '#8a857a';
        ctx.fillRect(px + 8, py + 30, 20, 24);
        ctx.fillRect(px + 34, py + 18, 16, 36);
        ctx.fillStyle = '#6f6a60';
        ctx.fillRect(px + 8, py + 30, 20, 6);
        ctx.fillRect(px + 34, py + 18, 16, 6);
        ctx.fillRect(px + 14, py + 46, 30, 7);
      }
      ctx.strokeStyle = 'rgba(10,14,10,0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, CELL - 1, CELL - 1);
    }
  }
}

function drawOverlays(ctx, view, time) {
  const pulse = 0.55 + Math.sin(time / 260) * 0.18;
  if (view.threat) {
    ctx.fillStyle = 'rgba(230,57,70,0.16)';
    for (const k of view.threat) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillRect(x * CELL + 2, y * CELL + 2, CELL - 4, CELL - 4);
    }
  }
  if (view.reachable) {
    for (const tile of view.reachable.values()) {
      ctx.fillStyle = 'rgba(77,163,255,0.24)';
      ctx.fillRect(tile.x * CELL + 2, tile.y * CELL + 2, CELL - 4, CELL - 4);
      ctx.fillStyle = 'rgba(220,240,255,0.9)';
      ctx.beginPath();
      ctx.arc(tile.x * CELL + CELL / 2, tile.y * CELL + CELL / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (view.path && view.path.length) {
    ctx.strokeStyle = '#ffe29a';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.setLineDash([2, 10]);
    ctx.beginPath();
    view.path.forEach((p, i) => {
      const cx = p.x * CELL + CELL / 2, cy = p.y * CELL + CELL / 2;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (view.novaPreview) {
    for (const t of view.novaPreview) {
      ctx.fillStyle = `rgba(255,122,26,${pulse})`;
      ctx.fillRect(t.x * CELL + 2, t.y * CELL + 2, CELL - 4, CELL - 4);
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.strokeRect(t.x * CELL + 3, t.y * CELL + 3, CELL - 6, CELL - 6);
    }
  }
  for (const target of view.targets || []) {
    ctx.strokeStyle = `rgba(255,64,64,${0.65 + pulse * 0.4})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(target.x * CELL + CELL / 2, target.y * CELL + CELL / 2, 29, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ff4040';
    const cx = target.x * CELL + CELL / 2, cy = target.y * CELL + 5;
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy); ctx.lineTo(cx + 7, cy); ctx.lineTo(cx, cy + 10);
    ctx.closePath(); ctx.fill();
  }
  for (const ally of view.healTargets || []) {
    ctx.strokeStyle = 'rgba(90,230,140,0.95)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(ally.x * CELL + CELL / 2, ally.y * CELL + CELL / 2, 29, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (view.cursor) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.strokeRect(view.cursor.x * CELL + 3, view.cursor.y * CELL + 3, CELL - 6, CELL - 6);
  }
  if (view.hover) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(view.hover.x * CELL + 2, view.hover.y * CELL + 2, CELL - 4, CELL - 4);
  }
}

// One silhouette per class: shield, bow, pointed hat, hood, horns, crown.
function drawUnitBody(ctx, unit, cx, cy, scale) {
  const c = CLASSES[unit.cls];
  const dir = unit.side === 'player' ? 1 : -1;
  const big = unit.cls === 'warlord' || unit.cls === 'brute' ? 1.18 : 1;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(dir * scale * big, scale * big);
  // Cloak and torso
  ctx.fillStyle = c.color;
  ctx.beginPath();
  ctx.moveTo(-13, 20); ctx.quadraticCurveTo(-15, -6, -7, -14);
  ctx.lineTo(9, -14); ctx.quadraticCurveTo(16, 2, 13, 20);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.moveTo(2, -14); ctx.lineTo(9, -14); ctx.quadraticCurveTo(16, 2, 13, 20); ctx.lineTo(2, 20);
  ctx.closePath(); ctx.fill();
  // Belt and trim
  ctx.fillStyle = c.trim;
  ctx.fillRect(-11, 6, 23, 4);
  // Head
  ctx.fillStyle = unit.side === 'player' ? '#f2c79b' : '#d9a07a';
  ctx.beginPath(); ctx.arc(1, -21, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#22252d';
  ctx.beginPath(); ctx.arc(5, -21, 1.8, 0, Math.PI * 2); ctx.fill();

  if (unit.cls === 'knight' || unit.cls === 'brute') {
    ctx.fillStyle = '#cfd6e4';
    ctx.beginPath(); ctx.arc(1, -23, 10, Math.PI, 0); ctx.fill();
    ctx.fillStyle = unit.cls === 'knight' ? '#ffd166' : '#5a3d22';
    if (unit.cls === 'knight') ctx.fillRect(-2, -40, 5, 12);
    else {
      ctx.beginPath(); ctx.moveTo(-8, -28); ctx.lineTo(-18, -38); ctx.lineTo(-4, -20); ctx.fill();
      ctx.beginPath(); ctx.moveTo(10, -28); ctx.lineTo(20, -38); ctx.lineTo(6, -20); ctx.fill();
    }
    // Shield
    ctx.fillStyle = unit.side === 'player' ? '#2f6fd0' : '#8e2f2f';
    ctx.beginPath();
    ctx.moveTo(12, -10); ctx.lineTo(24, -10); ctx.lineTo(24, 8);
    ctx.quadraticCurveTo(24, 18, 18, 22); ctx.quadraticCurveTo(12, 18, 12, 8);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c.trim; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = c.trim;
    ctx.beginPath(); ctx.arc(18, 3, 4, 0, Math.PI * 2); ctx.fill();
    // Sword
    ctx.strokeStyle = '#e8edf7'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-12, 2); ctx.lineTo(-22, -16); ctx.stroke();
  } else if (unit.cls === 'archer' || unit.cls === 'stinger') {
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.arc(0, -23, 11, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(16, -2, 17, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(16 + 17 * Math.cos(-1.25), -2 + 17 * Math.sin(-1.25));
    ctx.lineTo(16 + 17 * Math.cos(1.25), -2 + 17 * Math.sin(1.25));
    ctx.stroke();
    ctx.strokeStyle = '#f4e3b2'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(4, -2); ctx.lineTo(30, -2); ctx.stroke();
  } else if (unit.cls === 'pyromancer' || unit.cls === 'hexer') {
    ctx.fillStyle = unit.cls === 'pyromancer' ? '#b84a2b' : '#4a2d7a';
    ctx.beginPath();
    ctx.moveTo(-13, -26); ctx.lineTo(16, -26); ctx.lineTo(2, -48);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(-15, -28, 33, 5);
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(17, 18); ctx.lineTo(20, -22); ctx.stroke();
    ctx.fillStyle = unit.cls === 'pyromancer' ? '#ffb347' : '#c792ff';
    ctx.beginPath(); ctx.arc(20, -27, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(20, -27, 3.4, 0, Math.PI * 2); ctx.fill();
  } else if (unit.cls === 'cleric' || unit.cls === 'acolyte') {
    ctx.fillStyle = unit.cls === 'cleric' ? '#e9e4d2' : '#7a3b2e';
    ctx.beginPath(); ctx.arc(0, -22, 12, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
    ctx.fillRect(-12, -24, 24, 5);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(15, -18, 5, 20);
    ctx.fillRect(10, -12, 15, 5);
  } else if (unit.cls === 'scout') {
    ctx.fillStyle = '#3d2b5c';
    ctx.beginPath(); ctx.arc(0, -22, 12, Math.PI * 0.85, Math.PI * 2.15); ctx.fill();
    ctx.fillStyle = '#a7f3d0';
    ctx.fillRect(-9, -27, 18, 4);
    ctx.strokeStyle = '#e8edf7'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(12, 8); ctx.lineTo(26, -4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-11, 10); ctx.lineTo(-22, 0); ctx.stroke();
  } else if (unit.cls === 'warlord') {
    ctx.fillStyle = '#8e1f1f';
    ctx.beginPath();
    ctx.moveTo(-14, -12); ctx.lineTo(-24, 22); ctx.lineTo(-6, 22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(-9, -28); ctx.lineTo(-9, -38); ctx.lineTo(-3, -31); ctx.lineTo(2, -40);
    ctx.lineTo(7, -31); ctx.lineTo(12, -38); ctx.lineTo(12, -28);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e8edf7'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(13, 4); ctx.lineTo(28, -20); ctx.stroke();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(9, -2); ctx.lineTo(17, 4); ctx.stroke();
  }
  ctx.restore();
}

function drawUnits(ctx, view, time) {
  const sorted = [...view.state.units].filter((u) => u.alive).sort((a, b) => a.y - b.y);
  for (const unit of sorted) {
    const pos = view.animPos.get(unit.id) || { x: unit.x, y: unit.y };
    const cx = pos.x * CELL + CELL / 2;
    const bob = view.activeId === unit.id ? Math.sin(time / 220) * 2.5 : 0;
    const cy = pos.y * CELL + CELL / 2 + 8 + bob;
    // Shadow and side ring
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(cx, pos.y * CELL + 58, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = unit.side === 'player' ? '#4da3ff' : '#ff5252';
    ctx.lineWidth = view.activeId === unit.id ? 4 : 2.5;
    if (view.activeId === unit.id) ctx.strokeStyle = '#ffd166';
    ctx.beginPath(); ctx.ellipse(cx, pos.y * CELL + 57, 23, 8, 0, 0, Math.PI * 2); ctx.stroke();

    const dim = unit.side === 'player' && unit.acted && view.activeId !== unit.id;
    ctx.globalAlpha = dim ? 0.55 : 1;
    drawUnitBody(ctx, unit, cx, cy, 1);
    ctx.globalAlpha = 1;

    // HP bar with numbers, status badges
    const bx = pos.x * CELL + 6, by = pos.y * CELL + 3, bw = CELL - 12;
    ctx.fillStyle = 'rgba(8,10,14,0.78)';
    ctx.fillRect(bx - 2, by - 2, bw + 4, 13);
    ctx.fillStyle = '#3a3f4d';
    ctx.fillRect(bx, by, bw, 8);
    const frac = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = unit.side === 'player' ? '#57d977' : '#ff6b6b';
    if (frac < 0.3) ctx.fillStyle = '#ffb347';
    ctx.fillRect(bx, by, bw * frac, 8);
    if (unit.shield > 0) {
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(bx, by, bw * Math.min(1, unit.shield / unit.maxHp), 3);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${unit.hp}`, cx, by + 8);

    const badges = [];
    if (unit.poison > 0) badges.push(['PSN', '#a7f3d0']);
    if (unit.stun > 0) badges.push(['STN', '#ffd166']);
    if (unit.shield > 0) badges.push([`SH${unit.shield}`, '#7dd3fc']);
    badges.forEach(([label, color], i) => {
      ctx.fillStyle = 'rgba(8,10,14,0.85)';
      ctx.fillRect(pos.x * CELL + 3, pos.y * CELL + 16 + i * 14, 30, 12);
      ctx.fillStyle = color;
      ctx.font = 'bold 9px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(label, pos.x * CELL + 6, pos.y * CELL + 25 + i * 14);
    });
    // Class letter chip, bottom right
    ctx.fillStyle = unit.side === 'player' ? '#1d4ed8' : '#991b1b';
    ctx.beginPath(); ctx.arc(pos.x * CELL + CELL - 10, pos.y * CELL + CELL - 10, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(CLASSES[unit.cls].glyph, pos.x * CELL + CELL - 10, pos.y * CELL + CELL - 6);
  }
}

function drawFloaters(ctx, view) {
  ctx.textAlign = 'center';
  for (const f of view.floaters) {
    const alpha = Math.max(0, 1 - f.age / 1400);
    ctx.globalAlpha = alpha;
    ctx.font = `900 ${f.big ? 24 : 19}px system-ui, sans-serif`;
    const x = f.x * CELL + CELL / 2;
    const y = f.y * CELL + 18 - f.age / 28;
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(5,8,12,0.9)';
    ctx.strokeText(f.text, x, y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, x, y);
  }
  ctx.globalAlpha = 1;
}

export function drawBoard(ctx, view, time) {
  ctx.clearRect(0, 0, BOARD_W, BOARD_H);
  drawTerrain(ctx, view.state, time);
  drawOverlays(ctx, view, time);
  drawUnits(ctx, view, time);
  drawFloaters(ctx, view);
}
