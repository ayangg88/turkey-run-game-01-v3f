// The HUD, always visible while playing: score big, combo multiplier,
// distance left, hearts, the sprint meter, the farmer gap meter with the
// farmer's face, speed and the zone name. It is drawn with the text helper
// the renderer owns, so fonts stay in one place.

import { FIELD, HEARTS, PALETTE, TOTAL_DISTANCE } from './config.js';

function hearts(ctx, text, state) {
  for (let i = 0; i < HEARTS; i += 1) {
    const x = FIELD.width - 30 - i * 42;
    ctx.fillStyle = i < state.hearts ? PALETTE.heart : 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.arc(x - 8, 34, 11, 0, Math.PI * 2);
    ctx.arc(x + 8, 34, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - 17, 36);
    ctx.lineTo(x, 54);
    ctx.lineTo(x + 17, 36);
    ctx.closePath();
    ctx.fill();
  }
  text(state.player.shield ? '🛡 SHIELD' : 'no shield', FIELD.width - 24, 78, 15, state.player.shield ? PALETTE.safe : PALETTE.muted, 'right', 'bold');
}

function farmerGapMeter(ctx, text, state) {
  // Bottom-right: a long bar with Gobble on the right and Bram's face on
  // the left, closing in as the gap shrinks. Red and pulsing when close.
  const x = 880;
  const y = 668;
  const w = 340;
  const h = 20;
  const gap = state.farmer.gap / 100;
  text('FARMER BRAM', x, y - 8, 14, PALETTE.text, 'left', 'bold');
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  const danger = gap < 0.28;
  ctx.fillStyle = danger ? PALETTE.danger : PALETTE.safe;
  ctx.fillRect(x, y, w * gap, h);
  ctx.strokeStyle = PALETTE.text;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  // Bram's face rides the left end of the fill; Gobble sits at the right.
  const faceX = x + Math.max(14, w * gap) - 14;
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath();
  ctx.arc(faceX, y + h / 2, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3d6b35';
  ctx.fillRect(faceX - 13, y + h / 2 - 16, 26, 6);
  text('🦃', x + w + 10, y + h - 2, 22, PALETTE.text, 'left');
  if (danger) text('HE IS RIGHT BEHIND YOU!', x + w / 2, y - 26, 16, PALETTE.danger, 'center', 'bold');
}

function sprintMeter(ctx, text, state) {
  const x = 176;
  const y = 668;
  text('SPRINT  (SHIFT = dash)', x, y - 8, 14, PALETTE.text, 'left', 'bold');
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, 200, 20);
  ctx.fillStyle = state.player.dashing ? PALETTE.gold : '#7ec8f2';
  ctx.fillRect(x, y, 200 * (state.player.sprint / 100), 20);
  ctx.strokeStyle = PALETTE.text;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, 200, 20);
}

export function drawHud(ctx, text, state, zone) {
  // Top bar: a dark strip so the numbers read over any zone sky.
  ctx.fillStyle = 'rgba(20, 12, 4, 0.62)';
  ctx.fillRect(0, 0, FIELD.width, 92);
  text(`SCORE ${Math.floor(state.score).toLocaleString('en-US')}`, 24, 46, 40, PALETTE.gold, 'left', 'bold');
  text(`RUN ${Math.floor(state.distance).toLocaleString('en-US')} m`, 24, 74, 15, PALETTE.muted, 'left');
  const left = Math.max(0, TOTAL_DISTANCE - state.distance);
  text(`${Math.ceil(left).toLocaleString('en-US')} m LEFT`, FIELD.width / 2, 46, 34, PALETTE.text, 'center', 'bold');
  text(`${zone.name} — ${zone.sub}`, FIELD.width / 2, 74, 17, PALETTE.muted, 'center', 'bold');
  hearts(ctx, text, state);
  // Combo, speed and zone progress, under the top bar.
  if (state.multiplier > 1) {
    text(`COMBO x${state.multiplier}  (${state.combo} clean)`, 24, 128, 22, PALETTE.orange, 'left', 'bold');
  } else if (state.combo > 0) {
    text(`COMBO ${state.combo} clean`, 24, 128, 20, PALETTE.muted, 'left', 'bold');
  }
  text(`${state.speed.toFixed(1)} m/s`, FIELD.width - 24, 128, 20, PALETTE.text, 'right', 'bold');
  // Zone progress: farmyard, barn, kitchen, window.
  const px = FIELD.width / 2 - 200;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(px, 108, 400, 10);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(px, 108, 400 * (state.distance / TOTAL_DISTANCE), 10);
  ctx.strokeStyle = PALETTE.text;
  ctx.lineWidth = 1;
  ctx.strokeRect(px, 108, 400, 10);
  sprintMeter(ctx, text, state);
  farmerGapMeter(ctx, text, state);
}

// The farmer gap meter's pulse: the renderer can ask whether the meter is
// in its danger flash this frame, for a red vignette.
export function gapIsDanger(state) {
  return state.farmer.gap < 28;
}
