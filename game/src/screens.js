// The screens: title, paused, and the two endings (escaped / caught).
// Each is a panel over the live world, drawn with the renderer's text
// helper. The title shows a big turkey, the controls, and the best run;
// the endings show the final score, distance and best combo, with R to run
// again. Nothing here steps the world — main.js owns the screen state.

import { FIELD, PALETTE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(43, 26, 12, 0.92)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 4;
  ctx.strokeRect(x, y, w, h);
}

function bigTurkey(ctx, cx, cy, s) {
  // The title turkey: tail fan, body, head and wattle, drawn large.
  for (let i = 0; i < 4; i += 1) {
    ctx.fillStyle = PALETTE.tail[i];
    ctx.beginPath();
    ctx.ellipse(cx - 52 * s - i * 6 * s, cy - 26 * s - i * 5 * s, 26 * s, 40 * s, -0.5 - i * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.turkeyBody;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 52 * s, 40 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.turkeyDark;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 6 * s, 32 * s, 24 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.head;
  ctx.beginPath();
  ctx.arc(cx + 38 * s, cy - 34 * s, 17 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.beak;
  ctx.beginPath();
  ctx.moveTo(cx + 50 * s, cy - 36 * s);
  ctx.lineTo(cx + 72 * s, cy - 30 * s);
  ctx.lineTo(cx + 50 * s, cy - 26 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.wattle;
  ctx.beginPath();
  ctx.ellipse(cx + 42 * s, cy - 18 * s, 7 * s, 11 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c1410';
  ctx.beginPath();
  ctx.arc(cx + 42 * s, cy - 38 * s, 4 * s, 0, Math.PI * 2);
  ctx.fill();
}

export function drawTitle(ctx, text, bestDistance, bestScore, muted) {
  const w = 860;
  const h = 560;
  const x = (FIELD.width - w) / 2;
  const y = 60;
  panel(ctx, x, y, w, h);
  bigTurkey(ctx, FIELD.width / 2 - 300, y + 140, 0.95);
  text('GOBBLE DASH', FIELD.width / 2 + 80, y + 108, 64, PALETTE.gold, 'center', 'bold');
  text("A Turkey's Great Escape", FIELD.width / 2 + 80, y + 150, 26, PALETTE.orange, 'center', 'bold');
  text('Gobble the turkey must run 3,000 m — farmyard, barn, kitchen —', FIELD.width / 2, y + 218, 21, PALETTE.text, 'center');
  text('and outrun Farmer Bram before he becomes Thanksgiving dinner.', FIELD.width / 2, y + 246, 21, PALETTE.text, 'center');
  text('Press SPACE to dash  •  click START below', FIELD.width / 2, y + 292, 22, PALETTE.gold, 'center', 'bold');
  text('← → / A D  switch lane      ↑ / W / SPACE  jump', FIELD.width / 2, y + 336, 19, PALETTE.muted, 'center');
  text('↓ / S  slide      SHIFT  dash      P  pause      M  mute', FIELD.width / 2, y + 366, 19, PALETTE.muted, 'center');
  text('Dodge fences, carts, pumpkins, knives and ovens.', FIELD.width / 2, y + 402, 19, PALETTE.muted, 'center');
  text('Corn scores. Feathers shield. Pie heals. Clean dodges push Bram back.', FIELD.width / 2, y + 430, 19, PALETTE.muted, 'center');
  const bestLine = bestDistance > 0
    ? `Best run: ${Math.floor(bestDistance).toLocaleString('en-US')} m  •  best score ${Math.floor(bestScore).toLocaleString('en-US')}`
    : 'No run yet — Bram is already reaching for his net…';
  text(bestLine, FIELD.width / 2, y + 478, 18, PALETTE.text, 'center');
  if (muted) text('🔇 MUTED (M to unmute)', FIELD.width / 2, y + 510, 16, PALETTE.muted, 'center');
}

export function drawPaused(ctx, text, muted) {
  const w = 520;
  const h = 220;
  const x = (FIELD.width - w) / 2;
  const y = (FIELD.height - h) / 2;
  panel(ctx, x, y, w, h);
  text('PAUSED', FIELD.width / 2, y + 78, 48, PALETTE.text, 'center', 'bold');
  text('Bram will wait for you. Probably.', FIELD.width / 2, y + 122, 20, PALETTE.muted, 'center');
  text(muted ? 'MUTED  •  Press P to resume' : 'Press P to resume  •  M to mute', FIELD.width / 2, y + 168, 20, PALETTE.gold, 'center', 'bold');
}

export function drawOver(ctx, text, state, bestDistance, bestScore, muted) {
  const escaped = state.escaped;
  const w = 860;
  const h = 520;
  const x = (FIELD.width - w) / 2;
  const y = 80;
  panel(ctx, x, y, w, h);
  if (escaped) {
    // Gobble bursts through the kitchen window into the dawn woods.
    ctx.fillStyle = '#ffe9b0';
    ctx.fillRect(FIELD.width / 2 - 260, y + 30, 520, 120);
    ctx.fillStyle = '#7fae4e';
    ctx.fillRect(FIELD.width / 2 - 260, y + 110, 520, 40);
    bigTurkey(ctx, FIELD.width / 2, y + 118, 1.0);
    text('ESCAPED!', FIELD.width / 2, y + 216, 64, PALETTE.gold, 'center', 'bold');
    text('Gobble burst through the kitchen window into the dawn woods.', FIELD.width / 2, y + 258, 21, PALETTE.text, 'center');
    text('Farmer Bram is still holding the platter. Empty.', FIELD.width / 2, y + 288, 21, PALETTE.muted, 'center');
  } else {
    text('CAUGHT!', FIELD.width / 2, y + 110, 64, PALETTE.red, 'center', 'bold');
    text('Farmer Bram holds the platter. Gobble is on it.', FIELD.width / 2, y + 162, 22, PALETTE.text, 'center');
    text('The farmyard will remember this run. So will Bram.', FIELD.width / 2, y + 194, 20, PALETTE.muted, 'center');
    // A small platter with a very sorry turkey leg.
    ctx.fillStyle = '#dfe5ee';
    ctx.beginPath();
    ctx.ellipse(FIELD.width / 2, y + 250, 150, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.turkeyBody;
    ctx.beginPath();
    ctx.ellipse(FIELD.width / 2, y + 238, 26, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const statsY = y + 330;
  text(`SCORE  ${Math.floor(state.score).toLocaleString('en-US')}`, FIELD.width / 2, statsY, 34, PALETTE.gold, 'center', 'bold');
  text(`Distance  ${Math.floor(state.distance).toLocaleString('en-US')} m of 3,000 m`, FIELD.width / 2, statsY + 42, 21, PALETTE.text, 'center');
  text(`Best combo  x${Math.max(1, state.multiplier)}  (best streak ${state.bestCombo} clean)`, FIELD.width / 2, statsY + 74, 21, PALETTE.text, 'center');
  text(`Best run  ${Math.floor(bestDistance).toLocaleString('en-US')} m  •  best score  ${Math.floor(bestScore).toLocaleString('en-US')}`, FIELD.width / 2, statsY + 106, 19, PALETTE.muted, 'center');
  text('Press R to run again', FIELD.width / 2, y + h - 30, 24, PALETTE.gold, 'center', 'bold');
  if (muted) text('🔇 MUTED', FIELD.width - 60, y + 30, 16, PALETTE.muted, 'right');
}
