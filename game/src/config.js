// Gobble Dash — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size. The turkey runs
// left-to-right through three lanes: far, mid and near. The near lane is
// drawn biggest, the far lane smallest, so the track reads at a glance.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** The whole escape, in metres: farmyard, barn, kitchen, then the window. */
export const TOTAL_DISTANCE = 3000;
/** The last stretch: a sprint out of the kitchen window into the dawn woods. */
export const SPRINT_START = 2800;

/** The turkey's fixed horizontal spot; the world scrolls past it. */
export const PLAYER_X = 300;

/** Lanes, far to near: ground line and draw scale for each band. */
export const LANES = [
  { y: 452, scale: 0.72, name: 'far' },
  { y: 548, scale: 0.94, name: 'mid' },
  { y: 640, scale: 1.18, name: 'near' },
];

export const HEARTS = 3;

/** Run speed, metres per second: rises steadily with distance. */
export const RUN = {
  startSpeed: 9,
  endSpeed: 18.5,
  dashBonus: 6,
  /** Pixels the world scrolls per metre of run. */
  pxPerMetre: 40,
};

/** The turkey: jump, slide, dash and the sprint meter that fuels the dash. */
export const TURKEY = {
  width: 74,
  height: 62,
  jumpVelocity: 640,
  gravity: 1750,
  slideSeconds: 0.9,
  dashSeconds: 0.5,
  dashDrain: 55,
  sprintRegen: 13,
  invulnerableAfterHit: 1.4,
  invulnerableAfterCatch: 2.2,
};

/** The farmer's gap meter: 100 is far behind, 0 is caught. */
export const FARMER = {
  startGap: 56,
  gapAfterCatch: 52,
  stumbleLoss: 16,
  dodgeGain: 2,
  cornGain: 0.7,
  /** The farmer slowly gains on a turkey that only jogs along. */
  creepPerSecond: 0.35,
  /** A clean streak pushes him back faster than he creeps. */
  streakBonusEvery: 6,
  streakBonus: 3,
};

export const COMBO = {
  /** One multiplier step every this many clean dodges. */
  perStep: 5,
  maxMultiplier: 5,
};

export const SCORE = {
  perMetre: 10,
  perDodge: 10,
  perCorn: 50,
};

/** Spawning: hazards arrive in waves; the gap between waves shrinks. */
export const SPAWN = {
  startInterval: 1.15,
  endInterval: 0.58,
  /** Corn lines, feathers and pie slices between the hazards. */
  cornEvery: 2.6,
  featherChance: 0.09,
  pieChance: 0.05,
  /** How far ahead, in pixels, the next wave may appear. */
  spawnX: 1360,
  despawnX: -220,
};

/** The three zones of the run, by distance in metres. */
export const ZONES = [
  { until: 1000, name: 'FARMYARD', sub: 'DAY', sky: ['#ffd98a', '#ff9e5e'], ground: '#c98f4e', grass: '#7fae4e' },
  { until: 2000, name: 'BARN', sub: 'DUSK', sky: ['#e8937c', '#7a4a6e'], ground: '#8a5a34', grass: '#5d7a3c' },
  { until: SPRINT_START, name: 'KITCHEN', sub: 'NIGHT', sky: ['#2c2a55', '#120f2e'], ground: '#5e3d24', grass: '#3c2a1a' },
  { until: TOTAL_DISTANCE, name: 'THE WINDOW', sub: 'DAWN', sky: ['#ffe9b0', '#ff9e6e'], ground: '#7fae4e', grass: '#5d8a3c' },
];

/** Autumn palette: warm golds and oranges, deep browns, hot kitchen reds. */
export const PALETTE = {
  backdrop: '#241608',
  panel: '#2b1a0c',
  panelEdge: '#f2a93b',
  text: '#fff3d6',
  muted: '#e8c98a',
  gold: '#f2c94c',
  orange: '#ff8c2e',
  red: '#e5534b',
  heart: '#ff5a6e',
  turkeyBody: '#8a5230',
  turkeyDark: '#6b3d22',
  tail: ['#a0522d', '#d2691e', '#e8a33c', '#c96a3b'],
  head: '#f4ede0',
  wattle: '#e5534b',
  beak: '#f2a93b',
  farmerShirt: '#3f6fb5',
  farmerHat: '#3d6b35',
  farmerSkin: '#f2c9a0',
  fence: '#7a4a26',
  cart: '#a06a2e',
  pumpkin: '#ff7a1a',
  knifeBlade: '#dfe5ee',
  knifeHandle: '#4a2c14',
  oven: '#3a3a44',
  flame: ['#ffdd55', '#ff8c2e', '#e5534b'],
  corn: '#f2c94c',
  cornHusk: '#7fae4e',
  feather: '#ffffff',
  pie: '#d2691e',
  laneLine: 'rgba(255, 243, 214, 0.35)',
  button: '#f2a93b',
  buttonText: '#2b1a0c',
  danger: '#ff5a4e',
  safe: '#7fd67a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best distance is kept between visits (this browser only). */
export const BEST_KEY = 'gobble-dash.best-distance';
export const BEST_SCORE_KEY = 'gobble-dash.best-score';
