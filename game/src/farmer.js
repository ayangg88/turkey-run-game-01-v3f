// Farmer Bram, the chase behind the turkey. He never appears on screen as
// a timer alone: a big gap meter in the HUD shows him, and he is drawn
// running behind Gobble, closer whenever the gap shrinks. A clean dodge
// pushes him back; a stumble lets him close in. When the gap hits zero he
// catches the turkey: a heart is lost, Gobble is knocked forward, and the
// gap opens again with brief invulnerability. Three catches end the run.

import { FARMER } from './config.js';

export const CAUGHT_NONE = 0;
export const CAUGHT_NOW = 1;

export function createFarmer() {
  const farmer = {
    /** 0..100: how far behind Gobble Bram is. 100 is far, 0 is caught. */
    gap: FARMER.startGap,
    /** Clean dodges since the last stumble: a streak pushes him back. */
    streak: 0,
    /** Seconds since the last stumble, for the chase sting. */
    sinceStumble: 99,
    /** Running-cycle phase, for the draw. */
    runPhase: 0,
  };

  function reset() {
    farmer.gap = FARMER.startGap;
    farmer.streak = 0;
    farmer.sinceStumble = 99;
    farmer.runPhase = 0;
  }

  /** A hazard slipped past cleanly: the gap opens, the streak grows. */
  function onCleanDodge() {
    farmer.gap = Math.min(100, farmer.gap + FARMER.dodgeGain);
    farmer.streak += 1;
    if (farmer.streak % FARMER.streakBonusEvery === 0) {
      farmer.gap = Math.min(100, farmer.gap + FARMER.streakBonus);
    }
  }

  /** Corn picked up on the run: a small breather, Bram falls back a little. */
  function onCorn() {
    farmer.gap = Math.min(100, farmer.gap + FARMER.cornGain);
  }

  /**
   * A stumble (a hit while unshielded): Bram closes in fast. Returns
   * CAUGHT_NOW when the gap closes entirely, and re-opens it.
   */
  function onStumble() {
    farmer.gap -= FARMER.stumbleLoss;
    farmer.streak = 0;
    farmer.sinceStumble = 0;
    if (farmer.gap <= 0) {
      farmer.gap = FARMER.gapAfterCatch;
      return CAUGHT_NOW;
    }
    return CAUGHT_NONE;
  }

  /** The farmer creeps closer while Gobble only jogs; he runs faster too. */
  function update(dt, speed) {
    farmer.sinceStumble += dt;
    farmer.gap = Math.max(0, farmer.gap - FARMER.creepPerSecond * dt);
    farmer.runPhase += dt * (6 + speed * 0.55);
  }

  /** How close Bram is, 0 (far) to 1 (on Gobble's tail). */
  function closeness() {
    return 1 - farmer.gap / 100;
  }

  /** True while Bram is close enough to deserve the chase sting. */
  function isClosingIn() {
    return farmer.gap < 28;
  }

  return { state: farmer, reset, onCleanDodge, onCorn, onStumble, update, closeness, isClosingIn };
}

// The farmer's draw pose: he leans forward, flat cap low, net in hand, legs
// pumping. `closeness` (0..1) sets how large and how near he is drawn.
export function farmerDrawSize(closeness) {
  return 0.62 + closeness * 0.55;
}
