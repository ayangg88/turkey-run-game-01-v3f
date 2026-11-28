// Hazards: fences to jump, hay carts to slide under, rolling pumpkins to
// dodge or jump, swinging carving knives to time, and kitchen oven doors
// that burst flames across a lane. A wave never blocks all three lanes:
// at most two lanes are blocked, and at least one of them is always
// passable by an action, so every wave has a survivable line. Ovens are
// telegraphed — the door rattles and glows before the flames come — and a
// knife is only dangerous while its blade is down.

import { SPAWN } from './config.js';
import { pick, range, shuffle } from './random.js';

export const KIND_FENCE = 0;
export const KIND_CART = 1;
export const KIND_PUMPKIN = 2;
export const KIND_KNIFE = 3;
export const KIND_OVEN = 4;

export const POOL_SIZE = 48;

/** Which hazards each zone may throw at the turkey. */
const ZONE_KINDS = [
  [KIND_FENCE, KIND_CART, KIND_PUMPKIN],
  [KIND_FENCE, KIND_CART, KIND_PUMPKIN, KIND_KNIFE],
  [KIND_FENCE, KIND_CART, KIND_PUMPKIN, KIND_KNIFE, KIND_OVEN],
  [KIND_FENCE, KIND_CART, KIND_PUMPKIN, KIND_KNIFE, KIND_OVEN],
];

/** A fence is cleared by any jump higher than this, in pixels. */
export const FENCE_CLEAR = 34;
/** A pumpkin is cleared by a jump higher than this. */
export const PUMPKIN_CLEAR = 26;

const WIDTHS = {
  [KIND_FENCE]: 46,
  [KIND_CART]: 96,
  [KIND_PUMPKIN]: 52,
  [KIND_KNIFE]: 40,
  [KIND_OVEN]: 120,
};

export function createHazards(random) {
  const items = [];
  for (let i = 0; i < POOL_SIZE; i += 1) {
    items.push({
      active: false, kind: KIND_FENCE, lane: 1, x: 0, w: 46,
      phase: 0, warnT: 0, flameT: 0, passed: false, seed: 0,
    });
  }

  function freeItem() {
    for (let i = 0; i < items.length; i += 1) {
      if (!items[i].active) return items[i];
    }
    return null;
  }

  function spawnOne(kind, lane) {
    const item = freeItem();
    if (!item) return;
    item.active = true;
    item.kind = kind;
    item.lane = lane;
    item.x = SPAWN.spawnX + range(random, 0, 90);
    item.w = WIDTHS[kind];
    item.phase = random() * Math.PI * 2;
    item.seed = random();
    item.passed = false;
    if (kind === KIND_OVEN) {
      // The oven telegraphs: warn first, flames after.
      item.warnT = 0.9;
      item.flameT = 0;
    } else {
      item.warnT = 0;
      item.flameT = 0;
    }
  }

  /**
   * Spawn one wave in `zoneIndex`. One or two lanes are blocked; the free
   * lane is always open, and an oven never appears beside two other
   * blockers on the same wave (its flames need room to read).
   */
  function spawnWave(zoneIndex) {
    const kinds = ZONE_KINDS[Math.min(zoneIndex, ZONE_KINDS.length - 1)];
    const lanes = shuffle(random, [0, 1, 2]);
    const blockedCount = random() < 0.45 ? 2 : 1;
    const blocked = lanes.slice(0, blockedCount);
    for (let i = 0; i < blocked.length; i += 1) {
      let kind = pick(random, kinds);
      // Never put two ovens in one wave: one telegraph at a time.
      if (kind === KIND_OVEN && blocked.some((l, j) => j < i && items.some((it) => it.active && it.kind === KIND_OVEN && it.lane === l))) {
        kind = KIND_FENCE;
      }
      spawnOne(kind, blocked[i]);
    }
  }

  /** Move hazards left and advance knives and ovens. `scrollPx` is px/s. */
  function update(dt, scrollPx) {
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (!item.active) continue;
      item.x -= scrollPx * dt;
      if (item.kind === KIND_KNIFE) item.phase += dt * 2.4;
      if (item.kind === KIND_OVEN) {
        if (item.warnT > 0) {
          item.warnT -= dt;
          if (item.warnT <= 0) item.flameT = 0.7;
        } else if (item.flameT > 0) {
          item.flameT -= dt;
        }
      }
      if (item.kind === KIND_PUMPKIN) item.phase += dt * 7;
      if (item.x < SPAWN.despawnX) item.active = false;
    }
  }

  function reset() {
    for (let i = 0; i < items.length; i += 1) items[i].active = false;
  }

  return { items, spawnWave, update, reset };
}

/** Is the knife's blade down (dangerous) right now? It swings: down for the
 * middle half of its cycle, up for the rest — jump or switch while it is up. */
export function knifeIsDown(item) {
  const cycle = ((item.phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  return cycle > Math.PI * 0.25 && cycle < Math.PI * 1.25;
}

/** Is the oven's flame actually burning across its lane? */
export function ovenIsBurning(item) {
  return item.kind === KIND_OVEN && item.warnT <= 0 && item.flameT > 0;
}

/** Is the oven still only warning (rattling, glowing)? */
export function ovenIsWarning(item) {
  return item.kind === KIND_OVEN && item.warnT > 0;
}

/**
 * Does hazard `item` hit the turkey? `p` is the player state plus the
 * helpers the player module gives (jump height, sliding, lane). A fence is
 * jumped, a cart is slid under, a pumpkin is jumped or dodged, a knife only
 * bites while its blade is down, and a burning oven blocks its whole lane.
 */
export function hazardHits(item, p) {
  if (!item.active) return false;
  if (item.lane !== p.lane) return false;
  const half = (item.w / 2) + p.halfWidth();
  if (Math.abs(item.x - p.x) > half) return false;
  if (item.kind === KIND_FENCE) return p.jumpH <= FENCE_CLEAR;
  if (item.kind === KIND_CART) return !p.sliding;
  if (item.kind === KIND_PUMPKIN) return p.jumpH <= PUMPKIN_CLEAR;
  if (item.kind === KIND_KNIFE) {
    if (!knifeIsDown(item)) return false;
    return p.jumpH <= 10;
  }
  if (item.kind === KIND_OVEN) return ovenIsBurning(item);
  return false;
}

/** The nearest threatening hazard ahead in `lane`, or null. A hazard just
 * past the turkey still counts: switching into its lane now would be a
 * stumble. Hazards already slipped past (passed) never count. */
export function nearestThreat(items, lane, fromX, maxAhead) {
  let best = null;
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (!item.active || item.lane !== lane || item.passed) continue;
    const ahead = item.x - fromX;
    if (ahead < -90 || ahead > maxAhead) continue;
    if (!best || item.x < best.x) best = item;
  }
  return best;
}
