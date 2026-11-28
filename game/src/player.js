// The turkey, Gobble: lane, jump, slide and dash. The turkey stays at a
// fixed x while the world scrolls; its lane is a smooth glide between the
// three bands, its jump is real vertical physics, and its slide and dash are
// short timed states. No drawing and no input here — the world feeds this
// module actions and steps it, and the renderer reads its pose.

import { LANES, PLAYER_X, TURKEY } from './config.js';

export function createPlayer() {
  const player = {
    /** Lane index: 0 far, 1 mid, 2 near. */
    lane: 1,
    /** Current ground-line y, gliding toward the lane's line. */
    y: LANES[1].y,
    /** Height above the ground line while jumping (0 = on the ground). */
    jumpH: 0,
    vy: 0,
    sliding: false,
    slideT: 0,
    dashing: false,
    dashT: 0,
    /** Sprint meter 0..100: the dash drains it, running refills it. */
    sprint: 100,
    shield: false,
    invulnerable: 0,
    /** Squash-and-stretch: 1 is normal, <1 squashed, >1 stretched. */
    squash: 1,
    /** Facing lean while switching lanes, -1..1. */
    lean: 0,
    stepT: 0,
  };

  function scale() {
    return LANES[player.lane].scale;
  }

  /** Half-width of the turkey's hitbox at its current lane scale. */
  function halfWidth() {
    return (TURKEY.width * scale()) / 2;
  }

  function switchLane(dir) {
    const next = player.lane + dir;
    if (next < 0 || next > LANES.length - 1) return false;
    player.lane = next;
    return true;
  }

  function jump() {
    if (player.jumpH > 0) return false;
    if (player.sliding) return false;
    player.vy = TURKEY.jumpVelocity;
    player.jumpH = 0.001;
    player.squash = 1.18;
    return true;
  }

  function slide() {
    if (player.jumpH > 0) return false;
    if (player.sliding) return false;
    player.sliding = true;
    player.slideT = TURKEY.slideSeconds;
    player.squash = 0.72;
    return true;
  }

  function dash() {
    if (player.dashing) return false;
    if (player.sprint < 25) return false;
    player.dashing = true;
    player.dashT = TURKEY.dashSeconds;
    player.sprint -= 25;
    return true;
  }

  function hurt(seconds) {
    player.invulnerable = Math.max(player.invulnerable, seconds);
  }

  /** One fixed step. Returns true on a footstep beat (for the step sound). */
  function update(dt) {
    // Glide toward the current lane's ground line.
    const targetY = LANES[player.lane].y;
    const dy = targetY - player.y;
    player.y += dy * Math.min(1, dt * 14);
    player.lean += ((dy === 0 ? 0 : Math.sign(dy) * 0.5) - player.lean) * Math.min(1, dt * 10);

    // Jump physics: rise, then fall back to the ground line.
    if (player.jumpH > 0 || player.vy !== 0) {
      player.vy -= TURKEY.gravity * dt;
      player.jumpH += player.vy * dt;
      if (player.jumpH <= 0) {
        player.jumpH = 0;
        player.vy = 0;
        player.squash = 0.78;
      }
    }
    player.squash += (1 - player.squash) * Math.min(1, dt * 8);

    if (player.sliding) {
      player.slideT -= dt;
      if (player.slideT <= 0) player.sliding = false;
    }
    if (player.dashing) {
      player.dashT -= dt;
      player.sprint = Math.max(0, player.sprint - TURKEY.dashDrain * dt);
      if (player.dashT <= 0) player.dashing = false;
    } else {
      player.sprint = Math.min(100, player.sprint + TURKEY.sprintRegen * dt);
    }
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    // Footstep beat while running on the ground.
    let stepped = false;
    if (player.jumpH === 0 && !player.sliding) {
      player.stepT -= dt;
      if (player.stepT <= 0) {
        player.stepT = 0.32;
        stepped = true;
      }
    }
    return stepped;
  }

  function reset() {
    player.lane = 1;
    player.y = LANES[1].y;
    player.jumpH = 0;
    player.vy = 0;
    player.sliding = false;
    player.slideT = 0;
    player.dashing = false;
    player.dashT = 0;
    player.sprint = 100;
    player.shield = false;
    player.invulnerable = 0;
    player.squash = 1;
    player.lean = 0;
    player.stepT = 0;
  }

  return {
    state: player,
    x: PLAYER_X,
    scale, halfWidth, switchLane, jump, slide, dash, hurt, update, reset,
    /** Draw height of the turkey at its current lane scale. */
    height() { return TURKEY.height * scale(); },
    /** Is the turkey high enough to clear a fence of `height` pixels? */
    clears(height) { return player.jumpH > height; },
  };
}
