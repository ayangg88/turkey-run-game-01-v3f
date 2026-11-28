// The world: the run itself, with no drawing and no browser in it. It owns
// the turkey, the farmer, the hazards and the pickups, and advances one
// fixed step at a time, returning what happened as bit flags so the caller
// can play sounds and change screens without the world knowing about them.
// Distance is metres; score is distance plus corn and clean dodges, times
// the combo multiplier. The run ends escaped at 3,000 m, or caught when
// the farmer's gap closes with no hearts left.

import {
  COMBO, HEARTS, RUN, SCORE, SPAWN, TOTAL_DISTANCE, ZONES,
} from './config.js';
import { createPlayer } from './player.js';
import { CAUGHT_NOW, createFarmer } from './farmer.js';
import {
  createHazards, hazardHits, KIND_OVEN,
} from './hazards.js';
import { range } from './random.js';
import {
  ACTION_DASH, ACTION_JUMP, ACTION_LEFT, ACTION_RIGHT, ACTION_SLIDE,
} from './input.js';

export const EVENT_CORN = 1;
export const EVENT_HIT = 2;
export const EVENT_CAUGHT = 4;
export const EVENT_ESCAPED = 8;
export const EVENT_DODGE = 16;
export const EVENT_SHIELD = 32;
export const EVENT_PIE = 64;
export const EVENT_STING = 128;

export const PICKUP_CORN = 0;
export const PICKUP_FEATHER = 1;
export const PICKUP_PIE = 2;

const PICKUP_POOL = 40;

export function createWorld(random) {
  const player = createPlayer();
  const farmer = createFarmer();
  const hazards = createHazards(random);
  const pickups = [];
  for (let i = 0; i < PICKUP_POOL; i += 1) {
    pickups.push({ active: false, kind: PICKUP_CORN, lane: 1, x: 0, bob: 0 });
  }

  const state = {
    player: player.state,
    farmer: farmer.state,
    hazards: hazards.items,
    pickups,
    score: 0,
    combo: 0,
    bestCombo: 0,
    multiplier: 1,
    hearts: HEARTS,
    distance: 0,
    speed: RUN.startSpeed,
    zoneIndex: 0,
    elapsed: 0,
    spawnTimer: 0.8,
    cornTimer: 1.6,
    shake: 0,
    escaped: false,
    over: false,
    stingPlayed: false,
  };

  function zoneOf(distance) {
    for (let i = 0; i < ZONES.length; i += 1) {
      if (distance < ZONES[i].until) return i;
    }
    return ZONES.length - 1;
  }

  function speedAt(distance) {
    const t = Math.min(1, distance / TOTAL_DISTANCE);
    return RUN.startSpeed + (RUN.endSpeed - RUN.startSpeed) * t;
  }

  function reset() {
    player.reset();
    farmer.reset();
    hazards.reset();
    for (let i = 0; i < pickups.length; i += 1) pickups[i].active = false;
    state.score = 0;
    state.combo = 0;
    state.bestCombo = 0;
    state.multiplier = 1;
    state.hearts = HEARTS;
    state.distance = 0;
    state.speed = RUN.startSpeed;
    state.zoneIndex = 0;
    state.elapsed = 0;
    state.spawnTimer = 0.8;
    state.cornTimer = 1.6;
    state.shake = 0;
    state.escaped = false;
    state.over = false;
    state.stingPlayed = false;
  }

  function freePickup() {
    for (let i = 0; i < pickups.length; i += 1) {
      if (!pickups[i].active) return pickups[i];
    }
    return null;
  }

  /** A line of corn in one lane, with a rare feather or pie at its tail. */
  function spawnPickups() {
    const lane = Math.floor(random() * 3);
    const count = 4 + Math.floor(random() * 2);
    for (let i = 0; i < count; i += 1) {
      const p = freePickup();
      if (!p) return;
      p.active = true;
      p.kind = PICKUP_CORN;
      p.lane = lane;
      p.x = SPAWN.spawnX + i * 56;
      p.bob = random() * Math.PI * 2;
    }
    const roll = random();
    const bonus = freePickup();
    if (bonus && roll < SPAWN.featherChance + SPAWN.pieChance) {
      bonus.active = true;
      bonus.kind = roll < SPAWN.featherChance ? PICKUP_FEATHER : PICKUP_PIE;
      bonus.lane = Math.floor(random() * 3);
      bonus.x = SPAWN.spawnX + count * 56 + 40;
      bonus.bob = 0;
    }
  }

  function addCombo() {
    state.combo += 1;
    if (state.combo > state.bestCombo) state.bestCombo = state.combo;
    state.multiplier = Math.min(
      5,
      1 + Math.floor(state.combo / COMBO.perStep),
    );
  }

  function breakCombo() {
    state.combo = 0;
    state.multiplier = 1;
  }

  /** A stumble: the farmer closes in; a catch costs a heart. */
  function stumble() {
    breakCombo();
    state.shake = 0.35;
    const caught = farmer.onStumble();
    if (caught === CAUGHT_NOW) {
      state.hearts -= 1;
      player.hurt(2.2);
      if (state.hearts <= 0) {
        state.over = true;
        return EVENT_CAUGHT;
      }
      return EVENT_HIT;
    }
    player.hurt(1.4);
    return EVENT_HIT;
  }

  /**
   * One fixed step. `actions` is the input bit flags for this step.
   * With `harmless` set (the title screen's backdrop) the run scrolls but
   * nothing scores, nothing hurts, and the farmer never catches.
   */
  function step(dt, actions, harmless) {
    let events = 0;
    state.elapsed += dt;
    state.zoneIndex = zoneOf(state.distance);
    state.speed = speedAt(state.distance) + (player.state.dashing ? RUN.dashBonus : 0);
    const scrollPx = state.speed * RUN.pxPerMetre;

    if (!harmless) {
      if (actions & ACTION_LEFT) player.switchLane(-1);
      if (actions & ACTION_RIGHT) player.switchLane(1);
      if (actions & ACTION_JUMP) player.jump();
      if (actions & ACTION_SLIDE) player.slide();
      if (actions & ACTION_DASH) player.dash();
    }
    player.update(dt);
    farmer.update(dt, state.speed);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);

    // Distance and score tick with the run.
    if (!harmless) {
      state.distance += state.speed * dt;
      state.score += state.speed * dt * SCORE.perMetre * state.multiplier * 0.1;
      if (state.distance >= TOTAL_DISTANCE) {
        state.distance = TOTAL_DISTANCE;
        state.escaped = true;
        state.over = true;
        return EVENT_ESCAPED;
      }
    }

    // Waves and pickups arrive faster as the run speeds up.
    const progress = Math.min(1, state.distance / TOTAL_DISTANCE);
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      hazards.spawnWave(state.zoneIndex);
      const interval = SPAWN.startInterval + (SPAWN.endInterval - SPAWN.startInterval) * progress;
      state.spawnTimer += interval * range(random, 0.85, 1.2);
    }
    state.cornTimer -= dt;
    if (state.cornTimer <= 0) {
      spawnPickups();
      state.cornTimer += SPAWN.cornEvery * range(random, 0.8, 1.25);
    }

    hazards.update(dt, scrollPx);
    for (let i = 0; i < pickups.length; i += 1) {
      const p = pickups[i];
      if (!p.active) continue;
      p.x -= scrollPx * dt;
      p.bob += dt * 5;
      if (p.x < SPAWN.despawnX) p.active = false;
    }

    if (harmless) return 0;

    // Clean dodges: a hazard slipping past Gobble pushes Bram back.
    const p = {
      lane: player.state.lane, x: player.x, jumpH: player.state.jumpH,
      sliding: player.state.sliding, halfWidth: () => player.halfWidth(),
    };
    for (let i = 0; i < hazards.items.length; i += 1) {
      const h = hazards.items[i];
      if (!h.active) continue;
      if (!h.passed && h.x < player.x - h.w - 20) {
        h.passed = true;
        if (h.lane === player.state.lane) {
          addCombo();
          farmer.onCleanDodge();
          state.score += SCORE.perDodge * state.multiplier;
          events |= EVENT_DODGE;
        }
      }
      if (hazardHits(h, p)) {
        if (player.state.invulnerable > 0) continue;
        if (player.state.shield) {
          player.state.shield = false;
          player.hurt(1.4);
          h.active = false;
          events |= EVENT_SHIELD;
          continue;
        }
        h.active = false;
        events |= stumble();
        if (state.over) return events;
      }
      if (h.kind === KIND_OVEN && h.warnT > 0 && h.warnT < 0.9 && !h.warnSounded) {
        h.warnSounded = true;
      }
    }

    // Pickups: corn scores, a feather shields, a pie restores a heart.
    for (let i = 0; i < pickups.length; i += 1) {
      const pk = pickups[i];
      if (!pk.active) continue;
      if (pk.lane !== player.state.lane) continue;
      if (Math.abs(pk.x - player.x) > 46) continue;
      if (player.state.jumpH > 70) continue;
      pk.active = false;
      if (pk.kind === PICKUP_CORN) {
        addCombo();
        farmer.onCorn();
        state.score += SCORE.perCorn * state.multiplier;
        events |= EVENT_CORN;
      } else if (pk.kind === PICKUP_FEATHER) {
        player.state.shield = true;
        events |= EVENT_SHIELD;
      } else if (pk.kind === PICKUP_PIE) {
        state.hearts = Math.min(HEARTS, state.hearts + 1);
        events |= EVENT_PIE;
      }
    }

    // The chase sting, once, when Bram gets dangerously close.
    if (farmer.isClosingIn() && !state.stingPlayed) {
      state.stingPlayed = true;
      events |= EVENT_STING;
    } else if (!farmer.isClosingIn()) {
      state.stingPlayed = false;
    }

    return events;
  }

  /** Test hook for the screenshot scenes: jump the run to a distance. */
  function setDistance(d) {
    state.distance = d;
    state.zoneIndex = zoneOf(d);
    state.speed = speedAt(d);
  }

  reset();
  return {
    state, reset, step, setDistance,
    player, farmer, hazards,
    zone() { return ZONES[state.zoneIndex]; },
    distanceLeft() { return Math.max(0, TOTAL_DISTANCE - state.distance); },
  };
}
