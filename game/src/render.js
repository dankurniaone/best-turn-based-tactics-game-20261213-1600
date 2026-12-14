// Canvas render: night desert, a top-down freight train running right,
// lantern light, red hatch on the car that falls this round.
import { W, H, SEG, key, detachRound, rearSegment, legalMoves, attackTargets } from './engine.js';

export const CELL = 56;
export const OX = 30;
export const OY = 92;
export const BW = OX * 2 + W * CELL;
export const BH = OY + H * CELL + 62;

const CAR_COLORS = ['#5b3a29', '#6b4226', '#54423a', '#71563a', '#3d3d4d'];

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function draw(ctx, s, ui) {
  // Night desert
  const sky = ctx.createLinearGradient(0, 0, 0, BH);
  sky.addColorStop(0, '#0b1026'); sky.addColorStop(0.55, '#1b2340'); sky.addColorStop(1, '#2a2138');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, BW, BH);
  // Stars + moon
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  for (let i = 0; i < 70; i++) {
    const x = (i * 137 + 41) % BW, y = (i * 53 + 13) % 78;
    ctx.fillRect(x, y, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1);
  }
  ctx.fillStyle = '#f4e9c8';
  ctx.beginPath(); ctx.arc(BW - 74, 42, 24, 0, 7); ctx.fill();
  ctx.fillStyle = '#0b1026';
  ctx.beginPath(); ctx.arc(BW - 62, 34, 20, 0, 7); ctx.fill();
  // Distant mesas
  ctx.fillStyle = '#232a4a';
  for (const [x, w, h] of [[-20, 210, 34], [250, 160, 26], [560, 230, 38]]) {
    ctx.fillRect(x, OY - h - 6, w, h);
    ctx.fillRect(x + 18, OY - h - 16, w - 60, 12);
  }
  // Speed streaks + ties
  ctx.strokeStyle = 'rgba(180,200,255,.18)'; ctx.lineWidth = 2;
  for (let i = 0; i < 16; i++) {
    const y = OY + H * CELL + 14 + (i % 4) * 11, x = (i * 211 + s.round * 90) % BW;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 54, y); ctx.stroke();
  }
  ctx.fillStyle = '#171226';
  ctx.fillRect(0, OY + H * CELL + 8, BW, 8);
  ctx.fillStyle = '#3a2c22';
  for (let x = 6; x < BW; x += 34) ctx.fillRect(x, OY + H * CELL + 4, 16, 16);

  const [ra, rb] = rearSegment(s);
  // Cars
  for (let seg = 0; seg < W / SEG; seg++) {
    const x0 = seg * SEG;
    if (x0 + SEG - 1 < s.rearCol) continue;
    const px = OX + x0 * CELL, pw = SEG * CELL;
    const engine = x0 >= 12;
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    rr(ctx, px + 3, OY + 8, pw - 4, H * CELL, 12); ctx.fill();
    ctx.fillStyle = engine ? '#2e3448' : CAR_COLORS[seg % CAR_COLORS.length];
    rr(ctx, px, OY, pw - 6, H * CELL, 12); ctx.fill();
    ctx.strokeStyle = engine ? '#ffd166' : 'rgba(255,209,102,.35)';
    ctx.lineWidth = engine ? 3 : 2; ctx.stroke();
    // Roof planks
    ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 1;
    for (let y = 1; y < H; y++) {
      ctx.beginPath(); ctx.moveTo(px + 6, OY + y * CELL); ctx.lineTo(px + pw - 12, OY + y * CELL); ctx.stroke();
    }
    // Car label
    ctx.fillStyle = 'rgba(255,240,200,.85)';
    ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(engine ? 'ENGINE' : 'CAR ' + (seg + 1), px + 9, OY + 16);
    // Coupling
    if (seg > 0 && x0 >= s.rearCol) {
      ctx.fillStyle = '#c9c9d6';
      ctx.fillRect(px - 8, OY + H * CELL / 2 - 4, 10, 8);
    }
  }
  // Falling-car hatch
  if (detachRound(s) && !s.over) {
    const px = OX + ra * CELL, pw = (rb - ra + 1) * CELL;
    ctx.save();
    rr(ctx, px, OY, pw - 6, H * CELL, 12); ctx.clip();
    ctx.fillStyle = 'rgba(220,40,50,.30)'; ctx.fillRect(px, OY, pw, H * CELL);
    ctx.strokeStyle = 'rgba(255,70,70,.8)'; ctx.lineWidth = 5;
    for (let d = -H * CELL; d < pw; d += 26) {
      ctx.beginPath(); ctx.moveTo(px + d, OY + H * CELL); ctx.lineTo(px + d + H * CELL, OY); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#ff5964'; ctx.font = '800 15px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('⚠ FALLS THIS ROUND', px + pw / 2 - 3, OY - 12);
  }
  // Cut fx: dropped car ghost below
  if (s.fx && s.fx.type === 'cut') {
    const px = OX + s.fx.from * CELL, pw = (s.fx.to - s.fx.from + 1) * CELL;
    ctx.save(); ctx.globalAlpha = 0.55; ctx.translate(px, OY + H * CELL + 26); ctx.rotate(0.05);
    ctx.fillStyle = '#4a3226'; rr(ctx, 0, 0, pw - 6, 44, 8); ctx.fill();
    ctx.fillStyle = '#ffb3ab'; ctx.font = '800 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('CUT LOOSE', pw / 2, 27);
    ctx.restore();
  }
  // Engine details: boiler, cab, smokestack, headlamp beam
  const ex = OX + 12 * CELL;
  ctx.fillStyle = '#454e6e'; rr(ctx, ex + 8, OY + 34, CELL * 2 + 22, H * CELL - 68, 26); ctx.fill();
  // Boiler bands, steam dome, cab window, coal pile
  ctx.strokeStyle = 'rgba(255,209,102,.55)'; ctx.lineWidth = 3;
  for (const bx of [ex + 44, ex + 82, ex + 118]) {
    ctx.beginPath(); ctx.moveTo(bx, OY + 40); ctx.lineTo(bx, OY + H * CELL - 40); ctx.stroke();
  }
  ctx.fillStyle = '#c9973f';
  ctx.beginPath(); ctx.arc(ex + 62, OY + H * CELL / 2, 17, 0, 7); ctx.fill();
  ctx.fillStyle = '#8ecae6'; rr(ctx, ex + 14, OY + 48, 26, 34, 5); ctx.fill();
  rr(ctx, ex + 14, OY + H * CELL - 82, 26, 34, 5); ctx.fill();
  ctx.fillStyle = '#14101f';
  for (const [cx, cy, r] of [[ex + 24, OY + H * CELL / 2, 15], [ex + 38, OY + H * CELL / 2 - 12, 11], [ex + 38, OY + H * CELL / 2 + 12, 11]]) {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#2e3448'; rr(ctx, ex + 96, OY + H * CELL / 2 - 15, 30, 30, 6); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(ex + CELL * 2 + 34, OY + H * CELL / 2, 13, 0, 7); ctx.fill();
  const beam = ctx.createLinearGradient(ex + CELL * 3, 0, BW, 0);
  beam.addColorStop(0, 'rgba(255,209,102,.35)'); beam.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(ex + CELL * 3 - 14, OY + H * CELL / 2 - 12);
  ctx.lineTo(BW, OY + 6); ctx.lineTo(BW, OY + H * CELL - 6);
  ctx.lineTo(ex + CELL * 3 - 14, OY + H * CELL / 2 + 12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(230,235,255,.5)';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(ex + 42 - i * 26, OY + 20 - i * 4, 9 + i * 4, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#ffd166'; ctx.font = '800 13px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`ENGINE ${s.engineHp}/${s.engineMax}`, ex + CELL * 1.5, OY + H * CELL - 12);

  // Lanterns + crates
  for (const k of s.lanterns) {
    const [x, y] = k.split(',').map(Number);
    if (x < s.rearCol) continue;
    const cx = OX + x * CELL + CELL / 2, cy = OY + y * CELL + CELL / 2;
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 42);
    glow.addColorStop(0, 'rgba(255,190,80,.55)'); glow.addColorStop(1, 'rgba(255,190,80,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, 42, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffcf6e'; rr(ctx, cx - 6, cy - 8, 12, 16, 3); ctx.fill();
    ctx.strokeStyle = '#7a4a12'; ctx.lineWidth = 2; ctx.stroke();
  }
  for (const c of s.crates.values()) {
    const px = OX + c.x * CELL + 7, py = OY + c.y * CELL + 7, sz = CELL - 14;
    ctx.fillStyle = '#a9743f'; rr(ctx, px, py, sz, sz, 4); ctx.fill();
    ctx.strokeStyle = '#6e451f'; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px, py); ctx.lineTo(px + sz, py + sz);
    ctx.moveTo(px + sz, py); ctx.lineTo(px, py + sz);
    ctx.lineWidth = 2; ctx.stroke();
    if (c.hp < 5) {
      ctx.fillStyle = '#2a1a0c'; ctx.fillRect(px, py + sz - 6, sz, 4);
      ctx.fillStyle = '#ffd166'; ctx.fillRect(px, py + sz - 6, sz * c.hp / 5, 4);
    }
  }
  // Move tiles
  const sel = ui.selected;
  if (sel && sel.side === 'crew' && !s.over) {
    for (const m of legalMoves(s, sel)) {
      const cx = OX + m.x * CELL + CELL / 2, cy = OY + m.y * CELL + CELL / 2;
      ctx.fillStyle = 'rgba(64,224,208,.30)';
      rr(ctx, OX + m.x * CELL + 4, OY + m.y * CELL + 4, CELL - 8, CELL - 8, 8); ctx.fill();
      ctx.fillStyle = 'rgba(200,255,248,.95)';
      ctx.beginPath(); ctx.arc(cx, cy, 4, 0, 7); ctx.fill();
    }
    for (const t of attackTargets(s, sel)) {
      const cx = OX + t.x * CELL + CELL / 2, cy = OY + t.y * CELL + CELL / 2;
      ctx.strokeStyle = '#ff5964'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, 25, 0, 7); ctx.stroke();
    }
  }
  // Cursor
  if (ui.cursor) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    rr(ctx, OX + ui.cursor.x * CELL + 2, OY + ui.cursor.y * CELL + 2, CELL - 4, CELL - 4, 8); ctx.stroke();
  }
  // Units
  for (const u of s.units.filter(u => u.alive)) drawUnit(ctx, s, u, ui);
}

function drawUnit(ctx, s, u, ui) {
  const cx = OX + u.x * CELL + CELL / 2, cy = OY + u.y * CELL + CELL / 2;
  const done = u.side === 'crew' && u.moved && u.acted;
  ctx.save();
  if (done) ctx.globalAlpha = 0.55;
  ctx.fillStyle = 'rgba(0,0,0,.5)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 19, 19, 6, 0, 0, 7); ctx.fill();
  // Body token
  ctx.fillStyle = u.color;
  ctx.beginPath(); ctx.arc(cx, cy, 20, 0, 7); ctx.fill();
  ctx.strokeStyle = u.side === 'crew' ? '#fff3d6' : '#2a0a12';
  ctx.lineWidth = ui.selected === u ? 4 : 2.5; ctx.stroke();
  if (ui.selected === u) {
    ctx.strokeStyle = '#40e0d0'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, 26, 0, 7); ctx.stroke();
  }
  // Hats by kind: crew caps, raider bandanas, brute horns, sapper fuse
  ctx.fillStyle = u.side === 'crew' ? '#26324d' : '#571c2b';
  if (u.kind === 'brute') {
    ctx.beginPath();
    ctx.moveTo(cx - 18, cy - 12); ctx.lineTo(cx - 28, cy - 26); ctx.lineTo(cx - 8, cy - 18);
    ctx.moveTo(cx + 18, cy - 12); ctx.lineTo(cx + 28, cy - 26); ctx.lineTo(cx + 8, cy - 18);
    ctx.fill();
  } else {
    ctx.beginPath(); ctx.arc(cx, cy - 6, 15, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - 17, cy - 8, 34, 5);
  }
  if (u.kind === 'sapper') {
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, cy - 20); ctx.quadraticCurveTo(cx + 8, cy - 30, cx + 13, cy - 26); ctx.stroke();
    ctx.fillStyle = '#ffe66d'; ctx.beginPath(); ctx.arc(cx + 14, cy - 26, 3.5, 0, 7); ctx.fill();
  }
  if (u.kind === 'sharpshooter') {
    ctx.strokeStyle = '#26324d'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx + 8, cy + 10); ctx.lineTo(cx + 27, cy - 8); ctx.stroke();
  }
  if (u.kind === 'brakeman') {
    ctx.strokeStyle = '#d9d9e3'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx + 10, cy + 12); ctx.lineTo(cx + 24, cy - 4); ctx.stroke();
  }
  // Glyph + name
  ctx.fillStyle = '#14101f'; ctx.font = '900 16px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(u.glyph, cx, cy + 12);
  ctx.font = '700 10px system-ui, sans-serif';
  const label = u.side === 'crew' ? u.name : u.title;
  const w = ctx.measureText(label).width + 8;
  ctx.fillStyle = 'rgba(10,8,20,.78)'; rr(ctx, cx - w / 2, cy - 38, w, 14, 4); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillText(label, cx, cy - 27);
  // HP bar
  ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(cx - 19, cy + 22, 38, 6);
  ctx.fillStyle = u.hp / u.maxHp > 0.45 ? '#7bd88a' : '#ff5964';
  ctx.fillRect(cx - 18, cy + 23, 36 * Math.max(0, u.hp) / u.maxHp, 4);
  ctx.restore();
}
