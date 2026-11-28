// The screenshot scenes behind ?shot=title|farm|kitchen|escaped. Each one
// plays the real rules forward from a fresh world for a fixed number of
// steps, steered by a simple autopilot (look at the nearest hazard in the
// turkey's lane: jump a fence or pumpkin, slide under a cart, switch lanes
// for a knife or a burning oven, and drift toward corn when it is safe), so
// the frame is what a real game looks like and the same seed always gives
// the same frame. The kitchen scene jumps the run to the kitchen first;
// the escaped scene jumps it near the window and runs it home.

import { STEP, TOTAL_DISTANCE } from './config.js';
import { EVENT_ESCAPED, PICKUP_CORN } from './world.js';
import {
  ACTION_DASH, ACTION_JUMP, ACTION_LEFT, ACTION_RIGHT, ACTION_SLIDE,
} from './input.js';
import {
  KIND_CART, KIND_FENCE, KIND_KNIFE, KIND_OVEN, KIND_PUMPKIN,
  nearestThreat, ovenIsBurning, ovenIsWarning,
} from './hazards.js';
import {
  SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE,
} from './screens.js';

const TITLE_SECONDS = 5;
const FARM_SECONDS = 24;
const KITCHEN_START = 2050;
const KITCHEN_SECONDS = 14;
const ESCAPED_START = 2920;
const ESCAPED_LIMIT_SECONDS = 60;

/** How far ahead, in pixels, the autopilot reads a hazard. */
const LOOKAHEAD = 460;

/** The autopilot's move for this step, as input bit flags. */
export function autopilot(world) {
  const state = world.state;
  const p = state.player;
  const threat = nearestThreat(state.hazards, p.lane, 300, LOOKAHEAD);
  if (threat) {
    const dist = threat.x - 300;
    // Sliding under a cart when a fence is right behind it is a trap:
    // jump is impossible while sliding, so switch lanes instead.
    if (p.sliding && (threat.kind === KIND_FENCE || threat.kind === KIND_PUMPKIN) && dist < 400) {
      const lanes = [0, 1, 2].filter((l) => l !== p.lane);
      for (let i = 0; i < lanes.length; i += 1) {
        if (!nearestThreat(state.hazards, lanes[i], 300, LOOKAHEAD)) {
          return lanes[i] < p.lane ? ACTION_LEFT : ACTION_RIGHT;
        }
      }
    }
    if (threat.kind === KIND_FENCE || threat.kind === KIND_PUMPKIN) {
      if (dist < 185 && p.jumpH === 0) return ACTION_JUMP;
    } else if (threat.kind === KIND_CART) {
      // A fence or pumpkin close behind the cart makes sliding a trap:
      // switch lanes instead of sliding into it.
      let trap = null;
      for (let i = 0; i < state.hazards.length; i += 1) {
        const h = state.hazards[i];
        if (!h.active || h.passed || h.lane !== p.lane) continue;
        if (h.x > threat.x && h.x - 300 < 480 && (h.kind === KIND_FENCE || h.kind === KIND_PUMPKIN)) trap = h;
      }
      if (trap) {
        const lanes = [0, 1, 2].filter((l) => l !== p.lane);
        for (let i = 0; i < lanes.length; i += 1) {
          if (!nearestThreat(state.hazards, lanes[i], 300, LOOKAHEAD)) {
            return lanes[i] < p.lane ? ACTION_LEFT : ACTION_RIGHT;
          }
        }
      }
      if (dist < 250 && !p.sliding) return ACTION_SLIDE;
    } else if (threat.kind === KIND_KNIFE || threat.kind === KIND_OVEN) {
      // Switch to a lane with no threat ahead, if there is one.
      const lanes = [0, 1, 2].filter((l) => l !== p.lane);
      for (let i = 0; i < lanes.length; i += 1) {
        const other = nearestThreat(state.hazards, lanes[i], 300, LOOKAHEAD);
        if (!other || (other.kind === KIND_OVEN && !ovenIsBurning(other) && !ovenIsWarning(other))) {
          return lanes[i] < p.lane ? ACTION_LEFT : ACTION_RIGHT;
        }
      }
      if (threat.kind === KIND_KNIFE && dist < 180 && p.jumpH === 0) return ACTION_JUMP;
    }
  }
  // No threat: drift toward the nearest corn in reach, when it is safe.
  let corn = null;
  for (let i = 0; i < state.pickups.length; i += 1) {
    const pk = state.pickups[i];
    if (!pk.active || pk.kind !== PICKUP_CORN) continue;
    if (pk.x < 300 || pk.x > 900) continue;
    if (!corn || pk.x < corn.x) corn = pk;
  }
  if (corn && corn.lane !== p.lane) {
    const blocker = nearestThreat(state.hazards, corn.lane, 300, 320);
    if (!blocker) return corn.lane < p.lane ? ACTION_LEFT : ACTION_RIGHT;
  }
  // Sprint home in the last stretch.
  if (state.distance > 2850 && p.sprint > 40) return ACTION_DASH;
  return 0;
}

function playFor(world, seconds, useAutopilot) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, useAutopilot ? autopilot(world) : 0, false);
    if (events & EVENT_ESCAPED) break;
    if (world.state.over) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it
 * and the best distance/score to show. Unknown names stage the title.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'farm') {
    playFor(world, FARM_SECONDS, true);
    return { screen: SCREEN_PLAY, best: 0, bestScore: 0 };
  }
  if (name === 'kitchen') {
    world.setDistance(KITCHEN_START);
    // Staging: the kitchen is two-thirds into a real run, so the score
    // starts where a run that far would have it, then plays on for real.
    world.state.score = 5200;
    playFor(world, KITCHEN_SECONDS, true);
    return { screen: SCREEN_PLAY, best: 0, bestScore: 0 };
  }
  if (name === 'escaped') {
    world.setDistance(ESCAPED_START);
    // Staging: a near-finished run's score and streak, then the real
    // final stretch home through the window.
    world.state.score = 7800;
    world.state.combo = 25;
    world.state.bestCombo = 28;
    world.state.multiplier = 5;
    playFor(world, ESCAPED_LIMIT_SECONDS, true);
    return { screen: SCREEN_OVER, best: world.state.distance, bestScore: world.state.score };
  }
  for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) {
    world.step(STEP, 0, true);
  }
  return { screen: SCREEN_TITLE, best: 0, bestScore: 0 };
}
