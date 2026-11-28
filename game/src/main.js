// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between title, play, paused
// and over (escaped or caught). Sounds are fired from the world's event
// flags, so the world never knows about audio.
//
// ?seed=N fixes the run's pattern. ?shot=title|farm|kitchen|escaped (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.

import {
  BEST_KEY, BEST_SCORE_KEY, STEP,
} from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_CAUGHT, EVENT_CORN, EVENT_DODGE, EVENT_ESCAPED, EVENT_HIT,
  EVENT_PIE, EVENT_SHIELD, EVENT_STING, createWorld,
} from './world.js';
import {
  ACTION_CONFIRM, ACTION_DASH, ACTION_JUMP, ACTION_LEFT, ACTION_MUTE,
  ACTION_PAUSE, ACTION_RESTART, ACTION_RIGHT, ACTION_SLIDE, OVER_BUTTONS,
  PLAY_BUTTONS, TITLE_BUTTONS, createInput,
} from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261128;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest(key) {
  try {
    return Number.parseInt(window.localStorage.getItem(key) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // Storage can be off: the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    const buttons = scene.screen === SCREEN_TITLE ? TITLE_BUTTONS
      : scene.screen === SCREEN_OVER ? OVER_BUTTONS : [];
    renderer.draw(world.state, scene.screen, scene.best, scene.bestScore, false, buttons);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.toLogical(x, y));
  let screen = SCREEN_TITLE;
  let bestDistance = readBest(BEST_KEY);
  let bestScore = readBest(BEST_SCORE_KEY);
  let accumulator = 0;
  let last = performance.now();
  /** Move flags taken this frame, waiting for the next fixed step. */
  let pendingMoves = 0;
  const MOVE_MASK = ACTION_LEFT | ACTION_RIGHT | ACTION_JUMP | ACTION_SLIDE | ACTION_DASH;

  function announce(message) {
    status.textContent = message;
  }

  function setButtons() {
    if (screen === SCREEN_TITLE) input.setButtons(TITLE_BUTTONS);
    else if (screen === SCREEN_PLAY) input.setButtons(PLAY_BUTTONS);
    else if (screen === SCREEN_OVER) input.setButtons(OVER_BUTTONS);
    else input.setButtons([]);
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    pendingMoves = 0;
    screen = SCREEN_PLAY;
    setButtons();
    input.clear();
    announce('Playing. Run 3,000 metres and outrun Farmer Bram.');
  }

  function endGame(escaped) {
    screen = SCREEN_OVER;
    setButtons();
    const dist = Math.floor(world.state.distance);
    const score = Math.floor(world.state.score);
    if (dist > bestDistance) {
      bestDistance = dist;
      saveBest(BEST_KEY, dist);
    }
    if (score > bestScore) {
      bestScore = score;
      saveBest(BEST_SCORE_KEY, score);
    }
    if (escaped) {
      audio.win();
      announce(`Escaped! Score ${score}. Best ${bestScore}.`);
    } else {
      audio.lose();
      announce(`Caught. Score ${score}. Best ${bestScore}.`);
    }
  }

  function handleActions(actions) {
    pendingMoves |= actions & MOVE_MASK;
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      audio.ensure();
      startGame();
      return;
    }
    if (actions & ACTION_RESTART && screen === SCREEN_OVER) {
      audio.ensure();
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      setButtons();
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      setButtons();
      announce('Playing.');
    }
  }

  function playSounds(events) {
    if (events & EVENT_CORN) audio.gobble();
    if (events & EVENT_DODGE) audio.step();
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_SHIELD) audio.shield();
    if (events & EVENT_PIE) audio.gobble();
    if (events & EVENT_STING) audio.sting();
    if (events & EVENT_ESCAPED) audio.win();
    if (events & EVENT_CAUGHT) audio.lose();
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, 0, true);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const actions = pendingMoves;
    pendingMoves = 0;
    // One-shot move keys are consumed here, per step, so a jump pressed
    // between frames still fires on the very next step.
    const events = world.step(STEP, actions, false);
    if (actions & ACTION_JUMP) audio.jump();
    if (actions & ACTION_SLIDE) audio.slide();
    if (actions & ACTION_DASH) audio.dash();
    playSounds(events);
    if (events & EVENT_ESCAPED) endGame(true);
    else if (events & EVENT_CAUGHT) endGame(false);
    else if (world.state.over) endGame(false);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions(input.takeActions());
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      let guard = 0;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY) && guard < 8) {
        step();
        accumulator -= STEP;
        guard += 1;
      }
      if (guard >= 8) accumulator = 0;
    } else {
      accumulator = 0;
    }
    const buttons = screen === SCREEN_TITLE ? TITLE_BUTTONS
      : screen === SCREEN_PLAY ? PLAY_BUTTONS
      : screen === SCREEN_OVER ? OVER_BUTTONS : [];
    renderer.draw(world.state, screen, bestDistance, bestScore, audio.isMuted(), buttons);
  }

  // Leaving the tab pauses a running game rather than letting Bram close in unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      setButtons();
      announce('Paused.');
    }
  });

  setButtons();
  // Read-only hook for automated play-testing; it never affects the game.
  window.__gobbleDash = {
    screen: () => screen,
    state: () => world.state,
  };
  announce('Gobble Dash. Press Space or click Start to run.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
