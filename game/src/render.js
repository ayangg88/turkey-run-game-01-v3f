// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred. Everything
// is flat canvas shapes: a chunky turkey with squash-and-stretch, a comic
// farmer with a flat cap and a net, fences, hay carts, pumpkins, swinging
// knives and glowing ovens, across a farmyard day, a barn dusk and a kitchen
// night. The HUD and the screens live in hud.js and screens.js; this file
// paints the world itself.

import { FIELD, FONT, LANES, PALETTE, ZONES } from './config.js';
import {
  KIND_CART, KIND_FENCE, KIND_KNIFE, KIND_OVEN, KIND_PUMPKIN,
  knifeIsDown, ovenIsBurning, ovenIsWarning,
} from './hazards.js';
import { PICKUP_CORN, PICKUP_FEATHER, PICKUP_PIE } from './world.js';
import { drawHud } from './hud.js';
import { drawOver, drawPaused, drawTitle, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './screens.js';
import { farmerDrawSize } from './farmer.js';

export { SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER };

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, dpr: 1 };
  /** Scroll offset for the ground dashes and lane markings. */
  let scroll = 0;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    view.dpr = ratio;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view.x = (canvas.width - FIELD.width * view.scale) / 2;
    view.y = (canvas.height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight || ''} ${size}px ${FONT}`);
    ctx.font = fonts.get(key);
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function skyAndHills(zone, elapsed) {
    const grad = ctx.createLinearGradient(0, 0, 0, 460);
    grad.addColorStop(0, zone.sky[0]);
    grad.addColorStop(1, zone.sky[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, 480);
    // Sun by day, moon by night, a low amber sun at dusk.
    ctx.fillStyle = zone.name === 'KITCHEN' ? '#f4ead0' : '#fff3c4';
    ctx.beginPath();
    ctx.arc(1080, zone.name === 'BARN' ? 150 : 110, zone.name === 'KITCHEN' ? 42 : 58, 0, Math.PI * 2);
    ctx.fill();
    if (zone.name === 'KITCHEN') {
      ctx.fillStyle = 'rgba(244, 234, 208, 0.25)';
      ctx.beginPath();
      ctx.arc(1080, 110, 70, 0, Math.PI * 2);
      ctx.fill();
    }
    // Rolling hills, drifting slowly with the scroll.
    ctx.fillStyle = zone.grass;
    ctx.beginPath();
    ctx.moveTo(0, 430);
    for (let x = 0; x <= FIELD.width; x += 80) {
      ctx.lineTo(x, 400 + Math.sin((x + scroll * 0.2) * 0.006) * 22);
    }
    ctx.lineTo(FIELD.width, 480);
    ctx.lineTo(0, 480);
    ctx.closePath();
    ctx.fill();
  }

  function barnSilhouette(zone) {
    if (zone.name !== 'BARN') return;
    ctx.fillStyle = '#5e2f1e';
    ctx.fillRect(880, 240, 260, 200);
    ctx.beginPath();
    ctx.moveTo(860, 244);
    ctx.lineTo(1010, 150);
    ctx.lineTo(1160, 244);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3c1d12';
    ctx.fillRect(980, 330, 60, 110);
    ctx.fillStyle = '#f2c94c';
    ctx.fillRect(900, 270, 40, 40);
    ctx.fillRect(1080, 270, 40, 40);
  }

  function kitchenWall(zone, distance) {
    if (zone.name !== 'KITCHEN' && zone.name !== 'THE WINDOW') return;
    // A kitchen wall of ovens below the HUD strip, and the window at the end.
    ctx.fillStyle = '#241a30';
    ctx.fillRect(0, 96, FIELD.width, 110);
    ctx.fillStyle = '#3a3a44';
    for (let i = 0; i < 5; i += 1) {
      const x = 60 + i * 240;
      ctx.fillRect(x, 110, 180, 86);
      ctx.fillStyle = '#15151c';
      ctx.fillRect(x + 14, 122, 152, 46);
      ctx.fillStyle = '#f2a93b';
      ctx.beginPath();
      ctx.arc(x + 90, 145, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3a3a44';
    }
    if (zone.name === 'THE WINDOW') {
      // Dawn light through the open window: the way out.
      ctx.fillStyle = '#ffe9b0';
      ctx.fillRect(1120, 210, 140, 190);
      ctx.fillStyle = '#7fae4e';
      ctx.fillRect(1120, 340, 140, 60);
      ctx.fillStyle = '#2b1a0c';
      ctx.fillRect(1184, 210, 12, 190);
      ctx.fillRect(1120, 298, 140, 12);
    }
  }

  function drawLanes(zone) {
    // The track: three bands, near widest, far narrowest, with dashed
    // centre lines scrolling past so speed is visible.
    ctx.fillStyle = zone.ground;
    ctx.fillRect(0, 400, FIELD.width, 320);
    for (let i = 0; i < LANES.length; i += 1) {
      const lane = LANES[i];
      ctx.fillStyle = i === 1 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.05)';
      ctx.fillRect(0, lane.y - 52 * lane.scale, FIELD.width, 104 * lane.scale);
    }
    ctx.strokeStyle = PALETTE.laneLine;
    ctx.lineWidth = 3;
    ctx.setLineDash([26, 30]);
    ctx.lineDashOffset = -scroll;
    for (let i = 0; i < LANES.length; i += 1) {
      const lane = LANES[i];
      ctx.beginPath();
      ctx.moveTo(0, lane.y + 52 * lane.scale);
      ctx.lineTo(FIELD.width, lane.y + 52 * lane.scale);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  function drawTurkey(p, x, elapsed) {
    const lane = LANES[p.lane];
    const s = lane.scale;
    const w = 74 * s;
    const h = 62 * s;
    const groundY = p.y - p.jumpH * s;
    const bob = p.jumpH === 0 && !p.sliding ? Math.sin(elapsed * 14) * 2 : 0;
    const cy = groundY + bob;
    const squash = p.squash;
    // Blink while invulnerable after a hit: drawn faded, never hidden.
    const blink = p.invulnerable > 0 && Math.floor(p.invulnerable * 10) % 2 === 0;
    ctx.save();
    if (blink) ctx.globalAlpha = 0.35;
    ctx.translate(x, cy);
    ctx.scale(1 + (1 - squash) * 0.4, squash);
    ctx.rotate(p.lean * 0.12);
    // Tail fan, fanned behind.
    for (let i = 0; i < 4; i += 1) {
      ctx.fillStyle = PALETTE.tail[i];
      ctx.beginPath();
      ctx.ellipse(-w * 0.32 - i * 4 * s, -h * 0.42 - i * 3 * s, 20 * s, 30 * s, -0.5 - i * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    // Body: a big chunky ellipse, lower when sliding.
    const bodyH = p.sliding ? h * 0.42 : h * 0.62;
    ctx.fillStyle = PALETTE.turkeyBody;
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.28, w * 0.42, bodyH, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.turkeyDark;
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.22, w * 0.26, bodyH * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Wing.
    ctx.fillStyle = PALETTE.turkeyDark;
    ctx.beginPath();
    ctx.ellipse(-w * 0.05, -h * 0.3, w * 0.2, h * 0.28, -0.4, 0, Math.PI * 2);
    ctx.fill();
    // Head, beak and wattle, up front and high.
    const headY = p.sliding ? -h * 0.42 : -h * 0.72;
    ctx.fillStyle = PALETTE.head;
    ctx.beginPath();
    ctx.arc(w * 0.3, headY, 13 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.beak;
    ctx.beginPath();
    ctx.moveTo(w * 0.3 + 10 * s, headY - 2);
    ctx.lineTo(w * 0.3 + 24 * s, headY + 3);
    ctx.lineTo(w * 0.3 + 10 * s, headY + 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.wattle;
    ctx.beginPath();
    ctx.ellipse(w * 0.3 + 4 * s, headY + 11 * s, 5 * s, 8 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // Eye, wide with the chase.
    ctx.fillStyle = '#1c1410';
    ctx.beginPath();
    ctx.arc(w * 0.3 + 4 * s, headY - 3 * s, 3.4 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(w * 0.3 + 5 * s, headY - 4 * s, 1.2 * s, 0, Math.PI * 2);
    ctx.fill();
    // Legs, pumping; tucked when sliding or jumping.
    ctx.strokeStyle = PALETTE.beak;
    ctx.lineWidth = 4 * s;
    if (p.jumpH > 0) {
      ctx.beginPath();
      ctx.moveTo(-6 * s, -h * 0.05);
      ctx.lineTo(-2 * s, h * 0.12);
      ctx.moveTo(8 * s, -h * 0.05);
      ctx.lineTo(14 * s, h * 0.1);
      ctx.stroke();
    } else if (!p.sliding) {
      const run = Math.sin(elapsed * 16) * 8 * s;
      ctx.beginPath();
      ctx.moveTo(-6 * s, -h * 0.05);
      ctx.lineTo(-6 * s + run, h * 0.14);
      ctx.moveTo(8 * s, -h * 0.05);
      ctx.lineTo(8 * s - run, h * 0.14);
      ctx.stroke();
    }
    ctx.restore();
    // Shield ring.
    if (p.shield) {
      ctx.strokeStyle = 'rgba(127, 214, 122, 0.9)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, cy - h * 0.35, w * 0.72, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawFarmer(farmer, p, elapsed) {
    const close = 1 - farmer.gap / 100;
    const s = farmerDrawSize(close);
    const x = 300 - 150 - close * 120;
    const y = LANES[p.lane].y + 6;
    const legSwing = Math.sin(farmer.runPhase) * 10 * s;
    ctx.save();
    ctx.translate(x, y);
    // Legs.
    ctx.strokeStyle = '#2c2118';
    ctx.lineWidth = 6 * s;
    ctx.beginPath();
    ctx.moveTo(0, -34 * s);
    ctx.lineTo(-8 * s + legSwing, 0);
    ctx.moveTo(0, -34 * s);
    ctx.lineTo(8 * s - legSwing, 0);
    ctx.stroke();
    // Body: blue overalls over a red shirt.
    ctx.fillStyle = PALETTE.farmerShirt;
    ctx.fillRect(-16 * s, -78 * s, 32 * s, 46 * s);
    ctx.fillStyle = PALETTE.red;
    ctx.fillRect(-16 * s, -78 * s, 32 * s, 12 * s);
    // Head and flat cap.
    ctx.fillStyle = PALETTE.farmerSkin;
    ctx.beginPath();
    ctx.arc(0, -92 * s, 15 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.farmerHat;
    ctx.beginPath();
    ctx.ellipse(0, -102 * s, 18 * s, 7 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-18 * s, -106 * s, 36 * s, 5 * s);
    // Moustache and a very determined eye.
    ctx.fillStyle = '#5e3d22';
    ctx.fillRect(-8 * s, -86 * s, 16 * s, 4 * s);
    // The net, held out in front.
    ctx.strokeStyle = '#8a6a3e';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(14 * s, -66 * s);
    ctx.lineTo(44 * s, -78 * s);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,243,214,0.85)';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.arc(52 * s, -82 * s, 16 * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(52 * s - 16 * s, -82 * s);
    ctx.lineTo(52 * s + 16 * s, -82 * s);
    ctx.moveTo(52 * s, -82 * s - 16 * s);
    ctx.lineTo(52 * s, -82 * s + 16 * s);
    ctx.stroke();
    ctx.restore();
  }

  function drawHazard(h) {
    const lane = LANES[h.lane];
    const s = lane.scale;
    const groundY = lane.y;
    if (h.kind === KIND_FENCE) {
      ctx.fillStyle = PALETTE.fence;
      ctx.fillRect(h.x - h.w / 2, groundY - 64 * s, 8 * s, 64 * s);
      ctx.fillRect(h.x + h.w / 2 - 8 * s, groundY - 64 * s, 8 * s, 64 * s);
      ctx.fillRect(h.x - h.w / 2 - 6, groundY - 58 * s, h.w + 12, 9 * s);
      ctx.fillRect(h.x - h.w / 2 - 6, groundY - 34 * s, h.w + 12, 9 * s);
      text('JUMP!', h.x, groundY - 76 * s, 15, PALETTE.gold, 'center', 'bold');
      return;
    }
    if (h.kind === KIND_CART) {
      ctx.fillStyle = PALETTE.cart;
      ctx.fillRect(h.x - h.w / 2, groundY - 66 * s, h.w, 34 * s);
      ctx.fillStyle = '#c98f4e';
      ctx.fillRect(h.x - h.w / 2, groundY - 66 * s, h.w, 10 * s);
      ctx.fillStyle = '#5e3d22';
      ctx.beginPath();
      ctx.arc(h.x - h.w / 2 + 12, groundY - 8 * s, 9 * s, 0, Math.PI * 2);
      ctx.arc(h.x + h.w / 2 - 12, groundY - 8 * s, 9 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8a6a3e';
      ctx.fillRect(h.x - h.w / 2, groundY - 32 * s, h.w, 6 * s);
      text('SLIDE!', h.x, groundY - 78 * s, 15, PALETTE.gold, 'center', 'bold');
      return;
    }
    if (h.kind === KIND_PUMPKIN) {
      ctx.save();
      ctx.translate(h.x, groundY - 22 * s);
      ctx.rotate(h.phase * 0.4);
      ctx.fillStyle = PALETTE.pumpkin;
      ctx.beginPath();
      ctx.ellipse(0, 0, 26 * s, 22 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c2570f';
      ctx.lineWidth = 3 * s;
      ctx.beginPath();
      ctx.ellipse(0, 0, 12 * s, 22 * s, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#3d6b35';
      ctx.fillRect(-3 * s, -28 * s, 6 * s, 10 * s);
      ctx.restore();
      return;
    }
    if (h.kind === KIND_KNIFE) {
      const down = knifeIsDown(h);
      const angle = down ? 0.9 : -0.7;
      ctx.save();
      ctx.translate(h.x, groundY - 96 * s);
      ctx.rotate(angle);
      ctx.fillStyle = PALETTE.knifeBlade;
      ctx.beginPath();
      ctx.moveTo(-8 * s, 0);
      ctx.lineTo(8 * s, 0);
      ctx.lineTo(0, 62 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.knifeHandle;
      ctx.fillRect(-7 * s, -22 * s, 14 * s, 24 * s);
      ctx.restore();
      ctx.fillStyle = '#5e3d22';
      ctx.fillRect(h.x - 4, groundY - 104 * s, 8, 10);
      if (!down) text('NOW!', h.x, groundY - 116 * s, 14, PALETTE.safe, 'center', 'bold');
      return;
    }
    // KIND_OVEN: a door in the floor that bursts flames across the lane.
    const warning = ovenIsWarning(h);
    const burning = ovenIsBurning(h);
    ctx.fillStyle = PALETTE.oven;
    ctx.fillRect(h.x - h.w / 2, groundY - 26 * s, h.w, 26 * s);
    ctx.fillStyle = '#15151c';
    ctx.fillRect(h.x - h.w / 2 + 10, groundY - 20 * s, h.w - 20, 14 * s);
    if (warning) {
      const rattle = Math.sin(h.warnT * 40) * 3;
      ctx.strokeStyle = PALETTE.danger;
      ctx.lineWidth = 4;
      ctx.strokeRect(h.x - h.w / 2 + rattle, groundY - 30 * s, h.w, 30 * s);
      text('!', h.x, groundY - 44 * s, 26, PALETTE.danger, 'center', 'bold');
    }
    if (burning) {
      for (let i = 0; i < 3; i += 1) {
        ctx.fillStyle = PALETTE.flame[i];
        const fh = (96 - i * 26) * s * (0.9 + Math.sin(h.flameT * 22 + i) * 0.12);
        ctx.beginPath();
        ctx.ellipse(h.x + (i - 1) * 26 * s, groundY - fh / 2, 20 * s, fh / 2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawPickup(pk) {
    const lane = LANES[pk.lane];
    const s = lane.scale;
    const y = lane.y - 30 * s + Math.sin(pk.bob) * 4;
    if (pk.kind === PICKUP_CORN) {
      ctx.fillStyle = PALETTE.corn;
      ctx.beginPath();
      ctx.ellipse(pk.x, y, 12 * s, 18 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.cornHusk;
      ctx.beginPath();
      ctx.moveTo(pk.x - 10 * s, y + 8 * s);
      ctx.lineTo(pk.x, y + 26 * s);
      ctx.lineTo(pk.x + 10 * s, y + 8 * s);
      ctx.closePath();
      ctx.fill();
      return;
    }
    if (pk.kind === PICKUP_FEATHER) {
      ctx.fillStyle = PALETTE.feather;
      ctx.beginPath();
      ctx.ellipse(pk.x, y, 8 * s, 16 * s, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#9db8c9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pk.x, y - 14 * s);
      ctx.lineTo(pk.x + 4 * s, y + 14 * s);
      ctx.stroke();
      text('SHIELD', pk.x, y - 24 * s, 12, PALETTE.text, 'center', 'bold');
      return;
    }
    // Pie slice: restores a heart.
    ctx.fillStyle = PALETTE.pie;
    ctx.beginPath();
    ctx.moveTo(pk.x, y);
    ctx.lineTo(pk.x + 22 * s, y - 6 * s);
    ctx.lineTo(pk.x + 20 * s, y + 14 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f2c94c';
    ctx.beginPath();
    ctx.arc(pk.x + 12 * s, y + 2, 4 * s, 0, Math.PI * 2);
    ctx.fill();
    text('+1 ♥', pk.x, y - 22 * s, 13, PALETTE.heart, 'center', 'bold');
  }

  function drawButtons(buttons) {
    for (let i = 0; i < buttons.length; i += 1) {
      const b = buttons[i];
      ctx.fillStyle = 'rgba(43, 26, 12, 0.72)';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = PALETTE.button;
      ctx.lineWidth = 3;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      text(b.label, b.x + b.w / 2, b.y + b.h / 2 + 7, b.label.length > 5 ? 15 : 20, PALETTE.button, 'center', 'bold');
    }
  }

  /** Paint one frame: the world, then the HUD, then the screen's panel. */
  function draw(state, screen, best, bestScore, muted, buttons) {
    scroll += state.speed * 40 * (1 / 60);
    const zone = ZONES[state.zoneIndex];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (state.shake > 0) {
      const mag = state.shake * 14;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }
    skyAndHills(zone, state.elapsed);
    barnSilhouette(zone);
    drawLanes(zone);
    kitchenWall(zone, state.distance);
    for (let i = 0; i < state.pickups.length; i += 1) {
      if (state.pickups[i].active) drawPickup(state.pickups[i]);
    }
    for (let i = 0; i < state.hazards.length; i += 1) {
      if (state.hazards[i].active) drawHazard(state.hazards[i]);
    }
    drawFarmer(state.farmer, state.player, state.elapsed);
    drawTurkey(state.player, 300, state.elapsed);
    drawHud(ctx, text, state, zone);
    if (buttons && buttons.length) drawButtons(buttons);
    if (screen === SCREEN_TITLE) drawTitle(ctx, text, best, bestScore, muted);
    else if (screen === SCREEN_PAUSED) drawPaused(ctx, text, muted);
    else if (screen === SCREEN_OVER) drawOver(ctx, text, state, best, bestScore, muted);
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    /** Convert a client (mouse) point to logical playfield coordinates. */
    toLogical(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const x = ((clientX - rect.left) / rect.width) * FIELD.width;
      const y = ((clientY - rect.top) / rect.height) * FIELD.height;
      if (x < 0 || x > FIELD.width || y < 0 || y > FIELD.height) return null;
      return { x, y };
    },
  };
}
